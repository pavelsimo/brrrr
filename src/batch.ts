import * as T from 'three'
import { mergeGeometries, mergeAttributes } from 'three/addons/utils/BufferGeometryUtils.js'

// Match the two-segment RoundedBoxGeometry profile on the original indexed
// grid. The game uses solid materials or deck coordinates, so no UV unwrap.
const segments = 5
const halfStep = 0.5 / segments
const identity = new T.Matrix3()
const noRotation = new T.Quaternion()
const unitScale = new T.Vector3(1, 1, 1)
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
function attributes(source: T.BufferGeometry) {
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
  return geo
}

export function bake(mesh: T.Mesh) {
  mesh.updateMatrix()
  return attributes(mesh.geometry).applyMatrix4(mesh.matrix)
}

// Reuse primitive templates only while constructing static scenery. Deck
// details with their own plate coordinates must keep private geometry.
export class Scenery extends T.Group {
  templates = new Map<string, T.BufferGeometry>()

  template(key: string, create: () => T.BufferGeometry) {
    let geo = this.templates.get(key)
    if (!geo) this.templates.set(key, (geo = create()))
    return geo
  }
}

// Most scenery consists of translated copies of a few shapes. Keep a
// single normalized copy per shape and translate into the final buffer.
type Part = { geo: T.BufferGeometry; offset: T.Vector3; bounds: T.Box3 }
function courseParts(meshes: T.Mesh[]) {
  const templates = new Map<T.BufferGeometry, T.BufferGeometry>()
  const origin = new T.Vector3()
  return meshes.map((mesh) => {
    const translated = mesh.quaternion.equals(noRotation) && mesh.scale.equals(unitScale)
    let geo = translated ? templates.get(mesh.geometry) : undefined
    const offset = translated ? mesh.position : origin
    if (!geo) {
      geo = translated ? attributes(mesh.geometry) : bake(mesh)
      // Match applyMatrix4's normal normalization on translated copies.
      if (translated) geo.attributes.normal.applyNormalMatrix(identity)
      geo.computeBoundingBox()
      if (translated) templates.set(mesh.geometry, geo)
    }
    const bounds = geo.boundingBox!.clone().translate(offset)
    // Match the Float32 rounding of the uploaded positions at section edges.
    for (const p of [bounds.min, bounds.max]) p.set(Math.fround(p.x), Math.fround(p.y), Math.fround(p.z))
    return { geo, offset, bounds }
  })
}

function pack(parts: Part[]) {
  let vertices = 0,
    indices = 0
  for (const { geo } of parts) {
    vertices += geo.attributes.position.count
    indices += geo.index!.count
  }
  const result = new T.BufferGeometry()
  const position = new Float32Array(vertices * 3)
  const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices)
  let vertex = 0,
    cursor = 0
  for (const { geo, offset } of parts) {
    const src = geo.attributes.position.array
    for (let i = 0, j = vertex * 3; i < src.length; i += 3, j += 3) {
      position[j] = src[i] + offset.x
      position[j + 1] = src[i + 1] + offset.y
      position[j + 2] = src[i + 2] + offset.z
    }
    const ids = geo.index!.array
    for (let i = 0; i < ids.length; i++) index[cursor++] = vertex + ids[i]
    vertex += geo.attributes.position.count
  }
  result.setIndex(new T.BufferAttribute(index, 1))
  result.setAttribute('position', new T.BufferAttribute(position, 3))
  for (const key of ['normal', 'plate', 'ink']) {
    if (parts[0].geo.hasAttribute(key))
      result.setAttribute(
        key,
        mergeAttributes(parts.map(({ geo }) => geo.getAttribute(key) as T.BufferAttribute))!,
      )
  }
  return result
}

