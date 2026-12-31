// Bundle the two matching simulation and rendering snapshots for the replay viewer.
import { build } from 'vite'
import { resolve, dirname } from 'node:path'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { cities } from './notes.mjs'

const dir = dirname(fileURLToPath(import.meta.url))
const out = resolve(dir, 'replay')
mkdirSync(out, { recursive: true })
const shots = {}
for (const era of ['before', 'after']) {
  const tapes = JSON.parse(readFileSync(resolve(dir, era + '.json')))
  shots[era] = {}
  for (const [id, p] of Object.entries(tapes)) {
    const [name, move, [z]] = cities[id]
    shots[era][id] = { name, move }
    for (const k of ['ordinary', 'fast']) {
      const { tape, ticks, firstHitAt, frames } = p[k]
      const feature = Math.max(0, (frames.find((f) => f[3] >= z)?.[0] ?? 1) - 1.4)
      shots[era][id][k] = { tape, ticks, hit: firstHitAt, feature }
    }
  }
  if (era === 'before' && !process.argv[2]) continue
  const root = resolve(era === 'before' ? process.argv[2] : '.')
  const sources = {
    View: 'src/view.ts',
    Game: 'src/sim.ts',
    Student: 'src/student.ts',
    defaults: 'src/save.ts',
    decode: 'tests/pilot/tape.ts',
  }
  const entry = Object.entries(sources)
    .map(([name, path]) => 'export { ' + name + ' } from ' + JSON.stringify(resolve(root, path)))
    .join('\n')
  await build({
    root,
    base: '/brrrr/',
    configFile: false,
    publicDir: false,
    plugins: [
      {
        name: 'desk',
        resolveId(id) {
          if (id === resolve(root, 'desk-entry')) return '\0desk-entry'
        },
        load(id) {
          if (id === '\0desk-entry') return entry
        },
      },
    ],
    build: {
      outDir: out,
      emptyOutDir: false,
      lib: { entry: 'desk-entry', formats: ['es'], fileName: () => era + '.js' },
      minify: true,
    },
  })
}
copyFileSync(resolve(dir, 'desk.html'), resolve(out, 'index.html'))
writeFileSync(resolve(out, 'runs.json'), JSON.stringify(shots))
