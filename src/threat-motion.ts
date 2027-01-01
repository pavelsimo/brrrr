import { MathUtils, type Group, type Object3D } from 'three'
import { windup, type Foe } from './foes.ts'
import type { Level } from './levels.ts'

const { sin, cos, abs, max, PI } = Math
const { smoothstep: ease } = MathUtils

// Each rig is reused in encounter order, not assigned to a particular foe.
// Write absolute poses so changing lanes, rewinding or reusing an airborne
// victim cannot transfer momentum from a different machine.
export function ramPose(
  level: Level,
  f: Foe,
  age: number,
  time: number,
  body: Group,
  wheels: Object3D,
  ram: Object3D,
  reduced: boolean,
) {
  const wind = f.state === 'windup'
  const run = f.state === 'charge'
  const stun = f.state === 'stun'
  const phase = time * 6 + f.spec.z
  const p = wind ? age / windup : 0
  // Latch the carriage on the last aim tick. Fire the tool along its
  // own axis on release, leaving the painted lane and root unchanged.
  const brace = ease(p, 0, 0.7)
  const snap = run ? ease(age, -1, 6) : 0
  const load = brace + (run ? 1 - snap : 0)
  const tremor = reduced ? 0 : load * sin(time * 57)
  const rest = reduced || run || wind || stun ? 0 : sin(phase)
  const cycle = reduced || !run ? 0 : sin(age * 0.27)
  // Distinct loading gestures end on the same release tick. Only the
  // armour moves off axis. The leading edge stays on the marked line.
  const rock = reduced ? 0 : Math.sin(Math.PI * brace)
  const paw = wind && !reduced ? Math.sin(4 * PI * p) * Math.sin(PI * p) : 0
  let crouch = 0,
    tool = 0
  let travel = 0.3,
    nod = 0,
    lean = 0,
    lift = 0,
    extension = snap,
    roll = 0
  switch (level) {
    case 'tesla':
      roll = 0.09 * tremor + 0.17 * paw
      crouch = 0.21 * load
      tool = 0.32 * load
      nod = -0.09 * rest + 0.048 * cycle
      break
    case 'hopper':
      lift = 0.037 * abs(cycle) + 0.082 * abs(paw)
      tool = -0.12 * load
      nod = 0.052 * load + 0.046 * cycle
      break
    case 'volta':
      lean = 0.14 * rest + 0.083 * cycle + 0.24 * paw
      tool = -0.32 * rock + 0.17 * load
      crouch = 0.14 * load
      nod = 0.08 * rest - 0.14 * abs(cycle)
      break
    case 'ampere':
      lift = -0.086 * load
      crouch = 0.12 * load
      tool = 0.27 * rock
      nod = 0.068 * snap
      break
    case 'kepler':
      travel = 0.42
      roll = 0.21 * cycle + 0.11 * rest - 0.26 * rock
      tool = -0.15 * load
      nod = -0.106 * load - 0.09 * abs(cycle)
      break
    case 'rubin':
      roll = 0.11 * rest - 0.13 * cycle - 0.28 * rock
      crouch = 0.19 * load
      lean = 0.07 * rest
      lift = -0.08 * load + 0.045 * rest
      break
    case 'fermi':
      travel = 0.42
      extension = snap * (0.84 + 0.16 * cycle)
      nod = -0.15 * load + 0.09 * cycle
      lift = 0.07 * abs(rest) + 0.11 * abs(paw)
      tool = 0.28 * paw
      break
    case 'maxwell':
      travel = 0.41
      lean = 0.17 * cycle + 0.1 * rest + 0.29 * rock
      roll = -0.28 * rock
      roll += 0.09 * cycle
      break
    case 'pascal':
      lift = -0.11 * load + 0.04 * rest
      crouch = 0.21 * load
      tool = -0.24 * load
      nod = 0.11 * snap
      break
    case 'turing':
      roll = 0.22 * Math.tanh(3 * rest) + 0.15 * cycle + 0.28 * Math.tanh(paw * 3)
      lean = -roll * 0.74
      break
    case 'blackwell':
      roll = 0.22 * rest + 0.24 * cycle
      lift = 0.068 * rest + 0.34 * load
      nod = -0.13 * load
      roll += 0.17 * rock
      break
    case 'ada':
      lean = 0.14 * rest
      roll = -lean + 0.13 * cycle
      nod = 0.09 * load - 0.24 * rock
      lift = 0.215 * rock
      tool = -0.14 * rock
      break
  }
  if (stun) {
    const wobble = reduced ? 0 : 1 - ease(age, 18, 114)
    roll = 0.14 + wobble * 0.26 * sin(age * 0.14)
    lean = wobble * 0.34 * sin(age * 0.095)
    nod = 0.13 * wobble
  }
  body.scale.y = 1 - crouch
  body.position.set(0.047 * tremor, lift + 0.035 * rest, -0.49 * load)
  body.rotation.set(nod - 0.195 * load + 0.103 * snap, lean, roll)
  wheels.rotation.x = reduced ? 0 : wind ? time * 42 : run ? time * 48 : stun ? 6 * ease(age, 0, 40) : 0
  ram.position.z = 0.8 + travel * extension - 0.08 * load
  ram.rotation.x = tool + 0.09 * snap + 0.042 * tremor + 0.038 * rest
}

