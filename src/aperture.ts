import * as T from 'three'
import { add, batch, black, box, bright, copper, halo, hoop, steel, tau } from './geometry.ts'

// The dome is locked by a mechanical iris. As the runner arrives the iris
// lifts off the deck and folds into the guardian's assembly point.
export function aperture(arena: T.Group, sides: number, color: number) {
  const root = add(arena, new T.Group())
  const dial = add(root, new T.Group())
  const lens = add(root, new T.Group())
  const light = bright(color, 1.8)
  const rim = bright(0xff6131, 1.7)
  const glass = bright(0xffcf73, 1.4)
  add(dial, new T.Mesh(new T.CircleGeometry(5.5, 72), black))
  hoop(dial, steel, 5.32, 0.32, 0, false)
  hoop(dial, rim, 5.5, 0.07, 0, false)
  hoop(dial, copper, 4.42, 0.25, 0, false)
  hoop(dial, light, 4.15, 0.095, 0, false)
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48
    box(
      dial,
      i % 4 ? steel : glass,
      0.18,
      0.51,
      0.22,
      4.87 * Math.sin(a),
      4.87 * Math.cos(a),
      0.12,
    ).rotation.z = -a
  }
  for (let i = 0; i < sides; i++) {
    const a = (tau * i) / sides
    const blade = add(
      dial,
      new T.Mesh(new T.RingGeometry(2.6, 3.98, 16, 1, a, tau / sides - 0.07), steel),
      0,
      0,
      0.13,
    )
    blade.rotation.z = 0.12
    add(dial, new T.Mesh(new T.RingGeometry(3.62, 3.86, 16, 1, a, tau / sides - 0.14), light), 0, 0, 0.15)
    box(dial, copper, 0.38, 1.35, 0.27, 3.24 * Math.cos(a), 3.24 * Math.sin(a), 0.2).rotation.z = a - 1.32
  }
  batch(dial)
  add(lens, new T.Mesh(new T.SphereGeometry(2.44, 48, 20), rim)).scale.z = 0.45
  hoop(lens, glass, 2.38, 0.13, 0, false)
  add(lens, new T.Mesh(new T.SphereGeometry(1.33, 32, 16), black), 0, 0, 1).scale.set(0.54, 1.34, 0.34)
  add(lens, new T.Mesh(new T.SphereGeometry(0.29, 16, 10), glass), -0.38, 0.69, 1.39)
  batch(lens)
  halo(root, 0xff5322, 17, 0.6, 0, 0, 1.45)
  const shafts = add(root, new T.InstancedMesh(new T.BoxGeometry(), light, 32))
  shafts.frustumCulled = false
  const transform = new T.Matrix4(),
    scale = new T.Vector3()
  return (distance: number, formation: number, time: number, reduced: boolean) => {
    // Open the mechanical iris quickly so the unique 3D boss model is immediately hero-framed.
    root.visible = distance < 58 && formation < 0.36
    if (!root.visible) return
    const near = T.MathUtils.smoothstep(42 - distance, 0, 28)
    const u = T.MathUtils.smoothstep(formation, 0, 0.24)
    const t = reduced ? 0 : time
    root.position.set(0, 2.1 + near * 0.9 + u * 2.2, 6.7 - 19 * u)
    root.rotation.x = -1.24 + 0.24 * near + 0.85 * u
    root.scale.setScalar(
      T.MathUtils.smoothstep(58 - distance, 0, 16) *
        (1 - 0.28 * u) *
        (1 - T.MathUtils.smoothstep(formation, 0.16, 0.36)),
    )
    dial.rotation.z = 0.62 * t + (reduced ? 0 : near * near * 1.6 + u * 2.2)
    lens.scale.y = reduced ? 1 : 0.22 + 0.78 * T.MathUtils.smoothstep(near, 0, 0.64)
    shafts.visible = !reduced && formation < 0.45
    if (reduced) return
    for (let i = 0; i < 32; i++) {
      const a = (i * tau) / 32 + t * 0.18
      const phase = (i * 0.618 + t * 0.93) % 1
      const r = 5.8 + (1 - phase) * 5.5
      transform
        .makeRotationZ(-a)
        .scale(scale.set(0.078, Math.sin(phase * Math.PI) * 1.8, 0.11))
        .setPosition(Math.sin(a) * r, Math.cos(a) * r, 0.35)
      shafts.setMatrixAt(i, transform)
    }
    shafts.instanceMatrix.needsUpdate = true
  }
}
