import * as T from 'three'
import { finishLight } from './frame.ts'
import { Scenery } from './batch.ts'
import { add, batch, black, box, bright, copper, drum, halo, hoop, metal, steel, tau } from './geometry.ts'
import type { Game } from './sim.ts'
import type { Student } from './student.ts'

const { smoothstep } = T.MathUtils
const bankX = 5.84
const pitch = 1.33
const rowHeight = 1.26
const center = 5.91
const amberLed = 0xff9017
const bankColors = [0x33efff, 0xb0ff39]
const amber = bright(0xffa52f, 1.35)
const edge = metal(0x9badc2, 0.62, 0.28)
const intake = metal(0x213451, 0.44, 0.3)

// Every light has a clipped corner and a short return. A full rounded
// box would spend hundreds of triangles on each of the 96 tiny lights.
function light(w: number, h: number, r: number) {
  const x = w / 2,
    y = h / 2
  const outline = new T.Shape([
    new T.Vector2(-x + r, y),
    new T.Vector2(x - r, y),
    new T.Vector2(x, y - r),
    new T.Vector2(x, -y + r),
    new T.Vector2(x - r, -y),
    new T.Vector2(-x + r, -y),
    new T.Vector2(-x, -y + r),
    new T.Vector2(-x, y - r),
  ])
  return new T.ExtrudeGeometry(outline, { depth: 0.14, bevelEnabled: false })
}

export function victoryEyes() {
  const eyes = new T.Group()
  const ribbon = new T.PlaneGeometry(0.235, 0.075, 14)
  const p = ribbon.attributes.position
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i) / 0.1175
    p.setY(i, p.getY(i) * (1 - 0.49 * dx ** 4) + 0.079 - 0.144 * dx * dx)
  }
  for (const s of [-1, 1]) add(eyes, new T.Mesh(ribbon, amber), s * 0.187, 0.011, 0.767)
  batch(eyes)
  return eyes
}

// Swept, pitched blades spin behind the static bearing and its retaining ring.
function turbine(frame: T.Group, x: number, glow: T.MeshBasicMaterial, hue: number) {
  const y = 5.94
  const rotor = add(frame, new T.Group(), x, y, -0.07)
  const blade = new T.Shape()
    .moveTo(-0.2, 0.45)
    .quadraticCurveTo(-0.43, 1.25, 0.53, 2.32)
    .lineTo(0.98, 2.13)
    .quadraticCurveTo(0.3, 1.33, 0.09, 0.45)
    .closePath()
  const vane = new T.ExtrudeGeometry(blade, { depth: 0.09, bevelEnabled: false, curveSegments: 6 })
  for (let i = 0; i < 13; i++) {
    const a = (i * tau) / 13
    add(rotor, new T.Mesh(vane, edge)).rotation.set(0, -0.41, a, 'ZXY')
  }
  batch(rotor)
  box(frame, black, 6.05, 6.05, 1.3, x, y, -1.02, 0.47)
  for (const [r, w, mat] of [
    [2.77, 0.14, steel],
    [2.59, 0.045, glow],
    [2.43, 0.12, intake],
    [0.83, 0.084, steel],
    [0.64, 0.038, glow],
  ] as const) {
    hoop(frame, mat, r, w, y, false).position.set(x, y, 0.36)
  }
  const cap = drum(frame, black, 0.82, 0.6, y, 48)
  cap.position.set(x, y, 0.04)
  cap.rotation.x = Math.PI / 2
  for (let j = -1; j <= 1; j++) box(frame, glow, 0.12, 0.56, 0.065, x + j * 0.23, y, 0.39).rotation.z = -0.43
  halo(frame, hue, 5, 0.25, x, y, 0.53)
  return rotor
}

