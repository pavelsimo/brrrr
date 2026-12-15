import * as T from 'three'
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
  return { root, rim, sides, fold }
}

export class GlideView {
  root = new T.Group()
  private pad = add(this.root, launcher())
  private craft?: ReturnType<typeof glider>
  private gates: ReturnType<typeof gate>[] = []
  private streams = new Exhaust()
  private tips = add(this.root, new T.Group())
  constructor() {
    this.root.add(this.streams.mesh)
  }
  update(g: Game, p: T.Vector3, camera: T.Camera, reduced: boolean) {
    const flight = g.glide
    const path = g.paths.find(({ pad }) => g.p.z > pad.z - 32 && g.p.z < pad.z + 6)
    this.pad.visible = !!path
    if (path) this.pad.position.set(path.pad.x, path.pad.y, -path.pad.z)
    for (const gate of this.gates) gate.root.visible = false
    if (!flight) {
      if (this.craft) this.craft.root.visible = false
      this.streams.clear()
      return
    }
    if (!this.craft) {
      this.craft = glider()
      this.root.add(this.craft.root)
    }
    const { root, wings } = this.craft
    const t = g.tick / HZ
    const fold = g.tight
    const age = flight.u
    const reveal = T.MathUtils.smoothstep(age, 0, 0.09) * (1 - T.MathUtils.smoothstep(age, 0.91, 1))
    root.visible = true
    root.position.copy(p)
    root.position.y += 0.1
    root.scale.setScalar(reveal)
    root.rotation.z = reduced ? 0 : -flight.bank * 0.057
    root.rotation.x = reduced ? 0 : Math.min(0.25, Math.max(-0.25, g.v.y * 0.027))
    for (const w of wings) {
      w.rotation.y = -w.scale.x * fold * 1.03
      w.rotation.z = w.scale.x * (0.06 + fold * 0.29)
    }
    if (reduced) this.streams.clear()
    else {
      this.tips.position.copy(root.position)
      this.tips.position.y += 0.42 + fold * 0.9
      this.tips.rotation.copy(root.rotation)
      this.tips.scale.set((5.3 - 4.1 * fold) * reveal, 1, (3.75 + 5.25 * fold) * reveal)
      this.streams.update(this.tips, camera, t, 1.64 * reveal, 0x16e9ff)
    }
    for (const q of flight.gates) {
      const dt = q.tick === undefined ? 0 : (g.tick - q.tick) / HZ
      if (dt > 0.32) continue
      let m = this.gates.find((s) => !s.root.visible && s.fold === q.fold)
      if (!m) {
        m = gate(q.fold)
        this.root.add(m.root)
        this.gates.push(m)
      }
      m.root.visible = true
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