export function pairedPose(
  level: Level,
  side: number,
  part: Object3D,
  coil: Object3D,
  time: number,
  f: Foe,
  reduced: boolean,
) {
  // The tether emitter stays level and exactly at knee height while
  // the two sentries try to pull apart.
  const t = reduced ? 0 : time
  const beat = reduced ? 0 : sin(t * 1.7 + f.spec.z)
  const pull = reduced ? 0 : cos(t * 1.7 + f.spec.z)
  let pitch = 0,
    yaw = 0,
    roll = 0,
    spin = t * 7,
    bounce = 0
  switch (level) {
    case 'hopper':
      roll = 0.21 * Math.tanh(pull * 3)
      bounce = 0.046 * abs(pull)
      spin = (Math.round(t * 2) * PI) / 3
      break
    case 'fermi':
      roll = 0.14 * pull
      pitch = 0.08 * sin(t * 12)
      spin = t * 4 + 0.57 * sin(t * 8)
      break
    case 'kepler':
      roll = -0.16 * beat
      bounce = 0.089 * abs(pull)
      spin = t * 1.6
      break
    case 'maxwell':
      roll = 0.15 * sin(t * 3)
      pitch = 0.08 * pull
      spin = t * 2.7
      break
    case 'turing':
      // Both mirrored foxes look outwards, then one steals a glance back.
      yaw = 0.3 * pull + 0.18 * sin(t * 6) * side
      roll = 0.12 * beat * side
      spin = 1.5 * sin(t * 3)
      break
    case 'blackwell':
      roll = 0.28 * sin(t * 1.84)
      bounce = 0.093 * sin(t * 3.68)
      spin = -t * 4
      break
    case 'ada':
      yaw = 0.32 * sin(t * 2.7)
      roll = 0.13 * pull
      spin = t * 3 + 0.73 * sin(t * 3)
      break
  }
  part.rotation.set(pitch, yaw * side, roll * side)
  part.position.y = bounce
  coil.rotation.y = spin * side
}

export function leakPose(
  level: Level,
  f: Foe,
  dome: Object3D,
  base: Object3D,
  time: number,
  reduced: boolean,
) {
  const small = (f.spec.size ?? 1) < 0.8
  const t = time * (small ? 1.67 : 1) + f.spec.z
  const step = reduced ? 0 : sin(9 * t)
  const breath = reduced ? 0 : sin(t * 5)
  let pitch = 0,
    yaw = 0,
    roll = 0,
    stretch = 0,
    lift = 0
  switch (level) {
    case 'tesla':
      stretch = 0.12 * step
      roll = 0.064 * breath
      break
    case 'hopper':
      // An overloaded luggage stack lists opposite the turning cart.
      roll = 0.13 * step
      lift = 0.044 * abs(step)
      break
    case 'volta':
      pitch = 0.12 * step
      stretch = 0.14 * breath
      break
    case 'kepler':
      roll = 0.19 * breath
      stretch = 0.08 * abs(step)
      break
    case 'maxwell':
      yaw = 0.22 * step
      roll = -0.13 * step
      lift = 0.066 * abs(step)
      break
    case 'pascal':
      stretch = 0.14 * Math.tanh(3 * breath)
      roll = 0.11 * step
      break
    case 'blackwell':
      yaw = 0.25 * breath
      lift = 0.11 * breath
      stretch = -0.056 * step
      break
    case 'ada':
      yaw = 0.27 * Math.tanh(2 * breath)
      roll = 0.12 * step
      stretch = 0.05 * breath
      break
  }
  base.rotation.z = step * (level === 'maxwell' ? 0.105 : 0.041)
  dome.rotation.set(pitch, yaw, roll)
  dome.position.y = lift
  dome.scale.set(1 - stretch * 0.55, 1 + stretch, 1 - stretch * 0.55)
}

