import type { Layout } from './acts.ts'
import { architecture } from './architecture.ts'
import { shape } from './contours.ts'
import { HZ, rect, upperDeck, type Point } from './course.ts'
import { chute, section } from './slides.ts'

export function glacier(c: Layout, o: Point) {
  const { at, floor, ring, coil, guard } = architecture(c, o)
  // Flat seams between successive turns keep the entire valley carveable.
  function bank(
    id: string,
    start: number,
    end: number,
    x: number,
    to: number,
    h: number,
    bend: number,
    width: number,
  ) {
    const s = chute(id, o.x + x, o.x + to, o.z + start, o.z + end, o.y + h, width, bend)
    s.bank = Math.sign(bend) * 4.1
    c.slides.push(s)
    for (let z = s.z + 6; z < s.end - 2; z += 9) {
      const p = section(s, z)
      c.rings.push({ x: p.x, z, y: p.y + 1 })
    }
  }
  bank('slideCirque', 8, 72, 0, 3, 0, -8, 10)
  const lip = floor('neve', 2, 72, 108, 19, -5)
  c.checkpoints.push(lip.id)
  c.stations.push({ ...at(3, 96, -5), deck: lip.id, kind: 'runners', end: o.z + 177, height: upperDeck + 6 })
  guard('conflict', 7.5, 85, -5, { span: 1 })
  ring(1, 80, -5)
  ring(2, 89, -5)
  // Launch on the left. The suspended cornice cuts across the turn
  // twice, shedding a full bank of height onto the next runout.
  coil('iceVault', -3, 101, -4.88).launchRise = upperDeck
  ring(-3, 106, 9)
  const ice = upperDeck - 5
  const rim = floor('cornice', -2, 114, 140, 14, ice)
  rim.overpass = true
  shape(rim, [
    [0, 14],
    [3, 11],
    [7, 7],
  ])
  const tooth = floor('serac', 9, 143, 161, 7, ice - 1.3)
  tooth.overpass = true
  const lip2 = floor('iceFin', 5, 164, 174, 7, ice - 3.5)
  lip2.overpass = true
  for (const [x, z, h] of [
    [-2, 116, ice],
    [0, 125, ice],
    [4, 136, ice],
    [9, 146, ice - 1.3],
    [9, 159, ice - 1.3],
    [5, 168, ice - 3.5],
  ])
    ring(x, z, h)
  bank('slideCrevasse', 108, 176, 3, 0, -5, 9, 11)
  // Pull the line tight over the crystal and slip past the Collector
  // on the inside. A rider on the shelf passes overhead.
  const apex = section(c.slides.at(-1)!, o.z + 141)
  c.enemies.push({ kind: 'collector', x: apex.x - 2.2, y: apex.y, z: apex.z, range: 0.35 })
  const basin = floor('iceBasin', 0, 176, 194, 20, -10)
  c.checkpoints.push(basin.id)
  ring(1, 186, -10)
  bank('slideScour', 194, 242, 0, 0, -10, -5.5, 10)
  return { length: 250, rise: -15 }
}

export function skyline(c: Layout, o: Point) {
  const { at, floor, ring, guard } = architecture(c, o)
  // Walk off the right wheel of the rail catch into the station.
  // Take the first turn left in the air to follow the rooftops.
  const inbound = floor('skyLocal', 0, 8, 24, 16)
  const outbound = floor('skyTerminal', -3, 91, 117, 13, 15)
  outbound.overpass = true
  c.railLinks.push([inbound.id, outbound.id, -5])
  for (const [i, x, z, h] of [
    [0, -11, 53, 11],
    [1, -10, 70, 13],
    [2, -9, 86, 14.5],
  ]) {
    const sign = floor('marquee' + i, x, z - 6, z + 5, 7, h)
    sign.overpass = true
    for (const d of [-3, 3]) ring(x, z + d, h)
  }
  ring(5, 20)
  const low = floor('underground', 2, 24, 104, 24, -11)
  shape(low, [
    [0, 20],
    [0, 24],
    [-1, 25],
    [-3, 24],
    [0, 21],
  ])
  for (const z of [34, 52, 61, 72, 83, 98]) ring(4, z, -11)
  guard('interrupt', 5, 72, -11)
  guard('scoreboard', 2, 92, -11)
  // The passing cars cross over the patrol concourse. Ride across
  // their roofs or take the sloping express rail up from below.
  const subway = floor('returnLine', 2, 104, 123, 20, -11)
  c.checkpoints.push(subway.id)
  const junction = floor('centralJunction', 0, 172, 218, 20, 0)
  // Both the roof run and the rail feed the same firing line.
  c.stations.push({ ...at(0, 187), kind: 'beam', deck: junction.id, end: o.z + 217 })
  c.syncs.push({ ...at(0, 214), id: 'metroShutter', destructible: true, width: 20, depth: 38 })
  c.railLinks.push([subway.id, junction.id, 5])
  for (let i = 0; i < 3; i++) {
    const x = [-4, 2, -3][i],
      z = 126 + i * 17
    const car = rect('metroRoof' + i, o.x + x, o.z + z, o.y + 17 + 1.85 * i, 14.4, 14)
    car.overpass = true
    car.travel = { center: car.x, range: 2 }
    c.moving.push((t) => ({ ...car, x: car.x + 2 * Math.sin(t / 65 - i * 1.6) }))
    ring(x, z, car.y - o.y)
  }
  for (const z of [101, 110]) ring(-3, z, 15)
  ring(2, 114, -11)
  for (const z of [178, 189, 199, 209]) ring(0, z)
  return { length: 226, rise: 0 }
}

