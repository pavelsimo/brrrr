import { cities, trials } from './notes.mjs'
import { targets } from '../../src/medals.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const data = { cities, trials, targets }
for (const era of ['before', 'after']) {
  const runs = JSON.parse(readFileSync(era + '.json')),
    atlas = JSON.parse(readFileSync(era + '-layout.json'))
  for (const [id, p] of Object.entries(atlas)) {
    if (era === 'after' && cities[id][6].length !== p.foes.length)
      throw Error(id + ' missing encounter decision')
    for (const [name, q] of Object.entries(runs[id])) {
      if (!q.finished || q.lanes !== 32 || !q.firstHitAt) throw Error('Missing clear ' + id)
      delete q.tape
      q.frames = q.frames.filter((a) => a[0] <= q.firstHitAt + 0.1)
      q.events = q.events.filter((e) => e[0] <= q.firstHitAt)
      p[name] = q
    }
  }
  data[era] = atlas
}
writeFileSync(
  'index.html',
  readFileSync('board.html', 'utf8').replace('/*payload*/null', () =>
    JSON.stringify(data).replaceAll('<', '\\u003c'),
  ),
)
