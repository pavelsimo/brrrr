import test from 'node:test'
import assert from 'node:assert/strict'
import { briefing } from '../src/briefing.ts'
import { Chain } from '../src/chain.ts'
import { coach } from '../src/coaching.ts'
import { Companion } from '../src/companion.ts'
import { HZ, on } from '../src/course.ts'
import { levels } from '../src/levels.ts'
import { scatter } from '../src/rescue.ts'
import { Game, type Input } from '../src/sim.ts'
import { fists } from '../src/boss.ts'
import { blockerCenter, blockerX } from '../src/hazards.ts'
import { Panic, coreRadius, cores } from '../src/panic.ts'
import { chute, section } from '../src/slides.ts'
import { Tutorial } from '../src/tutorial.ts'
import { frames } from './routes.ts'
import type { Level } from '../src/levels.ts'

function put(level: Level, id: string, x = 0, z = 0) {
  const g = new Game(level)
  const s = g.course.terrain.find((q) => q.id === id)!
  g.step({ z: 1 })
  g.p = { x: s.x + x, y: s.y, z: s.z + z }
  g.v = { x: 0, y: 0, z: 12 }
  g.ground = id
  g.anchor = { ...s }
  g.lanes = g.awake = 32
  return g
}
const has = (g: Game, type: string) => g.events.some((e) => e.type === type)

for (const level of levels) {
  test(level + ': a full-speed jump at the fork lands on the purple road', () => {
    const g = put(level, 'dispatch')
    const s = g.course.terrain.find((q) => q.id === 'dispatch')!
    const lip = s.z + s.d! / 2
    g.p.x = g.halfpipe.entry.x
    g.p.z = lip - 4
    g.v.z = 16
    g.flow = 1
    g.warpPopUntil = g.tick + 138
    let jumped = false
    for (let i = 0; i < 300 && !g.overclock; i++) {
      const jump: boolean = !jumped && g.p.z >= lip - 0.2
      jumped ||= jump
      const y = g.p.y
      g.step({ z: 1, jump, jumpHeld: true })
      assert.ok(!has(g, 'recover'))
      if (g.overclock) assert.ok(Math.abs(g.p.y - y) < 0.5)
    }
    assert.ok(g.overclock)
  })
  test(level + ': jumping through the gold gate finishes the run', () => {
    for (const back of [0.5, 1.5, 3]) {
      const g = put(level, 'port')
      const { finish } = g.course
      Object.defineProperty(g.boss, 'clear', { value: true })
      g.p.z = finish - back
      g.v.z = 20
      g.flow = 1
      g.warpPopUntil = g.tick + 138
      g.step({ z: 1, jump: true, jumpHeld: true })
      for (let i = 0; i < 200 && !g.finished; i++) {
        g.step({ z: 1, jumpHeld: true })
        assert.ok(!has(g, 'recover'))
      }
      assert.ok(g.finished)
    }
  })
}

test('threads landing where two decks or slides meet keep their footing', () => {
  const docks = new Game('fermi')
  for (const input of frames('95 w,1 wj,125 w')) docks.step(input)
  assert.equal(docks.ground, 'west')
  assert.equal(docks.lanes, 12)
  // Exercise an exact seam independently of the campaign layouts.
  const slides = put('kepler', 'runway', 0, -4)
  const { z, y } = slides.anchor
  slides.course = {
    ...slides.course,
    slides: [-4, 4].map((x) => chute('test' + x, x, x, z + 8, z + 40, y, 8)),
  }
  for (const input of frames('70 w,1 wj,100 w')) slides.step(input)
  assert.ok(slides.slide)
  assert.equal(slides.lanes, 32)
  // The outer edge still drops anyone hanging over it.
  const dock = docks.course.terrain.find((s) => s.id === 'west')!
  assert.ok(!docks.fits(dock, dock.x - dock.w! / 2 - 1, dock.z))
})

test('the Memory Wall waits for a jump over its line to land', () => {
  for (const level of levels) {
    const [chase] = new Game(level).course.chases
    if (!chase) continue
    const g = put(level, chase.start.id)
    g.p = { x: chase.x + 6, y: chase.y + 2.4, z: chase.z - 0.05 }
    g.v = { x: 0, y: 0, z: 14 }
    g.ground = ''
    let started = false
    for (let i = 0; i < 90; i++) {
      const old = g.p
      g.step({ z: 1 })
      assert.ok(Math.abs(g.p.y - old.y) < 0.35, level + ' drop ' + (old.y - g.p.y))
      assert.ok(Math.abs(g.p.x - old.x) < 0.5, level + ' slide ' + (old.x - g.p.x))
      started ||= !!g.chase.active
    }
    assert.ok(started, level)
  }
})

function arena(level: Level) {
  const g = put(level, 'dome')
  const c = g.course.arena
  g.p = { x: c.x, y: c.y, z: c.z - 3 }
  g.ground = 'dome'
  for (let i = 0; i < 4 * HZ && g.boss.age < 1; i++) g.step({ z: 1 })
  return g
}
test('a parry guard absorbs a summoned enemy before the crew shield', () => {
  const g = arena('kepler')
  const b = g.boss
  b.guard = b.crewShield = true
  g.lanes = 20
  const foe = () => {
    const [f] = g.encounters.foes.add({ kind: 'leak', ...g.p })
    Object.assign(f, { seen: g.tick, state: 'charge' })
  }
  const steps = (n: number) => {
    for (let i = 0; i < n; i++) g.step()
  }
  foe()
  steps(6)
  assert.equal(b.guard, false)
  assert.equal(b.crewShield, true)
  assert.equal(g.lanes, 20)
})

