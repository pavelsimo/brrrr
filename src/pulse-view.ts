import * as T from 'three'
import {
  add,
  batch,
  black,
  box,
  bright,
  copper,
  drum,
  gold,
  halo,
  hoop,
  metal,
  mint,
  steel,
} from './geometry.ts'
import { planPulse, rideSample } from './pulse.ts'
import { docks } from './grid.ts'
import type { Game } from './sim.ts'
import type { Level } from './levels.ts'

// Named moving groups use the same materialization and breakup rig as the GLB.
export function pulseGuardian(g: Game) {
  const model = new T.Group()
  const shell = metal(g.course.color, 0.31)
  const lamp = metal(g.level === 'fermi' ? gold : mint)
  lamp.name = 'Lens'
  lamp.emissive.copy(lamp.color).multiplyScalar(1.7)
  const head = add(model, new T.Group())
  head.name = g.level + 'Head'
  if (g.level === 'ada') {
    add(head, new T.Mesh(new T.OctahedronGeometry(2.6), shell)).scale.z = 0.65
    for (const s of [-1, 1]) box(head, copper, 0.45, 2, 0.55, s * 1.35, 1.3, 0).rotation.z = -s * 0.52
  } else {
    box(head, shell, 3.98, 3.16, 3, 0, 0, 0, 0.72)
    for (let i = -2; i <= 2; i++) box(head, steel, 0.35, 0.27, 1.18, i * 0.51, -1, 1.04, 0.09)
  }
  box(head, black, 3.64, 1.44, 0.76, 0, 0, 1.49, 0.33)
  for (const s of [-1, 1]) {
    box(head, lamp, 0.96, 0.35, 0.13, s * 0.79, 0, 1.91, 0.06).rotation.z = s * 0.23
    const wing = add(model, new T.Group(), s * 2.15)
    wing.name = g.level + (s < 0 ? 'Left' : 'Right')
    if (g.level === 'tesla') {
      box(wing, steel, 3.5, 0.56, 0.68, s * 1.5)
      for (let i = 0; i < 3; i++) {
        const x = s * (1.3 + i * 0.82)
        drum(wing, copper, 0.42, 3.3, 0, 16).position.x = x
        for (let j = -2; j <= 2; j++)
          drum(wing, j === 0 ? lamp : shell, 0.57, 0.26, j * 0.56, 16).position.x = x
      }
    } else if (g.level === 'fermi') {
      for (let i = 0; i < 6; i++) {
        const h = 4.8 - i * 0.51,
          x = s * (0.6 + i * 0.68)
        box(wing, i % 2 ? steel : shell, 0.63, h, 1.18, x, h * 0.5 - 1.6, 0, 0.13)
        box(wing, lamp, 0.43, 0.38, 0.12, x, h - 2, 0.61)
      }
    } else {
      for (let i = 0; i < 4; i++) {
        const shard = add(
          wing,
          new T.Mesh(new T.OctahedronGeometry(1), i % 2 ? shell : lamp),
          s * (0.7 + i * 0.97),
          i * 0.46,
        )
        shard.scale.set(0.63, 2.4 - i * 0.3, 0.78)
        shard.rotation.z = -s * 0.63
      }
    }
  }
  return model
}

// Repeated silhouettes are large enough to read through the course fog.
export function pulseCity(root: T.Group, level: Level, length: number, neon: T.Material) {
  const trim = bright(level === 'ada' ? 0x43deff : level === 'tesla' ? mint : gold, 0.72)
  const paint = metal(level === 'ada' ? 0x572a73 : level === 'tesla' ? 0x225483 : 0x105344)
  for (const s of [-1, 1])
    for (let i = 0; i < length / 9; i++) {
      const x = s * (24 + 2 * Math.cos(i * 3)),
        z = 5 - i * 9
      const y = 6 + Math.min(i * 0.74, 16) + 5 * Math.sin(i * 1.38)
      const h = y + 16
      if (level === 'fermi') {
        for (let j = -1; j <= 1; j++) {
          const top = y + 3 * j
          drum(root, paint, 1.39, h + 3 * j, 0, 12).position.set(x, (top - 16) / 2, z + 2.9 * j)
          for (let k = 0; k < 4; k++)
            drum(root, k === 1 ? neon : copper, 1.51, 0.35, 0, 16).position.set(
              x,
              top - k * 0.65,
              z + 2.9 * j,
            )
          box(root, trim, 0.1, top + 9, 0.21, x - s * 1.4, (top - 17) / 2, z + 2.9 * j)
        }
      } else if (level === 'ada') {
        const shard = add(root, new T.Mesh(new T.OctahedronGeometry(1), paint), x, y - 9, z)
        shard.scale.set(5, 18, 5)
        shard.rotation.z = 0.25 * s
        for (let j = 0; j < 2; j++) {
          const a = add(
            root,
            new T.Mesh(new T.OctahedronGeometry(1), j ? neon : trim),
            x - s * 2,
            y + 5 + j * 3,
            z + 2,
          )
          a.scale.set(0.83, 2, 0.83)
        }
        box(root, steel, 7, h, 7, x + s * 7, (y - 16) / 2, z)
      } else {
        box(root, paint, 6, h, 7, x, (y - 16) / 2, z)
        for (let j = 0; j < 8; j++) {
          box(root, j % 4 ? steel : trim, 6.6, 0.32, 7.4, x, y - 1.25 * j, z)
          box(root, neon, 0.15, 0.45, 0.6, x - 3.1 * s, y - 0.64 - 1.25 * j, z + 2 - (j % 4) * 1.3)
        }
        if (i % 3 === 0)
          for (let j = 0; j < 3; j++)
            hoop(root, j === 1 ? trim : neon, 4.6, 0.14, 0, false).position.set(x - s * 5, y - 2, z + 0.8 * j)
      }
    }
}

