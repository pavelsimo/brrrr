import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/sim.ts'
import { on } from '../src/course.ts'
import { spanAt } from '../src/contours.ts'
import { section, bankAngle, runout } from '../src/slides.ts'
import { levels, courses } from '../src/levels.ts'
import { decode } from './pilot/tape.ts'

test('The landing footprint follows both edges through the neck and outside the old rectangle', () => {
  const { terrain } = courses.tesla
  const neck = terrain.find((s) => s.id === 'buffer')!
  assert.ok(on({ ...neck, x: 6 }, neck, 0))
  assert.ok(!on({ ...neck, x: 6, z: neck.z + 6 }, neck, 0))
  const exit = terrain.find((s) => s.id === 'runout')!
  assert.ok(on({ ...exit, x: 8, z: exit.z + 2 }, exit, 0))
  for (const id of levels) {
    const c = courses[id]
    assert.ok(
      c.terrain.some((s) => s.contour && s.z < c.arena.z - 28),
      id,
    )
    for (const s of c.terrain) {
      if (!s.contour) continue
      for (let j = 0; j <= 32; j++) {
        const z = s.z + (j / 32 - 0.5) * s.d!,
          row = spanAt(s, z)
        assert.ok(row.w > 1 && Number.isFinite(row.x), id + ' ' + s.id)
        for (const sign of [-1, 1]) {
          const x = row.x + (sign * row.w) / 2
          assert.ok(on({ x: x - 0.001 * sign, z, y: s.y }, s, 0))
          assert.ok(!on({ x: x + 0.001 * sign, z, y: s.y }, s, 0))
        }
      }
    }
  }
})

test('All five ice walls lift 07 under steering and return to a level jump strip', () => {
  const game = new Game('kepler')
  for (const s of game.course.slides!) {
    const z = (s.z + s.end - runout) / 2
    const low = section(s, z)
    const x = low.x + Math.sign(s.bank!) * 0.42 * s.width
    const high = section(s, z, x)
    assert.ok(high.y - low.y > 1.5)
    assert.equal(Math.sign(bankAngle(s, x, z)), Math.sign(s.bank!))
    game.ground = s.id
    game.p = { x, y: high.y, z }
    game.v = { x: 0, y: 0, z: 16 }
    game.step({ z: 1 })
    assert.equal(game.ground, s.id)
    assert.equal(game.p.y, section(s, game.p.z, game.p.x).y)
    assert.equal(game.below!.y, game.p.y)
    assert.equal(section(s, s.end - runout, s.endX + 0.45 * s.width).y, s.y - s.drop)
  }
  const bend = game.course.slides![3]
  assert.ok(!on({ x: -10, z: 167, y: 10 }, section(bend, 167)))
  assert.ok(!game.tops.some((s) => on({ x: -10, z: 167, y: 10 }, s)))
})

