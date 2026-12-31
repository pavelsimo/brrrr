import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bake } from './batch.ts'
import { finish, hazardPaint } from './malware.ts'

// Bake each moving joint to one indexed draw. Preserve the pivot and
// identity of every separate piece of hardware for the defeat animation.
export function bakeJoints(root: T.Group) {
  let i = 0
  const body = hazardPaint()
  body.name = root.name + ' enamel'
  function bakePart(part: T.Group) {
    const pieces: T.BufferGeometry[] = []
    for (const mesh of part.children.slice()) {
      if (mesh instanceof T.Group) bakePart(mesh)
      if (!(mesh instanceof T.Mesh) || mesh.material.name === 'hopper glow') continue
      const m = mesh.material as T.MeshStandardMaterial
      const { color, name } = m
      const coat = name ? finish(name) : [m.roughness, m.metalness, m.userData.coat ?? 0]
      const gradient = mesh.geometry.getAttribute('color')
      const geo = bake(mesh)
      // Reversing the silhouette of a fin flips winding. Never change the
      // source index, which may also belong to a non-mirrored part.
      if (mesh.matrix.determinant() < 0) {
        const ids = geo.index!.clone()
        for (let k = 0; k < ids.count; k += 3) {
          const first = ids.getX(k)
          ids.setX(k, ids.getX(k + 1))
          ids.setX(k + 1, first)
        }
        geo.setIndex(ids)
      }
      geo.computeBoundingBox()
      const center = geo.boundingBox!.getCenter(new T.Vector3())
      const n = geo.attributes.position.count
      const tint = new T.BufferAttribute(new Float32Array(3 * n), 3)
      const surface = new T.BufferAttribute(new Float32Array(3 * n), 3)
      const piece = new T.BufferAttribute(new Float32Array(4 * n), 4)
      const seed = (++i * 0.61803398875) % 1
      for (let j = 0; j < n; j++) {
        if (gradient)
          tint.setXYZ(j, color.r * gradient.getX(j), color.g * gradient.getY(j), color.b * gradient.getZ(j))
        else tint.setXYZ(j, color.r, color.g, color.b)
        surface.setXYZ(j, coat[0], coat[1], coat[2])
        piece.setXYZW(j, center.x, center.y, center.z, seed)
      }
      geo.setAttribute('color', tint)
      geo.setAttribute('finish', surface)
      geo.setAttribute('piece', piece)
      pieces.push(geo)
      part.remove(mesh)
    }
    if (pieces.length) part.add(new T.Mesh(mergeGeometries(pieces), body))
  }
  bakePart(root)
  return body
}
