import { dist, type Point } from './course.ts'
import type { Bot } from './encounters.ts'
import { giant, type Foe } from './foes.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'

// A landing and a running line per city, just upstream of ordinary patrols.
// Offsets stay relative to the deck when an earlier district changes length.
type Site = [deck: string, right: number, forward: number]
const sites: Record<Level, [Site, Site]> = {
  tesla: [
    ['word4', -1, 3],
    ['busbar', 1, -22],
  ],
  hopper: [
    ['sprint', -2.62, 2.75],
    ['platformNine', 3.38, -16.0],
  ],
  volta: [
    ['merge', 3.0, 1.0],
    ['understory', 3.0, 15.0],
  ],
  ampere: [
    ['join0', 4.0, 0.0],
    ['ram', 3, -14],
  ],
  kepler: [
    ['join0', -3.0, 0.0],
    ['neve', -3.0, -16.0],
  ],
  rubin: [
    ['ridge', 3, -7],
    ['underground', -2, -6],
  ],
  fermi: [
    ['join2', -3.0, 6.0],
    ['pedalTone', 4.0, -15.0],
  ],
  maxwell: [
    ['spillway', 3.0, 5.0],
    ['dryDock', -3, -19],
  ],
  pascal: [
    ['winding', -2, -7],
    ['dockR', 2.5, -2.0],
  ],
  turing: [
    ['join0', -3.0, -3.0],
    ['irisLock', -3.0, -9.0],
  ],
  blackwell: [
    ['outerArc', 3.0, -14.0],
    ['sector1Shutter', -5, 5],
  ],
  ada: [
    ['focus', 3.0, 1.0],
    ['sector0', -4.0, -1.0],
  ],
}
const lockNames = { snap: 'Snap Socket', memory: 'Memory Slot' }
export type LockKind = keyof typeof lockNames
export const threadFlight = 108
export const shotTravel = 18
type Enemy = Bot | Foe
type Shot = { start: number; target: Enemy; end: Point }
export type ThreadLock = Point & { deck: string; kind: LockKind; opened?: number; shots: Shot[] }

export function rescueThread(g: Game) {
  const saved = g.join(1)
  if (saved) {
    g.awake = Math.max(g.awake, g.lanes)
    g.emit('regroup', saved)
  }
}

function aim(g: Game, lock: ThreadLock) {
  const { bots, foes } = g.encounters
  const targets: Enemy[] = [...bots, ...foes.list].filter((f) => {
    if (
      f.dead ||
      f.p.z < lock.z ||
      Math.abs(f.p.x - lock.x) > 11 ||
      Math.abs(f.p.y - lock.y) > 4 ||
      dist(f.p, lock) > 29
    )
      return false
    // A lock must never skip a sealed room or reach the next floor.
    return !('kind' in f && (f.spec.wave || (f.kind === 'interrupt' && f.size > giant)))
  })
  targets.sort((a, b) => dist(a.p, lock) - dist(b.p, lock))
  if (!targets.length) return
  const count = lock.kind === 'snap' ? 1 : 3
  for (let i = 0; i < count; i++) {
    const target = targets[i % targets.length]
    lock.shots.push({ start: 16 + i * 13, target, end: { ...target.p } })
  }
}

export class ThreadLocks {
  list: ThreadLock[]
  hint?: [string, string]
  constructor(g: Game) {
    this.list = sites[g.level].map(([deck, x, z], i) => {
      const s = g.course.terrain.find((q) => q.id === deck)!
      return { deck, x: s.x + x, y: s.y, z: s.z + z, kind: i ? 'memory' : 'snap', shots: [] }
    })
  }
  reset() {
    this.hint = undefined
    // Cancel pending shots on a fall. Spent locks stay spent, like defeated bots.
    for (const lock of this.list) if (lock.opened !== undefined) lock.opened = -Infinity
  }
  touch(g: Game, landed: boolean) {
    if (g.boss.entered || g.ride || g.glide || g.tunnel || g.rail >= 0 || g.chase.active || g.split) return
    for (const lock of this.list) {
      if (lock.opened !== undefined || lock.deck !== g.ground || dist(lock, g.p) > 1.85) continue
      if (lock.kind === 'snap' ? !landed : Math.hypot(g.v.x, g.v.z) < 8) continue
      lock.opened = g.tick
      aim(g, lock)
      g.emit('threadLock', lock.shots.length ? (lock.kind === 'snap' ? 1 : 2) : 0)
    }
  }
  update(g: Game) {
    this.hint = undefined
    if (g.boss.entered) return
    for (const lock of this.list) {
      if (lock.opened === undefined) {
        if (
          !g.ride &&
          !g.glide &&
          !g.tunnel &&
          !g.chase.active &&
          !g.split &&
          g.rail < 0 &&
          Math.abs(lock.y - g.p.y) < 4 &&
          lock.z >= g.p.z - 1 &&
          dist(g.p, lock) < 14
        )
          this.hint = [
            lockNames[lock.kind],
            lock.kind === 'snap' ? 'Stomp to fire a beam' : 'Sprint through for three shots',
          ]
        continue
      }
      const age = g.tick - lock.opened
      if (age > threadFlight) continue
      for (const q of lock.shots) {
        const hit = q.start + shotTravel
        if (age > hit) continue
        const f = q.target
        q.end.x = f.p.x
        q.end.y = f.p.y + 1
        q.end.z = f.p.z
        if (age !== hit || f.dead) continue
        if ('kind' in f) g.encounters.foes.kill(g, f)
        else g.encounters.smash(g, f)
      }
      if (age === threadFlight) rescueThread(g)
    }
  }
}
