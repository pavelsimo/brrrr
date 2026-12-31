import * as T from 'three'
import { add, batch, black, box, bright, copper, drum, hoop, metal, steel, tau, world } from './geometry.ts'
import { deckFace, inlay } from './deck.ts'
import { pistonBase } from './expansion.ts'
import {
  bloomPhase,
  flowerRadius,
  flowerRow,
  isFlower,
  latchLead,
  latchOffset,
  latchRadius,
  pressLock,
  pressStroke,
  shoeReady,
  shoeOffset,
  towerPistons,
  trainX,
} from './city-machines.ts'
import type { Game } from './sim.ts'

const porcelain = metal(0xffedc4, 0.18)
const brass = metal(0xefa63c, 0.58)
const lacquer = metal(0xce3e24, 0.35)
const glass = metal(0x173758, 0.37, 0.17)
const aqua = bright(0x53ffdf, 1.4)
const gold = bright(0xffb335, 1.5)
const white = bright(0xfff5dc, 1.4)

type Update = (g: Game, student: unknown, time: number) => void
const at = (game: Game, id: string) => game.course.terrain.find((s) => s.id === id)!

// The station dial reappears twice, facing opposite ways, in Ada. The
// painted bars and hand lengths stay legible in the low chase camera.
function dial(root: T.Group, r: number, light: T.MeshBasicMaterial) {
  const face = add(root, new T.Group())
  drum(face, black, r, 0.84, -0.5)
  drum(face, brass, r, 0.18, -0.13)
  drum(face, porcelain, r * 0.92, 0.08, -0.04)
  hoop(face, light, r * 0.96, 0.09)
  hoop(face, copper, r * 0.66, 0.045)
  for (let i = 0; i < 60; i++) {
    const a = (i * tau) / 60
    const major = i % 5 === 0
    const radius = r * (major ? 0.79 : 0.87)
    box(
      face,
      major ? black : copper,
      r * (major ? 0.048 : 0.015),
      0.035,
      r * (major ? 0.19 : 0.065),
      Math.sin(a) * radius,
      0.015,
      Math.cos(a) * radius,
    ).rotation.y = a
  }
  drum(face, black, r * 0.1, 0.18, 0.08, 24)
  drum(face, light, r * 0.058, 0.19, 0.1, 24)
  batch(face)
  const hands = [0.55, 0.81].map((len, i) => {
    const pivot = add(face, new T.Group())
    box(
      pivot,
      i ? lacquer : black,
      r * (i ? 0.043 : 0.065),
      0.05,
      r * (len + 0.13),
      0,
      0.055 + i * 0.055,
      (-r * (len - 0.13)) / 2,
    )
    return pivot
  })
  return {
    face,
    turn: (t: number) => {
      hands[0].rotation.y = 1.1 - t * 0.14
      hands[1].rotation.y = -0.3 - t * 1.68
    },
  }
}

function carriage(front: boolean) {
  const body = new T.Group()
  deckFace(body, aqua, 10, 16, 0, 0, 0, front ? 'expressFront' : 'expressRear')
  box(body, porcelain, 10, 2.4, 16, 0, -1.34, 0, 0.56)
  box(body, lacquer, 10.05, 0.57, 16.05, 0, -0.48, 0, 0.17)
  box(body, glass, 10.08, 1.08, 16.06, 0, -1.39, 0, 0.38)
  box(body, lacquer, 10.02, 0.35, 15.95, 0, -2.36, 0, 0.14)
  box(body, black, 8.35, 0.67, 14.2, 0, -2.81, 0, 0.24)
  for (const sign of [-1, 1]) {
    for (let j = -3; j <= 3; j++) {
      box(body, black, 0.12, 1.09, 0.21, sign * 5, -1.39, j * 2.1)
      box(body, aqua, 0.1, 0.065, 1.4, sign * 5.04, -1.04, j * 2.1 + 0.84)
    }
    for (const z of [-5, 5]) {
      box(body, black, 2.1, 0.83, 2.4, sign * 3, -2.92, z, 0.21)
      box(body, aqua, 2.18, 0.09, 2.48, sign * 3, -2.96, z)
    }
    box(body, front ? white : gold, 1.25, 0.22, 0.15, sign * 3.4, -1.94, 8, 0.06)
    box(body, brass, 0.2, 0.12, 13, sign * 4.44, 0.03)
    for (const z of [-5.7, -4.9, 4.9, 5.7])
      box(body, aqua, 0.66, 0.046, 0.26, sign * 3.86, 0.02, z).rotation.y = sign * 0.4
  }
  // The aft arrow points across the curve, the forward one down the line.
  inlay(body, front ? 0 : 1, 0, 2.4, front ? 0 : -0.74, front ? aqua.color : gold.color, 'forward', 4.4, 4.2)
  batch(body)
  return body
}

