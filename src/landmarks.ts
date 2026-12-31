import { finishLight } from './frame.ts'
import { coolerAt } from './cooling.ts'
import { screenAt } from './screen-layout.ts'
import * as T from 'three'
import { add, batch, black, box, bright, copper, cream, drum, hoop, metal, steel, tau } from './geometry.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'
import { railEdge } from './course.ts'
import { intakeAt } from './turbines.ts'

// The same component seen beside the route forms the back wall of its socket.
// Positions are local to the motherboard, with the contact row facing the track.
const sockets: Record<Level, [number, number, number]> = {
  tesla: [0x188953, 6, 6],
  hopper: [0x43439c, 8, 9],
  volta: [0x6036a1, 5, 11],
  ampere: [0x008e87, 10, 6],
  kepler: [0x7bc7ed, 7, 13],
  rubin: [0x16865f, 9, 14],
  fermi: [0x166146, 12, 8],
  maxwell: [0x155177, 6, 10],
  pascal: [0x913339, 8, 13],
  turing: [0xb32b73, 10, 12],
  blackwell: [0x244485, 4, 16],
  ada: [0x814bad, 12, 21],
}
function component(
  g: T.Group,
  game: Game,
  x: number,
  y: number,
  z: number,
  board: T.Material,
  lamp: T.Material,
) {
  const level = game.level
  const side = Math.sign(x)
  box(g, black, 8, 14, 12, x, y - 7, z)
  box(g, board, 8.4, 0.74, 12.5, x, y, z)
  for (let n = -4; n <= 4; n++) {
    box(g, copper, 1.42, 0.15, 0.65, x - side * 3.47, y + 0.41, z + n * 1.18)
    box(g, lamp, 0.095, 5, 0.11, x - side * 4.04, y - 2.6, z + n * 1.18)
  }
  switch (level) {
    case 'tesla':
    case 'volta':
      for (let n = 0; n < 3; n++) {
        const ring = hoop(g, n === 1 ? lamp : copper, 4.2, n === 1 ? 0.22 : 0.68, y + 5, level === 'volta')
        ring.position.x = x
        ring.position.z = z
        if (level === 'tesla') ring.position.z += (n - 1) * 3
        else ring.position.y += n * 2
      }
      if (level === 'volta') drum(g, steel, 2.1, 14, 0, 24).position.set(x, y + 7, z)
      break
    case 'fermi':
    case 'rubin':
      for (let i = 0; i < 8; i++) {
        const h = level === 'fermi' ? 4 + 4 * Math.cos(i * 0.8) + 2 : 3 + i * 1.75
        box(
          g,
          level === 'fermi' ? (i % 3 === 1 ? black : cream) : board,
          5,
          h,
          1.25,
          x,
          y + h / 2,
          z + (i - 3.5) * 1.44,
        )
        box(g, lamp, 5, 0.21, 1.25, x, y + h, z + (i - 3.5) * 1.44)
      }
      break
    case 'pascal':
    case 'maxwell':
      for (const d of [-3, 3]) {
        const h = level === 'pascal' ? 12 + d : 5
        drum(g, copper, 1.8, h, 0, 24).position.set(x, y + h / 2, z + d)
        drum(g, lamp, 1.97, 0.45, 0, 24).position.set(x, y + h, z + d)
        if (level === 'pascal') drum(g, steel, 2.25, 2, 0, 24).position.set(x, y + h + 1.25, z + d)
      }
      if (level === 'maxwell')
        for (let n = 0; n < 9; n++) box(g, steel, 6, 0.37, 11, x, y + 5.4 + n * 0.66, z)
      break
    case 'kepler':
    case 'ada':
      for (let i = -1; i < 2; i++) {
        const crystal = add(g, new T.Mesh(new T.OctahedronGeometry(1), i ? board : lamp), x, y + 6, z + i * 3)
        crystal.scale.set(3, level === 'ada' ? 11 : 6, i ? 2.3 : 1.6)
        crystal.rotation.z = side * i * 0.46
      }
      break
    case 'turing':
      for (let i = 0; i < 5; i++) {
        const fin = box(g, i % 2 ? lamp : board, 6, 13, 0.75, x, y + 6, z + (i - 2) * 2)
        fin.rotation.x = (i - 2) * 0.24
      }
      break
    case 'ampere':
      for (let n = -2; n <= 2; n++) {
        box(g, n === 0 ? lamp : copper, 1.23, 1.45, 12, x + n * 1.46, y + 1.38, z)
        box(g, n === 0 ? lamp : copper, 1.23, 9, 1.45, x + n * 1.46, y + 5.19, z - 5.3)
      }
      break
    case 'hopper':
    case 'blackwell':
      for (let n = 0; n < (level === 'hopper' ? 5 : 9); n++) {
        box(g, board, 7, 0.35, 10, x, y + 1 + n * 1.53, z)
        box(g, black, 6, 1.18, 9, x, y + 1.75 + n * 1.53, z)
        for (const pin of [-3, 0, 3])
          box(g, copper, 0.38, 1, 0.94, x - side * 3, y + 1.75 + n * 1.53, z + pin)
      }
  }
}

