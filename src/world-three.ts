import type { Layout } from './acts.ts'
import { beamStation } from './crew-powers.ts'
import { architecture } from './architecture.ts'
import { shape } from './contours.ts'
import { rect, upperDeck, type Point } from './course.ts'
import { foldWidth } from './crossings.ts'
import { chute, section } from './slides.ts'

export function irisWing(c: Layout, o: Point) {
  const { at, floor, coil, ring, guard } = architecture(c, o)
  // Follow the moving slit on the left or build the missing right wing.
  // Even the fully extended leaves leave room for every tile.
  const lip = floor('irisLip', 0, 8, 38, 21)
  c.checkpoints.push(lip.id)
  c.stations.push({
    ...at(2, 28),
    kind: 'bridge',
    deck: lip.id,
    end: o.z + 72,
    span: 34,
    bend: 3,
    rise: 2.1,
  })
  ring(2, 14)
  ring(2, 21)
  for (let i = 0; i < 2; i++) {
    const z = 46 + 18 * i
    const leaf = rect('irisLeaf' + i, o.x - 8, o.z + z, o.y + 0.7 * (i + 1), 12, 16)
    leaf.full = { w: 12, d: 16 }
    c.moving.push((t) => ({ ...leaf, w: foldWidth(t, i * Math.PI) }))
    ring(-8, z, leaf.y - o.y)
  }
  for (const [x, z, y] of [
    [4, 46, 0.3],
    [5, 55, 1],
    [4, 64, 1.8],
  ])
    ring(x, z, y)
  const lock = floor('irisLock', 0, 72, 94, 22, 2.1)
  shape(
    lock,
    [
      [0, 22],
      [0, 22],
      [0, 18],
    ],
    true,
  )
  guard('conflict', 2, 84, 2.1, { span: 1 })
  ring(-5, 80, 2.1)
  ring(5, 89, 2.1)

  // A missed high mask drops the player onto a stable combat floor.
  coil('irisSpring', 6, 95, 2.1, 4).launchRise = upperDeck
  floor('irisHinge', -3, 94, 104, 10, 2.1)
  const hall = floor('irisHall', 0, 104, 148, 18, 2.1)
  shape(
    hall,
    [
      [-2, 14],
      [0, 18],
      [0, 18],
      [0, 16],
    ],
    true,
  )
  c.checkpoints.push(hall.id)
  const prism = floor('irisMask', 5, 109, 122, 5.4, 2.1 + upperDeck)
  prism.overpass = true
  prism.mech = { kind: 'mask', when: 'gather' }
  const sill = floor('irisSill', -1, 124, 139, 9, 2.1 + upperDeck)
  sill.overpass = true
  for (const [x, z] of [
    [5, 111],
    [5, 118],
    [1, 125],
    [-1, 132],
  ])
    ring(x, z, 2.1 + upperDeck)
  for (const z of [99, 109, 119, 135]) ring(-3, z, 2.1)
  guard('scoreboard', 5, 132, 2.1)
  return { length: 156, rise: 2.1 }
}

export function gravityWell(c: Layout, o: Point) {
  const { at, floor, coil, ring, guard } = architecture(c, o)
  // Keep the first dock selection clear. These landmarks follow the
  // Orbit tunnel insertion and the end of the opening climb.
  const deck = (id: string) => c.terrain.find((s) => s.id === id)!
  const west = deck('west3')
  c.enemies.push({ kind: 'dropout', x: west.x - 2.6, y: west.y, z: west.z, range: 0.9 })
  const arc = deck('outerArc')
  c.enemies.push({ kind: 'collector', x: arc.x + 6, y: arc.y, z: arc.z, range: 0.6 })
  const violet = deck('violet')
  c.foes.push({ kind: 'divergence', x: violet.x, y: violet.y, z: violet.z, span: 1 })

  const mouth = floor('wellMouth', 0, 8, 22, 19)
  c.stations.push({
    ...at(0, 14),
    kind: 'runners',
    deck: mouth.id,
    end: o.z + 142,
    height: upperDeck + 6,
    ahead: 19,
  })
  coil('escapeVelocity', -6, 23, 0, 4).launchRise = upperDeck
  floor('wellLip', 3, 22, 32, 10)
  ring(-6, 24, 3.5)
  ring(-6, 30, 6)
  // The roof cuts across the pilot's line twice. Take the twisting rail,
  // or steer straight through its shadow and climb out on the opposite bank.
  const array = floor('orbitalArray', 3, 36, 66, 27, upperDeck)
  array.overpass = true
  shape(array, [
    [-9, 10],
    [-8, 8],
    [-4, 6],
    [0, 6],
    [0, 10],
  ])
  const returnDeck = floor('retrograde', -2, 118, 150, 12, upperDeck)
  returnDeck.overpass = true
  c.railLinks.push([array.id, returnDeck.id, 9])
  for (const [x, z] of [
    [-6, 37],
    [-5, 43],
    [-1, 49],
    [3, 58],
    [-2, 124],
    [-2, 133],
    [-2, 142],
  ])
    ring(x, z, upperDeck)

  const dive = chute('gravityDive', o.x + 2, o.x, o.z + 32, o.z + 84, o.y, 13, 5)
  dive.drop = 12
  dive.bank = 3.8
  const whip = chute('gravityWhip', o.x, o.x, o.z + 106, o.z + 158, o.y - 12, 14, -6)
  whip.drop = -12
  whip.bank = -4
  c.slides.push(dive, whip)
  // Block the straight chord across each bank, leaving room along the rim.
  c.blockers.push({ ...at(0, 59), range: 0 }, { ...at(-3.35, 153), range: 0 })
  // Cut back from the right wall before the trough flattens out.
  // The return patrol covers the inside shortcut over the bank.
  for (const [slide, distance, offset] of [
    [dive, 43, 3.55],
    [whip, 33, 4.5],
  ] as const) {
    const row = section(slide, slide.z + distance)
    c.enemies.push({
      kind: 'dropout',
      x: row.x + offset,
      y: row.y,
      z: row.z,
      range: slide === dive ? 0.35 : 0.6,
    })
  }
  for (const ramp of [dive, whip]) {
    for (let z = ramp.z + 3; z < ramp.end; z += 7) {
      const row = section(ramp, z)
      ring(row.x - o.x, z - o.z, row.y - o.y)
    }
  }
  const well = floor('periapsis', 0, 84, 106, 17, -12)
  c.checkpoints.push(well.id)
  ring(-4, 89, -12)
  ring(4, 101, -12)
  guard('conflict', 0, 101, -12, { span: 1 })
  return { length: 166, rise: 0 }
}

