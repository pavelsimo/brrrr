import { pulseGuardian } from './pulse-view.ts'
import { squad } from './relay-view.ts'
import { ShuffleView } from './shuffle-view.ts'
import { GlideView } from './glide-view.ts'
import { BreakerView } from './breaker-view.ts'
import { routeFrame } from './route-camera.ts'
import { arenaRadius, liftTicks } from './arena.ts'
import { battleCamera } from './battle-camera.ts'
import { Exhaust, Touchdown, Slipstream, bossLocator } from './motion-fx.ts'
import { accelerators } from './rail-view.ts'
import { railShot, railTransfer, tunnelCamera } from './motion-camera.ts'
import { pose, follower, ThreadTrail } from './motion.ts'
import { center } from './tunnel.ts'
import type { Flythrough } from './flythrough.ts'
import { Circuitry } from './power.ts'
import { section } from './slides.ts'
import { helix } from './boss-view.ts'
import { Hardware } from './hardware.ts'
import { stage } from './stages.ts'
import { Actors } from './actors.ts'
import type { Level } from './levels.ts'
import type { Student } from './student.ts'
import { Bloom } from './bloom.ts'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { bake, roundedBox } from './batch.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { courses } from './levels.ts'
import { railAt, cones, roofs, runway, vent, spring, steps, spin, HZ } from './course.ts'
import { Game, entrance, slot, ghostAt, type Run } from './sim.ts'
import type { Settings } from './save.ts'

import { board } from './board.ts'
import {
  tau,
  mint,
  rose,
  amber,
  gold,
  ice,
  metal,
  localLights,
  bright,
  steel,
  black,
  copper,
  cream,
  world,
  add,
  box,
  shade,
  drum,
  hoop,
  halo,
  batch,
} from './geometry.ts'
function pickup() {
  const g = new T.Group()
  hoop(g, copper, 0.56, 0.117, 0, false)
  hoop(g, bright(gold, 1.8), 0.56, 0.066, 0, false).position.z = 0.082
  const pixels = bright(0xffe684, 1.4)
  for (const x of [-0.12, 0.12])
    for (const y of [-0.12, 0.12]) box(g, pixels, 0.185, 0.185, 0.105, x, y, 0.045, 0.02)
  halo(g, amber, 3, 0.44)
  batch(g)
  return g
}
const ringModel = pickup()
function companions() {
  const body = new T.Group()
  box(body, cream, 0.86, 0.68, 0.69, 0, 0, 0, 0.15)
  box(body, black, 0.7, 0.52, 0.2, 0, 0, 0.295, 0.09)
  for (const side of [-1, 1]) {
    box(body, bright(mint), 0.059, 0.198, 0.03, side * 0.14, 0, 0.4)
    box(body, steel, 0.14, 0.32, 0.32, side * 0.43)
    box(body, bright(mint), 0.022, 0.18, 0.18, side * 0.511)
  }
  box(body, steel, 0.6, 0.44, 0.12, 0, 0, -0.335, 0.06)
  box(body, bright(0xff9a42), 0.46, 0.28, 0.05, 0, 0, -0.4, 0.04)
  box(body, black, 0.19, 0.09, 0.04, 0, 0, -0.43)
  box(body, steel, 0.38, 0.085, 0.45, 0, -0.35, 0)
  box(body, bright(mint), 0.24, 0.05, 0.22, 0, -0.41, 0)
  box(body, steel, 0.04, 0.21, 0.04, 0, 0.4)
  box(body, bright(mint), 0.08, 0.08, 0.08, 0, 0.52)
  const geos = body.children.map((m) => {
    const part = m as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
    const geo = bake(part)
    const attr = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
    const { r, g, b } = part.material.color
    for (let j = 0; j < attr.count; j++) attr.setXYZ(j, r, g, b)
    return geo.setAttribute('color', attr)
  })
  const mat = new T.MeshStandardMaterial({ vertexColors: true })
  mat.onBeforeCompile = localLights
  // A full pack behind 07 and, after a hit, another scattered on the deck.
  return new T.InstancedMesh(mergeGeometries(geos), mat, 62)
}
export class View {
  scene = new T.Scene()
  bloom = new Bloom()
  tower04 = bright(0xffad48)
  camera = new T.PerspectiveCamera(49, 1, 0.08, 160)
  baseFov = 49
  chase = 0
  bank = 0
  motors?: ReturnType<typeof accelerators>
  previousRail?: Game['link']
  transferTime = -99
  perfectTime = -99
  renderer: T.WebGLRenderer
  hero = new T.Group()
  hull = new T.Group()
  antenna = new T.Group()
  fins = new T.Group()
  idle = 0
  steering = 0
  pivot = 0
  stage = new T.Group()
  hopperRoot = new T.Group()
  power = new Circuitry()
  board = board(this.hopperRoot, courses.hopper.finish)
  actors = new Actors(this.scene)
  // Gold rings mark scattered threads until 07 sweeps them up.
  private beacons = Array.from({ length: 6 }, () => {
    const g = add(this.scene, new T.Group())
    hoop(g, bright(gold, 1.6), 1.9, 0.07)
    hoop(g, bright(gold, 1.1), 1.35, 0.035, 0.02)
    halo(g, gold, 5, 0.6, 0, 0.5)
    g.visible = false
    return g
  })
  breakers = new BreakerView()
  glide = new GlideView()
  guardians!: T.Group
  hardware = new Map<Level, Hardware>()
  worlds = new Map<Level, ReturnType<typeof stage>>()
  ghost = new T.Group()
  record = new T.Group()
  rails = new T.Group()

