import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { levels, type Level } from '../src/levels.ts'
import { frames } from './routes.ts'
import { arenaRadius } from '../src/arena.ts'
import { parryTicks, volleyParryTicks } from '../src/counterplay.ts'
import { HZ } from '../src/course.ts'

function arena(level: Level, x: number, z: number, phase = 0) {
  const g = new Game(level)
  const c = g.boss.center
  g.p = { x: c.x + x, z: c.z + z, y: c.y }
  g.tick = 1
  g.ground = 'dome'
  g.anchor = { ...g.p, id: 'dome' }
  g.lanes = g.awake = 32
  g.boss.hits = phase
  return g
}

test('holding Gather cannot parry, releasing for one tick and pressing again can', () => {
  for (const tap of [false, true]) {
    const g = arena('volta', 0, -5)
    for (let i = 0; i < 94; i++) g.step({ gather: !tap || i !== 81 })
    assert.equal(g.lanes, tap ? 32 : 30)
    assert.equal(g.boss.guard, tap)
  }
})

test('one timed tap blocks a whole lateral sweep, then saves one guard for the next attack', () => {
  const g = arena('hopper', -4, 0, 1)
  const b = g.boss
  const events: string[] = []
  while (b.phase < 140) {
    g.step({ gather: b.phase === 71 })
    if (b.phase === 76) assert.equal(b.cue(g).label, 'Side sweep')
    events.push(...g.events.map((e) => e.type))
  }
  assert.equal(events.filter((type) => type === 'parry').length, 1)
  assert.equal(b.guard, true)
  assert.equal(g.lanes, 32)
  while (b.attempts < 2) {
    g.step()
    events.push(...g.events.map((e) => e.type))
  }
  assert.equal(events.filter((type) => type === 'shield').length, 1)
  assert.equal(b.guard, false)
  assert.equal(g.lanes, 32)
  while (b.phase < 140) g.step()
  assert.equal(g.lanes, 30)
})

test('a late tap turns a coolant surge back while a long hold still takes damage', () => {
  for (const tap of [false, true]) {
    const g = arena('maxwell', 0, 0)
    while (!g.boss.hits && !g.boss.attempts)
      g.step({ gather: !tap || g.boss.cue(g).action === 'Jump or tap Gather' })
    assert.equal(g.boss.hits, Number(tap))
    assert.equal(g.lanes, tap ? 32 : 30)
    assert.equal(g.boss.guard, tap)
  }
})

test('a signature uses at most one marked volley and never overlays a precision dodge', () => {
  for (const level of levels) {
    const g = arena(level, 0, -10, 2)
    for (let i = 0; i < (g.hopper ? g.boss.aimTicks : 1); i++) g.step()
    const precision = ['hopper', 'rubin', 'pascal', 'turing', 'blackwell'].includes(level)
    assert.equal(g.boss.volley.length, precision ? 0 : 1, level)
    for (const shot of g.boss.volley) {
      assert.ok(Math.hypot(shot.x, shot.z) <= arenaRadius)
      assert.ok(shot.z <= 5)
      assert.ok(shot.land - shot.start >= parryTicks + 12)
    }
  }
})

test('a moving runner can return the first vent from the dome entrance before the wave arrives', () => {
  const g = arena('maxwell', 0, -11)
  g.boss.step(g)
  const result: string[] = []
  for (const input of frames('32 w,72 wd,1 wdg,55')) {
    g.step(input)
    result.push(...g.events.map((e) => e.type))
  }
  assert.equal(g.boss.hits, 1)
  assert.equal(g.lanes, 32)
  assert.equal(g.boss.attempts, 0)
  assert.deepEqual(
    result.filter((e) => e !== 'warning'),
    ['parry', 'strike'],
  )
})

test('shattering a red icicle earns a guard without counting as a blue crystal', () => {
  const g = arena('kepler', 0, -4)
  const q = g.boss.crystal(1, 1)
  g.p.x = g.boss.center.x + q.x
  g.p.z = g.boss.center.z + q.z
  g.step({ gather: true })
  assert.equal(g.boss.guard, true)
  assert.equal(g.boss.hits, 0)
  assert.equal(g.boss.broken.has(1), true)
  assert.equal(g.lanes, 32)
})

test('a dodge clears a locked bolt without spending a guard or pressing Gather', () => {
  const g = arena('volta', 0, -5)
  let dodges = 0
  for (const i of frames('64 a,50')) {
    g.step(i)
    dodges += g.events.filter((e) => e.type === 'evade').length
  }
  assert.equal(dodges, 1)
  assert.equal(g.lanes, 32)
  assert.equal(g.boss.guard, false)
})

