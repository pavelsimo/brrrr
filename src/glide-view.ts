import * as T from 'three'
import { shotTicks, type Glide } from './glide.ts'
import { HZ } from './course.ts'
import type { Game } from './sim.ts'
import { Exhaust } from './motion-fx.ts'
import { add, batch, black, box, bright, copper, drum, halo, hoop, metal, steel, tau } from './geometry.ts'

const cyan = bright(0x24eeff, 1.66)
const honey = bright(0xffaf20, 1.72)
const pearl = bright(0xffffeb, 1.45)
const blue = metal(0x1774fa, 0.27, 0.19)
const ivory = metal(0xf6f1dc, 0.18, 0.28)
const coral = metal(0xf84a28, 0.26, 0.21)
const dark = metal(0x0b2659, 0.43, 0.29)

// The same swept wing insignia appears on the launch pad and on the foil.
function badge(g: T.Group, material: T.Material, y: number) {
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const length = 1.69 - 0.31 * i
      box(
        g,
        material,
        length,
        0.09,
        0.27,
        sign * (0.39 + length * 0.43),
        y,
        (i - 1) * 0.43,
        0.045,
      ).rotation.y = sign * 0.42
    }
  }
  box(g, pearl, 0.58, 0.1, 0.58, 0, y, 0.18, 0.05).rotation.y = Math.PI / 4
}

function launcher() {
  const root = new T.Group()
  drum(root, black, 2.38, 0.14, 0.07, 36)
  drum(root, blue, 2.25, 0.04, 0.15, 36)
  hoop(root, cyan, 2.29, 0.075, 0.17)
  hoop(root, pearl, 2.09, 0.029, 0.17)
  badge(root, pearl, 0.2)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (2.43 + i * 0.4)
      box(root, dark, 0.68, 0.18, 2.4 - i * 0.54, x, 0.1, 0.17 - i * 0.35, 0.08).rotation.y = s * 0.3
      box(root, cyan, 0.22, 0.08, 1.75 - i * 0.38, x, 0.19, 0.17 - i * 0.35, 0.04).rotation.y = s * 0.3
    }
    halo(root, 0x24ddff, 3.8, 0.48, s * 2.7, 0.34)
  }
  batch(root)
  return root
}

// The glider is built in 07's local frame, with its leading edge toward -Z.
// Fins hinge aft as the pack gathers, leaving the central turbine exposed.
function foil() {
  const root = new T.Group()
  const profile = new T.Shape()
  profile.moveTo(0, -1.34)
  profile.lineTo(3.83, 0.45)
  profile.quadraticCurveTo(4.6, 0.89, 4.14, 1.52)
  profile.lineTo(2.35, 1.25)
  profile.lineTo(0, 0.82)
  profile.closePath()
  const shape = new T.ExtrudeGeometry(profile, {
    depth: 0.14,
    bevelSegments: 2,
    bevelSize: 0.08,
    bevelThickness: 0.08,
  })
  add(root, new T.Mesh(shape, ivory), 0, 0.12).rotation.x = Math.PI / 2
  box(root, blue, 4.3, 0.18, 0.29, 1.96, 0.11, -0.36, 0.08).rotation.y = -0.44
  box(root, cyan, 3.87, 0.14, 0.099, 2.06, 0.16, -0.33, 0.04).rotation.y = -0.44
  box(root, coral, 3.7, 0.16, 0.46, 2, 0.135, 0.97, 0.08).rotation.y = -0.16
  box(root, dark, 1.19, 0.39, 1.91, 1.37, 0.07, 0.47, 0.14)
  box(root, blue, 0.94, 0.24, 1.81, 1.37, 0.28, 0.39, 0.1)
  for (let i = 0; i < 4; i++) box(root, cyan, 0.73, 0.09, 0.14, 1.37, 0.39, 0.93 - 0.33 * i, 0.035)
  box(root, coral, 0.24, 1.18, 1.45, 3.99, 0.43, 1, 0.1).rotation.x = 0.36
  box(root, pearl, 0.28, 0.19, 1.35, 3.99, 0.69, 1.12, 0.08).rotation.x = 0.36
  const motor = drum(root, steel, 0.37, 1.82, 0, 20)
  motor.position.set(3.46, 0.13, 0.87)
  motor.rotation.x = Math.PI / 2
  for (const [z, mat] of [
    [1.55, copper],
    [1.73, dark],
    [1.84, cyan],
  ] as const) {
    const tube = drum(root, mat, 0.43, 0.16, 0, 20)
    tube.position.set(3.46, 0.13, z)
    tube.rotation.x = Math.PI / 2
  }
  halo(root, 0x0eeaff, 2.4, 0.84, 3.46, 0.14, 1.96)
  batch(root)
  return root
}

