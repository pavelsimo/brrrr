import { MathUtils } from 'three'
import { HZ, speed } from './course.ts'

const { clamp, smoothstep } = MathUtils

/** Ages are measured on the race clock so a skipped frame doesn't stretch an action. */
export function pose(
  t: number,
  speed: number,
  rise: number,
  turn: number,
  gathered: number,
  launchAge: number,
  boostAge: number,
  landAge: number,
  impact: number,
  hurtAge: number,
) {
  const running = smoothstep(speed, 0, 12)
  const lift = clamp(rise / 15, -1, 1)
  const takeoff = 1 - smoothstep(launchAge, 0.03, 0.24)
  // Hold a heavy landing low for a beat. Jump input can still break the
  // hold on the very next tick, including on an automatic spring.
  const land = impact * (1 - smoothstep(landAge, 0.04 + 0.04 * impact, 0.169)) * (1 - takeoff)
  const rebound = impact * Math.sin(Math.PI * smoothstep(landAge, 0.116, 0.31)) * (1 - takeoff)
  const fold = Math.sin(gathered * Math.PI)
  const kick = Math.sin(32 * hurtAge) * (1 - smoothstep(hurtAge, 0, 0.35))
  const stretch = 0.17 * takeoff - 0.28 * land + 0.078 * rebound - 0.09 * fold
  // Rotate around the battery, never around the point touching the track.
  const roll = smoothstep(boostAge, 0.085, 0.62)
  const bank = clamp(turn, -1, 1) * 0.48 + 0.26 * kick
  return {
    hover: 0.074 + 0.064 * Math.sin(t * 5.7) + 0.149 * rebound + 0.08 * running,
    pitch: -0.29 * running + 0.42 * lift + 0.16 * takeoff - 0.11 * land,
    roll: bank + (roll < 1 ? Math.PI * 2 * roll : 0),
    bank,
    stretch,
    takeoff,
    land,
    // The stalk is still pitching forward as the casing starts to rise.
    flex:
      landAge < 0.42
        ? impact * Math.sin(37 * landAge) * (1 - smoothstep(landAge, 0.09, 0.42)) * (1 - takeoff)
        : 0,
    running,
    fold,
    lift,
  }
}

// Sample 07 before each physics step. Both wings follow the same path,
// with the deepest slots trailing by up to a quarter second.
export class ThreadTrail {
  private history = new Float64Array(HZ / 4 + 1)
  private empty = true

  clear() {
    this.empty = true
  }

  record(x: number) {
    if (this.empty) this.history.fill(x)
    else this.history.copyWithin(1, 0)
    this.history[0] = x
    this.empty = false
  }

  offset(depth: number, tight: number, x: number, alpha: number) {
    if (this.empty) return 0
    // Gather already puts the first pair well behind 07.
    const ticks = clamp(6 * (1 - tight) + depth * 7, 1, HZ / 4)
    const age = ticks - alpha
    const i = Math.floor(age)
    const past = MathUtils.lerp(this.history[i], this.history[Math.ceil(age)], age - i)
    // A Warp Shuffle can cover several lanes in a fraction of a second.
    const limit = (speed * ticks) / HZ
    return clamp(past - x, -limit, limit)
  }
}

export function follower(
  n: number,
  t: number,
  gathered: number,
  m: ReturnType<typeof pose>,
  landAge: number,
  wakeAge: number,
) {
  const side = n % 2 ? 1 : -1
  const row = (n - 1) >> 3
  const column = ((n - 1) >> 1) % 4
  const wide = 1 - gathered
  const spread = column * 0.18 + row * 0.12 + 0.1
  // Each pilot has a consistent cadence and a different amount of follow-through.
  // Keep the outside of the formation close to its actual collision footprint.
  const pace = ((n * 17) % 31) / 31
  const beat = t * (6.2 + 2.8 * pace) + n * 2.4
  const wave = Math.sin(beat)
  const sway = Math.sin(t * 3.4 + n * 4.1)
  const delay = spread * 0.135 + 0.036 * pace
  const age = landAge - delay
  const contact = 1 - smoothstep(Math.abs(age), 0.015, 0.115)
  const bounce = Math.sin(Math.PI * smoothstep(age, 0.02, 0.31 + 0.06 * pace))
  const born = smoothstep(wakeAge - pace * 0.11, 0, 0.26)
  const hop = Math.sin(born * Math.PI)
  const lift = m.lift - (1 - smoothstep(landAge, 0, delay)) * (1 - m.takeoff) * 0.8
  const rush = Math.sin(beat - 1.25)
  const blink = smoothstep(Math.abs(((t + n * 1.7) % (2.7 + pace)) - 1.5), 0.021, 0.094)
  return {
    x:
      wide * ((row % 2 ? -0.13 : 0.045) * side + sway * 0.088) +
      gathered * (0.068 * wave + 0.056 * side * (row % 2)),
    y:
      (0.16 +
        0.13 * wave +
        0.054 * sway -
        spread * lift * 0.64 +
        hop * 0.65 +
        bounce * (0.15 + 0.24 * pace) +
        m.fold * (0.22 + column * 0.13 + pace * 0.33) -
        0.1 * contact) *
      (0.22 + 0.78 * wide),
    back:
      wide *
      (m.running * (0.24 + 0.15 * column + 0.36 * pace) - m.bank * side * 0.4 + 0.175 * rush + 0.36 * bounce),
    roll:
      m.bank * (0.47 + pace * 0.54) +
      side * (0.52 * m.fold - 0.09 * wide + 0.66 * hop + 0.2 * wave + 0.28 * bounce),
    pitch: m.pitch * 0.68 + 0.15 * rush + 0.35 * contact - 0.18 * bounce,
    yaw: side * (0.46 * m.fold - 0.14 * wide) + 0.2 * sway + 0.3 * m.bank * pace,
    scale: (0.36 + 0.64 * born + 0.19 * hop) * (1 - 0.09 * contact),
    stretch: (0.18 * hop - 0.3 * contact + 0.15 * bounce + 0.08 * rush) * (0.4 + 0.6 * wide),
    gaze: 0.44 * sway - m.bank,
    open: (0.18 + 0.82 * blink) * (1 - 0.73 * contact),
    cheer: Math.max(hop, bounce * 0.88),
    flick: 0.42 * rush - 0.74 * m.bank + 0.65 * side * contact,
    jet: 0,
    arms: (0.18 + 0.14 * rush + 0.58 * contact + 1.78 * bounce + 2.24 * hop) * (1 - 0.68 * gathered),
    swing: (0.26 * wave + 0.28 * m.bank + 0.4 * side * bounce) * (1 - 0.68 * gathered),
  }
}
