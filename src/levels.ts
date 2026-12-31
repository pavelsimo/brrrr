import type { Pickup } from './pickups.ts'
import { generations } from './generations.ts'
import type { Pulse } from './pulse.ts'
import { extend } from './kernel.ts'
import type { Beam, Blocker } from './hazards.ts'
import { withTunnel, type Tunnel } from './tunnel.ts'
import { expansion } from './expansion.ts'
import type { Slide } from './slides.ts'
import type { FoeSpec, SyncSpec } from './foes.ts'
import type { ChaseSpec } from './chase.ts'
import {
  HZ,
  disc,
  rect,
  gates,
  rings,
  surfaces,
  finishZ,
  shuttleAt,
  type Point,
  type Surface,
} from './course.ts'

export const levels = [
  // World 1: Core Mastery
  'tesla',
  'hopper',
  'volta',
  'ampere',
  // World 2: High-Speed Spectacle
  'kepler',
  'rubin',
  'fermi',
  'maxwell',
  // World 3: Warp Mastery
  'pascal',
  'turing',
  'blackwell',
  'ada',
] as const
export type Level = (typeof levels)[number]
export const worlds = [
  { id: 1, name: 'World 1', title: 'Core Mastery', courses: ['tesla', 'hopper', 'volta', 'ampere'] as const },
  {
    id: 2,
    name: 'World 2',
    title: 'High-Speed Spectacle',
    courses: ['kepler', 'rubin', 'fermi', 'maxwell'] as const,
  },
  {
    id: 3,
    name: 'World 3',
    title: 'Warp Mastery',
    courses: ['pascal', 'turing', 'blackwell', 'ada'] as const,
  },
] as const
export type EnemySpec = Point & {
  kind: 'dropout' | 'collector'
  range: number
  platform?: string
  hopOffset?: number
}
export type Power = Point & { kind: Pickup }
// Aim at a surface ID or a generated point. Offsets are in course units.
export type Waypoint = { at: string | Point; side?: number; height?: number; back?: number }
export type Course = {
  flythrough: { seconds: number; via: Waypoint[] }
  name: string
  title: string
  tips: string[]
  color: number
  slides?: Slide[]
  railLinks?: [from: string, to: string, bend: number][]
  tunnel?: Tunnel
  terrain: Surface[]
  rings: Point[]
  gates: typeof gates
  lifts: (tick: number, craneAt?: number) => Surface[]
  pads: string[]
  pulses?: Record<string, Pulse>
  checkpoints: string[]
  finish: number
  enemies: EnemySpec[]
  powers: Power[]
  locks: Point[]
  heat: Point[]
  beams?: Beam[]
  blockers?: Blocker[]
  foes?: FoeSpec[]
  syncs?: SyncSpec[]
  chases?: ChaseSpec[]
}
const dropout = (x: number, z: number, y: number, range = 2): EnemySpec => ({
  kind: 'dropout',
  x,
  z,
  y,
  range,
})
const collector = (x: number, z: number, y: number, range = 1): EnemySpec => ({
  kind: 'collector',
  x,
  z,
  y,
  range,
})
const power = (kind: Power['kind'], x: number, z: number, y: number): Power => ({ kind, x, y: y + 1, z })
const block = (id: string, x: number, z: number, y: number, w = 10, d = 9) => rect(id, x, z, y, w, d)
const gate = (x: number, z: number, y: number, width = 3.6) => ({ x, z, y, width })
const pin = (id: string, x: number, z: number, y: number, r = 3.4) => disc(id, x, z, y, r)
const lane = (x: number, z: number, y: number) => ({ x, z, y: y + 1 })
const start = () => block('runway', 0, 4, 0, 11, 18)
const port = (z: number, y: number) => block('port', 0, z - 2, y, 14, 16)

