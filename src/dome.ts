import * as T from 'three'
import {
  add,
  batch,
  black,
  box,
  bright,
  copper,
  drum,
  gold,
  halo,
  hoop,
  mint,
  steel,
  tau,
  world,
} from './geometry.ts'
import { reductionTicks } from './boss.ts'
import { encounterArt } from './boss-view.ts'
import { aperture } from './aperture.ts'
import { materialize } from './materialize.ts'
import { arrows, goal, slab } from './board.ts'
import type { Game } from './sim.ts'

const cyan = bright(mint, 1.35),
  violet = bright(0xbd72ff, 1.2),
  hot = bright(0xff3f46, 2),
  amber = bright(gold, 1.8)
export function circuit(root: T.Group, game: Game) {
  const c = game.course
  const g = add(root, new T.Group())
  const start = c.terrain.find((s) => s.id === 'dispatch')!
  const neon = bright(c.color, 1.35)
  for (const s of c.terrain) {
    if (s.z <= start.z || s.id === 'dome') continue
    if (game.hopper) {
      slab(g, s, neon)
      arrows(g, s.x, s.y, s.z + 1, 0, neon)
      box(g, black, s.w! - 0.7, 28, s.d! - 0.7, s.x, s.y - 15, -s.z)
    }
    const split = s.id.startsWith('mask')
    if (split || s.id.startsWith('uniform')) {
      const light = split ? violet : cyan
      for (const side of [-1, 1])
        box(g, light, 0.25, 0.06, s.d!, s.x + side * (s.w! / 2 - 0.48), s.y + 0.025, -s.z)
      for (let j = 0; j < 8; j++) {
        for (let k = 0; k < 8; k++) {
          const lit = !split || k % 2 === Number(j >= 4)
          box(
            g,
            lit ? light : steel,
            s.w! * 0.064,
            0.04,
            0.32,
            s.x + (k - 3.5) * s.w! * 0.082,
            s.y + 0.02,
            -s.z + 14 - j * 4,
          )
        }
      }
    }
  }
  batch(g)
  goal(root, c.arena.x, c.finish, c.arena.y)
}

