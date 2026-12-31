import * as T from 'three'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'
import { bakeJoints, joint, pulse, rise, type Sculpt } from './founder-kit.ts'
import { shortCircuit } from './founder-tesla.ts'
import { deadlock } from './founder-hopper.ts'
import { arcFlash } from './founder-volta.ts'
import { surge } from './founder-ampere.ts'
import { frostbite } from './founder-kepler.ts'
import { helix } from './founder-rubin.ts'

type Performance = (g: Game, time: number, still: boolean) => void
const performances = new WeakMap<T.Object3D, Performance>()
const cast: Partial<Record<Level, Sculpt>> = {
  tesla: shortCircuit,
  hopper: deadlock,
  volta: arcFlash,
  ampere: surge,
  kepler: frostbite,
  rubin: helix,
}

export function founder(level: Level): T.Group | undefined {
  const sculpt = cast[level]
  if (!sculpt) return
  const root = new T.Group()
  root.name = level
  const head = joint(root, level + 'Head')
  const wings = ['Left', 'Right'].map((s) => joint(root, level + s))
  const pose = sculpt({ root, head, wings })
  bakeJoints(root)
  performances.set(root, (g, time, still) => {
    const b = g.boss
    const age = b.contactAge
    const deck = b.age - b.plates.at
    const moving = !still && (b.resting || b.act === 2)
    const entering = still ? 1 : rise(b.age - b.actAt, 0, 45)
    const fall = still ? 0 : b.collapse
    pose({
      game: g,
      t: b.phase,
      time: still ? 0 : time,
      still,
      opening: still || !b.charging ? 1 : b.charge,
      hit: still ? 0 : pulse(age, 0, 9, 16, 48),
      recoil: still ? 0 : pulse(age, 13, 35, 44, 84),
      shock: still ? 0 : pulse(age, -27, -4, 0, 12),
      close: still ? 0 : pulse(b.age % 307, 219, 228, 231, 243),
      side: Math.sign(b.impact.x) || (b.damage % 2 ? 1 : -1),
      aim: T.MathUtils.clamp((g.p.x - b.center.x) / 9, -1, 1),
      near: rise(g.p.z - b.center.z, -4, 4),
      load: moving ? pulse(deck, 0, 62, 74, 95) : 0,
      drive: moving ? pulse(deck, 75, 95, 104, 161) : 0,
      panic: b.act === 2 ? entering * (b.switching && !still ? 1 - rise(age, 10, 56) : 1) : 0,
      over: b.act === 3 ? entering : 0,
      damage: b.damage - Number(age < 0),
      fall: rise(fall, 0.07, 0.53),
      burst: rise(fall, 0.28, 0.66),
    })
  })
  return root
}

export function performFounder(core: T.Object3D): Performance | undefined {
  return performances.get(core)
}
