import * as T from 'three'
import { add, batch, black, box, bright, copper, cream, halo, hoop, metal, steel, tau } from './geometry.ts'
import { center, current, radius, type Tunnel } from './tunnel.ts'

const aqua = bright(0x64ffdc, 1.65)
const porcelain = metal(0xede4c9, 0.22, 0.4)
const brass = metal(0xff9a47, 0.58, 0.26)
const amber = bright(0xffb042, 1.65)
const azure = bright(0x68d6ff, 1.65)
const violet = bright(0xae8dff, 1.6)

// All distances here are measured from the mouth, in the unrolled link.
// Map each point back to the same curved axis used by the pilot.
function station(tube: Tunnel, z: number) {
  const { entry } = tube
  const p = center(tube, entry.z + z)
  return new T.Vector3(p.x - entry.x, p.y - entry.y - radius, -z)
}

function conductor(
  root: T.Group,
  tube: Tunnel,
  mat: T.Material,
  thickness: number,
  start: number,
  end: number,
  offset: (z: number) => [number, number],
) {
  const count = Math.ceil(end - start)
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const z = start + ((end - start) * i) / count
    const [x, y] = offset(z)
    const p = station(tube, z)
    return p.set(p.x + x, p.y + y, -z)
  })
  const curve = new T.CatmullRomCurve3(points)
  add(root, new T.Mesh(new T.TubeGeometry(curve, count * 2, thickness, 8), mat))
}

// Volta's two live windings are continuous all the way up the hill. Glazed
// insulators separate their return conductors from the current along 07's wing.
function helix(root: T.Group, tube: Tunnel) {
  const wire = add(root, new T.Group())
  const length = tube.end - tube.entry.z
  const phase = (z: number) => ((z - 6) * tau) / 32
  for (const sign of [-1, 1]) {
    const wind = (mat: T.Material, gauge: number, r: number, tilt: number) =>
      conductor(wire, tube, mat, gauge, 7, length - 26, (z) => {
        const a = phase(z) + tilt
        return [sign * r * Math.cos(a), sign * r * Math.sin(a)]
      })
    wind(copper, 0.82, 8.3, 0)
    wind(brass, 0.27, 8.27, 0.221)
    wind(amber, 0.069, 7.52, 0.06)
    wind(brass, 0.34, 8.22, -0.26)
    for (let z = 9; z < length - 26; z += 8) {
      const a = phase(z)
      const p = station(tube, z)
      for (let i = -1; i <= 1; i++)
        box(
          wire,
          i ? porcelain : steel,
          2.22,
          0.28,
          4.54,
          p.x + 8.32 * sign * Math.cos(a) - i * 0.49 * Math.sin(a),
          p.y + 8.32 * sign * Math.sin(a) + i * 0.49 * Math.cos(a),
          -z,
        ).rotation.z = a
    }
    conductor(wire, tube, brass, 0.19, 8, length - 22, () => [sign * 6.7, -4.7])
    conductor(wire, tube, aqua, 0.045, 8, length - 22, () => [sign * 6.5, -4.62])
  }
  // Asymmetric copper terminal horns frame the open induction coil entrance.
  for (const sign of [-1, 1]) {
    box(wire, copper, 1.4, 5.2, 1.8, sign * 7.8, sign * 1.6, -7.2).rotation.z = sign * 0.42
    box(wire, porcelain, 1.7, 0.55, 1.4, sign * 7.5, sign * 0.2, -7.2).rotation.z = sign * 0.42
    box(wire, aqua, 0.22, 4.4, 0.24, sign * 7.1, sign * 1.5, -6.4).rotation.z = sign * 0.42
  }
  hoop(wire, brass, 7.1, 0.22, 0, false).position.z = -7
  // A pair of lit strands shows the whole sweep from the first gate.
  for (const r of [1.32, 1.39])
    conductor(wire, tube, r === 1.32 ? aqua : brass, r === 1.32 ? 0.058 : 0.12, 9, 104, (z) => {
      const p = current(z)
      return [p.x * r, p.y * r]
    })
  batch(wire)
  // Petals peel back around the last opening as the crest falls away.
  const crown = add(root, new T.Group())
  crown.position.copy(station(tube, length - 19))
  const petals: T.Group[] = []
  for (let i = 0; i < 12; i++) {
    const spoke = add(crown, new T.Group())
    spoke.rotation.z = (tau * i) / 12
    const petal = add(spoke, new T.Group(), 0, 6.5)
    box(petal, copper, 2.77, 5.65, 0.43, 0, 0, 0, 0.2)
    box(petal, brass, 2.23, 4.91, 0.31, 0, 0, 0.2, 0.14)
    box(petal, black, 0.42, 3.8, 0.24, 0, 0, 0.37)
    box(petal, aqua, 0.14, 3.51, 0.14, 0, 0, 0.5)
    petals.push(petal)
  }
  halo(crown, 0xffc763, 30, 0.52, 0, 4, -2)
  return (z: number) => {
    const bloom = T.MathUtils.smoothstep(z, length - 44, length - 20)
    for (const petal of petals) {
      petal.position.y = 6.5 + 2.6 * bloom
      petal.rotation.x = -0.94 * bloom
    }
    crown.visible = z < length - 3
  }
}

