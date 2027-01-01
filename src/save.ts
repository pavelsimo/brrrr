import { HZ } from './course.ts'
import { Wallet } from './crystals.ts'
import { medals, tflops } from './medals.ts'
import { docks, betterGrid, readGrid, type GridRun } from './grid.ts'
import { courses, levels, type Level } from './levels.ts'
import { center } from './tunnel.ts'
import {
  currentLesson,
  stronger,
  train,
  migrateLesson,
  readLesson,
  type Lesson,
  type Demonstration,
} from './student.ts'
import { throughput, sampleInterval, type Run } from './sim.ts'
export const hudModes = ['Clean', 'Medal chase', 'Original'] as const
export const defaults = {
  hud: 'Clean' as (typeof hudModes)[number],
  muted: false,
  volume: 100,
  musicVolume: 80,
  effectsVolume: 100,
  leftHanded: false,
  vibration: true,
  sensitivity: 100,
  controlSize: 100,
  controlHeight: 0,
  music: true,
  low: false,
  reduced: false,
  hints: true,
  dialogue: true,
  ghost: true,
  holdGather: false,
  keys: { jump: 'Space', gather: 'ShiftLeft', brake: 'KeyB', restart: 'KeyR', mute: 'KeyM' },
}
export type Settings = typeof defaults
export const switches = [
  'leftHanded',
  'vibration',
  'low',
  'reduced',
  'muted',
  'music',
  'hints',
  'dialogue',
  'ghost',
  'holdGather',
] as const
export const sliders = [
  'volume',
  'musicVolume',
  'effectsVolume',
  'sensitivity',
  'controlSize',
  'controlHeight',
] as const
const adventureKey = 'brrrr.adventure.cleared'
const prefs = 'brrrr.warp.settings',
  key = 'brrrr.warp.best'

// Old ghosts recorded world coordinates. Translate only the bent stretch,
// keeping the steering offset, sample times and progress splits intact.
function refitTunnel(level: Level, trace: number[], version = 1) {
  const tube = courses[level].tunnel
  if (!tube || tube.kind === 'orbit' || version >= 3 || (version === 2 && tube.kind === 'helix')) return
  const previous = {
    ...tube,
    bend(u: number) {
      const arc = Math.sin(Math.PI * u) ** 2
      if (version === 2) {
        if (level === 'maxwell') return { x: 8 * arc, y: 9 * arc - 11 * Math.sin(2 * Math.PI * u) ** 2 }
        return { x: -8 * arc * Math.sin(3 * Math.PI * u), y: -12 * arc * Math.cos(3 * Math.PI * u) }
      }
      const weave = arc * Math.sin(2 * Math.PI * u)
      if (level === 'volta') return { x: 8 * weave, y: 2 * arc }
      if (level === 'maxwell') return { x: -8.5 * weave, y: -4 * arc }
      return { x: 6 * arc * Math.sin(3 * Math.PI * u), y: 5 * weave }
    },
  }
  for (let i = 0; i < trace.length; i += 3) {
    const z = trace[i + 1] / 100
    if (z <= tube.entry.z || z >= tube.end) continue
    const old = center(previous, z)
    const axis = center(tube, z)
    trace[i] += Math.round((axis.x - old.x) * 100)
    trace[i + 2] += Math.round((axis.y - old.y) * 100)
  }
}

