import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { onSplitPad } from '../src/warp-split.ts'
import { Demonstration, Student, train } from '../src/student.ts'
import { frames, rail } from './routes.ts'
import { on, speed } from '../src/course.ts'
import { splitRun } from './split-route.ts'

test('Perfect Gather needs a wide takeoff, all 32 threads and an unassisted landing', () => {
  for (const mode of ['clean', 'early', 'late', 'shield', 'partial', 'rescue']) {
    const g = new Game()
    for (const i of frames(rail).slice(0, 1351)) g.step(i)
    assert.equal(g.lanes, 32)
    if (mode === 'partial') g.lanes--
    if (mode === 'shield') g.encounters.activate(g, 'clone')
    if (mode === 'early') g.p.z += 1.1
    const landed = []
    for (let i = 0; i < 88; i++) {
      g.step({
        z: 1,
        jump: i === 0,
        gather: i >= (mode === 'late' ? 81 : mode === 'early' ? 0 : mode === 'rescue' ? 76 : 46),
      })
      landed.push(...g.events.filter((e) => e.type === 'coalesce' || e.type === 'shared'))
    }
    assert.equal(g.ground, 'link', mode)
    assert.equal(g.perfectGathers, Number(mode === 'clean' || mode === 'shield'), mode)
    if (mode === 'clean') assert.deepEqual(landed, [{ type: 'coalesce', value: 1 }])
    if (mode === 'rescue') assert.ok(landed.some((e) => e.type === 'shared'))
  }
})
test('Thread Block doubles ring yield, revives lost threads and never reuses rings', () => {
  const g = new Game()
  g.encounters.activate(g, 'mega')
  g.p = { ...g.course.rings[0] }
  g.after()
  assert.equal(g.lanes, 12)
  g.after()
  assert.equal(g.lanes, 12)
  // Four dormant threads wake in full, then one ring revives two of the lost.
  g.awake = 28
  g.lanes = 24
  g.p = { ...g.course.rings[1] }
  g.after()
  assert.equal(g.awake, 32)
  assert.equal(g.lanes, 30)
  assert.deepEqual(
    g.events.filter((e) => e.type === 'wake').map((e) => e.value),
    [8, 6],
  )
})
function pad() {
  const g = new Game()
  g.ground = 'dispatch'
  g.p = { ...g.splitRoute!.pad }
  return g
}
test('the entire Warp Split pad sits on the right of dispatch well before Overclock', () => {
  const g = pad()
  const dispatch = g.course.terrain.find((s) => s.id === 'dispatch')!
  const { pad: launch } = g.splitRoute!
  for (const dx of [-launch.w / 2, launch.w / 2]) {
    for (const dz of [-launch.d / 2, launch.d / 2]) {
      const corner = { x: launch.x + dx, y: launch.y, z: launch.z + dz }
      assert.ok(on(corner, dispatch, 0))
      assert.ok(corner.x > dispatch.x)
      assert.ok(corner.z <= g.halfpipe.start - 7)
      assert.ok(Math.hypot(corner.z - g.halfpipe.start, corner.x - g.halfpipe.entry.x) > 8)
    }
  }
  // The old left-hand launch is now an ordinary approach to the halfpipe.
  g.p = { x: dispatch.x - 4.7, y: dispatch.y, z: dispatch.z + 2 }
  g.step({ z: 1, gather: true, jump: true })
  assert.ok(g.events.some((e) => e.type === 'jump'))
  assert.equal(g.splitUsed, false)
})
test('Warp Split requires two threads, the pad and both buttons', () => {
  for (const mode of ['solo', 'jump', 'gather', 'outside']) {
    const g = pad()
    if (mode === 'solo') g.lanes = 1
    if (mode === 'outside') g.p.x += 2.5
    g.step({ z: 1, jump: mode !== 'gather', gather: mode !== 'jump' })
    assert.equal(g.split, undefined)
    assert.equal(g.splitUsed, false)
  }
})
test('twin gates check both packs, reward clean pairs and rejoin at the checkpoint even on misses', () => {
  const times = []
  for (const perfect of [false, true]) {
    const g = pad()
    g.step({ jump: true, gather: true })
    const split = g.split!
    assert.ok(split)
    while (g.split) {
      const q = split.gate
      g.step(
        perfect && q
          ? { x: Math.sign(q.x - split.route.center), gather: q.gather }
          : { gather: !!q && !q.gather },
      )
      assert.ok(g.tick < 900)
    }
    assert.equal(split.hits, perfect ? 3 : 0)
    assert.equal(g.shared, perfect ? 4 : 0)
    assert.equal(g.lanes, perfect ? 20 : 8) // includes the regular ring at the exit
    assert.equal(g.anchor.id, 'join0')
    assert.equal(g.ground, 'join0')
    assert.equal(g.branch, undefined)
    assert.equal(g.v.z, speed)
    times.push(g.tick)
    g.ground = 'dispatch'
    g.p = { ...g.splitRoute!.pad }
    assert.ok(!onSplitPad(g))
  }
  assert.ok(times[0] > times[1])
})
test('07 and 08 can finish a full Warp Split run from spawn', () => {
  const g = new Game(),
    demo = new Demonstration()
  let hits = 0
  for (const input of frames(splitRun)) {
    demo.record(input)
    g.step(input)
    if (g.split) hits = g.split.hits
    if (g.finished) break
  }
  assert.ok(g.finished && g.splitUsed)
  assert.equal(hits, 3)
  assert.equal(g.lanes, 32)
  demo.checkpoint = demo.ticks
  const lesson = train('hopper', undefined, demo)
  assert.ok(lesson?.passed)
  const student = new Student('hopper', lesson)
  let studentHits = 0
  for (let i = 0; i < g.tick; i++) {
    student.step()
    if (student.game.split) studentHits = student.game.split.hits
  }
  assert.ok(student.game.finished && student.game.splitUsed)
  assert.equal(studentHits, 3)
  assert.equal(student.game.lanes, 32)
  assert.equal(student.game.tick, g.tick)
})
