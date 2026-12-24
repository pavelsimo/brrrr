import { gravity, HZ, roofs, type Point } from './course.ts'
import type { Game } from './sim.ts'

// Only the last bend of the hand-shaped PCIe pipe feeds this jump.
// Reserve the last quarter-second of the boost for a normal exit.
export function canCutHopper(g: Game, pressing = false) {
  if (!g.hopper || g.link || g.rail < 0) return false
  const turn = g.banks.get(undefined)!.at(-1)!
  // Accept a simultaneous lean and jump before boostUntil is set.
  if (pressing && g.lean === turn.side && g.rail >= turn.at && g.rail - turn.at <= g.railSpeed / HZ)
    return true
  // The HUD is drawn after stepping. A displayed cue must still work
  // on the next input tick, even if the player lets go of the bank.
  const tick = pressing ? g.tick : g.tick + 1
  return g.lastBank === turn.at && g.boostUntil - tick >= HZ / 4
}

// Aim at the inside shoulder of 02. Use the regular flight, collision
// and dock checks, including the first gravity step before displacement.
export function cutHopper(g: Game) {
  const target = roofs[1]
  const ticks = Math.round(42 + 11 * (target.y - g.p.y))
  launchTo(g, { ...target, x: target.x + 1.65, z: target.z - 0.5 }, ticks)
}

// The first motor straddles the opening. Check before advancing the
// rider so that the last displayed cue still accepts a left jump.
export function atSpur(g: Game) {
  if (g.level !== 'rubin' || g.link?.from.id !== 'runway') return false
  const offset = g.rail - g.banks.get(g.link)![0].at
  return offset >= -3 && offset <= 4.5
}

export function cutRubin(g: Game) {
  const target = g.course.terrain.find((s) => s.id === 'spur')!
  launchTo(g, target, 74)
}

export function crossToMint(g: Game) {
  const mint = g.course.terrain.find((s) => s.id === 'uniform0')!
  g.branch = undefined
  launchTo(g, { ...mint, z: mint.z + 12 }, 95)
}

function launchTo(g: Game, target: Point, ticks: number) {
  const seconds = ticks / HZ
  g.railExit = true
  g.flight = g.detach = ticks
  g.v.x = (target.x - g.p.x) / seconds
  g.v.z = (target.z - g.p.z) / seconds
  g.launch((target.y - g.p.y) / seconds + (gravity * (ticks + 1)) / (2 * HZ))
}
