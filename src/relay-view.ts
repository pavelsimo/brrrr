import { HZ } from './course.ts'
import * as T from 'three'
import { add, batch, black, box, bright, copper, halo, hoop, metal, steel } from './geometry.ts'
import type { Game } from './sim.ts'
import { jawGap, padReach, type Relay } from './relay.ts'

const mint = bright(0x48ffdf, 1.65)
const amber = bright(0xffad33, 1.65)
const ceramic = metal(0x374586, 0.32)
const ivory = bright(0xfff6d9, 1.3)
const fault = bright(0xff134b, 1.6)

// Two banks of chevrons meet for Gather and peel apart for Spread.
// The switch spans the whole deck so the player can pick any running line.
export function relayArt(root: T.Group, relay: Relay, crossover?: number) {
  const { deck, gates } = relay
  const group = add(root, new T.Group(), deck.x, deck.y, -deck.z)
  // The crossover wakes up on the first beat and lights up on the second.
  const hoops =
    crossover === undefined
      ? []
      : [0.28, 0.53, 0.78].map((t) => {
          const ring = add(group, new T.Group())
          const start = gates[1].x
          ring.position.set(start + (crossover - start) * t - deck.x, 1 + 10 * t * (1 - t), -2 - 10 * t)
          ring.rotation.y = -0.75
          hoop(ring, black, 1.68, 0.16, 0, false)
          const light = hoop(ring, amber, 1.67, 0.092, 0, false)
          light.position.z = 0.13
          for (const sign of [-1, 1]) {
            box(ring, ivory, 0.25, 0.7, 0.23, -1.65, 0.23 * sign, 0.21).rotation.z = sign * 0.7
          }
          return { ring, light, z: deck.z - ring.position.z }
        })
  const stations = gates.map(({ gather, z, x }) => {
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
    const center = x - deck.x
    const shoes = [-1, 1].map((sign) => {
      const shoe = add(gate, new T.Group())
      if (gather) {
        const length = 5 - sign * center - jawGap
        const mid = (sign * length) / 2
        box(shoe, black, length, 2.18, 0.82, mid, 1.14, 0, 0.11)
        box(shoe, ceramic, length, 1.52, 0.92, mid, 1.22, 0)
        box(shoe, copper, length, 0.22, 0.96, mid, 0.31)
        box(shoe, mint, length, 0.095, 0.93, mid, 2.17)
        box(shoe, ivory, 0.13, 2.13, 1, 0, 1.15)
        for (let j = 0.36; j < length; j += 0.44)
          box(shoe, mint, 0.15, 0.36, 0.14, sign * j, 0.34, 0.47).rotation.z = sign * 0.4
      } else {
        const pad = sign * 0.77
        box(shoe, black, 1.82, 0.08, 1.85, pad, 0.1, 0.92, 0.04)
        hoop(shoe, amber, 0.86, 0.085, 0.18).position.set(pad, 0.18, 0.92)
        hoop(shoe, ivory, 0.47, 0.05, 0.18).position.set(pad, 0.18, 0.92)
        box(shoe, amber, 0.42, 0.09, 0.42, pad, 0.15, 0.92).rotation.y = Math.PI / 4
      }
      batch(shoe)
      shoe.position.x = center + sign * (gather ? jawGap : padReach)
      return shoe
    })
    const arrows = [-1, 1].map((sign) => {
      const strip = add(gate, new T.Group())
      const inward = gather ? sign : -sign
      for (let j = 0; j < (gather ? 2 : 3); j++) {
        const x = sign * j * 0.74
        for (const d of [-1, 1]) {
          const tilt = -d * inward * 0.68
          box(strip, black, 0.39, 1, 0.16, x, 1.47 + d * 0.32).rotation.z = tilt
          box(strip, lamp, 0.22, 0.88, 0.18, x, 1.47 + d * 0.32).rotation.z = tilt
          box(strip, lamp, 0.21, 0.05, 0.83, x, 0.084, (gather ? 1.52 : 2.45) + d * 0.31).rotation.y = -tilt
        }
      }
      batch(strip)
      halo(strip, gather ? 0x00ffd8 : 0xff8300, 3.4, 0.48, sign, 1.5)
      return strip
    })
    return { arrows, gate, stripe, lamp, shoes, center }
  })
  return (g: Game, _: unknown, time: number) => {
    group.visible = Math.abs(g.p.z - deck.z) < 84
    if (!group.visible) return
    const live = g.relays.get(deck)!
    for (const { ring, light, z } of hoops) {
      const launched = g.railExit && g.p.z >= deck.z && g.p.z < z
      const ready = live.canCross(g)
      ring.visible =
        launched || ready || (g.branch === deck && live.results.length === 1 && live.results[0].hit)
      light.material = ready || launched ? mint : amber
    }
    stations.forEach(({ arrows, gate, stripe, lamp, shoes, center }, i) => {
      const result = live.results[i]
      const age = result?.tick === -1 ? 1 : result ? (g.tick - result.tick) / HZ : 0
      const { gather, z } = gates[i]
      gate.visible = g.p.z < z + 6
      stripe.material = result ? (result.hit ? ivory : fault) : lamp
      const phase = time ? Math.sin(time * 6 - i) * 0.36 : 0
      for (const [j, strip] of arrows.entries()) {
        strip.visible = !result || (!!time && age < 0.34)
        const sign = j ? 1 : -1
        const extension = time ? T.MathUtils.smoothstep(g.p.z - z, -10, -3) : 1
        const reach = 1 - T.MathUtils.smoothstep(age, 0.04, 0.38)
        shoes[j].scale.x = gather ? Math.max(0.01, (0.25 + 0.75 * extension) * reach) : 1
        if (gather) shoes[j].position.x = sign * 5 + (center + sign * (jawGap - 5)) * shoes[j].scale.x
        const offset = (gather ? 1.52 - phase : 1.55 + phase) + 6 * age
        strip.position.set(center + sign * offset, result?.hit ? 5 * age : -4 * age, gather ? 0.64 : 0)
        strip.scale.y = Math.max(0.01, 1 - 2.8 * age)
      }
    })
  }
}
