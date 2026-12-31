import * as T from 'three'
import { HZ } from './course.ts'
import type { Foe, Strike } from './foes.ts'
import type { Bot } from './encounters.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'
import { strikeMarks } from './threat-signals.ts'

const { smoothstep: ease } = T.MathUtils
const pivot = new T.Vector3()
const origin = new T.Vector3()
const center = new T.Vector3()
const tail = new T.Vector3()
const both = [-1, 1]
const offset = new T.Vector3()
const inverse = new T.Quaternion()
const rotation = new T.Quaternion()
const spin = new T.Euler()

// Fragments share a batch but inherit the broken armour. In order:
// metal, inlay, breadth, length, loft and signed spin.
export const fragments: Record<Level, readonly [number, number, number, number, number, number]> = {
  tesla: [0xff9935, 0x53fff6, 0.51, 2.4, 1.22, 7],
  hopper: [0x6cf8ff, 0xff6532, 0.97, 1.18, 0.86, 3],
  volta: [0xb4f442, 0xff5680, 0.94, 1.9, 1.25, -5],
  ampere: [0xff4a11, 0xffc549, 0.98, 1.17, 0.72, 2],
  kepler: [0x54d9ff, 0xffffff, 0.45, 2.84, 1.12, -4],
  rubin: [0xff4472, 0x50faff, 0.42, 2.6, 0.83, -6],
  fermi: [0xffcd39, 0xff7546, 0.82, 1.62, 1.27, 12],
  maxwell: [0x5cdfff, 0xf74426, 1.02, 1.6, 0.78, -3],
  pascal: [0xffb032, 0xf9fcff, 1.13, 1.33, 0.79, 4],
  turing: [0xff85be, 0x64fcff, 1.15, 1.66, 1, -9],
  blackwell: [0xb85cff, 0xffae33, 0.63, 1.24, 1.05, 15],
  ada: [0xff84e4, 0xa0faff, 0.75, 2.4, 1.14, 6],
}

// Rest-space lens centres on the actual Blender joints, including the
// single-eyed gauge and eclipse, and the eyes mounted on the chassis.
// The final value is half the spacing (zero for a single lens).
type Lenses = readonly [number, number, number, number]
const stunned: Partial<Record<Foe['kind'], Partial<Record<Level, Lenses>>>> = {
  interrupt: {
    tesla: [0.9, 1.01, 0.5, 0.318],
    hopper: [0.86, 1.115, 0.46, 0.366],
    volta: [0.94, 1.236, 0.52, 0.52],
    ampere: [0.9, 1.05, 0.48, 0.323],
    kepler: [0.94, 1.2, 0.51, 0.445],
    rubin: [0.8, 1.11, 0.48, 0.319],
    fermi: [0.98, 1.057, 0.45, 0.322],
    maxwell: [0.86, 1.13, 0.45, 0.34],
    pascal: [1.04, 0.855, 0.46, 0.3],
    turing: [1.13, 1.07, 0.46, 0.33],
    blackwell: [0.76, 0.873, 0.41, 0.268],
    ada: [0.92, 1.005, 0.42, 0.33],
  },
  conflict: {
    ampere: [1.72, 0.95, 0.53, 0.36],
    kepler: [1.718, 0.797, 0.48, 0.34],
    maxwell: [1.89, 0.53, 0.42, 0.54],
    pascal: [1.64, 0.82, 0.46, 0.33],
    turing: [1.61, 0.84, 0.42, 0.28],
    blackwell: [1.936, 0.842, 0.57, 0],
    ada: [1.57, 0.79, 0.43, 0.32],
  },
  divergence: {
    hopper: [1.4, 0.51, 0.65, 0],
    kepler: [1.09, 0.64, 0.37, 0.25],
    fermi: [1.07, 0.38, 0.38, 0.22],
    maxwell: [1.12, 0.6, 0.4, 0.23],
    turing: [1.24, 0.74, 0.36, 0.23],
    blackwell: [1.15, 0.72, 0.47, 0],
    ada: [1.08, 0.65, 0.31, 0.17],
  },
  leak: {
    tesla: [0.61, 0.87, 0.49, 0],
    hopper: [0.38, 0.79, 0.39, 0.3],
    volta: [0.8, 1.4, 0.44, 0.29],
    kepler: [1.06, 0.92, 0.52, 0.36],
    maxwell: [0.72, 1.01, 0.39, 0.34],
    pascal: [0.24, 0.69, 0.38, 0.24],
    blackwell: [1.153, 0.89, 0.4, 0.23],
    ada: [0.88, 0.86, 0.37, 0.24],
  },
}
type Victim = Foe['kind'] | Bot['spec']['kind']

