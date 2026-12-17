import { HZ, rect, disc } from './course.ts'
import type { Course } from './levels.ts'

const ring = (x: number, z: number, y: number) => ({ x, z, y: y + 1 })

// The first two dock choices meet on the address bus. A gathered jump
// crosses a whole block in one burst. Spread runners can hop each word.
const tesla: Course = {
  name: 'Tesla',
  title: 'Burst boulevard',
  color: 0xffc247,
  tips: [
    'Jump to either dock. Gather and jump from the mint stripes to cross a whole row in one burst.',
    'Missed a burst? Hop along the small decks. Spread on the wide ones to recharge.',
  ],
  flythrough: {
    seconds: 6.8,
    via: [
      { at: 'byte', side: 5 },
      { at: 'buffer', side: -6 },
      { at: 'word4', height: 14 },
      { at: 'bus', side: 6 },
      { at: 'word1', side: -5 },
      { at: 'west', side: 4 },
    ],
  },
  terrain: [
    rect('runway', 0, 4, 0, 12, 18),
    rect('west', -5.5, 23, 1, 10, 14),
    rect('east', 5.5, 23, 1, 10, 14),
    rect('word1', -3, 38, 1, 6, 9),
    rect('word2', 3, 50, 1, 6, 9),
    rect('bus', 0, 64, 2, 16, 14),
    rect('address', 0, 82, 3, 10, 14),
    rect('word3', 4, 97, 3, 6, 10),
    rect('word4', -2, 110, 4, 6, 10),
    rect('buffer', 0, 125, 5, 15, 14),
    rect('byte', 0, 143, 6, 5, 14),
    rect('word5', -3, 158, 6, 7, 10),
    rect('port', 0, 175, 7, 16, 16),
  ],
  pulses: {
    west: { gather: 'bus' },
    east: { gather: 'bus' },
    address: { gather: 'buffer' },
    byte: { gather: 'dispatch' },
    join1: { gather: 'burstEnd' },
  },
  lifts: () => [],
  pads: [],
  checkpoints: ['bus', 'address', 'buffer', 'byte'],
  finish: 177,
  gates: [{ x: 0, z: 69, y: 2, width: 4.5 }],
  rings: [
    ring(0, 4, 0),
    ring(0, 10, 0),
    ring(-5.5, 22, 1),
    ring(5.5, 22, 1),
    ring(-3, 38, 1),
    ring(3, 50, 1),
    ring(0, 64, 2),
    ring(0, 82, 3),
    ring(4, 97, 3),
    ring(-2, 110, 4),
    ring(0, 125, 5),
    ring(0, 143, 6),
    ring(-3, 158, 6),
    ring(0, 175, 7),
  ],
  powers: [
    { kind: 'clock', ...ring(-5.5, 26, 1) },
    { kind: 'clone', ...ring(5.5, 26, 1) },
    { kind: 'mega', ...ring(0, 78, 3) },
  ],
  enemies: [
    { kind: 'collector', x: 0, z: 86, y: 3, range: 3 },
    { kind: 'dropout', x: 0, z: 160, y: 6, range: 1 },
  ],
  blockers: [{ x: 0, z: 130, y: 5, range: 5 }],
  locks: [],
  heat: [],
}

// Each shared-memory bank rises one beat after its neighbor. A wide
// launch skips the wait, but the next little round landing needs Gather.
const fermi: Course = {
  name: 'Fermi',
  title: 'Bank organ',
  color: 0x95f453,
  tips: [
    'Spread and jump from the gold keys to vault the moving banks. Gather in the air for the round pins.',
    'Play all three moving keys in a row to wake up to eight threads. Jump as the next key comes down.',
  ],
  flythrough: {
    seconds: 7.6,
    via: [
      { at: 'octave', side: -6 },
      { at: 'bank5', side: 6 },
      { at: 'chord', height: 14 },
      { at: 'pinB', side: -4 },
      { at: 'treble', side: 5 },
      { at: 'bank1', side: -6 },
      { at: 'east', side: -3 },
    ],
  },
  terrain: [
    rect('runway', 0, 4, 0, 12, 18),
    rect('west', -5, 23, 1, 9, 14),
    rect('east', 5, 23, 1, 9, 14),
    rect('treble', 0, 68, 6, 14, 14),
    disc('pinA', -2, 82, 7, 3.25),
    disc('pinB', 2, 93, 8, 3.25),
    rect('chord', 0, 107, 9, 14, 14),
    rect('octave', 0, 152, 14, 14, 14),
    disc('pinC', 0, 166, 15, 3.15),
    rect('port', 0, 180, 16, 16, 16),
  ],
  pulses: {
    west: { spread: 'treble' },
    east: { spread: 'treble' },
    chord: { spread: 'octave' },
    join1: { spread: 'crescendo' },
  },
  lifts: (tick) =>
    Array.from({ length: 6 }, (_, i) => {
      const n = i % 3
      return rect(
        'bank' + i,
        (n - 1) * (i < 3 ? 3 : -3),
        (i < 3 ? 36 : 120) + n * 10,
        (i < 3 ? 2 : 10) + n * 1.25 + 0.85 * Math.sin((tick / HZ) * 2.7 - i * 1.25),
        9,
        9,
      )
    }),
  pads: [],
  checkpoints: ['treble', 'chord', 'octave'],
  finish: 182,
  gates: [{ x: 0, z: 157, y: 14, width: 4 }],
  rings: [
    ring(0, 4, 0),
    ring(0, 10, 0),
    ring(-5, 23, 1),
    ring(5, 23, 1),
    ring(0, 68, 6),
    ring(-2, 82, 7),
    ring(2, 93, 8),
    ring(0, 107, 9),
    ring(0, 152, 14),
    ring(0, 166, 15),
    ring(0, 180, 16),
  ],
  powers: [
    { kind: 'clock', ...ring(0, 71, 6) },
    { kind: 'tensor', ...ring(5, 26, 1) },
    { kind: 'clone', ...ring(-5, 26, 1) },
  ],
  enemies: [
    { kind: 'dropout', x: 0, z: 110, y: 9, range: 5 },
    { kind: 'collector', x: 0, z: 149, y: 14, range: 5 },
  ],
  locks: [],
  heat: [],
}

