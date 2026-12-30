import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Box3, PerspectiveCamera, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { fireRain, poison, shock, mine, pulse, gravity, prism } from '../src/chase.ts'
import { HZ, type Point } from '../src/course.ts'
import { courses } from '../src/levels.ts'
import { Game } from '../src/sim.ts'
import { Stingwing } from '../src/stingwing.ts'
import { WallCamera } from '../src/wall-camera.ts'

test('the compressed Firehawk retains its pivots and spans both sides of the runway', async () => {
  const file = readFileSync(new URL('../public/firehawk.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(new Uint8Array(file).buffer, '')
  const rig = scene.getObjectByName('Firehawk')!
  assert.equal(rig.getObjectByName('Mandible')?.parent, rig.getObjectByName('Skull'))
  assert.ok(rig.getObjectByName('Rudder'))
  for (const side of ['L', 'R']) {
    const wing = rig.getObjectByName('Wing' + side)!
    assert.equal(wing.getObjectByName('Wrist' + side)?.parent, wing)
    assert.ok(rig.getObjectByName('Claw' + side))
  }
  const box = new Box3().setFromObject(rig, true)
  const width = courses.ampere.chases[0].runway.w!
  assert.ok(box.min.x < -width && box.max.x > width)
})

test('Stingwing retains its four wing hinges, mandibles and stinger in the runtime export', async () => {
  const file = readFileSync(new URL('../public/stingwing.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(new Uint8Array(file).buffer, '')
  const rig = scene.getObjectByName('Stingwing')!
  assert.equal(rig.getObjectByName('Stinger')!.parent, rig)
  for (const side of ['L', 'R']) {
    assert.equal(rig.getObjectByName('Mandible' + side)!.parent, rig.getObjectByName('Mask'))
    for (const part of ['Forewing', 'Hindwing', 'Legs'])
      assert.equal(rig.getObjectByName(part + side)!.parent, rig)
  }
  const box = new Box3().setFromObject(rig, true)
  assert.ok(box.max.x - box.min.x > courses.rubin.chases[0].runway.w!)
})

test('Stingwing stays in frame for the reveal and each spit, even when the reverse shot is skipped', async () => {
  const file = readFileSync(new URL('../public/stingwing.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(new Uint8Array(file).buffer, '')
  const wasp = new Stingwing(new Scene(), scene)
  const head = wasp.group.getObjectByName('Mask')!
  for (const aspect of [16 / 9, 390 / 844]) {
    for (const [late, reduced] of [
      [false, false],
      [true, false],
      [false, true],
    ]) {
      const g = new Game('rubin')
      const [run] = g.course.chases
      g.p = { x: run.x, y: run.y, z: late ? run.turnZ - 1 : run.z }
      g.land(run.start)
      g.chase.step(g)
      const camera = new WallCamera()
      const base = new PerspectiveCamera(49, aspect, 0.08, 300)
      for (const z of [g.p.z, ...run.shots.map((q) => q.z - poison.descent), run.end]) {
        g.p.z = z
        g.chase.z = z - 9
        g.chase.step(g)
        const p = new Vector3(g.p.x, g.p.y, -z)
        wasp.update(g, p, reduced, reduced)
        if (reduced && g.chase.escape) {
          assert.ok(!wasp.group.visible)
          continue
        }
        const lens = camera.frame(g, p, base, reduced, 1 / 60)!
        lens.updateMatrixWorld()
        const point = head.localToWorld(new Vector3(0, 0, -2.5)).project(lens)
        assert.ok(wasp.group.visible && head.parent!.visible)
        assert.ok(
          Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1,
          JSON.stringify({ aspect, late, reduced, z, point }),
        )
      }
    }
  }
})

for (const [level, pursuer, shot, launch, land, count] of [
  ['tesla', 'Memory Wall', shock, 'wallBolt', 'wallShock', 4],
  ['maxwell', 'Railjaw', mine, 'mineDrop', 'mineBurst', 8],
  ['turing', 'Pulseclaw', pulse, 'sonar', 'sonicBoom', 7],
  ['blackwell', 'Nullkraken', gravity, 'vortex', 'collapse', 7],
  ['ada', 'Prismfang', prism, 'refract', 'laserStrike', 8],
  ['ampere', 'Firehawk', fireRain, 'firefall', 'firestrike', 7],
  ['rubin', 'Stingwing', poison, 'spit', 'splat', 6],
] as const) {
  const name = pursuer + ' on ' + level
  test(name + ' restarts the full chase on every capture and rearms the road', () => {
    const g = new Game(level)
    const [run] = g.course.chases
    assert.equal(run.pursuer, pursuer)
    g.p = { x: run.x + 2, y: run.y, z: run.turnZ - 1 }
    g.land(run.start)
    g.tick = 1
    g.awake = 32
    g.chase.step(g)
    const anchor = { ...g.anchor }
    const block = g.course.blockers!.find((q) => q.z > run.z && q.z < run.end)!
    for (const [lanes, effect] of [
      [32, null],
      [1, null],
      [1, 'mega'],
      [16, 'clone'],
    ] as const) {
      for (let i = 0; i < 80; i++) g.step()
      assert.ok(g.chase.destroyedZ > run.z - 11 && g.chase.destroyedZ < g.p.z)
      g.encounters.hazards.tripped.add(block).add(run.shots[0])
      g.encounters.effect = effect
      g.encounters.until = g.tick + HZ
      g.lanes = lanes
      g.chase.z = g.p.z - 1
      g.step({ x: -1 })
      assert.deepEqual(
        g.events.map((e) => e.type),
        ['crash', 'recover', 'chase'],
      )
      assert.equal(g.chase.active, run)
      assert.equal(g.lanes, lanes)
      assert.equal(g.chase.entryZ, run.z)
      assert.equal(g.chase.destroyedZ, -Infinity)
      assert.equal(g.chase.gap(g), 11)
      assert.equal(g.ground, run.start.id)
      assert.deepEqual(g.p, { x: run.x, y: run.y, z: run.z })
      assert.deepEqual(g.v, { x: 0, y: 0, z: run.speed })
      assert.deepEqual(g.anchor, anchor)
      assert.equal(g.encounters.hazards.tripped.size, 0)
    }
    assert.equal(g.recoveries, 4)
  })

  test(name + ' saves the exit even if 07 immediately jumps off the side', () => {
    const g = new Game(level)
    const [run] = g.course.chases
    g.tick = 1
    g.p = { x: run.x, y: run.y, z: run.end - 4 }
    g.land(run.runway)
    g.chase.step(g)
    while (g.chase.active && g.tick < HZ) g.step({ x: 1 })
    assert.ok(g.chase.escape)
    g.step({ x: 1, jump: true, jumpHeld: true })
    assert.ok(!g.ground)
    for (let i = 0; i < 2 * HZ && !g.recoveries; i++) g.step({ x: 1, jumpHeld: true })
    assert.equal(g.recoveries, 1)
    assert.ok(g.p.z > run.end)
    assert.ok(g.course.checkpoints.includes(g.ground))
  })

  test(name + ' leaves a gap behind the exit even after a jump or recovery', () => {
    const g = new Game(level)
    const [run] = g.course.chases
    g.tick = 1
    g.p = { x: run.x, y: run.y, z: run.end - 4 }
    g.land(run.runway)
    g.chase.step(g)
    while (g.chase.active && g.tick < HZ) g.step()
    assert.ok(g.chase.escape)
    const exit = g.anchor.id
    assert.ok(!g.tops.includes(run.approach))
    for (const jump of [false, true]) {
      if (jump) {
        for (let t = 0; t < HZ; t++) g.step()
        for (let t = 0; t < 24; t++) g.step({ z: -1 })
        g.step({ z: -1, jump, jumpHeld: true })
        assert.ok(g.landingVote?.miss)
      }
      const before = g.recoveries
      for (let t = 0; t < 2 * HZ && g.recoveries === before; t++) {
        g.step({ z: -1, jumpHeld: jump })
        assert.notEqual(g.ground, run.runway.id)
        assert.ok(!g.chase.active)
      }
      assert.equal(g.recoveries, before + 1)
      assert.equal(g.ground, exit)
      assert.ok(g.p.z > run.end)
      assert.ok(!g.tops.includes(run.start) && !g.tops.includes(run.runway))
    }
    assert.ok(new Game(level).tops.includes(run.runway))
  })

  test(name + ' gives warning and leaves a route to each next ring', () => {
    const g = new Game(level)
    const [run] = g.course.chases
    const rings = g.course.rings.filter((q) => q.z >= run.z && q.z < run.end)
    const strikes = new Set(run.shots.map((q) => q.z))
    assert.equal(strikes.size, rings.length - 1)
    assert.equal(run.shots.length, count)
    assert.ok(run.shots[0].z - shot.warning >= run.turnZ + 13.3)
    for (const q of run.shots) {
      const next = rings.find((r) => r.z > q.z)!
      assert.ok(Math.abs(q.x - next.x) > shot.radius)
      assert.ok(rings.every((r) => Math.abs(q.z - r.z) > (rings.length > 6 ? 5 : 8)))
    }
    g.p = { x: run.x, y: run.y, z: run.z + 0.05 }
    g.land(run.start)
    g.tick = 1
    g.chase.step(g)
    const falling = new Map<Point, number>()
    let impacts = 0
    while (g.chase.active && g.tick < 12 * HZ) {
      // Allow a quarter of a second after each gate before changing lanes.
      const row = rings.find((r) => r.z > g.p.z - run.speed * 0.25)
      const dx = (row?.x ?? run.x) - g.p.x - (g.v.x * Math.abs(g.v.x)) / 210
      g.step({ x: Math.abs(dx) > 0.3 ? Math.sign(dx) : 0, z: 1 })
      for (const e of g.events) {
        if (e.type === launch) falling.set(e.source!, g.tick)
        if (e.type === land) {
          impacts++
          assert.ok(g.tick - falling.get(e.source!)! >= HZ * 0.65)
          assert.ok(e.source!.z - g.p.z > shot.radius)
        }
        assert.ok(!['crash', 'recover'].includes(e.type))
      }
    }
    assert.ok(g.chase.escape)
    assert.equal(impacts, run.shots.length)
  })

  test(name + ' hazards hit once per pass, respect protection and rearm on retry', () => {
    const g = new Game(level)
    const [run] = g.course.chases
    const [q] = run.shots
    for (const protectedRun of [false, true]) {
      g.p = { x: q.x, y: run.y, z: q.z - 4 }
      g.tick += 2 * HZ
      g.lanes = g.awake = 16
      g.land(run.runway)
      g.chase.step(g)
      assert.ok(!g.encounters.hazards.tripped.has(q))
      if (protectedRun) {
        g.encounters.effect = 'clone'
        g.encounters.until = g.tick + HZ
      }
      const contacts = []
      while (g.p.z < q.z + 2 && g.chase.active) {
        g.step({ z: 1 })
        for (const e of g.events)
          if (e.type === 'shield' || e.type === 'crash') {
            contacts.push(e.type)
            assert.ok(Math.abs(q.z - g.p.z) < shot.radius)
            if (!protectedRun) assert.ok(g.v.z < run.speed)
          }
      }
      assert.deepEqual(contacts, [protectedRun ? 'shield' : 'crash'])
      assert.equal(g.lanes, protectedRun ? 16 : 12)
      assert.ok(g.encounters.hazards.tripped.has(q))
      g.recover()
    }
  })
}
