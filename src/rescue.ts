import { arenaPoint } from './arena.ts'
import { HZ, dist, on, type Point, type Surface } from './course.ts'
import type { Game } from './sim.ts'

// A rough landing drops at most this many threads, after shared memory.
export const landingCap = 6
export const fallCost = 2
const life = 6 * HZ
const reach = 1.8
// Far enough off the running line that a rescue takes a deliberate turn.
const detour = 3.4

// Threads knocked loose regroup a short run ahead of 07. Steer through
// them before they fade and the whole bundle rejoins the warp.
export type Loose = Point & { origin: Point; count: number; tick: number; until: number }

function spot(g: Game): Point | undefined {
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
  const barrier = g.course.syncs.find((s) => foes.armed.has(s.id) && !foes.opened.has(s.id))
  let best: Point | undefined
  let nearest = 45
  for (const s of g.course.terrain) {
    if (!s.w || !s.d || s.id === 'dome' || s.id === 'elevator' || s === g.halfpipe.entry) continue
    // Out of sight far below is as good as gone.
    if (p.y - s.y > 5) continue
    // Aim well ahead on a long deck, or at the middle of the next one.
    const from = s.z - s.d / 2 + 1,
      to = s.z + s.d / 2 - 1
    const z = Math.max(Math.min(from + 2, s.z), p.z + 9)
    if (z > to || z > mouth || (barrier && z > barrier.z - 1)) continue
    const margin = Math.max(0, s.w / 2 - 1.2)
    const side = p.x > s.x ? -1 : 1
    const x = Math.max(s.x - margin, Math.min(s.x + margin, p.x + side * detour))
    // A narrow deck would hand them straight back.
    if (Math.abs(x - p.x) < reach + 0.4) continue
    const d = z - p.z + 1.5 * Math.abs(x - p.x) + 2 * Math.abs(s.y - p.y)
    if (d >= nearest) continue
    nearest = d
    best = { x, y: s.y, z }
  }
  if (best) return best
  // Short checkpoints and banks before slides may have no deck ahead.
  // Leave room to turn toward the bundle without walking off the edge.
  for (const s of g.course.terrain) {
    // 07 may be hit in the middle of a jump.
    if (p.y < s.y - 0.5 || p.y > s.y + (s.w ? 5 : 0.5) || !on(p, s, 0)) continue
    if (s.id === 'elevator' || s.id === 'port') continue
    const side = p.x > s.x ? -1 : 1
    const offset = Math.min(detour, (s.w ? s.w / 2 : s.r) - 0.75 + Math.abs(p.x - s.x))
    if (offset < reach + 0.4) continue
    const q = {
      x: p.x + side * offset,
      y: s.y,
      z: Math.min(p.z + 4, s.z + (s.w ? s.d! / 2 : s.r) - 1, (barrier?.z ?? Infinity) - 1, mouth),
    }
    if (on(q, s, 0)) return q
  }
  // From a small round pad, wait on the next one.
  let pad: Surface | undefined
  for (const s of g.course.terrain) {
    if (s.w || s.z < p.z + 2 || s.z > p.z + 16 || Math.abs(s.y - p.y) > 5 || s.z > mouth) continue
    if (barrier && s.z > barrier.z - 1) continue
    if (!pad || dist(s, p) < dist(pad, p)) pad = s
  }
  return pad && { x: pad.x, y: pad.y, z: pad.z }
}

export function scatter(g: Game, count: number) {
  if (count <= 0 || g.tunnel) return
  const q = spot(g)
  // They hold on until a slow halfpipe run is over.
  const until = g.tick + life * (g.overclock ? 2 : 1)
  // Keep a few bundles at most. The oldest fades first.
  if (q) g.loose = [...g.loose.slice(-5), { ...q, origin: { ...g.p }, count, tick: g.tick, until }]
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
