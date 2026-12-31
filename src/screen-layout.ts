import { courses } from './levels.ts'

function screen(id: string, x: number, dz: number, height: number, scale = 1) {
  const deck = courses.ada.terrain.find((d) => d.id === id)!
  return { x, y: deck.y + height, z: deck.z + dz, scale }
}

export const gateways = [
  screen('runway', 14, 16, 3.8, 0.79),
  screen('hub1', 19.5, -6, 5),
  screen('hub4', 19.5, -5, 5),
]
export const singles = [
  screen('prism', 19, -6, 4),
  screen('merge', -18, 2, 6),
  screen('join1', 16, 11, 5),
  screen('spillway', 17, -6, 5),
  screen('hub2', 17, -8, 4),
  screen('hub5', -16, -13, 5),
  screen('elevator', 0, 9.5, 5.3, 0.93),
]

// Leave a clear sightline through the local crystals and socket towers.
export function screenAt(side: number, z: number) {
  return (
    gateways.some((p) => Math.abs(z - p.z) < 15) ||
    singles.some((p) => Math.sign(p.x) === side && Math.abs(z - p.z) < 15)
  )
}
