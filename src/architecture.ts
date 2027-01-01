import type { Layout } from './acts.ts'
import { rect, disc, type Point } from './course.ts'
import type { FoeKind, FoeSpec } from './foes.ts'

// Work in metres from the previous checkpoint. Deck spans are edge to edge,
// so adjacent floors share exactly one seam.
export function architecture(c: Layout, o: Point) {
  const at = (x: number, z: number, y = 0) => ({ x: o.x + x, z: o.z + z, y: o.y + y })
  function floor(id: string, x: number, start: number, end: number, width: number, y = 0) {
    const p = at(x, (start + end) / 2, y)
    const s = rect(id, p.x, p.z, p.y, width, end - start)
    c.terrain.push(s)
    return s
  }
  function coil(id: string, x: number, z: number, y = 0, r = 3.6) {
    const p = at(x, z, y)
    const s = disc(id, p.x, p.z, p.y, r)
    c.terrain.push(s)
    c.pads.push(id)
    return s
  }
  function ring(x: number, z: number, y = 0) {
    c.rings.push(at(x, z, y + 1))
  }
  function guard(kind: FoeKind, x: number, z: number, y = 0, extra: Partial<FoeSpec> = {}) {
    c.foes.push({ ...at(x, z, y), kind, ...extra })
  }
  return { at, floor, coil, ring, guard }
}
