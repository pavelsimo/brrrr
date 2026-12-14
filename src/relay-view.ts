import { HZ } from './course.ts'
import * as T from 'three'
import { add, batch, black, box, bright, copper, halo, hoop, metal, steel } from './geometry.ts'
import type { Game } from './sim.ts'
import type { Relay } from './relay.ts'

const mint = bright(0x48ffdf, 1.65)
const amber = bright(0xffad33, 1.65)
const ceramic = metal(0x374586, 0.32)
const ivory = bright(0xfff6d9, 1.3)
const fault = bright(0xff134b, 1.6)

// Two banks of chevrons meet for Gather and peel apart for Spread.
// The switch spans the whole deck so the player can pick any running line.
export function relayArt(root: T.Group, relay: Relay) {
  const { deck, gates } = relay
  const group = add(root, new T.Group(), deck.x, deck.y, -deck.z)
  const stations = gates.map(({ gather, z }) => {
    const gate = add(group, new T.Group(), 0, 0, deck.z - z)
    const lamp = gather ? mint : amber
    const stripe = box(gate, lamp, 10.7, 0.048, 0.14, 0, 0.09)
    const rail = add(gate, new T.Group())
    box(rail, black, 10.8, 0.08, 1.05, 0, 0.05)
    for (const sign of [-1, 1]) {
      box(rail, steel, 10.8, 0.06, 0.13, 0, 0.08, sign * 0.52)
      for (let i = 0; i < 10; i++)
        box(rail, lamp, 0.24, 0.035, 0.52, sign * (0.53 + 0.47 * i), 0.102).rotation.y = -sign * 0.52
      const x = 5 * sign
      box(rail, black, 0.94, 2.45, 1.13, x, 1, 0, 0.13)
      box(rail, ceramic, 1.14, 1.2, 1.27, x, 1.64, 0, 0.13)
      box(rail, copper, 0.8, 0.5, 0.79, x, 2.38)
      box(rail, lamp, 0.67, 0.22, 0.7, x, 2.71)
      for (let j = 0; j < 3; j++) box(rail, lamp, 0.62, 0.088, 0.09, x, 0.28 + j * 0.22, 0.56)
      hoop(rail, lamp, 0.34, 0.069, 1.67, false).position.set(x, 1.67, 0.65)
      box(rail, ivory, 0.24, 0.24, 0.11, x, 1.67, 0.66).rotation.z = Math.PI / 4
    }
    batch(rail)
    const arrows = [-1, 1].map((sign) => {
      const strip = add(gate, new T.Group())
      const inward = gather ? sign : -sign
      for (let j = 0; j < 3; j++) {
        const x = sign * j * 0.86
        for (const d of [-1, 1]) {
          const tilt = -d * inward * 0.68
          box(strip, black, 0.39, 1, 0.16, x, 1.47 + d * 0.32).rotation.z = tilt
          box(strip, lamp, 0.22, 0.88, 0.18, x, 1.47 + d * 0.32).rotation.z = tilt
          box(strip, lamp, 0.21, 0.05, 0.83, x, 0.084, 1.52 + d * 0.31).rotation.y = -tilt
        }
      }
      batch(strip)
      halo(strip, gather ? 0x00ffd8 : 0xff8300, 3.4, 0.48, sign, 1.5)
      return strip
    })
    return { arrows, gate, stripe, lamp }
  })
  return (g: Game, _: unknown, time: number) => {
    group.visible = Math.abs(g.p.z - deck.z) < 84
    if (!group.visible) return
    const live = g.relays.get(deck)!
    stations.forEach(({ arrows, gate, stripe, lamp }, i) => {
      const result = live.results[i]
      const age = result ? (g.tick - result.tick) / HZ : 0
      const { gather, z } = gates[i]
      gate.visible = g.p.z < z + 6
      stripe.material = result ? (result.hit ? ivory : fault) : lamp
      const phase = time ? Math.sin(time * 6 - i) * 0.36 : 0
      for (const [j, strip] of arrows.entries()) {
        strip.visible = !result || (!!time && age < 0.34)
        const offset = (gather ? 1.3 - phase : 2 + phase) + 6 * age
        strip.position.set(j ? offset : -offset, result?.hit ? 5 * age : -4 * age, 0)
        strip.scale.y = Math.max(0.01, 1 - 2.8 * age)
      }
    })
  }
}
