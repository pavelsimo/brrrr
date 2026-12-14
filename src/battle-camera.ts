import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import { reductionTicks } from './boss.ts'
import type { Game } from './sim.ts'

// A short, damped impulse on the frame of contact. The return shot takes
// a quarter second to cross Arc Flash's arena.
export function contactAge(g: Game) {
  return g.boss.age - g.boss.lastHit - (g.level === 'volta' ? 30 : 0)
}
function kick(age: number) {
  return age < 0 || age > 44 ? 0 : Math.sin(age * 0.21) * (1 - age / 44) ** 3
}

export function battleCamera(
  camera: PerspectiveCamera,
  p: Vector3,
  g: Game,
  snap: boolean,
  still: boolean,
  dt: number,
) {
  const b = g.boss
  const { x, y, z } = b.center
  // Dolly with the player, keeping the global axes aligned to the controls.
  // Leave room for the formation at the lip and for a launched player above it.
  const rear = Math.max(0, p.z + z - 3)
  const wide = g.level === 'turing' || g.level === 'kepler' || g.level === 'blackwell'
  const high = g.level === 'pascal' || wide
  const end = b.defeated && !still ? (b.age - b.lastHit) / reductionTicks : 0
  const finish = MathUtils.smoothstep(end, 0.02, 0.54) * (1 - MathUtils.smoothstep(end, 0.64, 1))
  const hit = contactAge(g)
  const slam = g.level === 'hopper' ? b.phase - 105 : g.level === 'blackwell' ? b.age - b.lastBlast : -1
  const impulse = still
    ? 0
    : kick(hit) + 0.62 * kick(slam) + (b.defeated ? 1.15 * kick(end * reductionTicks - 61) : 0)
  const weight = still ? 0 : MathUtils.smoothstep(Math.abs(p.x - x), 0, 9)
  const shift = (p.x - x) * (0.28 + weight * 0.16)
  const height = (high ? 14 : 11.6) + rear * 0.49 - finish * 1.65
  const reach = (wide ? 19 : 17.6) + rear * 1.09 - 1.35 * finish
  const position = new Vector3(x + shift, y + height, -z + reach)
  camera.position.lerp(position, snap || still ? 1 : 1 - Math.exp(-dt * 10))
  // Aim from the actual camera, including on the approach. Even a player
  // retreating at full speed must stay above the command at the bottom.
  const aim = new Vector3(x + shift * 0.6, y + 3.32 + finish * 0.8, -z + 1.4 + rear * 0.35)
  camera.lookAt(aim)
  camera.rotation.order = 'YXZ'
  const feet = Math.atan2(camera.position.y - y, camera.position.z - p.z)
  const safe = Math.atan(0.59 * Math.tan(MathUtils.degToRad(camera.fov / 2)))
  camera.rotation.x = Math.min(camera.rotation.x, safe - feet) - impulse * 0.015
  camera.rotation.z = impulse * 0.017 * (b.impact.x < 0 ? -1 : 1)
}
