import { Scenery } from './batch.ts'
import * as T from 'three'
import { deckFace, housing, inlay } from './deck.ts'
import { roofGrate } from './grating.ts'
import type { Level } from './levels.ts'
import { grateHeight, intakeAt } from './turbines.ts'
import { sunrise } from './frame.ts'
import { highway, gates, shuttleAt, exitX, roofs, runway, type Surface } from './course.ts'
import {
  add,
  box,
  black,
  steel,
  copper,
  metal,
  bright,
  ice,
  mint,
  rose,
  amber,
  halo,
  batch,
  drum,
} from './geometry.ts'
const cyan = bright(ice, 1.3),
  green = bright(mint, 1.25),
  pink = bright(rose, 1.4),
  orange = bright(amber, 1.6),
  white = bright(0xffedcc, 1.6)
const trace = bright(0x356798),
  dark = metal(0x142440, 0.38, 0.43)
export function arrows(group: T.Group, x: number, y: number, z: number, angle: number, mat: T.Material) {
  for (const sign of [-1, 1])
    for (let n = 0; n < 3; n++) {
      const u = sign * 0.54,
        v = n * 0.63
      const arrow = box(
        group,
        mat,
        1.28,
        0.045,
        0.18,
        x + u * Math.cos(angle) + v * Math.sin(angle),
        y + 0.04,
        -z - u * Math.sin(angle) + v * Math.cos(angle),
      )
      arrow.rotation.y = angle - sign * 0.53
    }
}
// Point at the next deck. Where the road forks, mark each lane instead of
// leading straight into the gap between them.
export function guide(
  group: T.Group,
  s: Surface,
  terrain: readonly Surface[],
  z: number,
  mat: T.MeshBasicMaterial,
  launchZ?: number,
) {
  const edge = s.z + s.d! / 2
  // Leave the wing launcher a clear circle. On shorter decks put the
  // direction marks on its approach instead of underneath its insignia.
  const tip = launchZ !== undefined && edge - launchZ < 6.4 ? launchZ - 3.55 : edge - 1.6
  const ahead = terrain.filter((q) => {
    const front = q.z - (q.w ? q.d! / 2 : q.r)
    return q !== s && q.id !== 'dome' && front > edge - 1 && front < edge + 6
  })
  const clear = ahead.some((q) => Math.abs(q.x - s.x) < (q.w ? q.w / 2 : q.r) - 0.3)
  const tint = mat.color
  if (clear || ahead.length < 2) {
    const mark = launchZ === undefined ? z : tip
    inlay(group, s.x, s.y, mark - 0.63, 0, tint, 'forward', Math.min(3.12, s.w! - 0.72))
    return
  }
  // Place the choice near takeoff, clear of the starting pack. A pair
  // of landings on the same side only needs one set of chevrons.
  const reach = Math.max(0, Math.min(s.w! * 0.2, s.w! / 2 - 1.6))
  for (const side of [-1, 1]) {
    const target = ahead.find((q) => Math.sign(q.x - s.x) === side)
    if (!target) continue
    const x = s.x + side * Math.min(reach, Math.abs(target.x - s.x))
    const angle = Math.atan2(x - target.x, target.z - tip)
    inlay(group, x + 0.63 * Math.sin(angle), s.y, tip - 0.63 * Math.cos(angle), angle, tint)
  }
}
// A folded strip catches a highlight on its shoulder, then curls back
// under the socket. Share the profile across every connector in the course.
const contact = new T.ExtrudeGeometry(
  new T.Shape([
    new T.Vector2(0.055, 0.23),
    new T.Vector2(-0.056, 0.23),
    new T.Vector2(-0.132, 0.145),
    new T.Vector2(-0.132, -0.14),
    new T.Vector2(-0.083, -0.226),
    new T.Vector2(0.055, -0.226),
  ]),
  { depth: 0.322, bevelEnabled: false },
)
  .rotateY(Math.PI / 2)
  .translate(-0.161, 0, 0)

