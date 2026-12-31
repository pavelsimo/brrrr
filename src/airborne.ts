import { optics, wingBeat } from './threat-motion.ts'
import * as T from 'three'
import { HZ } from './course.ts'
import { add, box, drum, tau } from './geometry.ts'
import { sculpt, shell, type CityEnemies } from './enemy-models.ts'
import type { Level } from './levels.ts'

// The bank guards come in opposing pairs. Only their link is hazardous.
// Build each pair once, then swap the two rigid parts on the flight pool.
const paint = (color: number, name = 'Enamel') =>
  Object.assign(new T.MeshStandardMaterial({ color }), { name })
const red = paint(0xeb3236),
  brass = paint(0xffaf3d, 'Gilt'),
  navy = paint(0x151936, 'Graphite'),
  pale = paint(0xe4f1ff),
  lens = paint(0x080b22, 'Visor'),
  hot = paint(0xff5241, 'Glow'),
  lamp = paint(0xffdb62, 'Glow'),
  mint = paint(0x5effee, 'Glow'),
  teal = paint(0x00a495),
  ice = paint(0x75edff, 'Crystal'),
  pink = paint(0xfd4999),
  violet = paint(0x823ddb, 'Crystal'),
  amber = paint(0xffa014),
  blue = paint(0x235699)
