import { spanAt, type Contour } from './contours.ts'
// Course space is right, forward, up (x, z, y). The renderer negates z.
import type { Mech } from './machinery.ts'
export const HZ = 120,
  speed = 12.2,
  gravity = 32,
  jump = 13.0,
  boost = 21.6,
  spin = 0.18
// Leave an open skyline above the lower road, including the chase arm and a jump.
export const upperDeck = 22
export type Point = { x: number; z: number; y: number }
export type Surface = Point & {
  id: string
  r: number
  w?: number
  d?: number
  contour?: Contour
  // Suspended decks leave a playable floor below their solid underside.
  overpass?: boolean
  // Rise to the receiving deck of a high spring, in metres.
  launchRise?: number
  tileStep?: number
  tileLift?: number
  mech?: Mech
  // Horizontal ferry stroke and the fully expanded size of a pulse pad.
  travel?: { center: number; range: number }
  full?: { w: number; d: number }
}
// Each lift meets its neighbour flush at the seam. Sample by position so
// braking holds the car still and reversing lowers it under the crew.
export function liftY(s: Surface, z: number) {
  if (!s.tileLift || !s.d) return s.y
  return s.y + s.tileLift * Math.max(0, Math.min(1, (z - s.z) / s.d + 0.5))
}

export function disc(id: string, x: number, z: number, y: number, r: number): Surface {
  return { id, x, z, y, r }
}
export function rect(id: string, x: number, z: number, y: number, w: number, d: number): Surface {
  return { ...disc(id, x, z, y, 0), w, d }
}
export const runway = rect('runway', -2.55, -7.55, 0.14, 6, 6)
export const spring = disc('spring', -2.55, -2.61, 0.14, 3.04)
export const deck = disc('deck', 0, 17, 1.85, 7.35)
export const spindle = disc('spindle', 0, 17, 2.1, 1.45)
export const steps = [
  disc('step1', -1.24, 3.63, 0.14, 1.38),
  disc('step2', -0.57, 6.51, 0.42, 1.38),
  disc('step3', 0.1, 9.39, 0.7, 1.38),
]
export const cones = [
  [7.95, 14.6],
  [10.94, 17.84],
  [12.71, 21.09],
  [12.54, 24.33],
  [10.5, 27.57],
  [7.42, 30.81],
].map(([x, z], i) => disc('cone' + (i + 1), x, z, 2.38 + 1.73 * i, 1.82))
export const roofs = [
  [-23.66, 26.32, 7.46],
  [-16.9, 31.79, 11.36],
  [-10.14, 35.45, 12.45],
  [-3.38, 37.27, 13.79],
  [3.38, 37.27, 13.2],
  [10.14, 35.45, 12.73],
  [16.9, 31.79, 8.66],
  [23.66, 26.32, 7.03],
].map(([x, z, y], i) => rect('0' + (i + 1), x, z, y, 6.26, 6.12))
export const vent = rect('vent', -3.38, 26.8, -3.42, 4.5, 4)
export const exitX = roofs[3].x
const x = exitX
// The east bank climbs in shallow steps for a continuous run. Its
// outside arc leaves a clear channel around the narrow centre jumps.
const bend = [1.5, 3.9, 6.4, 8.4, 7.5, 5, 2.5]
const pitch = 25 / bend.length
const chicane = bend.map((x, i) =>
  rect(
    'eastBend' + i,
    x,
    56 + pitch * (i + 0.5),
    13.79 + (1.81 * (i + 1)) / bend.length,
    i === 0 ? 4.8 : 6.4,
    pitch,
  ),
)
export const highway = [
  rect('bus', x, 48.2, 13.79, 11, 15.6),
  rect('link', x, 63, 14.7, 3.1, 9),
  rect('link2', x, 75.25, 15.6, 3.1, 11.5),
  // Leave a jump at the fork, then meet sync flush on the return.
  rect('west', x - 8, 60.25, 14.3, 9, 5.5),
  rect('west2', x - 11, 68.7, 15, 10, 8.4),
  rect('west3', x - 8, 78, 15.6, 9, 6),
  ...chicane,
  rect('sync', x, 87, 15.6, 15, 12),
  rect('bank', x + 6, 111, 17.4, 11, 9),
  rect('pin1', x + 1, 120, 18.5, 4, 6),
  rect('pin2', x - 4, 127, 19.5, 4, 6),
  rect('east', x + 10, 121, 18, 8, 8),
  rect('east2', x + 7, 128.75, 18.8, 10, 5.5),
  rect('merge', x, 139, 19.5, 14, 12),
  rect('sprint', x, 160.25, 19.5, 10, 19.5),
  rect('port', x, 178, 19.5, 14, 16),
]
export const finishZ = 180
export const shuttleAt = (tick: number) =>
  rect('shuttle', x + 3 + 5 * Math.sin((tick / HZ) * 1.6), 100, 16.55, 7, 9)
