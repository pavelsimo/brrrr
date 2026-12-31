import { HZ } from './course.ts'
import type { Level } from './levels.ts'

// Gold medal time target (seconds) and Clean Chain target per course.
// Includes all three guardian acts. Allow recovery over the reference clears.
export const targets: Record<Level, [number, number]> = {
  tesla: [175, 18],
  hopper: [160, 20],
  volta: [160, 20],
  ampere: [160, 20],
  kepler: [135, 20],
  rubin: [220, 18],
  fermi: [150, 20],
  maxwell: [240, 24],
  pascal: [175, 22],
  turing: [290, 26],
  blackwell: [195, 26],
  ada: [215, 24],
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

type Medal = { icon: 'Warp' | 'Chain' | 'Time'; label: string; target: number; earned: boolean }

export function medals(level: Level, ticks = Infinity, lanes = 0, chain = 0): Medal[] {
  const [pace, combo] = targets[level]
  return [
    { icon: 'Warp', label: '32 threads', target: 32, earned: lanes === 32 },
    { icon: 'Chain', label: combo + ' chain', target: combo, earned: chain >= combo },
    { icon: 'Time', label: 'Under ' + pace + 's', target: pace, earned: ticks < pace * HZ },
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
  goals: Medal[],
  finish?: { previous: Medal[]; lanes: number; chain: number; ticks: number },
) {
  const badges = goals.map(({ icon, label, target, earned }, index) => {
    const badge = document.createElement('span')
    const fresh = earned && finish && !finish.previous[index].earned
    badge.className = 'goal' + icon
    if (earned) badge.classList.add('earned')
    if (fresh) badge.classList.add('fresh')
    badge.innerHTML = `
      <svg class="pin" viewBox="0 0 88 64" aria-hidden="true">
        <use href="#pinWings" /><use href="#pinFace" />
        <use href="#pin${icon}" class="pinIcon" />
        <use href="#pinCheck" class="pinCheck" />
        <use href="#pinShine" class="pinShine" />
      </svg>
      <b>${label}</b>`
    let status = earned ? 'Collected' : 'Not earned'
    if (finish) {
      // Medals belong to 07, even on a grid clear where the totals include teammates.
      if (fresh) status = 'New medal'
      else if (earned) {
        const met =
          icon === 'Time'
            ? finish.ticks < target * HZ
            : (icon === 'Warp' ? finish.lanes : finish.chain) >= target
        if (!met) {
          badge.classList.add('prior')
          status = 'Prior run'
        }
      } else {
        // The time goal is strict. A tie still needs one tick off the clock.
        status =
          icon === 'Time'
            ? 'Cut ' + ((finish.ticks - target * HZ + 1) / HZ).toFixed(2) + 's'
            : target - (icon === 'Warp' ? finish.lanes : finish.chain) + ' short'
      }
      const note = document.createElement('small')
      note.textContent = status
      badge.append(note)
    }
    badge.setAttribute('role', 'img')
    badge.setAttribute('aria-label', label + ', ' + status)
    return badge
  })
  row.replaceChildren(...badges)
}