function station(root: T.Group, game: Game): Update {
  const origin = at(game, 'join1')
  const works = add(root, new T.Group(), origin.x, origin.y, -origin.z)
  const cars = ['expressRear', 'expressFront'].map((id, i) => ({
    index: game.lifts.findIndex((s) => s.id === id),
    body: add(works, carriage(!!i)),
  }))
  const s = game.lifts.find((q) => q.id === 'stationClock')!
  const clock = dial(works, s.r, gold)
  clock.face.position.set(s.x - origin.x, s.y - origin.y, origin.z - s.z)
  const lines = add(works, new T.Group())
  for (const sign of [-1, 1]) {
    const path = new T.CatmullRomCurve3(
      Array.from({ length: 35 }, (_, i) => {
        const z = 8 + i * 2
        return new T.Vector3(trainX(z) + sign * 3, -3.39, -z)
      }),
    )
    add(lines, new T.Mesh(new T.TubeGeometry(path, 80, 0.2, 6, false), steel))
    add(lines, new T.Mesh(new T.TubeGeometry(path, 80, 0.064, 6, false), aqua), 0, 0.19)
  }
  for (let z = 9; z < 76; z += 2.6) box(lines, black, 8.2, 0.15, 0.25, trainX(z), -3.57, -z)
  // Half arches keep the local train below free of posts. The open
  // canopy exposes the same pair of roof stripes through the tunnel.
  for (let z = 31; z <= 41; z += 2.5) {
    const x = trainX(z)
    add(lines, new T.Mesh(new T.TorusGeometry(6.7, 0.35, 7, 32, Math.PI), brass), x, 0.05, -z)
    add(lines, new T.Mesh(new T.TorusGeometry(6.34, 0.07, 6, 32, Math.PI), gold), x, 0.05, -z)
    for (const sign of [-1, 1]) box(lines, steel, 0.69, 3.8, 0.75, x + sign * 6.7, -1.82, -z)
  }
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI * (0.22 + 0.08 * i)
    box(lines, steel, 0.32, 0.6, 10.5, -7.7 + 6.7 * Math.cos(angle), 6.7 * Math.sin(angle), -36).rotation.z =
      angle
  }
  batch(lines)
  return (g, _, t) => {
    const z = g.p.z - origin.z
    works.visible = z > -130 && z < 93
    if (!works.visible) return
    clock.turn(t)
    const below = g.p.y < origin.y - 2.8
    for (const { body, index } of cars) {
      const car = g.lifts[index]
      body.position.set(car.x - origin.x, car.y - origin.y, origin.z - car.z)
      body.visible = !below || car.z - g.p.z > 17
    }
    clock.face.visible = !below || s.z - g.p.z > 19
    lines.visible = !below
  }
}

