import { vault } from './mirage-view.ts'
import { motherboard, socket } from './landmarks.ts'
import { arenaRange } from './atmosphere.ts'
import { refit } from './guardian-kit.ts'
import { tagMechanisms } from './arena-expression.ts'
import { arenaLift } from './arena-lift.ts'
import { checkpointSlab } from './arena.ts'
import { counterstrike } from './counterstrike.ts'
import { aftershock } from './aftershock.ts'
import * as T from 'three'
import { add, batch, black, box, bright, gold, halo, hoop, mint, steel, tau, world } from './geometry.ts'
import { encounterArt, helix } from './boss-view.ts'
import { scenery } from './arena-wings.ts'
import { deck } from './arena-deck.ts'
import { aperture } from './aperture.ts'
import { materialize } from './materialize.ts'
import { powerUp } from './power-up.ts'
import { goal, guide, slab } from './board.ts'
import type { Game } from './sim.ts'

const cyan = bright(mint, 1.35),
  hot = bright(0xff3f46, 2),
  amber = bright(gold, 1.8)
export function circuit(root: T.Group, game: Game, fitted = false) {
  const c = game.course
  const g = add(root, new T.Group())
  const start = c.terrain.find((s) => s.id === 'dispatch')!
  const neon = bright(c.color, 1.35)
  for (const s of c.terrain) {
    if (s.z <= start.z || s.id.startsWith('mask') || s.id === 'dome' || s.id === 'elevator' || s.mech)
      continue
    if (game.hopper) {
      const deck = checkpointSlab(s, c)
      const supported = slab(g, deck, neon, game.level)
      guide(g, s, c.terrain, s.z + 1, neon)
      if (!supported && s.id !== 'port') {
        for (const side of [-1, 1]) {
          const x = s.x + side * s.w! * 0.34
          box(g, steel, 1.6, 28, 2, x, s.y - 15, -deck.z)
          box(g, neon, 0.16, 27, 0.12, x, s.y - 15, -deck.z + 1)
        }
      }
    }
    if (s.id.startsWith('uniform')) {
      const light = cyan
      for (const side of [-1, 1])
        box(g, light, 0.25, 0.06, s.d!, s.x + side * (s.w! / 2 - 0.48), s.y + 0.025, -s.z)
      for (let j = 0; j < 8; j++) {
        for (let k = 0; k < 8; k++) {
          box(
            g,
            light,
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
  if (!fitted) motherboard(g, game)
  batch(g, 'course')
  goal(root, game)
}

export function dome(root: T.Group, game: Game, model: T.Object3D, relay: T.Mesh, mirage?: T.Group) {
  const c = game.course,
    arena = add(root, new T.Group())
  arena.position.copy(world(c.arena))
  socket(arena, game)
  const lift = arenaLift(arena, game)
  const debris = aftershock(arena, game)
  const reply = counterstrike(arena, game)
  const machines = mirage ? undefined : scenery(arena, game, relay)
  const neon = bright(c.color, 0.8)
  if (game.level === 'rubin' && !model.getObjectByName('rubinHead')) model.add(...helix().children.slice())
  const core = add(arena, model, 0, 4.7, -8.7)
  const surface = deck(arena, game, core.position)
  const wings = ['Left', 'Right'].map((s) => core.getObjectByName(game.level + s)!)
  // The articulated frame already carries indexed vertex paint. Keep it
  // separate while batching the visor's independently lit mechanisms.
  const frame = core.getObjectByName(game.level + 'Frame')
  refit(core, game.level)
  if (frame) arena.add(frame)
  if (mirage) {
    // The trailer swaps just the lenses to bloodstone. The wing jewels stay cyan.
    core.traverse((o) => {
      if (o instanceof T.Mesh && /Prism[_ ]eye/.test(o.name)) {
        const eye = o.material.clone() as T.MeshStandardMaterial
        eye.name = 'Mirage glow'
        eye.color.setHex(0x5c0010)
        eye.emissive.setHex(0xff0028)
        eye.emissiveIntensity = 1.48
        o.material = eye
      }
    })
  }
  tagMechanisms(core, game.level)
  for (const part of core.children) batch(part as T.Group, 'faces')
  const iris = aperture(arena, game.boss.spec.sides, c.color)
  const appear = materialize(core, game.level)
  const charge = powerUp(arena, game)
  const back = add(arena, new T.Group(), 0, 4.6, -10.65)
  const shield = hoop(back, neon, 4.5, 0.075, 0, false)
  for (let i = 0; i < game.boss.spec.sides; i++) {
    const a = (tau * i) / game.boss.spec.sides
    box(back, neon, 0.92, 0.3, 0.28, 4.5 * Math.sin(a), 4.5 * Math.cos(a), 0).rotation.z = -a
  }
  halo(back, c.color, 15, 0.41)
  const encounter = encounterArt(arena, game, core, wings, relay)
  const prison = mirage && vault(arena, mirage, core, wings)
  const visor = game.level === 'pascal' ? core.getObjectByName('pascalHead') : undefined
  const lens = new T.Vector3()
  let contact: Game['boss']['impact'] | undefined
  const sparks = add(arena, new T.InstancedMesh(new T.OctahedronGeometry(0.23), amber, 32))
  sparks.frustumCulled = false
  const m = new T.Matrix4()
  return (g: Game, t: number, preview: boolean, reduced: boolean) => {
    const b = g.boss
    // Wake the entire lift and its approach apron beyond the far plane.
    arena.visible = preview || g.p.z > b.center.z - arenaRange
    if (!arena.visible) return
    const end = b.defeated
    const flight = b.replyTicks > 0
    const since = b.contactAge
    const duration = b.collapseTicks
    const collapse = b.collapse
    const windup = b.active && !end && b.cue(g).warning
    const hit = reduced || since < 0 ? 1 : Math.min(1, since / 62)
    lift(g, t, reduced)
    surface(g, t, collapse, reduced, hit)
    machines?.(t, reduced ? Number(b.clear) : collapse, hit, !reduced && windup, b, reduced)
    core.visible = back.visible = b.active
    charge(b, reduced)
    const progress = b.active ? appear(b.introAge + b.age, reduced) : 0
    // Swing the lock clear of the lift before the lens reaches the rim.
    // Finish folding it into the guardian as the first plates arrive.
    const unlock = 0.18 * T.MathUtils.smoothstep(g.liftAge, 14, 58)
    iris(b.center.z - g.p.z, b.clear ? 1 : T.MathUtils.lerp(unlock, 1, progress), t, reduced)
    back.scale.setScalar(T.MathUtils.smoothstep(progress, 0, 0.88))
    back.position.x = 0
    shield.material = windup ? hot : neon
    back.rotation.z = t * 0.45
    encounter(g, t, back, reduced)
    if (prison) {
      back.visible = false
      prison(g, t, reduced)
    }
    // Release debris at the lens, in arena space. Once the blow lands
    // the fragments keep their own trajectory through the backswing.
    const direct = visor && b.act !== 2 && since >= 0 && since < 86
    if (direct && b.impact !== contact) {
      contact = b.impact
      lens.set(0, 0.02, 2.52).applyMatrix4(visor.matrix).applyMatrix4(core.matrix)
      lens.z = -lens.z
    }
    debris(g, reduced, direct ? lens : undefined)
    reply(b, reduced, core.position)
    // At each reduction stage adjacent values meet halfway. Only one
    // partial sum per pair continues into the next stage.
    const u = Math.min(1, since / (end ? duration : 40))
    sparks.visible = !reduced && (!flight || end) && u >= 0 && u < 1
    if (sparks.visible) {
      const from = direct ? lens : flight ? { x: 0, y: 4.6, z: 8 } : b.impact
      const stage = end ? Math.min(5, (since * 6) / duration) : u * 2,
        stride = 2 ** Math.floor(stage)
      sparks.count = 32 / stride
      for (let i = 0; i < sparks.count; i++) {
        const pair = i % 2 ? -0.5 : 0.5
        const x = ((i + 0.5 + pair * (stage % 1)) * stride) / 32 - 0.5
        const size = end ? (0.57 + stage * 0.48) * (1 - T.MathUtils.smoothstep(u, 0.88, 1)) : 0.49 * (1 - u)
        const lift = end ? 6 * x * x - 1.2 : 1.55 + 1.12 * Math.sin(i * 2.39)
        const gather = end ? T.MathUtils.smoothstep(u, 0, 0.65) : u
        m.makeScale(size, size, size).setPosition(
          from.x * (1 - gather) + x * (end ? 9 : 4) * (1 - u),
          from.y * (1 - gather) + gather * 4.6 + Math.sin(u * Math.PI) * lift,
          -from.z * (1 - gather) - 8 * gather,
        )
        sparks.setMatrixAt(i, m)
      }
      // The last pair ignites two fans of glints. Keep them out at the
      // edges of the portal as the player runs through the center.
      if (end && u > 0.56) {
        const v = (u - 0.56) / 0.44
        let next = sparks.count
        for (const side of [-1, 1]) {
          for (let i = 0; i < 7; i++) {
            const d = 1 - (1 - v) ** 3
            const x = side * d * (5.4 + ((i * 3) % 7) * 0.91)
            const y = 3.4 + d * (1.1 + i * 0.97) - v * v * 3.8
            const z = -8 + 1.9 * d * Math.cos(i * 4)
            const s = Math.sin(v * Math.PI) * (i % 2 ? 1.42 : 2.9)
            sparks.setMatrixAt(next++, m.makeScale(s, 0.24 * s, 0.24 * s).setPosition(x, y, z))
            sparks.setMatrixAt(next++, m.makeScale(0.24 * s, 1.27 * s, 0.24 * s).setPosition(x, y, z))
          }
        }
        sparks.count = next
      }
      sparks.instanceMatrix.needsUpdate = true
    }
  }
}