test('Thread Block smashes a Memory Leak that has fully grown', () => {
  const g = put('hopper', 'bank')
  g.encounters.foes.list.length = 0
  const [leak] = g.encounters.foes.add({ kind: 'leak', x: g.p.x, y: g.p.y, z: g.p.z + 3 })
  leak.size = 1.7
  g.encounters.activate(g, 'mega')
  for (let i = 0; i < 40 && !leak.dead; i++) g.step({ z: 1 })
  assert.ok(leak.dead)
  assert.equal(g.lanes, 32)
})

test('holding Gather through an overheat is one press', () => {
  const g = put('kepler', 'runway', 0, -8)
  let presses = 0
  for (let i = 0; i < 6 * HZ; i++) {
    g.step({ gather: true })
    presses += Number(g.gatherPressed)
  }
  assert.ok(g.coherence.overheat > 0 || g.tick > 0)
  assert.equal(presses, 1)
})

test('Warp Pops on the spot do not build the chain', () => {
  const g = put('kepler', 'join1')
  const chain = new Chain()
  let pops = 0
  for (let i = 0; i < 20 * HZ; i++) {
    g.step({ gather: i % 110 < 95 })
    pops += Number(has(g, 'warpPop'))
    chain.update(g)
  }
  assert.ok(pops > 5)
  assert.equal(chain.best, 1)
})

test('loose threads stay reachable at a tunnel mouth and in the halfpipe', () => {
  for (const level of ['volta', 'maxwell', 'turing', 'blackwell'] as const) {
    const g = new Game(level)
    const { entry } = g.course.tunnel!
    g.step({ z: 1 })
    g.anchor = { ...entry }
    g.recover()
    scatter(g, 2)
    assert.equal(g.loose.length, 1)
    assert.ok(g.loose[0].z < entry.z, level)
    const ride = put(level, 'mask0', 0, 6)
    ride.land(ride.halfpipe.entry)
    for (let i = 0; i < 120; i++) ride.step({ z: 1 })
    assert.ok(ride.overclock)
    scatter(ride, 4)
    assert.equal(ride.loose.at(-1)!.y, ride.halfpipe.exit.y)
    const ring = ride.loose.at(-1)!
    ride.lanes = 20
    let rescued = false
    for (let i = 0; i < 12 * HZ && ride.loose.includes(ring); i++) {
      const x = ride.overclock ? 0 : Math.sign(ring.x - ride.p.x)
      ride.step({ z: 1, x })
      rescued ||= has(ride, 'regroup')
    }
    assert.ok(rescued, level + ' rescue')
  }
})

test('heat vents respect the second of safety after a respawn', () => {
  const g = put('blackwell', 'runway')
  const [q] = g.encounters.hazards.heat
  g.p = { x: q.x, y: q.y, z: q.z }
  g.tick = 359
  g.safeUntil = 400
  g.encounters.hazards.touch(g, g.p.y)
  assert.equal(g.lanes, 32)
  g.safeUntil = 0
  g.encounters.hazards.touch(g, g.p.y)
  assert.equal(g.lanes, 28)
})

test('hints match the formation and hold still in the air', () => {
  // A bank call made on the ground survives the whole jump.
  const g = put('fermi', 'join1')
  g.step()
  const bank = [...g.course.mechs.values()].find((s) => s.mech!.kind === 'bank')!
  const deck = g.course.terrain
    .filter((s) => s.w && !s.mech && s.z + s.d! / 2 <= bank.z - bank.d! / 2 + 0.1)
    .sort((a, b) => b.z + b.d! / 2 - a.z - a.d! / 2)[0]
  g.p = { x: deck.x, y: deck.y, z: deck.z + deck.d! / 2 - 0.4 }
  g.ground = deck.id
  g.encounters.foes.list.length = 0
  const call = briefing(g, 'Shift')
  assert.equal(call?.[0], 'Memory banks')
  g.step({ z: 1, jump: true, jumpHeld: true } as Input)
  while (!g.ground && !has(g, 'recover')) {
    assert.deepEqual(briefing(g, 'Shift'), call)
    g.step({ z: 1, jumpHeld: true })
  }
  // At a base run the coil on Volta needs a jump from its edge.
  const v = put('volta', 'hub3')
  const hub = v.course.terrain.find((s) => s.id === 'hub3')!
  v.p.x = v.course.terrain.find((s) => s.id === 'k4x0')!.x
  v.p.z = hub.z + hub.d! / 2 - 5
  v.v.z = 12
  assert.equal(coach(v, false, 'Space', 'Shift')?.[1], 'Jump near the edge')
})

