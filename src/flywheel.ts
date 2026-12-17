import type { Point } from './course.ts'

// Allow a reaction to the amber wheel without changing other attacks.
export const wheelParryTicks = 48

const blend = (v: number) => v * v * (3 - 2 * v)
const mix = (a: number, b: number, u: number) => a + (b - a) * u

// After an unanswered dive Deadlock winds up, commits to a line, then
// skips the wheel off the deck twice. All positions are dome-relative.
export class Flywheel {
  age = 0
  x = 4
  y = 3.5
  z = 7.6
  aimX = 0
  aimZ = 0
  returned = false
  spent = false
  imminent = false
  private sample = { x: 0, y: 0, z: 0 }
  private start?: Point
  private reflectedAt = -1

  reflect() {
    this.returned = true
    this.reflectedAt = this.age
    this.start = { x: this.x, y: this.y, z: this.z }
  }

  get arrived() {
    return this.returned && this.age - this.reflectedAt >= 42
  }

  update(x: number, y: number, z: number) {
    this.imminent = false
    const t = ++this.age
    if (this.start) {
      const u = (t - this.reflectedAt) / 42
      this.x = mix(this.start.x, 0, u)
      this.z = mix(this.start.z, 6, u)
      this.y = mix(this.start.y, 4.2, u) + 1.83 * 4 * u * (1 - u)
      return
    }
    if (t <= 74) {
      this.aimX = x
      this.aimZ = z
    }
    if (t < 36) return
    if (t <= 70) {
      const u = blend((t - 36) / 34)
      this.x = mix(4, 4.7, u)
      this.y = mix(3.5, 6.6, u)
      this.z = mix(7.6, 8.7, u)
    } else if (t <= 96) {
      const u = ((t - 70) / 26) ** 2
      this.x = mix(4.7, 3, u)
      this.y = mix(6.6, 4.4, u)
      this.z = mix(8.7, 6.9, u)
    } else this.travel(t, this)
    if (t > 74 && !this.spent) {
      // Predict contact at the current position. Near the thrower the
      // first bounce can hit, on the back line the second one usually does.
      for (let at = Math.max(97, t + 1); at <= t + wheelParryTicks && at < 242; at++) {
        this.travel(at, this.sample)
        if (this.overlaps(this.sample, x, y, z)) {
          this.imminent = true
          break
        }
      }
    }
  }

  private travel(t: number, out: Point) {
    const run = (t - 96) / 96
    out.x = mix(3, this.aimX, run)
    out.z = mix(6.9, this.aimZ, run)
    // Continue rolling past a close aim point instead of stopping on it.
    if (t > 192) {
      out.x += (this.aimX - 3) * (run - 1) * 0.35
      out.z -= 10 * (run - 1)
    }
    if (t <= 145) {
      const u = (t - 96) / 49
      out.y = mix(4.4, 1.52, u) + 6.3 * u * (1 - u)
    } else {
      const u = Math.min(1, (t - 145) / 47)
      out.y = 1.52 + 6 * u * (1 - u)
    }
  }

  private overlaps(p: Point, x: number, y: number, z: number) {
    return Math.hypot(p.x - x, p.y - y - 0.8, p.z - z) < 2.1
  }

  touches(x: number, y: number, z: number) {
    return !this.spent && !this.returned && this.age > 96 && this.overlaps(this, x, y, z)
  }
}
