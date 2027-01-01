import * as T from 'three'
import { aligned, discRadius, drop, orbitRadius, secondStar, starZ } from './orbit.ts'
import type { Surface } from './course.ts'
import { add, batch, black, box, bright, drum, halo, hoop, metal, mint, tau } from './geometry.ts'
import { deckFace } from './deck.ts'

const solar = 0xff9241
const lunar = 0x9f74ff

// A faceted sun and a cool violet dwarf, each inside a tilted astrolabe.
// Keep the cores below the flight path so the next disc stays in sight.
export function binaryStars(root: T.Group, hub: Surface) {
  const brass = metal(0xd89a5c, 0.62, 0.28)
  const enamel = metal(0x28204b, 0.55, 0.26)
  const white = bright(0xfff1bd, 1.8)
  const axes: T.Group[] = []
  const signals = new Map<string, T.MeshBasicMaterial>()
  for (const second of [false, true]) {
    const color = second ? lunar : solar
    const light = bright(color, 1.65)
    const center = add(root, new T.Group(), hub.x, hub.y - drop(second) - 0.8, -hub.z - starZ(second))
    const spin = add(center, new T.Group())
    // Leave room for the brass struts on the inside of the orbit, even
    // when the outermost flecks turn directly towards a passing disc.
    const fleckRadius = 2.9
    spin.scale.setScalar((orbitRadius - discRadius - 0.3) / (fleckRadius + 0.13))
    axes.push(spin)
    const plasma = new T.MeshBasicMaterial({ vertexColors: true, fog: false })
    const sphere = new T.IcosahedronGeometry(1.86, 4)
    const p = sphere.getAttribute('position')
    const tint = new T.Color(second ? 0x5027ff : 0xff4309)
    const colors = []
    for (let i = 0; i < p.count; i += 3) {
      const t = 0.28 + 0.18 * Math.sin(p.getY(i) * 7 + 2 * p.getX(i)) + 0.1 * Math.cos(i * 1.7)
      const c = tint.clone().lerp(white.color, t).multiplyScalar(1.6)
      for (let j = 0; j < 3; j++) colors.push(c.r, c.g, c.b)
    }
    sphere.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    halo(center, color, 12, 0.91)
    for (const side of [-1, 1]) {
      const radius = 2.45 + side * 0.25
      const band = hoop(spin, brass, radius, 0.09)
      band.rotation.x += side * 0.68
      const wire = hoop(spin, light, radius + 0.13, 0.035)
      wire.rotation.copy(band.rotation)
      hoop(center, light, orbitRadius + side * 0.36, 0.043, -0.83)
    }
    for (let i = 0; i < 48; i++) {
      const a = (i * tau) / 48
      const r = orbitRadius
      const x = r * Math.sin(a),
        z = r * Math.cos(a)
      box(center, i % 4 ? brass : white, 0.1, 0.065, i % 4 ? 0.42 : 0.92, x, -0.84, z).rotation.y = a
      const fleck = add(
        spin,
        new T.Mesh(new T.OctahedronGeometry(0.13), i % 3 ? light : white),
        fleckRadius * Math.sin(a),
        1.2 * Math.sin(2 * a),
        fleckRadius * Math.cos(a),
      )
      fleck.scale.y = i % 3 ? 1 : 2.7
    }
    batch(spin)
    // Keep the vertex colors on the sun outside the trimmed scenery batch.
    add(spin, new T.Mesh(sphere, plasma))
    batch(center)
  }

  function mount(mesh: T.Group, s: Surface) {
    const r = s.r
    const light = bright(secondStar(s.id) ? lunar : solar, 1.55)
    signals.set(s.id, light)
    drum(mesh, enamel, r, 0.84, -0.63, 48)
    drum(mesh, brass, r - 0.3, 0.25, -1.12, 24)
    drum(mesh, black, r - 0.72, 0.38, -1.41, 24)
    hoop(mesh, light, r - 0.04, 0.095, -0.58)
    hoop(mesh, light, r - 0.32, 0.085, 0.04)
    hoop(mesh, brass, r - 0.64, 0.05, 0.04)
    deckFace(mesh, light, 2 * r, 2 * r, 0, 0, 0, s.id, true)
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24
      const x = Math.sin(a),
        z = Math.cos(a)
      box(mesh, i % 3 ? brass : light, 0.14, 0.08, i % 3 ? 0.35 : 0.72, x * 4, 0.05, z * 4).rotation.y = a
      if (i % 3 === 0) box(mesh, brass, 0.55, 0.86, 0.48, x * r, -0.64, z * r, 0.08).rotation.y = a
    }
    for (const sign of [-1, 1])
      for (let i = 0; i < 3; i++)
        box(mesh, light, 2.2, 0.08, 0.3, sign * 0.96, 0.055, -1.94 + i * 0.73).rotation.y = -sign * 0.48
    batch(mesh)
  }
  function update(lifts: Surface[], tick: number) {
    for (const [i, axis] of axes.entries()) axis.rotation.y = (i ? -1 : 1) * tick * 0.007
    for (const s of lifts) {
      const lamp = signals.get(s.id)
      if (lamp)
        lamp.color.setHex(aligned(s, hub) ? mint : secondStar(s.id) ? lunar : solar).multiplyScalar(1.55)
    }
  }
  return { mount, update }
}