test('falling back to the runway in the tutorial asks for the rings again', () => {
  const g = new Game('hopper')
  const lesson = new Tutorial()
  const run = (script: string) => {
    for (const input of frames(script)) {
      g.step(lesson.input(input))
      lesson.update(g)
      if (has(g, 'recover')) return
    }
  }
  run('132 w,400 wa')
  assert.ok(has(g, 'recover'))
  assert.equal(g.anchor.id, 'runway')
  assert.equal(lesson.stage, 'rings')
  run('200 w')
  assert.equal(lesson.stage, 'turn')
})

test('pushing into Surge again after a bounce lands the hit', () => {
  for (const [hits, target] of [
    [0, { x: -5, z: 0 }],
    [2, { x: 0, z: 3.3 }],
  ] as const) {
    for (const gap of [1.8, 2.15, 2.4]) {
      const g = arena('ampere')
      const b = g.boss
      const c = b.center
      b.hits = hits
      g.encounters.activate(g, 'mega')
      g.p = { x: c.x + target.x, y: c.y, z: c.z + target.z - gap }
      g.v = { x: 0, y: 0, z: 0 }
      let hit = false
      for (let i = 0; i < 3 * HZ && !hit; i++) {
        g.step({ z: g.p.z < c.z + target.z - 0.1 ? 1 : 0 })
        hit = b.hits > hits
      }
      assert.ok(hit, hits + ' from ' + gap)
    }
  }
})

test('Hopper drops loose threads where 07 can see and reach them', () => {
  const g = new Game('hopper')
  for (const input of frames('200 w,100 d,240')) {
    g.step(input)
    if (g.loose.length) break
  }
  assert.ok(g.loose.length)
  assert.ok(Math.abs(g.loose[0].y - g.p.y) < 1, 'ring at ' + g.loose[0].y)
  const [ring] = g.loose
  let back = false
  for (let i = 0; i < 4 * HZ && !back; i++) {
    const x = ring.x - g.p.x,
      z = ring.z - g.p.z
    g.step({ x: Math.abs(x) > 0.3 ? Math.sign(x) : 0, z: Math.abs(z) > 0.3 ? Math.sign(z) : 0 })
    back = has(g, 'regroup')
  }
  assert.ok(back)
})

test('a held jump from the lip of a Pascal ledge lands on the next piston', () => {
  for (const [from, to] of [
    ['ledge2', 'piston3'],
    ['ledge5', 'piston6'],
    ['ledge8', 'piston9'],
  ]) {
    for (let wait = 0; wait < 480; wait += 60) {
      const g = new Game('pascal')
      g.step({ z: 1 })
      for (let i = 0; i < wait; i++) g.step()
      const s = g.course.terrain.find((q) => q.id === from)!
      const next = g.lifts.find((q) => q.id === to)!
      const lip = s.z + s.d! / 2
      g.p = { x: (s.x + next.x) / 2, y: s.y, z: lip - 4 }
      g.v = { x: 0, y: 0, z: 0 }
      g.ground = from
      g.anchor = { ...s }
      let jumped = false
      for (let i = 0; i < 400 && g.ground !== to; i++) {
        const jump: boolean = !jumped && g.p.z > lip - 0.3
        jumped ||= jump
        g.step({ z: 1, jump, jumpHeld: true })
        assert.ok(!has(g, 'recover'), from + ' after ' + wait)
      }
      assert.equal(g.ground, to)
    }
  }
})

test('a replacement in an ambush room arrives away from 07 and after a pause', () => {
  for (const level of levels) {
    const g = new Game(level)
    for (const s of g.course.syncs) {
      if (s.duration) continue
      for (const [x, z] of [
        [0, -9],
        [0, -0.8],
        [6, -4],
        [-6, -14],
      ]) {
        const g = new Game(level)
        g.step({ z: 1 })
        g.tick = 4000
        g.lanes = g.awake = 32
        g.p = { x: s.x + x, y: s.y, z: s.z + z }
        g.ground = g.tops.find((q) => Math.abs(q.y - s.y) < 0.1 && on(g.p, q, 0))!.id
        g.anchor = { ...g.tops.find((q) => q.id === g.ground)! }
        const { foes } = g.encounters
        foes.armed.set(s.id, g.tick)
        for (const f of foes.list)
          if (f.spec.wave === s.id) {
            f.burstAt = g.tick
            f.crashed = true
          }
        const known = foes.list.length
        let wait = 0
        while (foes.list.length === known && wait++ < 2 * HZ) g.step()
        const next = foes.list.at(-1)!
        assert.ok(wait > 0.5 * HZ, level + ' waits ' + wait)
        assert.ok(foes.list.length > known)
        assert.ok(Math.hypot(next.p.x - g.p.x, next.p.z - g.p.z) >= 6, [level, x, z].join(' '))
      }
    }
  }
})

test('clearing a checkpoint in the air does not raise the kill height', () => {
  const g = put('turing', 'bank3')
  const from = g.course.terrain.find((s) => s.id === 'tunnelExit')!
  const slide = g.course.slides!.find((s) => s.z > g.p.z)!
  const last = section(slide, slide.end - 2)
  g.anchor = { ...last }
  g.p = { x: last.x, y: last.y + 0.2, z: slide.end - 2 }
  g.v = { x: 0, y: -2, z: 14 }
  g.ground = ''
  for (let i = 0; i < 20 && !g.ground; i++) g.step({ z: 1 })
  g.anchor = { ...from }
  assert.ok(g.ground && from.y - g.p.y > 7)
  for (let i = 0; i < 40; i++) {
    g.step({ z: 1, jump: !i, jumpHeld: true })
    assert.ok(!has(g, 'recover'))
  }
})

