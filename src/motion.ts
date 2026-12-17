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
  const land = impact * (1 - smoothstep(landAge, 0.025, 0.145)) * (1 - takeoff)
  const rebound = impact * Math.sin(Math.PI * smoothstep(landAge, 0.065, 0.29)) * (1 - takeoff)
  const fold = Math.sin(gathered * Math.PI)
  const kick = Math.sin(32 * hurtAge) * (1 - smoothstep(hurtAge, 0, 0.35))
  const stretch = 0.17 * takeoff - 0.28 * land + 0.078 * rebound - 0.09 * fold
  // Rotate around the battery, never around the point touching the track.
  const roll = smoothstep(boostAge, 0.085, 0.62)
  const bank = clamp(turn, -1, 1) * 0.48 + 0.26 * kick
  return {
    hover: 0.074 + 0.064 * Math.sin(t * 5.7) + 0.105 * rebound + 0.08 * running,
    pitch: -0.29 * running + 0.42 * lift + 0.16 * takeoff - 0.11 * land,
    roll: bank + (roll < 1 ? Math.PI * 2 * roll : 0),
    bank,
    stretch,
    takeoff,
    land,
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
  const wave = Math.sin(t * 6.4 - spread * 4 + side * 0.48)
  const delay = spread * 0.135
  const contact = 1 - smoothstep(Math.abs(landAge - delay), 0.015, 0.115)
  const born = smoothstep(wakeAge - (n % 4) * 0.023, 0, 0.25)
  const hop = Math.sin(born * Math.PI)
  return {
    y:
      (0.08 +
        0.077 * wave -
        spread * m.lift * 0.68 +
        hop * 0.52 +
        m.fold * (0.32 + column * 0.14) -
        0.105 * contact) *
      (0.4 + 0.6 * wide),
    back: wide * (m.running * (0.24 + 0.18 * column) - m.bank * side * 0.46 + 0.075 * wave),
    roll: m.bank * 0.68 + side * (0.52 * m.fold - 0.14 * wide + 0.36 * hop + 0.1 * wave),
    pitch: m.pitch * 0.76 + 0.085 * wave + 0.23 * contact,
    yaw: side * (0.46 * m.fold - 0.08 * wide) + 0.09 * wave,
    scale: (0.36 + 0.64 * born + 0.19 * hop) * (1 - 0.09 * contact),
  }
}
