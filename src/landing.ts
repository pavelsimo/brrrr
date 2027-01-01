import { spanAt } from './contours.ts'
import { HZ, gravity, jump, liftY, on, roofs, speed, tileSpeed, type Point, type Surface } from './course.ts'
import { orbitStep } from './orbit.ts'
import { maxSwingStep } from './crane.ts'
import type { Drive } from './track.ts'

const dt = 1 / HZ
// Seconds a full jump stays up before coming down on a deck this much higher.
export const jumpTime = (rise = 0) =>
  jump / gravity + Math.sqrt((2 * Math.max(0, jump ** 2 / (2 * gravity) - rise)) / (1.24 * gravity))
export const shuffleTicks = 14
// The bottom of 07's shell sits above the hovering nozzle. Let the nozzle
// clear the rim on a close approach while the shell is still above it.
const landingDepth = 0.4
export const approach = (a: number, b: number, d: number) =>
  a + Math.sign(b - a) * Math.min(d, Math.abs(b - a))

export function fold(tight: number, gathering: boolean) {
  // Snappier gather/spread response (~0.15s) for crisp hold-to-gather feel.
  return approach(tight, gathering ? 1 : 0, dt * 6.8)
}

export function runningSpeed(effect: Drive | null, brake: number, flow = 0, popBoost = 0) {
  const base = speed + flow * 4.2 + popBoost * 4.6
  const pace = effect === 'cache' ? Math.max(20, base + 3.5) : base
  return Math.max(5.5, pace - 5.8 * brake)
}

export function steer(v: Point, dir: { x: number; z: number }, target: number, groundAccel = 0) {
  const accel = (groundAccel || (dir.x || dir.z ? 42 : 44)) * dt
  v.x = approach(v.x, dir.x * target, accel)
  v.z = approach(v.z, dir.z * target, accel)
}

// Both the pilot and the held-input preview integrate one fixed tick at a time.
export function move(
  p: Point,
  v: Point,
  before: Point,
  tick: number,
  shuffle: { tick: number; dx: number } | undefined,
  hopper: boolean,
  grounded: boolean,
) {
  p.x += v.x * dt
  // Move through each intermediate point so walls, pickups and moving
  // platforms still participate. Preserve vertical and forward momentum.
  if (shuffle) {
    const age = tick - shuffle.tick
    if (age < shuffleTicks) {
      const ease = (n: number) => 1 - (1 - n / shuffleTicks) ** 2
      p.x += shuffle.dx * (ease(age + 1) - ease(age))
    }
  }
  p.z += v.z * dt
  // Snappier fall gravity (1.24x) removes floatiness while preserving crisp landing feel.
  const fallMult = !grounded && v.y < 0 ? 1.24 : 1
  v.y -= gravity * fallMult * dt
  p.y += v.y * dt
  if (
    hopper &&
    v.y > 0 &&
    before.y <= -2.55 &&
    p.y > -2.55 &&
    Math.abs(p.x) < 6.25 &&
    p.z >= 11 &&
    p.z <= 21
  ) {
    p.y = -2.55
    v.y = 0
  }
  const canCatchLip = !grounded && v.y <= 0
  if (hopper)
    for (const s of roofs) {
      if (canCatchLip && p.y >= s.y - landingDepth) continue
      if (p.y >= s.y - 0.02 || !on(p, s, 0.28) || on(before, s, 0.27)) continue
      if (Math.abs(before.x - s.x) >= s.w! / 2 + 0.27) {
        p.x = before.x
        v.x = 0
      } else {
        p.z = before.z
        v.z = 0
      }
    }
}

