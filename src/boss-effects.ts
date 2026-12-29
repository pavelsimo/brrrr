import { pilotWindow } from './arena-machines.ts'
import { performanceRig } from './arena-performance.ts'
import * as T from 'three'
import { linkage, stops, followThrough } from './arena-linkage.ts'
import { articulate, expression, jointUniforms, paintMechanisms } from './arena-expression.ts'
import type { Level } from './levels.ts'
import { pipeKey } from './arena-relief.ts'
import { add, batch, box, bright, gold, halo, hoop, mint, shade } from './geometry.ts'
import type { Game } from './sim.ts'

const ease = (u: number) => T.MathUtils.smoothstep(u, 0, 1)
export function contactShadow(parent: T.Group, width: number, depth: number) {
  const mesh = add(
    parent,
    new T.Mesh(
      new T.PlaneGeometry(width, depth),
      new T.MeshBasicMaterial({ color: 0x020615, map: shade, transparent: true, depthWrite: false }),
    ),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = -1
  return (x: number, z: number, height: number) => {
    mesh.visible = height < 30
    if (!mesh.visible) return
    mesh.position.set(x, 0.1, z)
    mesh.scale.setScalar(1 + height * 0.05)
    mesh.material.opacity = 0.78 / (1 + height * 0.24)
  }
}

// One shared shader clock for the visor, impact flash and breakup, including
// the three clones. The meshes were batched and made non-indexed in dome().
function armor(core: T.Object3D, valves: Float32Array, level: Level, rig: ReturnType<typeof expression>) {
  const mechanics = articulate(level),
    coat = paintMechanisms(level)
  const state = { value: new T.Vector4() }
  const gaze = { value: new T.Vector3() }
  core.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return
    const mat = mesh.material as T.MeshStandardMaterial
    const points = mesh.geometry.getAttribute('position')
    const pieces = new Float32Array(points.count * 4)
    const p = new T.Vector3(),
      mid = new T.Vector3()
    // Keep each triangle rigid. Nearby faces share a pivot and flight path.
    for (let i = 0; i < points.count; i += 3) {
      mid.set(0, 0, 0)
      for (let j = 0; j < 3; j++) mid.add(p.fromBufferAttribute(points, i + j))
      mid.multiplyScalar(1 / 3).round()
      const a = Math.sin(mid.x * 139 + mid.y * 73 + mid.z * 317 + 73) * 9651
      for (let j = 0; j < 3; j++) {
        const k = 4 * (i + j)
        mid.toArray(pieces, k)
        pieces[k + 3] = a - Math.floor(a)
      }
    }
    mesh.geometry.setAttribute('piece', new T.BufferAttribute(pieces, 4))
    const compile = mat.onBeforeCompile
    const key = mat.customProgramCacheKey()
    const flue = mesh.parent?.name === 'fermiLeft' || mesh.parent?.name === 'fermiRight'
    const eye = {
      value:
        mat.name === 'Hot pixel' || mat.name === 'Visor' || mat.name.includes('glow') || mat.name === 'Lens'
          ? 1
          : 0,
    }
    mat.customProgramCacheKey = () => key + (flue ? '-pipes' : '-armor')
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer)
      Object.assign(shader.uniforms, { state, gaze, eye }, rig.uniforms)
      if (flue) {
        shader.uniforms.valves = { value: valves }
        // The GLB has four pipes per shoulder on a .857 pitch. Telescope
        // the resonators above the boots, keeping the rail and feet rigid.
        shader.vertexShader =
          `uniform float valves[8]; varying float sounder;\n` +
          shader.vertexShader.replace(
            'vRest = position + rest;',
            `
            vRest = position + rest;
            float slot = clamp(floor((abs(vRest.x)-2.335)/.857),0.,3.);
            float pressure = valves[int(vRest.x<0. ? 3.-slot : 4.+slot)];
            float tube = max(0.,vRest.y+1.-slot*.245);
            transformed.y -= tube*.61*pressure;
            sounder = max(0.,pressure) * smoothstep(.02,.42,tube);
          `,
          )
        shader.fragmentShader =
          'varying float sounder;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
            outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.,.15,.036)+vec3(1.38,.038,.009),sounder);
            #include <opaque_fragment>`,
          )
      }
      shader.vertexShader =
        `
        uniform vec4 state;
        uniform vec3 gaze;
        uniform float eye;
        attribute vec4 piece;
        attribute float ink;
        ${jointUniforms}
      ` +
        shader.vertexShader.replace(
          'vRest = position + rest;',
          `
        vRest = position + rest;
        ${mechanics}
        if (state.w > 0.) {
          float h = piece.w;
          float d = clamp(state.w * 1.36 - h*.34, 0., 1.);
          vec3 center = piece.xyz + rest;
          // Split the shell out to either side, leaving the exit clear.
          float side = sign(center.x + sin(53.*h));
          vec3 dir = normalize(center + vec3(side*2.7, 1. + cos(h*24.), -1.3*h));
          vec3 p = transformed - piece.xyz;
          float angle = d * (h - .5) * 15.;
          float c = cos(angle), s = sin(angle);
          p.xy = mat2(c,s,-s,c)*p.xy;
          p.yz = mat2(c,s,-s,c)*p.yz;
          transformed = piece.xyz + p * (1.-smoothstep(.15,.92,d));
          transformed += dir * d*(5.+6.*h);
          transformed.y += d*(3.-10.*d);
        }`,
        )
      shader.fragmentShader =
        jointUniforms +
        'uniform vec4 state; uniform vec3 gaze; uniform float eye;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float rim = pow(1.-abs(dot(normal,normalize(vViewPosition))), 3.);
        outgoingLight += ion * rim * .21;
        outgoingLight *= 1. - gaze.z * mix(.37,.96,eye);
        if(state.z > 0. && abs(vRest.x) > .9) {
          float offset = vRest.y + .39 * vRest.z;
          float fissure = abs(abs(vRest.x) - (1.81 + .31*sin(offset*4. + sign(vRest.x)) + .09*sin(offset*14.)));
          float crack = 1. - smoothstep(.015,.07,fissure);
          float extent = smoothstep(.0,.45,state.z * 2.3 - abs(offset + .25));
          outgoingLight += vec3(1.,.28,.045)*crack*extent*(2.+gaze.z*3.);
        }
        ${coat}
        #include <opaque_fragment>`,
        )
    }
  })
  return (
    blink: number,
    flash: number,
    damage: number,
    burst: number,
    dx: number,
    dy: number,
    off: number,
  ) => {
    state.value.set(blink, flash, damage, burst)
    gaze.value.set(dx, dy, off)
  }
}

