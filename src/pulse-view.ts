import * as T from 'three'
import { inlay } from './deck.ts'
import { add, batch, black, box, bright, copper, drum, gold, hoop, metal, mint, steel } from './geometry.ts'
import { planPulse, rideSample } from './pulse.ts'
import { docks } from './grid.ts'
import type { Game } from './sim.ts'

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
      // Keep the middle clear for its ring. On Ada's prism the wings
      // occupy the departure edge, so both stripes sit on the approach.
      const x = s.x + (dual ? side * s.w! * 0.27 : 0)
      const z = s.z + (dual ? (id === 'prism' ? -1.25 : 0) : 3.7)
      const w = Math.min(dual ? 5 : 7, s.w! - 1.25)
      const mat = inlay(root, x, s.y, z, 0, new T.Color(), 'pulse', w, 5)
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
        const ready = g.gathering === gather
        // Adjacent docks can share a destination. Only label the one under 07.
        sign.visible = !g.ride && (dock ? ready && g.ground === id && dz > -3 : dz < 34 && dz > 0)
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
