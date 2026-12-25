import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { cityReflections } from './lighting.ts'
import { halo, shade } from './geometry.ts'
import type { View } from './view.ts'
import { Bloom } from './bloom.ts'
import { skies } from './atmosphere.ts'
import { skyUniforms } from './horizon.ts'
import { courses, levels } from './levels.ts'
import stops from './cluster-layout.json'

const mix = T.MathUtils.lerp
const smooth = (f: number) => f * f * (3 - 2 * f)
const tau = Math.PI * 2
const up = new T.Vector3(0, 1, 0)
const formation = [
  [0.12, 1.76, 1.65],
  [-1.91, 1.45, 1.34],
  [-3.04, 1.95, 0.14],
  [-3.54, 0.76, 1.8],
]
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)

// The Blender rail and the flight use the same spline, including the
// elevation of the arches. Blender north maps to Three's negative Z.
function rail(t: number) {
  const i = Math.floor(t),
    f = t - i
  const [x, y, h] = stops[i] ?? [-27, -10, 3.3]
  const [u, v, k] = stops[i + 1] ?? [324, 140, 4]
  return vec(
    mix(x, u, f),
    mix(h, k, smooth(f)) + 1.2 * Math.sin(f * Math.PI) ** 2,
    -mix(y, v, smooth(f)) + 2.5 * Math.sin(tau * f),
  )
}

// Vertex paint above the metal palette marks light guides and rack LEDs.
// Keep the optics used by the race so the handoff preserves their glow.
function hardware() {
  const panel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.39, metalness: 0.49 })
  panel.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 signal = vColor.rgb;
      float lamp = smoothstep(.57,.74,max(signal.r,max(signal.b,signal.g)));
      totalEmissiveRadiance += signal * lamp * 1.65;
    `,
    )
  }
  return panel
}

// The shader scrolls light along arc length. Two fibres run in each
// direction, with different packet lengths and separate transmit clocks.
function traffic() {
  const vertices: number[] = [],
    coords: number[] = [],
    indices: number[] = []
  const distance = new T.Vector3()
  let length = 0
  for (let j = 0; j <= stops.length * 96; j++) {
    const t = j / 96 - 1
    const p = rail(t)
    const tangent = rail(t + 0.001).sub(rail(t - 0.001))
    const across = tangent.cross(up).normalize()
    if (j) length += distance.distanceTo(p)
    distance.copy(p)
    for (let k = 0; k < 4; k++) {
      const n = vertices.length / 3
      for (const side of [-1, 1]) {
        const v = p.clone().addScaledVector(across, (k - 1.5) * 0.417 + 0.211 * side)
        vertices.push(v.x, v.y + 0.151, v.z)
        coords.push(length, k + 0.5 * side)
      }
      if (j) indices.push(n - 8, n - 7, n, n, n - 7, n + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  geo.setIndex(indices)
  const uniforms = { time: { value: 0 }, accent: { value: new T.Color() }, powered: { value: 0 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 lane;
      varying float east;
      void main(){
        lane = uv;
        east = position.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 lane;
      varying float east;
      uniform float time, powered;
      uniform vec3 accent;
      void main(){
        float n = floor(lane.y+.5);
        float side = abs(lane.y-n)*2.;
        float dir = n<2. ? 1. : -1.;
        float d = lane.x*dir-time*(8.4+n*1.72)+n*11.;
        float phase = fract(-d/(5.75+n*1.12));
        float packet = (1.-smoothstep(.0,.52,phase))*smoothstep(.0,.022,phase);
        float core = 1.-smoothstep(.06,.43,side);
        float stripe = 1.-smoothstep(.0,.18,abs(side-.74));
        float live = 1.-smoothstep(powered,powered+3.,east);
        vec3 hue = mix(vec3(.018,.58,1.),accent,step(1.5,n));
        vec3 glow = hue*(.08+stripe*.21+core*.52+packet*(1.4+3.1*core));
        glow += vec3(.63,.78,1.)*core*packet*1.76;
        gl_FragColor = vec4(glow*mix(.48,1.,live),1.);
      }`,
  })
  return { mesh: new T.Mesh(geo, mat), uniforms }
}