function glider() {
  const root = new T.Group()
  box(root, blue, 1.74, 0.62, 2.76, 0, 0, -0.19, 0.29)
  box(root, ivory, 1.43, 0.51, 2.76, 0, 0.16, -0.41, 0.25)
  box(root, coral, 0.41, 0.51, 2.78, 0, 0.24, -0.41, 0.18)
  for (const s of [-1, 1]) {
    box(root, steel, 0.52, 0.74, 1.51, s * 0.76, 0, 0.71, 0.2)
    box(root, cyan, 0.23, 0.37, 0.5, s * 0.76, 0, 1.39, 0.11)
    box(root, dark, 0.38, 0.4, 1.62, s * 0.84, 0.19, -1.02, 0.12)
    box(root, cyan, 0.26, 0.27, 0.49, s * 0.84, 0.19, -1.78, 0.08)
  }
  hoop(root, dark, 0.47, 0.13, 0, false).position.z = 1.13
  hoop(root, honey, 0.43, 0.071, 0, false).position.z = 1.27
  halo(root, 0xff9834, 2.18, 0.6, 0, 0, 1.28)
  batch(root)
  const wings = [-1, 1].map((s) => {
    const mesh = add(root, foil(), s * 0.47, 0, 0)
    mesh.scale.x = s
    return mesh
  })
  return { root, wings }
}

function gate(fold: boolean) {
  const root = new T.Group()
  const tint = fold ? cyan : honey
  const sides = [-1, 1].map((s) => {
    const group = add(root, new T.Group())
    const x = fold ? 1.54 : 3.37
    for (const dy of [-1, 1]) {
      const arm = box(group, black, 0.44, 1.48, 0.3, s * x, dy * 0.44, 0, 0.13)
      arm.rotation.z = dy * s * (fold ? -1 : 1) * 0.76
      box(group, tint, 0.25, 1.39, 0.41, s * x, dy * 0.44, 0.07, 0.11).rotation.z = arm.rotation.z
    }
    for (let i = 0; i < 3; i++) {
      const r = fold ? 2.54 : 4.29
      const x = s * (r + Math.sin(i * 0.54) * 0.51)
      const y = 1.39 * (i - 1)
      box(group, blue, 0.55, 0.97, 0.48, x, y, 0, 0.12)
      box(group, pearl, 0.22, 0.73, 0.52, x, y, 0.05, 0.09)
    }
    halo(group, fold ? 0x00bfff : 0xff9b00, 4, 0.55, s * x)
    batch(group)
    return group
  })
  const rim = add(root, new T.Group())
  const w = fold ? 2.06 : 4.54
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24
    const piece = box(rim, tint, 0.22, 0.09, 0.12, w * Math.sin(a), 2.18 * Math.cos(a), 0, 0.04)
    piece.rotation.z = -Math.atan2(2.18 * Math.sin(a), w * Math.cos(a))
  }
  batch(rim)
  const bonus = add(root, new T.Group())
  if (!fold) {
    for (let j = 0; j < 3; j++) {
      const a = (j * tau) / 3
      const segment = add(bonus, new T.Mesh(new T.TorusGeometry(1, 0.036, 6, 26, 1.58), honey))
      segment.rotation.z = a
      const prize = add(
        bonus,
        new T.Mesh(new T.OctahedronGeometry(0.25), pearl),
        Math.cos(a + 1.58),
        Math.sin(a + 1.58),
        0,
      )
      prize.scale.set(0.25, 0.48, 1)
    }
    batch(bonus)
  }
  return { root, rim, sides, fold, bonus }
}

