import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Match the two-segment RoundedBoxGeometry profile on the original indexed
// grid. The game uses solid materials or deck coordinates, so no UV unwrap.
const segments = 5
const halfStep = 0.5 / segments
const grid = new T.BoxGeometry(1, 1, 1, segments, segments, segments)
export function roundedBox(w: number, h: number, d: number, radius: number) {
  const geo = new T.BufferGeometry()
  const position = grid.attributes.position.clone()
  const normal = grid.attributes.normal.clone()
  const r = Math.min(w / 2, h / 2, d / 2, radius)
  const n = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(position, i)
    const x = Math.sign(n.x),
      y = Math.sign(n.y),
      z = Math.sign(n.z)
    n.set(n.x - x * halfStep, n.y - y * halfStep, n.z - z * halfStep).normalize()
    position.setXYZ(i, (w / 2 - r) * x + r * n.x, (h / 2 - r) * y + r * n.y, (d / 2 - r) * z + r * n.z)
    normal.setXYZ(i, n.x, n.y, n.z)
  }
  return geo.setIndex(grid.index).setAttribute('position', position).setAttribute('normal', normal)
}

// Copy just the attributes used by the batched materials. GLB attributes
// can be interleaved or quantized and must be decoded before transforming.
export function bake(mesh: T.Mesh) {
  const source: T.BufferGeometry = mesh.geometry
  const geo = new T.BufferGeometry()
  for (const key of ['position', 'normal']) {
    const attr = source.getAttribute(key)
    const copy = new T.BufferAttribute(new Float32Array(attr.count * 3), 3)
    if (!attr.normalized && attr.array instanceof Float32Array && attr instanceof T.BufferAttribute)
      copy.array.set(attr.array)
    else for (let i = 0; i < attr.count; i++) copy.setXYZ(i, attr.getX(i), attr.getY(i), attr.getZ(i))
    geo.setAttribute(key, copy)
  }
  for (const key of ['plate', 'ink']) {
    if (source.hasAttribute(key)) geo.setAttribute(key, source.getAttribute(key))
  }
  if (source.index) geo.setIndex(source.index)
  else geo.setIndex(Array.from({ length: source.attributes.position.count }, (_, i) => i))
  mesh.updateMatrix()
  return geo.applyMatrix4(mesh.matrix)
}

// Static course meshes are baked in world coordinates. Keep nearby parts
// contiguous so the visible stretch still costs one draw per material.
const sectionLength = 16
function courseMesh(parts: T.BufferGeometry[], material: T.Material) {
  const bins = new Map<number, T.BufferGeometry[]>()
  for (const part of parts) {
    const { min, max } = part.boundingBox!
    const section = Math.floor(-(min.z + max.z) / (2 * sectionLength))
    if (!bins.has(section)) bins.set(section, [])
    bins.get(section)!.push(part)
  }
  const ordered: T.BufferGeometry[] = []
  let offset = 0
  const ranges = [...bins.keys()]
    .sort((a, b) => a - b)
    .map((key) => {
      const bounds = new T.Box3()
      const start = offset
      for (const part of bins.get(key)!) {
        bounds.union(part.boundingBox!)
        ordered.push(part)
        offset += part.index!.count
      }
      return { start, end: offset, bounds }
    })
  const mesh = new T.Mesh(mergeGeometries(ordered), material)
  mesh.intersectsFrustum = (frustum) => {
    let first = 0,
      last = ranges.length - 1
    while (first <= last && !frustum.intersectsBox(ranges[first].bounds)) first++
    if (first > last) return false
    while (last > first && !frustum.intersectsBox(ranges[last].bounds)) last--
    const start = ranges[first].start
    mesh.geometry.setDrawRange(start, ranges[last].end - start)
    return true
  }
  return mesh
}

export function batch(g: T.Group, mode: 'indexed' | 'faces' | 'course' = 'indexed') {
  const buckets = new Map<T.Material, T.BufferGeometry[]>()
  for (const m of [...g.children]) {
    if (!(m instanceof T.Mesh) || m instanceof T.InstancedMesh || Array.isArray(m.material)) continue
    if (!buckets.has(m.material)) buckets.set(m.material, [])
    buckets.get(m.material)!.push(bake(m))
    g.remove(m)
  }
  for (const [mat, parts] of buckets) {
    if (mode === 'course') {
      // A floor or rail spanning many sections would hold the draw range
      // open even when all adjacent scenery lies outside the camera.
      const long: T.BufferGeometry[] = []
      const local: T.BufferGeometry[] = []
      for (const part of parts) {
        part.computeBoundingBox()
        const { min, max } = part.boundingBox!
        if (max.z - min.z > 3 * sectionLength) long.push(part)
        else local.push(part)
      }
      if (local.length) g.add(courseMesh(local, mat))
      if (long.length) g.add(new T.Mesh(mergeGeometries(long), mat))
    } else {
      const geo = mergeGeometries(parts)
      g.add(new T.Mesh(mode === 'faces' ? geo.toNonIndexed() : geo, mat))
    }
  }
}
