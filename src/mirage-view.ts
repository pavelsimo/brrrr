import * as T from 'three'
import { arenaRadius } from './arena.ts'
import { add, bright, halo, mint, tau } from './geometry.ts'
import { arrival, echoDelay, ringsPerPrism, wave, waveOrigin, waveWidth, windup } from './mirage.ts'
import { parryTicks } from './counterplay.ts'
import type { Game } from './sim.ts'

const smooth = T.MathUtils.smoothstep

// The GLB contains only one copy of each rigid part. Keep the quantization
// transform on the child and animate the parent in metres.
export function vault(arena: T.Group, source: T.Group, core: T.Object3D, wings: T.Object3D[]) {
  const root = add(arena, new T.Group())
  const engine = add(root, new T.Group(), 0, 6.5, -17)
  const release = { value: 0 }
  const enamel = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.43,
    roughness: 0.31,
    fog: false,
    side: T.DoubleSide,
  })
  enamel.onBeforeCompile = (shader) => {
    shader.uniforms.release = release
    shader.fragmentShader =
      'uniform float release;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 paint = vColor.rgb;
      float lamp = smoothstep(.89,.99,max(paint.r,paint.b));
      float ruby = smoothstep(.9,1.,paint.r)*(1.-smoothstep(.2,.48,paint.g));
      outgoingLight = mix(outgoingLight*.61+paint*.17, paint*2.35,lamp);
      outgoingLight *= 1.-.33*ruby;
      outgoingLight = mix(outgoingLight,vec3(.04,1.6,1.13),ruby*release);
      #include <opaque_fragment>`,
      )
  }
  function part(name: string, parent: T.Object3D) {
    const pivot = add(parent, new T.Group())
    const mesh = source.getObjectByName(name)!.clone() as T.Mesh
    mesh.material = enamel
    pivot.add(mesh)
    return pivot
  }
  part('Vault', engine)
  const inner = part('Inner', engine),
    outer = part('Outer', engine)
  const aura = halo(engine, 0xff194b, 24, 0.4, 0, 0, 1.5)
  for (const s of [-1, 1]) halo(engine, 0x296aff, 15, 0.34, s * 9, 2, 2)
  const solar = part('Corona', core)
  solar.position.z = -1.87
  const banks = [-1, 1].map((side) => ({
    side,
    mask: part('Reflection', root),
    fan: part('Pinion', core),
  }))
  const matrix = new T.Matrix4(),
    rotation = new T.Quaternion(),
    euler = new T.Euler()
  const pos = new T.Vector3(),
    scale = new T.Vector3()
  function rack(name: string) {
    const mesh = source.getObjectByName(name) as T.Mesh
    const clones = add(root, new T.InstancedMesh(mesh.geometry, enamel, 28))
    clones.frustumCulled = false
    mesh.updateMatrix()
    return { clones, local: mesh.matrix }
  }
  const cells = rack('Cell'),
    bars = rack('Bars'),
    threads = rack('Thread')
  const sparks = add(root, new T.InstancedMesh(new T.OctahedronGeometry(1), bright(0xff8151, 2.1), 144))
  sparks.frustumCulled = false
  const rings = Array.from({ length: Math.max(...ringsPerPrism) }, () => {
    const material = bright(0xff1841, 2.1)
    const ring = add(root, new T.Mesh(new T.TorusGeometry(1, 0.5, 12, 128), material))
    // Expand the centreline without stretching the tube. Clip the wave
    // at the actual field boundary, including the gate behind the crown.
    const radius = { value: 0 }
    material.onBeforeCompile = (shader) => {
      shader.uniforms.radius = radius
      shader.vertexShader =
        'uniform float radius; varying vec2 deck;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        vec3 transformed = vec3(cos(uv.x*6.2831853),sin(uv.x*6.2831853),0.)*radius +
          normal*vec3(${waveWidth},${waveWidth},.32);
        deck = transformed.xy + vec2(0.,${waveOrigin.toFixed(1)});
      `,
        )
      shader.fragmentShader =
        'uniform float radius; varying vec2 deck;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        if(length(deck)>${arenaRadius.toFixed(1)} || deck.y>5.1) discard;
        vec2 delta = deck - vec2(0.,${waveOrigin.toFixed(1)});
        float offset = abs(length(delta) - radius);
        float spoke = smoothstep(.7,.82,cos(48.*atan(delta.y,delta.x)));
        outgoingLight *= .24+.58*spoke+1.3*smoothstep(.42,.54,offset);
        outgoingLight += vec3(1.,.82,.54)*(1.-smoothstep(.055,.16,offset));
        #include <opaque_fragment>`,
        )
    }
    ring.frustumCulled = false
    ring.rotation.x = -Math.PI / 2
    ring.position.set(0, 0.39, -waveOrigin)
    return { ring, radius, material }
  })
  return (g: Game, time: number, still: boolean) => {
    const b = g.boss
    root.visible = b.active
    if (!b.active) return
    const t = still ? 0 : time
    const collapse = still ? Number(b.defeated && b.collapse > 0.6) : b.collapse
    const unlock = smooth(collapse, 0.29, 0.85)
    release.value = unlock
    engine.position.y = 6.5 + unlock * 26
    inner.rotation.z = t * 0.27 + collapse * 1.6
    outer.rotation.z = -t * 0.16 - collapse * 1.8
    aura.material.opacity = 0.26 + 0.12 * Math.sin(t * 2)
    const hits = b.damage - Number(b.contactAge < 0)
    // Discharge the cells in pairs, from the runway up to the ceiling.
    for (let i = 0; i < 28; i++) {
      const side = i < 14 ? -1 : 1,
        j = i % 14
      const row = Math.floor(j / 4),
        col = (j % 4) + Number(row === 3)
      const x = side * (10.3 + col * 2.52 + row * 0.27),
        y = 2 + row * 3.65 + col * 0.28,
        z = -11.4 + col * 1.19
      const rescued = Math.floor((j * 9) / 14) + 1
      const u = rescued > hits ? 0 : still || rescued < hits ? 1 : smooth(b.contactAge, 0, 96)
      pos.set(x, y, z)
      rotation.setFromEuler(euler.set(0, -side * 0.32, 0))
      cells.clones.setMatrixAt(i, matrix.compose(pos, rotation, scale.setScalar(1)).multiply(cells.local))
      bars.clones.setMatrixAt(
        i,
        matrix.compose(pos, rotation, scale.set(1, 1 - smooth(u, 0, 0.32), 1)).multiply(bars.local),
      )
      const lift = smooth(u, 0.15, 1)
      pos.set(x - side * lift * 3, y + 0.13 * Math.sin(t * 3 + i) + lift * lift * 14, z + lift * 6)
      rotation.setFromEuler(
        euler.set(0.13 * Math.sin(t + i), -side * 0.32, 0.16 * Math.sin(t * 2 + i) + side * lift * tau),
      )
      threads.clones.setMatrixAt(
        i,
        matrix.compose(pos, rotation, scale.setScalar(1 - smooth(lift, 0.72, 1))).multiply(threads.local),
      )
    }
    for (const rack of [cells, bars, threads]) rack.clones.instanceMatrix.needsUpdate = true
    sparks.visible = !still
    if (!still)
      for (let i = 0; i < sparks.count; i++) {
        const h = (i * 0.618 + t * (0.07 + 0.013 * (i % 6))) % 1
        const size = 0.037 * (1 + 0.6 * Math.sin(i + 5 * t))
        sparks.setMatrixAt(
          i,
          matrix
            .makeScale(size, size * 1.75, size)
            .setPosition(19 * Math.sin(i * 17) + 0.45 * Math.sin(t + i), h * 17, -14 + (i % 13)),
        )
      }
    sparks.instanceMatrix.needsUpdate = true
    const shift = still ? 0 : b.switching ? smooth(b.contactAge, 12, 100) : 0
    const form = b.act + shift
    const split = 1 - Math.abs(2 - form),
      fire = smooth(form, 2, 3) * (1 - smooth(collapse, 0.17, 0.62))
    const wind =
      b.waves && b.phase ? wave(b, Math.min(b.waves - 1, Math.floor(b.phase / echoDelay))).age : -100
    const draw = still ? 0 : smooth(wind, -windup, 0) * (1 - smooth(wind, 0, 30))
    const slam = still ? 0 : smooth(wind, -5, 9) * (1 - smooth(wind, 9, 47))
    core.position.y += (1.27 + 0.54 * fire + 0.82 * draw - 0.71 * slam) * (1 - collapse)
    core.rotation.x += 0.22 - 0.26 * draw + 0.26 * slam
    core.scale.multiplyScalar(1.22 - 0.16 * split + 0.08 * fire)
    solar.visible = fire > 0
    solar.scale.setScalar(fire)
    solar.rotation.z = 0.12 * t
    banks.forEach(({ side, mask, fan }, i) => {
      const wing = wings[i]
      wing.position.y += split * 1.8
      wing.rotation.z += side * (split * 0.94 - 0.46 * fire)
      mask.visible = split > 0
      const shot = b.volley[0]
      const pulse =
        !still && shot && Math.sign(shot.fromX) === side
          ? 1 - smooth(Math.abs(b.phase - shot.start - 27), 0, 29)
          : 0
      mask.scale.setScalar(split * (1 + 0.19 * pulse))
      mask.position.set(side * (3 + split * 4), 5.45 + 0.53 * Math.sin(3 * t + i), -8.5)
      mask.rotation.set(-0.12, -side * 0.3, side * 0.12 * Math.cos(3 * t))
      fan.visible = fire > 0
      fan.position.set(side * (1.68 + draw * 0.72), 0, -1.34)
      fan.scale.set(side * fire, fire, fire)
      fan.rotation.set(
        0.08,
        side * (0.14 + 0.52 * draw - 0.27 * slam),
        side * (0.09 * Math.sin(t * 3) + 0.49 * draw - 0.27 * slam),
      )
    })
    rings.forEach(({ ring, radius, material }, i) => {
      const front = wave(b, i)
      ring.visible = i < b.waves && front.age >= 0 && front.radius < 23
      radius.value = front.radius
      const left = arrival(b, g.p.x - b.center.x, g.p.z - b.center.z)
      const imminent = i === b.crossed && left < parryTicks
      material.color.setHex(i < b.crossed ? mint : imminent ? 0xff8a15 : 0xff1741).multiplyScalar(1.65)
    })
  }
}
