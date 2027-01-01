import { bankAge, beat } from './machinery.ts'
import { revealTicks } from './chase.ts'
import { beamPhase, blockerX } from './hazards.ts'
import { HZ } from './course.ts'
import { Game, type Input } from './sim.ts'
import { courses, type Level } from './levels.ts'

// Lossless runs of controls keep storage small. These are training data only.
// On load, reconstruct the observations in a private simulation. At race time
// the student has no access to the demonstration, its time or its ghost.
type Action = [number, number, number, number] // stick x, stick z, camera yaw, buttons
type Chunk = [number, ...Action]
export type Lesson = {
  sm?: string
  layout?: number
  version: number
  chunks: Chunk[]
  reached: number
  ticks: number
  lanes: number
  passed: boolean
}
// Bump when course geometry, physics or the policy changes. The lesson's
// version counts training generations and survives a layout migration.
const lessonLayout = 61
export function currentLesson(lesson: Lesson) {
  return lesson.layout === lessonLayout && typeof lesson.sm === 'string'
}
const limit = HZ * 420
export class Demonstration {
  chunks: Chunk[] = []
  ticks = 0
  checkpoint = 0
  record(i: Input) {
    if (this.ticks >= limit) return
    const x = i.x ?? 0,
      z = i.z ?? 0,
      yaw = i.yaw ?? 0,
      b = Number(!!i.jump) + 2 * Number(!!i.gather) + 4 * Number(!!i.brake) + 8 * Number(i.jumpHeld === false)
    const prev = this.chunks.at(-1)
    if (prev && prev[1] === x && prev[2] === z && prev[3] === yaw && prev[4] === b) prev[0]++
    else this.chunks.push([1, x, z, yaw, b])
    this.ticks++
  }
}
export function readLesson(raw: string | null): Lesson | undefined {
  if (!raw) return
  try {
    const v = JSON.parse(raw)
    if (
      !v ||
      !Number.isSafeInteger(v.version) ||
      v.version < 1 ||
      typeof v.passed !== 'boolean' ||
      ![v.reached, v.ticks, v.lanes].every(Number.isFinite) ||
      !Array.isArray(v.chunks)
    )
      return
    let total = 0
    for (const a of v.chunks) {
      if (
        !Array.isArray(a) ||
        a.length !== 5 ||
        !a.every(Number.isFinite) ||
        !Number.isInteger(a[0]) ||
        a[0] < 1
      )
        return
      // Before layout 13, Gather also braked. Preserve the old timing only
      // when converting an existing demonstration, never for live input.
      if ((v.layout ?? 0) < 13 && a[4] & 2) a[4] |= 4
      total += a[0]
    }
    if (total > 0 && total <= limit) {
      if (!currentLesson(v)) v.passed = false
      return v
    }
  } catch {
    return
  }
}
function controls(x: number, z: number, yaw: number, b: number): Input {
  return { x, z, yaw, jump: !!(b & 1), gather: !!(b & 2), brake: !!(b & 4), jumpHeld: !(b & 8) }
}

// Resample each leg separately so a Gather tap just after a gate stays
// just after it. Layout 50 flew at 13, then 16 on a hit or 7 on a miss.
function* splitSamples(game: Game) {
  // Match the simulation's repeated addition, including the last partial step.
  const duration = (z: number, end: number, pace: number) => {
    let ticks = 0
    for (; z < end; z += pace / HZ) ticks++
    return { z, ticks }
  }
  let z = game.p.z
  let pace = 13
  const split = game.split!
  const { gates, to } = split.route
  for (const [i, target] of [...gates, to].entries()) {
    const hits = split.hits
    const old = duration(z, target === to ? to.z : gates[0].z + i * 10, pace)
    const leg = duration(game.p.z, target.z, split.speed)
    // Keep the first input, then space the other samples evenly across the leg.
    for (let j = 0; j < old.ticks; j++) yield (j * leg.ticks) % old.ticks < leg.ticks
    z = old.z
    pace = split.hits > hits ? 16 : 7
  }
}

// Older demonstrations need a brake tap for Gather and time to cross the
// extra clear runway before replaying their first dodge.
export function migrateLesson(level: Level, saved: Lesson) {
  const layout = saved.layout ?? 0
  const longerChase = layout < 28 && courses[level].chases.length > 0
  const fasterSplit = level === 'hopper' && layout === 50
  if (layout >= 26 && !longerChase && !fasterSplit) return validateLesson(level, saved.chunks, saved.version)
  const game = new Game(level)
  const demo = new Demonstration()
  let samples: ReturnType<typeof splitSamples> | undefined
  for (const [count, x, z, yaw, b] of saved.chunks) {
    const input = controls(x, z, yaw, b)
    for (let i = 0; i < count; i++) {
      if (fasterSplit && game.split) samples ??= splitSamples(game)
      if (samples?.next().value === false) continue
      const cut = layout < 26 && input.gather && !game.gathering && game.warpPopBoost > 0
      const action = cut ? { ...input, brake: true } : input
      demo.record(action)
      game.step(action)
      if (longerChase && game.events.some((e) => e.type === 'chase')) {
        for (let tick = 0; tick < revealTicks; tick++) {
          demo.record({})
          game.step({})
        }
      }
    }
  }
  const trial = validateLesson(level, demo.chunks, saved.version)
  // Keep the original demonstration if retiming couldn't recover the race.
  return samples && !trial.passed ? validateLesson(level, saved.chunks, saved.version) : trial
}

