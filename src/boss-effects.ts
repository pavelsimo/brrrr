import * as T from 'three'
import { add, gold, halo, hoop, mint, shade } from './geometry.ts'
import { clamp, reductionTicks, returnTicks } from './boss.ts'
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
function armor(core: T.Object3D) {
  const state = { value: new T.Vector4() }
  const gaze = { value: new T.Vector2() }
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
    const eye = {
      value:
        mat.name === 'Hot pixel' || mat.name === 'Visor' || mat.name.includes('glow') || mat.name === 'Lens'
          ? 1
          : 0,
    }
    mat.customProgramCacheKey = () => key + '-armor'
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer)
      Object.assign(shader.uniforms, { state, gaze, eye })
      shader.vertexShader =
        `
        uniform vec4 state;
        uniform vec2 gaze;
        uniform float eye;
        attribute vec4 piece;
      ` +
        shader.vertexShader.replace(
          'vRest = position + rest;',
          `
        vRest = position + rest;
        if (eye > .5 && abs(vRest.x) < 1.65 && vRest.z > 1.66 && abs(vRest.y) < 1.12) {
          transformed.y *= 1. - state.x;
          transformed.xy += gaze * smoothstep(1.82, 2.12, vRest.z);
        }
        if (state.w > 0.) {
          float h = piece.w;
          float d = clamp(state.w * 1.36 - h*.34, 0., 1.);
          vec3 center = piece.xyz + rest;
          vec3 dir = normalize(center + vec3(sin(53.*h), 1. + cos(h*24.), 1.3*h));
          vec3 p = transformed - piece.xyz;
          float angle = d * (h - .5) * 15.;
          float c = cos(angle), s = sin(angle);
          p.xy = mat2(c,s,-s,c)*p.xy;
          p.yz = mat2(c,s,-s,c)*p.yz;
          transformed = piece.xyz + p * (1.-smoothstep(.15,.92,d));
          transformed += dir * d*(3.+7.*h);
          transformed.y += d*(4.-12.*d);
        }`,
        )
      shader.fragmentShader =
        'uniform vec4 state;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float rim = pow(1.-abs(dot(normal,normalize(vViewPosition))), 3.);
        outgoingLight += ion * rim * .21;
        if(state.z > 0. && abs(vRest.x) > .9) {
          float offset = vRest.y + .39 * vRest.z;
          float fissure = abs(abs(vRest.x) - (1.81 + .31*sin(offset*4. + sign(vRest.x)) + .09*sin(offset*14.)));
          float crack = 1. - smoothstep(.015,.07,fissure);
          float extent = smoothstep(.0,.45,state.z * 2.3 - abs(offset + .25));
          outgoingLight += vec3(1.,.28,.045)*crack*extent*2.;
        }
        outgoingLight += state.y * (outgoingLight*.89 + vec3(.51,.39,.29) + rim*ion*.5);
        #include <opaque_fragment>`,
        )
    }
  })
  return (blink: number, flash: number, damage: number, burst: number, dx: number, dy: number) => {
    state.value.set(blink, flash, damage, burst)
    gaze.value.set(dx, dy)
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
    flare.material.opacity = 1 - ease(u * 2.8)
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
  const home = core.children.map((o) => o.position.clone())
  const paint = armor(core)
  const fx = add(arena, new T.Group())
  const shadow = contactShadow(fx, 10.6, 5.4)
  const hit = impact(fx, level === 'kepler' ? mint : gold)
  const nova = impact(fx, game.course.color)
  const reset = () =>
    core.children.forEach((o, i) => {
      o.visible = true
      o.position.copy(home[i])
      o.rotation.set(0, 0, 0)
      o.scale.setScalar(1)
    })
  return (g: Game, t: number, back: T.Group, still: boolean, encounter: () => void) => {
    const b = g.boss
    fx.visible = b.active
    if (!b.active) return
    reset()
    const { phase, impact: q, defeated } = b
    const hurt = b.contactAge
    const u = defeated ? clamp(hurt / (reductionTicks - (level === 'volta' ? returnTicks : 0))) : 0
    const clock = still ? 0 : t
    const dx = g.p.x - b.center.x
    const aim = Math.atan2(dx, Math.max(7, 8 + b.center.z - g.p.z))
    const kick = still || hurt < 0 ? 0 : (1 - ease(hurt / 56)) * Math.sin(Math.min(1, hurt / 56) * 5.5)
    const strain = (b.hits - Number(hurt < 0)) / b.spec.hp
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
    const look = level === 'blackwell' ? Math.atan2(b.lock.x, Math.max(6, 9 - b.lock.z)) : aim
    core.rotation.set(-0.34 - 0.14 * cast, look * 0.62, 0.08 * sway)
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
      const rise = still ? 1 : ease(u / 0.5)
      const local = level === 'turing' || level === 'hopper' || level === 'pascal'
      const x = local ? q.x : 0
      const z = level === 'pascal' ? -6.25 : local ? -q.z : level === 'ampere' ? -5.2 : -8.5
      const y = level === 'hopper' ? 0.26 : level === 'turing' || level === 'ampere' ? 2.15 : 4.45
      core.position.set(
        x * (1 - rise),
        T.MathUtils.lerp(y, 4.55, rise) + (still ? 0 : 1.22 * Math.sin(rise * Math.PI)),
        T.MathUtils.lerp(z, -8, rise),
      )
      core.rotation.set(
        T.MathUtils.lerp(level === 'hopper' ? -Math.PI / 2 : -0.34, -0.42, rise),
        0,
        still ? 0 : 0.28 * Math.sin(u * 11),
      )
      core.scale.setScalar(T.MathUtils.lerp(level === 'turing' ? 0.54 : 1, 1.22, rise))
      if (level === 'hopper') core.scale.z *= 0.66 + 0.34 * rise
      wings.forEach((o, i) => {
        o.visible = level !== 'ampere'
        o.rotation.z = still ? 0 : (i ? 1 : -1) * (0.35 + u * 1.45)
      })
    }
    if (!still) {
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
    }
    const explosion = still ? 0 : ease((u - 0.54) / 0.45)
    const squint = level === 'ampere' ? 0.92 * ease(hurt / 6) * (1 - ease((hurt - 18) / 28)) : 0
    const blink = still ? 0 : Math.max(squint, 0.82 * (1 - ease(Math.abs((b.age % 293) - 232) / 8)))
    const flash =
      still || hurt < 0
        ? 0
        : Math.max(0.73 * (1 - ease(hurt / 17)), 0.96 * (1 - ease(Math.abs(u - 0.57) / 0.105)))
    paint(blink, flash, strain, explosion, 0.13 * Math.sin(aim), -0.04)
    const sh = level === 'turing' && !defeated ? 100 : body.position.y + explosion * 40
    shadow(body.position.x, body.position.z, sh)
    if (level === 'volta') hit(0, 4.6, -6.4, still ? 1 : hurt / 48, 5.4)
    else hit(q.x, q.y, -q.z, still ? 1 : hurt / 51, 4.6)
    nova(0, 4.55, -8, still ? 1 : (u - 0.52) / 0.48, 10)
  }
}