  freight: T.Group[] = []
  glow = new T.PointLight(amber, 5, 4)
  lamps = [bright(amber), bright(amber)]
  coins = Array.from({ length: Math.max(...Object.values(courses).map((c) => c.rings.length)) }, () =>
    ringModel.clone(),
  )
  eye?: T.Object3D
  nozzle?: T.Object3D
  shadow = new T.Mesh(
    new T.PlaneGeometry(2.4, 2.4),
    new T.MeshBasicMaterial({ color: 0x000008, map: shade, transparent: true, depthWrite: false }),
  )
  lanes = companions()
  laneShadows = new T.InstancedMesh(
    new T.PlaneGeometry(2.6, 2.4).rotateX(-Math.PI / 2),
    this.shadow.material.clone(),
    31,
  )
  rim: T.InstancedMesh
  focus = world(entrance)
  last = world(entrance)
  aim = new T.Vector3()
  yaw = 0
  pitch = 0
  face = 0
  springTime = -99
  landTime = -99
  impact = 0
  boostTime = -99
  wakeTime = -99
  wakeCount = 4
  hurtTime = -99
  flash = -99
  shuffle = new ShuffleView()
  trail = new ThreadTrail()
  exhaust = new Exhaust()
  slipstream = new Slipstream()
  touchdown = new Touchdown()
  locator = bossLocator()
  marker = new T.Group()
  aimColor = bright(mint, 1.5)
  landingAim = new T.Group()
  short = new T.Group()
  pulse = new T.Group()
  guide = new T.Group()
  touch = false
  resetCamera = false
  obstacles = roofs.map(
    (s) =>
      new T.Box3(new T.Vector3(s.x - 3.3, -18, -s.z - 3.3), new T.Vector3(s.x + 3.3, s.y + 0.15, -s.z + 3.3)),
  )
  low = false
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.scene.matrixWorldAutoUpdate = false
    this.scene.background = new T.Color(0x20385d)
    this.scene.fog = new T.FogExp2(0x253e59, 0.016)
    const pmrem = new T.PMREMGenerator(this.renderer),
      room = new RoomEnvironment()
    this.scene.environment = pmrem.fromScene(room, 0.05).texture
    this.scene.environmentIntensity = 0.42
    pmrem.dispose()
    room.dispose()
    this.hopperRoot.add(this.record, this.stage, this.rails, this.guide)
    this.scene.add(
      this.hopperRoot,
      this.breakers.root,
      this.glide.root,
      this.hero,
      this.ghost,
      this.lanes,
      this.laneShadows,
      this.glow,
      this.shadow,
      ...this.coins,
      this.shuffle.root,
      this.exhaust.mesh,
      this.slipstream.mesh,
      this.touchdown.root,
      this.locator,
      this.marker,
      this.landingAim,
      this.short,
      this.pulse,
    )
    this.renderer.info.autoReset = false
    this.scene.add(new T.HemisphereLight(0xfff1de, 0x6799ef, 0.56))
    add(this.scene, new T.DirectionalLight(0xffe6c6, 1.45), -6, 12, 4)
    add(this.scene, new T.DirectionalLight(0x81d8ff, 1.54), 6, 7, -9)
    add(this.scene, new T.PointLight(0x62aaff, 325, 48), -4, 9, -23)
    add(this.scene, new T.PointLight(0xff9858, 110, 24), 6, 8, -3)
    add(this.scene, new T.PointLight(0x4eaaff, 220, 22), 0, -6, -10)
    this.shadow.rotation.x = -Math.PI / 2
    this.rim = add(this.record, new T.InstancedMesh(roundedBox(1.05, 0.145, 1.46, 0.045), cream, 32))
    this.laneShadows.frustumCulled = false
    this.lanes.frustumCulled = false
    this.record.position.set(0, 1.78, -17)
    const trims = new T.Group()
    for (let n = 0; n < 32; n++) {
      const a = (n * tau) / 32,
        m = new T.Matrix4().makeRotationY(a)
      this.rim.setMatrixAt(n, m.setPosition(5.77 * Math.sin(a), 0, 5.77 * Math.cos(a)))
      const stripe = box(trims, steel, 0.75, 0.032, 0.17, 6.14 * Math.sin(a), 0.084, 6.14 * Math.cos(a))
      stripe.rotation.y = a
    }
    batch(trims)
    this.record.add(trims)
    this.build()
    this.resize(false)
  }
  async load() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const [study, lane, bosses] = await Promise.all(
      ['hopper', 'lane', 'guardians'].map((n) => loader.loadAsync(import.meta.env.BASE_URL + n + '.glb')),
    )
    this.guardians = bosses.scene
    const palette: Record<string, T.Material> = {
      Nickel: metal(0x596378),
      Steel: steel,
      Graphite: black,
      'Black glass': metal(0x0b1120, 0.35, 0.37),
      Copper: copper,
      'Titanium nitride': metal(0x233555),
      Encapsulant: metal(0x14223c),
      'Cerulean enamel': metal(0x087d82),
      'Coral enamel': metal(0xb7234a),
      Aqua: bright(mint, 1.2),
      Rose: bright(rose, 1.36),
      'Lane 07': bright(0xff8e43, 1.42),
      Clock: bright(ice, 1.2),
      'Distant banks': metal(0x243957),
      Silk: cream,
      'Signal orange': metal(0xf56417),
    }
    const meters: Record<string, T.Material> = {
      Steel: this.power.material(new T.Color(0x439fea), true),
      Aqua: this.power.material(new T.Color(mint), true),
      Rose: this.power.material(new T.Color(rose), true),
    }
    for (const child of [...study.scene.children]) {
      if (!(child instanceof T.Mesh)) continue
      const n = child.name,
        mat = child.material.name
      child.material = palette[mat] ?? child.material
      if (/^E_?X_?P|^Tops|^Keys/.test(n)) continue
      if (/^Skyline|^Bank_row|^Traces/.test(n)) child.position.y -= 12
      if (n.startsWith('Meters')) child.material = meters[mat] ?? child.material
      if (n === '04') child.material = this.tower04
      if (/^0[1357]/.test(n)) child.material = palette.Nickel
      if (/^Pipe|^Live/.test(n)) this.rails.add(child)
      else this.stage.add(child)
    }
    batch(this.stage)
    batch(this.rails)
    this.power.wire(this.stage)
    this.power.wire(this.rails)
    this.power.wire(this.board.scenery)
    const model = lane.scene
    model.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const mat = o.material as T.MeshStandardMaterial
      mat.onBeforeCompile = localLights
      if (mat.name === 'Porcelain') {
        mat.color.setHex(0xeddcc4)
        mat.metalness = 0.22
        mat.roughness = 0.36
      }
      if (mat.name === 'Signal orange') {
        mat.color.setHex(0xff640d)
        mat.metalness = 0.25
      }
      if (mat.name === 'Lane 07') {
        mat.emissive.setHex(0xff9446)
        mat.emissiveIntensity = 1.7
      }
      if (o.name === 'Eye') this.eye = o
      if (o.name === 'Lift') this.nozzle = o
    })
    const bounds = new T.Box3().setFromObject(model)
    model.scale.setScalar(0.85)
    model.rotation.y = Math.PI
    model.position.y = -bounds.min.y * 0.85 + 0.12
    this.pivot = model.position.y
    const ghostModel = model.clone()
    const ghostMat = new T.MeshBasicMaterial({
      color: 0x9beaff,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
    })
    ghostModel.traverse((o) => {
      if (o instanceof T.Mesh) o.material = ghostMat
    })
    this.ghost.add(ghostModel)
    // Keep the source GLB and ghost intact. Give the baked meshes local hinges.
    model.position.y = 0
    this.hero.add(this.hull)
    this.hull.add(model)
    this.antenna.position.set(0.398, 0.55, -0.156)
    this.fins.position.set(0, -0.35, -0.055)
    for (const [pivot, names] of [
      [this.antenna, ['Antenna', 'Beacon']],
      [this.fins, ['Control_fin', 'Trim']],
    ] as const) {
      model.add(pivot)
      for (const name of names) {
        const part = model.getObjectByName(name)
        if (!part) continue
        part.position.sub(pivot.position)
        pivot.add(part)
      }
    }
    hoop(this.ghost, bright(ice), 0.86, 0.027, 0.09)

    for (const [n, side] of [-1, 1].entries()) {
      box(this.hull, this.lamps[n], 0.19, 0.073, 0.085, side * 0.135, 0.536 - this.pivot, 0.622, 0.025)
    }
    // Keep every nested hero mesh out of the depth buffer until after
    // the occlusion-only locator has tested the arena geometry.
    this.hero.traverse((part) => {
      if (part instanceof T.Mesh) part.renderOrder = this.locator.renderOrder + 1
    })
    halo(this.hero, amber, 0.75, 0.66, 0, 0.12)
    hoop(this.pulse, bright(0xffe2a2), 1, 0.038)
    const guide = bright(0xffda73, 1.6)
    for (let j = 0; j < 4; j++) {
      const a = (tau * j) / 4
      const ring = new T.RingGeometry(0.51, 0.59, 12, 1, a + 0.22, Math.PI / 2 - 0.44)
      add(this.marker, new T.Mesh(ring, guide)).rotation.x = -Math.PI / 2
    }
    drum(this.marker, guide, 0.112, 0.02, 0, 16)
    batch(this.marker)
    // Keep the true shadow below 07. The segmented target shows the landing
    // with the current controls held. An X marks a missed edge.
    const backing = bright(0x09213a)
    for (let j = 0; j < 4; j++) {
      const start = (tau * j) / 4 + 0.17
      for (const [ink, width, height] of [
        [backing, 0.14, 0],
        [this.aimColor, 0.073, 0.018],
      ] as const) {
        const arc = new T.RingGeometry(0.86 - width, 0.86 + width, 12, 1, start, Math.PI / 2 - 0.34)
        add(this.landingAim, new T.Mesh(arc, ink), 0, height).rotation.x = -Math.PI / 2
      }
    }
    drum(this.landingAim, this.aimColor, 0.135, 0.06, 0.02, 16)
    batch(this.landingAim)
    const coral = bright(0xff4435, 1.8)
    for (const side of [-1, 1]) {
      box(this.short, backing, 1.9, 0.08, 0.42).rotation.y = (side * Math.PI) / 4
      box(this.short, coral, 1.74, 0.08, 0.23, 0, 0.06).rotation.y = (side * Math.PI) / 4
    }
    batch(this.short)
  }
  build() {
    const g = this.stage
    const { x, z, y, w, d } = runway
    box(g, black, w!, 1, d!, x, y - 0.55, -z, 0.18)
    box(g, steel, w! - 0.1, 0.13, d! - 0.1, x, y - 0.065, -z, 0.05)
    box(g, black, w! - 0.45, 0.045, d! - 0.23, x, y - 0.02, -z, 0.02)
    const orange = bright(amber, 1.32),
      blue = bright(ice),
      pink = bright(rose, 1.3)
    for (const s of [-1, 1]) {
      box(g, copper, 0.21, 0.09, 5.4, x + s * 2.7, y, -z)
      box(g, orange, 0.064, 0.035, 5.4, x + s * 2.7, y + 0.05, -z)
      for (let j = 0; j < 10; j++)
        box(g, steel, 0.36, 0.02, 0.055, x + s * 2.22, y + 0.013, -z + (j - 4.5) * 0.49)
      for (let n = 0; n < 3; n++)
        box(this.guide, orange, 0.62, 0.045, 0.13, s * 0.258, 0.196, 5.19 + n * 0.38).rotation.y = -s * 0.48
    }
    this.guide.position.x = x
    for (const s of [-1, 1])
      for (let n = 0; n < 3; n++)
        box(g, orange, 0.93, 0.04, 0.125, x + s * 0.387, 0.205, 2 + n * 0.53).rotation.y = -s * 0.51
    for (const s of [spring, ...steps, ...cones]) {
      const light = cones.includes(s) ? pink : orange
      const r = s === spring ? 2.21 : s.r * 0.72
      hoop(g, light, r, 0.039).position.set(s.x, s.y + 0.032, -s.z)
      halo(g, cones.includes(s) ? rose : amber, r * 3.1, 0.24, s.x, s.y + 0.12, -s.z)
    }
    const center = new T.Group()
    drum(center, copper, 1.51, 0.22, -0.13)
    drum(center, black, 1.41, 0.07, -0.035)
    hoop(center, orange, 1.32, 0.048)
    hoop(center, orange, 1.49, 0.045, -0.145)
    center.position.set(0, 2.1, -17)
    this.hopperRoot.add(center)
    for (const [i, s] of roofs.entries()) {
      const edge = i === 1 ? bright(mint) : i === 5 ? pink : steel
      box(g, edge, 6.22, 0.09, 0.08, s.x, s.y - 0.02, -s.z + 3.073)
    }
    for (let n = 0; n < 8; n++) {
      const tile = add(this.hopperRoot, new T.Group())
      box(tile, metal(0x09656c), 11.97, 0.78, 3.98, 0, -0.415, 0, 0.1)
      box(tile, bright(mint), 11.15, 0.09, 0.06, 0, -0.43, 1.99)
      for (let j = -1; j <= 1; j++) box(tile, black, 3.8, 0.03, 3.7, j * 3.94, -0.014)
      for (const dir of [-1, 1])
        box(tile, bright(mint), 0.84, 0.027, 0.12, dir * 0.36, 0.02).rotation.y = -dir * 0.62
      batch(tile)
      this.freight.push(tile)
    }
    box(g, steel, 4.5, 0.4, 4, vent.x, vent.y - 0.2, -vent.z)
    for (let i = 0; i < 3; i++)
      hoop(g, orange, 1.6 - 0.42 * i, 0.072).position.set(vent.x, vent.y + 0.05, -vent.z)
    halo(g, amber, 5, 0.65, vent.x, vent.y + 0.32, -vent.z)

    for (const s of [-1, 1]) {
      box(g, steel, 0.5, 0.5, 27, s * 6, -4, -12)
      box(g, blue, 0.1, 0.13, 27, s * 5.91, -3.59, -12)
      box(g, black, 0.8, 11, 13, s * 6.6, -4.9, -17, 0.3)
      for (let j = 0; j < 6; j++) {
        const cap = add(
          g,
          new T.Mesh(new T.CylinderGeometry(0.76, 0.76, 1.75, 24), copper),
          s * 4,
          0.28,
          -12 - j * 1.6,
        )
        const strip = drum(g, blue, 0.77, 0.07, 0, 24)
        strip.position.copy(cap.position)
        strip.position.y = -0.48
      }
      for (let j = 0; j < 7; j++)
        box(g, j % 2 ? copper : steel, 0.45, 0.28, 12, s * 6.11, 0.12 - j * 0.52, -17)
    }
    box(g, black, 12, 0.7, 10, 0, 0.46, -16)
    const dust = new T.BufferGeometry()
    let seed = 5
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    dust.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 1050 }, () => [(rand() - 0.5) * 62, rand() * 25 - 6, 10 - rand() * 54]).flat(),
        3,
      ),
    )
    this.scene.add(
      new T.Points(
        dust,
        new T.PointsMaterial({
          color: 0x9bdcff,
          size: 0.063,
          transparent: true,
          opacity: 0.6,
          depthWrite: false,
        }),
      ),
    )
  }
  resize(low: boolean) {
    if (low && !this.low) {
      this.bloom.sceneTarget.dispose()
      this.bloom.light.dispose()
    }
    this.low = low
    this.camera.aspect = innerWidth / innerHeight
    this.camera.fov = this.baseFov = Math.max(49, (2 * Math.atan(0.76 / this.camera.aspect) * 180) / Math.PI)
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(low ? 0.72 : Math.min(devicePixelRatio, 1.6))
    this.renderer.setSize(innerWidth, innerHeight, false)
  }
  signal(type: string, t: number, z: number, value = 12) {
    if (type === 'coalesce' || type === 'debugged') this.perfectTime = t
    if (['coalesce', 'wake', 'dock', 'kernel', 'dodge'].includes(type)) this.power.surge(z)
    if (type === 'recover' || type === 'tunnel' || type === 'exit') {
      this.trail.clear()
      this.exhaust.clear()
      this.touchdown.clear()
      this.previousRail = undefined
      this.transferTime = this.perfectTime = -99
      this.resetCamera = true
      this.chase = this.bank = this.steering = this.idle = this.face = this.yaw = this.pitch = 0
      this.springTime = this.boostTime = this.landTime = this.wakeTime = this.hurtTime = this.flash = -99
    }
    if (type === 'land') {
      this.landTime = t
      this.impact = T.MathUtils.clamp(value / 16, 0.4, 1.15)
    }
    if (['spring', 'catapult', 'slipstream', 'pulse'].includes(type)) this.boostTime = t
    if (type === 'jump' || this.boostTime === t) this.springTime = t
    if (['warpSplit', 'peerCopy', 'jet', 'glide', 'pounce', 'debugged'].includes(type)) this.boostTime = t
    if (type === 'wake') {
      this.wakeTime = t
      this.wakeCount = value
    }
    if (['loss', 'crash', 'hit', 'snatch'].includes(type)) this.hurtTime = t
    if (
      [
        'wake',
        'checkpoint',
        'finish',
        'clock',
        'mega',
        'smash',
        'dock',
        'kernel',
        'unlock',
        'clone',
        'cache',
        'tensor',
      ].includes(type)
    )
      this.flash = t
  }
  render(
    game: Game,
    settings: Settings,
    dt: number,
    alpha: number,
    best?: Run,
    student?: Student,
    reserve?: Student,
    intro?: Flythrough,
  ) {
    const g = intro?.preview ?? game
    this.renderer.info.reset()
    const flow = this.power.update(g, dt, settings.reduced)
    this.hopperRoot.visible = g.hopper
    let art = this.worlds.get(g.level)
    if (!g.hopper && !art) {
      art = stage(g.level)
      this.power.wire(art.scenery)
      this.worlds.set(g.level, art)
      this.scene.add(art.root)
    }
    for (const [id, world] of this.worlds) world.root.visible = id === g.level
    const sky = {
      hopper: 0x20385d,
      volta: 0x134751,
      ampere: 0x173b6a,
      blackwell: 0x402357,
      kepler: 0x185397,
      maxwell: 0x642834,
      pascal: 0x175357,
      turing: 0x511c55,
      tesla: 0x293856,
      fermi: 0x104548,
      ada: 0x482561,
      rubin: 0x1d3858,
    }[g.level]
    ;(this.scene.background as T.Color).setHex(sky)
    this.scene.fog!.color.setHex(g.hopper ? 0x253e59 : sky)
    for (const fan of art?.fans ?? []) fan.rotation.z = Math.sign(fan.position.x) * flow * 0.085
    if (art && g.level === 'rubin') {
      this.motors ??= accelerators(art.root, g.course.rails)
      this.motors(g, settings.reduced || settings.low || Math.cos(this.yaw) < 0.94)
    }
    const lifts = art?.lifts ?? [this.board.shuttle]
    lifts.forEach((m, i) => {
      const s = g.lifts[i]
      m.position.copy(world(s))
      if (art && g.level === 'turing') {
        const original = art.initial[i]
        m.scale.set(s.w! / original.w!, 1, s.d! / original.d!)
      }
    })
    let hw = this.hardware.get(g.level)
    if (!hw) {
      hw = new Hardware(
        g,
        g.course.pulses
          ? pulseGuardian(g)
          : g.level === 'rubin'
            ? helix()
            : this.guardians.getObjectByName(g.level)!,
      )
      if (hw.tunnelShell) this.power.wire(hw.tunnelShell)
      this.power.install(g, hw.root)
      this.hardware.set(g.level, hw)
      this.scene.add(hw.root)
    }
    for (const instance of this.hardware.values()) instance.root.visible = hw === instance
    hw.update(g, student, settings.reduced, reserve, !!intro)
    this.actors.update(g, student, settings.reduced, reserve)
    this.breakers.update(g, settings.reduced)
    const ghost = settings.ghost && best && g.tick && !g.finished ? ghostAt(best, g.tick) : undefined
    if (ghost) {
      this.ghost.position.copy(world(ghost))
      const next = best && ghostAt(best, g.tick + 4)
      if (next) this.ghost.rotation.y = Math.atan2(ghost.x - next.x, next.z - ghost.z)
    }
    // Keep 07 readable while both runs are on the same line.
    this.ghost.visible = !!ghost && this.ghost.position.distanceToSquared(world(g.p)) > 1

    const t = g.tick / HZ,
      p = world(g.p).lerp(this.last, 1 - alpha)
    if (this.resetCamera) p.copy(world(g.p))
    this.shuffle.update(g, p, settings.reduced)
    this.glide.update(g, p, this.camera, settings.reduced, settings.low)
    const vx = g.boss.charging ? 0 : g.v.x,
      vz = g.boss.charging ? 0 : g.v.z,
      travel = Math.hypot(vx, vz)
    const below = g.hopper && p.y < -0.65 && g.p.z > 0 && g.p.z < 29 && Math.abs(p.x) < 6.6
    const slide = g.slide
    const rail = g.rail >= 0
    const mix = (rate: number) => 1 - Math.exp(-dt * rate)
    let turn = 0
    if (travel > 0.2) {
      const angle = g.glide ? -g.glide.bank * 0.05 : Math.atan2(-vx, vz)
      turn = Math.atan2(Math.sin(angle - this.face), Math.cos(angle - this.face))
      this.face += turn * mix(16)
    }
    const steer = rail && g.lean ? -g.lean : T.MathUtils.clamp(turn * 2 - vx * 0.032, -1, 1)
    this.steering += (steer - this.steering) * mix(15)
    if (!g.tick) this.idle += Math.min(dt, 0.067)
    const clock = t + this.idle + g.boss.introAge / HZ
    const moving = !settings.reduced
    if (this.previousRail && g.ground === this.previousRail.to.id) {
      this.transferTime = this.landTime = t
      this.impact = 1.15
    }
    this.previousRail = g.link
    const transfer = moving ? railTransfer(t - this.transferTime) : 0
    const m = pose(
      clock,
      travel,
      rail ? 0 : g.v.y,
      this.steering,
      g.tight,
      t - this.springTime,
      t - this.boostTime,
      t - this.landTime,
      this.impact,
      t - this.hurtTime,
    )
    this.hero.position.copy(p)
    this.hero.rotation.y = this.face
    this.hull.position.y = this.pivot + (moving ? m.hover : 0) - transfer * 0.26
    this.hull.rotation.set(
      moving ? m.pitch - 0.12 * transfer : 0,
      moving ? (1 - m.running) * Math.sin(clock * 2.8) * 0.17 : 0,
      moving ? m.roll : 0,
      'YXZ',
    )
    // Keep 07 upright while banking for the next packet. The walls and
    // exhaust carry the speed change, leaving the gate visible.
    if (moving && g.tunnel) {
      this.hull.rotation.z = m.bank
      this.hull.rotation.x -= g.tunnel.boost * 0.24
      this.hull.scale.z = 1 + 0.19 * g.tunnel.boost
    } else this.hull.scale.z = 1
    if (moving && g.shuffle) {
      const age = T.MathUtils.clamp((g.tick - g.shuffle.tick) / 27, 0, 1)
      this.hull.rotation.z -= Math.sign(g.shuffle.dx) * tau * T.MathUtils.smootherstep(age, 0, 1)
    }
    if (g.glide) {
      this.hull.position.y += 0.27
      this.hull.rotation.z = moving ? g.glide.spin - g.glide.bank * 0.076 : 0
    }
    this.antenna.rotation.set(
      moving ? 0.59 * m.running + 0.13 * Math.sin(clock * 15) - m.land : 0,
      0,
      moving ? -m.bank * 0.75 + m.fold * 0.44 : 0,
    )
    this.fins.rotation.x = moving ? -0.62 * m.takeoff + 0.54 * m.land - 0.42 * m.running : 0
    this.fins.scale.z = moving ? 1 + 0.46 * m.running + 0.56 * m.takeoff : 1
    const activation = settings.reduced ? 1 : Math.min(1, (g.tick - g.encounters.since) / (0.45 * HZ))
    this.hero.visible = !g.cube || activation < 0.45
    this.locator.visible = g.boss.active && !g.boss.defeated
    this.locator.position.copy(p)
    this.locator.position.y += g.mega ? 1.95 : this.hull.position.y
    this.lanes.visible = !g.armored
    this.hero.scale.setScalar(g.mega ? 1 + 1.25 * activation + 0.54 * Math.sin(Math.PI * activation) : 1)
    if (moving) {
      this.hero.scale.y *= 1 + m.stretch
      this.hero.scale.x *= 1 - 0.52 * m.stretch
      this.hero.scale.z *= 1 - 0.32 * m.stretch
      // A ram buckles the shell before its suspension springs back out.
      // Keep the shadow at the true contact point and the controller live.
      const b = g.boss
      // Stick to the visor for a few frames, then spring off. Input and
      // the landing tick stay live while the shell compresses.
      if (g.level === 'pascal' && b.contactAge < 32) {
        const push = 1 - T.MathUtils.smoothstep(b.contactAge, 10, 32)
        this.hero.position.lerp(
          new T.Vector3(b.center.x + b.impact.x, b.center.y + b.impact.y, -b.center.z - b.impact.z),
          push,
        )
        this.hero.scale.y *= 1 - 0.26 * push
        this.hero.scale.x *= 1 + 0.23 * push
        this.hull.rotation.x -= push * 0.51
        this.locator.position.copy(this.hero.position)
        this.locator.position.y += this.hull.position.y
      }
      if (g.level === 'ampere' && b.contactAge < 38) {
        const age = b.contactAge
        const load = 1 - T.MathUtils.smoothstep(age, 4, 14)
        const bounce = Math.sin(Math.PI * T.MathUtils.clamp((age - 4) / 34, 0, 1))
        const give = T.MathUtils.smoothstep(age, 0, 10) * (1 - T.MathUtils.smoothstep(age, 10, 34))
        const speed = Math.max(1, Math.hypot(b.ram.x, b.ram.z))
        this.hero.position.x -= (b.ram.x / speed) * give * 0.95
        this.hero.position.z += (b.ram.z / speed) * give * 0.95
        this.hero.position.y += bounce * 0.77
        this.hull.rotation.x += 0.32 * load - 0.41 * bounce
        this.hull.rotation.z += Math.sign(b.ram.x) * 0.35 * give
        this.hero.scale.y *= 1 - 0.34 * load + 0.13 * bounce
        this.hero.scale.x *= 1 + 0.09 * load
        this.hero.scale.z *= 1 - 0.34 * load
      }
    }
    this.lamps.forEach((m) =>
      m.color
        .setHex(g.mega ? 0xf66aff : g.encounters.effect ? 0x00eeff : g.tight > 0.5 ? mint : 0xff972b)
        .multiplyScalar(1.7),
    )
    if (this.eye)
      this.eye.scale.y = moving
        ? 0.15 + 0.85 * T.MathUtils.smoothstep(Math.abs((clock % 3.8) - 3.5), 0.016, 0.095)
        : 1
    if (this.nozzle) {
      const radius = moving ? 1 + 0.2 * Math.sin(clock * 24) + 0.5 * m.takeoff : 1
      this.nozzle.scale.set(radius, 1, radius)
    }
    this.glow.position.copy(p)
    this.glow.position.y += 0.35
    this.glow.color.setHex(g.tight > 0.55 ? mint : amber)
    this.glow.intensity = 2 + (moving ? 15 * m.takeoff + 11 * m.land + 4 * m.running + 7 * m.fold : 0)
    const support = g.below
    const shadow = g.ascending ? g.p.y : (support?.y ?? -15)
    this.shadow.position.set(p.x, shadow + 0.074, p.z)
    ;(art?.barriers ?? this.board.barriers).forEach(
      (b, i) => (b.visible = g.p.z < g.course.gates[i].z || Math.cos(this.yaw) < 0),
    )
    const vote = settings.hints && !intro && g.landingVote
    this.landingAim.visible = !!vote && !vote.miss
    this.short.visible = !!vote && vote.miss
    if (vote) {
      this.aimColor.color.setHex(vote.risk ? 0xffb631 : mint).multiplyScalar(1.7)
      const target = vote.miss ? this.short : this.landingAim
      target.position.set(vote.x, vote.y + 0.15, -vote.z)
      target.scale.setScalar(1 + Math.min(0.32, Math.abs(p.z + vote.z) * 0.043))
    }
    this.marker.visible =
      !vote && !!support && !g.tunnel && !g.glide && !rail && !g.ground && p.y - shadow > 0.14
    this.marker.position.copy(this.shadow.position)
    this.marker.position.y += 0.037
    this.marker.scale.setScalar(1 + T.MathUtils.clamp((p.y - shadow) * 0.07, 0, 0.35))
    this.shadow.visible = !!support && !g.tunnel
    this.shadow.scale.setScalar(Math.max(0.45, 1 - (p.y - shadow) * 0.055))
    this.pulse.visible =
      !settings.reduced &&
      !g.encounters.effect &&
      t - this.flash < 0.24 &&
      t - this.transferTime > 0.24 &&
      t - this.landTime > 0.24
    this.pulse.position.copy(p)
    this.pulse.position.y += 0.09
    this.pulse.scale.setScalar(0.48 + (t - this.flash) * 4.8)
    this.guide.visible = settings.hints && g.p.z < 0
    this.guide.position.y = 0.02 + 0.032 * Math.sin(t * 6)
    this.record.rotation.y = -t * spin
    if (g.hopper) this.freight.forEach((o, i) => o.position.copy(world(g.moving[i])))
    this.coins.forEach((coin, n) => {
      const q = g.course.rings[n]
      coin.visible = !!q && g.awake < 32 && !g.taken.has(n)
      if (!coin.visible) return
      coin.position.copy(world(q))
      coin.position.y += 0.105 * Math.sin(t * 3 + n)
      coin.rotation.y = -this.yaw + 0.44 * Math.sin(t * 2.6 + n * 0.52)
    })
    const shadows = this.laneShadows
    shadows.visible = g.boss.active && !g.armored && !settings.low
    shadows.material.opacity = 0.88 / (1 + Math.max(0, p.y - shadow) * 0.64)
    let index = 0
    const mat = new T.Matrix4(),
      scale = new T.Vector3(),
      rotation = new T.Euler(0, 0, 0, 'YXZ'),
      tint = new T.Color()
    const addLane = (
      x: number,
      y: number,
      z: number,
      size: number,
      color: number,
      pitch = 0,
      yaw = 0,
      roll = 0,
    ) => {
      if (index >= 62) return
      if (shadows.visible) {
        mat.makeScale(size, 1, size).setPosition(x + 0.09, shadow + 0.071, z)
        shadows.setMatrixAt(index, mat)
      }
      mat
        .makeRotationFromEuler(rotation.set(-pitch, Math.PI + this.face + yaw, -roll))
        .scale(scale.setScalar(size))
        .setPosition(x, y, z)
      this.lanes.setMatrixAt(index, mat)
      this.lanes.setColorAt(index++, tint.setHex(color))
    }
    // On the piston jump the pack follows in a low arc, leaving the eye
    // and the lead lane visible above the rear ranks until impact.
    const pistonLift = g.boss.active && g.level === 'pascal' ? Math.max(0, p.y - g.boss.center.y) : 0
    const evade =
      g.boss.active && g.level === 'blackwell'
        ? 1 -
          T.MathUtils.smoothstep(
            Math.hypot(p.x - g.boss.center.x - g.boss.lock.x, p.z + g.boss.center.z + g.boss.lock.z),
            0,
            5,
          )
        : 0
    // Let 07 take the foreground during a counter. The outer rows bank
    // clear of the lens before contact, then spring back in sequence.
    const b = g.boss
    const approach =
      b.active && !b.defeated && g.hopper
        ? (1 -
            T.MathUtils.smoothstep(
              Math.hypot(g.p.x - b.center.x - b.slam.x, g.p.z - b.center.z - b.slam.z),
              1.8,
              5.3,
            )) *
          T.MathUtils.smoothstep(p.y - b.center.y, 0.1, 1.6)
        : 0
    const opening =
      b.lastHit === b.wheelHit || b.lastHit === b.reversal || !g.hopper
        ? T.MathUtils.smoothstep(b.contactAge, 0, 15)
        : 1
    const scatter =
      b.active && b.contactAge >= 0 ? opening * (1 - T.MathUtils.smoothstep(b.contactAge, 16, 58)) : 0
    const part = moving ? Math.max(approach, scatter) * (1 - g.tight) : 0
    const axis = g.tunnel && center(g.tunnel.tube, -p.z)
    // Curl the formation inward before the outer ranks overhang the rim.
    const tuck = b.active
      ? T.MathUtils.smoothstep(Math.hypot(p.x - b.center.x, p.z + b.center.z), arenaRadius - 5, arenaRadius)
      : 0
    const strain = g.drainingCoherence ? g.coherence.strain : 0
    for (let n = 1; n < g.lanes; n++) {
      const d = slot(n, g.tight)
      d.y -= pistonLift * Math.min(0.9, 0.43 - 0.13 * d.z)
      // Split around the sight rather than marching through the laser.
      d.x += Math.sign(d.x) * evade * (1 - g.tight) * 1.35
      const size = (0.73 - 0.36 * g.tight) * (g.boss.active ? 0.68 : 1)
      const f = moving
        ? follower(
            n,
            clock,
            g.tight,
            m,
            t - this.landTime,
            n >= g.lanes - this.wakeCount ? t - this.wakeTime : 99,
          )
        : undefined
      if (part > 0) {
        const side = Math.sign(d.x)
        const row = (n - 1) >> 3
        d.x += side * part * (1.84 + row * 0.23)
        d.z -= part * (1.35 - row * 0.21)
        d.y -= Math.max(0, p.y - b.center.y - pistonLift) * part * 0.59
        if (f) {
          f.roll -= side * part * 0.65
          f.yaw += side * part * 0.8
          f.y += 0.57 * Math.sin(Math.PI * T.MathUtils.smoothstep(b.contactAge - row * 4, 0, 40))
        }
      }
      if (tuck) {
        d.x -= (p.x - b.center.x) * tuck * 0.19
        d.z += (p.z + b.center.z) * tuck * 0.19
      }
      const bob = f?.y ?? 0
      if (g.split) {
        const odd = n % 2 === 1
        const pack = g.split.follower(n, d)
        addLane(
          (odd ? g.split.right : p.x) + pack.x,
          p.y + 0.49 + bob + pack.y,
          p.z - pack.z,
          n === 1 ? 1.15 : 0.61,
          odd ? 0x68fff4 : 0xffce65,
          f?.pitch,
          0,
          f?.roll,
        )
      } else if (g.relay && g.mask !== undefined) {
        const pack = squad(g, n, d, moving)
        addLane(
          p.x + pack.x,
          p.y + 0.43 + pack.y + bob,
          p.z - pack.z,
          pack.active ? 0.69 : 0.52,
          pack.active ? (n % 2 ? 0xffc345 : 0x54ffdc) : n % 2 ? 0xad7842 : 0x468d88,
          f?.pitch,
          0,
          f?.roll,
        )
      } else if (g.glide) {
        const roll = moving ? g.glide.spin - g.glide.bank * 0.057 : 0
        const side = n % 2 ? 1 : -1
        const rank = (n - 1) >> 1
        const x = side * (0.97 + (rank % 5) * 0.61) * (1 - 0.72 * g.tight)
        const z = 1.37 + (rank % 5) * 0.3 + Math.floor(rank / 5) * 0.63
        addLane(
          p.x + x * Math.cos(roll),
          p.y + 0.33 + x * Math.sin(roll) + 0.55 * g.tight + bob,
          p.z + z,
          0.43 - 0.09 * g.tight,
          g.tight > 0.5 ? 0x7dffed : 0xffedb5,
          f?.pitch,
          0,
          roll,
        )
      } else if (g.tunnel && axis) {
        const side = n % 2 ? 1 : -1
        const row = (n - 1) >> 1
        const back = 0.3 + (row % 4) * 0.44
        const path = center(g.tunnel.tube, -p.z - back)
        const wing = side * (0.74 + (row % 4) * 0.19)
        const roll = this.hull.rotation.z * 0.65
        addLane(
          p.x + path.x - axis.x + wing * Math.cos(roll),
          p.y + path.y - axis.y + 0.26 + Math.floor(row / 4) * 0.27 + wing * Math.sin(roll),
          p.z + back,
          0.27,
          0xffc767,
          this.hull.rotation.x,
          0,
          roll,
        )
      } else if (rail) {
        const q = railAt(Math.max(0, g.rail - 1 - (n - 1) * 0.43), g.link?.path)
        const tangent = railAt(Math.max(0, g.rail - 0.72 - (n - 1) * 0.43), g.link?.path)
        const yaw =
          q.z === tangent.z && q.x === tangent.x
            ? 0
            : Math.atan2(q.x - tangent.x, tangent.z - q.z) - this.face
        addLane(q.x, q.y + 0.32 + bob, -q.z, size, 0x90fff0, f?.pitch, yaw, f?.roll)
      } else {
        // Warn from the back of the pack forward, without moving collision slots.
        const warning = strain > 0 && n >= g.lanes - Math.ceil(strain * g.lanes)
        if (warning && f) {
          const tremor = Math.sin(clock * 41 + n * 2.4) * strain
          f.roll += 0.32 * tremor
          f.back += 0.18 * tremor
        }
        // The marker and ballot show the whole prediction at takeoff.
        // Leave the pilot silhouette clear until the pack starts descending.
        const risk =
          g.v.y < 0 &&
          (vote
            ? vote.risk & (1 << n)
            : support && !g.ground && p.y - shadow < 3 && !g.fits(support, g.p.x + d.x))
        // Keep the landing ballot on the actual slots. Give the inside
        // wing room to pass behind 07 as the formation bends.
        const lag = f && !b.active ? this.trail.offset(-d.z, g.tight, p.x, alpha) : 0
        const back = Math.min(0.7, Math.abs(lag)) * (1 - 0.6 * g.tight)
        addLane(
          p.x + d.x + lag,
          (slide ? section(slide, g.p.z + d.z).y : p.y) + size * 0.58 + d.y + bob,
          p.z - d.z + (f?.back ?? 0) + back,
          size * (f?.scale ?? 1),
          moving && t - this.perfectTime < 0.38
            ? 0xffe681
            : warning
              ? strain >= 0.5
                ? 0xff5047
                : 0xffb534
              : risk
                ? 0xff9944
                : g.tight > 0.55
                  ? 0x90fff0
                  : 0xffffff,
          f?.pitch,
          f?.yaw,
          f?.roll,
        )
      }
    }
    for (const q of g.fallen) {
      const age = (g.tick - q.tick) / HZ
      addLane(
        q.x,
        q.y + 0.4 + age * (2 - age * 19),
        -q.z,
        0.8 - age * 0.7,
        0xff4840,
        moving ? age * 7 : 0,
        0,
        moving ? age * 12 * Math.sign(q.x - p.x) : 0,
      )
    }
    this.beacons.forEach((beacon, i) => {
      const q = g.loose[i]
      beacon.visible = !!q
      if (!q) return
      const age = g.tick - q.tick,
        left = (q.until - g.tick) / HZ
      const drop = moving ? Math.max(0, 1 - age / 24) : 0
      // Blink through the last second and a half.
      const on = left > 1.5 || !moving || Math.floor(left * 7) % 2 === 0
      const wave = moving ? 0.07 * Math.sin(t * 6) : 0
      beacon.position.set(q.x, q.y + 0.08, -q.z)
      beacon.scale.setScalar((1 - drop) * (1 + wave))
      beacon.visible = on
      if (!on) return
      for (let n = 0; n < q.count; n++) {
        const a = n * 2.4 + (moving ? t * 1.6 : 0)
        const r = 0.35 + 0.24 * Math.sqrt(n)
        addLane(
          q.x + Math.sin(a) * r,
          q.y + 0.55 + wave + drop * (3 + (n % 3)),
          -q.z + Math.cos(a) * r,
          0.62,
          0xffc04d,
          drop * 5,
          moving ? t * 2 : 0,
          drop * 4,
        )
      }
    })
    shadows.count = Math.min(index, shadows.instanceMatrix.count)
    if (shadows.visible) shadows.instanceMatrix.needsUpdate = true
    this.lanes.count = index
    this.lanes.instanceMatrix.needsUpdate = true
    if (this.lanes.instanceColor) this.lanes.instanceColor.needsUpdate = true
    if (moving && !settings.low && !below && this.hero.visible && !g.boss.active && !g.glide) {
      const thrust = Math.min(
        1.3,
        0.12 +
          m.running * 0.66 +
          (rail || slide || g.tunnel ? 0.4 : 0) +
          m.takeoff * 0.6 +
          m.fold * 0.3 +
          Math.abs(m.lift) * 0.25,
      )
      this.exhaust.update(
        this.hull,
        this.camera,
        t,
        thrust,
        g.tunnel?.armed || g.tunnel?.boost
          ? gold
          : g.mega
            ? 0xf66aff
            : (g.tight > 0.55 && !rail) || g.boostUntil > g.tick
              ? mint
              : amber,
      )
    } else this.exhaust.clear()
    if (moving && !g.tunnel && t - this.landTime < 0.48) {
      const hit = g.touchdown
      const floor = hit
        ? (g.lifts.find((s) => s.id === hit.surface.id) ??
          g.moving.find((s) => s.id === hit.surface.id) ??
          hit.surface)
        : undefined
      this.touchdown.update(
        floor && hit ? new T.Vector3(floor.x + hit.x, floor.y, -floor.z - hit.z) : p,
        this.landTime,
        t - this.landTime,
        this.impact,
        g.tight > 0.55,
        this.perfectTime === this.landTime,
        floor,
      )
    } else this.touchdown.clear()

    const runout =
      moving && g.ground && g.course.rails.find((r) => r.to.id === g.ground && g.p.z < r.path.at(-1)!.z + 10)
    const shot =
      moving && g.link
        ? railShot(g.link.path, g.rail)
        : runout
          ? railShot(runout.path, runout.path.at(-1)!.s + g.p.z - runout.path.at(-1)!.z)
          : undefined
    if (shot && g.mega) shot.offset.multiplyScalar(1.29)
    const chase = (shot?.weight ?? 0) * (1 - T.MathUtils.smoothstep(Math.abs(this.yaw), 0.05, 0.9))
    const soaring = g.glide
      ? T.MathUtils.smoothstep(g.glide.u, 0, 0.12) * (1 - T.MathUtils.smoothstep(g.glide.u, 0.82, 1))
      : 0
    const speedFov =
      moving && !g.boss.active
        ? g.tunnel
          ? (11 + g.tunnel.boost * 13) *
            T.MathUtils.smoothstep(g.tunnel.tube.end - g.p.z, 4, 20) *
            T.MathUtils.smoothstep(g.p.z - g.tunnel.tube.entry.z, 0, 10)
          : m.running * 2.8 + chase * 25 + soaring * 12 + m.takeoff * 1.5
        : 0
    const rush = Math.max(
      chase,
      g.tunnel ? 0.62 + 0.38 * g.tunnel.boost : 0,
      slide ? 0.47 * m.running : 0,
      T.MathUtils.smoothstep(travel, 13, 19),
      1 - T.MathUtils.smoothstep(t - this.boostTime, 0.17, 0.65),
    )
    this.slipstream.update(t, moving && !settings.low && !g.boss.active ? rush : 0, this.bank)
    const nextFov = this.baseFov + speedFov
    // Clip the last overhead gantry when pulling back for a dome entrance.
    this.camera.near = g.boss.active ? (g.boss.charging && moving ? 1.5 : 7) : 0.08
    this.camera.fov += (nextFov - this.camera.fov) * (this.resetCamera || !moving ? 1 : mix(8))
    this.camera.updateProjectionMatrix()
    if (g.tunnel) {
      tunnelCamera(this.camera, p, g.tunnel.tube, settings.reduced)
      this.resetCamera = false
      this.draw()
      return
    }
    if (g.ascending) {
      this.yaw = this.pitch = 0
      const lift = settings.reduced ? 0 : Math.sin((Math.PI * g.liftAge) / liftTicks)
      const reveal = T.MathUtils.smoothstep(g.liftAge, 84, liftTicks)
      const center = g.course.arena.x
      this.aim.set(
        center + (p.x - center) * 0.7 + 3.2 * lift,
        p.y + 9.5 - 4.1 * lift - 2.5 * reveal,
        p.z + 12 - 2 * lift,
      )
      this.camera.position.lerp(this.aim, this.resetCamera ? 1 : mix(12))
      this.camera.lookAt((center + p.x) / 2, p.y + 1.3 + 1.7 * reveal, p.z - 4 - 4 * reveal)
      this.focus.copy(p)
      this.resetCamera = false
      this.draw()
      return
    }
    if (g.boss.active) {
      this.yaw = this.pitch = 0
      battleCamera(this.camera, p, g, this.resetCamera, settings.reduced, dt, this.touch)
      this.focus.copy(p)
      this.resetCamera = false
      this.draw()
      return
    }
    const start =
      (1 - T.MathUtils.smoothstep(g.p.z, g.hopper ? -6 : 0, g.hopper ? 4 : 10)) *
      Math.max(0, Math.cos(this.yaw)) *
      (g.course.slides ? 0.52 : 1)
    const aim = this.aim
    aim.set(vx * 0.115, 0, -vz * 0.112)
    if (settings.reduced) aim.set(0, 0, 0)
    aim.add(p)
    const crossing = routeFrame(g.level, g.p.z, this.yaw)
    aim.x = T.MathUtils.lerp(aim.x, g.course.arena.x, crossing * 0.64)
    if (g.split) aim.x = (p.x + g.split.right) * 0.5
    if (g.hopper && start) aim.x += 1.55 * start

    if (this.resetCamera) this.focus.copy(aim)
    else this.focus.lerp(aim, mix(settings.reduced ? 16 : 9))
    // Follow fast drops soon enough to keep the feet and the projected landing visible.
    this.focus.y = T.MathUtils.clamp(this.focus.y, p.y - 1.6, p.y + 0.55)
    let arm = below ? 6.6 : 11.2 - start * 1.65
    let lift = below ? 2.45 : 10.4 - start * 5.53
    if (g.split) {
      arm += g.split.spread * 3
      lift += g.split.spread * 2.7
    }
    let offset = below
      ? -0.18
      : (g.course.slides ? -0.74 : g.level === 'pascal' ? -0.55 : -0.64) * (1 - start) - 0.205 * start
    // Reveal the dome's iris before handing the shot to the arena camera.
    if (!g.boss.clear) {
      const distance = g.boss.center.z - g.p.z
      offset += 0.13 * T.MathUtils.smoothstep(44 - distance, 0, 14) * Math.max(0, Math.cos(this.yaw))
    }
    // Frame the next bend from the approach and ease back to the chase
    // camera before the player needs to place a jump on the next roof.
    for (const { path, from, to } of g.course.rails) {
      const startZ = path[0].z,
        endZ = path.at(-1)!.z
      if (g.p.z < startZ - 25 || g.p.z > endZ) continue
      const up = to.y > from.y
      const weight =
        T.MathUtils.smoothstep(g.p.z, startZ - 25, startZ - 8) *
        (1 - T.MathUtils.smoothstep(g.p.z, endZ - 17, endZ)) *
        Math.max(0, Math.cos(this.yaw))
      arm = T.MathUtils.lerp(arm, up ? 11.6 : 10, weight)
      lift = T.MathUtils.lerp(lift, up ? 5.1 : 13, weight)
      offset = T.MathUtils.lerp(offset, up ? -0.16 : -0.73, weight)
    }
    if (crossing) {
      arm = T.MathUtils.lerp(arm, 12.5, crossing)
      lift = T.MathUtils.lerp(lift, 14.2, crossing)
      offset = T.MathUtils.lerp(offset, -0.675, crossing)
    }
    if (g.glide) {
      arm = T.MathUtils.lerp(arm, 10.1, soaring)
      lift = T.MathUtils.lerp(lift, 5.4, soaring)
      offset = T.MathUtils.lerp(offset, -0.29 + Math.min(0.24, Math.max(-0.13, g.v.y * 0.021)), soaring)
    }
    const pos = this.focus
      .clone()
      .add(new T.Vector3(-Math.sin(this.yaw) * arm, lift, Math.cos(this.yaw) * arm))
    if (shot) {
      shot.offset.y -= 0.83 * transfer
      pos.lerp(shot.offset.add(p), chase)
    }
    if (below) pos.y = Math.min(-0.84, pos.y)
    if (
      this.resetCamera ||
      this.camera.position.lengthSq() === 0 ||
      pos.distanceTo(this.camera.position) > 20
    )
      this.camera.position.copy(pos)
    else this.camera.position.lerp(pos, mix(below ? 22 : 14 + chase * 9))
    this.camera.position.y = Math.min(this.camera.position.y, p.y + lift + 1.15)
    const origin = p.clone()
    origin.y += 0.9
    const ray = new T.Ray(origin, this.camera.position.clone().sub(origin).normalize())
    const hit = new T.Vector3()
    if (g.hopper)
      for (const tower of this.obstacles) {
        if (
          !tower.containsPoint(origin) &&
          ray.intersectBox(tower, hit) &&
          hit.distanceTo(origin) < this.camera.position.distanceTo(origin)
        ) {
          this.camera.position.copy(hit).lerp(origin, 0.06)
        }
      }
    this.camera.rotation.order = 'YXZ'
    const snap = this.resetCamera || !moving
    this.chase += (chase - this.chase) * (snap ? 1 : mix(16))
    this.bank +=
      ((shot?.turn ?? 0) * chase + (moving ? (g.glide?.bank ?? 0) * soaring * 0.14 : 0) - this.bank) *
      (snap ? 1 : mix(8))
    const toHero = p.clone().sub(this.camera.position)
    const angle = Math.atan2(toHero.y, Math.hypot(toHero.x, toHero.z))
    const heading = Math.atan2(toHero.x, -toHero.z) + 0.095 * this.bank
    this.camera.rotation.y = -T.MathUtils.lerp(this.yaw, heading, this.chase)
    this.camera.rotation.z = this.bank * 0.149
    const target = T.MathUtils.lerp(offset, angle + 0.28, this.chase) + this.pitch
    this.camera.rotation.x +=
      (target - this.camera.rotation.x) * (this.resetCamera ? 1 : mix(12 + this.chase * 10))
    this.resetCamera = false
    this.camera.rotation.x = T.MathUtils.clamp(this.camera.rotation.x, angle - 0.12, angle + 0.345)
    this.draw(intro?.cameraFor(this.camera))
  }
  finish(g: Game, elapsed: number, dt: number) {
    const s = g.course.terrain.find((q) => q.id === 'port')!
    this.hardware.get(g.level)!.celebrate(elapsed)
    const mix = 1 - Math.exp(-dt * 9)
    this.camera.position.lerp(new T.Vector3(s.x, s.y + 5, -g.course.finish + 12), mix)
    this.camera.rotation.x += (-0.07 - this.camera.rotation.x) * mix
    this.camera.rotation.y += (-this.camera.rotation.y % (Math.PI * 2)) * mix
    this.draw()
  }
  draw(camera = this.camera) {
    // The default scene update also walks every cached course and hidden
    // actor. Update visible branches parent-first, including newly shown ones.
    this.scene.traverseVisible((object) => object.updateWorldMatrix(false, false, true))
    if (this.low) this.renderer.render(this.scene, camera)
    else this.bloom.draw(this.renderer, this.scene, camera)
  }
}
