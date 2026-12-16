import * as T from 'three'
import { add, batch, black, box, bright, drum, halo, hoop, metal, mint, tau } from './geometry.ts'
import { contactShadow, impact } from './boss-effects.ts'
import { target } from './boss-signals.ts'
import type { Game } from './sim.ts'

const rise = T.MathUtils.smoothstep
const red = 0xff2443,
  amber = 0xff9a18

// A thick, open wheel with a bright moving tread. Keep the hub, spokes
// and tread in one local frame so the turn is readable even head-on.
function rotor(parent: T.Group) {
  const rim = add(parent, new T.Group())
  const enamel = metal(0xff6317, 0.39)
  const brass = metal(0xffb33e, 0.64)
  const hot = bright(0xffb61b, 1.65)
  const hub = (mat: T.Material, radius: number, depth: number) => {
    drum(rim, mat, radius, depth, 0, 12).rotation.x = Math.PI / 2
  }
  hub(black, 0.53, 1.07)
  hub(brass, 0.44, 1.14)
  hub(hot, 0.26, 1.19)
  hoop(rim, black, 1.16, 0.29, 0, false).scale.z = 1.58
  for (const s of [-1, 1]) {
    hoop(rim, brass, 1.18, 0.145, 0, false).position.z = s * 0.39
    hoop(rim, hot, 1.08, 0.058, 0, false).position.z = s * 0.51
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    const x = Math.sin(a),
      y = Math.cos(a)
    if (i % 2 === 0) box(rim, brass, 0.21, 0.78, 0.51, x * 0.75, y * 0.75, 0, 0.05).rotation.z = -a
    box(rim, i % 3 ? enamel : black, 0.63, 0.28, 1, x * 1.35, y * 1.35, 0, 0.062).rotation.z = -a
    box(rim, hot, 0.19, 0.09, 1.03, x * 1.48, y * 1.48, 0, 0.03).rotation.z = -a
  }
  batch(rim)
  return { rim, hot }
}

