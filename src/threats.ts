import { captainCrown } from './captain-view.ts'
import { beamWall } from './beam-wall.ts'
import { linkMaterial } from './energy.ts'
import * as T from 'three'
import { CityEnemies, moving, sculpt, shell } from './enemy-models.ts'
import type { Level } from './levels.ts'
import { deckMachines } from './deck-machines.ts'
import { arenaFloor } from './arena-floor.ts'
import { add, amber, box, black, bright, halo, hoop, mint, steel, world } from './geometry.ts'
import { lightSurfaces } from './lighting.ts'
import { leakPose, pairedPose, ramPose, shieldPose } from './threat-motion.ts'
import { cageDepth, windup, type Foe, type FoeKind } from './foes.ts'
import { coreRadius, cores, openTicks } from './panic.ts'
import { fanRelay } from './fan-relay.ts'
import { turboFan } from './lock-models.ts'
import { HZ } from './course.ts'
import type { Game } from './sim.ts'
import { memoryWall, driveWall, scanRails } from './memory-wall.ts'
import { WallBolts } from './wall-bolts.ts'
import { CacheMisses } from './cache-misses.ts'
import { Gun, Scoreboards } from './scoreboard.ts'
import { Knockouts } from './knockout.ts'
import { aimMaterial, updateSignals, PacketWakes } from './threat-signals.ts'

// Only loose packets still use the common arena asset.
// Every moving enemy joint is filled from the city atlas when dressed.
const joints = {
  interrupt: ['body', 'wheels', 'ram'],
  divergence: ['body', 'coil'],
  conflict: ['body', 'shieldL', 'shieldR'],
  leak: ['base', 'dome'],
}
type Model = {
  root: T.Group
  parts: Map<string, T.Object3D>
  body: T.Group
  gun?: Gun
  airborne: boolean
  joints: { part: T.Object3D; rest: T.Matrix4 }[]
}
const pools = {
  interrupt: 5,
  scoreboard: 4,
  divergence: 4,
  leak: 8,
  conflict: 3,
}
const glow: Record<FoeKind, number> = {
  interrupt: 0xff4a28,
  scoreboard: 0xffd23c,
  divergence: 0x62efff,
  leak: 0x5dff62,
  conflict: 0xc27bff,
  miss: 0xff62b4,
}
const ease = T.MathUtils.smoothstep
const twins = [-1, 1]
const solo = [0]

export class Threats {
  root = new T.Group()
  private crown = captainCrown(this.root)
  private cities!: CityEnemies
  private level?: Level
  private models = new Map<string, T.Group>()
  private pool = new Map<FoeKind, Model[]>()
  private wakes = new PacketWakes()
  private misses!: CacheMisses
  private guns!: Scoreboards
  private packets: T.Group[] = []