// A vent set back from the rolled lip. Deep steel clamps bridge the
// gap to the lower sill. Spacing follows the length of each side.
function plenum(group: T.Group, s: Surface, grate: number) {
  const w = s.w!,
    d = s.d!,
    x = s.x,
    y = s.y,
    z = -s.z
  housing(group, w - 0.74, 1.31, d - 0.74, x, y - 0.96, z, 0.13, grate)
  box(group, steel, w - 0.46, 0.18, d - 0.46, x, y - 1.53, z)
  box(group, black, w - 0.67, 0.13, d - 0.67, x, y - 1.68, z)
  for (const side of [-1, 1]) {
    for (const front of [true, false]) {
      const len = (front ? w : d) - 1.28
      const bays = Math.max(2, Math.round(len / 4.4))
      const offset = side * ((front ? d : w) * 0.5 - 0.27)
      for (let i = front ? 0 : 1; i <= (front ? bays : bays - 1); i++) {
        const pos = (i / bays - 0.5) * len
        const dx = x + (front ? pos : offset)
        const dz = z + (front ? offset : pos)
        const clamp = box(group, steel, front ? 0.39 : 0.36, 1.3, front ? 0.36 : 0.39, dx, y - 0.94, dz)
        const lean = Math.sign(pos) * 0.19
        if (front) clamp.rotation.z = lean
        else clamp.rotation.x = -lean
        box(group, copper, front ? 0.47 : 0.41, 0.18, front ? 0.41 : 0.47, dx, y - 0.94, dz)
      }
    }
  }
}

// Cantilever the wider service decks over a narrower core. The diagonal
// braces leave daylight under the sill and an uninterrupted view down
// either side of the shaft. All members join existing metal batches.
function trestle(group: T.Group, s: Surface) {
  const x = s.x,
    y = s.y,
    z = -s.z,
    w = s.w!,
    d = s.d!
  const depth = d - 2.2
  const core = w * 0.54
  const h = Math.max(9, y + 13)
  housing(group, core, h, depth, x, y - 3.65 - h * 0.5, z)
  box(group, black, core + 0.37, 2.1, depth - 0.53, x, y - 2.7, z)
  box(group, steel, core + 0.6, 0.37, depth + 0.2, x, y - 3.68, z)
  for (const sign of [-1, 1]) {
    for (const end of [-1, 1]) {
      const reach = w * 0.2
      const leg = box(
        group,
        steel,
        0.49,
        Math.hypot(reach, 2.1),
        0.59,
        x + sign * (core * 0.5 + reach * 0.45),
        y - 2.69,
        z + end * (depth * 0.5 - 0.48),
      )
      leg.rotation.z = -sign * Math.atan2(reach, 2.1)
    }
    box(group, copper, 0.21, 1.64, 0.25, x + sign * (core * 0.5 - 0.25), y - 2.61, z + depth * 0.5 - 0.18)
  }
  for (let n = 0; n < 4; n++) box(group, steel, core + 0.39, 0.21, depth + 0.4, x, y - 4.45 - 1.6 * n, z)
}

// Viewed from the lift, the feet of the two motor housings are ten
// metres overhead. Carry them down to the valley on open steel frames.
// The gap between the two rails leaves the distant city visible.
export function liftSupport(group: T.Group, height: number, strip: T.Material) {
  const top = -13.5
  const span = Math.max(34, height + 6)
  box(group, steel, 8.67, 0.53, 3.46, 0, top, -2.4)
  box(group, black, 6.4, 1.3, 2.92, 0, top - 0.82, -2.4)
  for (const side of [-1, 1]) {
    const brace = box(group, steel, 0.66, 4.3, 1.37, side * 2.95, top - 1.76, -2.45)
    brace.rotation.z = -side * 0.53
    const y = top - span * 0.5
    box(group, black, 1.17, span, 2.5, side * 1.78, y, -2.42)
    box(group, steel, 0.69, span, 0.49, side * 1.78, y, -1.13)
    box(group, strip, 0.135, 9.2, 0.08, side * 1.78, top - 6, -0.86)
  }
  for (let i = 0; i < 7; i++) {
    const y = top - 3.65 - i * 4.25
    box(group, steel, 4.97, 0.43, 2.97, 0, y, -2.29)
    box(group, black, 0.43, 5.37, 0.65, 0, y - 2.12, -1.65).rotation.z = i % 2 ? 0.7 : -0.7
  }
}

