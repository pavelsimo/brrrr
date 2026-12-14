import { test } from 'node:test'
import assert from 'node:assert/strict'
import { returnTicks, lockTick, blastTick, shuffled, trap } from '../src/boss.ts'
import { Game } from '../src/sim.ts'
import { levels, type Level } from '../src/levels.ts'
import { runs } from './overdrive-routes.ts'
import { frames } from './routes.ts'

function practice(level: Level) {
  const g = new Game(level)
  const b = g.boss
  assert.equal(b.overdrive, false)
  b.overdrive = true
  const c = b.center
  g.p = { x: c.x, y: c.y, z: c.z - 11 }
  g.anchor = { ...g.p, id: 'dome' }
  g.ground = 'dome'
  g.awake = g.lanes = 32
  b.step(g)
  return g
}

for (const level of levels) {
  test('Overdrive clears ' + level + ' with all 32 lanes on the first attempt', () => {
    const g = practice(level)
    const b = g.boss
    const hits: number[] = []
    let clears = 0,
      cores = 0
    for (const input of frames(runs[level])) {
      g.step(input)
      for (const event of g.events) {
        if (event.type === 'strike') {
          hits.push(event.value)
          assert.equal(b.contactAge, 0)
          if (level === 'volta') assert.equal(b.age - b.lastHit, returnTicks)
          if (level === 'ampere') assert.equal(g.mega, false)
        }
        if (event.type === 'mega') cores++
        if (event.type === 'clear') clears++
      }
      const { progress } = b.cue(g)
      assert.ok(progress >= 0 && progress <= 1)
    }
    assert.ok(b.clear)
    assert.equal(clears, 1)
    assert.deepEqual(
      hits,
      Array.from({ length: b.spec.hp }, (_, i) => i + 1),
    )
    assert.equal(b.attempts, 0)
    assert.equal(g.lanes, 32)
    if (level === 'ampere') assert.equal(cores, 3)
  })
}

test('releasing an Overdrive orb away from the relay loses the charge', () => {
  const g = practice('volta')
  for (const i of frames('70 wa,140 g')) g.step(i)
  assert.ok(g.boss.caught)
  for (const i of frames('30')) g.step(i)
  assert.equal(g.boss.hits, 0)
  assert.equal(g.boss.caught, 0)
  assert.equal(g.boss.attempts, 1)
})

test('orbiting towers freeze for the entire time between lock and blast', () => {
  const g = practice('blackwell')
  const b = g.boss
  const from = b.tower(1)
  while (b.phase < lockTick) g.step({ z: 1 })
  const locked = b.tower(1)
  assert.notDeepEqual(locked, from)
  while (b.phase < blastTick - 1) {
    g.step()
    assert.deepEqual(b.tower(1), locked)
  }
  g.step()
  assert.deepEqual(b.tower(1), locked)
  g.step()
  assert.notDeepEqual(b.tower(1), locked)
})

test('an early jump between shuffles cannot hit any moth', () => {
  const g = practice('turing')
  for (const i of frames('100 wd,40 w,13,67 a,65 j')) g.step(i)
  assert.ok(g.boss.phase > shuffled && g.boss.phase < g.boss.shuffled)
  assert.equal(g.boss.hits, 0)
  assert.equal(g.boss.attempts, 0)
  assert.equal(g.lanes, 32)
})

test('the final relay bolt reaches the visor before the first pair of lanes merges', () => {
  const g = practice('volta')
  const b = g.boss
  const sums = new Set<number>()
  for (const input of frames(runs.volta)) {
    g.step(input)
    if (!b.defeated) continue
    if (b.contactAge < 0) {
      assert.equal(b.cue(g).label, 'Return shot')
      assert.equal(b.collapse, 0)
    } else {
      sums.add(b.reducing)
      assert.equal(b.cue(g).progress, b.collapse)
    }
  }
  assert.deepEqual([...sums], [32, 16, 8, 4, 2, 1])
  assert.equal(b.collapse, 1)
})

test('the crown trap hits once at the marked spot, even if the player jumps in place', () => {
  for (const overdrive of [true, false]) {
    const g = practice('turing')
    const b = g.boss
    b.overdrive = overdrive
    while (b.phase < trap.start) g.step({ z: 1 })
    if (overdrive) assert.equal(b.cue(g).action, 'Run clear!')
    const lock = { ...b.lock }
    while (b.phase < trap.fire - 1) g.step({ jump: b.phase === trap.fire - 30 })
    assert.deepEqual(b.lock, lock)
    assert.equal(g.lanes, 32)
    assert.ok(g.p.y > b.center.y + 1)
    g.step()
    assert.equal(g.lanes, overdrive ? 30 : 32)
    assert.equal(b.hits, 0)
  }
})