function airborneGuard() {
  const g = new T.Group()
  box(g, coral, 1.79, 1.28, 1.1, 0, 0, 0, 0.31)
  box(g, black, 1.58, 0.84, 0.42, 0, 0.08, 0.48, 0.19)
  for (const s of [-1, 1]) {
    box(g, honey, 0.53, 0.17, 0.15, s * 0.36, 0.12, 0.69, 0.07).rotation.z = s * 0.34
    box(g, dark, 0.54, 0.64, 1.13, s * 0.93, 0, 0, 0.14)
    box(g, honey, 0.36, 0.28, 0.48, s * 0.95, -0.23, 0.33, 0.11)
    box(g, ivory, 0.89, 0.17, 0.66, s * 1.35, 0.12, 0, 0.08).rotation.z = s * 0.46
    box(g, coral, 0.43, 0.5, 0.68, s * 0.47, -0.57, 0.13, 0.13)
  }
  hoop(g, honey, 0.5, 0.057, 0.72)
  batch(g)
  return g
}

function interceptor() {
  const root = new T.Group()
  const body = add(root, airborneGuard())
  const glow = halo(root, 0xff3228, 3.8, 0.52)
  const burst = add(root, new T.Group())
  hoop(burst, honey, 1, 0.055, 0, false)
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    box(burst, i % 2 ? pearl : honey, 0.09, 0.48, 0.1, 1.34 * Math.sin(a), 1.34 * Math.cos(a)).rotation.z = -a
  }
  batch(burst)
  const guns = [-1, 1].map((side) => {
    const gun = add(root, new T.Group())
    const beam = box(gun, cyan, 0.075, 0.075, 1)
    const bolt = box(gun, pearl, 0.17, 0.17, 1.6)
    const flash = halo(gun, 0x24eeff, 2.8, 0.9)
    return { side, gun, beam, bolt, flash }
  })
  return {
    root,
    update(drone: Glide['drones'][number], tick: number, p: T.Vector3, reduced: boolean) {
      const { x, y, z } = drone.p
      const distance = z + p.z
      const size = 0.9 * (1 - T.MathUtils.smoothstep(distance, 20, 32))
      const hit = drone.destroyed !== undefined
      const age = hit ? (tick - drone.destroyed!) / HZ : 0
      body.visible = !hit
      body.position.set(x, y, -z)
      body.scale.setScalar(size)
      body.rotation.z = reduced ? 0 : drone.side * Math.min(0.55, distance * 0.025)
      burst.visible = hit
      burst.position.copy(body.position)
      burst.scale.setScalar(reduced ? 0.85 : (0.65 + age * 6) * (1 - T.MathUtils.smoothstep(age, 0.12, 0.26)))
      glow.position.copy(body.position)
      glow.material.opacity = hit ? 0.8 * (1 - age / 0.26) : size * 0.55
      for (const { side, gun, beam, bolt, flash } of guns) {
        gun.visible = drone.fired !== undefined && !hit
        if (!gun.visible) continue
        const u = (tick - drone.fired!) / shotTicks
        gun.position.set(p.x + side * 0.84, p.y + 0.3, p.z - 1.88)
        gun.lookAt(body.position)
        const length = gun.position.distanceTo(body.position)
        bolt.position.z = length * u
        beam.scale.z = length * u
        beam.position.z = beam.scale.z / 2
        flash.material.opacity = reduced ? 0.4 : 1 - u
      }
    },
  }
}

// Emit along the visible ellipse and carry the flash with the accelerating
// wing. Leaving the particles on the gate would put them behind the camera.
function flare() {
  const root = new T.Group()
  const pieces = new T.InstancedMesh(new T.OctahedronGeometry(1), pearl, 42)
  pieces.frustumCulled = false
  root.add(pieces)
  const light = halo(root, 0xffcf2b, 12, 0.46)
  const wave = hoop(root, honey, 1, 0.037, 0, false)
  const mat = new T.Matrix4(),
    tint = new T.Color(),
    size = new T.Vector3()
  return {
    root,
    update(u: number, ice: boolean) {
      wave.material = ice ? cyan : honey
      wave.scale.set(2.4 + u * 7, 1.48 + u * 4, 1)
      wave.visible = u < 0.44
      light.material.color.setHex(ice ? 0x54faff : 0xffb335)
      light.material.opacity = 0.46 * (1 - u) ** 3
      for (let i = 0; i < 42; i++) {
        const a = (i * tau) / 42
        const r = 0.35 + 0.74 * Math.sqrt(u) + (i % 3) * 0.073
        const k = (1 - u * u) * (i % 3 ? 0.12 : 0.21)
        mat.makeRotationZ(-a + u * 2).scale(size.set(k, k * (i % 2 ? 1.8 : 3.3), k))
        mat.setPosition(6.6 * r * Math.sin(a), 4.3 * r * Math.cos(a), Math.sin(i * 2.7) * 1.6)
        pieces.setMatrixAt(i, mat)
        pieces.setColorAt(i, tint.setHex(i % 4 === 0 ? 0xffffff : ice ? 0x38ffed : 0xffb41f))
      }
      pieces.instanceMatrix.needsUpdate = true
      pieces.instanceColor!.needsUpdate = true
    },
  }
}