// Radial fins, an expanding pressure wave and scattered hot chips share the
// same simulation tick. No trail history or per-frame particle allocations.
export function impact(parent: T.Group, color: number) {
  const wave = add(parent, new T.Group())
  const edge = new T.MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const ripple = hoop(wave, edge, 1, 0.035)
  const flare = halo(wave, color, 10, 0.88)
  const chips = add(wave, new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 36))
  const matrix = new T.Matrix4(),
    size = new T.Vector3()
  chips.frustumCulled = false
  for (let i = 0; i < chips.count; i++)
    chips.setColorAt(i, new T.Color(i % 3 ? color : 0xfffce0).multiplyScalar(1.5))
  return (x: number, y: number, z: number, u: number, radius: number) => {
    wave.visible = u >= 0 && u < 1
    if (!wave.visible) return
    wave.position.set(x, y, z)
    const front = 1 - (1 - u) ** 3
    flare.material.opacity = 0.64 * (1 - ease(u * 3.2))
    flare.position.y = Math.max(0, 0.66 - y)
    flare.scale.setScalar(radius * (1.9 + front))
    ripple.position.y = 0.17 - y
    ripple.scale.setScalar(0.2 + radius * front)
    edge.opacity = (1 - u) ** 2
    for (let i = 0; i < chips.count; i++) {
      const streak = i % 2 === 0
      const a = i * 2.39996,
        h = ((i * 11) % 17) / 17
      const d = radius * (0.42 + 0.62 * h) * (streak ? front : u)
      const t = ease((u - 0.04) / (streak ? 0.46 : 0.97))
      const w = (streak ? 0.116 : 0.18) * (1 - t)
      size.set(w, w, streak ? (1 - t) * radius * 0.22 : w * 1.72)
      matrix.makeRotationY(a)
      matrix
        .scale(size)
        .setPosition(
          d * Math.sin(a),
          streak ? 0.1 : radius * u * (0.88 + 1.5 * h - u * 2.15),
          d * Math.cos(a),
        )
      chips.setMatrixAt(i, matrix)
    }
    chips.instanceMatrix.needsUpdate = true
  }
}

