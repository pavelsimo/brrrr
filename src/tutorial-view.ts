import * as T from 'three'
import { highway, HZ, path } from './course.ts'
import { add, batch, box, bright, gold, halo, hoop, mint } from './geometry.ts'
import type { Game } from './sim.ts'
import type { Tutorial } from './tutorial.ts'

const [bus, first, second] = highway

// A single beacon moves between objectives. The two rails on a practice
// deck mark the actual landing width, including when 07 steers off centre.
export class TutorialView {
  root = new T.Group()
  private strip = add(this.root, new T.Group())
  private cursor = add(this.root, new T.Group())
  private ink = bright(mint, 1.65)
  private echo = hoop(this.root, this.ink, 1.22, 0.045)
  private light = halo(this.root, mint, 4.5, 0.42, 0, 0.3)
  private steps = Array.from({ length: 3 }, () => {
    const chevron = add(this.strip, new T.Group())
    for (const s of [-1, 1]) box(chevron, this.ink, 0.94, 0.04, 0.23, s * 0.34).rotation.y = -s * 0.55
    batch(chevron)
    return chevron
  })

  constructor() {
    const edge = bright(0x072441)
    for (const s of [-1, 1]) {
      // A dark rim keeps the pointer readable against sunlit copper.
      for (const [mat, size] of [
        [edge, 0.42],
        [this.ink, 0.25],
      ] as const) {
        box(this.cursor, mat, 0.98, size, size === 0.42 ? 0.24 : 0.32, s * 0.34).rotation.z = s * 0.61
      }
      const x = s * (first.w! / 2 - 0.16)
      box(this.strip, this.ink, 0.09, 0.06, first.d! - 0.32, x)
      for (const end of [-1, 1])
        box(this.strip, this.ink, 0.58, 0.06, 0.13, x - s * 0.24, 0, end * (first.d! / 2 - 0.22))
    }
    batch(this.cursor)
    batch(this.strip)
  }

  update(g: Game, lesson: Tutorial | undefined, reduced: boolean) {
    this.root.visible = false
    if (!lesson || g.finished) return
    const pad = lesson.spring
    const turn = lesson.stage === 'turn'
    const practice = lesson.stage === 'gather' || lesson.stage === 'pop'
    const t = reduced ? 0 : g.tick / HZ
    const dest = g.anchor.id === first.id ? second : first
    if (turn) {
      this.root.position.set(path[0].x, path[0].y + 0.15, -path[0].z)
    } else if (pad) {
      const c = g.boss.center
      this.root.position.set(c.x + pad.x, c.y + 0.18, -c.z - pad.z)
    } else if (practice && (g.anchor.id === bus.id || g.anchor.id === first.id)) {
      this.root.position.set(dest.x, dest.y + 0.12, -dest.z)
    } else return

    this.root.visible = true
    const signal = pad || (practice && lesson.popped) ? gold : mint
    this.ink.color.setHex(signal).multiplyScalar(1.7)
    this.light.material.color.setHex(signal)
    this.strip.visible = practice
    this.echo.visible = !practice
    this.echo.scale.setScalar(1.15 + 0.09 * Math.sin(t * 5))
    this.cursor.position.y = 1.8 + 0.16 * Math.cos(t * 5)
    this.cursor.rotation.y = turn ? 0.32 : 0
    // Clear the arrow as the pilot drops into the landing zone.
    this.cursor.visible = !practice || g.p.z < dest.z - 4.5
    this.steps.forEach((step, i) => {
      step.position.z = 2.45 - i * 0.91
      step.scale.setScalar(0.9 + 0.14 * Math.sin(t * 7 - i * 1.4))
    })
  }
}