function encounter() {
  const root = new T.Group()
  const guards = [-1, 1].map(() => add(root, airborneGuard()))
  const alarm = bright(0xff2442, 1.65)
  const beams = [-1, 1].map(() => {
    const link = add(root, new T.Group())
    box(link, alarm, 1, 0.12, 0.12, 0, 0, 0)
    halo(link, 0xff2442, 2.64, 0.58)
    return link
  })
  const flash = flare()
  return {
    root,
    flash,
    update(g: Game, flight: Glide, p: T.Vector3, reduced: boolean) {
      const { sentry, impact, approach: u, gates } = flight
      // Show the pair above the trailing wing before they pounce. Their
      // tether breaks in the middle when the wing rolls through it.
      const dive = T.MathUtils.smoothstep(u, 0.68, 0.85)
      root.position.set(sentry.x, sentry.y + 4.65 - dive * 2.76, -sentry.z)
      const struck = impact >= 0
      const age = struck ? (g.tick - impact) / HZ : 0
      const evade = struck ? 0 : T.MathUtils.smoothstep(u, 0.84, 0.96)
      const arrival = T.MathUtils.smoothstep(u, 0.38, 0.57)
      const reach = 4.87 - 2.45 * dive
      const tether = arrival * (1 - evade) * (1 - T.MathUtils.smoothstep(age, 0, 0.095))
      for (const [j, m] of guards.entries()) {
        const s = j ? 1 : -1
        const z = age * 9.1
        const beam = beams[j]
        const width = reach * tether
        beam.visible = width > 0.03
        beam.scale.x = width
        beam.position.x = s * (reach - 0.5 * width)
        const recoil = T.MathUtils.smoothstep(age, 0, 0.41)
        const squash = Math.sin(Math.PI * T.MathUtils.smoothstep(age, 0, 0.14))
        const size = 1.18 * arrival * (1 - T.MathUtils.smoothstep(age, 0.25, 0.52))
        m.scale.set(size * (1 + 0.36 * squash), size * (1 - 0.64 * squash), size)
        m.position.set(
          s * (reach + (1 - arrival) * 6 + recoil * 8 + evade * 8),
          0.22 * Math.sin(g.tick * 0.043 + j) + 4.2 * recoil + evade * 2,
          -z,
        )
        m.rotation.z = s * (reduced ? 0 : 0.21 - 6.1 * recoil + 0.15 * Math.sin(g.tick * 0.052))
        m.rotation.x = reduced ? 0 : recoil * 3
        m.visible = age < 0.51 && u < 0.99
      }
      const last = gates[flight.next - 1]
      const tick = struck ? impact : last?.hit ? last.tick : undefined
      const dt = tick === undefined ? 1 : (g.tick - tick) / HZ
      const duration = !struck && flight.next === gates.length ? 0.19 : 0.39
      flash.root.visible = dt < duration && !reduced
      if (flash.root.visible) {
        flash.root.position.copy(p)
        flash.root.position.y += 0.7
        flash.root.position.z -= 1.34
        flash.update(dt / duration, !struck && !!last?.fold)
      }
    },
  }
}

