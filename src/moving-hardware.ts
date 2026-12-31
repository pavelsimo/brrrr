import * as T from 'three'
import { add, batch, box, black, steel, copper, metal, bright, drum, hoop, tau } from './geometry.ts'
import { inlay } from './deck.ts'
import type { Surface } from './course.ts'
import { readouts } from './lift-gauges.ts'

const porcelain = metal(0xffe6b9, 0.21, 0.23),
  glass = metal(0x121322, 0.48, 0.13)
const brass = metal(0xe9a332, 0.72, 0.24),
  chrome = metal(0xb9c9dd, 0.81, 0.19)
const yellow = metal(0xffac11, 0.41, 0.31),
  enamel = metal(0x137677, 0.39, 0.26)
const pulse = bright(0x87ffef, 1.35),
  amber = bright(0xffa641, 1.4)
const lacquer = metal(0xad4023, 0.45, 0.24)
const ink = new T.Color(0x172b44)
const actuator = new T.CylinderGeometry(0.13, 0.13, 0.06, 6)

// A sprung piano key. One end disappears into the register and the other
// projects over a contact spring. The illuminated stops reflect bankKeys.
export function manual(g: T.Group, s: Surface, moving: boolean) {
  const w = s.w!,
    d = s.d!
  const idx = Number(s.id.slice(-1)) || 0
  const hand = idx % 2 ? 1 : -1
  const x = moving ? 0 : s.x,
    y = moving ? 0 : s.y,
    z = moving ? 0 : -s.z
  function cap(
    m: T.Material,
    width: number,
    h: number,
    depth: number,
    dx: number,
    dy: number,
    dz: number,
    r = 0.09,
  ) {
    return box(g, m, width, h, depth, x + dx, y + dy, z + dz, r)
  }
  cap(glass, w - 0.5, 1.07, d - 0.28, 0, -0.96, 0, 0.24)
  cap(brass, w, 0.22, d, 0, -0.56, 0)
  cap(porcelain, w - 0.12, 0.53, d - 0.15, 0, -0.267, 0, 0.15)
  // A raised accidental and its narrow brass joint on the hinged end.
  const tail = hand * (w / 2 - 0.59)
  cap(glass, 1.12, 0.71, d - 0.02, tail, -0.295, 0, 0.13)
  cap(brass, 0.085, 0.044, d - 0.31, tail - hand * 0.63, 0.006, 0, 0.015)
  cap(brass, 0.82, 0.59, d - 0.02, -tail - hand * 0.11, -0.29, 0)
  cap(black, 0.4, 0.06, d - 0.68, -tail - hand * 0.11, 0.015, 0)
  for (const end of [-1, 1]) {
    cap(brass, 0.55, 0.09, 0.38, tail, 0.068, end * (d * 0.5 - 0.51))
    cap(black, w - 1.42, 0.09, 0.06, 0, -0.78, end * (d * 0.5 - 0.126), 0)
    cap(pulse, w - 2.15, 0.095, 0.07, 0, -1, end * (d * 0.5 - 0.113), 0)
    for (const side of [-1, 1]) {
      add(g, new T.Mesh(actuator, chrome), x + side * (w * 0.5 - 0.61), y + 0.105, z + end * (d * 0.5 - 0.5))
    }
  }
  for (const side of [-1, 1]) {
    const dx = x + side * w * 0.24
    const pts = Array.from(
      { length: 61 },
      (_, i) =>
        new T.Vector3(
          dx + Math.cos((i * tau) / 15) * 0.79,
          y - 1.6 - i * 0.063,
          z + Math.sin((i * tau) / 15) * 0.79,
        ),
    )
    add(g, new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 68, 0.146, 7, false), copper))
    drum(g, glass, 0.59, 4.35, 0, 20).position.set(dx, y - 3.49, z)
    for (const dy of [-1.6, -5.45]) drum(g, brass, 1.1, 0.37, 0, 24).position.set(dx, y + dy, z)
  }
  cap(glass, w - 0.8, 0.73, 3.55, 0, -5.87, 0, 0.21)
  cap(brass, w - 1, 0.24, 3.46, 0, -6.31, 0)
  for (let i = 0; i < 5; i++) cap(lacquer, 0.056, 0.02, d * 0.59, (i - 2) * 0.185, 0.006, 0, 0)
  // Graduated, engraved pitch bars. One lamp for each key of the late octave.
  if (!moving) {
    for (let i = 0; i < 8; i++) {
      cap(glass, 0.5, 0.031, 0.42, (i - 3.5) * 0.59, 0.01, d * 0.33, 0.017)
      cap(i === idx ? pulse : brass, 0.3, 0.04, 0.22, (i - 3.5) * 0.59, 0.026, d * 0.33, 0.015)
    }
  } else if (s.id.startsWith('bank')) readouts(g, s, true)
  inlay(g, x, y + 0.015, -z, 0, ink, 'forward', 2.94, 3.18)
}

