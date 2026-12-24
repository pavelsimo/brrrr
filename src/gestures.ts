import { MathUtils, Vector3, type Group } from 'three'
import { Arms } from './arms.ts'
import { HZ } from './course.ts'
import type { pose } from './motion.ts'
import type { Game } from './sim.ts'

const { smoothstep, clamp } = MathUtils
const beat = (t: number, attack: number, hold: number, end: number) =>
  smoothstep(t, 0, attack) * (1 - smoothstep(t, hold, end))

export class PilotArms extends Arms {
  private up = new Vector3()
  private jab = -Infinity
  private fist = 1
  private lead = -1

  signal(type: string, t: number) {
    if (type === 'recover' || t < this.jab) {
      this.lead = this.fist = 1
      this.jab = -Infinity
    }
    if (type === 'jump' || type === 'spring' || type === 'launchRamp') this.lead *= -1
    if (['smash', 'strike', 'parry', 'unlock', 'breaker'].includes(type) && t - this.jab > 0.27) {
      this.jab = t
      this.fist *= -1
    }
  }

  fly(
    g: Game,
    hull: Group,
    m: ReturnType<typeof pose>,
    clock: number,
    launch: number,
    landing: number,
    hit: number,
    miss: number,
    slope: number,
    clearance: number,
  ) {
    const time = g.tick / HZ
    const dt = this.elapsed(clock)
    const pipe = g.overclock
    const riding = g.rail >= 0 || g.slide || (pipe && !pipe.flight)
    const free = !g.ground && !riding && !g.tunnel && !g.glide && !g.ride
    const roll = hull.rotation.z - slope
    const bank = clamp(Math.sin(roll), -0.75, 0.75)
    // In a ground-level barrel roll the bearing itself would hit the
    // deck. Vault over the lower palm, then settle back onto the jets.
    const vault =
      g.glide || g.tunnel || (pipe && !pipe.flight)
        ? 0
        : smoothstep(1 - Math.cos(roll - m.bank), 0, 0.68) * (1 - smoothstep(clearance, 0.4, 1))
    hull.position.y += vault * Math.max(0, 1.53 - hull.position.y - clearance)
    const { x: pitch } = hull.rotation
    // The pilot GLB faces +Z and is mounted backwards on the chase rig.
    const up = this.up.set(
      -Math.sin(roll) * Math.cos(pitch),
      Math.cos(roll) * Math.cos(pitch),
      Math.sin(pitch),
    )
    const sprint = m.running
    const swing = Math.sin(clock * 14.8)
    const jump = pipe?.flight ? time - pipe.flight.start / HZ : launch
    const stun = beat(hit, 0.064, 0.14, 0.42)
    // Several targets can break on one pass. Carry a single punch
    // through the burst, rising above the silhouette on the follow-through.
    const age = time - this.jab
    const reach = g.glide || g.tunnel ? 0 : 1 - vault
    const punch = beat(age, 0.058, 0.112, 0.25) * reach
    const through = beat(age - 0.067, 0.095, 0.137, 0.259) * reach
    hull.rotation.y -= this.fist * (0.32 * punch - 0.08 * through)
    if (g.ground && !riding) hull.rotation.y -= 0.095 * swing * sprint * (1 - m.land) * reach
    const descending = smoothstep(-g.v.y, 3, 14)
    // Swing down on approach. At the lip of a gap we may not have
    // support until the very last frame, so carry the arc into the plant.
    const approach = free ? descending * (1 - smoothstep(clearance, 0, 0.13 * Math.max(4, -g.v.y))) : 0
    for (const h of this.hands) {
      const side = h.side
      const forward = side * swing
      const first = side === this.lead
      // Fists pump on alternate beats. The outside hand trails a hard
      // turn while the inside one guards the cheek.
      h.reach(0.24, -0.51 + 0.08 * Math.sin(clock * 4 + side), 0.32, 0.19)
      h.reach(0.34 - 0.08 * forward, -0.24 + 0.37 * forward, 0.62 * forward, 0.035, sprint)
      h.reach(0.57, -0.14 + side * bank, side * bank * 0.8, 0.72, smoothstep(Math.abs(bank), 0.1, 0.48))
      if (riding) {
        const sway = Math.sin(clock * 6.6)
        h.reach(0.68, 0.07 + side * (bank * 0.91 + 0.2 * sway), -0.43 * side, 1)
      } else if (g.glide || g.tunnel) {
        if (g.glide) h.reach(0.36, -0.58, 0.41, 0)
        else h.reach(0.27, -0.25 + 0.27 * side * bank, -0.71, 0.27)
      } else if (free) {
        // A tight scoop, one fist up, then both mitts fan out at the apex.
        // The trailing arm stays a little behind as the jets cut out.
        const age = jump - (first ? 0 : 0.048)
        const lift = smoothstep(age, -0.014, 0.125)
        const spread = smoothstep(age, 0.21, 0.43)
        h.reach(0.33, -0.54, -0.41, 0.08)
        if (first) h.reach(0.26, 0.78, 0.29, 0, lift)
        else h.reach(0.48, -0.32, -0.55, 0.66, lift)
        h.reach(0.77, (first ? 0.24 : -0.13) + bank * side * 0.65, -0.23, 1, spread)
        h.reach(first ? 0.49 : 0.69, first ? 0.67 : 0.32, 0.18, 1, descending)
      }
      // Absorb the landing with the palms, stay down as the shell springs
      // up, then push off one hand at a time. A new jump breaks the plant.
      const planted = 1 - smoothstep(landing, first ? 0.104 : 0.15, first ? 0.23 : 0.28)
      const push = beat(landing - (first ? 0.12 : 0.17), 0.092, 0.13, 0.28)
      const load = 1 - m.takeoff
      h.reach(0.61, -0.75, 0.09, 0.81, Math.max(approach * (first ? 0.88 : 0.63), planted * load))
      h.reach(0.48, first ? 0.46 : 0.03, -0.28, 0.15, push * load)
      h.reach(0.67, -0.12, -0.23 * side, 1, vault)
      if (side === this.fist) {
        h.reach(0.29, 0.12, 0.79, 0, punch)
        h.reach(0.33, 0.72, 0.21, 0, through)
      } else h.reach(0.64, -0.16, -0.5, 0.94, Math.max(punch, through * 0.71))
      h.reach(0.52, side < 0 ? 0.73 : 0.28, -0.16, 1, stun)
      h.reach(0.58, 0.28 + 0.48 * side * Math.sin(24 * time), 0.41 * side, 1, miss)
      h.solve(1 - Math.exp(-dt * (first ? 35 : 28)), up, (hull.position.y + clearance) / 0.85)
    }
  }
}

