import { Group, MathUtils } from 'three'
import { target } from './boss-signals.ts'
import { add, black, bright, drum, halo, hoop } from './geometry.ts'
import { powerBadge, powerColors } from './power-badge.ts'
import type { Drive } from './track.ts'
import type { CrewKind } from './districts.ts'
import type { Game } from './sim.ts'

// Use the same socket everywhere. The outer rail follows the trigger radius,
// including the large coils where the entire spring grants Warp Boost.
export function trackPad(kind: Drive | CrewKind, radius: number) {
  const pad = new Group()
  const color = powerColors[kind]
  const scale = Math.min(1, radius / 1.65)
  drum(pad, black, 0.87 * scale, 0.12, 0, 24)
  const coil = hoop(pad, bright(color.ring, 1.9), 0.68 * scale, 0.04, 0.065)
  const ring = target(pad, radius, color.ring, true)
  const badge = add(pad, powerBadge(kind))
  halo(badge, color.glow, 4.1, 0.74)
  badge.rotation.x = -0.36
  return {
    pad,
    power(on: boolean, t: number, playerX: number, playerZ: number) {
      badge.visible = coil.visible = on
      ring(on, 0, 0, t * 1.35, 0, false, 0.045)
      if (!on) return
      // Lower the badge into its socket when it would cover 07 from the chase camera.
      const dx = playerX - pad.position.x
      const dz = playerZ + pad.position.z
      const overlap =
        MathUtils.smoothstep(dz, 0, 1.25) * (1 - MathUtils.smoothstep(Math.hypot(dx, dz * 0.45), 1.05, 2.45))
      // On a speed run, let the next gold ring show above the bolt on approach.
      const approach = kind === 'cache' ? 1 - 0.31 * MathUtils.smoothstep(-dz, 3.5, 9.5) : 1
      const size = scale * approach * (1 - 0.63 * overlap)
      badge.scale.setScalar(1.3 * size)
      badge.position.y = 0.1 + size * (1.43 + 0.15 * Math.sin(t * 4))
      badge.rotation.y = 0.3 * Math.sin(t * 3)
    },
  }
}

export function trackArt(root: Group, game: Game) {
  const pads = Object.entries(game.encounters.strips).map(([id, strip]) => {
    const fixed = game.course.terrain.find((s) => s.id === id)
    const { pad, power } = trackPad(strip.kind, strip.radius)
    add(root, pad)
    return (g: Game, t: number) => {
      const deck = fixed ?? g.lifts.find((s) => s.id === id)
      pad.visible = !!deck && !!g.encounters.strips[id] && Math.abs(deck.z + strip.z - g.p.z) < 105
      if (!deck || !pad.visible) return
      pad.position.set(deck.x + strip.x, deck.y + 0.085, -deck.z - strip.z)
      power(!g.encounters.used.has(id), t, g.p.x, g.p.z)
    }
  })
  for (const s of game.course.district.stations) {
    const { pad, power } = trackPad(s.kind, 2.1)
    add(root, pad, s.x, s.y + 0.085, -s.z)
    pads.push((g, t) => {
      pad.visible = Math.abs(s.z - g.p.z) < 105
      if (pad.visible) power(g.crew.available(s, g.tick), t, g.p.x, g.p.z)
    })
  }
  return (g: Game, _: unknown, t: number) => {
    for (const place of pads) place(g, t)
  }
}
