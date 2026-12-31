import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { cities } from './notes.mjs'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const folder = mkdtempSync(tmpdir() + '/route-reel-')
const files = []
const encode = (args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
for (const [i, [id, [name, tag]]] of Object.entries(cities).entries()) {
  const line = (t, x, y, c, size) =>
    "drawtext=font='Liberation Sans Bold':text='" +
    t +
    "':fontcolor=" +
    c +
    ':fontsize=' +
    size +
    ':x=' +
    x +
    ':y=' +
    y
  const label = String(i + 1).padStart(2, '0') + '    ' + name.toUpperCase()
  const overlay = [
    'hstack=inputs=2',
    'pad=1536:532:0:66:0x101a2a',
    line('BRRRR    /    ' + label, 24, 17, 'white', 28),
    line(tag, 795, 18, '0x76ecc8', 27),
    line('BEFORE    /    120 Hz input replay', 24, 505, '0xaebed2', 17),
    line('REVISED    /    120 Hz input replay', 795, 505, '0x72e0c3', 17),
    'drawbox=x=766:y=66:w=4:h=432:c=0x101a2a:t=fill',
  ].join(',')
  const path = folder + '/' + i + '.mp4'
  encode([
    '-i',
    'before/' + id + '.mp4',
    '-i',
    'after/' + id + '.mp4',
    '-filter_complex',
    overlay,
    '-an',
    '-vcodec',
    'libx264',
    '-threads',
    '6',
    '-pix_fmt',
    'yuv420p',
    '-preset',
    'veryfast',
    '-crf',
    '21',
    path,
  ])
  files.push("file '" + path + "'")
}
writeFileSync(folder + '/list', files.join('\n'))
encode([
  '-f',
  'concat',
  '-safe',
  '0',
  '-i',
  folder + '/list',
  '-c',
  'copy',
  '-movflags',
  '+faststart',
  'comparison.mp4',
])
rmSync(folder, { recursive: true })