export class EscortArms extends Arms {
  constructor() {
    super(true)
  }

  respond(
    t: number,
    talk: number,
    turn: number,
    look: number,
    shock: number,
    worry: number,
    joy: number,
    skip: number,
  ) {
    const wave = beat(talk, 0.18, 0.66, 1)
    const dt = this.elapsed(t)
    for (const h of this.hands) {
      const s = h.side
      const flutter = Math.sin(6 * t + s * 1.3)
      h.reach(0.31 + 0.17 * flutter, -0.39 + 0.19 * flutter, 0.26 + 0.23 * flutter, 0.19)
      h.reach(0.69, 0.11 + 0.46 * turn * s, -0.31, 0.89, Math.abs(turn))
      // 08 calls across to 07 with one hand up, then pumps both fists
      // on a rescue. The far hand follows the first one over the top.
      if (s === 1 && wave) h.reach(0.27 + 0.32 * Math.sin(13 * talk), 0.7, 0.33, 1, wave)
      h.reach(0.49, -0.21, 0.42, 0, skip)
      h.reach(0.4 + 0.15 * s, 0.7 - 0.14 * s + 0.15 * flutter, 0.19, 0.34, joy)
      // Reach after a slipping pilot with the near hand and cup the
      // other against the visor. Surprise briefly opens both hands.
      if (s === (look || 1)) h.reach(0.48, -0.41, 0.59, 1, worry)
      else h.reach(-0.37, -0.19, 0.78, 0.06, worry)
      h.reach(0.49, 0.68, 0.2, 1, shock)
      h.solve(1 - Math.exp(-dt * (s < 0 ? 31 : 19)))
    }
  }
}
