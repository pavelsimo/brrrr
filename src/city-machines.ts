import { shape } from './contours.ts'
import { disc, rect, HZ, type Point, type Surface } from './course.ts'
import type { Layout } from './acts.ts'
import type { Game } from './sim.ts'

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

// Inside the station, cut away the overhead train as one piece when
// the pilot commits to the local belt. The dial and track go with it.
export function expressVisible(origin: Point, p: Point) {
  const z = p.z - origin.z
  return z > -130 && z < 93 && (z < 8 || p.y >= origin.y - 2.8)
}

// The two cars follow the same pair of rails, eighteen metres apart.
// The timetable starts with the passenger, including on a retry.
export const trainX = (z: number) => -7.7 * smooth((z - 14) / 17) * (1 - smooth((z - 39) / 17))
export const trainTravel = (age: number) => Math.min(34, Math.max(0, (age * 6.75) / HZ))

// Both rows of dies stamp in sequence. A whole row stays level for 0.9s.
// The recessed plate is a real floor and rises with a waiting player.
export const plateDepth = 5.6
export const latchOffset = (bank: number) => (bank ? 3.9 : -3.9)
export const latchRadius = 1.64
export const latchLead = 0.67
export function pressLock(tick: number, start?: number) {
  if (start === undefined) return 0
  const age = tick - start
  return smooth(age / 24) * (1 - smooth((age - 210) / 42))
}
export function pressStroke(tick: number, index: number, machines?: CityMachines) {
  const delay = (index % 4) * 15 + Math.floor(index / 4) * 171
  const age = (((tick - delay) % 310) + 310) % 310
  const stroke = smooth(age / 34) * (1 - smooth((age - 187) / 48))
  return Math.max(stroke, pressLock(tick, machines?.locks[index >> 2]))
}

export const isFlower = (id: string) => id.startsWith('bloom')
export const flowerRow = (id: string) => Number(id[5])
export const flowerRadius = 4.65
export function bloomPhase(m: CityMachines | undefined, row: number, tick: number) {
  if (!row) return 1
  const start = m?.buds[row]?.tick
  return start === undefined ? 0 : smooth((tick - start - 34) / 42)
}

// The first manual plays freely. The second rises out of its case in
// three strokes, set off by the last drum. Its rhythm follows this run.
export function keyHeight(i: number, tick: number, strike?: number) {
  const step = i % 3
  if (i < 3) return 2 + step * 1.25 + 0.85 * Math.sin((tick / HZ) * 2.7 - i * 1.25)
  const t = strike === undefined ? 0 : Math.max(0, tick - strike - 34 - step * 67)
  const lift = smooth(t / 68)
  return 6.8 + step * 1.25 + lift * (3.2 + 0.49 * Math.cos((t - 68) / 42))
}

// Only an inward-facing, lit shoe gives a two-floor leap. Keeping the
// middle of the piston free leaves the usual one-storey jump available.
export const towerPistons = [3, 6, 9] as const
export const shoeSide = (i: number) => (i === 6 ? 1 : -1)
export const shoeOffset = (i: number) => 3.4 * shoeSide(i)
export const shoeReady = (s: Surface, base: number) => s.y >= base + 3.84
export function onShoe(s: Surface, p: Point, i: number) {
  const across = (p.x - s.x) * shoeSide(i)
  return across > 1.85 && across < 5.5 && p.z >= s.z + 0.4 && p.z < s.z + 5.1
}

export type CityAct = 'train' | 'garden' | 'press' | 'reflections' | 'cadence'

