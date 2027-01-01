import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, on, speed } from '../src/course.ts'
import { Game, type Input } from '../src/sim.ts'
import type { Level } from '../src/levels.ts'
import { flowerRadius, towerPistons, shoeSide } from '../src/city-machines.ts'

function start(level: Level, id: string, tick = 100) {
  const g = new Game(level)
  g.tick = tick
  g.lifts = g.course.lifts(tick)
  const s = g.tops.find((q) => q.id === id)!
  g.anchor = s
  g.ground = s.id
  g.p = { x: s.x, y: s.y, z: s.z }
  g.v = { x: 0, y: 0, z: speed }
  g.lanes = g.awake = 32
  return g
}

// All movement from the chosen approach onward uses real controls. A
// pickup can replace lost threads, so also check every individual hit.
function cross(
  g: Game,
  distance: number,
  input: (t: number, z: number, x: number) => Input = () => ({ z: 1 }),
) {
  const { x, z } = g.anchor
  const tick = g.tick
  const landings: string[] = []
  const signals: typeof g.events = []
  while (g.p.z - z < distance && g.tick - tick < 16 * HZ) {
    const deck = g.ground
    g.step(input(g.tick - tick, g.p.z - z, g.p.x - x))
    if (g.ground && g.ground !== deck) landings.push(g.ground)
    for (const e of g.events) {
      assert.ok(
        !['recover', 'loss', 'fall'].includes(e.type),
        g.level + ' ' + g.ground + ' ' + e.type + ' at ' + g.p.z,
      )
      signals.push(e)
    }
  }
  assert.ok(g.p.z - z >= distance, g.level + ' got stuck at ' + g.p.z)
  return { landings, signals, ticks: g.tick - tick }
}
function toward(delta: number, velocity: number, lead = 0.1, band = 0.55) {
  const remaining = delta - velocity * lead
  return Math.abs(remaining) > band ? Math.sign(remaining) : 0
}

test('Hopper runs across the dial and catches the front of the same train, including at full flow', () => {
  for (const [jumpAt, flow] of [
    [23, 0],
    [28, 0],
    [21, 1],
    [28, 1],
  ]) {
    const g = start('hopper', 'join1')
    g.flow = flow
    g.v.z += 4.2 * flow
    let first = false,
      second = false
    const { landings, signals } = cross(g, 91, (_, z, x) => {
      const aim = !first ? 0 : z < 38 ? 6.8 : z < 43 ? 5.5 : 0
      const rear = !first && z > jumpAt && g.ground === 'expressRear'
      const dial = !second && z > 41 && g.ground === 'stationClock'
      first ||= rear
      second ||= dial
      return { x: toward(aim - x, g.v.x), z: 1, gather: z > 14 && z < 60, jump: rear || dial, jumpHeld: true }
    })
    assert.deepEqual(landings.slice(0, 3), ['expressRear', 'stationClock', 'expressFront'])
    assert.equal(g.ground, 'hub0')
    assert.ok(g.machines.depart! < g.machines.clock! && g.machines.clock! < g.machines.caught!)
    assert.equal(g.slingUntil, g.machines.caught! + 1.5 * HZ)
    assert.equal(signals.filter((e) => e.type === 'express').length, 1)
    for (let i = 0; i < 5.1 * HZ; i++) {
      const decks = g.course.lifts(g.machines.depart! + i, undefined, g.machines)
      const clock = decks.find((s) => s.id === 'stationClock')!
      for (const car of decks.filter((s) => s.id.startsWith('express'))) assert.ok(!on(clock, car, clock.r))
    }
  }
})

test('the local line catches an unsteered drop and a restart puts the express at the station', () => {
  const g = start('hopper', 'join1')
  const platform = g.anchor
  const { landings } = cross(g, 81)
  assert.deepEqual(landings, ['expressRear', 'localLine', 'hub0'])
  assert.equal(g.machines.caught, undefined)
  g.recover(0, platform)
  assert.equal(g.machines.depart, undefined)
  assert.equal(g.lifts.find((s) => s.id === 'expressRear')!.z, platform.z + 16)
})

