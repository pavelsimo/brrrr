import * as T from 'three'
import type { Boss } from './boss.ts'
const rise = T.MathUtils.smoothstep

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

export function contact(node: T.Object3D) {
  const own = support(node)
  const children = node.children.filter((c) => c instanceof T.Mesh).map((c) => ({ c, tips: support(c) }))
  const matrix = new T.Matrix4(),
    local = new T.Matrix4(),
    inverse = new T.Matrix4()
  const v = new T.Vector3(),
    up = new T.Vector3()
  function depth(b: Boss, points: T.Vector3[], m: T.Matrix4) {
    let push = -Infinity
    for (const point of points) {
      v.copy(point).applyMatrix4(m)
      if (v.y < 1.72 - push) push = Math.max(push, 0.12 + b.elevation(v.x, -v.z) - v.y)
    }
    return push
  }
  return (b: Boss, parent: T.Matrix4, plant = 0) => {
    node.updateMatrix()
    matrix.multiplyMatrices(parent, node.matrix)
    let push = depth(b, own, matrix)
    for (const { c, tips } of children) {
      if (!c.visible) continue
      c.updateMatrix()
      local.multiplyMatrices(matrix, c.matrix)
      push = Math.max(push, depth(b, tips, local))
    }
    const dy = Math.max(-plant, push)
    if (dy) node.position.addScaledVector(up.setFromMatrixColumn(inverse.copy(parent).invert(), 1), dy)
  }
}

// A pauldron, a pincer and a fan of flight feathers have different pivots.
// Save the socket in arena space at impact, then let the armor fly free.
export function release(fx: T.Group, guard: T.Mesh, s: number) {
  const shell = guard.clone()
  const clear = contact(shell)
  const ground = new T.Matrix4()
  fx.add(shell)
  shell.visible = false
  const p = new T.Vector3(),
    q = new T.Quaternion(),
    k = new T.Vector3(),
    m = new T.Matrix4()
  let owner: Boss | undefined,
    at = -1
  return (b: Boss, threshold: number, still: boolean) => {
    const age = b.contactAge
    const broken = b.damage > threshold || (b.damage === threshold && age >= 0)
    shell.visible = broken && !still && b.damage === threshold && age < 65
    if (!shell.visible) {
      owner = undefined
      return
    }
    if (owner !== b || at !== b.lastHit) {
      owner = b
      at = b.lastHit
      guard.updateWorldMatrix(true, false)
      m.copy(fx.parent!.matrixWorld).invert().multiply(guard.matrixWorld).decompose(p, q, k)
    }
    const u = age / 65
    shell.position.copy(p)
    shell.position.x += s * u * 10
    shell.position.y += u * (11 - 15 * u)
    shell.position.z += u * 2
    shell.quaternion.copy(q)
    shell.rotateZ(-s * u * 4.5)
    shell.rotateX(u * 3.1)
    shell.scale.copy(k).multiplyScalar(1 - rise(u, 0.38, 1))
    clear(b, ground)
  }
}