// A short cut can leave the finish at exactly the old coordinates. Only
// display ghosts recorded on this geometry. Keep every legacy score.
const courseRevision = (level: Level) => (level === 'ampere' ? 7 : level === 'maxwell' ? 8 : 9)
// Both the longer and shorter builds wrote revision 4. A validated finish
// near the earlier port is the only way to distinguish the longer run.
// Each row holds short time/chain, long time/chain and long port Z.
const revision4: Record<Level, [number, number, number, number, number]> = {
  tesla: [62, 8, 95, 18, 1073],
  hopper: [56, 8, 90, 18, 897],
  volta: [65, 16, 85, 20, 994],
  ampere: [74, 20, 90, 20, 1006],
  kepler: [57, 10, 75, 12, 808],
  rubin: [65, 12, 125, 18, 1241],
  fermi: [52, 7, 80, 16, 917],
  maxwell: [88, 12, 130, 18, 1401],
  pascal: [58, 8, 110, 22, 910],
  turing: [108, 18, 155, 18, 1752],
  blackwell: [88, 20, 110, 20, 1158],
  ada: [100, 18, 120, 24, 1232],
}
// Time medals used to be inferred from the fastest run. Keep medals earned
// on the long courses even after a new run replaces the previous record.
const longCoursePace: Record<Level, number> = {
  tesla: 175,
  hopper: 160,
  volta: 160,
  ampere: 160,
  kepler: 135,
  rubin: 220,
  fermi: 150,
  maxwell: 240,
  pascal: 175,
  turing: 290,
  blackwell: 195,
  ada: 215,
}
const previousLayout = new WeakMap<Run, number>()
export function decode(raw: string | null, level?: Level): Run | undefined {
  if (!raw) return
  let r
  try {
    r = JSON.parse(raw)
  } catch {
    return
  }
  if (
    r &&
    Number.isSafeInteger(r.ticks) &&
    r.ticks > 0 &&
    Number.isInteger(r.lanes) &&
    r.lanes >= 1 &&
    r.lanes <= 32 &&
    Array.isArray(r.trace) &&
    r.trace.length === Math.ceil(r.ticks / sampleInterval) * 3 &&
    r.trace.every(Number.isFinite)
  ) {
    const run = { ticks: r.ticks, lanes: r.lanes, trace: r.trace }
    if (level) refitTunnel(level, run.trace, r.nvlink)
    if (level && r.courseRevision !== courseRevision(level)) previousLayout.set(run, r.courseRevision ?? 0)
    return run
  }
}
// Longer routes need independent records and demonstrations. Keep the
// previous layout keys intact so an older build can still use them.
const layout = (level: Level) => level + '.acts1'
const recordKey = (level: Level) => key + '.' + layout(level)
// Split slides, timed arenas and chase runways moved the finish. Keep earlier records for medals and
// progression, but race a trace that actually reaches the new gate.
const forkKey = (level: Level) => recordKey(level) + '.city2'
const earnedKey = (level: Level) => 'brrrr.earned.' + layout(level)
const chainMedal = 1
const timeMedal = 2
// Ampere's finish stayed put. Even a jumping slider never reached the
// height of the second bounce. Check each immutable ghost only once.
const crossedCoils = new WeakMap<Run, boolean>()
function previousRoute(level: Level, run: Run) {
  if (previousLayout.has(run)) return true
  if (level === 'ampere') {
    if (!crossedCoils.has(run)) {
      const coil = courses.ampere.terrain.find((s) => s.id === 'ampCatch')!
      const high = run.trace.some(
        (z, i, trace) =>
          i % 3 === 1 && z > coil.z * 100 && z < (coil.z + 20) * 100 && trace[i + 1] > (coil.y + 4) * 100,
      )
      crossedCoils.set(run, high)
    }
    if (!crossedCoils.get(run)) return true
  }
  return Math.abs(run.trace.at(-2)! - courses[level].finish * 100) > 1000
}
const modelKey = (level: Level) => 'brrrr.student.' + layout(level)
const trioKey = 'brrrr.grid.' + layout('blackwell') + '.trio'
// Damaged settings fall back to the defaults. Storage itself still works.
function parseSettings(text: string | null) {
  try {
    return JSON.parse(text ?? '{}') ?? {}
  } catch {
    return {}
  }
}
export class Storage {
  level: Level = 'hopper'
  private cleared = 0
  get adventureClears() {
    return this.cleared
  }
  canPlay(level: Level) {
    return levels.indexOf(level) <= this.cleared
  }
  // Another tab may have cleared a course since this one loaded.
  refreshAdventure() {
    const saved = this.number(adventureKey)
    if (saved <= levels.length) this.cleared = Math.max(this.cleared, saved)
  }
  clearAdventure(level: Level) {
    this.refreshAdventure()
    if (level !== levels[this.cleared]) return
    this.cleared++
    while (this.cleared < levels.length && this.records[levels[this.cleared]]) this.cleared++
    this.write(adventureKey, this.cleared)
  }
  private number(key: string) {
    try {
      const n = Number(localStorage.getItem(key))
      if (Number.isSafeInteger(n) && n > 0) return n
    } catch {
      this.sessionOnly = true
    }
    return 0
  }
  scores: Partial<Record<Level, number>> = {}
  get highScore() {
    return this.scores[this.level] ?? 0
  }
  records: Partial<Record<Level, Run>> = {}
  lessons: Partial<Record<Level, Lesson>> = {}
  private loaded = new Set<Level>()
  // Revalidating an obsolete recording simulates an entire playthrough.
  // Leave the other courses on disk until they are selected.
  private ensureLessons(level: Level) {
    if (this.loaded.has(level)) return
    this.loaded.add(level)
    try {
      this.loadLessons(level)
    } catch {
      this.sessionOnly = true
    }
  }
  get paths() {
    this.ensureLessons(this.level)
    return this.routes
  }
  private routes = Object.fromEntries(levels.map((id) => [id, new Map<string, Lesson>()])) as Record<
    Level,
    Map<string, Lesson>
  >
  grids: Partial<Record<Level, GridRun>> = {}
  fastest: Partial<Record<Level, number>> = {}
  chains: Partial<Record<Level, number>> = {}
  full = new Set<Level>()
  // Lifetime records can be faster than the new course permits. Preserve
  // earned goals independently so moving a target cannot grant or revoke one.
  private earned: Partial<Record<Level, number>> = {}
  goals(level: Level) {
    const goals = medals(level, this.fastest[level], this.full.has(level) ? 32 : 0, this.chains[level])
    const bits = this.earned[level]
    if (bits !== undefined) {
      goals[1].earned = !!(bits & chainMedal)
      goals[2].earned = !!(bits & timeMedal)
    }
    return goals
  }
  plans: Partial<Record<Level, string>> = {}
  trio?: GridRun
  get reserve() {
    if (this.level !== 'blackwell' || this.paths.blackwell.size < 2) return
    const entries = [...this.paths.blackwell.values()]
    const i = entries.findIndex((e) => e.sm === this.plan?.sm)
    return entries[(i + 1) % entries.length]
  }
  get plan() {
    this.ensureLessons(this.level)
    const sm = this.plans[this.level]
    return (sm ? this.paths[this.level].get(sm) : undefined) ?? this.lessons[this.level]
  }
  write(key: string, data: unknown) {
    try {
      window.localStorage.setItem(key, JSON.stringify(data))
    } catch {
      this.sessionOnly = true
    }
  }
  choosePlan(sm: string) {
    this.plans[this.level] = sm
    this.write('brrrr.plan.' + layout(this.level), sm)
  }
  submitGrid(run: GridRun) {
    const trio = run.blocks.length === 3
    const key = trio ? trioKey : 'brrrr.grid.' + layout(this.level)
    let best = trio ? this.trio : this.grids[this.level]
    try {
      const other = readGrid(localStorage.getItem(key))
      if (other && betterGrid(other, best)) best = other
    } catch {
      this.sessionOnly = true
    }
    const improved = betterGrid(run, best)
    if (improved) {
      best = run
      this.write(key, run)
    }
    if (trio) this.trio = best
    else this.grids[this.level] = best
    return improved
  }
  private forkGhosts: Partial<Record<Level, Run>> = {}
  get ghost() {
    return this.best && previousRoute(this.level, this.best) ? this.forkGhosts[this.level] : this.best
  }
  get best() {
    return this.records[this.level]
  }
  teach(demo: Demonstration) {
    const candidate = train(this.level, undefined, demo)
    return candidate ? this.keepLesson(this.level, candidate) : this.lessons[this.level]
  }