// Static course meshes are baked in world coordinates. Keep nearby parts
// contiguous so the visible stretch still costs one draw per material.
const sectionLength = 16
function courseMesh(parts: Part[], material: T.Material) {
  const bins = new Map<number, Part[]>()
  for (const part of parts) {
    const { min, max } = part.bounds
    const section = Math.floor(-(min.z + max.z) / (2 * sectionLength))
    if (!bins.has(section)) bins.set(section, [])
    bins.get(section)!.push(part)
  }
  const ordered: Part[] = []
  let offset = 0
  const ranges = [...bins.keys()]
    .sort((a, b) => a - b)
    .map((key) => {
      const bounds = new T.Box3()
      const start = offset
      for (const part of bins.get(key)!) {
        bounds.union(part.bounds)
        ordered.push(part)
        offset += part.geo.index!.count
      }
      return { start, end: offset, bounds }
    })
  const mesh = new T.Mesh(pack(ordered), material)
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
  const buckets = new Map<T.Material, T.Mesh[]>()
  // Compact in one pass. Object3D.remove searches and splices the remaining
  // children for every part, which is quadratic on a whole city block.
  let kept = 0
  for (const m of g.children) {
    if (!(m instanceof T.Mesh) || m instanceof T.InstancedMesh || Array.isArray(m.material)) {
      g.children[kept++] = m
      continue
    }
    if (!buckets.has(m.material)) buckets.set(m.material, [])
    buckets.get(m.material)!.push(m)
    m.parent = null
  }
  g.children.length = kept
  if (g instanceof Scenery) g.templates.clear()
  for (const [mat, meshes] of buckets) {
    if (mode === 'course') {
      // A floor or rail spanning many sections would hold the draw range
      // open even when all adjacent scenery lies outside the camera.
      const long: Part[] = []
      const local: Part[] = []
      for (const part of courseParts(meshes)) {
        const { min, max } = part.bounds
        if (max.z - min.z > 3 * sectionLength) long.push(part)
        else local.push(part)
      }
      if (local.length) g.add(courseMesh(local, mat))
      if (long.length) g.add(new T.Mesh(pack(long), mat))
    } else {
      const geo = mergeGeometries(meshes.map((mesh) => bake(mesh)))
      g.add(new T.Mesh(mode === 'faces' ? geo.toNonIndexed() : geo, mat))
    }
  }
}

// Compact the visible transforms in place. Upload only when the set changes.
// Poses and bounds are static, in world space, even for shader-driven rotors.
export function visibleInstances(
  geometry: T.BufferGeometry,
  material: T.Material,
  units: { pose: T.Matrix4; bounds: T.Box3 }[],
) {
  const array = new T.InstancedMesh(geometry, material, units.length)
  const uploaded: T.Matrix4[] = []
  array.intersectsFrustum = (frustum) => {
    // Both the light and the camera test the map's small shadow-casting banks.
    // Keep their instance list stable between passes. Otherwise the shadow
    // frustum can remove machines that are visible to the camera.
    if (array.castShadow && !units.some(({ bounds }) => frustum.intersectsBox(bounds))) return false
    let n = 0
    let changed = false
    for (const unit of units) {
      if (!array.castShadow && !frustum.intersectsBox(unit.bounds)) continue
      if (uploaded[n] !== unit.pose) {
        uploaded[n] = unit.pose
        array.setMatrixAt(n, unit.pose)
        changed = true
      }
      n++
    }
    array.count = n
    if (changed) array.instanceMatrix.needsUpdate = true
    return n > 0
  }
  return array
}

export type DistrictKit = {
  source: T.Group
  flow: { value: number }
  surge: { value: number }
}

// Meshopt stores a dequantisation transform below the named node. Include
// it when computing both the instance and its world-space visibility box.
export function moduleBank(
  root: T.Group,
  source: T.Group,
  name: string,
  material: T.Material,
  poses: T.Matrix4[],
) {
  const mesh = source.getObjectByName(name)?.getObjectByProperty('isMesh', true)
  if (!(mesh instanceof T.Mesh) || !poses.length) return
  mesh.updateWorldMatrix(true, false)
  const geometry: T.BufferGeometry = mesh.geometry
  geometry.computeBoundingBox()
  const units = poses.map((p) => {
    const pose = new T.Matrix4().multiplyMatrices(p, mesh.matrixWorld)
    return { pose, bounds: geometry.boundingBox!.clone().applyMatrix4(pose) }
  })
  const bank = visibleInstances(geometry, material, units)
  bank.name = name
  root.add(bank)
}