export function shieldPose(
  level: Level,
  f: Foe,
  age: number,
  time: number,
  body: Group,
  left: Object3D,
  right: Object3D,
  reduced: boolean,
) {
  const recoil = reduced ? 0 : 0.65 * sin(age * 0.17) * (1 - ease(age, 6, 32))
  const exposed = f.spec.captain && f.plates <= 1
  const open = exposed ? 1 : f.state === 'open' ? ease(age, 0, 12) * (1 - ease(age, 100, 120)) : 0
  const a = (1.7 + recoil) * open
  const load = f.state === 'windup' ? ease(age, 0, 62) : 0
  const bash = f.state === 'charge' ? 1 - ease(age, 10, 26) : 0
  const t = reduced ? 0 : time
  const gait = sin(t * 7) * (1 - open)
  // Always part the armour on the first hit. A piston retracts straight
  // up, a container swings on its hinges, the ice plates shear diagonally.
  let slide = 0,
    twist = 0,
    lift = 0,
    pitch = 0
  switch (level) {
    case 'ampere':
      pitch = 0.16 * load - 0.13 * bash
      lift = -0.13 * load + 0.25 * open
      break
    case 'kepler':
      twist = 0.4 * open
      slide = 0.22 * open
      lift = 0.06 * abs(gait)
      break
    case 'maxwell':
      pitch = 0.13 * gait
      lift = 0.105 * abs(gait)
      twist = 0.19 * open
      break
    case 'pascal':
      lift = 0.4 * open - 0.135 * load
      slide = 0.14 * open
      break
    case 'turing':
      twist = 0.52 * open + 0.06 * gait
      pitch = 0.12 * load
      break
    case 'blackwell':
      slide = 0.32 * open
      twist = -0.39 * open
      lift = 0.077 * sin(t * 3)
      break
    case 'ada':
      twist = 0.62 * open
      lift = 0.18 * open + 0.066 * abs(gait)
      pitch = 0.105 * load
      break
  }
  left.rotation.set(pitch, -a, twist)
  right.rotation.set(pitch, a, -twist)
  left.position.x = -1.21 - slide
  right.position.x = 1.21 + slide
  left.position.y = right.position.y = 0.788 + lift
  body.position.set(0, 0.044 * abs(gait), -0.16 * load + 0.09 * bash)
  body.rotation.x = 0.15 * load - 0.08 * bash
}

// All baked dive visors share a face plane. Keep the paired lights on
// it as they narrow into the dive, in both the squad and the solo rig.
// Half-spacing, lift, width, height, resting slant.
export const optics: Record<Level, readonly [number, number, number, number, number]> = {
  tesla: [0.188, 0.018, 0.76, 1.36, 0.34],
  hopper: [0.189, 0.036, 1.13, 0.86, -0.24],
  volta: [0.201, -0.008, 1.17, 1.43, 0.06],
  ampere: [0.184, 0.01, 1.19, 0.78, 0.46],
  kepler: [0.212, -0.026, 0.87, 1.49, -0.13],
  rubin: [0.161, 0.018, 1.11, 0.59, 0.03],
  fermi: [0.177, 0.02, 0.78, 1.28, -0.43],
  maxwell: [0.219, 0.048, 0.92, 1.01, 0.28],
  pascal: [0.155, -0.011, 0.68, 1.4, 0.02],
  turing: [0.209, 0.012, 0.83, 1.21, 0.71],
  blackwell: [0.182, -0.012, 1.26, 0.53, 0.42],
  ada: [0.204, -0.017, 0.85, 1.04, 0.62],
}

export function wingBeat(level: Level, phase: number, side: number) {
  switch (level) {
    case 'tesla':
      return 0.42 + 0.36 * Math.sin(phase * 4.6)
    case 'hopper':
      return 0.29 + 0.32 * Math.tanh(3 * Math.sin(phase * 0.74))
    case 'volta':
      return 0.35 + 0.58 * Math.sin(phase * 3)
    case 'ampere':
      return 0.1 + 0.27 * Math.abs(Math.sin(phase * 1.41))
    case 'kepler':
      return 0.02 + 0.42 * Math.sin(phase * 0.63)
    case 'rubin':
      return 0.21 + 0.2 * Math.sin(phase * 2.7) * side
    case 'fermi':
      return 0.4 + 0.45 * Math.sin(phase * 1.93)
    case 'maxwell':
      return 0.05 + 0.38 * Math.sin(phase * 0.8)
    case 'pascal':
      return 0.33 + 0.27 * Math.tanh(3 * Math.cos(phase))
    case 'turing':
      return 0.32 + side * 0.61 * Math.sin(phase * 1.42)
    case 'blackwell':
      return side * phase
    case 'ada':
      return 0.33 + 0.49 * Math.sin(phase * 0.94 + side * 0.52)
  }
}
