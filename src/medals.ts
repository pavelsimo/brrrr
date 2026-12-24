import { HZ } from './course.ts'
import type { Level } from './levels.ts'

// Gold medal time target (seconds) and Clean Chain target per course.
// Runs last 65–120 seconds: long set pieces, then a three-act guardian.
export const targets: Record<Level, [number, number]> = {
  tesla: [80, 18],
  hopper: [76, 20],
  volta: [84, 20],
  ampere: [92, 20],
  kepler: [78, 20],
  rubin: [88, 18],
  fermi: [80, 20],
  maxwell: [94, 24],
  pascal: [120, 22],
  turing: [112, 26],
  blackwell: [106, 26],
  ada: [90, 24],
}

export function paceTarget(level: Level) {
  return targets[level][0]
}

export type Tier = 'BRRRR' | 'Gold' | 'Silver' | 'Bronze' | 'Clear'

export function tier(level: Level, ticks: number, lanes: number): Tier {
  const gold = targets[level][0] * HZ
  if (lanes === 32 && ticks <= gold * 0.86) return 'BRRRR'
  if (lanes === 32 && ticks <= gold) return 'Gold'
  if (lanes >= 24 && ticks <= gold * 1.2) return 'Silver'
  if (lanes >= 12 && ticks <= gold * 1.45) return 'Bronze'
  return 'Clear'
}

/**
 * Arcade TFLOPS score replacing dry "threads/s" telemetry.
 * Combines full-warp delivery, speed pace, clean chain mastery, and Warp Pops.
 */
export function tflops(level: Level, ticks: number, lanes: number, chain = 0, warpPops = 0) {
  if (!Number.isFinite(ticks) || ticks <= 0) return 0
  const pace = targets[level][0] * HZ
  const warpRatio = Math.max(0.05, lanes / 32)
  const speedRatio = Math.min(1.65, pace / ticks)
  const base = 1800 + Math.round(3800 * warpRatio ** 1.35)
  const speedBonus = Math.round(3400 * speedRatio * warpRatio)
  const chainBonus = chain * 160
  const styleBonus = warpPops * 260
  return base + speedBonus + chainBonus + styleBonus
}

export function medals(level: Level, ticks = Infinity, lanes = 0, chain = 0) {
  const [pace, combo] = targets[level]
  return [
    { label: 'Full Warp', earned: lanes === 32 },
    { label: combo + ' chain', earned: chain >= combo },
    { label: 'Under ' + pace + 's', earned: ticks < pace * HZ },
  ]
}

const ranks: [string, number][] = [
  ['S', 1],
  ['A', 0.8],
  ['B', 0.6],
  ['C', 0.35],
  ['D', 0],
]
export function grade(level: Level, ticks: number, lanes: number) {
  const pace = targets[level][0] * HZ
  const speed = Math.min(1, pace / ticks)
  const value = (lanes / 32) * speed
  const i = ranks.findIndex(([, least]) => value >= least)
  const rank = ranks[i][0]
  if (!i) return { rank, goal: '' }
  const [next, least] = ranks[i - 1]
  const need = Math.ceil((least * 32) / speed - 1e-9) - lanes
  const more = (n: number) => n + ' more ' + (n === 1 ? 'thread' : 'threads')
  const goal =
    lanes + need <= 32
      ? more(need)
      : lanes < 32
        ? more(32 - lanes) + ' and a faster run'
        : ((ticks - pace / least) / HZ + 0.005).toFixed(2) + 's faster'
  return { rank, goal: goal + ' for ' + (next === 'A' || next === 'S' ? 'an ' : 'a ') + next }
}

export function showMedals(
  row: Element,
  goals: ReturnType<typeof medals>,
  previous?: ReturnType<typeof medals>,
) {
  const badges = goals.map(({ label, earned }, index) => {
    const badge = document.createElement('span')
    const fresh = earned && previous && !previous[index].earned
    badge.classList.toggle('earned', earned)
    badge.classList.toggle('fresh', !!fresh)
    badge.setAttribute('aria-label', label + (fresh ? ', new medal' : earned ? ', earned' : ', not earned'))
    badge.innerHTML = '<svg aria-hidden="true"><use href="#medal" /></svg>'
    badge.append(label)
    return badge
  })
  row.replaceChildren(...badges)
}
