import type { Input } from '../../src/sim.ts'

// Runs of identical inputs, as `<ticks><keys>`: w a s d for direction, j for
// jump, h while Jump stays down, g for gather. Compact enough to keep a full clear per course.
const key = (i: Input) =>
  ((i.z ?? 0) > 0 ? 'w' : (i.z ?? 0) < 0 ? 's' : '') +
  ((i.x ?? 0) > 0 ? 'd' : (i.x ?? 0) < 0 ? 'a' : '') +
  (i.jump ? 'j' : '') +
  (i.jumpHeld ? 'h' : '') +
  (i.gather ? 'g' : '') +
  (i.brake ? 'b' : '')
export function encode(tape: Input[]) {
  const runs: [number, string][] = []
  for (const input of tape) {
    const k = key(input)
    const last = runs.at(-1)
    if (last?.[1] === k) last[0]++
    else runs.push([1, k])
  }
  return runs.map(([n, k]) => n + k).join(' ')
}
export function* decode(text: string): Generator<Input> {
  for (const part of text.split(' ')) {
    const ticks = parseInt(part)
    const has = (k: string) => part.includes(k)
    const input: Input = {
      x: Number(has('d')) - Number(has('a')),
      z: Number(has('w')) - Number(has('s')),
      jump: has('j'),
      jumpHeld: has('h'),
      gather: has('g'),
      brake: has('b'),
    }
    for (let i = 0; i < ticks; i++) yield input
  }
}
