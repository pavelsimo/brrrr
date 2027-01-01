// Service bays are measured along the track, in the same coordinates as
// the moving decks. Reserve the full length of a pump or the flight deck
// before adding fins, board components and crossbeams beside it.
export const waterHeight = -5.5
export const ship = { x: 22.8, z: 303, yaw: -0.109 }
type Pump = [x: number, height: number, z: number, yaw: number]
export const pumps: Pump[] = [
  [23.8, -1.3, 31, -1.27],
  [-25.8, -1.1, 39, 1.26],
  [24.4, 1.05, 83, -1.4],
  [-26.7, 0.62, 90, 1.36],
  [-25.6, 3, 308, 1.41],
  [26.75, 4.6, 343, -1.4],
  [-24.9, 5.3, 351, 1.46],
  // Stagger the return lines beside the freight rail and its bypass.
  [25.2, 4.9, 424, -1.39],
  [-24.3, 5.4, 480, 1.24],
  [26.9, 5.6, 538, -1.34],
  [-25.5, 5.9, 590, 1.4],
  [24.4, 6, 660, -1.38],
  [-26.6, 2.4, 777, 1.31],
  [25.3, 2.18, 798, -1.44],
  [28.5, 4.51, 853, -1.37],
  [-24.6, 5.95, 913, 1.31],
  [24.8, 5.45, 1003, -1.5],
  [-24.5, 6.1, 1079, 1.4],
]
export function coolerAt(side: number, z: number, margin = 0) {
  if (side > 0 && Math.abs(z - ship.z) < 25 + margin) return true
  return pumps.some(([x, , at]) => side * x > 0 && Math.abs(z - at) < 15 + margin)
}

// Course-space bounds of the two open channels. The bulkhead closes
// each one before the boss lift, leaving the arena and exit over air.
export const channels = {
  ampere: { y: -6, width: 68, start: -20, setback: 20 },
  maxwell: { y: waterHeight, width: 112, start: -24, setback: 22 },
}

export function channelAt(level: string, arenaZ: number, x: number, z: number) {
  if (level !== 'ampere' && level !== 'maxwell') return
  const channel = channels[level]
  if (Math.abs(x) <= channel.width / 2 && z >= channel.start && z <= arenaZ - channel.setback) return channel
}