export const gates = [
  { z: 10, x: 1.75, y: -3.6, width: 3.6 },
  { z: 21, x: -2.2, y: -3.6, width: 3.6 },
  { z: 158, x, y: 19.5, width: 3.6 },
]
export const surfaces = [runway, spring, deck, spindle, ...steps, ...cones, ...roofs, vent, ...highway]
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function on(p: Point, s: Surface, margin = 0.28) {
  const dz = Math.abs(p.z - s.z)
  if (!s.w) return dz <= s.r + margin && dist(p, s) <= s.r + margin
  // Splitting a bend into fractional lengths can put a shared seam a few
  // ulps outside both decks in a zero-margin landing check.
  const edge = Math.max(0, dz - s.d! / 2 - 1e-10)
  if (edge > margin) return false
  const top = s.contour ? spanAt(s, p.z) : s
  const side = Math.max(0, Math.abs(p.x - top.x) - top.w! / 2)
  return side <= margin && (side === 0 || edge === 0 || Math.hypot(side, edge) <= margin)
}
export const tileSpeed = 5.8
export const tiles = (tick: number) =>
  Array.from({ length: 8 }, (_, i) =>
    rect('tile' + i, 0, -2 + (((tick / HZ) * tileSpeed + 4 * i) % 32), -3.6, 12, 4.02),
  )
// Center of the two Blender Bezier pipes, sampled by distance for a uniform ride.
const knots = [
  [
    [0, 0, 0],
    [-5, 14, 1.94],
    [-6.718, 13.219, 2.245],
  ],
  [
    [-7.606, 11.713, 2.127],
    [-9.4, 12, 2.72],
    [-11.014, 12.258, 3.253],
  ],
  [
    [-12.059, 13.349, 3.595],
    [-12.32, 14.9, 4.29],
    [-12.724, 17.299, 5.365],
  ],
  [
    [-8.5, 18.53, 5.388],
    [-9.54, 20.72, 6.48],
    [-11.095, 23.994, 8.112],
  ],
  [
    [-16.975, 20.493, 7.086],
    [-19.08, 23.36, 8.86],
    [-20.41, 25.171, 9.981],
  ],
  [
    [-18.678, 26.798, 10.701],
    [-18.42, 29, 11.88],
    [0, 0, 0],
  ],
]
type RailPath = (Point & { s: number })[]
function append(path: RailPath, x: number, z: number, y: number) {
  const last = path.at(-1)
  path.push({ x, z, y, s: last ? last.s + Math.hypot(x - last.x, z - last.z, y - last.y) : 0 })
}
export const path: RailPath = []
for (let i = 1; i < knots.length; i++) {
  const [, a, b] = knots[i - 1],
    [c, d] = knots[i]
  for (let j = i === 1 ? 0 : 1; j <= 64; j++) {
    const t = j / 64,
      u = 1 - t
    const [x, z, y] = a.map(
      (v, k) => v * u ** 3 + 3 * b[k] * t * u * u + 3 * c[k] * t * t * u + d[k] * t ** 3,
    )
    append(path, x, z, y)
  }
}
// Connect two decks just inside their lips. Ease the height and lateral
// sweep at both ends so the rider arrives pointing straight down the deck.
export function railLink(from: Surface, to: Surface, bend: number, terrain: Surface[] = []) {
  const path: RailPath = []
  if (!from.d || !to.d || from.z + from.d / 2 >= to.z - to.d / 2)
    throw new Error(`Rail ${from.id} to ${to.id} needs two separated decks`)
  const start = from.z + from.d / 2 - 0.6
  const end = to.z - to.d / 2 + 0.6
  for (let i = 0; i <= 192; i++) {
    const t = i / 192,
      u = t * t * (3 - 2 * t)
    // Climb to the marquee on the first bend. A linear gain over both
    // bends would leave it above the apex of a jump off the rail.
    const climb = from.id === 'skyLocal' ? 1 - (1 - u) ** 7 : u
    const sweep =
      from.id === 'spur'
        ? bend * Math.sin(Math.PI * t) ** 2 - 2 * Math.sin(4 * Math.PI * t) * Math.sin(Math.PI * t)
        : bend * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t)
    append(
      path,
      from.x + (to.x - from.x) * u + sweep,
      start + (end - start) * t,
      from.y + (to.y - from.y) * climb,
    )
  }
  // Test the swept rider, not just the centreline. Prefer a single
  // outside bend around a parallel route. Cross a transverse deck above it.
  const decks = terrain.filter(
    (s) =>
      s !== from &&
      s !== to &&
      s.z + (s.d ? s.d / 2 : s.r) >= start - 1.4 &&
      s.z - (s.d ? s.d / 2 : s.r) <= end + 1.4,
  )
  const clear = (p: Point) => decks.every((s) => p.y > s.y + 1.1 || !on(p, s, 1.35))
  if (!path.every(clear)) {
    const original = path.splice(0)
    const side = Math.sign(bend) || 1
    // Zero derivative at both ends keeps the catch and release flat.
    for (const [out, lift] of [
      [side * 5.8, 0],
      [-side * 5.8, 0],
      [side * 7, 0],
      [-side * 7, 0],
      [0, 4],
      [0, 7],
    ]) {
      path.length = 0
      for (const [i, p] of original.entries()) {
        const t = i / (original.length - 1)
        const arch = Math.sin(Math.PI * t) ** 2
        const base = from.x + (to.x - from.x) * t * t * (3 - 2 * t)
        append(path, out ? base + out * arch : p.x, p.z, p.y + lift * arch)
      }
      if (path.every(clear)) break
    }
    if (!path.every(clear)) throw new Error('No clear rail from ' + from.id + ' to ' + to.id)
  }
  return { from, to, path, speed: from.id === 'spur' ? 26 : to.y > from.y ? 16 : 20 }
}
export type Rail = ReturnType<typeof railLink>

