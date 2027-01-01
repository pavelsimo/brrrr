import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { Box3, Mesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { courses, levels, type Level } from '../src/levels.ts'

const joints = {
  dropout: ['shell', 'legs'],
  collector: ['shell', 'fan'],
  interrupt: ['body', 'wheels', 'ram'],
  leak: ['base', 'dome'],
  divergence: ['body', 'coil'],
  conflict: ['body', 'shieldL', 'shieldR'],
  scoreboard: ['mount', 'leg', 'boot', 'hull', 'barrel', 'optic', 'lamp', 'lit'],
  miss: ['body', 'wing'],
}

// The arena summons enemies that do not appear on the approach.
// Glide interceptors share a city's Cache Miss airframe on every course.
const summons: Partial<Record<Level, (keyof typeof joints)[]>> = {
  tesla: ['scoreboard', 'leak'],
  ampere: ['scoreboard'],
  kepler: ['scoreboard'],
  fermi: ['scoreboard'],
  turing: ['interrupt'],
}

test('every regular encounter has a complete city model with game-scale moving parts', async () => {
  const packed = readFileSync(new URL('../public/city-enemies.glb.gz', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(new Uint8Array(gunzipSync(packed)).buffer, '')
  scene.updateMatrixWorld(true)
  const objects = new Map(scene.children.map((o) => [o.name, o]))
  const unused = new Set(objects.keys())
  for (const id of levels) {
    const { enemies, foes } = courses[id]
    const kinds = new Set([...enemies, ...foes].map((f) => f.kind))
    for (const kind of summons[id] ?? []) kinds.add(kind)
    // A retired encounter can still be summoned by the arena or the
    // rehearsal fixtures. Validate every stored variant and every live need.
    for (const kind of Object.keys(joints) as (keyof typeof joints)[])
      if (objects.has(id + '_' + kind + '_' + joints[kind][0])) kinds.add(kind)
    kinds.add('miss')
    for (const kind of kinds) {
      const bounds = new Box3()
      const parts = id === 'tesla' && kind === 'dropout' ? ['shell', 'arm', 'shin', 'foot'] : joints[kind]
      for (const joint of parts) {
        const factory =
          id === 'blackwell' && kind === 'scoreboard'
            ? 'tesla'
            : id === 'tesla' && kind === 'conflict'
              ? 'ampere'
              : id
        const key = factory + '_' + kind + '_' + joint
        const part = objects.get(key)
        assert.ok(part, key)
        unused.delete(key)
        const box = new Box3().setFromObject(part, true)
        assert.ok(!box.isEmpty() && box.getSize(new Vector3()).length() < 6, key)
        bounds.union(box)
        part.traverse((m) => {
          if (!(m instanceof Mesh)) return
          assert.ok(m.geometry.index?.count && m.geometry.attributes.normal, key)
          assert.match(
            m.material.name,
            /^(Enamel|Glow|Slime|Gilt|Graphite|Visor|Titanium|Crystal)_[\dA-F]{6}$/,
            key,
          )
        })
        if (joint === 'ram') assert.ok(part.position.distanceTo(new Vector3(0, 0.65, 0.8)) < 0.001, key)
        if (joint === 'coil') assert.ok(Math.abs(part.position.y - 0.55) < 0.001, key)
        if (joint === 'shieldL') assert.ok(part.position.x < -1 && box.max.x < 0.05, key)
        if (joint === 'shieldR') assert.ok(part.position.x > 1 && box.min.x > -0.05, key)
        if (joint === 'fan') assert.ok(part.position.z > 0.5 && part.position.y > 0.5, key)
      }
      if (kind === 'dropout' || kind === 'collector') {
        const height = kind === 'dropout' ? 1.33 : 1.77
        assert.ok(Math.abs(bounds.max.y - height) < 0.26, id + ' ' + kind + ' ' + bounds.max.y)
      }
    }
  }
  assert.deepEqual([...unused], [])
})
