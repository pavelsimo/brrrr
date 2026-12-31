import { target as socketMarker } from './boss-signals.ts'
import { socketCharge, socketRadius } from './boss.ts'
import { crystalTier, gems as crystals } from './crystals.ts'
import * as T from 'three'
import { HZ } from './course.ts'
import type { Breaker, Counter } from './breakers.ts'
import type { Game } from './sim.ts'
import {
  add,
  batch,
  black,
  box,
  bright,
  copper,
  drum,
  halo,
  hoop,
  metal,
  mint as socketColor,
  shade,
  steel,
  tau,
} from './geometry.ts'

const yolk = bright(0xffaf1b, 1.65)
const hot = bright(0xff3d24, 1.7)
const spark = bright(0x5df4ff, 1.72)
const mint = bright(0x4dffcb, 1.4)
const pearl = bright(0xfff6d4, 1.6)
const lemon = metal(0xffb211, 0.19, 0.26)
const coral = metal(0xff3559, 0.22, 0.23)
const blue = metal(0x237de8, 0.17, 0.23)
const grape = metal(0x9341dc, 0.24, 0.26)
const enamel = metal(0xfaf2db, 0.16, 0.26)

function oval(g: T.Group, mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  const part = add(g, new T.Mesh(new T.SphereGeometry(1, 24, 16), mat), x, y, z)
  part.scale.set(w, h, d)
  return part
}

function chevrons(g: T.Group, mat: T.Material, up: number, y: number, z: number, size = 1) {
  for (const sign of [-1, 1]) {
    const x = sign * 0.24 * size
    const a = -sign * up * 0.58
    box(g, black, size * 0.8, size * 0.32, 0.09, x, y, z, 0.045).rotation.z = a
    box(g, mat, size * 0.67, size * 0.17, 0.13, x, y, z + 0.04, 0.06).rotation.z = a
  }
}

// Small beetles tuck in their thrusters on a hit. Their shells share a
// silhouette, while each counter has its own moving hardware and color.
function beetle(kind: Counter) {
  const g = new T.Group()
  const shell = kind === 'charge' ? blue : kind === 'lock' ? grape : coral
  const charge = kind === 'charge'
  const color = charge ? spark : yolk
  oval(g, shell, 0, 0, 0, 1.21, 0.86, 1.04)
  oval(g, black, 0, 0.01, 0.49, 1.09, 0.66, 0.72)
  for (const s of [-1, 1]) {
    oval(g, color, 0.35 * s, 0.14, 1.16, 0.12, 0.26, 0.07).rotation.z = -s * 0.19
    oval(g, pearl, 0.33 * s, 0.235, 1.215, 0.055, 0.09, 0.035)
    box(g, shell, 0.44, 0.13, 0.12, 0.38 * s, 0.4, 1.08, 0.06).rotation.z = s * 0.36
    for (let j = 0; j < 2; j++) {
      box(g, enamel, 0.14, 0.084, 0.09, s * (0.66 + j * 0.12), -0.07, 1.036 - j * 0.072, 0.04).rotation.z =
        0.45
    }
    const x = s * 0.68
    oval(g, steel, x, -0.57, 0.33, 0.33, 0.27, 0.5)
    oval(g, color, x, -0.65, 0.52, 0.2, 0.16, 0.35)
  }
  oval(g, shell, 0, -0.23, 1.15, 0.2, 0.11, 0.08)
  drum(g, black, 0.84, 0.22, 0.66, 32)
  drum(g, lemon, 0.78, 0.18, 0.8, 32)
  drum(g, black, 0.61, 0.06, 0.91, 32)
  hoop(g, color, 0.68, 0.081, 0.91)
  oval(g, color, 0, 0.96, 0, 0.47, 0.12, 0.47)
  oval(g, black, 0, 1.03, 0.07, 0.26, 0.09, 0.27)
  oval(g, pearl, -0.085, 1.126, 0.12, 0.093, 0.025, 0.093)
  if (kind === 'ram') {
    for (const s of [-1, 1]) {
      box(g, lemon, 0.94, 1.1, 1.29, 1.33 * s, 0, 0.78, 0.3)
      for (let j = 0; j < 3; j++) box(g, shell, 0.26, 0.56, 0.27, s * (1.02 + j * 0.31), 0.19, 1.32, 0.12)
      box(g, black, 0.17, 0.9, 1.16, 1.65 * s, 0, 0.58)
    }
  }
  batch(g)
  return g
}

