import { arenaPoint } from './arena.ts'
import type { Boss } from './boss.ts'
import type { Game } from './sim.ts'

export type Volley = {
  x: number
  z: number
  radius: number
  // Local to the attack, in simulation ticks. The lock never follows 07.
  start: number
  land: number
  fromX: number
  fromZ: number
  height: number
  inside: boolean
  parried: boolean
}

export const parryTicks = 27
// How long a missed parry locks the next one.
export const whiffTicks = 48
export const counterNames = {
  hopper: 'Fault line',
  volta: 'Fork lightning',
  ampere: 'Hammer blow',
  blackwell: 'Eclipse',
  kepler: 'Icefall',
  maxwell: 'Flare vents',
  pascal: 'Pile driver',
  turing: 'Wing storm',
  tesla: 'Arc discharge',
  fermi: 'Dissonance',
  ada: 'Light scatter',
  rubin: 'Rotor blades',
}

// Each guardian controls a different part of the floor. Aim once per volley
// and cache those positions for the telegraph, contact test and bank shot.
export function plan(b: Boss, x: number, z: number) {
  const phase = b.hits
  const side = phase % 2 ? -1 : 1
  const cast = (cx: number, cz: number, r: number, delay: number, fromX = 0, height = 1.25, fromZ = 7) => {
    b.volley.push({
      ...arenaPoint(cx, cz, 0.4),
      radius: r,
      start: b.phase,
      land: b.phase + delay,
      fromX,
      fromZ,
      height,
      inside: false,
      parried: false,
    })
  }
  switch (b.level) {
    case 'tesla':
      cast(x, z, 2.7, 118)
      if (phase) cast(-b.socket.x, -3, 2.6, 150, 4 * side)
      break
    case 'fermi':
      cast(x, z, 2.6, 90)
      if (phase) cast(0, 0, 2.5, 72, 3 * side)
      break
    case 'ada':
      cast(x, z, 2.4, 102)
      if (phase) cast(-b.socket.x, 1, 2.5, 120, -3 * side)
      if (phase === 2) cast(5, -3, 2.5, 118, 3)
      break
    case 'rubin': {
      // Split the deck around the safe return lane.
      const dir = x > 0 ? -1 : 1
      cast(x + dir * 5, z, 2.45, 149, 3 * dir, 3.3)
      if (phase) cast(x + dir * 9.5, -3, 2.35, 136, -3 * dir, 3.3)
      if (phase === 2) cast(x - dir * 5, -3, 2.45, 132, -3 * dir, 3.3)
      break
    }
    case 'hopper': {
      // The wings drive a row of teeth up from the deck just outside
      // the eye. Cutting inside the ring is safer than backing away.
      const q = b.slam
      if (phase === 2) {
        const s = q.x < 0 ? 1 : -1
        cast(q.x + s * 5.2, q.z - 1, 2.1, b.slamTick - b.phase, q.x, 1.3, q.z)
        cast(q.x - s * 4.8, q.z - 0.6, 2.1, b.slamTick - b.phase, q.x, 1.3, q.z)
      }
      break
    }
    case 'volta': {
      const s = x > 0 ? -1 : 1
      cast(phase === 1 ? x + 5 * s : x, z, 2.65, 92, 3 * s, 4)
      if (phase) cast(x + 5 * s, 0, 2.45, 105, 3 * s, 4)
      if (phase === 2) {
        cast(x - 5 * s, z, 2.65, 92, -3, 4)
        cast(x - 5 * s, 0, 2.45, 105, -3, 4)
      }
      break
    }
    case 'ampere': {
      // An active Megacore plows through these punches.
      if (phase === 0) {
        const hand = x < 0 ? -1 : 1
        cast(x, z, 2.64, 82, 5 * hand, 1.4, 0)
        cast(-4 * hand, -3.4, 2.64, 82, -5 * hand, 1.4, 0)
      } else {
        const s = Math.sign(b.impact.x)
        cast(x, z, 2.75, 88, phase === 1 ? -5 * s : 0, 2.3, 1)
        if (phase === 2) cast(0, 3, 3, 83, 0, 2.3, 3)
      }
      break
    }
    case 'blackwell': {
      // Beam spots close the approaches. Gold towers shelter the player.
      cast(x, z, 3.72, 124, 0, 6)
      if (phase) cast(0, -2, 2.65, 138, -3 * side, 6)
      if (phase === 2) cast(x * 0.62, z * 0.62, 3.35, 156, 3 * side, 6)
      break
    }
    case 'kepler': {
      // Shards aim at the skid mark, not the player. Keep carving or
      // take the inside line and reverse through the gap.
      cast(x, z, 2.67, 94, 0, 2)
      if (phase) cast(x > 0 ? 6 : -6, -2, 2.2, 110, 3, 1.25)
      if (phase === 2) cast(x > 0 ? -7 : 7, -2, 2.12, 118, -3, 1.25)
      break
    }
    case 'maxwell': {
      // The hot perimeter funnels the player to the intersection. Jump
      // the approaching wall or tap Gather to turn it back on the ground.
      const along = b.beamAxis === 'x'
      for (const s of [-1, 1]) {
        const flank = along ? z + 1 : x
        const reach = s * Math.max(5.9, s * flank)
        const depth = Math.abs(flank) > 3 ? (along ? x : z) : along ? 0 : -1
        cast(along ? depth : reach, along ? reach - 1 : depth, 3.08, phase ? 92 : 124, 3 * s, 3.6)
        if (phase >= 2) cast(along ? s * 5.9 : 0, along ? -1 : -1 + s * 5.9, 2.96, 104, -3 * s, 3.6)
      }
      break
    }
    case 'pascal': {
      // Follow the launch. The piston clears the advancing row of rams.
      const pad = b.piston.x
      cast(x, z, 2.38, 123, pad, 2.5)
      cast(pad + (x < pad ? 5.25 : -5.25), -3, 2.38, 151, pad, 2.5)
      if (phase) cast(0, 1.4, 2.45, 105, 0, 2.5)
      if (phase === 2) cast(-pad, 1, 2.3, 118, -pad, 2.5)
      break
    }
    case 'turing': {
      // If the player hangs back after the shuffle, the nearest moth dives again.
      const wing = x < 0 ? -6 : 6
      cast(x, z, 2.6, 124, wing, 3, 1)
      if (b.phase > 1) break
      cast(-wing, 1, 2.6, 124, -wing, 3, 1)
      if (phase) cast(0, 2.6, 2.35, 124, 0, 3, 1)
      if (phase === 2) cast(0, -7, 3.2, 155, 0, 3, 1)
      break
    }
  }
}

export function hazard(b: Boss, g: Game, shot: Volley, x: number, z: number) {
  if (b.level === 'blackwell' && b.targetedTower >= 0) return false
  if (b.level === 'ampere' && g.mega) return false
  return Math.hypot(x - shot.x, z - shot.z) < shot.radius
}
