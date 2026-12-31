import stops from './cluster-layout.json' with { type: 'json' }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

// The hub locations are shared with the Blender build. Flight uses world
// coordinates so crossing a cable or changing altitude never selects a route.
export const cities = stops.map(([x, north, y], i) => ({ x, y, z: -north, i, shop: false }))
// Keep the shops behind the highway during flybys and within docking range
// of a straight flight east from the adjacent city.
export const shops = cities
  .filter((c) => c.i % 4 === 0)
  .map((c) => ({ ...c, x: c.x + 11.65, z: c.z - 3.9, y: 5, shop: true }))
export const columnWidth = cities[1].x - cities[0].x
export const rowDepth = cities[0].z - cities[4].z
const docks = [...cities, ...shops]

// Grid directions are screen-relative in both city view and free flight.
export function neighbor(index: number, dx: number, dz: number) {
  const from = cities[index]
  return cities.find((c) => c.x === from.x + dx * columnWidth && c.z === from.z + dz * rowDepth)?.i
}

export class Flight {
  x: number
  y: number
  z: number
  vx = 0
  vz = 0
  height = 13
  yaw = 0
  blend = 0
  nearest = cities[0]
  distance = Infinity
  constructor(p: { x: number; y: number; z: number }) {
    this.x = p.x
    this.y = p.y
    this.z = p.z
    this.step(0, 0, 0, 0, false, false)
  }
  get index() {
    return this.nearest.i
  }
  get inRange() {
    // Each pad broadcasts vertically, so touch players never need to descend.
    return this.distance <= 5
  }
  step(dt: number, x: number, z: number, lift: number, boost: boolean, reduced: boolean) {
    const speed = (boost ? 36 : 17) / Math.max(1, Math.hypot(x, z))
    const turn = 1 - Math.exp(-11 * dt)
    this.vx += (x * speed - this.vx) * turn
    this.vz += (z * speed - this.vz) * turn
    // Take the short turn through north when crossing the heading seam.
    if (Math.hypot(this.vx, this.vz) > 0.1) {
      const delta = Math.atan2(this.vx, this.vz) - this.yaw
      this.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * turn
    }
    this.x = clamp(this.x + this.vx * dt, -14, cities.at(-1)!.x + 14)
    // Stay inside the service hall and clear the tall banks behind the docks.
    this.z = clamp(this.z + this.vz * dt, cities.at(-1)!.z - 12, 17)
    this.height = clamp(this.height + lift * dt * 12, 8, 26)
    const bank = this.z + 9
    const distanceToBank = Math.abs(bank - rowDepth * Math.round(bank / rowDepth))
    // Allow for the last follower trailing a boosted pilot by over five metres.
    const floor = 11 + 6 * clamp((15 - distanceToBank) / 8, 0, 1)
    this.y = Math.max(floor, this.y + (Math.max(floor, this.height) - this.y) * (1 - Math.exp(-7 * dt)))
    this.blend = reduced ? 1 : Math.min(1, this.blend + dt * 2)
    this.distance = Infinity
    for (const dock of docks) {
      const d = Math.hypot(dock.x - this.x, dock.z - this.z)
      if (d < this.distance) {
        this.distance = d
        this.nearest = dock
      }
    }
  }
}