function reflections(root: T.Group, game: Game): Update {
  const groups = [0, 1].map((i) => {
    const floor = at(game, 'mirrorStep' + i)
    const level = add(root, new T.Group())
    const clocks = [-1, 1].map((side) => {
      const light = side < 0 ? aqua : gold
      const clock = dial(level, 6.6, light)
      clock.face.position.set(17.6 * side, floor.y + 6.5, -floor.z - 1)
      clock.face.rotation.set(Math.PI / 2, -side * 0.34, 0, 'YXZ')
      const support = add(level, new T.Group(), 17.6 * side, floor.y - 8, -floor.z - 4.1)
      box(support, glass, 5, 27, 3, 0, 0, 0, 0.54)
      for (const edge of [-1, 1]) box(support, light, 0.18, 25, 0.18, edge * 1.6, 0, 1.5)
      batch(support)
      return clock
    })
    const hands = [0, 1].map((j) => {
      const index = game.lifts.findIndex((s) => s.id === 'mirrorHand' + (i * 2 + j))
      const q = game.lifts[index]
      const leaf = add(level, new T.Group(), q.x, q.y, -q.z)
      const light = i ? aqua : gold
      deckFace(leaf, light, q.w!, q.d!, 0, 0, 0, q.id)
      box(leaf, brass, 6.3, 0.66, 3.9, 0, -0.51)
      for (const sign of [-1, 1]) {
        box(leaf, light, 0.16, 0.06, 3.9, sign * 2.72)
        box(leaf, light, 2.55, 0.04, 0.23, sign * 1.08, 0.02, 0).rotation.y = -sign * 0.47
      }
      batch(leaf)
      return { index, leaf }
    })
    return { floor, level, clocks, hands }
  })
  return (g, _, t) => {
    for (const { floor, level, clocks, hands } of groups) {
      const z = floor.z - g.p.z
      level.visible = z > -46 && z < 125
      if (!level.visible) continue
      clocks[0].turn(t)
      clocks[1].turn(-t)
      for (const { index, leaf } of hands) {
        leaf.position.y = g.lifts[index].y
        leaf.visible = leaf.position.y > floor.y - 11.8
      }
    }
  }
}

export function cityMachinesView(root: T.Group, game: Game): Update | undefined {
  switch (game.level) {
    case 'hopper':
      return station(root, game)
    case 'ada':
      return reflections(root, game)
    case 'volta':
      return garden(root, game)
    case 'ampere':
      return foundry(root, game)
    case 'fermi':
      return organ(root, game)
    case 'pascal':
      return tower(root, game)
  }
}

const jade = metal(0x21916b, 0.27)
const apricot = metal(0xff8a30, 0.31)
const leafGeometry = new T.SphereGeometry(1, 12, 6)
function flower(radius: number) {
  const flower = new T.Group()
  drum(flower, jade, radius * 0.99, 0.19, -0.23, 40)
  drum(flower, black, radius * 0.56, 0.7, -0.39, 32)
  for (const [i, r] of [0.83, 0.72, 0.62].entries()) {
    hoop(flower, copper, radius * r, 0.15, -0.45 - i * 0.26)
    hoop(flower, aqua, radius * r, 0.044, -0.37 - i * 0.26)
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    const petal = add(
      flower,
      new T.Mesh(leafGeometry, i % 2 ? apricot : porcelain),
      Math.sin(a) * radius * 0.64,
      -0.17,
      Math.cos(a) * radius * 0.64,
    )
    petal.scale.set(radius * 0.175, 0.19, radius * 0.36)
    petal.rotation.y = a
    box(
      flower,
      gold,
      0.093,
      0.025,
      radius * 0.25,
      Math.sin(a) * radius * 0.73,
      0.031,
      Math.cos(a) * radius * 0.73,
    ).rotation.y = a
  }
  hoop(flower, gold, radius * 0.97, 0.065, -0.01)
  hoop(flower, brass, radius * 0.52, 0.14, -0.065)
  inlay(flower, 0, 0.03, 0, 0, gold.color, 'spring', radius * 0.96, radius * 0.96)
  batch(flower)
  return flower
}