const sides = [-1, 1]
const airframes = new Map<Level, T.BufferGeometry[]>()
function sentinel(level: Level) {
  const cached = airframes.get(level)
  if (cached) return cached
  const body = new T.Group(),
    moving = new T.Group()
  function disc(g: T.Group, m: T.Material, r: number, h: number, x: number, y: number, z: number) {
    const o = drum(g, m, r, h, 0, 20)
    o.rotation.x = Math.PI / 2
    o.position.set(x, y, z)
  }
  function ring(g: T.Group, m: T.Material, r: number, t: number, x = 0, y = 0, z = 0) {
    return add(g, new T.Mesh(new T.TorusGeometry(r, t, 6, 24), m), x, y, z)
  }
  function crystal(
    g: T.Group,
    m: T.Material,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    angle = 0,
  ) {
    const gem = add(g, new T.Mesh(new T.OctahedronGeometry(1), m), x, y, z)
    gem.scale.set(w, h, w)
    gem.rotation.z = angle
  }
  const lampEye = (g: T.Group, x: number, y: number, z: number, r: number, m: T.Material = lamp) => {
    disc(g, lens, r, 0.18, x, y, z)
    disc(g, m, 0.73 * r, 0.082, x, y, z + 0.113)
    disc(g, lens, 0.37 * r, 0.042, x, y, z + 0.17)
    disc(g, pale, 0.19 * r, 0.028, x - r * 0.21, y + r * 0.24, z + 0.2)
  }
  switch (level) {
    case 'tesla': // Spark gaps with a pair of wound induction forks.
      box(body, red, 1.14, 1.11, 1.05, 0, 0, 0, 0.24)
      for (const s of sides) {
        box(body, brass, 0.41, 1.35, 0.49, s * 0.72, 0.16, 0, 0.14)
        for (let i = 0; i < 5; i++) box(body, navy, 0.49, 0.103, 0.58, s * 0.72, i * 0.2 - 0.28, 0, 0.04)
        box(moving, brass, 0.19, 0.59, 0.22, s * 0.53, 0.87, 0, 0.08).rotation.z = s * 0.62
        disc(moving, mint, 0.14, 0.24, s * 0.37, 1.1, 0)
      }
      lampEye(body, 0, -0.08, 0.54, 0.425)
      break
    case 'hopper': // Semaphore mounted on a railway signal.
      box(body, teal, 0.91, 1.78, 0.65, 0, 0, 0, 0.24)
      for (const s of sides) {
        lampEye(body, 0, 0.41 * s, 0.36, 0.35, s > 0 ? hot : lamp)
        box(moving, red, 1.02, 0.305, 0.32, 0.88 * s, 0, 0, 0.08)
        box(moving, pale, 0.18, 0.317, 0.35, 1.17 * s, 0, 0, 0.05)
      }
      disc(body, brass, 0.179, 0.443, 0, 0, 0.21)
      break
    case 'volta': // A whorl of pointed seed pods. The calyx opens in the dive.
      for (let j = 0; j < 7; j++) {
        const a = (tau * j) / 7
        crystal(moving, j % 2 ? teal : pink, 0.37, 0.77, Math.sin(a) * 0.75, Math.cos(a) * 0.75, 0, -a)
        crystal(moving, mint, 0.119, 0.481, Math.sin(a) * 0.66, Math.cos(a) * 0.66, 0.26, -a)
      }
      disc(body, brass, 0.646, 0.44, 0, 0, 0.29)
      lampEye(body, 0, 0, 0.481, 0.535)
      break
    case 'ampere': // The moving jaw bites against a hanging anvil.
      box(body, navy, 1.42, 0.78, 0.9, 0, 0.23, 0, 0.125)
      box(body, amber, 2.44, 0.36, 1.02, 0, 0.72, 0, 0.08)
      box(moving, red, 1.74, 0.35, 1, 0, -0.67, 0, 0.08)
      for (const s of sides) {
        box(body, hot, 0.54, 0.126, 0.14, 0.331 * s, 0.248, 0.466, 0.042).rotation.z = 0.28 * s
        box(body, brass, 0.16, 0.91, 0.24, 0.659 * s, -0.23, -0.33, 0.038)
        for (let i = 0; i < 3; i++)
          box(moving, lamp, 0.166, 0.226, 0.712, s * (0.137 + 0.244 * i), -0.42, 0, 0.033)
      }
      break
    case 'kepler': // Long-toothed harpoon skate.
      crystal(body, blue, 0.83, 1.01, 0, 0, 0)
      crystal(body, ice, 0.209, 1.13, 0, 0.43, 0.46)
      for (const s of sides) {
        for (let i = 0; i < 3; i++)
          crystal(
            moving,
            i === 0 ? pale : ice,
            0.24,
            0.88 - i * 0.157,
            (0.886 - i * 0.079) * s,
            0.42 - i * 0.34,
            -0.16,
            -s * 1.05,
          )
        lampEye(body, s * 0.3, 0, 0.414, 0.235, mint)
      }
      break
    case 'rubin': // Traffic camera with a sliding sun visor.
      box(body, navy, 2.37, 1.03, 0.82, 0, 0, 0, 0.24)
      lampEye(body, -0.314, 0, 0.377, 0.57, hot)
      ring(body, pink, 0.639, 0.081, -0.314, 0, 0.43)
      for (let j = 0; j < 3; j++)
        box(body, j ? lamp : hot, 0.134, 0.56, 0.18, 0.45 + 0.235 * j, 0, 0.434, 0.049).rotation.z = -0.194
      box(moving, pale, 2.61, 0.21, 1.26, 0, 0.63, 0.079, 0.095)
      box(moving, pink, 1.28, 0.189, 0.71, 0.86, 0.772, 0.028, 0.058)
      break
    case 'fermi': // Two cymbals and a felt mallet.
      for (const s of sides) {
        drum(s > 0 ? body : moving, brass, 1.01, 0.161, 0.43 * s, 24)
        drum(s > 0 ? body : moving, amber, 0.625, 0.301, 0.591 * s, 16)
        drum(s > 0 ? body : moving, navy, 0.189, 0.237, 0.839 * s, 12)
        lampEye(body, 0.261 * s, 0.024, 0.423, 0.216)
      }
      box(body, red, 0.9, 0.808, 0.73, 0, 0.03, 0, 0.26)
      box(moving, brass, 0.116, 1.37, 0.155, 1.029, -0.15, 0, 0.03).rotation.z = -0.46
      disc(moving, pale, 0.245, 0.35, 1.33, 0.461, 0)
      break
    case 'maxwell': // A pair of swinging harbour anchors.
      ring(body, brass, 0.328, 0.109, 0, 0.725)
      box(body, blue, 0.394, 1.44, 0.49, 0, 0, 0, 0.088)
      box(body, red, 1.79, 0.235, 0.385, 0, 0.421, 0, 0.08)
      lampEye(body, 0, 0.087, 0.344, 0.446, mint)
      for (const s of sides) {
        box(moving, navy, 1.31, 0.29, 0.45, 0.53 * s, -0.599, 0, 0.099).rotation.z = 0.365 * s
        crystal(moving, pale, 0.311, 0.581, 1.033 * s, -0.211, 0, -s * 0.59)
      }
      break
    case 'pascal': // Sliding counterweights straddle a cargo lift.
      box(body, navy, 0.82, 1.65, 0.605, 0, 0, 0, 0.12)
      for (const s of sides) {
        box(body, brass, 0.16, 1.78, 0.191, 0.562 * s, 0, 0, 0.05)
        box(moving, amber, 0.672, 0.924, 0.701, 0.89 * s, 0.357 * s, 0, 0.086)
        for (let j = 0; j < 3; j++)
          box(moving, navy, 0.71, 0.086, 0.74, 0.89 * s, 0.36 * s - 0.168 + 0.19 * j, 0, 0.028)
      }
      lampEye(body, 0, 0.07, 0.35, 0.386)
      break
    case 'turing': // Two mirrored masks on perpendicular planes.
      for (const s of sides) {
        const half = s === 1 ? body : moving
        crystal(half, s > 0 ? teal : red, 0.58, 1.21, 0.46 * s, 0, 0, -s * 0.48)
        crystal(half, brass, 0.2, 0.804, 0.93 * s, -0.19, 0, s * 0.939)
        lampEye(half, 0.433 * s, 0.054, 0.49, 0.29, s > 0 ? lamp : mint)
      }
      break
    case 'blackwell': // Binary eclipse inside a segmented radio dish.
      disc(body, lens, 0.69, 0.66, 0, 0, 0)
      ring(body, hot, 0.712, 0.094)
      ring(moving, brass, 1.09, 0.063)
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8
        box(
          moving,
          j % 2 ? blue : navy,
          0.67,
          0.4,
          0.264,
          1.137 * Math.sin(a),
          1.137 * Math.cos(a),
          0,
          0.058,
        ).rotation.z = -a
        if (j % 2 === 0) disc(moving, lamp, 0.109, 0.137, 1.137 * Math.sin(a), 1.137 * Math.cos(a), 0.16)
      }
      disc(body, hot, 0.239, 0.032, 0, 0, 0.344)
      break
    case 'ada': // A glass key with a broken, turning bow.
      crystal(body, violet, 0.539, 1.45, 0, -0.19, 0)
      crystal(body, pink, 0.21, 1.25, 0, -0.19, 0.25)
      for (const s of sides) {
        crystal(moving, ice, 0.309, 0.91, 0.573 * s, 0.335, 0.04, 0.72 * s)
        crystal(moving, pink, 0.193, 0.772, 0.778 * s, -0.321, 0, -1.05 * s)
      }
      ring(body, brass, 0.501, 0.092, 0, 0.151, 0.409)
      lampEye(body, 0, 0.151, 0.553, 0.403, mint)
      break
  }
  const parts = [body, moving].map((g) => (sculpt(g).children[0] as T.Mesh).geometry)
  airframes.set(level, parts)
  return parts
}

