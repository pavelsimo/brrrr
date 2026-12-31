import { cores } from './panic.ts'
import { arenaRadius } from './arena.ts'
import { parryTicks } from './counterplay.ts'
import { flywheelView } from './flywheel-view.ts'
import { gesture } from './guardian-motion.ts'
import { counterplayArt } from './counterplay-view.ts'
import { arc, eyeCorrection, eyeSight, pressureWall, lane, shockwave, target } from './boss-signals.ts'
import { contactShadow, guardianRig, impact } from './boss-effects.ts'
import { arrows } from './board.ts'
import * as T from 'three'
import {
  add,
  batch,
  black,
  box,
  bright,
  copper,
  drum,
  gold,
  halo,
  hoop,
  mint,
  metal,
  steel,
  tau,
} from './geometry.ts'
import {
  valveRadius,
  socketRadius,
  socketCharge,
  blastTick,
  clamp,
  eyeClose,
  eyeHeight,
  eyeRadius,
  fists,
  lockTick,
  reactor,
  returnTicks,
  reveal,
  shuffled,
  towers,
  iceTicks,
} from './boss.ts'
import type { Game } from './sim.ts'

const glow = bright(mint, 1.5),
  scarlet = bright(0xff314c, 2),
  yellow = bright(gold, 1.7),
  blue = bright(0x43caff, 1.7)
const smooth = (t: number) => T.MathUtils.smoothstep(t, 0, 1)
type Update = (g: Game, time: number, back: T.Group, reduced?: boolean) => void

// Follow the rising guard for the duration of its entrance. In a swarm,
// the captain arrives first and marks the dive.
function summoningGuard(g: Game) {
  const b = g.boss
  if (b.act === 2) return b.panic?.foes.find((f) => !f.dead && f.seen >= 0 && g.tick - f.seen < 26)
}

// A gyroscope with two counter-rotating rotors and a suspended lens.
export function helix() {
  const model = new T.Group()
  const shell = metal(0xed5931, 0.42),
    lamp = metal(mint)
  lamp.name = 'Lens'
  lamp.emissive.setHex(mint).multiplyScalar(1.7)
  const head = add(model, new T.Group())
  head.name = 'rubinHead'
  add(head, new T.Mesh(new T.IcosahedronGeometry(1.85, 1), shell))
  box(head, black, 3.55, 1.56, 1.35, 0, 0, 1.1, 0.5)
  for (const s of [-1, 1]) {
    const eye = add(head, new T.Mesh(new T.SphereGeometry(0.55, 16, 10), lamp), s * 0.81, 0, 1.88)
    eye.scale.set(1.11, 1.2, 0.34)
    hoop(head, copper, 0.68, 0.069, 0, false).position.set(s * 0.81, 0, 1.82)
    const rotor = add(model, new T.Group())
    rotor.name = s < 0 ? 'rubinLeft' : 'rubinRight'
    const r = 2.68
    hoop(rotor, copper, r, 0.24, 0, false)
    hoop(rotor, lamp, r - 0.18, 0.073, 0, false)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6
      box(rotor, shell, 1.12, 0.62, 0.8, r * Math.sin(a), r * Math.cos(a), 0, 0.15).rotation.z = -a
    }
  }
  return model
}

