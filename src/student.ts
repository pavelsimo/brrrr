import { HZ } from './course.ts'
import { Game, type Input } from './sim.ts'
import { courses, type Level } from './levels.ts'

// Lossless runs of controls keep storage small. These are training data only.
// On load, reconstruct the observations in a private simulation. At race time
// the student has no access to the demonstration, its time or its ghost.
type Action = [number, number, number, number] // stick x, stick z, camera yaw, buttons
type Chunk = [number, ...Action]
export type Lesson = {
  version: number
  chunks: Chunk[]
  reached: number
  ticks: number
  lanes: number
  passed: boolean
}
const limit = HZ * 240
export class Demonstration {
  chunks: Chunk[] = []
  ticks = 0
  checkpoint = 0
  jumps = 0
  record(i: Input) {
    if (this.ticks >= limit) return
    const x = i.x ?? 0,
      z = i.z ?? 0,
      yaw = i.yaw ?? 0,
      b = Number(!!i.jump) + 2 * Number(!!i.gather)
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
      total += a[0]
    }
    if (total > 0 && total <= limit) return v
  } catch {
    return
  }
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
    Number(g.mega),
    Number(g.encounters.effect === 'clock'),
  ]

  for (const q of g.lifts) features.push(Math.abs(p.z - q.z) < 20 ? q.x * 0.5 : 0)
  for (const b of g.encounters.bots)
    features.push(Math.abs(p.z - b.p.z) < 12 ? b.p.x * 0.4 : 0, b.caught * 0.25)
  return features
}
type Example = { state: number[]; action: Input }
export class Policy {
  examples = new Map<string, Example[]>()
  constructor(level: Level, chunks: Chunk[] = []) {
    const demo = new Game(level)
    for (const [count, x, z, yaw, b] of chunks) {
      const action = { x, z, yaw, jump: !!(b & 1), gather: !!(b & 2) }
      for (let j = 0; j < count && !demo.finished; j++) {
        const key = demo.ground
        const bucket = this.examples.get(key) ?? []
        const state = observe(demo)
        const last = bucket.at(-1)
        if (last && state.every((n, i) => n === last.state[i])) last.action = action
        else bucket.push({ state, action })
        this.examples.set(key, bucket)
        demo.step(action)
      }
    }
  }
  act(g: Game): Input {
    const bucket = this.examples.get(g.ground)
    if (!bucket) return { z: 1 }
    const state = observe(g)
    let distance = Infinity,
      chosen: Input = { z: 1 }
    for (let n = bucket.length - 1; n >= 0; n--) {
      const e = bucket[n]
      let d = 0
      for (let i = 0; i < state.length && d < distance; i++) d += (e.state[i] - state[i]) ** 2
      if (d < distance) {
        chosen = e.action
        distance = d
        if (d === 0) break
      }
    }
    return chosen
  }
}
export class Student {
  game: Game
  policy: Policy
  farthest = 0
  stalled = 0
  out = false
  watching = false
  racing: boolean
  constructor(level: Level, lesson?: Lesson) {
    this.racing = !!lesson?.passed
    this.game = new Game(level)
    this.policy = new Policy(level, lesson?.chunks)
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
    if (g.p.z > this.farthest + 0.01) {
      this.farthest = g.p.z
      this.stalled = 0
    } else this.stalled++
    if (this.stalled > HZ * 12 || g.tick >= limit) this.out = true
  }
}
// Validate in the same physics as a live race. Keep the student that gets
// furthest, then prefer more lanes per second on completed courses.
export function train(level: Level, lesson: Lesson | undefined, demo: Demonstration): Lesson | undefined {
  if (!demo.checkpoint) return lesson
  const chunks: Chunk[] = []
  let remaining = demo.checkpoint
  for (const [n, ...a] of demo.chunks) {
    chunks.push([Math.min(n, remaining), ...a])
    remaining -= n
    if (remaining <= 0) break
  }
  const next: Lesson = {
    chunks,
    version: (lesson?.version ?? 0) + 1,
    reached: 0,
    lanes: 0,
    ticks: 0,
    passed: false,
  }
  const trial = new Student(level, next)
  const g = trial.game
  for (let i = 0; i < demo.checkpoint + HZ * 5 && !trial.out && !g.finished; i++) trial.step()
  next.reached = Math.min(courses[level].finish, trial.farthest)
  next.lanes = g.lanes
  next.ticks = g.tick
  next.passed = g.finished
  if (!lesson) return next
  if (lesson.passed)
    return next.passed && next.lanes / next.ticks > lesson.lanes / lesson.ticks ? next : lesson
  return next.passed || next.reached > lesson.reached + 0.05 ? next : lesson
}