export function dome(root: T.Group, game: Game, model: T.Object3D) {
  const c = game.course,
    arena = add(root, new T.Group())
  arena.position.copy(world(c.arena))
  const floor = add(arena, new T.Group()),
    neon = bright(c.color, 1.35)
  drum(floor, black, 14, 2, -1, 96)
  drum(floor, steel, 13.7, 0.12, -0.05, 96)
  drum(floor, black, 13.1, 0.08, 0, 96)
  for (const r of [6, 10, 12, 13.8]) hoop(floor, r < 12 ? steel : neon, r, r < 12 ? 0.035 : 0.09, 0.04)
  for (let i = 0; i < 64; i++) {
    const a = (i * tau) / 64
    box(
      floor,
      i % 4 ? copper : neon,
      0.19,
      0.075,
      i % 4 ? 0.53 : 1.04,
      12.85 * Math.sin(a),
      0.04,
      12.85 * Math.cos(a),
    ).rotation.y = a
  }
  for (const s of [-1, 1]) arrows(floor, 3 * s, 0, 10, 0, cyan)
  batch(floor)
  // Subtle geodesic cage. Only the far shell is drawn during combat.
  const sphere = new T.IcosahedronGeometry(14.55, 4)
  const wire = new T.WireframeGeometry(sphere)
  const segments = wire.getAttribute('position')
  const far: number[] = []
  for (let i = 0; i < segments.count; i += 2) {
    if (segments.getZ(i) + segments.getZ(i + 1) < 0 && segments.getY(i) + segments.getY(i + 1) > 0)
      far.push(i, i + 1)
  }
  wire.setIndex(far)
  const cage = add(
    arena,
    new T.LineSegments(
      wire,
      new T.LineBasicMaterial({
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        color: c.color,
        blending: T.AdditiveBlending,
      }),
    ),
  )
  const shell = add(
    arena,
    new T.Mesh(
      sphere,
      new T.MeshBasicMaterial({
        side: T.BackSide,
        transparent: true,
        color: c.color,
        opacity: 0.08,
        depthWrite: false,
      }),
    ),
  )
  const core = add(arena, model, 0, 4.7, -8.7)
  const wings = ['Left', 'Right'].map((s) => core.getObjectByName(game.level + s)!)
  for (const part of core.children) batch(part as T.Group)
  const iris = aperture(arena, game.boss.spec.sides, c.color)
  const appear = materialize(core, game.level)
  const back = add(arena, new T.Group(), 0, 4.6, -10.65)
  const shield = hoop(back, neon, 4.5, 0.075, 0, false)
  for (let i = 0; i < game.boss.spec.sides; i++) {
    const a = (tau * i) / game.boss.spec.sides
    box(back, neon, 0.92, 0.3, 0.28, 4.5 * Math.sin(a), 4.5 * Math.cos(a), 0).rotation.z = -a
  }
  halo(back, c.color, 18, 0.64)
  const encounter = encounterArt(arena, game, core, wings)
  const sparks = add(arena, new T.InstancedMesh(new T.OctahedronGeometry(0.23), amber, 32))
  sparks.frustumCulled = false
  const m = new T.Matrix4()
  return (g: Game, t: number, preview: boolean, dt: number, reduced: boolean) => {
    const b = g.boss
    arena.visible = preview || g.p.z > b.center.z - 120
    if (!arena.visible) return
    const age = b.age - b.lastHit
    const end = b.defeated
    const collapse = end ? Math.min(1, age / reductionTicks) : 0
    const recoil = t ? Math.max(0, 1 - age / 48) : 0
    const windup = b.active && !end && b.cue(g).warning ? 1 : 0
    const hit = end ? Math.max(0, 1 - Math.abs(collapse - 0.9) * 6) : recoil
    cage.visible = shell.visible = !b.clear
    core.visible = back.visible = b.active
    const progress = b.active ? appear(b, dt, reduced) : 0
    iris(b.center.z - g.p.z, b.clear ? 1 : progress, t, reduced)
    back.scale.setScalar(T.MathUtils.smoothstep(progress, 0, 0.88))
    back.position.x = 0
    shield.material = windup > 0.3 ? hot : neon
    back.rotation.z = t * 0.45
    core.rotation.set(
      -0.34 - hit * 0.27,
      b.active ? Math.atan2(g.p.x - b.center.x, 13) * 0.75 : 0,
      0.055 * Math.sin(t * 3),
    )
    core.position.set(0, 4.6 + 0.24 * Math.sin(t * 3) + hit * 0.72, -8.7 - hit * 0.82)
    core.scale.setScalar(1 + windup * 0.09 - hit * 0.12 - Math.min(1, Math.max(0, collapse - 0.8) * 5) * 0.85)
    wings.forEach((wing, i) => {
      wing.rotation.z = (i ? 1 : -1) * (0.18 * Math.sin(t * 4) + 0.48 * windup + 0.5 * hit)
      wing.position.z = -0.4 + 1.6 * windup
    })
    encounter(g, t, back)
    // At each reduction stage adjacent values meet halfway. Only one
    // partial sum per pair continues into the next stage.
    const u = Math.min(1, age / (end ? reductionTicks * 0.92 : 40))
    sparks.visible = u < 1 && t > 0
    if (sparks.visible) {
      const from = b.impact
      const stage = end ? Math.min(5, (age * 6) / reductionTicks) : u * 2,
        stride = 2 ** Math.floor(stage)
      sparks.count = 32 / stride
      for (let i = 0; i < sparks.count; i++) {
        const pair = i % 2 ? -0.5 : 0.5
        const x = ((i + 0.5 + pair * (stage % 1)) * stride) / 32 - 0.5
        m.makeScale(1 + stage * 0.32, 1 + stage * 0.32, 1 + stage * 0.32).setPosition(
          (from.x + x * 8) * (1 - u),
          from.y * (1 - u) + u * 4.6 + Math.sin(u * Math.PI) * 2,
          -from.z * (1 - u) - 8 * u,
        )
        sparks.setMatrixAt(i, m)
      }
      sparks.instanceMatrix.needsUpdate = true
    }
  }
}
