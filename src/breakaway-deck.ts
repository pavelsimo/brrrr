import * as T from 'three'
import { breakaway, type ChaseSpec } from './chase.ts'
import { guideways, tracks } from './runway.ts'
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
  private lastFront = -Infinity
  private lights: ReturnType<typeof guideways>

  constructor(root: T.Group, run: ChaseSpec, rim: T.MeshBasicMaterial) {
    this.root = root
    this.run = run
    this.lights = guideways(root, run)
    this.rim = rim
  }

  replace(s: Surface) {
    if (!breakaway(this.run, s)) return false
    const model = new T.Group()
    const rows = Math.round(s.d! / 5)
    const w = s.w! / 3,
      d = s.d! / rows
    const track = tracks[this.run.pursuer]
    const edge = bright(track.light, 0.47)
    deckFace(model, edge, w - 0.035, d - 0.04, 0, 0, 0, s.id, false, 0, track.face)
    housing(model, w - 0.18, 0.83, d - 0.22, 0, -0.62, 0, 0.1)
    for (const side of [-1, 1]) {
      box(model, copper, w - 0.38, 0.14, 0.19, 0, -0.56, side * (d / 2 - 0.105))
      box(model, this.rim, w * 0.4, 0.07, 0.04, 0, -0.38, side * (d / 2 - 0.09))
    }
    const core = bright(this.run.pursuer === 'Stingwing' ? 0xabff14 : track.light, 1.7)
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
    const { active, destroyedZ, entryZ } = g.chase
    // The final rows keep falling even if 07 stops, turns or jumps.
    let front = g.chase.collapseFront(this.run, g.tick) ?? -Infinity
    if (front > this.run.end + this.run.speed) front = Infinity
    if (active === this.run) {
      const reach = T.MathUtils.smoothstep(z - entryZ, 0.82, 2.1)
      // Leave half a panel plus clearance under 07 until capture.
      if (reach > 0) front = Math.min(z - 3.75, destroyedZ + z - g.p.z - 7 * (1 - reach))
    }
    this.lights(Number.isFinite(front) ? front : -100, g.tick / HZ, reduced)
    if (!Number.isFinite(front) && front === this.lastFront) return
    this.lastFront = front
    this.place(front, reduced)
  }

  private place(front: number, reduced: boolean) {
    const m = this.pose
    const name = this.run.pursuer
    const corroded = name === 'Stingwing'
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
          m.scale.setScalar(1)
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
          // The collapse starts behind 07. Fold scored rays, drain coolant
          // blocks and draw the memory plates into the gravity well.
          if (spin > 0) {
            if (name === 'Nullkraken') {
              const pull = T.MathUtils.smoothstep(spin, 0, 0.62)
              const a = spin * 8 + j * 2.09
              m.position.x = this.run.x + ((j * s.w!) / 3) * (1 - pull) + Math.sin(a) * pull * 2
              m.position.z += Math.cos(a) * pull * 2
              m.scale.setScalar(1 - 0.97 * pull)
              m.rotation.y += a * pull
            } else if (name === 'Pulseclaw') {
              m.rotation.z = (j || Math.sign(seed)) * spin * 6
              m.position.x -= j * spin * 8
            } else if (name === 'Railjaw') {
              m.position.y -= spin * (9 + Math.abs(j) * 8)
              m.rotation.x *= 0.4
            } else if (name === 'Prismfang') {
              m.scale.set(1, 1, 1 - T.MathUtils.smoothstep(spin, 0.1, 0.79) * 0.95)
              m.rotation.y += j * spin * 6
            } else if (name === 'Firehawk') {
              m.position.y += spin * (3 + 3 * seed)
            }
          }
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
