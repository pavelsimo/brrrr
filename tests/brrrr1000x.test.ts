import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { Chain } from '../src/chain.ts'
import { levels, worlds, courses } from '../src/levels.ts'
import { tflops, tier, paceTarget } from '../src/medals.ts'
import { HZ, speed } from '../src/course.ts'
import { liftTicks } from '../src/arena.ts'
import { powerUpTicks } from '../src/boss.ts'

test('3-World campaign has all 12 courses with Tesla first and Ada Lovelace finale', () => {
  assert.equal(worlds.length, 3)
  assert.equal(levels[0], 'tesla')
  assert.equal(levels.at(-1), 'ada')
  const flat = worlds.flatMap((w) => [...w.courses])
  assert.deepEqual(flat, [...levels])
})

test('Shared Memory protects Clean Chain and Warp Pop builds it', () => {
  const g = new Game('tesla')
  const chain = new Chain()
  g.events = [{ type: 'warpPop', value: 1 }]
  assert.equal(chain.update(g), true)
  assert.equal(chain.count, 1)
  g.events = [{ type: 'shared', value: 2 }]
  chain.update(g)
  assert.equal(chain.count, 1)
})

test('Variable jump height gives a crisper short hop when jump is released early', () => {
  const shortHop = new Game('tesla')
  const fullJump = new Game('tesla')
  shortHop.step({ z: 1, jump: true, jumpHeld: true })
  fullJump.step({ z: 1, jump: true, jumpHeld: true })
  let maxShort = 0,
    maxFull = 0
  for (let i = 0; i < 60; i++) {
    shortHop.step({ z: 1, jumpHeld: i < 6 })
    fullJump.step({ z: 1, jumpHeld: true })
    maxShort = Math.max(maxShort, shortHop.p.y)
    maxFull = Math.max(maxFull, fullJump.p.y)
  }
  assert.ok(maxFull > maxShort + 0.5, `Expected full jump (${maxFull}) > short hop (${maxShort})`)
})

test('Bug Bash runs at full speed and accelerates per bashed bug instead of halving speed', () => {
  const g = new Game('tesla')
  const mask = g.course.terrain.find((s) => s.id.startsWith('mask'))!
  g.p = { x: mask.x, y: mask.y, z: mask.z - 12 }
  g.ground = mask.id
  g.branch = mask
  g.lanes = 32
  for (let i = 0; i < 40; i++) g.step({ z: 1 })
  assert.ok(g.v.z >= speed - 0.1, `Bug Bash speed ${g.v.z} must not drop below ${speed}`)
})

test('Full-length courses keep a brisk pace target and fast boss entry', () => {
  const runs = JSON.parse(readFileSync(new URL('./pilot/clears.json', import.meta.url), 'utf8'))
  assert.ok(liftTicks <= 100)
  assert.ok(powerUpTicks <= HZ)
  for (const id of levels) {
    const clear = runs[id].ticks / HZ
    assert.ok(
      paceTarget(id) >= clear && paceTarget(id) <= clear * 1.35,
      `${id} pace target ${paceTarget(id)}s`,
    )
    assert.ok(courses[id].terrain.length > 5)
  }
})

test('TFLOPS arcade score and BRRRR/Gold/Silver/Bronze tiers scale cleanly', () => {
  const goldTicks = paceTarget('tesla') * HZ
  assert.equal(tier('tesla', Math.round(goldTicks * 0.8), 32), 'BRRRR')
  assert.equal(tier('tesla', Math.round(goldTicks * 0.95), 32), 'Gold')
  assert.equal(tier('tesla', Math.round(goldTicks * 1.15), 28), 'Silver')
  assert.equal(tier('tesla', Math.round(goldTicks * 1.35), 16), 'Bronze')
  const high = tflops('tesla', Math.round(goldTicks * 0.85), 32, 16, 4)
  const low = tflops('tesla', Math.round(goldTicks * 1.4), 12, 2, 0)
  assert.ok(high > 10000 && high > low * 2)
})