export function guardianRig(arena: T.Group, core: T.Object3D, wings: T.Object3D[], game: Game) {
  const { level } = game
  const head = core.getObjectByName(level + 'Head')!
  const original = core.children.slice()
  const home = original.map((o) => o.position.clone())
  const valves = new Float32Array(8)
  const joint = linkage(arena, level, core, head, wings)
  const stop = stops(core, head, wings, level)
  const blend = ['hopper', 'ampere', 'pascal', 'turing'].includes(level)
    ? undefined
    : followThrough([core, ...wings])
  const rig = expression()
  const paint = armor(core, valves, level, rig)
  // The disabled display stays attached to the face during recoil. Build
  // after armor() so its pixels don't disintegrate with the metal shell.
  const display = add(head, new T.Group())
  display.visible = false
  const single = level === 'hopper' || level === 'pascal'
  const pixel = bright(0xff6844, 2.4)
  for (const x of single ? [0] : [-0.79, 0.79])
    for (const s of [-1, 1])
      box(
        display,
        pixel,
        single ? 1.55 : 0.93,
        single ? 0.29 : 0.2,
        0.09,
        x,
        0,
        single ? 2.41 : 2.2,
        0.04,
      ).rotation.z = (s * Math.PI) / 4
  batch(display)
  const fx = add(arena, new T.Group())
  const act = performanceRig(arena, fx, core, head, wings, level)
  const pilot = pilotWindow(core)
  const shadow = contactShadow(fx, act ? 15 : 10.6, act ? 7.5 : 5.4)
  const lensPoint = new T.Vector3()
  const hit = impact(fx, game.course.color)
  const nova = impact(fx, game.course.color)
  const reset = () =>
    original.forEach((o, i) => {
      o.visible = true
      o.position.copy(home[i])
      o.rotation.set(0, 0, 0)
      o.scale.setScalar(1)
    })
  return (g: Game, t: number, back: T.Group, still: boolean, encounter: () => void) => {
    const b = g.boss
    pilot.set(g.p.x, g.p.y + 0.91, -g.p.z)
    fx.visible = b.active
    if (!b.active) {
      joint(b, still)
      return
    }
    reset()
    const { phase, impact: q, defeated } = b
    const hurt = b.contactAge
    const u = b.collapse
    const disabled = defeated && hurt >= 0
    const off = disabled ? (still ? 1 : ease(u / 0.1)) : 0
    display.visible = !act && disabled && (still || (u >= 0.06 && u < 0.56))
    display.scale.y = still ? 1 : off * (1 - ease((u - 0.48) / 0.08))
    const clock = still ? 0 : t
    const dx = g.p.x - b.center.x
    const aim = Math.atan2(dx, Math.max(7, 8 + b.center.z - g.p.z))
    const kick = still || hurt < 0 ? 0 : (1 - ease(hurt / 56)) * Math.sin(Math.min(1, hurt / 56) * 5.5)
    const strain = (b.damage - Number(hurt < 0)) / b.pips
    const body = b.level === 'ampere' && !defeated ? head : core
    const sway = Math.sin(clock * 3.1)
    const charge =
      level === 'blackwell'
        ? ease((phase - 195) / 100)
        : level === 'volta'
          ? ease(phase / 49) * (1 - ease((phase - 51) / 23))
          : level === 'maxwell' || level === 'pascal'
            ? ease(phase / 72) * (1 - ease((phase - 72) / 15))
            : level === 'rubin'
              ? ease(phase / 82) * (1 - ease((phase - 82) / 13))
              : 0
    const cast = still ? 0 : charge
    const look =
      level === 'blackwell' ? Math.atan2(b.lock.x, Math.max(6, 9 - b.lock.z)) * ease(phase / 26) : aim
    const pitch = Math.atan2(3.35 + b.center.y - g.p.y, Math.hypot(dx, 8.5 + b.center.z - g.p.z))
    core.rotation.set(-0.34 + 0.48 * (pitch - 0.32) - 0.14 * cast, look * 0.86, 0.08 * sway)
    core.position.set(0, 4.15 + 0.31 * sway + 0.52 * cast, -8.5 - 0.63 * cast)
    core.scale.setScalar(1.13 + 0.045 * cast)
    wings.forEach((o, i) => {
      const side = i ? 1 : -1
      const flutter = level === 'volta' || level === 'kepler'
      const beat = Math.sin(clock * (level === 'volta' ? 10 : 5.1))
      o.rotation.set(
        0.16 * cast,
        side * (flutter ? 0.52 * beat + cast * 0.42 : -0.15 * cast),
        side * (0.14 * sway + 0.58 * cast),
      )
      o.position.y = 0.28 * beat + 0.74 * cast
      o.position.z += flutter ? -0.32 * beat : 0.47 * cast
    })
    if (!defeated || hurt < 0) encounter()
    else {
      if (level === 'blackwell' && hurt < 22) encounter()
      back.visible = false
      // Return the stunned machine from the actual contact point. Separated
      // fists stay broken, and the crowned clone is the one that bursts.
      const rise = still ? 1 : ease(u / 0.36)
      const slump = still ? 0 : ease((u - 0.25) / 0.27)
      const jolt = still ? 0 : Math.sin(Math.PI * rise)
      const tilt = q.x > 0 ? -1 : 1
      const flat = level === 'hopper' && b.lastHit !== b.wheelHit
      const local = level === 'turing' || flat || level === 'pascal'
      const x = local ? q.x : 0
      const z = level === 'pascal' ? -6.25 : local ? -q.z : level === 'ampere' ? -5.2 : -8.5
      const y = flat ? 0.26 : level === 'turing' ? 3.55 : level === 'ampere' ? 2.15 : 4.45
      core.position.set(
        x * (1 - rise),
        T.MathUtils.lerp(y, 5.15, rise) + jolt * 1.32 - slump * 1.78,
        T.MathUtils.lerp(z, -8, rise),
      )
      core.rotation.set(
        T.MathUtils.lerp(flat ? -Math.PI / 2 : -0.34, -0.5, rise) + 0.34 * slump,
        0,
        tilt * (jolt * 0.42 - slump * (level === 'ampere' ? 0.73 : 0.29)),
      )
      core.scale.setScalar(T.MathUtils.lerp(level === 'turing' ? 0.54 : 1, 1.19, rise))
      core.scale.y *= 1 + jolt * 0.13 - slump * 0.12
      if (flat) core.scale.z *= 0.66 + 0.34 * rise
      wings.forEach((o, i) => {
        const side = i ? 1 : -1
        if (level === 'ampere') {
          // The spare cannon remains on its trunnion through the visor
          // blow, then peels away from the rising chassis.
          o.visible = !b.broken.has(i) && u < 0.61 && !still
          o.position.set(side * (3.04 + 6 * u), 1.59 + Math.sin(u * 6) * 1.48, -1.13)
          o.rotation.set(-0.05 + u * 5, side * 0.32, side * (-0.81 + u * 9))
          o.scale.setScalar(1.05 * (1 - ease((u - 0.22) / 0.39)))
          return
        }
        const flutter = level === 'volta' || level === 'kepler' || level === 'turing'
        if (level === 'rubin') {
          o.rotation.set(side * (0.55 + 0.26 * slump), side * jolt, side * (clock * 1.52 + rise * 2))
        } else {
          o.rotation.set(
            slump * 0.44,
            side * (flutter ? 0.86 * slump : 0),
            side * (jolt - slump * (flutter ? 1.2 : 0.54)),
          )
          o.position.y = jolt * 0.87 - slump * (i ? 0.75 : 0.32)
          o.position.x += side * (jolt * 0.61 + slump * 0.45)
        }
      })
    }
    if (!act && !still && !disabled) {
      const side = q.x === 0 ? (b.hits % 2 ? 1 : -1) : Math.sign(q.x)
      body.position.z -= kick * 1.12
      body.position.y += 0.57 * kick
      body.rotation.x -= 0.28 * kick
      body.rotation.z += 0.27 * kick * side
      body.scale.x *= 1 + 0.095 * kick
      body.scale.y *= 1 - 0.1 * kick
      if (level !== 'ampere')
        wings.forEach((o, i) => {
          o.rotation.z += (i ? 1 : -1) * kick * 0.64
          o.position.z += kick * 0.67
        })
      // These three sockets send the return into entirely different
      // mechanisms. Load the near side first and let the other side lag.
      if (hurt >= 0 && hurt < 82 && (level === 'tesla' || level === 'fermi' || level === 'ada')) {
        const hit = ease(hurt / 9) * (1 - ease((hurt - 16) / 42))
        const rebound = ease((hurt - 14) / 20) * (1 - ease((hurt - 34) / 48))
        const near = wings[side > 0 ? 1 : 0],
          far = wings[side > 0 ? 0 : 1]
        if (level === 'fermi') {
          // One bank deflates before the other, like an accordion.
          near.scale.y *= 1 - 0.43 * hit + 0.19 * rebound
          far.scale.y *= 1 + 0.24 * hit - 0.26 * rebound
          core.rotation.z += side * (-0.56 * hit + 0.4 * rebound)
          head.position.y -= 0.68 * rebound
          near.rotation.z -= side * 0.75 * hit
        } else if (level === 'ada') {
          // Fold a prism across the cheek, then fan both out.
          near.rotation.y -= side * (0.91 * hit - 0.36 * rebound)
          core.position.y -= 1.04 * hit
          near.position.z += 1.36 * hit
          far.position.x += side * (0.42 * hit - 1.42 * rebound)
          core.rotation.z += side * (0.58 * hit - 0.27 * rebound)
          core.position.x -= side * (1.51 * hit - 0.8 * rebound)
        } else {
          const bounce = Math.sin(hurt * 0.27) * (1 - ease(hurt / 82))
          near.position.y += 1.43 * hit + 1.15 * bounce
          far.position.y -= 1.23 * hit - 0.6 * rebound
          core.rotation.y -= side * (0.6 * hit - 0.27 * rebound)
          core.position.y -= 1.24 * rebound
        }
      }
    }
    // The response starts in the shoulders, travels down the deck, then
    // kicks the chassis back as the loaded plates bottom out.
    const age = b.age - b.plates.at
    const drive = ease(age / 39) * (1 - ease((age - 133) / 57))
    const stroke = ease((age - 65) / 27) * (1 - ease((age - 92) / 19))
    const recoil = ease((age - 94) / 11) * (1 - ease((age - 106) / 36))
    if (level === 'fermi') {
      for (let i = 0; i < 8; i++) {
        const pressed = pipeKey(i, b.plates.cycle)
        const offset = (b.plates.cycle % 2 ? i : 7 - i) * 2.4
        const bellows = ease((age - offset) / 24) * (1 - ease((age - 127 - offset) / 32))
        valves[i] = still
          ? 0
          : pressed
            ? bellows * (0.84 + 0.16 * stroke - 0.29 * recoil)
            : -0.29 * bellows - 0.07 * Math.sin(clock * 5 + i * 1.65)
      }
    }
    if (!act && !disabled && !still && drive && (b.resting || b.act === 2)) {
      const direction = b.plates.cycle % 2 ? -1 : 1
      const load = drive * (b.act === 2 ? 0.56 : 1)
      const push = (0.55 * drive + 0.45 * stroke - 0.58 * recoil) * load
      if (level === 'ampere') {
        const bare = b.plates.cannons === 0
        head.position.y += (bare ? 2.17 : 1.25) * load - (bare ? 1.04 : 0.85) * push
        head.position.z += 1.22 * push - 1.6 * load
        head.rotation.x += 0.41 * push - 0.24 * load
        head.rotation.z *= 1 - 0.64 * load
        head.scale.multiplyScalar(1 + 0.17 * load)
      } else if (level !== 'turing') {
        const spin = level === 'rubin' || level === 'volta'
        const dive = level === 'kepler' || level === 'ada'
        const organ = level === 'fermi'
        const siege = level === 'blackwell'
        const pound = level === 'pascal' || level === 'maxwell' || siege
        core.scale.multiplyScalar(1 + (organ ? 0.28 : 0.23) * load)
        core.position.y += (dive ? 1.73 : 0.81) * load - (dive ? 1.68 : 1.06) * push
        // Make room at the net for a jumping player and the spread formation.
        const near = ease((g.p.z - b.center.z + 3) / 7)
        core.position.z += (dive ? 2.45 : 0.85) * push - load * (0.96 + near * 2.93)
        core.position.y += load * near * 0.56
        core.rotation.x += 0.28 * push - 0.17 * load
        core.rotation.y *= 1 - 0.88 * load
        core.rotation.z += direction * ((spin ? 0.82 : 0.21) * push - 0.19 * load)
        wings.forEach((wing, i) => {
          const s = i ? 1 : -1
          const lead = (
            siege ? b.plates.cycle % 3 === 2 || (b.plates.cycle % 3 ? 1 : -1) === s : direction === s
          )
            ? 1
            : 0.53
          wing.rotation.z += s * ((organ ? 0.32 : 0.71) * load - (spin ? 1.88 : 1.16) * push)
          wing.rotation.y += s * (dive ? 0.68 : -0.25) * push
          wing.position.x += s * (organ ? 0.56 : 0.41) * load
          wing.position.y += (pound ? lead * 2.2 : 0.88) * load - (pound ? lead * 3.83 : 1.15) * push
          wing.position.z += (pound ? 2.15 : 1.38) * push
          if (siege) {
            const side = b.plates.cycle % 3 === 2 ? 0 : b.plates.cycle % 3 ? 1 : -1
            wing.position.y += lead * (1.9 * load - 3.4 * stroke + 1.86 * recoil)
            wing.position.x += s * (1.2 * load + 0.74 * stroke) + side * 1.35 * push
            wing.position.z += lead * (1.35 * stroke - 1.43 * load)
            wing.rotation.x += lead * (0.96 * stroke - 0.46 * load)
            wing.rotation.z += s * 0.46 * load
          }
        })
      }
    }
    const explosion = still ? 0 : ease((u - 0.52) / 0.42)
    const blink = still || hurt < 80 ? 0 : 0.9 * (1 - ease(Math.abs((b.age % 293) - 232) / 9))
    const flash =
      still || hurt < 0
        ? 0
        : Math.max(
            (level === 'hopper' ? 0.52 : 0.73) * (1 - ease(hurt / 17)),
            0.96 * (1 - ease(Math.abs(u - 0.57) / 0.105)),
          )
    if (act) act(g, clock, still, back)
    else {
      blend?.(b, still)
      stop(b)
    }
    joint(b, still)
    rig.update(b, still, clock)
    const gaze = (still ? 0 : 0.31) * Math.sin(aim)
    const lookUp = still ? 0 : T.MathUtils.clamp((g.p.y - b.center.y - 1.6) * 0.057, -0.115, 0.143)
    const rigid = level === 'tesla' || level === 'rubin' || level === 'maxwell'
    paint(disabled ? 0 : blink, flash, strain, rigid ? 0 : explosion, gaze, lookUp, off)
    const sh = level === 'turing' && !defeated ? 100 : body.position.y + explosion * 40
    shadow(body.position.x, body.position.z, sh)
    if (level === 'pascal' && b.act !== 2) {
      head.updateMatrix()
      lensPoint.set(0, 0.02, 2.52).applyMatrix4(head.matrix).applyMatrix4(core.matrix)
      hit(lensPoint.x, lensPoint.y, lensPoint.z, still ? 1 : hurt / 43, 3.8)
    } else if (b.replyTicks)
      hit(core.position.x, core.position.y + 0.45, core.position.z + 2.1, still ? 1 : hurt / 48, 5.4)
    else hit(q.x, q.y, -q.z, still ? 1 : hurt / 51, 4.6)
    nova(0, 3.4, -8, still ? 1 : (u - 0.54) / 0.46, 10)
  }
}
