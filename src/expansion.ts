import { HZ, disc, rect, type Surface } from './course.ts'
import type { Course, EnemySpec, Power } from './levels.ts'
import { chute, section, slideDrop, type Slide } from './slides.ts'

const ring = (x: number, z: number, y: number) => ({ x, z, y: y + 1 })
const item = (kind: Power['kind'], x: number, z: number, y: number): Power => ({ kind, ...ring(x, z, y) })
const fork = (z: number, y: number) => [rect('west', -5, z, y, 9.5, 11), rect('east', 5, z, y, 9.5, 11)]
const end = (z: number, y: number) => rect('port', 0, z - 2, y, 16, 16)

function glacierPatrols(slides: Slide[], terrain: Surface[]): EnemySpec[] {
  // Distances from each entrance. Keep the gold jump zones clear.
  const crossings = [[15], [16], [8, 24], [9, 22], [9, 24]]
  const enemies: EnemySpec[] = []
  for (const [i, slide] of slides.entries()) {
    for (const offset of crossings[i]) {
      const { x, y, z } = section(slide, slide.z + offset)
      enemies.push({ kind: 'dropout', x, y, z, range: slide.width / 2 - 1.1 })
    }
  }
  // Leave the checkpoint and pickup safe down the middle.
  for (const [id, side] of [
    ['bank1', 1],
    ['bank3', -1],
  ] as const) {
    const bank = terrain.find((s) => s.id === id)!
    enemies.push({
      kind: 'collector',
      x: bank.x + side * (bank.w! / 2 - 1.15),
      y: bank.y,
      z: bank.z + 2.8,
      range: 0.55,
    })
  }
  return enemies
}

