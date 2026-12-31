import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { cityReflections } from './lighting.ts'
import { cities, columnWidth, rowDepth, shops, type Flight } from './flight.ts'
import { clusterModels } from './cluster-models.ts'
import { districtAccent, districtColor, mapMotion } from './cluster-parts.ts'
import { halo, shade, box, drum, hoop, metal, bright, black, steel, gold } from './geometry.ts'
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
  [-3.54, 1.22, 1.15],
]
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)

// The Blender rail and the flight use the same spline, including the
// elevation of the arches. Blender north maps to Three's negative Z.
export function rail(t: number) {
  const i = Math.floor(t),
    f = t - i
  const [x, y, h] = stops[i] ?? [-27, 0, 3.3]
  const [u, v, k] = stops[i + 1] ?? [108, 68, 4]
  return vec(
    mix(x, u, f) + (x === u ? (x ? 13 : -13) * Math.sin(f * Math.PI) : 0),
    mix(h, k, smooth(f)) + 1.2 * Math.sin(f * Math.PI) ** 2,
    -mix(y, v, smooth(f)) + (x === u ? 0 : 2.5 * Math.sin(tau * f)),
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
    progress: number[] = [],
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
        progress.push(t)
        coords.push(length, k + 0.5 * side)
      }
      if (j) indices.push(n - 8, n - 7, n, n, n - 7, n + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('station', new T.Float32BufferAttribute(progress, 1))
  geo.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  geo.setIndex(indices)
  const uniforms = { time: { value: 0 }, accent: { value: new T.Color() }, powered: { value: 0 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
      attribute float station;
      varying vec2 lane;
      varying float stationIndex, depth;
      void main(){
        lane = uv;
        stationIndex = station;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        depth = gl_Position.w;
      }`,
    fragmentShader: `
      varying vec2 lane;
      varying float stationIndex, depth;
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
        float live = 1.-smoothstep(powered,powered+.1,stationIndex);
        vec3 hue = mix(vec3(.018,.58,1.),accent,step(1.5,n));
        vec3 glow = hue*(.08+stripe*.21+core*.52+packet*(1.4+3.1*core));
        glow += vec3(.63,.78,1.)*core*packet*1.76;
        float falloff = 1. - .94 * smoothstep(30., 72., depth);
        gl_FragColor = vec4(glow*mix(.48,1.,live)*falloff,1.);
      }`,
  })
  return { mesh: new T.Mesh(geo, mat), uniforms }
}

// Service markings ride on the geometry, so their perspective follows the
// camera during a crossing. Use the same type as Free Play.
function signs(scene: T.Scene, view: View) {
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
  const billboards: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = []
  for (const [i, id] of levels.entries()) {
    const p = rail(i)
    const accent = districtAccent(id)
    const name = courses[id].name.toUpperCase()
    const width = Math.min(12, 4.1 + name.length * 0.85)
    function paintCity(ctx: CanvasRenderingContext2D, locked: boolean, compact: boolean) {
      // Keep the WebGL texture dimensions fixed as the sign changes shape.
      ctx.canvas.width = Math.round((width * 160) / 2.45)
      const w = compact ? 160 : ctx.canvas.width
      ctx.scale(ctx.canvas.width / w, 1)
      const panel = ctx.createLinearGradient(0, 0, 0, 160)
      panel.addColorStop(0, '#243b60')
      panel.addColorStop(1, '#040d20')
      ctx.fillStyle = panel
      ctx.fillRect(0, 0, w, 160)
      ctx.fillStyle = locked ? '#ff849b' : accent
      ctx.fillRect(0, 0, w, 6)
      ctx.fillRect(0, 150, w, 10)
      if (!compact) {
        ctx.save()
        ctx.transform(1, 0, -0.22, 1, 0, 0)
        ctx.fillRect(40, 17, 119, 122)
        for (let j = 0; j < 3; j++) ctx.fillRect(w - 43 + j * 18, 19, 9, 33)
        ctx.restore()
      }
      ctx.font = 'italic 900 98px "Barlow Condensed"'
      ctx.textAlign = 'center'
      if (!compact) ctx.fillStyle = '#06132b'
      if (locked) {
        ctx.strokeStyle = ctx.fillStyle
        ctx.lineWidth = 12
        ctx.beginPath()
        ctx.arc(82, 66, 24, Math.PI, 0)
        ctx.lineTo(106, 81)
        ctx.stroke()
        ctx.fillRect(46, 67, 72, 52)
        ctx.fillStyle = compact ? '#08152a' : '#ff9bab'
        ctx.fillRect(77, 81, 10, 24)
      } else ctx.fillText(String(i + 1).padStart(2, '0'), 82, 112)
      if (compact) return
      ctx.fillStyle = '#ffffff'
      ctx.font = 'italic 900 126px "Barlow Condensed"'
      ctx.fillText(name, (w + 109) / 2, 122, w - 208)
    }
    const billboard = sign(width, 2.45, (ctx) => paintCity(ctx, false, false))
    billboard.userData.locked = false
    // Keep the entire route open beneath the floating gate marker.
    const lamp = bright(districtColor(id))
    for (const s of [-1, 1]) box(billboard, lamp, 0.65, 0.08, 0.22, s * (width * 0.5 - 0.53), -1.35, -0.15)
    billboard.userData.update = (locked: boolean, compact: boolean, nearby: boolean) => {
      billboard.visible = nearby
      if (!nearby) return
      if (billboard.userData.locked === locked && billboard.userData.compact === compact) return
      // Keep neighboring markers low over their roofs, clear of the corner controls.
      const rise = compact ? 7 : 9.35
      billboard.position.y = p.y + rise
      billboard.scale.x = compact ? 2.45 / width : 1
      billboard.userData.compact = compact
      const texture = billboard.material.map!
      paintCity((texture.image as HTMLCanvasElement).getContext('2d')!, locked, compact)
      texture.needsUpdate = true
      billboard.userData.locked = locked
      billboard.material.color.setHex(locked ? 0xebdce3 : 0xffffff)
    }
    billboard.position.copy(p).add(vec(0, 9.35, -8.6))
    box(billboard, steel, width + 0.24, 2.68, 0.36, 0, 0, -0.19, 0.1)
    billboards.push(billboard)

    const pad = sign(2.84, 1.03, (ctx) => {
      ctx.fillStyle = '#a1bedb'
      ctx.font = 'italic 900 94px "Barlow Condensed"'
      ctx.fillText('GPU', 48, 114)
      ctx.fillStyle = accent
      ctx.font = 'italic 900 144px "Barlow Condensed"'
      ctx.fillText(String(i + 1).padStart(2, '0'), 271, 130)
      ctx.fillRect(228, 40, 5, 80)
    })
    pad.position.copy(p).add(vec(0, -2.24, 2.546))
    if (i === levels.length - 1) continue
    const board = route.clone()
    board.position.copy(rail(i + 0.31)).add(vec(0, 1.2, 4.16))
    scene.add(board)
  }
  scene.remove(route)
  const brass = metal(0xf69330)
  const neon = bright(gold, 2)
  const gems = shops.map((dock) => {
    const pad = new T.Group()
    pad.position.set(dock.x, dock.y, dock.z)
    drum(pad, black, 1.65, 8, -4.5, 12)
    drum(pad, brass, 2.52, 0.8, -0.65, 12)
    drum(pad, steel, 2.84, 0.5, -0.18, 12)
    hoop(pad, neon, 2.59, 0.09, 0.1)
    hoop(pad, neon, 1.71, 0.08, -1.37)
    hoop(pad, brass, 1.98, 0.18, 2.05, false)
    hoop(pad, neon, 1.82, 0.05, 2.05, false)
    const gem = view.relay.clone()
    gem.position.set(0, 2.12, 0)
    pad.add(gem)
    halo(pad, 0x33cfff, 5, 0.7, 0, 2, 0)
    const label = sign(4.5, 1.4, (ctx) => {
      ctx.fillStyle = '#ffcd52'
      ctx.font = 'italic 900 126px "Barlow Condensed"'
      ctx.textAlign = 'center'
      ctx.fillText('SHOP', 256, 124)
      ctx.fillRect(0, 0, 512, 7)
      ctx.fillRect(0, 153, 512, 7)
    })
    label.position.set(0, 4.62, 0)
    label.rotation.x = -0.52
    pad.add(label)
    scene.add(pad)
    return gem
  })
  return { gems, billboards }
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
  const palette = levels.map((id) => new T.Color(districtColor(id)))
  // Separate the active miniature from the cabinets two rows behind it.
  bloom.post.uniforms.hazeStrength.value = 0.08
  const distance = new T.Fog(0x060c20, 32, 89)
  scene.fog = distance
  scene.background = distance.color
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
  const { gems, billboards } = signs(scene, view)
  const crew = squad(view, scene)
  const signal = bright(gold, 1.8)
  const landing = hoop(scene, signal, 3.8, 0.075)
  const lanes = traffic()
  const spill = new T.PointLight(0xffc247, 48, 10)
  const key = new T.PointLight(0x66ceff, 28, 12)
  scene.add(lanes.mesh, spill, key)
  const gantries: T.Object3D[] = []
  const rotors: T.Object3D[] = []
  const drives: ((t: number) => void)[] = []
  const machines = clusterModels(scene, view.clusterSources)
  const enamel = hardware()
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  let dirty = true
  const ready = loader.loadAsync(import.meta.env.BASE_URL + 'cluster/fabric.glb').then(({ scene: map }) => {
    scene.add(map)
    map.traverse((o) => {
      if (o.name.startsWith('Gantry')) gantries.push(o)
      if (o.name.startsWith('Axle_')) rotors.push(o)
      const move = mapMotion(o)
      if (move) drives.push(move)
      if (!(o instanceof T.Mesh)) return
      o.material = enamel
      o.receiveShadow = true
      o.castShadow = !move && !o.name.startsWith('Gantry') && !o.name.startsWith('Rotor')
    })
    dirty = true
  })
  const lastShadow = vec(-100, 0, 0)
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
    pilot?: Flight,
    shortcut?: { start: number; end: number; progress: number },
  ) {
    const p = pilot ? vec(pilot.x, pilot.y, pilot.z) : rail(index)
    if (shortcut) {
      p.copy(rail(shortcut.start)).lerp(rail(shortcut.end), shortcut.progress)
      p.y += 16 * Math.sin(Math.PI * shortcut.progress)
    }
    // The overhead service trays run through the free camera's airspace.
    for (const gantry of gantries) gantry.visible = !pilot
    for (const gem of gems) gem.rotation.y = elapsed * 1.65
    landing.visible = !!pilot
    if (pilot) {
      const dock = pilot.nearest
      landing.position.set(dock.x, dock.y + 0.42, dock.z)
      landing.scale.setScalar(1 + 0.054 * Math.sin(elapsed * 3))
      signal.color
        .setHex(dock.shop ? gold : dock.i > clears ? 0xff6483 : 0x64ffcf)
        .multiplyScalar(pilot.inRange ? 2.3 : 1.15)
    }
    const focus = p.clone().add(vec(0.5, 2.45, -4.64))
    const portrait = camera.aspect < 1
    if (portrait) focus.x -= 0.44
    const bob = Math.sin(elapsed * 0.58)
    const offset = vec(-8.7 + pan + 0.66 * bob, 12.4 + 0.25 * bob, 22.35)
    if (portrait) offset.multiplyScalar(1.27)
    // Move in behind the squad as the rail leaves the station.
    const heading = shortcut
      ? rail(shortcut.end).sub(rail(shortcut.start)).normalize()
      : rail(index + 0.01)
          .sub(rail(index - 0.01))
          .normalize()
          .multiplyScalar(direction)
    offset.lerp(vec(-9 * heading.x, 13, 14 - 4 * heading.z), flight)
    focus.lerp(p.clone().add(vec(2 * heading.x, 1.5, 2 * heading.z)), flight)
    if (pilot) {
      const a = smooth(pilot.blend)
      offset.lerp(vec(0, 33, 27).multiplyScalar(portrait ? 1.18 : 1), a)
      // Look further down as we climb so the landing ring stays in view.
      const tilt = 1.6 + Math.max(0, p.y - 13) * 0.62
      focus.lerp(p.clone().add(vec(pilot.vx * 0.16, -tilt, pilot.vz * 0.16 - 1)), a)
    }
    camera.position.copy(p).add(offset)
    camera.lookAt(focus)
    camera.rotateZ(0.042 * flight * direction * Math.sin(tau * index))
    camera.updateMatrixWorld()
    for (const [i, board] of billboards.entries()) {
      board.quaternion.copy(camera.quaternion)
      // Mark the current district and its immediate surroundings.
      const nearby =
        Math.abs(cities[i].x - p.x) <= columnWidth * 1.4 && Math.abs(cities[i].z - p.z) <= rowDepth * 1.4
      board.userData.update(i > clears, i !== Math.round(index), nearby)
    }
    if (dirty || lastShadow.distanceTo(p) > 8) {
      sun.target.position.copy(p)
      sun.position.copy(p).add(vec(-23, 31, -12))
      renderer.shadowMap.needsUpdate = true
      lastShadow.copy(p)
      dirty = false
    }
    const from = Math.floor(shortcut?.start ?? index)
    const to = shortcut?.end ?? Math.min(from + 1, stops.length - 1)
    const blend = shortcut?.progress ?? smooth(index - from)
    const a = skies[levels[from]],
      b = skies[levels[to]]
    weather.air.value.lerpColors(a.air.value, b.air.value, blend)
    weather.radiance.value.lerpColors(a.radiance.value, b.radiance.value, blend)
    distance.color.copy(weather.air.value).multiplyScalar(0.21)
    sun.color.copy(weather.radiance.value).lerp(warmLight, 0.42)
    lanes.uniforms.time.value = elapsed
    lanes.uniforms.powered.value = clears
    lanes.uniforms.accent.value.lerpColors(palette[from], palette[to], blend)
    spill.color.copy(lanes.uniforms.accent.value)
    spill.position.copy(p).add(vec(-2.8, 4.2, -4.7))
    key.position.copy(p).add(vec(2, 2.4, 1.2))
    for (const rotor of rotors) rotor.rotation.z = -elapsed * 1.66
    for (const drive of drives) drive(elapsed)
    machines(elapsed, p)
    for (const [i, { robot, jet, shadow }] of crew.entries()) {
      const t = index - direction * flight * i * 0.045
      const pos = pilot
        ? p.clone()
        : shortcut
          ? p.clone().addScaledVector(heading, -flight * i * 1.4)
          : rail(t)
      shadow.visible = !pilot && !shortcut
      const yaw = Math.atan2(heading.x, heading.z)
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
      if (pilot) {
        const speed = Math.hypot(pilot.vx, pilot.vz)
        const bank = Math.min(1, speed / 12)
        const yaw = pilot.yaw
        if (i) {
          const trail = vec((i - 2) * 1.62, 0, -(i === 2 ? 3.7 : 2.55) - speed * 0.045)
          trail.applyAxisAngle(up, yaw)
          pos.lerp(trail.add(p).add(vec(0, y, 0)), bank)
          robot.position.copy(pos)
        }
        robot.rotation.y += yaw
        robot.rotation.z -= pilot.vx * 0.012
        robot.rotation.x += bank * 0.39
      }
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
    const board = billboards[i]
    const top = vec(0, -1.32, 0).applyQuaternion(board.quaternion).add(board.position).project(camera)
    return { center, top, sign: board.visible ? board.position.clone().project(camera) : undefined }
  }
  return { resize, draw, project, ready }
}
