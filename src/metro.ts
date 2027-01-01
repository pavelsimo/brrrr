import { HZ, type Rail } from './course.ts'
import type { Game } from './sim.ts'

export const carPitch = 6.96
const speed = 24
// Travel from inside one covered bore until the last cab is inside the other.
const run = 22 + 2 * carPitch + 14

// Heights are car centres. The running beam is 3 m above the windows.
// Keep the lower line below the rotors on dives, and carry the return
// service past the crest, where the chase camera can see it broadside.
type Line = {
  stops: string[]
  z: number
  y: number
  direction: number
  delay: number
  angle: number
  scale: number
}

function metroLines(rails: Rail[]) {
  const lines: Line[] = []
  for (const { from, to, path } of rails) {
    const start = path[0]
    const end = path.at(-1)!
    function line(
      z: number,
      y: number,
      direction: number,
      { delay = 0, angle = 0.36, scale = 1, stops = [from.id] } = {},
    ) {
      lines.push({ stops, z, y, direction, delay, angle: -direction * angle, scale })
    }
    switch (from.id) {
      case 'runway':
        line(end.z + 4, to.y + 10, -1, { angle: 0.22 })
        line(end.z + 30, to.y + 10.9, 1, { delay: 2.19, angle: 0.44, scale: 1.12, stops: ['runway', 'spur'] })
        break
      case 'launch':
        // Shorter span before the Overclock wall rises beyond dispatch.
        line(end.z + 2, to.y + 10.5, 1, { angle: 0.21 })
        line(end.z + 19, to.y + 12.5, -1, { delay: 1.75, angle: 0.1 })
        break
      case 'ridge':
      case 'join0':
        line(start.z + 15, from.y - 20, from.id === 'ridge' ? 1 : -1, { angle: 0 })
        // The tall landing camera at join1 needs the space above the deck.
        if (from.id === 'ridge') line(end.z + 22, to.y + 11.5, -1, { delay: 1.53 })
        break
      case 'railIn1':
        line(end.z + 8, to.y + 12, 1, { angle: 0.28, stops: ['railIn1', 'railIn-1'] })
        break
      case 'skyLocal':
        line(start.z + 38, to.y + 8.5, -1, { delay: 0.22, angle: 0.49, scale: 1.15 })
        line(end.z + 6, to.y + 9.6, 1, { delay: 2.35, angle: 0.52, scale: 1.15 })
        break
      case 'returnLine':
        // Between the underground branch and the playable train roofs.
        line(start.z + 28, from.y + 15.5, 1, { angle: 0.14 })
        break
    }
  }
  return lines
}

// Audio and graphics follow the same race clock. A boost changes the
// rider's arrival time, never the train's speed. Finish a pass after a jump.
export class MetroTraffic {
  readonly lines
  private lastTick = -1
  private game?: Game
  private link?: Rail
  constructor(rails: Rail[]) {
    this.lines = metroLines(rails).map((line) => ({ ...line, start: Infinity, x: 0, active: false }))
  }

  update(g: Game, reduced: boolean) {
    const reset = reduced || g.tick < this.lastTick || !g.tick || this.game !== g
    const departure = !reduced && g.tick && (reset || g.link !== this.link) && g.link?.from.id
    for (const line of this.lines) {
      if (reset) line.start = Infinity
      if (departure && line.stops.includes(departure)) {
        // Jumping onto the spur can join a departure already in progress.
        if (line.start === Infinity || g.tick - line.start > ((2 * run) / speed) * HZ)
          line.start = g.tick + (departure === 'spur' ? 0 : line.delay) * HZ
      }
      const travel = ((g.tick - line.start) / HZ) * speed - run
      line.active = Math.abs(travel) < run
      if (line.active) line.x = travel * line.direction
    }
    this.game = g
    this.lastTick = g.tick
    this.link = reduced ? undefined : g.link
  }
}
