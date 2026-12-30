import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ } from '../src/course.ts'
import { Game } from '../src/sim.ts'
import { Tutorial } from '../src/tutorial.ts'
import { frames } from './routes.ts'

test('real-time tutorial never freezes midair and teaches Gather, Warp Pop, and live stomp', () => {
  const g = new Game('hopper', { bossIntro: true })
  const guide = new Tutorial()
  guide.prepare(g)

  // Runs in real time immediately on forward input
  for (let i = 0; i < 230; i++) {
    g.step(guide.input({ z: 1 }))
    guide.update(g)
  }
  assert.equal(guide.stage, 'turn')
  assert.equal(g.lanes, 16)

  // Turn left onto the PCIe rail
  for (let i = 0; i < 650 && (guide.stage as string) !== 'launch'; i++) {
    g.step(guide.input({ x: -1 }))
    guide.update(g)
  }
  assert.equal(guide.stage as string, 'launch')
  assert.equal(g.dock, '02')

  // Never returns undefined (no frozen QTE)
  assert.ok(guide.input({ z: 1, gather: true }))

  // Teach tap-to-toggle by default and respect the optional hold setting.
  guide.stage = 'gather'
  assert.equal(guide.prompt(true, 'Jump', 'Gather')[1], 'Tap Gather')
  assert.equal(guide.prompt(true, 'Jump', 'Gather', true)[1], 'Jump')
  assert.equal(guide.prompt(false, 'Space', 'Shift', false, true)[1], 'Hold Shift')
  guide.stage = 'pop'
  assert.equal(guide.prompt(true, 'Jump', 'Gather', true)[1], 'Tap Blast')
  assert.equal(guide.prompt(false, 'Space', 'Shift', true)[1], 'Tap Shift')
  assert.equal(guide.prompt(false, 'Space', 'Shift', true, true)[1], 'Release Shift')

  for (const stage of ['gather', 'pop'] as const) {
    guide.stage = stage
    assert.deepEqual(guide.prompt(false, 'Space', 'Shift', true, false, true).slice(1, 3), [
      'Tap Shift',
      'Too hot!',
    ])
  }
  guide.stage = 'stomp'
  const [, key, action] = guide.prompt(false, 'Space', 'Shift')
  assert.equal(key, 'WASD')
  assert.match(action, /gold spring/)

  // Entering dome stage warps cleanly to 1-HP Deadlock
  guide.stage = 'dome'
  guide.update(g)
  assert.equal(g.lanes, 32)
  assert.equal(g.boss.spec.hp, 1)
  assert.equal(guide.stage, 'lift')
})

for (const turn of [180, 195, 550]) {
  test('the complete tutorial accepts a turn at tick ' + turn + ' and waits for real actions', () => {
    const g = new Game('hopper')
    const guide = new Tutorial()
    guide.prepare(g)
    const seen = new Set<string>()
    let ready = 0
    for (let i = 0; i < 3200; i++) {
      const stage = guide.stage
      let action: import('../src/sim.ts').Input = i < turn ? { z: 1 } : i < turn + 90 ? { x: -1 } : { z: 1 }
      if (stage === 'gather' && g.p.z >= 52.5) {
        ready++
        if (ready > 180) action = { z: 1, jump: g.gathering && g.ground === 'bus', gather: true }
      }
      if (stage === 'pop') action = { z: 1, jump: g.p.z >= 64 && !!g.ground, gather: g.p.z < 64 }
      if (stage === 'stomp')
        action = { z: g.p.z < g.boss.center.z ? 1 : 0, jump: g.p.z > g.boss.center.z - 5 && !!g.ground }
      g.step(guide.input({ ...action, jumpHeld: !!action.jump }))
      guide.update(g)
      for (const event of g.events) seen.add(event.type)
      if (guide.stage === 'finish') break
    }
    assert.ok(ready > 180)
    for (const event of ['rail', 'warpPop', 'strike', 'clear']) assert.ok(seen.has(event), event)
    assert.equal(guide.stage, 'finish')
  })
}

test('following just the displayed keys with a reaction delay gets the whole crew home', () => {
  for (const delay of [0, HZ / 4, HZ / 2, (3 * HZ) / 4]) {
    const game = new Game('hopper', { bossIntro: true })
    const guide = new Tutorial()
    guide.prepare(game)
    // Hold directions, tap actions once per cue. Never inspect the route or
    // the player position to decide when to turn, gather or jump.
    const cues: string[] = []
    let previous = ''
    let gathered = false
    for (let tick = 0; tick < 40 * HZ && !game.finished; tick++) {
      const key = game.boss.charging ? '' : guide.prompt(false, 'Space', 'Shift', gathered)[1]
      cues.push(key)
      const cue = cues[tick - delay] ?? ''
      const tap = cue !== previous
      if (tap && cue === 'Tap Shift') gathered = !gathered
      const jump = tap && cue === 'Space'
      const x = cue === 'A / ←' ? -1 : cue === 'D / →' ? 1 : 0
      const z = cue === 'W / ↑' ? 1 : cue === 'S / ↓' ? -1 : 0
      game.step(guide.input({ x, z, gather: gathered, jump, jumpHeld: jump }))
      guide.update(game)
      previous = cue
    }
    assert.ok(game.finished, `stuck on ${guide.stage} with ${delay} ticks of delay`)
    assert.equal(game.recoveries, 0)
    assert.equal(game.lanes, 32)
  }
})

