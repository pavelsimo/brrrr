import { readFileSync, writeFileSync } from 'node:fs'
const era = process.argv[2] || 'before'
const get = (x) => JSON.parse(readFileSync(new URL(era + x + '.json', import.meta.url)))
const data = get(''),
  atlas = get('-layout')
let board = [
  'City         Route   0         10        20        30        40        50        60        70        80        90',
  '  > steer · + jump · = run · G gather · ~ air · | rail · O halfpipe · R recover · C chase · N NVLink · * boss · v glide · - wait',
]
for (let [id, lines] of Object.entries(data))
  for (const [line, q] of Object.entries(lines)) {
    const ticks = Array.from({ length: Math.ceil(q.firstHitAt) }, (_, i) => {
      const f = q.frames.filter((a) => a[0] >= i && a[0] < i + 1),
        e = q.events.filter((a) => a[0] >= i && a[0] < i + 1).map((a) => a[1])
      if (e.includes('recover')) return 'R'
      const mode = f[~~(f.length / 2)]?.[7]
      return (
        { chase: 'C', overclock: 'O', tunnel: 'N', rail: '|', glide: 'v', boss1: '*' }[mode] ??
        (e.includes('jump')
          ? '+'
          : f[0]?.[3] === f.at(-1)?.[3]
            ? '-'
            : f.some((a) => a[6].includes('g'))
              ? 'G'
              : f.some((a) => /[ad]/.test(a[6]))
                ? '>'
                : mode === 'air'
                  ? '~'
                  : '=')
      )
    })
    board.push(id.padEnd(12) + ' ' + line.padEnd(8) + ticks.join('') + '  ' + q.firstHitAt + 's')
  }
console.log(board.join('\n'))
writeFileSync(new URL(era + '.txt', import.meta.url), board.join('\n'))
