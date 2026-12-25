import * as T from 'three'
import { add, batch, black, box, bright, copper, metal, steel } from './geometry.ts'
import { HZ } from './course.ts'
import type { Game } from './sim.ts'

// A high-speed interconnect passing between the banks. One train serves all
// four crossings. Its timetable starts as the rider enters a switchback.
export function express(root: T.Group) {
  const train = add(root, new T.Group())
  const shell = metal(0xff5029, 0.32, 0.38)
  const ceramic = metal(0xffdfbd, 0.28, 0.36)
  const window = bright(0x71ebff, 1.14)
  const lamp = bright(0xffdd85, 1.5)
  const visor = metal(0x133667, 0.31, 0.16)
  // Low cab, high glass canopy and a string of coupled memory carriages.
  box(train, ceramic, 6.65, 1.96, 2.9, 0, 0, 0, 0.68)
  box(train, shell, 7.36, 1.02, 3.01, 0.22, -0.41, 0, 0.41)
  box(train, visor, 5.84, 1.01, 3.02, 0.27, 0.39, 0, 0.48)
  box(train, shell, 4.14, 0.42, 2.47, -0.74, 0.94, 0, 0.17)
  for (const s of [-1, 1]) {
    box(train, lamp, 0.34, 0.23, 0.74, 3.83, -0.35, s * 0.65, 0.1)
    box(train, window, 0.18, 0.48, 0.41, 3.15, 0.42, s * 0.61, 0.07)
    box(train, lamp, 4.52, 0.092, 0.13, -0.54, -0.48, s * 1.48)
    box(train, window, 2.24, 0.15, 0.13, 0.89, 0.53, s * 1.48)
  }
  for (let j = 1; j <= 4; j++) {
    const x = -j * 6.96
    box(train, black, 7.18, 1.48, 2.21, x, 0, 0)
    box(train, ceramic, 6.67, 2.25, 2.83, x, 0, 0, 0.36)
    box(train, shell, 6.75, 0.93, 2.92, x, -0.53, 0, 0.26)
    box(train, visor, 6.48, 0.85, 2.94, x, 0.41, 0, 0.19)
    for (let i = 0; i < 5; i++) {
      box(train, window, 0.84, 0.42, 2.98, x + (i - 2) * 1.16, 0.41, 0, 0.11)
      box(train, steel, 0.49, 0.21, 1.88, x + (i - 2) * 0.73, 1.17, 0)
    }
    for (const s of [-1, 1]) {
      box(train, lamp, 5.96, 0.1, 0.13, x, -0.5, s * 1.41)
      box(train, black, 6.41, 0.2, 0.53, x, -1.1, s * 0.72)
      box(train, window, 5.8, 0.07, 0.29, x, -1.21, s * 0.72)
      box(train, copper, 0.21, 1.73, 2.97, x + 3.1 * s, -0.08, 0)
    }
  }
  batch(train)
  train.visible = false
  // The return train runs in the opposite direction above the second bank.
  // Its last car clears the skyline just as the landing deck comes into view.
  const inbound = train.clone()
  root.add(inbound)
  let launched: Game['link']
  let start = 0
  return (g: Game, reduced: boolean) => {
    if (!g.tick || reduced || g.tick < start) {
      launched = undefined
      train.visible = inbound.visible = false
      return
    }
    if (g.link && g.rail >= 0 && g.link !== launched) {
      launched = g.link
      // Start offscreen even when a shortcut joins partway down the line.
      // Backdating the crossing can spawn a carriage between 07 and the eye.
      start = g.tick
      const up = launched.to.y > launched.from.y
      const mid = launched.path[Math.floor(launched.path.length * 0.48)]
      train.position.set(0, mid.y + (up ? 7.65 : -6.75), -mid.z)
      train.rotation.y = mid.x < 0 ? Math.PI : 0
      const high = launched.path[Math.floor(launched.path.length * 0.91)]
      // Leave headroom for the chase arm as it rises over the landing deck.
      inbound.position.set(0, Math.max(high.y + 6.95, launched.to.y + 15.6), -high.z)
      inbound.rotation.y = train.rotation.y + Math.PI
    }
    if (!launched) return
    const elapsed = (g.tick - start) / HZ
    const x = elapsed * 42 - 30
    train.visible = x < 65
    train.position.x = x * Math.cos(train.rotation.y)
    const crossing = elapsed * 46 - 95
    inbound.visible =
      !launched.from.id.startsWith('railIn') &&
      launched.to.y > launched.from.y &&
      crossing > -31 &&
      crossing < 63
    inbound.position.x = crossing * Math.cos(inbound.rotation.y)
  }
}
