import test from 'node:test'
import assert from 'node:assert/strict'
import { socketCharge } from '../src/boss.ts'
import { HZ } from '../src/course.ts'
import { Game } from '../src/sim.ts'

function arena(level: 'tesla' | 'fermi' | 'ada' | 'rubin', z: number, x = 0) {
  const g = new Game(level)
  const c = g.boss.center
  g.tick = 1
  g.anchor = { ...c }
  g.p = { x: c.x + x, y: c.y, z: c.z + z }
  g.land(c)
  return g
}

test('Short Circuit keeps a continuous charge across the next volley', () => {
  const g = arena('tesla', -3, -5)
  // Let the first volley hit. Start charging just before the 300-tick reset.
  for (let i = 0; i < 270; i++) g.step()
  while (!g.boss.chargeTicks && g.tick < 300) g.step({ gather: true })
  assert.equal(g.boss.chargeTicks, 1)
  for (let i = 1; i < socketCharge; i++) g.step({ gather: true })
  assert.equal(g.boss.hits, 1)
})

test('the first Helix jump prompt leaves time for a short hop from either end of the arena', () => {
  for (const z of [-14, 0, 3, 5])
    for (const direction of [-1, 0, 1])
      for (const reaction of [0, 24, 42]) {
        const g = arena('rubin', z)
        const b = g.boss
        let jumpAt = Infinity
        for (let i = 0; i < 3 * HZ && !b.hits && !b.attempts; i++) {
          if (b.cue(g).action === 'Jump now!') jumpAt = Math.min(jumpAt, i + reaction)
          g.step({ z: direction, jump: i === jumpAt, jumpHeld: i >= jumpAt && i < jumpAt + 6 })
        }
        assert.equal(b.hits, 1, `start ${z}, direction ${direction}, reaction ${reaction}`)
      }
})

test('Helix accepts a quick Gather before the mint hoop, on the rim or at its centre', () => {
  for (const press of [145, 184, 190]) {
    const g = arena('rubin', -3)
    const b = g.boss
    b.hits = 1
    b.phase = 140
    g.lanes = g.awake = 32
    assert.equal(b.cue(g).action, 'Gather to return')
    // At z = -3 the leading edge arrives at 184 and the centre at 190.
    while (b.hits === 1 && !b.attempts && b.phase < 190) {
      g.step({ gather: b.phase + 1 === press })
      if (press === 145 && b.phase === 180) {
        assert.equal(g.tight, 0)
        assert.equal(b.cue(g).action, 'Return ready')
      }
    }
    assert.equal(b.hits, 2, 'press at ' + press)
    assert.ok(b.contactAge < 0)
    assert.equal(g.lanes, 32)
    let strikes = 0
    for (let i = 0; i <= b.replyTicks; i++) {
      g.step()
      strikes += g.events.filter((e) => e.type === 'strike').length
    }
    assert.equal(strikes, 1)
  }
})

test('the wider mint rim helps both sides without widening the penalty or accepting stale taps', () => {
  for (const side of [-1, 1]) {
    for (const offset of [0, 2.2, 2.5]) {
      for (const press of [125, 185]) {
        const g = arena('rubin', -3, side * offset)
        const b = g.boss
        b.hits = 1
        b.phase = 120
        g.lanes = g.awake = 32
        for (let t = 121; t <= 199; t++) g.step({ gather: t === press })
        assert.equal(b.hits, offset < 2.5 && press === 185 ? 2 : 1)
        assert.equal(g.lanes, offset === 0 && press === 125 ? 30 : 32)
      }
    }
  }
})

test('one thread can finish each socket sequence using ordinary controls after a missed volley', () => {
  for (const level of ['tesla', 'fermi', 'ada'] as const)
    for (const act of [1, 3] as const) {
      const g = arena(level, -11.5)
      const b = g.boss
      g.lanes = g.awake = 1
      b.act = act
      if (act === 3) b.hits = b.spec.hp - 2
      for (let i = 0; i < 3 * HZ; i++) g.step()
      assert.ok(b.attempts > 0)

      // Reconsider the direction and buttons every 200 ms, with no search
      // or predictions. Let the shield drop before starting the next run.
      const steer = (n: number) => (Math.abs(n) < 1.5 ? 0 : Math.sign(n))
      for (let i = 0; i < 80 && b.hits < b.spec.hp; i++) {
        const q = b.socket
        const dx = b.center.x + q.x - g.p.x
        const dz = b.center.z + q.z - g.p.z
        // Tap Gather on the amber ring cue, then follow the prism cue.
        const gather = b.sealed ? b.cue(g).warning : q.gather
        const jump = !b.resting && !b.sealed && q.high && Math.hypot(dx, dz) < 4 && !!g.ground
        const move = b.resting ? {} : { x: steer(dx), z: steer(dz), gather }
        for (let j = 0; j < HZ / 5; j++) g.step({ ...move, jump: jump && !j, jumpHeld: jump })
      }
      assert.equal(b.hits, b.spec.hp, `${level} act ${act}`)
    }
})