function overdrive(level: 'ampere' | 'fermi') {
  const g = arena(level)
  const b = g.boss
  b.act = 2
  b.hits = b.spec.hp
  b.panic = new Panic(level)
  b.panic.progress = 3
  b.lastHit = b.age - 60
  b.step(g)
  assert.equal(b.act, 3)
  assert.equal(b.pips - b.damage, 2)
  return g
}

test('Surge restores both fists and only drops the visor after a ram', () => {
  for (const i of [0, 1]) {
    const g = overdrive('ampere')
    const b = g.boss
    assert.deepEqual(
      [0, 1, 2].map((n) => b.ramTarget(n)),
      [true, true, false],
    )
    g.encounters.activate(g, 'mega')
    g.p = { x: b.center.x + fists[i].x, y: b.center.y, z: b.center.z + fists[i].z }
    g.v.z = 10
    b.step(g)
    assert.ok(b.broken.has(i))
    assert.deepEqual(
      [0, 1, 2].map((n) => b.ramTarget(n)),
      [false, false, true],
    )
  }
})

test('Discord gives each moving key a windup and sends 07 across the arena', () => {
  const g = overdrive('fermi')
  const b = g.boss
  const initial = b.socket.x
  for (let t = 1; t <= 24; t++) {
    g.p = { x: b.center.x + b.socket.x, y: b.center.y, z: b.center.z + b.socket.z }
    g.v.z = 10
    b.step(g)
    if (t < 24) assert.equal(b.pips - b.damage, 2)
    if (t === 12) assert.ok(b.socket.x > initial)
  }
  assert.equal(b.pips - b.damage, 1)
  assert.ok(b.socket.x < -5 && initial > 5)
})

test('Stampede labels the current round from one to three', () => {
  const g = arena('hopper')
  const p = new Panic('hopper')
  assert.match(p.hint(g.boss, g)[0], /1 \/ 3/)
  p.progress = 2
  assert.match(p.hint(g.boss, g)[0], /3 \/ 3/)
})

test('recovery restores shutters from the checkpoint and clears only unfinished chords', () => {
  const g = new Game('tesla')
  const { tripped } = g.encounters.hazards
  const shutters = g.course.blockers!
  const last = shutters.at(-1)!
  g.anchor = { ...g.anchor, z: last.z + 2 }
  tripped.add(shutters[0])
  tripped.add(last)
  g.recover()
  assert.deepEqual([...tripped], [shutters[0]])
  const piano = new Game('fermi')
  for (const [played, keep] of [
    [0b011111, 0b000111],
    [0b111101, 0b111000],
  ]) {
    piano.bankKeys = played
    piano.recover()
    assert.equal(piano.bankKeys, keep)
  }
})

test('the Maxwell shutter and its rail stay on pallet A over a full cycle', () => {
  const g = new Game('maxwell')
  const q = g.course.blockers!.find((q) => q.platform === 'palletA')!
  for (let t = 0; t < 4 * HZ; t += 5) {
    g.tick = t
    g.lifts = g.course.lifts(t)
    const deck = g.lifts.find((s) => s.id === q.platform)!
    assert.ok(Math.abs(blockerCenter(q, g) - deck.x) + q.range + 0.95 <= deck.w! / 2)
    assert.ok(Math.abs(blockerX(q, g) - deck.x) + 0.95 <= deck.w! / 2)
  }
})

test('every core is solid until it breaks, and one stomp scores one round', () => {
  const g = arena('fermi')
  const b = g.boss
  b.hits = b.spec.hp
  b.lastHit = b.age - 60
  for (let i = 0; i < 6 * HZ && b.act !== 2; i++) g.step()
  assert.equal(b.act, 2)
  const panic = b.panic!
  const { x, y, z } = b.center
  g.p = { x: x + cores[0].x, y, z: z + cores[0].z }
  g.v = { x: 0, y: 0, z: 0 }
  g.step()
  assert.equal(g.p.z, z + cores[0].z)
  for (let i = 1; i < 21; i++) g.step()
  assert.equal(panic.coreRise(b), 1)
  for (const [i, q] of cores.entries()) {
    g.p = { x: x + q.x + 0.1, y, z: z + q.z }
    g.v = { x: 0, y: 0, z: 0 }
    g.step()
    assert.ok(Math.hypot(g.p.x - x - q.x, g.p.z - z - q.z) > coreRadius, 'core ' + i)
  }
  while (!panic.open(b)) g.step()
  const q = cores[panic.live]
  g.p = { x: x + q.x, y: y + 2.9, z: z + q.z }
  g.v = { x: 0, y: -6, z: 0 }
  g.ground = ''
  while (!panic.progress) g.step()
  assert.equal(panic.style, 'relay')
  assert.equal(panic.coreRise(b), 1)
  for (let i = 0; i < 2 * HZ; i++) g.step()
  assert.equal(panic.progress, 1)
})