// The doors hang below an operating transfer crane. The cargo travels
// across the link on rails high enough for both opening heights.
function harbor(root: T.Group, tube: Tunnel) {
  const frame = add(root, new T.Group())
  const paint = metal(0xe4591b, 0.48, 0.37)
  const blue = metal(0x2383af, 0.48, 0.37)
  const length = tube.end - tube.entry.z
  for (const sign of [-1, 1]) {
    for (const dy of [-3.45, 1.25, 5.5]) {
      conductor(frame, tube, steel, 0.5, 8, length - 17, () => [9 * sign, dy])
      conductor(frame, tube, dy > 0 ? azure : aqua, 0.075, 8, length - 17, () => [8.52 * sign, dy + 0.24])
    }
  }
  const loads = [8, 33, 55, 82, 108, 136].map((z, i) => {
    const p = station(tube, z)
    for (const sign of [-1, 1]) {
      box(frame, paint, 1.05, 18, 1.26, p.x + sign * 8.62, p.y + 3.6, -z)
      box(frame, steel, 1.12, 9, 1.35, p.x + sign * 8.62, p.y - 0.92, -z)
      box(frame, azure, 0.16, 8.2, 0.11, p.x + sign * 8.36, p.y - 0.92, -z + 0.71)
      box(frame, steel, 40, 0.82, 0.79, p.x, p.y + 11.45, -z + sign * 2)
      box(frame, amber, 40, 0.12, 0.14, p.x, p.y + 11.32, -z + sign * 2 + 0.4)
    }
    const load = add(root, new T.Group(), p.x, p.y + 8.2, -z)
    const enamel = i % 2 ? blue : paint
    box(load, enamel, 12, 4.62, 5.41, 0, 0, 0)
    for (const side of [-1, 1]) {
      box(load, black, 0.34, 6, 5.6, side * 5.48, 0.5, 0)
      box(load, amber, 0.14, 4.6, 0.12, side * 5.48, 0, 2.83)
      box(load, steel, 12.2, 0.28, 5.53, 0, side * 2.23, 0)
    }
    for (let j = -7; j <= 7; j++) {
      box(load, enamel, 0.32, 4.18, 5.63, j * 0.68, 0, 0)
      box(load, black, 0.28, 0.14, 4.96, j * 0.68, -2.35, 0)
      box(load, j % 3 ? amber : black, 0.27, 0.56, 0.08, j * 0.68, -1.73, 2.86).rotation.z = -0.54
    }
    batch(load)
    return { load, x: p.x, z }
  })
  // Pilot-height ribbed container stacks flank the channel so the low
  // harbor dive feels enclosed by real cargo between bulkhead sightlines.
  for (const [k, z] of [18, 45, 72, 99, 126].entries()) {
    const p = station(tube, z)
    for (const sign of [-1, 1]) {
      const sx = p.x + sign * 13.4
      const tiers = k % 2 ? 2 : 1
      for (let tier = 0; tier < tiers; tier++) {
        const sy = p.y - 3.2 + tier * 4.8
        const enamel = (tier + k) % 2 ? paint : blue
        box(frame, enamel, 5.6, 4.4, 14, sx, sy, -z)
        for (let j = -5; j <= 5; j++)
          box(frame, steel, 0.16, 4.1, 0.14, sx - sign * 2.84, sy, -z + j * 1.15)
        box(frame, amber, 0.14, 0.28, 13.6, sx - sign * 2.86, sy + 1.85, -z)
      }
    }
  }
  batch(frame)
  return (z: number, t: number) => {
    loads.forEach(({ load, x, z: crossing }, i) => {
      load.visible = crossing > z - 18 && crossing < z + 65
      load.position.x = x + 10.2 * Math.sin(t * 1.47 + i * 2.31)
    })
  }
}

