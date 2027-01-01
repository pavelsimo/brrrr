// A search-based player. It plans with copies of the deterministic sim, so a
// finished run proves a course and its boss can be cleared with real inputs.
import { towers, lockTick } from '../../src/boss.ts'
import { cores } from '../../src/panic.ts'
import { Game, type Input } from '../../src/sim.ts'
import { gateFor, openings } from '../../src/tunnel.ts'
import type { Level } from '../../src/levels.ts'

const shared = new Map<object, Set<object>>()
function reach(root: object) {
  let seen = shared.get(root)
  if (seen) return seen
  seen = new Set()
  const queue: object[] = [root]
  while (queue.length) {
    const o = queue.pop()!
    if (seen.has(o)) continue
    seen.add(o)
    if (o instanceof Map)
      for (const [k, v] of o) for (const n of [k, v]) if (n && typeof n === 'object') queue.push(n)
    if (o instanceof Set) for (const v of o) if (v && typeof v === 'object') queue.push(v)
    for (const v of Object.values(o)) if (v && typeof v === 'object') queue.push(v)
  }
  shared.set(root, seen)
  return seen
}
// Course data is immutable and compared by identity, so it stays shared.
export function clone(g: Game): Game {
  const fixed = reach(g.course)
  const done = new Map<object, object>()
  const copy = (v: any): any => {
    if (!v || typeof v !== 'object' || fixed.has(v)) return v
    const old = done.get(v)
    if (old) return old
    let out: any
    if (Array.isArray(v)) {
      out = new Array(v.length)
      done.set(v, out)
      for (let i = 0; i < v.length; i++) out[i] = copy(v[i])
      return out
    }
    if (v instanceof Map) {
      out = new Map()
      done.set(v, out)
      for (const [k, x] of v) out.set(copy(k), copy(x))
      return out
    }
    if (v instanceof Set) {
      out = new Set()
      done.set(v, out)
      for (const x of v) out.add(copy(x))
      return out
    }
    out = Object.create(Object.getPrototypeOf(v))
    done.set(v, out)
    for (const k of Object.keys(v)) out[k] = k === 'trace' ? [] : copy(v[k])
    return out
  }
  return copy(g)
}

