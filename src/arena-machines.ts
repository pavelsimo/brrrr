import * as T from 'three'
import { beamStart, socketCharge, type Boss } from './boss.ts'
import type { Game } from './sim.ts'
import { deckRadius } from './arena.ts'
import { windup } from './foes.ts'
import { contact } from './arena-joints.ts'
import { followThrough } from './arena-linkage.ts'
import { arc } from './boss-signals.ts'

const rise = T.MathUtils.smoothstep
const pulse = (t: number, a: number, b: number, c: number, d: number) => rise(t, a, b) * (1 - rise(t, c, d))
const turn = (v: number) => Math.atan2(Math.sin(v), Math.cos(v))

// When the ram passes between the camera and 07, cut a small window
// through the foreground armor. Project onto the player's sightline
// in view space so the window follows a jump without another render.
export function pilotWindow(core: T.Object3D) {
  const pilot = { value: new T.Vector3() }
  const patched = new Set<T.Material>()
  core.traverse((o) => {
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial) || patched.has(o.material))
      return
    const mat = o.material
    patched.add(mat)
    const compile = mat.onBeforeCompile
    const key = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => key + '-pilot'
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer)
      shader.uniforms.pilot = pilot
      shader.vertexShader =
        'uniform vec3 pilot; varying vec3 sight;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        vec3 rider=(viewMatrix*vec4(pilot,1.)).xyz;
        sight=vec3(mvPosition.xy*rider.z-mvPosition.z*rider.xy,mvPosition.z-rider.z);
      `,
        )
      shader.fragmentShader =
        'varying vec3 sight;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
        #include <clipping_planes_fragment>
        if (sight.z>-.12){
          float clear=length(sight.xy)/max(1.,vViewPosition.z);
          if(clear<1.58 && clear<1.04+.54*fract((gl_FragCoord.x+gl_FragCoord.y)*.25))discard;
        }
      `,
        )
    }
  })
  return pilot.value
}

// The ripped socket keeps its world transform for the first frame. The
// embedded part then belongs to the floor, including on replay seeks.
function wreck(fx: T.Group, panel: T.Mesh, s: number, coil: boolean, bull: boolean) {
  const part = panel.clone()
  fx.add(part)
  const p = new T.Vector3(),
    q = new T.Quaternion(),
    k = new T.Vector3()
  const dest = new T.Vector3(),
    spin = new T.Quaternion(),
    matrix = new T.Matrix4()
  const resting = new T.Euler(coil ? 1.39 : bull ? -0.41 : -1.22, 0, bull ? -s * 0.98 : s * 0.46, 'YXZ')
  const rotation = new T.Quaternion().setFromEuler(resting)
  const offset = new T.Vector3()
  if (coil) offset.set(s * 2.18, 2.4, 0.4)
  else if (bull) offset.set(s * 1.1, 1.08, 0.74)
  offset.applyQuaternion(rotation)
  const scale = coil ? 1.01 : bull ? 1.13 : 0.87
  let owner: Boss | undefined,
    last = -1
  part.visible = false
  return (b: Boss, limit: number, still: boolean) => {
    const h = b.contactAge
    const broken = b.damage > limit || (b.damage === limit && h >= 0)
    panel.visible = panel.visible && !broken
    part.visible = broken
    if (!broken) {
      owner = undefined
      return
    }
    const u = b.damage === limit && !still ? rise(h, 0, 66) : 1
    if (u < 1 && (owner !== b || last !== b.lastHit)) {
      owner = b
      last = b.lastHit
      panel.updateWorldMatrix(true, false)
      matrix.copy(fx.parent!.matrixWorld).invert().multiply(panel.matrixWorld).decompose(p, q, k)
    }
    const x = (bull ? 13.5 : coil ? 10.4 : 12.6) * s,
      z = bull ? 2.8 : coil ? 1.7 : 3.5
    let floor = b.elevation(x, -z)
    if (coil) {
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -1; dz <= 1; dz++) floor = Math.max(floor, b.elevation(x + dx, dz - z))
    }
    dest.set(x, floor + (coil ? 0.02 : bull ? 0.53 : 0.18), z).addScaledVector(offset, -scale)
    part.position.lerpVectors(p, dest, u)
    part.position.y += u * (1 - u) * (bull ? 9 : 10.5)
    part.quaternion.slerpQuaternions(q, rotation, u)
    spin.setFromAxisAngle(axis, s * u * Math.PI * 2)
    part.quaternion.premultiply(spin)
    part.scale.copy(k).lerp(dest.setScalar(scale), u)
  }
}
const axis = new T.Vector3(0, 0, 1)