test('a running parry reverses the sweep and launches 07 into the last dive', () => {
  const g = arena('hopper', 0, -11)
  g.boss.staged = false
  g.boss.step(g)
  const events: string[] = []
  for (const input of frames('1 w,34,1 j,129,15 d,10 dg,81,75 wj,240 w')) {
    g.step(input)
    if (g.boss.age === g.boss.reversal) {
      assert.equal(g.boss.hits, 2)
      assert.ok(g.v.y > 0)
      assert.equal(g.boss.cue(g).label, 'Sweep reversed')
    }
    events.push(...g.events.map((e) => e.type))
  }
  assert.ok(g.boss.reversal > 0)
  assert.ok(g.boss.clear)
  assert.equal(g.lanes, 32)
  assert.deepEqual(
    events.filter((e) => ['strike', 'parry'].includes(e)),
    ['strike', 'parry', 'strike', 'strike'],
  )
})

test('an early press misses, locks the guard briefly and never turns the threat mint', () => {
  const g = arena('volta', 0, -5)
  for (let i = 0; i < 30; i++) g.step({ gather: i === 29 })
  assert.equal(g.boss.deflecting, true)
  assert.equal(g.boss.covers(g.boss.volley[0]), false)
  assert.match(g.boss.cue(g).action, /amber/)
  for (let i = 30; i < 83; i++) g.step({ gather: i === 82 })
  assert.equal(g.boss.recharging, true)
  assert.equal(g.boss.deflecting, false)
  assert.equal(g.boss.cue(g).action, 'Too early · Dodge!')
  while (g.boss.phase < 94) g.step()
  assert.equal(g.lanes, 30)
})

test('a single tap inside the window still parries', () => {
  const g = arena('volta', 0, -5)
  for (let i = 0; i < 83; i++) g.step({ gather: i === 82 })
  assert.equal(g.boss.cue(g).action, 'Parry ready')
  for (let i = 0; i < 12; i++) g.step()
  assert.equal(g.lanes, 32)
  assert.equal(g.boss.recharging, false)
})

test('the first amber frame and contact itself both accept a single Gather tap', () => {
  assert.equal(volleyParryTicks, HZ / 2)
  for (const level of ['volta', 'kepler', 'ampere', 'tesla', 'fermi', 'maxwell'] as const) {
    for (const delay of [0, volleyParryTicks - 1]) {
      const g = arena(level, level === 'maxwell' ? 6 : 0, level === 'maxwell' ? -1 : -3)
      const b = g.boss
      g.step()
      const [shot] = b.volley
      while (shot.land - b.phase > volleyParryTicks + 1) g.step()
      assert.match(b.cue(g).action, /wait for amber/, level)
      g.step()
      assert.match(b.cue(g).action, /tap Gather/i, level)
      for (let i = 0; i < volleyParryTicks; i++) {
        g.step({ gather: i === delay })
        if (i === delay) assert.ok(b.covers(shot), level)
      }
      assert.equal(shot.parried, true, level)
      assert.equal(g.lanes, 32, level)
    }
  }
})

test('Arc Flash accepts Gather on contact and holds the orb until Spread', () => {
  const g = arena('volta', 0, -3, 0)
  const b = g.boss
  b.phase = 180
  g.step({ gather: true })
  assert.ok(b.caught)
  assert.equal(b.cue(g).action, 'Spread to fire')
  for (let i = 0; i < 24; i++) g.step({ gather: true })
  assert.equal(b.hits, 0)
  for (let i = 0; i < 14; i++) g.step()
  assert.equal(b.hits, 1)
  assert.equal(g.lanes, 32)
})

test('an early guard that expires before a flare cannot be refreshed on amber', () => {
  for (const held of [false, true]) {
    const g = arena('maxwell', 6, -1)
    const b = g.boss
    g.step()
    const shot = b.volley[0]
    while (shot.land - b.phase > parryTicks) {
      g.step({ gather: b.phase === 44 || (held && b.phase > 44) })
    }
    assert.ok(b.deflecting && !b.covers(shot))
    assert.equal(b.cue(g).action, 'Too early · Dodge!')
    while (b.phase < shot.land) g.step({ x: -1, gather: held })
    assert.equal(g.lanes, 32)
  }
})

test('Arc Flash marks a lightning strike in Overdrive that a timed Gather can parry', () => {
  for (const parry of [false, true]) {
    const g = arena('volta', 0, -6, 2)
    const b = g.boss
    b.act = 3
    g.step()
    const [shot] = b.volley
    assert.ok(shot && shot.land - shot.start > parryTicks)
    while (b.phase < shot.land) g.step({ gather: parry && b.phase === shot.land - 10 })
    assert.equal(shot.parried, parry)
    assert.equal(g.lanes, parry ? 32 : 30)
  }
})

test('Surge fires from the surviving fist in Overdrive while the visor is exposed', () => {
  for (const broken of [0, 1]) {
    const g = arena('ampere', broken ? 5 : -5, -6, 2)
    g.boss.act = 3
    g.boss.broken.add(broken)
    g.step()
    const [shot] = g.boss.volley
    assert.equal(shot.fromX, broken ? -5 : 5)
    assert.ok(g.boss.ramTarget(2))
    for (let t = shot.start; t < shot.land; t++) g.step()
    assert.equal(g.lanes, 30)
  }
})

test('in front of Arc Flash the catch hint survives the lightning warning', () => {
  const g = arena('volta', 0, 3)
  for (let i = 0; i < 100; i++) {
    g.step()
    assert.equal(g.boss.cue(g).action, 'Gather to catch')
  }
})

