import * as T from 'three'
import {
  add,
  batch,
  black,
  box,
  bright,
  copper,
  drum,
  halo,
  hoop,
  metal,
  mint,
  steel,
  tau,
} from './geometry.ts'
import { impact, contactShadow } from './boss-effects.ts'
import { arc, target } from './boss-signals.ts'
import { clamp } from './boss.ts'
import { hazard, parryTicks } from './counterplay.ts'
import type { Game } from './sim.ts'
import type { Level } from './levels.ts'

const red = 0xff2442
const hot = bright(red, 1.65)
const rim = bright(0xffaf55, 1.6)
const cold = bright(mint, 1.65)
const casing = metal(0xbc202b, 0.38, 0.24)

// A single batched prototype per guardian. The four moving pieces share
// geometry and only the active attacks submit draw calls.
function projectile(level: Level) {
  const shape = new T.Group()
  switch (level) {
    case 'hopper':
    case 'kepler': {
      const frost = level === 'kepler'
      for (let i = 0; i < 5; i++) {
        const a = i * 1.256
        const tip = add(
          shape,
          new T.Mesh(new T.OctahedronGeometry(1), frost ? casing : copper),
          Math.cos(a) * 0.59,
          -0.32,
          Math.sin(a) * 0.59,
        )
        tip.scale.set(0.53, 1.23 + (i % 2) * 0.34, 0.58)
        tip.rotation.set(-0.6 * Math.sin(a), a, 0.6 * Math.cos(a))
      }
      add(shape, new T.Mesh(new T.OctahedronGeometry(1), hot)).scale.set(0.54, 1.63, 0.54)
      hoop(shape, rim, 0.88, 0.068, -0.46)
      break
    }
    case 'fermi':
    case 'rubin':
      drum(shape, black, 0.79, 0.37, 0, 12)
      hoop(shape, hot, 0.99, 0.14)
      hoop(shape, rim, 0.56, 0.075, 0.19)
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6
        box(shape, casing, 0.55, 0.31, 0.89, Math.sin(a), 0, Math.cos(a), 0.08).rotation.y = a + 0.6
        box(shape, hot, 0.13, 0.25, 0.85, Math.sin(a) * 1.13, 0.09, Math.cos(a) * 1.13).rotation.y = a + 0.61
      }
      break
    case 'tesla':
    case 'volta':
    case 'blackwell':
      add(shape, new T.Mesh(new T.IcosahedronGeometry(0.66, 1), level === 'volta' ? rim : black))
      for (let i = 0; i < 3; i++) hoop(shape, hot, 0.94, 0.08, 0, false).rotation.set(0.6, (i * tau) / 3, 0.2)
      break
    case 'maxwell':
      add(shape, new T.Mesh(new T.IcosahedronGeometry(0.86, 0), casing))
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6
        add(
          shape,
          new T.Mesh(new T.ConeGeometry(0.38, 2.4, 5), i % 2 ? hot : rim),
          0.5 * Math.sin(a),
          0.78,
          0.5 * Math.cos(a),
        ).rotation.z = 0.15 * Math.cos(a)
      }
      break
    case 'ada':
    case 'turing':
      for (const s of [-1, 1]) {
        box(shape, casing, 0.74, 1.96, 0.28, s * 0.38, 0, 0, 0.13).rotation.z = -0.42 * s
        box(shape, hot, 0.18, 2, 0.34, s * 0.62, -0.06, 0, 0.06).rotation.z = -0.42 * s
      }
      add(shape, new T.Mesh(new T.OctahedronGeometry(0.42), rim)).scale.y = 2.86
      break
    case 'ampere':
    case 'pascal':
      drum(shape, steel, 1.1, 1.55, 0, 8)
      drum(shape, black, 1.22, 0.45, -0.58, 8)
      for (const y of [-0.68, 0.56]) hoop(shape, hot, 1.14, 0.115, y)
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8
        box(
          shape,
          i % 2 ? casing : rim,
          0.45,
          1.2,
          0.26,
          Math.sin(a) * 1.06,
          0,
          Math.cos(a) * 1.06,
          0.07,
        ).rotation.y = a
      }
      drum(shape, casing, 0.71, 0.18, 0.84, 8)
      break
  }
  batch(shape)
  return shape
}