  keepLesson(level: Level, candidate: Lesson) {
    const model = modelKey(level)
    this.ensureLessons(level)
    const routes = this.routes[level]
    // Another tab can finish while the worker is validating this run.
    const current = (key: string, local?: Lesson) => {
      try {
        const saved = readLesson(localStorage.getItem(key))
        if (saved && currentLesson(saved)) return stronger(local, saved)
      } catch {
        this.sessionOnly = true
      }
      return local
    }
    const previous = current(model, this.lessons[level])
    candidate.version = (previous?.version ?? 0) + 1
    const next = stronger(previous, candidate)
    const remember = (lesson: Lesson) => {
      if (!lesson.passed || !lesson.sm) return
      const key = model + '.' + lesson.sm
      const old = current(key, routes.get(lesson.sm))
      const best = stronger(old, lesson)
      routes.set(lesson.sm, best)
      // The main slot is itself a route, so only store other docks separately.
      if (next.sm !== lesson.sm && best === lesson) this.write(key, lesson)
    }
    if (previous) remember(previous)
    remember(candidate)
    this.lessons[level] = next
    if (next !== previous) this.write(model, next)
    return next
  }
  sessionOnly = false

  wallet = new Wallet()
  refreshWallet() {
    if (this.sessionOnly) return
    try {
      const raw = localStorage.getItem('brrrr.crystals')
      if (raw) Object.assign(this.wallet, Wallet.load(raw))
    } catch {
      this.sessionOnly = true
    }
  }
  saveWallet() {
    this.write('brrrr.crystals', this.wallet)
  }
  settings = structuredClone(defaults)
  constructor() {
    try {
      this.settings.reduced =
        typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
      const cleared = Number(localStorage.getItem(adventureKey))
      if (Number.isInteger(cleared) && cleared > 0 && cleared <= levels.length) this.cleared = cleared
      this.wallet = Wallet.load(localStorage.getItem('brrrr.crystals'))
      this.trio = readGrid(localStorage.getItem(trioKey))
      for (const level of levels) {
        this.records[level] = decode(window.localStorage.getItem(recordKey(level)), level)
        const bestRun = this.records[level]
        if (bestRun && previousRoute(level, bestRun)) {
          const ghost = decode(localStorage.getItem(forkKey(level)), level)
          if (ghost && !previousRoute(level, ghost)) this.forkGhosts[level] = ghost
        }
        this.grids[level] = readGrid(localStorage.getItem('brrrr.grid.' + layout(level)))
        const high = Number(localStorage.getItem('brrrr.chain.' + layout(level)))
        if (Number.isSafeInteger(high) && high > 0) this.chains[level] = high
        if (
          this.records[level]?.lanes === 32 ||
          localStorage.getItem('brrrr.full.' + layout(level)) === 'true'
        )
          this.full.add(level)
        const ticks = Number(localStorage.getItem('brrrr.fastest.' + layout(level)))
        this.fastest[level] = Number.isSafeInteger(ticks) && ticks > 0 ? ticks : this.records[level]?.ticks
        const saved = localStorage.getItem(earnedKey(level))
        if (saved !== null && /^[0-3]$/.test(saved)) this.earned[level] = Number(saved)
        else if (bestRun && previousLayout.has(bestRun) && previousLayout.get(bestRun)! < 5) {
          const prior = localStorage.getItem('brrrr.longTime.' + layout(level))
          const [pace, chain, longer, combo, finish] = revision4[level]
          const long = Math.abs(bestRun.trace.at(-2)! / 100 - finish) < 10
          const early = previousLayout.get(bestRun)! < 4 && prior === null
          const seconds = early ? longCoursePace[level] : long ? longer : pace
          const time = prior === 'true' || this.fastest[level]! < seconds * HZ
          this.earned[level] = (time ? timeMedal : 0) | (high >= (long ? combo : chain) ? chainMedal : 0)
        }
        const best = this.records[level]
        const score = this.number('brrrr.score.' + layout(level))
        if (score || best)
          this.scores[level] = score || tflops(level, best!.ticks, best!.lanes, this.chains[level])
      }
      while (this.cleared < levels.length && this.records[levels[this.cleared]]) this.cleared++
      this.readSettings()
    } catch {
      this.sessionOnly = true
    }
  }
  // Also runs when another tab changes a setting. Main and the menus hold on
  // to this object, so update it in place.
  readSettings() {
    const saved = localStorage.getItem(prefs)
    const p = parseSettings(saved ?? localStorage.getItem('brrrr.settings'))
    this.settings.hud = hudModes.includes(p.hud) ? p.hud : defaults.hud
    for (const k of sliders) {
      const [min, max] = k === 'controlSize' ? [80, 120] : k === 'sensitivity' ? [50, 150] : [0, 100]
      if (Number.isFinite(p[k])) this.settings[k] = Math.min(max, Math.max(min, p[k]))
    }
    for (const k of switches) if (typeof p[k] === 'boolean') this.settings[k] = p[k]
    for (const k of Object.keys(defaults.keys) as (keyof Settings['keys'])[])
      if (typeof p.keys?.[k] === 'string' && saved) this.settings.keys[k] = p.keys[k]
    // Older settings may already use B for a different action.
    if (!p.keys?.brake && Object.values(p.keys ?? {}).includes('KeyB')) {
      const used = Object.values(this.settings.keys)
      this.settings.keys.brake = ['KeyC', 'KeyV', 'KeyF', 'KeyG', 'KeyH'].find(
        (code) => !used.includes(code),
      )!
    }
  }
  private loadLessons(level: Level) {
    // The best demonstration usually also occupies an SM slot. Replay each
    // old set of inputs once and cache failures as well as successful runs.
    const trials = new Map<string, Lesson>()
    const load = (key: string) => {
      const saved = readLesson(localStorage.getItem(key))
      if (!saved || currentLesson(saved)) return saved
      const inputs = JSON.stringify([saved.layout, saved.chunks])
      const trial = trials.get(inputs) ?? migrateLesson(level, saved)
      trials.set(inputs, trial)
      const updated = { ...trial, version: saved.version }
      this.write(key, updated)
      return updated
    }
    const model = modelKey(level)
    const saved = load(model)
    let best = saved
    const plan = localStorage.getItem('brrrr.plan.' + layout(level))
    for (const dock of docks[level]) {
      const lesson = load(model + '.' + dock.id)
      if (lesson?.passed && lesson.sm === dock.id) {
        this.routes[level].set(dock.id, lesson)
        best = stronger(best, lesson)
      }
      if (plan === JSON.stringify(dock.id)) this.plans[level] = dock.id
    }
    // A legacy save may only have one demonstration, without any SM slots.
    if (saved?.passed && saved.sm) {
      this.routes[level].set(saved.sm, stronger(this.routes[level].get(saved.sm), saved))
    }
    this.lessons[level] = best
  }
  writeSettings() {
    try {
      window.localStorage.setItem(prefs, JSON.stringify(this.settings))
    } catch {
      this.sessionOnly = true
    }
  }
  submit(r: Run, chain = 0, pops = 0) {
    // The ghost competes on throughput. The displayed record is the best
    // single score, never a mixture of stats from several runs.
    const level = this.level
    const suffix = layout(level)
    const points = tflops(level, r.ticks, r.lanes, chain, pops)
    const scoreKey = 'brrrr.score.' + suffix
    const bestPoints = Math.max(this.highScore, this.number(scoreKey))
    this.scores[level] = Math.max(bestPoints, points)
    if (points > bestPoints) this.write(scoreKey, points)
    this.chains[level] = Math.max(this.chains[level] ?? 0, this.number('brrrr.chain.' + suffix))
    const time = this.number('brrrr.fastest.' + suffix)
    if (time) this.fastest[level] = Math.min(this.fastest[level] ?? Infinity, time)
    try {
      const other = decode(localStorage.getItem(recordKey(level)), level)
      if (other && (!this.best || throughput(other) > throughput(this.best))) this.records[level] = other
    } catch {
      this.sessionOnly = true
    }
    if (chain > (this.chains[this.level] ?? 0)) {
      this.chains[this.level] = chain
      this.write('brrrr.chain.' + layout(this.level), chain)
    }
    // An older save can have a full warp only in its throughput record.
    // Preserve that achievement before a faster, smaller warp replaces it.
    if (r.lanes === 32 || this.best?.lanes === 32) {
      this.full.add(this.level)
      this.write('brrrr.full.' + layout(this.level), true)
    }
    const goals = medals(level, r.ticks, r.lanes, chain)
    const previous = this.earned[level] ?? 0
    const earned =
      previous |
      this.number(earnedKey(level)) |
      (goals[1].earned ? chainMedal : 0) |
      (goals[2].earned ? timeMedal : 0)
    if (earned !== this.earned[level] || (this.best && previousLayout.has(this.best)))
      this.write(earnedKey(level), earned)
    this.earned[level] = earned
    if (r.ticks < (this.fastest[this.level] ?? Infinity)) {
      this.fastest[this.level] = r.ticks
      this.write('brrrr.fastest.' + layout(this.level), r.ticks)
    }
    if (this.best && throughput(r) <= throughput(this.best)) {
      if (previousRoute(level, this.best) && !previousRoute(level, r)) {
        const previous = this.forkGhosts[level]
        if (!previous || throughput(r) > throughput(previous)) {
          this.forkGhosts[level] = r
          this.write(forkKey(level), { ...r, courseRevision: courseRevision(level), nvlink: 3 })
        }
      }
      this.clearAdventure(level)
      return false
    }
    this.records[this.level] = r
    this.clearAdventure(level)
    try {
      const record = {
        ...r,
        courseRevision: courseRevision(level),
        ...(courses[level].tunnel && { nvlink: 3 }),
      }
      window.localStorage.setItem(recordKey(this.level), JSON.stringify(record))
    } catch {
      this.sessionOnly = true
    }
    return true
  }
}
