import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { threadCasing } from '../src/thread-geometry.ts'

test('the compact thread shell is closed and the visor inserts only open into the shell', () => {
  const profiles = [
    [0.86, 0.68, 0.69, 0.187, false],
    [0.7, 0.52, 0.2, 0.09, true],
    [0.78, 0.555, 0.21, 0.105, true],
    [0.718, 0.469, 0.19, 0.095, true],
  ] as const
  for (const [w, h, d, r, insert] of profiles) {
    const geometry = threadCasing(w, h, d, r, insert)
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox!
    assert.ok(max.distanceTo(new Vector3(w / 2, h / 2, d / 2)) < 1e-6)
    if (!insert) assert.ok(min.distanceTo(max.clone().negate()) < 1e-6)
    const { position, normal } = geometry.attributes
    const indices = geometry.index!.array
    assert.ok(indices.length / 3 <= 108)
    assert.ok(position.count <= 56)
    const edges = new Set<number>()
    for (let i = 0; i < indices.length; i += 3) {
      const triangle = [indices[i], indices[i + 1], indices[i + 2]]
      const [a, b, c] = triangle.map((n) => new Vector3().fromBufferAttribute(position, n))
      const face = b.sub(a).cross(c.sub(a)).normalize()
      for (let j = 0; j < 3; j++) {
        const from = triangle[j],
          to = triangle[(j + 1) % 3]
        assert.ok(face.dot(new Vector3().fromBufferAttribute(normal, from)) > 0.8)
        if (!edges.delete(to * position.count + from)) edges.add(from * position.count + to)
      }
    }
    assert.equal(edges.size, insert ? 12 : 0)
    for (const edge of edges) assert.equal(position.getZ(edge % position.count), min.z)
  }
})
