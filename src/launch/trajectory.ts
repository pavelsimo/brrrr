import { MathUtils, Vector3 } from 'three'

const { clamp, smoothstep } = MathUtils
export const takeoff = 0.79
export const flight = 1.53
export const duration = 3.08
export const cut = takeoff + 0.055
export const launch = new Vector3(-5.4, 0.85, 12.4)

// 07, three wingmates, then 08. Offsets are relative to the actual spawn,
// so a high runway and Hopper's offset starter use the same local arc.
export const crew = [
  { wait: 0, loft: 6.18, flare: 0, x: 0, z: 0, color: 0xff8826 },
  { wait: 0.084, loft: 3.94, flare: 1.62, x: 1.42, z: 0.68, color: 0xffc337 },
  { wait: 0.157, loft: 3.55, flare: -1.32, x: -1.34, z: -0.07, color: 0xffc337 },
  { wait: 0.24, loft: 4.91, flare: 3.55, x: 2.24, z: 1.36, color: 0xffc337 },
  { wait: 0.115, loft: 6.47, flare: -1.48, x: -2.29, z: -0.28, color: 0x28e6ff },
]

export function path(out: Vector3, index: number, time: number, landing: Vector3) {
  const part = crew[index]
  const u = clamp((time - takeoff - part.wait) / flight, 0, 1)
  const lift = index === 4 ? 0.25 : index === 0 ? 0 : 0.62
  out.copy(launch)
  out.x += part.x
  out.z += part.z
  out.y += lift
  out.lerp(landing, u)
  const rise = 4 * u * (1 - u)
  out.y += part.loft * rise
  out.x += part.flare * rise * rise
  return out
}

export function pose(index: number, time: number) {
  const age = time - takeoff - crew[index].wait
  const u = clamp(age / flight, 0, 1)
  const impact = age - flight
  const tuck = smoothstep(age, -0.37, -0.08) * (1 - smoothstep(age, -0.08, 0.04))
  const compression = smoothstep(impact, -0.03, 0.034) * (1 - smoothstep(impact, 0.034, 0.13))
  const bounce = Math.max(0, Math.sin(Math.PI * clamp(impact / 0.295, 0, 1))) * (index === 0 ? 0.34 : 0.24)
  const stretch =
    0.16 * smoothstep(age, -0.06, 0.02) * (1 - smoothstep(age, 0.02, 0.22)) - 0.19 * tuck - 0.26 * compression
  const tilt =
    Math.atan((1 - 2 * u) * 1.8) * 0.64 * smoothstep(age, -0.15, 0.06) * (1 - smoothstep(u, 0.81, 1))
  const facing = 1 - smoothstep(u, 0.61, 0.97)
  const roll =
    index === 0
      ? -2 * Math.PI * smoothstep(u, 0.26, 0.74)
      : Math.sin(index * 11 + u * 5) * 0.51 * Math.sin(u * Math.PI)
  return { u, age, impact, stretch, bounce, tilt, roll, facing }
}
