import { disc, type Point, type Surface } from './course.ts'

export const orbitRadius = 7.5
export const period = 384
export const discRadius = 5.2
export const orbitStep = (2 * Math.PI * orbitRadius) / period
export const starZ = (second: boolean) => (second ? 47 : 21)
export const drop = (second: boolean) => (second ? 3.4 : 1.6)
export const secondStar = (id: string) => id.startsWith('orbitB')
export const aligned = (s: Surface, hub: Point) => s.z - hub.z - starZ(secondStar(s.id)) >= 5.8

// The second carousel turns the other way. Its near disc arrives one
// running jump after the first reaches the far side, with matching x.
export function satellite(hub: Point, second: boolean, i: number, tick: number) {
  const phase = second ? period / 2 + 105 : 0
  const angle = 2 * Math.PI * ((tick - phase) / period + i / 3)
  return disc(
    (second ? 'orbitB' : 'orbitA') + i,
    hub.x + (second ? 1 : -1) * orbitRadius * Math.sin(angle),
    hub.z + starZ(second) - orbitRadius * Math.cos(angle),
    hub.y - drop(second),
    discRadius,
  )
}