function practice() {
  const game = new Game('hopper', { bossIntro: true })
  const guide = new Tutorial()
  guide.prepare(game)
  const run = (script: string) => {
    for (const action of frames(script)) {
      game.step(guide.input(action))
      guide.update(game)
      assert.equal(game.recoveries, 0)
      assert.equal(game.lanes, game.awake)
      assert.equal(game.fallen.length, 0)
      if (game.practicingFormation) assert.ok(!game.landingVote?.risk)
    }
  }
  run('220 w,90 a,430 w')
  assert.equal(game.ground, 'bus')
  return { game, guide, run }
}

test('one jump tap per gap clears the tutorial through the finish with all 32 threads', () => {
  const { game, guide, run } = practice()
  run('420 w')
  assert.ok(game.p.z > 55)
  run('24 g,1 gj,179 gt')
  assert.equal(game.ground, 'link')
  assert.equal(guide.stage, 'pop')
  run('30,1 j,155 t')
  assert.equal(game.warpPops, 1)
  assert.equal(guide.stage, 'lift')
  assert.equal(game.practicingFormation, false)
  run('178 w,35 w,1 j,100 t,500 w')
  assert.ok(game.finished)
  assert.equal(game.lanes, 32)
})

test('jumping from the tunnel exit waits for the highway landing before prompting the practice jump', () => {
  const game = new Game('hopper')
  const guide = new Tutorial()
  guide.prepare(game)
  const run = (script: string) => {
    for (const action of frames(script)) {
      game.step(guide.input(action))
      guide.update(game)
    }
  }
  run('60 w,190,20 d,64 wgb,93 agb,97 wgb,125 w,30 wgb,1 wj')
  assert.equal(game.anchor.id, '04')
  assert.equal(game.ground, '')
  assert.equal(guide.stage, 'launch')
  run('70 wt')
  assert.equal(game.ground, 'bus')
  assert.equal(guide.stage, 'gather')
  run('1 gj,210 gt')
  assert.equal(game.ground, 'link')
  assert.equal(game.recoveries, 0)
})

test('jumping before Gather allows a late Pop on the second landing without a reset', () => {
  const { game, guide, run } = practice()
  run('1 j,420 wt')
  assert.equal(game.ground, 'link')
  assert.ok(game.p.z > 66)
  run('1 j,180 wt')
  assert.equal(game.ground, 'link2')
  assert.equal(guide.prompt(false, 'Space', 'Shift')[1], 'Tap Shift')
  run('40 g')
  assert.equal(guide.prompt(false, 'Space', 'Shift', true)[2], 'Keep charging')
  run('760 g')
  assert.equal(game.coherence.popReady, true)
  assert.equal(guide.prompt(false, 'Space', 'Shift', true, true)[1], 'Release Shift')
  run('2')
  assert.equal(guide.stage, 'lift')
  assert.equal(game.warpPops, 1)
})

test('clearing the practice lane leaves the Hopper race intact', () => {
  const race = new Game('hopper')
  const practice = new Game('hopper')
  new Tutorial().prepare(practice)
  for (const g of [practice, race, new Game('hopper')]) {
    const guided = g === practice
    assert.equal(g.breakers.targets.length === 0, guided)
    assert.equal(g.encounters.bots.length === 0, guided)
    assert.equal(g.encounters.items.length === 0, guided)
    assert.equal(
      g.encounters.hazards.locks.every((lock) => lock.broken),
      guided,
    )
  }
})

test('the rail previews each lean and a held turn cannot walk off the launch pad', () => {
  const g = new Game('hopper')
  const guide = new Tutorial()
  guide.prepare(g)
  const leans = new Set<string>()
  for (const action of frames('220 w,600 a')) {
    g.step(guide.input(action))
    guide.update(g)
    if (g.rail >= 0) leans.add(guide.prompt(false, 'Space', 'Shift')[1])
  }
  assert.deepEqual([...leans], ['A / ←', 'D / →', 'W / ↑'])
  assert.equal(g.ground, '02')
  assert.equal(guide.prompt(true, 'Jump', 'Gather')[1], 'Stick ↑')
  for (let i = 0; i < 20; i++) {
    g.step(guide.input({ x: -0.5, z: 0.6 }))
    guide.update(g)
  }
  assert.equal(g.ride?.kind, 'catapult')
  assert.equal(g.recoveries, 0)
})

