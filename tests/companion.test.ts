import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from '../src/foes.ts'
import { Companion } from '../src/companion.ts'
import { Game } from '../src/sim.ts'
import { levels } from '../src/levels.ts'
import { HZ } from '../src/course.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }
const { rail } = routes

test('the greeting survives an immediate start and changes on a retry or race', () => {
  const g = new Game()
  const guide = new Companion()
  const greeting = guide.message(g, false)
  assert.match(greeting!, /07/)
  assert.notEqual(new Companion(true).message(g, false), greeting)
  assert.match(guide.message(g, true)!, /Race/)
  for (let n = 0; n < HZ * 2; n++) {
    assert.equal(guide.message(g, false), greeting)
    g.step({ z: 1 })
    guide.update(g)
  }
  assert.match(guide.message(g, false)!, /four/)
})

test('short, distinct lines appear automatically on a full Hopper run', () => {
  const g = new Game('hopper', { bossIntro: true })
  const guide = new Companion()
  let previous
  const lines: string[] = []
  for (const input of frames(rail)) {
    if (g.boss.charging) {
      g.boss.skipIntro()
      g.step()
    }
    g.step(input)
    guide.update(g)
    const line = guide.message(g, false)
    if (line && line !== previous) lines.push(line)
    previous = line
  }
  assert.ok(g.finished)
  assert.equal(new Set(lines).size, lines.length)
  assert.ok(lines.length >= 5 && lines.length <= 16)
  assert.ok(lines.every((line) => line.length <= 42))
  assert.ok(lines.some((line) => line.includes('Deadlock')))
  assert.match(lines.at(-1)!, /No reboot/)
})

test('a busy stretch cannot overwrite the current line or queue stale reactions', () => {
  const g = new Game()
  const guide = new Companion()
  g.tick = 3 * HZ
  g.emit('regroup', 2)
  guide.update(g)
  const line = guide.message(g, false)
  assert.match(line!, /counted/)
  g.tick += HZ
  g.emit('hit')
  guide.update(g)
  assert.equal(guide.message(g, false), line)
  g.events.length = 0
  g.tick += HZ * 5
  g.emit('regroup', 1)
  guide.update(g)
  assert.equal(guide.message(g, false), undefined)
})

test('each boss gives a clue, then a move to try, then goes quiet', () => {
  for (const level of levels) {
    const g = new Game(level)
    const guide = new Companion()
    g.tick = g.boss.age = 1
    g.ground = 'dome'
    g.anchor = { ...g.course.arena }
    g.p = { ...g.anchor, z: g.anchor.z - 3 }
    const lines = new Set<string>()
    for (let i = 0; i < HZ * 25; i++) {
      g.step()
      guide.update(g)
      const line = guide.message(g, false)
      if (line) lines.add(line)
    }
    assert.equal(lines.size, 2, level)
    for (const line of lines) assert.ok(line.length <= 42, line)
    assert.equal(guide.message(g, false), undefined, level)
  }
})

test('a hit clears stale hints and the next attack gets its own advice', () => {
  const g = new Game('hopper')
  const guide = new Companion()
  g.boss.staged = false
  g.tick = g.boss.age = 1
  for (const clue of [/eye/, /side/, /deck/]) {
    g.boss.attempts++
    guide.update(g)
    assert.match(guide.message(g, false)!, clue)
    g.boss.hits++
    guide.update(g)
    if (!g.boss.defeated) assert.equal(guide.message(g, false), undefined)
  }
  assert.match(guide.message(g, false)!, /reboot/)
})

test('the power-up greeting disappears when the player skips the intro', () => {
  const g = new Game('hopper', { bossIntro: true })
  const guide = new Companion()
  g.ground = 'dome'
  g.p = { ...g.course.arena }
  g.tick = 100
  g.boss.step(g)
  guide.update(g)
  assert.match(guide.message(g, false)!, /Deadlock/)
  g.boss.skipIntro()
  g.step()
  assert.equal(guide.message(g, false), undefined)
})

test('08 only suggests the twin arrows when a second thread can join', () => {
  for (const lanes of [1, 2]) {
    const g = new Game('hopper')
    const guide = new Companion()
    g.tick = HZ * 20
    g.ground = 'dispatch'
    g.lanes = lanes
    guide.update(g)
    assert.match(guide.message(g, false)!, lanes > 1 ? /Twin arrows/ : /Purple/)
  }
})

test('08 names a nearby enemy and teaches its counter before contact', () => {
  const g = new Game('tesla')
  g.tick = 4 * HZ
  for (const [kind, counter] of [
    ['scoreboard', /Scoreboard.*Gather.*reflect/],
    ['conflict', /Bank Conflict.*stomp twice/],
    ['leak', /Memory Leak.*Stomp/],
  ] as const) {
    const guide = new Companion()
    g.encounters.foes.list = spawn({ kind, ...g.p, z: g.p.z + 15 })
    guide.update(g)
    assert.match(guide.message(g, false)!, counter)
  }
})
