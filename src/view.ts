import { Plunge } from './plunge.ts'
import { channelAt } from './cooling.ts'
import { frostbiteModels, type ArenaModels } from './frostbite.ts'
import { spanAt } from './contours.ts'
import { reunion } from './reunion.ts'
import { victoryEyes } from './grid-view.ts'
import { pickupRings } from './collectible.ts'
import { WarpPop } from './warp-pop.ts'
import { Sparks } from './sparks.ts'
import { CityEnemies } from './enemy-models.ts'
import { Threats } from './threats.ts'
import { livery } from './livery.ts'
import { deckTime, updateDeckLights } from './deck.ts'
import { wardrobe } from './wardrobe.ts'
import { carve } from './overclock-view.ts'
import { ShuffleView } from './shuffle-view.ts'
import { GlideView } from './glide-view.ts'
import { BreakerView } from './breaker-view.ts'
import { ThreadLockView } from './thread-lock-view.ts'
import { silicon } from './silicon.ts'
import { onSilicon } from './workstations.ts'
import { isMonster, Pursuer } from './pursuers.ts'
import { Stingwing } from './stingwing.ts'
import { rescueRadius } from './rescue.ts'
import { Firehawk } from './firehawk.ts'
import { WallCamera } from './wall-camera.ts'
import { inRoom } from './foes.ts'
import { passTime, hasPass, passages } from './city-passes.ts'
import { roofFrame, routeFrame } from './route-camera.ts'
import { arenaRadius } from './arena.ts'
import { battleCamera } from './battle-camera.ts'
import { Exhaust, Touchdown, Slipstream, bossLocator, fallWindow, landingGuide } from './motion-fx.ts'
import {
  CameraHandoff,
  ChaseLine,
  deckPitch,
  diveHeight,
  fallClearance,
  landingMotion,
  liftShot,
  railApproach,
  railJump,
  railShot,
  railTransfer,
  tunnelCamera,
} from './motion-camera.ts'
import { pose, follower, ThreadTrail } from './motion.ts'
import { ThreadReactions } from './thread-motion.ts'
import { crewLane } from './crew-view.ts'
import { ThreadFlight } from './thread-flight.ts'
import { stack, ThreadLandings } from './thread-landing.ts'
import { threadCasing } from './thread-geometry.ts'
import { center } from './tunnel.ts'
import { LaunchView } from './launch/view.ts'
import { Launch } from './launch/entrance.ts'
import type { Flythrough } from './flythrough.ts'
import type { DistrictKit } from './batch.ts'
import { Circuitry } from './power.ts'
import { section, bankAngle, contactAngle } from './slides.ts'
import { guardian } from './guardian-kit.ts'
import { Hardware } from './hardware.ts'
import { stage } from './stages.ts'
import { Actors, pickupScale } from './actors.ts'
import type { Level } from './levels.ts'
import type { Student } from './student.ts'
import { Bloom } from './bloom.ts'
import { skies, farPlane } from './atmosphere.ts'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RaceLighting, lightSurfaces, cityReflections } from './lighting.ts'
import { bake, roundedBox } from './batch.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { courses } from './levels.ts'
import { railAt, cones, highway, roofs, runway, vent, spring, steps, spin, HZ } from './course.ts'
import { Game, entrance, slot, ghostAt, type Run } from './sim.ts'
import type { Settings } from './save.ts'
import type { Tutorial } from './tutorial.ts'
import { TutorialView } from './tutorial-view.ts'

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
function companions() {
  const body = new T.Group()
  // Keep the silhouette contiguous in the index buffer. The shadow map
  // needs the shell, earpieces, thruster and aerial, but no surface detail.
  body.add(new T.Mesh(threadCasing(0.86, 0.68, 0.69, 0.187), metal(0xf6e6d0)))
  for (const s of [-1, 1]) box(body, steel, 0.14, 0.32, 0.32, s * 0.43)
  box(body, steel, 0.46, 0.115, 0.45, 0, -0.35, 0)
  box(body, bright(mint), 0.32, 0.055, 0.28, 0, -0.423, 0)
  box(body, steel, 0.041, 0.27, 0.041, 0, 0.46)
  add(body, new T.Mesh(new T.IcosahedronGeometry(0.089), bright(mint, 2)), 0, 0.61)
  const outline = body.children.length
  const trim = metal(0xff640d)
  add(body, new T.Mesh(threadCasing(0.7, 0.52, 0.2, 0.09, true), black), 0, 0, 0.295)
  add(body, new T.Mesh(threadCasing(0.78, 0.555, 0.21, 0.105, true), trim), 0, 0, -0.293).rotation.y = Math.PI
  add(body, new T.Mesh(threadCasing(0.718, 0.469, 0.19, 0.095, true), black), 0, 0, -0.338).rotation.y =
    Math.PI
  // The rear status screen repeats their expressions for the chase camera.
  // A segmented ribbon can bend into an arc or close to a slit in one draw.
  const display = bright(0xffc64a, 2.65)
  const eyes = new T.PlaneGeometry(0.14, 0.255, 8, 1)
  for (let i = 0; i < eyes.attributes.position.count; i++) {
    const p = eyes.attributes.position
    p.setY(i, p.getY(i) * (1 - 0.37 * (p.getX(i) / 0.07) ** 4))
  }
  const led = bright(mint)
  for (const s of [-1, 1]) {
    add(body, new T.Mesh(eyes, display), s * 0.148, 0, -0.438).rotation.y = Math.PI
    add(body, new T.Mesh(new T.PlaneGeometry(0.1, 0.219), led), s * 0.14, 0, 0.4)
    add(body, new T.Mesh(new T.PlaneGeometry(0.18, 0.18), led), s * 0.502, 0, 0).rotation.y =
      (s * Math.PI) / 2
    add(body, new T.Mesh(new T.PlaneGeometry(0.054, 0.32), trim), s * 0.169, 0.344).rotation.x = -Math.PI / 2
  }
  for (let j = -1; j <= 1; j++) {
    add(body, new T.Mesh(new T.PlaneGeometry(0.033, 0.133), steel), j * 0.074, 0.344, -0.082).rotation.x =
      -Math.PI / 2
  }
  const paint: [number, number][] = []
  let offset = 0
  const geos = body.children.map((m) => {
    const part = m as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
    const geo = bake(part)
    const attr = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
    if (part.material === trim) paint.push([offset, offset + attr.count])
    offset += attr.count
    const { r, g, b } = part.material.color
    const light = new Float32Array(attr.count)
    if (part.material instanceof T.MeshBasicMaterial) light.fill(part.material === display ? 2 : 1)
    geo.setAttribute('lamp', new T.BufferAttribute(light, 1))
    for (let j = 0; j < attr.count; j++) attr.setXYZ(j, r, g, b)
    return geo.setAttribute('color', attr)
  })
  const mat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.235, roughness: 0.245 })
  // Preserve the luminous details through instancing, including the tint
  // used to signal a risky landing or a change in formation.
  mat.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    shader.vertexShader =
      'attribute float lamp; attribute float drive; attribute vec4 expression; varying float lit;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        lit = lamp;
        if (lamp > 1.5) {
          float dx = (abs(position.x) - .148) / .07;
          float joy = max(0., expression.z);
          float worry = max(0., -expression.z);
          transformed.x += -.048 * expression.x + sign(position.x) * dx * .028 * joy;
          transformed.y *= expression.y * (1. - .68 * joy - .26 * worry);
          transformed.y += (.058 - .109 * dx * dx) * joy - .062 * dx * worry;
        }
        if (position.y > .35) {
          float stem = position.y - .35;
          transformed.x += stem * expression.w * .69;
          transformed.y -= stem * abs(expression.w) * .26;
        }
        // Stretch the existing mint nozzle into a tapered braking jet.
        if (lamp > 0. && position.y < -.44) {
          transformed.xz *= 1. - .82 * drive;
          transformed.y -= drive * .71;
        }
      `,
      )
    shader.fragmentShader =
      'varying float lit;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance += lit > 1.5 ? vec3(2.4,1.42,.25) : lit * diffuseColor.rgb;',
      )
  }
  // A full pack behind 07 and, after a hit, another scattered on the deck.
  const lanes = new T.InstancedMesh(mergeGeometries(geos), mat, 62)
  const shadowIndices = geos.slice(0, outline).reduce((sum, geo) => sum + geo.index!.count, 0)
  lanes.onBeforeShadow = () => lanes.geometry.setDrawRange(0, shadowIndices)
  lanes.onAfterShadow = () => lanes.geometry.setDrawRange(0, Infinity)
  lanes.instanceMatrix.setUsage(T.DynamicDrawUsage)
  lanes.setColorAt(0, new T.Color())
  lanes.instanceColor!.setUsage(T.DynamicDrawUsage)
  const expression = new T.InstancedBufferAttribute(new Float32Array(62 * 4), 4).setUsage(T.DynamicDrawUsage)
  lanes.geometry.setAttribute('expression', expression)
  const drive = new T.InstancedBufferAttribute(new Float32Array(62), 1).setUsage(T.DynamicDrawUsage)
  lanes.geometry.setAttribute('drive', drive)
  // Repaint just the stripes and number panel when changing kits. Keep the
  // neutral shell so the red and mint status tints always read clearly.
  return Object.assign(lanes, {
    expression,
    drive,
    repaint(accent: number) {
      const colors = lanes.geometry.getAttribute('color')
      const { r, g, b } = new T.Color(accent)
      for (const [first, end] of paint) for (let i = first; i < end; i++) colors.setXYZ(i, r, g, b)
      colors.needsUpdate = true
    },
  })
}
export class View {
  scene = new T.Scene()
  private launchView?: LaunchView
  bloom = new Bloom()
  tower04 = bright(0xffad48)
  camera = new T.PerspectiveCamera(49, 1, 0.08, farPlane)
  baseFov = 49
  chase = 0
  bank = 0
  private handoff = new CameraHandoff()
  private releaseTime = -99
  private inPipe = false
  private releaseDuration = 0.35
  private line = new ChaseLine()
  previousRail?: Game['link']
  private jumpRail?: Game['link']
  runout?: Game['link']
  transferTime = -99
  perfectTime = -99
  lighting: RaceLighting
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
  threats = new Threats(this.scene)
  private firehawk!: Firehawk
  private wasp!: Stingwing
  private pursuers = new Map<Level, { actor: Pursuer; ready: Promise<void> }>()
  private wallCamera = new WallCamera()
  private room = 0
  private inletZ = -100
  breakers = new BreakerView()
  locks = new ThreadLockView()
  glide = new GlideView()
  private mirage!: T.Group
  private warden!: T.Group
  private splitDeck!: T.Group
  private copperWorks?: DistrictKit
  private carriers?: DistrictKit
  private silicon?: DistrictKit
  // The map shares immutable geometry but runs on its own animation clock.
  get clusterSources() {
    return {
      copper: this.copperWorks?.source,
      carriers: this.carriers?.source,
      silicon: this.silicon?.source,
    }
  }
  arenaModels!: ArenaModels
  hardware = new Map<Level, Hardware>()
  private cullStage?: ReturnType<typeof stage>['cull']
  private frustum = new T.Frustum()
  private projection = new T.Matrix4()
  worlds = new Map<Level, ReturnType<typeof stage>>()
  ghost = new T.Group()
  record = new T.Group()
  rails = new T.Group()

  freight: T.Group[] = []
  glow = new T.PointLight(amber, 5, 4)
  lamps = [bright(amber), bright(amber)]
  coins = Array.from(
    { length: Math.max(...Object.values(courses).map((c) => c.rings.length)) },
    () => new T.Group(),
  )
  private rings = pickupRings(this.coins)
  wardrobe!: ReturnType<typeof wardrobe>
  private ringTime = 0
  private syncTime = -99
  eye?: T.Object3D
  private smile = victoryEyes()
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
  private railStart = -99
  private railOffset = new T.Vector3()
  private wakeOrigin = new T.Vector3()
  private finishPose?: {
    game: Game
    pilot: T.Vector3
    crew: T.Vector3[]
    thread: T.Object3D
    escorts: { pilot: Actors['pupil']; start: T.Vector3; yaw: number; scale: number }[]
  }
  wakeTime = -99
  wakeCount = 4
  hurtTime = -99
  flash = -99
  shakeTime = -99
  shakePower = 0
  popTime = -99
  shuffle = new ShuffleView()
  trail = new ThreadTrail()
  reactions = new ThreadReactions()
  flight = new ThreadFlight()
  landings = new ThreadLandings()
  blockEnd = -99
  exhaust = new Exhaust()
  sparks = new Sparks()
  private pop = new WarpPop()
  slipstream = new Slipstream()
  touchdown = new Touchdown()
  locator = bossLocator()
  private fallWindow = fallWindow()
  marker = new T.Group()
  private landingAim = landingGuide()
  pulse = new T.Group()
  tutorial?: Tutorial
  private beacon?: TutorialView
  private railLook = 0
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
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    })
    // Preserve explicit layering. Within a depth band, keep matching
    // materials together while the closest opaque surfaces fill depth first.
    this.renderer.setOpaqueSort(
      (a, b) =>
        a.groupOrder - b.groupOrder ||
        a.renderOrder - b.renderOrder ||
        Math.floor(a.z * 1024) - Math.floor(b.z * 1024) ||
        a.material.id - b.material.id ||
        a.z - b.z ||
        a.id - b.id,
    )
    this.scene.matrixWorldAutoUpdate = false
    this.scene.background = new T.Color(0x20385d)
    this.scene.fog = new T.FogExp2(0x253e59, 0.009)
    this.lighting = new RaceLighting(this.scene, this.renderer)
    // Only the intake and its lighting are visible through the rear lens.
    this.scene.traverse((o) => {
      if (o instanceof T.Light) o.layers.enable(1)
    })
    this.bloom.configure(this.renderer)
    this.hopperRoot.add(this.record, this.stage, this.rails, this.guide)
    this.scene.add(
      this.hopperRoot,
      this.breakers.root,
      this.locks.root,
      this.glide.root,
      this.hero,
      this.ghost,
      this.lanes,
      this.laneShadows,
      this.glow,
      this.shadow,
      this.rings.root,
      this.shuffle.root,
      this.exhaust.mesh,
      this.sparks.mesh,
      this.pop.root,
      this.slipstream.mesh,
      this.touchdown.root,
      this.locator,
      this.fallWindow,
      this.marker,
      this.landingAim,
      this.pulse,
    )
    this.renderer.info.autoReset = false
    add(this.hopperRoot, new T.PointLight(0x489aff, 220, 48), -4, 9, -23)
    add(this.hopperRoot, new T.PointLight(0xff8858, 88, 24), 6, 8, -3)
    add(this.hopperRoot, new T.PointLight(0x4eaaff, 220, 22), 0, -6, -10)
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
  // The study is decorative. The procedural deck and colliders are ready
  // even when a slow connection delays the extra model.
  private hopperRequested = false
  private async loadHopper() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const study = await loader.loadAsync(import.meta.env.BASE_URL + 'hopper.glb')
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
    // Drop the dense entrance machinery in sections as it leaves the shot.
    batch(this.stage, 'course')
    batch(this.rails, 'course')
    this.power.wire(this.stage)
    this.power.wire(this.rails)
    this.power.wire(this.board.scenery)
    lightSurfaces(this.hopperRoot)
  }

  // A visit can leave tens of megabytes of buffers behind. Keep the
  // active course plus two recent previews. Never retire a compiling root.
  private compiling = new Set<Level>()
  private trimCourses(keep: Level) {
    for (const [id, hw] of this.hardware) {
      if (this.hardware.size <= 3) break
      if (id === keep || hw.root.visible || this.compiling.has(id)) continue
      const art = this.worlds.get(id)
      this.scene.remove(hw.root)
      if (art) this.scene.remove(art.root)
      this.worlds.delete(id)
      this.hardware.delete(id)
      this.prepared.delete(id)
      // Skins, lamps and marker materials can be shared across worlds.
      const geometries = new Set<T.BufferGeometry>()
      const materials = new Set<T.Material>()
      const collect = (obj: T.Object3D) => {
        if (obj instanceof T.InstancedMesh) obj.dispose()
        // Sprites share one quad, but each halo owns a compiled material.
        if (obj instanceof T.Sprite) {
          materials.add(obj.material)
          return
        }
        if (!(obj instanceof T.Mesh || obj instanceof T.Line || obj instanceof T.Points)) return
        geometries.add(obj.geometry)
        for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(m)
      }
      hw.root.traverse(collect)
      art?.root.traverse(collect)
      this.scene.traverse((obj) => {
        if (obj instanceof T.Sprite) materials.delete(obj.material)
        if (!(obj instanceof T.Mesh || obj instanceof T.Line || obj instanceof T.Points)) return
        geometries.delete(obj.geometry)
        for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.delete(m)
      })
      for (const geo of geometries) geo.dispose()
      for (const mat of materials) mat.dispose()
    }
  }

  private prepare(g: Game) {
    if (g.hopper && !this.hopperRequested) {
      this.hopperRequested = true
      void this.loadHopper().catch((error) => console.warn('Hopper scenery unavailable', error))
    }
    // Keep floor warnings live even if the course's optional model is still loading.
    const name = g.course.chases[0]?.pursuer
    if (name && isMonster(name) && !this.pursuers.has(g.level)) {
      const actor = new Pursuer(name)
      this.scene.add(actor.group)
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      const ready = loader
        .loadAsync(import.meta.env.BASE_URL + name.toLowerCase() + '.glb')
        .then((asset) => {
          asset.scene.traverse((obj) => {
            if (obj instanceof T.Mesh) {
              obj.material.side = T.FrontSide
              obj.material.onBeforeCompile = localLights
            }
          })
          actor.install(asset)
        })
        .catch((error) => console.warn(name + ' model unavailable', error))
      this.pursuers.set(g.level, { actor, ready })
    }
    let art = this.worlds.get(g.level)
    if (!g.hopper && !art) {
      art = stage(g, this.copperWorks, this.carriers)
      this.power.wire(art.scenery)
      this.worlds.set(g.level, art)
      lightSurfaces(art.root)
      art.root.visible = false
      this.scene.add(art.root)
    }
    let hw = this.hardware.get(g.level)
    if (!hw) {
      const fitted = onSilicon(g.level)
        ? !!this.silicon
        : (g.level === 'ampere' || g.level === 'maxwell') && !!this.carriers
      hw = new Hardware(
        g,
        guardian(g.level, this.warden),
        this.arenaModels,
        this.splitDeck,
        g.level === 'ada' ? this.mirage : undefined,
        fitted,
      )
      if (this.silicon) silicon(hw.root, g, this.silicon)
      this.power.install(g, hw.root, hw.tunnelShell)
      this.hardware.set(g.level, hw)
      lightSurfaces(hw.root)
      hw.root.visible = false
      this.scene.add(hw.root)
      this.trimCourses(g.level)
    } else if (!hw.root.visible) {
      this.hardware.delete(g.level)
      this.hardware.set(g.level, hw)
    }
    return { art, hw }
  }

  plunge?: Plunge
  private prepared = new Set<Level>()
  cached(level: Level) {
    return this.hardware.has(level)
  }
  async warm(level: Level) {
    if (this.prepared.has(level)) return
    this.prepared.add(level)
    this.compiling.add(level)
    try {
      const { hw, art } = this.prepare(new Game(level))
      if (hw.freight) await hw.freight.ready
      // Three counts visible lights when choosing shader variants, but
      // compiles every material, even in hidden subtrees. Give it just the
      // shared actors and the incoming course. Borrow child references for
      // traversal only, without reparenting or changing the live preview.
      const preview = new T.Scene()
      preview.environment = this.scene.environment
      preview.fog = this.scene.fog
      for (const child of this.scene.children) {
        if (child instanceof T.Light) preview.children.push(child)
      }
      preview.children.push(
        this.hero,
        this.lanes,
        this.actors.pupil,
        this.shadow,
        this.rings.root,
        this.slipstream.mesh,
        this.threats.root,
        ...(art?.root ?? this.hopperRoot).children,
        ...hw.root.children,
      )
      // The Wall is part of threats. Warm the other pursuers' effects on their own courses.
      for (const run of courses[level].chases) {
        if (run.pursuer === 'Firehawk') preview.children.push(this.firehawk.group)
        if (run.pursuer === 'Stingwing') preview.children.push(this.wasp.group)
      }

      const monster = this.pursuers.get(level)
      if (monster) {
        await monster.ready
        preview.children.push(monster.actor.group)
      }

      const maps = new Set<T.Texture>()
      preview.traverse((o) => {
        if (!(o instanceof T.Mesh || o instanceof T.Sprite)) return
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (m.map && !m.map.isRenderTargetTexture) maps.add(m.map)
        }
      })
      for (const map of maps) this.renderer.initTexture(map)

      // Restore the output target before yielding to the animation loop.
      const previous = this.renderer.getRenderTarget()
      let compiling
      try {
        this.renderer.setRenderTarget(this.bloom.sceneTarget)
        compiling = this.renderer.compileAsync(preview, this.camera)
        if (this.plunge && (level === 'ampere' || level === 'maxwell'))
          this.plunge.warm(this.renderer, level === 'ampere')
      } finally {
        this.renderer.setRenderTarget(previous)
      }
      await compiling
    } catch (error) {
      this.prepared.delete(level)
      throw error
    } finally {
      this.compiling.delete(level)
      this.trimCourses(level)
    }
  }

  async load() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const assets = [
      'lane',
      'shop',
      'enemies',
      'firehawk',
      'stingwing',
      'mirage',
      'warden',
      'headgear',
      'warp-split',
      'frostbite',
    ].map((n) => loader.loadAsync(import.meta.env.BASE_URL + n + '.glb'))
    // Course signs are baked into textures when the first course is built.
    const display = document.fonts.load('italic 900 102px "Barlow Condensed"').catch(() => undefined)
    const kit = async (name: string) => {
      try {
        const { scene } = await loader.loadAsync(import.meta.env.BASE_URL + name + '.glb')
        const { flow, surge } = this.power.uniforms
        return { source: scene, flow, surge }
      } catch (error) {
        console.warn('Using standard skyline for ' + name, error)
      }
    }
    const [
      [lane, shop, malware, hawk, wasp, mirage, warden, headgear, splitDeck, frost],
      ,
      copperWorks,
      carriers,
      siliconKit,
      cities,
      plunge,
    ] = await Promise.all([
      Promise.all(assets),
      display,
      kit('copper'),
      kit('carriers'),
      kit('silicon'),
      CityEnemies.load(loader),
      loader.loadAsync(import.meta.env.BASE_URL + 'plunge.glb').catch((error) => {
        console.warn('Using standard checkpoint recovery', error)
      }),
    ])
    this.silicon = siliconKit
    this.copperWorks = copperWorks
    this.carriers = carriers
    for (const asset of [hawk, wasp]) {
      asset.scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.material.side = T.FrontSide
          obj.material.onBeforeCompile = localLights
        }
      })
    }
    this.firehawk = new Firehawk(this.scene, hawk.scene)
    this.wasp = new Stingwing(this.scene, wasp.scene)
    this.mirage = mirage.scene
    this.warden = warden.scene
    this.splitDeck = splitDeck.scene
    this.arenaModels = { frost: frostbiteModels(frost.scene) }
    this.glide.cities = this.actors.cities = cities
    this.threats.load(malware.scene, cities)
    const model = lane.scene
    model.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const mat = o.material as T.MeshStandardMaterial
      mat.onBeforeCompile = localLights
      if (mat.name === 'Signal orange') {
        mat.color.setHex(0xff6a12)
        mat.metalness = 0.235
        mat.roughness = 0.28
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
    livery(model, this.fins)
    // Keep hinges, paint and face animation separate. Bake the rigid fittings
    // using the same materials, and give the ghost a single silhouette draw.
    const fixed = add(model, new T.Group())
    for (const piece of [...model.children]) {
      if (piece instanceof T.Mesh && piece !== this.eye && piece !== this.nozzle && piece.name !== 'Shell')
        fixed.add(piece)
    }
    batch(fixed)
    batch(ghostModel)
    shop.scene.add(headgear.scene)
    this.wardrobe = wardrobe(
      shop.scene,
      model,
      this.actors.pupil,
      this.actors.extra,
      this.lanes,
      this.renderer,
      this.scene.environment,
    )
    model.add(this.smile)
    lightSurfaces(this.hopperRoot)
    lightSurfaces(this.hero, true)
    fixed.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = false
    })
    lightSurfaces(this.lanes, true)
    lightSurfaces(this.actors.pupil, true)
    lightSurfaces(this.actors.extra, true)
    for (const pair of this.actors.bots) for (const bot of pair) lightSurfaces(bot.g, true)
    // Keep the deck solid for the crew. Only 07 draws after the small
    // cutaway that lets us follow the pilot below a missed platform.
    for (const group of [this.hero, this.lanes])
      group.traverse((part) => {
        if (part instanceof T.Mesh)
          part.renderOrder = (group === this.hero ? this.fallWindow : this.locator).renderOrder + 1
      })
    halo(this.hero, amber, 0.75, 0.66, 0, 0.12)
    if (plunge && carriers) this.plunge = new Plunge(plunge, this)
    hoop(this.pulse, bright(0xffe2a2), 1, 0.038)
    const guide = bright(0xffda73, 1.6)
    for (let j = 0; j < 4; j++) {
      const a = (tau * j) / 4
      const ring = new T.RingGeometry(0.51, 0.59, 12, 1, a + 0.22, Math.PI / 2 - 0.44)
      add(this.marker, new T.Mesh(ring, guide)).rotation.x = -Math.PI / 2
    }
    drum(this.marker, guide, 0.112, 0.02, 0, 16)
    batch(this.marker)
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
    batch(this.guide)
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
    const tile = new T.Group()
    const stripe = bright(mint)
    box(tile, metal(0x09656c), 11.97, 0.78, 3.98, 0, -0.415, 0, 0.1)
    box(tile, stripe, 11.15, 0.09, 0.06, 0, -0.43, 1.99)
    for (let j = -1; j <= 1; j++) box(tile, black, 3.8, 0.03, 3.7, j * 3.94, -0.014)
    for (const dir of [-1, 1]) box(tile, stripe, 0.84, 0.027, 0.12, dir * 0.36, 0.02).rotation.y = -dir * 0.62
    batch(tile)
    for (let n = 0; n < 8; n++) this.freight.push(add(this.hopperRoot, tile.clone()))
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
    const speck = new T.PointsMaterial({
      color: 0x9bdcff,
      size: 0.063,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    })
    speck.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a *= 1. - smoothstep(.20, .5, length(gl_PointCoord-.5));\n#include <opaque_fragment>',
      )
    }
    this.scene.add(new T.Points(dust, speck))
  }
  private lookBack = 0
  private scale = 1
  private headroom = 0
  private sampleFrames = 0
  private sampleTime = 0
  adapt(dt: number) {
    if (dt <= 0 || dt > 0.18) return
    this.sampleTime += dt
    this.sampleFrames++
    if (this.sampleTime < 1) return
    const fps = this.sampleFrames / this.sampleTime
    this.sampleTime = this.sampleFrames = 0
    // Drop quickly during a heavy stretch. Require sustained headroom
    // before growing the multisampled target again on a 60 Hz panel.
    this.headroom = fps > 59.5 ? this.headroom + 1 : 0
    const down = fps < 57 ? Math.min(-0.05, this.scale * (Math.sqrt(fps / 60) - 1)) : 0
    const next = T.MathUtils.clamp(this.scale + (this.headroom >= 5 ? 0.04 : down), 0.6, 1)
    if (this.scale === next) return
    this.scale = next
    this.headroom = 0
    this.resize(this.low)
  }
  restore() {
    this.prepared.clear()
    this.scene.environment?.dispose()
    this.scene.environment = cityReflections(this.renderer)
    this.resetCamera = true
    this.resize(this.low)
  }
  resize(low: boolean) {
    if (low !== this.low) {
      this.bloom.sceneTarget.dispose()
      this.bloom.configure(this.renderer, low)
      this.bloom.light.dispose()
    }
    this.low = low
    this.renderer.shadowMap.enabled = !low
    this.camera.aspect = innerWidth / innerHeight
    this.camera.fov = this.baseFov = T.MathUtils.clamp(
      (2 * Math.atan(0.76 / this.camera.aspect) * 180) / Math.PI,
      49,
      86,
    )
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(
      Math.max(devicePixelRatio > 1 ? 0.89 : 0.6, Math.min(devicePixelRatio, low ? 1.15 : 1.6) * this.scale),
    )
    this.renderer.setSize(innerWidth, innerHeight, false)
  }
  private respawnTime = -99
  respawn(game: Game) {
    this.respawnTime = game.tick / HZ
    this.sparks.fire('respawn', this.respawnTime, world(game.p))
  }
  signal(type: string, t: number, z: number, value = 12, origin?: Game['p']) {
    if (type === 'recover') {
      this.respawnTime = -99
      this.finishPose = undefined
      this.syncTime = -99
      this.rings.splitAt.clear()
    }
    if (type === 'fullWarp') this.syncTime = t
    if (type === 'ring' && origin) {
      this.rings.splitAt.set(value, t)
      const coin = this.coins[value]
      coin.position.copy(world(origin))
      coin.scale.setScalar(1)
      if (this.wakeTime === t) {
        this.wakeOrigin.copy(coin.position)
        this.wakeOrigin.y -= 1
      }
    }
    if (type === 'wake' && origin) this.wakeOrigin.copy(world(origin))
    if (type === 'regroup') this.wakeOrigin.copy(this.hero.position)
    const lean = type === 'dodge' && this.tutorial?.stage === 'rail'
    this.sparks.fire(lean ? 'railBoost' : type, t, this.last)
    if (type === 'coalesce' || (type === 'launchRamp' && value === 4)) this.perfectTime = t
    if (['coalesce', 'wake', 'dock', 'kernel', 'dodge', 'strip'].includes(type)) this.power.surge(z)
    if (type === 'tunnel' || type === 'elevator' || type === 'exit') {
      this.handoff.capture(this.camera, this.hero.position, type === 'elevator' ? undefined : this.lanes)
      this.releaseTime = type === 'elevator' ? -99 : t
      this.releaseDuration = type === 'tunnel' ? 0.21 : 0.35
    }
    if (type === 'recover' || type === 'tunnel' || type === 'exit') {
      if (type === 'recover') this.flight.recover(t)
      this.blockEnd = -99
      this.actors.cheerAt = this.actors.startledAt = -99
      this.trail.clear()
      if (type !== 'exit') this.exhaust.clear()
      this.touchdown.clear()
      this.previousRail = this.runout = this.jumpRail = undefined
      this.transferTime = this.perfectTime = -99
      this.inletZ = type === 'tunnel' ? z : -100
      if (type === 'exit') this.focus.copy(this.last)
      if (type === 'recover') {
        this.releaseTime = -99
        this.resetCamera = true
      }
      this.chase = this.bank = this.steering = this.idle = this.face = this.yaw = this.pitch = 0
      this.springTime = this.boostTime = this.landTime = this.wakeTime = this.hurtTime = this.flash = -99
    }
    if (type === 'land') {
      this.landTime = t
      this.impact = T.MathUtils.clamp(value / 16, 0.2, 1.15) + 0.45 * T.MathUtils.smoothstep(value, 19, 50)
    }
    if (['spring', 'catapult', 'pulse'].includes(type)) this.boostTime = t
    if (type === 'jump' || this.boostTime === t) this.springTime = t
    if (['warpSplit', 'peerCopy', 'jet', 'glide', 'launchRamp', 'express'].includes(type)) this.boostTime = t
    if (type === 'wake' || type === 'regroup') {
      this.wakeTime = t
      this.wakeCount = value
    }
    if (
      ['wake', 'regroup', 'warpPop', 'coalesce', 'smash', 'sync', 'strike', 'clear', 'outrun'].includes(type)
    )
      this.actors.cheerAt = t
    if (type === 'warpPop') {
      this.popTime = t
      this.boostTime = t
      this.shakeTime = t
      this.shakePower = 0.24
    }
    if (type === 'panic' || type === 'overdrive' || type === 'chase') {
      this.flash = this.shakeTime = t
      this.shakePower = 0.62
    }
    if (type === 'overheat') {
      this.hurtTime = t
      this.shakeTime = t
      this.shakePower = 0.28
    }
    if (['smash', 'strike', 'breaker', 'coalesce', 'parry', 'sync', 'outrun'].includes(type)) {
      this.shakeTime = t
      this.shakePower = type === 'strike' ? 0.42 : type === 'coalesce' ? 0.28 : 0.22
    }
    if (type === 'heat' || type === 'overheat') this.actors.startledAt = t
    if (['loss', 'crash', 'hit', 'snatch'].includes(type)) {
      this.actors.startledAt = t
      this.hurtTime = t
      this.shakeTime = t
      this.shakePower = 0.34
    }
    if (['wake', 'checkpoint', 'finish', 'mega', 'smash', 'dock', 'kernel', 'cache'].includes(type))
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
    intro?: Flythrough | Launch,
  ) {
    const g = intro?.preview ?? game
    this.renderer.info.reset()
    this.actors.low = settings.low
    const flow = this.power.update(g, dt, settings.reduced, settings.low)
    this.hopperRoot.visible = g.hopper
    if (this.tutorial && !this.beacon) {
      this.beacon = new TutorialView()
      this.hopperRoot.add(this.beacon.root)
    }
    this.beacon?.update(g, this.tutorial, settings.reduced)
    const { art, hw } = this.prepare(g)
    for (const [id, world] of this.worlds) world.root.visible = id === g.level
    const sky = skies[g.level]
    ;(this.scene.background as T.Color).copy(sky.air.value)
    this.scene.fog!.color.copy(sky.air.value)
    const lifts = art?.lifts ?? [this.board.shuttle]
    art?.stars?.update(g.lifts, g.tick)
    art?.transfers?.(g.lifts)
    art?.gauges?.(g)
    lifts.forEach((m, i) => {
      const s = g.lifts[i]
      m.position.set(s.x, s.y, -s.z)
      if (s.id === 'skyCrane') art?.crane?.(s, g.p.z)
      art?.folds.get(i)?.(s)
    })
    for (const instance of this.hardware.values()) instance.root.visible = hw === instance
    hw.guided = !!this.tutorial
    hw.update(g, student, settings.reduced, reserve, !!intro)
    // Keep the tunnel around the lens until it clears the final rib.
    // A respawn on the checkpoint starts with an open view of the deck.
    const tube = g.course.tunnel
    if (tube && hw.tunnelShell?.parent && g.p.z >= tube.end && g.p.z < tube.end + 18) {
      hw.tunnelShell.parent.visible = this.releaseTime >= 0 && -this.camera.position.z < tube.end + 0.5
    }
    if (art)
      art.scenery.visible =
        !!intro ||
        !g.tunnel ||
        g.tunnel.tube.kind !== 'iris' ||
        g.p.z < g.tunnel.tube.entry.z + 24 ||
        g.p.z > g.tunnel.tube.end - 24
    const weather = hw.atmosphere(flow, settings.low)
    this.bloom.setSky(weather)
    deckTime(flow, sky, g)
    const t = g.tick / HZ
    if (g.chase.active) this.yaw = this.pitch = 0
    const activation = settings.reduced ? 1 : Math.min(1, (g.tick - g.encounters.since) / (0.45 * HZ))
    if (g.mega) this.blockEnd = g.encounters.until / HZ
    // A replacement power can release the crew before the usual expiry.
    else if (this.blockEnd > t) this.blockEnd = t
    const release = settings.reduced ? 1 : T.MathUtils.smoothstep(t - this.blockEnd, 0, 0.36)
    const merged = g.mega ? activation : 1 - release
    const vote = settings.hints && !intro && g.landingVote
    const support = g.below
    this.flight.sample(g, !settings.reduced && !intro, !!support, t - this.springTime, t - this.landTime)
    this.actors.update(g, student, settings.reduced, reserve, merged, vote ? vote.risk : 0, this.flight.worry)
    this.breakers.update(g, settings.reduced)
    this.locks.update(g, settings.reduced)
    const p = world(g.p).lerp(this.last, 1 - alpha)
    if (this.resetCamera) p.copy(world(g.p))
    // At low checkpoints the physics cutoff can be below the liquid.
    // Ease into the close-up without letting the chase view lose 07.
    if (p.y < 0 && !g.ground && !support && g.v.y < 0 && !g.tunnel && !g.glide && this.plunge) {
      const pool = channelAt(g.level, g.course.arena.z, p.x, -p.z)
      if (pool && p.y < pool.y + 3) p.y = pool.y + 3 * Math.exp((p.y - pool.y - 3) / 3)
    }
    art?.breakawayDeck?.update(g, -p.z, settings.reduced)
    this.firehawk.update(g, p, settings.reduced, settings.low)
    this.wasp.update(g, p, settings.reduced, settings.low)
    for (const { actor } of this.pursuers.values())
      actor.update(g, p, settings.reduced, settings.low, this.camera.aspect)
    this.threats.update(
      g,
      g.tick / HZ + g.boss.introAge / HZ,
      settings.reduced,
      this.scene.fog!.color,
      settings.low,
      -p.z,
    )
    const ghost = settings.ghost && best && g.tick && !g.finished ? ghostAt(best, g.tick) : undefined
    if (ghost) {
      this.ghost.position.copy(world(ghost))
      const next = best && ghostAt(best, g.tick + 4)
      if (next) this.ghost.rotation.y = Math.atan2(ghost.x - next.x, next.z - ghost.z)
      else this.ghost.rotation.y = Math.PI
    }
    // Keep 07 readable while both runs are on the same line.
    this.ghost.visible = !!ghost && this.ghost.position.distanceToSquared(world(g.p)) > 1.2

    if (!settings.reduced && !this.resetCamera && g.link && g.link !== this.previousRail) {
      this.railStart = t
      this.railOffset.copy(this.hero.position).sub(p)
      this.railOffset.clampLength(0, 4)
    }
    if (this.resetCamera) this.railStart = -99
    if (g.link) p.addScaledVector(this.railOffset, 1 - T.MathUtils.smoothstep(t - this.railStart, 0, 0.2))
    this.actors.echoes.material.uniforms.pilot.value.set(p.x, p.y + 0.88, p.z)
    this.shuffle.update(g, p, settings.reduced)
    this.pop.root.visible = true
    this.pop.update(g, p, settings.reduced)
    this.glide.update(g, p, this.camera, settings.reduced, settings.low)
    const vx = g.boss.charging ? 0 : g.v.x,
      vz = g.boss.charging ? 0 : g.v.z,
      travel = Math.hypot(vx, vz)
    // Drop under the turntable only on the conveyor route. A dive onto
    // the vent from above needs an unobstructed view over the far rim.
    const below =
      g.hopper &&
      p.y < -0.65 &&
      g.p.z > 0 &&
      g.p.z < 29 &&
      Math.abs(p.x) < 6.6 &&
      (g.p.z < 24 || this.camera.position.y < 0)
    const pipe = g.overclock
    const distance = pipe ? -p.z - pipe.start : 0
    const slide = g.slide
    const slope =
      pipe && !pipe.flight ? pipe.bank(distance, pipe.offset) : slide ? bankAngle(slide, p.x, -p.z) : 0
    const thrust = pipe && !settings.reduced ? T.MathUtils.smoothstep(pipe.pace, 17, 36) : 0
    const surge = pipe ? 1 - T.MathUtils.smoothstep(g.tick - pipe.boostTick, 0, 55) : 0
    const splitBoost = g.split ? 1 - T.MathUtils.smoothstep(g.tick - g.split.jetTick, 4, 33) : 0
    const rail = g.rail >= 0
    const mix = (rate: number) => 1 - Math.exp(-dt * rate)
    let turn = 0
    if (travel > 0.2) {
      const angle = g.glide ? -g.glide.bank * 0.05 : Math.atan2(-vx, vz)
      turn = Math.atan2(Math.sin(angle - this.face), Math.cos(angle - this.face))
      this.face += turn * mix(16)
    }
    const steer = g.split
      ? -g.split.steer * 0.55 * g.split.spread
      : rail && g.lean
        ? -g.lean
        : T.MathUtils.clamp(turn * 2 - vx * 0.032, -1, 1)
    this.steering += (steer - this.steering) * mix(15)
    if (!g.tick) this.idle += Math.min(dt, 0.067)
    const clock = t + this.idle + g.boss.introAge / HZ
    const moving = !settings.reduced
    this.ringTime = t
    if (!moving) this.rings.splitAt.clear()
    this.sparks.update(t, moving && !settings.low)
    if (this.previousRail && g.ground === this.previousRail.to.id) {
      this.transferTime = this.landTime = t
      this.runout = this.previousRail
      this.impact = 1.15
    }
    if (g.link && g.link !== this.previousRail) {
      this.jumpRail = undefined
      this.exhaust.clear()
      if (moving && !this.resetCamera) {
        this.handoff.capture(this.camera, this.hero.position, this.lanes)
        this.releaseTime = t
        this.releaseDuration = 0.38
      } else this.releaseTime = -99
    }
    if (moving && this.previousRail && !g.link && !g.ground && this.chase > 0) {
      const pass = railJump(this.previousRail, g.p)
      this.jumpRail = pass?.weight === 1 ? this.previousRail : undefined
      this.handoff.capture(this.camera, this.hero.position, this.lanes)
      this.releaseTime = t
      this.releaseDuration = 0.35
    }
    if (this.inPipe !== !!pipe && !this.resetCamera) {
      this.handoff.capture(this.camera, this.hero.position, this.lanes)
      this.releaseTime = t
      this.releaseDuration = 0.16
    }
    this.inPipe = !!pipe
    const releaseProgress = (t - this.releaseTime) / this.releaseDuration
    if (g.link || t - this.transferTime > 0.5) this.runout = undefined
    this.previousRail = g.link
    const transfer = moving ? railTransfer(t - this.transferTime) : 0
    const falling = !g.ground && !rail && !g.tunnel && !g.glide && !g.boss.active
    const diving = falling && !below && !g.ride && !g.split && !pipe && g.v.y < 0
    // A lower deck can already be under 07 when the higher one cuts
    // across the shot. Use the same live surfaces as the landing test.
    const overhead = diving ? g.tops.filter((s) => s.y > p.y + 0.4) : undefined
    const rims = overhead?.filter((s) => {
      const depth = -p.z - s.z
      const half = s.d ? s.d / 2 : s.r
      // The trailing rows can still be above the takeoff deck. Never
      // steer them down through a surface the pilot has already passed.
      return s.y < p.y + 6 && depth > -half - 3 && depth < half
    })
    const landing = landingMotion(
      t - this.landTime,
      this.impact,
      falling ? -g.v.y * (pipe?.flight ? 0.38 : 1) : 0,
    )
    const m = pose(
      clock,
      travel,
      rail ? 0 : g.v.y,
      this.steering,
      g.tight,
      t - this.springTime,
      t - this.boostTime,
      t - this.landTime,
      Math.min(1.15, this.impact),
      t - this.hurtTime,
    )
    this.hero.position.copy(p)
    const rest = g.restingTicks / HZ
    const glance =
      moving && g.ground && !g.boss.active && !g.ride
        ? T.MathUtils.smoothstep(rest, 1.4, 2) * (1 - T.MathUtils.smoothstep(rest, 3.5, 4.2))
        : 0
    this.lookBack += (glance - this.lookBack) * mix(9)
    this.hero.rotation.set(0, this.face + Math.PI * this.lookBack, 0)
    this.hull.position.y =
      this.pivot + (moving ? m.hover + 0.1 * landing.brace - 0.11 * m.land : 0) - transfer * 0.26
    this.hull.rotation.set(
      moving ? m.pitch + 0.52 * landing.brace - 0.12 * transfer : 0,
      moving ? (1 - m.running) * Math.sin(clock * 2.8) * 0.17 : 0,
      moving ? m.roll : 0,
      'YXZ',
    )
    // Bank into the next gate without restarting a barrel roll mid-turn.
    if (moving && (g.tunnel || g.split)) {
      const boost = g.tunnel?.boost ?? splitBoost
      this.hull.rotation.z = m.bank
      this.hull.rotation.x -= boost * 0.24
      this.hull.scale.z = 1 + 0.19 * boost
    } else this.hull.scale.z = 1
    if (pipe && !pipe.flight) {
      this.hull.rotation.z = slope * 0.8 + (moving ? m.bank * 0.44 : 0)
      this.hull.scale.z = 1 + (moving ? surge * 0.18 : 0)
    }
    if (slide?.bank) this.hull.rotation.z += slope * 0.78
    if (moving && g.shuffle) {
      const age = T.MathUtils.clamp((g.tick - g.shuffle.tick) / 27, 0, 1)
      this.hull.rotation.z -= Math.sign(g.shuffle.dx) * tau * T.MathUtils.smootherstep(age, 0, 1)
    }
    if (g.glide) {
      this.hull.position.y += 0.27
      this.hull.rotation.z = moving ? g.glide.spin - g.glide.bank * 0.076 : 0
    }
    this.antenna.rotation.set(
      moving ? 0.59 * m.running + 0.13 * Math.sin(clock * 15) - m.land - 0.56 * m.flex : 0,
      0,
      moving ? -m.bank * 0.75 + m.fold * 0.44 : 0,
    )
    this.fins.rotation.x = moving
      ? -0.62 * m.takeoff + 0.54 * m.land - 0.42 * m.running - 0.5 * landing.brace
      : 0
    this.fins.scale.z = moving ? 1 + 0.46 * m.running + 0.56 * m.takeoff : 1
    this.locator.visible = g.boss.active && !g.boss.defeated
    const cutaway = this.fallWindow.material.uniforms
    const behindRim = this.fallWindow.visible && cutaway.falling.value && !this.resetCamera
    this.fallWindow.visible = false
    this.locator.position.copy(p)
    this.locator.position.y += g.mega ? 1.95 : this.hull.position.y
    this.lanes.visible = merged < 1
    this.hero.scale.setScalar(1 + 1.25 * merged + (g.mega ? 0.54 : -0.14) * Math.sin(Math.PI * merged))
    const restore = t - this.respawnTime
    if (moving && restore >= 0 && restore < 0.35) {
      const appear = T.MathUtils.smoothstep(restore, 0, 0.18)
      const settle = Math.sin(Math.PI * T.MathUtils.smoothstep(restore, 0.12, 0.35))
      this.hero.scale.multiplyScalar(0.36 + 0.64 * appear + 0.1 * settle)
      this.hero.position.y += 0.59 * (1 - appear) + 0.15 * settle
    }
    if (g.boss.active && !g.mega) {
      const portrait = T.MathUtils.smoothstep(1 - this.camera.aspect, 0, 0.4)
      this.hero.scale.multiplyScalar(1 + 0.18 * portrait + (g.boss.act === 2 ? 0.18 : 0))
    }
    if (moving) {
      this.hero.scale.y *= 1 + m.stretch
      this.hero.scale.x *= 1 - 0.52 * m.stretch
      this.hero.scale.z *= 1 - 0.32 * m.stretch
      // A ram buckles the shell before its suspension springs back out.
      // Keep the shadow at the true contact point and the controller live.
      const b = g.boss
      // Stick to the visor for a few frames, then spring off. Input and
      // the landing tick stay live while the shell compresses.
      if (g.level === 'pascal' && b.act !== 2 && b.contactAge >= 0 && b.contactAge < 32) {
        const push = 1 - T.MathUtils.smoothstep(b.contactAge, 10, 32)
        const lens = hw.root.getObjectByName('pascalHead')
        if (lens) this.hero.position.lerp(lens.localToWorld(new T.Vector3(0, -0.17, 2.77)), push)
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
    const sync =
      moving && g.lanes === 32
        ? 1 - T.MathUtils.smoothstep(Math.abs(t - this.syncTime - 0.25), 0.04, 0.24)
        : 0
    this.lamps.forEach((m) =>
      m.color
        .setHex(
          g.mega
            ? 0xf66aff
            : g.coherence.overheat > 0
              ? 0xff4040
              : g.coherence.popReady && g.gathering
                ? 0xffe45e
                : g.encounters.effect
                  ? 0x00eeff
                  : g.tight > 0.5
                    ? mint
                    : 0xff972b,
        )
        .multiplyScalar(1.7 + 3 * sync),
    )
    this.smile.visible = false
    if (this.eye) {
      this.eye.visible = true
      this.eye.scale.y = moving
        ? 0.15 + 0.85 * T.MathUtils.smoothstep(Math.abs((clock % 3.8) - 3.5), 0.016, 0.095)
        : 1
    }
    if (this.nozzle) {
      const radius = moving ? 1 + 0.2 * Math.sin(clock * 24) + 0.5 * m.takeoff : 1
      this.nozzle.scale.set(radius, 1, radius)
    }
    this.lighting.update(p, sky, g.tunnel)
    this.glow.position.copy(p)
    this.glow.position.y += 0.35
    this.glow.color.setHex(g.drainingCoherence && g.coherence.popReady ? gold : g.tight > 0.55 ? mint : amber)
    this.glow.intensity =
      2 + 11 * sync + (moving ? 15 * m.takeoff + 11 * m.land + 4 * m.running + 7 * m.fold : 0)
    const shadow =
      pipe && !pipe.flight ? pipe.floor(distance, pipe.offset) : g.ascending ? g.p.y : (support?.y ?? -15)
    this.shadow.position.set(p.x, shadow + 0.074, p.z)
    ;(art?.barriers ?? this.board.barriers).forEach(
      (b, i) => (b.visible = g.p.z < g.course.gates[i].z || Math.cos(this.yaw) < 0),
    )
    this.landingAim.visible = !!vote
    if (vote) {
      const guide = this.landingAim.material.uniforms
      guide.ink.value.setHex(vote.miss ? 0xff4435 : vote.risk ? 0xffb631 : mint).multiplyScalar(1.7)
      guide.miss.value = vote.miss
      guide.pilot.value.copy(this.locator.position)
      guide.lock.value =
        moving && !vote.miss && !vote.risk ? 1 - T.MathUtils.smoothstep(vote.ticks, 0, 12) : 0
      // Keep the landing reticle clear of the two launch arrows. Never shrink hazard warnings.
      const pad = g.splitRoute?.pad
      const nearPad =
        pad &&
        !g.splitUsed &&
        g.lanes > 1 &&
        !vote.risk &&
        !vote.miss &&
        Math.abs(pad.x - vote.x) < pad.w / 2 + 1 &&
        Math.abs(pad.z - vote.z) < pad.d / 2 + 2.5
      this.landingAim.scale.setScalar(nearPad ? 0.65 : 1)
      this.landingAim.position.set(vote.x, vote.y + 0.15, -vote.z)
      this.landingAim.rotation.set(
        deckPitch(g.course.slides, vote.z, vote.y, vote.x),
        0,
        contactAngle(g.course.slides, vote.x, vote.y, vote.z),
        'ZXY',
      )
    }
    this.marker.visible =
      !pipe &&
      !vote &&
      !g.eyeLanding &&
      !!support &&
      !g.tunnel &&
      !g.glide &&
      !rail &&
      !g.ground &&
      p.y - shadow > 0.14
    this.marker.position.copy(this.shadow.position)
    this.marker.position.y += 0.037
    const grade = support ? deckPitch(g.course.slides, g.p.z, shadow, g.p.x) : 0
    const cross = contactAngle(g.course.slides, g.p.x, shadow, g.p.z)
    this.marker.rotation.set(grade, 0, cross, 'ZXY')
    this.marker.scale.setScalar(1 + T.MathUtils.clamp((p.y - shadow) * 0.07, 0, 0.35))
    this.shadow.material.opacity = settings.low ? 0.85 : 0.62
    this.shadow.rotation.order = 'ZXY'
    this.shadow.rotation.x = grade - Math.PI / 2
    this.shadow.rotation.z = slope || cross
    this.shadow.visible = pipe ? !pipe.flight || support === pipe.exit : !!support && !g.tunnel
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
      const q = g.rings[n]
      const distance = q && !g.chase.destroyed(q.z) ? Math.abs(q.z - g.p.z) : Infinity
      // In practice keep the gold trail local to the approach. Distant rings
      // on the pink branch used to look like the next objective.
      let scale = intro && q ? 1 : pickupScale(distance)
      if (this.tutorial && q) {
        const sideRoute = q.x > 3 && q.z < roofs[5].z && g.p.x < 3
        scale = sideRoute ? 0 : 1 - T.MathUtils.smoothstep(Math.hypot(q.x - g.p.x, distance), 12, 18)
      }
      coin.visible = scale > 0 && !g.taken.has(n)
      if (!coin.visible) return
      coin.scale.setScalar(scale)
      coin.position.copy(world(q))
      coin.position.y += moving ? 0.105 * Math.sin(clock * 3 + n) : 0
      coin.rotation.y = -this.yaw + (moving ? 0.28 * Math.sin(clock * 2.6 + n * 0.52) : 0)
    })
    const shadows = this.laneShadows
    const landings = this.landings
    landings.sample(g, this.landTime, this.impact, moving && !intro, this.springTime)
    const shadeCrew = this.lanes.visible && !settings.low && (g.boss.active || (landings.active && !slide))
    shadows.material.opacity = g.boss.active ? 0.88 / (1 + Math.max(0, p.y - shadow) * 0.64) : 0.56
    let shadowCount = 0
    let index = 0
    this.reactions.observe(g, this.lanes.instanceMatrix.array, moving && !settings.low)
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
      flight?: ReturnType<typeof follower>,
    ) => {
      if (index >= 62) return
      const rescue = flight && this.reactions.rescue(index + 1, g.tick)
      if (rescue) {
        const { start, u } = rescue
        const hop = Math.sin(Math.PI * u)
        x = T.MathUtils.lerp(start.x, x, u)
        y = T.MathUtils.lerp(start.y, y, u) + 0.42 * hop
        z = T.MathUtils.lerp(start.z, z, u) + 0.36 * hop
        size = T.MathUtils.lerp(0.62, size, u)
        roll += (index % 2 ? 1 : -1) * hop * 0.65
      }
      if (merged > 0 && merged < 1 && index < g.lanes - 1) {
        const delay = ((index * 7) % 13) * 0.018
        const spread = T.MathUtils.smoothstep(1 - merged, delay, 0.78 + delay)
        const arc = Math.sin(spread * Math.PI)
        x = T.MathUtils.lerp(p.x, x, spread + 0.14 * arc)
        z = T.MathUtils.lerp(p.z, z, spread)
        y = T.MathUtils.lerp(p.y + 1.2, y, spread) + arc * (0.32 + (index % 4) * 0.21)
        roll += (index % 2 ? 1 : -1) * arc * 1.27
        size *= Math.max(0.001, spread + 0.19 * arc)
      }
      if (index < g.lanes - 1 && landings.active) {
        const deck = g.boss.active
          ? g.boss.center.y + g.boss.elevation(x - g.boss.center.x, -z - g.boss.center.z)
          : landings.at(x, -z)
        if (g.boss.active) y += (deck - shadow) * (rescue?.u ?? 1)
        if (flight && !rescue && !merged) {
          y = landings.arrive(index + 1, flight, y, deck, size, g.tight)
          pitch = flight.pitch
          yaw = flight.yaw
          roll = flight.roll
        }
        // Duck under a missed rim while respecting any floor beneath this row.
        if (rims?.length) y = diveHeight(rims, x, y, z, size)
        if (deck !== -Infinity) {
          // Keep the tilted visor clear, including while braking near a lip.
          const height = 0.53 + 0.16 * Math.min(1, Math.abs(pitch) + Math.abs(Math.sin(roll)))
          y = Math.max(y, deck + size * (height + 0.26 * (flight?.stretch ?? 0)))
          if (shadeCrew) {
            const radius = size * (1 - T.MathUtils.smoothstep(y - deck, 0.49, 2.45))
            if (radius > 0) {
              mat.makeScale(radius, 1, radius).setPosition(x, deck + 0.071, z)
              shadows.setMatrixAt(shadowCount++, mat)
            }
          }
        }
      }
      const stretch = flight?.stretch ?? 0
      const born = index + 1 - (g.lanes - this.wakeCount)
      if (
        moving &&
        born >= 0 &&
        born < this.wakeCount &&
        t - this.wakeTime < 0.62 &&
        !rescue &&
        !rail &&
        !g.tunnel
      ) {
        const u = T.MathUtils.smoothstep(t - this.wakeTime, 0.035 * born, 0.48 + 0.035 * born)
        const side = born % 2 ? 1 : -1
        const rise = Math.sin(Math.PI * u)
        x = T.MathUtils.lerp(this.wakeOrigin.x + side * 0.84, x, u) + side * rise * 0.65
        y = T.MathUtils.lerp(this.wakeOrigin.y + 1.5 + (born % 4 < 2 ? 0.36 : -0.36), y, u) + rise * 1.35
        z = T.MathUtils.lerp(this.wakeOrigin.z, z, u)
        size = T.MathUtils.lerp(0.46, size, u) * T.MathUtils.smoothstep(t - this.wakeTime, 0.07, 0.21)
        roll += side * rise * 0.82
        if (u < 0.88) color = 0xffdb70
      }
      const pulse = index < g.lanes - 1 ? sync : 0
      this.lanes.drive.setX(index, settings.low ? 0 : Math.max(pulse, flight?.jet ?? 0))
      this.lanes.expression.setXYZW(
        index,
        T.MathUtils.clamp(flight?.gaze ?? 0, -1, 1),
        flight?.open ?? 1,
        flight?.cheer ?? 0,
        flight?.flick ?? 0,
      )
      mat
        .makeRotationFromEuler(rotation.set(-pitch, Math.PI + this.face + yaw, -roll))
        .scale(scale.set(size * (1 - 0.48 * stretch), size * (1 + stretch), size))
        .setPosition(x, y, z)
      if (moving && releaseProgress < 1.23 && index < g.lanes - 1) {
        this.handoff.release(mat, p, index, releaseProgress)
      }
      this.lanes.setMatrixAt(index, mat)
      this.lanes.setColorAt(index++, tint.setHex(color).multiplyScalar(1 + pulse * 1.45))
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
    // Leave the raised lens clear even in Gather. Keep two tight files,
    // one on either side of the pilot, until the stomp has landed.
    const leaveRoom = g.hopper && b.act !== 2 && !b.wheel ? approach : 0
    const part = Math.max(leaveRoom, moving ? Math.max(approach, scatter) * (1 - g.tight) : 0)
    const axis = g.tunnel && center(g.tunnel.tube, -p.z)
    // Curl the formation inward before the outer ranks overhang the rim.
    const tuck = b.active
      ? T.MathUtils.smoothstep(Math.hypot(p.x - b.center.x, p.z + b.center.z), arenaRadius - 5, arenaRadius)
      : 0
    const strain = g.drainingCoherence ? g.coherence.strain : 0
    // Let the formation level out under the pilot as the ramp crests.
    // Keep every lateral slot in line with its landing forecast.
    const level = moving && pipe?.flight ? T.MathUtils.smoothstep(-g.v.y, 0, 15) : 0
    const trail =
      moving && !b.active && (!pipe || pipe.flight) && !g.split && !rail && !g.tunnel && !g.glide
        ? Math.max(level, landing.trail)
        : 0
    for (let n = 1; n < g.lanes; n++) {
      // Front pairs fold first, the rear rows scramble to catch them.
      // All of them reach their exact Gather width on the same tick.
      const fold = moving ? g.tight + m.fold * (0.115 - ((n - 1) >> 3) * 0.06 - (n % 3) * 0.035) : g.tight
      const d = slot(n, fold)
      const laneX = fold === g.tight ? d.x : slot(n, g.tight).x
      const f = moving
        ? follower(
            n,
            clock,
            fold,
            m,
            landings.active ? Infinity : t - this.landTime,
            n >= g.lanes - this.wakeCount ? t - this.wakeTime : 99,
          )
        : undefined
      if (f && !g.split && !pipe && !g.glide && !g.tunnel && !rail) {
        this.reactions.dodge(g, d, f)
        this.reactions.recoil(n, g, d, f)
        this.reactions.impact(n, g, f)
        if (b.active && b.defeated && b.contactAge >= 0) {
          const cheer = Math.sin(
            Math.PI * T.MathUtils.smoothstep(b.collapse - ((n * 7) % 19) * 0.012, 0, 0.77),
          )
          f.cheer = Math.max(f.cheer, cheer)
          f.y += 0.57 * cheer
          f.roll += Math.sign(d.x) * 0.53 * cheer
        }
      }
      // Outward spring pop when releasing Gather in the sweet spot!
      const popAge = t - this.popTime
      if (moving && popAge >= 0 && popAge < 0.38) {
        const spring = Math.sin((popAge / 0.38) * Math.PI) * (1 - g.tight)
        d.x *= 1 + 0.34 * spring
        d.y += 0.36 * spring
      }
      d.y -= pistonLift * Math.min(0.9, 0.43 - 0.13 * d.z)
      // Split around the sight rather than marching through the laser.
      d.x += Math.sign(d.x) * evade * (1 - g.tight) * 1.35
      const size = (0.73 - 0.36 * fold) * (g.boss.active ? 0.68 : 1)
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
      if (pipe && f) this.flight.animate(n, d, f, 0, 0, 0.53)
      const bob = f?.y ?? 0
      d.z -= trail * (0.18 + Math.abs(d.x) * 0.2 + g.tight * (landings.active ? 0.56 : 1.18))
      // Seven live teammates trace the shield, then swing into a
      // T-shaped mallet as the player releases a charged formation.
      const activeLane =
        (g.crew.active || g.crew.shot) &&
        crewLane(g, n, { x: p.x + d.x, y: p.y + 0.48 + d.y, z: -p.z + d.z }, settings.reduced)
      if (activeLane) {
        addLane(activeLane.x, activeLane.y, -activeLane.z, 0.72, activeLane.color, 0, 0, activeLane.roll)
      } else if (n <= 7 && g.hammer && (g.coherence.popReady || g.tick - g.warpPopTick < 45)) {
        const swing = moving ? T.MathUtils.smoothstep(g.tick - g.warpPopTick, 0, 23) : 1
        const angle = g.coherence.popReady ? 0.12 : 0.12 + 1.34 * swing
        const shaft = n <= 2 ? n * 0.83 : 2.49
        addLane(
          p.x + (n <= 2 ? 0 : (n - 5) * 0.72),
          p.y + 0.95 + shaft * Math.cos(angle),
          p.z - 1.1 - shaft * Math.sin(angle),
          0.73,
          0xffc33e,
          -angle,
        )
      } else if (n <= 7 && b.active && b.crewShield && !b.defeated) {
        const a = (n - 4) * 0.54
        const s = n <= 3 ? -1 : 1
        addLane(
          p.x + T.MathUtils.lerp(1.95 * Math.sin(a), s * (2.8 + n * 0.29), leaveRoom),
          p.y + 0.92 - 0.72 * leaveRoom,
          p.z + T.MathUtils.lerp(-1.95 * Math.cos(a), 0.44 + n * 0.2, leaveRoom),
          0.68,
          0x54ffef,
          0,
          -a,
        )
      } else if (g.split) {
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
          f,
        )
      } else if (pipe) {
        const pack = carve(g, d)
        if (level) {
          pack.y = T.MathUtils.lerp(pack.y, d.y, level)
          pack.z = T.MathUtils.lerp(pack.z, d.z, level)
        }
        addLane(
          p.x + pack.x,
          p.y + 0.43 + pack.y + bob,
          p.z - pack.z + (pipe.flight ? 0.44 * (f?.back ?? 0) : 0),
          0.53,
          surge > 0.4 ? 0xffcd66 : 0xbb99ff,
          f?.pitch,
          (f?.yaw ?? 0) * 0.48,
          slope * 0.68 + (f?.roll ?? 0),
          f,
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
          f,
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
          f,
        )
      } else if (rail) {
        const q = railAt(g.rail - 1 - (n - 1) * 0.43, g.link?.path)
        const tangent = railAt(g.rail - 0.72 - (n - 1) * 0.43, g.link?.path)
        const yaw =
          q.z === tangent.z && q.x === tangent.x
            ? 0
            : Math.atan2(q.x - tangent.x, tangent.z - q.z) - this.face
        addLane(q.x, q.y + 0.32 + bob, -q.z, size, 0x90fff0, f?.pitch, yaw, f?.roll, f)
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
            : support && !g.ground && p.y - shadow < 3 && !g.fits(support, g.p.x + laneX))
        if (f && (risk || warning)) {
          const lean = Math.sign(laneX)
          const brace = risk ? T.MathUtils.smoothstep(-g.v.y, 0, 8) : strain
          const wobble = Math.sin(clock * 23 + n * 4.7)
          f.roll += lean * brace * (0.46 + 0.32 * wobble)
          f.pitch -= brace * 0.38
          f.gaze = lean * brace
          f.cheer = -brace
          f.open = 1 + 0.17 * brace
          f.flick = lean * wobble * brace
          f.y += brace * (0.16 + 0.16 * wobble)
        }
        // Keep the landing ballot on the actual slots. Give the inside
        // wing room to pass behind 07 as the formation bends.
        if (fold && landings.active) stack(n, d, fold)
        const lag = f && !b.active ? this.trail.offset(-d.z, g.tight, p.x, alpha) : 0
        const back = Math.min(0.7, Math.abs(lag)) * (1 - 0.6 * g.tight)
        if (f) {
          this.flight.animate(n, d, f, lag, back, size)
          landings.pursue(n, f, g.tight)
        }
        const z = p.z - d.z + (f?.back ?? 0) + back
        let lane = p.x + d.x + lag + (f?.x ?? 0)
        const strip = slide
          ? section(slide, -z)
          : support?.contour
            ? { ...support, ...spanAt(support, -z) }
            : support
        if (g.ground && strip?.w && strip.w < 8.5 && !strip.mech) {
          const half = strip.w * 0.5 - 0.32
          lane = strip.x + half * Math.tanh((lane - strip.x) / half)
        }
        // Jump away from a passing patrol or charge, even if 07 is clear.
        if (f && !b.active) {
          const dodge = (q: Game['p'], radius: number) => {
            if (Math.abs(q.z + z) > 3 || Math.abs(q.y - p.y) > 2) return
            const near = 1 - T.MathUtils.smoothstep(Math.hypot(lane - q.x, z + q.z), radius, radius + 1.6)
            f.y = Math.max(f.y, near * 2.35)
            f.roll += Math.sign(lane - q.x) * near * 0.7
          }
          for (const bot of g.encounters.bots) if (!bot.dead) dodge(bot.p, 1.2)
          for (const foe of g.encounters.foes.list)
            if (!foe.dead && foe.state === 'charge') dodge(foe.p, foe.radius)
          if (g.restingTicks > 60) {
            const beat = Math.max(0, Math.sin(clock * (1.9 + (n % 4)) + n * 7)) ** 6
            f.roll += n % 3 === 0 ? beat * 0.37 : 0
            f.y += n % 3 === 1 ? beat * 0.53 : 0
            if (n % 3 === 2) f.open *= 0.54
          }
        }
        addLane(
          lane,
          (slide ? section(slide, -z, lane).y : p.y) + size * 0.58 + d.y + (f?.y ?? 0),
          z,
          size * (f?.scale ?? 1),
          moving && t - this.perfectTime < 0.38
            ? 0xffe681
            : warning
              ? strain >= 0.5
                ? 0xff5047
                : 0xffb534
              : risk
                ? 0xff9944
                : fold > 0.55
                  ? 0x90fff0
                  : [0xffffff, 0xade7ff, 0xffd49a, 0xb6ffdb, 0xf6caff][n % 5],
          f?.pitch,
          f?.yaw,
          (f?.roll ?? 0) + (slide?.bank ? bankAngle(slide, lane, -z) * 0.68 : 0),
          f,
        )
      }
    }
    for (const q of g.fallen) {
      if (g.loose.some((bundle) => bundle.tick === q.tick)) continue
      const age = (g.tick - q.tick) / HZ
      const drop = moving && this.reactions.tumble(q, g.tick)
      if (!drop) addLane(q.x, q.y + 0.4 + age * (2 - age * 19), -q.z, 0.8 - age * 0.7, 0xff4840)
      else if (drop.size > 0.01 && index < 62) {
        addLane(drop.x, drop.y, drop.z, drop.size, 0xff4840, drop.pitch, drop.yaw - this.face, drop.roll)
        this.lanes.expression.setXYZW(index - 1, 0, 0.26 + drop.reach, -1, 1.2 * Math.sin(age * 37))
        this.lanes.drive.setX(index - 1, 0)
      }
    }
    this.beacons.forEach((beacon, i) => {
      const q = g.loose[i]
      beacon.visible = !!q
      if (!q) return
      const age = g.tick - q.tick,
        left = (q.until - g.tick) / HZ
      const drop = moving ? Math.max(0, 1 - age / 24) : 0
      const falling = g.fallen.filter((item) => item.tick === q.tick)
      // Blink through the last second and a half.
      const on = left > 1.5 || !moving || Math.floor(left * 7) % 2 === 0
      const wave = moving ? 0.07 * Math.sin(t * 6) : 0
      // Carry loose threads with the plates, too. Leave room for the
      // full pickup ring where its footprint straddles a moving seam.
      let base = q.y
      if (b.lift && q.y === b.center.y) {
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4
          base = Math.max(
            base,
            q.y + b.elevation(q.x - b.center.x + 2 * Math.cos(a), q.z - b.center.z + 2 * Math.sin(a)),
          )
        }
      }
      beacon.position.set(q.x, base + 0.12, -q.z)
      const scale = (q.radius ?? rescueRadius) / rescueRadius
      beacon.scale.setScalar((1 - drop) * (1 + wave) * scale)
      beacon.visible = on
      if (!on) return
      this.reactions.bundle(q, index)
      for (let n = 0; n < q.count; n++) {
        const a = n * 2.4 + (moving ? t * 0.75 : 0)
        const r = (0.35 + 0.24 * Math.sqrt(n)) * scale
        const hop = moving ? Math.max(0, Math.sin(t * 9.5 - n * 2.67)) ** 2 : 0
        const lean = moving ? Math.sin(t * 5 + n * 3.8) : 0
        const face = T.MathUtils.clamp(Math.atan2(g.p.x - q.x, Math.max(1, q.z - g.p.z)), -0.91, 0.91)
        if (index >= 62) break
        const from = falling[n] ?? q.origin
        const u = 1 - drop
        addLane(
          T.MathUtils.lerp(from.x, q.x + Math.sin(a) * r, u),
          T.MathUtils.lerp(from.y + 0.4, base + 0.45 + 0.46 * hop + wave, u) +
            Math.sin(Math.PI * u) * (2.2 + n * 0.26),
          T.MathUtils.lerp(-from.z, -q.z + Math.cos(a) * r, u),
          0.62,
          drop > 0.45 ? 0xff4840 : 0xffc04d,
          drop * 5 - 0.29 * hop,
          moving ? face - this.face + 0.21 * lean : 0,
          drop * 4 + 0.32 * lean,
        )
        if (moving) this.lanes.expression.setXYZW(index - 1, face, 0.87 + hop * 0.29, -0.83, lean)
      }
    })
    // Two small crews mirror Gather on the outer decks, then cheer the Pop.
    // They share the runner instances, without bringing back pickups or hazards.
    if (this.tutorial && g.practicingFormation && !settings.low) {
      for (const deck of highway) {
        if (deck.id !== 'west2' && deck.id !== 'eastBend3') continue
        const side = Math.sign(deck.x - highway[0].x)
        for (let n = -1; n <= 1 && index < 62; n++) {
          const wave = moving ? Math.sin(clock * 4 + side * n) : 0
          const hop = Math.max(0, wave) * (this.tutorial.popped ? 0.62 : 0.12)
          addLane(
            deck.x + n * (1.72 - 0.81 * g.tight),
            deck.y + 0.59 + hop,
            -deck.z + 0.25 * Math.abs(n),
            0.85,
            this.tutorial.popped ? gold : 0x94bfff,
            0,
            Math.PI - this.face - side * 0.68,
            wave * 0.14,
          )
          this.lanes.expression.setXYZW(index - 1, -side, 1, hop, wave * 0.3)
        }
      }
    }
    // Maintenance crews cruise beside the active decks at the local height.
    if (!settings.low && !g.boss.active && !g.tunnel && !intro && !this.tutorial) {
      for (const side of [-1, 1]) {
        const phase = moving ? clock : 0
        // Repeat in world space so the runner can overtake a crew.
        const position = phase * 2.7 + side * 22
        const z = position + Math.ceil((g.p.z - 18 - position) / 88) * 88
        const x = side * (15 + 2 * Math.cos(phase * 0.41))
        for (let n = 0; n < 3 && index < 62; n++) {
          const wave = Math.max(0, Math.sin(phase * 4 + n))
          addLane(
            x + side * n * 0.81,
            p.y + 2.7 + side + wave * 0.51,
            -z + n * 0.51,
            0.8,
            n === 0 ? 0xffba57 : 0x84e9ff,
            0,
            side * 1.24 - this.face,
            side * wave * 0.24,
          )
          this.lanes.expression.setXYZW(index - 1, side, 0.95, wave, side * wave)
          this.lanes.drive.setX(index - 1, 0.65)
        }
      }
    }
    shadows.count = shadowCount
    shadows.visible = shadowCount > 0
    if (shadows.visible) shadows.instanceMatrix.needsUpdate = true
    this.wardrobe.hats.count = index
    this.lanes.count = index
    this.lanes.visible &&= index > 0
    if (this.lanes.visible) {
      this.lanes.instanceMatrix.needsUpdate = true
      this.lanes.expression.needsUpdate = true
      this.lanes.drive.needsUpdate = true
      if (this.lanes.instanceColor) this.lanes.instanceColor.needsUpdate = true
    }
    if (moving && !settings.low && !below && this.hero.visible && !g.boss.active && !g.glide) {
      const popJump = this.tutorial?.popped && g.practicingFormation
      const thrust = Math.min(
        1.3,
        0.12 +
          m.running * (popJump ? 1.15 : 0.66) +
          (rail || slide || g.tunnel || pipe ? 0.4 : 0) +
          m.takeoff * 0.6 +
          m.fold * 0.3 +
          Math.abs(m.lift) * 0.25,
      )
      if (g.split) this.lanes.getMatrixAt(0, mat)
      this.exhaust.update(
        this.fins,
        this.camera,
        t,
        g.split
          ? 1.15 + splitBoost * 0.35
          : Math.min(1.5, thrust * (this.springTime >= this.landTime && m.takeoff ? 1 : landing.power)),
        pipe && !pipe.flight && surge < 0.35
          ? 0xc36aff
          : popJump || g.tunnel?.armed || g.tunnel?.boost || pipe || g.split
            ? gold
            : g.mega
              ? 0xf66aff
              : (g.tight > 0.55 && !rail) || g.boostUntil > g.tick
                ? mint
                : amber,
        // A boosted U-turn can put the oldest samples back in front of
        // the rider. Limit the visible plume to one camera arm.
        g.link ? Math.min(1, (g.mega ? 14 : 19) / g.railSpeed) : 1,
        g.split ? mat : undefined,
      )
    } else this.exhaust.clear()
    if (moving && !g.tunnel && t - this.landTime < 0.48) {
      this.touchdown.update(
        g,
        this.landTime,
        t - this.landTime,
        this.impact,
        this.perfectTime === this.landTime,
        settings.low,
      )
    } else this.touchdown.clear()

    const pass = this.jumpRail && railJump(this.jumpRail, g.p)
    if (!pass || t - this.releaseTime > 2) this.jumpRail = undefined
    const shot = !moving
      ? undefined
      : g.link
        ? railShot(g.link.path, g.rail, g.mega)
        : this.runout
          ? railShot(this.runout.path, this.runout.path.at(-1)!.s + (t - this.transferTime) * 20, g.mega)
          : (pass ?? (falling ? railApproach(g.course.rails, g.p, g.v, g.mega, g.detach / HZ) : undefined))
    // A ground-level sidestep can still catch a rail halfway along with
    // no airborne approach. Give the arm time to leave the high overview.
    const request = (shot?.weight ?? 0) * (1 - T.MathUtils.smoothstep(Math.abs(this.yaw), 0.05, 0.9))
    const chase = this.resetCamera ? request : Math.min(request, this.chase + 5 * dt)
    const soaring = g.glide
      ? T.MathUtils.smoothstep(g.glide.u, 0, 0.12) * (1 - T.MathUtils.smoothstep(g.glide.u, 0.82, 1))
      : 0
    const tracking =
      moving &&
      !g.tunnel &&
      !pipe &&
      !g.ascending &&
      !g.boss.active &&
      !rail &&
      !below &&
      !g.glide &&
      !g.split
    this.line.update(g, dt, this.resetCamera, tracking, vote, support)
    const speedFov =
      moving && !g.boss.active
        ? g.tunnel
          ? (11 + g.tunnel.boost * 13) *
            T.MathUtils.smoothstep(g.tunnel.tube.end - g.p.z, 4, 20) *
            T.MathUtils.smoothstep(g.p.z - g.tunnel.tube.entry.z, 0, 10)
          : m.running * 4.8 +
            g.flow * 5.4 +
            g.warpPopBoost * 6.2 +
            chase * 25 +
            soaring * 12 +
            splitBoost * 9 +
            (pipe ? 9 + thrust * 10 + surge * 6 : 0) +
            m.takeoff * 1.5
        : 0
    const rush = Math.max(
      chase,
      g.tunnel ? 0.62 + 0.38 * g.tunnel.boost : 0,
      slide ? 0.47 * m.running : 0,
      g.flow * 0.55 + g.warpPopBoost * 0.65,
      T.MathUtils.smoothstep(travel, 13, 19),
      1 - T.MathUtils.smoothstep(t - this.boostTime, 0.17, 0.65),
    )
    // Let passing buildings stretch at speed. Keep slow steering, previews
    // and narrow screens sharp, and leave the reverse chase shot to its lens.
    const speedBlur =
      moving && !settings.low && !intro
        ? T.MathUtils.smoothstep(vz, 15, 24) * T.MathUtils.smoothstep(this.camera.aspect, 0.75, 1.35)
        : 0
    this.slipstream.update(
      t,
      moving && !settings.low && !g.boss.active ? rush : 0,
      this.bank,
      -p.z,
      g.chase.active || g.ascending ? 0 : speedBlur * speedBlur,
    )
    const nextFov =
      (g.boss.active ? Math.min(this.camera.aspect < 1 ? 76 : 69, this.baseFov) : this.baseFov) + speedFov
    // Clip the last overhead gantry when pulling back for a dome entrance.
    this.camera.near = g.boss.active ? (g.boss.charging && moving ? 1.5 : 7) : 0.08
    this.camera.fov += (nextFov - this.camera.fov) * ((this.resetCamera && !g.tunnel) || !moving ? 1 : mix(8))
    this.camera.updateProjectionMatrix()
    const motors = art?.motors
    const hideMotors = settings.reduced || settings.low || Math.cos(this.yaw) < 0.94
    if (g.ascending || g.boss.active || g.tunnel) motors?.(g, true, this.camera.position, p)
    if (g.tunnel) {
      tunnelCamera(this.camera, p, g.tunnel.tube, settings.reduced)
      // Carry the last deck shot through the flared inlet in the pilot's frame.
      this.handoff.apply(this.camera, p, (-p.z - this.inletZ) / 9)
      this.focus.copy(p)
      this.resetCamera = false
      this.draw(this.camera, speedBlur)
      return
    }
    if (pipe) {
      // Lead the next turn while keeping the walls and the lip in view.
      this.yaw = this.pitch = 0
      const next = Math.min(pipe.lip, distance + 10)
      const curve = pipe.flight ? 0 : (pipe.center(next) - pipe.center(distance)) / 10
      const climb = pipe.flight ? 0 : (pipe.floor(next, 0) - pipe.floor(distance, 0)) / 10
      const look = moving ? curve * 0.37 : 0
      const dive = pipe.flight ? T.MathUtils.smoothstep(-g.v.y, 0, 25) : 0
      const behind = pipe.flight ? p.x : pipe.center(Math.max(0, distance - 8))
      const tuck = pipe.flight ? 0 : thrust * (pipe.style === 'rhythm' ? 1.48 : 1)
      this.aim.set(
        T.MathUtils.lerp(p.x, behind, 0.6),
        p.y + 7.8 + dive * 3 - 2.4 * tuck,
        p.z + 10.6 - 2.48 * tuck,
      )
      const cam = this.camera.position.lerp(this.aim, this.resetCamera ? 1 : mix(14))
      // See over the previous roller as the wheels drop into a trough.
      // Test the sightline to the feet in road coordinates.
      if (pipe.style === 'rhythm' && !pipe.flight) {
        const arm = cam.z - p.z
        for (let back = 1; back <= Math.min(distance, arm); back++) {
          const road = pipe.floor(distance - back, pipe.offset)
          cam.y = Math.max(cam.y, p.y + ((road - p.y) * arm) / back + 1.4)
        }
      }
      // The chase arm can lag a steep dive by six metres. Close the gap
      // before touchdown so the deck camera doesn't cut forward in one frame.
      const flare = pipe.flight
        ? 1 - T.MathUtils.smoothstep((pipe.flight.start + pipe.flight.duration - g.tick) / HZ, 0, 0.3)
        : 0
      if (flare) {
        const lag = Math.max(0, -g.v.y) / 14
        cam.y = Math.min(cam.y, p.y + 8.7 + (2.1 + lag) * (1 - flare))
      }
      this.camera.rotation.order = 'YXZ'
      const weight = this.resetCamera ? 1 : mix(9)
      const heading = Math.atan2(cam.x - p.x, cam.z - p.z)
      const pitch = Math.atan2(p.y - cam.y, Math.hypot(cam.x - p.x, cam.z - p.z))
      this.camera.rotation.y =
        T.MathUtils.lerp(this.camera.rotation.y, heading * 0.86 - look * 0.42, weight) * (1 - flare)
      this.camera.rotation.x = T.MathUtils.clamp(
        T.MathUtils.lerp(
          T.MathUtils.lerp(this.camera.rotation.x, -0.44 + tuck * 0.14 + climb * 0.32 - dive * 0.33, weight),
          pitch + 0.17,
          flare,
        ),
        pitch - 0.04,
        pitch + 0.27,
      )
      this.camera.rotation.z = T.MathUtils.lerp(
        this.camera.rotation.z,
        moving ? slope * 0.135 - look * 0.24 : 0,
        weight,
      )
      // The halfpipe vaults the next switchback. Keep the same line of
      // gates in view through the fork and the dive onto the lower deck.
      this.handoff.apply(this.camera, p, releaseProgress)
      motors?.(g, hideMotors, this.camera.position, p)
      this.focus.copy(p)
      this.resetCamera = false
      this.draw(this.camera, speedBlur)
      return
    }
    if (g.ascending) {
      this.yaw = this.pitch = 0
      const { eye, aim } = liftShot(p, g.boss.center, g.liftAge, settings.reduced)
      this.camera.position.copy(eye)
      this.camera.lookAt(aim)
      this.handoff.apply(this.camera, p, g.liftAge / 30)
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
      (g.level === 'kepler' || g.level === 'turing' ? 0.52 : 1)
    const aim = this.aim
    aim.set(vx * 0.115, 0, -vz * 0.112)
    if (settings.reduced) aim.set(0, 0, 0)
    aim.add(p)
    const crossing = routeFrame(g.level, g.p.z, this.yaw)
    const follow =
      moving && !below
        ? (1 - start) *
          (1 - crossing) *
          (1 - this.room) *
          (1 - T.MathUtils.smoothstep(Math.abs(this.yaw), 0.02, 0.7))
        : 0
    const drive = this.line.drive * follow
    const air = this.line.air * follow
    const pan = this.line.pan * follow
    aim.x = T.MathUtils.lerp(aim.x, g.course.arena.x, crossing * 0.64)
    if (g.split) aim.x = (p.x + g.split.right) * 0.5
    if (g.hopper && start) aim.x += (this.tutorial ? 0.6 : 1.55) * start

    // Pull back over an ambush so the whole room fits in the shot.
    const room = g.course.syncs.find((s) => {
      const { armed, opened } = g.encounters.foes
      return (
        !s.destructible &&
        inRoom(s, g.p) &&
        armed.has(s.id) &&
        (!opened.has(s.id) || g.tick - opened.get(s.id)! < 30)
      )
    })
    // Track a charging captain past the crew. Keep the controls facing
    // down-course while bringing the space behind 07 into view.
    const captain = room?.captain && g.encounters.foes.list.find((f) => f.spec.captain && !f.dead)
    const behind = captain ? Math.max(0, g.p.z - captain.p.z) : 0
    if (captain) {
      aim.x += (captain.p.x - g.p.x) * 0.36
      aim.z += behind * 0.45
    }
    if (this.resetCamera) this.focus.copy(aim)
    else this.focus.lerp(aim, mix(settings.reduced ? 16 : 9))
    // Follow fast drops soon enough to keep the feet and the projected landing visible.
    this.focus.y = T.MathUtils.clamp(this.focus.y, p.y - 1.6 + 0.64 * air, p.y + 0.55)
    // Stay low enough to read the horizon at speed. Rise with the back
    // rows as the formation grows so the last thread and ledge stay in shot.
    const rows = T.MathUtils.smoothstep(g.lanes, 12, 32) * (1 - start)
    let arm = below ? 6.6 : 11.15 - start * 2.69 + rows * 0.48
    let lift = below ? 2.45 : 7.04 - start * 2.37 + rows * 0.59
    // Start near the crew at eye level, then open out before the spring.
    if (this.tutorial && !below && !settings.reduced) {
      const greeting =
        (1 - T.MathUtils.smoothstep(t, 0, 0.64)) * T.MathUtils.smoothstep(this.camera.aspect, 0.5, 1)
      arm -= 2.85 * greeting
      lift -= 2.25 * greeting
    }
    this.room += (Number(!!room) - this.room) * (this.resetCamera || settings.reduced ? 1 : mix(3))
    // Keep both guns on screen at the prism seal. In the grove a higher
    // angle separates the charging pair from the fence behind them.
    const prism = g.level === 'ada'
    const extraLift = prism ? 4.5 : g.level === 'volta' ? 2.4 : 0
    arm += this.room * ((prism ? 7 : 4.4) + 4 * (1 - T.MathUtils.smoothstep(this.camera.aspect, 0.45, 0.95)))
    lift += this.room * (2.6 + extraLift)
    if (captain) {
      arm += behind * 0.48
      lift += 2.4 + behind * 0.58
    }
    let offset = below
      ? -0.18
      : ((g.level === 'kepler' || g.level === 'turing') && !moving
          ? -0.56
          : g.level === 'pascal'
            ? -0.4
            : -0.343 - rows * 0.048) *
          (1 - start) -
        0.172 * start
    if (g.split) {
      // Rise over the crest so the final pair stays above both packs on the dive.
      const { gates, to } = g.split.route
      const climb = 1 - T.MathUtils.smoothstep(g.p.z, gates[0].z - 6, gates[0].z)
      const dive =
        T.MathUtils.smoothstep(g.p.z, gates[0].z, gates[1].z + 3) *
        (1 - T.MathUtils.smoothstep(g.p.z, gates[2].z, to.z))
      const narrow = 1 - T.MathUtils.smoothstep(this.camera.aspect, 0.36, 0.62)
      arm += g.split.spread * (3 + narrow * 5) + climb * 2.5 - dive * 3
      lift += g.split.spread * 2.7 + dive * 4
      offset += 0.1 * (1 - g.split.spread) - dive * 0.32
    }
    arm -= 0.5 * air + 1.05 * drive
    lift += 3.45 * air - 1.03 * drive
    // Look down the route on a fast straight. Restore the elevated
    // placement view as soon as the crew leaves the deck or enters combat.
    const vista = drive * (1 - air) * (1 - this.room) * T.MathUtils.smoothstep(this.camera.aspect, 0.88, 1.48)
    lift -= vista * 1.12
    offset += vista * 0.084
    // Let 07 rise in the frame but keep the projected landing above the
    // chassis on descent. Pitch with the boom, never with steering input.
    offset -= 0.075 * start
    offset -= this.room * (prism ? 0.31 : g.level === 'volta' ? 0.17 : 0)
    if (captain) offset -= this.room * (0.13 + 0.24 * T.MathUtils.smoothstep(behind, 0, 9))
    offset += 0.02 * drive - 0.206 * air - 0.5 * this.line.grade * follow
    if (g.hopper && !below && (falling || g.ground === vent.id)) {
      // Shorten the boom over the far lip of the turntable. Hold that
      // sightline through the bottom of the dive and unwind on ascent.
      const { smoothstep } = T.MathUtils
      const dive =
        smoothstep(g.p.z, 21, 26) *
        (1 - smoothstep(g.p.z, 30, 34)) *
        (1 - smoothstep(Math.abs(p.x - vent.x), 2.8, 6)) *
        (1 - smoothstep(p.y + Math.min(g.v.y, 0) * 0.13, -2, 8))
      arm -= 4.7 * dive
      lift += 3.2 * dive
      offset -= 0.52 * dive
    }
    // Reveal the dome's iris before handing the shot to the arena camera.
    if (!g.boss.clear) {
      const distance = g.boss.center.z - g.p.z
      offset +=
        0.13 *
        T.MathUtils.smoothstep(44 - distance, 0, 14) *
        T.MathUtils.smoothstep(distance, 5, 25) *
        Math.max(0, Math.cos(this.yaw))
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
    // Let the chase arm carry through contact. The lens levels out with
    // the chassis, keeping the next lip above the pack on the way out.
    if (moving && !below && this.landTime !== this.transferTime) {
      const dip = landing.follow * (1 - start) * (1 - crossing) * (1 - this.room)
      arm -= 1.42 * dip
      lift -= 1.63 * dip
      offset += 0.048 * dip
    }
    // Clear the skyline while the crossing is in view. Ease the boom down
    // and pitch up together so 07 keeps the same space below the landing.
    const cityTime = passTime(g, settings.reduced)
    if (cityTime !== undefined && !below && hasPass(g.level) && passages[g.level].lower) {
      const weight =
        T.MathUtils.smoothstep(cityTime, 0, 0.3) *
        (1 - T.MathUtils.smoothstep(cityTime, 0.65, 1)) *
        (1 - this.room)
      const lower = weight * passages[g.level].lower
      lift -= lower
      offset += lower * 0.072 + weight * 0.056
    }
    const frame =
      below || g.glide || g.ride || g.split || rail
        ? undefined
        : roofFrame(g, this.resetCamera ? undefined : this.camera.position.y)
    const roof = frame?.clearance ?? Infinity
    const covered = 1 - T.MathUtils.smoothstep(roof, 7, 15)
    if (covered) {
      // Keep the horizontal field broad enough for the outside lanes in
      // portrait. Reduce pitch with the arm to keep the exit in view.
      const narrow = 1 - T.MathUtils.smoothstep(this.camera.aspect, 0.55, 1.15)
      arm = T.MathUtils.lerp(arm, 9.2 + 2.4 * narrow + this.room * 3, covered)
      lift = Math.min(lift, Math.max(1.55, roof - 2.2))
      offset = T.MathUtils.lerp(offset, -Math.atan2(lift, arm) + 0.08, covered)
    }
    // Pan toward the mint rail entrance as the tutorial reaches the
    // turntable, including when a fall restores the central checkpoint.
    this.railLook +=
      ((this.tutorial?.stage === 'turn' ? 0.32 : 0) - this.railLook) *
      (this.resetCamera || settings.reduced ? 1 : mix(6))
    const pos = this.focus
      .clone()
      .add(new T.Vector3(-Math.sin(this.yaw) * arm, lift, Math.cos(this.yaw) * arm))
    // A three-quarter start separates the first rings from each
    // other and from 07. Recenter before the first steering decision.
    const reveal = g.hopper || settings.reduced ? 0 : start * Math.max(0, 1 - Math.abs(this.yaw) * 2)
    pos.x += reveal * 1.35 - pan * 0.4
    if (shot) {
      shot.offset.y -= 0.83 * transfer
      pos.lerp(shot.offset.add(p), chase)
    }
    if (below) pos.y = Math.min(-1.05, pos.y)
    const releasing = releaseProgress < 1
    const lastHeight = this.camera.position.y
    if (
      this.resetCamera ||
      releasing ||
      this.camera.position.lengthSq() === 0 ||
      pos.distanceTo(this.camera.position) > 20
    )
      this.camera.position.copy(pos)
    else this.camera.position.lerp(pos, T.MathUtils.lerp(mix(below ? 22 : 14), mix(50), chase))
    // Glide through the spring on the way to the bypass. Trim the foreground
    // during the descent so the spring can't eclipse the falling formation.
    if (below) {
      this.camera.near = Math.max(
        0.08,
        (this.camera.position.distanceTo(p) - 2.4) * (1 - T.MathUtils.smoothstep(g.p.z, 7, 10)),
      )
      this.camera.updateProjectionMatrix()
    } else this.camera.position.y = Math.min(this.camera.position.y, p.y + lift + 1.15)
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
    // Stay above the rim through the entire fall, even after 07
    // emerges on the far side. The depth test clears the window.
    const blocked =
      overhead &&
      ((behindRim && !support) ||
        fallClearance(p, this.camera.position, ray.direction.negate(), overhead, g.lanes))
    if (blocked || pass) {
      this.fallWindow.visible = true
      this.fallWindow.position.copy(this.locator.position)
      cutaway.size.value = this.hero.scale.x
      cutaway.falling.value = !!blocked && !pass
    }
    if (!this.resetCamera && !releasing && !shot && !below && !g.ride && !g.glide && !g.split) {
      const descent = blocked ? 3 : 26
      this.camera.position.y = Math.max(this.camera.position.y, lastHeight - dt * descent)
    }
    if (frame) this.camera.position.y = Math.max(this.camera.position.y, frame.rim)
    if (covered) {
      this.camera.position.y = Math.min(this.camera.position.y, p.y + Math.max(1.55, roof - 1.9))
      // If the lens is still crossing an edge, use the same depth-only
      // reveal as a fall, without the red missed-platform indicator.
      this.fallWindow.visible = true
      this.fallWindow.position.copy(this.locator.position)
      cutaway.size.value = this.hero.scale.x
      cutaway.falling.value = false
    }
    this.camera.rotation.order = 'YXZ'
    const snap = this.resetCamera || !moving || releasing
    this.chase += (chase - this.chase) * (snap || chase > this.chase ? 1 : mix(24))
    this.bank +=
      ((shot?.turn ?? 0) * chase +
        (moving && slide?.bank ? slope * 0.66 : 0) +
        (moving ? (g.glide?.bank ?? 0) * soaring * 0.14 : 0) -
        this.bank) *
      (snap ? 1 : mix(13))
    const toHero = p.clone().sub(this.camera.position)
    const angle = Math.atan2(toHero.y, Math.hypot(toHero.x, toHero.z))
    const heading = Math.atan2(toHero.x, -toHero.z) + 0.14 * this.bank
    this.camera.rotation.y = -T.MathUtils.lerp(
      this.yaw - this.railLook - reveal * 0.12 + 0.045 * pan,
      heading,
      this.chase,
    )
    this.camera.rotation.z = this.bank * 0.149
    // Reserve room below 07 for the crew and the active lesson.
    const target =
      this.tutorial && !below
        ? angle + T.MathUtils.lerp(0.19, 0.135, air)
        : T.MathUtils.lerp(offset + 0.055, angle + 0.28, this.chase) + this.pitch
    this.camera.rotation.x +=
      (target - this.camera.rotation.x) * (this.resetCamera || releasing ? 1 : mix(12 + this.chase * 10))
    this.resetCamera = false
    this.camera.rotation.x = T.MathUtils.clamp(
      this.camera.rotation.x,
      angle - 0.12,
      angle + (below ? 0.15 : 0.345 - 0.071 * air - 0.041 * T.MathUtils.smoothstep(-g.v.y, 13, 23)),
    )
    this.handoff.apply(this.camera, p, releaseProgress)
    motors?.(g, hideMotors, this.camera.position, p)
    // Tactile micro-camera shake on Warp Pops, stomps, and hits.
    const shakeAge = t - this.shakeTime
    const steady = this.camera.position.clone()
    if (moving && shakeAge >= 0 && shakeAge < 0.22 && this.shakePower > 0) {
      const decay = (1 - shakeAge / 0.22) ** 2 * this.shakePower
      this.camera.position.x += Math.sin(clock * 73) * decay
      this.camera.position.y += Math.cos(clock * 91) * decay * 0.75
    }
    const lens =
      intro?.cameraFor(this.camera) ?? this.wallCamera.frame(g, p, this.camera, settings.reduced, dt)
    const launch = intro instanceof Launch ? intro : undefined
    if (launch) this.launchView ??= new LaunchView(this.scene)
    this.launchView?.update(this, launch, lens)
    this.cullStage = art?.cull
    this.draw(lens, intro || settings.low ? 0 : lens ? this.wallCamera.blur : speedBlur)
    this.camera.position.copy(steady)
  }
  private party?: ReturnType<typeof reunion>
  dance(seconds: number) {
    this.actors.pupil.emote(0, 1, 0, 0)
    this.party ??= reunion(this.hull, this.actors.pupil, this.mirage.getObjectByName('Thread') as T.Mesh)
    const { scene, camera } = this.party(this.camera.aspect, seconds, this.scene.environment)
    this.bloom.post.uniforms.speedBlur.value = 0
    this.bloom.draw(this.renderer, scene, camera)
  }
  finish(g: Game, elapsed: number, dt: number) {
    const { lerp, smoothstep } = T.MathUtils
    const grid = this.hardware.get(g.level)!.grid
    grid.illuminate(elapsed)
    const { x, y } = grid.rack.position
    const z = -g.course.finish
    if (this.finishPose?.game !== g) {
      // Each rank fans out in left-to-right order, even when crossing in
      // Gather. Crossing paths at the centre would hide the front pilots.
      const crew = Array.from({ length: g.lanes - 1 }, (_, i) =>
        new T.Vector3().fromArray(this.lanes.instanceMatrix.array, 16 * i + 12),
      )
      for (let start = 0; start < crew.length;) {
        const size = start ? 8 : 7
        const row = crew.slice(start, start + size).sort((a, b) => a.x - b.x)
        crew.splice(start, size, ...row)
        start += size
      }
      this.finishPose = {
        game: g,
        pilot: this.hero.position.clone(),
        escorts: [this.actors.pupil, this.actors.extra]
          .filter((pilot) => pilot.visible)
          .map((pilot) => ({
            pilot,
            start: pilot.position.clone(),
            yaw: pilot.rotation.y,
            scale: pilot.scale.x,
          })),
        crew,
        thread: new T.Object3D(),
      }
      this.exhaust.clear()
      this.touchdown.clear()
      this.slipstream.mesh.visible = false
      this.pop.root.visible = this.actors.echoes.visible = false
      this.lanes.count = this.wardrobe.hats.count = g.lanes - 1
      this.ghost.visible = this.laneShadows.visible = false
      this.glow.color.setHex(amber)
      const tint = new T.Color(0xffedcd)
      for (let i = 0; i < crew.length; i++) this.lanes.setColorAt(i, tint)
      this.lanes.instanceColor!.needsUpdate = true
    }
    const { pilot, crew, escorts, thread } = this.finishPose
    const u = smoothstep(elapsed, 0, 0.53)
    const cheer = Math.sin(Math.PI * smoothstep(elapsed, 0.39, 1.15))
    const turn = (yaw: number, to: number) => yaw + Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)) * u
    this.hero.position.set(
      lerp(pilot.x, x + (escorts.length === 1 ? 0.88 : 0), u),
      lerp(pilot.y, y + 0.13, u) + 0.61 * cheer,
      lerp(pilot.z, z + 1.02, u),
    )
    this.hero.scale.setScalar(1 + 0.29 * u)
    this.hero.rotation.y = turn(this.face, Math.PI - (escorts.length === 1 ? 0.22 : 0))
    this.hull.rotation.set(0.13 * cheer, 0, -0.21 * cheer)
    this.antenna.rotation.x = 0.42 * (1 - u) - cheer * 0.31
    this.smile.visible = elapsed >= 0.57
    if (this.eye) {
      this.eye.visible = !this.smile.visible
      this.eye.scale.y = 1 - 0.88 * smoothstep(elapsed, 0.5, 0.57)
    }
    this.shadow.position.x = this.hero.position.x
    this.shadow.position.z = this.hero.position.z
    this.glow.position.copy(this.hero.position).y += 0.19
    escorts.forEach(({ pilot, start, yaw, scale }, i) => {
      const side = i ? 1 : -1
      const hop = Math.sin(Math.PI * smoothstep(elapsed, 0.31 + i * 0.14, 1.04 + i * 0.14))
      pilot.position.set(
        lerp(start.x, x + side * (escorts.length === 1 ? 1.03 : 1.94), u),
        lerp(start.y, y + 0.24, u) + hop * 0.56,
        lerp(start.z, z + 0.49, u),
      )
      pilot.rotation.set(-0.15 * u, turn(yaw, -side * 0.23), -0.24 * side * hop)
      pilot.scale.setScalar(lerp(scale, 1.08, u))
      pilot.emote(0, u, 0, 0)
    })
    const spread = smoothstep(elapsed, 0, 0.47)
    for (let i = 0; i < crew.length; i++) {
      const { position, delay } = grid.seats[i + 1]
      const age = elapsed - delay
      const fly = smoothstep(age, 0, 0.51)
      const arc = Math.sin(fly * Math.PI)
      const dock = Math.sin(Math.PI * smoothstep(age, 0.445, 0.67))
      thread.position.copy(crew[i]).lerp(position, fly)
      thread.position.x = lerp(crew[i].x, position.x, spread)
      thread.position.y += arc * 1.18
      thread.position.z -= dock * 0.08
      thread.rotation.set(
        arc * 0.36,
        Math.PI + this.face * (1 - fly) - (position.x - x) * 0.041 * fly,
        arc * 0.34 * Math.sign(position.x - x),
      )
      thread.scale.setScalar(lerp(0.54, 0.835, fly) - dock * 0.075)
      thread.updateMatrix()
      this.lanes.setMatrixAt(i, thread.matrix)
      this.lanes.drive.setX(i, arc * 0.87)
      this.lanes.expression.setXYZW(i, 0, 1, smoothstep(age, 0.37, 0.57), arc * Math.cos(i))
    }
    this.lanes.instanceMatrix.needsUpdate =
      this.lanes.drive.needsUpdate =
      this.lanes.expression.needsUpdate =
        true
    const mix = 1 - Math.exp(-dt * 9)
    const arm = Math.max(9.25, 7.98 / (0.92 * this.camera.aspect) - 4.15)
    this.camera.position.lerp(this.aim.set(x, y + 3.25, z + arm), mix)
    this.camera.rotation.x += (0.048 - this.camera.rotation.x) * mix
    this.camera.rotation.y += (-this.camera.rotation.y % (Math.PI * 2)) * mix
    this.camera.rotation.z *= 1 - mix
    this.camera.fov = lerp(
      this.camera.fov,
      Math.min(86, (2 * Math.atan(Math.max(0.456, 0.6 / this.camera.aspect)) * 180) / Math.PI),
      mix,
    )
    this.camera.updateProjectionMatrix()
    this.draw()
  }
  draw(camera = this.camera, speedBlur = 0) {
    if (this.plunge?.active) return this.plunge.draw(this)
    this.bloom.post.uniforms.speedBlur.value = speedBlur
    this.bloom.post.uniforms.practiceFocus.value = this.tutorial
      ? camera.position.distanceTo(this.hero.position) + 6
      : 0
    // The default scene update also walks every cached course and hidden
    // actor. Update visible branches parent-first, including newly shown ones.
    this.threats.frameWall(camera)
    this.firehawk?.frame(camera)
    camera.updateMatrixWorld()
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.projection)
    this.cullStage?.(this.frustum)
    this.rings.update(this.frustum, this.ringTime)
    this.scene.traverseVisible((object) => {
      // Skinned meshes refresh their inverse bind transform in updateMatrixWorld.
      if (object instanceof T.SkinnedMesh) object.updateMatrixWorld(true)
      else object.updateWorldMatrix(false, false, true)
    })
    if (!this.low) updateDeckLights(this.hero, this.coins, this.actors, this.threats)
    this.bloom.draw(this.renderer, this.scene, camera)
  }
}
