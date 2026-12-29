import { HZ } from './course.ts'

// Pickups share one slot. The forecast and the HUD use the simulation's durations.
export const pickups = {
  cache: { name: 'Warp Boost', ticks: Math.round(1.55 * HZ), hint: 'Speed up' },
  clone: { name: 'Warp Shield', ticks: 4 * HZ, hint: 'Block hits · Gather for gaps' },
  mega: { name: 'Thread Block', ticks: 4 * HZ, hint: 'Go giant · Double rings' },
  salvo: { name: 'Kernel Strike', ticks: 4 * HZ, hint: 'Auto-fire at bots' },
}
export type Pickup = keyof typeof pickups