// Innermost safe position for scenery on this side of the road. Check
// the whole section of track alongside the prop, including S-bends.
export function railEdge(rails: Rail[], side: number, z: number, halfDepth: number) {
  let edge = 0
  for (const { path } of rails) {
    if (path[0].z > z + halfDepth || path.at(-1)!.z < z - halfDepth) continue
    for (const p of path) if (Math.abs(p.z - z) <= halfDepth) edge = Math.max(edge, side * p.x)
  }
  return edge
}

export function railAt(s: number, samples = path) {
  // Distances increase along the pipe, even on bends that double back.
  // Keep the first and last segments for queries beyond either endpoint.
  let i = 1,
    end = samples.length - 1
  while (i < end) {
    const mid = (i + end) >>> 1
    if (samples[mid].s < s) i = mid + 1
    else end = mid
  }
  const l = samples[i - 1],
    r = samples[i],
    t = Math.min(1, (s - l.s) / (r.s - l.s))
  return { x: l.x + (r.x - l.x) * t, z: l.z + (r.z - l.z) * t, y: l.y + (r.y - l.y) * t }
}

export const rings: Point[] = [
  { x: -1.85, z: -1.7, y: 3.52 },
  { x: -1.12, z: 1.65, y: 6.99 },
  { x: 1.04, z: 9.35, y: 4.65 },
  ...[6, 17, 28].map((s) => ({ ...railAt(s), y: railAt(s).y + 1 })),
  // The side route already rewards each cone. Mark alternate jumps just
  // before the apex, leaving the landing rings clear.
  ...[0, 2, 4].map((i) => {
    const from = cones[i],
      to = cones[i + 1]
    return { x: from.x + 0.4 * (to.x - from.x), y: from.y + 3.4, z: from.z + 0.4 * (to.z - from.z) }
  }),
  { x: -3.38, z: 25, y: -0.5 },
  { x: 1.75, z: 9, y: -2.55 },
  { x: -2.2, z: 20, y: -2.55 },
  { x, z: 48, y: 14.84 },
  { x: x - 11, z: 69, y: 16.05 },
  { x: x + 10, z: 121, y: 19.05 },
]

// Keep the circuit board and the foundations below the deepest switchback.
export function boardHeight(terrain: readonly Surface[]) {
  return Math.min(-16, ...terrain.map((s) => s.y - 12))
}
