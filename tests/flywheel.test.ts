import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { battleCamera } from '../src/battle-camera.ts'
import { Game } from '../src/sim.ts'
import { frames, rally } from './routes.ts'

function practice() {
  const g = new Game('hopper')
  const b = g.boss
  b.staged = false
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
  for (const i of frames('1 w,34,60 dj,305')) g.step(i)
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

test('the amber flywheel accepts a 300 ms reaction, but a late press takes the hit', () => {
  for (const delay of [36, 54]) {
    const g = practice()
    g.tick = 1
    g.boss.phase = 324
    for (let i = 0; i < 210 && !g.boss.wheel?.imminent; i++) g.step()
    assert.equal(g.boss.cue(g).action, 'Tap Gather now!')
    for (let i = 0; i < delay; i++) g.step()
    for (let i = 0; i < 70; i++) g.step({ gather: true })
    assert.equal(g.boss.hits, delay === 36 ? 1 : 0)
    assert.equal(g.lanes, delay === 36 ? 32 : 30)
  }
})

test('the landscape touch camera keeps both flanks clear of the stick and Gather', () => {
  const g = practice()
  g.tick = 1
  for (let i = 0; i < 480; i++) g.step()
  assert.ok(g.boss.wheel)
  const camera = new PerspectiveCamera(49, 667 / 375, 0.08, 160)
  const center = g.boss.center
  for (const x of [-13, -11, 11, 13]) {
    const feet = new Vector3(center.x + x, center.y, -center.z + 9)
    battleCamera(camera, feet, g, true, false, 1 / 60, true)
    camera.updateMatrixWorld()
    const projected = feet.project(camera)
    assert.ok(Math.abs(projected.x) <= 0.3)
    assert.ok(Math.abs(projected.y) < 0.8)
  }
})
