import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { chargeTicks, Foe, reload } from '../src/foes.ts'
import { Gun, Scoreboards } from '../src/scoreboard.ts'
import { Game } from '../src/sim.ts'

// Use the real joints and matrix streams with indexed stand-ins for the
// eight baked shapes. Advance the simulation independently of render rate.
function gallery() {
  const g = new Game('volta')
  const foes = g.encounters.foes
  const f = new Foe({ ...g.p, kind: 'scoreboard', z: g.p.z + 15 })
  foes.list = [f]
  const root = new T.Group()
  const gun = new Gun()
  gun.body.position.set(f.p.x, f.p.y, -f.p.z)
  gun.body.scale.setScalar(f.size)
  root.add(gun.body)
  const parts = Array.from({ length: 8 }, () => new T.BoxGeometry())
  const guns = new Scoreboards(root, parts, new T.MeshStandardMaterial(), 1)
  const batch = root.children.find((o): o is T.BatchedMesh => o instanceof T.BatchedMesh)!
  const matrix = (i: number) => batch.getMatrixAt(i, new T.Matrix4())
  const center = (i: number) => new T.Vector3().setFromMatrixPosition(matrix(i))
  function advance(ticks: number) {
    for (let i = 0; i < ticks; i++) {
      g.tick++
      foes.step(g, g.p)
    }
  }
  function draw(reduced = false, low = false) {
    guns.begin()
    gun.pose(g, f, reduced)
    guns.draw(gun, reduced, low)
    guns.finish()
  }
  return { g, f, foes, gun, guns, batch, signals: guns.signals, draw, advance, center }
}

test('the gun spreads its feet and draws back before all six lamps lock onto the packet trajectory', () => {
  const { g, f, foes, batch, signals, advance, draw, center } = gallery()
  g.p.y += 1.75
  g.v.x = 8
  g.v.z = 9
  draw()
  const home = center(2)
  advance(1)
  draw()
  assert.ok(home.distanceTo(center(2)) < 0.001)
  advance(27)
  draw()
  const muzzle = center(10)
  assert.ok(!signals.visible)
  assert.equal(batch.getGeometryIdAt(12), 7)
  assert.equal(batch.getGeometryIdAt(13), 6)
  advance(reload - 28)
  draw()
  assert.ok(center(2).x < home.x - 0.5)
  assert.ok(center(10).y < muzzle.y - 0.5)
  assert.ok(center(10).z < muzzle.z - 0.7)
  for (let i = 12; i < 18; i++) assert.equal(batch.getGeometryIdAt(i), 7)
  assert.equal(foes.packets.length, 0)
  assert.equal(signals.count, 2)
  const sight = new T.Matrix4()
  signals.getMatrixAt(0, sight)
  const aim = new T.Vector3().setFromMatrixColumn(sight, 2).normalize()
  const origin = new T.Vector3(f.p.x, f.p.y + 1.3, -f.p.z)
  assert.ok(new T.Vector3().setFromMatrixPosition(sight).sub(origin).normalize().distanceTo(aim) < 1e-5)
  advance(1)
  const q = foes.packets[0]
  assert.equal(q.born, f.seen + reload)
  assert.ok(q.v.x > 0)
  assert.ok(aim.distanceTo(new T.Vector3(q.v.x, q.v.y, -q.v.z).normalize()) < 1e-5)
  draw()
  assert.equal(signals.count, 1)
  assert.equal(signals.instanceColor!.getX(0), 2)
})

test('moving beside a charging gun keeps its aim and it keeps firing at close range', () => {
  const { g, f, advance, draw, signals } = gallery()
  g.lanes = 12
  advance(reload - 1)
  g.p.x = f.p.x + 3
  g.p.z = f.p.z
  advance(1)
  draw()
  assert.ok(signals.visible)
  advance(1)
  assert.equal(f.shot?.tick, f.seen + reload)
  assert.ok(f.shot.velocity.x > 0)
  advance(20)
  assert.equal(g.lanes, 9)
  advance(reload)
  assert.equal(g.lanes, 6)
})

