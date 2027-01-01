import { Color, ExtrudeGeometry, Group, Mesh, Shape, Vector2 } from 'three'
import { powerEnamel } from './energy.ts'
import { add, batch, black, box, bright, drum, hoop, metal, steel } from './geometry.ts'
import type { Drive } from './track.ts'
import type { CrewKind } from './crew-powers.ts'

type Badge = Drive | CrewKind | 'packet'
export const powerColors = {
  bridge: { enamel: 0x13ebd1, glow: 0x00ffdf, ring: 0x42ffde },
  runners: { enamel: 0xff6821, glow: 0xff4b10, ring: 0xff8832 },
  beam: { enamel: 0xffdf24, glow: 0xffb511, ring: 0xffed62 },
  mega: { enamel: 0xff54ee, glow: 0xff38ff, ring: 0xff67f5 },
  cache: { enamel: 0x84ff12, glow: 0x61ff0b, ring: 0x9cff36 },
  packet: { enamel: 0xffa014, glow: 0xff8f09, ring: 0xffc241 },
}

function bolt() {
  const shape = new Shape()
  shape.moveTo(-0.025, 0.375)
  shape.lineTo(0.168, 0.375)
  shape.lineTo(0.036, 0.092)
  shape.lineTo(0.265, 0.092)
  shape.lineTo(-0.142, -0.37)
  shape.lineTo(-0.046, -0.066)
  shape.lineTo(-0.268, -0.066)
  shape.closePath()
  return new ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelSize: 0.014,
    bevelThickness: 0.014,
    bevelSegments: 1,
  })
}

// Three rays converge on the fracture point. Use the same 24-unit silhouette
// as the small HUD mask, with a bright core inside the gold outer rays.
function beamBadge() {
  const badge = new Group()
  const gold = bright(0xffbf14, 1.65)
  const core = bright(0xfff8b4, 2)
  const brass = metal(0xffa623, 0.38)
  const disc = (material: typeof black, r: number, depth: number, z: number) => {
    const plate = drum(badge, material, r, depth, 0, 48)
    plate.rotation.x = Math.PI / 2
    plate.position.z = z
  }
  disc(black, 0.86, 0.32, 0)
  disc(brass, 0.825, 0.16, 0.14)
  disc(black, 0.728, 0.09, 0.21)
  hoop(badge, gold, 0.766, 0.043, 0, false).position.z = 0.227
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * Math.PI) / 2
    const x = Math.sin(a),
      y = Math.cos(a)
    box(badge, steel, 0.22, 0.23, 0.26, 0.769 * x, 0.769 * y, 0.163, 0.043).rotation.z = -a
    box(badge, gold, 0.105, 0.084, 0.05, 0.777 * x, 0.777 * y, 0.293, 0.016).rotation.z = -a
  }
  const glyph = (points: [number, number][], light = gold) => {
    const shape = new Shape(points.map(([x, y]) => new Vector2((x - 12) * 0.055, (12 - y) * 0.055)))
    shape.closePath()
    const geo = new ExtrudeGeometry(shape, { depth: 0.049, bevelEnabled: false })
    add(badge, new Mesh(geo, light), 0, 0, 0.257)
  }
  glyph(
    [
      [1, 10],
      [13, 10.6],
      [15, 1],
      [17.4, 8.2],
      [22, 5],
      [19.1, 10.2],
      [24, 12],
      [19.1, 13.8],
      [22, 19],
      [17.4, 15.8],
      [15, 23],
      [13, 13.4],
      [1, 14],
    ],
    core,
  )
  glyph([
    [3, 4],
    [11.5, 9],
    [3, 7.3],
  ])
  glyph([
    [3, 20],
    [11.5, 15],
    [3, 16.7],
  ])
  batch(badge)
  return badge
}

// The enamel shader reads the diamond's baked bevels in model space.
// Scale the whole badge so the moving glint stays clear of the symbol.
function makeBadge(kind: Badge) {
  if (kind === 'beam') return beamBadge()
  const badge = new Group()
  const light = powerEnamel(new Color(powerColors[kind].enamel).multiplyScalar(1.76))
  box(badge, light, 1.23, 1.23, 0.48, 0, 0, 0, 0.14).rotation.z = Math.PI / 4
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2
    const x = Math.sin(a),
      y = Math.cos(a)
    box(badge, steel, 0.27, 0.22, 0.38, 0.739 * x, 0.739 * y, 0.093, 0.049).rotation.z = -a
    box(badge, light, 0.112, 0.073, 0.027, 0.739 * x, 0.739 * y, 0.29).rotation.z = -a
    const edge = a + Math.PI / 4
    const u = Math.sin(edge),
      v = Math.cos(edge)
    box(badge, steel, 1.18, 0.18, 0.24, 0.594 * u, 0.594 * v, 0.144, 0.054).rotation.z = -edge
    box(badge, light, 1.14, 0.081, 0.1, 0.609 * u, 0.609 * v, 0.247, 0.034).rotation.z = -edge
    box(badge, light, 0.58, 0.039, 0.05, 0.735 * u, 0.735 * v, 0.096, 0.014).rotation.z = -edge
  }
  if (kind === 'mega') {
    box(badge, black, 0.97, 0.61, 0.29, 0, 0, 0.23, 0.145)
    for (const side of [-1, 1]) box(badge, light, 0.14, 0.29, 0.09, side * 0.19, 0, 0.38, 0.045)
  } else if (kind === 'cache') {
    box(badge, black, 0.85, 0.85, 0.23, 0, 0, 0.26, 0.085).rotation.z = Math.PI / 4
    add(badge, new Mesh(bolt(), light), 0, 0, 0.37)
  } else if (kind === 'packet') {
    box(badge, black, 0.79, 0.79, 0.22, 0, 0, 0.26, 0.085)
    for (const x of [-0.17, 0.17])
      for (const y of [-0.17, 0.17]) box(badge, light, 0.235, 0.235, 0.095, x, y, 0.375, 0.047)
  } else {
    box(badge, black, 0.99, 0.73, 0.265, 0, 0, 0.24, 0.14)
    const line = (x: number, y: number, u: number, v: number) => {
      box(
        badge,
        light,
        Math.hypot(u - x, v - y) + 0.065,
        0.087,
        0.07,
        (x + u) / 2,
        (y + v) / 2,
        0.4,
        0.023,
      ).rotation.z = Math.atan2(v - y, u - x)
    }
    for (const s of [-1, 1]) {
      if (kind === 'bridge') {
        line(s * 0.36, -0.09, s * 0.21, -0.09)
        line(s * 0.21, -0.18, s * 0.21, 0.045)
        line(s * 0.21, 0.045, s * 0.09, 0.045)
        line(s * 0.09, 0.045, s * 0.09, 0.195)
      } else {
        line(s * 0.13, 0, s * 0.37, 0)
        for (const n of [-1, 1]) line(s * 0.37, 0, s * 0.25, n * 0.13)
      }
    }
    if (kind === 'bridge') line(-0.09, 0.195, 0.09, 0.195)
    else line(0, -0.17, 0, 0.17)
  }
  batch(badge)
  return badge
}

// Moving decks each need their own transform, but can share the baked mesh.
const templates = new Map<Badge, Group>()
export function powerBadge(kind: Badge) {
  let badge = templates.get(kind)
  if (!badge) {
    badge = makeBadge(kind)
    templates.set(kind, badge)
  }
  return badge.clone()
}
