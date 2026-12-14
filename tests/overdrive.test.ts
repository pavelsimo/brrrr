import { test } from 'node:test'
import assert from 'node:assert/strict'
import { returnTicks, lockTick, blastTick, shuffled } from '../src/boss.ts'
import { Game } from '../src/sim.ts'
import { levels, type Level } from '../src/levels.ts'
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

// Full keyboard runs from the practice spawn, including bounce, braking and recovery.
// Each line uses ordinary input only. No mid-fight position or clock adjustments.
const runs: Record<Level, string> = {
  rubin: '71 wd,25 w,112 g,101 a,104 j,102 d,200 g',
  hopper: '59 wa,21 wj,150,15 s,35,20 j,130,37 wdj,180',
  volta: '70 wa,140 g,56 wdg,56 dg,25,49 d,147 g,56 wag,56 ag,25,160 g,56 sdg,56 dg,180',
  ampere: '51 w,77 wa,10 s,75 sd,40 d,75 w,62 sa,73 s,150 w,120',
  blackwell: '30 w,173,54 aw,51 w,195,112 d,17 w,171,97 s,120',
  kepler: '40 wdg,95 wg,49 wag,115 wg,40 sg,194 sjg,120',
  maxwell: '110 w,21,20 j,146,20 j,138,20 j,133,20 j,180',
  pascal: '60 wa,27 w,100 wd,27 ds,26 s,38 w,67 wa,55 s,96 wa,150',
  turing: '120 w,270,120 j,60 d,210,120 j,120 a,150,120 j',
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
  for (const i of frames('100 wd,40 w,80,65 j')) g.step(i)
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
