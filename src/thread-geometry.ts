import { BufferGeometry, Float32BufferAttribute } from 'three'

// A thread is only a few dozen pixels across. Share the vertices around
// each bevel and use a single quad for the flat face. The visor inserts
// stop just inside the shell, so there's no hidden second face to draw.
export function threadCasing(w: number, h: number, d: number, r: number, insert = false) {
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  const x = w / 2 - r,
    y = h / 2 - r,
    z = d / 2 - r
  const corners = [
    [x, y],
    [-x, y],
    [-x, -y],
    [x, -y],
  ]
  // Walk counterclockwise, sampling the rounded rectangle at 45 degrees.
  // At a pole all three samples on a corner share one vertex.
  function ring(depth: number, angle: number) {
    const loop: number[] = []
    const nz = Math.sin(angle),
      radial = Math.cos(angle)
    for (const [k, [cx, cy]] of corners.entries()) {
      for (let j = 0; j < 3; j++) {
        if (j && radial < 1e-6) {
          loop.push(loop.at(-1)!)
          continue
        }
        const a = ((2 * k + j) * Math.PI) / 4
        const nx = Math.cos(a) * radial,
          ny = Math.sin(a) * radial
        loop.push(positions.length / 3)
        positions.push(cx + r * nx, cy + r * ny, depth + r * nz)
        normals.push(nx, ny, nz)
      }
    }
    return loop
  }
  function join(a: number[], b: number[]) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      if (a[i] !== a[j]) indices.push(a[i], a[j], b[i])
      if (b[i] !== b[j]) indices.push(b[i], a[j], b[j])
    }
  }
  const quarter = Math.PI / 4
  const rear = ring(-z, -quarter)
  if (!insert) {
    const cap = ring(-z, -2 * quarter)
    indices.push(cap[0], cap[6], cap[3], cap[0], cap[9], cap[6])
    join(cap, rear)
  }
  const belt = ring(-z, 0)
  join(rear, belt)
  const front = z > 0 ? ring(z, 0) : belt
  if (front !== belt) join(belt, front)
  const bevel = ring(z, quarter)
  const face = ring(z, 2 * quarter)
  join(front, bevel)
  join(bevel, face)
  indices.push(face[0], face[3], face[6], face[0], face[6], face[9])
  return new BufferGeometry()
    .setIndex(indices)
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new Float32BufferAttribute(normals, 3))
}