export function linkGuard() {
  const root = new T.Group()
  const main = add(root, new T.Mesh(undefined, shell))
  const tool = add(root, new T.Mesh(undefined, shell))
  let city: Level | undefined
  function pose(level: Level, tick: number, side: number, dive: number, reduced: boolean) {
    if (city !== level) {
      city = level
      ;[main.geometry, tool.geometry] = sentinel(level)
      tool.rotation.set(0, 0, 0)
      tool.position.set(0, 0, 0)
      tool.scale.setScalar(1)
    }
    const t = reduced ? 0 : tick / HZ
    const sway = Math.sin(t * 5)
    switch (level) {
      case 'tesla':
        tool.position.y = 0.068 * Math.sin(t * 22)
        break
      case 'hopper':
        tool.rotation.z = side * (0.66 * Math.tanh(3 * sway) - dive)
        break
      case 'volta':
        tool.rotation.z = t * side * 1.9
        tool.scale.setScalar(0.78 + 0.076 * sway + 0.21 * dive)
        break
      case 'ampere':
        tool.position.y = 0.16 * Math.sin(t * 9) - 0.13 * dive
        break
      case 'kepler':
        tool.rotation.x = 0.39 * sway + 0.27 * dive
        break
      case 'rubin':
        tool.position.y = 0.072 * sway - 0.21 * dive
        break
      case 'fermi':
        tool.position.y = 0.14 * Math.sin(t * 14) + 0.13 * dive
        break
      case 'maxwell':
        tool.rotation.z = 0.27 * sway
        break
      case 'pascal':
        tool.rotation.y = 0.27 * sway
        tool.position.y = 0.28 * sway
        break
      case 'turing':
        tool.rotation.z = 0.28 * Math.sin(t * 6) * side
        break
      case 'blackwell':
        tool.rotation.z = -side * t * 1.84
        break
      case 'ada':
        tool.rotation.y = 0.64 * sway
        tool.rotation.z = 0.22 * Math.sin(t * 2)
        break
    }
  }
  return { root, pose }
}

const flightLight = new T.MeshBasicMaterial({ color: 0xffdd6b, fog: false })
// The same species that dives in formation over a deck flies solo on
// the wing route. These are references to the original baked buffers.
export function outrider() {
  const root = new T.Group()
  const hull = add(root, new T.Mesh(undefined, shell))
  const wings = sides.map(() => add(root, new T.Mesh(undefined, shell)))
  const eyes = sides.map(() => box(root, flightLight, 0.33, 0.204, 0.058, 0, 0, 0.615, 0.024))
  let city: Level | undefined
  function pose(models: CityEnemies, level: Level, tick: number, distance: number, reduced: boolean) {
    if (city !== level) {
      city = level
      hull.geometry = (models.get(level, 'miss_body')!.children[0] as T.Mesh).geometry
      const wing = (models.get(level, 'miss_wing')!.children[0] as T.Mesh).geometry
      for (const w of wings) w.geometry = wing
    }
    const t = reduced ? 0 : tick / HZ
    const attack = T.MathUtils.smoothstep(12 - distance, 0, 10)
    const phase = t * 7
    const [gap, y, width, height, slant] = optics[level]
    hull.scale.setScalar(1.34)
    for (let i = 0; i < 2; i++) {
      const s = sides[i]
      const w = wings[i]
      w.scale.setScalar(1.34)
      w.position.set(s * 0.604, 0.046, 0)
      const sweep = 0.25 + 0.66 * attack
      w.rotation.set(
        0,
        s > 0 ? sweep : Math.PI - sweep,
        wingBeat(level, phase, s) * (1 - 0.68 * attack),
        'YXZ',
      )
      const eye = eyes[i]
      eye.position.set(gap * 1.34 * s, y * 1.34, 0.821)
      eye.scale.set(width, T.MathUtils.lerp(height, 0.68, attack), 1)
      eye.rotation.z = s * T.MathUtils.lerp(slant, 0.57, attack)
    }
  }
  return { root, pose }
}