// 07 is the first thread and stays in the foreground with the other pilots.
// The remaining 31 bays take the actual crew meshes, one per lit socket.
export function gridView(root: T.Group, game: Game) {
  const c = game.course
  const port = c.terrain.find((s) => s.id === 'port')!
  const rack = add(root, new T.Group(), port.x, port.y, -c.finish - 4.8)
  const frame = add(rack, new Scenery())
  const hue = finishLight(game)
  const glow = bright(hue, 1.36)
  const rotors = [-8.97, 8.97].map((x) => turbine(frame, x, glow, hue))
  box(frame, black, 12.28, 6.34, 1.61, 0, 5.91, -0.71, 0.42)
  box(frame, black, 22.96, 2.98, 1.61, 0, 1.43, -0.74, 0.32)
  box(frame, steel, 11.84, 6.1, 0.58, 0, 5.91, 0, 0.31)
  box(frame, black, 11.12, 5.35, 0.26, 0, 5.91, 0.25, 0.13)
  for (const s of [-1, 1]) {
    const y = 5.91 + 2.87 * s
    box(frame, edge, 10.77, 0.23, 0.36, 0, y, 0.29, 0.088)
    box(frame, black, 4.12, 0.31, 0.23, 0, y, 0.44, 0.085)
    box(frame, glow, 3.75, 0.083, 0.18, 0, y, 0.55)
    box(frame, edge, 0.59, 5.88, 0.51, 5.76 * s, 5.91, 0.28, 0.18)
    box(frame, black, 0.42, 3.99, 0.23, 5.76 * s, 5.91, 0.51, 0.101)
    for (let i = 0; i < 12; i++)
      box(frame, copper, 0.24, 0.15, 0.24, 5.76 * s, 4.15 + 0.32 * i, 0.56).rotation.z = s * 0.46
    for (const y of [3.4, 8.42]) box(frame, glow, 0.14, 0.64, 0.14, 5.76 * s, y, 0.52)
    box(frame, steel, 3.87, 2.21, 0.72, s * bankX, 1.54, 0.02, 0.23)
    box(frame, black, 3.59, 1.95, 0.41, s * bankX, 1.54, 0.23, 0.17)
    box(frame, glow, 3.46, 0.076, 0.19, s * bankX, 0.38, 0.17)
    for (let j = 0; j < 8; j++)
      box(frame, steel, 0.2, 1.62, 0.28, s * (8.18 + j * 0.36), 1.54, 0.09).rotation.z = -s * 0.32
  }
  const lamps = add(rack, new T.InstancedMesh(light(1.19, 1.103, 0.11), bright(0xffffff), 32))
  const matrix = new T.Matrix4()
  const seats = Array.from({ length: 32 }, (_, i) => {
    const col = i % 8
    const row = i >> 3
    const x = (col - 3.5) * pitch
    const y = center + (1.5 - row) * rowHeight
    lamps.setMatrixAt(i, matrix.makeTranslation(x, y, 0.39))
    box(frame, intake, 1.07, 0.97, 0.19, x, y, 0.505)
    box(frame, black, 0.95, 0.82, 0.17, x, y, 0.55)
    return {
      position: rack.position.clone().add(new T.Vector3(x, y - 0.145, 0.98)),
      delay: row * 0.059 + Math.abs(col - 3.5) * 0.014,
    }
  })
  // The number painted on 07's back is left in the lead bay when it turns.
  const badge = add(rack, new T.Group(), -3.5 * pitch, center + 1.5 * rowHeight, 0.72)
  for (const s of [-1, 1]) {
    box(badge, amber, 0.32, 0.1, 0.09, -0.19, 0.249 * s)
    box(badge, amber, 0.1, 0.52, 0.09, -0.19 + 0.12 * s, 0)
  }
  box(badge, amber, 0.32, 0.105, 0.09, 0.2, 0.249)
  box(badge, amber, 0.11, 0.55, 0.09, 0.22, -0.048).rotation.z = -0.35
  batch(badge)
  // 08 and 09 keep their own banks. Unoccupied slots stay recessed and dark.
  const banks = add(rack, new T.InstancedMesh(light(0.319, 0.292, 0.056), bright(0xffffff), 64))
  for (const s of [-1, 1]) {
    for (let i = 0; i < 32; i++) {
      const x = s * bankX + ((i % 8) - 3.5) * 0.404
      const y = 1.54 + (1.5 - (i >> 3)) * 0.411
      banks.setMatrixAt(i + (s === 1 ? 32 : 0), matrix.makeTranslation(x, y, 0.46))
    }
  }
  batch(frame)
  const color = new T.Color()
  const counts = [0, 0, 0]
  let clock = 0
  function illuminate(time: number) {
    for (let i = 0; i < 32; i++) {
      const t = time - seats[i].delay
      const contact = smoothstep(t, 0.44, 0.513)
      const glint = contact * (1 - smoothstep(t, 0.53, 0.716))
      color.setHex(i < counts[0] ? amberLed : 0x243650)
      if (i < counts[0]) color.multiplyScalar(0.35 + contact * 0.86 + glint * 2.1)
      lamps.setColorAt(i, color)
      for (let j = 1; j <= 2; j++) {
        color.setHex(i < counts[j] ? bankColors[j - 1] : 0x1d2e48)
        if (i < counts[j]) color.multiplyScalar(0.18 + 0.58 * contact + glint)
        banks.setColorAt(i + (j - 1) * 32, color)
      }
    }
    lamps.instanceColor!.needsUpdate = banks.instanceColor!.needsUpdate = true
    for (const [i, fan] of rotors.entries()) fan.rotation.z = (i ? -1 : 1) * (clock * 2 + time * 5)
    badge.scale.setScalar(1 + 0.18 * Math.sin(smoothstep(time, 0.43, 0.69) * Math.PI))
  }

  return {
    seats,
    illuminate,
    update(g: Game, partner: Student | undefined, t: number, third?: Student) {
      if (!rack.visible) return
      clock = t
      counts[0] = g.lanes
      counts[1] = partner?.racing && !partner.out ? partner.game.lanes : 0
      counts[2] = third?.racing && !third.out ? third.game.lanes : 0
      illuminate(0)
    },
    rack,
  }
}
