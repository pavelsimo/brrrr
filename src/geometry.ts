import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Point } from './course.ts'
export const tau = Math.PI * 2
export const mint = 0x65ffdc,
  rose = 0xff5187,
  amber = 0xff9034,
  gold = 0xffc258,
  ice = 0x85e9ff
export const metal = (color: number, metalness = 0.5, roughness = 0.32) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
export const bright = (color: number, strength = 1) =>
  new T.MeshBasicMaterial({ fog: false, color: new T.Color(color).multiplyScalar(strength) })
export const steel = metal(0x324766, 0.55, 0.44),
  black = metal(0x0b1628),
  copper = metal(0xb25428, 0.8),
  cream = metal(0xb9ad96, 0.28)
export const world = (p: Point) => new T.Vector3(p.x, p.y, -p.z)
export const add = <O extends T.Object3D>(group: T.Object3D, obj: O, x = 0, y = 0, z = 0) => {
  obj.position.set(x, y, z)
  group.add(obj)
  return obj
}
export const box = (
  g: T.Object3D,
  mat: T.Material,
  w: number,
  h: number,
  d: number,
  x = 0,
  y = 0,
  z = 0,
  r = 0,
) => add(g, new T.Mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), mat), x, y, z)
export const drum = (g: T.Object3D, mat: T.Material, r: number, h: number, y: number, n = 64) =>
  add(g, new T.Mesh(new T.CylinderGeometry(r, r, h, n), mat), 0, y)
export const hoop = (g: T.Object3D, mat: T.Material, r: number, t: number, y = 0, flat = true) => {
  const mesh = add(g, new T.Mesh(new T.TorusGeometry(r, t, 8, 64), mat), 0, y)
  if (flat) mesh.rotation.x = Math.PI / 2
  return mesh
}
export function gradient(shadow = false) {
  const cvs = document.createElement('canvas')
  cvs.width = cvs.height = 128
  const ctx = cvs.getContext('2d')!,
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [t, a] of shadow
    ? [
        [0, 1],
        [0.5, 0.87],
        [1, 0],
      ]
    : [
        [0, 1],
        [0.15, 0.62],
        [0.4, 0.22],
        [0.65, 0.07],
        [1, 0],
      ])
    grad.addColorStop(t, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(cvs)
}
export const soft = gradient(),
  shade = gradient(true)
export function halo(g: T.Object3D, col: number, size: number, opacity: number, x = 0, y = 0, z = 0) {
  const s = add(
    g,
    new T.Sprite(
      new T.SpriteMaterial({
        map: soft,
        color: col,
        blending: T.AdditiveBlending,
        opacity,
        transparent: true,
        depthWrite: false,
      }),
    ),
    x,
    y,
    z,
  )
  s.scale.setScalar(size)
  return s
}
// Combine parts in local space, preserving the original materials.
export function batch(g: T.Group) {
  const buckets = new Map<T.Material, T.BufferGeometry[]>()
  for (const m of [...g.children]) {
    if (!(m instanceof T.Mesh) || m instanceof T.InstancedMesh || Array.isArray(m.material)) continue
    m.updateMatrix()
    let geo = m.geometry as T.BufferGeometry
    geo = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const key of Object.keys(geo.attributes)) {
      if (key === 'plate' || key === 'ink') continue
      if (!['position', 'normal'].includes(key)) {
        geo.deleteAttribute(key)
        continue
      }
      const attr = geo.getAttribute(key)
      if (
        attr.normalized ||
        attr.array.constructor !== Float32Array ||
        'isInterleavedBufferAttribute' in attr
      ) {
        const values = new Float32Array(attr.count * 3)
        for (let j = 0; j < attr.count; j++) values.set([attr.getX(j), attr.getY(j), attr.getZ(j)], 3 * j)
        geo.setAttribute(key, new T.BufferAttribute(values, 3))
      }
    }
    geo.applyMatrix4(m.matrix)
    if (!buckets.has(m.material)) buckets.set(m.material, [])
    buckets.get(m.material)!.push(geo)
    g.remove(m)
  }
  for (const [mat, geos] of buckets) add(g, new T.Mesh(mergeGeometries(geos), mat))
}
