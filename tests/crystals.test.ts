import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Mesh } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Wallet, gems, prices, outfits, styles } from '../src/crystals.ts'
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

test('the original outfits and upgrades still fit a campaign budget', () => {
  const cost =
    styles.slice(0, 5).reduce((sum, key) => sum + outfits[key].price, 0) +
    [...prices.bonus, ...prices.magnet].reduce((a, b) => a + b, 0)
  assert.equal(outfits.Kitty.price, 10)
  assert.ok(cost >= 1200 && cost <= 1800)
})

test('the extended catalog offers long-term goals and charges once per look', () => {
  const premium = styles.slice(5)
  assert.equal(premium.length, 10)
  let total = 0
  for (const style of premium) {
    const { price } = outfits[style]
    const wallet = new Wallet()
    wallet.balance = price - 1
    assert.ok(!wallet.equip('you', style))
    assert.equal(wallet.balance, price - 1)
    wallet.balance++
    assert.ok(wallet.equip('you', style))
    const saved = Wallet.load(JSON.stringify(wallet))
    assert.equal(saved.you, style)
    assert.ok(saved.equip('friends', style))
    assert.equal(saved.balance, 0)
    total += price
  }
  // Reference clears with both upgrades maxed average about 334 crystals.
  assert.ok(total / 334 >= 350 && total / 334 <= 450)
})

test('each accessory has a painted mesh at helmet scale and a shop icon', async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const kits = await Promise.all(
    ['shop', 'headgear'].map(async (name) => {
      const file = readFileSync(new URL('../public/' + name + '.glb', import.meta.url))
      return (await loader.parseAsync(new Uint8Array(file).buffer, '')).scene
    }),
  )
  for (const style of styles) {
    if (style === 'Classic') continue
    const mesh = kits.map((kit) => kit.getObjectByName(style)).find(Boolean)
    assert.ok(mesh instanceof Mesh, style)
    assert.ok(mesh.geometry.hasAttribute('color'), style)
    mesh.geometry.computeBoundingBox()
    const { min, max } = mesh.geometry.boundingBox
    assert.ok(min.y >= -0.1 && max.y > 0.4 && max.y < 1.1, style)
    assert.ok(readFileSync(new URL('../public/shop/' + style + '.png', import.meta.url)).length > 0)
  }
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
