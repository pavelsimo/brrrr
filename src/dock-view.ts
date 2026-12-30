import * as T from 'three'
import type { Updraft } from './dock-routes.ts'
import { add, batch, black, box, bright, copper, drum, hoop, metal, steel, tau } from './geometry.ts'
import { arrows, slab } from './board.ts'
import type { Game } from './sim.ts'

export const fanColor = 0x51efff

// Curved impeller vanes sit inside the rotating bezel, clear of the tick marks.
export function fanArt(rotor: T.Group) {
  drum(rotor, black, 1.88, 0.08, 0.08)
  const blade = new T.Shape()
  blade.moveTo(0.25, 0)
  blade.bezierCurveTo(0.83, -0.35, 1.52, -0.18, 1.76, 0.36)
  blade.lineTo(1.48, 0.91)
  blade.bezierCurveTo(1.26, 0.49, 0.82, 0.22, 0.29, 0.26)
  const geo = new T.ExtrudeGeometry(blade, { depth: 0.045, bevelEnabled: false, curveSegments: 8 })
  const enamel = metal(0x97eaff, 0.32, 0.28),
    light = bright(fanColor, 1.55)
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    const blade = add(rotor, new T.Mesh(geo, enamel), 0, 0.14)
    blade.rotation.set(-Math.PI / 2, a, 0, 'YXZ')
    const tip = box(rotor, light, 0.105, 0.044, 0.48, 1.54, 0.2, -0.59)
    tip.position.applyAxisAngle(T.Object3D.DEFAULT_UP, a)
    tip.rotation.y = a + 0.46
  }
  drum(rotor, steel, 0.48, 0.12, 0.19)
  hoop(rotor, light, 0.39, 0.046, 0.265)
  drum(rotor, copper, 0.26, 0.13, 0.22)
}

export function dockArt(root: T.Group, updraft: Updraft) {
  const { fan, roof } = updraft
  const wind = bright(fanColor, 1.6)
  // At the fork the larger race dock already supplies the rotor and rim.
  const rotor = updraft.onDock ? undefined : add(root, new T.Group(), fan.x, fan.y, -fan.z)
  if (rotor) {
    fanArt(rotor)
    hoop(rotor, steel, fan.radius - 0.1, 0.12, 0.08)
    hoop(rotor, wind, fan.radius, 0.07, 0.14)
    batch(rotor)
  }
  const jets = add(root, new T.InstancedMesh(new T.BoxGeometry(), wind, 36))
  jets.frustumCulled = false
  const pose = new T.Object3D()

  // Two sliding leaves open above the rotor. Keep the centre clear until
  // the crew has risen past the sill, then close it before touchdown.
  const ledge = add(root, new T.Group(), roof.x, roof.y, -roof.z)
  const width = roof.w! / 2
  const leaves = [-1, 1].map((side) => {
    const leaf = add(ledge, new T.Group())
    const x = (side * width) / 2
    slab(leaf, { ...roof, w: width, x, y: 0, z: 0 }, wind)
    arrows(leaf, x, 0.04, roof.d! / 2 - 1, 0, wind)
    drum(leaf, black, 0.82, 0.44, -1.45).position.x = x
    hoop(leaf, wind, 0.72, 0.08, -1.69).position.x = x
    batch(leaf)
    return { leaf, side }
  })

  return (g: Game, t: number, preview: boolean) => {
    const lift = updraft.lifting(g)
    if (rotor) rotor.rotation.y = t * 5
    const leaving = g.ride?.kind === 'downdraft' && g.ride.to.id === updraft.exit.id
    const open = leaving ? 0 : T.MathUtils.smoothstep(updraft.opening(g), 0, 1)
    // Keep the retracted leaves clear of the low camera on either route.
    // The flythrough sees the crossing before the real crew approaches.
    // Show the retracted state used by the direct route under the roof.
    const crossing = preview && g.level === 'tesla' && updraft.deck.id === 'buffer'
    ledge.visible =
      !crossing &&
      g.p.z < roof.z + 18 &&
      (!!lift ||
        leaving ||
        g.ground === roof.id ||
        (g.p.z < fan.z + 4 && (open < 1 || Math.abs(g.p.x - fan.x) < fan.radius + 1)))
    for (const { leaf, side } of leaves) leaf.position.x = side * width * open
    jets.visible = Math.abs(g.p.z - fan.z) < 45 && g.p.y < roof.y
    if (!jets.visible) return
    for (let i = 0; i < jets.count; i++) {
      const a = i * 2.4 + t * 1.6
      const phase = (i / jets.count + t * (lift ? 1.6 : 0.6)) % 1
      const r = fan.radius * (0.78 - 0.12 * phase)
      pose.position.set(
        fan.x + Math.sin(a) * r,
        fan.y + 0.42 + phase * (roof.y - fan.y - 0.85),
        -fan.z + Math.cos(a) * r,
      )
      const scale = 0.025 + 0.035 * Math.sin(phase * Math.PI)
      pose.scale.set(scale, (lift ? 1.7 : 0.85) * Math.sin(phase * Math.PI), scale)
      pose.updateMatrix()
      jets.setMatrixAt(i, pose.matrix)
    }
    jets.instanceMatrix.needsUpdate = true
  }
}