function wing(kind: Counter) {
  const g = new T.Group()
  const color = kind === 'charge' ? spark : yolk
  if (kind === 'crown') {
    for (const s of [-1, 1]) {
      oval(g, grape, 0.74, 0.39 * s, 0, 0.84, 0.51, 0.22).rotation.z = s * 0.64
      oval(g, s === 1 ? yolk : spark, 0.97, 0.58 * s, 0.17, 0.24, 0.21, 0.084)
    }
  } else {
    box(g, steel, 0.74, 0.19, 0.61, 0.31, 0, 0, 0.07)
    oval(g, enamel, 0.75, 0.1, 0, 0.61, 0.24, 0.47)
    oval(g, color, 0.78, 0.25, 0, 0.37, 0.145, 0.31)
    box(g, black, 0.2, 0.21, 0.82, 0.41, 0.06, 0, 0.1)
    box(g, color, 0.06, 0.26, 0.74, 0.41, 0.069, 0, 0.03)
  }
  batch(g)
  return g
}

function moth(crowned: boolean) {
  const g = new T.Group()
  oval(g, crowned ? lemon : grape, 0, 0, 0, 0.68, 0.76, 0.6)
  oval(g, black, 0, 0.09, 0.38, 0.61, 0.53, 0.4)
  for (const s of [-1, 1]) oval(g, spark, s * 0.23, 0.17, 0.75, 0.083, 0.17, 0.05)
  if (crowned) {
    drum(g, lemon, 0.58, 0.27, 0.88, 16)
    hoop(g, yolk, 0.58, 0.05, 0.82)
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5
      const x = Math.sin(a) * 0.46,
        z = Math.cos(a) * 0.46
      add(g, new T.Mesh(new T.ConeGeometry(0.28, 0.53, 5), lemon), x, 1.21, z)
      oval(g, yolk, x, 1.48, z, 0.1, 0.1, 0.1)
    }
  }
  batch(g)
  for (const s of [-1, 1]) add(g, wing('crown'), s * 0.45, 0, 0).scale.x = s
  return g
}

const crystalColors = crystals.map(({ color }) => metal(color, 0.17, 0.23))
function crystal() {
  const g = new T.Group()
  for (const side of [-1, 0, 1]) {
    const shape = add(
      g,
      new T.Mesh(new T.OctahedronGeometry(), side ? spark : blue),
      side * 0.69,
      side ? -0.25 : 0,
    )
    shape.rotation.z = -0.35 * side
    shape.scale.set(side ? 0.34 : 0.91, side ? 0.78 : 1.55, 0.61)
  }
  for (const s of [-1, 1])
    for (const v of [-1, 1]) {
      box(g, mint, 0.18, 0.77, 0.18, s * 1.52, v * 0.23, 0.6, 0.07).rotation.z = -s * v * 0.72
    }
  box(g, pearl, 0.48, 0.48, 0.18, 0, 0, 0.58).rotation.z = Math.PI / 4
  batch(g)
  halo(g, 0x13baff, 4, 0.63)
  return g
}

function coolant() {
  const g = new T.Group()
  box(g, spark, 8.4, 0.37, 0.41, 0, -0.72)
  box(g, pearl, 8.4, 0.11, 0.52, 0, -0.61)
  for (const s of [-1, 1]) {
    box(g, black, 0.95, 1.38, 1.52, s * 4.27, -0.2, 0, 0.26)
    for (let i = 0; i < 3; i++) box(g, spark, 0.73, 0.12, 0.23, s * 4.27, 0.1 - i * 0.29, 0.72)
    halo(g, 0x179eff, 5, 0.74, s * 2.35, -0.6)
  }
  for (let i = -6; i <= 6; i++) add(g, new T.Mesh(new T.SphereGeometry(0.31, 8, 6), spark), i * 0.6, -0.31)
  chevrons(g, yolk, 1, 0.47, 0, 1.52)
  batch(g)
  return g
}