// Freeze the contact for a few frames, then pitch the face up to camera
// before turning the whole machine over its centre of mass. All positions
// are sampled from one clock, including the tail of the arc.
function tumble(
  level: Level,
  root: T.Group,
  kind: Victim,
  strike: Strike,
  age: number,
  height: number,
  side: number,
  travel: number,
  short: boolean,
  reduced: boolean,
) {
  const size = root.scale.x
  const stomp = strike.move === 'stomp'
  const weak = strike.move === 'crash'
  const ram = kind === 'interrupt'
  const spring = kind === 'dropout'
  const duration = reduced ? 0.145 : short || weak ? 0.49 : 0.72
  const u = age / duration
  if (u >= 1) {
    root.visible = false
    return
  }
  const time = reduced ? 0 : Math.max(0, age - (stomp ? 0.073 : 0.04))
  const pop = ease(time, 0, 0.081)
  // Hang on the overturned expression for the length of a readable pose.
  const turn = Math.max(0, time - (short || weak ? 0.1 : 0.175))
  const roll = ease(time, 0.07, 0.33)
  const shrink = 1 - ease(u, reduced ? 0 : 0.64, 1)
  const squash = (stomp ? 0.77 : weak ? 0.29 : 0.43) * (1 - pop)
  const stretch = (spring ? 0.48 : 0.22) * pop * (1 - ease(time, 0.084, 0.21))
  const k = size * shrink * (1 + (short ? 0.04 : 0.22) * pop)
  root.scale.set(k * (1 + 0.52 * squash - stretch * 0.5), k * (1 - squash + stretch), k * (1 + squash * 0.3))
  const yaw = root.rotation.y
  if (reduced) {
    root.rotation.set(0, yaw, 0)
    return 0
  }
  root.rotation.set(
    -0.46 * pop - turn * (ram ? 16 : spring ? 18 : 5),
    yaw * (1 - pop) + side * turn * (kind === 'collector' ? 16 : ram ? 2 : 5),
    -side * (pop * 0.26 + 0.73 * roll + turn * (ram ? 6 : 12)),
    'ZXY',
  )
  // Once clear of the hit pose, separate top-heavy, light and spinning
  // shells. Leave the recovery time and the forward limit at gates alone.
  const corkscrew = side * turn
  switch (level) {
    case 'tesla':
      root.rotation.x -= 0.54 * Math.sin(28 * turn)
      break
    case 'hopper':
      root.rotation.z += corkscrew * 8
      break
    case 'volta':
      root.rotation.y += corkscrew * 10
      break
    case 'ampere':
      root.rotation.x *= 0.53
      root.rotation.z += corkscrew * 6
      break
    case 'kepler':
      root.rotation.z += corkscrew * 14
      root.rotation.y += corkscrew * 15
      break
    case 'rubin':
      root.rotation.z -= corkscrew * 15
      break
    case 'fermi':
      root.rotation.x += 1.17 * Math.sin(17 * turn)
      break
    case 'maxwell':
      root.rotation.y -= corkscrew * 12
      break
    case 'pascal':
      root.rotation.x += turn * 11
      root.rotation.z *= 0.31
      break
    case 'turing':
      root.rotation.z += side * 2.23 * Math.sin(15 * turn)
      break
    case 'blackwell':
      root.rotation.y += corkscrew * 19
      root.rotation.x *= 0.35
      break
    case 'ada':
      root.rotation.z += corkscrew * 13
      root.rotation.y -= corkscrew * 21
      break
  }
  const speed = weak ? 0.63 : short ? 0.78 : 1
  // An edge hit needs more height and less drift to clear the pylons.
  const edge = ease(origin.x * side, 4, 9)
  const vx = side * (stomp ? 15 : ram ? 13.8 : 12) * speed * (1 - 0.44 * edge)
  const vy = (weak ? 12 : stomp ? 16 : ram || spring ? 22 : 19) * (short ? 0.87 : 1 + 0.09 * edge)
  const vz = Math.min(travel, 15 * speed)
  const h = (height * root.scale.y) / (size * 2)
  center.set(origin.x + vx * time, origin.y + h + (vy - 26 * time) * time, origin.z - vz * time)
  pivot.set(0, -h, 0).applyQuaternion(root.quaternion)
  root.position.copy(center).add(pivot)
  const lag = Math.min(time, 0.26)
  tail.set(-vx, -vy + 26 * (2 * time - lag), vz).multiplyScalar(lag)
  return time
}

function direction(x: number, strike: Strike) {
  const dx = x - strike.x
  return Math.sign(Math.abs(dx) > 1 ? dx : x || dx) || 1
}