// A local nearest-neighbor policy. Each support has a separate set of examples.
// Velocity, formation and nearby moving geometry distinguish otherwise similar
// states. Identical resting observations favor the last action, skipping pauses.
function observe(g: Game) {
  const { p, v } = g
  const features = [
    p.x,
    p.z,
    p.y,
    v.x * 0.14,
    v.z * 0.14,
    v.y * 0.12,
    g.tight,
    g.buffer * 0.05,
    g.rail * 0.26,
    g.flight * 0.04,
    g.coyote * 0.04,
    g.boss.entered ? g.boss.age / HZ : 0,
    g.boss.damage,
    g.boss.phase / HZ,
    Number(!!g.boss.caught),
    Number(g.mega),
    g.hold * 0.03,
    Number(!!g.ride),
    // A second visit to the same checkpoint can need a different approach.
    g.recoveries,
    Number(g.canShuffle),
    Number(g.tunnel?.loaded ?? false),
    Number(g.tunnel?.armed ?? false),
    Number(g.encounters.effect === 'cache'),
  ]

  for (const q of g.lifts) {
    const near = Math.abs(p.z - q.z) < 20
    features.push(near ? q.x * 0.5 : 0)
    if (g.level === 'ada') features.push(near ? q.z - p.z : 0)
    if (g.level === 'pascal' || g.level === 'turing' || g.level === 'fermi') {
      features.push(near ? q.y - p.y : 0, near ? q.w! : 0)
    }
  }
  for (const b of g.encounters.bots)
    features.push(!b.dead && Math.abs(p.z - b.p.z) < 12 ? b.p.x * 0.4 : 0, b.caught * 0.25)
  for (const q of g.course.beams ?? []) features.push(Math.abs(p.z - q.z) < 12 ? beamPhase(q, g.tick) : 0)
  for (const q of g.course.blockers ?? [])
    if (q.range) features.push(Math.abs(p.z - q.z) < 12 ? blockerX(q, g) * 0.4 : 0)
  // How long an ambush has lasted, where its nearest bots are, how the banks
  // underfoot stand, and how close the Memory Wall is.
  const { armed, opened, list } = g.encounters.foes
  let waiting = 0
  for (const [id, tick] of armed) if (!opened.has(id)) waiting = (g.tick - tick) / HZ
  features.push(waiting, g.chase.active ? g.chase.gap(g) * 0.1 : 0)
  let first = Infinity,
    second = Infinity
  for (const f of list) {
    if (f.dead) continue
    const d = Math.abs(f.p.x - p.x) + Math.abs(f.p.z - p.z)
    if (d < first) [first, second] = [d, first]
    else if (d < second) second = d
  }
  features.push(Math.min(first, 14) * 0.2, Math.min(second, 14) * 0.1)
  let banks = 0
  for (const s of g.course.mechs.values())
    if (s.mech!.kind === 'bank' && Math.abs(s.z - p.z) < 14) banks = bankAge(0, g.tick) / beat
  features.push(banks, g.safeUntil / HZ, g.coherence.pressure, g.lanes, g.awake, g.flow, g.restingTicks / HZ)
  return features
}
// The airborne observation for a jump and a glider can share a position
// but have different controls. Flight lessons stay local to their launch pad.
function support(g: Game) {
  if (g.split) return 'warpSplit'
  if (g.glide) return 'flight/' + g.glide.path.from.id
  return g.tunnel ? 'tunnel' : g.ground
}
const zFeature = 1 // p.z in observe()
type Example = { state: number[]; action: Input; order: number }
export class Policy {
  private readonly examples = new Map<string, Example[]>()
  constructor(level: Level, chunks: Chunk[] = []) {
    if (!chunks.length) return
    const demo = new Game(level)
    for (const [count, x, z, yaw, b] of chunks) {
      const action = controls(x, z, yaw, b)
      for (let j = 0; j < count && !demo.finished; j++) {
        const key = support(demo)
        const bucket = this.examples.get(key) ?? []
        const state = observe(demo)
        const last = bucket.at(-1)
        if (last && state.every((n, i) => n === last.state[i])) last.action = action
        else bucket.push({ state, action, order: bucket.length })
        this.examples.set(key, bucket)
        demo.step(action)
      }
    }
    // Stable sort keeps the most recent example last at each course position.
    for (const bucket of this.examples.values()) bucket.sort((a, b) => a.state[zFeature] - b.state[zFeature])
  }
  act(g: Game): Input {
    const bucket = this.examples.get(support(g))
    if (!bucket) return { z: 1 }
    const state = observe(g)
    // Split just after our Z, then visit examples in order of increasing
    // Z distance. Its square is a lower bound on the full distance.
    let lo = 0,
      hi = bucket.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (bucket[mid].state[zFeature] <= g.p.z) lo = mid + 1
      else hi = mid
    }
    let left = lo - 1,
      right = lo
    let distance = Infinity,
      chosen: Example | undefined
    while (left >= 0 || right < bucket.length) {
      const back = left >= 0 ? g.p.z - bucket[left].state[zFeature] : Infinity
      const ahead = right < bucket.length ? bucket[right].state[zFeature] - g.p.z : Infinity
      if (Math.min(back, ahead) ** 2 > distance) break
      const e = back <= ahead ? bucket[left--] : bucket[right++]
      let d = 0
      for (let i = 0; i < state.length && d <= distance; i++) d += (e.state[i] - state[i]) ** 2
      if (d < distance || (d === distance && chosen && e.order > chosen.order)) {
        chosen = e
        distance = d
        if (d === 0) break
      }
    }
    return chosen?.action ?? { z: 1 }
  }
}
export class Student {
  game: Game
  readonly policy: Policy
  private readonly lesson?: Lesson
  farthest = 0
  private readonly demonstratedTicks: number
  stalled = 0
  out = false
  watching = false
  racing: boolean
  plan: string
  constructor(level: Level, lesson?: Lesson, previous?: Student) {
    this.plan = lesson?.sm ?? ''
    this.racing = !!lesson?.passed && currentLesson(lesson)
    this.game = new Game(level)
    // Storage replaces a lesson when training improves it. Reuse only the
    // read-only index on a retry, never the previous simulation or race state.
    this.lesson = lesson
    this.demonstratedTicks = lesson?.chunks.reduce((n, chunk) => n + chunk[0], 0) ?? 0
    this.policy =
      previous && previous.game.level === level && previous.lesson === lesson
        ? previous.policy
        : new Policy(level, lesson?.chunks)
  }
  // In practice, return to 07 as an observer after a missed jump. Validation
  // and races always run independently, even if a player takes a different path.
  follow(player: Game) {
    if (this.watching) return
    this.step()
    if (
      !this.racing &&
      (this.out || this.game.events.some((e) => e.type === 'recover') || player.p.z - this.game.p.z > 12)
    )
      this.watching = true
  }
  step() {
    const g = this.game
    if (this.out || g.finished) return
    g.step(this.policy.act(g))
    // At spawn, idle input leaves both the clock and the policy's observation
    // unchanged. A damaged lesson would repeat it forever during Grid.resolve.
    if (!g.tick) {
      this.out = true
      return
    }
    // A long fight isn't a stall. Start over once the dome opens.
    if (g.events.some((e) => e.type === 'clear')) this.stalled = 0
    if (g.p.z > this.farthest + 0.01) {
      this.farthest = g.p.z
      this.stalled = 0
    } else this.stalled++
    // A beginner can spend longer than the ordinary stall timeout retrying
    // a checkpoint. Let the student use at least as long as that lesson.
    const stalled = this.stalled > HZ * (g.boss.active ? 150 : 20)
    if ((stalled && g.tick >= this.demonstratedTicks) || g.tick >= limit) this.out = true
  }
}
// Validate in the same physics as a live race. Keep the student that gets
// furthest, then prefer more threads per second on completed courses.
export function train(level: Level, lesson: Lesson | undefined, demo: Demonstration): Lesson | undefined {
  if (!demo.checkpoint) return lesson
  const chunks: Chunk[] = []
  let remaining = demo.checkpoint
  for (const [n, ...a] of demo.chunks) {
    chunks.push([Math.min(n, remaining), ...a])
    remaining -= n
    if (remaining <= 0) break
  }
  return stronger(lesson, validateLesson(level, chunks, (lesson?.version ?? 0) + 1))
}
export function validateLesson(level: Level, chunks: Chunk[], version: number): Lesson {
  const next: Lesson = {
    chunks,
    version,
    layout: lessonLayout,
    reached: 0,
    lanes: 0,
    ticks: 0,
    passed: false,
  }
  const trial = new Student(level, next)
  const g = trial.game
  const checkpoint = chunks.reduce((n, chunk) => n + chunk[0], 0)
  for (let i = 0; i < checkpoint + HZ * 5 && !trial.out && !g.finished; i++) trial.step()
  next.reached = Math.min(courses[level].finish, trial.farthest)
  next.lanes = g.lanes
  next.ticks = g.tick
  next.passed = g.finished
  next.sm = g.dock
  return next
}
export function stronger(lesson: Lesson | undefined, next: Lesson) {
  if (!lesson) return next
  if (lesson.passed)
    return next.passed && next.lanes / next.ticks > lesson.lanes / lesson.ticks ? next : lesson
  return next.passed || next.reached > lesson.reached + 0.05 ? next : lesson
}