// Follow the particular bud that was hit. The outgoing light forks at
// the two junctions. Only the chosen way back lights up at the merge.
function garden(root: T.Group, game: Game): Update {
  const start = at(game, 'join3')
  const canopy = add(root, new T.Group())
  const template = flower(flowerRadius)
  const flowers = game.lifts.flatMap((s, index) => {
    if (!isFlower(s.id)) return []
    const row = flowerRow(s.id)
    const p = new T.Vector3(s.x, start.y + row * 1.3, -s.z)
    const head = add(canopy, row ? template.clone() : flower(4))
    const bud = add(canopy, new T.Group(), p.x, p.y - 1.08, p.z)
    add(bud, new T.Mesh(leafGeometry, apricot), 0, 0.12).scale.set(0.76, 1, 0.76)
    for (const sign of [-1, 1]) {
      const leaf = add(bud, new T.Mesh(leafGeometry, jade), sign * 0.72, -0.27)
      leaf.scale.set(0.89, 0.34, 0.3)
      leaf.rotation.z = sign * 0.68
    }
    batch(bud)
    return [{ index, id: s.id, row, p, head, bud }]
  })
  const connections = flowers.flatMap((a) =>
    flowers
      .filter((b) => b.row === a.row + 1)
      .map((b) => {
        const from = a.p.clone(),
          to = b.p.clone()
        from.y -= 0.74
        to.y -= 0.74
        const hand = a.p.x + b.p.x > 0 ? 1 : -1
        const curve = new T.CatmullRomCurve3([
          from,
          from
            .clone()
            .lerp(to, 0.28)
            .add(new T.Vector3(hand * 1.1, -0.7, 0)),
          from
            .clone()
            .lerp(to, 0.61)
            .add(new T.Vector3(-hand * 0.71, 0.46, 0)),
          to,
        ])
        const steps = 48
        // Nothing suspended between unlit buds reads as a rail. The stem
        // grows behind a short travelling spark and stays after the flash.
        const stem = add(canopy, new T.Mesh(new T.TubeGeometry(curve, steps, 0.15, 6), jade))
        const live = add(canopy, new T.Mesh(new T.TubeGeometry(curve, steps, 0.19, 6), aqua))
        const spark = add(canopy, new T.Mesh(new T.IcosahedronGeometry(0.51), white))
        const leaves = add(canopy, new T.Group())
        for (const j of [0.35, 0.48, 0.61, 0.74]) {
          const p = curve.getPointAt(j)
          const side = Math.round(j * 100) % 2 ? 1 : -1
          const leaf = add(leaves, new T.Mesh(leafGeometry, jade), p.x + side * 0.87, p.y, p.z)
          leaf.scale.set(1.53, 0.088, 0.5)
          leaf.rotation.set(0, side * 0.49, side * 0.25)
        }
        batch(leaves)
        return { a, b, curve, steps, stem, live, spark, leaves }
      }),
  )
  return (g) => {
    const z = g.p.z - start.z
    canopy.visible = z > -100 && z < 90 && (g.p.y >= start.y - 2 || z < 6)
    if (!canopy.visible) return
    for (const { index, row, head, bud } of flowers) {
      const s = g.lifts[index]
      const open = bloomPhase(g.machines, row, g.tick)
      head.visible = open > 0
      head.position.set(s.x, s.y, -s.z)
      head.scale.set(open, 1, open)
      bud.visible = open < 0.44
      bud.scale.setScalar(1 - open * 2)
    }
    for (const { a, b, curve, steps, stem, live, spark, leaves } of connections) {
      const strike = g.machines.buds[b.row]
      const u = strike?.from === a.id ? (g.tick - strike.tick) / 48 : 0
      const front = Math.round(Math.min(u, 1) * steps)
      stem.visible = u > 0
      stem.geometry.setDrawRange(0, front * 36)
      live.visible = u > 0 && u < 1.46
      if (live.visible) {
        const tail = Math.round(Math.max(0, u - 0.46) * steps)
        live.geometry.setDrawRange(tail * 36, (front - tail) * 36)
      }
      spark.visible = u > 0 && u < 1
      if (spark.visible) curve.getPointAt(u, spark.position)
      leaves.visible = u > 0.7
    }
  }
}

