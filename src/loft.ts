import * as T from 'three'

// Sweep a section along a course in its native forward-positive coordinates.
// Row order goes forward, columns run left to right across the top. Additional
// coordinates survive static batching so the material can see the local edges.
export type Vertex = [x: number, y: number, z: number, u?: number, v?: number]
export function loft(
  g: T.Group,
  mat: T.Material,
  rows: number,
  cols: number,
  sample: (row: number, col: number) => Vertex,
) {
  const positions: number[] = [],
    triangles: number[] = [],
    plate: number[] = []
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const [x, y, z, u, v] = sample(i, j)
      positions.push(x, y, -z)
      if (u !== undefined) plate.push(u, v ?? 0)
      if (i < rows && j < cols) {
        const n = i * (cols + 1) + j
        triangles.push(n, n + 1, n + cols + 1, n + 1, n + cols + 2, n + cols + 1)
      }
    }
  const geo = new T.BufferGeometry().setIndex(triangles)
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  if (plate.length) geo.setAttribute('plate', new T.Float32BufferAttribute(plate, 2))
  geo.computeVertexNormals()
  g.add(new T.Mesh(geo, mat))
  return geo
}