export function flywheelView(parts: T.Group, core: T.Object3D, wings: T.Object3D[]) {
  const root = add(parts, new T.Group())
  const wheel = add(root, new T.Group())
  const { rim, hot } = rotor(wheel)
  const glow = halo(wheel, 0xff8825, 5, 0.44)
  const bounce = impact(root, amber)
  const shadow = contactShadow(root, 3.8, 3.6)
  const mark = target(root, 1.52, red)
  const guide = add(root, new T.Group())
  const line = new T.MeshBasicMaterial({
    color: red,
    transparent: true,
    depthWrite: false,
    opacity: 0.54,
    blending: T.AdditiveBlending,
  })
  for (let i = 0; i < 9; i++) box(guide, line, 0.11, 0.02, 0.068, 0, 0, (i + 0.5) / 9)
  batch(guide)
  const inverse = new T.Matrix4(),
    grip = new T.Vector3(),
    palm = new T.Vector3()
  return (g: Game, time: number, still: boolean) => {
    const b = g.boss
    const shot = b.wheel
    root.visible = !!shot
    if (!shot) return
    const { age: t, x, y, z, returned, aimX, aimZ } = shot
    const riseUp = rise(t, 0, 36)
    const wind = rise(t, 36, 72) * (1 - rise(t, 82, 99))
    const cast = rise(t, 82, 100) * (1 - rise(t, 102, 142))
    const panic = Number(returned)
    const flail = still ? 0 : panic * Math.sin(t * 0.41)
    const aim = Math.atan2(g.p.x - b.center.x, Math.max(5, 8.5 + b.center.z - g.p.z))
    const eye = b.slam
    core.position.set(
      eye.x * (1 - riseUp) - 0.58 * wind + 0.31 * flail,
      0.26 +
        3.94 * riseUp +
        (still ? 0 : 1.75 * Math.sin(Math.PI * riseUp)) +
        0.55 * wind -
        1.09 * cast +
        0.46 * panic,
      T.MathUtils.lerp(-eye.z, -8.5, riseUp) - 0.81 * wind + 1.52 * cast - 0.63 * panic,
    )
    core.rotation.set(
      T.MathUtils.lerp(-Math.PI / 2, -0.32, riseUp) - 0.17 * wind + 0.43 * cast - 0.18 * panic,
      aim * 0.64 * riseUp + 0.42 * wind - 0.48 * cast,
      0.27 * wind - 0.38 * cast + 0.19 * flail,
    )
    core.scale.set(1.15, 1.15 - 0.1 * cast, 0.66 + 0.46 * riseUp)
    // The hand has an off-centre pivot in guardians.glb. Solve its
    // translation in shoulder space, keeping the axle pinned to the palm.
    core.updateMatrix()
    inverse.copy(core.matrix).invert()
    const grasp = rise(t, 22, 40) * (1 - rise(t, 95, 111))
    wings.forEach((wing, i) => {
      const s = i ? 1 : -1
      wing.rotation.set(
        -0.15 * wind + 0.32 * cast,
        s * (0.39 * wind - 0.26 * cast + 0.58 * flail),
        s * (0.42 * wind - 0.65 * cast + 0.89 * panic) + 0.48 * flail,
      )
      wing.position.y += s * (0.45 * wind - 0.84 * cast) + panic + 0.65 * s * flail
      wing.position.z += s * (1.68 * cast - 0.31 * wind)
      if (i && grasp) {
        grip.set(x, y, -z - 0.63).applyMatrix4(inverse)
        palm.set(1.7, -0.58, 2.59).applyQuaternion(wing.quaternion)
        wing.position.lerp(grip.sub(palm), grasp)
      }
    })
    wheel.visible = t >= 36
    if (!wheel.visible) {
      bounce(0, 0, 0, 1, 0)
      guide.visible = false
      shadow(0, 0, 100)
      mark(false, 0, 0, time)
      return
    }
    // Fix the pressure ring at the bounce rather than letting it follow
    // the rolling tread. Both contacts lie on the locked throw line.
    const strike = t < 192 || shot.imminent ? 145 : 192
    const u = (strike - 96) / 96
    bounce(
      T.MathUtils.lerp(3, aimX, u),
      0.17,
      -T.MathUtils.lerp(6.9, aimZ, u),
      still || returned || shot.spent ? 1 : (t - strike) / 20,
      1.96,
    )
    const launched = t >= 96
    wheel.position.set(x, y, -z)
    wheel.scale.setScalar((0.25 + 0.75 * rise(t, 36, 48)) * (returned ? 1 : 1 - rise(t, 221, 242)))
    const heading = Math.atan2(aimX - 3, 6.9 - aimZ)
    wheel.rotation.set(-0.24 + 0.2 * cast, (0.94 + heading) * rise(t, 78, 105), 0, 'YXZ')
    rim.rotation.z = still ? 0 : (returned ? -1 : 1) * (t - 36) * (0.035 + 0.062 * rise(t, 36, 95))
    hot.color.setHex(returned ? mint : shot.imminent ? 0xffc329 : 0xffb61b).multiplyScalar(1.68)
    glow.material.color.setHex(returned ? mint : 0xff952d)
    shadow(x, -z, y)
    const startX = launched ? x : 3,
      startZ = launched ? z : 6.9
    const dx = aimX - startX,
      dz = startZ - aimZ
    const warning = t >= 48 && !returned && !shot.spent && (t < 192 || shot.imminent)
    const tint = shot.imminent ? amber : red
    guide.visible = warning
    if (warning) {
      guide.position.set(startX, 0.16, -startZ)
      guide.rotation.y = heading
      guide.scale.z = Math.hypot(dx, dz)
      line.opacity = t < 74 ? 0.31 : 0.64
      line.color.setHex(tint)
    }
    mark(warning, aimX, -aimZ, time, rise(t, 48, 192), t >= 74, 0.145, tint)
  }
}
