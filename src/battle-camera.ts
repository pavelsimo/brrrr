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
  touch = false,
) {
  const b = g.boss
  const { x, y, z } = b.center
  // Dolly with the player, keeping the global axes aligned to the controls.
  // Leave room for the formation at the lip and for a launched player above it.
  const rear = Math.max(0, p.z + z - 3)
  const mirage = g.level === 'ada'
  const wide = g.level === 'turing' || g.level === 'kepler' || g.level === 'blackwell'
  const machines = g.level === 'tesla' || g.level === 'maxwell' || g.level === 'rubin'
  const giant = mirage || machines || g.hopper || g.level === 'kepler' || g.level === 'pascal'
  const riptide = g.level === 'maxwell'
  const charger = riptide && b.act === 2 ? b.panic?.foes[0] : undefined
  // Riptide's crane can extend six units past the charge point.
  // Leave room for the turn as the pincers approach the near rim.
  const skirt = charger ? MathUtils.smoothstep(z - charger.p.z, 4, 13) : 0
  const high = machines || g.level === 'pascal' || wide
  const end = still ? 0 : b.collapse
  const finish = MathUtils.smoothstep(end, 0.02, 0.54) * (1 - MathUtils.smoothstep(end, 0.64, 1))
  const hit = b.contactAge
  const slam = g.hopper ? b.phase - b.slamTick : g.level === 'blackwell' ? b.age - b.lastBlast : -1
  const impulse = still
    ? 0
    : kick(hit) + 0.62 * kick(slam) + (b.defeated ? 1.15 * kick(hit - b.collapseTicks * 0.55) : 0)
  const weight = still ? 0 : MathUtils.smoothstep(Math.abs(p.x - x), 0, 9)
  const flank = MathUtils.smoothstep(Math.abs(p.x - x), 6, 16)
  const shift = (p.x - x) * (0.28 + weight * 0.16 + flank * 0.18)
  const duel = g.level === 'ampere' && !still ? 1 - MathUtils.smoothstep(rear, 0, 6) : 0
  const vault = g.level === 'pascal' && !still ? MathUtils.smoothstep(p.y - y, 0, 4.5) : 0
  // The moths are airborne even at rest. Tilt up as the player
  // approaches to keep a clean gap between the rings and their wings.
  const hunt = g.level === 'turing' ? 1 - MathUtils.smoothstep(rear, 0, 7) : 0
  const siege = g.level === 'blackwell'
  const lock =
    siege && !still && !b.defeated
      ? MathUtils.smoothstep(b.phase, 164, 213) * (1 - MathUtils.smoothstep(b.phase, 257, 300))
      : 0
  const dive = !still && g.hopper && !b.defeated
  // Drop to the pilot's shoulder as the flywheel comes off the floor.
  // Leave the center line clear so the player can read both bounces.
  const wind =
    !still && b.wheel
      ? MathUtils.smoothstep(b.wheel.age, 6, 73) * (1 - MathUtils.smoothstep(b.wheel.age, 194, 238))
      : 0
  const sweep =
    dive && b.hits === 1
      ? MathUtils.smoothstep(b.phase, 9, 52) * (1 - MathUtils.smoothstep(b.phase, 79, 121))
      : 0
  // Look across the charge to separate 07 from the sweeping fist.
  // A running reversal carries that angle into the upward recoil.
  const flip = dive ? 1 - MathUtils.smoothstep(b.age - b.reversal, 12, 72) : 0
  const shoulder = -sweep * 3.25 - flip * 2.45
  const highDive =
    dive && b.hits === 2 ? MathUtils.smoothstep(b.phase, 8, 41) * (1 - MathUtils.smoothstep(slam, -39, 1)) : 0
  // Show the side wall as the deck rises. Start the truck before the
  // stroke, then settle back on axis in time for the next wind-up.
  const press =
    !still && b.resting ? MathUtils.smoothstep(hit, 7, 86) * (1 - MathUtils.smoothstep(hit, 150, 216)) : 0
  const across = (b.damage % 2 ? -1 : 1) * (g.level === 'fermi' ? 5.3 : 3.25)
  const contact = still || hit < 0 ? 0 : 1 - MathUtils.smoothstep(hit, 0, 46)
  const close = Math.max(
    contact,
    dive ? MathUtils.smoothstep(slam, -25, 16) * (1 - MathUtils.smoothstep(slam, 30, 82)) : 0,
  )
  const push = close * (wide ? 0.45 : 1) + finish
  const height =
    (siege ? 17 : high ? 14 : 11.6) +
    rear * 0.49 +
    flank * 3 -
    finish * 1.65 -
    duel * 1.18 -
    vault * 1.23 -
    hunt * 1.9 -
    push * 0.91 -
    sweep * 1.65
  const reach =
    (siege ? 21 : wide ? 19 : 17.6) +
    rear * 1.09 +
    flank * 4.5 -
    1.35 * finish -
    duel * 1.52 -
    vault * 2.3 -
    hunt * 3.7 -
    push * (giant ? 0.94 : 2.68) +
    highDive * 1.9
  // Track the hammer's lateral stance, opening the frame before the
  // backswing. On the high dive bias the framing toward the landing.
  const pad =
    g.level === 'pascal' && b.act !== 2
      ? MathUtils.lerp(b.impact.x, b.piston.x, MathUtils.smoothstep(hit, 18, 70))
      : 0
  const spread = giant
    ? still
      ? 1
      : (machines ? 1.31 : 0.49) + 0.92 * press + 1.2 * close + 0.67 * highDive + 2.6 * sweep
    : 0
  // Open the frame for the solar blades without shifting the controls.
  const eclipse = mirage && b.act === 3 ? (still ? 1 : MathUtils.smoothstep(b.age - b.actAt, 0, 45)) : 0
  const position = new Vector3(
    x + shift + shoulder + 0.29 * pad - 3.75 * wind + press * across,
    y + height - 1.24 * flip - 3.7 * wind + press * 1.45,
    -z + 3.45 * eclipse + reach + spread - lock * 1.8 - wind * 2.45 + press * 1.3,
  )
  // Look down on the landing plane so that a short jump reads differently
  // from an overshoot. Keep both the pilot and a distant eye in the shot.
  // Ease out from the last impact, even on a hit that ends the fight.
  const stomp = g.hopper && b.act !== 2 && !b.wheel
  const planted =
    stomp && b.lastHit >= b.actAt && b.lastHit !== b.wheelHit && b.lastHit !== b.reversal
      ? 1 - MathUtils.smoothstep(hit, 0, 55)
      : 0
  const approach = stomp
    ? MathUtils.smoothstep(slam, -60, 12) * (1 - MathUtils.smoothstep(b.phase, 296, 324))
    : 0
  const overhead = still ? 0 : Math.max(approach, planted)
  const target = planted ? b.impact : b.slam
  const gap = Math.hypot(p.x - x - target.x, p.z + z + target.z)
  const midX = (p.x + x + target.x) / 2
  const midZ = (p.z - z - target.z) / 2
  if (overhead) {
    position.lerp(new Vector3(midX, y + 15.6 + gap * 0.53, midZ + 12.8 + gap * 0.42), overhead)
  } else if (still && g.hopper && b.act !== 2) {
    // Keep a single higher vantage point throughout reduced-motion play.
    position.y += 4.4
    position.z -= 1.6
  }
  // Follow the power into the visor, then give the player the full
  // arena back before targeting begins. The moths perch farther forward.
  const opening = b.charging && !still ? 1 - MathUtils.smoothstep(b.charge, 0.6, 0.94) : 0
  if (opening) {
    const advance = MathUtils.smoothstep(b.charge, 0, 0.62)
    position.lerp(new Vector3(x, y + 7 - 1.65 * advance, -z + 24 - 4.5 * advance), opening)
  }
  // Back up and aim higher to clear the cue above the guardian's face
  // while keeping the rear core above the controls.
  const overview =
    b.act === 2
      ? still
        ? 1
        : MathUtils.smoothstep(b.age - b.actAt, 0, 40) *
          (b.switching ? 1 - MathUtils.smoothstep(hit, 36, 110) : 1)
      : 0
  if (overview)
    position.lerp(
      new Vector3(
        x + shift * 0.78,
        y + 14.9 + rear * 0.32 + 2.4 * skirt,
        -z + (giant ? 27.5 : 26.5) + rear * 0.66 + 7 * skirt,
      ),
      overview,
    )
  const portrait = MathUtils.smoothstep(1 - camera.aspect, 0, 0.4)
  if (portrait) {
    // A close follow can cross the guardian when the runner reaches the
    // far rim. Frame the space between them, leaving both in front.
    position.x = MathUtils.lerp(position.x, p.x, portrait * 0.55)
    position.z = MathUtils.lerp(position.z, Math.max(-z + 17.4, p.z + 14.5), portrait * 0.67)
    position.y = MathUtils.lerp(position.y, y + 13, portrait * 0.8)
    // Show both tips of Riptide’s open pincers on tall phones. Let the
    // snap take us back into the normal combat frame as the reveal ends.
    if (riptide && b.charging) {
      const room = MathUtils.clamp(18.5 / camera.aspect - 26, 0, 15)
      position.z += room * (still ? 1 : 1 - MathUtils.smoothstep(b.charge, 0.79, 1))
    }
  }
  camera.position.lerp(position, snap || still ? 1 : 1 - Math.exp(-dt * 10))
  // Aim from the actual camera, including on the approach. Even a player
  // retreating at full speed must stay above the command at the bottom.
  // The prompt covers the top sixth of the view. Pan up with the
  // recoil, keeping the feet limit below as the final constraint.
  const reaction = still
    ? 0
    : MathUtils.smoothstep(hit, -b.replyTicks, 14) * (1 - MathUtils.smoothstep(hit, 48, 105))
  const room =
    (mirage ? 2.93 : machines ? 3.46 : giant ? 2.93 : siege ? 2.05 : 0.55) + reaction * 1.14 + press * 0.56
  const aim = new Vector3(
    x + shift * (0.6 + 0.28 * flank) + 0.36 * pad,
    y +
      3.32 +
      room +
      eclipse * 0.74 +
      finish * 0.8 -
      duel * 0.05 +
      vault * 2.28 +
      hunt * 0.54 +
      highDive * 1.47 +
      flip * 0.6 -
      close * (g.level === 'pascal' || g.level === 'ampere' ? -0.5 : 0.4),
    -z + (siege ? 3.2 : 1.4) + rear * 0.35,
  )
  if (overhead) aim.lerp(new Vector3(midX, y + 2.45, midZ), overhead)
  if (opening) aim.lerp(new Vector3(x, y + 1.65, -z - 1), opening)
  if (overview) {
    // Follow the shoulder down as Riptide drops into the ring. At
    // the near edge bias the view toward the tail through the pivot.
    const arrival = riptide ? 2.36 * (1 - MathUtils.smoothstep(b.age - b.actAt, 40, 82)) : 0
    aim.lerp(
      new Vector3(
        x + shift * 0.35,
        y + (giant ? 6 : 5.7) + arrival - 3.23 * skirt,
        -z + 5.2 + rear * 0.2 + 1.93 * skirt,
      ),
      overview,
    )
  }
  if (portrait) aim.x = MathUtils.lerp(aim.x, p.x, portrait * 0.38)
  camera.lookAt(aim)
  camera.rotation.order = 'YXZ'
  // Keep the pilot between the two thumb controls when flanking a boss.
  if ((portrait || (touch && camera.aspect > 1)) && !opening) {
    const bearing = Math.atan2(camera.position.x - p.x, camera.position.z - p.z)
    const limit = Math.atan(
      (portrait ? 0.69 : 0.3) * camera.aspect * Math.tan(MathUtils.degToRad(camera.fov / 2)),
    )
    camera.rotation.y = MathUtils.clamp(camera.rotation.y, bearing - limit, bearing + limit)
  }
  const feet = Math.atan2(camera.position.y - y, camera.position.z - p.z)
  const safe = Math.atan(0.59 * Math.tan(MathUtils.degToRad(camera.fov / 2)))
  camera.rotation.x = Math.min(camera.rotation.x, safe - feet)
  if (overview && !portrait) {
    // Tilt up until the nearest core reaches its lower safe margin.
    const rearCore = Math.atan2(camera.position.y - y, camera.position.z + z - 10)
    const margin = Math.atan(0.62 * Math.tan(MathUtils.degToRad(camera.fov / 2)))
    // The core margin takes effect with the overview. Applying the full
    // correction on its first tick can crop the entire guardian mid-pose.
    camera.rotation.x = MathUtils.lerp(
      camera.rotation.x,
      Math.min(camera.rotation.x, margin - rearCore),
      overview * overview,
    )
  }
  camera.rotation.x -= impulse * 0.015
  camera.rotation.z = impulse * 0.017 * (b.impact.x < 0 ? -1 : 1)
  if (mirage && opening && !portrait) {
    // The lens starts at runway height. Hand back the entire playfield
    // before input resumes, even when skipping the shot.
    const blend = 1 - MathUtils.smoothstep(b.charge, 0.51, 0.94)
    camera.position.lerp(new Vector3(x, y + 1.9, -z + 13 + 4 * b.charge), blend)
    camera.rotation.x = MathUtils.lerp(camera.rotation.x, 0.092, blend)
    camera.rotation.y *= 1 - blend
  }
}
