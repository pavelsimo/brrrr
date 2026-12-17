import { HZ } from './course.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'
import type { Student } from './student.ts'

export type Dock = { id: string; surface: string; name: string }
function pair(base: number): Dock[] {
  return [
    { id: String(base + 1), surface: 'west', name: 'West' },
    { id: String(base + 2), surface: 'east', name: 'East' },
  ]
}
export const hopperRoutes = { rail: 'PCIe Rail', pads: 'HBM Stack', bypass: 'L2 Bypass' }
export const docks: Record<Level, Dock[]> = {
  tesla: pair(90),
  fermi: pair(100),
  ada: pair(110),
  kepler: pair(40),
  maxwell: pair(50),
  pascal: pair(60),
  turing: pair(70),
  rubin: pair(80),
  hopper: [
    { id: '02', surface: '02', name: hopperRoutes.rail },
    { id: '06', surface: '06', name: hopperRoutes.pads },
    { id: '04', surface: '04', name: hopperRoutes.bypass },
  ],
  volta: [
    { id: '11', surface: 'pin1', name: 'Pins' },
    { id: '12', surface: 'west', name: 'Gardens' },
  ],
  ampere: [
    { id: '21', surface: 'west', name: 'West' },
    { id: '22', surface: 'east', name: 'East' },
  ],
  blackwell: [
    { id: '31', surface: 'left', name: 'Left' },
    { id: '32', surface: 'right', name: 'Right' },
    { id: '33', surface: 'center', name: 'Core' },
  ],
}
export const recharge = HZ * 1.5
export type Delivery = { lanes: number; ticks: number; sm: string; delay: number }
export type GridRun = { blocks: Delivery[]; ticks: number; lanes: number }
export const betterGrid = (r: GridRun, best?: GridRun) =>
  !best || r.ticks < best.ticks || (r.ticks === best.ticks && r.lanes > best.lanes)
export function readGrid(raw: string | null): GridRun | undefined {
  try {
    const v = JSON.parse(raw ?? 'null')
    if (!Array.isArray(v?.blocks) || ![2, 3].includes(v.blocks.length)) return
    if (
      !v.blocks.every(
        (b: Delivery) =>
          b &&
          typeof b.sm === 'string' &&
          Number.isSafeInteger(b.lanes) &&
          b.lanes >= 1 &&
          b.lanes <= 32 &&
          Number.isSafeInteger(b.ticks) &&
          b.ticks > 0 &&
          Number.isSafeInteger(b.delay) &&
          b.delay >= 0 &&
          b.delay <= recharge,
      )
    )
      return
    return combine(v.blocks)
  } catch {
    return
  }
}
function combine(blocks: Delivery[]): GridRun {
  return {
    blocks,
    ticks: Math.max(...blocks.map((b) => b.ticks + b.delay)),
    lanes: blocks.reduce((n, b) => n + b.lanes, 0),
  }
}
// The SM transfers a block's output independently of its leader's motion.
// The second transfer through a busy launcher has less power. Keep that
// latency out of the input clock so old lessons and solo times remain fair.
export class Grid {
  player: Game
  partner: Student
  reserve?: Student
  constructor(player: Game, partner: Student, reserve?: Student) {
    this.player = player
    this.partner = partner
    this.reserve = reserve
  }
  follow() {
    this.partner.follow(this.player)
    this.reserve?.follow(this.player)
    if (this.partner.racing) this.dispatch()
  }
  dispatch() {
    // In the finale 08 and 09 always run different routes, so at most one
    // of their transfers can contend with the player's.
    this.check(this.partner.game)
    if (this.reserve) this.check(this.reserve.game)
  }
  private check(b: Game) {
    const a = this.player
    if (!a.dock || a.dock !== b.dock) return
    const late = a.dockedAt > b.dockedAt ? a : b
    const penalty = Math.max(0, recharge - Math.abs(a.dockedAt - b.dockedAt))
    if (penalty && !late.delay) {
      late.delay = penalty
      this.player.emit('busy', penalty)
    }
  }
  resolve(): GridRun | undefined {
    const a = this.player
    if (!a.finished || !this.partner.racing) return
    const teams = [a]
    // Fast-forward trailing students in their own physics without holding up 07.
    for (const runner of [this.partner, this.reserve]) {
      if (!runner) continue
      while (!runner.game.finished && !runner.out) runner.step()
      if (!runner.game.finished) return
      teams.push(runner.game)
    }
    this.dispatch()
    return combine(teams.map((g) => ({ sm: g.dock, lanes: g.lanes, ticks: g.tick, delay: g.delay })))
  }
}
