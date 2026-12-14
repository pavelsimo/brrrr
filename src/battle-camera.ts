import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import type { Game } from './sim.ts'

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
  const end = still ? 0 : b.collapse
  const finish = MathUtils.smoothstep(end, 0.02, 0.54) * (1 - MathUtils.smoothstep(end, 0.64, 1))
  const hit = b.contactAge
  const slam = g.level === 'hopper' ? b.phase - 105 : g.level === 'blackwell' ? b.age - b.lastBlast : -1
  const impulse = still
    ? 0
    : kick(hit) + 0.62 * kick(slam) + (b.defeated ? 1.15 * kick(hit - b.collapseTicks * 0.55) : 0)
  const weight = still ? 0 : MathUtils.smoothstep(Math.abs(p.x - x), 0, 9)
  const shift = (p.x - x) * (0.28 + weight * 0.16)
  const duel = g.level === 'ampere' && !still ? 1 - MathUtils.smoothstep(rear, 0, 6) : 0
  const vault = g.level === 'pascal' && !still ? MathUtils.smoothstep(p.y - y, 0, 4.5) : 0
  // The moths are airborne even at rest. Tilt up as the player
  // approaches to keep a clean gap between the rings and their wings.
  const hunt = g.level === 'turing' ? 1 - MathUtils.smoothstep(rear, 0, 7) : 0
  const siege = g.level === 'blackwell'
  const height =
    (siege ? 17 : high ? 14 : 11.6) + rear * 0.49 - finish * 1.65 - duel * 2.45 - vault * 2.3 - hunt * 1.9
  const reach =
    (siege ? 20 : wide ? 19 : 17.6) + rear * 1.09 - 1.35 * finish - duel * 2.65 - vault * 3.2 - hunt * 3.7
  const position = new Vector3(x + shift, y + height, -z + reach)
  camera.position.lerp(position, snap || still ? 1 : 1 - Math.exp(-dt * 10))
  // Aim from the actual camera, including on the approach. Even a player
  // retreating at full speed must stay above the command at the bottom.
  const aim = new Vector3(
    x + shift * 0.6,
    y + 3.32 + finish * 0.8 - duel * 0.42 + vault * 0.85 + hunt * 0.54,
    -z + (siege ? 3.2 : 1.4) + rear * 0.35,
  )
  camera.lookAt(aim)
  camera.rotation.order = 'YXZ'
  const feet = Math.atan2(camera.position.y - y, camera.position.z - p.z)
  const safe = Math.atan(0.59 * Math.tan(MathUtils.degToRad(camera.fov / 2)))
  camera.rotation.x = Math.min(camera.rotation.x, safe - feet) - impulse * 0.015
  camera.rotation.z = impulse * 0.017 * (b.impact.x < 0 ? -1 : 1)
}