// Service markings ride on the geometry, so their perspective follows the
// camera during a crossing. Use the same type as Free Play.
function signs(scene: T.Scene) {
  function sign(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
    const sheet = document.createElement('canvas')
    sheet.width = 512
    sheet.height = 160
    const ctx = sheet.getContext('2d')!
    ctx.fillStyle = '#06132b'
    ctx.fillRect(0, 0, 512, 160)
    paint(ctx)
    const map = new T.CanvasTexture(sheet)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map }))
    scene.add(mesh)
    return mesh
  }
  const route = sign(4.07, 1.08, (ctx) => {
    ctx.fillStyle = '#9ffaff'
    ctx.font = 'italic 900 91px "Barlow Condensed"'
    ctx.fillText('INFINIBAND', 17, 111, 327)
    for (let i = 0; i < 3; i++) {
      const x = 357 + i * 46
      ctx.fillStyle = ['#1b778f', '#46d2ed', '#c1ffff'][i]
      ctx.beginPath()
      for (const [u, v] of [
        [0, 47],
        [23, 47],
        [53, 81],
        [23, 115],
        [0, 115],
        [29, 81],
      ])
        ctx.lineTo(x + u, v)
      ctx.fill()
    }
  })
  for (const [i, id] of levels.entries()) {
    const pad = sign(2.84, 1.03, (ctx) => {
      ctx.fillStyle = '#a1bedb'
      ctx.font = 'italic 900 94px "Barlow Condensed"'
      ctx.fillText('GPU', 48, 114)
      ctx.fillStyle = '#' + courses[id].color.toString(16).padStart(6, '0')
      ctx.font = 'italic 900 144px "Barlow Condensed"'
      ctx.fillText(String(i + 1).padStart(2, '0'), 271, 130)
      ctx.fillRect(228, 40, 5, 80)
    })
    const p = rail(i)
    pad.position.copy(p).add(vec(0, -2.24, 2.546))
    if (i === levels.length - 1) continue
    const board = route.clone()
    board.position.copy(rail(i + 0.31)).add(vec(0, 1.2, 4.16))
    scene.add(board)
  }
  scene.remove(route)
}

function squad(view: View, scene: T.Scene) {
  const models = [view.hull, view.actors.pupil, view.actors.pupil, view.actors.pupil]
  return models.map((source, i) => {
    const robot = source.clone()
    robot.visible = true
    robot.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.receiveShadow = false
        o.castShadow = false
        o.renderOrder = 0
      }
    })
    robot.scale.setScalar(i ? 0.73 : 1.65)
    const jet = new T.Group()
    halo(jet, i ? 0x00eeff : 0xffc124, i ? 1.65 : 3.2, 0.95, 0, 0)
    const shadow = new T.Mesh(
      new T.PlaneGeometry(i ? 1.4 : 3, i ? 1.3 : 2),
      new T.MeshBasicMaterial({
        map: shade,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        color: 0x06284a,
      }),
    )
    shadow.rotation.x = -Math.PI / 2
    scene.add(robot, jet, shadow)
    return { robot, jet, shadow }
  })
}