export function rhythm(c: Layout, o: Point) {
  const { at, floor, ring, coil, guard } = architecture(c, o)
  const lead = floor('pickupBar', 0, 8, 36, 18)
  c.stations.push({ ...at(0, 17), kind: 'runners', deck: lead.id, end: o.z + 139, height: upperDeck + 6 })
  // Two voices above the sustained bass. Left and right keys answer
  // each other. A missed beat sends the crew down to the bass line.
  coil('upbeat', 4.8, 28, 0.12).launchRise = upperDeck
  ring(4.8, 34, 16)
  const bass = floor('pedalTone', 0, 36, 124, 23)
  shape(
    bass,
    [
      [0, 18],
      [0, 21],
      [-2, 19],
      [0, 22],
      [0, 20],
    ],
    true,
  )
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? -3.2 : 3.2,
      z = 49 + 13 * i
    const key = floor('manual' + i, x, i === 0 ? 41 : z - 5, z + 6, 10, upperDeck)
    key.overpass = true
    if (i === 1 || i === 4) key.mech = { kind: 'cache', drum: i === 1 ? 165 : 220 }
    ring(x, z - 2, upperDeck)
    ring(x, z + 3, upperDeck)
    ring(-x * 2, z)
    ring(-x * 2, z + 5)
  }
  guard('divergence', 0, 62, 0, { span: 2.5 })
  c.enemies.push({ ...at(-4, 93), kind: 'dropout', range: 2 })
  const rest = floor('halfRest', 0, 124, 148, 20)
  c.checkpoints.push(rest.id)
  ring(0, 135)
  // A pair of short-lived drums on the outside of a rising pair of
  // pedals. The wide landing backs the entire Sync room.
  for (let i = 0; i < 2; i++) {
    const z = 152 + 12 * i,
      h = 1.6 * (i + 1)
    floor('pedal' + i, -5, z - 3, z + 5, 10, h)
    const drum = floor('rimshot' + i, 6, z - 3, z + 5, 9, h)
    drum.mech = { kind: 'cache', drum: 130 + i * 65 }
    for (const x of [-5, 6]) ring(x, z, h)
  }
  const stand = floor('rostrum', 0, 172, 194, 18, 4.5)
  c.checkpoints.push(stand.id)
  ring(0, 179, 4.5)
  floor('orchestra', 0, 194, 232, 21, 4.5)
  const wave = 'fermata'
  c.syncs.push({ ...at(0, 228, 4.5), width: 34, duration: 7 * HZ, id: wave, burst: 2.4 })
  // Sprint up either gallery to face the horn or stay centre to
  // parry it. Cross the tether in the gap between incoming packets.
  for (const side of [-1, 1]) {
    // Four shallow risers let a charging player climb without a jump.
    for (let i = 0; i < 3; i++) {
      floor('aisle' + side + 'x' + i, (11.1 + i * 1.2) * side, 194, 232, 1.2, 4.5 + (i + 1) * 0.28)
    }
    floor('choir' + side, 15.3 * side, 194, 232, 2.4, 5.62)
    ring(14.5 * side, 205, 5.62)
  }
  guard('scoreboard', 14.5, 218, 5.62, { wave })
  guard('divergence', -2, 213, 4.5, { wave, span: 2.2 })
  guard('interrupt', -6, 222, 4.5, { wave })
  const exit = floor('downbeat', 0, 232, 258, 33, 4.5)
  shape(
    exit,
    [
      [0, 33],
      [1, 21],
      [0, 16],
    ],
    true,
  )
  for (const z of [235, 244, 253]) ring(0, z, 4.5)
  return { length: 266, rise: 4.5 }
}

export function quay(c: Layout, o: Point) {
  const { at, floor, coil, ring, guard } = architecture(c, o)
  const quay = floor('dryDock', 0, 8, 58, 22)
  // Keep the entire hoist line above the sightline from the tile socket.
  // Launch earlier so even a fast approach clears the first pallet's lip.
  const freight = 24
  coil('cargoHook', -5, 12, 0.12, 2.8).launchRise = freight
  ring(-5, 17, freight * 0.6)
  // The crane dangles a procession of loads across the cut. Follow
  // them all the way, or drop mid-transfer onto the bridge socket.
  for (let i = 0; i < 3; i++) {
    const x = [-5, 0, 5][i],
      z = 34 + i * 17
    const load = rect('loadHook' + i, o.x + x, o.z + z, o.y + freight, 11, 14)
    load.travel = { center: load.x, range: 1.75 }
    load.overpass = true
    c.moving.push((t) => ({ ...load, x: load.x + 1.75 * Math.sin(t / 80 - i * 1.4) }))
    ring(x, z, freight)
  }
  const arm = floor('craneWalk', 5, 78, 94, 8, freight + 1.1)
  arm.overpass = true
  for (const z of [81, 89, 92]) ring(5, z, freight + 1.1)
  guard('conflict', 4, 31, 0, { span: 1 })
  ring(4, 17)
  ring(2, 39)
  c.stations.push({
    ...at(0, 49),
    deck: quay.id,
    kind: 'bridge',
    end: o.z + 90,
    span: 32,
    bend: 3.2,
    rise: 2.1,
  })
  for (let i = 0; i < 3; i++) {
    const x = [-7, -11, -7][i],
      z = 63 + i * 10,
      h = 0.7 * (i + 1)
    floor('bollard' + i, x, z - 3.5, z + 3.5, 7, h)
    ring(x, z, h)
  }
  floor('quayHead', 0, 90, 116, 21, 2.1)
  ring(0, 103, 2.1)
  return { length: 124, rise: 2.1 }
}