export function contact(
  p: Point,
  v: Point,
  before: Point,
  tops: Surface[],
  lifts: Surface[],
  old: Surface[],
  lift: number,
  grounded: boolean,
  pascal: boolean,
) {
  let hit: Surface | undefined
  // Only suspended architecture has an underside. Ordinary step lips,
  // piston tops and growing flowers stay landable from the side. Resolve
  // the approaching shell against the old and new roof in both forecasts
  // and play, including rising through a moving train from a spring.
  if (!grounded && v.y > 0) {
    for (const s of tops) {
      if (!s.overpass || s.y < before.y || s.y > p.y + 3 || !on(p, s, 0.1)) continue
      const index = lifts.indexOf(s)
      const prev = index >= 0 ? old[index] : s
      if (before.y >= prev.y - 0.01 || !on(before, prev, 0.1)) continue
      p.y = Math.max(before.y, s.y - 3)
      v.y = 0
      break
    }
  }
  // A contact lies between the two positions, plus the rim margin and
  // at most one tick of deck travel. Reject distant decks before
  // looking up their previous pose or interpolating a crossing.
  const span = Math.abs(p.z - before.z) + 0.28 + (pascal ? maxSwingStep : Math.max(orbitStep, tileSpeed * dt))
  for (let s of tops) {
    if (s.tileLift) {
      if (grounded) continue
      s = { ...s, y: liftY(s, p.z) }
    }
    if (p.y > s.y || (hit && hit.y >= s.y)) continue
    if (Math.abs(s.z - p.z) > span + (s.d ? s.d / 2 : s.r)) continue
    const index = lifts.indexOf(s)
    const prev = index >= 0 ? old[index] : s
    // The current lift already carried us before we saved "before".
    const startGap = before.y - (index === lift ? s.y : prev.y)
    const fall = startGap - (p.y - s.y)
    // A rising piston can overtake our feet before the jump peaks.
    if (fall <= 0) continue
    const crossed = startGap >= -0.001
    const nearLip = !grounded && (crossed || v.y <= 0) && p.y >= s.y - landingDepth
    if (!crossed && !nearLip) continue
    if (s.w !== prev.w || s.d !== prev.d) {
      // Check the final rim with the marker's footprint. An expanding pad
      // can reach a falling rider even when they aren't steering.
      if (on(p, s) && (crossed || !on(before, prev))) hit = s
      continue
    }
    const t = Math.max(0, startGap / fall)
    const q = { x: before.x + (p.x - before.x) * t, z: before.z + (p.z - before.z) * t, y: s.y }
    if (s.id.startsWith('tile')) q.z += tileSpeed * dt * (1 - t)
    if (index !== -1 && index !== lift) {
      q.x += (s.x - prev.x) * (1 - t)
      q.z += (s.z - prev.z) * (1 - t)
    }
    if (on(q, s) ? crossed : nearLip && on(p, s)) hit = s
  }
  if (grounded)
    for (let s of tops) {
      if (s.tileLift) {
        if (Math.abs(p.z - s.z) > s.d! / 2) continue
        s = { ...s, y: liftY(s, p.z) }
      }
      // A deployed staircase carries the crew in either direction. Only
      // its own plates have this larger step allowance.
      const rise = s.y - before.y
      if (rise > 0.3 || rise < -0.02) {
        if (Math.abs(rise) > (s.tileLift ? 0.3 : (s.tileStep ?? 0) + 0.001)) continue
      }
      if (hit && s.y <= hit.y) continue
      if (on(p, s, 0.08)) hit = s
    }
  // An unaligned die has a steel riser. Keep feet on the recessed
  // plate until the next edge meets it, or let a jump clear the riser.
  if (grounded && lift >= 0 && lifts[lift].id.startsWith('stamp')) {
    const here = lifts[lift]
    const lip = here.z + here.d! / 2
    if (p.z > lip - 0.08 && (!hit || hit === here)) {
      const ledge = tops.find(
        (s) => s.w && Math.abs(s.z - s.d! / 2 - lip) < 0.01 && s.y > here.y + 0.3 && on(p, s, 0.08),
      )
      if (ledge) {
        p.z = lip - 0.08
        v.z = 0
        hit = here
      }
    }
  }
  // Pascal's tall decks have solid sides. Resolve the top first so a
  // legitimate landing at the lip still wins over a side collision.
  if (!hit && pascal) {
    // Keep the wall inside the landing margin so pressing against it
    // doesn't count as arriving at the lip again every tick.
    const wall = 0.12
    for (const s of tops) {
      if (
        s.id === 'dome' ||
        (s.overpass && p.y < s.y - 3) ||
        p.y >= s.y ||
        !on(p, s, wall) ||
        on(before, s, wall)
      )
        continue
      if (on({ ...p, x: before.x }, s, wall)) {
        p.z = before.z
        v.z = 0
      } else {
        p.x = before.x
        v.x = 0
      }
    }
  }
  return hit
}

// On a miss, mark the closest rim along the descent. Include the same
// catch depth as contact so a short approach points to the reachable lip.
export class NearestRim {
  point?: Point
  private best = Infinity

  visit(p: Point, s: Surface) {
    if (p.y > s.y) return
    const dy = Math.max(0, s.y - p.y - landingDepth)
    if (dy * dy >= this.best) return
    if (s.contour) s = { ...s, ...spanAt(s, p.z) }
    const dx = p.x - s.x,
      dz = p.z - s.z
    let x = p.x,
      z = p.z
    if (s.w && s.d) {
      // Once the pilot has dropped below the lip, the projected path may
      // run underneath a platform. Keep the warning on its nearest edge.
      const overX = Math.abs(dx) - s.w / 2,
        overZ = Math.abs(dz) - s.d / 2
      if (overX > 0 || overX >= overZ) x = s.x + ((dx < 0 ? -1 : 1) * s.w) / 2
      if (overZ > 0 || overZ > overX) z = s.z + ((dz < 0 ? -1 : 1) * s.d) / 2
    } else {
      const length = Math.hypot(dx, dz)
      x = s.x + (length ? dx / length : 1) * s.r
      z = s.z + (length ? dz / length : 0) * s.r
    }
    const d = (x - p.x) ** 2 + (z - p.z) ** 2 + dy ** 2
    if (d >= this.best) return
    this.best = d
    this.point = { x, y: s.y, z }
  }
}