export function slab(group: T.Group, s: Surface, rim: T.MeshBasicMaterial, level?: Level) {
  const w = s.w!,
    d = s.d!,
    x = s.x,
    y = s.y,
    z = -s.z
  const grate = level ? roofGrate(level, s) : 0
  deckFace(group, rim, w, d, x, y, z, s.id, false, grate, level === 'tesla')
  if (grate) plenum(group, s, grate)
  else {
    housing(group, w - 0.2, 1.1, d - 0.2, x, y - 0.8, z, 0.24)
    for (const side of [-1, 1]) {
      box(group, steel, w * 0.94, 0.3, 0.11, x, y - 0.8, z + side * (d / 2 - 0.075))
    }
  }
  // The face seen across the gap is a GPU edge connector. Frame its
  // contact banks with two locking tabs and short landing beacons.
  const front = z + d / 2 - 0.072
  const pins = grate ? 0 : Math.floor((w - 2) / 0.59)
  for (let k = 0; k < pins; k++) {
    const tx = x + (k - (pins - 1) / 2) * 0.59
    if ((k + 3) % 7 === 0) box(group, black, 0.31, 0.29, 0.13, tx, y - 0.87, front + 0.03)
    else add(group, new T.Mesh(contact, copper), tx, y - 0.87, front)
  }
  for (const sign of [-1, 1]) {
    const tx = x + sign * (w / 2 - 0.52)
    box(group, steel, 0.75, 0.78, 0.16, tx, y - 0.83, front)
    box(group, black, 0.57, 0.56, 0.08, tx, y - 0.82, front + 0.07)
    box(group, rim, 0.38, 0.12, 0.09, tx, y - 0.7, front + 0.08)
    box(group, copper, 0.38, 0.12, 0.09, tx, y - 0.95, front + 0.08)
    if (grate) continue
    box(group, steel, 0.13, 0.46, d * 0.89, x + sign * (w / 2 - 0.07), y - 0.79, z)
    box(group, copper, 0.16, 0.09, d * 0.89, x + sign * (w / 2 - 0.07), y - 0.7, z)
  }
  const supported = !!grate && w >= 10
  if (supported) trestle(group, s)
  else if (level && w < 10 && d >= 1 && grateHeight(level, x, s.z) === undefined) {
    const h = y + 14.5
    const depth = Math.min(1.8, d * 0.7)
    if (h > 0) {
      box(group, steel, Math.min(1.8, w * 0.45), h, depth, x, y - 1.1 - h / 2, z)
      box(group, copper, Math.min(2.4, w * 0.7), 0.42, depth + 0.25, x, y - 1.42, z)
      return true
    }
  }
  return supported
}
export function board(scene: T.Group, finish: number) {
  const g = new Scenery(),
    shuttle = new T.Group()
  scene.add(g, shuttle)
  const x = exitX
  deckFace(g, orange, runway.w! - 0.45, runway.d! - 0.23, runway.x, runway.y + 0.008, -runway.z)
  slab(shuttle, { ...shuttleAt(0), x: 0, y: 0, z: 0 }, orange)
  batch(shuttle)
  for (const s of highway) {
    const rim = /west|east/.test(s.id)
      ? green
      : /link|pin/.test(s.id)
        ? pink
        : s.id === 'port'
          ? orange
          : cyan
    const supported = slab(g, s, rim, 'hopper')
    if (['sync', 'merge', 'sprint', 'port'].includes(s.id)) guide(g, s, highway, s.z + 3, rim)
    if (s.id === 'merge' && !supported) {
      for (const sign of [-1, 1])
        for (let n = 0; n < 6; n++) {
          const tx = s.x + sign * (s.w! / 2 - 1.6 - 0.28 * n)
          box(g, n % 2 ? steel : trace, 0.06, 0.02, s.d! * 0.35, tx, s.y + 0.012, -s.z + s.d! * 0.26)
          box(g, n % 2 ? steel : trace, 0.16, 0.02, 0.22, tx, s.y + 0.012, -s.z + s.d! * 0.085)
        }
    }
    if (!supported && s.w! >= 10) {
      housing(g, s.w! - 0.65, 23, s.d! - 0.75, s.x, s.y - 12.5, -s.z, 0.24)
      for (let j = 0; j < 8; j++) box(g, steel, s.w! - 0.5, 0.2, s.d! - 0.58, s.x, s.y - 2 - j * 2, -s.z)
    }
  }
  for (const i of [2, 4]) slab(g, roofs[i], cyan)
  for (const i of [1, 2, 4, 5]) {
    const roof = roofs[i]
    const side = i < 3 ? -1 : 1
    inlay(g, roof.x + side * 0.63, roof.y, roof.z, (side * Math.PI) / 2, cyan.color)
  }
  inlay(g, x, roofs[3].y, 36.37, 0, orange.color)
  inlay(g, -3, 1.88, 14.22, 1.28, green.color)
  inlay(g, 3.97, 1.88, 14.68, -1.62, pink.color)
  const barriers = barrierArt(scene, gates)
  // Banks and copper vias line the second half of the die.
  box(g, black, 98, 1, finish, x, -6, -36 - finish / 2)
  for (let i = 0; i < 80; i++) {
    const dx = i - 40
    box(g, i % 6 ? steel : trace, 0.26, 0.4, finish, x + dx, -5.36, -36 - finish / 2)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < (finish - 10) / 5.2; i++) {
      const z = -45 - i * 5.2,
        dx = x + side * (23 + 2 * Math.cos(i * 13))
      const h = 21 + 5 * Math.sin(i * 3.86 + side) + i * 0.24
      if (intakeAt('hopper', side, -z, 2.6)) continue
      box(g, black, 6, h + 7, 4.88, dx, h / 2 - 3.5, z, 0.17)
      for (let r = 0; r < 12; r++) {
        const y = h - 2 * r
        box(g, steel, 6.16, 0.19, 4.94, dx, y, z)
        box(g, (r + 3 * i) % 7 ? trace : cyan, 0.12, 0.19, 2.1, dx - side * 3.08, y - 1, z)
      }
      if (i % 3 === 0) {
        drum(g, steel, 1.28, h + 2, h / 2 - 6, 24).position.set(dx - side * 5, h / 2 - 6, z)
        for (let r = 0; r < 3; r++)
          drum(g, r === 1 ? cyan : copper, 1.34, 0.33, 0, 24).position.set(dx - side * 5, h - 6 - r * 0.6, z)
      }
      box(g, dark, 8, h + 17, 5, dx + side * 9, h / 2, z)
    }
  }
  for (let j = 0; j < 22; j++) {
    const h = 32 + 8 * Math.sin(j * 73)
    box(g, black, 4, h, 8, x + 4.4 * (j - 11), h / 2, -finish - 25)
    for (let i = 0; i < 8; i++)
      box(g, trace, 3, 0.12, 0.12, x + 4.4 * (j - 11), h - 2 - i * 2.2, -finish - 20.95)
  }
  for (const z of [60, 100, 137, 180])
    add(scene, new T.PointLight(z === 180 ? amber : ice, 440, 40), x, 26, -z)
  batch(g, 'course')
  return { shuttle, barriers, scenery: g }
}