function foundry(root: T.Group, game: Game): Update {
  const start = at(game, 'join1')
  const machine = add(root, new T.Group())
  const gantry = add(machine, new T.Group())
  const slab = new T.Group()
  const s = game.lifts.find((q) => q.id === 'stamp0')!
  const w = s.w!,
    d = s.d!
  deckFace(slab, gold, w, d, 0, 0, 0, 'stamp', false, 0, 'casting')
  box(slab, black, w - 0.16, 1.7, d - 0.16, 0, -1.16, 0, 0.17)
  box(slab, copper, w - 0.12, 0.46, d - 0.07, 0, -0.61, 0, 0.12)
  for (const sign of [-1, 1]) {
    const x = sign * (w / 2 + 1.12)
    box(slab, steel, 2.4, 1.45, d - 0.55, x, -0.96, 0, 0.22)
    box(slab, lacquer, 1.92, 1.42, d - 1.07, x, -0.14, 0, 0.21)
    box(slab, black, 1.61, 0.23, d - 1.47, x, 0.63)
    for (const z of [-1.12, 1.12]) drum(slab, brass, 0.37, 5.6, 0, 12).position.set(x, -2.83, z)
    for (let i = 0; i < 4; i++)
      box(slab, brass, 0.26, 0.046, 0.71, sign * (w / 2 - 0.9), 0.015, i * 1.1 - 1.65).rotation.y =
        sign * 0.67
  }
  batch(slab)
  const plates = game.lifts.flatMap((q, index) => {
    if (!q.id.startsWith('stamp')) return []
    const i = Number(q.id.slice(5))
    const body = add(machine, slab.clone(), q.x, q.y, -q.z)
    const lamp = bright(0xffa11d)
    const edges = add(body, new T.Group())
    if (i % 4 === 0) {
      const latch = add(edges, new T.Group(), latchOffset(i >> 2), 0.06, -latchLead)
      drum(latch, black, latchRadius, 0.07, 0, 24)
      hoop(latch, aqua, latchRadius - 0.09, 0.09, 0.06)
      for (const z of [-0.43, 0.34])
        for (const side of [-1, 1])
          box(latch, aqua, 0.88, 0.045, 0.21, side * 0.35, 0.08, z).rotation.y = -side * 0.54
    }
    const head = add(machine, new T.Group(), q.x, start.y, -q.z)
    for (const sign of [-1, 1]) {
      const x = sign * (w / 2 + 1.12)
      const back = x + sign * 2.15
      // The hammer strikes the side lug of the mould. It never swings
      // through the landing space above the slab.
      box(gantry, steel, 2.24, 21, 3.55, q.x + back, start.y - 2.67, -q.z, 0.36)
      box(gantry, black, 4.52, 2.64, 4.68, q.x + x + sign * 0.67, start.y + 6.6, -q.z, 0.45)
      box(gantry, copper, 4.65, 0.43, 4.72, q.x + x + sign * 0.67, start.y + 6.14, -q.z)
      box(gantry, gold, 2.7, 0.11, 4.75, q.x + x + sign * 0.67, start.y + 7.13, -q.z)
      drum(gantry, steel, 1.05, 2.4, 0, 16).position.set(q.x + x, start.y + 8.99, -q.z)
      drum(gantry, brass, 1.1, 0.29, 0, 16).position.set(q.x + x, start.y + 10.06, -q.z)
      drum(head, steel, 0.69, 6.36, 0, 16).position.set(x, 4.35, 0)
      box(head, brass, 2.28, 1.02, 4, x, 1.27, 0, 0.16)
      box(head, black, 2.39, 0.37, 4.14, x, 0.935)
      box(head, lamp, 2.39, 0.19, 4.17, x, 1.14)
      box(edges, lamp, 0.21, 0.06, d - 0.28, sign * (w / 2 - 0.42), 0.016)
      box(edges, lamp, w - 0.88, 0.04, 0.19, 0, 0.011, sign * (d / 2 - 0.28))
      box(edges, lamp, 2.96, 0.046, 0.39, sign * 1.27, 0.02, 0).rotation.y = -sign * 0.51
      for (const y of [-0.82, -1.02, -1.22])
        box(edges, lamp, w - 1.08, 0.071, 0.25, 0, y, sign * (d / 2 - 0.13))
    }
    batch(head)
    batch(edges)
    return [{ index, i, body, head, lamp }]
  })
  batch(gantry)
  const cool = new T.Color(0x844022),
    hot = new T.Color(0xffac20).multiplyScalar(2.35),
    locked = new T.Color(0x42ffdb).multiplyScalar(2)
  return (g) => {
    machine.visible = g.p.z > start.z - 104 && g.p.z < start.z + 86
    if (!machine.visible) return
    for (const { index, i, body, head, lamp } of plates) {
      const u = pressStroke(g.tick, i, g.machines)
      body.position.y = g.lifts[index].y
      head.position.y = body.position.y + 2.42 * u
      lamp.color
        .copy(cool)
        .lerp(hot, u * u)
        .lerp(locked, pressLock(g.tick, g.machines.locks[i >> 2]))
    }
  }
}

