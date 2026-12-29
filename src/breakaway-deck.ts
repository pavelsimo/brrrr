import * as T from 'three'
import type { ChaseSpec } from './chase.ts'
import { HZ, type Surface } from './course.ts'
import type { Game } from './sim.ts'
import { deckFace, housing } from './deck.ts'
import { add, batch, box, bright, copper } from './geometry.ts'

// The approach, starting line and runway share a continuous breakaway deck.
// Each column falls on its own hinge, exposing the city through the gaps.
export class BreakawayDeck {
  private banks: { tiles: T.InstancedMesh[]; surface: Surface; rows: number }[] = []
  private pose = new T.Object3D()
  private tint = new T.Color()
  private corrosion = new T.Color(0.67, 2.35, 0.038)
  private run: ChaseSpec
  private root: T.Group
  private rim: T.MeshBasicMaterial
  private whole = false

  constructor(root: T.Group, run: ChaseSpec, rim: T.MeshBasicMaterial) {
    this.root = root
    this.run = run
    this.rim = rim
  }

  replace(s: Surface) {
    if (
      s !== this.run.start &&
      s !== this.run.runway &&
      !(s.w && s.z + s.d! / 2 === this.run.z && s.x === this.run.x)
    )
      return false
    const model = new T.Group()
    const rows = Math.round(s.d! / 5)
    const w = s.w! / 3,
      d = s.d! / rows
    const edge = bright(0x357699, 0.58)
    deckFace(model, edge, w - 0.035, d - 0.04, 0, 0, 0, s.id)
    housing(model, w - 0.18, 0.83, d - 0.22, 0, -0.62, 0, 0.1)
    for (const side of [-1, 1]) {
      box(model, copper, w - 0.38, 0.14, 0.19, 0, -0.56, side * (d / 2 - 0.105))
      box(model, this.rim, w * 0.4, 0.07, 0.04, 0, -0.38, side * (d / 2 - 0.09))
    }
    const core = bright(this.run.pursuer === 'Stingwing' ? 0xabff14 : 0xff6517, 1.7)
    for (const x of [-0.7, 0, 0.7]) box(model, core, 0.31, 0.12, d * 0.66, x, -1.05, 0)
    batch(model)
    const tiles = model.children.map((part) => {
      const mesh = part as T.Mesh
      return add(this.root, new T.InstancedMesh(mesh.geometry, mesh.material, rows * 3))
    })
    this.banks.push({ tiles, surface: s, rows })
    this.place(-Infinity, false)
    return true
  }

  update(g: Game, z: number, reduced: boolean) {
    const { active, escape, destroyedZ, entryZ } = g.chase
    const chasing = active === this.run || escape?.run === this.run
    const reach = T.MathUtils.smoothstep(z - entryZ, 0.82, 2.1)
    // Keep the last fragments moving during the escape. Leave a full
    // half-panel plus clearance under 07 even at the instant of contact.
    const travel = escape ? ((g.tick - escape.tick) * this.run.speed) / HZ : z - g.p.z
    const front = chasing && reach > 0 ? Math.min(z - 3.75, destroyedZ + travel - 7 * (1 - reach)) : -Infinity
    if (front === -Infinity && this.whole) return
    this.whole = front === -Infinity
    this.place(front, reduced)
  }

  private place(front: number, reduced: boolean) {
    const m = this.pose
    const corroded = this.run.pursuer === 'Stingwing'
    for (const { tiles, surface: s, rows } of this.banks) {
      const d = s.d! / rows
      let n = 0
      for (let i = 0; i < rows; i++) {
        const z = s.z - s.d! / 2 + (i + 0.5) * d
        for (let j = -1; j <= 1; j++) {
          const seed = Math.sin(i * 7.3 + j * 18)
          const fall = Math.max(0, (front - z - 1.1 * seed) / this.run.speed)
          if (fall > (corroded ? 0.58 : 0.86)) continue
          const spin = reduced ? 0 : fall
          // Eaten panels buckle inward and shrink into the acid.
          if (corroded) {
            m.scale.setScalar(1 - fall * 1.7)
            this.tint.setScalar(1).lerp(this.corrosion, T.MathUtils.smoothstep(front - z, -3.5, 0))
          }
          m.position.set(
            s.x + j * (s.w! / 3 + spin * (corroded ? -4 : 10)),
            s.y +
              spin * (corroded ? 6 + Math.abs(j) * 8 + seed * 3 : 6 + Math.abs(j) * 11 + seed * 4) -
              40 * fall * fall,
            -z + spin * seed * 3,
          )
          m.rotation.set(spin * (seed * 2.4 + 1.7), spin * seed, spin * (j * 5.6 - seed))
          m.updateMatrix()
          for (const tile of tiles) {
            tile.setMatrixAt(n, m.matrix)
            if (corroded) tile.setColorAt(n, this.tint)
          }
          n++
        }
      }
      for (const tile of tiles) {
        tile.count = n
        tile.instanceMatrix.needsUpdate = true
        if (tile.instanceColor) tile.instanceColor.needsUpdate = true
        tile.computeBoundingSphere()
      }
    }
  }
}
