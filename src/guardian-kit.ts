import * as T from 'three'
import { add, box, hoop, metal, tau } from './geometry.ts'
import type { Level } from './levels.ts'

// Fit parts in the local coordinates of the original mask and fists before
// tagging the joints. They share the entrance, recoil and breakup animations.
export function refit(model: T.Object3D, level: Level) {
  if (level !== 'ampere' && level !== 'maxwell') return
  const wet = level === 'maxwell'
  const head = model.getObjectByName(level + 'Head')
  if (!head) return
  const shell = metal(wet ? 0x154a86 : 0xd54d12, 0.52, 0.265)
  const trim = metal(wet ? 0x98c5d2 : 0xb46a32, 0.69, 0.27)
  const light = metal(wet ? 0x009bdb : 0xff7812, 0.29, 0.26)
  light.emissive.setHex(wet ? 0x20dffa : 0xff6c06).multiplyScalar(1.7)
  const ceramic = metal(0x1a2535, 0.39, 0.33)
  shell.name = level + ' enamel'
  light.name = level + ' glow'
  trim.name = wet ? 'Gilt' : 'Ceramic'
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const name = o.material.name
    if (name === shell.name) o.material = shell
    if (name === light.name) o.material = light
    if (name === trim.name) o.material = trim
    // Repaint the bull's articulated back, shins and jaw. View.prepare
    // clones the geometry so a cache eviction never layers two paint jobs.
    if (!wet || !o.name.startsWith('maxwell')) return
    const c = o.geometry.getAttribute('color')
    if (!c) return
    for (let i = 0; i < c.count; i++) {
      const r = c.getX(i),
        g = c.getY(i),
        b = c.getZ(i)
      if (r > 1.3 * b && r > 0.04) c.setXYZ(i, 0.045 * r + 0.1 * g, 0.16 * r + 0.66 * g, 0.89 * r)
    }
  })
  function hose(parent: T.Object3D, points: number[][], width: number, material: T.Material) {
    const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
    add(parent, new T.Mesh(new T.TubeGeometry(path, 15, width, 8), material))
  }
  for (const s of [-1, 1]) {
    const hand = model.getObjectByName(level + (s < 0 ? 'Left' : 'Right'))!
    const x = 1.69 * s
    if (wet) {
      // A hard line between the pressure horn and each intake.
      hose(
        head,
        [
          [s * 1.5, 1.42, 0.25],
          [2.43 * s, 2.38, 0.05],
          [3.47 * s, 1.79, -0.08],
          [3.38 * s, 0.42, 0.3],
          [s * 2.39, -0.74, 0.77],
        ],
        0.21,
        light,
      )
      for (let j = 0; j < 3; j++) box(head, trim, 0.72, 0.16, 0.72, s * 3.4, 0.53 + j * 0.34, 0.25, 0.07)
      // Scroll casing around the existing luminous pump hub.
      for (const r of [0.64, 1.07])
        hoop(hand, r < 1 ? light : trim, r, 0.061, 0, false).position.set(x, -0.58, 2.74)
      for (let i = 0; i < 11; i++) {
        const a = (tau * i) / 11
        box(
          hand,
          ceramic,
          0.19,
          0.42,
          0.21,
          x + 0.84 * Math.sin(a),
          -0.58 + 0.84 * Math.cos(a),
          2.72,
          0.05,
        ).rotation.z = 0.51 - a
      }
    } else {
      // Heat shields over the crown and two staggered chimney stacks.
      for (let j = 0; j < 4; j++) {
        box(head, ceramic, 0.46, 0.91 + j * 0.13, 0.43, s * (0.42 + 0.37 * j), 1.92, -0.38, 0.07)
        box(head, light, 0.17, 0.42, 0.16, s * (0.42 + 0.37 * j), 2.03, -0.13)
      }
      hose(
        head,
        [
          [1.6 * s, 0.82, -1],
          [2.77 * s, 1.29, -1.62],
          [3 * s, 2.11, -1.7],
          [3 * s, 2.9, -1.79],
        ],
        0.34,
        trim,
      )
      for (let j = 0; j < 3; j++)
        hoop(head, j === 2 ? light : ceramic, 0.37, 0.09).position.set(s * 3, 2.31 + 0.3 * j, -1.76)
      // A square pressing face with clamped corners and hot vent slots.
      for (let j = 0; j < 4; j++) {
        const a = (tau * j) / 4
        const u = Math.sin(a),
          v = Math.cos(a)
        box(hand, ceramic, 2.56, 0.36, 0.91, x + 1.23 * u, -0.57 + 1.23 * v, 2.22, 0.095).rotation.z = -a
        for (let k = -2; k <= 2; k++)
          box(
            hand,
            k % 2 ? trim : light,
            0.24,
            0.27,
            0.15,
            x + 1.23 * u + 0.42 * k * v,
            -0.57 + 1.23 * v - 0.42 * k * u,
            2.71,
          ).rotation.z = -a + 0.32
      }
    }
  }
}