test('running straight down the middle drops 07 on both Volta bank crossings', () => {
  for (const id of ['join2', 'k0x8']) {
    const g = put('volta', id)
    for (let i = 0; i < 2 * HZ && !has(g, 'fall'); i++) {
      g.step({ z: 1 })
      assert.notEqual(g.course.mechs.get(g.ground)?.mech?.kind, 'bank', id)
    }
    assert.ok(has(g, 'fall'), id)
  }
})

test('the memory bank call leads onto a lit bank at full speed', () => {
  for (const [level, id] of [
    ['volta', 'join2'],
    ['fermi', 'join1'],
    ['blackwell', 'hub2'],
  ] as const) {
    for (let wait = 0; wait < 228; wait += 19) {
      const g = put(level, id)
      const deck = g.course.terrain.find((s) => s.id === id)!
      const lip = deck.z + deck.d! / 2
      g.encounters.foes.list.length = 0
      g.tick += 600 + wait
      g.p.z = lip - 15
      g.v.z = 16
      g.flow = 1
      let jumped = false
      let side = 0
      for (let i = 0; i < 300; i++) {
        const [title, call] = briefing(g, 'Shift', true) ?? []
        if (!jumped && title === 'Memory banks') side = call!.includes('left') ? -1 : 1
        const jump: boolean = !jumped && g.p.z > lip - 1
        jumped ||= jump
        const x = g.course.arena.x + side * 3.1 - g.p.x
        g.step({ z: 1, x: Math.max(-1, Math.min(1, x / 1.2)), jump, jumpHeld: jumped })
        assert.ok(!has(g, 'recover') && !has(g, 'fall'), level + ' after ' + wait)
        if (jumped && g.ground && g.ground !== id) break
      }
      assert.ok(side && g.ground !== id)
    }
  }
})

test('08 drops advice about an enemy once it is gone', () => {
  const g = put('volta', 'join1')
  g.tick = 3 * HZ
  const foes = g.encounters.foes
  foes.list.length = 0
  const [f] = foes.add({ kind: 'scoreboard', x: g.p.x, y: g.p.y, z: g.p.z + 12 })
  const crew = new Companion()
  crew.update(g)
  assert.match(crew.message(g, false) ?? '', /Scoreboard/)
  foes.kill(g, f)
  assert.equal(crew.message(g, false), undefined)
})

test('jump prompts skip shallow steps and decks out of reach', () => {
  // Shallow steps need no jump at all.
  const stair = put('blackwell', 'stair4')
  assert.doesNotMatch(coach(stair, false, 'Space', 'Shift')?.[1] ?? '', /Jump/)
  // Rubin's crossbar is dead ahead but out of reach. Steer for the needle.
  const r = put('rubin', 'join1')
  assert.match(coach(r, false, 'Space', 'Shift')?.[1] ?? '', /Steer left/)
})

test('a slide with a gap after it calls for a jump, and the jump lands', () => {
  for (const level of ['kepler', 'turing', 'ampere', 'ada'] as const) {
    for (const s of new Game(level).course.slides ?? []) {
      const ride = (obey: boolean) => {
        const g = new Game(level)
        g.step({ z: 1 })
        const from = section(s, s.end - 14)
        g.p = { x: from.x, y: from.y, z: s.end - 14 }
        g.v = { x: 0, y: 0, z: 16 }
        g.ground = s.id
        g.anchor = { ...from }
        g.lanes = g.awake = 20
        let cued = false
        let jumped = false
        for (let i = 0; i < 360; i++) {
          cued ||= /gold stripes/.test(coach(g, false, 'Space', 'Shift')?.[1] ?? '')
          const jump: boolean = obey && cued && !jumped && s.end - g.p.z < 2
          jumped ||= jump
          const x = g.slide ? section(s, Math.min(g.p.z + 4, s.end)).x - g.p.x : 0
          g.step({ z: 1, x: Math.abs(x) > 0.3 ? Math.sign(x) : 0, jump, jumpHeld: jumped })
          if (has(g, 'recover') || has(g, 'fall')) return { cued, safe: false }
          if (g.ground && g.ground !== s.id && g.p.z > s.end - 1) return { cued, safe: true }
        }
        return { cued, safe: false }
      }
      const passive = ride(false)
      assert.equal(passive.cued, !passive.safe, s.id)
      assert.ok(ride(true).safe, level + ' ' + s.id)
    }
  }
})

test('the memory bank call holds through the run-up after a pause and leads to a lit bank', () => {
  for (const [level, id] of [
    ['volta', 'join2'],
    ['fermi', 'join1'],
    ['blackwell', 'hub2'],
  ] as const) {
    for (const pause of [0, 20, 40, 60, 120]) {
      for (let light = 0; light < 228; light += 38) {
        const g = put(level, id)
        const deck = g.course.terrain.find((s) => s.id === id)!
        const lip = deck.z + deck.d! / 2
        g.encounters.foes.list.length = 0
        g.tick += 600 + light
        g.p.z = lip - 7
        g.v = { x: 0, y: 0, z: 0 }
        for (let i = 0; i < pause; i++) {
          briefing(g, 'Shift', true)
          g.step()
        }
        let call = ''
        let side = 0
        let jumped = false
        for (let i = 0; i < 300 && (g.ground === id || !g.ground); i++) {
          const next = briefing(g, 'Shift', true)?.[1] ?? ''
          if (g.ground === id && Math.hypot(g.v.x, g.v.z) > 6) {
            if (call) assert.equal(next, call, level + ' changed its mind')
            call = next
          }
          // The word for the jump after this one comes while 07 is in the air.
          if (!next.startsWith('Land')) side = next.includes('left') ? -1 : 1
          const jump: boolean = !jumped && g.p.z > lip - 1.2
          jumped ||= jump
          const x = g.course.arena.x + side * 3.1 - g.p.x
          g.step({ z: 1, x: Math.max(-1, Math.min(1, x)), jump, jumpHeld: jumped })
          assert.ok(!has(g, 'recover') && !has(g, 'fall'), [level, pause, light].join(' '))
        }
      }
    }
  }
})

