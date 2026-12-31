import * as T from 'three'
import type { Boss } from './boss.ts'

// Sample the support hull once in bind space. Tight points matter here:
// the bounding box of an outstretched feather would stop the wing midair.
function support(node: T.Object3D) {
  const tips: T.Vector3[] = []
  const v = new T.Vector3()
  if (node instanceof T.Mesh) {
    const points = node.geometry.getAttribute('position')
    const seen = new Set<number>()
    for (let i = 0; i < 27; i++) {
      const x = (i % 3) - 1,
        y = (Math.floor(i / 3) % 3) - 1,
        z = Math.floor(i / 9) - 1
      let best = -Infinity,
        index = 0
      for (let j = 0; j < points.count; j++) {
        const d = points.getX(j) * x + points.getY(j) * y + points.getZ(j) * z
        if (d > best) {
          best = d
          index = j
        }
      }
      if (!seen.has(index)) tips.push(v.fromBufferAttribute(points, index).clone())
      seen.add(index)
    }
  }
  return tips
}

// A joint can lift a whole articulated branch, e.g. Riptide's claw must
// stop at the dock whether the thumb is closed or open. Build once after
// batching so the support tips come from the finished meshes.
function branch(node: T.Object3D) {
  const tips = support(node)
  const children = node.children.map(branch)
  const matrix = new T.Matrix4(),
    v = new T.Vector3()
  return function depth(b: Boss, parent: T.Matrix4, push: number): number {
    if (!node.visible) return push
    node.updateMatrix()
    matrix.multiplyMatrices(parent, node.matrix)
    for (const point of tips) {
      v.copy(point).applyMatrix4(matrix)
      if (v.y < 1.72 - push) push = Math.max(push, 0.12 + b.elevation(v.x, -v.z) - v.y)
    }
    for (const child of children) push = child(b, matrix, push)
    return push
  }
}

export function contact(node: T.Object3D) {
  let depth: ReturnType<typeof branch> | undefined
  const inverse = new T.Matrix4(),
    up = new T.Vector3()
  return (b: Boss, parent: T.Matrix4, plant = 0) => {
    depth ??= branch(node)
    const dy = depth(b, parent, -plant)
    if (dy) node.position.addScaledVector(up.setFromMatrixColumn(inverse.copy(parent).invert(), 1), dy)
  }
}
