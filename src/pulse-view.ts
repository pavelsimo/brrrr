import * as T from 'three'
import { facade, prismPaint } from './city.ts'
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

// Stacked banks, organ pipes and suspended crystals echo the launch pad
// on each of the three routes. Leave a low gap for the planetary horizon.
export function pulseCity(root: T.Group, level: Level, length: number, neon: T.Material) {
  const trim = bright(level === 'ada' ? 0x43deff : level === 'tesla' ? mint : gold, 0.39)
  const paint = level === 'ada' ? prismPaint(0x572a73) : metal(level === 'tesla' ? 0x225483 : 0x105344)
  const glass = facade(level === 'ada' ? 0xaf62ff : 0x45c0ff)
  const marker = bright(0xff6d49, 1.3)
  const hot = bright(0xff893e, 1.06)
  for (const s of [-1, 1])
    for (let i = 0; i < length / 9; i++) {
      const x = s * (24 + 2 * Math.cos(i * 3)),
        z = 5 - i * 9
      const valley = s < 0 && i > 5 && i < 17 ? 0.48 : 1
      const y = valley * (6 + Math.min(i * 0.74, 16) + 5 * Math.sin(i * 1.38 + s * 0.72))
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
        box(root, glass, 7, h, 7, x + s * 7, (y - 16) / 2, z)
      } else {
        box(root, glass, 6, h, 7, x, (y - 16) / 2, z)
        box(root, paint, 4.9, 0.95, 6, x, y + 0.35, z)
        box(root, black, 4.6, 0.43, 4.8, x, y + 1, z)
        for (let k = 0; k < 4; k++)
          box(root, k === 3 ? copper : steel, 4, 0.45, 0.55, x, y + 1.36, z + k - 1.5)
        for (let j = 0; j < 3; j++) {
          box(root, j === 0 ? trim : steel, 6.37, 0.19, 7.25, x, y - 1.25 * j, z)
          box(root, trim, 0.23, 0.18, 1.48, x - 3.04 * s, y - 0.73 - j * 1.25, z + 1.84)
        }
        // Exposed bus bars and wraparound heat sinks.
        for (const side of [-1, 1]) {
          const u = x - 2.98 * s
          box(root, steel, 0.5, h - 0.24, 0.53, u, (y - 16) / 2 - 0.23, z + 3.16 * side)
          box(root, copper, 0.17, h - 0.34, 0.17, u - 0.3 * s, (y - 16) / 2 - 0.28, z + 3.16 * side)
        }
        // Comms arrays rise out of the flat switching banks, with the
        // narrow receiver silhouettes offset from the line of turbines.
        if (i % 7 === (s < 0 ? 5 : 6)) {
          const u = x - 1.18 * s
          const height = 6.4 + 2.8 * Math.cos(i * 6.9)
          box(root, glass, 2.36, height, 3.78, u, y + 1.2 + height / 2, z)
          box(root, steel, 1.03, 1.3, 1.34, u, y + 1.8 + height, z)
          box(root, steel, 0.17, 3.5, 0.17, u, y + 3.8 + height, z)
          box(root, marker, 0.27, 0.32, 0.27, u, y + 5.57 + height, z)
          for (let k = 0; k < 3; k++) {
            const dz = z + 0.7 * k - 0.8
            const extent = height * (0.54 + 0.19 * k)
            box(root, steel, 0.25, extent, 0.53, u - 1.24 * s, y + 1.2 + extent / 2, dz)
            box(root, hot, 0.073, extent * 0.62, 0.18, u - 1.39 * s, y + 1 + extent * 0.69, dz)
          }
        } else if (i % 4 === (s === 1 ? 2 : 0)) {
          const u = x - s * 2
          box(root, black, 0.49, 3, 0.65, u, y + 2, z + 2)
          box(root, steel, 0.11, 3.8, 0.11, u, y + 5, z + 2)
          box(root, marker, 0.19, 0.3, 0.19, u, y + 6.9, z + 2)
        }
        if (i > 6 && i % 8 === (s === 1 ? 1 : 5)) {
          const u = x - s * 5,
            v = y - 2
          // Segmented toroidal transformer suspended from the power bank.
          hoop(root, copper, 4.15, 0.55, 0, false).position.set(u, v, z)
          hoop(root, trim, 3.61, 0.075, 0, false).position.set(u, v, z + 0.32)
          hoop(root, steel, 4.03, 0.097, 0, false).position.set(u, v, z + 0.59)
          for (let k = 0; k < 18; k++) {
            const angle = (k * Math.PI) / 9
            const dx = Math.sin(angle),
              dy = Math.cos(angle)
            box(root, k % 3 ? steel : black, 0.62, 1.4, 1.55, u + 4.22 * dx, v + 4.22 * dy, z).rotation.z =
              -angle
            box(
              root,
              k % 3 ? paint : trim,
              0.35,
              0.5,
              0.1,
              u + 4.45 * dx,
              v + 4.45 * dy,
              z + 0.82,
            ).rotation.z = -angle
          }
        }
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
      // Frame the two launch arcs from the low starting camera. Keep
      // both rooftop edges visible beneath the signs.
      const launch = id === 'runway' && dual
      const sign = plaque(
        root,
        text,
        dual ? 4.2 : 5.7,
        gather ? '#65ffdc' : '#ffc258',
        x + (launch ? side * 2.3 : 0),
        s.y + (launch ? 6.7 : 2.8),
        -s.z - (dock ? 5.8 : 3),
      )
      updates.push((g) => {
        const dz = s.z - g.p.z
        // Adjacent docks can share a destination. Only label the one under 07.
        sign.visible = !g.ride && (dock ? g.ground === id && dz > -3 : dz < 34 && dz > 0)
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
