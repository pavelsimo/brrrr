import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { Tutorial } from '../src/tutorial.ts'

test('real-time tutorial never freezes midair and teaches Gather, Warp Pop, and live stomp', () => {
  const g = new Game('hopper', { bossIntro: true })
  const guide = new Tutorial()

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
