import * as T from 'three'
import type { Game } from './sim.ts'
import { type Rail, type Surface, railAt, HZ } from './course.ts'
import { deckFace, inlay } from './deck.ts'
import { arrows } from './board.ts'
import {
  add,
  batch,
  box,
  black,
  steel,
  copper,
  metal,
  bright,
  mint,
  world,
  halo,
  drum,
  hoop,
  tau,
} from './geometry.ts'

const glow = bright(mint, 1.65)
const enamel = metal(0xed6127, 0.39, 0.29)

const ceramic = metal(0xd95723, 0.47, 0.34)
const signal = bright(0xff6d31, 1.24)
const glass = metal(0x19547d, 0.35, 0.23)
const stripe = metal(0xc8dced, 0.2, 0.45)

// Each train slides across a fixed pair of beams. Only the roof is solid.
export function maglev(g: T.Group, car: T.Group, s: Surface) {
  const w = s.w!,
    d = s.d!
  const side = s.id === 'metroB' ? -1 : 1
  const rim = side < 0 ? glow : signal
  const paint = side < 0 ? glass : enamel
  deckFace(car, rim, w, d, 0, 0, 0, s.id)
  const turn = s.id === 'metroC' ? 0 : side * 0.78
  inlay(car, -side * 3.6, 0, 2.7, turn, rim.color, 'forward', 4.1, 3.9)
  box(car, stripe, w, 3.45, d, 0, -1.84, 0, 0.65)
  box(car, paint, w + 0.04, 0.54, d + 0.04, 0, -0.5, 0, 0.21)
  box(car, black, w + 0.06, 1.68, d + 0.06, 0, -1.62, 0, 0.32)
  box(car, paint, w, 0.67, d, 0, -3.08, 0, 0.32)
  box(car, rim, w, 0.1, d, 0, -2.63, 0)
  for (const sign of [-1, 1]) {
    const z = (sign * d) / 2
    // Paired passenger doors and illuminated window bays.
    for (const x of [-5.62, -1.31, 1.31, 5.62]) {
      box(car, glass, 2.3, 1.28, 0.17, x, -1.64, z, 0.08)
      box(car, glow, 1.96, 0.09, 0.19, x, -1.14, z)
    }
    for (const x of [-3.48, 3.48]) {
      box(car, paint, 1.72, 2.64, 0.23, x, -1.83, z, 0.11)
      for (const dx of [-0.39, 0.39]) box(car, black, 0.66, 1.32, 0.25, x + dx, -1.64, z, 0.12)
      box(car, steel, 0.06, 2.42, 0.25, x, -1.87, z)
    }
    const end = (sign * w) / 2
    box(car, glass, 0.2, 1.32, d - 2.2, end, -1.63, 0, 0.1)
    for (const dx of [-1, 1]) {
      box(car, glow, 0.22, 0.26, 1.5, end, -2.93, dx * (d / 2 - 1.7), 0.1)
      box(car, black, 3.4, 0.75, 1.7, dx * 4.5, -3.73, sign * 3.8, 0.23)
      box(car, rim, 3.13, 0.12, 1.73, dx * 4.5, -3.79, sign * 3.8)
    }
    for (let i = -4; i <= 4; i++)
      box(car, rim, 0.52, 0.04, 0.19, end - sign * 1.05, 0.02, i * 0.98).rotation.y = -sign * 0.44
    const rail = -s.z + sign * 3.8
    box(g, steel, 76, 0.71, 0.95, 0, s.y - 4.66, rail)
    box(g, rim, 76, 0.09, 0.11, 0, s.y - 4.35, rail + 0.48)
    for (let i = -16; i <= 16; i++) box(g, black, 0.45, 0.88, 1.15, i * 2.25, s.y - 4.74, rail)
    // Carry both guideways through the portal. Receding lights give the
    // tunnel depth even when seen almost edge-on from the lower road.
    const y = s.y - 1.6
    const z0 = -s.z
    box(g, black, 0.6, 8, d + 2, sign * 38, y, z0)
    for (const edge of [-1, 1]) {
      const wall = z0 + edge * (d / 2 + 0.92)
      box(g, steel, 14, 8, 0.86, sign * 31, y, wall)
      box(g, steel, 14, 0.7, d + 2.7, sign * 31, y + edge * 3.8, z0)
      box(g, paint, 1.1, 8, 1, sign * 24, y, wall)
      box(g, rim, 0.16, 6.7, 0.2, sign * 23.4, y, wall)
      for (let j = 0; j < 4; j++) {
        const x = sign * (24 + 3.4 * j)
        box(g, black, 0.8, 0.92, d + 2.9, x, y + edge * 3.8, z0)
        box(g, rim, 0.24, 0.13, d + 1, x - sign * 0.39, y + edge * 3.32, z0)
        box(g, rim, 0.28, 4.7, 0.14, x, y, wall - edge * 0.45)
      }
    }
  }
}

