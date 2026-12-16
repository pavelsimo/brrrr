import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { frames, rally } from './routes.ts'

function practice() {
  const g = new Game('hopper')
  const b = g.boss
  g.p = { ...b.center, z: b.center.z - 11 }
  g.anchor = { ...g.p, id: 'dome' }
  g.ground = 'dome'
  g.lanes = g.awake = 32
  b.step(g)
  return g
}

test('return, reversal and eye stomp deliver 32 lanes without damage', () => {
  const g = practice()
  const b = g.boss
  const hits: number[] = []
  const parries: number[] = []
  for (const i of frames(rally)) {
    g.step(i)
    for (const e of g.events) {
      if (e.type === 'strike') hits.push(b.age)
      if (e.type === 'parry') parries.push(b.age)
    }
  }
  assert.ok(g.finished && b.clear)
  assert.equal(g.lanes, 32)
  assert.equal(b.lastDamage, -999)
  assert.equal(parries.length, 2)
  assert.equal(hits.length, 3)
  assert.equal(hits[0], parries[0] + 42)
  assert.equal(hits[0], b.wheelHit)
  assert.equal(hits[1], b.reversal)
  assert.equal(b.wheel, undefined)
})

test('the wheel locks before release, bounces twice and passes a sidestepping player', () => {
  const g = practice()
  const b = g.boss
  for (const i of frames('20 w,30,50 d,300')) g.step(i)
  const w = b.wheel!
  const lock = [w.aimX, w.aimZ]
  const contacts: number[] = []
  for (const i of frames('80 a,100')) {
    g.step(i)
    if (w.age === 145 || w.age === 192) contacts.push(w.y)
    assert.deepEqual([w.aimX, w.aimZ], lock)
  }
  assert.deepEqual(contacts, [1.52, 1.52])
  assert.equal(b.attempts, 1)
  assert.equal(b.hits, 0)
  assert.equal(g.lanes, 32)
  assert.ok(b.lastEvade > 0)
})

test('holding Gather through the throw takes one hit, even at point blank range', () => {
  const g = practice()
  const b = g.boss
  b.phase = 324
  g.p.x += 3
  g.p.z = b.center.z + 5
  g.tick = 1
  let crashes = 0
  for (let i = 0; i < 242; i++) {
    g.step({ gather: true })
    if (g.events.some((e) => e.type === 'crash')) crashes++
  }
  assert.equal(crashes, 1)
  assert.equal(g.lanes, 30)
  assert.equal(b.wheel, undefined)
})

test('a late return can end the fight and opens the dome exactly once', () => {
  const g = practice()
  const b = g.boss
  b.hits = 2
  b.phase = 324
  g.tick = 1
  let clears = 0
  for (let i = 0; i < 414; i++) {
    g.step({ gather: i === 165 })
    if (g.events.some((e) => e.type === 'clear')) clears++
  }
  assert.equal(clears, 1)
  assert.ok(b.clear)
  assert.equal(b.lastHit, b.wheelHit)
})

test('the first amber cue gives a valid parry for near and far throws', () => {
  for (const z of [-11, -5, 0, 5]) {
    const g = practice(),
      b = g.boss
    g.p.z = b.center.z + z
    g.tick = 1
    b.phase = 324
    let tapped = false
    for (let i = 0; i < 270; i++) {
      const tap: boolean = !tapped && !!b.wheel?.imminent
      if (tap) assert.equal(b.cue(g).action, 'Tap Gather now!')
      tapped ||= tap
      g.step({ gather: tap })
    }
    assert.equal(b.hits, 1)
    assert.equal(g.lanes, 32)
  }
})

test('the side sweep cues a running reversal before contact and clears as 07 vaults over it', () => {
  const g = practice()
  const b = g.boss
  let amber = 0
  for (const input of frames(rally)) {
    g.step(input)
    if (b.sweepWindow(g) && !b.deflecting) {
      amber++
      assert.equal(b.cue(g).action, 'Tap Gather now!')
    }
    if (g.p.y - b.center.y >= 0.85 || b.hits !== 1) assert.ok(!b.sweepWindow(g))
    if (b.reversal >= 0) break
  }
  assert.ok(b.reversal >= 0)
  assert.ok(amber > 0 && amber <= 27, 'amber lasted ' + amber + ' ticks')
})