test('Blackout gives one order while baiting a shot at a gold tower', () => {
  const g = arena('blackwell', 0, -6)
  for (let i = 1; i < 132; i++) {
    g.step()
    assert.equal(g.boss.cue(g).action, 'Hold here until lock')
  }
  g.step()
  assert.equal(g.boss.cue(g).action, 'Dodge!')
})

test('Icefall locks once, leaves time to jump or parry, and punishes waiting', () => {
  for (const move of ['wait', 'jump', 'parry', 'skate']) {
    const g = arena('kepler', 0, -2)
    const b = g.boss
    g.step()
    const [shot] = b.volley
    assert.deepEqual([shot.x, shot.z], [0, -2])
    while (b.phase < shot.land) {
      const react = shot.land - b.phase === 36
      if (react) assert.equal(b.cue(g).label, 'Icefall')
      g.step({
        x: move === 'skate' && b.phase >= 20 ? -1 : 0,
        jump: move === 'jump' && react,
        jumpHeld: move === 'jump',
        gather: move === 'parry' && react,
      })
    }
    assert.deepEqual([shot.x, shot.z], [0, -2])
    assert.equal(shot.parried, move === 'parry')
    assert.equal(b.guard, move === 'parry')
    assert.equal(g.lanes, move === 'wait' ? 30 : 32, move)
    assert.equal(b.hits, 0)
  }
})

test('Frostbite repeats Icefall faster in Overdrive without stacking chargers', () => {
  const intervals = []
  for (const act of [1, 3] as const) {
    const g = arena('kepler', 0, -2, act === 1 ? 1 : 2)
    const b = g.boss
    b.act = act
    const casts = []
    const events = []
    for (let i = 0; i < 300; i++) {
      g.step()
      if (b.volley[0]?.start === b.phase) casts.push(b.phase)
      events.push(...g.events.map((e) => e.type))
    }
    assert.ok(casts.length >= 2)
    intervals.push(casts[1] - casts[0])
    assert.equal(events.filter((e) => e === 'summon').length, 1)
    assert.ok(events.includes('warning') && events.includes('hit'))
    assert.equal(b.broken.size, 0)
  }
  assert.ok(intervals[1] < intervals[0])
})

test('skating through the final blue crystal cancels the turret, its packet and the next Icefall', () => {
  const g = arena('kepler', 0, -2, 2)
  const b = g.boss
  b.broken = new Set([0, 2])
  for (let i = 0; i < 185; i++) g.step()
  const foes = g.encounters.foes
  assert.equal(foes.packets.length, 1)
  assert.equal(foes.packets[0].owner?.kind, 'scoreboard')
  assert.ok(b.volley[0].land > b.phase)
  const q = b.crystal(4)
  g.p = { x: b.center.x + q.x, z: b.center.z + q.z, y: b.center.y }
  g.v.x = 10
  g.tight = 1
  g.step({ x: 1, gather: true })
  assert.ok(b.switching)
  assert.equal(b.volley.length, 0)
  assert.equal(foes.packets.length, 0)
  assert.ok(foes.list.every((f) => f.spec.y < b.center.y || f.dead))
})

test('Surge stamps a Thread Block on a timed parry, never on a long hold', () => {
  for (const tap of [false, true]) {
    const g = arena('ampere', 0, -3)
    for (let t = 0; t < 94; t++) {
      g.step({ gather: !tap || g.boss.cue(g).action === 'Tap Gather to forge' })
    }
    assert.equal(g.boss.guard, tap)
    assert.equal(!!g.mega, tap)
    assert.equal(g.lanes, tap ? 32 : 30)
    assert.equal(g.boss.hits, 0)
  }
})

test('Riptide accepts a charged valve reversal in either wave direction, including overdrive', () => {
  for (const hits of [2, 3]) {
    const g = arena('maxwell', 0, 0, hits)
    const b = g.boss
    if (hits === 3) b.act = 3
    while (!b.valveOpen && g.tick < 180) {
      g.step({ gather: true })
      if (!b.valveOpen) assert.equal(b.cue(g).action, 'Hold for the valve')
    }
    assert.ok(g.coherence.popReady)
    assert.equal(b.cue(g).action, 'Spread now!')
    g.step({})
    assert.equal(b.hits, hits + 1)
    assert.equal(g.lanes, 32)
    assert.equal(b.valveOpen, false)
  }
})

test('Riptide needs a full Pop, an open valve and a runner inside it', () => {
  for (const [x, start, release] of [
    [3, 0, 105],
    [0, 0, 93],
    [0, 42, 105],
  ]) {
    const g = arena('maxwell', x, 0, 3)
    g.boss.act = 3
    for (let i = 0; i < release; i++) g.step({ gather: i >= start })
    assert.equal(g.boss.valveOpen, release === 105)
    assert.equal(g.coherence.popReady, start === 0)
    assert.notEqual(g.boss.cue(g).action, 'Spread now!')
    g.step({})
    assert.equal(g.boss.hits, 3)
  }
})
