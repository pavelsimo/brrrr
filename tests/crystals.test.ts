import test from 'node:test'
import assert from 'node:assert/strict'
import { Wallet, gems, prices, outfits } from '../src/crystals.ts'
import { levels } from '../src/levels.ts'
import { Game } from '../src/sim.ts'

test('every course pays all four tiers, once per site even with a full pack', () => {
  for (const level of levels) {
    const g = new Game(level)
    const wallet = new Wallet()
    g.lanes = g.awake = 32
    for (const q of g.course.rings) {
      g.p = { ...q, y: q.y - 0.9 }
      g.after()
      g.after()
    }
    const rewards = g.events.filter((e) => e.type === 'crystal')
    assert.equal(rewards.length, g.course.rings.length, level)
    assert.deepEqual(new Set(rewards.map((e) => wallet.earn(e.value))), new Set([2, 5, 10, 20]))
    assert.equal(g.lanes, 32)
  }
})

test('magnet collects early without taking the ring or changing the wake reward', () => {
  const g = new Game('tesla')
  g.p.z = 2
  g.after()
  assert.equal(g.crystals.size, 0)
  g.magnet = 1
  g.after()
  assert.equal(g.crystals.size, 1)
  assert.equal(g.taken.size, 0)
  assert.equal(g.lanes, 4)
  g.p.z = 4
  g.after()
  assert.equal(g.taken.size, 1)
  assert.equal(g.lanes, 8)
  assert.equal(g.events.filter((e) => e.type === 'crystal').length, 1)
})

test('Kepler gather targets pay crystals once on a successful break', () => {
  const g = new Game('kepler')
  g.tick = 1
  g.p = { ...g.breakers.targets[0].base }
  g.breakers.update(g)
  assert.equal(g.events.length, 0)
  g.tight = 1
  g.breakers.update(g)
  g.breakers.update(g)
  assert.deepEqual(
    g.events.filter((e) => e.type === 'crystal'),
    [{ type: 'crystal', value: 0 }],
  )
})

test('outfits unlock for both groups and save independently', () => {
  const wallet = new Wallet()
  assert.ok(wallet.equip('friends', 'Wings'))
  assert.ok(!wallet.equip('you', 'Kitty'))
  wallet.earn(2)
  assert.ok(wallet.equip('you', 'Kitty'))
  assert.equal(wallet.balance, 0)
  const saved = Wallet.load(JSON.stringify(wallet))
  assert.equal(saved.you, 'Kitty')
  assert.equal(saved.friends, 'Wings')
  assert.ok(saved.equip('friends', 'Kitty'))
  assert.ok(saved.equip('you', 'Classic'))
  assert.equal(saved.friends, 'Kitty')
  assert.equal(saved.balance, 0)
})

test('upgrades respect balance, level caps, and boost every color after loading', () => {
  const wallet = new Wallet()
  assert.ok(!wallet.upgrade('magnet'))
  wallet.balance = [...prices.bonus, ...prices.magnet].reduce((a, b) => a + b, 0)
  for (const key of ['magnet', 'bonus'] as const) {
    for (const price of prices[key]) {
      const before = wallet.balance
      assert.ok(wallet.upgrade(key))
      assert.equal(wallet.balance, before - price)
    }
    assert.ok(!wallet.upgrade(key))
  }
  const saved = Wallet.load(JSON.stringify(wallet))
  assert.equal(saved.magnet, 3)
  assert.equal(saved.balance, wallet.balance)
  gems.forEach((g, i) => assert.equal(saved.earn(i), g.value + 3))
})

test('the first outfit is affordable early and the full shop spans a campaign', () => {
  const cost =
    Object.values(outfits).reduce((sum, o) => sum + o.price, 0) +
    [...prices.bonus, ...prices.magnet].reduce((a, b) => a + b, 0)
  assert.equal(outfits.Kitty.price, 10)
  assert.ok(cost >= 1200 && cost <= 1800)
})

test('malformed saves cannot grant locked outfits, invalid balances or levels', () => {
  assert.deepEqual(Wallet.load('{'), new Wallet())
  assert.deepEqual(
    Wallet.load(
      JSON.stringify({ balance: -2, magnet: 4, bonus: 0.5, owned: ['fake'], you: 'Crown', friends: 'fake' }),
    ),
    new Wallet(),
  )
})
