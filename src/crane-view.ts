import * as T from 'three'
import type { Surface } from './course.ts'
import { cable, canRelease, reach, rise } from './crane.ts'
import { deckFace, inlay } from './deck.ts'
import { add, batch, black, box, bright, drum, gold, metal, mint, steel } from './geometry.ts'

export function craneArt(city: T.Group, load: T.Group, rest: Surface) {
  const yellow = metal(0xff9a0f, 0.26, 0.41)
  const orange = metal(0xd94a11, 0.33, 0.4)
  const signal = bright(gold, 1.65)
  const light = bright(mint, 1.4)
  const w = rest.w!,
    d = rest.d!
  const axle = -(rest.z + reach)
  const top = rest.y + rise
  const cables: T.Group[] = []
  const trusses: T.Group[] = []

  // Twin trusses span the street, each with a pair of flanged winches.
  for (const end of [-1, 1]) {
    const dz = end * (d / 2 - 0.7)
    const z = axle + dz
    const beam = add(city, new T.Group(), 0, 0, z)
    trusses.push(beam)
    for (const sign of [-1, 1]) box(beam, yellow, 22, 0.29, 0.65, rest.x, top + sign * 0.71)
    for (let i = -10; i < 10; i++)
      box(beam, orange, 0.21, 1.8, 0.31, rest.x + i + 0.5, top).rotation.z = i % 2 ? 0.61 : -0.61
    for (const side of [-1, 1]) {
      const column = rest.x + side * 10.6
      box(city, steel, 1.4, 33, 1.4, column, top - 15.4, z)
      for (const edge of [-1, 1]) box(city, yellow, 0.29, 33, 1.57, column + edge * 0.65, top - 15.4, z)
      box(city, light, 0.14, 26, 0.1, column, top - 15.4, z + 0.71)
      for (let i = 0; i < 7; i++) box(city, black, 1.92, 0.48, 1.92, column, top - 4.7 * i, z, 0.08)
      const dx = side * (w / 2 - 0.36)
      const winch = (offset: number, radius: number, length: number, mat: T.Material) => {
        const part = drum(beam, mat, radius, length, top, 24)
        part.position.x = rest.x + dx + offset
        part.rotation.z = Math.PI / 2
      }
      winch(0, 0.9, 1.86, black)
      for (const edge of [-1, 1]) {
        winch(edge * 0.72, 1.13, 0.26, orange)
        winch(edge * 0.95, 0.66, 0.12, light)
      }
      box(load, black, 0.8, 1.06, 1.36, dx, -0.23, dz, 0.12)
      box(load, signal, 0.84, 0.11, 1.21, dx, 0.12, dz)
      const line = add(load, new T.Group(), dx, 0, dz)
      drum(line, black, 0.11, cable, cable / 2, 10)
      drum(line, yellow, 0.2, 1.05, 0.86, 12)
      for (const h of [0.52, 1.13, cable - 1.3]) drum(line, signal, 0.21, 0.12, h, 12)
      batch(line)
      cables.push(line)
    }
    batch(beam)
  }

  // Ribbed container with a striped sill and two illuminated launch lanes.
  box(load, orange, w - 0.4, 3.5, d - 0.35, 0, -1.97, 0, 0.13)
  for (let i = -10; i <= 10; i++) box(load, yellow, 0.36, 2.8, d - 0.08, i * 0.62, -2.02, 0, 0.06)
  for (const h of [-0.46, -3.58]) box(load, yellow, w, 0.5, d, 0, h, 0, 0.08)
  for (let i = -9; i <= 9; i++) box(load, black, 0.34, 0.53, 0.05, i * 0.68, -0.46, d / 2).rotation.z = -0.47
  deckFace(load, signal, w, d, 0, 0, 0, rest.id)
  for (const side of [-1, 1]) {
    inlay(load, side * 3.6, 0, 0.4, -side * 0.39, signal.color, 'forward', 3.6, 3.8)
    box(load, steel, 0.46, 3.68, d, side * (w / 2 - 0.26), -1.98, 0)
    box(load, signal, 0.15, 0.07, d - 2, side * 6.27, 0.04, 0)
    box(load, signal, 5.7, 0.09, 0.2, side * 3.28, 0.05, -d / 2 + 0.37)
    box(load, signal, 5.7, 0.1, 0.1, side * 3.28, -0.14, d / 2)
  }
  batch(load)
  return (s: Surface, playerZ: number) => {
    // Drop each overhead span behind the rider before the jump camera crosses it.
    for (const beam of trusses) beam.visible = playerZ + beam.position.z < 5
    const travel = s.z - rest.z
    const angle = Math.asin((travel - reach) / cable)
    for (const line of cables) line.rotation.x = angle
    signal.color.setHex(canRelease(travel) ? mint : gold).multiplyScalar(1.65)
  }
}