export function stageCity(kind: CityAct, c: Layout, o: Point, tag: string) {
  function road(id: string, dx: number, from: number, to: number, w: number, dy = 0) {
    const s = rect(id, o.x + dx, o.z + (from + to) / 2, o.y + dy, w, to - from)
    c.terrain.push(s)
    return s
  }
  const ring = (x: number, z: number, y = 0) => c.rings.push({ x: o.x + x, y: o.y + y + 1, z: o.z + z })
  switch (kind) {
    case 'train': {
      // The local is a continuous moving walkway one level down. A
      // missed connection costs a few rings, never the whole crossing.
      const local = road('localLine', 0, 8, 76, 26, -14)
      local.mech = { kind: 'belt', x: 0, z: 3.6 }
      for (const front of [false, true]) {
        c.moving.push((tick, _, machines) => {
          const depart = machines?.depart
          const z = (front ? 34 : 16) + trainTravel(depart === undefined ? 0 : tick - depart)
          return {
            ...rect(front ? 'expressFront' : 'expressRear', o.x + trainX(z), o.z + z, o.y, 10, 16),
            overpass: true,
          }
        })
      }
      const clock = disc('stationClock', o.x + 9.05, o.z + 35.5, o.y + 1.1, 8.6)
      clock.overpass = true
      c.moving.push(() => clock)
      for (const [x, z] of [
        [1.8, 19],
        [4.5, 29],
        [7, 35.5],
        [5.5, 42],
        [1, 48],
      ]) {
        ring(x, z, z === 19 ? 0 : z === 48 ? 3.1 : 1.1)
      }
      for (const z of [54, 63, 72]) ring(0, z, -14)
      return { length: 84, rise: -14 }
    }
    case 'garden': {
      // A wide, continuous understory catches the descending arcs. The
      // first coil overlaps the central line, with a walk-off on the left.
      const walk = road('understory', 0, 8, 158, 23, -5)
      shape(walk, [
        [-2.5, 15],
        [-2.4, 17],
        [0, 22],
        [1, 18],
        [0, 20],
        [0, 22],
        [0, 15],
      ])
      for (const [x, z] of [
        [-3, 16],
        [-5, 26],
        [-4, 36],
        [0, 45],
        [5, 55],
        [5, 65],
        [0, 78],
      ])
        ring(x, z, -5)
      for (const [row, xs] of [
        [1.5],
        [-5.2, 5.2],
        [0],
        [-5.2, 5.2],
        [0],
        [-5.2, 5.2],
        [0],
        [-5.2, 5.2],
      ].entries()) {
        for (const dx of xs) {
          const id = 'bloom' + row + (xs.length < 2 ? '' : dx < 0 ? 'L' : 'R')
          const z = 12 + 16.25 * row
          const y = row * 1.3
          c.pads.push(id)
          c.moving.push((tick, _, machines) => {
            const open = bloomPhase(machines, row, tick)
            const radius = row ? Math.max(0.01, flowerRadius * open) : 4
            // Until charged there is no playable disc above the lower path.
            const drop = open ? 1.2 * (1 - open) : 28
            return disc(id, o.x + dx, o.z + z, o.y + y - drop, radius)
          })
          if (row) ring(dx, z, y)
        }
      }
      ring(1.5, 10)
      c.stations.push({
        deck: 'join2',
        kind: 'runners',
        x: o.x + 1.5,
        y: o.y,
        z: o.z + 2,
        end: o.z + 153,
        height: 23,
        ahead: 20,
      })
      for (const z of [85, 94, 103, 112, 121, 130, 139, 148]) ring(4 * Math.sin(z / 14), z, -5)
      const shelf = road('seedPod', -10, 131, 153, 7.5, 15.5)
      shelf.overpass = true
      ring(-10, 140, 15.5)
      ring(-10, 149, 15.5)
      // Land the last bloom before the ambush. A fall from the canopy
      // now feeds the same checkpoint and battle as a perfect crossing.
      const landing = road('gardenLanding', 0, 158, 174, 18, -5)
      c.checkpoints.push(landing.id)
      road('rootCourt', 0, 174, 210, 23, -5)
      const wave = 'roots'
      c.syncs.push({
        id: wave,
        x: o.x,
        y: o.y - 5,
        z: o.z + 206,
        width: 21,
        captain: true,
        burst: 3.5,
      })
      c.enemies.push({ kind: 'collector', x: o.x - 3, z: o.z + 128, y: o.y - 5, range: 1.2 })
      return { length: 218, rise: -5 }
    }
    case 'press': {
      for (let bank = 0; bank < 2; bank++) {
        const start = 8 + bank * (4 * plateDepth + 15)
        for (let i = 0; i < 4; i++) {
          const n = bank * 4 + i
          const z = start + (i + 0.5) * plateDepth
          const x = (bank ? -1 : 1) * (i - 1.5) * 0.84
          c.moving.push((tick, _, machines) =>
            rect(
              'stamp' + n,
              o.x + x,
              o.z + z,
              o.y - 1.8 * (1 - pressStroke(tick, n, machines)),
              11.6,
              plateDepth,
            ),
          )
          if (i % 2) ring(x, z)
        }
      }
      const rest = road('anvilRest', 0, 8 + 4 * plateDepth, 23 + 4 * plateDepth, 15)
      c.checkpoints.push(rest.id)
      ring(0, 15.5 + 4 * plateDepth)
      return { length: 31 + 8 * plateDepth, rise: 0 }
    }
    case 'cadence': {
      // Play a glissando by running. A strict 0.23 m step stays inside
      // walk-up tolerance so every note can be played without a jump.
      for (const [i, x] of [0, 2.5, 5, 2.5, -1, -4.5, -2, 0].entries()) {
        const z = 8 + i * 7.5
        const rise = 0.23 * (i + 1)
        road('cadence' + i, x, z, z + 7.5, 12, rise)
        ring(x, z + 3.75, rise)
        // The two accents alternate. Run through green to play the note
        // or skip over a red one without breaking stride.
        if (i === 3 || i === 6)
          c.beams.push({ x: o.x + x, y: o.y + rise, z: o.z + z + 3.75, width: 9, phase: i === 3 ? 0 : 150 })
      }
      return { length: 76, rise: 1.84 }
    }
    case 'reflections': {
      // Each reflection has a rail on the upper side and a pair of roof
      // transfers below. The entire building reverses after the first cut.
      for (let i = 0; i < 2; i++) {
        const z = 76 * i
        const h = 4 * i
        const hand = i ? 1 : -1
        for (const side of [-1, 1]) {
          const high = hand === side
          const id = tag + (i * 3 + Number(side > 0))
          const x = side * 7.5
          const y = h + (high ? 6.5 : 3.4)
          const dock = road(id, x, z + 19, z + 33, 11.2, y)
          shape(
            dock,
            [
              [0, 8],
              [0, 11.2],
              [0, 11.2],
              [0, 8],
            ],
            true,
          )
          ring(x, z + 26, y)
          const exit = road((high ? 'mirrorRail' : 'mirrorRoof') + i, side * 6, z + 53, z + 68, 11.8, h + 4)
          if (high) {
            c.railLinks.push([id, exit.id, side * 6.5])
          } else {
            const cheek = road('mirrorStep' + i, side * 8.5, z + 37, z + 49, 10.8, h + 3.7)
            shape(
              cheek,
              [
                [0, 9.4],
                [side * 0.6, 11],
                [0, 9.4],
              ],
              true,
            )
            // Change course from the rail in midair to raise the two
            // bridge leaves. Launch here directly and the gaps stay open.
            for (const [j, offset] of [35, 51].entries()) {
              const height = dock.y + 0.15 + j * 0.3
              c.moving.push((tick, _, machines) => {
                const start = machines?.hands[id]
                const lift = start === undefined ? 0 : smooth((tick - start - j * 24) / 42)
                return rect(
                  'mirrorHand' + (i * 2 + j),
                  dock.x,
                  o.z + z + offset,
                  height - 12 * (1 - lift),
                  6.4,
                  4,
                )
              })
            }
            ring(side * 8.5, z + 43, h + 3.7)
            ring(side * 6, z + 58, h + 4)
            ring(side * 4.5, z + 64, h + 4)
          }
        }
        if (!i) c.checkpoints.push(road(tag + '2', 0, 68, 84, 18, 4).id)
      }
      return { length: 152, rise: 8 }
    }
  }
}