// Each takeoff has a short, reproducible approach from spawn. Keep these
// independent of the medal runs, which can use a different dock or shortcut.
const approach = {
  tesla:
    '1wjh 35wh 36wg 24w 36wg 1wdjh 15wdh 36wd 36wg 1wajhg 15wahg 1wjh 35wh 36wag 1wjhg 35whg 1wjhg 35whg 1wjh 15wh 1wjh 23wh 1wajh 35wah 36wd 1wjhg 35whg 1wdjhg 35wdhg 36wd 1wjhg 35whg 1wjh 21wh',
  volta: '120wh 1wjh 138wh 1wjh 99wh 35whgb 116wh 59whgb 109wa 1wajh 161wa 1wajh 129wa 1wajh 125wa 1jh 163',
  kepler:
    '1wjh 35wh 36wg 76w 36wa 1wajhg 35wahg 24wg 1wjhg 35whg 1wjh 23wh 1wjhg 35whg 10w 36wdg 36w 1wjh 35wh 72wd 24 80wd 10wag 24wa 1wjh 35wh 1wjhg 35whg 36wg 1wjh 35wh 36wg 1wajhg 35wahg 36wa 24w 24wg 36ag 1wajhg 15wahg 36w 1wdjhg 15wdhg 9w',
  rubin:
    '36w 36wd 72wag 1wajh 23wah 60w 36a 1wajhg 35wahg 36wag 36w 24wag 36w 72wa 10wg 1wjh 23wh 36wd 1wjh 29wh',
  fermi: '1w',
  maxwell: '20w 1wjh 15wh 1wjh 23wh 72wg 1jhg 23hg 1wajh 35wah 1wgb 22wg',
  blackwell:
    '273wh 70wah 10wh 1wjh 41wh 34whgb 1w 36wag 1wjhg 23whg 20w 10wa 16w 1wjh 35wh 16wd 1wgb 35wg 1wjhg 35whg 36wag 36wg 36w 1wdjh 9wdh 1wdgb 15wdg 1wjh 15wh 36wg 1jh 9h 36w 60wg 24dg 1wajhg 35wahg 46w',
  ada: '1wdjhg 23wdhg 1wajhg 35wahg 36wd 1wajh 35wah 1jh 35h 16w 60wg 1wjh 35wh 36wa 10w',
}
const detours: [keyof typeof approach, string, string[]][] = [
  [
    'tesla',
    '8wdhgb 1wdjhg 77wdhg 3dhg 9hg 1wdjhg 3wdhg 77whg 7hg 40wahg 1wajhg 54wahg 26whg 1wahg 8hg',
    ['buffer', 'fingerIn', 'fingerOut', 'runout'],
  ],
  [
    'volta',
    '76wdhg 1wdjhg 39wdhg 7whg 1wdhg 30whg 7hg 32wdhg 1wdjhg 6wdhg 69whg 32wahg 1wajhg 4wahg 5whg 1wahg 59whg 9hg 16wahg 1wajhg 71wahg 8whg 1wahg 8whg 9hg',
    ['tunnelExit', 'winding1', 'winding2', 'winding3', 'sync'],
  ],
  [
    'kepler',
    '36wahg 5wdhg 8whg 1wahg 4whg 1wahg 45whg 1wjhg 93whg 12hg 13wahg 1whg 1wahg 3whg 1wahg 3whg 1wahg 3whg 1wahg 2whg 1wahg 4whg 1wahg 13whg 1wjhg 18whg 2wahg 14whg 1wjhg 99whg 3hg 1wdjhg 46wdhg 1dhg 11hg 1dhg 32hg',
    ['bank2', 'spillLip', 'spillUpper', 'spillLower', 'spillShoe', 'bank3'],
  ],
  [
    'rubin',
    '64wdhg 1wdjhg 53wdhg 26whg 1wdhg 19whg 8wdhg 1wdjhg 15wdhg 10whg 1wdhg 67whg 28hg 64wahgb 1wajhg 6wahg 33whg 16wahg 1wajhg 72wahg 35whg 7hg',
    ['ridge', 'signA', 'signB', 'signC', 'valley'],
  ],
  [
    'fermi',
    '60wdhg 1whg 1wdhg 3whg 1wdhg 3whg 1wdhg 3whg 1wdhg 2whg 1wdhg 4whg 1wdhg 38whg 1wjhg 82whg 38wdhg 1whg 1wdhg 2whg 1wdhg 3whg 1wdhg 3whg 1wdhg 3whg 1wdhg 4whg 1wdhg 60whg 1wjhg 78whg 1hg 16wahg 1wajhg 70wahg 3ahg 5hg 1ahg 8hg 30wdhg 1whg 1wdhg 1wjhg 58whg 20hg 23wahg 1whg 1wahg 3whg 1wahg 3whg 1wajhg 63whg 8hg',
    ['runway', 'east', 'pedalLow', 'bank1', 'bank2', 'treble'],
  ],
  [
    'maxwell',
    '48wahg 1wajhg 41wahg 8whg 1wahg 23whg 9hg 1wdjhg 28wdhg 54whg 3hg 40wdhg 1wdjhg 79wdhg 8dhg',
    ['west', 'bleedA', 'bleedB', 'bank'],
  ],
  [
    'blackwell',
    '76wdhg 1wdjhg 41wdhg 10dhg 29hg 1wdjhg 8wdhg 10whg 1wdhg 60whg 1wajhg 13wahg 66whg 56wahg 1wajhg 80wahg 1whg 5hg',
    ['bus', 'dish1', 'dish2', 'dish3', 'merge'],
  ],
  [
    'ada',
    '56wahg 1wajhg 20wahg 54whg 1hg 32wdhg 1wdjhg 46wdhg 10whg 1wdhg 25whg 53wahg 1whg 1wahg 3whg 1wahg 2whg 1wahg 3whg 1wahg 10whg 1wjhg 74whg',
    ['rose', 'reflex', 'dawn', 'prism'],
  ],
]
for (const [level, tape, expected] of detours) {
  test(level + ' can take the ' + expected[1] + ' line with normal controls', () => {
    const g = new Game(level)
    for (const f of decode(approach[level])) g.step(f)
    const landings = [g.ground]
    for (const f of decode(tape)) {
      g.step(f)
      assert.ok(!g.events.some((e) => e.type === 'recover'))
      if (g.ground && g.ground !== landings.at(-1)) landings.push(g.ground)
    }
    assert.deepEqual(landings, expected)
    assert.equal(g.ground, expected.at(-1))
    if (level === 'kepler') assert.equal(g.lanes, 32)
  })
}

test('Braking into the right wall clears the Collector and rejoins the spillway without a fall', () => {
  const g = new Game('kepler')
  const s = g.course.slides![3]
  const steering =
    '11wdhg 8whg 1wdhg 31whg 5wdhg 1whg 1wdhg 1whg 1wdhg 1whg 2wdhg 1whg 2wdhg 1whg 1wdhg 1whg 1wdhg 1whg 2wdhg 1whg 1wdhg 1whg 1wdhg 1wdhgb 1whgb 2wdhgb 1whgb 1wdhgb 1whgb 1wdhgb 1whgb 1wdhgb 1whgb 3wdhgb 1whgb 109wdhgb 7whgb 26wahgb 1whgb 1wahgb 1whgb 1wahgb 1whgb 1wahgb 1whgb 1wahgb 1whgb 52wahgb 83wahg 3whg 1wjhg 3whg 20wdhg 68whg'
  for (const f of decode(approach.kepler)) g.step(f)
  assert.equal(g.ground, 'bank2')
  let rise = 0
  for (const f of decode(steering)) {
    g.step(f)
    assert.ok(!g.events.some((e) => ['loss', 'recover', 'fall'].includes(e.type)))
    if (g.ground === s.id) {
      rise = Math.max(rise, g.p.y - section(s, g.p.z).y)
    }
  }
  assert.ok(rise > 3.5)
  assert.equal(g.ground, 'bank3')
})