function showdown(anticipate = false) {
  const game = new Game('hopper', { bossIntro: true })
  const guide = new Tutorial()
  guide.prepare(game)
  guide.stage = 'dome'
  guide.update(game)
  const run = (script: string) => {
    for (const action of frames(script)) {
      game.step(guide.input(action))
      guide.update(game)
    }
  }
  for (let n = 0; n < 300 && !game.boss.age; n++) {
    if (anticipate && game.boss.charge >= 0.8) {
      run('1 j')
      anticipate = false
    } else run('1')
  }
  assert.equal(game.boss.age, 1)
  return { game, guide, run }
}

test('a late power-up tap is remembered without skipping the dive or needing a second press', () => {
  const { game, run } = showdown(true)
  assert.equal(game.boss.charge, 1)
  assert.equal(game.boss.hits, 0)
  run('120 t')
  assert.equal(game.boss.defeated, true)
})

test('a quick tap in the wind-up can stomp and the cue changes on impact', () => {
  const { game, guide, run } = showdown()
  assert.equal(guide.prompt(false, 'Space', 'Shift')[1], 'Space')
  run('8')
  assert.equal(guide.prompt(false, 'Space', 'Shift')[1], 'Space')
  assert.equal(guide.prompt(true, 'A', 'X')[1], 'A')
  run('1 j,54 t')
  assert.equal(game.eyeLanding?.hit, true)
  assert.equal(guide.prompt(true, 'Jump', 'Gather')[1], '✓')
  run('40 t')
  assert.equal(game.boss.defeated, true)
  assert.equal(game.boss.clear, false)
  assert.match(guide.prompt(false, 'Space', 'Shift')[2], /Deadlock down/)
})

test('a late jump never promises a stomp and a half-strength touch drag reaches the recovery spring', () => {
  const { game, guide, run } = showdown()
  run('72,1 j')
  assert.ok(!game.eyeLanding?.hit)
  assert.notEqual(guide.prompt(true, 'Jump', 'Gather')[2], 'Right on target!')
  run('76 t')
  assert.equal(guide.prompt(true, 'Jump', 'Gather')[1], 'Stick ↓')
  for (let i = 0; i < 72 && !game.flight; i++) {
    game.step(guide.input({ z: -0.5, brake: true }))
    guide.update(game)
  }
  assert.ok(game.flight)
  run('120')
  assert.ok(game.boss.defeated)
})

test('a missed stomp offers a reachable spring and leaves the player in control', () => {
  const { game, guide, run } = showdown()
  run('140')
  assert.equal(game.boss.hits, 0)
  assert.ok(guide.spring)
  assert.equal(guide.prompt(false, 'Space', 'Shift')[1], 'S / ↓')
  assert.equal(guide.prompt(true, 'Jump', 'Gather')[1], 'Stick ↓')
  run('50 s')
  assert.ok(game.flight)
  assert.equal(guide.spring, undefined)
  assert.equal(guide.prompt(false, 'Space', 'Shift')[1], '✓')
  run('300')
  assert.ok(game.boss.clear)
  assert.equal(game.finished, false)
  run('400 w')
  assert.ok(game.finished)
})

test('partial touch input reaches the rail and releasing the stick still stops movement', () => {
  const game = new Game('hopper')
  const guide = new Tutorial()
  guide.prepare(game)
  const press = (count: number, x: number, z: number) => {
    for (let i = 0; i < count; i++) {
      game.step(guide.input({ x, z, brake: Math.hypot(x, z) > 0 }))
      guide.update(game)
    }
  }
  press(12, 0.1, 0.45)
  press(20, 0, 0)
  assert.equal(game.currentSpeed, 0)
  press(225, 0.1, 0.45)
  assert.equal(guide.stage, 'turn')
  press(120, -0.45, -0.1)
  assert.ok(game.rail >= 0)
  assert.equal(game.recoveries, 0)
})

test('the guide explains practice assists and handles a release before the gold ring', () => {
  const { guide, run } = practice()
  run('24 g')
  assert.match(guide.prompt(true, 'Jump', 'Gather', true)[3], /practice.*run-up/)
  run('15')
  assert.equal(guide.prompt(false, 'Space', 'Shift')[2], 'Gather again')
  run('24 g,1 gj,180 gt')
  for (const [pad, key, cue] of [
    [true, 'Gather', 'Tap Blast'],
    [true, 'X', 'Tap X'],
    [false, 'Shift', 'Tap Shift'],
  ] as const) {
    const [, button, action] = guide.prompt(pad, 'Jump', key, true)
    assert.equal(button, cue)
    assert.equal(action, 'Spread for a Warp Pop')
  }
})
