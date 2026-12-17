import { HZ } from './course.ts'
import type { Level } from './levels.ts'

// Seconds to beat, then the clean chain target. Every target can be cleared
// in the same run with the course's recorded keyboard route.
const targets: Record<Level, [number, number]> = {
  hopper: [50, 15],
  volta: [60, 20],
  ampere: [40, 15],
  blackwell: [50, 15],
  kepler: [55, 15],
  maxwell: [80, 25],
  pascal: [70, 20],
  turing: [105, 30],
  tesla: [32, 12],
  fermi: [36, 15],
  ada: [38, 15],
  rubin: [50, 10],
}

export function medals(level: Level, ticks = Infinity, lanes = 0, chain = 0) {
  const [pace, combo] = targets[level]
  return [
    { label: 'Full Warp', earned: lanes === 32 },
    { label: combo + ' chain', earned: chain >= combo },
    { label: 'Under ' + pace + 's', earned: ticks < pace * HZ },
  ]
}

// One letter for the whole run: threads delivered, scaled by the pace goal.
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
  // Threads come first. Once the pack is full, the rest is speed.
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
