import * as T from 'three'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bake } from './batch.ts'
import { finish, hazardPaint } from './malware.ts'
import { levels, type Level } from './levels.ts'

export const shell = hazardPaint()

function merge(parts: T.BufferGeometry[]) {
  let vertices = 0,
    indices = 0
  for (const p of parts) {
    vertices += p.attributes.position.count
    indices += p.index!.count
  }
  const geo = new T.BufferGeometry()
  const index = new Uint32Array(indices)
  for (const [key, width] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['finish', 3],
  ] as const) {
    const out = new Float32Array(vertices * width)
    let at = 0
    for (const p of parts) {
      out.set(p.attributes[key].array as Float32Array, at)
      at += p.attributes[key].count * width
    }
    geo.setAttribute(key, new T.BufferAttribute(out, width))
  }
  let at = 0,
    base = 0
  for (const p of parts) {
    for (let i = 0; i < p.index!.count; i++) index[at++] = p.index!.getX(i) + base
    base += p.attributes.position.count
  }
  return geo.setIndex(new T.BufferAttribute(index, 1))
}

// Rebuild a loaded model with one mesh per moving part. Pivots survive.
export const moving =
  /^(interrupt_(body|wheels|ram)|scoreboard_(base|head)|divergence_(body|coil)|leak_(dome|base)|conflict_(body|shield[LR])|core_(shell|heart|petal\d)|packet_body|wall_(head|jaw|fan[LR]))$/
export function sculpt(source: T.Object3D): T.Group {
  const out = new T.Group()
  out.name = source.name
  out.position.copy(source.position)
  out.quaternion.copy(source.quaternion)
  const parts: T.BufferGeometry[] = []
  const paint = (mesh: T.Mesh, chain: T.Matrix4) => {
    const { color, name } = mesh.material as T.MeshStandardMaterial
    const geo = bake(new T.Mesh(mesh.geometry, mesh.material)).applyMatrix4(chain)
    // Mirrored armour has reversed winding once baked into the joint.
    if (chain.determinant() < 0) {
      const index = geo.index!.clone()
      for (let i = 0; i < index.count; i += 3) {
        const first = index.getX(i)
        index.setX(i, index.getX(i + 2))
        index.setX(i + 2, first)
      }
      geo.setIndex(index)
    }
    const n = geo.attributes.position.count
    const tint = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) tint.set([color.r, color.g, color.b], i * 3)
    geo.setAttribute('color', new T.BufferAttribute(tint, 3))
    const coat = finish(name.split('_')[0])
    const surface = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) surface.set(coat, i * 3)
    parts.push(geo.setAttribute('finish', new T.BufferAttribute(surface, 3)))
  }
  const visit = (node: T.Object3D, chain: T.Matrix4) => {
    if (node instanceof T.Mesh) paint(node, chain)
    for (const child of node.children) {
      if (moving.test(child.name)) {
        out.add(sculpt(child))
        continue
      }
      child.updateMatrix()
      visit(child, chain.clone().multiply(child.matrix))
    }
  }
  visit(source, new T.Matrix4())
  if (parts.length) out.add(new T.Mesh(merge(parts), shell))
  return out
}

// Named Blender objects are expressed in the local space of each joint.
// Keep one set of buffers across replays, pooled enemies and course changes.
export class CityEnemies {
  private parts = new Map<string, T.Group>()

  static async load(loader: GLTFLoader) {
    const response = await fetch(import.meta.env.BASE_URL + 'city-enemies.glb.gz')
    if (!response.ok) throw new Error('City enemies failed to load (' + response.status + ')')
    // Some hosts serve .gz with Content-Encoding and fetch already decoded it.
    const bytes = await response.arrayBuffer()
    const stream =
      new Uint8Array(bytes)[0] === 0x1f
        ? await new Response(
            new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),
          ).arrayBuffer()
        : bytes
    const { scene } = await loader.parseAsync(stream, '')
    return new CityEnemies(scene)
  }

  constructor(source: T.Group) {
    for (const node of source.children) this.parts.set(node.name, sculpt(node))
  }

  get(level: Level, name: string) {
    // The foundry supplies the shield unit on Tesla's copper trace.
    const factory = level === 'tesla' && name.startsWith('conflict_') ? 'ampere' : level
    return this.parts.get(factory + '_' + name)
  }

  // Stage all variants including arena summons in one multi-draw buffer.
  variants(parts: T.BufferGeometry[], role: 'scoreboard' | 'miss', names: string[]) {
    const offsets = new Map<Level, number>()
    for (const level of levels) {
      if (!this.get(level, role + '_' + names[0])) continue
      offsets.set(level, parts.length)
      for (const name of names) {
        const joint = this.get(level, role + '_' + name)!
        parts.push((joint.children[0] as T.Mesh).geometry)
      }
    }
    // Blackwell imports the Tesla gun chassis.
    if (role === 'scoreboard') offsets.set('blackwell', offsets.get('tesla')!)
    return offsets
  }
}