test('a roadside gun can start firing beside the runner and track them just past its post', () => {
  const { g, f, advance } = gallery()
  f.spec.sentry = true
  g.lanes = 12
  g.p.x = f.p.x - 5
  g.p.z = f.p.z
  advance(1 + chargeTicks(f) + 32)
  assert.equal(g.lanes, 9)
  g.p.z += 1
  advance(reload)
  assert.equal(g.lanes, 6)
  g.p.z += 10
  advance(reload)
  assert.equal(g.lanes, 6)
})

test('rushing the gun interrupts its charge, but stopping there lets it fire again', () => {
  const { g, f, foes, gun, signals, advance, draw } = gallery()
  advance(reload - 1)
  draw()
  assert.ok(signals.visible)
  g.p.z = f.p.z - 3
  g.v.z = 12
  advance(1)
  draw()
  assert.ok(!signals.visible)
  assert.equal(gun.brace, 1)
  advance(35)
  draw()
  assert.equal(gun.brace, 0)
  assert.equal(gun.kick, 0)
  assert.equal(foes.packets.length, 0)
  g.v.z = 0
  advance(reload)
  assert.equal(foes.packets.length, 1)
})

test('the sight survives low detail and reduced motion, and the gun leaves no cues on a knockout or seek', () => {
  const { g, f, foes, gun, guns, batch, signals, advance, draw } = gallery()
  advance(reload - 1)
  for (const [reduced, low] of [
    [false, true],
    [true, false],
    [true, true],
  ]) {
    draw(reduced, low)
    assert.equal(signals.count, 1)
    assert.equal(signals.instanceColor!.getX(0), 0)
  }
  advance(9)
  draw()
  assert.ok(gun.kick > 0.9)
  draw(true)
  assert.equal(gun.kick, 0)
  assert.ok(!signals.visible)
  foes.kill(g, f, true, 'return')
  draw()
  assert.ok(!signals.visible)
  assert.ok(batch.getVisibleAt(16) && !batch.getVisibleAt(17))
  const pose = gun.head.matrixWorld.clone()
  g.p.x += 8
  draw()
  assert.ok(pose.equals(gun.head.matrixWorld))
  guns.begin()
  guns.finish()
  assert.ok(!batch.visible && !signals.visible)
})

test('only the owner flinches when a packet is reflected, and the original shot stays intact', () => {
  const { g, f, foes, gun, advance, draw, signals } = gallery()
  advance(reload + 1)
  const q = foes.packets[0]
  const launch = { ...q.v }
  // Hold position for a long return that interrupts the next windup.
  advance(97)
  draw()
  assert.ok(signals.visible)
  g.tapAt = g.tick
  advance(7)
  assert.ok(q.returned)
  advance(10)
  draw()
  assert.equal(gun.alarm, 1)
  assert.ok(!signals.visible)
  draw(true)
  assert.ok(!signals.visible)
  assert.equal(Math.abs(gun.head.rotation.z), 0)
  assert.deepEqual(f.shot?.velocity, launch)
  assert.ok(q.v.z > 0 && launch.z < 0)
  const other = new Foe({ ...f.spec, x: 7 })
  gun.pose(g, other, false)
  assert.equal(gun.alarm, 0)
  advance(40)
  assert.equal(f.strike?.move, 'return')
})

test('a late reflection leaves time for a second shot and its warning, then a checkpoint clears both', () => {
  const { g, f, foes, gun, advance, draw, signals } = gallery()
  g.p.z -= 3
  advance(reload + 1 + 120)
  g.tapAt = g.tick
  advance(15)
  draw()
  assert.ok(foes.packets[0].returned)
  assert.ok(signals.visible)
  assert.equal(gun.alarm, 0)
  advance(reload - 135)
  assert.equal(foes.packets.length, 2)
  assert.equal(foes.packets[1].born, g.tick)
  g.anchor = { ...g.anchor, ...g.p }
  foes.calm(g)
  draw()
  assert.equal(foes.packets.length, 0)
  assert.equal(f.shot, undefined)
  assert.ok(!signals.visible)
})