// Build only the moving parts required by this course. Each cached model
// goes back to its neutral pose on a retry or when shown in the flythrough.
export function encounterArt(
  arena: T.Group,
  game: Game,
  core: T.Object3D,
  wings: T.Object3D[],
  relay: T.Mesh,
): Update {
  const parts = add(arena, new T.Group())
  const perform = guardianRig(arena, core, wings, game)
  const level = game.level
  let alignSight: (() => void) | undefined
  const marker = (parent: T.Group, material: T.Material, r: number) => {
    const g = add(parent, new T.Group())
    hoop(g, material, r, 0.072)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4
      box(g, material, 0.15, 0.09, 0.7, r * Math.sin(a), 0, r * Math.cos(a)).rotation.y = a
    }
    batch(g)
    return g
  }
  function build(): Update {
    switch (level) {
      case 'tesla':
      case 'fermi':
      case 'ada': {
        const mark = target(parts, socketRadius, mint)
        const light = bright(gold, 1.5)
        const piano = level === 'fermi'
        const floor = piano ? add(parts, new T.Group()) : marker(parts, light, socketRadius)
        if (piano) {
          box(floor, black, 3.8, 0.14, 4.7, 0, -0.08, 0)
          box(floor, light, 3.55, 0.09, 4.44, 0, 0, 0)
          for (const side of [-1, 1]) box(floor, black, 0.65, 0.16, 2.4, side * 1.35, 0.08, -1.06)
          batch(floor)
        }
        const prism = add(parts, relay.clone())
        const jewel = level === 'ada' ? (relay.material as T.MeshStandardMaterial).clone() : undefined
        if (jewel) {
          jewel.vertexColors = false
          jewel.emissiveIntensity = 0.33
          prism.material = jewel
        }
        const glow = halo(parts, gold, 5, 0.46, 0, 0, 0)
        return (g, time, _, reduced) => {
          const b = g.boss
          const { x, z, high, gather } = b.socket
          const color = gather ? mint : gold
          // Preview the next lane during the shield, but light the
          // target and fill its meter only while it can take a hit.
          const visible = !b.defeated && !b.switching
          const ready = visible && !b.resting && !b.sealed && !b.prismCharging
          light.color.setHex(color).multiplyScalar(ready ? 1.5 : 0.25)
          floor.visible = visible && b.lift < 0.13
          floor.position.set(x, 0.17 + b.elevation(x, z), -z)
          floor.rotation.y = piano || reduced ? 0 : time * 0.65
          const fill = level === 'tesla' ? b.chargeTicks / socketCharge : b.phase / b.prismDeadline
          mark(!piano && ready && b.lift < 0.13, x, -z, time, fill, false, 0.16 + b.elevation(x, z), color)
          prism.visible = glow.visible = ready && level === 'ada'
          prism.position.set(x, b.elevation(x, z) + (high ? 2.45 : 0.68), -z)
          prism.scale.setScalar(high ? 1 : 0.54)
          prism.rotation.y = reduced ? 0 : time * 1.7
          glow.position.copy(prism.position)
          glow.material.color.setHex(color)
          if (jewel) {
            jewel.color.setHex(color)
            jewel.emissive.copy(jewel.color)
          }
          if (!reduced)
            wings.forEach((wing, i) => {
              wing.rotation.z += (i ? 1 : -1) * 0.28 * Math.sin(time * 4 + fill * Math.PI)
            })
        }
      }
      case 'rubin': {
        const aperture = add(parts, new T.Group())
        const ring = add(aperture, new T.Group())
        const light = bright(gold, 1.52)
        hoop(ring, copper, 1.98, 0.17, 0, false)
        hoop(ring, light, 1.8, 0.114, 0, false)
        hoop(ring, light, 2.1, 0.053, 0, false)
        for (let i = 0; i < 8; i++) {
          const a = (tau * i) / 8
          box(ring, steel, 0.48, 0.51, 0.48, 1.99 * Math.sin(a), 1.99 * Math.cos(a), 0, 0.085).rotation.z = -a
          box(ring, light, 0.26, 0.38, 0.095, 1.99 * Math.sin(a), 1.99 * Math.cos(a), 0.25).rotation.z = -a
        }
        batch(ring)
        // Draw the hoop through the rotors and jaw when they pass in front of
        // it. The player has to read it before deciding to jump or gather.
        const through = new T.MeshBasicMaterial({
          color: gold,
          transparent: true,
          opacity: 0.94,
          depthFunc: T.GreaterDepth,
          depthWrite: false,
          fog: false,
        })
        const trace = hoop(ring, through, 1.92, 0.17, 0, false)
        trace.castShadow = trace.receiveShadow = false
        trace.renderOrder = 6
        const guide = lane(parts, gold, 1.8)
        const footprint = target(parts, 1.8, gold)
        const burst = impact(parts, mint)
        const from = new T.Vector3()
        let castFrom = 0,
          progress = 0
        alignSight = () => {
          if (!ring.visible || !parts.visible || progress >= 1) return
          const hand = wings[castFrom]
          hand.updateMatrix()
          from.set(0, 0, 0.92).applyMatrix4(hand.matrix).applyMatrix4(core.matrix)
          aperture.position.lerp(from, 1 - progress)
        }
        return (g, time, _, reduced) => {
          const b = g.boss
          const { x, z, high } = b.hoop
          const tint = high ? gold : mint
          const ready = Math.abs(g.p.x - b.center.x - x) < 1.8
          const cast = smooth((b.phase - 63) / 27)
          ring.visible = b.phase > 0
          guide(ring.visible, x, -z, time, ready, tint)
          footprint(ring.visible, x, -z, time, clamp(b.phase / 90), false, 0.15, tint)
          light.color.setHex(tint).multiplyScalar(1.62)
          through.color.copy(light.color)
          const height = (high ? 2.95 : 1.45) + b.elevation(x, z)
          aperture.position.set(x, height, -z)
          ring.rotation.z = time * (high ? 1 : -1) * 1.57
          // Keep the opening as wide as the scoring lane while the rim spins.
          aperture.scale.y = high ? 1 : 0.62
          ring.scale.setScalar(reduced ? 1 : 0.76 + 0.24 * cast)
          burst(x, height, -7, reduced ? 1 : (b.phase - 90) / 25, 2.2)
          castFrom = x < 0 ? 0 : 1
          progress = reduced ? 1 : T.MathUtils.smoothstep(b.phase, 57, 90)
        }
      }
      case 'hopper': {
        const wave = shockwave(parts)
        const diveArt = add(parts, new T.Group())
        const wheel = flywheelView(parts, core, wings)
        const danger = target(diveArt, 3.2, 0xff2647)
        const eye = eyeSight(diveArt, 0x22f8ff)
        eye.rotation.x = -Math.PI / 2
        eye.scale.setScalar(eyeRadius)
        const correction = eyeCorrection(diveArt)
        const springs = [0, 1].map(() => {
          const base = add(diveArt, new T.Group())
          drum(base, black, 1.56, 0.22, 0.12, 16)
          hoop(base, yellow, 1.48, 0.08, 0.21)
          const coil = add(base, new T.Group())
          for (let i = 0; i < 3; i++) hoop(coil, copper, 1.02, 0.095, 0.26 + i * 0.19)
          drum(coil, yellow, 1.43, 0.16, 0.77, 16)
          drum(coil, black, 1.22, 0.06, 0.86, 16)
          for (const z of [-0.34, 0.36])
            for (const side of [-1, 1])
              box(coil, yellow, 0.91, 0.08, 0.26, side * 0.34, 0.91, z).rotation.y = -side * 0.56
          batch(coil)
          batch(base)
          return { base, coil }
        })
        // The GLB uses a separate emissive material for the eye and
        // chin lights. Keep the arms gold to identify the moving hazard.
        const face = core
          .getObjectByName('hopperHead')!
          .children.find((m) => m instanceof T.Mesh && m.material.name === 'hopper glow') as T.Mesh<
          T.BufferGeometry,
          T.MeshStandardMaterial
        >
        const iris = face.material
        const baseLight = iris.emissive.clone()
        const baseTint = iris.color.clone()
        const cyan = new T.Color(0x24faff)
        const slam = impact(diveArt, 0xff832e)
        const lens = halo(diveArt, mint, 4.7, 0.58)
        const track = add(diveArt, new T.Group())
        const path = scarlet
        const stripe = new T.MeshBasicMaterial({
          color: 0xff2647,
          transparent: true,
          depthWrite: false,
          opacity: 0.15,
        })
        box(track, stripe, 14, 0.01, 4.9)
        for (const sign of [-1, 1]) {
          box(track, path, 14, 0.05, 0.077, 0, 0, sign * 2.45)
          for (let j = 0; j < 7; j++)
            box(track, path, 0.16, 0.07, 1.35, 2 * j - 6, 0, sign * 0.55).rotation.y = -sign * 0.58
        }
        batch(track)
        const leading = target(diveArt, 2.45, 0xff2647)
        const brackets = add(diveArt, new T.Group())
        const amber = bright(0xff9a18, 1.8)
        for (const sign of [-1, 1])
          for (const up of [-1, 1])
            box(brackets, amber, 0.18, 0.75, 0.18, sign * 1.6, up * 0.27, 0).rotation.z = -sign * up * 0.74
        batch(brackets)
        const scrape = add(diveArt, new T.InstancedMesh(new T.BoxGeometry(), yellow, 26))
        scrape.frustumCulled = false
        const transform = new T.Matrix4()
        const jet = wings.map(() => arc(diveArt, 0xff7c1d))
        const hand = new T.Vector3(),
          toe = new T.Vector3()
        const point = new T.Vector3()
        return (game, time, back, reduced = false) => {
          const b = game.boss
          wave(b)
          diveArt.visible = !b.wheel && b.phase > 0
          wheel(game, time, reduced)
          if (b.wheel) {
            iris.emissive.copy(baseLight)
            iris.color.copy(baseTint)
            back.visible = false
            return
          }
          const t = b.phase
          // Only a visor strike comes back from the deck. A core broken
          // during the stampede must never drag the head to that core.
          const returning =
            b.act !== 2 && b.lastHit >= b.actAt && b.lastHit !== b.wheelHit
              ? 1 - smooth((b.age - b.lastHit) / 40)
              : 0
          const sweep = b.hits === 1
          const heavy = b.hits === 2
          const flight = clamp((t - 42) / (b.slamTick - 42))
          const landing = 1 - smooth((t - 324) / 36)
          const dive = returning + flight ** 2 * landing
          const settle = t - b.slamTick
          const shock = reduced || settle < 0 ? 0 : (1 - smooth(settle / 34)) * Math.cos(settle * 0.26)
          const { x, z } = b.slam
          const px = game.p.x - b.center.x,
            pz = game.p.z - b.center.z
          const height = game.p.y - b.center.y
          const pads = b.trampolines
          springs.forEach(({ base, coil }, i) => {
            const pad = pads[i]
            base.visible = !!pad
            if (!pad) return
            base.position.set(pad.x, b.elevation(pad.x, pad.z), -pad.z)
            base.rotation.y = Math.atan2(pad.x - x, z - pad.z)
            coil.scale.y = reduced ? 0.8 : 0.75 + 0.24 * Math.sin(time * 10)
          })
          const inside = Math.hypot(px - x, pz - z) < 3.2
          const clear = height >= 0.85
          const imminent = settle >= -parryTicks && settle < 0
          const counter = b.sweepWindow(game)
          const guard = b.deflecting
          // The chevrons meet at the player, even before the face crosses
          // the first edge of the strip. Airborne pilots see the eye instead.
          brackets.visible = !guard && (counter || (inside && !clear && imminent))
          brackets.position.set(px, height + 1.1, -pz)
          brackets.scale.x = reduced ? 1 : 1 + 0.22 * Math.cos(time * 23)
          const tint = inside && !clear && imminent ? (guard ? mint : 0xff9a18) : 0xff2647
          danger(
            settle < 0 && b.contactAge >= 25 && (!sweep || imminent),
            x,
            -z,
            time * 1.72,
            clamp(t / b.slamTick),
            imminent && !clear,
            0.145 + b.lift,
            tint,
            clear && inside ? 0.27 : 1,
          )
          slam(b.slam.x, 0.64, -b.slam.z, reduced ? 1 : settle / 44, heavy ? 7.2 : 4.5)
          const dir = Math.sign(b.slam.x)
          const parrying = guard && Math.abs(pz - b.slam.z) < 2.45
          leading(
            b.sweeping,
            b.sweepX,
            -b.slam.z,
            time,
            1,
            !clear,
            0.16,
            parrying ? mint : counter ? 0xff9a18 : 0xff2647,
          )
          track.visible = sweep && settle < 0 && b.contactAge >= 22
          track.scale.x = (x - b.sweepX) / 14
          track.position.set((x + b.sweepX) / 2, 0.15 + b.lift, -b.slam.z)
          scrape.visible = b.sweeping && !reduced
          if (scrape.visible) {
            for (let i = 0; i < scrape.count; i++) {
              const u = ((t + i * 7) % 27) / 27
              const d = 2 + u * (3.3 + (i % 4))
              transform.makeScale(1.37 * (1 - u), 0.07, 0.06)
              transform.setPosition(
                b.sweepX - dir * d,
                0.27 + u * (1 - u) * (i % 5),
                -b.slam.z + (i % 2 ? 1 : -1) * (0.87 + u * 1.34),
              )
              scrape.setMatrixAt(i, transform)
            }
            scrape.instanceMatrix.needsUpdate = true
          }
          back.visible = dive < 0.3
          const q = returning ? b.impact : b.slam
          const crouch = reduced ? 0 : smooth((t - 14) / 27) * (1 - smooth((t - 42) / 17))
          const vault = reduced ? 0 : Math.sin(flight * Math.PI) * landing
          core.position.lerp(point.set(q.x, 0.26, -q.z), dive)
          core.position.y += (2.96 * flight + 1.16) * vault - 0.69 * crouch
          core.rotation.x += (-Math.PI / 2 - core.rotation.x) * dive + 0.36 * vault
          core.rotation.y *= 1 - dive
          core.rotation.z *= 1 - dive
          // After the first stomp Deadlock rolls to the opposite edge,
          // then plows sideways across the glowing strip. On the final
          // round it hangs above the marked spot before free-falling.
          const side = sweep && settle < 0 && t > 0
          const soar = heavy && settle < 0 && t > 0
          const start = smooth(t / 58)
          const bank = sweep ? smooth(t / 33) * (1 - smooth((t - 81) / 11)) : 0
          const lift = soar ? smooth(t / 54) * (1 - clamp(1 + settle / 30) ** 3) : 0
          // Wind the last dive back so the airborne player stays in
          // front of the visor until the instant the eye faces upward.
          const windup = reduced || !soar ? 0 : smooth((t - 36) / 58) * (1 - clamp(1 + settle / 25) ** 4)
          if (side || soar) {
            back.visible = false
            const retreat = b.contactAge < b.slamTick && b.wheelHit !== b.lastHit
            const a = sweep ? start : smooth(t / (b.slamTick - 39))
            const px = retreat ? b.impact.x : 0
            const pz = retreat ? -b.impact.z : -8.5
            const arc = Math.sin(Math.PI * a)
            const base = T.MathUtils.lerp(retreat ? 0.26 : 4.15, 0.26, a)
            core.position.set(
              T.MathUtils.lerp(px, side ? b.sweepX : x, a),
              base + (side ? 3.48 * arc + 1.12 * bank : 5.92 * lift),
              T.MathUtils.lerp(pz, -z, a) - (side ? 4.1 : 3.2) * arc - 3.2 * windup,
            )
            const roll = retreat ? 1 : smooth(t / 32)
            core.rotation.set(
              T.MathUtils.lerp(core.rotation.x, -Math.PI / 2 + bank * 0.83 + lift * 1.04, roll),
              T.MathUtils.lerp(core.rotation.y, dir * bank * 0.46, roll),
              reduced ? 0 : T.MathUtils.lerp(core.rotation.z, dir * (bank * 0.34 + lift * 0.19), roll),
            )
          }
          // A returned wheel hits the visor midair. Retain the airborne
          // pose into the next sweep, including the staggered arms.
          const stagger = b.age - b.wheelHit < 78 ? 1 - smooth(t / 45) : 0
          core.rotation.x += 1.25 * stagger
          core.position.z -= reduced ? 0 : 1.52 * Math.sin(stagger * Math.PI)
          // Preserve the sweeping pose through contact, throwing the
          // chassis toward the rear wall while the loose arms trail it.
          const rebound = b.age - b.reversal
          const carry = reduced ? 0 : 1 - smooth(rebound / 44)
          if (!reduced && rebound < 72) {
            const u = clamp(rebound / 72)
            const recoil = (1 - (1 - clamp(rebound / 24)) ** 2) * (1 - smooth((rebound - 24) / 48))
            core.rotation.x += 0.83 * carry
            core.rotation.y -= dir * 0.46 * carry
            core.rotation.z += dir * (tau * (1 - (1 - u) ** 1.65) - 0.34 * carry)
            core.position.y += 1.12 * carry + 5.2 * u * (1 - u)
            core.position.z -= 6.8 * recoil
            core.position.x += dir * 1.6 * recoil
          }
          const span = 1.15 + 0.09 * shock + 0.08 * crouch - 0.08 * vault + 0.075 * lift
          core.scale.set(
            span,
            span - 0.13 * crouch,
            1.12 - 0.46 * dive - 0.18 * shock + 0.29 * carry + 0.46 * stagger,
          )
          wings.forEach((wing, i) => {
            const s = i ? 1 : -1
            wing.rotation.set(
              -0.27 * vault,
              0,
              s * (0.42 * crouch + 0.64 * vault + 0.18 * shock + 0.055 * Math.sin(time * 5)),
            )
            wing.position.z = -0.37 + 0.63 * crouch - 0.86 * vault
            wing.rotation.z += s * (lift * 0.54 + stagger * 0.86) + dir * (bank - carry) * 0.76
            wing.position.y += lift * 0.35 + (s === dir ? -1 : 1) * (bank - carry) * 1.1
            wing.position.z += lift * 1.37 + 0.74 * shock - 0.85 * carry * Math.sin(rebound * 0.16)
            hand.copy(core.position)
            hand.x += s * 3.86
            toe.set(b.slam.x + s * 3.25, 0.25, -b.slam.z)
            jet[i](!reduced && lift > 0.1 && t > 49, hand, toe, time, 0.074 * lift, 0.36)
          })
          // Mark the destination before the dive lands. The cyan inner
          // disc is the stomp radius, while the outer red ring still
          // warns players on the floor to jump.
          const exposed = settle >= 0 && t <= eyeClose
          const preview = settle >= (sweep ? -parryTicks : -67) && settle < 0
          const signal = smooth((settle + 68) / 10) * (1 - smooth((t - 324) / 15))
          iris.emissive.copy(baseLight).lerp(cyan, signal)
          iris.color.copy(baseTint).lerp(cyan, signal)
          const sight = game.eyeLanding
          const rise = reduced ? Number(exposed) : smooth((settle + 16) / 16)
          const plane = T.MathUtils.lerp(0.23 + b.lift, eyeHeight, rise)
          eye.visible = preview || exposed || !!sight
          eye.position.set(x, plane, -z)
          eye.material.uniforms.locked.value = !!sight?.hit
          eye.material.uniforms.charge.value = clamp((eyeClose - t) / (eyeClose - b.slamTick))
          correction.visible = !!sight && !sight.hit
          if (sight && !sight.hit) {
            correction.position.set(sight.x, plane, -sight.z)
            correction.rotation.y = Math.atan2(sight.x - x, z - sight.z)
          }
          lens.visible = exposed
          lens.position.set(x, 1.9, -z)
          lens.material.opacity = 0.41 + 0.13 * Math.sin(time * 11)
        }
      }
      case 'volta': {
        const orb = add(parts, new T.Group())
        const plasma = bright(0x43caff, 1.9)
        const brightCore = bright(0xfaffff, 1.6)
        const spark = new T.MeshBasicMaterial({
          color: 0x43caff,
          transparent: true,
          opacity: 0.37,
          blending: T.AdditiveBlending,
          depthWrite: false,
        })
        add(orb, new T.Mesh(new T.IcosahedronGeometry(0.63, 1), brightCore))
        add(orb, new T.Mesh(new T.IcosahedronGeometry(0.86, 1), spark))
        for (let i = 0; i < 3; i++) {
          const orbit = hoop(orb, plasma, 1.03 + 0.08 * i, 0.06, 0, false)
          orbit.rotation.set(i * 0.85, i * 1.12, i * 0.45)
        }
        const light = halo(orb, 0x24cdff, 6.6, 0.95)
        const path = lane(parts, 0x43caff, 1.9)
        const bend = add(parts, new T.InstancedMesh(new T.OctahedronGeometry(0.15), blue, 48))
        bend.frustumCulled = false
        const ring = target(parts, 1.9, 0x43caff)
        const bolts = wings.map(() => arc(parts, 0x42ebff))
        const source = new T.Vector3()
        const trail = add(parts, new T.InstancedMesh(new T.IcosahedronGeometry(0.66, 0), spark, 9))
        trail.frustumCulled = false
        const matrix = new T.Matrix4()
        const pos = new T.Vector3()
        return (g, time, _, reduced) => {
          const b = g.boss,
            q = b.bolt
          const held = !!b.caught
          const age = b.age - b.lastHit
          const returning = b.contactAge < 0
          const u = clamp(age / returnTicks)
          const draw = smooth((b.phase - 15) / 57)
          const overload = held ? clamp((b.age - b.caught) / 185) : 0
          const tint = returning || held ? gold : 0x43caff
          const incoming = b.phase > 0 && !held && !returning
          orb.visible = incoming || held || returning
          const railAligned = Math.abs(g.p.x - b.center.x - b.boltLane) < 1.9
          path(
            incoming,
            b.boltLane,
            Math.max(-q.z, b.hits ? 1 : -7),
            time,
            railAligned,
            railAligned && g.tight > 0.55 ? mint : 0x43caff,
          )
          bend.visible = incoming && b.hits > 0 && q.z > -1
          if (bend.visible) {
            let count = 0
            for (let n = 0; n < 48; n++) {
              const z = -1 + n / 6
              if (z > q.z) break
              matrix.makeTranslation(b.boltX(z), 0.18, -z)
              bend.setMatrixAt(count++, matrix)
            }
            bend.count = count
            bend.instanceMatrix.needsUpdate = true
          }
          ring(
            incoming || held,
            held ? g.p.x - b.center.x : q.x,
            held ? b.center.z - g.p.z : -q.z,
            time * 2,
            held ? 1 - overload : clamp(b.phase / 72),
            overload > 0.68,
            0.16,
            overload > 0.68 ? 0xff1d45 : tint,
          )
          const flight = (p: T.Vector3, f: number) => {
            const v = clamp(f)
            p.set(
              b.impact.x * (1 - v),
              2.55 + 2.12 * v + 0.82 * Math.sin(v * Math.PI),
              -b.impact.z * (1 - v) - 6.4 * v,
            )
          }
          if (returning) flight(orb.position, u)
          else if (held) orb.position.set(g.p.x - b.center.x, g.p.y - b.center.y + 2.55, b.center.z - g.p.z)
          else orb.position.set(q.x, 1.12 + 3.48 * (1 - draw), -q.z)
          const charge =
            returning || held ? 1 : smooth((age - returnTicks) / 18) * (0.62 + 0.38 * smooth(b.phase / 52))
          orb.scale.setScalar(charge * (1 + overload * 0.26 + 0.045 * Math.sin(time * 17)))
          orb.rotation.set(time * 4 + overload ** 2 * tau * 2, time * 2, time * 3)
          light.material.color.setHex(tint)
          plasma.color.setHex(tint).multiplyScalar(1.7)
          spark.color.setHex(tint)
          trail.visible = !reduced && (returning || (incoming && b.phase > 72))
          if (trail.visible) {
            for (let i = 0; i < trail.count; i++) {
              const d = (i + 1) / trail.count
              if (returning) flight(pos, u - d * 0.34)
              else {
                const z = q.z + Math.min(d * 3.1, (b.phase - 72) * 0.09)
                pos.set(b.boltX(z), 1.12, -z)
              }
              const s = 1 - d * 0.86
              matrix.makeScale(s, s, s).setPosition(pos)
              trail.setMatrixAt(i, matrix)
            }
            trail.instanceMatrix.needsUpdate = true
          }
          const guard = !reduced && summoningGuard(g)
          if (guard) pos.set(guard.p.x - b.center.x, guard.p.y - b.center.y + 0.8, b.center.z - guard.p.z)
          bolts.forEach((bolt, i) => {
            const side = i ? 1 : -1
            wings[i].updateMatrix()
            core.updateMatrix()
            source
              .set(side * 1.52, 0.35, 0.9)
              .applyMatrix4(wings[i].matrix)
              .applyMatrix4(core.matrix)
            if (held) source.set(orb.position.x + side * 0.54, orb.position.y - 1.42, orb.position.z)
            bolt(
              !reduced && (!!guard || held || (incoming && b.phase < 72 && charge > 0.2)),
              source,
              guard ? pos : orb.position,
              time + i * 0.27,
              0.062,
              held ? 0.24 : 0.48,
            )
          })
        }
      }
      case 'ampere': {
        const pink = bright(0xf961ff, 1.75)
        const pickup = add(parts, new T.Group())
        box(pickup, pink, 1.6, 1.6, 0.57, 0, 0, 0, 0.12).rotation.z = Math.PI / 4
        box(pickup, black, 1.1, 0.72, 0.28, 0, 0, 0.28, 0.13)
        for (const s of [-1, 1]) box(pickup, pink, 0.15, 0.33, 0.13, s * 0.23, 0, 0.43)
        halo(pickup, 0xff38ff, 6, 0.78)
        batch(pickup)
        const marks = fists.map(() => target(parts, 2.1, mint))
        const head = core.getObjectByName('ampereHead')!
        const shadow = wings.map(() => contactShadow(parts, 4.3, 4.8))
        const coils = wings.map(() => arc(parts, 0xff8a0a))
        const socket = new T.Vector3(),
          elbow = new T.Vector3()
        const power = target(parts, 1.65, 0xff67f5)
        const groundHit = impact(parts, 0xff8c1a)
        const muzzle = new T.Vector3(),
          hitSpot = new T.Vector3()
        const discharge = wings.map(() => arc(parts, 0xff882c))
        const vents = wings.map(() => halo(parts, 0xff6937, 3.8, 0.78))
        return (g, time, back, reduced) => {
          const b = g.boss
          pickup.visible = !g.mega && !b.switching && !b.defeated
          const height = b.elevation(reactor.x, reactor.z)
          pickup.position.set(reactor.x, 1.4 + height + 0.22 * Math.sin(time * 5), -reactor.z)
          pickup.rotation.y = 0.33 * Math.sin(time * 3)
          power(pickup.visible, reactor.x, -reactor.z, time * 2, 0, false, 0.145 + height)
          const age = b.age - b.lastHit
          const scan = Math.atan2(g.p.x - b.center.x, 13)
          const side = Math.sign(b.impact.x)
          const exposed = b.hits === 2
          const press = b.age - b.plates.at
          const wind = reduced ? 0 : smooth((press - 2) / 57) * (1 - smooth((press - 94) / 44))
          const punch = reduced ? 0 : smooth((press - 69) / 26) * (1 - smooth((press - 97) / 19))
          const recoil = reduced ? 0 : smooth((press - 94) / 14) * (1 - smooth((press - 111) / 49))
          const shot = b.phase % 216
          const draw = reduced ? 0 : smooth(shot / 25) * (1 - smooth((shot - 45) / 51))
          const thrust = reduced ? 0 : smooth((shot - 30) / 13) * (1 - smooth((shot - 45) / 24))
          // The gauntlets rear up before the first hammer blow. Later,
          // without arm support, the exposed head trembles on its axle.
          const braceUp = b.hits ? 0 : draw
          const limp = exposed && !reduced ? smooth((age - 43) / 29) : 0
          // On the first hit the undamaged arm flies up, then plants on
          // its ring. The visor follows it down and stays tucked behind it.
          const first = b.hits === 1 && !reduced && b.act === 1
          const lurch = first ? 1 - (1 - clamp(age / 9)) ** 3 : 0
          const swing = smooth((age - 29) / 26)
          const roll = lurch * (1 - swing)
          const overhead = first ? smooth((age - 4) / 17) * (1 - smooth((age - 28) / 18)) : 0
          const brace = first ? smooth((age - 26) / 22) : 0
          const crouch = brace * (1 - smooth((age - 55) / 30))
          const settle = first && age >= 46 ? Math.cos((age - 46) * 0.23) * (1 - smooth((age - 46) / 26)) : 0
          core.position.set(0, 0, 0)
          core.rotation.set(0, 0, 0)
          core.scale.setScalar(1)
          back.visible = !exposed
          // The last gauntlet braces. Losing it yanks Surge away from the
          // runner, hangs the chassis on one corner, then drops it hard.
          const second = exposed && !reduced
          const rise = second ? 1 - (1 - clamp(age / 8)) ** 3 : 1
          const drop = second ? clamp((age - 14) / 16) : 1
          const stagger = rise * (1 - smooth(drop))
          const thud = second && age >= 30 ? Math.cos((age - 30) * 0.25) * (1 - smooth((age - 30) / 36)) : 0
          const lean = second ? 0.35 * smooth(drop) : 0
          if (first) groundHit(-side * 5, 0.45, 0, (age - 46) / 36, 3.26)
          else groundHit(0, 0.43, -4.95, second ? (age - 30) / 38 : 1, 3.55)
          if (exposed) {
            head.position.set(
              side * (1.24 * (1 - rise) - 2.34 * stagger) + limp * 0.39 * Math.sin(time * 5),
              3.82 + 0.62 * rise - 2.24 * drop * drop - 0.42 * thud,
              -8.7 + 3.46 * smooth(drop) + 0.54 * stagger + 0.74 * (1 - rise),
            )
            head.rotation.set(
              -0.29 - 0.31 * stagger + 0.15 * thud,
              (0.21 + limp * 0.49) * scan - side * 0.5 * stagger,
              side * (0.98 * stagger + lean - 0.19 * thud - 0.34 * (1 - rise)) +
                0.11 * limp * Math.sin(time * 8),
            )
            head.scale.set(
              1.27 - 0.16 * drop + 0.13 * thud,
              1.27 - 0.16 * drop - 0.19 * thud,
              1.27 - 0.16 * drop,
            )
          } else {
            const lean = side * (roll * 1.29 - brace * 1.24 - crouch * 0.83)
            head.position.set(
              lean,
              4.16 +
                0.15 * Math.sin(time * 3) -
                0.34 * brace -
                0.72 * crouch -
                0.19 * settle -
                0.56 * braceUp,
              -8.7 + 1.17 * roll + 0.74 * brace + 1.21 * crouch,
            )
            head.rotation.set(
              -0.29 + 0.28 * roll + 0.23 * crouch,
              scan * 0.65 + side * (0.26 * roll - 0.31 * brace),
              0.04 * Math.sin(time * 4) - side * (1.07 * roll - 0.34 * brace - 0.34 * crouch),
            )
            back.position.x = lean * 0.58
            head.scale.set(1.27 + 0.08 * settle, 1.27 - 0.18 * settle, 1.27)
          }
          // Load from the shoulder. The muzzle kicks back while the
          // chassis follows through in the opposite direction.
          if (!exposed) {
            head.position.x += 1.85 * scan * draw + side * (3.25 * wind - 0.58 * punch)
            head.position.z += 1.24 * thrust - 0.9 * draw + 1.23 * punch
            head.rotation.z += 0.27 * scan * draw + side * (0.35 * wind - 0.56 * punch + 0.34 * recoil)
            head.rotation.x += -0.23 * draw + 0.31 * thrust
            // Come back up off the deck from the visor hit, then settle
            // in the socket for the transition into the second act.
            if (b.act === 1 && b.switching && !reduced) {
              const low = 1 - smooth(age / 39)
              head.position.z += 3.46 * low
              head.position.y -= 1.52 * low
              head.scale.multiplyScalar(1 - 0.13 * low)
              head.rotation.z += (b.broken.values().next().value === 0 ? 1 : -1) * 0.29 * low
            }
          }
          wings.forEach((wing, i) => {
            const s = i ? 1 : -1
            const broken = b.broken.has(i)
            const flying = broken && !reduced && b.impact.x === fists[i].x && age < 65
            const t = flying ? clamp(age / 65) : 0
            const ram = b.ram
            const speed = Math.max(1, Math.hypot(ram.x, ram.z))
            const approach = clamp(1 - Math.hypot(g.p.x - b.center.x - fists[i].x, g.p.z - b.center.z) / 7)
            const threat = g.mega ? approach : 0
            const guard = broken ? 0 : brace
            const lifted = broken ? 0 : overhead
            const dip = broken ? 0 : settle
            const float = 0.28 * Math.sin(time * 4 + i)
            // Overdrive exposes the visor after one fist breaks. Stow
            // the surviving one by the ear instead of popping it off.
            const reserve = exposed && !broken
            const stow = reserve ? smooth(age / 34) : 0
            wing.visible = b.ramTarget(i) || flying || reserve
            wing.position.set(
              s * (3.17 + 2.32 * Math.sin(Math.PI * t)) + ((t * ram.x) / speed) * 7.7,
              2.06 + float + 1.23 * braceUp + 1.83 * lifted - 0.44 * dip + (second ? 21 : 17) * t * (1 - t),
              -1.74 - 0.27 * threat - 1.45 * lifted - ((t * ram.z) / speed) * 7.7,
            )
            wing.rotation.set(
              -0.26 + 0.2 * threat + 0.36 * guard - 0.28 * lifted + 4 * t,
              -s * (0.12 * threat + 0.36 * lifted) + s * t * 4.2,
              0.14 * Math.cos(time * 3 + i) +
                s *
                  (0.78 * lifted + 0.49 * braceUp - 0.22 * threat + 0.58 * guard - t * (second ? 3.25 : 1.4)),
            )
            wing.scale.setScalar((1.11 + 0.072 * threat + 0.087 * lifted) * (1 - smooth((t - 0.58) / 0.42)))
            wing.scale.z *= 1 - 0.34 * Math.sin(Math.PI * clamp(t * 3))
            if (!broken) {
              const aim = b.volley.find((q) => q.fromX === s * 5)
              const turn = aim ? Math.atan2(aim.x - 5 * s, Math.max(3, -aim.z)) : 0
              const rack = b.act === 3 && !reduced ? 1 - smooth((b.age - b.actAt) / 35) : 0
              wing.rotation.x += 0.34 * draw + 0.21 * wind + 0.51 * punch - 0.28 * recoil
              wing.position.x += s * 1.35 * stow
              wing.rotation.y += turn * draw * 0.72 + s * 0.32 * stow
              wing.rotation.z += s * (0.48 * wind - 0.66 * punch - 0.63 * thrust - 0.81 * stow)
              wing.position.z +=
                -2.54 * wind +
                1.47 * punch -
                1.42 * recoil -
                draw * 1.52 +
                thrust * 2.39 -
                4.1 * stow -
                6 * rack
              wing.position.y +=
                1.14 * draw + 1.5 * wind - 2.06 * punch + 1.49 * recoil + stow * 2.05 + rack * 1.2
              wing.scale.multiplyScalar((1 + 0.23 * wind + 0.12 * draw) * (1 - rack))
              // Rotate about the barrel axis, keeping it on the tested lane.
              muzzle
                .set(1.7 * s, -0.58, 2.59)
                .multiply(wing.scale)
                .applyQuaternion(wing.quaternion)
              wing.position.x = T.MathUtils.lerp(
                wing.position.x,
                5 * s - muzzle.x,
                Math.max(wind, draw * 0.65),
              )
              wing.position.y = Math.max(wing.position.y, b.elevation(5 * s, 0) + 1.2 - muzzle.y)
            }
            const firing = !reduced && !broken && press >= 80 && press < 133 && b.act !== 2
            const vent = vents[i]
            const heat = Math.max(wind, draw)
            vent.visible = !broken && heat > 0.02
            if (vent.visible || firing) {
              wing.updateMatrix()
              muzzle.set(1.7 * s, -0.58, 2.76 + 0.51 * heat).applyMatrix4(wing.matrix)
              vent.position.copy(muzzle)
              vent.scale.setScalar(1.45 + 3.42 * heat + 1.67 * punch)
              vent.material.opacity = 0.8 * heat
            }
            hitSpot.set(5 * s, b.lift + 0.13, 3.3 + 1.95 * smooth((press - 80) / 42))
            discharge[i](firing, muzzle, hitSpot, time, 0.1 + 0.07 * punch, 0.24)
            shadow[i](fists[i].x, 0, b.ramTarget(i) ? 1.75 : 100)
            socket
              .set(s * 2.15, 0, 0.74)
              .applyQuaternion(head.quaternion)
              .add(head.position)
            elbow.set(s * 4.1, 2.45 + float + 1.86 * lifted, -2.36 - 1.45 * lifted)
            const severed = first && broken && age < 55
            if (severed) {
              elbow.set(socket.x + s * (1.23 + roll), socket.y - 1.96, socket.z + 0.63)
            }
            if (second) {
              // A broken lead spits a brief arc down the exposed side.
              socket.set(
                head.position.x + s * 1.65,
                head.position.y + s * side * 0.54,
                head.position.z + 0.92,
              )
              elbow.set(head.position.x + s * (2.56 + stagger), 0.34 + 2.42 * stagger, head.position.z + 1.24)
            }
            const sparking = broken && second && age < 72 && (age < 34 || Math.sin(time * 28 + i * 3) > 0.32)
            coils[i](sparking || severed, socket, elbow, time + i, 0.068, second || severed ? 0.42 : 0.25)
          })
          marks.forEach((m, i) => {
            const active = b.ramTarget(i) && !b.resting && !b.switching
            const q = fists[i]
            const imminent = Math.hypot(g.p.x - b.center.x - q.x, g.p.z - b.center.z - q.z)
            m(
              active,
              q.x,
              -q.z,
              time * 1.5,
              g.mega ? clamp(1 - imminent / 8) : 0,
              !g.mega,
              0.14 + b.lift,
              g.mega ? mint : 0xff4353,
            )
          })
        }
      }
      case 'blackwell': {
        const brass = metal(0xd38b34, 0.58, 0.28)
        const enamel = metal(0x483454, 0.36, 0.34)
        const crystal = metal(0xffad23, 0.39, 0.19)
        crystal.emissive.setHex(0xff960f).multiplyScalar(0.52)
        const charged = metal(0xff372a, 0.32, 0.21)
        charged.emissive.setHex(0xff1a35).multiplyScalar(0.77)
        const nodes = towers.map(() => {
          const tower = add(parts, new T.Group())
          const lamps = bright(gold, 0.94)
          // Stepped flanges and four braced feet sit outside the central coil.
          // Keep the entire footprint inside the tested 2.6-unit lock radius.
          drum(tower, black, 1.94, 0.17, 0.12, 12)
          drum(tower, steel, 1.86, 0.13, 0.22, 12)
          add(tower, new T.Mesh(new T.CylinderGeometry(1.34, 1.77, 0.32, 12), enamel), 0, 0.41)
          drum(tower, brass, 1.38, 0.11, 0.55, 12)
          drum(tower, black, 1.24, 0.12, 0.62, 12)
          for (let i = 0; i < 8; i++) {
            const a = (tau * i) / 8
            const x = Math.sin(a),
              z = Math.cos(a)
            if (i % 2) {
              box(tower, brass, 0.53, 0.42, 1.07, 1.46 * x, 0.41, 1.46 * z, 0.08).rotation.set(
                0.3,
                a,
                0,
                'YXZ',
              )
              box(tower, black, 0.26, 0.16, 0.28, 1.68 * x, 0.55, 1.68 * z, 0.047).rotation.y = a
            } else {
              box(tower, lamps, 0.69, 0.08, 0.14, 1.57 * x, 0.455, 1.57 * z).rotation.y = a
            }
          }
          drum(tower, copper, 0.87, 1.78, 1, 8)
          for (const y of [0.81, 1.23, 1.66]) hoop(tower, lamps, 0.92, 0.08, y)
          for (let i = 0; i < 4; i++) {
            const a = (tau * i) / 4 + 0.785
            box(
              tower,
              steel,
              0.36,
              1.69,
              0.34,
              0.92 * Math.sin(a),
              1.16,
              0.92 * Math.cos(a),
              0.068,
            ).rotation.y = a
            box(
              tower,
              copper,
              0.56,
              0.67,
              0.67,
              1.04 * Math.sin(a),
              0.43,
              1.04 * Math.cos(a),
              0.09,
            ).rotation.y = a
            box(tower, yellow, 0.13, 0.55, 0.09, 1.1 * Math.sin(a), 1.12, 1.1 * Math.cos(a)).rotation.y = a
          }
          drum(tower, black, 1.07, 0.27, 1.91, 8)
          hoop(tower, yellow, 0.78, 0.076, 2.06)
          batch(tower)
          // Retract the whole winding into a low pad, preserving its
          // footprint under 07 and the floating lock-on jewel above it.
          const winding = add(tower, new T.Group())
          winding.add(...tower.children.filter((child) => child instanceof T.Mesh))
          // Textured contact planes must be added after batching, which
          // discards UVs on the solid meshes.
          contactShadow(tower, 5.64, 5.46)(0, 0, 0)
          const gem = add(tower, new T.Mesh(new T.OctahedronGeometry(0.73), crystal), 0, 2.89)
          const glow = halo(tower, gold, 5, 0.65, 0, 2.62)
          return { tower, winding, gem, glow, lamps }
        })
        const track = target(parts, 3.2, gold)
        const armed = target(parts, 2.13, mint)
        const laser = new T.MeshBasicMaterial({
          transparent: true,
          opacity: 0.73,
          depthWrite: false,
          blending: T.AdditiveBlending,
        })
        const beam = add(parts, new T.Mesh(new T.CylinderGeometry(1, 1, 1, 8), laser))
        const flare = halo(parts, 0xff2647, 4, 0.86)
        const impactPoint = new T.Vector3(),
          source = new T.Vector3(),
          axis = new T.Vector3(),
          up = new T.Vector3(0, 1, 0)
        const explosion = add(parts, new T.Group())
        const flame = hoop(explosion, bright(0xffdd85, 1.36), 1, 0.067, 0.25)
        const scorch = new T.MeshBasicMaterial({
          color: 0xff2914,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        })
        const shock = add(
          explosion,
          new T.Mesh(new T.CylinderGeometry(3.2, 2.1, 1.68, 24, 1, true), scorch),
          0,
          0.87,
        )
        const casing = add(
          explosion,
          new T.InstancedMesh(new T.BoxGeometry(0.38, 0.37, 0.93), metal(0xff9842, 0.32), 12),
        )
        casing.frustumCulled = false
        const matrix = new T.Matrix4(),
          scale = new T.Vector3(),
          spin = new T.Euler()
        const debris = impact(parts, 0xff442a)
        // The weapon mount follows the interpolated chassis, including
        // on the first frame after a new target is acquired.
        alignSight = () => {
          if (!beam.visible || !parts.visible) return
          core.updateMatrix()
          source.set(0, 1.9, 1.8).applyMatrix4(core.matrix)
          axis.subVectors(impactPoint, source)
          beam.scale.y = axis.length()
          beam.position.lerpVectors(impactPoint, source, 0.5)
          beam.quaternion.setFromUnitVectors(up, axis.normalize())
          flare.position.copy(source)
        }
        return ({ boss: b, p }, time, _, reduced) => {
          const age = b.age - b.lastBlast
          const live = !b.defeated
          const { x, z } = b.lock
          const locked = b.phase >= lockTick
          const power = clamp((b.phase - lockTick) / (blastTick - lockTick))
          const tint = locked ? 0xff2444 : gold
          const aim = b.phase ? b.targetedTower : -1
          nodes.forEach(({ tower, winding, gem, glow, lamps }, i) => {
            const q = towers[i]
            tower.position.set(q.x, 0, -q.z)
            tower.visible = live && !b.broken.has(i)
            const focus = i === aim
            // The socket sinks under the player. Its floating crystal stays
            // above their head, keeping both silhouettes clear at lock-on.
            const gap = Math.hypot(p.x - b.center.x - q.x, p.z - b.center.z - q.z)
            const sink = 1 - T.MathUtils.smoothstep(gap, 1.65, 3.75)
            // The camera passes just above the middle socket on the way in.
            // Raise its crystal with the crane shot as the fight opens.
            const reveal = b.charging && !reduced && q.z < 0 ? T.MathUtils.smoothstep(b.charge, 0.7, 0.97) : 1
            tower.position.y = b.elevation(q.x, q.z) - (1 - reveal) * 4.2
            winding.scale.y = 1 - 0.93 * sink
            glow.position.y = 2.62 + 0.99 * sink
            lamps.color.setHex(focus && locked ? 0xff5235 : gold).multiplyScalar(focus ? 1.32 : 0.93)
            gem.material = focus && locked ? charged : crystal
            gem.scale.setScalar(focus ? 1.26 : 1)
            gem.position.y = 2.92 + 0.99 * sink + 0.19 * Math.sin(time * 5 + i)
            gem.rotation.y = time * 2.7
            glow.material.opacity = reveal * (focus ? 0.98 : 0.56)
            glow.material.color.setHex(focus ? tint : gold)
          })
          const q = aim >= 0 ? towers[aim] : b.lock
          armed(
            aim >= 0 && !locked,
            q.x,
            -q.z,
            time * 2,
            1,
            false,
            0.15 + b.elevation(q.x, q.z),
            locked ? 0xff2342 : mint,
          )
          const show = live && b.phase > 0 && age > 17
          track(
            show,
            x,
            -z,
            locked ? 0 : -time * 2,
            locked ? 1 - power : b.phase / lockTick,
            locked,
            0.16 + b.elevation(x, z),
            tint,
          )
          beam.visible = flare.visible = show
          if (show) {
            // Cradle the sight between the gauntlets, clear of the eyes.
            const brace = reduced ? 0 : smooth((b.phase - lockTick + 42) / 42)
            wings[0].position.x -= 1.46 * brace
            wings[1].position.x += 1.46 * brace
            impactPoint.set(x, 0.16 + b.elevation(x, z), -z)
            const w = locked ? 0.083 + 0.22 * power ** 3 : 0.043
            beam.scale.setScalar(w)
            laser.color.setHex(tint)
            flare.material.color.setHex(tint)
            flare.scale.setScalar(3.2 + power * 4)
          }
          explosion.visible = age < 22
          if (explosion.visible) {
            explosion.position.set(b.blast.x, b.elevation(b.blast.x, b.blast.z), -b.blast.z)
            const u = 1 - smooth(age / 22)
            flame.scale.setScalar(0.52 + 2.7 * (1 - u))
            shock.scale.set(1 - u * 0.58, u, 1 - u * 0.58)
            shock.position.y = 0.87 * u
            scorch.opacity = 0.63 * u
            casing.visible = !reduced && b.lastBlast === b.lastHit
            if (casing.visible) {
              const d = age / 22
              for (let i = 0; i < 12; i++) {
                const a = (tau * i) / 12
                const r = 0.94 + d * (1.55 + (i % 3))
                const y = 0.43 + d * (5 + (i % 4) - 5 * d)
                matrix.makeRotationFromEuler(spin.set(a + d * 4, a - d * 2.4, i + d * 3))
                casing.setMatrixAt(
                  i,
                  matrix.scale(scale.setScalar(u)).setPosition(r * Math.sin(a), y, r * Math.cos(a)),
                )
              }
              casing.instanceMatrix.needsUpdate = true
            }
          }
          debris(b.blast.x, 0.53, -b.blast.z, reduced || b.lastBlast === b.lastHit ? 1 : age / 49, 5)
        }
      }
      case 'kepler': {
        const ice = add(
          parts,
          new T.Mesh(
            new T.CircleGeometry(arenaRadius, 80),
            new T.MeshBasicMaterial({ transparent: true, opacity: 0.23, color: 0x78dcff, depthWrite: false }),
          ),
          0,
          0.07,
        )
        ice.rotation.x = -Math.PI / 2
        const track = hoop(parts, blue, 8.5, 0.045, 0.11)
        track.position.z = 2
        const dangerIce = metal(0xf4174a, 0.19, 0.26)
        dangerIce.emissive.setHex(0x910e24)
        const shards = Array.from({ length: 6 }, (_, i) => {
          const g = add(parts, new T.Group()),
            mat = i % 2 ? scarlet : blue
          if (i % 2) {
            for (const sign of [-1, 1]) {
              const spike = add(g, new T.Mesh(new T.OctahedronGeometry(1), dangerIce), sign * 0.38, 1.03)
              spike.scale.set(0.51, 1.56, 0.54)
              spike.rotation.z = -sign * 0.44
              box(g, mat, 0.19, 1.58, 0.2, 0, 1.08, 0.54, 0.055).rotation.z = sign * 0.76
            }
          }
          hoop(g, mat, 1.45, 0.055, 0.15)
          halo(g, i % 2 ? 0xff3049 : 0x00ddff, 5, 0.65, 0, 1.1)
          batch(g)
          if (!(i % 2)) add(g, relay.clone(), 0, 1.5)
          return g
        })
        return ({ boss: b }, time, _, reduced) => {
          // Keep the orbit readable while the shield is up, but retract
          // both colors until skating through them counts again.
          const rise = b.resting ? (reduced ? 0 : smooth(1 - (b.restUntil - b.age) / 32)) : 1
          const blue = b.resting
            ? 0
            : reduced
              ? Number(b.phase >= iceTicks)
              : smooth(1 - (iceTicks - b.phase) / 32)
          track.visible = b.lift < 0.055
          ice.material.opacity = 0.23 * (1 - smooth(b.lift / 0.35))
          shards.forEach((s, i) => {
            const q = b.crystal(i)
            s.visible = !b.switching && !b.broken.has(i)
            s.scale.y = 0.1 + (i % 2 ? rise : blue) * 0.9
            s.position.set(q.x, b.elevation(q.x, q.z), -q.z)
            if (!(i % 2)) s.rotation.y = reduced ? 0 : time * 2
          })
        }
      }
      case 'maxwell':
      case 'pascal': {
        const wall = pressureWall(parts, level === 'maxwell')
        const valve = level === 'maxwell' ? add(parts, new T.Group()) : undefined
        const dial = bright(0x54deff)
        if (valve) {
          hoop(valve, black, valveRadius, 0.16)
          hoop(valve, dial, valveRadius, 0.073, 0.12)
          for (let i = 0; i < 8; i++) {
            const angle = (tau * i) / 8
            box(
              valve,
              dial,
              0.13,
              0.06,
              0.47,
              1.94 * Math.sin(angle),
              0.07,
              1.94 * Math.cos(angle),
            ).rotation.y = angle + 0.41
          }
          batch(valve)
        }
        const secondWall = level === 'maxwell' ? pressureWall(parts, true) : undefined
        const piston = add(parts, new T.Group())
        const crown = add(piston, new T.Group())
        drum(piston, black, 1.94, 0.27, 0.12, 12)
        drum(crown, steel, 1.83, 0.5, 0, 12)
        drum(crown, black, 1.5, 0.04, 0.26, 12)
        hoop(crown, glow, 1.71, 0.105, 0.29)
        arrows(crown, 0, 0.29, 0.45, 0, glow)
        for (let i = 0; i < 8; i++) {
          const a = (i * tau) / 8
          box(
            crown,
            i % 2 ? steel : glow,
            0.26,
            1.53,
            0.32,
            1.24 * Math.sin(a),
            -0.81,
            1.24 * Math.cos(a),
          ).rotation.y = a
        }
        batch(crown)
        const eye = eyeSight(parts, gold)
        const jet = impact(parts, mint)
        const focus = halo(parts, gold, 6, 0.45)
        if (level === 'pascal') {
          const head = core.getObjectByName('pascalHead')!
          // Track the lens through the backswing. At launch the press
          // squares up over the piston and brings this point to the rider.
          alignSight = () => {
            if (!parts.visible || !eye.visible) return
            head.updateMatrix()
            eye.position.set(0, 0.02, 2.46).applyMatrix4(head.matrix).applyMatrix4(core.matrix)
            focus.position.copy(eye.position)
          }
        }
        const landing = target(parts, 1.8, mint)
        return (g, time, back, reduced) => {
          const b = g.boss
          const d = b.front,
            side = b.beamAxis === 'x'
          const reversed = b.volley.some((q) => q.parried)
          if (valve) {
            valve.visible =
              b.crossfire && !b.crossed && !b.resting && !b.switching && !b.defeated && !reversed
            valve.position.y = b.elevation(0, 0) + 0.1
            dial.color
              .setHex(b.valveOpen ? mint : g.coherence.popReady ? gold : 0x47c7ff)
              .multiplyScalar(b.valveOpen ? 2 : 0.86)
            valve.scale.y = b.valveOpen ? 2 : 1
          }
          wall(
            d,
            side,
            !reversed && b.contactAge >= 0 && !(b.crossed & 1),
            b.beamDirection,
            b.phase,
            reduced ? 0 : time,
          )
          secondWall?.(
            b.crossFront,
            !side,
            !reversed && b.crossfire && b.contactAge >= 0 && !(b.crossed & 2),
            b.crossDirection,
            b.phase,
            reduced ? 0 : time,
          )
          const jumping = level === 'pascal'
          piston.visible = eye.visible = focus.visible = jumping
          if (jumping) {
            const pad = b.piston
            const exposed = b.launched && b.launchAge < 130 && !g.ground
            const lift =
              b.launched && !reduced ? smooth(b.launchAge / 7) * (1 - smooth((b.launchAge - 7) / 31)) : 0
            piston.visible = !b.switching && !b.resting && b.lift < 0.13 && b.contactAge >= 24
            piston.position.set(pad.x, b.elevation(pad.x, pad.z), -pad.z)
            crown.position.y = 0.12 + lift * 1.52
            const ready = piston.visible
            landing(
              ready,
              pad.x,
              -pad.z,
              time,
              exposed ? 0 : 1,
              false,
              0.435 + lift * 1.52 + piston.position.y,
            )
            jet(pad.x, 0.54, -pad.z, b.launched && !reduced ? b.launchAge / 44 : 1, 3.8)
            eye.rotation.x = -0.21
            eye.visible = focus.visible = ready && (reduced || b.contactAge >= 34)
            eye.scale.setScalar((exposed ? 1.52 : 1.44) * (reduced ? 1 : smooth((b.contactAge - 34) / 18)))
            eye.material.uniforms.locked.value = !!g.eyeLanding?.hit
            focus.material.opacity = exposed ? 0.63 : 0.25
          }
        }
      }
      case 'turing': {
        const crown = add(parts, new T.Group())
        // A dark enamel face separates the mint crown from the gold
        // antennae, even when it passes in front of the neon scenery.
        const seal = new T.Mesh(new T.CircleGeometry(1.43, 8), bright(0x04152c))
        add(crown, seal, 0, 0, -0.29)
        add(crown, new T.Mesh(new T.RingGeometry(1.37, 1.45, 8), glow), 0, 0, -0.25)
        for (const s of [-1, 0, 1]) {
          const h = s ? 0.84 : 1.33
          box(crown, glow, 0.35, h, 0.31, s * 0.62, 0, 0, 0.05).rotation.z = -s * 0.36
          add(crown, new T.Mesh(new T.OctahedronGeometry(0.19), glow), s * 0.84, h * 0.5 + 0.12)
        }
        box(crown, glow, 1.56, 0.24, 0.35, 0, -0.5, 0, 0.04)
        add(crown, new T.Mesh(new T.OctahedronGeometry(0.21), yellow), 0, -0.29, 0.25)
        halo(crown, mint, 6, 0.33, 0, 0, -0.33)
        batch(crown)
        const decoyMaterials = new Map<T.MeshStandardMaterial, T.MeshStandardMaterial>()
        const moths = Array.from({ length: 3 }, () => {
          const body = add(parts, core.clone())
          const wings = ['Left', 'Right'].map((s) => body.getObjectByName('turing' + s)!)
          // The normal materials share the guardian's hit shader. During
          // recoil, switch only the two decoys to darker shells so
          // the contact flash always belongs to the struck moth.
          const shell: { mesh: T.Mesh; active: T.Material; dim: T.MeshStandardMaterial }[] = []
          body.traverse((mesh) => {
            if (!(mesh instanceof T.Mesh) || !(mesh.material instanceof T.MeshStandardMaterial)) return
            const active = mesh.material
            let dim = decoyMaterials.get(active)
            if (!dim) {
              dim = active.clone()
              dim.color.multiplyScalar(0.29)
              dim.emissive.multiplyScalar(0.16)
              decoyMaterials.set(active, dim)
            }
            shell.push({ mesh, active, dim })
          })
          return {
            body,
            wings,
            shell,
            shadow: contactShadow(parts, 5.8, 2.9),
            mark: target(parts, 2, mint),
            gust: impact(parts, mint),
          }
        })
        return ({ boss: b, p }, time, back, reduced) => {
          core.visible = back.visible = false
          // The next shuffle chooses a different leader on the very
          // frame a hit lands. Keep the crown at the struck position
          // through recoil before showing the next round's leader.
          const ready = b.phase >= shuffled
          const hit = b.act !== 2 && b.contactAge < 42
          const struck = 1 - smooth((b.contactAge - 22) / 20)
          const revealNext = smooth((b.contactAge - 42) / 18)
          // After a miss let the player see the crown start moving.
          const fade = reveal + (b.attempts ? (shuffled - reveal) / 3 : 0)
          const opening = 1 - smooth((b.phase - fade + 8) / 17)
          const flutter = ready && !reduced ? 1 - smooth((b.phase - shuffled - 10) / 32) : 0
          // A breakpoint hit belongs to the core, not one of the moths.
          const show = b.act === 2 ? 0 : b.switching ? struck : Math.max(struck, opening * revealNext)
          crown.visible = show > 0 && !b.charging
          crown.scale.setScalar(show)
          // Crossing moths fly over the pair moving one slot. Keep both
          // flights clear of 07, and land exactly on the playable rings.
          const flying = b.phase > reveal && !ready
          const duration = shuffled - reveal
          const air = flying ? Math.abs(Math.sin(((b.phase - reveal) / duration) * Math.PI)) : 0
          const lift = smooth((b.phase - reveal) / 22) * smooth((shuffled - b.phase) / 22)
          // Perch above the floor rings rather than covering 07 during
          // takeoff. Spread the wings as the attack window opens.
          const perch = smooth((b.phase - shuffled + 39) / 39) + 1 - smooth(b.contactAge / 38)
          // Fold all three sets of wings on the upstroke. The downbeat
          // blows a ring of dust off each pad on its first playable tick.
          const beatAge = b.phase - shuffled
          const coil = reduced ? 0 : smooth((beatAge + 47) / 25) * (1 - smooth((beatAge + 12) / 12))
          const land = reduced ? 0 : smooth((beatAge + 10) / 10) * (1 - smooth(beatAge / 17))
          const rightToLeft = b.hits === 1
          moths.forEach(({ body, wings, shadow, mark, gust, shell }, i) => {
            const q = b.moth(i)
            const winner = hit ? q.x === b.impact.x : i === b.real
            const display = winner ? show : 0
            const fleeing = hit && !winner
            for (const { mesh, active, dim } of shell) mesh.material = fleeing ? dim : active
            const panic = !reduced && fleeing ? Math.sin(Math.PI * smooth(b.contactAge / 42)) : 0
            const escape = Math.sign(q.x - b.impact.x) || (i === 0 ? -1 : 1)
            const high = flying ? Math.max(0, ((q.z - 1) * (rightToLeft ? 1 : -1)) / 3) : 0
            const recoil = reduced || !hit || !winner ? 0 : Math.sin(Math.PI * clamp(b.contactAge / 43))
            const beat = reduced ? 0 : Math.sin(time * 11 + i * 2)
            // The moths observe the breakpoint fight from the far rim.
            // Keep them clear of 07 and the actionable core markers.
            const retreat = b.act === 2 ? smooth((b.age - b.actAt) / 38) : 0
            const x = q.x * (1 + 0.19 * air + retreat * 0.45) + escape * panic * 1.28
            const z = 1 + 0.57 * lift + 4.76 * high + 1.28 * coil + panic * 2.52 + retreat * 8
            body.position.set(
              x,
              2.31 +
                1.46 * coil -
                0.86 * land +
                1.24 * perch +
                0.17 * beat +
                0.91 * lift +
                2.52 * high +
                b.elevation(x, z) +
                0.53 * display +
                recoil * 1.24 +
                panic * 2.65,
              -z - recoil * 0.84,
            )
            if (fleeing) body.position.y = Math.max(body.position.y, 3.25 + panic)
            body.rotation.set(
              -0.37 - recoil * 0.52 - 0.38 * coil + 0.19 * land,
              0.5 * Math.atan2(p.x - b.center.x - x, Math.max(5, z + b.center.z - p.z)) -
                escape * 0.62 * panic,
              0.11 * beat + (reduced ? 0 : air * (i - 1) * 0.28) - recoil * 0.73 - escape * 0.61 * panic,
            )
            body.scale.setScalar(
              0.54 - 0.17 * retreat + 0.06 * display + 0.085 * recoil - 0.042 * air - 0.102 * panic,
            )
            body.scale.y *= 1 + 0.18 * coil - 0.26 * land
            body.scale.x *= 1 - 0.14 * coil + 0.15 * land
            gust(q.x, 0.16, -q.z, reduced ? 1 : beatAge / 29, 2.02)
            shadow(x, -z, body.position.y)
            mark(ready, q.x, -q.z, time, clamp(1 - (b.phase - shuffled) / 360), false, 0.17, 0xba6cfa)
            if (winner) {
              crown.position.set(x, body.position.y + 3.64, -z)
              crown.rotation.set(-0.41, 0, 0.08 * beat)
            }
            wings.forEach((wing, j) => {
              const side = j ? 1 : -1
              wing.rotation.set(
                0,
                side * (0.66 * beat + 0.34 * air + 0.97 * coil + 0.72 * panic * Math.cos(time * 36)),
                side *
                  (0.16 * beat +
                    0.72 * display +
                    0.35 * perch +
                    0.48 * coil -
                    0.73 * land +
                    0.94 * panic +
                    (winner ? flutter * 0.4 * Math.sin(time * 25) : 0)),
              )
            })
          })
        }
      }
    }
  }
  const update = build()
  const conduit = level === 'ampere' ? arc(arena, mint) : undefined
  const summon = level === 'ampere' ? arc(arena, 0xff882c) : undefined
  const pipes = level === 'fermi' ? wings.map(() => arc(arena, 0xb5ff45)) : undefined
  const source = new T.Vector3(),
    destination = new T.Vector3()
  const counterplay = counterplayArt(arena, level, wings)
  return (g, time, back, reduced = false) => {
    const b = g.boss
    // The moths themselves live in the moving target group. Leave their
    // silhouettes and the gold towers visible while the weapons are idle.
    parts.visible =
      b.active &&
      // Keep Turing's moths and Volta's summoning arcs during Kernel Panic.
      (b.act !== 2 || level === 'turing' || level === 'volta') &&
      (!b.charging || level === 'turing' || level === 'blackwell') &&
      (!b.defeated || b.contactAge < 0 || (level === 'blackwell' && b.age - b.lastBlast < 22))
    perform(g, time, back, reduced, () => {
      if (!reduced && !['kepler', 'maxwell', 'rubin'].includes(level) && (!b.defeated || b.contactAge < 0))
        gesture(g, core, wings, time)
      update(g, time, back, reduced)
    })
    if (conduit && summon) {
      const live = cores[b.panic?.live ?? -1]
      const powered = b.active && b.act === 2 && !b.switching && !!live
      if (powered) {
        const head = core.getObjectByName('ampereHead')!
        head.updateWorldMatrix(true, false)
        arena.worldToLocal(source.set(0, 0, 1.95).applyMatrix4(head.matrixWorld))
        destination.set(live.x, b.elevation(live.x, live.z) + 1, -live.z)
      }
      conduit(powered, source, destination, reduced ? 0 : time, 0.096, 0.24)
      // Keep the mint link on the core while the visor powers up a guard.
      const guard = powered && !reduced && summoningGuard(g)
      if (guard) destination.set(guard.p.x - b.center.x, guard.p.y - b.center.y + 0.8, b.center.z - guard.p.z)
      summon(!!guard, source, destination, time, 0.085, 0.34)
    }
    // Each side of the organ calls a guard during the relay. The final
    // swarm has one captain, so only light the first pipe for that call.
    pipes?.forEach((bolt, i) => {
      const guard = b.act === 2 && b.panic?.foes[i]
      const live =
        !!guard &&
        !guard.dead &&
        guard.seen >= 0 &&
        g.tick - guard.seen < 26 &&
        !reduced &&
        (i === 0 || b.panic?.style === 'relay')
      if (live) {
        arena.worldToLocal(wings[i].localToWorld(source.set(0, 0, 1)))
        destination.set(guard.p.x - b.center.x, guard.p.y - b.center.y + 0.8, b.center.z - guard.p.z)
      }
      bolt(live, source, destination, time + i, 0.075, 0.26)
    })
    alignSight?.()
    counterplay(g, time, reduced)
  }
}