export function boardStations(game: Game) {
  const level = game.level
  const stations = []
  for (let at = 46, i = 0; at < game.course.arena.z - 54; at += level === 'blackwell' ? 38 : 76, i++) {
    const side = i % 2 ? -1 : 1
    const s = game.course.terrain.reduce((a, b) => (Math.abs(b.z - at) < Math.abs(a.z - at) ? b : a))
    if (intakeAt(level, side, at, 7)) continue
    // Keep the casting die and the cooling loop clear of motherboard towers.
    if ((level === 'ampere' && at === 46) || (level === 'maxwell' && (at < 376 || coolerAt(side, at, 7))))
      continue
    if (level === 'ada' && screenAt(side, at)) continue
    // Allow room for the entire crossing including its alternate paths.
    const edge = game.course.terrain.reduce(
      (max, q) => (Math.abs(q.z - at) < 20 ? Math.max(max, side * q.x + (q.w ? q.w / 2 : q.r)) : max),
      Math.max(12, game.halfpipe.edge(side, at, 7), railEdge(game.course.rails, side, at, 10) + 1.5),
    )
    stations.push({ x: side * (edge + 7), y: s.y - 2, z: at })
  }
  return stations
}

export function motherboard(g: T.Group, game: Game) {
  const [color] = sockets[game.level]
  const board = metal(color, 0.39, 0.33),
    lamp = bright(game.course.color, 1.1)
  for (const { x, y, z } of boardStations(game)) component(g, game, x, y, -z, board, lamp)
}

export function socket(arena: T.Group, game: Game) {
  const [, count, height] = sockets[game.level]
  const g = add(arena, new T.Group())
  const board = metal(0x142038, 0.56, 0.32),
    lamp = bright(finishLight(game), 0.88)
  const radius = game.level === 'ada' ? 29 : 21
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.5) * tau) / count
    const width = 2 * radius * Math.tan(Math.PI / count) * 0.93
    const h = height * (0.45 + 0.55 * Math.abs(Math.sin(angle)))
    const x = radius * Math.sin(angle),
      z = radius * Math.cos(angle)
    // Keep the entry, exit and camera side of the arena open.
    // Reserve the entire 16 m bridge, including the rotated ends of each
    // panel and its overhanging trim. Wide sockets can span the centreline.
    const inset = (Math.abs(Math.cos(angle)) * width) / 2 + Math.abs(Math.sin(angle)) * 1.16
    // Nothing hangs below the deck on this side. The camera follows 07 onto
    // the lift from there, and rises through it.
    if (z > 2) continue
    const top = z < -2 && Math.abs(x) - inset > 8 ? h * 0.51 : -1.6
    box(g, board, width, top + 14, 2, x, top / 2 - 7, z).rotation.y = angle
    box(g, lamp, width, 0.28, 2.25, x, top, z).rotation.y = angle
    // Bake the local offsets into the same draw batches as the walls.
    const rib = (mat: T.Material, w: number, h: number, d: number, u: number, v: number, depth: number) => {
      const px = x + Math.cos(angle) * u - Math.sin(angle) * depth
      const pz = z - Math.sin(angle) * u - Math.cos(angle) * depth
      box(g, mat, w, h, d, px, top + v, pz).rotation.y = angle
    }
    for (const s of [-1, 1]) {
      const u = s * width * 0.435
      rib(copper, 0.7, top + 14, 0.73, u, -(top + 14) / 2, 1)
      for (let j = 0; j < 4; j++) rib(steel, 1.01, 0.22, 1.01, u, -0.72 - j * 1.7, 1)
    }
    for (let i = 0; i < 10; i++) {
      rib(i === 1 ? lamp : steel, width * 0.78, 0.15, 0.41, 0, -0.8 - 0.48 * i, 1.04)
    }
  }

  batch(g)
}
