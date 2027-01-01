import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { relative, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { musicFile } from '../src/audio.ts'
import { styles } from '../src/crystals.ts'
import { levels } from '../src/levels.ts'
import { clips } from '../src/mirage-score.ts'

// Vite copies public/ verbatim, including unused files and old exports.
const root = fileURLToPath(new URL('../public/', import.meta.url))
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))

test('release music contains both formats of each playable cue and no audition takes', () => {
  const cues = [
    ...levels.flatMap((id) => [musicFile(id, id), musicFile('boss', id)]),
    musicFile('chase', 'tesla'),
    musicFile('reunion', 'ada'),
    ...clips.map((id) => 'mirage/' + id),
  ]
  const expected = cues.flatMap((cue) => [`music/${cue}.ogg`, `music/${cue}.m4a`])
  assert.deepEqual(files.filter((file) => file.startsWith('music/')).sort(), expected.sort())
})

test('release previews and outfit thumbnails match the course and shop lists', () => {
  const previews = [...levels, 'launch', 'pupil', 'runner'].map((name) => `previews/${name}.webp`)
  const outfits = styles.filter((name) => name !== 'Classic').map((name) => `shop/${name}.png`)
  assert.deepEqual(files.filter((file) => file.startsWith('previews/')).sort(), previews.sort())
  assert.deepEqual(
    files.filter((file) => file.startsWith('shop/')).sort(),
    [...outfits, 'shop/bay.webp', 'shop/ring.svg'].sort(),
  )
})