function descent(pulse: boolean): Course {
  const paths = pulse
    ? [
        [0, 5, 8, 36, 7.6, 0],
        [0, -8, 72, 104, 7, -1],
        [-8, 4, 131, 171, 6.6, 0],
        [4, 6, 198, 235, 6.4, -7],
        [6, -6, 262, 303, 6.25, 1],
        [-6, 0, 330, 373, 6, 5],
      ]
    : [
        [0, -5, 8, 36, 9, 0],
        [0, 7, 57, 90, 8, 0],
        [7, -5, 105, 143, 7.8, 0],
        [-5, -6, 158, 195, 7, 7],
        [-6, 0, 210, 252, 6.8, -4],
      ]
  const height = paths.length * slideDrop
  const slides: Slide[] = paths.map(([x, to, start, stop, w, bend], i) =>
    chute('slide' + (i + 1), x, to, start, stop, height - i * slideDrop, w, bend),
  )
  if (!pulse) slides.forEach((s, i) => (s.bank = [-2.6, 3.2, -3.6, 4.2, -3.9][i]))
  const terrain = [rect('runway', 0, 1, height, 12, 14)]
  const finish = slides.at(-1)!.end + (pulse ? 27 : 14)
  const rings = [ring(0, 4, height)]
  const checkpoints: string[] = [],
    powers: Power[] = [],
    pads: Surface[] = []
  for (const [i, s] of slides.entries()) {
    const x = s.endX,
      y = s.y - s.drop
    // On the last two ice bends the exit ring sits beyond the shutter.
    for (const f of [0.34, !pulse && i >= 3 ? 0.87 : 0.78]) {
      const p = section(s, s.z + f * (s.end - s.z))
      rings.push(ring(p.x, p.z, p.y))
    }
    const last = i === slides.length - 1
    if (pulse) pads.push({ ...rect('pulse' + i, x, s.end + 9, y, 12, 10), full: { w: 12, d: 10 } })
    if (pulse && (i === 1 || i === 4)) {
      // Take the outside edge of the gold strip. The return stays
      // clear of the pulse even when the centre deck is fully open.
      const side = i === 1 ? 1 : -1
      terrain.push(
        rect('cutIn' + i, x + side * 5, s.end + 1.8, y, 8, 3.6),
        rect('cut' + i, x + side * 8, s.end + 9, y, 3.2, 10.8),
        rect('cutOut' + i, x + side * 5, s.end + 14.7, y, 8, 0.6),
      )
      powers.push(item('cache', x + side * 7.5, s.end + 5.5, y))
      rings.push(ring(x + side * 2.7, s.end, y), ring(x + side * 5.5, s.end + 15, y))
    }
    if (i === 0) {
      const z = slides[1].z - 3
      terrain.push(...fork(z - 8.5, y), rect('join', 0, z, y, 19, 6))
      checkpoints.push('west', 'east', 'join')
      powers.push(item('clone', 5, z - 8.5, y))
    } else if (!last) {
      const id = 'bank' + i
      // Kepler's banks only fit a gathered pack. Turing already has pads.
      terrain.push(rect(id, x, slides[i + 1].z - 6, y, pulse ? 13 : 6.5, 12))
      checkpoints.push(id)
      if (i === 1 && !pulse) powers.push(item('salvo', x, slides[i + 1].z - 7, y))
    }
  }
  // Turing uses a slalom. Kepler has moving patrols instead, with a
  // single shutter on the armoured lines and no double walls.
  const slalom = pulse
    ? [
        [1, 18, -1.65],
        [2, 20, 1.5],
        [3, 9, -1.15],
        [3, 24, 1.15],
        [4, 19, 1.7],
        [5, 8, -1.05],
        [5, 21, 1.7],
        [5, 29, -1.6],
      ]
    : []
  const blockers = slalom.map(([i, offset, side]) => {
    const s = section(slides[i], slides[i].z + offset)
    return { x: s.x + side, y: s.y, z: s.z, range: 0 }
  })
  if (!pulse) {
    // The inside line breaks away from bank2 before the sweeping right.
    // Two staggered floes cut straight across the empty coolant spillway.
    terrain.push(
      rect('spillLip', -10.55, 155.5, 10, 4.6, 15),
      disc('spillUpper', -9.6, 173.5, 8, 4.1),
      disc('spillLower', -11.2, 185.75, 6.5, 4.05),
      rect('spillShoe', -11.25, 199, 5, 4, 10),
    )
    rings.push(ring(-10, 162, 10), ring(-9.4, 166.5, 12), ring(-9.6, 173.5, 8), ring(-11.2, 185, 6.5))
    powers.push(item('clone', -10.6, 198, 5))
    // Bank left for armour or stay on the ring line and thread the shutters.
    for (const [i, distance] of [
      [1, 11.5],
      [3, 10],
      [4, 7.5],
    ]) {
      const s = slides[i]
      const entry = section(s, s.z + 5)
      const exit = section(s, s.end - distance)
      powers.push(item('mega', entry.x - 2.7, entry.z, entry.y))
      blockers.push({ x: exit.x - 1.15, y: exit.y, z: exit.z, range: 1.1 })
    }
  }
  terrain.push(end(finish, 0))
  return {
    name: pulse ? 'Turing' : 'Kepler',
    flythrough: {
      seconds: pulse ? 10 : 8,
      via: slides.toReversed().flatMap((slide) => [
        { at: section(slide, slide.end), height: 12, back: 18 },
        { at: section(slide, (slide.z + slide.end) / 2), height: 12, back: 18 },
      ]),
    },
    title: pulse ? 'Pulse cascade' : 'Glacier run',
    color: pulse ? 0xff609c : 0x58faff,
    tips: pulse
      ? [
          'Jump from the gold stripes to the expanding pads, then jump again to a solid bank.',
          'Watch for rings on the outer edge. Run along that rim for a speed boost past the moving pad.',
        ]
      : [
          'Jump from gold. At the fourth bend, ride the right wall or jump left across the two ice floes.',
          'Spread on the left fan to rise to the roof. Gather or take the right dock to stay low.',
        ],
    slides,
    blockers,
    terrain,
    checkpoints,
    powers,
    rings,
    finish,
    lifts: (t) =>
      pads.map((s, i) => {
        const u = 0.5 + 0.5 * Math.cos((t / HZ) * (1.85 + i * 0.13) + i * 2.35)
        // The outer leaves linger at full and folded extension.
        const open = i % 2 ? u * u * (3 - 2 * u) : u
        return { ...s, w: 3.2 + 8.8 * open, d: 5.8 + 4.2 * open }
      }),
    gates: [],
    enemies: pulse ? [] : glacierPatrols(slides, terrain),
    heat: [],
    locks: [],
    pads: [],
  }
}

