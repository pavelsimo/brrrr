import { finishLight } from './frame.ts'
import * as T from 'three'
import { liftApronDepth, liftHeight, liftTicks, liftTravel } from './arena.ts'
import {
  add,
  batch,
  black,
  box,
  bright,
  copper,
  gold,
  halo,
  hoop,
  metal,
  mint,
  steel,
  tau,
} from './geometry.ts'
import type { Game } from './sim.ts'

// A freight car rides four fixed guides. Its collars retract into the
// floor as the surrounding deck catches up with the car at the summit.
export function arenaLift(arena: T.Group, game: Game) {
  const { elevator, arena: center } = game.course
  const color = finishLight(game)
  const shaft = add(arena, new T.Group(), 0, -liftHeight, center.z - elevator.z)
  const guides = add(shaft, new T.Group())
  const car = add(shaft, new T.Group())
  const base = add(car, new T.Group())
  const trim = bright(color, 1.4)
  const lamps = bright(gold, 1.5)
  const paint = metal(0x244061, 0.53, 0.4)
  const width = elevator.w!,
    depth = elevator.d!
  box(base, black, width, 1.2, depth, 0, -0.65, 0, 0.18)
  for (let i = -3; i <= 3; i++) box(base, paint, 2.12, 0.16, depth - 0.3, i * 2.17, -0.08, 0, 0.06)
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.75)
    box(base, steel, 1.35, 0.45, depth, x, -0.16)
    box(base, trim, 0.12, 0.09, depth, x - s * 0.83, 0.04)
    for (let j = -8; j <= 8; j++)
      box(base, j % 2 ? black : lamps, 1.06, 0.06, 0.45, x, 0.1, j * 0.89).rotation.y = -s * 0.47
    for (const z of [-5, 5]) {
      const rail = s * (width / 2 + 0.85)
      box(guides, black, 1.48, liftHeight + 10, 1.55, rail, liftHeight / 2 - 5, z)
      box(guides, copper, 0.85, liftHeight, 0.78, rail, liftHeight / 2, z + 0.66)
      box(guides, trim, 0.2, liftHeight, 0.08, rail, liftHeight / 2, z + 1.07)
      for (let i = 0; i < liftHeight; i += 2) {
        box(guides, steel, 1.8, 0.4, 2.32, rail, i, z)
        box(guides, lamps, 1.6, 0.09, 0.06, rail, i, z + 1.18)
      }
      box(base, steel, 2.3, 1.9, 2.8, rail, -0.4, z, 0.16)
      box(base, trim, 2.38, 0.24, 2.88, rail, 0.18, z)
      halo(car, color, 5, 0.47, rail, 0.4, z)
    }
    // Shallow arrowheads point towards the iris.
    for (let j = 0; j < 3; j++)
      box(base, lamps, 2.32, 0.04, 0.36, s, 0.055, 0.8 - j * 0.94).rotation.y = -s * 0.5
  }
  // A rear apron supports the last ranks as they leave the checkpoint.
  const apronZ = (depth + liftApronDepth) / 2
  box(base, black, width, 0.84, liftApronDepth, 0, -0.5, apronZ)
  box(base, steel, width - 0.2, 0.12, liftApronDepth, 0, -0.06, apronZ)
  box(base, trim, width - 0.4, 0.08, 0.15, 0, 0.03, depth / 2 + liftApronDepth - 0.2)
  hoop(base, black, 5.94, 0.18, 0).position.z = 1.4
  hoop(base, trim, 5.91, 0.062, 0.17).position.z = 1.4
  const dial = add(car, new T.Group(), 0, 0.075, 1.4)
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32
    box(
      dial,
      i % 4 ? trim : lamps,
      0.74,
      0.07,
      i % 4 ? 0.14 : 0.45,
      5.37 * Math.sin(a),
      0,
      5.37 * Math.cos(a),
    ).rotation.y = a
  }
  batch(dial)
  batch(base)
  batch(guides)
  const pulse = halo(car, mint, 13, 0.35, 0, 0.3, 1)
  return (g: Game, t: number, reduced: boolean) => {
    shaft.visible = !g.boss.entered
    if (!shaft.visible) return
    const travel = liftTravel(g.liftAge)
    const dock = T.MathUtils.smoothstep(g.liftAge, liftTicks - 18, liftTicks)
    car.position.y = travel * liftHeight - 1.5 * dock
    dial.rotation.y = reduced ? 0 : t * 0.45 + travel * Math.PI
    lamps.color.setHex(g.ascending ? mint : gold).multiplyScalar(1.38)
    pulse.visible = g.ascending && !reduced
    pulse.material.opacity = 0.15 + 0.42 * Math.sin(Math.PI * travel)
  }
}