  // Only live, ground-based enemies cast contact shadows. Both halves of a
  // Divergence pair have independent world transforms in the pool.
  deckEmitters(emit: (obj: T.Group, color: number) => void) {
    for (const [kind, models] of this.pool) {
      for (const model of models) if (model.root.visible && !model.airborne) emit(model.root, glow[kind])
    }
  }
  private tethers: T.Mesh[] = []
  private cores: {
    root: T.Group
    fan: ReturnType<typeof turboFan>
    ring: T.Mesh
    light: T.MeshBasicMaterial
  }[] = []
  private wall!: Model
  private jaws: T.Object3D[] = []
  private scanners = add(this.root, new T.Group())
  private rails = scanRails(this.scanners)
  private bolts = new WallBolts(this.root)
  private bulkhead = add(this.root, new T.Group())
  private shatter = beamWall(this.bulkhead)
  private gates: ReturnType<Threats['gate']>[] = []
  private decks = new Map<string, { root: T.Group; update: ReturnType<typeof deckMachines> }>()
  private arena = new T.Group()
  private floor = arenaFloor(this.arena)
  private phaseLight = bright(mint)
  private phaseRings = [0, 1, 2].map(() => hoop(this.arena, this.phaseLight, 1, 0.022))
  private relay = fanRelay(this.arena)
  private aims: T.Mesh[] = []
  private knockouts = new Knockouts()
  private struck: Foe[] = []
  private field = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, open: { value: 0 } },
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    vertexShader: `varying vec2 at; void main(){ at = uv*vec2(22.,5.); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      varying vec2 at; uniform float clock, open;
      void main(){
        vec2 q = abs(fract(at*vec2(.8,.8)+vec2(0.,clock*.25))-.5);
        float net = smoothstep(.43,.48,max(q.x,q.y));
        float bar = smoothstep(.93,1.,sin(at.y*2.2-clock*4.));
        float fade = 1.-smoothstep(2.5,5.,at.y);
        float cut = step(open*12.,abs(at.x-11.));
        gl_FragColor = vec4(mix(vec3(1.,.25,.4),vec3(1.,.75,.3),bar)*1.3,(.07+.5*net+.4*bar)*fade*cut);
        #include <colorspace_fragment>
      }`,
  })
  constructor(scene: T.Scene) {
    scene.add(this.root)
    this.root.add(this.arena, this.knockouts.mesh, this.wakes.mesh)
  }

  load(asset: T.Group, cities: CityEnemies) {
    this.cities = cities
    this.models.set('packet', sculpt(asset.getObjectByName('packet')!))
    for (const [name, nodes] of Object.entries(joints)) {
      const rig = new T.Group()
      for (const node of nodes) {
        const part = add(rig, new T.Group())
        part.name = name + '_' + node
        add(part, new T.Mesh(undefined, shell))
      }
      this.models.set(name, rig)
    }
    const flights: T.BufferGeometry[] = []
    const guns: T.BufferGeometry[] = []
    const wings = cities.variants(flights, 'miss', ['body', 'wing'])
    const barrels = cities.variants(guns, 'scoreboard', [
      'mount',
      'leg',
      'boot',
      'hull',
      'barrel',
      'optic',
      'lamp',
      'lit',
    ])
    this.misses = new CacheMisses(this.root, flights, shell, wings)
    this.guns = new Scoreboards(this.root, guns, shell, pools.scoreboard, barrels)
    for (const kind of Object.keys(pools) as (keyof typeof pools)[]) {
      const size = kind === 'divergence' ? pools[kind] * 2 : pools[kind]
      this.pool.set(
        kind,
        Array.from({ length: size }, () => {
          const model = this.make(kind)
          halo(model.body, glow[kind], 3.6, 0.12, 0, 0.8)
          return model
        }),
      )
    }
    for (let i = 0; i < 8; i++) {
      const g = this.make('packet').root
      halo(g, 0xffb13b, 2.6, 0.7)
      this.packets.push(g)
    }
    const tether = linkMaterial('tether')
    for (let i = 0; i < pools.divergence; i++) {
      const g = new T.Mesh(new T.PlaneGeometry(1, 0.98), tether)
      this.root.add(g)
      this.tethers.push(g)
    }
    // A charge paints its lane before it goes.
    const lane = aimMaterial()
    const strip = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5)
    for (let i = 0; i < 4; i++) {
      const aim = new T.Mesh(strip, lane)
      this.root.add(aim)
      this.aims.push(aim)
    }
    this.cores = cores.map(({ x, z }) => {
      const root = add(this.arena, new T.Group(), x, 0, -z)
      const fan = turboFan(root)
      fan.root.scale.setScalar(0.89)
      const light = bright(mint)
      const ring = hoop(root, light, coreRadius + 0.7, 0.1, 0.12)
      return { root, fan, ring, light }
    })
    this.models.set('wall', sculpt(memoryWall()))
    this.wall = this.make('wall')
    // Two feed rollers protrude past the chase camera. They reuse the
    // lower jaw mesh and close along the sides, leaving the road readable.
    this.jaws = [-1, 1].map((side) => {
      const jaw = this.wall.parts.get('wall_jaw')!.clone()
      this.scanners.add(jaw)
      jaw.rotation.y = (side * Math.PI) / 2
      return jaw
    })
    this.scanners.visible = false
    lightSurfaces(this.root, true)
  }

  private make(name: string): Model {
    const gun = name === 'scoreboard' ? new Gun() : undefined
    const body = gun?.body ?? this.models.get(name)!.clone()
    body.position.set(0, 0, 0)
    const root = add(this.root, new T.Group())
    root.add(body)
    root.visible = false
    const parts = new Map<string, T.Object3D>()
    body.traverse((o) => {
      if (o.name) parts.set(o.name, o)
      if (/head$|petal\d$/.test(o.name)) o.rotation.reorder('YXZ')
    })
    const joints = body.children
      .filter((part) => moving.test(part.name))
      .map((part) => {
        part.updateMatrix()
        return { part, rest: part.matrix.clone() }
      })
    return { root, parts, body, gun, joints, airborne: false }
  }

  private dress(level: Level) {
    this.level = level
    for (const [kind, models] of this.pool) {
      if (kind === 'scoreboard') continue
      for (const model of models) {
        for (const { part, rest } of model.joints) {
          const source = this.cities.get(level, part.name)
          part.visible = !!source
          if (!source) continue
          const mesh = part.children[0] as T.Mesh
          mesh.geometry = (source.children[0] as T.Mesh).geometry
          part.position.copy(source.position)
          part.quaternion.copy(source.quaternion)
          part.scale.copy(source.scale)
          part.updateMatrix()
          rest.copy(part.matrix)
        }
      }
    }
  }

  private pose(g: Game, f: Foe, model: Model, t: number, reduced: boolean) {
    const { root, parts, body } = model
    if (model.airborne) {
      root.rotation.set(0, 0, 0, 'YXZ')
      for (const { part, rest } of model.joints) rest.decompose(part.position, part.quaternion, part.scale)
    }
    model.airborne = f.dead
    root.visible = true
    root.position.copy(world(f.p))
    if (g.boss.lift) root.position.y += g.boss.elevation(f.p.x - g.boss.center.x, f.p.z - g.boss.center.z)
    root.rotation.y = Math.atan2(f.dir.x, -f.dir.z)
    const age = (f.dead ? f.burstAt : g.tick) - f.since
    // Only fresh summons rise out of the floor. A sentry already on the
    // course must stay full size when its AI wakes up.
    const born =
      reduced || g.course.foes.includes(f.spec) ? 1 : f.seen < 0 ? 0 : ease(g.tick - f.seen, -1, 26)
    const size = f.size * born
    body.scale.x = 1
    body.rotation.set(0, 0, 0)
    body.position.set(0, 0, 0)
    switch (f.kind) {
      case 'interrupt':
        ramPose(
          g.level,
          f,
          age,
          t,
          body,
          parts.get('interrupt_wheels')!,
          parts.get('interrupt_ram')!,
          reduced,
        )
        break
      case 'scoreboard':
        root.rotation.y = 0
        model.gun!.pose(g, f, reduced)
        break
      case 'leak':
        leakPose(g.level, f, parts.get('leak_dome')!, parts.get('leak_base')!, t, reduced)
        break
      case 'conflict':
        shieldPose(
          g.level,
          f,
          age,
          t,
          body,
          parts.get('conflict_shieldL')!,
          parts.get('conflict_shieldR')!,
          reduced,
        )
        break
    }
    root.scale.setScalar(size)
    if (f.spec.captain && !f.dead) {
      // Keep the stomp surface in reach even on the tall foundry rigs.
      const height = f.kind === 'conflict' ? 2.2 : f.kind === 'scoreboard' ? 2 : 1.5
      root.scale.y = Math.min(size, f.height / height)
      if (f.kind === 'leak' && f.state === 'charge' && !reduced) {
        body.rotation.x = age * 0.11
        body.position.y = 0.8 * (1 - Math.cos(body.rotation.x))
        body.position.z = -0.8 * Math.sin(body.rotation.x)
      }
      if (!reduced && f.seen >= 0 && g.tick - f.seen < 48) {
        const rise = Math.sin((Math.PI * (g.tick - f.seen)) / 48)
        root.position.y += rise * 0.75
        root.scale.x *= 1 + rise * 0.12
      }
    }
    if (!f.dead && (f.state === 'open' || f.state === 'stun')) {
      // The first hit can open the armour without destroying the enemy.
      if (!reduced) {
        const press = 0.46 * (1 - ease(age, 3, 13)) - 0.17 * ease(age, 3, 13) * (1 - ease(age, 13, 27))
        root.scale.x *= 1 + press * 0.52
        root.scale.y *= 1 - press
        root.scale.z *= 1 + press * 0.31
      }
      this.knockouts.dazed(g.level, f, parts)
    }
  }

  update(g: Game, t: number, reduced: boolean, air: T.Color, low = false, pilotZ = g.p.z) {
    if (!this.wall) return
    if (this.level !== g.level) this.dress(g.level)
    updateSignals(t, reduced)
    const used = new Map<FoeKind, number>()
    const take = (kind: FoeKind) => {
      const n = used.get(kind) ?? 0
      used.set(kind, n + 1)
      return this.pool.get(kind)![n]
    }
    let tethers = 0,
      aims = 0
    const { list, packets } = g.encounters.foes
    const captain = list.find(
      (f) => f.spec.captain && Math.abs(f.p.z - g.p.z) < 70 && (!f.dead || g.tick - f.burstAt < 50),
    )
    this.crown(captain, g.tick, reduced)
    this.wakes.update(packets, reduced, g.tick)
    this.misses.begin()
    this.guns.begin(g.level)
    this.knockouts.begin()
    this.struck.length = 0
    for (const f of list) {
      const ahead = f.p.z - g.p.z
      if (ahead > 95 || ahead < -24) continue
      // Riptide himself is the stampede collider's rig and warning.
      if (g.level === 'maxwell' && g.boss.active && g.boss.panic?.foes.includes(f)) continue
      if (f.kind === 'miss') {
        this.misses.draw(g, f, reduced, low)
        continue
      }
      if (f.dead) {
        if (f.strike && g.tick - f.burstAt < HZ * (reduced ? 0.21 : low || g.boss.active ? 0.49 : 0.72))
          this.struck.push(f)
        continue
      }
      if (f.kind === 'divergence') {
        const w = f.gap(g.tick)
        const tether = this.tethers[tethers]
        if (!tether) continue
        for (const side of twins) {
          const model = take('divergence')!
          this.pose(g, f, model, t, reduced)
          model.root.position.x += side * w
          if (g.level === 'turing' || g.level === 'blackwell' || g.level === 'hopper')
            model.body.scale.x = side
          pairedPose(
            g.level,
            side,
            model.parts.get('divergence_body')!,
            model.parts.get('divergence_coil')!,
            t,
            f,
            reduced,
          )
          if (side > 0) {
            // Keep the beam attached during a summon and on a raised floor.
            const size = model.root.scale.y
            tether.position.copy(model.root.position)
            tether.position.x = f.p.x
            tether.position.y += 0.55 * size
            tether.scale.set(2 * w, ease(size, 0.25, 0.9), 1)
          }
        }
        tethers++
        continue
      }
      const model = take(f.kind)
      if (model) {
        this.pose(g, f, model, t, reduced)
        if (model.gun) {
          // Fold a pursuing turret down as it crosses the sightline.
          if (f.spec.wave && !f.spec.captain && ahead < 0 && !g.boss.active) {
            const cover =
              ease(-ahead, 0, 1.3) * (1 - ease(-ahead, 6, 10)) * (1 - ease(Math.abs(f.p.x - g.p.x), 1, 3))
            model.root.scale.multiplyScalar(1 - 0.8 * cover)
          }
          this.guns.draw(model.gun, reduced, low)
        }
      }
      if (
        (f.kind === 'interrupt' || f.kind === 'conflict' || f.spec.captain) &&
        f.state === 'windup' &&
        aims < this.aims.length
      ) {
        const aim = this.aims[aims++]
        const bash = f.kind === 'conflict'
        const u = Math.min(1, (g.tick - f.since) / (bash ? 78 : windup))
        aim.position.copy(world(f.p))
        aim.position.y += 0.09 + g.boss.lift
        aim.rotation.y = Math.atan2(f.dir.x, -f.dir.z)
        aim.scale.set(1.9 * f.size, 1, (bash ? 4.6 : 22) * ease(u, 0, 0.8))
      }
    }
    this.misses.finish()
    // Active threats get first pick. Use only idle rigs for the follow-through.
    let budget = low ? 2 : 4
    for (const f of this.struck) {
      const pair = f.kind === 'divergence'
      const sides = pair ? twins : solo
      if (sides.length > budget || (used.get(f.kind) ?? 0) + sides.length > this.pool.get(f.kind)!.length)
        continue
      budget -= sides.length
      for (const side of sides) {
        const model = take(f.kind)!
        this.pose(g, f, model, f.burstAt / HZ, reduced)
        if (pair) {
          model.root.position.x += side * f.gap(f.burstAt)
          pairedPose(
            g.level,
            side,
            model.parts.get('divergence_body')!,
            model.parts.get('divergence_coil')!,
            f.burstAt / HZ,
            f,
            reduced,
          )
          if (g.level === 'turing' || g.level === 'blackwell' || g.level === 'hopper')
            model.body.scale.x = side
        }
        this.knockouts.draw(g, f, model.root, model.parts, glow[f.kind], side, reduced, low)
        if (model.gun && model.root.visible) this.guns.draw(model.gun, reduced, low)
      }
    }
    this.guns.finish()
    this.knockouts.finish()
    for (const [kind, models] of this.pool)
      models.forEach((model, i) => i >= (used.get(kind) ?? 0) && (model.root.visible = false))
    this.tethers.forEach((q, i) => (q.visible = i < tethers))
    this.aims.forEach((q, i) => (q.visible = i < aims))
    this.packets.forEach((q, i) => {
      const p = packets[i]
      q.visible = !!p
      if (!p) return
      q.position.copy(world(p.p))
      q.rotation.set(t * 5, t * 7, 0)
      q.scale.setScalar(p.returned ? 0.9 : 1.15)
    })

    const { syncs, mechs } = g.course
    this.bulkhead.visible = false
    while (this.gates.length < syncs.length) this.gates.push(this.gate())
    this.gates.forEach((gate, i) => {
      const s = syncs[i]
      if (s?.destructible) {
        gate.root.visible = false
        const dz = s.z - g.p.z
        if (dz < -18 || dz > 130) return
        this.bulkhead.visible = true
        this.bulkhead.position.copy(world(s))
        const opened = g.encounters.foes.opened.get(s.id)
        this.shatter(s.width, g.course.color, opened === undefined ? -1 : g.tick - opened, reduced)
        return
      }
      gate.root.visible = !!s && Math.abs(s.z - g.p.z) < 90
      if (!gate.root.visible) return
      const opened = g.encounters.foes.opened.get(s.id)
      const u = opened === undefined ? 0 : reduced ? 1 : ease(g.tick - opened, 0, 40)
      gate.root.position.copy(world(s))
      gate.root.scale.set(s.width / 22, (s.height ?? 6) / 5, (s.depth ?? cageDepth) / cageDepth)
      gate.field.visible = u < 1
      gate.cage.visible = !!(s.duration || s.captain) && g.encounters.foes.armed.has(s.id) && u < 1
      gate.cage.scale.y = 1 - u
      gate.field.material.uniforms.open.value = u
      gate.field.material.uniforms.clock.value = t
      gate.posts.position.y = -5 * u
    })

    let decks = this.decks.get(g.level)
    if (!decks && mechs.size) {
      const root = add(this.root, new T.Group())
      decks = { root, update: deckMachines(root, [...mechs.values()]) }
      this.decks.set(g.level, decks)
    }
    for (const q of this.decks.values()) q.root.visible = q === decks && !g.boss.active
    if (decks?.root.visible) decks.update(g, reduced ? 0 : t, air)

    this.chase(g, t, reduced, pilotZ)
    this.bolts.update(g, pilotZ, reduced, low)
    this.fight(g, t, reduced, low)
  }

  private gate() {
    const root = add(this.root, new T.Group())
    const field = add(root, new T.Mesh(new T.PlaneGeometry(22, 5), this.field.clone()), 0, 2.5)
    const posts = add(root, new T.Group())
    const red = bright(0xff4664, 1.7)
    for (const side of [-1, 1]) {
      box(posts, black, 1.1, 5.6, 1.1, side * 11.3, 2.6, 0, 0.12)
      box(posts, red, 0.16, 5, 0.1, side * 11.3, 2.6, 0.58)
      box(posts, steel, 1.4, 0.4, 1.4, side * 11.3, 5.3, 0, 0.1)
    }
    const cage = add(root, new T.Group())
    // The rear seal sits between camera and player. Only outline its sill.
    box(cage, red, 22, 0.1, 0.14, 0, 0.1, cageDepth)
    for (const sign of [-1, 1]) {
      const wall = add(
        cage,
        new T.Mesh(new T.PlaneGeometry(cageDepth, 5), field.material),
        sign * 11,
        2.5,
        cageDepth / 2,
      )
      wall.rotation.y = Math.PI / 2
      box(cage, red, 0.14, 0.12, cageDepth, sign * 11, 0.13, cageDepth / 2)
    }
    return { root, field, posts, cage }
  }

  private chase(g: Game, t: number, reduced: boolean, pilotZ: number) {
    const { active, escape } = g.chase
    const { root, parts } = this.wall
    const run = active ?? escape?.run
    const elapsed = escape ? (g.tick - escape.tick) / HZ : 0
    root.visible = this.scanners.visible =
      run?.pursuer === 'Memory Wall' && (!!active || (!!escape && !reduced && elapsed < 0.8))
    if (!run || !this.scanners.visible) return
    // The intake locks up at the finish. The two rollers peel away as the
    // head pitches forward, recoils and falls through the runway.
    const crash = ease(elapsed, 0, 0.34)
    const fall = ease(elapsed, 0.31, 0.79)
    const kick = Math.sin(Math.PI * ease(elapsed, 0.3, 0.48))
    const travel = escape ? Math.min(3, run.end - g.chase.z - 2) * crash : 0
    // Keep the intake aligned with the interpolated pilot between ticks.
    const offset = active ? g.p.z - pilotZ : 0
    root.position.set(run.x, run.y + kick * 0.38 - fall * 12, -g.chase.z - travel + offset)
    root.rotation.set(0, Math.PI, 0)
    root.rotateX(0.22 * crash - 0.12 * kick + 0.72 * fall)
    this.scanners.position.copy(root.position)
    this.scanners.rotation.y = Math.PI
    driveWall(g, parts, this.rails, t - offset / run.speed, reduced, pilotZ)
    const pressure = this.rails.pressure.value
    const bite = reduced ? 0 : 1 - ease(g.tick - g.chase.caught, 0, 32)
    for (const [index, jaw] of this.jaws.entries()) {
      const side = index ? 1 : -1
      jaw.position.set(
        side * (10 - pressure * 2.25 - bite * 0.45 + crash * 8),
        0.48 + 0.72 * pressure + bite,
        6 + pressure * 2.5 + 4 * bite,
      )
      jaw.rotation.z = side * (0.04 + pressure * 0.11 + crash * 0.45)
    }
  }

  // The main camera can fall behind the intake. Keep the solid hull out of
  // its sightline while retaining the side warnings.
  frameWall(camera: T.PerspectiveCamera) {
    if (this.wall)
      this.wall.root.visible = this.scanners.visible && camera.position.z < this.wall.root.position.z - 1.25
  }

  private fight(g: Game, t: number, reduced: boolean, low: boolean) {
    const b = g.boss
    this.arena.visible = b.active
    this.arena.position.copy(world(b.center))
    // A rising stack signals the next act without painting a new
    // attack on the deck. Overdrive reverses the motion and colour.
    this.phaseLight.color.setHex(b.act === 1 ? 0x53ffed : 0xff7621).multiplyScalar(2)
    this.phaseRings.forEach((ring, i) => {
      ring.visible = b.switching && b.contactAge >= 0
      if (!ring.visible) return
      const u = reduced ? 0.5 : ease(b.contactAge, i * 8, 68 + i * 8)
      ring.position.y = b.lift + 1.6 + i * 0.85 + (b.act === 1 ? u : 1 - u) * 4
      ring.scale.setScalar(3.2 + i * 0.45 + Math.sin(Math.PI * u) * 2.1)
    })
    this.floor(g, t, reduced || low)
    const p = b.act === 2 && !b.defeated ? b.panic : undefined
    const staged = p?.style === 'stampede' || p?.style === 'breakpoints'
    const age = b.age - Math.max(b.actAt, p?.scored ?? 0)
    const aimed = p?.style === 'stampede' ? p.linedUp(b) : -1
    this.cores.forEach((core, i) => {
      core.root.visible = !!staged
      if (!staged) return
      const broken = p!.broken.has(i)
      const live = p!.style === 'stampede' ? !broken : p!.live === i
      core.ring.visible = live
      core.ring.scale.setScalar(i === aimed ? 1.33 : 1)
      core.light.color
        .setHex(p!.style === 'stampede' ? (i === aimed ? 0xffd041 : mint) : p!.open(b) ? mint : amber)
        .multiplyScalar(i === aimed ? 3 : 1.6)
      const rise = reduced ? 1 : p!.coreRise(b)
      core.root.position.y = b.elevation(cores[i].x, cores[i].z) - 3 * (1 - rise)
      const ready = live && (p!.style === 'stampede' || p!.open(b))
      const charge = p!.style === 'breakpoints' && live ? ease(age, openTicks - 60, openTicks) : 0
      core.fan.update(reduced ? 0 : t, i === aimed ? 0xffd041 : ready ? mint : amber, live, broken, ready)
      core.fan.root.position.y = broken ? -0.45 : 0.68 + charge * 0.19
      core.fan.root.rotation.x = broken ? 0 : 0.46
    })
    this.relay.root.visible = p?.style === 'relay' && !p.done && !b.switching
    if (this.relay.root.visible) {
      const { x, z, high } = p!.beacon
      this.relay.root.position.set(x, b.elevation(x, z), -z)
      this.relay.update(high, age, t, reduced)
    }
  }
}
