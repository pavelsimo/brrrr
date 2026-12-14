import { medals } from './medals.ts'
import { docks, betterGrid, readGrid, type GridRun } from './grid.ts'
import { levels, type Level } from './levels.ts'
import {
  currentLesson,
  stronger,
  train,
  validateLesson,
  readLesson,
  type Lesson,
  type Demonstration,
} from './student.ts'
import { throughput, sampleInterval, type Run } from './sim.ts'
export const defaults = {
  muted: false,
  music: true,
  low: false,
  reduced: false,
  hints: true,
  ghost: false,
  keys: { jump: 'Space', gather: 'ShiftLeft', restart: 'KeyR', mute: 'KeyM' },
}
export type Settings = typeof defaults
const prefs = 'brrrr.warp.settings',
  key = 'brrrr.warp.best'
export function decode(raw: string | null): Run | undefined {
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
  )
    return r
}
// Longer routes need independent records and demonstrations. Keep the
// previous layout keys intact so an older build can still use them.
const layout = (level: Level) => level + '.dome2'
const recordKey = (level: Level) => key + '.' + layout(level)
const modelKey = (level: Level) => 'brrrr.student.' + layout(level)
const trioKey = 'brrrr.grid.' + layout('blackwell') + '.trio'
export class Storage {
  level: Level = 'hopper'
  records: Partial<Record<Level, Run>> = {}
  lessons: Partial<Record<Level, Lesson>> = {}
  paths: Record<Level, Map<string, Lesson>> = {
    hopper: new Map(),
    volta: new Map(),
    ampere: new Map(),
    blackwell: new Map(),
    kepler: new Map(),
    maxwell: new Map(),
    pascal: new Map(),
    turing: new Map(),
    rubin: new Map(),
  }
  grids: Partial<Record<Level, GridRun>> = {}
  fastest: Partial<Record<Level, number>> = {}
  chains: Partial<Record<Level, number>> = {}
  full = new Set<Level>()
  goals(level: Level) {
    return medals(level, this.fastest[level], this.full.has(level) ? 32 : 0, this.chains[level])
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
    if (run.blocks.length === 3) {
      if (!betterGrid(run, this.trio)) return false
      this.trio = run
      this.write(trioKey, run)
      return true
    }
    if (!betterGrid(run, this.grids[this.level])) return false
    this.grids[this.level] = run
    this.write('brrrr.grid.' + layout(this.level), run)
    return true
  }
  get best() {
    return this.records[this.level]
  }
  teach(demo: Demonstration) {
    const previous = this.lessons[this.level]
    const candidate = train(this.level, undefined, demo)
    if (!candidate) return previous
    candidate.version = (previous?.version ?? 0) + 1
    const routes = this.paths[this.level]
    const sm = candidate.sm
    if (sm && candidate.passed) {
      const old = routes.get(sm)
      if (!old || candidate.lanes / candidate.ticks > old.lanes / old.ticks) {
        routes.set(sm, candidate)
        this.write(modelKey(this.level) + '.' + sm, candidate)
      }
    }
    const next = stronger(previous, candidate)
    if (next !== previous) {
      this.lessons[this.level] = next
      this.write(modelKey(this.level), next)
    }
    return next
  }
  sessionOnly = false

  settings = structuredClone(defaults)
  constructor() {
    try {
      this.trio = readGrid(localStorage.getItem(trioKey))
      for (const level of levels) {
        this.records[level] = decode(window.localStorage.getItem(recordKey(level)))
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
        this.loadLessons(level)
      }
      const saved = localStorage.getItem(prefs)
      const p = JSON.parse(saved ?? localStorage.getItem('brrrr.settings') ?? '{}')
      for (const k of ['low', 'reduced', 'muted', 'music', 'hints', 'ghost'] as const)
        if (typeof p[k] === 'boolean') this.settings[k] = p[k]
      for (const k of Object.keys(defaults.keys) as (keyof Settings['keys'])[])
        if (typeof p.keys?.[k] === 'string' && saved) this.settings.keys[k] = p.keys[k]
    } catch {
      this.sessionOnly = true
    }
  }
  private loadLessons(level: Level) {
    // The best demonstration usually also occupies an SM slot. Replay each
    // old set of inputs once and cache failures as well as successful runs.
    const trials = new Map<string, Lesson>()
    const load = (key: string) => {
      const saved = readLesson(localStorage.getItem(key))
      if (!saved || currentLesson(saved)) return saved
      const inputs = JSON.stringify(saved.chunks)
      const trial = trials.get(inputs) ?? validateLesson(level, saved.chunks, saved.version)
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
        this.paths[level].set(dock.id, lesson)
        best = stronger(best, lesson)
      }
      if (plan === JSON.stringify(dock.id)) this.plans[level] = dock.id
    }
    // A legacy save may only have one demonstration, without any SM slots.
    if (saved?.passed && saved.sm) {
      this.paths[level].set(saved.sm, stronger(this.paths[level].get(saved.sm), saved))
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
  submit(r: Run, chain = 0) {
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
    if (r.ticks < (this.fastest[this.level] ?? Infinity)) {
      this.fastest[this.level] = r.ticks
      this.write('brrrr.fastest.' + layout(this.level), r.ticks)
    }
    if (this.best && throughput(r) <= throughput(this.best)) return false
    this.records[this.level] = r
    try {
      window.localStorage.setItem(recordKey(this.level), JSON.stringify(r))
    } catch {
      this.sessionOnly = true
    }
    return true
  }
}
