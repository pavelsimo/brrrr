import * as T from 'three'
import { add, batch, black, box, bright, halo, mint, world } from './geometry.ts'
import { HZ, railAt } from './course.ts'
import type { Game } from './sim.ts'

const arrow = bright(0xffc33e, 1.65)
const hot = bright(mint, 1.85)
const ready = bright(0xffffec, 1.3)

// Keep the chevrons beside the rider, clear of the rings on the centreline.
// They face the chase camera, even on the first tight hook of the PCIe pipe.
export function bankMarkers(root: T.Group, game: Game) {
  const cues = Array.from(game.banks).flatMap(([link, turns]) =>
    turns.map(({ at, side }) => {
      const g = add(root, new T.Group())
      const sign = add(g, new T.Group())
      for (let i = -1; i <= 1; i++) {
        for (const d of [-1, 1]) {
          const angle = side * d * 0.73
          box(sign, black, 0.35, 0.95, 0.17, i * 0.61, d * 0.28).rotation.z = angle
          box(sign, arrow, 0.18, 0.78, 0.22, i * 0.61, d * 0.28).rotation.z = angle
        }
      }
      batch(sign)
      const glyph = sign.children.find((m) => (m as T.Mesh).material === arrow) as T.Mesh
      halo(sign, 0xffb745, 3.2, 0.43)
      const point = world(railAt(at, link?.path))
      const tangent = world(railAt(at + 1, link?.path)).sub(world(railAt(at - 1, link?.path)))
      g.position.copy(point)
      if (link) g.rotation.y = Math.atan2(-tangent.x, -tangent.z)
      return { link, at, side, g, sign, glyph }
    }),
  )
  return (run: Game, _: unknown, time: number) => {
    for (const { link, at, side, g, sign, glyph } of cues) {
      const distance = at - run.rail
      const hit = run.lastBank === at && run.boostUntil > run.tick
      g.visible = run.rail >= 0 && run.link === link && distance < (link ? 19 : 9) && (hit || distance > 0)
      if (!g.visible) continue
      const burst = hit ? 1 - (run.boostUntil - run.tick) / (HZ * 0.65) : 0
      sign.position.set(side * (1.95 + (time ? 0.11 * Math.sin(time * 10) + 2.4 * burst : 0)), 1.68, 0)
      sign.scale.setScalar(hit && time ? Math.max(0, 1 - burst * 2.4) : 1)
      glyph.material = hit ? hot : run.lean === side ? ready : arrow
    }
  }
}