// Only event times are mutable. A game, ghost and trained teammate can
// share one course without changing one another's platforms or forecasts.
export class CityMachines {
  depart?: number
  clock?: number
  caught?: number
  locks: number[] = []
  drums: number[] = []
  buds: { from: string; tick: number }[] = []
  hands: Record<string, number> = {}
  played = 0
  vault = -1
  // Cross the two outside latches on foot. Each bank pays once until a
  // retry, and a running press can never lower a plate to reach its lock.
  latch(g: Game, s: Surface) {
    const bank = s.id === 'stamp0' ? 0 : 1
    if (this.locks[bank] !== undefined) return false
    if (Math.hypot(g.p.x - s.x - latchOffset(bank), g.p.z - s.z - latchLead) > latchRadius) return false
    this.locks[bank] = g.tick
    g.emit('pressLock', bank)
    g.wake(3)
    return true
  }
  strike(g: Game, id: string) {
    if (g.level === 'hopper') {
      if (id === 'expressRear' && this.depart === undefined) {
        this.depart = g.tick
        return true
      }
      if (id === 'stationClock') this.clock = g.tick
      if (
        id === 'expressFront' &&
        this.depart !== undefined &&
        this.clock !== undefined &&
        this.caught === undefined
      ) {
        this.caught = g.tick
        g.slingUntil = g.tick + 1.5 * HZ
        g.emit('express')
        g.wake(4)
      }
    }
    if (g.level === 'volta' && isFlower(id)) {
      const row = flowerRow(id)
      this.buds[row + 1] = { from: id, tick: g.tick }
      return true
    }
    if (g.level === 'fermi') {
      if (id === 'pinA' || id === 'pinB' || (id === 'chord' && this.drums[1] === undefined)) {
        const drum = id === 'pinA' ? 0 : 1
        this.drums[drum] = g.tick
        g.emit('drum', drum ? 195 : 116)
        return true
      }
      if (id.startsWith('cadence')) {
        const key = Number(id.slice(-1))
        if (!(this.played & (1 << key))) {
          this.played |= 1 << key
          g.emit('note', key)
        }
      }
    }
    return false
  }
}