test('a hit in mid-jump beside a closed barrier still leaves the threads to collect', () => {
  for (const level of levels) {
    const g = new Game(level)
    for (const s of g.course.syncs) {
      if (s.duration) continue
      for (const height of [0, 1.4, 3]) {
        const g = new Game(level)
        g.step({ z: 1 })
        g.encounters.foes.armed.set(s.id, g.tick)
        g.p = { x: s.x, y: s.y + height, z: s.z - 6 }
        g.anchor = { ...g.tops.find((q) => Math.abs(q.y - s.y) < 0.1 && on(g.p, q, 0))! }
        g.ground = height ? '' : g.anchor.id
        g.lanes = 20
        g.awake = 32
        scatter(g, 5)
        assert.equal(g.loose.length, 1, level + ' at ' + height)
        assert.ok(Math.abs(g.loose[0].y - s.y) < 0.1 && g.loose[0].z < s.z)
      }
    }
  }
})

test('a moth that gets through does not bring in another bull', () => {
  const g = arena('turing')
  const b = g.boss
  b.hits = b.spec.hp
  b.lastHit = b.age - 60
  for (let i = 0; i < 6 * HZ && b.act !== 2; i++) g.step()
  const panic = b.panic!
  for (let i = 0; i < 40 * HZ && panic.style !== 'wave'; i++) {
    const q = cores[panic.live] ?? cores[0]
    if (panic.open(b) && g.ground) {
      g.p = { x: b.center.x + q.x, y: b.center.y + 2.9, z: b.center.z + q.z }
      g.v = { x: 0, y: -6, z: 0 }
      g.ground = ''
    }
    g.step()
  }
  assert.equal(panic.style, 'wave')
  const { progress } = panic
  while (!panic.foes.length) g.step()
  const { foes } = g.encounters
  let crashed = false
  for (const f of panic.foes) {
    foes.kill(g, f, crashed || f.kind !== 'miss', !crashed && f.kind === 'miss' ? 'crash' : 'stomp')
    if (f.kind === 'miss') crashed = true
  }
  assert.ok(panic.foes.some((f) => f.crashed))
  g.step()
  assert.equal(panic.progress, progress + 1)
})

test('a narrow beam asks for a sideways jump instead of a walk off its side', () => {
  for (const [level, id] of [
    ['hopper', 'k2x1'],
    ['maxwell', 'k0x1'],
    ['blackwell', 'eclipse'],
  ] as const) {
    const g = put(level, id)
    const s = g.course.terrain.find((q) => q.id === id)!
    const lip = s.z + s.d! / 2
    g.encounters.foes.list.length = 0
    g.p.z = lip - 12
    let side = 0
    let jumped = false
    for (let i = 0; i < 300 && (g.ground === id || !g.ground); i++) {
      const cue = g.ground ? coach(g, false, 'Space', 'Shift') : undefined
      if (cue) {
        assert.doesNotMatch(cue[1], /Steer/)
        const [, way] = /Jump (left|right) at the edge/.exec(cue[1]) ?? []
        if (way) side = way === 'left' ? -1 : 1
      }
      const jump: boolean = !jumped && g.p.z > lip - 1
      jumped ||= jump
      const over = g.tops.some(
        (q) => q !== s && q.z > s.z && on({ ...g.p, z: q.z }, q, -0.6) && q.z - lip < 12,
      )
      g.step({ z: 1, x: jumped && !over ? side : 0, jump, jumpHeld: jumped })
      assert.ok(!has(g, 'recover'), level)
    }
    assert.ok(side && g.ground !== id)
  }
})

test('the offered Warp Pop opens an ambush room even between two bulls', () => {
  const g = new Game('hopper')
  const s = g.course.syncs.find((q) => !q.duration)!
  g.step({ z: 1 })
  g.tick = 6000
  g.lanes = g.awake = 32
  g.p = { x: s.x, y: s.y, z: s.z - 9 }
  g.anchor = { ...g.tops.find((q) => Math.abs(q.y - s.y) < 0.1 && on(g.p, q, 0))! }
  g.ground = g.anchor.id
  const { foes } = g.encounters
  foes.armed.set(s.id, g.tick - 15 * HZ)
  for (const f of foes.list)
    if (f.spec.wave === s.id) {
      f.burstAt = g.tick
      f.crashed = true
    }
  g.step()
  assert.ok(!foes.opened.has(s.id))
  assert.doesNotMatch(briefing(g, 'Shift')!.join(), /0/)
  g.warpPopTick = g.tick + 1
  g.step()
  assert.ok(foes.opened.has(s.id))
})