test('Volta grows each fork on landing and lets the runner alternate sides without pressing Jump', () => {
  for (const side of [-1, 1]) {
    const g = start('volta', 'join2')
    const approach = g.anchor
    g.p.x += 1.5
    if (side < 0) g.lanes = 4
    else g.flow = 1
    const { signals } = cross(g, 161, (_, _z, x) => {
      const row = g.canopyRow
      const aim = row < 0 ? 1.5 : row % 2 ? 0 : (row % 4 ? -1 : 1) * 5.2 * side
      return { x: toward(aim - x, g.v.x, 0.08), z: 1 }
    })
    const { buds } = g.machines
    assert.deepEqual(
      buds.slice(1).map((s) => s.from),
      [
        'bloom0',
        side < 0 ? 'bloom1L' : 'bloom1R',
        'bloom2',
        side < 0 ? 'bloom3R' : 'bloom3L',
        'bloom4',
        side < 0 ? 'bloom5L' : 'bloom5R',
        'bloom6',
        side < 0 ? 'bloom7R' : 'bloom7L',
      ],
    )
    const first = buds[1].tick
    const radius = (tick: number) =>
      g.course.lifts(tick, undefined, g.machines).find((s) => s.id === 'bloom1L')!.r
    assert.ok(radius(first) < radius(first + 54) && radius(first + 54) < flowerRadius)
    assert.equal(radius(first + 82), flowerRadius)
    assert.equal(signals.filter((e) => e.type === 'spring').length, 8)
    assert.equal(g.ground, 'gardenLanding')
    g.anchor = approach
    g.recover()
    assert.equal(g.machines.buds.length, 0)
    assert.ok(
      cross(g, 161, (_, z, x) => ({
        z: 1,
        x: toward(-5 - x, g.v.x),
        gather: z > 41 && z < 57,
      })).landings.includes('understory'),
    )
    assert.equal(g.machines.buds.length, 0)
  }
})

test('Volta’s last left flower reaches the seed pod and its walk-off reaches the garden', () => {
  const g = start('volta', 'join2')
  g.p.x += 1.5
  const { landings } = cross(g, 172, (_, z, x) => {
    const row = g.canopyRow
    let aim = row < 0 ? 1.5 : row % 2 ? 0 : -5.2
    if (row === 7 || g.ground === 'seedPod') aim = -10
    else if (z > 130) aim = 0
    return { x: toward(aim - x, g.v.x, 0.08), z: 1, gather: z > 119 }
  })
  assert.deepEqual(landings.slice(-2), ['seedPod', 'gardenLanding'])
})

test('Ampere can ride the recessed press at any point in its cycle, or Pop across both rows', () => {
  for (let tick = 0; tick < 310; tick += 31) {
    const walk = start('ampere', 'join1', tick)
    const sprint = start('ampere', 'join1', tick)
    walk.v.z = sprint.v.z = 0
    const foot = cross(walk, 73)
    const fast = cross(sprint, 73, (_, z) => ({ z: 1, gather: z < 10 || (z > 31 && z < 45) }))
    assert.ok(foot.landings.includes('anvilRest'))
    assert.equal(walk.ground, 'hub0')
    assert.equal(sprint.ground, 'hub0')
    assert.equal(sprint.warpPops, 2)
    if (tick === 0) {
      assert.ok(fast.ticks + HZ < foot.ticks)
      assert.equal(fast.landings.filter((s) => s.startsWith('stamp')).length, 8)
    }
  }
})

test('Ampere can lock both rows from opposite shoulders, even on a low stroke', () => {
  for (let tick = 0; tick < 310; tick += 10) {
    const g = start('ampere', 'join1', tick)
    if (tick % 20) g.lanes = g.awake = 4
    const { signals } = cross(g, 73, (_, z, x) => {
      const aim = z < 12 ? -5.1 : z < 24 ? 0 : z < 49 ? 5.1 : 0
      return { x: toward(aim - x, g.v.x, 0.08, 0.3), z: 1, gather: z < 13 || (z > 30 && z < 50) }
    })
    assert.deepEqual(
      signals.filter((e) => e.type === 'pressLock').map((e) => e.value),
      [0, 1],
    )
    assert.equal(g.ground, 'hub0')
    assert.ok(g.lanes >= (tick % 20 ? 10 : 32))
    for (const [bank, t] of g.machines.locks.entries()) {
      for (const age of [24, 120, 210, 252]) {
        const row = g.course.lifts(t + age, undefined, g.machines)
        const free = g.course.lifts(t + age)
        for (let i = bank * 4; i < bank * 4 + 4; i++) {
          const index = row.findIndex((s) => s.id === 'stamp' + i)
          assert.equal(
            row[index].y,
            age === 252 ? free[index].y : g.course.terrain.find((s) => s.id === 'join1')!.y,
          )
        }
      }
    }
    g.recover()
    assert.deepEqual(g.machines.locks, [])
  }
})