function convoy(): Course {
  // Lateral ferries move in opposing pairs. Patrols ride the same transforms.
  const layout = [
    [0, 34, 2, 4.6],
    [3, 45, 2, 4.2],
    [5, 69, 4, 4],
    [0, 80, 4, 5],
    [-5, 91, 5, 4],
    [-5, 115, 6, 4],
    [0, 126, 7, 5],
    [5, 137, 7, 4],
    [4, 161, 9, 5],
    [-2, 172, 9, 5],
  ]
  const enemies: EnemySpec[] = []
  // The opening pair is a chain shot. After that, alternate between
  // patrols and clear decks, leaving the two coolant jumps unobstructed.
  for (const i of [0, 1, 4, 7, 9]) {
    const [, z, y] = layout[i]
    enemies.push({
      kind: i === 1 || i === 9 ? 'collector' : 'dropout',
      x: 0,
      z,
      y,
      range: 2.55,
      platform: 'ferry' + i,
    })
  }
  return {
    name: 'Maxwell',
    flythrough: {
      seconds: 7,
      via: [
        { at: 'merge', side: 3 },
        // Swing out over the aircraft carrier before climbing over NVLink.
        { at: { x: 19, z: 121, y: 6 }, side: -10, height: 13, back: 19 },
        { at: 'ferry3', side: -5 },
        { at: 'bank', side: -3 },
        { at: 'ferry0', side: 4, height: 8 },
      ],
    },
    title: 'Freight frenzy',
    color: 0xff744b,
    tips: [
      'Bots ride the water blocks with you. Stomp red patrols and gather near vacuums.',
      'Run across aligned ferries or ride the fourth ferry to the gold spring. Steer left in the air.',
    ],
    terrain: [
      rect('runway', 0, 4, 0, 12, 18),
      ...fork(21, 1),
      rect('bank', 4, 57, 3, 15, 12),
      disc('sling', 7.3, 88, 4, 2.5),
      rect('sync', -3, 103, 5, 6.5, 12),
      rect('merge', 4, 149, 8, 6.5, 12),
      end(191, 10),
    ],
    lifts: (t) =>
      layout.map(([x, z, y, range], i) => ({
        ...rect(
          'ferry' + i,
          x + range * Math.sin((t / HZ) * (1.48 + i * 0.04) + i * 2.4),
          z,
          y,
          [11.2, 9.8, 10.8, 11.2, 11][i % 5],
          // Ferries on the same floor share a lip. Cut across while
          // aligned or jump diagonally as the next car sweeps away.
          i === 4 || i === 5 ? 9.5 : 11,
        ),
        travel: { center: x, range },
      })),
    checkpoints: ['west', 'east', 'bank', 'sync', 'merge'],
    pads: ['sling'],
    finish: 191,
    rings: [
      ring(0, 5, 0),
      ring(0, 11, 0),
      ring(-5, 21, 1),
      ring(5, 21, 1),
      ring(4, 54, 3),
      ring(3.2, 92.4, 11),
      ring(-3, 100, 5),
      ring(-3, 106, 5),
      ring(4, 147, 8),
      ring(4, 152, 8),
    ],
    enemies,
    powers: [item('salvo', 5, 25, 1), item('mega', 1.3, 95.3, 10), item('clone', 4, 143, 8)],
    gates: [],
    heat: [],
    locks: [],
  }
}

