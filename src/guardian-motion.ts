import { MathUtils, type Object3D } from 'three'
import { beamStart, blastTick, lockTick, returnTicks } from './boss.ts'
import type { Game } from './sim.ts'

const rise = (age: number, start: number, end: number) => MathUtils.smoothstep(age, start, end)
const beat = (age: number, start: number, peak: number, end: number) =>
  rise(age, start, peak) * (1 - rise(age, peak, end))

// The hardware rig restores the bind pose every frame. Drive the shoulders
// before computing the hand-to-projectile arcs so they travel with the cast.
export function gesture(g: Game, core: Object3D, wings: Object3D[], time: number) {
  const b = g.boss
  const t = b.phase
  const contact = b.contactAge
  const opening = rise(contact, 0, 34)
  const side = b.impact.x === 0 ? (b.hits % 2 ? 1 : -1) : Math.sign(b.impact.x)
  const target = MathUtils.clamp((g.p.x - b.center.x) / 8, -1, 1)
  const flinch = beat(contact, 0, 10, 49)
  const recover = beat(contact, 15, 37, 77)
  const shake = flinch * Math.sin(contact * 0.52)
  switch (b.level) {
    case 'volta': {
      // Cock one shoulder behind the orb. The open wings brake the
      // forward lunge, then flutter frantically when the charge is stolen.
      const lean = Math.tanh(b.boltLane)
      const cock = beat(t, 8, 52, 77) * opening
      const throwOrb = beat(t, 54, 82, 135)
      const held = b.caught ? rise(b.age - b.caught, 0, 28) : 0
      const recoil = contact < 0 ? 1 - rise(contact, -returnTicks, 0) : 0
      const alarm = Math.max(held, recoil)
      const wobble = Math.sin(time * 16) * alarm
      const reach = 2.6 * throwOrb - 1.42 * cock
      core.position.x += lean * reach + target * alarm * 2.35 - side * flinch * 1.63
      core.position.z += 2.26 * throwOrb - 1.33 * alarm + recover
      core.position.y += -0.35 * throwOrb + 0.72 * alarm + 0.33 * wobble - 0.92 * recover - 0.68 * flinch
      core.rotation.x += -0.29 * cock + 0.56 * throwOrb - 0.25 * alarm + 0.37 * recover
      core.rotation.z +=
        lean * (0.42 * cock - 0.25 * throwOrb) + 0.23 * wobble + side * (0.42 * flinch - 0.24 * recover)
      core.rotation.y += lean * (0.52 * cock - 0.43 * throwOrb) + 0.23 * target * alarm
      wings.forEach((wing, i) => {
        const s = i ? 1 : -1
        const reach = s === lean ? 1 : 0.36
        wing.rotation.y += s * (0.65 * cock - 0.87 * throwOrb + 0.44 * wobble)
        wing.rotation.z += s * (0.51 * cock - 0.38 * throwOrb - 0.84 * recover + 0.6 * flinch)
        wing.position.y += reach * (0.82 * cock - 0.45 * throwOrb) + 0.74 * wobble
        wing.position.z += reach * (2.2 * throwOrb - 1.35 * cock)
      })
      break
    }
    case 'blackwell': {
      // Moving the aiming head changes the origin of the live beam. The
      // two emitters ratchet shut at lock and spread apart on discharge.
      const sweep = (1 - rise(t, 80, lockTick)) * opening
      const follow = rise(contact, -b.replyTicks, 0)
      const aim =
        contact < 0 ? (b.impact.x / 8) * (1 - follow) : MathUtils.clamp(b.lock.x / 8, -1, 1) * opening
      const lock = rise(t, lockTick - 32, lockTick)
      const wind = rise(t, lockTick, blastTick - 26)
      const fire = rise(t, blastTick - 26, blastTick)
      const kick = 1 - rise(b.age - b.lastBlast, 0, 43)
      const pull = wind - 1.55 * fire
      core.position.x += 3.13 * aim + 0.65 * sweep * Math.sin(time * 2.6) - side * flinch * 1.42
      core.position.y += -0.43 * lock + pull * 0.37 - 0.96 * recover - 0.64 * flinch
      core.position.z += 1.72 * sweep + 0.21 * pull + 1.12 * fire - 1.04 * kick
      core.rotation.x += -0.15 * pull + 0.26 * fire + 0.22 * recover
      core.rotation.z +=
        -0.34 * sweep * Math.cos(time * 2.6) - 0.31 * aim + 0.41 * side * flinch + 0.095 * shake
      wings.forEach((wing, i) => {
        const s = i ? 1 : -1
        wing.position.x += s * (1.15 * sweep - 0.61 * wind + 1.47 * kick)
        wing.position.y += -0.52 * lock - 0.22 * fire - 1.22 * kick + 0.64 * s * sweep
        wing.position.z += 1.72 * lock + 1.12 * fire
        wing.rotation.z += s * (-0.42 * sweep + 0.62 * wind - 1.24 * fire - 0.82 * kick)
        wing.rotation.y -= s * (0.73 * lock - 0.61 * kick)
      })
      break
    }
    case 'kepler': {
      // Bank toward the skater. On impact the wing on the damaged
      // side crumples, dropping the owl before the opposite wing catches it.
      // The final return catches the owl in flight. Swoop into its
      // disabled pose over the same ticks as the incoming streak.
      const glide = b.age * 0.0127
      const center = b.defeated ? rise(contact, -b.replyTicks, 0) : 0
      const turn = Math.cos(glide)
      const brake = beat(t % 216, 38, 77, 122) * opening
      const tuck = beat(contact, 8, 28, 69)
      core.position.x += target * 4.6 + 0.95 * Math.sin(glide) - side * 1.45 * flinch
      core.position.y += 0.71 * Math.cos(2 * glide) - 1.51 * tuck + 0.42 * brake
      core.position.z += 1.17 * Math.sin(2 * glide) + 1.72 * brake
      core.rotation.z += -0.4 * turn + side * (0.68 * flinch - 0.37 * recover)
      core.rotation.y += 0.1 * turn
      core.rotation.x += 0.24 * brake + 0.34 * tuck
      core.position.x *= 1 - center
      core.position.y = MathUtils.lerp(core.position.y, 4.45, center) + 0.46 * Math.sin(Math.PI * center)
      core.position.z = MathUtils.lerp(core.position.z, -8.5, center)
      core.rotation.y *= 1 - center
      core.rotation.z *= 1 - center
      core.scale.setScalar(MathUtils.lerp(core.scale.x, 1, center))
      wings.forEach((wing, i) => {
        const s = i ? 1 : -1
        const fold = s === side ? tuck : 0
        wing.rotation.z += s * (0.45 * Math.sin(time * 5.1) + 0.57 * brake - 1.64 * fold + 0.72 * tuck)
        wing.rotation.y += s * (0.74 * brake + 0.62 * fold)
        wing.position.y += s * turn * 0.67 - 1.42 * fold
        wing.position.x += s * (0.65 * brake - 0.75 * fold)
      })
      break
    }
    case 'maxwell': {
      // A low punch alternates with a full-width backhand. The return
      // blast knocks the leading elbow past the visor, then it sags.
      const s = b.beamAxis === 'x' ? b.beamDirection : -1
      const pound = b.hits === 2
      const hook = b.hits === 3
      const ready = beat(t, 4, beamStart - 18, beamStart + 6) * opening
      const drive = beat(t, beamStart - 20, beamStart + 8, beamStart + 80)
      const follow = beat(t, beamStart + 3, beamStart + 29, beamStart + 90)
      const weight = b.hits >= 2 ? 1.22 : 1
      const force = pound ? 0.34 : hook ? 1.18 : 1
      core.position.x +=
        s * force * (3.28 * ready - 2.67 * follow) + target * 2.7 * opening - side * flinch * 1.38
      core.position.z += (2.79 * drive - 1.12 * ready) * weight
      core.position.y +=
        (pound ? 0.72 : -0.21) * ready -
        (pound ? 1.24 : hook ? -0.48 : 0.63) * drive -
        1.21 * recover -
        0.61 * flinch
      core.rotation.z += s * force * (0.39 * ready - 0.49 * drive) + side * (0.5 * flinch - 0.36 * recover)
      core.rotation.x += (hook ? -0.25 : 0.42) * drive + 0.38 * recover
      core.rotation.y += s * force * (-0.45 * ready + 0.51 * drive)
      wings.forEach((wing, i) => {
        const hand = i ? 1 : -1
        const lead = pound || hand === s
        wing.position.z += (lead ? 1 : -0.42) * (1.37 * drive - 1.34 * ready)
        wing.position.x += hand * ((lead ? 1.28 : 0.42) * ready - 1.32 * flinch)
        wing.position.y +=
          (lead ? 0.42 : -0.52) * ready + 0.41 * flinch - 1.54 * recover + (hook && lead ? 1.34 * drive : 0)
        wing.rotation.z += hand * (0.45 * ready - 0.56 * drive - 0.83 * recover)
        wing.rotation.y += hand * (0.41 * ready - 0.72 * drive)
      })
      break
    }
    case 'rubin': {
      // Wind the gyroscope against the direction of the hoop, then
      // release the spindle. Reversing the spin visibly jars the rotor.
      const s = Math.tanh(b.hoop.x)
      const latch = beat(t, 14, 74, 99) * opening
      const whip = beat(t, 68, 99, 150)
      const roll = beat(contact, 3, 18, 59)
      core.position.x += s * (-2.15 * latch + 2.65 * whip) - 1.87 * side * roll
      core.position.y += (b.hoop.high ? 0.86 : -1.16) * latch - 0.73 * whip
      core.position.z += 1.68 * whip - 1.37 * latch
      core.rotation.z +=
        s * (0.55 * latch - 0.54 * whip) + side * (0.61 * roll - 0.28 * recover) + 0.14 * shake
      core.rotation.y += s * (0.41 * latch - 0.44 * whip)
      core.scale.x *= 1 - 0.16 * latch + 0.08 * whip
      break
    }
  }
}
