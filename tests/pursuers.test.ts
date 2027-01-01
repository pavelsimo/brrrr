import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Mesh, PerspectiveCamera, ShaderMaterial, SkinnedMesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { attacks, pulse, pulseRadius } from '../src/chase.ts'
import { courses, levels, type Level } from '../src/levels.ts'
import { Pursuer } from '../src/pursuers.ts'
import { WallCamera } from '../src/wall-camera.ts'
import { Game } from '../src/sim.ts'

function chase(level: Level) {
  const g = new Game(level)
  const [run] = g.course.chases
  g.p = { x: run.x, y: run.y, z: run.z }
  g.land(run.start)
  g.tick = 1
  g.chase.step(g)
  return g
}

test('Tesla alone uses the Memory Wall and each runway has its own pursuer', () => {
  const roster = levels.flatMap((level) => courses[level].chases.map((run) => run.pursuer))
  assert.equal(courses.tesla.chases[0].pursuer, 'Memory Wall')
  assert.equal(roster.length, 7)
  assert.equal(new Set(roster).size, 7)
})

for (const [level, name, bones] of [
  ['maxwell', 'Railjaw', ['Mandible', 'Tail_fin']],
  ['turing', 'Pulseclaw', ['Resonator', 'Crusher']],
  ['blackwell', 'Nullkraken', ['Mantle', 'Accretion']],
  ['ada', 'Prismfang', ['Crown_-1', 'Crown_+0', 'Crown_+1']],
] as const) {
  test(name + ' animates its weapon pivots and marks every live lane even without motion', async () => {
    const file = readFileSync(new URL('../public/' + name.toLowerCase() + '.glb', import.meta.url))
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const asset = await loader.parseAsync(new Uint8Array(file).buffer, '')
    const actor = new Pursuer(name)
    actor.install(asset)
    assert.ok(asset.scene.getObjectByProperty('isSkinnedMesh', true) instanceof SkinnedMesh)
    const g = chase(level)
    const run = g.chase.active!
    const shot = attacks[name]
    function frame(z: number, reduced = false) {
      g.p.z = z
      g.chase.z = z - 10
      actor.update(g, new Vector3(g.p.x, g.p.y, -z), reduced, false)
      const markers: number[] = []
      actor.group.traverseVisible((o) => {
        if (o instanceof Mesh && o.material instanceof ShaderMaterial && o.material.uniforms.remaining) {
          assert.equal(o.geometry.parameters.width, shot.radius * 2)
          markers.push(o.position.x)
        }
      })
      return markers
    }
    const pivots = bones.map((n) => asset.scene.getObjectByName(n)!)
    frame(run.z)
    const before = pivots.map((o) => o.position.clone())
    frame(run.z + run.speed)
    for (const [i, pivot] of pivots.entries()) assert.ok(pivot.position.distanceTo(before[i]) > 0.01)
    const split = run.shots.find((a) => run.shots.some((b) => a !== b && a.z === b.z))!
    const pair = run.shots.filter((q) => q.z === split.z)
    assert.equal(pair.length, 2)
    for (const reduced of [false, true]) {
      for (const q of run.shots) {
        const z = q.z - shot.descent + 1
        const expected = run.shots.filter((p) => p.z - z <= shot.warning && p.z >= z - 3).map((p) => p.x)
        assert.deepEqual(frame(z, reduced), expected)
      }
    }
    const [left, right] = pair
    g.encounters.hazards.tripped.add(left)
    const remaining = frame(left.z)
    assert.ok(remaining.includes(right.x))
    assert.ok(!remaining.includes(left.x))
    g.recover()
    frame(run.z)
    assert.equal(actor.group.visible, false)
  })
}

test('Nullkraken pulls nearby pilots without dragging a centred pilot out of the next lane', () => {
  function drift(dx: number, protectedRun = false) {
    const g = chase('blackwell')
    const run = g.chase.active!
    const q = run.shots[0]
    g.p.x = q.x + dx
    g.p.z = q.z - 2.8
    g.land(run.runway)
    if (protectedRun) {
      g.encounters.effect = 'mega'
      g.encounters.until = g.tick + 100
    }
    for (let i = 0; i < 20; i++) g.step({})
    return g.p.x - (q.x + dx)
  }
  assert.ok(drift(2) < -0.1)
  assert.equal(drift(2, true), 0)
  assert.equal(drift(3.8), 0)
})

test('Pulseclaw’s damage front grows from impact to the edge of the warning', () => {
  assert.equal(pulseRadius(pulse.impact), 0)
  assert.equal(pulseRadius(pulse.impact / 2), pulse.radius / 2)
  assert.equal(pulseRadius(0), pulse.radius)
  const g = chase('turing')
  const run = g.chase.active!
  const [q] = run.shots
  g.p.x = q.x
  g.p.z = q.z - pulse.radius
  g.land(run.runway)
  g.step({})
  assert.ok(!g.encounters.hazards.tripped.has(q))
  for (let i = 0; i < 6; i++) g.step({})
  assert.ok(g.encounters.hazards.tripped.has(q))
})

for (const [level, name, pivot, offset] of [
  ['maxwell', 'Railjaw', 'Mandible', 3.54],
  ['turing', 'Pulseclaw', 'Resonator', 1.7],
] as const) {
  test(name + ' keeps its weapon in frame until the reverse cut, even with a late model', async () => {
    const g = chase(level)
    const run = g.chase.active!
    const actor = new Pursuer(name)
    const camera = new WallCamera()
    const file = readFileSync(new URL('../public/' + name.toLowerCase() + '.glb', import.meta.url))
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const asset = await loader.parseAsync(new Uint8Array(file).buffer, '')
    const body = actor.group.children[0]
    for (const loaded of [false, true]) {
      if (loaded) actor.install(asset)
      for (const aspect of [390 / 844, 0.75, 0.95, 16 / 9]) {
        const base = new PerspectiveCamera(49, aspect, 0.08, 300)
        for (const reduced of [false, true]) {
          for (const dx of [-5.7, 5.7]) {
            function check(z: number, joint: string, depth: number, gap: number) {
              g.p.x = run.x + dx
              g.p.z = z
              g.chase.z = z - gap
              const p = new Vector3(g.p.x, g.p.y, -z)
              actor.update(g, p, reduced, reduced, aspect)
              const lens = camera.frame(g, p, base, reduced, 1 / 60)!
              lens.updateMatrixWorld()
              assert.ok(actor.group.visible && body.visible)
              assert.equal(body.children.length, 1)
              const port = body.getObjectByName(joint)!
              const tip = port.localToWorld(new Vector3(0, 0, depth)).project(lens)
              assert.ok(
                Math.abs(tip.x) < 0.94 && Math.abs(tip.y) < 0.94 && Math.abs(tip.z) < 1,
                [loaded, aspect, reduced, dx, z, tip.x, tip.y].join(' '),
              )
            }
            if (loaded && name === 'Pulseclaw' && !reduced) {
              for (let z = run.turnZ; z < run.turnZ + 13.3; z += 0.5) check(z, 'Visor', 0, 11)
            }
            for (const q of run.shots) check(q.z - attacks[name].descent, pivot, offset, 10)
            check(run.end - 0.1, pivot, offset, 10)
          }
        }
      }
    }
  })
}
