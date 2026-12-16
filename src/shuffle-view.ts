import * as T from 'three'
import { add, bright, halo, hoop, mint } from './geometry.ts'
import { shuffleTicks, type Game } from './sim.ts'

// A short wake joins the two lane positions. It is driven by simulation
// ticks, including on the first frame after a pause.
export class ShuffleView {
  root = new T.Group()
  private material = bright(mint, 2.2)
  private rings = [-1, 1].map(() => hoop(this.root, this.material, 0.91, 0.044, 0, false))
  private spark = halo(this.root, 0x13ffe8, 3.8, 0.72)
  private bits = add(this.root, new T.InstancedMesh(new T.BoxGeometry(), this.material, 24))
  private matrix = new T.Matrix4()

  constructor() {
    this.bits.frustumCulled = false
    this.material.transparent = true
    this.material.depthWrite = false
    for (const ring of this.rings) ring.rotation.y = Math.PI / 2
  }

  update(game: Game, p: T.Vector3, reduced: boolean) {
    const move = game.shuffle
    this.root.visible = false
    if (!move || reduced) return
    const age = game.tick - move.tick
    const u = age / (shuffleTicks * 2.5)
    if (u >= 1) return
    this.root.visible = true
    const span = p.x - move.from.x
    this.root.position.set(move.from.x, p.y + 0.8, p.z)
    this.material.opacity = 1 - u * u
    this.spark.material.opacity = 0.83 * (1 - u)
    this.spark.position.x = span
    this.rings.forEach((ring, i) => {
      ring.position.x = span * i
      ring.scale.setScalar(i ? 0.5 + 0.83 * u : 1 - u)
    })
    for (let i = 0; i < this.bits.count; i++) {
      const t = (i % 8) / 8 + u * 0.12
      const angle = i * 2.4
      const r = (0.25 + 0.45 * Math.sin(t * Math.PI)) * (1 + u)
      const size = (1 - u) * (0.037 + 0.04 * (i % 3))
      this.bits.setMatrixAt(
        i,
        this.matrix
          .makeScale(0.12 + Math.abs(span) * size, size, size)
          .setPosition(t * span, Math.sin(angle) * r, Math.cos(angle) * r),
      )
    }
    this.bits.instanceMatrix.needsUpdate = true
  }
}