// Braced electromagnets flank the outside of each bend. The lights on their
// guard rails provide a close reference for speed as the horizon swings by.
function transformer(
  g: T.Group,
  points: T.Vector3[],
  side: number,
  bend: number,
  openExit = false,
  shallow = false,
) {
  const end = points.length - 1
  const p = points[Math.round(end * bend)]
  const x = p.x + side * 7.6
  const { y, z } = p
  const h = y + 20
  box(g, black, 3.2, h, 3.7, x, y + 3.8 - h / 2, z, 0.32)
  for (const s of [-1, 1]) {
    const corner = x + s * 1.3
    box(g, glass, 0.61, h, 4, corner, y + 3.8 - h / 2, z)
    box(g, signal, 0.12, h - 0.6, 0.08, corner, y + 3.3 - h / 2, z + 2)
  }
  box(g, steel, 8.8, 0.63, 1.22, p.x + side * 3.4, y - 0.92, z)
  box(g, black, 2.43, 0.64, 0.82, p.x, y - 0.52, z, 0.1)
  box(g, signal, 2.05, 0.103, 0.14, p.x, y - 0.49, z + 0.41)
  // The return bend above Ada's echo landing only has room for a shallow brace.
  box(g, ceramic, 7.9, 0.74, 0.85, p.x + side * 4.2, y - (shallow ? 1.68 : 3.74), z).rotation.z =
    -side * (shallow ? 0.13 : 0.74)
  const hub = drum(g, ceramic, 2.54, 2, 0, 32)
  hub.rotation.z = Math.PI / 2
  hub.position.set(x - side * 1.22, y + 1.6, z)
  for (const [i, r] of [2.41, 1.97, 1.31].entries()) {
    const disk = drum(g, i === 1 ? copper : black, r, 0.42, 0, 32)
    disk.rotation.z = Math.PI / 2
    disk.position.set(x - side * (2.25 + i * 0.27), y + 1.6, z)
    const ring = hoop(g, i === 1 ? signal : glow, r, 0.064, 0, false)
    ring.rotation.y = Math.PI / 2
    ring.position.set(x - side * (2.48 + i * 0.27), y + 1.6, z)
  }
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    box(
      g,
      i % 4 ? steel : stripe,
      0.63,
      0.37,
      0.33,
      x - side * 1.68,
      y + 1.6 + 2.6 * Math.cos(a),
      z + 2.6 * Math.sin(a),
    ).rotation.x = a
  }
  // Leave the flight path and chase camera clear for the jump to gold.
  if (openExit) return
  // Project a pair of cantilevered arms over the rail, with a bright
  // underside that sweeps overhead as the camera banks.
  // Keep the taller chase camera clear on the runout to the deck.
  const length = bend < 0.5 ? 11 : 7.7
  box(g, black, 1.65, 5.1, 2.45, x, y + 5, z, 0.22)
  box(g, ceramic, 3.93, 0.93, 1.56, x - side * 1.27, y + 5.88, z).rotation.z = -side * 0.74
  for (const s of [-1, 1]) {
    const across = x - side * (length / 2 - 0.9)
    box(g, steel, length, 0.76, 0.64, across, y + 7.61, z + s * 0.77, 0.11)
    box(g, signal, length - 0.26, 0.12, 0.29, across, y + 7.23, z + s * 0.77)
    for (let n = 0; n < 6; n++) {
      box(
        g,
        n % 2 ? stripe : ceramic,
        0.43,
        0.75,
        0.68,
        x - side * (n * 0.51 + length - 4.16),
        y + 7.62,
        z + s * 0.77,
      ).rotation.z = side * 0.37
    }
  }
  box(g, ceramic, 1.43, 1.09, 2.48, x - side * (length - 1.12), y + 7.57, z, 0.16)
  box(g, glow, 0.84, 0.19, 1.86, x - side * (length - 1.12), y + 7.01, z)
  // Slim fins lead into the bank and trail away in pairs. Each fin has a
  // dark face and a pale edge so it stays legible at grazing angles.
  const path = []
  for (let i = -6; i <= 6; i++) {
    const q = points[Math.round(end * (bend + i * 0.027))]
    const dx = side * (4.72 + Math.abs(i) * 0.27)
    path.push(new T.Vector3(q.x + dx, q.y - 0.48, q.z))
    if (i % 2 || Math.abs(i) < 3) continue
    const u = q.x + dx
    const angle = -side * 0.23
    const height = i < 0 ? 5.2 : 3.6
    box(g, steel, 0.6, height, 0.55, u, q.y + 0.7, q.z, 0.07).rotation.z = angle
    box(g, ceramic, 0.74, height * 0.63, 0.72, u + side * 0.17, q.y + 1.43, q.z, 0.07).rotation.z = angle
    box(g, glow, 0.13, height * 0.79, 0.61, u - side * 0.21, q.y + 1.5, q.z).rotation.z = angle
    for (let j = 0; j < 3; j++)
      box(g, black, 0.45, 0.16, 0.75, u + side * (0.04 + j * 0.083), q.y + 0.73 + j * 0.36, q.z).rotation.z =
        side * 0.39
    box(g, stripe, 0.74, 0.36, 0.78, u + side * 0.23, q.y + 1.74, q.z).rotation.z = angle
  }
  for (const [m, r, dy] of [
    [black, 0.22, 0],
    [signal, 0.083, 0.21],
    [steel, 0.14, -0.38],
  ] as const) {
    add(g, new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path), 24, r, 8), m), 0, dy)
  }
}

