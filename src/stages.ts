import { deckFace, housing, inlay } from './deck.ts'
import { coolantStations } from './turbines.ts'
import { pulseCity } from './pulse-view.ts'
import { railArt, skyline } from './rail-view.ts'
import { skyway } from './skyways.ts'
import * as T from 'three'
import { barrierArt, guide, slab } from './board.ts'
import { courses, type Level } from './levels.ts'
import type { FlightPath } from './glide.ts'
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

export function stage(level: Level, flights: readonly FlightPath[]) {
  const course = courses[level],
    root = new T.Group(),
    g = add(root, new T.Group())
  const volta = level === 'volta',
    ampere = level === 'ampere'
  const extra = !!course.slides || level === 'maxwell' || level === 'pascal'
  const neon = bright(course.color, 1.3),
    low = bright(course.color, 0.28)
  const accent = bright(volta ? 0xffbe50 : ampere ? 0xff7f36 : 0xff508d, 1.25)
  const gold = bright(amber, 1.45)
  const paint = metal(volta ? 0x106758 : ampere ? 0x17507d : 0x492472, 0.35, 0.42)
  const lit = bright(course.color, 0.65)
  const towers = metal(level === 'rubin' ? 0x123353 : volta ? 0x113643 : ampere ? 0x163758 : 0x301e4e)
  for (const s of course.terrain) {
    if (s.id === 'dome' || s.id === 'elevator' || s.id.startsWith('mask') || s.mech) continue
    const { x, y, z } = s
    if (s.w) {
      slab(g, s, s.id === 'port' ? gold : neon)
      if (
        !course.pulses?.[s.id] &&
        s.d! >= 11 &&
        !course.matrices.has(s.id) &&
        !course.rails.some((link) => link.from === s)
      )
        guide(g, s, course.terrain, z + 1, neon, flights.find((path) => path.from === s)?.pad.z)
      if (s.w >= 10) {
        const h = y + 16
        housing(g, s.w - 0.8, h, s.d! - 0.8, x, y - 1.4 - h / 2, -z)
        for (let i = 0; i < 6; i++)
          box(g, i === 1 ? paint : steel, s.w - 0.5, 0.24, s.d! - 0.5, x, y - 2.2 - 1.6 * i, -z)
        for (const sign of [-1, 1])
          box(g, lit, 0.14, h, 0.08, x + sign * (s.w / 2 - 1), y - 1.55 - h / 2, -z + s.d! / 2 - 0.4)
      }
    } else {
      const boost = course.pads.includes(s.id),
        rim = boost ? gold : neon
      drum(g, black, s.r - 0.12, 1.03, 0, 40).position.set(x, y - 0.79, -z)
      deckFace(g, rim, 2 * s.r, 2 * s.r, x, y, -z, s.id, true)
      drum(g, copper, s.r - 0.09, 0.09, 0, 40).position.set(x, y - 0.42, -z)
      drum(g, steel, 1.3, 25, 0, 24).position.set(x, y - 13.5, -z)
      for (let j = 0; j < 6; j++)
        drum(g, j % 2 ? copper : rim, 1.77, 0.21, 0, 24).position.set(x, y - 1.4 - j * 0.51, -z)
      if (boost) {
        const diameter = Math.min(3.83, s.r * 1.25)
        inlay(g, x, y, z, 0, gold.color, 'spring', diameter, diameter)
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
      inlay(mesh, 0, 0, 0, 0, neon.color, 'forward', 3.64, 3.58)
    } else if (level === 'turing') {
      inlay(mesh, 0, 0, 0, 0, neon.color, 'pinch', s.w! * 0.62, s.d! * 0.35)
    } else {
      inlay(mesh, 0, 0, 0, 0, gold.color, 'slide', Math.min(4.7, s.w! * 0.62), 3.2)
      for (const sign of [-1, 1]) {
        // Stop the tracks short of Blackwell's walkable west stairway.
        const left = s.id.startsWith('shift') ? -4 : -19
        const center = (left + 19) / 2
        box(g, copper, 19 - left, 0.22, 0.33, center, s.y - 1.8, -s.z + sign * 2.7)
        box(g, low, 19 - left, 0.07, 0.07, center, s.y - 1.66, -s.z + sign * 2.7)
        // The jaws travel with the deck, around the fixed guide rails.
        for (const end of [-1, 1]) {
          const x = end * (s.w! / 2 - 0.86)
          box(mesh, steel, 1.23, 0.79, 0.79, x, -1.65, sign * 2.7)
          box(mesh, black, 0.97, 0.44, 0.85, x, -1.72, sign * 2.7)
          box(mesh, copper, 0.76, 0.23, 0.87, x, -1.72, sign * 2.7)
        }
      }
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
    return { root, barriers, lifts, initial, scenery: g }
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < length / 6; i++) {
      // Recess the radiator stack behind each paired cooling turbine.
      const z = i * 6 - 7,
        recess = ampere && coolantStations.includes(z),
        x = sign * (recess ? 27 : 24 + 2 * Math.sin(i * 7)),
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
        // Long porcelain cores are jacketed in staggered broad copper taps.
        const first = top - 8 - (i % 3) * 1.7
        for (let band = first; band > -14; band -= 10.8) {
          drum(g, steel, 2.77, 0.92, 0, 16).position.set(x, band, -z)
          drum(g, copper, 2.83, 0.24, 0, 16).position.set(x, band + 0.16, -z)
          drum(g, low, 2.82, 0.096, 0, 16).position.set(x, band - 0.21, -z)
        }
        for (const lane of [-1, 1]) {
          const tx = x - sign * 2.52
          box(g, steel, 0.31, top + 11, 0.36, tx, (top - 21) / 2, -z + lane * 0.76)
          box(g, copper, 0.12, top + 11, 0.17, tx - sign * 0.17, (top - 21) / 2, -z + lane * 0.76)
        }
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
    if (!ampere) {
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
  return { root, barriers, lifts, initial, scenery: g }
}
