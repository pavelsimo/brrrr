// Course space. The outer two units carry the rim lights and machinery.
export const arenaRadius = 16
export const deckRadius = arenaRadius + 2
export const liftHeight = 20
export const liftTicks = 180

export function liftTravel(age: number) {
  // Leave time for the clamps to engage and for the deck to settle.
  const u = Math.max(0, Math.min(1, (age - 12) / (liftTicks - 30)))
  return u * u * (3 - 2 * u)
}

export function arenaPoint(x: number, z: number, inset = 0) {
  const r = arenaRadius - inset
  const scale = r / Math.max(r, Math.hypot(x, z))
  return { x: x * scale, z: Math.min(5, z * scale) }
}