// The cantilevers and motors need open space on both sides. Short
// connecting rails weave between playable decks instead.
const openSpan = (rail: Rail) =>
  !['spur', 'skyLocal', 'returnLine'].includes(rail.from.id) && rail.path.at(-1)!.z - rail.path[0].z >= 28

export function railArt(g: T.Group, rail: Rail) {
  const points = rail.path.map(world)
  const wire = rail.from.id === 'spur' ? bright(0xffc521, 2.4) : glow
  const first = Math.sign(points[Math.round(points.length * 0.3)].x - points[0].x)
  if (openSpan(rail)) {
    // On the descent the roofs occupy the right side of the rail.
    // Carry the first bend from inside and keep the jump over signA open.
    const roofs = rail.from.id === 'ridge'
    transformer(g, points, roofs ? -first : first, 0.304, roofs || rail.from.id === 'runway')
    // On Ada the low route runs right under the outside of the second
    // bend. Support the rail from its own side so a jump down to the
    // rooftops keeps the landing and the trailing pilots in view.
    const fork = rail.to.id === 'sky' || rail.to.id === 'flare'
    transformer(g, points, fork ? first : -first, 0.696, true, rail.to.id === 'flare')
  }
  // Space the pipes along the horizontal normal even on the steepest slopes.
  const normals = points.map((p, i) => {
    const tangent = (points[i + 1] ?? p).clone().sub(points[i - 1] ?? p)
    return new T.Vector3(-tangent.z, 0, tangent.x).normalize()
  })
  for (const sign of [-1, 1]) {
    const centers = points.map((p, i) => p.clone().addScaledVector(normals[i], sign * 0.45))
    for (const [material, radius, y] of [
      [enamel, 0.19, -0.13],
      [wire, 0.078, 0.06],
    ] as const) {
      const curve = new T.CatmullRomCurve3(centers)
      add(g, new T.Mesh(new T.TubeGeometry(curve, points.length - 1, radius, 8), material), 0, y)
    }
  }
  for (let i = 4; i < points.length; i += 8) {
    const p = points[i]
    box(g, steel, 1.42, 0.16, 0.23, p.x, p.y - 0.27, p.z).rotation.y = -Math.atan2(normals[i].z, normals[i].x)
  }
  const start = rail.path[0]
  arrows(g, start.x, start.y, start.z - 0.7, 0, wire)
  for (const s of [-1, 1]) {
    box(g, copper, 0.38, 0.16, 3.8, start.x + s * 2, start.y, -start.z + 1.5)
    box(g, wire, 0.12, 0.06, 3.6, start.x + s * 2, start.y + 0.1, -start.z + 1.5)
  }
  halo(g, mint, 4, 0.4, start.x, start.y + 0.27, -start.z)
}