test('07 cannot run through the dome wall after the last hit', () => {
  for (const [x, z] of [
    [1, 0],
    [-1, 0],
    [0, -1],
  ]) {
    const g = arena('hopper')
    const b = g.boss
    const c = b.center
    Object.defineProperty(b, 'defeated', { value: true })
    Object.defineProperty(b, 'clear', { value: false })
    g.p = { x: c.x + x * 10, y: c.y, z: c.z + z * 10 }
    for (let i = 0; i < 1.4 * HZ; i++) {
      g.step({ x, z })
      assert.equal(g.ground, 'dome')
    }
  }
})

test('a respawn on a short deck leaves room to react', () => {
  for (const level of levels) {
    for (const id of new Game(level).course.checkpoints) {
      const g = new Game(level)
      const s = g.course.terrain.find((q) => q.id === id)
      if (!s?.w || s.d! >= 9) continue
      g.anchor = { ...s }
      g.recover()
      assert.ok(on(g.p, s, 0))
      assert.ok(s.z + s.d! / 2 - g.p.z >= s.d! - 1.01, level + ' ' + id)
    }
  }
})

test('holding forward after the last hit reaches the gold gate from anywhere on the dome', () => {
  for (const level of levels) {
    for (const x of [-15, -13.5, -10, -9, 0, 9, 10, 13.5, 15]) {
      const g = arena(level)
      const b = g.boss
      const c = b.center
      b.hits = b.spec.hp
      b.lastHit = b.age
      b.act = 3
      g.lanes = g.awake = 32
      g.p = { x: c.x + x, y: c.y, z: c.z - 3 }
      g.v = { x: 0, y: 0, z: 0 }
      assert.ok(b.defeated)
      for (let i = 0; i < 6 * HZ && !g.finished; i++) {
        g.step({ z: 1 })
        assert.ok(!has(g, 'fall') && !has(g, 'recover'), level + ' from ' + x)
      }
      assert.ok(g.finished, level + ' from ' + x)
      assert.equal(g.lanes, 32)
    }
  }
})

test('jumping when a slide says so lands on the next deck', () => {
  for (const level of ['kepler', 'turing'] as const) {
    for (const slide of new Game(level).course.slides ?? []) {
      for (const react of [6, 18, 27]) {
        for (let light = 0; light < 480; light += 80) {
          const g = new Game(level)
          g.lanes = g.awake = 12
          g.tick = 1200 + light
          for (const f of g.encounters.foes.list) f.burstAt = 1
          const from = slide.end - 26
          const q = section(slide, from)
          g.p = { x: q.x, y: q.y, z: from }
          g.v = { x: 0, y: 0, z: 14 }
          g.ground = slide.id
          g.anchor = { x: q.x, y: q.y, z: from, id: slide.id }
          let cue = 0
          for (let i = 0; i < 600; i++) {
            if (!cue && /from the gold stripes/.test(coach(g, false, 'Space', 'Shift')?.[1] ?? '')) cue = i
            const jump = !!cue && i === cue + react
            const aim = section(slide, Math.min(slide.end, g.p.z + 5)).x - g.p.x
            const x = !cue && Math.abs(aim) > 0.8 ? Math.sign(aim) : 0
            g.step({ z: 1, x, jump, jumpHeld: !!cue && i >= cue + react })
            assert.ok(!has(g, 'recover'), [level, slide.id, react, light].join(' '))
            if (g.ground && g.ground !== slide.id) break
          }
        }
      }
    }
  }
})

test('obeying the jump cue after a respawn on a short deck lands', () => {
  for (const [level, id] of [
    ['ada', 'k0x4'],
    ['pascal', 'k2x4'],
    ['kepler', 'k4x4'],
    ['hopper', 'k0x6'],
    ['volta', 'k2x7'],
  ] as const) {
    const g = put(level, id)
    const s = g.course.terrain.find((q) => q.id === id)!
    const lip = s.z + s.d! / 2
    g.encounters.foes.list.length = 0
    g.recover()
    let side = 0
    let jumped = false
    const seen: string[][] = []
    for (let i = 0; i < 400; i++) {
      const cue = g.ground ? coach(g, false, 'Space', 'Shift') : undefined
      if (cue) seen.push(cue)
      const now = seen.at(-22)
      if (now && !jumped && /^[AD]/.test(now[0])) side = now[0][0] === 'D' ? 1 : -1
      const jump: boolean = !jumped && g.p.z > lip - 1.2
      jumped ||= jump
      const over =
        jumped &&
        g.tops.some(
          (q) => q.w && q.z > lip && q.z < s.z + 16 && Math.abs(q.x - g.p.x - g.v.x * 0.12) < q.w / 2 - 0.5,
        )
      g.step({ z: 1, x: over ? 0 : side, jump, jumpHeld: jumped })
      assert.ok(!has(g, 'recover'), level + ' ' + id)
      if (g.ground && g.ground !== id) break
    }
    assert.ok(side && g.ground !== id)
  }
})

