import { inRoom } from './foes.ts'
import { spanAt } from './contours.ts'
import { arenaPoint } from './arena.ts'
import { attacks } from './chase.ts'
import { blockerCenter, blockerY } from './hazards.ts'
import { HZ, dist, on, type Point } from './course.ts'
import type { Game } from './sim.ts'

// A rough landing drops at most this many threads, after shared memory.
export const landingCap = 6
export const fallCost = 2
const life = 6 * HZ
const reach = 1.8
// Far enough off the running line that a rescue takes a deliberate turn.
const detour = 3.4
// Includes the outer rim and the pulse at its widest.
export const rescueRadius = 2.12

// Threads knocked loose regroup a short run ahead of 07. Steer through
// them before they fade and the whole bundle rejoins the warp.
type Spot = Point & { radius?: number }
export type Loose = Spot & { origin: Point; count: number; tick: number; until: number }

// Leave space for the full sweep, even if the shutter is on its way out.
function clear(g: Game, p: Spot) {
  const { heat, tripped } = g.encounters.hazards
  const run = g.chase.active
  // The next strike can land while the crew is steering toward the rescue.
  if (run) {
    const gap = attacks[run.pursuer].radius + (p.radius ?? rescueRadius)
    if (run.shots.some((q) => !tripped.has(q) && dist(p, q) < gap)) return false
  }
  const overlaps = (q: Point, width: number, y = q.y, x = q.x) =>
    Math.abs(p.y - y) < 2 && Math.abs(p.z - q.z) < 3 && Math.abs(p.x - x) < width + 2
  return (
    !heat.some((q) => overlaps(q, 5.67 * q.scale)) &&
    !g.course.blockers?.some(
      (q) => !tripped.has(q) && overlaps(q, q.range + 1.06, blockerY(q, g), blockerCenter(q, g)),
    ) &&
    !g.course.beams?.some((q) => !tripped.has(q) && overlaps(q, q.width / 2))
  )
}