export class GlideView {
  root = new T.Group()
  private pad = add(this.root, launcher())
  private craft?: ReturnType<typeof glider>
  private gates: ReturnType<typeof gate>[] = []
  private drones: ReturnType<typeof interceptor>[] = []
  private impact?: ReturnType<typeof encounter>
  private streams = new Exhaust()
  private tips = add(this.root, new T.Group())
  constructor() {
    this.root.add(this.streams.mesh)
  }
  update(g: Game, p: T.Vector3, camera: T.Camera, reduced: boolean, low: boolean) {
    const flight = g.glide
    const path = g.paths.find(({ pad }) => g.p.z > pad.z - 32 && g.p.z < pad.z + 6)
    this.pad.visible = !!path
    if (path) {
      const { from, pad } = path
      this.pad.position.set(pad.x, pad.y, -pad.z)
      // The outer fins extend 3.75 m either side. Keep them on the deck
      // even on Blackwell's narrow approach and Tesla's right lane.
      const room = from.w! / 2 - Math.abs(pad.x - from.x)
      this.pad.scale.setScalar(Math.min(1, (room - 0.15) / 3.75))
    }
    for (const gate of this.gates) gate.root.visible = false
    for (const drone of this.drones) drone.root.visible = false
    if (!flight) {
      if (this.craft) this.craft.root.visible = false
      if (this.impact) this.impact.root.visible = this.impact.flash.root.visible = false
      this.streams.clear()
      return
    }
    if (!this.craft) {
      this.craft = glider()
      this.root.add(this.craft.root)
    }
    if (!this.impact) {
      this.impact = encounter()
      this.root.add(this.impact.root, this.impact.flash.root)
    }
    this.impact.root.visible = true
    this.impact.update(g, flight, p, reduced)
    let active = 0
    for (const drone of flight.drones) {
      if (drone.passed || drone.p.z + p.z > 32) continue
      if (drone.destroyed !== undefined && g.tick - drone.destroyed >= 0.26 * HZ) continue
      if (!this.drones[active]) {
        const model = interceptor()
        this.drones.push(model)
        this.root.add(model.root)
      }
      const model = this.drones[active++]
      model.root.visible = true
      model.update(drone, g.tick, p, reduced)
    }
    const { root, wings } = this.craft
    const t = g.tick / HZ
    const fold = g.tight
    const reveal =
      T.MathUtils.smoothstep(g.p.z - flight.start.z, 0, 4) *
      T.MathUtils.smoothstep(flight.path.end - g.p.z, 0, 4)
    root.visible = true
    root.position.copy(p)
    root.position.y += 0.1 + (reduced ? 0 : 1 - Math.cos(flight.spin))
    root.scale.setScalar(reveal)
    root.rotation.z = reduced ? 0 : flight.spin - flight.bank * 0.057
    root.rotation.x = reduced ? 0 : Math.min(0.25, Math.max(-0.25, g.v.y * 0.027))
    for (const w of wings) {
      w.rotation.y = -w.scale.x * fold * 1.03
      w.rotation.z = w.scale.x * (0.06 + fold * 0.29)
    }
    if (reduced || low) this.streams.clear()
    else {
      this.tips.position.copy(root.position)
      this.tips.position.y += 0.42 + fold * 0.9
      this.tips.rotation.copy(root.rotation)
      this.tips.scale.set((5.3 - 4.1 * fold) * reveal, 1, (3.75 + 5.25 * fold) * reveal)
      const stunt = g.tick - flight.stuntTick < 50
      this.streams.update(this.tips, camera, t, (stunt ? 2.6 : 1.64) * reveal, stunt ? 0xffae20 : 0x16e9ff)
    }
    for (const [id, q] of flight.gates.entries()) {
      const dt = q.tick === undefined ? 0 : (g.tick - q.tick) / HZ
      if (dt > 0.32 || q.z - g.p.z > 56) continue
      let m = this.gates.find((s) => !s.root.visible && s.fold === q.fold)
      if (!m) {
        m = gate(q.fold)
        this.root.add(m.root)
        this.gates.push(m)
      }
      m.root.visible = true
      m.bonus.visible =
        !q.fold && id < flight.gates.length - 1 && !flight.path.stunts.has(id) && q.tick === undefined
      if (m.bonus.visible) {
        m.bonus.scale.set(3.62, 1.72, 1)
        for (const part of m.bonus.children) part.rotation.z = reduced ? 0 : t * 2.4
      }
      m.root.position.set(q.x, q.y + 0.93, -q.z)
      m.rim.scale.setScalar(1 + dt * (q.hit ? 6 : 1))
      m.rim.visible = dt < 0.17
      for (const [i, s] of m.sides.entries()) {
        const sign = i ? 1 : -1
        s.position.x = sign * (dt * 14 + (reduced ? 0 : Math.sin(t * 7) * 0.14))
        s.position.y = q.hit ? 5 * dt : -4 * dt
        s.scale.setScalar(1 - T.MathUtils.smoothstep(dt, 0.08, 0.32))
      }
    }
  }
}