function aperture(kind: Counter) {
  const g = new T.Group()
  const high = kind !== 'low'
  const color = high ? yolk : mint
  hoop(g, black, 1.56, 0.19, 0, false)
  hoop(g, color, 1.56, 0.119, 0, false).position.z = 0.15
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    box(
      g,
      i % 2 ? copper : enamel,
      0.48,
      0.32,
      0.36,
      Math.sin(a) * 1.69,
      Math.cos(a) * 1.69,
      0.01,
      0.07,
    ).rotation.z = -a
  }
  chevrons(g, color, high ? 1 : -1, 1.64, 0.34)
  if (kind === 'rise') {
    oval(g, black, 0, 0, 0, 0.62, 0.62, 0.55)
    oval(g, color, 0, 0.07, 0.29, 0.48, 0.44, 0.41)
    oval(g, black, 0, 0.07, 0.61, 0.28, 0.29, 0.16)
    oval(g, pearl, -0.11, 0.17, 0.75, 0.1, 0.11, 0.065)
  }
  batch(g)
  return g
}

function breakerModel(kind: Counter) {
  if (kind === 'rise' || kind === 'high' || kind === 'low') return aperture(kind)
  if (kind === 'crown') return moth(true)
  if (kind === 'crystal') return crystal()
  if (kind === 'wave') return coolant()
  return beetle(kind)
}

function burst() {
  const group = new T.Group()
  hoop(group, mint, 1, 0.045)
  hoop(group, pearl, 0.91, 0.021)
  return group
}

const shadow = new T.MeshBasicMaterial({
  color: 0x09112a,
  transparent: true,
  opacity: 0.85,
  map: shade,
  depthWrite: false,
})
const shard = new T.OctahedronGeometry(0.19)
const plane = new T.PlaneGeometry(3.2, 2.4).rotateX(-Math.PI / 2)

function build(kind: Counter) {
  const group = new T.Group()
  const socket = kind === 'socket' ? socketMarker(group, socketRadius, socketColor) : undefined
  const body = add(group, socket ? new T.Group() : breakerModel(kind))
  const arrow = kind === 'eye' ? add(group, new T.Group()) : undefined
  const sight = kind === 'eye' ? add(group, new T.Group(), 0, 1.12) : undefined
  if (sight) {
    for (let j = 0; j < 4; j++) {
      const arc = new T.RingGeometry(0.94, 1.06, 10, 1, (j * tau) / 4 + 0.21, tau / 4 - 0.42)
      add(sight, new T.Mesh(arc, yolk)).rotation.x = -Math.PI / 2
    }
    batch(sight)
  }
  if (arrow) {
    chevrons(arrow, yolk, -1, 1.84, 0, 1.33)
    batch(arrow)
  }
  const wings = ['eye', 'charge', 'lock'].includes(kind)
    ? [-1, 1].map((s) => {
        const mesh = add(body, wing(kind), s * 0.91, 0.04, 0)
        mesh.scale.x = s
        return mesh
      })
    : []
  const decoys = kind === 'crown' ? [-1, 0].map(() => add(group, moth(false))) : []
  const shade = add(group, new T.Mesh(plane, shadow))
  const ring = add(group, burst())
  const gems = Array.from({ length: 14 }, (_, i) => add(group, new T.Mesh(shard, i % 3 ? yolk : mint)))
  const bolt = kind === 'charge' ? add(group, new T.Group()) : undefined
  if (bolt) {
    oval(bolt, pearl, 0, 0, 0, 0.28, 0.28, 0.28)
    hoop(bolt, spark, 0.44, 0.07, 0, false)
    halo(bolt, 0x20dbff, 3.8, 1)
  }
  const lock = kind === 'lock' ? add(group, new T.Group()) : undefined
  if (lock) {
    hoop(lock, hot, 1.67, 0.08)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4
      box(lock, hot, 0.14, 0.06, 0.91, Math.sin(a) * 1.67, 0, Math.cos(a) * 1.67).rotation.y = a
    }
    batch(lock)
  }
  return { group, body, socket, wings, decoys, shade, ring, gems, bolt, lock, arrow, sight }
}

