import { HZ } from './course.ts'
import { docks, type GridRun } from './grid.ts'
import type { Game } from './sim.ts'

const el = (id: string) => document.getElementById(id)!

export function seconds(ticks: number) {
  return (ticks / HZ).toFixed(2) + 's'
}
export function threads(n: number) {
  return n + (n === 1 ? ' thread' : ' threads')
}
// Individual race places use finish ticks. Only the combined Grid clock
// includes the wait for recharging docks.
function raceResult({ blocks }: GridRun) {
  const best = Math.min(...blocks.slice(1).map((block) => block.ticks))
  const names = blocks.flatMap((block, i) => (i && block.ticks === best ? ['0' + (i + 7)] : [])).join(' & ')
  const delta = blocks[0].ticks - best
  if (delta === 0) return 'Tied ' + names
  return (delta < 0 ? 'You' : names) + ' won by ' + seconds(Math.abs(delta))
}

export function showDelivery(game: Game, run?: GridRun) {
  el('delivery').classList.toggle('solo', !run)
  const blocks = run?.blocks ?? [{ sm: game.dock, lanes: game.lanes, ticks: game.tick, delay: 0 }]
  el('delivered').textContent = (run?.lanes ?? game.lanes) + ' / ' + 32 * blocks.length
  el('gridClock').innerHTML = run ? 'Grid time <b>' + seconds(run.ticks) + '</b>' : 'Solo delivery'
  const panel = el('blocks')
  panel.replaceChildren()
  for (const [i, block] of blocks.entries()) {
    const row = document.createElement('div')
    const badge = document.createElement('b')
    badge.textContent = '0' + (i + 7)
    if (i === 0) {
      const you = document.createElement('small')
      you.textContent = 'You'
      badge.append(you)
    }
    const dock = document.createElement('span')
    const name = docks[game.level].find((d) => d.id === block.sm)?.name
    dock.textContent = name ?? game.course.name
    const id = document.createElement('small')
    id.textContent = block.sm ? 'Dock ' + block.sm : 'Finish'
    dock.prepend(id)
    const bits = document.createElement('div')
    bits.className = 'threadBank'
    bits.setAttribute('aria-hidden', 'true')
    for (let n = 0; n < 32; n++) {
      const dot = document.createElement('i')
      if (n < block.lanes) {
        dot.className = 'on'
        dot.style.animationDelay = n * 14 + i * 120 + 'ms'
      }
      bits.append(dot)
    }
    const count = document.createElement('b')
    count.textContent = String(block.lanes)
    count.setAttribute('aria-label', threads(block.lanes))
    const time = document.createElement('strong')
    time.textContent = seconds(block.ticks)
    if (block.delay) {
      const delay = document.createElement('small')
      delay.textContent = '+' + seconds(block.delay)
      time.append(delay)
    }
    row.append(badge, dock, bits, count, time)
    panel.append(row)
  }
  const busy = blocks.find((b) => b.delay > 0)
  el('gridNote').textContent = run
    ? raceResult(run) + ' · ' + (busy ? 'Dock ' + busy.sm + ' recharging' : 'Parallel delivery')
    : '08 practicing…'
}