function organ(root: T.Group, game: Game): Update {
  const manual = add(root, new T.Group())
  const pipes = add(manual, new T.Group())
  const drums = ['pinA', 'pinB'].map((id) => {
    const s = at(game, id)
    const ring = hoop(manual, aqua, 1, 0.075)
    ring.position.set(s.x, s.y + 0.12, -s.z)
    for (const radius of [0.54, 1.94, 2.77])
      hoop(pipes, brass, radius, 0.05).position.set(s.x, s.y + 0.057, -s.z)
    return { s, ring }
  })
  // Keep the entire transfer on the outboard side, below ankle height.
  // Only the pulse climbs into the player's view as each key rises.
  const { x, y, z } = drums[1].s
  const firstKey = game.lifts.find((s) => s.id === 'bank3')!
  const conduit = new T.CatmullRomCurve3([
    new T.Vector3(x, y - 2, -z),
    new T.Vector3(8.7, y - 2, -z - 1),
    new T.Vector3(10, y - 2, -z - 5),
    new T.Vector3(10, y - 2, -firstKey.z),
  ])
  add(pipes, new T.Mesh(new T.TubeGeometry(conduit, 36, 0.18, 6), copper))
  const current = add(manual, new T.Mesh(new T.TubeGeometry(conduit, 36, 0.21, 6), aqua))
  const drives = game.lifts.flatMap((s, index) => {
    const note = Number(s.id.slice(4)) - 3
    if (!s.id.startsWith('bank') || !(note >= 0 && note < 3)) return []
    const px = note === 0 ? 10 : note === 1 ? -8.8 : 9.6
    const top = 18 + note * 2.7
    drum(pipes, brass, 0.91, top + 9, 0, 20).position.set(px, (top - 9) / 2, -s.z)
    for (const h of [3, 6, 9, top - 3, top]) {
      drum(pipes, copper, 1.08, 0.54, 0, 20).position.set(px, h, -s.z)
      drum(pipes, black, 1.12, 0.1, 0, 20).position.set(px, h - 0.18, -s.z)
    }
    box(pipes, black, 1.02, 1.84, 0.21, px, top - 1.54, -s.z + 0.76)
    const pulse = hoop(manual, aqua, 1.09, 0.17)
    pulse.position.set(px, y - 2, -s.z)
    const led = box(manual, aqua, s.w! - 1.25, 0.077, 0.17, s.x, s.y, -s.z + s.d! / 2 - 0.36)
    return [{ index, note, pulse, top, led }]
  })
  batch(pipes)
  const cadence = game.course.terrain
    .filter((s) => s.id.startsWith('cadence'))
    .map((s) => box(root, aqua, s.w! - 2, 0.09, 0.22, s.x, s.y + 0.073, -s.z + s.d! / 2 - 0.43))
  return (g) => {
    for (const [i, lamp] of cadence.entries()) lamp.visible = !!(g.machines.played & (1 << i))
    manual.visible = g.p.z < 165
    if (!manual.visible) return
    for (const [i, { ring }] of drums.entries()) {
      const age = g.tick - g.machines.drums[i]
      ring.visible = age >= 0 && age < 52
      if (ring.visible) ring.scale.setScalar(0.52 + age * 0.05)
    }
    const age = g.tick - g.machines.drums[1]
    current.visible = age >= 0 && age < 49
    if (current.visible) {
      const tail = Math.max(0, age - 13)
      current.geometry.setDrawRange(tail * 36, (Math.min(36, age) - tail) * 36)
    }
    for (const { index, note, pulse, top, led } of drives) {
      const strike = 34 + note * 67
      const u = (age - strike) / 68
      pulse.visible = u >= 0 && u <= 1
      if (pulse.visible) pulse.position.y = T.MathUtils.lerp(y - 2, top, u)
      const played = !!(g.bankKeys & (1 << (3 + note)))
      led.material = played ? aqua : gold
      led.position.y = g.lifts[index].y + 0.085
      led.visible = played || age >= strike
    }
  }
}