type Move = { x: number; z: number; jump: boolean; gather: boolean; ticks: number }
const random = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 2 ** 32
}
const play = (g: Game, m: Move, tape?: Input[]) => {
  for (let i = 0; i < m.ticks && !g.finished; i++) {
    const input = { x: m.x, z: m.z, jump: m.jump && !i, jumpHeld: m.jump, gather: m.gather }
    g.step(input)
    tape?.push(input)
  }
}
export type Report = { game: Game; tape: Input[]; marks: { tick: number; at: string }[]; falls: number }
const value = (g: Game, falls: number) => {
  if (g.finished) return 1e6 - g.tick
  const b = g.boss
  let v = g.lanes * (b.active ? 5 : 2.8)
  if (b.active && !b.clear) {
    v += b.damage * 400 + (b.panic?.foes.filter((f) => f.dead).length ?? 0) * 60
    // A target may take longer to reach than the search horizon.
    // Prefer approaches that put the player in position for the next hit.
    const x = g.p.x - b.center.x,
      z = g.p.z - b.center.z
    const distance = (q: { x: number; z: number }) => Math.hypot(x - q.x, z - q.z)
    const p = b.panic
    if (b.act === 2 && p && !p.done) {
      if (p.style === 'relay') v -= 12 * distance(p.beacon)
      else if (p.live >= 0) v += (g.gathering ? 14 : 0) - 10 * distance(cores[p.live])
      else if (p.style === 'stampede')
        v -= 7 * Math.min(...cores.filter((_, i) => !p.broken.has(i)).map(distance))
      else if (p.style === 'wave') {
        // A distant summon can stay outside the search horizon indefinitely.
        // Include split Leaks as well as the original wave.
        let nearest = Infinity
        for (const foe of g.encounters.foes.list)
          if (!foe.dead && foe.spawnedInArena(b.center))
            nearest = Math.min(nearest, Math.hypot(g.p.x - foe.p.x, g.p.z - foe.p.z))
        if (Number.isFinite(nearest)) v -= 5 * nearest
      }
    } else if (!b.switching && !b.defeated) {
      if (b.level === 'kepler') {
        const ice = [0, 2, 4].filter((i) => !b.broken.has(i)).map((i) => distance(b.crystal(i)))
        v -= Math.min(...ice, 24) * 9
      }
      if (b.level === 'ampere') {
        const target = !g.mega
          ? [{ x: 0, z: -6 }]
          : [
              { x: -5, z: 0 },
              { x: 5, z: 0 },
              { x: 0, z: 3.3 },
            ].filter((_, i) => b.ramTarget(i))
        v += (g.mega ? 100 : 0) - 8 * Math.min(...target.map(distance), 30)
      }
      if (b.level === 'blackwell') {
        const d = Math.min(...towers.filter((_, i) => !b.broken.has(i)).map(distance))
        v +=
          b.phase > lockTick
            ? (b.targetedTower >= 0 ? 100 : 0) + Math.min(5, distance(b.lock)) * 5
            : 50 - 8 * d
      }
      if (b.level === 'fermi') v -= distance(b.socket) * 11 + (g.gathering ? 30 : 0)
      if (b.level === 'ada') {
        v -= distance(b.socket) * 10
        v += b.socket.high ? (g.p.y > b.center.y + 1.2 ? 16 : 0) : g.gathering ? 18 : 0
      }
    }
    v += Math.min(1, b.chargeTicks / 30) * 60 + (b.caught ? 80 : 0) + (b.launched ? 40 : 0)
  } else {
    // Look for a clean counter. Inside the net, closing on the last guard
    // matters more than grinding forward against the barrier.
    const foes = g.encounters.foes
    const gate = g.course.syncs.find((s) => !foes.opened.has(s.id) && foes.armed.has(s.id))
    if (gate) {
      const remaining = foes.list.filter((f) => !f.dead && f.spec.wave === gate.id)
      const distance = Math.min(20, ...remaining.map((f) => Math.hypot(f.p.x - g.p.x, f.p.z - g.p.z)))
      const captain = remaining.find((f) => f.spec.captain)
      if (captain) {
        // Reward progress rather than penalizing entry (or rewarding a fall).
        v += (3 - captain.plates) * 220 + (22 - Math.hypot(captain.p.x - g.p.x, captain.p.z - g.p.z)) * 14
        if (captain.state === 'open') v += 40
        v += g.coherence.charge * 24
      } else v -= 160 + distance * 5 + remaining.length * 32
      if (g.coherence.popReady) v += 18
    }
    v +=
      g.breakers.count * 55 +
      (g.machines.caught !== undefined ? 95 : 0) +
      (g.machines.clock !== undefined ? 35 : 0) +
      g.machines.buds.length * 34
    v +=
      g.p.z * 6 +
      (/^piston/.test(g.ground) ? (g.p.y - g.anchor.y) * 5 : 0) +
      g.encounters.foes.list.filter((f) => f.dead && !f.crashed).length * 25 +
      (g.crew.built !== undefined ? 180 : 0) +
      (g.crew.shot !== undefined || g.crew.spent ? 180 : 0) +
      (g.crew.active ? 90 : 0) +
      (b.clear ? 5000 : 0) +
      (g.ground ? 10 : 0) -
      Math.abs(g.p.x) * 0.05
  }
  v += g.overclock || g.rail >= 0 || g.tunnel || g.ride || g.glide ? 14 : 0
  if (g.course.syncs.some((s) => s.captain && g.encounters.foes.opened.has(s.id))) v += 1050
  return v - falls * 180
}
export function pilot(
  level: Level,
  {
    seconds = 400,
    seed = 7,
    width = 26,
    from,
    express = true,
  }: { seconds?: number; seed?: number; width?: number; from?: Game; express?: boolean } = {},
): Report {
  let g = from ?? new Game(level)
  const rand = random(seed)
  const tape: Input[] = []
  const marks: Report['marks'] = []
  let falls = 0
  let last: Move[] = []
  let anchor = ''
  const pick = (fight: boolean): Move => ({
    x: [-1, 0, 0, 1][Math.floor(rand() * 4)],
    z: fight ? [-1, 0, 1][Math.floor(rand() * 3)] : rand() < 0.9 ? 1 : 0,
    jump: rand() < (fight ? 0.34 : 0.22),
    gather: rand() < 0.36,
    ticks: [10, 16, 24, 36][Math.floor(rand() * 4)],
  })
  // At the maglev the next train starts moving long before the search
  // horizon can see its roof. Commit to the two diagonal transfers.
  const metro = level === 'rubin' ? g.course.terrain.find((s) => s.id === g.course.crossing) : undefined
  const depth = 5
  while (!g.finished && g.tick < seconds * 120) {
    if (metro && !g.overclock && g.anchor.id === metro.id && g.p.z >= metro.z - 6 && g.p.z < metro.z + 56) {
      const dz = g.p.z - metro.z
      const dx = metro.x + (dz < 17 || dz >= 34 ? 5 : -5) - g.p.x
      const jump = (g.ground === 'metroA' && dz >= 18.5) || (g.ground === 'metroB' && dz >= 35.5)
      const input = {
        z: 1,
        x: Math.abs(dx) < 0.6 ? 0 : Math.sign(dx),
        jump,
        jumpHeld: jump || !g.ground,
        gather: dz > 10,
      }
      const before = g.recoveries
      g.step(input)
      falls += g.recoveries - before
      tape.push(input)
      last = []
      continue
    }
    if (g.tunnel) {
      // Steer on screen. Gold either needs a pickup and a fresh Jump or
      // shares the plane of the gate. Release both axes at a center gate.
      const { next, packet, loaded, armed } = g.tunnel
      const wall = gateFor(g.tunnel)
      // Helix and freight keep the same diagonal from pickup to gate.
      const hold = wall && (wall.kind === 'helix' || wall.kind === 'freight') && wall.opening !== 'center'
      const aim =
        wall && (express && (wall.express || packet === next || hold) ? wall.packet : openings[wall.opening])
      const jump = express && loaded && !armed
      const input = { x: Math.sign(aim?.x ?? 0), z: Math.sign(aim?.y ?? 0), jump, jumpHeld: jump }
      g.step(input)
      tape.push(input)
      last = []
      continue
    }
    if (g.chase.active) {
      const row = g.course.rings.find((q) => q.z > g.p.z - 0.6 && q.z < g.chase.active!.end)
      // Brake laterally just before reaching the ring.
      const offset = (row?.x ?? g.chase.active.x) - g.p.x - (g.v.x * Math.abs(g.v.x)) / 210
      play(
        g,
        { x: Math.abs(offset) > 0.3 ? Math.sign(offset) : 0, z: 1, jump: false, gather: false, ticks: 4 },
        tape,
      )
      last = []
      continue
    }
    if (g.rail >= 0) {
      play(g, { x: 0, z: 1, jump: false, gather: false, ticks: 8 }, tape)
      last = []
      continue
    }
    if (
      g.crew.active &&
      (g.crew.active.kind === 'bridge' || g.crew.active.kind === 'beam') &&
      g.crew.built === undefined &&
      g.crew.spinning === undefined
    ) {
      play(g, { x: 0, z: g.crew.active.kind === 'beam' ? 0 : 1, jump: false, gather: true, ticks: 12 }, tape)
      last = []
      continue
    }
    if (g.ascending) {
      play(g, { x: 0, z: 1, jump: false, gather: false, ticks: 10 }, tape)
      if (g.boss.entered) marks.push({ tick: g.tick, at: 'BOSS' })
      continue
    }
    const fight =
      (g.boss.active && !g.boss.clear) ||
      g.course.syncs.some((s) => g.encounters.foes.armed.has(s.id) && !g.encounters.foes.opened.has(s.id))
    let best: Move[] = [],
      top = -Infinity
    for (let k = 0; k < width * (fight ? 3 : 1); k++) {
      let plan: Move[]
      if (k === 0 && last.length) plan = [...last, pick(fight)]
      else if (k === 1)
        plan = Array.from({ length: depth }, () => ({ x: 0, z: 1, jump: false, gather: false, ticks: 20 }))
      else if (last.length && k % 3 === 0) {
        plan = [...last, pick(fight)]
        plan[Math.floor(rand() * plan.length)] = pick(fight)
      } else plan = Array.from({ length: depth }, () => pick(fight))
      const c = clone(g)
      let f = 0
      for (const m of plan) {
        const n = c.lanes
        const id = c.p.z
        play(c, m)
        if (c.p.z < id - 12 && !fight) f++
        void n
      }
      const score = value(c, Math.max(f, c.recoveries - g.recoveries))
      if (score > top) ((top = score), (best = plan))
    }
    const [first, ...rest] = best
    const events: string[] = []
    const step: Input[] = []
    for (let i = 0; i < first.ticks && !g.finished; i++) {
      const input = {
        x: first.x,
        z: first.z,
        jump: first.jump && !i,
        jumpHeld: first.jump,
        gather: first.gather,
      }
      g.step(input)
      step.push(input)
      for (const e of g.events) {
        events.push(e.type)
        if (e.type === 'recover') falls++
        if (e.type === 'strike') marks.push({ tick: g.tick, at: 'hit' + e.value })
        if (e.type === 'clear') marks.push({ tick: g.tick, at: 'CLEAR' })
      }
      if (g.tunnel) break
    }
    tape.push(...step)
    if (g.anchor.id !== anchor) marks.push({ tick: g.tick, at: (anchor = g.anchor.id) })
    last = rest
  }
  return { game: g, tape, marks, falls }
}
if (process.argv[1]?.endsWith('pilot.ts')) {
  const { writeFileSync } = await import('node:fs')
  const [, , level, out, seed = '7', width = '26', limit = '400'] = process.argv
  const t = Date.now()
  const r = pilot(level as Level, { seed: Number(seed), width: Number(width), seconds: Number(limit) })
  const boss = r.marks.find((m) => m.at === 'BOSS')?.tick
  const clear = r.marks.find((m) => m.at === 'CLEAR')?.tick
  console.log(
    level,
    r.game.finished
      ? 'CLEAR'
      : 'STUCK@' + r.game.p.z.toFixed(0) + '/' + r.game.course.finish.toFixed(0) + ' ' + r.game.anchor.id,
    (r.game.tick / 120).toFixed(1) + 's',
    'run',
    ((boss ?? 0) / 120).toFixed(1),
    'boss',
    (((clear ?? 0) - (boss ?? 0)) / 120).toFixed(1),
    'lanes',
    r.game.lanes,
    'falls',
    r.falls,
    'len',
    r.game.course.finish.toFixed(0),
    'cpu',
    ((Date.now() - t) / 1000).toFixed(0),
  )
  if (out) writeFileSync(out, JSON.stringify(r))
}