export function hydraulic(g: T.Group, s: Surface) {
  const w = s.w!,
    d = s.d!
  // All top fittings stay inside the piston footprint, including the
  // compact jacks in the upper works.
  box(g, black, w - 0.35, 1.65, d - 0.38, 0, -0.99, 0, 0.29)
  box(g, steel, w - 0.13, 0.44, d - 0.11, 0, -0.91, 0, 0.16)
  box(g, yellow, w, 0.78, d, 0, -0.39, 0, 0.19)
  box(g, black, w - 1.33, 0.16, d - 1.6, 0, -0.064, 0, 0.08)
  box(g, enamel, w - 1.64, 0.15, d - 1.92, 0, -0.053, 0, 0.07)
  for (const side of [-1, 1]) {
    const x = (w / 2 - 0.54) * side
    box(g, black, 0.28, 0.036, d - 2.24, x, 0.01, 0)
    box(g, pulse, 0.122, 0.056, d - 2.66, x, 0.02, 0)
    for (const end of [-1, 1]) {
      const z = (d / 2 - 0.48) * end
      box(g, steel, 0.91, 1.26, 0.93, x, -0.53, z, 0.13)
      drum(g, black, 0.31, 0.06, 0, 12).position.set(x, 0.12, z)
      drum(g, chrome, 0.235, 0.12, 0, 6).position.set(x, 0.15, z)
      box(g, black, 0.23, 0.043, 0.047, x, 0.21, z)
    }
    for (let n = -Math.floor((w - 3) / 1.24); n <= Math.floor((w - 3) / 1.24); n++) {
      box(g, black, 0.26, 0.74, 0.048, n * 0.62, -0.43, side * d * 0.5).rotation.z = -0.42
    }
    box(g, amber, w * 0.48, 0.12, 0.08, 0, -1.23, side * (d / 2 - 0.17))
  }
  for (const [r, h, at, m] of [
    [2.28, 0.6, -1.94, steel],
    [1.98, 0.33, -2.36, yellow],
    [1.47, 6.8, -5.6, chrome],
    [1.56, 0.36, -6.35, black],
    [1.73, 0.34, -6.71, brass],
  ] as const)
    drum(g, m, r, h, at, 32)
  for (const sign of [-1, 1]) {
    drum(g, chrome, 0.27, 5.4, 0, 12).position.set(sign * 2.35, -4.23, 0)
    drum(g, black, 0.41, 2.1, 0, 12).position.set(sign * 2.35, -5.71, 0)
    for (let i = 0; i < 3; i++) hoop(g, brass, 0.41, 0.074).position.set(sign * 2.35, -4.72 - i * 0.24, 0)
  }
  if (s.id.startsWith('piston')) readouts(g, s, false)
  inlay(g, 0, 0.034, 0, 0, pulse.color, 'forward', Math.min(3.43, w - 3.8), 3.12)
}

const foldCore = metal(0x254285, 0.4, 0.2),
  leaf = metal(0xc54668, 0.57, 0.24),
  foldLight = bright(0x67faff, 1.45)
// A rigid spine and two sliding leaves. Scale only the web between the
// mouldings, so seams, arrows and edge strips stay legible at minimum width.
export function foldingDeck(root: T.Group, full: Surface) {
  const d = full.d!
  const spine = add(root, new T.Group())
  box(spine, black, 2.76, 0.86, d, 0, -0.47, 0, 0.16)
  box(spine, foldCore, 2.74, 0.26, d - 0.18, 0, -0.13, 0, 0.11)
  for (const sign of [-1, 1]) {
    box(spine, foldLight, 0.093, 0.045, d - 0.46, sign * 1.22, 0, 0)
    box(spine, leaf, 2.66, 0.47, 0.3, 0, -0.53, sign * (d / 2 - 0.12), 0.065)
  }
  inlay(spine, 0, 0, 0, 0, foldLight.color, 'pinch', 2.22, 3.5)
  batch(spine)
  const leaves = [-1, 1].map((side) => {
    const web = add(root, new T.Group()),
      tip = add(root, new T.Group())
    box(web, foldCore, 1, 0.54, d - 0.28, 0, -0.28, 0, 0.08)
    for (let k = 0; k < 6; k++) {
      const x = side * ((k + 0.5) / 6 - 0.5)
      box(web, k % 2 ? leaf : lacquer, 0.162, 0.26, d - 0.49, x, -0.13, 0, 0.05)
      box(web, foldLight, 0.012, 0.04, d * 0.74, x + side * 0.053, 0, 0)
    }
    for (const end of [-1, 1]) box(web, black, 1, 0.44, 0.34, 0, -0.63, end * (d / 2 - 0.22))
    box(tip, leaf, 0.35, 0.82, d, 0, -0.41, 0, 0.13)
    box(tip, foldLight, 0.13, 0.06, d - 0.52, 0, 0.005, 0)
    for (const end of [-1, 1]) box(tip, amber, 0.22, 0.46, 0.17, 0, -0.44, end * (d / 2 - 0.06))
    batch(web)
    batch(tip)
    return { web, tip, side }
  })
  const update = (s: Surface) => {
    const extension = Math.max(0.001, s.w! * 0.5 - 1.68)
    spine.scale.z = s.d! / d
    for (const { web, tip, side } of leaves) {
      tip.scale.z = spine.scale.z
      web.scale.set(extension, 1, spine.scale.z)
      web.position.x = side * (1.34 + 0.5 * extension)
      tip.position.x = side * (s.w! * 0.5 - 0.175)
    }
  }
  update(full)
  return update
}