// Patrol models already have their own batched shells and impact sparks.
export function throwPatrol(
  level: Level,
  root: T.Group,
  bot: Bot,
  tick: number,
  reduced: boolean,
  low: boolean,
) {
  const strike = bot.strike!
  const kind = bot.spec.kind
  const age = (tick - bot.burstAt) / HZ
  origin.copy(root.position)
  root.rotation.y = Math.atan2(strike.x - bot.p.x, bot.p.z - strike.z) * 0.62
  root.scale.setScalar(1)
  tumble(
    level,
    root,
    kind,
    strike,
    age,
    kind === 'collector' ? 1.77 : 1.33,
    direction(bot.p.x, strike),
    15,
    low,
    reduced,
  )
}

// The heavy parts drop away under the tumbling shell. Remove the parent's
// rotation as each joint releases so it follows its own arc and spin.
function drop(root: T.Group, part: T.Object3D, time: number, height: number, vx: number, fall: number) {
  const t = Math.max(0, time - 0.102)
  if (!t) return
  const release = ease(t, 0, 0.125)
  inverse.copy(root.quaternion).invert()
  offset.set(vx * t, -fall * t - 4.5 * t * t, 1.8 * t).applyQuaternion(inverse)
  offset.y += height
  part.position.lerp(offset, release)
  rotation.setFromEuler(spin.set(Math.sin(t * 15) * 0.42, vx * t, -vx * t * 1.36)).premultiply(inverse)
  part.quaternion.slerp(rotation, release)
  part.scale.multiplyScalar(1 - 0.64 * ease(t, 0.04, 0.38))
}

function recoil(root: T.Group, parts: Map<string, T.Object3D>, f: Foe, time: number, side: number) {
  const loose = ease(time, 0.13, 0.385)
  const snap = ease(time, 0, 0.09)
  const h = f.height / (2 * f.size)
  switch (f.kind) {
    case 'interrupt': {
      const axle = parts.get('interrupt_wheels')!
      axle.rotation.x = time * 54
      drop(root, axle, time, h, -side * 3.8, 6)
      const ram = parts.get('interrupt_ram')!
      ram.position.z += 0.19 * snap
      drop(root, ram, time, h, side * 4.7, 3.1)
      break
    }
    case 'scoreboard': {
      // The breech leaves the stand first. The barrel kicks skyward.
      const head = parts.get('scoreboard_head')!
      const returned = f.strike!.move === 'return'
      head.position.y += snap * (returned ? 0.68 : 0.38)
      head.rotation.y *= 1 - snap
      head.rotation.x = head.rotation.x * (1 - snap) - snap * 0.14 + loose * (returned ? -2.52 : 1.44)
      head.rotation.z = head.rotation.z * (1 - snap) - side * loose * (returned ? 0.86 : 2.45)
      drop(root, parts.get('scoreboard_base')!, time, h, -side * 4.7, 7.6)
      break
    }
    case 'conflict':
      for (const s of both) {
        const panel = parts.get(s === 1 ? 'conflict_shieldR' : 'conflict_shieldL')!
        panel.rotation.y += s * (snap * 1.65 + loose * 3)
        drop(root, panel, time, h, s * 9.2, s === side ? 4.9 : 8.6)
      }
      break
    case 'divergence': {
      const coil = parts.get('divergence_coil')!
      coil.position.y += 0.9 * loose
      coil.rotation.set(loose * 0.61, side * time * 25, -side * loose)
      break
    }
    case 'leak': {
      const dome = parts.get('leak_dome')!
      const ripple = 0.39 * Math.sin(time * 32) * (1 - loose)
      dome.scale.set(1 - ripple * 0.65, 1 + ripple, 1 - ripple * 0.65)
      dome.position.y += 0.62 * loose
      break
    }
  }
}

export class Knockouts {
  readonly mesh = strikeMarks()
  private matrix = new T.Matrix4()
  private color = new T.Color()

  begin() {
    this.mesh.count = 0
  }
  finish() {
    const { mesh } = this
    mesh.visible = !!mesh.count
    if (!mesh.visible) return
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
  }

  // A camera-facing hit, a world-space streak or a spinning four-point spark.
  private mark(shape: number, tint: number, at: T.Vector3, width: number, u: number, delta?: T.Vector3) {
    const { mesh, matrix, color } = this
    if (mesh.count === mesh.instanceMatrix.count) return
    matrix.makeScale(width, u, shape).setPosition(at)
    if (delta) delta.toArray(matrix.elements, 4)
    mesh.setMatrixAt(mesh.count, matrix)
    mesh.setColorAt(mesh.count++, color.setHex(tint))
  }

  // The face belongs to its joint, even once the joint comes loose.
  // The unused entry of the bottom row distinguishes these decals
  // from the camera-facing marks and selects single or paired optics.
  private eyes(part: T.Object3D, y: number, z: number, width: number, height = 0, x = 0) {
    const { mesh, matrix, color } = this
    if (mesh.count === mesh.instanceMatrix.count) return
    part.updateWorldMatrix(true, false)
    const single = height === 0
    matrix
      .makeScale(width, single ? width : height, 1)
      .setPosition(x, y, z)
      .premultiply(part.matrixWorld)
    matrix.elements[3] = single ? 4 : 3
    mesh.setMatrixAt(mesh.count, matrix)
    mesh.setColorAt(mesh.count++, color.setHex(0xffcb43))
  }