export function prismLock(c: Layout, o: Point) {
  const { at, floor, coil, ring, guard } = architecture(c, o)
  // Two reflections trade sides. The lower one stays solid under the
  // high cut so a missed jump is a route change.
  // Send runners across both reflections before choosing a side.
  c.stations.push({ ...at(0, -1), kind: 'runners', deck: 'sector0', end: o.z + 64, height: upperDeck + 6 })
  floor('prismLip', 0, 8, 18, 18)
  guard('conflict', 0, 14, 0, { span: 0.75 })
  coil('prismSpring', -5, 19, 0, 4).launchRise = upperDeck
  const low = floor('prismLow', 0, 18, 64, 22)
  shape(
    low,
    [
      [4, 10],
      [5, 11],
      [0, 16],
      [-5, 11],
      [-4, 12],
    ],
    true,
  )
  c.enemies.push({ ...at(4, 31), kind: 'collector', range: 2 })
  const high = floor('prismHigh', 0, 33, 49, 21, upperDeck)
  shape(
    high,
    [
      [-5, 9],
      [-4, 6],
      [1, 5],
    ],
    true,
  )
  high.overpass = true
  const tip = floor('prismTip', 6, 52, 63, 7, upperDeck)
  tip.overpass = true
  for (const [x, z] of [
    [-5, 35],
    [-3, 40],
    [1, 47],
    [6, 55],
    [6, 61],
  ])
    ring(x, z, upperDeck)
  for (const [x, z] of [
    [5, 22],
    [4, 34],
    [0, 42],
    [-4, 55],
  ])
    ring(x, z)
  guard('interrupt', -3, 56)
  const lip = floor('prismSocket', 0, 64, 94, 20)
  c.checkpoints.push(lip.id)
  ring(2, 72)
  c.stations.push(beamStation(c.syncs, at(0, 86), lip.id, 'prismWall', at(0, 103), 30))

  // Breaking the wall reveals the two gun decks. The volley starts on entry.
  const wave = 'prismLock'
  const court = floor('prismCourt', 0, 94, 113, 30)
  shape(
    court,
    [
      [0, 20],
      [0, 30],
      [0, 30],
    ],
    true,
  )
  floor('prismFocus', 0, 113, 127, 16)
  floor('prismSeal', 0, 127, 138, 30)
  for (const side of [-1, 1]) {
    const x = side * 11.5
    floor('facet' + side, x, 113, 127, 7, 1.7)
    ring(x, 115, 1.7)
    ring(side * 6, 117)
    ring(side * 5, 130)
    guard('scoreboard', side * 10, 123, 1.7, { wave, sentry: true })
  }
  c.syncs.push({ ...at(0, 134), id: wave, width: 30, depth: 30, burst: 2.5 })
  const fan = floor('prismFan', 0, 138, 159, 20)
  shape(
    fan,
    [
      [0, 18],
      [0, 21],
      [0, 16],
    ],
    true,
  )
  for (const z of [141, 147, 153]) ring(0, z)
  return { length: 167, rise: 0 }
}
