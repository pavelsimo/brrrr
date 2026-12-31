// One clock for the shell collider, suspension and feet, including negative
// flythrough ticks. Each beat ends with a planted pause on the opposite side.
export const beat = 144
export const flight = 62
export function bound(tick: number, offset: number) {
  const time = tick + offset
  const step = Math.floor(time / beat)
  const age = time - step * beat
  const side = step % 2 ? -1 : 1
  const u = Math.min(1, age / flight)
  // Short acceleration and braking at the ends, constant lateral speed in flight.
  const ramp = 0.1
  const edge = Math.min(u, 1 - u)
  const travel = (edge < ramp ? (edge * edge) / (2 * ramp) : edge - ramp / 2) / (1 - ramp)
  const x = side * (u < 0.5 ? 2 * travel - 1 : 1 - 2 * travel)
  const y = 4 * u * (1 - u) * 1.09
  return { x, y, age, u, side }
}