export const pistonBase = (i: number) => 1.6 + i * 5 + Math.floor(i / 3) * 0.65
export const stroke = 4.4

function ascent(): Course {
  const terrain = [rect('runway', 0, 4, 0, 12, 18), ...fork(21, 1)]
  const checkpoints = ['west', 'east']
  // Lead into the glider's first left bank. Walkers can still collect it.
  const rings = [ring(0, 6, 0), ring(-6.25, 24, 2.4), ring(5, 21, 1)]
  const towers: Surface[] = [],
    pads: string[] = [],
    powers: Power[] = []
  const offsets = [-2, 0, 3, 4, 1, -2, -4, -1, 2, 4, 1, 0]
  for (let i = 0; i < 12; i++) {
    const x = offsets[i],
      z = 33 + i * 11 + Math.floor(i / 3) * 12,
      y = pistonBase(i)
    towers.push(rect('piston' + i, x, z, y, [11.6, 11, 11][i % 3], 9.5))
    // Bank round the outside of each stack. A coil gains a storey in
    // roughly twelve forward units. Steer back in on the third bounce.
    const side = i % 6 < 3 ? 1 : -1
    const coil = disc('coil' + i, x + side * (i % 3 === 1 ? 12 : 9.5), z, y, 3.4)
    terrain.push(coil)
    pads.push(coil.id)
    if (i % 3 === 1) rings.push(ring(coil.x, z - 1, y + 1))
    if (i % 3 === 2 && i < 11) {
      const id = 'ledge' + i
      terrain.push(rect(id, x, z + 11.5, y + 5, 15, 12))
      checkpoints.push(id)
      rings.push(ring(x, z + 10.5, y + 5), ring(x, z + 15.5, y + 5))
      powers.push(item('clone', x + 3.8, z + 14, y + 5))
    }
  }
  const last = towers.at(-1)!,
    finish = last.z + 18
  terrain.push(end(finish, last.y + 5))
  return {
    name: 'Pascal',
    flythrough: {
      seconds: 7.5,
      via: [
        { at: 'piston11', side: 4, height: 5 },
        { at: 'ledge8', side: 6, height: 5 },
        { at: 'piston6', side: 1, height: 6 },
        { at: 'ledge2', side: -6, height: 7 },
        { at: 'piston0', side: -3 },
      ],
    },
    title: 'Skyline lift',
    color: 0xc2ff54,
    tips: [
      'Ride the pistons or jump from the right dock onto the gold coils for a faster climb.',
      'Steer inward on the third bounce. The next set of coils starts on the opposite side.',
    ],
    terrain,
    powers,
    rings,
    finish,
    beams: [
      { x: 3, z: 62, y: pistonBase(2) + 5, width: 14, phase: 10 },
      { x: 2, z: 152, y: pistonBase(8) + 5, width: 14, phase: 15 },
    ],
    blockers: [
      ...[2, 10].map((piston) => {
        const { x, y, z, w } = towers[piston]
        return { piston, x, y, z: z + 2, range: w! / 2 - 1.1 }
      }),
      { x: 0, z: finish - 7, y: last.y + 5, range: 6 },
    ],
    checkpoints,
    heat: [],
    gates: [],
    enemies: [],
    pads,
    locks: [],
    lifts: (t) =>
      towers.map((p, i) => {
        // Within each stack, the next lift follows about one jump behind.
        // Keep the entry lift on its original rhythm at each checkpoint.
        const phase = ((t - 260 - (i % 3) * 75 - Math.floor(i / 3) * 170) * Math.PI) / 150
        return { ...p, y: p.y + stroke * 0.5 * (1 - Math.cos(phase)) }
      }),
  }
}
export const expansion = {
  kepler: descent(false),
  maxwell: convoy(),
  pascal: ascent(),
  turing: descent(true),
}