function animate(model: ReturnType<typeof build>, target: Breaker, g: Game, reduced: boolean) {
  const { group, body, wings, decoys, shade, ring, gems, bolt, lock, arrow } = model
  const { p, kind, base } = target
  const hit = Math.max(target.hit, target.bumped)
  const t = reduced ? 0 : g.tick / HZ
  const age = hit < 0 ? 0 : (g.tick - hit) / HZ
  const distance = p.z - g.p.z
  const escape = hit < 0 || bolt ? T.MathUtils.smoothstep(-distance, 0.5, 3) : 0
  const phase = t * 6 + base.z
  group.position.set(p.x, p.y, -p.z)
  model.socket?.(hit < 0, 0, 0, t, target.chargeTicks / socketCharge)
  const flung = wings.length > 0 || kind === 'ram'
  const squash = T.MathUtils.smoothstep(age, 0, 0.12)
  const swell = 1 + Math.sin(squash * Math.PI) * 0.3
  const scale = (1 - escape) * (1 - T.MathUtils.smoothstep(distance, 20, 25))
  body.visible = hit < 0 || (!reduced && age < (flung ? 0.51 : 0.16))
  body.scale.set(swell * scale, (1 - squash) * scale, swell * scale)
  body.position.set(0, -squash * 0.66, 0)
  if (arrow && model.sight) {
    // At close range the arrow would pass through 07. Fold it into a
    // contracting sight on the eye, then pop the casing away on impact.
    const sight = model.sight
    const approach = !g.ground && distance < 6 && distance > -1 && Math.abs(g.p.x - p.x) < 3.8
    sight.visible = hit < 0 && approach && g.p.y > p.y - 0.25
    sight.scale.setScalar(reduced ? 1.3 : 1 + 0.9 * T.MathUtils.smoothstep(distance, 1, 6))
    sight.rotation.y = t * 2.8
    arrow.visible = hit < 0 && distance > 1 && !sight.visible
    arrow.scale.setScalar(scale * T.MathUtils.smoothstep(distance, 1, 3))
    arrow.position.y = 0.12 * Math.sin(phase * 2)
  }
  shade.position.y = base.y + 0.115 - p.y
  shade.visible = body.visible && !model.socket && kind !== 'wave' && kind !== 'crystal'
  for (const w of wings) w.rotation.z = w.scale.x * (0.32 + Math.sin(phase * 3) * 0.38)
  if (flung) {
    // The compressed casing springs back, cartwheels off the line and
    // sheds its energy into the formation instead of blinking out.
    const recoil = T.MathUtils.clamp(target.bumped >= 0 ? age / 0.32 : (age - 0.09) / 0.42, 0, 1)
    const compression = squash * (1 - T.MathUtils.smoothstep(recoil, 0, 0.32))
    const turn = target.index % 2 ? 1 : -1
    const lift = Math.sin(Math.PI * recoil)
    const x = turn * 6.4 * recoil
    const z = -4.7 * recoil
    const size = scale * (1 - T.MathUtils.smoothstep(recoil, 0.47, 1))
    body.scale
      .set(1 + 0.38 * compression, 1 - 0.7 * compression + 0.26 * lift, 1 + 0.25 * compression)
      .multiplyScalar(size)
    body.position.set(x, 2.45 * lift - 0.68 * compression, z)
    body.rotation.set(
      -1.6 * lift,
      0.28 * Math.sin(phase * 0.52),
      Math.sin(phase) * 0.07 - turn * recoil * tau,
    )
    shade.visible &&= recoil < 0.18
  }
  if (kind === 'crystal') {
    body.rotation.y = Math.sin(phase * 0.53) * 0.42
    const tier = crystalTier(target.index)
    for (const part of body.children) {
      if (part instanceof T.Mesh && (part.material === blue || crystalColors.includes(part.material)))
        part.material = crystalColors[tier]
      if (part instanceof T.Sprite) part.material.color.setHex(crystals[tier].color)
    }
  }
  if (kind === 'crown') {
    for (const [i, moth] of [body, ...decoys].entries()) {
      if (i) {
        const q = target.wing(i - 2, g.tick)
        moth.position.set(q.x - p.x, q.y - p.y, -q.z + p.z)
        moth.scale.copy(body.scale).multiplyScalar(0.8)
        moth.visible = body.visible
      }
      for (const wing of moth.children)
        if (wing instanceof T.Group) wing.rotation.y = wing.scale.x * (0.6 + Math.sin(phase * 2 + i) * 0.6)
    }
  }
  if (bolt) {
    // Bank the beetle away while its spark stays in the pilot's lane.
    const bank = 1 - T.MathUtils.smoothstep(distance, 2.5, 6.5)
    const side = target.index % 2 ? 1 : -1
    body.position.x += side * 4.5 * bank
    body.position.y += 3.2 * bank
    body.rotation.z -= side * 0.4 * bank
    shade.position.x = body.position.x
    shade.scale.setScalar(1 - bank)
    const caught = target.caught >= 0
    bolt.visible = hit < 0 && distance > (caught ? -3 : -1)
    const u = caught ? 1 : T.MathUtils.smoothstep(12 - distance, 0, 10) * 0.83
    bolt.position.set((g.p.x - p.x) * u, 1 + u * (g.p.y - p.y + 0.88), distance * u)
    bolt.rotation.z = t * 4
    bolt.scale.setScalar(caught ? 1.32 : 1)
  }
  if (lock) {
    const q = target.lock ?? g.p
    lock.visible = hit < 0 && distance < 11 && distance > -2
    lock.position.set(q.x - p.x, base.y - p.y + 0.14, p.z - q.z)
    lock.rotation.y = target.lock ? 0 : t * 2
  }
  const live = target.hit >= 0 && age < 0.58
  ring.visible = live && age < 0.37
  const eye = kind === 'eye' && !reduced
  ring.position.y = eye ? 1.08 - squash * 0.85 : -0.65 + age * 1.6
  ring.scale.setScalar(eye ? 1 + 2.6 * (1 - (1 - age / 0.37) ** 3) : 0.55 + age * (reduced ? 2 : 8))
  for (const [i, gem] of gems.entries()) {
    gem.visible = live && !reduced
    if (!gem.visible) continue
    const u = age / 0.58
    const a = (tau * i) / gems.length
    const r = (2.7 + (i % 3) * 0.51) * Math.sin(Math.PI * u)
    gem.position.set(
      Math.sin(a) * r + (g.p.x - p.x) * u,
      Math.sin(Math.PI * u) * (1.12 + (i % 4) * 0.48) + (g.p.y - p.y + 0.56) * u,
      Math.cos(a) * r + (p.z - g.p.z) * u,
    )
    gem.rotation.set(a, u * 8, a + u * 5)
    const size = 1 - u * u
    gem.scale.set(size, size * 1.69, size)
  }
}

export class BreakerView {
  private models = new Map<Counter, ReturnType<typeof build>[]>()
  root = new T.Group()
  update(g: Game, reduced: boolean) {
    for (const models of this.models.values()) for (const m of models) m.group.visible = false
    if (g.boss.active || g.glide || g.tunnel) return
    for (const q of g.breakers.targets) {
      const dz = q.p.z - g.p.z
      const contact = Math.max(q.hit, q.bumped)
      if (dz > 25 || dz < -10 || (contact >= 0 && g.tick - contact > HZ * 0.6)) continue
      const models = this.models.get(q.kind) ?? []
      let model = models.find((m) => !m.group.visible)
      if (!model) {
        model = build(q.kind)
        this.root.add(model.group)
        models.push(model)
        this.models.set(q.kind, models)
      }
      model.group.visible = true
      animate(model, q, g, reduced)
    }
  }
}
