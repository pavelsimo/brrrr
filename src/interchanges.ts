import type { Layout } from './acts.ts'
import { beamStation } from './crew-powers.ts'
import { architecture } from './architecture.ts'
import { shape } from './contours.ts'
import { rect, upperDeck, type Point } from './course.ts'

export function concourse(c: Layout, o: Point) {
  const { at, floor, ring, guard } = architecture(c, o)
  // Both trains empty into the same open-air ticket hall.
  const ticket = floor('ticketHall', 0, 8, 66, 23)
  shape(ticket, [
    [0, 16],
    [1, 21],
    [0, 23],
    [0, 23],
    [0, 19],
  ])
  // Peel off the local belt before the queue splits at the turnstiles.
  c.blockers.push({ ...at(-1, 16), range: 0.75 })
  const wave = 'turnstiles'
  c.syncs.push({
    ...at(0, 62),
    width: 23,
    id: wave,
    captain: true,
    burst: 3,
  })
  for (const z of [18, 25, 32]) ring(3, z)
  const lip = floor('trackBed', -2, 66, 92, 16)
  c.checkpoints.push(lip.id)
  const box = floor('signalBox', -5, 122, 135, 8, 14)
  box.overpass = true
  const ringX = -4
  c.stations.push({
    ...at(-2, 83),
    kind: 'bridge',
    deck: lip.id,
    end: o.z + 122,
    span: 30,
    endX: o.x + ringX,
    rise: box.y - lip.y,
  })
  // Long enough for the speed burst from the fight. A slower player
  // can run to the edge of each sleeper before jumping.
  for (const [i, x, z] of [
    [0, -11, 99],
    [1, -7, 114],
  ]) {
    floor('sleeper' + i, x, z - 5.5, z + 5.5, 8, (i + 1) * 0.7)
    ring(x, z, (i + 1) * 0.7)
  }
  // Separate the two landings laterally. The sleepers feed the right
  // shoulder while the lift reaches the signal box on the left.
  for (const z of [125, 130, 134]) ring(ringX, z, box.y - o.y)
  const platform = floor('platformNine', 0, 122, 160, 20, 1.5)
  shape(
    platform,
    [
      [4.1, 10],
      [4.1, 10],
      [4.1, 10],
      [-1, 16],
      [0, 16],
      [0, 16],
    ],
    true,
  )
  ring(3, 128, 1.5)
  for (const z of [138, 152]) ring(-1, z, 1.5)
  guard('divergence', -1, 149, 1.5)
  return { length: 168, rise: 1.5 }
}

export function winchHouse(c: Layout, o: Point) {
  const { at, floor, coil, ring } = architecture(c, o)
  const base = floor('motorHall', 0, 8, 81, 20)
  shape(
    base,
    [
      [0, 16],
      [0, 22],
      [2, 21],
      [0, 20],
      [-1, 17],
    ],
    true,
  )
  // The motor wall seals the inner freight line. On the outside two consecutive
  // shoes climb above the wall to a suspended beam above the hall.
  const crown = upperDeck + 6
  coil('shunt', -5, 16, 0.12).launchRise = upperDeck
  const balcony = floor('truss', -6, 26, 36, 9, upperDeck)
  balcony.overpass = true
  coil('shuntHigh', -6, 39, upperDeck, 3.4).overpass = true
  const beam = floor('crownBeam', -5, 49, 77, 8, crown)
  beam.overpass = true
  shape(
    beam,
    [
      [0, 9],
      [3, 5],
      [6, 7],
    ],
    true,
  )
  for (const [x, z, y] of [
    [-5, 16, 5],
    [-6, 28, upperDeck],
    [-6, 43, upperDeck + 4],
    [-5, 54, crown],
    [-2, 62, crown],
    [1, 73, crown],
  ])
    ring(x, z, y)
  for (const z of [13, 21, 36, 47, 63, 75]) ring(3, z)

  c.stations.push(beamStation(c.syncs, at(3, 27), base.id, 'motorWall', at(2, 51), 22))
  // Keep the high route clear. The live half of the hall swaps sides
  // between the beam shot and the return spring.
  c.beams.push({ ...at(4, 58), width: 9, phase: 210 }, { ...at(-3, 69), width: 8, phase: 60 })

  // Up the switchback, or stay in the rafters and board the trolley.
  coil('returnSpring', 1, 84, 0.12, 4)
  floor('pitStep', -7, 84, 92, 7, 2)
  floor('pitLip', -12, 95, 103, 7, 4.1)
  const stop = floor('winding', 0, 94, 116, 17, 6.2)
  c.checkpoints.push(stop.id)
  ring(1, 90, 6.1)
  ring(0, 110, 6.2)
  const shuttle = rect('toolLift', o.x + 5, o.z + 89, o.y + crown, 10, 14)
  shuttle.overpass = true
  shuttle.travel = { center: shuttle.x, range: 2 }
  c.moving.push((t) => ({ ...shuttle, x: shuttle.x + 2 * Math.sin(t / 65) }))
  ring(5, 88, crown)
  // A solid rest after each pair of moving steps. Walking the outer shoe
  // skips the middle pair entirely and lands on the upper lip.
  for (let i = 0; i < 4; i++) {
    const x = [-2, 2, 4, 0][i],
      z = 122 + i * 12,
      h = 7.6 + i * 1.35
    const shoe = rect('counterweight' + i, o.x + x, o.z + z, o.y + h, 12, 10)
    c.moving.push((t) => ({ ...shoe, y: shoe.y + 0.65 * Math.sin(t / 61 - i * 1.5) }))
    ring(x, z, h)
  }
  coil('freightHook', -11.5, 120, 6.2, 3.4)
  floor('inspection', -10, 131, 158, 7, 12.2)
  ring(-9, 138, 12.2)
  ring(-8, 150, 12.2)
  const refuge = floor('gauge', 0, 164, 180, 17, 12.3)
  c.checkpoints.push(refuge.id)
  const room = floor('headstock', 0, 180, 218, 23, 12.3)
  shape(
    room,
    [
      [0, 17],
      [0, 23],
      [0, 23],
      [0, 23],
    ],
    true,
  )

  floor('serviceBalcony', -12, 169, 180, 7, 13.7)
  ring(-12, 176, 13.7)
  for (const z of [170, 181, 190]) ring(2, z, 12.3)

  const wave = 'headstock'
  c.syncs.push({ ...at(0, 214, 12.3), id: wave, width: 23, captain: true, burst: 1.8 })
  floor('operator', 14, 204, 212, 5, 14)
  // Leave through the high window before boarding the crane.
  coil('cupola', 0, 222, 12.4, 4.5)
  for (const side of [-1, 1]) {
    floor('stepOut' + side, side * 7, 219, 226, 6, 14.4)
    floor('stepUp' + side, side * 7, 227, 232, 6, 16.3)
  }
  floor('belvedere', 0, 232, 256, 17, 18.3)
  ring(0, 233, 18.3)
  ring(0, 248, 18.3)
  return { length: 264, rise: 18.3 }
}