export function machineRig(
  fx: T.Group,
  core: T.Object3D,
  head: T.Object3D,
  wings: T.Object3D[],
  frame: T.Object3D,
  pieces: T.Mesh[],
  level: 'tesla' | 'rubin' | 'maxwell',
) {
  const bull = level === 'maxwell',
    coil = level === 'tesla',
    rotor = level === 'rubin'
  const part = (n: string) => frame.getObjectByName(level + n) as T.Mesh
  const chest = part('Chest'),
    jaw = part('Jaw')
  const root = chest.position.clone()
  const tail = bull ? part('Tail') : undefined
  if (tail) {
    chest.add(tail)
    tail.position.sub(root)
  }
  const muzzle = bull ? contact(head) : undefined
  if (!coil) head.add(jaw)
  const belly = contact(chest)
  const arms = wings.map((wing, i) => {
    const n = i ? 'R' : 'L',
      s = i ? 1 : -1
    const palm = part('Palm' + n),
      guard = part('Guard' + n),
      foot = part('Foot' + n)
    wing.add(palm)
    palm.position.set(0, 0, 0)
    if (bull) head.add(guard)
    else {
      wing.add(guard)
      guard.position.set(0, 0, 0)
    }
    return {
      s,
      wing,
      palm,
      guard,
      foot,
      base: foot.position.clone(),
      wrist: contact(wing),
      ankle: contact(foot),
      drop: wreck(fx, guard, s, coil, bull),
      wire: rotor ? undefined : arc(fx, coil ? 0x54faff : 0x33caff),
    }
  })
  const blend = followThrough([core, head, ...wings])
  const tip = new T.Vector3(),
    ground = new T.Vector3(),
    origin = new T.Vector3()
  let previous: Boss | undefined,
    tick = -1,
    heading = 0
  return (g: Game, time: number, still: boolean, back: T.Group) => {
    const b = g.boss,
      h = b.contactAge,
      t = b.phase
    const damage = b.damage - Number(h < 0)
    const injured = damage >= (bull ? b.spec.hp + 1 : 1),
      bare = damage >= b.pips - 1
    const ko = still ? Number(b.clear) : b.collapse
    const fall = rise(ko, 0.08, 0.56)
    const hit = still ? 0 : pulse(h, 0, 9, 16, 56)
    const late = still ? 0 : pulse(h, 11, 38, 47, 83)
    const shock = still ? 0 : pulse(h, -26, -4, 0, 12)
    const idle = still ? 0 : Math.sin(time * 3.1)
    const age = b.age - b.plates.at
    const floor = !still && (b.resting || b.act === 2)
    const load = floor ? pulse(age, 0, 63, 78, 97) : 0
    const slam = floor ? pulse(age, 76, 97, 111, 164) : 0
    const mid = b.act === 2 ? rise(b.age - b.actAt, 0, 47) * (b.switching ? 1 - rise(h, 20, 110) : 1) : 0
    const px = g.p.x - b.center.x
    const aim = T.MathUtils.clamp(px / 9, -1, 1)
    const reveal = still ? 1 : rise(b.age + b.introAge, 2, coil ? 68 : 83)
    const vanish = 1 - rise(ko, 0.54, 0.91)
    const strength = Math.max(0.001, reveal * vanish)
    back.visible = false
    chest.position.copy(root)
    for (const piece of pieces) {
      piece.visible = strength > 0.001
      piece.scale.setScalar(strength)
      piece.rotation.set(0, 0, 0)
    }
    for (const { foot, base } of arms) foot.position.copy(base)
    let electric = 0
    let charging = false
    let step = 0
    if (bull) {
      // A low bellow, then the shoulders and horns drive the coolant wave.
      const lean = b.beamAxis === 'x' ? -b.beamDirection : 1
      const curl = Math.max(load, still ? 0 : pulse(t, 1, beamStart - 18, beamStart - 12, beamStart + 3))
      const ram = Math.max(
        slam,
        still ? 0 : pulse(t, beamStart - 14, beamStart + 3, beamStart + 10, beamStart + 52),
      )
      const hook = b.crossfire ? 0.34 : 1
      const roll = lean * (0.18 * curl - 0.2 * ram) * hook
      const dig = rise(t, beamStart - 1, beamStart + 15) * (1 - rise(t, beamStart + 16, beamStart + 64))
      const clearance = b.act === 2 ? 0 : rise(g.p.z - b.center.z, -4, 4)
      const reach = aim * 2.4 + lean * (1.46 * curl - 1.6 * ram)
      core.scale.setScalar(1.47)
      core.rotation.order = 'YXZ'
      core.position.set(
        reach + 1.53 * hit,
        5.92 + 0.19 * idle + 0.57 * curl - 1.25 * ram + 0.98 * hit - 1.16 * late - 1.52 * fall,
        -8.12 - clearance * (3.2 + 2.55 * ram) - 1.51 * curl + 2.55 * ram - 2 * hit + 0.77 * late,
      )
      core.rotation.set(
        0.04 - 0.17 * curl + 0.18 * ram - 0.44 * hit + 0.21 * late,
        0.37 * aim + lean * (0.37 * curl - 0.48 * ram) * hook,
        roll - 0.46 * hit + 0.31 * late + fall * 1.28,
      )
      head.rotation.set(
        -0.21 + 0.53 * curl - 0.42 * ram - 0.24 * shock - 0.47 * hit + 0.57 * late,
        0.16 * aim + 0.46 * lean * dig - 0.59 * late,
        -roll * 0.7 + hit * 0.34,
      )
      jaw.rotation.x = 0.32 * curl - 0.38 * ram + 0.5 * hit
      electric = ram
      const f = b.act === 2 ? b.panic?.foes[0] : undefined
      const raw = f ? g.tick - f.since : 0
      const arriving = rise(b.age - b.actAt, 41, 85)
      const attack = f ? arriving * (b.switching ? 1 - rise(h, 18, 102) : 1) : 0
      const wind =
        f?.state === 'windup' ? rise(raw, 0, windup) : f?.state === 'charge' ? 1 - rise(raw, 0, 10) : 0
      const stopped = f?.state === 'stun'
      charging = f?.state === 'charge'
      const run = charging ? rise(raw, 0, 10) : stopped ? 1 - rise(raw, 0, 14) : 0
      const skid = stopped && !still ? pulse(raw, 0, 9, 15, 54) : 0
      if (f && attack > 0) {
        // The real ram now drives the stampede collider. Brake first,
        // swing the haunches round, then lock the nose to the charge.
        const yaw = Math.atan2(f.dir.x, -f.dir.z)
        // Unwrap while tracking the target across the camera axis.
        // On departure take the shortest route back to front-facing.
        const dt = g.tick - tick
        if (previous !== b || dt < 0 || dt > 20 || still || arriving < 0.08) heading = yaw
        if (b.switching && h <= 18) heading = turn(heading)
        const delta = turn(yaw - heading)
        const speed = (f.state === 'idle' ? 0.086 : f.state === 'windup' ? 0.17 : 0.2) * Math.max(0, dt)
        heading += T.MathUtils.clamp(delta, -speed, speed)
        const turnIn = heading
        const near = f.p.z - b.center.z
        const jolt = still ? 0 : Math.sin(time * 26) * wind
        step = still ? 0 : Math.sin(time * 25) * run
        const x = f.p.x - b.center.x,
          z = -near
        const y = b.elevation(x, near)
        const k = 0.81 + 0.06 * skid + 0.06 * wind
        const backstep = 0.94 + 0.6 * wind - 0.2 * run
        const launch = still ? 0 : Math.sin(attack * Math.PI)
        origin.set(
          x - backstep * Math.sin(turnIn),
          3.04 + y - 0.53 * wind - 0.63 * run + 0.21 * step + 0.92 * skid + 0.12 * jolt + launch * 2.5,
          z - backstep * Math.cos(turnIn),
        )
        // Pivot on the rear axle at the lip. The nose stays over the
        // live charge lane while the hind hooves stay on solid deck.
        const axleX = origin.x - 4.9 * k * Math.sin(turnIn)
        const axleZ = origin.z - 4.9 * k * Math.cos(turnIn)
        const radius = Math.hypot(axleX, axleZ)
        if (radius > deckRadius - 0.83) {
          const inset = 1 - (deckRadius - 0.83) / radius
          origin.x -= axleX * inset
          origin.z -= axleZ * inset
        }
        core.position.lerp(origin, attack)
        core.scale.lerp(origin.setScalar(k), attack)
        core.rotation.set(
          T.MathUtils.lerp(core.rotation.x, 0.22 * wind + 0.27 * run - 0.32 * skid, attack),
          T.MathUtils.lerp(core.rotation.y, turnIn, attack),
          T.MathUtils.lerp(core.rotation.z, 0.083 * step - 0.31 * skid + 0.18 * Math.sin(delta), attack),
          'YXZ',
        )
        head.rotation.set(0.23 * wind - 0.27 * run - 0.66 * skid, 0.24 * Math.sin(delta), 0.17 * skid)
        jaw.rotation.x = 0.21 * wind + 0.52 * skid
        electric = wind
      }
      if (tail)
        tail.rotation.set(
          0.14 + 0.42 * run - 0.52 * skid + 0.15 * step,
          0.53 * idle + 0.62 * step + 0.72 * skid,
          0.33 * Math.sin(time * 5.2),
        )
      for (const { s, wing, foot, guard } of arms) {
        const power = b.crossfire || s === lean ? 1 : 0.33
        const punch = ram * power * (1 - attack)
        const riseUp = curl * power * (1 - attack)
        wing.position.set(
          s * (1.93 + 0.26 * riseUp + 0.68 * hit - 0.49 * attack + 0.53 * fall),
          riseUp * 0.88 - 1.26 * punch + 0.59 * hit + attack * (0.28 + s * 0.53 * step),
          -0.35 + 1.25 * punch - 0.94 * riseUp + attack * (-1.64 + s * 0.86 * step),
        )
        wing.rotation.set(
          0.35 * punch - 0.53 * riseUp - 0.42 * hit + 0.29 * s * step,
          s * (0.23 * riseUp - 0.14 * punch),
          s * (0.22 * riseUp - 0.28 * punch + 0.46 * hit),
        )
        wing.scale.setScalar(1 - 0.29 * attack)
        guard.rotation.z = s * (-0.22 * curl + 0.15 * hit - 0.24 * wind)
        foot.rotation.x = 0.42 * s * step + 0.17 * ram
        foot.position.y += 0.51 * Math.max(0, -s * step)
      }
    } else if (coil) {
      // The windings are load-bearing springs. Compress, aim the forks
      // into the deck and snap out to cast from the surviving contact.
      const cast = still ? 0 : pulse(t, 1, 29, 33, 48)
      const fire = still ? 0 : pulse(t, 30, 44, 55, 96)
      const summon = !still && mid ? pulse(b.age - Math.max(b.actAt, b.panic!.scored), 0, 29, 36, 54) : 0
      const recoil = !still && mid ? pulse(b.age - Math.max(b.actAt, b.panic!.scored), 37, 51, 59, 95) : 0
      const squeeze = Math.max(cast, load, summon)
      const thrust = Math.max(fire, slam, recoil)
      const lead = injured ? 1 : -1
      const buzz = still ? 0 : Math.sin(h * 0.46) * hit
      const worry = still ? 0 : b.chargeTicks / socketCharge
      const nod = injured ? 0.17 : 0
      electric = Math.max(squeeze, thrust, hit)
      const clearance = rise(g.p.z - b.center.z, -4, 4)
      core.position.set(
        aim * 2.26 + lead * (0.81 * squeeze - 0.76 * thrust) + 0.4 * buzz,
        5.78 + 0.09 * idle - 0.65 * squeeze - 0.4 * thrust + 0.73 * hit - 0.91 * late - 2.42 * fall,
        -8.22 - clearance * 2.47 - 0.92 * squeeze + 1.21 * thrust - 1.68 * mid - 1.52 * hit,
      )
      core.scale.setScalar(1.49 - 0.19 * mid)
      core.rotation.set(
        -0.035 + 0.13 * thrust - 0.15 * hit,
        aim * 0.34 - 0.17 * lead * thrust,
        0.07 * buzz - 0.08 * late,
      )
      head.rotation.set(
        -0.21 - 0.24 * squeeze + 0.3 * thrust - 0.72 * hit + 0.61 * late - 0.22 * shock + 0.54 * fall,
        aim * 0.21 - 0.45 * late + 0.3 * buzz,
        nod + 0.34 * buzz - 0.46 * late + 0.1 * idle - 0.52 * worry,
      )
      head.position.y = 0.12 * idle + 0.34 * hit - 0.41 * fall
      head.position.z = 0.42 + 0.41 * thrust
      jaw.rotation.z = 1.23 - 2.54 * Math.max(squeeze, worry, shock, hit) - 0.55 * idle - 0.46 * buzz
      for (const { s, wing, guard, palm, foot } of arms) {
        const weak = s === -1 ? injured : bare
        const power = weak ? 0.38 : 1
        const down = thrust * power
        wing.position.set(
          s * (2.37 + 0.53 * squeeze + 0.37 * late + 0.74 * hit + 2.04 * fall),
          -0.27 + 0.57 * squeeze - 1.86 * down + (weak ? -0.67 : 0) + 0.94 * hit - 0.93 * fall,
          -0.31 + 0.76 * thrust + 1.46 * fire - 0.82 * squeeze,
        )
        wing.scale.y = (weak ? 0.59 : 1) * (0.97 - 0.33 * squeeze + 0.14 * thrust + 0.13 * buzz)
        wing.rotation.set(
          0.73 * fire + 0.26 * slam - 0.28 * squeeze - 0.48 * hit,
          s * (-0.19 * down + 0.14 * hit),
          s * ((weak ? -0.39 : 0) + 0.52 * squeeze - 0.23 * thrust - 0.83 * hit + 0.74 * late - 1.18 * fall) +
            buzz * 0.24,
        )
        guard.rotation.z = s * 0.18 * squeeze
        palm.rotation.x = 0.31 * down
        foot.position.z += s * 0.56 * aim
      }
    } else {
      // The twin fans present an open bore to the player. Pull the
      // casting wheel under the crown, then unwind around the spindle.
      const side = injured && !bare ? 1 : -1
      const relay =
        !still && b.act === 2 && b.panic?.style === 'relay'
          ? b.age - Math.max(b.actAt, b.panic.scored) - 24
          : -1000
      const aimX = b.act === 2 ? 0 : b.hoop.x
      const wind = Math.max(load, still ? 0 : pulse(t, 1, 47, 57, 89), pulse(relay, -53, -23, -17, 1))
      const strike = pulse(relay, -17, 1, 7, 36)
      const whip = Math.max(slam, still ? 0 : pulse(t, 57, 88, 95, 156), strike)
      const lean = side * (0.57 * wind - 0.51 * whip)
      const whirr = still ? 0 : time * 1.63 + rise(t, 0, 88) * Math.PI * 2
      const spin = still ? 0 : rise(h, 0, 55)
      core.position.set(
        aimX * 0.49 + (1 - mid) * side * (1.31 * wind - 1.49 * whip) + side * hit * 2.11,
        5.82 + 0.37 * idle - 0.72 * wind + 0.31 * whip + 0.67 * hit - 1.07 * late - 2.2 * fall,
        -9.41 - 1.54 * wind + 1.45 * whip - 1.5 * hit,
      )
      core.scale.setScalar(1.32)
      core.rotation.set(
        0.04 + 0.15 * whip - 0.27 * hit,
        aim * 0.22 + lean * 0.49 + hit * 0.48,
        lean * 0.57 + 0.12 * idle + side * (0.73 * hit - 0.38 * late) + fall * 0.98,
      )
      head.rotation.set(
        -0.32 + 0.19 * wind - 0.51 * shock - 0.32 * hit + 0.43 * late,
        -lean * 0.63,
        -lean * 0.41 - side * 0.51 * hit,
      )
      head.position.z = 0.43 + 0.53 * whip
      chest.rotation.y = whirr + spin * Math.PI * 2
      jaw.rotation.z = 0.31 * late
      for (const { s, wing, foot } of arms) {
        const main = s === side
        const launch = main ? whip : 0.28 * whip
        const draw = main ? wind : 0.21 * wind
        wing.position.set(
          s * (4.68 - 0.86 * draw + 0.47 * launch + hit * 0.41 + fall * 2.19 - (main ? 1.67 * strike : 0)),
          0.14 +
            0.27 * idle -
            1.44 * draw +
            0.27 * launch +
            s * (hit * 0.92 - 0.58 * late) -
            (main ? 1.62 * strike : 0),
          -0.52 + 1.87 * launch - 1.44 * draw - 0.71 * hit,
        )
        wing.rotation.set(
          0.17 - 0.47 * draw + 0.91 * launch - (main ? 0.68 * strike : 0),
          0.29 * s - 0.56 * s * draw + 0.79 * s * hit,
          s * (whirr + wind * 1.5 - 2.31 * hit + fall * 8),
        )
        wing.scale.setScalar((s < 0 ? injured : bare) ? 0.81 : 0.94)
        foot.rotation.z = -s * 0.39 * draw
        foot.rotation.y = -s * 0.48 * launch
      }
    }
    tick = g.tick
    previous = b
    blend(b, still)
    // Keep breakup in large, legible rigid pieces. In particular the
    // windings can't turn into long triangles across the player.
    if (ko > 0) for (const o of [head, ...wings]) o.scale.multiplyScalar(vanish)
    core.updateMatrix()
    if (!rotor) belly(b, core.matrix)
    muzzle?.(b, core.matrix)
    for (const { s, wing, guard, ankle, wrist, wire, drop } of arms) {
      const threshold = s < 0 ? (bull ? b.spec.hp + 1 : 1) : b.pips - 1
      guard.visible = guard.visible && damage < threshold
      if (!rotor) ankle(b, core.matrix, bull ? 0.97 : 1.36)
      wrist(b, core.matrix, bull ? Math.max(0, 0.71 - 0.54 * s * step) : 0)
      drop(b, threshold, still)
      const lit = !still && electric > 0.11 && !charging && !b.defeated && (!coil || damage < threshold)
      if (wire) {
        if (lit) {
          wing.updateMatrix()
          if (bull) tip.set(1.7 * s, -0.58, 2.59)
          else tip.set(s * 1.6, -3.62, 0.42)
          tip.applyMatrix4(wing.matrix).applyMatrix4(core.matrix)
          ground.set(tip.x, 0.22 + b.elevation(tip.x, -tip.z - 0.83), tip.z + 0.83)
          if (bull && t >= beamStart - 3 && t < beamStart + 52 && !b.resting && b.act !== 2) {
            const side = b.beamAxis === 'x'
            const f = T.MathUtils.clamp(b.front, -15, 15)
            const edge = Math.sqrt(16 * 16 - f * f) * s
            ground.set(side ? f : edge, 0.73, side ? edge : -f)
          }
        }
        wire(lit, tip, ground, time, 0.055 * electric, 0.29)
      }
    }
  }
}