  dazed(level: Level, f: Foe, parts: Map<string, T.Object3D>) {
    if (f.kind === 'scoreboard') {
      this.eyes(parts.get('scoreboard_head')!, 0, 0.07, 0.82)
      return
    }
    const lens = stunned[f.kind]?.[level]
    if (!lens) return
    const [y, z, width, gap] = lens
    const part =
      f.kind === 'leak'
        ? level === 'hopper' || level === 'pascal'
          ? 'leak_base'
          : 'leak_dome'
        : f.kind + '_body'
    const mount = parts.get(part)!
    this.eyes(mount, y, z, width, 0, -gap)
    if (gap) this.eyes(mount, y, z, width, 0, gap)
  }

  draw(
    g: Game,
    f: Foe,
    root: T.Group,
    parts: Map<string, T.Object3D>,
    tint: number,
    pair: number,
    reduced: boolean,
    low: boolean,
  ) {
    const strike = f.strike!
    const age = (g.tick - f.burstAt) / HZ
    const active = g.boss.active
    const short = low || active
    const split = strike.move === 'stomp' && f.kind === 'leak' && (f.spec.size ?? 1) >= 0.8
    // Two small Leaks often go on the same tick, shoulder to shoulder.
    // Send them apart even if the player caught both from the same side.
    const twin =
      f.kind === 'leak' &&
      g.encounters.foes.list.find(
        (q) =>
          q !== f &&
          q.kind === 'leak' &&
          q.burstAt === f.burstAt &&
          Math.abs(q.p.x - f.p.x) < 3.6 &&
          Math.abs(q.p.z - f.p.z) < 2,
      )
    const side = pair || (twin && Math.sign(f.p.x - twin.p.x)) || direction(f.p.x, strike)
    const gate = f.spec.wave && g.course.syncs.find((s) => s.id === f.spec.wave)
    const travel = gate ? Math.max(0, gate.z - f.p.z - 2.45) / 0.68 : active ? 5 : 15
    origin.copy(root.position)
    root.scale.setScalar(f.size)
    if (split) {
      // Flatten the parent into the deck between the two fresh daughters.
      const k = f.size * (1 - ease(age, 0.073, 0.21))
      root.scale.set(1.46 * k, 0.24 * k, 1.12 * k)
      root.visible = k > 0
    } else {
      const time = tumble(g.level, root, f.kind, strike, age, f.height, side, travel, short, reduced)
      if (time === undefined) return
      if (!reduced) recoil(root, parts, f, time, side)
      if (!short && !reduced && time > 0 && time < 0.54 && !f.crashed)
        this.mark(1, tint, center, 0.87 * f.size * (1 - ease(time, 0.31, 0.54)), 0, tail)
      if (!low) this.dazed(g.level, f, parts)
    }
    if (reduced) return
    const parry = strike.move === 'parry' || strike.move === 'return'
    const ink = f.crashed ? 0xff3519 : parry ? 0x23ffe5 : tint
    const radius = Math.min(1.4, f.size) * (short ? 0.76 : 1)
    // Keep the rays behind the victim during the contact pause. The pose
    // and eyes need to read from the first frame of a successful parry.
    origin.y += f.height * (split ? 0.22 : 0.44)
    origin.z -= f.radius * 0.34
    if (age < 0.2) {
      const w = (parry ? 5.9 : 5.1) * radius * (0.82 + 0.18 * ease(age, 0, 0.115))
      this.mark(0, ink, origin, w, age / 0.2)
      if (strike.move === 'parry' && age < 0.127) {
        tail.set(strike.x, strike.y + 0.83, -strike.z).sub(origin)
        this.mark(1, ink, origin, 0.46 * (1 - age / 0.127), 0, tail)
      }
    }
    if (short || f.crashed || age > 0.39) return
    const [metal, inlay, , , loft, spin] = fragments[g.level]
    for (let i = 0; i < 5; i++) {
      const t = age / (0.29 + (i % 3) * 0.05)
      if (t >= 1) continue
      const a = i * 2.4 + side * 0.41 + spin * t * 0.071
      const r = (0.56 + 2.5 * (2 - t) * t) * radius
      tail.set(
        origin.x + Math.cos(a) * r,
        origin.y + Math.sin(a) * r * 0.75 + t * (3 * loft - t * 3.2),
        origin.z,
      )
      this.mark(2, i % 2 ? ink : i === 2 ? inlay : metal, tail, (i % 2 ? 0.82 : 1.22) * radius, t)
    }
  }
}
