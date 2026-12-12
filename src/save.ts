import { levels, type Level } from './levels.ts'
import { train, readLesson, type Lesson, type Demonstration } from './student.ts'
import { throughput, sampleInterval, type Run } from './sim.ts'
export const defaults = {
  muted: false,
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
const recordKey = (level: Level) => (level === 'hopper' ? key : key + '.' + level)
const modelKey = (level: Level) => 'brrrr.student.' + level
export class Storage {
  level: Level = 'hopper'
  records: Partial<Record<Level, Run>> = {}
  lessons: Partial<Record<Level, Lesson>> = {}
  get best() {
    return this.records[this.level]
  }
  teach(demo: Demonstration) {
    const previous = this.lessons[this.level]
    const next = train(this.level, previous, demo)
    if (next && next !== previous) {
      this.lessons[this.level] = next
      try {
        window.localStorage.setItem(modelKey(this.level), JSON.stringify(next))
      } catch {
        this.sessionOnly = true
      }
    }
    return next
  }
  sessionOnly = false

  settings = structuredClone(defaults)
  constructor() {
    try {
      for (const level of levels) {
        this.records[level] = decode(window.localStorage.getItem(recordKey(level)))
        this.lessons[level] = readLesson(window.localStorage.getItem(modelKey(level)))
      }
      const saved = localStorage.getItem(prefs)
      const p = JSON.parse(saved ?? localStorage.getItem('brrrr.settings') ?? '{}')
      for (const k of ['low', 'reduced', 'muted', 'hints', 'ghost'] as const)
        if (typeof p[k] === 'boolean') this.settings[k] = p[k]
      for (const k of Object.keys(defaults.keys) as (keyof Settings['keys'])[])
        if (typeof p.keys?.[k] === 'string' && saved) this.settings.keys[k] = p.keys[k]
    } catch {
      this.sessionOnly = true
    }
  }
  writeSettings() {
    try {
      window.localStorage.setItem(prefs, JSON.stringify(this.settings))
    } catch {
      this.sessionOnly = true
    }
  }
  submit(r: Run) {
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
