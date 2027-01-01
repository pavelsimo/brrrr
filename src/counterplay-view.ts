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
import { hazard, parryTicks, volleyParryTicks } from './counterplay.ts'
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
    case 'kepler':
      // A hot fin stack drops onto the marked spot. Keep the seams
      // luminous so the projectile reads against both the ice and the wall.
      box(shape, black, 1.66, 0.35, 1.5, 0, -0.52, 0, 0.115)
      box(shape, hot, 1.69, 0.105, 1.53, 0, -0.39, 0, 0.05)
      for (let i = -2; i <= 2; i++) {
        box(shape, casing, 0.213, 1.13, 1.35, i * 0.334, 0.18, 0, 0.064)
        box(shape, rim, 0.117, 0.086, 1.26, i * 0.334, 0.749, 0, 0.04)
      }
      break
    case 'hopper': {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.256
        const tip = add(
          shape,
          new T.Mesh(new T.OctahedronGeometry(1), copper),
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
      add(shape, new T.Mesh(new T.IcosahedronGeometry(0.86, 1), metal(0x166ae8, 0.25, 0.19)))
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6
        add(
          shape,
          new T.Mesh(new T.CapsuleGeometry(0.26, 1.41, 3, 7), i % 2 ? cold : steel),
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

// Leave the middle of the guard clear. Only the grazing angles catch
// the hex pattern, so 07's face and the cue stay legible in a close-up.
function deflector(parent: T.Group) {
  const uniforms = { strength: { value: 0 }, time: { value: 0 } }
  const pane = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec3 direction, n;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        direction=-mv.xyz;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec3 direction, n;
      uniform float strength, time;
      void main(){
        vec3 normal=normalize(n);
        float rim=1.-clamp(dot(normal,normalize(direction)),0.,1.);
        vec2 p=normal.xy*4.2;
        vec2 cell=vec2(1.,1.73205);
        vec2 a=mod(p,cell)-.5*cell;
        vec2 b=mod(p+.5*cell,cell)-.5*cell;
        vec2 q=abs(dot(a,a)<dot(b,b)?a:b);
        float line=smoothstep(.42,.49,max(q.x,dot(q,vec2(.5,.866))));
        float wave=pow(.5+.5*cos(p.y-time*6.),4.);
        vec3 color=mix(vec3(.005,.36,.95),vec3(.13,1.5,.9),rim);
        float light=rim*(.25+.83*rim+.72*line+.54*wave);
        gl_FragColor=vec4(color*light+vec3(.8)*pow(rim,5.),strength);
        #include <colorspace_fragment>
      }`,
  })
  const bubble = add(parent, new T.Mesh(new T.SphereGeometry(1.62, 32, 20), pane))
  bubble.renderOrder = 5
  const band = add(parent, new T.Group(), 0, -0.75)
  for (let i = 0; i < 4; i++) {
    const segment = new T.TorusGeometry(1.07, 0.049, 6, 16, 1.23)
    add(band, new T.Mesh(segment, cold)).rotation.set(Math.PI / 2, 0, (i * Math.PI) / 2)
  }
  batch(band)
  return (time: number, open: boolean, aiming: boolean, pulse: number) => {
    uniforms.time.value = time
    uniforms.strength.value = (open ? 0.94 : 0.22 + pulse * 0.76) * (aiming ? 0.25 : 1)
    band.visible = !open
    band.scale.setScalar((aiming ? 0.68 : 1) + pulse * 0.62)
    band.rotation.y = time * 2
  }
}

export function counterplayArt(parent: T.Group, level: Level, wings: T.Object3D[]) {
  const prototype = projectile(level)
  const electric = level === 'volta' || level === 'blackwell'
  const root = add(parent, new T.Group())
  const burst = impact(root, mint)
  const shield = add(root, new T.Group())
  const guard = deflector(shield)
  const flash = halo(shield, mint, 5, 0)
  function makeVolley() {
    const slot = add(root, new T.Group())
    const mark = target(slot, 1, red, true)
    const cross = add(slot, new T.Group())
    const white = bright(0xfff8d7, 1.4)
    for (const sign of [-1, 1]) {
      box(cross, black, 0.2, 0.012, 1.25, 0, 0.175, 0).rotation.y = (sign * Math.PI) / 4
      box(cross, white, 0.094, 0.015, 1.13, 0, 0.194, 0).rotation.y = (sign * Math.PI) / 4
    }
    batch(cross)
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
    return (g: Game, time: number, still: boolean) => {
      const b = g.boss,
        shot = b.volley[0]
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
      const available = (!b.deflecting && !b.recharging) || (b.prismCharging && b.socket.high)
      const imminent = available && (inside || b.prismCharging) && !fired && -age <= volleyParryTicks
      const protectedSpot = level === 'ampere' && g.mega && Math.hypot(playerX - x, playerZ - z) < radius
      const tint = ready || parried || protectedSpot ? mint : imminent ? 0xff9a18 : red
      cross.position.set(x, b.lift, -z)
      cross.scale.set(radius, 1, radius)
      const reveal = level === 'ampere' ? T.MathUtils.smoothstep(b.contactAge, 15, 27) : 1
      const clear = g.p.y - b.center.y > shot.height
      const strength = protectedSpot ? 0.22 : inside && !clear ? 1 : 0.32 + u * u * 0.56
      cross.visible = !fired && reveal > 0 && tint !== mint
      mark(
        !fired && reveal > 0,
        x,
        -z,
        time,
        u,
        !ready && (!clear || !inside),
        b.lift + 0.172,
        tint,
        reveal * strength,
        radius,
      )
      blast(x, 0.56, -z, still || parried ? 1 : age / 41, radius)
      const returnFlight = parried ? clamp(age / 37) : 0
      const rise = level === 'maxwell'
      const flight = parried ? 1 - returnFlight : clamp(1 + age / Math.min(78, land - start))
      const size = fired
        ? 1 - T.MathUtils.smoothstep(age, parried ? 25 : 3, parried ? 37 : 24)
        : T.MathUtils.smoothstep(u, 0.12, 0.43)
      const s = size * reveal * 0.9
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
        shape.scale.set(s, s * 1.5, s)
        shape.rotation.y = time * 2
      } else {
        const arcHeight = electric ? 1.12 : 3.64
        const height = 4 * (1 - flight) + 0.86 * flight + arcHeight * 4 * flight * (1 - flight)
        const origin = parried && level === 'maxwell' ? 0 : fromX
        shape.position.set(origin + (x - origin) * flight, height, -fromZ + (fromZ - z) * flight)
        // Hold each round on the moving weapon until release. Freeze
        // the launch point so follow-through can't drag the shot back.
        if ((level === 'tesla' || level === 'kepler') && !parried && age < 0) {
          const frost = level === 'kepler'
          // Frostbite releases the heat sink as the fans scissor forwards.
          const travel = frost ? clamp(1 + age / (land - start - 28)) : flight
          const side = frost ? (b.damage ? 1 : -1) : b.damage > 0 && b.damage < b.pips - 1 ? 1 : -1
          if (!travel || loaded !== shot) {
            const wing = wings[side < 0 ? 0 : 1]
            const body = wing.parent!
            wing.updateMatrix()
            body.updateMatrix()
            if (frost) muzzle.set(side * 2.53, 0, 0.9)
            else muzzle.set(side * 1.61, -2.62, 1.66)
            muzzle.applyMatrix4(wing.matrix).applyMatrix4(body.matrix)
            loaded = shot
          }
          const arc = 4 * travel * (1 - travel)
          shape.position.set(
            T.MathUtils.lerp(muzzle.x, x, travel) + side * arc * 0.61,
            T.MathUtils.lerp(muzzle.y, 0.86, travel) + arc * 2.51,
            T.MathUtils.lerp(muzzle.z, -z, travel),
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
        shape.rotation.y = time * 3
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
  }
  const drawVolley = makeVolley()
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
    if (shield.visible) guard(time, open, !!g.eyeLanding, pulse)
    flash.material.opacity = 0.6 * pulse
    burst(x, y, z, still ? 1 : parry / 43, 3.8)
    drawVolley(g, time, still)
  }
}