test('Fermi raises the second manual on the strike, pays a depleted warp or vaults it intact', () => {
  for (const play of [false, true]) {
    const g = start('fermi', 'pinB')
    g.ground = ''
    g.p.y += 0.005
    g.v.y = -1
    if (play) g.lanes = 8
    const jumped = new Set<string>()
    const mark: Record<string, number> = { pinB: 2, chord: 18, bank3: 28, bank4: 38, bank5: 48 }
    const { landings, signals } = cross(g, 60, (_, z, x) => {
      const aim = z < 25 ? 1 : z < 33 ? 2 : z < 42 ? 0 : -2
      const jump = !jumped.has(g.ground) && z > mark[g.ground]
      if (jump) jumped.add(g.ground)
      return { z: 1, x: toward(aim - x, g.v.x, 0.1, 0.65), gather: play, jump, jumpHeld: true }
    })
    assert.equal(g.ground, 'octave')
    assert.equal(signals.filter((e) => e.type === 'drum').length, 1)
    if (!play) {
      assert.deepEqual(landings, ['pinB', 'chord', 'octave'])
      assert.equal(g.lanes, 32)
      continue
    }
    assert.deepEqual(landings.slice(2, 5), ['bank3', 'bank4', 'bank5'])
    assert.ok(signals.some((e) => e.type === 'wake' && e.value === 8))
    const y = (age: number) => g.course.lifts(g.machines.drums[1] + age, undefined, g.machines)
    assert.ok(y(96)[3].y > y(0)[3].y + 3)
    assert.equal(y(96)[4].y, y(0)[4].y)
    g.recover(
      0,
      g.course.terrain.find((s) => s.id === 'chord')!,
    )
    assert.equal(g.machines.drums[1], g.tick)
    assert.ok(g.liftsAt(g.tick + 220)[5].y > g.lifts[5].y + 2)
  }
})

test('Fermi can run the entire closing octave without a single jump', () => {
  const g = start('fermi', 'hub0')
  const { signals } = cross(g, 73)
  assert.equal(g.machines.played, 255)
  assert.deepEqual(
    signals.filter((e) => e.type === 'note').map((e) => e.value),
    [0, 1, 2, 3, 4, 5, 6, 7],
  )
})

test('Pascal can hold for two floors, tap for one, or step onto the outer girder before the peak', () => {
  for (const i of towerPistons) {
    const crest = 260 + (i / 3) * 170 + 150
    const side = shoeSide(i)
    for (const held of [false, true]) {
      for (const skew of [-14, 14]) {
        const g = start('pascal', 'piston' + i, crest + skew)
        g.p.x += side * 3.2
        g.p.z += 3
        const { landings } = cross(g, held ? 20 : 14, (t) => ({
          z: 1,
          gather: true,
          jump: t === 0,
          jumpHeld: held,
        }))
        assert.deepEqual(landings, ['piston' + (i + (held ? 2 : 1))])
      }
    }
    const g = start('pascal', 'piston' + i, crest - 65)
    g.p.x -= side * 4.8
    g.p.z -= 1.4
    g.v.z = 5
    let jumped = false
    const { landings } = cross(g, 16, (_, z, x) => {
      const direction = z < 5 ? (-x * side < 7.5 ? -side : 0) : side
      const jump = !jumped && g.ground === 'girder' + i && z > 6
      jumped ||= jump
      return { z: 1, x: direction, gather: true, jump, jumpHeld: true }
    })
    assert.deepEqual(landings, ['girder' + i, 'piston' + (i + 1)])
  }
})

test('Ada mirrors the high rail and opens the opposite roof only on a midair switch', () => {
  for (const i of [0, 1]) {
    const rail = i === 0
    for (const route of ['rail', 'switch', 'jump']) {
      const g = start('ada', i ? 'k0x2' : 'join2')
      const jumped = new Set<string>()
      const dock = i ? 'k0x3' : 'k0x1'
      const { landings, signals } = cross(g, 74, (t, z) => {
        const gather = route === 'rail' || (route === 'switch' && t < 45) ? rail : !rail
        const leap = (g.ground === dock && z > 30) || (g.ground === 'mirrorStep' + i && z > 46)
        const jump = t === 0 || (route === 'jump' && leap && !jumped.has(g.ground))
        if (jump) jumped.add(g.ground)
        return { z: 1, gather, jump, jumpHeld: true }
      })
      assert.equal(g.ground, i ? 'hub0' : 'k0x2')
      assert.equal(signals.filter((e) => e.type === 'refract').length, Number(route === 'switch'))
      assert.equal(landings.filter((s) => s.startsWith('mirrorHand')).length, route === 'switch' ? 2 : 0)
      assert.ok(landings.includes((route === 'rail' ? 'mirrorRail' : 'mirrorRoof') + i))
      g.recover()
      assert.deepEqual(g.machines.hands, {})
    }
  }
})
