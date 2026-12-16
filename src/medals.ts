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