export function pulseArt(
  root: T.Group,
  game: Game,
  plaque: (
    g: T.Group,
    label: string,
    width: number,
    color: string,
    x: number,
    y: number,
    z: number,
  ) => T.Object3D,
) {
  const updates: ((g: Game) => void)[] = []
  for (const [id, pad] of Object.entries(game.course.pulses!)) {
    const s = game.course.terrain.find((q) => q.id === id)!
    const dual = pad.gather && pad.spread
    const dock = docks[game.level].some((d) => d.surface === id)
    for (const gather of [true, false]) {
      const target = gather ? pad.gather : pad.spread
      if (!target) continue
      const color = gather ? mint : gold
      const side = gather ? -1 : 1
      const x = s.x + (dual ? side * s.w! * 0.24 : 0)
      const stripes = add(root, new T.Group(), x, s.y + 0.16, -s.z - (dock ? 3.7 : 0))
      const mat = bright(color)
      const w = Math.min(dual ? 5 : 7, s.w! - 1.25)
      box(stripes, black, w, 0.06, 5)
      for (let i = 0; i < 3; i++)
        for (const sign of [-1, 1]) {
          const stripe = box(stripes, mat, w * 0.48, 0.05, 0.38, sign * w * 0.214, 0.055, 1.34 * (i - 1))
          stripe.rotation.y = -sign * 0.45
        }
      batch(stripes)
      const flare = halo(root, color, w, 0.42, x, s.y + 0.32, -s.z)
      const text = dual ? (gather ? '← GATHER' : 'SPREAD →') : gather ? 'GATHER + JUMP' : 'SPREAD + JUMP'
      const sign = plaque(
        root,
        text,
        dual ? 4.7 : 5.7,
        gather ? '#65ffdc' : '#ffc258',
        x,
        s.y + (id === 'runway' ? 4.75 : 2.8),
        -s.z - (dock ? 5.8 : 3),
      )
      updates.push((g) => {
        const dz = s.z - g.p.z
        sign.visible = dz < (dock ? 7 : 34) && dz > (dock ? -3 : 0) && !g.ride
        const ready = g.gathering === gather
        flare.visible = ready && Math.abs(dz) < 30
        mat.color.setHex(color).multiplyScalar(ready ? 1.65 : 0.6)
      })
    }
  }
  // The lights use the same path as the rider. Follow a changed landing
  // immediately, even when the new arc ends on a lower rooftop.
  const path = add(root, new T.InstancedMesh(new T.OctahedronGeometry(0.19), bright(mint), 24))
  path.frustumCulled = false
  const matrix = new T.Matrix4()
  return (g: Game) => {
    for (const update of updates) update(g)
    const ride = g.ride?.kind === 'pulse' ? g.ride : planPulse(g)
    path.visible = !!ride
    if (!ride) return
    path.material.color.setHex(ride.gathered ? mint : gold).multiplyScalar(1.6)
    const progress = (g.tick - ride.start) / ride.duration
    let n = 0
    for (let i = 1; i <= 24; i++) {
      const u = i / 24
      if (u <= progress) continue
      const { p } = rideSample(ride, u)
      matrix.makeTranslation(p.x, p.y + 0.18, -p.z)
      path.setMatrixAt(n++, matrix)
    }
    path.count = n
    path.instanceMatrix.needsUpdate = true
  }
}
