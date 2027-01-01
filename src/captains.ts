import { HZ } from './course.ts'
import type { Foe, FoeSpec, SyncSpec } from './foes.ts'
import type { Level } from './levels.ts'

// The rig comes from the city's own enemy collection. Each fight has
// one lead, a pair of escorts and a faster last attack.
type Captain = {
  name: string
  kind: 'interrupt' | 'conflict' | 'leak' | 'scoreboard'
  escort: 'interrupt' | 'miss' | 'leak' | 'scoreboard'
  speed: number
}
export const captains: Record<Level, Captain> = {
  tesla: { name: 'Copperhead', kind: 'interrupt', escort: 'leak', speed: 14 },
  hopper: { name: 'Turnstile Express', kind: 'interrupt', escort: 'interrupt', speed: 17 },
  volta: { name: 'Gigagrub', kind: 'leak', escort: 'leak', speed: 3 },
  ampere: { name: 'Clampdown', kind: 'conflict', escort: 'miss', speed: 4 },
  kepler: { name: 'Pufferberg', kind: 'leak', escort: 'interrupt', speed: 4 },
  rubin: { name: 'Flash Hound', kind: 'interrupt', escort: 'miss', speed: 21 },
  fermi: { name: 'Fortissimo', kind: 'scoreboard', escort: 'interrupt', speed: 3 },
  maxwell: { name: 'King Claw', kind: 'conflict', escort: 'leak', speed: 5 },
  pascal: { name: 'Pile Driver', kind: 'interrupt', escort: 'scoreboard', speed: 18 },
  turing: { name: 'Shutterbug', kind: 'scoreboard', escort: 'miss', speed: 5 },
  blackwell: { name: 'Critical Mass', kind: 'leak', escort: 'miss', speed: 5 },
  ada: { name: 'Prism Guard', kind: 'conflict', escort: 'scoreboard', speed: 6 },
}

export function escorts(level: Level, room: SyncSpec): FoeSpec[] {
  const { escort: kind } = captains[level]
  return [-1, 1].map((side) => ({
    kind,
    wave: room.id,
    escort: true,
    x: room.x + side * Math.min(5, room.width / 2 - 2),
    y: room.y,
    z: room.z - (kind === 'scoreboard' ? 5 : side < 0 ? 14 : 9),
    size: kind === 'leak' ? 0.69 : 0.95,
  }))
}

export function captainWave(level: Level, room: SyncSpec): FoeSpec[] {
  const { kind } = captains[level]
  return [
    {
      kind,
      wave: room.id,
      captain: true,
      x: room.x,
      y: room.y,
      z: room.z - 10,
      size: kind === 'interrupt' ? 2 : 1.75,
    },
    ...escorts(level, room),
  ]
}

export const hitPause = Math.round(0.75 * HZ)
export const guarded = (f: Foe) => f.kind === 'conflict' && f.plates > 1 && f.state !== 'open'

export function captainHint(f: Foe, gather: string) {
  if (guarded(f)) return 'Pop or stomp to open the shield'
  if (f.kind === 'scoreboard') return 'Tap ' + gather + ' to reflect a shot'
  if (f.state === 'windup' || f.state === 'charge') return 'Dodge the rush, then stomp'
  if (f.state === 'open' || f.state === 'stun') return 'Stomp or Warp Pop now!'
  return f.kind === 'leak' ? 'Stomp its back or Warp Pop' : 'Stomp or Warp Pop up close'
}
