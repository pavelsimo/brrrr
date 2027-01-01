import * as T from 'three'
import { add, batch, black, box, bright, halo, hoop, metal, steel } from './geometry.ts'
import { roundedBox } from './batch.ts'
import { HZ } from './course.ts'
import { targetHeight } from './crew-powers.ts'

const smooth = T.MathUtils.smoothstep

// The same armour plates form the opaque wall and the flying debris.
// Pose everything from the opening tick so a replay can seek across the hit.
export function beamWall(parent: T.Group) {
  const root = add(parent, new T.Group())
  const gold = bright(0xffbc18, 1.7)
  const white = bright(0xfff6bd, 2)
  const trim = metal(0xe88a23, 0.32)
  const frame = add(root, new T.Group())
  const face = add(root, new T.Group())
  for (const side of [-1, 1]) {
    const x = side * 10.5
    box(frame, black, 1.2, 10.8, 2.2, x, 4.95, 0, 0.18)
    box(frame, steel, 1.4, 2.1, 2.45, x, 0.96, 0, 0.16)
    box(frame, trim, 1.38, 0.75, 2.4, x, 9.85, 0, 0.12)
    box(frame, gold, 0.15, 7.1, 0.08, x, 5.78, 1.12)
    for (let i = 0; i < 5; i++)
      box(frame, black, 0.18, 0.63, 0.12, x + (i - 2) * 0.25, 9.85, 1.19).rotation.z = -0.42
  }
  // Branch the fractures along the plate seams around the impact point.
  const crack = (...path: [number, number][]) => {
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i - 1]
      const [u, v] = path[i]
      const length = Math.hypot(u - x, v - y)
      const width = 0.17 * (1 - (i - 1) / path.length)
      for (const light of [false, true]) {
        const w = light ? width : width + 0.13
        box(
          face,
          light ? gold : black,
          length + w * 0.6,
          w,
          0.055,
          (x + u) / 2,
          (y + v) / 2,
          light ? 0.63 : 0.58,
        ).rotation.z = Math.atan2(v - y, u - x)
      }
    }
  }
  crack([0, targetHeight], [-1.6, 4.1], [-1.3, 5.2], [-3.4, 5.8], [-3, 6.6], [-5.5, 7.3], [-6.3, 9.3])
  crack([-3.4, 5.8], [-5.9, 5], [-7, 5.6], [-9.5, 5.3])
  crack([-1.6, 4.1], [-2.4, 2.8], [-4.5, 2.4], [-4.3, 1.8], [-7.3, 0.6])
  crack([1.7, 5.4], [3.5, 6.7], [4.4, 6.4], [6, 8.7], [8.6, 9.2])
  crack([0, targetHeight], [1.7, 5.4], [2.4, 4.4], [4.6, 4.5], [5.3, 3.9], [8.3, 4.7], [9.9, 4.1])
  crack([5.3, 3.9], [6.6, 2.2], [8.4, 1.8])
  crack([0, targetHeight], [0.7, 2.4], [2.9, 2.1], [2.7, 1.2], [4.6, 0.1])
  batch(frame)
  batch(face)

  const plates = add(root, new T.InstancedMesh(roundedBox(2.48, 1.97, 1.1, 0.09), metal(0xffffff, 0.36), 40))
  const ribs = add(root, new T.InstancedMesh(new T.BoxGeometry(2.5, 2, 0.76), black, 40))
  const sparks = add(root, new T.InstancedMesh(new T.BoxGeometry(), white, 64))
  for (const mesh of [plates, ribs, sparks]) {
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  const flare = halo(root, 0xffae24, 14, 0, 0, targetHeight, 2.6)
  const wave = hoop(root, gold, 1, 0.035, targetHeight, false)
  wave.position.z = 2.4
  const pose = new T.Object3D()
  const color = new T.Color()
  let intactTint: number | undefined
  return (width: number, tint: number, age: number, reduced: boolean) => {
    const t = age / HZ
    const broken = age >= 0
    const flying = broken && !reduced && t < 1
    root.scale.x = width / 20
    // A closed wall can stay in sight for many seconds without moving.
    if (!broken && intactTint === tint) return
    intactTint = broken ? undefined : tint
    face.visible = !broken
    plates.visible = ribs.visible = !broken || flying
    sparks.visible = wave.visible = flying && t < 0.46
    flare.material.opacity = flying ? 1 - smooth(t, 0.02, 0.32) : 0
    if (!plates.visible) return
    for (let i = 0; i < 40; i++) {
      const col = i % 8
      const x = (col - 3.5) * 2.5
      const y = 1 + 2 * Math.floor(i / 8)
      const d = Math.hypot(x, y - targetHeight)
      const delay = d * 0.012
      const u = Math.max(0, t - delay)
      const spin = Math.sin(i * 42.6)
      pose.position.set(
        x + Math.sign(x) * u * (12 + 5 * spin),
        y + (y + 3 + 4 * spin) * u - 23 * u * u,
        -(6 + 68 / (d + 2)) * u,
      )
      pose.rotation.set(u * 7 * spin, u * 5 * Math.sign(x), u * 4 * Math.cos(i * 47))
      pose.scale.setScalar(1 - smooth(u, 0.34, 0.83))
      pose.updateMatrix()
      ribs.setMatrixAt(i, pose.matrix)
      plates.setMatrixAt(i, pose.matrix)
      color.setHex(
        (col === 0 || col === 7) && i >= 8 ? tint : (i + Math.floor(i / 8)) % 2 ? 0x3c5976 : 0x526886,
      )
      if (t >= delay && u < 0.13) color.lerp(gold.color, 1 - smooth(u, 0, 0.13))
      plates.setColorAt(i, color)
    }
    plates.instanceMatrix.needsUpdate =
      ribs.instanceMatrix.needsUpdate =
      plates.instanceColor!.needsUpdate =
        true
    if (!sparks.visible) return
    wave.scale.setScalar(1 + 26 * t)
    for (let i = 0; i < sparks.count; i++) {
      const a = i * 2.4
      const r = t * (10 + (i % 9) * 3)
      pose.position.set(
        r * Math.cos(a),
        targetHeight + r * Math.sin(a) - 13 * t * t,
        1.8 + ((i % 5) - 2) * 5 * t,
      )
      pose.rotation.set(0, 0, a)
      pose.scale.set(0.45 + (i % 4) * 0.38, 0.1, 0.1).multiplyScalar(1 - smooth(t, 0.08, 0.46))
      pose.updateMatrix()
      sparks.setMatrixAt(i, pose.matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}