export function barrierArt(scene: T.Group, gates: { x: number; y: number; z: number; width: number }[]) {
  return gates.map((gate) => {
    const g = new T.Group()
    scene.add(g)
    // Flush racing line and short luminous pylons leave both flanks open.
    for (const sign of [-1, 1]) {
      const edge = gate.x + (sign * gate.width) / 2
      box(g, black, 0.28, 0.1, 4, edge, gate.y + 0.03, -gate.z)
      box(g, orange, 0.16, 0.06, 3.94, edge, gate.y + 0.11, -gate.z)
      for (let j = 0; j < 3; j++) {
        const z = -gate.z + (j - 1) * 1.5
        box(g, steel, 0.36, 0.52, 0.43, edge, gate.y + 0.26, z, 0.07)
        box(g, orange, 0.32, 0.17, 0.39, edge, gate.y + 0.55, z, 0.06)
      }
    }
    arrows(g, gate.x, gate.y + 0.07, gate.z - 0.8, 0, orange)
    batch(g)
    return g
  })
}
let finishImage: T.CanvasTexture | undefined
export function goal(scene: T.Group, x: number, z: number, y: number) {
  const root = add(scene, new T.Group(), x, y, -z)
  const g = add(root, new T.Group())

  for (const side of [-1, 1]) {
    // Low beacons leave the full rack visible past the finish line.
    const x = side * 6.24
    box(g, black, 0.68, 2.31, 0.75, x, 1.06, 0.9, 0.14)
    box(g, steel, 0.85, 0.56, 1.2, x, 0.28, 0.9, 0.12)
    box(g, orange, 0.31, 1.14, 0.17, x, 1.23, 1.25, 0.06)
    box(g, white, 0.72, 0.22, 0.77, x, 2.02, 0.9, 0.068)
    halo(g, amber, 2.21, 0.24, x, 2.06, 1.32)
  }
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 2; j++)
      box(g, (j + i) % 2 ? white : black, 0.75, 0.03, 0.75, 0 + (i - 7.5) * 0.75, 0.03, j * 0.75 + 0.6)
  if (!finishImage) {
    finishImage = new T.CanvasTexture(sunrise())
    finishImage.magFilter = T.NearestFilter
    finishImage.colorSpace = T.SRGBColorSpace
  }
  // A small sunset display sits between the two teammate banks.
  add(
    root,
    new T.Mesh(
      new T.PlaneGeometry(7.6, 2.52),
      new T.MeshBasicMaterial({ map: finishImage, color: 0x9ca8d7 }),
    ),
    0,
    1.48,
    -4.58,
  )

  batch(g)
}