const layouts: Record<Level, Course> = {
  ...expansion,
  ...generations,
  rubin: {
    name: 'Rubin',
    title: 'Switchback skyline',
    color: 0xff7863,
    tips: [
      'Lean into the gold arrows to boost. Jump left at the first motor to catch the gold rail to SM 81.',
      'Jump to either rooftop dock, then back to the middle. Gather on amber for a bonus.',
    ],
    flythrough: {
      seconds: 8.5,
      via: [
        { at: { x: 0, z: 180, y: 14 }, side: -10, height: 6, back: 22 },
        { at: 'launch', side: 5 },
        { at: 'valley', side: 7, height: 16 },
        { at: { x: 0, z: 112, y: 10 }, side: 9, height: 19, back: 18 },
        { at: 'ridge', side: -4 },
        { at: 'west', side: 2, height: 11 },
        { at: 'roof', side: 5, height: 7 },
        { at: { x: 0, z: 28, y: 9 }, side: -8, height: 5, back: 21 },
      ],
    },
    terrain: [
      start(),
      block('spur', -9.6, 30, 5.6, 6, 6.8),
      block('roof', 0, 52, 18, 15, 16),
      block('west', -6, 69, 19, 10, 12),
      block('east', 6, 69, 19, 10, 12),
      block('ridge', 0, 87, 19, 16, 18),
      block('valley', 0, 136, 2, 13, 16),
      block('launch', 0, 156, 3, 12, 16),
      port(206, 25),
    ],
    railLinks: [
      ['runway', 'roof', -9],
      ['spur', 'west', -7.5],
      ['ridge', 'valley', 10],
      ['launch', 'dispatch', 10.5],
    ],
    lifts: () => [],
    pads: [],
    checkpoints: ['roof', 'west', 'ridge', 'valley', 'launch'],
    finish: 206,
    gates: [gate(0, 137, 2, 4)],
    rings: [lane(-7.8, 26.8, 6.1), lane(-9.6, 30, 5.6), lane(-6, 65, 19)],
    enemies: [dropout(-6, 73, 19, 3), collector(6, 73, 19, 2), dropout(0, 161, 3, 4)],
    powers: [power('mega', -6, 69, 19), power('clone', 6, 67, 19), power('salvo', 0, 141, 2)],
    locks: [{ x: 0, z: 82, y: 19 }],
    blockers: [{ x: 0, z: 92, y: 19, range: 6 }],
    heat: [],
  },
  hopper: {
    name: 'Hopper',
    flythrough: {
      seconds: 7,
      via: [
        { at: 'sprint', side: -4 },
        { at: 'east', side: -5, height: 12 },
        { at: 'sync', side: 3 },
        { at: 'west2', side: 6, height: 12 },
        { at: '04', side: 3, height: 9, back: 18 },
        { at: 'deck', side: -3, height: 15, back: 17 },
        { at: 'step1', height: 9, back: 12 },
      ],
    },
    title: 'Switchyard',
    color: 0xff9744,
    tips: [
      'Ride the mint PCIe Rail to 02 or climb the pink pads of the HBM Stack to 06. Cross the roofs to 04.',
      'For the L2 Bypass, release forward after the spring and ride the conveyor into the orange vent.',
    ],
    terrain: surfaces,
    rings: [...rings, lane(1.5, 57, 14), lane(6.5, 65, 14.6), lane(4.5, 76, 15.3)],
    gates,
    lifts: (t) => [shuttleAt(t)],
    pads: [],
    finish: finishZ,
    checkpoints: ['04', 'sync', 'bank', 'merge'],
    enemies: [
      dropout(-11, 79, 15.6, 2.4),
      collector(5, 114, 17.4, 0.8),
      dropout(-7.38, 139, 19.5, 0.9),
      dropout(-2.38, 120, 18.5, 1),
    ],
    locks: [
      { x: -14.38, z: 65.5, y: 15 },
      { x: -3.38, z: 136, y: 19.5 },
      { x: 2.8, z: 79.5, y: 15.6 },
    ],
    heat: [],
    blockers: [{ x: -3.38, z: 152.8, y: 19.5, range: 3.8 }],
    powers: [
      power('clone', -11.4, 60.25, 14.3),
      power('cache', 2.8, 60.5, 14.31),
      power('clone', 8, 69, 14.8),
      power('mega', 1.05, 109, 17.4),
    ],
  },
  volta: {
    name: 'Volta',
    flythrough: {
      seconds: 5.8,
      via: [
        { at: 'sprint', side: 3 },
        { at: 'coilB', side: 5 },
        { at: 'pin2', side: -5, height: 13 },
        { at: 'coilA', side: -3 },
        { at: 'bus', side: 3, height: 7 },
      ],
    },
    title: 'Coil gardens',
    color: 0x55faaf,
    tips: [
      'Hold forward as the copper coils launch you to reach the next platform.',
      'After the tunnel, take the pins or run left through the gardens. Grab the pink giant to break the lock.',
    ],
    terrain: [
      start(),
      block('bus', 0, 22, 1, 12, 12),
      block('fuse', 0, 37, 1, 10, 12),
      pin('coilA', 0, 46, 1),
      block('bank', 0, 58, 6, 14, 11),
      pin('pin1', 1, 69, 7),
      pin('pin2', -2, 78, 8),
      pin('pin3', 1, 87, 9),
      block('west', -11, 66, 6.25, 8, 12),
      block('west2', -12, 78, 6.5, 10, 12),
      block('west3', -8, 86.5, 6.75, 10, 5),
      block('return', -6, 91, 7, 8, 4),
      block('sync', 0, 99, 9, 15, 12),
      pin('coilB', 0, 108, 9),
      block('merge', 0, 120, 14, 13, 13),
      block('sprint', 0, 136, 14, 11, 14),
      port(155, 15),
    ],
    pads: ['coilA', 'coilB'],
    lifts: () => [],
    checkpoints: ['bus', 'bank', 'sync', 'merge'],
    finish: 155,
    gates: [gate(0, 37, 1, 4.4), gate(0, 136, 14)],
    rings: [
      lane(0, 4, 0),
      lane(0, 10, 0),
      lane(0, 23, 1),
      lane(0, 34, 1),
      lane(0, 59, 6),
      lane(1, 69, 7),
      lane(-2, 78, 8),
      lane(-9, 66, 6.25),
      lane(-12, 78, 6.5),
      lane(-8, 87, 6.75),
      lane(0, 101, 9),
    ],
    enemies: [dropout(0, 27, 1, 3.8), collector(0, 54.75, 6, 3), collector(0, 124, 14, 2)],
    locks: [{ x: -9.5, z: 85.3, y: 6.75 }],
    blockers: [{ x: -8.8, z: 71, y: 6.25, range: 0.55 }],
    heat: [{ x: -6, z: 92, y: 7 }],
    powers: [power('clone', 0, 19, 1), power('mega', -12, 74, 6.5), power('salvo', 0, 116, 14)],
  },
  ampere: {
    name: 'Ampere',
    flythrough: {
      seconds: 6.2,
      via: [
        { at: 'merge', side: -3 },
        { at: 'carrier2', side: 3, height: 11 },
        { at: 'east3', side: -4, height: 12 },
        { at: 'carrier', side: 4 },
        { at: 'west', side: 5, height: 10 },
      ],
    },
    title: 'Memory channel',
    color: 0x5ad9ff,
    tips: [
      'Jump as the orange carriers line up. Gather for a narrow landing.',
      'Cut left at SM 21. Follow the green boosts down the low road and jump back to the bridge.',
    ],
    terrain: [
      start(),
      block('west', -5, 21, 1, 10, 10),
      block('east', 6, 21, 1, 9, 10),
      // The service road runs below the first gate. The small rises
      // are walkable. Stay outside the blocks, then cut back to bridge2.
      block('cacheIn', -11.5, 33, 1.2, 6.8, 14),
      block('cacheBend', -12, 48, 1.4, 8, 16),
      block('cacheTurn', -9, 62.5, 1.6, 9, 13),
      block('cacheOut', -6, 74.5, 1.85, 8, 11),
      block('bank', 0, 34, 2, 16, 12),
      block('sync', 6, 60, 4, 14, 14),
      block('bridge', 3, 74, 4, 6, 10),
      block('bridge2', -3, 85, 4, 6, 9),
      block('east2', 13, 74, 5, 9, 10),
      block('east3', 8, 86, 5, 10, 10),
      block('bus', 0, 98, 5, 15, 14),
      block('merge', -5, 136, 8, 15, 14),
      block('sprint', 0, 152, 8, 12, 11),
      port(170, 9),
    ],
    pads: [],
    finish: 170,
    checkpoints: ['bank', 'cacheIn', 'cacheTurn', 'sync', 'bus', 'merge'],
    lifts: (t) => [
      {
        ...block('carrier', 3 + 6 * Math.sin((t / HZ) * 1.6), 46, 3, 8.8, 9),
        travel: { center: 3, range: 6 },
      },
      {
        ...block('carrier2', -3 + 5 * Math.sin((t / HZ) * 1.9), 112, 6, 9.8, 9),
        travel: { center: -3, range: 5 },
      },
      {
        ...block('carrier3', -3 - 5 * Math.sin((t / HZ) * 1.9), 123, 7, 8.3, 9),
        travel: { center: -3, range: 5 },
      },
    ],
    gates: [gate(-2, 103, 5), gate(0, 155, 8, 4)],
    rings: [
      lane(0, 6, 0),
      lane(-5, 21, 1),
      lane(6, 21, 1),
      lane(0, 35, 2),
      lane(5, 58, 4),
      lane(3, 74, 4),
      lane(-3, 85, 4),
      lane(13, 74, 5),
      lane(8, 83, 5),
      lane(-2, 99, 5),
      lane(-5, 136, 8),
      lane(-10, 31, 1.2),
      lane(-13, 39, 1.2),
      lane(-13, 47, 1.4),
      lane(-10, 55, 1.4),
      lane(-7, 63, 1.6),
    ],
    enemies: [dropout(0, 30, 2, 4), dropout(10, 64, 4, 1.5), collector(-4, 141, 8, 3)],
    locks: [{ x: 8, z: 89, y: 5 }],
    blockers: [
      { x: -3, z: 88.5, y: 4, range: 2 },
      { x: -9.6, z: 37, y: 1.2, range: 0 },
      { x: -14, z: 54, y: 1.4, range: 0.8 },
    ],
    heat: [],
    powers: [
      power('mega', 13, 70, 5),
      power('cache', -10, 26, 1.2),
      power('cache', -13, 43, 1.4),
      power('cache', -8, 59, 1.6),
      power('salvo', 8, 54, 4),
      power('clone', -5, 132, 8),
    ],
  },
  blackwell: {
    name: 'Blackwell',
    flythrough: {
      seconds: 7,
      via: [
        { at: 'coilD', side: 4, height: 7 },
        { at: 'merge', side: -3 },
        { at: 'shiftB', side: -7, height: 11 },
        { at: 'coilB', side: -4, height: 8 },
        { at: 'center', side: 4, height: 10 },
        { at: 'coilA', side: 2, height: 7, back: 12 },
      ],
    },
    title: 'Gravity well',
    color: 0xe798ff,
    tips: [
      'Take the moving platforms or run around the towers. The pink giant opens the left stairway.',
      'Ride the last two coils to the summit. Finish through two different docks on Blackwell to unlock 09.',
    ],
    terrain: [
      start(),
      pin('coilA', 0, 16, 0),
      block('bank', 0, 28, 5, 14, 12),
      block('left', -5, 40, 6.6, 7, 8),
      pin('center', 0, 40, 6.6, 1.48),
      block('right', 5, 40, 6.6, 7, 8),
      pin('pin1', 0, 49, 8),
      block('sync', 0, 60, 9.5, 15, 12),
      pin('coilB', 0, 69, 9.5),
      block('bus', 0, 81, 14.5, 12, 13),
      block('west', -9, 91.25, 14.75, 9, 7.5),
      block('stair1', -11, 97, 15, 8, 4),
      block('stair2', -13, 101, 15.25, 8, 4),
      block('west2', -13, 105, 15.5, 8, 4),
      block('stair3', -12, 109, 15.75, 8, 4),
      block('stair4', -10, 113, 16, 8, 4),
      block('west3', -8, 117.5, 16.25, 9, 5),
      block('merge', 0, 127, 18.5, 16, 13),
      pin('coilC', 0, 136.5, 18.5),
      block('peak', 0, 148, 23.5, 12, 11),
      pin('coilD', 0, 156.5, 23.5),
      block('sprint', 0, 169, 28.5, 12, 14),
      port(191, 29.8),
    ],
    lifts: (t) => [
      {
        ...block('shiftA', 3 + 3 * Math.sin((t / HZ) * 2), 94, 15.5, 6.2, 9),
        travel: { center: 3, range: 3 },
      },
      {
        ...block('shiftB', 3 - 3 * Math.sin((t / HZ) * 2), 105, 16.5, 6, 9),
        travel: { center: 3, range: 3 },
      },
      {
        ...block('shiftC', 3 + 3 * Math.sin((t / HZ) * 2), 116, 17.5, 6.2, 9),
        travel: { center: 3, range: 3 },
      },
    ],
    pads: ['coilA', 'coilB', 'coilC', 'coilD'],
    finish: 191,
    checkpoints: ['bank', 'sync', 'bus', 'merge', 'peak', 'sprint'],
    gates: [gate(0, 64, 9.5), gate(0, 173, 28.5, 3.2)],
    rings: [
      lane(0, 5, 0),
      lane(0, 11, 0),
      lane(0, 28, 5),
      lane(-5, 40, 6.6),
      lane(0, 40, 6.6),
      lane(5, 40, 6.6),
      lane(0, 49, 8),
      lane(0, 58, 9.5),
      lane(0, 81, 14.5),
      lane(-13, 104, 15.5),
      lane(0, 126, 18.5),
      lane(0, 148, 23.5),
    ],
    enemies: [
      dropout(-5, 29, 5, 1.2),
      dropout(5, 43.5, 6.6),
      collector(-2.5, 86, 14.5, 1.5),
      dropout(-9, 116, 16.25),
    ],
    locks: [
      { x: -10, z: 94, y: 14.75 },
      { x: -11, z: 111, y: 16 },
    ],
    beams: [{ x: 0, z: 164, y: 28.5, width: 11, phase: 45 }],
    blockers: [{ x: -13, z: 100, y: 15.25, range: 3 }],
    heat: [{ x: 0, z: 33, y: 5 }],
    powers: [power('salvo', 0, 24, 5), power('mega', -7.5, 89.5, 14.75), power('clone', 0, 152, 23.5)],
  },
}