function spot(g: Game): Spot | undefined {
  const { p } = g
  if (g.boss.active) {
    // Scatter toward the middle so a rescue never pins 07 to the wall.
    const c = g.course.arena
    const x = p.x - c.x,
      z = p.z - c.z
    const d = Math.hypot(x, z + 3)
    const q = d < 2 ? { x: x + 5, z } : { x: x - (5 * x) / d, z: z - (5 * (z + 3)) / d }
    const safe = arenaPoint(q.x, q.z, 1)
    return { x: c.x + safe.x, y: c.y, z: c.z + safe.z }
  }
  // The halfpipe is a closed ride. Wait for 07 where it lands.
  if (g.overclock) {
    const { exit } = g.halfpipe
    return { x: exit.x - g.halfpipe.side * 2, y: exit.y, z: Math.min(exit.z + 6, exit.z + exit.d! / 2 - 1) }
  }
  // Stepping into a tunnel leaves the deck behind, so stay short of its mouth.
  const tube = g.course.tunnel
  const mouth = tube && p.z < tube.end && g.anchor.z < tube.end ? tube.entry.z - 2 : Infinity
  const foes = g.encounters.foes
  const barrier = g.course.syncs.find((s) => !foes.opened.has(s.id) && inRoom(s, p))
  const limit = Math.min(mouth, (barrier?.z ?? Infinity) - 2)
  // A falling pilot may already have crossed the high road. Prefer the
  // first reachable floor, never a deck overhead or behind a closed net.
  const floor = !g.ground && g.v.y < 0 ? g.below : undefined
  const height = floor && p.y - floor.y > 5 ? floor.y : p.y
  let best: Spot | undefined
  let nearest = Infinity
  for (const s of g.terrain) {
    if (s.id === 'dome' || s.id === 'elevator' || (g.halfpipe.enabled && s === g.halfpipe.entry)) continue
    if (
      (s.id === 'vent' && p.y >= -1) ||
      s.y - height > 3.5 ||
      height - s.y > 5 ||
      (s.overpass && s.y > p.y + 0.3)
    )
      continue
    const depth = s.d ? s.d / 2 : s.r
    if (s.z + depth < p.z - 2 || s.z - depth > Math.min(limit, p.z + 16)) continue
    // The small, isolated gun emplacements aren't part of the register walkways.
    if (s.w && s.w <= 6 && s.d! <= 6 && g.course.foes.some((f) => f.kind === 'scoreboard' && on(f, s, 0)))
      continue
    const here = on(p, s, 0)
    const half = s.w ? s.w / 2 : s.r
    const inset = here && half >= 2.5 && depth <= 3 ? 0.75 : 1.2
    const margin = Math.max(0, half - inset)
    const side = p.x > s.x ? -1 : 1
    const from = s.z - depth + Math.min(depth, 1.2)
    const to = Math.min(limit, s.z + depth - Math.min(depth, 1.2))
    if (from > to) continue
    const ahead = Math.min(to, Math.max(Math.min(from + 1.8, s.z), p.z + 9))
    const offsets = s.w ? [side * detour, -side * detour, 0] : [0]
    for (const offset of offsets) {
      const x = s.w ? Math.max(s.x - margin, Math.min(s.x + margin, p.x + offset)) : s.x
      const dx = Math.abs(x - p.x)
      if (dx > 6) continue
      // Try both sides of a hazard before falling back to a shorter detour.
      for (const z of s.w ? [ahead, ahead + 3, ahead - 3, p.z + 4, p.z, from, to] : [s.z]) {
        if (z < from || z > to || z - p.z > 18 || (!here && z < p.z + 2)) continue
        // Keep the animated outer hoop inside both edges, even on short steps.
        let radius = Math.min(rescueRadius, half - Math.abs(x - s.x), depth - Math.abs(z - s.z))
        if (s.contour) {
          // A flared or tapering deck can be narrower at the far side of the hoop.
          while (
            radius > 0.45 &&
            ![-1, -0.5, 0, 0.5, 1].every((t) => {
              const row = spanAt(s, z + radius * t)
              return Math.abs(x - row.x) + radius * Math.sqrt(1 - t * t) <= row.w / 2
            })
          )
            radius *= 0.8
          if (radius <= 0.45) continue
        }
        const q = { x, y: s.y, z, radius }
        if (!clear(g, q) || ((barrier?.duration || barrier?.captain) && !inRoom(barrier, q))) continue
        const short = dist(p, q) < reach + 0.4
        const direct = dx < reach + 0.4
        // Prefer a detour about nine metres ahead. Keep closer spots as a
        // fallback for cramped decks where the full detour would be unsafe.
        const cost =
          Math.abs(z - p.z - 9) +
          1.5 * dx +
          2 * Math.abs(s.y - height) +
          (short ? 40 : 0) +
          (direct ? 24 : 0) +
          (z === ahead ? 0 : 4) +
          (z < p.z + 9 && s.w ? 9 : 0)
        if (cost >= nearest) continue
        best = q
        nearest = cost
      }
    }
  }
  return best
}

export function scatter(g: Game, count: number) {
  if (count <= 0 || g.tunnel) return
  const q = spot(g)
  // They hold on until a slow halfpipe run is over.
  const until = g.tick + life * (g.overclock ? 2 : 1)
  // Keep a few bundles at most. The oldest fades first.
  if (!q) return
  g.loose = [...g.loose.slice(-5), { ...q, origin: { ...g.p }, count, tick: g.tick, until }]
  return true
}

export function regroup(g: Game) {
  if (!g.loose.length) return
  let restored = 0
  g.loose = g.loose.filter((q) => {
    if (g.tick >= q.until) return false
    // Give the tumble a moment to land before it can be collected.
    if (g.tick - q.tick < 24 || dist(q, g.p) > reach || Math.abs(q.y - g.p.y) > 2.6) return true
    restored += g.join(q.count)
    return false
  })
  if (restored) g.emit('regroup', restored)
}