// The first two prisms send the same jump to different roofs. The
// second swaps the high rail and low rooftops before the merge.
const ada: Course = {
  name: 'Ada Lovelace',
  title: 'Prism relay',
  color: 0xff70bc,
  tips: [
    'Jump on a prism. Gather for the mint route on the left or spread for gold on the right.',
    'Switch formation once in the first half of a prism jump to change your landing. The second prism swaps the heights.',
  ],
  flythrough: {
    seconds: 7.5,
    via: [
      { at: 'merge', side: 6 },
      { at: 'facet', side: -4, height: 14 },
      { at: 'sun', side: 2 },
      { at: 'prism', height: 13 },
      { at: 'rose', side: 5 },
      { at: 'sky', side: -4, height: 10 },
      { at: 'west', side: 4 },
    ],
  },
  terrain: [
    rect('runway', 0, 4, 0, 13, 18),
    rect('west', -8, 33, 6, 11, 14),
    rect('east', 8, 33, 2, 11, 14),
    rect('sky', -6, 75, 11, 11, 14),
    rect('rose', 6, 49, 3, 10, 11),
    rect('violet', 10, 62, 4, 10, 10),
    rect('dawn', 6, 75, 5.5, 11, 14),
    rect('prism', 0, 91, 7, 16, 14),
    rect('moon', -8, 119, 8, 11, 14),
    rect('sun', 8, 119, 12, 11, 14),
    rect('facet', -5, 135, 9, 10, 11),
    rect('lens', -9, 148, 10, 10, 10),
    rect('focus', -6, 161, 11, 11, 14),
    rect('flare', 6, 161, 16, 11, 14),
    rect('merge', 0, 177, 12, 16, 14),
    rect('port', 0, 195, 13, 16, 16),
  ],
  railLinks: [
    ['west', 'sky', -7],
    ['sun', 'flare', 7],
  ],
  pulses: {
    runway: { gather: 'west', spread: 'east' },
    prism: { gather: 'moon', spread: 'sun' },
    join1: { gather: 'jade', spread: 'honey' },
  },
  lifts: () => [],
  pads: [],
  checkpoints: ['west', 'east', 'sky', 'dawn', 'prism', 'moon', 'sun', 'focus', 'flare', 'merge'],
  finish: 197,
  gates: [{ x: 0, z: 181, y: 12, width: 4.5 }],
  rings: [
    ring(0, 5, 0),
    ring(-8, 33, 6),
    ring(8, 33, 2),
    ring(6, 49, 3),
    ring(10, 62, 4),
    ring(6, 75, 5.5),
    ring(0, 91, 7),
    ring(-8, 119, 8),
    ring(8, 119, 12),
    ring(-5, 135, 9),
    ring(-9, 148, 10),
    ring(-6, 161, 11),
    ring(0, 177, 12),
    ring(0, 195, 13),
  ],
  powers: [
    { kind: 'mega', ...ring(8, 36, 2) },
    { kind: 'tensor', ...ring(-8, 122, 8) },
    { kind: 'clock', ...ring(0, 95, 7) },
  ],
  enemies: [
    { kind: 'dropout', x: 6, z: 49, y: 3, range: 3 },
    { kind: 'collector', x: 10, z: 62, y: 4, range: 2 },
    { kind: 'dropout', x: -9, z: 148, y: 10, range: 3 },
  ],
  locks: [{ x: -5, z: 135, y: 9 }],
  heat: [],
}

export const generations = { tesla, fermi, ada }
