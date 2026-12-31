import { crystal, crystalMaterial } from './energy.ts'
import * as T from 'three'
import { inlay } from './deck.ts'
import { add, gold, mint } from './geometry.ts'
import { planPulse, rideSample } from './pulse.ts'
import { docks } from './grid.ts'
import type { Game } from './sim.ts'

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
        // Keep the drum landing and its rising keys clear. Offer the
        // vault only to a full warp when it actually reaches the choice.
        if (game.level === 'fermi' && id === 'chord') sign.visible &&= g.ground === id && g.lanes === 32
        mat.color.setHex(color).multiplyScalar(ready ? 1.65 : 0.6)
      })
    }
  }
  // The lights use the same path as the rider. Follow a changed landing
  // immediately, even when the new arc ends on a lower rooftop.
  const ink = new T.Color()
  const path = add(root, new T.InstancedMesh(crystal(), crystalMaterial(ink), 24))
  path.frustumCulled = false
  const matrix = new T.Matrix4(),
    scale = new T.Vector3()
  return (g: Game, _student: unknown, time: number) => {
    for (const update of updates) update(g)
    const ride = g.ride?.kind === 'pulse' ? g.ride : planPulse(g)
    path.visible = !!ride
    if (!ride) return
    ink.setHex(ride.gathered ? mint : gold).multiplyScalar(2.1)
    const progress = (g.tick - ride.start) / ride.duration
    let n = 0
    for (let i = 1; i <= 24; i++) {
      const u = i / 24
      if (u <= progress) continue
      const { p } = rideSample(ride, u)
      // Send a reflection toward the chosen exit. Recompute from the
      // exact ride samples when a midair Gather selects a different roof.
      const glint = Math.max(0, Math.cos(1.0472 * i - 8 * time)) ** 6
      const r = 0.172 + glint * 0.054
      matrix.makeRotationY(time * 2.7 + 0.51 * i).scale(scale.set(r, 1.36 * r, r))
      matrix.setPosition(p.x, p.y + 0.18, -p.z)
      path.setMatrixAt(n++, matrix)
    }
    path.count = n
    path.instanceMatrix.needsUpdate = true
  }
}
