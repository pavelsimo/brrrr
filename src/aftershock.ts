import * as T from 'three'
import { add, gold, tau } from './geometry.ts'
import type { Game } from './sim.ts'

// A ring of displaced ceramic scales tumbles away from each impact.
// Keep the middle clear for the eye and the player. A smaller second hop
// follows the first bounce. Everything runs from contact time, even on retry.
export function aftershock(arena: T.Group, game: Game) {
  const shards = add(
    arena,
    new T.InstancedMesh(
      new T.DodecahedronGeometry(1),
      new T.MeshStandardMaterial({ roughness: 0.53, metalness: 0.22, flatShading: true }),
      48,
    ),
  )
  shards.frustumCulled = false
  const transform = new T.Matrix4(),
    spin = new T.Euler(),
    size = new T.Vector3()
  const tint = new T.Color()
  const pieces = Array.from({ length: shards.count }, (_, i) => {
    const a = i * 2.39996
    const h = ((i * 13) % 29) / 29
    const light = i % 4 === 0
    const color = light ? gold : i % 3 === 0 ? game.course.color : i % 2 ? 0x7d93ad : 0x38435c
    shards.setColorAt(i, tint.setHex(color).multiplyScalar(light ? 1.65 : 1))
    return { x: Math.cos(a), z: Math.sin(a), h, width: light ? 0.12 : 0.13 + 0.22 * h }
  })
  // Air condenses along the moving pressure front. Use one instanced
  // draw for the whole bank and fade each wisp before it reaches a gate.
  const vapor = add(
    arena,
    new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshBasicMaterial({
        color: new T.Color(0xe4f6ff).lerp(new T.Color(game.course.color), 0.17),
        transparent: true,
        depthWrite: false,
      }),
      32,
    ),
  )
  vapor.frustumCulled = false
  const vents = Array.from({ length: vapor.count }, (_, i) => {
    const a = (tau * (i + 0.24 * Math.sin(i * 2.7))) / vapor.count
    return { x: Math.sin(a), z: Math.cos(a), scale: 0.57 + 0.42 * Math.cos(i * 13.9) }
  })
  return (g: Game, reduced: boolean, lens?: T.Vector3) => {
    const b = g.boss
    const dive = g.hopper && !b.defeated && b.phase >= b.slamTick
    const blast = g.level === 'blackwell' && b.age - b.lastBlast < 80
    const ground = dive || blast
    const age = dive ? b.phase - b.slamTick : blast ? b.age - b.lastBlast : b.contactAge
    const shatter = b.active && !reduced && age >= 0 && age < 82
    shards.visible = shatter
    vapor.visible = shatter && ground && age < 49
    if (!shatter) return
    const source = dive ? b.slam : blast ? b.blast : (lens ?? b.impact)
    const remote = b.replyTicks && !blast
    const x = remote ? 0 : source.x
    const z = remote ? -7 : -source.z
    const height = ground ? 0 : remote ? 4.4 : (lens?.y ?? b.impact.y)
    const radius = ground ? 3.1 : lens ? 1.93 : 0.85
    const force = b.defeated || (dive && b.hits === 2) ? 1.35 : 1
    shards.position.set(x, 0, z)
    pieces.forEach(({ x, z, h, width }, i) => {
      const u = Math.min(1, age / (50 + 32 * h))
      const flight = Math.min(1, u / 0.7)
      const bounce = Math.max(0, (u - 0.7) / 0.3)
      const y =
        height * (1 - flight) +
        (0.65 + 2.6 * h) * force * 4 * (flight * (1 - flight) + 0.16 * bounce * (1 - bounce))
      const reach = radius + (1 + 4 * h) * force * u * (2 - u)
      const s = width * force * (1 - T.MathUtils.smoothstep(u, 0.66, 1))
      transform
        .makeRotationFromEuler(spin.set(i + u * 12, h * 8, u * (i % 2 ? 7 : -9)))
        .scale(size.set(s * 1.35, s * 0.68, s))
        .setPosition(x * reach, 0.11 + y + s, z * reach)
      shards.setMatrixAt(i, transform)
    })
    shards.instanceMatrix.needsUpdate = true
    if (!vapor.visible) return
    const u = age / 49
    vapor.position.copy(shards.position)
    vapor.material.opacity = 0.31 * (1 - u) ** 1.5
    vents.forEach(({ x, z, scale }, i) => {
      const d = 2.7 + (2.6 + scale * 1.9) * Math.sqrt(u) * force
      const w = (0.46 + scale) * Math.sin(Math.PI * Math.sqrt(u)) * force
      // Each wing vents sideways on impact. Leave the eye and the
      // approach clear while the two pressure plumes expand.
      const dx = dive ? (x < 0 ? -1 : 1) * (d + 0.4 + Math.abs(x) * 0.9) : x * d
      const dz = dive ? z * (1.55 + u) : z * d
      transform.makeScale(w, 0.64 * w, w).setPosition(dx, 0.11 + w * 0.23 + u * 0.72, dz)
      vapor.setMatrixAt(i, transform)
    })
    vapor.instanceMatrix.needsUpdate = true
  }
}