// The white flywheel at the inlet frames the smaller irises further in.
// Its slanted indexing teeth point around the rim, never through an opening.
function flywheel(root: T.Group, tube: Tunnel) {
  const wheels = [8, tube.end - tube.entry.z - 13].map((z) => {
    const rim = add(root, new T.Group(), 0, 0, -z)
    hoop(rim, cream, 7.65, 0.62, 0, false)
    hoop(rim, azure, 6.98, 0.12, 0, false)
    for (let j = 0; j < 20; j++) {
      const a = (j * tau) / 20
      for (const side of [-1, 1]) {
        const r = side > 0 ? 8.9 : 7
        box(
          rim,
          side > 0 ? porcelain : violet,
          1.36,
          side > 0 ? 4.2 : 0.29,
          0.84,
          -r * Math.sin(a),
          r * Math.cos(a),
          0.71,
        ).rotation.z = a - 0.63
      }
    }
    batch(rim)
    return rim
  })
  return (_z: number, t: number) => {
    for (const rim of wheels) rim.rotation.z = t * 0.26
  }
}

function orrery(root: T.Group, tube: Tunnel) {
  const array = add(root, new T.Group())
  const length = tube.end - tube.entry.z
  for (const sign of [-1, 1]) {
    for (const y of [-1, 1]) {
      const rail = (z: number): [number, number] => {
        const phi = 0.04 * z + (sign < 0 ? Math.PI : 0) + (y < 0 ? Math.PI / 2 : 0)
        return [10.5 * Math.cos(phi), 10.5 * Math.sin(phi)]
      }
      conductor(array, tube, steel, 0.29, 8, length - 18, rail)
      conductor(array, tube, violet, 0.072, 8, length - 18, (z) => {
        const [x, y] = rail(z)
        return [x * 0.97, y * 0.97]
      })
    }
  }
  // The tilted inlet rings reach back almost eight metres toward the merge deck.
  for (const z of [15, 18, ...tube.walls.map((w) => w.z - tube.entry.z), length - 15]) {
    const p = station(tube, z)
    const gimbal = add(array, new T.Group(), p.x, p.y, p.z)
    gimbal.rotation.set(0.46 * Math.cos(z * 0.13), 0.68 * Math.sin(z * 0.2), 0)
    for (const [mat, r, width] of [
      [steel, 10.18, 0.48],
      [violet, 9.8, 0.087],
      [copper, 10.9, 0.3],
    ] as const) {
      hoop(gimbal, mat, r, width, 0, false)
    }
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const a = j * 0.24
        box(gimbal, black, 2, 1.5, 2, sign * 9.83 * Math.cos(a), sign * 9.83 * Math.sin(a), 0).rotation.z = a
        box(gimbal, violet, 1.42, 0.32, 2.14, sign * 9.83 * Math.cos(a), sign * 9.83 * Math.sin(a), 0).rotation.z = a
      }
    }
  }
  batch(array)
}

export function linkArchitecture(root: T.Group, tube: Tunnel) {
  switch (tube.kind) {
    case 'helix':
      return helix(root, tube)
    case 'freight':
      return harbor(root, tube)
    case 'iris':
      return flywheel(root, tube)
    case 'orbit':
      orrery(root, tube)
  }
}
