import type { Level } from './levels.ts'

// Signed distance in deck units. Positive is the part driven by the guardian.
// Use the continuous contour both for contact and for machining the deck.
const mod = (x: number, period: number) => x - period * Math.floor(x / period)
const band = (x: number, radius: number, period: number) =>
  radius - Math.abs(mod(x + period / 2, period) - period / 2)

export function pipeKey(key: number, cycle: number) {
  // The left bank runs from outside in. The right bank runs inside out.
  return (0b10110101 & (1 << mod(key - cycle * 3, 8))) !== 0
}

export type Trail = readonly { x: number; z: number }[]
export function contour(level: Level, k: number, x: number, z: number, echo: Trail, cannons = 3): number {
  switch (level) {
    case 'tesla':
      return band(x + 5 * k - 2.5, 2.5, 10)
    case 'fermi': {
      const key = Math.min(7, Math.max(0, Math.floor((x + 16) / 4)))
      const d = x + 16 - 4 * key
      const on = pipeKey(key, k)
      // No drop between two adjacent raised keys.
      const left = key && pipeKey(key - 1, k) !== on ? d : 4
      const right = key < 7 && pipeKey(key + 1, k) !== on ? 4 - d : 4
      return (on ? 1 : -1) * Math.min(left, right)
    }
    case 'hopper':
      return band(Math.hypot(x, z) + k * 4 - 2, 2, 8)
    case 'volta': {
      const r = Math.hypot(x, z)
      return Math.min(r - 1, 2.6 - Math.abs(Math.sin(2.5 * (Math.atan2(x, z) + k * 0.42))) * r)
    }
    case 'ampere': {
      // The two capacitors are wired straight down the deck. A blown
      // socket stays dark. Without either fist the visor fires alone.
      if (!cannons) return 3.35 - Math.abs(x)
      const left = cannons & 1 ? 3.2 - Math.abs(x + 5) : -16
      const right = cannons & 2 ? 3.2 - Math.abs(x - 5) : -16
      return Math.max(left, right)
    }
    case 'kepler':
      return (Math.hypot(x, z) - 8) * (k % 2 ? -1 : 1)
    case 'rubin': {
      const r = Math.hypot(x, z)
      const phase = Math.atan2(x, z) + Math.PI * (r / 14 + k * 0.27)
      return Math.sin(2 * phase) * Math.min(2.4, r / 2)
    }
    case 'maxwell': {
      const a = band(x + 5 * k - 2.5, 2.5, 10)
      const b = band(z - 2.5, 2.5, 10)
      return Math.sign(a * b) * Math.min(Math.abs(a), Math.abs(b))
    }
    case 'pascal': {
      // Four cylinder heads and an optional central ram.
      const a = k * 0.8
      const u = x * Math.cos(a) - (z + 4) * Math.sin(a)
      const v = x * Math.sin(a) + (z + 4) * Math.cos(a)
      const reach = Math.max(Math.abs(u), Math.abs(v))
      return 4.4 - Math.hypot(reach - (k % 2 && reach < 4.5 ? 0 : 9), Math.min(Math.abs(u), Math.abs(v)))
    }
    case 'turing': {
      const a = k * 0.7
      const b = a + Math.PI / 2.4
      return (
        2.5 -
        Math.min(
          Math.abs(x * Math.cos(a) + (z + 5) * Math.sin(a)),
          Math.abs(x * Math.cos(b) + (z + 5) * Math.sin(b)),
        )
      )
    }
    case 'blackwell':
      return Math.min(Math.abs(z + 5) - 2, k % 3 === 2 ? 5 - Math.abs(x) : k % 3 ? 1 + x : 1 - x)
    case 'ada': {
      let d = 100
      for (const q of echo) d = Math.min(d, (x - q.x) ** 2 + (z - q.z) ** 2)
      return 2.6 - Math.sqrt(d)
    }
  }
}

function ease(t: number) {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

// A bevel you can sprint up. The centre of the seam is the damage boundary.
export function bevel(d: number) {
  return ease(0.5 + d / 1.65)
}

export function travel(age: number) {
  // Preload, seat the plates well before the jump cue, then punch down.
  // Leave them high enough to jump from on the next approach.
  return (
    (0.83 * ease(age / 64) +
      0.17 * ease((age - 64) / 31) -
      0.37 * ease((age - 95) / 11) +
      0.18 * ease((age - 106) / 18)) *
    (1 - ease((age - 155) / 69))
  )
}