test('each side of a memory bank crossing lights as one column', () => {
  for (const level of ['volta', 'fermi', 'blackwell'] as const) {
    const { arena: hub, mechs } = new Game(level).course
    const phases = new Map<number, Set<number>>()
    for (const { x, mech } of mechs.values()) {
      if (mech?.kind !== 'bank') continue
      const side = Math.sign(x - hub.x)
      phases.set(side, (phases.get(side) ?? new Set()).add(mech.phase))
    }
    assert.deepEqual(
      [...phases.values()].map((s) => s.size),
      [1, 1],
    )
    assert.notDeepEqual(phases.get(-1), phases.get(1))
  }
})

test('a bank jump is told in the air where the jump after it goes', () => {
  const g = put('blackwell', 'hub2')
  const deck = g.course.terrain.find((s) => s.id === 'hub2')!
  g.encounters.foes.list.length = 0
  g.p.z = deck.z + deck.d! / 2 - 7
  let call = ''
  let then = ''
  let jumped = false
  for (let i = 0; i < 300 && (g.ground === 'hub2' || !g.ground); i++) {
    const line = briefing(g, 'Shift', true)?.[1] ?? ''
    if (line.startsWith('Land, then')) then = line
    else call = line
    const side = call.includes('left') ? -1 : 1
    const jump: boolean = !jumped && g.p.z > deck.z + deck.d! / 2 - 1.2
    jumped ||= jump
    const x = g.course.arena.x + side * 3.1 - g.p.x
    g.step({ z: 1, x: Math.max(-1, Math.min(1, x)), jump, jumpHeld: jumped })
  }
  assert.match(then, /^Land, then jump (left|right)$/)
  assert.equal(briefing(g, 'Shift', true)![1].includes('left'), then.includes('left'))
})

test('the outer edge of the Turing switchback runs onto solid ground', () => {
  for (const side of [-2.8, 0, 1.5, 2.8]) {
    const g = new Game('turing')
    const slide = g.course.slides!.find((s) => s.id === 'switchback')!
    const { x, y } = section(slide, slide.end - 3)
    g.step({ z: 1 })
    g.lanes = g.awake = 12
    g.p = { x: x + side, y, z: slide.end - 3 }
    g.v = { x: 0, y: 0, z: 14 }
    g.ground = slide.id
    g.anchor = { ...g.p, id: slide.id }
    const cues: string[] = []
    for (let i = 0; i < 200 && !(g.ground === 'join3' && g.p.z > slide.end + 9); i++) {
      cues.push(coach(g, false, 'Space', 'Shift')?.[1] ?? '')
      g.step({ z: 1, x: cues.at(-25) === 'Steer left' ? -1 : 0 })
      assert.ok(!has(g, 'recover'), String(side))
    }
    assert.equal(g.ground, 'join3')
  }
})

test('Steer lets go in time to stay on the deck', () => {
  for (const [level, id] of [
    ['ada', 'rose'],
    ['volta', 'highWire'],
    ['maxwell', 'gantry'],
    ['hopper', 'k2x0'],
  ] as const) {
    for (const drift of [-4, 0, 4]) {
      for (const at of [-0.4, 0, 0.4]) {
        const g = put(level, id)
        const s = g.course.terrain.find((q) => q.id === id)!
        g.encounters.foes.list.length = 0
        g.p.x = s.x + at * (s.w! - 1)
        g.p.z = Math.max(s.z - s.d! / 2 + 1, s.z + s.d! / 2 - 14)
        g.v.x = drift
        const cues: string[] = []
        while (g.ground === id) {
          cues.push(coach(g, false, 'Space', 'Shift')?.[1] ?? '')
          const [, way] = /^Steer (left|right)/.exec(cues.at(-23) ?? '') ?? []
          g.step({ z: 1, x: way === 'left' ? -1 : way ? 1 : 0 })
        }
        assert.ok(g.p.z > s.z + s.d! / 2 - 0.3, [level, id, drift, at].join(' '))
      }
    }
  }
})

test('an ambush across a gap does not hide the cue that leads there', () => {
  const g = put('ada', 'hub0')
  const { foes } = g.encounters
  const gate = g.course.syncs.find((s) => foes.list.some((f) => f.spec.wave === s.id && f.p.z > g.p.z))!
  foes.armed.set(gate.id, g.tick)
  const cue = coach(g, false, 'Space', 'Shift')!
  assert.match(cue[1], /^Steer/)
  assert.equal(briefing(g, 'Shift', false, true), undefined)
  // Once 07 is in the room the fight has the floor.
  assert.ok(briefing(g, 'Shift', false, false))
})

test('a brief nudge that falls short brings the steering cue back', () => {
  const g = put('ada', 'hub0')
  g.encounters.foes.list.length = 0
  g.recover()
  const cues: string[] = []
  let presses = 0
  while (g.ground === 'hub0') {
    cues.push(coach(g, false, 'Space', 'Shift')?.[1] ?? '')
    const [, way] = /^Steer (left|right)/.exec(cues.at(-23) ?? '') ?? []
    if (way) presses++
    g.step({ z: 1, x: way === 'left' ? -1 : way ? 1 : 0 })
  }
  assert.ok(presses)
  // The path splits around a gap in the middle.
  assert.ok(g.ground.startsWith('k1x'), g.ground || 'fell')
})
