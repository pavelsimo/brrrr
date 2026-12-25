import test from 'node:test'
import assert from 'node:assert/strict'
import { shuffled } from '../src/boss.ts'
import { HZ } from '../src/course.ts'
import { Game, type Input } from '../src/sim.ts'

const reaction = HZ / 4

// Start on the dome. Use only keyboard inputs from here, with normal floor
// attacks, volleys and recovery. No power-ups or spare threads are needed.
function arena(level: 'pascal' | 'maxwell' | 'kepler' | 'turing', act: 1 | 3, x: number, z: number) {
  const g = new Game(level)
  const b = g.boss
  g.tick = 1
  g.lanes = g.awake = 1
  g.ground = 'dome'
  g.anchor = { ...b.center }
  g.p = { ...g.anchor, x: g.anchor.x + x, z: g.anchor.z + z }
  b.act = act
  if (act === 3) b.hits = b.spec.hp - 2
  return g
}

// Choose among the eight keyboard directions once per quarter second.
function chase(g: Game, choose: () => { x: number; z: number; gather?: boolean; attack?: boolean }) {
  const b = g.boss
  for (let t = 0; t < 18 * HZ && !b.switching && !b.defeated; t += reaction) {
    const target = choose()
    const dx = target.x + b.center.x - g.p.x
    const dz = target.z + b.center.z - g.p.z
    const d = Math.hypot(dx, dz)
    const jump = target.attack && d < 3 && !!g.ground
    const input: Input = {
      x: d < 1 ? 0 : Math.round(dx / d),
      z: d < 1 ? 0 : Math.round(dz / d),
      gather: target.gather,
      jump,
      jumpHeld: !!jump,
    }
    for (let i = 0; i < reaction && !b.switching && !b.defeated; i++) {
      g.step(input)
      input.jump = false
    }
  }
  assert.equal(b.hits, b.spec.hp)
}

test('a missed piston launch gives another chance without awarding a free hit', () => {
  const g = arena('pascal', 1, -4, -3)
  let launches = 0
  for (let t = 0; t < 2 * HZ && launches < 2; t++) {
    g.step()
    if (g.events.some((e) => e.type === 'spring')) launches++
  }
  assert.equal(launches, 2)
  assert.equal(g.boss.hits, 0)
  for (let i = 0; i < HZ; i++) g.step({ z: i < reaction ? 0 : 1 })
  assert.equal(g.boss.hits, 1)
})

for (const act of [1, 3] as const) {
  test('Stack Overflow act ' + act + ' lets a rider turn forward from every approach', () => {
    for (const x of [-1, 0, 1])
      for (const z of [-1, 0, 1]) {
        if (!x && !z) continue
        const g = arena('pascal', act, (act === 3 ? 5 : -4) - x * 6, -3 - z * 6)
        const b = g.boss
        const before = b.hits
        for (let i = 0; i < HZ && !b.launched; i++) g.step({ x, z })
        assert.ok(b.launched)
        assert.equal(b.cue(g).action, 'Steer forward')
        for (let i = 0; i < reaction; i++) g.step({ x, z })
        for (let i = 0; i < HZ && b.hits === before; i++) g.step({ z: 1 })
        assert.equal(b.hits, before + 1, 'approach ' + x + ', ' + z)
      }
  })

  test('Overheat act ' + act + ' can be cleared on the jump cue after a missed wall', () => {
    const g = arena('maxwell', act, 0, 0)
    const b = g.boss
    let jumpAt = -HZ
    for (let t = 0; t < 16 * HZ && !b.switching && !b.defeated; t++) {
      if (b.attempts && g.ground && t > jumpAt && b.cue(g).action === 'Jump now!') jumpAt = t + reaction
      g.step({ jump: t === jumpAt, jumpHeld: t < jumpAt + 8 })
    }
    assert.ok(b.attempts)
    assert.equal(b.hits, b.spec.hp)
  })

  test('Frostbite act ' + act + ' can be cleared by skating toward the nearest blue crystal', () => {
    const g = arena('kepler', act, 0, -3)
    const b = g.boss
    chase(g, () => {
      const distance = (q: { x: number; z: number }) =>
        Math.hypot(q.x + b.center.x - g.p.x, q.z + b.center.z - g.p.z)
      const targets = [0, 2, 4].filter((i) => !b.broken.has(i)).map((i) => b.crystal(i))
      return { ...targets.sort((a, c) => distance(a) - distance(c))[0], gather: !b.resting }
    })
  })

  test('Race Condition act ' + act + ' gives time to recover from a decoy and chase the crown', () => {
    const g = arena('turing', act, 0, -3)
    const b = g.boss
    chase(g, () => {
      if (b.phase < shuffled + reaction) return { x: 0, z: -3 }
      const target = b.attempts ? b.real : (b.real + 1) % 3
      return { ...b.moth(target), attack: true }
    })
    assert.equal(b.attempts, 1)
  })
}
