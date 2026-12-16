import * as T from 'three'
import { arenaRadius } from './arena.ts'
import type { Boss } from './boss.ts'
import { add, bright, halo, mint } from './geometry.ts'
import type { Game } from './sim.ts'

// Each side of the GPU feeds three traces into the guardian. Use distance
// along the path for the pulses so the light flows inward through each bend.
export function powerUp(arena: T.Group, { level, course }: Game) {
  const root = add(arena, new T.Group())
  const depth = level === 'turing' ? -1 : level === 'pascal' ? -6.2 : -8.5
  const paths: T.CatmullRomCurve3[] = []
  for (const side of [-1, 1]) {
    halo(root, mint, 7, 0.78, side * (arenaRadius - 0.4), 3.54, -9)
    for (const lane of [-1, 0, 1]) {
      const end = level === 'turing' && lane ? 6 : 0
      paths.push(
        new T.CatmullRomCurve3([
          new T.Vector3(side * (arenaRadius + 1), 3.54, -10.65),
          new T.Vector3(side * 13, 3.54 + lane * 0.46, -8),
          new T.Vector3(side * 9.5, 4 + lane * 2.8, depth + 1.4),
          new T.Vector3(side * (end + 2.5), 4 + lane * 1.2, depth),
          new T.Vector3(side * end, 4, depth),
        ]),
      )
    }
  }
  const segments = 64
  const streams = add(
    root,
    new T.InstancedMesh(new T.BoxGeometry(), bright(0xffffff), paths.length * segments),
  )
  const matrix = new T.Matrix4(),
    size = new T.Vector3()
  const tint = new T.Color(course.color).lerp(new T.Color(0x24faff), 0.8)
  const light = new T.Color()
  const core = halo(root, mint, 17, 0, 0, 4, depth - 1)
  const axis = new T.Vector3(0, 0, 1)
  const links = paths.flatMap((path) => {
    const points = path.getSpacedPoints(segments)
    return points.slice(1).map((point, i) => {
      const delta = point.clone().sub(points[i])
      return {
        position: point.clone().lerp(points[i], 0.5),
        length: delta.length(),
        rotation: new T.Quaternion().setFromUnitVectors(axis, delta.normalize()),
      }
    })
  })
  streams.frustumCulled = false
  return (b: Boss, reduced: boolean) => {
    root.visible = b.charging && !reduced
    if (!root.visible) return
    const u = b.charge
    const on = T.MathUtils.smoothstep(u, 0, 0.12) * (1 - T.MathUtils.smoothstep(u, 0.76, 0.95))
    core.material.opacity = on * (0.32 + u)
    links.forEach(({ position, rotation, length }, i) => {
      const along = (i % segments) / segments
      const lane = Math.floor(i / segments) % 3
      const wave = u * (4 + 8 * u) - along * 2.5 - lane * 0.33
      const pulse = (1 - (wave - Math.floor(wave))) ** 5
      const front = T.MathUtils.smoothstep(u * 5 - along, 0, 0.14)
      const width = front * on * (0.046 + (0.15 + u * 0.23) * pulse)
      streams.setMatrixAt(i, matrix.compose(position, rotation, size.set(width, width, length * 1.04)))
      streams.setColorAt(
        i,
        light
          .copy(tint)
          .multiplyScalar(0.56 + 2.3 * pulse)
          .addScalar(0.36 * pulse),
      )
    })
    streams.instanceMatrix.needsUpdate = true
    streams.instanceColor!.needsUpdate = true
  }
}
