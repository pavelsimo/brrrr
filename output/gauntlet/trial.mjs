import {
  mkdtempSync,
  cpSync,
  symlinkSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
const root = mkdtempSync(tmpdir() + '/quay-')
for (const d of ['src', 'tests', 'package.json', 'index.html', 'vite.config.ts', 'tsconfig.json'])
  cpSync(d, root + '/' + d, { recursive: true })
for (const d of ['public', 'node_modules']) symlinkSync(resolve(d), root + '/' + d)
let p = root + '/src/crossings.ts',
  s = readFileSync(p, 'utf8')
s =
  s.slice(0, s.indexOf("case 'maxwell':")) +
  `case 'maxwell':
road('apron',[[0,13],[0,13]])
ring(1.5,14)
ring(1,35)
return true
` +
  s.slice(s.indexOf("case 'blackwell':"))
writeFileSync(p, s)
const tapes = root + '/tapes.json'
writeFileSync(
  tapes,
  JSON.stringify({
    maxwell: {
      fast: { tape: '498w', checkpoint: { id: 'dispatch', tick: 540, dz: -5 }, frames: [[0, 0, 10, 362]] },
    },
  }),
)
let folder = mkdtempSync(tmpdir() + '/screening-')
for (const [i, era] of (Math.random() < 0.5 ? ['quay', 'loads'] : ['loads', 'quay']).entries()) {
  execFileSync('node', ['output/gauntlet/capture.mjs', 'variants/' + era, 'maxwell'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      TAPES: tapes,
      FPS: 24,
      DURATION: 4.1,
      ROOT: era === 'quay' ? root : process.cwd(),
    },
  })
  copyFileSync('output/gauntlet/variants/' + era + '/maxwell.mp4', folder + '/' + ['A', 'B'][i] + '.mp4')
}
console.log(root, folder)
