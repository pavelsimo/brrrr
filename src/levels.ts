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

export const levels = ['hopper', 'volta', 'ampere', 'blackwell'] as const
export type Level = (typeof levels)[number]
export type EnemySpec = Point & { kind: 'dropout' | 'collector'; range: number }
export type Power = Point & { kind: 'clock' | 'mega' }
export type Course = {
  name: string
  title: string
  tip: string
  color: number
  terrain: Surface[]
  rings: Point[]
  gates: typeof gates
  lifts: (tick: number) => Surface[]
  pads: string[]
  checkpoints: string[]
  finish: number
  enemies: EnemySpec[]
  powers: Power[]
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
const clock = (x: number, z: number, y: number): Power => ({ kind: 'clock', x, z, y: y + 1 })
const mega = (x: number, z: number, y: number): Power => ({ kind: 'mega', x, z, y: y + 1 })
const block = (id: string, x: number, z: number, y: number, w = 10, d = 9) => rect(id, x, z, y, w, d)
const gate = (x: number, z: number, y: number, width = 3.6) => ({ x, z, y, width })
const pin = (id: string, x: number, z: number, y: number, r = 3.4) => disc(id, x, z, y, r)
const lane = (x: number, z: number, y: number) => ({ x, z, y: y + 1 })
const start = () => block('runway', 0, 4, 0, 11, 18)
const port = (z: number, y: number) => block('port', 0, z - 2, y, 14, 16)

export const courses: Record<Level, Course> = {
  hopper: {
    name: 'Hopper',
    title: 'Switchyard',
    color: 0xff9744,
    tip: 'Ride the mint rail to 02 or jump up the pink pads to 06. Cross the roofs to 04. For the tunnel, release forward after the spring and ride the conveyor into the orange vent.',
    terrain: surfaces,
    rings,
    gates,
    lifts: (t) => [shuttleAt(t)],
    pads: [],
    finish: finishZ,
    checkpoints: ['04', 'sync', 'bank', 'merge'],
    enemies: [
      dropout(3.75, 19, 1.85, 1.6),
      collector(-7.6, 46, 13.79, 0.65),
      dropout(-11, 79, 15.6, 2.4),
      dropout(2.4, 86, 15.6, 1),
      collector(5, 111, 17.4, 0.8),
      dropout(-3.38, 139, 19.5, 2.5),
    ],
    powers: [clock(-0.1, 50, 13.79), mega(1.05, 109, 17.4)],
  },
  volta: {
    name: 'Volta',
    title: 'Coil gardens',
    color: 0x55faaf,
    tip: 'The copper coils launch you up. Keep moving forward through the air. Cut across the center pins or detour left to pick up Overclock.',
    terrain: [
      start(),
      block('bus', 0, 22, 1, 12, 12),
      block('fuse', 0, 37, 1, 10, 12),
      pin('coilA', 0, 46, 1),
      block('bank', 0, 58, 6, 14, 11),
      pin('pin1', 1, 69, 7),
      pin('pin2', -2, 78, 8),
      pin('pin3', 1, 87, 9),
      block('west', -9, 66, 6.6, 9, 10),
      block('west2', -12, 78, 7.8, 10, 10),
      block('west3', -8, 90, 8.5, 10, 10),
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
      lane(-9, 66, 6.6),
      lane(-12, 78, 7.8),
      lane(0, 101, 9),
    ],
    enemies: [
      dropout(0, 23, 1, 3.8),
      collector(0, 56, 6, 3),
      dropout(-9, 89, 8.5),
      dropout(0, 98, 9, 4),
      collector(0, 120, 14, 2),
      dropout(0, 139, 14),
    ],
    powers: [clock(0, 26, 1), clock(-9, 66, 6.6), mega(0, 103, 9)],
  },
  ampere: {
    name: 'Ampere',
    title: 'Memory channel',
    color: 0x5ad9ff,
    tip: 'The orange carriers slide between banks. Ride across the channel or jump between carriers. Take the right bypass for Megacore.',
    terrain: [
      start(),
      block('west', -5, 21, 1, 10, 10),
      block('east', 6, 21, 1, 9, 10),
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
    checkpoints: ['bank', 'sync', 'bus', 'merge'],
    lifts: (t) => [
      block('carrier', 3 + 6 * Math.sin((t / HZ) * 1.6), 46, 3, 8, 9),
      block('carrier2', -3 + 5 * Math.sin((t / HZ) * 1.9), 112, 6, 9, 9),
      block('carrier3', -3 - 5 * Math.sin((t / HZ) * 1.9), 123, 7, 9, 9),
    ],
    gates: [gate(5, 61, 4), gate(-2, 99, 5), gate(0, 153, 8, 4)],
    rings: [
      lane(0, 6, 0),
      lane(-5, 21, 1),
      lane(6, 21, 1),
      lane(0, 35, 2),
      lane(5, 58, 4),
      lane(3, 74, 4),
      lane(-3, 85, 4),
      lane(13, 74, 5),
      lane(8, 86, 5),
      lane(-2, 99, 5),
      lane(-5, 136, 8),
    ],
    enemies: [
      collector(-5, 20, 1),
      dropout(0, 34, 2, 4),
      dropout(7, 65, 4, 3),
      collector(9, 85, 5),
      dropout(0, 96, 5, 4),
      collector(-4, 135, 8, 3),
      dropout(0, 157, 8),
    ],
    powers: [mega(6, 21, 1), clock(5, 55, 4), mega(13, 74, 5), clock(-5, 140, 8)],
  },
  blackwell: {
    name: 'Blackwell',
    title: 'Gravity well',
    color: 0xe798ff,
    tip: 'Climb the violet terraces. Choose the moving center platforms or the long way around the towers. The last two coils lead to the summit.',
    terrain: [
      start(),
      pin('coilA', 0, 16, 0),
      block('bank', 0, 28, 5, 14, 12),
      block('left', -5, 40, 6.6, 7, 8),
      block('right', 5, 40, 6.6, 7, 8),
      pin('pin1', 0, 49, 8),
      block('sync', 0, 60, 9.5, 15, 12),
      pin('coilB', 0, 69, 9.5),
      block('bus', 0, 81, 14.5, 12, 13),
      block('west', -9, 92, 15.5, 9, 10),
      block('west2', -13, 104, 16.5, 9, 9),
      block('west3', -9, 116, 17.5, 9, 9),
      block('merge', 0, 127, 18.5, 16, 13),
      pin('coilC', 0, 136.5, 18.5),
      block('peak', 0, 148, 23.5, 12, 11),
      pin('coilD', 0, 156.5, 23.5),
      block('sprint', 0, 169, 28.5, 12, 14),
      port(191, 29.8),
    ],
    lifts: (t) => [
      block('shiftA', 3 + 3 * Math.sin((t / HZ) * 2), 94, 15.5, 7, 9),
      block('shiftB', 3 - 3 * Math.sin((t / HZ) * 2), 105, 16.5, 6, 9),
      block('shiftC', 3 + 3 * Math.sin((t / HZ) * 2), 116, 17.5, 7, 9),
    ],
    pads: ['coilA', 'coilB', 'coilC', 'coilD'],
    finish: 191,
    checkpoints: ['bank', 'sync', 'bus', 'merge', 'peak', 'sprint'],
    gates: [gate(0, 62, 9.5), gate(0, 82, 14.5), gate(0, 129, 18.5), gate(0, 169, 28.5, 3.2)],
    rings: [
      lane(0, 5, 0),
      lane(0, 11, 0),
      lane(0, 28, 5),
      lane(-5, 40, 6.6),
      lane(5, 40, 6.6),
      lane(0, 49, 8),
      lane(0, 58, 9.5),
      lane(0, 81, 14.5),
      lane(-13, 104, 16.5),
      lane(0, 126, 18.5),
      lane(0, 148, 23.5),
    ],
    enemies: [
      dropout(0, 10, 0, 3.6),
      collector(0, 28, 5, 3),
      dropout(5, 40, 6.6),
      dropout(0, 58, 9.5, 4),
      collector(0, 85, 14.5, 3),
      dropout(-9, 116, 17.5),
      dropout(0, 126, 18.5, 4),
      collector(0, 149, 23.5, 2),
      dropout(0, 171, 28.5, 4),
    ],
    powers: [mega(-5, 40, 6.6), clock(0, 65, 9.5), mega(-13, 104, 16.5), clock(0, 151, 23.5)],
  },
}
