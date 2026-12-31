import { MathUtils, type Group, type Mesh } from 'three'
import { HZ } from './course.ts'
import type { Bot } from './encounters.ts'
import type { Game } from './sim.ts'

const { sin, cos, max, PI } = Math
const { smoothstep: ease } = MathUtils

// The simulation moves the whole patrol. Only rotate the shell around its
// belly here, so a change of expression never drags the feet across the deck.
function pivot(shell: Mesh, height: number, x: number, y: number, z: number, lift: number) {
  shell.rotation.set(x, y, z, 'YXZ')
  shell.position.set(0, -height, 0).applyQuaternion(shell.quaternion)
  shell.position.y += height + lift
}

export function patrolPose(
  game: Game,
  bot: Bot,
  root: Group,
  shell: Mesh,
  joint: Mesh,
  cargo: Group | undefined,
  reduced: boolean,
) {
  const { level } = game
  const t = bot.motionTick / HZ
  const phase = t * 2 + bot.spec.z
  const sweep = cos(phase)
  const look = Math.atan2(game.p.x - bot.p.x, max(2.4, bot.p.z - game.p.z))
  const hit = bot.dead && !reduced ? ease(game.tick - bot.burstAt, 5, 28) : 0
  root.scale.setScalar(1)
  root.rotation.set(0, look * 0.62, 0, 'YXZ')
  joint.rotation.set(0, 0, 0)
  joint.scale.setScalar(1)
  if (cargo) {
    cargo.visible = !!bot.caught
    const escape = bot.caught ? max(0, t - bot.caughtAt / HZ) : 0
    const snatch = sin(PI * ease(escape, 0, 0.39))
    const flee = ease(escape, 0, 0.17)
    const breath = sin(t * 4 + bot.spec.z)
    let roll = 0,
      pitch = 0,
      swivel = 0,
      lift = 0,
      spin = -7 * t - 5 * escape
    switch (level) {
      case 'tesla':
        roll = 0.14 * sin(phase)
        pitch = 0.04 * sin(t * 3) - 0.13 * flee
        spin -= 0.45 * sin(t * 8)
        break
      case 'hopper': // Loaded baggage cart rocks back on its rear axle.
        pitch = 0.05 * Math.abs(sin(phase * 4)) - 0.19 * snatch
        roll = -0.09 * sin(phase)
        spin = -4 * t + 0.21 * sin(phase * 6) - 6 * escape
        break
      case 'volta': // Close around the prey in two gulps.
        lift = 0.065 * breath
        pitch = 0.09 * breath + 0.22 * snatch * cos(escape * 24)
        swivel = 0.14 * sin(phase)
        spin = -3.4 * t - 0.78 * breath - 10 * escape
        break
      case 'ampere':
        lift = -0.086 * max(0, sin(phase * 4)) ** 4
        roll = 0.04 * cos(phase * 4)
        spin = 4 * t - 0.24 * sin(t * 15) + 7 * escape
        break
      case 'kepler':
        roll = -0.16 * sweep
        pitch = 0.09 * sin(phase) - 0.26 * snatch
        spin = 2.7 * t + 0.82 * sin(phase)
        break
      case 'rubin': // Snap to the next lane and bank through the turn.
        roll = -0.22 * sin(phase)
        swivel = 0.18 * Math.tanh(5 * sweep)
        spin = -11 * t - 8 * escape
        break
      case 'fermi':
        lift = 0.09 * max(0, sin(t * 8)) ** 3
        roll = 0.14 * sin(t * 4)
        spin = -6 * t + 0.36 * sin(t * 8)
        break
      case 'maxwell':
        roll = 0.16 * sin(phase * 1.5)
        pitch = 0.09 * cos(phase * 1.5) - 0.08 * flee
        spin = -3 * t + 1.6 * sweep
        break
      case 'turing':
        roll = 0.2 * Math.tanh(4 * sweep)
        spin = 2.2 * sin(phase * 2)
        break
      case 'blackwell':
        spin = 2 * t + 10 * escape
        roll = -0.24 * cos(t * 1.6)
        lift = 0.079 * sin(t * 1.6)
        break
      case 'ada':
        swivel = 0.21 * sin(phase)
        roll = 0.11 * cos(phase * 2)
        spin = -phase + 0.61 * cos(phase * 3)
        break
    }
    // Move the entire intake with its bearings, leaving the rescued crew upright.
    if (!reduced) {
      root.rotation.x = pitch - 0.085 * flee
      root.rotation.y += swivel
      root.rotation.z = roll
      root.position.y += lift
      joint.rotation.z = spin + hit * 5
      joint.scale.setScalar(1 + 0.11 * snatch - 0.35 * hit)
      cargo.rotation.z = -roll
      cargo.position.y = 0.24 * snatch
    } else {
      cargo.rotation.z = cargo.position.y = 0
    }
    return
  }
  // Match Bot.update exactly. The descending half of a jump needs a
  // different pose from the ascending half at the same height.
  const a = t * 4.6 + bot.spec.z
  const air = reduced ? 0 : max(0, sin(a))
  const push = air * cos(a) * 2
  const land = reduced ? 0 : max(0, -sin(a * 2)) * max(0, -cos(a)) ** 4
  const load = reduced ? 0 : max(0, -sin(a * 2)) * max(0, cos(a)) ** 4
  const squat = load + land
  let pitch = 0,
    roll = 0,
    yaw = 0,
    stretch = 0,
    tuck = 0
  if (!reduced)
    switch (level) {
      case 'hopper':
        pitch = 0.19 * land - 0.16 * load
        yaw = 0.15 * Math.tanh(4 * sweep)
        tuck = air * 0.16
        break
      case 'volta': // Frog kicks out, folds at the apex, reaches for the landing.
        pitch = -push * 0.22 + 0.13 * squat
        tuck = 0.32 * air * air
        stretch = 0.17 * push
        joint.rotation.x = 0.39 * push
        break
      case 'ampere':
        stretch = -0.31 * squat + 0.08 * air
        pitch = 0.105 * land
        break
      case 'kepler':
        roll = -0.24 * sin(phase)
        yaw = 0.25 * sweep
        joint.rotation.y = sweep * (0.38 + 0.44 * air)
        tuck = 0.14 * air
        break
      case 'rubin':
        roll = 0.16 * sin(phase) + 0.083 * push
        pitch = -0.11 * push
        joint.rotation.z = -0.12 * sin(phase)
        stretch = -0.17 * squat
        break
      case 'fermi':
        roll = 0.17 * sin(a * 2)
        stretch = 0.13 * sin(a * 5) * air - 0.21 * land
        joint.rotation.y = 0.23 * cos(a * 2)
        break
      case 'maxwell':
        roll = 0.17 * cos(a)
        pitch = -0.15 * push
        stretch = 0.25 * air - 0.22 * squat
        break
      case 'blackwell':
        yaw = 0.21 * sin(a)
        roll = 0.08 * sweep
        tuck = 0.25 * ease(air, 0, 0.77)
        joint.rotation.y = -yaw * 1.6
        break
      case 'ada':
        roll = 0.16 * push * sweep
        yaw = -0.19 * push
        pitch = 0.14 * load - 0.09 * land
        tuck = 0.21 * air
        break
    }
  pivot(shell, 0.73, pitch, yaw, roll, 0.26 * stretch - 0.068 * squat + 0.12 * hit)
  joint.position.y = tuck - 0.12 * max(0, stretch) - 0.44 * hit
  joint.rotation.z += hit * 1.1
  joint.scale.y = 1 + stretch - 0.23 * tuck
  root.scale.set(1 + 0.06 * squat, 1 - 0.063 * squat, 1 + 0.03 * squat)
}
