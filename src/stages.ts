import { pulseCity } from './pulse-view.ts'
import { railArt, skyline } from './rail-view.ts'
import { skyway } from './skyways.ts'
import * as T from 'three'
import { arrows, barrierArt, guide, slab } from './board.ts'
import { courses, type Level } from './levels.ts'
import {
  add,
  box,
  black,
  steel,
  copper,
  metal,
  bright,
  amber,
  halo,
  batch,
  drum,
  hoop,
  tau,
} from './geometry.ts'

export function stage(level: Level) {
  const course = courses[level],
    root = new T.Group(),
    g = add(root, new T.Group())
  const volta = level === 'volta',
    ampere = level === 'ampere'
  const fans: T.Group[] = []
  const extra = !!course.slides || level === 'maxwell' || level === 'pascal'
  const neon = bright(course.color, 1.3),
    low = bright(course.color, 0.28)
  const accent = bright(volta ? 0xffbe50 : ampere ? 0xff7f36 : 0xff508d, 1.25)
  const gold = bright(amber, 1.45)
  const paint = metal(volta ? 0x106758 : ampere ? 0x17507d : 0x492472, 0.35, 0.42)
  const lit = bright(course.color, 0.65)
  const towers = metal(level === 'rubin' ? 0x123353 : volta ? 0x113643 : ampere ? 0x163758 : 0x301e4e)
  for (const s of course.terrain) {
    if (s.id === 'dome' || s.id === 'elevator') continue
    const { x, y, z } = s
    if (s.w) {
      slab(g, s, s.id === 'port' ? gold : neon)
      if (
        !course.pulses?.[s.id] &&
        s.d! >= 11 &&
        !course.matrices.has(s.id) &&
        !course.rails.some((link) => link.from === s)
      )
        guide(g, s, course.terrain, z + 1, neon)
      if (s.w >= 10) {
        const h = y + 16
        box(g, towers, s.w - 0.8, h, s.d! - 0.8, x, y - 1.4 - h / 2, -z)
        for (let i = 0; i < 6; i++)
          box(g, i === 1 ? paint : steel, s.w - 0.5, 0.24, s.d! - 0.5, x, y - 2.2 - 1.6 * i, -z)
        for (const sign of [-1, 1])
          box(g, lit, 0.14, h, 0.08, x + sign * (s.w / 2 - 1), y - 1.55 - h / 2, -z + s.d! / 2 - 0.4)
      }
    } else {
      const boost = course.pads.includes(s.id),
        rim = boost ? gold : neon
      drum(g, black, s.r, 1.25, 0).position.set(x, y - 0.68, -z)
      drum(g, paint, s.r - 0.14, 0.13, 0).position.set(x, y - 0.07, -z)
      for (let j = 0; j < 3; j++)
        hoop(g, j === 1 ? copper : rim, s.r - 0.11 - j * 0.34, 0.066).position.set(x, y, -z)
      drum(g, steel, 1.3, 25, 0, 24).position.set(x, y - 13.5, -z)
      for (let j = 0; j < 6; j++)
        drum(g, j % 2 ? copper : rim, 1.77, 0.21, 0, 24).position.set(x, y - 1.4 - j * 0.51, -z)
      if (boost) {
        arrows(g, x, y, z + 0.7, 0, gold)
        halo(g, amber, 6, 0.45, x, y + 0.27, -z)
      }
    }
  }
  const initial = course.lifts(0)
  const lifts = initial.map((s) => {
    const mesh = add(root, new T.Group())
    slab(mesh, { ...s, x: 0, z: 0, y: 0 }, gold)
    if (level === 'pascal' || level === 'fermi') {
      drum(mesh, steel, 1.25, 8, 0, 24).position.y = -5
      for (let n = 0; n < 6; n++)
        drum(mesh, n % 2 ? neon : copper, 1.4, 0.26, 0, 24).position.y = -1.42 - 0.58 * n
      arrows(mesh, 0, 0, 0, 0, neon)
    } else if (level === 'turing') {
      for (const sign of [-1, 1]) arrows(mesh, sign * 1.52, 0, 0, (sign * Math.PI) / 2, neon)
    } else
      for (const sign of [-1, 1]) {
        arrows(mesh, sign * 1.1, 0, 0, (-sign * Math.PI) / 2, gold)
        // Stop the tracks short of Blackwell's walkable west stairway.
        const left = s.id.startsWith('shift') ? -4 : -19
        const center = (left + 19) / 2
        box(g, copper, 19 - left, 0.22, 0.33, center, s.y - 1.8, -s.z + sign * 2.7)
        box(g, low, 19 - left, 0.07, 0.07, center, s.y - 1.66, -s.z + sign * 2.7)
      }
    batch(mesh)
    return mesh
  })
  const barriers = barrierArt(root, course.gates)
  const length = course.finish + 42
  box(g, black, 90, 1, length, 0, -16, -length / 2 + 12)
  for (let i = -26; i <= 26; i++) {
    box(g, i % 5 ? steel : low, 0.24, 0.14, length, i, -15, -length / 2 + 12)
  }
  for (const rail of course.rails) railArt(g, rail)
  if (extra || level === 'rubin' || course.pulses) {
    if (course.pulses) pulseCity(g, level, length, neon)
    else if (level === 'rubin') skyline(g, length, neon)
    else skyway(level, g, root, neon, gold)
    batch(g, 'course')
    return { root, barriers, lifts, initial, scenery: g, fans }
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < length / 6; i++) {
      const z = i * 6 - 7,
        x = sign * (24 + 2 * Math.sin(i * 7)),
        top =
          (volta ? 4 : ampere ? 12 : 19) +
          z * (volta ? 0.095 : ampere ? 0.055 : 0.16) +
          6 * Math.sin(i * 23 + sign)
      box(g, towers, 10, top + 18, 5.75, sign * 32, (top - 18) / 2, -z)
      for (let j = 0; j < 10; j++) {
        box(g, steel, 10.3, 0.13, 5.8, sign * 32, top - 2 * j, -z)
        box(g, j % 4 ? low : lit, 0.14, 0.12, 2.1, sign * 26.8, top - 2 * j - 1, -z)
      }
      if (volta) {
        // Copper windings sit on a forest of porcelain insulators.
        drum(g, paint, 2.68, top + 17, 0, 24).position.set(x, (top - 17) / 2, -z)
        for (let j = 0; j < 7; j++)
          drum(g, j % 3 ? copper : neon, 2.84, 0.26, 0, 24).position.set(x, top - 0.7 * j, -z)
        drum(g, steel, 1.9, 1, 0, 24).position.set(x, top + 0.5, -z)
        drum(g, accent, 0.54, 1.36, 0, 24).position.set(x, top + 1.6, -z)
        if (i % 3 === 0) halo(g, course.color, 8, 0.35, x, top + 0.6, -z)
      } else if (ampere) {
        // Coolant manifolds, fins and the two memory banks.
        box(g, paint, 6, top + 16, 5.1, x, (top - 16) / 2, -z)
        for (let j = 0; j < 12; j++) {
          box(g, j % 4 === 0 ? copper : steel, 6.6, 0.47, 5.3, x, top - 1.9 * j, -z)
          box(g, j % 3 ? low : accent, 0.12, 0.17, 3.8, x - sign * 3.1, top - 1.9 * j - 0.57, -z)
        }
        if (i % 2 === 0) {
          const pipe = drum(g, copper, 0.75, top + 15, 0, 16)
          pipe.position.set(x - sign * 4.9, (top - 17) / 2, -z)
          for (let n = 0; n < 5; n++)
            drum(g, neon, 0.84, 0.17, 0, 16).position.set(pipe.position.x, top - 3 - n * 3.5, -z)
        }
      } else {
        box(g, black, 5, top + 20, 5, x, (top - 20) / 2, -z, 0.28)
        for (let j = 0; j < 5; j++)
          box(g, j % 3 ? paint : lit, 0.19, top + 16, 0.24, x - 2.47 * sign, (top - 17) / 2, -z + j - 2)
        for (let j = 0; j < 4; j++) box(g, j === 1 ? accent : steel, 5.17, 0.23, 5.17, x, top - 1 - j, -z)
      }
    }
  }
  // Large silhouettes frame the route and distinguish each channel at a distance.
  for (let i = 0; i < 5; i++) {
    const z = 24 + i * 38,
      y = z * (volta ? 0.095 : ampere ? 0.05 : 0.16)
    if (ampere) {
      for (const sign of [-1, 1]) {
        const x = sign * 20
        hoop(g, neon, 5, 0.15, 0, false).position.set(x, y + 3, -z)
        const fan = add(root, new T.Group(), x, y + 3, -z)
        fans.push(fan)
        for (let j = 0; j < 12; j++) {
          const a = (j * tau) / 12
          box(fan, copper, 1.1, 2.6, 0.42, 3.1 * Math.sin(a), 3.1 * Math.cos(a), 0).rotation.z = -a + 0.37
        }
        batch(fan)
        const hub = drum(g, steel, 1.75, 1, 0, 24)
        hub.rotation.x = Math.PI / 2
        hub.position.set(x, y + 3, -z)
      }
    } else {
      const radius = volta ? 22 : 18
      for (let j = 0; j < 5; j++) {
        const ring = hoop(
          g,
          j === 0 ? neon : j === 4 ? accent : volta ? copper : paint,
          radius + 0.3 * j,
          0.17,
          0,
          false,
        )
        ring.position.set(0, y, -z - j * 0.52)
      }
      for (let j = 0; j < 32; j++) {
        const a = (tau * j) / 32
        box(
          g,
          j % 4 ? paint : lit,
          1.9,
          0.85,
          2.65,
          (radius + 1) * Math.sin(a),
          y + (radius + 1) * Math.cos(a),
          -z - 1,
        ).rotation.z = -a
      }
    }
    add(root, new T.PointLight(course.color, 420, 39), 0, y + 9, -z)
  }
  batch(g, 'course')
  return { root, barriers, lifts, initial, scenery: g, fans }
}
