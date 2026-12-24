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
  assert.equal(guide.prompt(true, 'Jump', 'Gather', true)[1], 'Tap Spread')
  assert.equal(guide.prompt(false, 'Space', 'Shift', true)[1], 'Tap Shift')
  assert.equal(guide.prompt(false, 'Space', 'Shift', true, true)[1], 'Release Shift')

  // Entering dome stage warps cleanly to 1-HP Deadlock
  guide.stage = 'dome'
  guide.update(g)
  assert.equal(g.lanes, 32)
  assert.equal(g.boss.spec.hp, 1)
  assert.equal(guide.stage, 'lift')
})
