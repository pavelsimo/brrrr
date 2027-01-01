import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { box, steel, black, batch, add, bright, halo, tau } from './geometry.ts'
import { bake } from './batch.ts'
import { bodywork, glazing, bowWave, exhaust, pressureTrail } from './pass-material.ts'
import { channelSurface } from './industrial.ts'
import { waterHeight } from './cooling.ts'
import { passages, passTime, type PassCity } from './city-passes.ts'
import type { Game } from './sim.ts'

type Rig = { fixed: T.Group; moving: T.Group; part: (name: string, mat?: T.Material) => T.Mesh }
const { sin, cos, PI } = Math
const smooth = T.MathUtils.smoothstep

function tesla({ fixed, moving, part }: Rig) {
  fixed.position.set(0, 15.7, -126)
  fixed.rotation.y = -0.12
  fixed.add(part('Receiver'))
  fixed.add(part('Tube', glazing(0.019, 0x3373ac)))
  moving.add(part('Glass', glazing(0.079, 0x1d7bba)))
  moving.add(part('Capsule'))
  const thread = part('Passenger')
  const passengers = [-1, 0, 1].map((seat) => {
    const rider = add(moving, thread.clone(), seat * 2.34, 0, 2.395)
    rider.rotation.x = 0.045
    return rider
  })
  const travel = { value: 0 }
  const vapor = add(
    moving,
    new T.Mesh(new T.CylinderGeometry(2.55, 1.27, 16, 40, 1, true), pressureTrail(travel)),
    -14.13,
    0,
    0,
  )
  vapor.rotation.z = PI / 2
  const air = halo(moving, 0x88faff, 6, 0.78, -6.3, 0, 0)
  air.scale.x = 12
  return (t: number) => {
    moving.position.x = 50 * t - 25
    // The captives lean into the launch, then brace for the receiver.
    passengers.forEach((rider, i) => {
      const sway = t * 11 - 0.62 * i
      rider.rotation.z = 0.13 * cos(sway) + 0.055 * (1 - i)
      rider.rotation.y = 0.17 * sin(sway * 0.69 + i * 2)
      rider.position.y = -0.032 + 0.059 * sin(sway * 1.54)
    })
    travel.value = moving.position.x
    air.material.opacity = 0.95 * smooth(t, 0.06, 0.24) * (1 - smooth(t, 0.78, 1))
  }
}

