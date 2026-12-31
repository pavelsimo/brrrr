import { reflectionInterval } from './mirage.ts'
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

export const parryTicks = 48
// Marked shots give a full half-second to react to the amber pad.
export const volleyParryTicks = 60
// How long a missed parry locks the next one.
export const whiffTicks = 32
export const counterNames = {
  hopper: 'Fault line',
  volta: 'Fork lightning',
  ampere: 'Hammer blow',
  blackwell: 'Eclipse',
  kepler: 'Icefall',
  maxwell: 'Pressure vents',
  pascal: 'Pile driver',
  turing: 'Wing storm',
  tesla: 'Arc discharge',
  fermi: 'Dissonance',
  ada: 'Light scatter',
  rubin: 'Rotor blades',
}

// Each guardian controls a different part of the floor. Aim once per volley
// and cache those positions for the telegraph, contact test and bank shot.
export function plan(b: Boss, x: number, z: number, velocity: Game['v']) {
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
  // One readable counter per opening. Don't overlay a separate target
  // on a sweep, moving hoop, tower sight or piston launch.
  switch (b.level) {
    case 'tesla':
      return cast(x, z, 2.7, 118)
    case 'fermi':
      return cast(x, z, 2.6, 90)
    case 'ada':
      if (b.act === 2) {
        const side = Math.floor(b.phase / reflectionInterval) % 2 ? 1 : -1
        return cast(x, z, 3.5, 84, side * 7, 1.35, 8)
      }
      return cast(b.socket.x, b.socket.z, 3.25, 102 - b.hits * 9, 0, 1.2)
    case 'volta':
      return cast(x, z, 2.65, 92, x > 0 ? -3 : 3, 4)
    case 'ampere': {
      // The surviving gauntlet keeps firing while the visor is exposed.
      const arm = x < 0 ? 0 : 1
      const cannon = b.broken.has(arm) && !b.broken.has(1 - arm) ? 1 - arm : arm
      return cast(x, z, 2.64, 88, cannon ? 5 : -5, 1.4, 0)
    }
    case 'kepler': {
      // Lead a skater slightly, but always leave the current position
      // inside the warning. Never track a turn once the circle is down.
      const lead = Math.min(0.2, 2.4 / Math.max(1, Math.hypot(velocity.x, velocity.z)))
      return cast(x + velocity.x * lead, z + velocity.z * lead, 3.2, b.act === 3 ? 76 : 90, 0, 1.25, 10)
    }
    case 'maxwell': {
      const along = b.beamAxis === 'x'
      const flank = along ? z + 1 : x
      const side = flank >= 0 ? 1 : -1
      const reach = side * Math.max(5.9, Math.abs(flank))
      const depth = Math.abs(flank) > 3 ? (along ? x : z) : along ? 0 : -1
      cast(along ? depth : reach, along ? reach - 1 : depth, 3.08, b.hits ? 92 : 124, 3 * side, 3.6)
      break
    }
  }
}

export function hazard(b: Boss, g: Game, shot: Volley, x: number, z: number) {
  if (b.level === 'ampere' && g.mega) return false
  return Math.hypot(x - shot.x, z - shot.z) < shot.radius
}
