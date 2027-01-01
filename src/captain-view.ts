import * as T from 'three'
import { add, box, bright, gold, hoop, metal, mint, world } from './geometry.ts'
import type { Foe } from './foes.ts'
import { guarded, hitPause } from './captains.ts'

// One crown for the entire course. Keep the three chips facing the
// runner even while the machine turns, opens its shield or rolls.
export function captainCrown(parent: T.Group) {
  const root = add(parent, new T.Group())
  const brass = metal(0xffad25, 0.48, 0.24)
  const lamp = bright(gold, 1.65)
  const signal = bright(gold)
  const ring = hoop(root, signal, 1, 0.036, 0.08)
  const chips = [-1, 0, 1].map((i) => {
    const chip = add(root, new T.Group())
    box(chip, brass, 0.76, 0.48, 0.69, 0, 0, 0, 0.1)
    box(chip, lamp, 0.54, 0.18, 0.72, 0, 0.07, 0, 0.045)
    box(chip, lamp, 0.54, 0.12, 0.42, 0, 0.21, 0, 0.045)
    chip.rotation.z = -i * 0.13
    return chip
  })
  return (f: Foe | undefined, tick: number, reduced: boolean) => {
    root.visible = !!f
    if (!f) return
    root.position.copy(world(f.p))
    const age = tick - f.lastPlate
    const u = reduced ? 1 : Math.min(1, age / 50)
    const ready = age >= hitPause && !guarded(f)
    signal.color.setHex(ready ? mint : gold)
    ring.scale.setScalar((f.radius + 0.5) * (1 + 0.65 * (1 - u)))
    ring.visible = !f.dead
    const lift = reduced ? 0 : 0.13 * Math.sin(tick / 27)
    for (const [i, chip] of chips.entries()) {
      const eject = i === f.plates && u < 1
      chip.visible = i < f.plates || eject
      if (!chip.visible) continue
      const t = eject ? u : 0
      chip.position.set(
        (i - 1) * 0.94 + (i === 0 ? -1 : 1) * 3 * t,
        f.height + 1.65 + lift + (i === 1 ? 0.2 : 0) + 2.6 * Math.sin(Math.PI * t),
        t * 1.5,
      )
      chip.rotation.x = 7 * t
      chip.scale.setScalar(1 - t * t)
    }
  }
}
