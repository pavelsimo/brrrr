import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--use-angle=gl', '--ignore-gpu-blocklist'] })
try {
  const page = await browser.newPage()
  await page.goto(process.argv[2] || 'http://127.0.0.1:4397/replay/')
  const result = await page.evaluate(async () => {
    const data = await fetch('runs.json').then((r) => r.json())
    const summary = []
    for (const era of ['before', 'after']) {
      const { Game, decode } = await import('./' + era + '.js')
      for (const [id, p] of Object.entries(data[era]))
        for (const k of ['ordinary', 'fast']) {
          const g = new Game(id)
          let hit
          for (const i of decode(p[k].tape)) {
            g.step(i)
            if (!hit && g.events.some((e) => e.type === 'strike')) hit = g.tick / 120
          }
          if (
            !g.finished ||
            g.lanes !== 32 ||
            g.tick !== p[k].ticks ||
            !hit ||
            Math.abs(hit - p[k].hit) > 0.00051
          )
            throw Error([id, era, k, g.finished, g.lanes, g.tick, p[k].ticks, hit, p[k].hit].join(' '))
          summary.push([era, id, k, g.tick, g.lanes])
        }
    }
    return summary
  })
  assert.equal(result.length, 48)
  console.log('Reproduced all 48 final ticks, first strikes and crew counts in the browser bundles.')
} finally {
  await browser.close()
}