function ampere({ fixed, moving, part }: Rig) {
  fixed.position.set(0, 17.9, -53)
  fixed.rotation.y = 0.18
  fixed.add(part('Bridge'))
  moving.add(part('Trolley'))
  const pot = add(moving, new T.Group(), 0, 2.12, 0)
  const heat = { value: 0 }
  const iron = bodywork()
  const finish = iron.onBeforeCompile
  iron.customProgramCacheKey = () => 'crucible'
  iron.onBeforeCompile = (shader, renderer) => {
    finish(shader, renderer)
    shader.uniforms.heat = heat
    shader.fragmentShader =
      'uniform float heat;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 p=modelPoint;
      float plume=sin(p.x*7.+heat*41.+sin(p.z*17.+heat*62.))*.053+sin(p.z*3.+heat*20.)*.045;
      float hot=exp(-abs(p.y+1.35+plume)*2.1)+exp(-abs(p.y+6.65)*2.65);
      float scale=smoothstep(.56,.74,weather+grain*.41*fade);
      outgoingLight*=1.-scale*.34*(1.-lamp);
      outgoingLight+=vec3(1.,.165,.008)*hot*(.95+plume*2.+3.7*lamp);
      #include <opaque_fragment>`,
      )
  }
  const bucket = add(pot, new T.Group(), 0, -2.12, 0)
  bucket.add(part('Crucible', iron))
  halo(bucket, 0xff4803, 10, 0.85, 0, -6.61, 1)
  halo(bucket, 0xff6606, 12, 0.56, 0, -1.24, 2.97)
  for (const s of [-1, 1]) halo(bucket, 0xff7904, 4.2, 0.88, s * 2.88, -1.34, 1.52)
  const sparks = add(bucket, new T.InstancedMesh(new T.SphereGeometry(1, 5, 4), bright(0xff9224, 5), 104))
  sparks.frustumCulled = false
  const pose = new T.Matrix4()
  return (t: number) => {
    heat.value = t
    moving.position.x = 58 * t - 29
    pot.rotation.z = 0.105 * sin(t * 8)
    for (let i = 0; i < 104; i++) {
      const u = (i * 0.618 + t * 5) % 1
      const size = (1 - u) * 0.061
      pose
        .makeScale(size * (3 + sin(i) * 2), size, size)
        .setPosition(
          -2.85 - u * (7 + sin(i) * 4),
          (i % 2 ? -1.3 : -5.84) + u * 2 * sin(i * 7) - u * u * 3,
          cos(i * 9) * 2.5,
        )
      sparks.setMatrixAt(i, pose)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}

// Kepler's body bends continuously from rostrum through tail as it clears the water.
function kepler({ fixed, moving, part }: Rig) {
  fixed.position.set(-5, 0, -164)
  const water = { value: 0 }
  const pool = add(fixed, new T.Mesh(new T.PlaneGeometry(77, 32), channelSurface(water, false)), 0, 3.8, 0)
  pool.rotation.x = -PI / 2
  // The coolant drops back into the reservoirs through a plated trough.
  const lining = new T.Group()
  for (const s of [-1, 1]) {
    for (const z of [-16, 16]) {
      box(lining, steel, 38.5, 15, 1, s * 19.25, -3.9, z, 0.19)
      box(lining, black, 38.5, 0.76, 1.3, s * 19.25, 3.54, z, 0.14)
      box(lining, bright(0x24bcea, 0.65), 38.5, 0.12, 1.35, s * 19.25, 3.76, z)
      for (let j = 0; j < 16; j++) {
        const shard = add(lining, new T.Mesh(new T.IcosahedronGeometry(1), steel), s * (1 + j * 2.39), 3.6, z)
        shard.scale.set(1.71, 0.56 + 0.42 * sin(j * 6.9), 1.2)
      }
    }
    box(lining, steel, 1, 16, 32, s * 38.5, -4, 0)
  }
  batch(lining)
  fixed.add(lining)
  const skin = bodywork()
  const paint = skin.onBeforeCompile
  const phase = { value: 0 }
  skin.customProgramCacheKey = () => 'kepler-whale'
  skin.onBeforeCompile = (shader, renderer) => {
    paint(shader, renderer)
    shader.uniforms.phase = phase
    shader.fragmentShader =
      `
      uniform float phase;
      float hash(vec2 p);
      float stars(vec3 p){
        vec3 cell=floor(p);
        float seed=hash(cell.xy+cell.z*vec2(3.1,7.3));
        float d=length(fract(p)-.5);
        return smoothstep(.3,.96,seed)*(1.-smoothstep(.06,.18,d))*(.5+.5*pow(abs(sin(phase*14.+seed*21.)),2.));
      }
    ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 p=modelPoint;
      float midnight=smoothstep(.033,.15,paint.b-paint.r)*(1.-lamp);
      float band=sin(p.x*.72+p.y*1.72+p.z+.24*sin(p.z*6.+phase*7.));
      float flecks=stars(p*3.)+.45*stars(p*6.);
      float ribbonLight=smoothstep(.1,1.,band);
      outgoingLight+=midnight*(vec3(.11,.41,1.3)*flecks+vec3(.048,.014,.134)*ribbonLight);
      vec3 lens=p-vec3(3.92,.47,sign(p.z)*3.42);
      outgoingLight+=vec3(.014,.45,1.35)*exp(-dot(lens,lens)*3.);
      outgoingLight+=paint*lamp*(1.+1.4*pow(abs(sin(phase*9.-p.x*.41)),8.));
      #include <opaque_fragment>`,
      )
    shader.vertexShader =
      'uniform float phase;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
      #include <beginnormal_vertex>
      float a=position.x/37.;
      mat2 bend=mat2(cos(a),-sin(a),sin(a),cos(a));
      objectNormal.xy=bend*objectNormal.xy;
    `,
        )
        .replace(
          '#include <begin_vertex>',
          `
      #include <begin_vertex>
      float fin=smoothstep(2.6,8.5,abs(position.z));
      float tail=smoothstep(3.,12.,-position.x);
      float flex=fin*1.14*sin(phase*11.)+tail*1.23*sin(phase*13.+a*5.);
      transformed.xy=bend*vec2(0.,37.+position.y+flex)-vec2(0.,37.);
    `,
        )
  }
  const body = part('Cetacean', skin)
  body.frustumCulled = false
  moving.add(body)
  // Droplets peel off the flukes on the way up. Give each release its
  // own ballistic arc instead of dragging a particle cloud with the body.
  const trail = add(moving, new T.InstancedMesh(new T.SphereGeometry(1, 4, 4), bright(0xabedff, 2.4), 960))
  const pose = new T.Matrix4()
  trail.frustumCulled = false
  const splashes = [-1, 1].map((side) => spray(moving, side * 22.38, 3.84))
  return (t: number) => {
    const a = (t - 0.5) * 4.16
    phase.value = t
    water.value = t * 78
    body.position.set(23 * sin(a), 23 * cos(a) - 2.5, 0)
    body.rotation.set(0.45 * sin(t * 8 - 2.27), 0, -a + 0.085, 'ZXY')
    for (let i = 0; i < 960; i++) {
      const born = 0.22 + 0.34 * ((i * 0.618) % 1)
      const age = (t - born) * 4
      const angle = (born - 0.5) * 4.16 - 0.37
      const radius = 23 + 2 * sin(17 * i)
      const size = age < 0 ? 0 : 0.039 * (1 - smooth(age, 0.12, 0.78)) * (1 + 0.52 * cos(7 * i))
      pose
        .makeScale(size, size * 1.91, size)
        .setPosition(
          radius * sin(angle) + age * (9 + 6 * sin(i)),
          radius * cos(angle) - 2.5 + age * (7 * cos(i) - 19 * age),
          sin(4 * i) * (2.4 + age * 7),
        )
      trail.setMatrixAt(i, pose)
    }
    trail.instanceMatrix.needsUpdate = true
    splashes[0](t * 4 - 0.32)
    splashes[1](t * 4 - 2.8)
  }
}

function spray(parent: T.Group, x: number, y: number) {
  const group = add(parent, new T.Group(), x, y, 0)
  const drops = add(group, new T.InstancedMesh(new T.SphereGeometry(1, 5, 4), bright(0x9deaff, 1.42), 340))
  drops.frustumCulled = false
  const matrix = new T.Matrix4()
  const mist = halo(group, 0x6adfff, 14, 0.38, 0, 3, 0)
  return (time: number) => {
    group.visible = time >= 0 && time < 1.6
    if (!group.visible) return
    mist.material.opacity = 0.65 * sin((PI * time) / 1.6)
    for (let i = 0; i < 340; i++) {
      const v = (i * 0.7548) % 1
      const u = Math.max(0, time - v * 0.61)
      const f = (i * 0.618) % 1
      const h = u * (18 + 10 * f) - u * u * 30
      const size = h <= 0 ? 0 : (1 - u) * (0.043 + 0.103 * v)
      const r = 2 + u * (4 + 5 * v)
      matrix.makeScale(size, size * 2.7, size).setPosition(r * cos(i), h, r * sin(i))
      drops.setMatrixAt(i, matrix)
    }
    drops.instanceMatrix.needsUpdate = true
  }
}

function maxwell({ fixed, moving, part }: Rig) {
  fixed.position.set(-13, waterHeight, -70)
  moving.scale.setScalar(1.24)
  const tug = add(moving, new T.Group())
  tug.add(part('Tug'), part('Windows', glazing(0.21, 0xc96312)))
  for (const s of [-1, 1]) {
    halo(tug, 0xffa42f, 3.8, 0.47, 1.271, 5.67, 1.132 * s)
    halo(tug, 0xffc15b, 1.94, 0.76, 2.214, 6.936, 1.34 * s)
  }
  const tow = add(moving, new T.Group())
  tow.add(part('Tow'))
  halo(tug, 0xffb53e, 3, 0.6, -0.31, 8.64, 0)
  const time = { value: 0 }
  const wave = bowWave(time)
  const sheet = new T.PlaneGeometry(1, 1, 112, 19)
  for (const s of [-1, 1]) {
    const water = add(moving, new T.Mesh(sheet, wave))
    water.scale.z = s
    water.frustumCulled = false
    const churn = add(moving, new T.Mesh(sheet, wave), -15.67, 0, 0)
    churn.scale.set(0.69, 0.61, s * 1.07)
    churn.frustumCulled = false
  }
  const m = new T.Matrix4()
  const spray = add(tug, new T.InstancedMesh(new T.SphereGeometry(1, 4, 3), bright(0xc0eaff, 1.53), 410))
  spray.frustumCulled = false
  return (t: number) => {
    // Swing out past the two valve islands as the bow rounds the intake.
    const turn = smooth(t, 0.54, 1)
    moving.position.z = 59 * t - 37
    moving.position.x = -2.4 + 3.1 * smooth(t, 0.28, 0.56) - 7.2 * turn
    moving.rotation.y = -PI / 2 + 0.09 * cos((t - 0.36) * 8) - 0.39 * turn
    tug.rotation.z = 0.038 * sin(t * 15)
    tug.position.y = 0.12 * sin(t * 18)
    tow.position.y = 0.085 * sin(t * 16 - 0.7)
    for (let i = 0; i < 410; i++) {
      const u = (i * 0.618 + t * 10) % 1
      const side = i % 2 ? 1 : -1
      const size = 0.046 * (1 - u) * (0.5 + sin(i) ** 2)
      m.makeScale(size * 1.8, size, size).setPosition(
        5.69 - u * 5,
        0.19 + u * (1 - u) * (2.24 + sin(i) * 1.81),
        side * (0.67 + Math.sqrt(u) * (3.4 + 0.8 * cos(i))),
      )
      spray.setMatrixAt(i, m)
    }
    spray.instanceMatrix.needsUpdate = true
    time.value = t * 5.2
  }
}

// The triangular mirrors only reflect the aircraft. Draw a virtual jet
// behind each pane and clip its silhouette to that pane in screen space.
function mirror(fixed: T.Group, dart: T.Mesh, x: number, tint: number, yaw: number) {
  const pane = add(fixed, new T.Group(), x, 1, -13)
  pane.rotation.y = yaw
  const width = 7,
    height = 8
  const sheet = new T.BufferGeometry()
  sheet.setAttribute(
    'position',
    new T.Float32BufferAttribute([-width, -height, 0, width, -height, 0, 0, height, 0], 3),
  )
  add(
    pane,
    new T.Mesh(
      sheet,
      new T.MeshBasicMaterial({
        color: tint,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    ),
  )
  const rim = bright(tint, 1.37)
  box(pane, steel, 0.74, 40, 1.8, 0, -28, 0)
  box(pane, steel, 14.4, 0.74, 0.72, 0, -8, 0)
  box(pane, rim, 14, 0.18, 0.1, 0, -8, 0.4)
  for (const side of [-1, 1]) {
    const edge = add(pane, new T.Group(), side * 3.5, 0, 0)
    edge.rotation.z = side * Math.atan(7 / 16)
    box(edge, steel, 0.68, 17.8, 0.72, 0, 0, 0)
    box(edge, rim, 0.17, 17.7, 0.1, 0, 0, 0.4)
  }

  const glint = new T.MeshBasicMaterial({ color: tint, vertexColors: true })
  const planeMatrix = new T.Matrix4()
  glint.onBeforeCompile = (shader) => {
    shader.uniforms.toPane = { value: planeMatrix }
    shader.uniforms.pane = { value: pane.matrixWorld }
    shader.vertexShader =
      'varying vec3 local; uniform mat4 toPane,pane;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
     #include <project_vertex>
     local=(toPane*modelMatrix*vec4(transformed,1.)).xyz;
     vec3 eye=(toPane*vec4(cameraPosition,1.)).xyz;
     // Keep buildings beyond the pane from occluding the reflected craft.
     if(eye.z>0. && local.z<0.){
       vec3 atGlass=mix(eye,local,eye.z/(eye.z-local.z));
       vec4 hit=projectionMatrix*viewMatrix*pane*vec4(mix(atGlass,local,.022),1.);
       gl_Position.z=gl_Position.w*hit.z/hit.w;
     }`,
      )
    shader.fragmentShader =
      'varying vec3 local; uniform mat4 toPane;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
     #include <color_fragment>
     vec3 eye=(toPane*vec4(cameraPosition,1.)).xyz;
     if(eye.z<0. || local.z>0.)discard;
     vec2 hit=mix(eye.xy,local.xy,eye.z/(eye.z-local.z));
     if(abs(hit.y)>8. || abs(hit.x)>7.*(.5-hit.y/16.))discard;
     diffuseColor.rgb+=.23*diffuse;`,
      )
  }
  const echo = add(pane, new T.Mesh(dart.geometry, glint))
  echo.visible = false
  echo.matrixAutoUpdate = false
  echo.renderOrder = 1
  const reflection = new T.Matrix4().makeScale(1, 1, -1)
  pane.updateWorldMatrix(true, false)
  planeMatrix.copy(pane.matrixWorld).invert()
  return (plane: T.Group) => {
    echo.visible = plane.visible
    echo.matrix.copy(reflection).multiply(planeMatrix).multiply(plane.matrixWorld)
    echo.matrixWorldNeedsUpdate = true
  }
}

function turing({ fixed, moving, part }: Rig) {
  fixed.position.set(0, 29.4, -101)
  const dart = part('Dart')
  moving.add(dart, part('Canopy', glazing(0.63, 0x003957)))
  const time = { value: 0 }
  const plume = exhaust(time)
  const echoes = [mirror(fixed, dart, 13, 0x55edff, -0.61), mirror(fixed, dart, 24, 0xff4a9c, -0.89)]
  for (const s of [-1, 1]) {
    halo(moving, 0x18eeff, 5, 0.73, -6, -0.19, s * 1.945)
    const jet = add(
      moving,
      new T.Mesh(new T.CylinderGeometry(0.062, 0.927, 18, 32, 1, true), plume),
      -15.13,
      -0.156,
      s * 1.945,
    )
    halo(moving, 0x04c4ff, 3.74, 0.94, -6.84, -0.156, s * 1.945)
    jet.rotation.z = PI / 2
  }
  return (t: number) => {
    time.value = t * 2.6
    const x = (t - 0.5) * 100
    moving.position.set(x, -1.25 + 0.009 * x * x, 0.17 * x)
    moving.rotation.set(0.78 + 0.54 * sin(t * tau), -0.17, Math.atan(0.018 * x), 'YZX')
    moving.updateWorldMatrix(true, false)
    for (const echo of echoes) echo(moving)
  }
}
const builders = { tesla, ampere, kepler, maxwell, turing }

export function cityPass(root: T.Group, level: PassCity) {
  const fixed = add(root, new T.Group())
  const moving = add(fixed, new T.Group())
  moving.visible = false
  let animate: ((t: number) => void) | undefined
  const ready = new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(import.meta.env.BASE_URL + 'pass-' + passages[level].file + '.glb')
    .then(({ scene }) => {
      const finish = bodywork()
      function part(name: string, mat: T.Material = finish) {
        const src = scene.getObjectByName(name)!.getObjectByProperty('isMesh', true) as T.Mesh
        const geo = bake(src)
        geo.setAttribute('color', src.geometry.getAttribute('color'))
        return new T.Mesh(geo, mat)
      }
      animate = builders[level]({ fixed, moving, part })
    })
    .catch((error) => console.warn('City pass unavailable', level, error))
  return {
    ready,
    update(g: Game, reduced: boolean) {
      const t = passTime(g, reduced)
      fixed.visible = Math.abs(g.p.z + fixed.position.z) < 200
      const wasVisible = moving.visible
      moving.visible = t !== undefined
      if (t !== undefined) animate?.(t)
      else if (wasVisible && level === 'turing') animate?.(1)
    },
  }
}