function tower(root: T.Group, game: Game): Update {
  const structure = add(root, new T.Group())
  const iron = add(structure, new T.Group())
  const shoes = towerPistons.map((i) => {
    const step = game.lifts[i]
    const girder = at(game, 'girder' + i)
    const g = world(girder)
    // An open truss shows the intervening floor on the way back in.
    for (const edge of [-1, 1]) {
      const x = g.x + edge * 2.66
      box(iron, lacquer, 0.36, 0.47, 14.95, x, g.y - 1.77, g.z)
      box(iron, brass, 0.27, 0.21, 14.95, x, g.y - 3.63, g.z)
      for (let j = 0; j < 7; j++) {
        box(iron, lacquer, 0.21, 2.84, 0.21, x, g.y - 2.67, g.z - 6.28 + j * 2.1).rotation.x =
          j % 2 ? 0.86 : -0.86
        box(iron, gold, 0.25, 0.045, 1.07, x - edge * 0.14, g.y + 0.042, g.z - 6.28 + j * 2.1).rotation.y =
          edge * 0.5
      }
    }
    const shoe = add(structure, new T.Group(), step.x + shoeOffset(i), step.y, -step.z - 2.57)
    const light = bright(0xffad27)
    box(shoe, brass, 3.55, 0.11, 4.2, 0, 0.082, 0, 0.16)
    box(shoe, black, 3.3, 0.08, 3.91, 0, 0.135, 0, 0.18)
    for (const edge of [-1, 1]) {
      box(shoe, light, 0.13, 0.05, 3.43, edge * 1.41, 0.18)
      for (const row of [-1, 0, 1])
        box(shoe, light, 1.4, 0.064, 0.32, edge * 0.58, 0.19, row + 0.12).rotation.y = -edge * 0.5
    }
    batch(shoe)
    const landing = add(structure, new T.Group())
    hoop(landing, gold, 2.28, 0.098, 0.14)
    hoop(landing, black, 2.28, 0.124, 0.052)
    return { i, shoe, light, landing }
  })
  batch(iron)
  return (g) => {
    structure.visible = g.p.z < 218
    if (!structure.visible) return
    for (const { i, shoe, light, landing } of shoes) {
      const lift = g.lifts[i],
        target = g.lifts[i + 2]
      const ready = shoeReady(lift, pistonBase(i))
      shoe.position.y = lift.y
      light.color.setHex(ready ? 0xffcd42 : 0xad5925).multiplyScalar(ready ? 2.54 : 0.73)
      landing.visible =
        ready ||
        (g.tick - g.machines.vault < 170 && g.machines.vault >= 0 && g.p.z > lift.z && g.p.z < target.z)
      landing.position.set(target.x, target.y, -target.z)
    }
  }
}
