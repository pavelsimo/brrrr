import type { Layout } from './acts.ts'
import { architecture } from './architecture.ts'
import { shape } from './contours.ts'
import { rect, upperDeck, type Point } from './course.ts'
import { pressStroke } from './city-machines.ts'

export function copperLoop(c: Layout, o: Point) {
  const { floor, at, coil, ring, guard } = architecture(c, o)
  // After the narrow trace, let go. Runners take the outside arc even
  // if the pilot chooses the direct line underneath the contacts.
  const loop = floor('busbar', 0, 92, 190, 20)
  shape(loop, [
    [0, 16],
    [0, 21],
    [-2, 18],
    [-3, 14],
    [1, 17],
    [2, 9],
    [0, 16],
    [0, 16],
  ])
  c.stations.push({ ...at(0, 100), kind: 'runners', deck: loop.id, end: o.z + 175, height: upperDeck + 6 })
  coil('terminal', 5, 108, 0.12, 3.8).launchRise = upperDeck
  const first = floor('cathode', 4, 121, 144, 10, upperDeck)
  first.overpass = true
  shape(first, [
    [0, 11],
    [1, 9],
    [-2, 8],
  ])
  const anodeHeight = upperDeck - 0.4
  const second = floor('anode', 0, 150, 170, 10, anodeHeight)
  second.overpass = true
  for (const [x, z] of [
    [5, 118],
    [4, 124],
    [4, 134],
    [2, 143],
    [0, 155],
    [0, 165],
  ])
    ring(x, z, upperDeck)
  for (const [x, z] of [
    [-2, 108],
    [-5, 116],
    [-7, 125],
    [-6, 134],
    [-2, 145],
    [2, 158],
    [1, 167],
    [0, 184],
  ])
    ring(x, z)
  guard('interrupt', -2, 134)
  // Meet the jump head-on. A swarm below the drop wakes up behind the runner.
  guard('miss', 0, 166, anodeHeight)
  return { length: 198, rise: 0 }
}

export function foundry(c: Layout, o: Point) {
  const { floor, at, ring } = architecture(c, o)
  // Charge down the feed belt, or ride either side die to flank the gun.
  // Never move the floor directly underneath a waiting pilot.
  const belt = floor('feedBelt', 0, 8, 38, 16)
  belt.mech = { kind: 'belt', x: 0, z: 3.2 }
  c.blockers.push({ ...at(0, 13), range: 0 })
  floor('dieBed', 0, 38, 66, 14)
  // A missed flank jump should meet the catch lip, even while the gate is closed.
  for (const side of [-1, 1]) floor('dieExit' + side, side * 10, 60, 66, 6)
  const wave = 'dieCast'
  c.syncs.push({ ...at(0, 64), id: wave, width: 26, depth: 30, captain: true, burst: 2 })
  for (const side of [-1, 1]) {
    const ram = rect('flankDie' + side, o.x + 10 * side, o.z + 49, o.y, 6, 22)
    c.moving.push((t) => ({ ...ram, y: o.y + 2.2 * pressStroke(t, side === 1 ? 0 : 3) }))
    ring(10 * side, 49, 2.2)
  }
  for (const z of [13, 20, 31, 41]) ring(-2, z)
  const line = floor('mould', 0, 66, 87, 20)
  c.stations.push({ ...at(0, 78), deck: line.id, kind: 'bridge', end: o.z + 115, span: 28, rise: 2, bend: 2 })
  // Without a bridge, run along the moving castings to the left.
  for (let i = 0; i < 3; i++) {
    const plate = rect('casting' + i, o.x - 8, o.z + 92 + i * 9, o.y, 8, 8)
    c.moving.push((t) => ({ ...plate, y: o.y + i * 0.75 + 0.55 * pressStroke(t, i) }))
    ring(-8, 92 + i * 9, i * 0.75)
  }
  floor('tempered', 0, 115, 137, 19, 2)
  c.heat.push(at(0, 125, 2))
  for (const z of [94, 105, 121, 130]) ring(2, z, Math.min(2, (z - 87) / 14))
  return { length: 145, rise: 2 }
}
