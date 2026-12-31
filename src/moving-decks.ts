import type { Surface } from './course.ts'
import type { Level } from './levels.ts'

// Only the ten ferries run over coolant. The later freight pallets use rails.
export function mount(level: Level, s: Surface) {
  if (!s.travel) return
  if (level === 'maxwell' && s.id.startsWith('ferry')) return 'waterBlock'
  if (level === 'maxwell' && s.id.startsWith('load')) return 'suspended'
  if (level === 'ampere') return 'casting'
}

// Discover transfers once when assembling the stage. Index moving surfaces
// in the current snapshot, including the negative ticks during the tour.
type Deck = (current: Surface[]) => Surface
type Transfer = { from: Deck; to: Deck; walk: boolean }
export function transferLinks(level: Level, terrain: Surface[], lifts: Surface[]) {
  const links: Transfer[] = []
  for (const [index, s] of lifts.entries()) {
    const kind = mount(level, s)
    if (!kind) continue
    const moving: Deck = (current) => current[index]
    const next = lifts[index + 1]
    if (next && mount(level, next) === kind) {
      const gap = next.z - s.z - (s.d! + next.d!) / 2
      const walk = kind !== 'casting'
      if (walk ? Math.abs(gap) < 0.01 && s.y === next.y : jumpGap(s, next))
        links.push({ from: moving, to: (current) => current[index + 1], walk })
    }
    if (kind !== 'casting') continue
    for (const fixed of terrain) {
      if (!fixed.w || !jumpGap(s, fixed)) continue
      const landing: Deck = () => fixed
      links.push(
        fixed.z < s.z
          ? { from: landing, to: moving, walk: false }
          : { from: moving, to: landing, walk: false },
      )
    }
  }
  return links
}

function jumpGap(a: Surface, b: Surface) {
  const gap = Math.abs(b.z - a.z) - (a.d! + b.d!) / 2
  return gap > 0 && gap <= 3.2 && Math.abs(a.y - b.y) <= 1
}

// Use the actual lips. Leave room for the corner fittings at both ends
// and suppress slivers too narrow to read as a crossing.
export function overlap(a: Surface, b: Surface) {
  const left = Math.max(a.x - a.w! / 2, b.x - b.w! / 2)
  const right = Math.min(a.x + a.w! / 2, b.x + b.w! / 2)
  if (right - left < 1.6) return
  return { x: (left + right) * 0.5, span: right - left - 0.62 }
}