export function counterplayArt(parent: T.Group, level: Level, wings: T.Object3D[]) {
  const prototype = projectile(level)
  const electric = level === 'volta' || level === 'blackwell'
  const root = add(parent, new T.Group())
  const burst = impact(root, mint)
  const shield = add(root, new T.Group())
  const pane = new T.MeshBasicMaterial({
    color: mint,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  add(shield, new T.Mesh(new T.IcosahedronGeometry(1.6, 1), pane))
  const shieldRim = hoop(shield, cold, 1.47, 0.062)
  // The travelling rim reads as an open parry. Once a guard is banked,
  // keep it below the visor so the player remains visible in profile.
  const flash = halo(shield, mint, 5, 0)
  const slots = Array.from({ length: 4 }, () => {
    const slot = add(root, new T.Group())
    const area = add(slot, new T.Group())
    const mark = target(area, 1, red)
    const shape = add(root, prototype.clone())
    const lastScale = new T.Vector3()
    let caster: Game['boss'] | undefined,
      released = -1000
    const light = halo(slot, red, 4.6, 0.59)
    const contact = contactShadow(slot, 3.8, 3.8)
    const blast = impact(slot, red)
    const spark = electric ? arc(slot, 0xff463c) : undefined
    const emitter = new T.Vector3()
    const muzzle = new T.Vector3()
    let loaded: Game['boss']['volley'][number] | undefined
    return (g: Game, i: number, time: number, still: boolean) => {
      const b = g.boss,
        shot = b.volley[i]
      slot.visible = !!shot && b.phase < shot.land + 41
      if (!slot.visible) {
        // A counterstrike cancels the threat immediately. Let the actual
        // shell collapse in flight while its warning and shadow go out.
        const elapsed = b.age - released
        shape.visible = !still && caster === b && elapsed >= 0 && elapsed < 16
        if (shape.visible)
          shape.scale.copy(lastScale).multiplyScalar(1 - T.MathUtils.smoothstep(elapsed, 0, 16))
        return
      }
      const { x, z, fromX, fromZ, radius, land, start, parried } = shot
      const age = b.phase - land
      const u = clamp((b.phase - start) / (land - start))
      const fired = age >= 0
      const playerX = g.p.x - b.center.x,
        playerZ = g.p.z - b.center.z
      const inside = hazard(b, g, shot, playerX, playerZ)
      const ready = inside && !fired && b.covers(shot)
      const imminent = inside && !fired && -age <= parryTicks
      const protectedSpot =
        ((level === 'blackwell' && b.targetedTower >= 0) || (level === 'ampere' && g.mega)) &&
        Math.hypot(playerX - x, playerZ - z) < radius
      const tint = ready || parried || protectedSpot ? mint : imminent ? 0xff9a18 : red
      area.position.set(x, b.lift, -z)
      area.scale.set(radius, 1, radius)
      const reveal =
        level === 'hopper'
          ? T.MathUtils.smoothstep(b.contactAge, 26, 48)
          : level === 'ampere'
            ? T.MathUtils.smoothstep(b.contactAge, 15, 27)
            : level === 'kepler'
              ? T.MathUtils.smoothstep(b.contactAge, 5, 24)
              : 1
      const clear = g.p.y - b.center.y > shot.height
      const strength = protectedSpot ? 0.22 : inside && !clear ? 1 : 0.32 + u * u * 0.56
      mark(!fired && reveal > 0, 0, 0, time, u, !clear || !inside, 0.172, tint, reveal * strength)
      blast(x, 0.56, -z, still || parried ? 1 : age / 41, radius)
      const returnFlight = parried ? clamp(age / 37) : 0
      const rise = level === 'hopper' || level === 'maxwell'
      const flight = parried ? 1 - returnFlight : clamp(1 + age / Math.min(78, land - start))
      const size = fired
        ? 1 - T.MathUtils.smoothstep(age, parried ? 25 : 3, parried ? 37 : 24)
        : T.MathUtils.smoothstep(u, 0.12, 0.43)
      const s = size * reveal * (level === 'blackwell' ? 0.63 : 0.9)
      shape.visible = light.visible = s > 0.012
      if (shape.userData.reflected !== parried) {
        shape.userData.reflected = parried
        shape.children.forEach((part, j) => {
          if (part instanceof T.Mesh)
            part.material = parried ? cold : (prototype.children[j] as T.Mesh).material
        })
      }
      shape.rotation.set(0, 0, 0)
      if (rise && !parried) {
        const depth = clamp((age + 30) / 30)
        shape.position.set(x, -1.7 + 2.9 * depth, -z)
        shape.scale.set(s, s * (level === 'maxwell' ? 1.5 : 1), s)
        shape.rotation.y = time * 2
      } else {
        const arcHeight = electric ? 1.12 : level === 'turing' ? 2 : 3.64
        const startY = level === 'turing' ? 2.9 : 4
        const height = startY * (1 - flight) + 0.86 * flight + arcHeight * 4 * flight * (1 - flight)
        const origin = parried && level === 'maxwell' ? 0 : fromX
        shape.position.set(origin + (x - origin) * flight, height, -fromZ + (fromZ - z) * flight)
        // Hold each round on the moving weapon until release. Freeze
        // the launch point so follow-through can't drag the shot back.
        const coil = level === 'tesla',
          rotor = level === 'rubin'
        if ((level === 'pascal' || level === 'kepler' || coil || rotor) && !parried && age < 0) {
          const ram = level === 'pascal'
          const side =
            coil || rotor
              ? b.damage > 0 && b.damage < b.pips - 1
                ? 1
                : -1
              : x < (ram ? b.piston.x : 0)
                ? -1
                : 1
          if (!flight || loaded !== shot) {
            const wing = wings[side < 0 ? 0 : 1]
            const body = wing.parent!
            wing.updateMatrix()
            body.updateMatrix()
            if (coil) muzzle.set(side * 1.61, -2.62, 1.66)
            else if (rotor) muzzle.set(i * 0.98 * side, 0, 1.09 + i * 0.65)
            else muzzle.set(side * (ram ? 1.8 : 2.4), ram ? -0.08 : 0.1, ram ? 3.1 : 0.86)
            muzzle.applyMatrix4(wing.matrix).applyMatrix4(body.matrix)
            loaded = shot
          }
          const arc = 4 * flight * (1 - flight)
          shape.position.set(
            T.MathUtils.lerp(muzzle.x, x, flight) + side * arc * (ram ? 1.62 : rotor ? 1.6 + i * 0.79 : 0.61),
            T.MathUtils.lerp(muzzle.y, 0.86, flight) + arc * (ram ? 1.95 : rotor ? 1.1 + i * 0.76 : 2.51),
            T.MathUtils.lerp(muzzle.z, -z, flight),
          )
        }
        if (level === 'ampere' && fromX && !parried && age < 0) {
          const wing = wings[fromX < 0 ? 0 : 1]
          wing.updateMatrix()
          emitter.set(1.7 * Math.sign(fromX), -0.58, 2.94).applyMatrix4(wing.matrix)
          const u = clamp(1 + age / 44)
          shape.position.set(
            T.MathUtils.lerp(emitter.x, x, u),
            T.MathUtils.lerp(emitter.y, 0.86, u) + u * (1 - u) * 7.5,
            T.MathUtils.lerp(emitter.z, -z, u),
          )
        }
        shape.scale.setScalar(s)
        shape.rotation.y = time * (level === 'rubin' ? 9 : 3)
        if (level === 'rubin') shape.rotation.x = 0.45
        if (level === 'kepler') shape.rotation.z = time * 3
      }
      caster = shape.visible ? b : undefined
      released = b.age
      lastScale.copy(shape.scale)
      contact(x, -z, fired || rise ? 100 : 10 * (1 - u))
      light.position.copy(shape.position)
      light.material.color.setHex(tint)
      light.material.opacity = 0.52 * size
      emitter.set(fromX, 4, -fromZ)
      spark?.(!still && u > 0.32 && age < 8, emitter, shape.position, time, 0.043 + u * u * 0.054, 0.31)
    }
  })
  return (g: Game, t: number, still: boolean) => {
    const b = g.boss
    root.visible = b.active && !b.defeated
    if (!root.visible) return
    const time = still ? 0 : t
    const x = g.p.x - b.center.x,
      y = g.p.y - b.center.y + 1,
      z = b.center.z - g.p.z
    const parry = b.age - b.lastParry
    shield.visible = b.deflecting || b.guard
    shield.position.set(x, y, z)
    const open = b.deflecting && parry > parryTicks
    const pulse = still ? 0 : 1 - T.MathUtils.smoothstep(parry, 0, 29)
    shieldRim.rotation.set(open ? 1.22 : Math.PI / 2, 0, 0)
    shieldRim.position.y = open ? 0 : -0.75
    shieldRim.scale.setScalar((open ? 1 : 0.74) + pulse * 0.57)
    pane.opacity = open ? 0.19 : 0.045 + pulse * 0.13
    flash.material.opacity = 0.6 * pulse
    burst(x, y, z, still ? 1 : parry / 43, 3.8)
    slots.forEach((draw, i) => draw(g, i, time, still))
  }
}