// The through-bore motors are aligned to the local rail, so the rider sees
// the teeth sweep across the skyline before passing through the rotor.
export function accelerators(root: T.Group, rails: Rail[]) {
  const carrier = new T.Group()
  const rotor = new T.Group()
  const conductor = bright(0xff9918, 1.8)
  const porcelain = bright(0xfff0c1, 1.15)
  const winding = metal(0xd73515, 0.44, 0.33)
  const segment = (
    g: T.Group,
    mat: T.Material,
    radius: number,
    a: number,
    length: number,
    width: number,
    depth: number,
    z: number,
    tilt = 0,
  ) => {
    const piece = box(g, mat, width, length, depth, radius * Math.sin(a), radius * Math.cos(a), z)
    piece.rotation.z = -a + tilt
  }
  for (const z of [-0.31, 0.31]) {
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12
      segment(carrier, black, 4.87, a, 0.53, 2.77, 0.25, z)
      segment(carrier, steel, 4.97, a, 0.15, 2.5, 0.27, z)
      segment(carrier, signal, 4.66, a, 0.101, 2.46, 0.27, z)
    }
  }
  // Opposed segmented collector shoes, with a bright edge passing close to 07.
  for (let j = 0; j < 3; j++) {
    const a = (j * tau) / 3
    for (let i = -2; i <= 2; i++) {
      const b = a + i * 0.254
      segment(rotor, black, 4.38, b, 1.04, 1.15, 1.03, 0)
      segment(rotor, winding, 4.31, b, 0.85, 1.06, 1.11, 0)
      segment(rotor, conductor, 3.8, b, 0.18, 0.98, 1.02, 0)
      segment(rotor, porcelain, 4.3, b, 0.62, 0.18, 1.17, 0, 0.4)
      segment(rotor, steel, 5.51, b, 1.6, 0.57, 0.53, 0, -0.28)
      segment(rotor, signal, 6.21, b, 0.32, 0.78, 0.64, 0, -0.28)
    }
    segment(rotor, black, 5.75, a, 2.5, 1.13, 0.91, 0)
    segment(rotor, winding, 6.72, a, 0.74, 1.55, 1.14, 0)
    segment(rotor, glow, 6.75, a, 0.32, 1, 1.3, 0)
  }
  const fin = new T.Group()
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.31
    segment(fin, black, 3.97, a, 0.48, 1.34, 0.66, 0)
    segment(fin, steel, 4.22, a, 0.23, 1.29, 0.55, 0)
    segment(fin, i % 3 ? conductor : porcelain, 3.72, a, 0.13, 1.13, 0.68, 0)
    segment(fin, winding, 4.63, a, 0.91, 0.24, 0.28, 0, i % 2 ? 0.59 : -0.59)
    segment(fin, black, 5.04, a, 0.23, 1.68, 0.37, 0)
  }
  for (const s of [-1, 1]) {
    segment(fin, winding, 3.87, s * 1.35, 0.76, 0.58, 0.82, 0)
    segment(fin, glow, 3.91, s * 1.35, 0.28, 0.26, 0.88, 0)
  }
  const bank = new T.Matrix4().makeRotationZ(0.52)
  for (const piece of fin.children) piece.applyMatrix4(bank)
  // Carry the free end of the truss from a crossbar below the rail.
  box(fin, steel, 4.14, 0.42, 0.49, -1.85, -1.65).rotation.z = -0.21
  box(fin, signal, 3.8, 0.085, 0.53, -1.85, -1.67).rotation.z = -0.21
  box(fin, black, 1.72, 0.35, 0.77, 0, -1.87)

  // Each rail reuses the same three assemblies. Batch each material once
  // and animate the rotor independently of the fixed housings.
  function assembly(group: T.Group, copies: number) {
    batch(group)
    const meshes = group.children.map((part) => {
      const { geometry, material } = part as T.Mesh
      const mesh = new T.InstancedMesh(geometry, material, copies * rails.length)
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      root.add(mesh)
      return mesh
    })
    let count = 0
    return {
      place(matrix: T.Matrix4) {
        for (const mesh of meshes) mesh.setMatrixAt(count, matrix)
        count++
      },
      finish() {
        for (const mesh of meshes) {
          mesh.visible = count > 0
          mesh.count = count
          if (count) mesh.instanceMatrix.needsUpdate = true
        }
        count = 0
      },
    }
  }
  const fins = assembly(fin, 5)
  const housings = assembly(carrier, 2)
  const wheels = assembly(rotor, 2)
  const stations = rails.filter(openSpan).flatMap((rail) => {
    const end = rail.path.at(-1)!.s
    return [0.135, 0.27, 0.4, 0.5, 0.59, 0.72, 0.82].map((fraction, i) => {
      const s = end * fraction
      const p = world(railAt(s, rail.path))
      const dir = world(railAt(s + 0.2, rail.path))
        .sub(world(railAt(s - 0.2, rail.path)))
        .normalize()
      const unit = new T.Object3D()
      unit.position.copy(p)
      unit.rotation.set(Math.asin(dir.y), Math.atan2(-dir.x, -dir.z), 0, 'YXZ')
      unit.translateY(1.38)
      const spin = i === 1 ? 1 : i === 5 ? -1 : 0
      if (!spin && i % 2 === 0) unit.rotateY(Math.PI)
      unit.updateMatrix()
      return { rail, center: unit.position, base: unit.matrix, spin, bypass: false }
    })
  })
  const rotation = new T.Matrix4()
  const transform = new T.Matrix4()
  const opened = new T.Matrix4()
  const scale = new T.Vector3()
  const sight = new T.Vector3()
  const delta = new T.Vector3()
  return (g: Game, hidden: boolean, eye: T.Vector3, p: T.Vector3) => {
    sight.subVectors(eye, p).normalize()
    if (!hidden)
      for (const station of stations) {
        const { rail, center, base, spin } = station
        // A rider can jump past the entrance and rejoin halfway down.
        // Keep each motor present until the chase camera has passed it.
        const ahead = p.z - center.z
        if (ahead > 4 || p.z > -rail.path[0].z) station.bypass = false
        if (ahead < -18 || ahead > 90) continue
        // A rider above a skipped gate comes down through its roof. Dock
        // that gate below the rail and keep it there through the catch.
        if (ahead <= 4 && !g.ground && g.link !== rail && p.y > center.y + 1.2) station.bypass = true
        const dock = station.bypass ? 1 - T.MathUtils.smoothstep(ahead, -1.2, 4) : 0
        // The rotor opens out behind 07. Measure along the sightline so
        // that an oblique pass and a dive have the same clear aperture.
        const past = delta.subVectors(center, p).dot(sight)
        const open = T.MathUtils.smoothstep(past, -1.6, 8)
        const size = T.MathUtils.lerp(1 + open * 1.48, 0.6, dock)
        opened.copy(base).scale(scale.set(size, size, 1))
        opened.elements[13] -= 9 * dock
        if (spin) {
          housings.place(opened)
          wheels.place(
            transform.multiplyMatrices(opened, rotation.makeRotationZ(((spin * g.tick) / HZ) * 2.48)),
          )
        } else fins.place(opened)
      }
    fins.finish()
    housings.finish()
    wheels.finish()
  }
}