export function skyline(canvas: HTMLCanvasElement, view: View) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(39, 1, 0.2, 162)
  const renderer = new T.WebGLRenderer({ canvas })
  const bloom = new Bloom()
  const weather = skyUniforms(skies.tesla)
  // Clone the interpolated colours. The race owns the original uniforms.
  weather.air = { value: weather.air.value.clone() }
  weather.radiance = { value: weather.radiance.value.clone() }
  bloom.setSky(weather)
  const palette = levels.map((id) => new T.Color(courses[id].color))
  const fog = new T.Fog(0x484578, 24, 76)
  scene.fog = fog
  scene.background = fog.color
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  scene.environment = cityReflections(renderer)
  scene.environmentIntensity = 0.29
  const warmLight = new T.Color(0xfff1de)
  const sun = new T.DirectionalLight(0xfff0ce, 3.4)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 21, bottom: -21, near: 1, far: 90 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00027
  sun.shadow.normalBias = 0.042
  sun.shadow.radius = 3
  const rim = new T.DirectionalLight(0x8abaff, 1.78)
  rim.position.set(8, 5, 14)
  scene.add(sun, sun.target, rim, new T.HemisphereLight(0xbedeff, 0x5377dc, 1.35))
  signs(scene)
  const crew = squad(view, scene)
  const lanes = traffic()
  const spill = new T.PointLight(0xffc247, 48, 10)
  const key = new T.PointLight(0x66ceff, 28, 12)
  scene.add(lanes.mesh, spill, key)
  const rotors: T.Object3D[] = []
  const enamel = hardware()
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  let dirty = true
  const ready = loader.loadAsync(import.meta.env.BASE_URL + 'cluster/fabric.glb').then(({ scene: map }) => {
    scene.add(map)
    map.traverse((o) => {
      if (o.name.startsWith('Axle_')) rotors.push(o)
      if (!(o instanceof T.Mesh)) return
      o.material = enamel
      o.receiveShadow = true
      o.castShadow = !o.name.startsWith('Gantry') && !o.name.startsWith('Rotor')
    })
    dirty = true
  })
  let lastShadow = -100
  let quality: boolean | undefined
  function resize(w: number, h: number, low: boolean) {
    camera.aspect = w / h
    camera.fov = 39 + Math.max(0, 1 - camera.aspect) * 30
    camera.updateProjectionMatrix()
    const scale = Math.min(low ? 0.83 : 1.5, Math.max(1, devicePixelRatio), 2400 / Math.max(w, h))
    renderer.setSize(Math.round(w * scale), Math.round(h * scale), false)
    if (quality !== low) {
      bloom.sceneTarget.dispose()
      bloom.light.dispose()
      bloom.configure(renderer, low)
      quality = low
    }
    renderer.shadowMap.enabled = !low
    dirty = true
  }
  function draw(
    index: number,
    flight: number,
    direction: number,
    elapsed: number,
    pan: number,
    clears: number,
  ) {
    const p = rail(index)
    const focus = p.clone().add(vec(1.85, 1.18, -4.5))
    const portrait = camera.aspect < 1
    if (portrait) focus.x -= 1.35
    const bob = Math.sin(elapsed * 0.58)
    const offset = vec(-10 + pan + 0.7 * bob, 12.1 + 0.28 * bob, 22.75)
    if (portrait) offset.multiplyScalar(1.24)
    // Move in behind the squad as the rail leaves the station.
    offset.lerp(vec(-11 * direction, 6.7, 8.4), flight)
    focus.lerp(p.clone().add(vec(2 * direction, 1.5, 0)), flight)
    camera.position.copy(p).add(offset)
    camera.lookAt(focus)
    camera.rotateZ(0.042 * flight * direction * Math.sin(tau * index))
    camera.updateMatrixWorld()
    if (dirty || Math.abs(lastShadow - index) > 0.32) {
      sun.target.position.copy(p)
      sun.position.copy(p).add(vec(-23, 31, -12))
      renderer.shadowMap.needsUpdate = true
      lastShadow = index
      dirty = false
    }
    const from = Math.floor(index)
    const to = Math.min(from + 1, stops.length - 1)
    const blend = smooth(index - from)
    const a = skies[levels[from]],
      b = skies[levels[to]]
    weather.air.value.lerpColors(a.air.value, b.air.value, blend)
    weather.radiance.value.lerpColors(a.radiance.value, b.radiance.value, blend)
    fog.color.copy(weather.air.value)
    sun.color.copy(weather.radiance.value).lerp(warmLight, 0.42)
    lanes.uniforms.time.value = elapsed
    lanes.uniforms.powered.value = stops[Math.min(clears, stops.length - 1)][0]
    lanes.uniforms.accent.value.lerpColors(palette[from], palette[to], blend)
    spill.color.copy(lanes.uniforms.accent.value)
    spill.position.copy(p).add(vec(-2.8, 4.2, -1.7))
    key.position.copy(p).add(vec(2, 2.4, 1.2))
    for (const rotor of rotors) rotor.rotation.z = -elapsed * 1.66
    for (const [i, { robot, jet, shadow }] of crew.entries()) {
      const t = index - direction * flight * i * 0.045
      const pos = rail(t)
      const yaw = Math.atan2(direction, (direction * (rail(t + 0.01).z - pos.z)) / 0.27)
      const [x, y, z] = formation[i]
      shadow.position.copy(pos)
      pos.x += x * (1 - flight)
      pos.z += z * (1 - flight)
      pos.y += mix(y, i ? 1.15 : 1.95, flight) + 0.13 * Math.sin(elapsed * 3 + i * 1.5)
      robot.position.copy(pos)
      robot.rotation.set(
        -0.19 + 0.23 * flight,
        mix(0.01 + 0.1 * i, yaw, flight) + (i ? 0 : Math.PI),
        0.08 * Math.sin(elapsed * 2 + i) + flight * 0.18 * Math.sin(tau * t),
        'YXZ',
      )
      jet.position.copy(pos)
      jet.position.y -= i ? 0.03 : 0.77
      shadow.position.set(pos.x, shadow.position.y + 0.45, pos.z)
    }
    bloom.draw(renderer, scene, camera)
  }
  function project(i: number) {
    const station = rail(i)
    const center = station
      .clone()
      .add(vec(0, 1.65, -2.8))
      .project(camera)
    const top = station
      .clone()
      .add(vec(0, i === 3 || i === 4 || i === 6 || i === 8 || i === 11 ? 8.14 : 7.15, -5.75))
      .project(camera)
    return { center, top }
  }
  return { resize, draw, project, ready }
}
