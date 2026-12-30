import type { Surface } from './course.ts'

// Four parallel cables keep the load level through the entire arc.
export const boarding = 16.5
export const cable = 12
export const reach = 8
export const rise = Math.sqrt(cable ** 2 - reach ** 2)
export const swingTicks = 140
const amplitude = Math.asin(reach / cable)
export const maxSwingStep = (cable * amplitude * Math.PI) / swingTicks

export function swing(rest: Surface, age: number): Surface {
  const angle = -amplitude * Math.cos((age * Math.PI) / swingTicks)
  return {
    ...rest,
    z: rest.z + reach + cable * Math.sin(angle),
    y: rest.y + rise - cable * Math.cos(angle),
  }
}

export const canRelease = (travel: number) => travel >= 13
