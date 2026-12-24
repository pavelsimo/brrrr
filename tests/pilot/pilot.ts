// A search-based player. It plans with copies of the deterministic sim, so a
// finished run proves a course and its boss can be cleared with real inputs.
import { Game, type Input } from '../../src/sim.ts'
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
  let v = g.lanes * 1.5
  if (b.active && !b.clear) {
    v +=
      b.damage * 400 -
      (b.panic?.ball && !b.panic.ball.returned ? 10 : 0) +
      (b.panic?.volley ?? 0) * 150 +
      (b.panic?.ball?.returned ? 120 : 0) +
      (b.panic?.foes.filter((f) => f.dead).length ?? 0) * 60
    v += Math.min(1, b.chargeTicks / 30) * 60 + (b.caught ? 80 : 0) + (b.launched ? 40 : 0)
  } else
    v +=
      g.p.z * 6 +
      (/^piston/.test(g.ground) ? (g.p.y - g.anchor.y) * 5 : 0) +
      g.encounters.foes.list.filter((f) => f.dead && !f.crashed).length * 25 +
      (b.clear ? 5000 : 0) +
      (g.ground ? 6 : 0) -
      Math.abs(g.p.x) * 0.05
  v += g.overclock || g.rail >= 0 || g.tunnel || g.ride || g.glide ? 8 : 0
  return v - falls * 120
}
export function pilot(
  level: Level,
  {
    seconds = 400,
    seed = 7,
    width = 26,
    from,
  }: { seconds?: number; seed?: number; width?: number; from?: Game } = {},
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
    jump: rand() < 0.34,
    gather: rand() < 0.4,
    ticks: [10, 16, 24, 36][Math.floor(rand() * 4)],
  })
  const depth = 5
  while (!g.finished && g.tick < seconds * 120) {
    if (g.ascending) {
      play(g, { x: 0, z: 1, jump: false, gather: false, ticks: 10 }, tape)
      if (g.boss.entered) marks.push({ tick: g.tick, at: 'BOSS' })
      continue
    }
    const fight = g.boss.active && !g.boss.clear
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
      const score = value(c, f)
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