// The squared sine eases both axes into the straight camera handoffs.
const arc = (u: number) => Math.sin(Math.PI * u) ** 2

const approaches: Record<Level, Course> = {
  ...layouts,
  // Cross the summit of the coil on the way from left to right.
  volta: withTunnel(
    layouts.volta,
    'bank',
    30,
    [
      ['left', '↖'],
      ['up', '↗'],
      ['right', '↘'],
      ['down', '↙'],
    ],
    (u) => ({
      x: 9 * arc(u) * Math.sin(2 * Math.PI * u),
      y: 16 * arc(u),
    }),
  ),
  // Two dives below the freight deck with a high pass between them.
  maxwell: withTunnel(
    layouts.maxwell,
    'sync',
    27,
    [
      ['right', '↘'],
      ['down', '↗'],
      ['left', '↙'],
      ['up', '↘'],
      ['right', '↗'],
    ],
    (u) => ({
      x: 8 * arc(u),
      y: 9 * arc(u) - 11 * arc(2 * u),
    }),
    'socket',
  ),
  // Route across the fabric after the stairways converge. Each switch has
  // a wide cardinal port and a faster diagonal port across the center.
  blackwell: withTunnel(
    layouts.blackwell,
    'merge',
    30,
    [
      ['left', '↗'],
      ['up', '↙'],
      ['right', '↖'],
      ['down', '↗'],
      ['left', '↘'],
    ],
    (u) => ({
      x: 12 * arc(u) * Math.sin(2 * Math.PI * u),
      y: -14 * arc(u) * Math.cos(2 * Math.PI * u),
    }),
    'switch',
  ),
  // Wind around the axis, opening out into a full corkscrew in the middle.
  turing: withTunnel(
    layouts.turing,
    'bank2',
    24,
    [
      ['down', '↗'],
      ['up', '↙'],
      ['right', '↖'],
      ['left', '↗'],
      ['↘', '↖'],
      ['↖', '↙'],
    ],
    (u) => ({
      x: -8 * arc(u) * Math.sin(3 * Math.PI * u),
      y: -12 * arc(u) * Math.cos(3 * Math.PI * u),
    }),
  ),
}

export const courses = Object.fromEntries(
  levels.map((level) => [level, extend(level, approaches[level])]),
) as Record<Level, ReturnType<typeof extend>>
