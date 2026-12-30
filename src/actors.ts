import { holograms } from './motion-fx.ts'
import { faceplate } from './livery.ts'
import { pickups as catalog } from './pickups.ts'
import { spark, WeaponView } from './weapon-view.ts'
import { impact } from './boss-effects.ts'
import { throwPatrol } from './knockout.ts'
import { carve } from './overclock-view.ts'
import { bank, center, openings, radius } from './tunnel.ts'
import { blockerX, blockerY } from './hazards.ts'
import { slot } from './sim.ts'
import { courses, type Power } from './levels.ts'
import * as T from 'three'
import {
  add,
  box,
  black,
  steel,
  metal,
  bright,
  cream,
  halo,
  batch,
  hoop,
  drum,
  world,
  tau,
} from './geometry.ts'
import type { Game } from './sim.ts'
import type { Student } from './student.ts'
import { HZ } from './course.ts'
const red = metal(0xf01b38, 0.218, 0.219),
  purple = metal(0x8b3bf4, 0.238, 0.212),
  blue = metal(0x00b3dc, 0.22, 0.215)
const eyes = bright(0xffe682, 1.8),
  aqua = bright(0x47f8ff, 1.45),
  magenta = bright(0xfe6dff, 1.55)
const ruby = bright(0xff3949, 1.45)
function student(extra = false) {
  const led = extra ? lime : aqua,
    shell = extra ? metal(0x87bf20) : blue
  shell.name = 'Signal orange'
  const casing = metal(0xd9edff, 0.26, 0.235)
  casing.name = 'Porcelain'
  const g = new T.Group()
  box(g, shell, 1.15, 0.88, 1, 0, 0.7, 0, 0.24)
  box(g, casing, 0.73, 0.09, 0.58, 0, 1.119, -0.035, 0.045)
  box(g, steel, 1.038, 0.666, 0.185, 0, 0.72, 0.425, 0.093)
  box(g, faceplate(), 1.006, 0.624, 0.246, 0, 0.72, 0.448, 0.122)
  box(g, black, 0.83, 0.62, 0.13, 0, 0.73, -0.47, 0.06)
  box(g, steel, 0.69, 0.485, 0.17, 0, 0.73, -0.48, 0.08)
  const iris = new T.PlaneGeometry(0.165, 0.3, 10)
  const edge = iris.attributes.position
  for (let i = 0; i < edge.count; i++) edge.setY(i, edge.getY(i) * (1 - 0.35 * (edge.getX(i) / 0.0825) ** 4))
  // Keep the two moving ribbons first and adjacent in the LED batch.
  for (const sign of [-1, 1]) add(g, new T.Mesh(iris, led), sign * 0.204, 0.72, 0.583)
  for (const sign of [-1, 1]) {
    // Floating ceramic earpieces with a thin light pipe inside each hub.
    for (const [material, radius, x] of [
      [black, 0.279, 0.557],
      [shell, 0.238, 0.614],
      [steel, 0.179, 0.641],
      [led, 0.109, 0.669],
    ] as const) {
      const hub = drum(g, material, radius, 0.09, 0.699, 24)
      hub.position.x = sign * x
      hub.rotation.z = Math.PI / 2
    }
    box(g, black, 0.164, 0.12, 0.182, sign * 0.345, 1.114, 0, 0.048)
    box(g, steel, 0.088, 0.42, 0.088, sign * 0.39, 1.24, 0, 0.04).rotation.z = -sign * 0.4
    box(g, led, 0.136, 0.14, 0.136, sign * 0.47, 1.45, 0, 0.046)
  }
  box(g, black, 0.58, 0.22, 0.63, 0, 0.22, 0, 0.1)
  box(g, led, 0.49, 0.09, 0.48, 0, 0.112, 0, 0.04)
  for (let n = 0; n < 2; n++) {
    const x = 0.145 - n * 0.29
    for (const s of [-1, 1]) {
      box(g, led, 0.205, 0.048, 0.03, x, 0.71 + s * 0.16, -0.58)
      const nine = extra && n === 1 && s === 1
      box(g, led, 0.046, nine ? 0.17 : 0.33, 0.03, x + s * 0.096, nine ? 0.79 : 0.71, -0.58)
    }
    if (n) box(g, led, 0.205, 0.045, 0.03, x, 0.71, -0.58)
  }
  hoop(g, led, 0.74, 0.03, 0.035)
  halo(g, extra ? 0x98ff23 : 0x28ebff, 2, 0.48, 0, 0.16)
  batch(g)
  // Stream just the 44 moving vertices on expression changes. Full morph
  // targets would also cover the halo, housings and rear number.
  const panel = g.children.find((part) => part instanceof T.Mesh && part.material === led) as T.Mesh
  const position = panel.geometry.attributes.position as T.BufferAttribute
  if (!extra) position.setUsage(T.DynamicDrawUsage)
  const rest = position.array.slice(0, edge.count * 2 * 3)
  const last = new T.Vector4(0, 0, 0, 0)
  return Object.assign(g, {
    emote(blink: number, joy: number, worry: number, gaze: number) {
      if (last.x === blink && last.y === joy && last.z === worry && last.w === gaze) return
      last.set(blink, joy, worry, gaze)
      const height = 1 - 0.86 * blink * (1 - joy - worry) - 0.71 * joy - 0.35 * worry
      const width = 0.046 * joy + 0.025 * worry
      for (let i = 0; i < rest.length; i += 3) {
        const x = rest[i]
        const dx = (Math.abs(x) - 0.204) / 0.0825
        position.setXY(
          i / 3,
          x + width * dx * Math.sign(x) + 0.081 * gaze,
          0.72 + (rest[i + 1] - 0.72) * height + joy * (0.056 - 0.132 * dx * dx) - 0.087 * dx * worry,
        )
      }
      position.clearUpdateRanges()
      position.addUpdateRange(0, rest.length)
      position.needsUpdate = true
    },
  })
}
function enemy(vacuum: boolean) {
  const g = new T.Group(),
    shell = vacuum ? purple : red,
    lamp = vacuum ? magenta : ruby
  const y = vacuum ? 0.98 : 0.78
  const brow = vacuum ? 1.235 : 0.863
  const lid = vacuum ? 1.71 : 1.27
  const trim = metal(0x9aaacf, 0.72, 0.232)
  // The tall intake wears a violet wraparound hood. The jumper has a
  // squat, split racing cowl and spring shoes under the cheek plates.
  box(g, black, 1.84, vacuum ? 1.42 : 0.95, 1.26, 0, y, 0, 0.23)
  box(g, shell, 1.81, vacuum ? 1.396 : 0.95, 1.28, 0, y + 0.029, 0.026, 0.254)
  box(g, steel, 1.72, 0.68, 0.346, 0, brow, 0.515, 0.17)
  box(g, faceplate(), 1.634, 0.607, 0.318, 0, brow, 0.565, 0.15)
  // Rear service panel, visible when you jump past a patrol.
  box(g, shell, 1.35, vacuum ? 1.058 : 0.729, 0.137, 0, y, -0.619, 0.068)
  box(g, black, 1.07, 0.518, 0.096, 0, y, -0.663, 0.048)
  for (let n = -1; n <= 1; n++) {
    box(g, steel, 0.871, 0.056, 0.075, 0, y + n * 0.122, -0.711).rotation.x = 0.36
    box(g, lamp, 0.695, 0.036, 0.027, 0, y + n * 0.122 + 0.054, -0.715)
  }
  const cargo = new T.Group(),
    fan = new T.Group()
  for (const s of [-1, 1]) {
    const x = s * 0.548
    // Raised opposing brows carry the patrol's hostile expression all
    // the way down to a handful of pixels.
    box(g, eyes, 0.445, 0.141, 0.065, s * 0.367, brow, 0.73, 0.031).rotation.z = s * 0.34
    box(g, shell, 0.884, 0.133, 0.298, s * 0.43, brow + 0.313, 0.556, 0.065).rotation.z = s * 0.158
    box(g, shell, 0.693, 0.186, 1.14, s * 0.49, lid - 0.061, -0.045, 0.09)
    box(g, black, 0.54, 0.078, 0.515, s * 0.472, lid + 0.014, -0.139, 0.038)
    for (let k = 0; k < 3; k++) {
      box(g, k === 0 ? lamp : steel, 0.397, 0.042, 0.076, s * 0.467, lid + 0.065, -0.284 + k * 0.145)
    }
    // Cooling fins live behind a bolt-on cheek guard.
    const cheekY = vacuum ? 0.909 : 0.718
    box(g, black, 0.373, 0.758, 0.896, s * 0.987, cheekY, 0, 0.14)
    box(g, shell, 0.327, 0.614, 0.682, s * 1.04, cheekY + 0.088, 0.062, 0.105)
    box(g, steel, 0.32, 0.412, 0.12, s * 1.013, cheekY, 0.377, 0.06)
    for (let k = -1; k <= 1; k++)
      box(g, k ? black : lamp, 0.211, 0.054, 0.088, s * 1.025, cheekY + k * 0.115, 0.407).rotation.z =
        s * 0.22
    const cap = drum(g, black, 0.258, 0.115, cheekY, 20)
    cap.position.x = s * 1.162
    cap.rotation.z = Math.PI / 2
    const hub = drum(g, lamp, 0.146, 0.069, cheekY, 20)
    hub.position.x = s * 1.202
    hub.rotation.z = Math.PI / 2
    box(g, black, 0.68, 0.33, 1.21, x, 0.198, 0.021, 0.104)
    box(g, steel, 0.694, 0.122, 1.23, x, 0.143, 0.024, 0.059)
    box(g, lamp, 0.605, 0.057, 1.13, x, 0.053, 0.041)
    box(g, lamp, 0.414, 0.051, 0.035, x, 0.2, 0.638)
    if (vacuum) {
      // Ribbed supply hoses either side of the turbine.
      drum(g, black, 0.169, 0.633, 0.577, 16).position.set(s * 0.716, 0.577, 0.568)
      for (let k = 0; k < 4; k++)
        drum(g, k === 2 ? lamp : trim, 0.18, 0.044, 0.381 + k * 0.121, 16).position.set(
          s * 0.716,
          0.381 + k * 0.121,
          0.568,
        )
    } else {
      box(g, trim, 0.18, 0.205, 0.152, s * 0.508, 0.486, 0.693, 0.048).rotation.z = -s * 0.19
      box(g, shell, 0.29, 0.12, 0.29, s * 0.705, 0.452, 0.522, 0.05)
    }
  }
  if (vacuum) {
    // The intake projects toward approaching players. The outer chrome
    // flange stays fixed while the vanes orbit the dark central spindle.
    for (const [mat, r, h, z] of [
      [black, 0.452, 0.367, 0.729],
      [shell, 0.421, 0.097, 0.893],
      [black, 0.373, 0.158, 0.904],
    ] as const) {
      const throat = drum(g, mat, r, h, 0.502, 32)
      throat.rotation.x = Math.PI / 2
      throat.position.z = z
    }
    hoop(g, trim, 0.385, 0.033, 0.502, false).position.z = 0.985
    hoop(g, magenta, 0.329, 0.021, 0.502, false).position.z = 1.006
    fan.position.set(0, 0.502, 1.003)
    const vane = new T.Shape()
    vane.moveTo(-0.044, 0.089)
    vane.quadraticCurveTo(-0.043, 0.219, 0.12, 0.277)
    vane.lineTo(0.018, 0.304)
    vane.quadraticCurveTo(-0.115, 0.261, -0.106, 0.084)
    vane.closePath()
    const blade = new T.ExtrudeGeometry(vane, { depth: 0.015, bevelEnabled: false, curveSegments: 5 })
    for (let i = 0; i < 8; i++) add(fan, new T.Mesh(blade, trim)).rotation.z = (i * tau) / 8
    const hub = drum(fan, black, 0.129, 0.054, 0, 20)
    hub.rotation.x = Math.PI / 2
    hoop(fan, magenta, 0.08, 0.019, 0, false).position.z = 0.033
    for (const s of [-1, 1]) {
      box(cargo, cream, 0.52, 0.45, 0.4, s * 0.32, 1.98, 0, 0.09)
      box(cargo, black, 0.44, 0.32, 0.11, s * 0.32, 1.99, 0.2, 0.06)
      for (const a of [-1, 1]) box(cargo, eyes, 0.06, 0.17, 0.04, s * 0.32 + a * 0.09, 2, 0.27)
      box(cargo, black, 0.339, 0.222, 0.056, s * 0.32, 1.98, -0.206, 0.028)
      for (let k = -1; k <= 1; k++)
        box(cargo, eyes, 0.041, 0.108, 0.031, s * 0.32 + k * 0.08, 1.98, -0.24).rotation.z = -0.194
      box(cargo, steel, 0.084, 0.55, 0.084, s * 0.692, 1.998, 0)
    }
    hoop(cargo, magenta, 0.72, 0.031, 2.25)
    batch(cargo)
    batch(fan)
  } else {
    box(g, black, 0.974, 0.17, 0.114, 0, 0.478, 0.648, 0.057)
    for (let i = -2; i <= 2; i++)
      box(g, ruby, 0.062, 0.089, 0.03, i * 0.126, 0.478, 0.705).rotation.z = -0.251
    for (const s of [-1, 1])
      box(g, trim, 0.215, 0.041, 0.087, s * 0.093, lid + 0.029, 0.311).rotation.y = -s * 0.56
  }
  halo(g, vacuum ? 0xc22cff : 0xff1525, 2, 0.45, 0, 0.18)
  batch(g)
  // Instances share geometry and materials, but each collector spins and
  // carries its own cargo independently.
  return () => {
    const bot = g.clone(),
      load = cargo.clone(),
      rotor = fan.clone()
    if (vacuum) bot.add(load, rotor)
    return { g: bot, cargo: load, fan: rotor }
  }
}
const kinds = Object.keys(catalog) as Power['kind'][]
const lime = bright(0xc9ff36, 1.3),
  purpleGlow = bright(0xc090ff, 1.65)
const lights = { mega: magenta, cache: lime, clone: purpleGlow, salvo: spark }
function power(kind: Power['kind']) {
  const g = new T.Group(),
    light = lights[kind]
  box(g, black, 1.23, 1.23, 0.48, 0, 0, 0, 0.14).rotation.z = Math.PI / 4
  for (let j = 0; j < 4; j++) {
    const a = (tau * (j + 0.5)) / 4
    box(g, light, 1.21, 0.09, 0.1, 0.61 * Math.sin(a), 0.61 * Math.cos(a), 0.23, 0.046).rotation.z = -a
  }
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2
    box(g, steel, 0.24, 0.18, 0.38, 0.739 * Math.sin(a), 0.739 * Math.cos(a), 0.093, 0.049).rotation.z = -a
    box(g, light, 0.112, 0.073, 0.027, 0.739 * Math.sin(a), 0.739 * Math.cos(a), 0.29).rotation.z = -a
  }
  if (kind === 'cache') {
    for (const n of [-1, 1])
      for (const side of [-1, 1])
        box(g, light, 0.12, 0.43, 0.09, n * 0.2, side * 0.16, 0.28).rotation.z = side * 0.65
  } else if (kind === 'clone') {
    const shield = new T.Shape()
    shield.moveTo(0, 0.48)
    shield.lineTo(-0.41, 0.31)
    shield.bezierCurveTo(-0.41, -0.14, -0.35, -0.29, 0, -0.52)
    shield.bezierCurveTo(0.35, -0.29, 0.41, -0.14, 0.41, 0.31)
    const face = new T.ShapeGeometry(shield)
    add(g, new T.Mesh(face, light), 0, 0, 0.28)
    add(g, new T.Mesh(face, black), 0, 0, 0.3).scale.setScalar(0.62)
  } else if (kind === 'mega') {
    box(g, light, 0.87, 0.61, 0.09, 0, 0, 0.26, 0.1)
    for (const s of [-1, 1]) box(g, black, 0.12, 0.23, 0.05, s * 0.18, 0, 0.32)
  } else {
    const shape = new T.Shape()
    shape.moveTo(0.19, 0.57)
    shape.lineTo(-0.36, -0.09)
    shape.lineTo(-0.06, -0.09)
    shape.lineTo(-0.23, -0.56)
    shape.lineTo(0.38, 0.09)
    shape.lineTo(0.05, 0.09)
    const geo = new T.ShapeGeometry(shape)
    add(g, new T.Mesh(geo, light), 0, 0, 0.28)
  }
  halo(g, light.color.getHex(), 3.2, 0.46)
  batch(g)
  return g
}
const pickups = kinds.map(power)
// Keep the next few landings readable without a hard pop at the draw limit.
export function pickupScale(dz: number) {
  return 1 - T.MathUtils.smoothstep(Math.abs(dz), 28, 48)
}
const dropout = enemy(false),
  collector = enemy(true)
export class Actors {
  speakingAt = -Infinity
  portrait = ''
  cheerAt = -Infinity
  startledAt = -Infinity
  private lastLook = -Infinity
  private concern = 0
  pupil = student()
  extra = student(true)
  bots = Array.from({ length: Math.max(...Object.values(courses).map((c) => c.enemies.length)) }, () => [
    dropout(),
    collector(),
  ])
  items = Array.from({ length: Math.max(...Object.values(courses).map((c) => c.powers.length)) }, () =>
    pickups.map((p) => p.clone()),
  )
  echoes = holograms()
  private spool = {
    axis: new T.Vector3(),
    forward: new T.Vector3(0, 0, 1),
    size: new T.Vector3(),
    position: new T.Vector3(),
    facing: new T.Quaternion(),
  }
  // The shield splits in two as you line up a lock. Each half follows
  // its own casing out of the way, taking the purple copies with it.
  guard = new T.InstancedMesh(new T.BoxGeometry(), purpleGlow, 32)
  private shield(game: Game, reduced: boolean) {
    const { shieldHit, shattered, locks } = game.encounters.hazards
    const age = shattered && !game.clone ? (game.tick - shattered.tick) / HZ : 0
    const breaking = !!shattered && !game.clone && !reduced && age < 0.48
    this.guard.visible = game.clone || breaking
    if (!this.guard.visible) return
    const p = breaking ? shattered : game.p
    const lock = breaking
      ? locks.find((q) => q.impact?.tick === shattered.tick)
      : locks.find(
          (q) =>
            !q.broken && q.z >= p.z && q.z - p.z < 7 && Math.abs(q.x - p.x) < 5 && Math.abs(q.y - p.y) < 3,
        )
    const smooth = T.MathUtils.smoothstep
    const aim = !lock
      ? 0
      : breaking
        ? 1
        : (1 - smooth(lock.z - p.z, 1.25, 7)) * (1 - smooth(Math.abs(lock.x - p.x), 3.15, 5))
    const pulse = reduced || breaking ? 0 : Math.max(0, 1 - (game.tick - shieldHit) / (HZ * 0.26))
    this.guard.position.copy(world(p))
    this.guard.material = pulse > 0.58 ? aqua : purpleGlow
    const m = new T.Matrix4(),
      size = new T.Vector3()
    const fade = 1 - smooth(age, 0.18, 0.48)
    for (let i = 0; i < this.guard.count; i++) {
      const side = i % 2 ? 1 : -1
      const a = (i * tau) / this.guard.count + age * side * 4
      const r = 1.49 + 0.38 * pulse - 0.16 * aim + age
      const x = Math.sin(a) * r + aim * ((lock?.x ?? p.x) - p.x + side * (1.52 + age * 10))
      const y = 1.08 + Math.cos(a) * r * 0.85 + aim * ((lock?.y ?? p.y) - p.y) + age * (8 - 17 * age)
      const z = -0.75 + aim * (p.z - (lock?.z ?? p.z) + 1.85) - age * 5
      size.set(0.25 + 0.23 * aim, 0.1 + 0.13 * pulse + aim * 0.09, 0.24).multiplyScalar(fade)
      m.makeRotationZ(-a).scale(size).setPosition(x, y, z)
      this.guard.setMatrixAt(i, m)
    }
    this.guard.instanceMatrix.needsUpdate = true
    if (lock && aim > 0) return { lock, aim, age, fade }
  }
  aura = new T.Group()
  burst = new T.InstancedMesh(new T.OctahedronGeometry(0.69), aqua, 32)
  activation(game: Game, reduced: boolean) {
    const { effect, since } = game.encounters
    const u = reduced ? 1 : Math.min(1, (game.tick - since) / (HZ * 0.68))
    this.burst.visible = !!effect && u < 1
    if (!effect || u === 1) return u
    this.burst.material = lights[effect]
    this.burst.position.copy(world(game.p))
    const m = new T.Matrix4(),
      scale = new T.Vector3()
    for (let i = 0; i < 32; i++) {
      const a = (i * tau) / 32,
        sin = Math.sin(a),
        cos = Math.cos(a),
        side = i % 2 ? 1 : -1
      const t = Math.max(0, u * 1.25 - (i % 4) / 12)
      const fade = Math.min(1, Math.max(0, 4 * (1 - t)))
      let x = 0,
        y = 0,
        z = 0
      switch (effect) {
        case 'mega': {
          const r = 0.55 + 2.7 * t
          x = sin * r
          z = cos * r
          y = 0.12 + Math.sin(Math.PI * t) * (0.3 + (i % 4))
          m.makeRotationY(a)
          scale.set(0.13, 0.6, 0.13)
          break
        }
        case 'salvo': {
          const angle = a + 4 * t,
            r = 2.3 - 1.1 * t
          x = Math.sin(angle) * r
          z = Math.cos(angle) * r
          y = t * 2.7
          m.makeRotationY(angle)
          scale.set(0.12, 0.12, i % 4 ? 0.32 : 0.74)
          break
        }
        case 'cache':
          x = sin * 1.35
          y = 1.35 + cos * 1.35
          z = t * 7 - 1
          m.identity()
          scale.set(0.065, 0.065, 1.8)
          break
        case 'clone':
          x = side * 2.2 * Math.sin(t * Math.PI) + (((i >> 1) % 4) - 1.5) * 0.27
          y = 0.85 + ((i >> 3) - 1.5) * 0.34
          z = 2.2 * t
          m.makeRotationZ(t * side * 1.57)
          scale.setScalar(0.21)
      }
      this.burst.setMatrixAt(i, m.scale(scale.multiplyScalar(fade)).setPosition(x, y, z))
    }
    this.burst.instanceMatrix.needsUpdate = true
    return u
  }
  shards = new T.InstancedMesh(new T.OctahedronGeometry(0.168), eyes, 12 * this.bots.length)
  low = false
  private crashes = new T.Group()
  private impacts: { root: T.Group; play: ReturnType<typeof impact> }[] = []
  private weapons: WeaponView
  constructor(scene: T.Scene) {
    this.weapons = new WeaponView(scene)
    this.shards.frustumCulled = this.echoes.frustumCulled = false
    this.burst.frustumCulled = false
    this.guard.frustumCulled = false
    scene.add(this.echoes, this.extra, this.burst, this.guard, this.crashes)
    scene.add(this.shards, this.pupil, this.aura, ...this.bots.flat().map((b) => b.g), ...this.items.flat())
    for (let n = 0; n < 3; n++) hoop(this.aura, magenta, 1.18 + n * 0.21, 0.025, 0.13 + n * 0.16)
    halo(this.aura, 0xff38ff, 5, 0.44, 0, 1.2)
  }
  update(
    game: Game,
    learner: Student | undefined,
    reduced: boolean,
    reserve?: Student,
    touring = false,
    merged = 0,
    risk = 0,
    miss = 0,
  ) {
    const t = game.tick / HZ,
      enc = game.encounters
    if (learner) {
      const other = learner.game
      const idle = !game.tick
      const watching = learner.watching
      // Run beside 07, never on top. The player has to see their own feet.
      const beside = !idle && world(game.p).distanceToSquared(world(other.p)) < 6
      const escort = !idle && (watching || beside)
      const observing = watching && !reduced
      const smooth = T.MathUtils.smoothstep
      // Even-numbered slots fly on the left. Track that side first if
      // both are at risk, then ease off when a late Gather saves them.
      const side = risk & 0x55555554 ? -1 : 1
      const glance = observing && risk ? side * smooth(-game.v.y, 0, 9) : 0
      const elapsed = t - this.lastLook
      this.lastLook = t
      this.concern = !observing || elapsed < 0 ? 0 : T.MathUtils.damp(this.concern, glance, 22, elapsed)
      if (Math.abs(this.concern - glance) < 0.0001) this.concern = glance
      const age = t - this.startledAt
      const shock = observing ? Math.sin(Math.PI * smooth(age, 0, 0.29)) : 0
      const worry = observing
        ? Math.max(miss, Math.abs(this.concern), smooth(age, 0.055, 0.17) * (1 - smooth(age, 0.36, 0.68)))
        : 0
      const cheer = this.cheerAt > this.startledAt ? t - this.cheerAt : Infinity
      const joy = observing ? smooth(cheer, 0.025, 0.16) * (1 - smooth(cheer, 0.31, 0.54)) * (1 - worry) : 0
      const skip = observing ? Math.sin(Math.PI * smooth(cheer, 0, 0.41)) * (1 - worry) : 0
      const falling = game.fallen.at(-1)
      const look = miss
        ? 1
        : age < 0.68
          ? falling?.lane && falling.lane % 2 === 0
            ? -1
            : 1
          : Math.sign(this.concern)
      const blink = reduced ? 0 : 1 - smooth(Math.abs((t % 3.27) - 2.71), 0.016, 0.107)
      this.portrait = worry > 0.45 ? 'worry' : joy > 0.45 ? 'joy' : blink > 0.65 ? 'blink' : ''
      this.pupil.emote(blink - shock * 0.31, joy, worry, worry * look)
      this.pupil.scale.setScalar(escort ? 0.78 : 1)
      this.pupil.position.copy(world(watching ? game.p : other.p))
      if (idle) this.pupil.position.add(new T.Vector3(game.level === 'tesla' ? -2.65 : -1.89, 1.25, -1.23))
      else if (escort) {
        // Keep 08 cleanly outside 07's forward landing sightline at all times.
        const yaw = game.link ? Math.atan2(-game.v.x, game.v.z) : 0
        // On a cross-deck dive the landing circle can be directly under
        // 08. Let the observing pilot fly wide of the exposed eye.
        const dive = watching && game.hopper && game.boss.active && game.boss.act !== 2 && !game.boss.wheel
        const clear = dive ? smooth(game.p.y - game.boss.center.y, 0, 1.65) : 0
        const reach = (game.link ? 2.8 : 2.95) + 0.85 * merged + 2.8 * clear
        this.pupil.position.copy(world(game.p))
        this.pupil.position.x -= Math.cos(yaw) * reach
        this.pupil.position.z += Math.sin(yaw) * reach + 1.35
        this.pupil.position.y += (game.link ? 1.15 : 1.95) + 1.85 * merged
      }
      this.pupil.position.y += reduced ? 0 : Math.sin(t * 5) * 0.07
      this.pupil.rotation.y = idle ? -0.25 : watching ? 0.65 : Math.PI + Math.atan2(-other.v.x, other.v.z)
      this.pupil.rotation.z = reduced || !escort ? 0 : -0.08 + 0.06 * Math.sin(t * 5)
      // A quick double nod from the companion. Never move a racing opponent.
      const speech = (game.tick - this.speakingAt) / (HZ * 0.55)
      this.pupil.rotation.x =
        !reduced && watching && speech >= 0 && speech < 1
          ? 0.24 * Math.sin(tau * 2 * speech) * Math.sin(Math.PI * speech)
          : 0
      if (observing) {
        // A sharp hop, then lean over and track the stragglers. Stay on
        // the escort side, even when the fall is across the racing line.
        this.pupil.position.y += 0.56 * shock - 0.29 * worry + 0.39 * skip
        this.pupil.position.x -= 0.31 * shock + 0.34 * skip
        this.pupil.rotation.y += (look * 0.46 - 0.45) * worry - 0.52 * joy
        this.pupil.rotation.x += 0.19 * worry - 0.35 * shock - 0.26 * skip - 0.11
        this.pupil.rotation.z += (0.32 * shock - 0.27 * worry) * look + 0.38 * skip
        if (!game.link) {
          const turn = T.MathUtils.clamp(game.v.x / 12, -1, 1)
          this.pupil.position.x -= 0.29 * turn
          this.pupil.rotation.z -= 0.23 * turn
          this.pupil.rotation.y -= 0.21 * turn
        }
        // Try to hold altitude as the crew slips underneath, then dive
        // after the last few. Keep the cyan ring clear of the lead pair.
        if (miss) {
          const reach = smooth(-game.v.y, 10, 25) * miss
          this.pupil.position.y += 2.29 * miss - 0.41 * reach
          this.pupil.position.x -= 0.79 * miss - 0.35 * reach
          this.pupil.position.z += 0.32 * reach
          this.pupil.rotation.y -= 0.32 * miss
          this.pupil.rotation.x += 0.22 * miss - 0.34 * reach
          this.pupil.rotation.z += 0.19 * miss + 0.48 * reach
        }
        const stretch = 0.18 * shock - 0.13 * worry + 0.1 * skip
        this.pupil.scale.x *= 1 - 0.55 * stretch
        this.pupil.scale.y *= 1 + stretch
      }
      // Ride above the outer wall as the halfpipe banks, blending back
      // into the escort position by the lip. Racing opponents keep their line.
      const pipe = game.overclock
      const tube = watching && game.course.tunnel
      if (watching && pipe && !pipe.flight) {
        const d = game.p.z - pipe.start
        const ride = smooth(d, 0, 8) * (1 - smooth(d, pipe.lip - 8, pipe.lip))
        const bank = pipe.bank(d, pipe.offset)
        const since = game.tick - pipe.boostTick
        const boost = observing ? smooth(since, 0, 11) * (1 - smooth(since, 11, 43)) : 0
        const back = 1.35 + ride * (0.63 + 0.86 * boost)
        const reach = 2.95 - ride * (0.62 - 0.35 * bank)
        const offset = T.MathUtils.clamp(game.p.x - reach - pipe.center(d - back), -5.4, 5.4)
        const floor = pipe.floor(d - back, offset)
        this.pupil.position.x += (game.p.x - reach - this.pupil.position.x) * ride
        this.pupil.position.z = -game.p.z + back
        this.pupil.position.y += ride * Math.max(floor + 1.2 - this.pupil.position.y, 0.32 * boost)
        if (observing) {
          this.pupil.rotation.z += 0.57 * bank * ride
          this.pupil.rotation.x -= ride * (0.23 + 0.31 * boost)
          this.pupil.rotation.y -= ride * 0.37
        }
      } else if (tube && game.p.z > tube.entry.z - 7 && game.p.z < tube.end) {
        // Slip in above the left file before the first wall, leaving the
        // middle of the opening and the gold socket clear for steering.
        const tuck = smooth(game.p.z - tube.entry.z, -7, 0) * smooth(tube.end - game.p.z, 0, 14)
        this.pupil.scale.multiplyScalar(1 - 0.41 * tuck)
        this.pupil.position.z -= 0.85 * tuck
        const axis = center(tube, -this.pupil.position.z)
        // Duck below 07's shoulder in the upper left corner. Follow the
        // octagonal cross-section of the ribs on the way in.
        const duck = smooth(axis.x - game.p.x, 1, 3) * smooth(game.p.y - axis.y, 0, 2.3)
        const y = T.MathUtils.clamp(game.p.y + 1.27 - 1.7 * duck, axis.y - 3.1, axis.y + 4.1)
        const wall = Math.min(radius, radius * Math.SQRT2 - Math.abs(y + 0.33 - axis.y)) - 0.88
        const x = T.MathUtils.clamp(game.p.x - 1.66, axis.x - wall, axis.x + wall)
        this.pupil.position.x += (x - this.pupil.position.x) * tuck
        this.pupil.position.y += (y - this.pupil.position.y) * tuck
        // Slip through the same port as 07, including the alternate gold socket.
        for (const gate of tube.walls) {
          const gap = Math.abs(gate.z + this.pupil.position.z)
          if (gap >= 6) continue
          const dir = openings[gate.opening]
          const player = center(tube, game.p.z)
          const dx = game.p.x - player.x,
            dy = game.p.y + 0.8 - player.y
          const gold =
            gate.express &&
            Math.hypot(dx - gate.packet.x, dy - gate.packet.y) <
              Math.hypot(dx - dir.x * bank, dy - dir.y * bank)
          const blend = 1 - smooth(gap, 1, 6)
          this.pupil.position.x = T.MathUtils.lerp(
            this.pupil.position.x,
            axis.x + (gold ? gate.packet.x : dir.x * bank) - 0.48,
            blend,
          )
          this.pupil.position.y = T.MathUtils.lerp(
            this.pupil.position.y,
            axis.y + (gold ? gate.packet.y : dir.y * bank) - 0.33,
            blend,
          )
        }
        this.pupil.rotation.y -= 0.37 * tuck
      }
      if (watching && !game.link && !game.tunnel) {
        const chase = game.chase.active ?? game.chase.escape?.run
        if (chase?.pursuer === 'Memory Wall') {
          const travel = game.chase.escape ? Math.min(3, chase.end - game.chase.z - 2) : 0
          this.pupil.position.z = Math.min(this.pupil.position.z, -game.chase.z - travel - 2.5)
        }
        // Clear the moving block with the whole hover ring, then peek
        // down as it slips behind 07. Ease out even if the block breaks.
        const p = this.pupil.position
        let rise = 0
        for (const q of game.course.blockers ?? []) {
          const dz = Math.abs(q.z + p.z)
          if (dz >= 6) continue
          const dx = Math.abs(blockerX(q, game) - p.x)
          const gap = blockerY(q, game) + 3.64 - p.y
          if (gap <= 0 || gap >= 6) continue
          const cross = (1 - smooth(dx, 1.9, 3.8)) * (1 - smooth(dz, 1.65, 6))
          rise = Math.max(rise, gap * cross * (1 - smooth(gap, 4, 6)))
        }
        const clear = (q: Game['p'], top: number) => {
          const gap = q.y + top + 1.4 - p.y
          if (gap > 0 && gap < 6)
            rise = Math.max(rise, gap * (1 - smooth(Math.hypot(q.x - p.x, q.z + p.z), 2.2, 5)))
        }
        for (const bot of game.encounters.bots) if (!bot.dead) clear(bot.p, 2)
        for (const foe of game.encounters.foes.list) if (!foe.dead) clear(foe.p, foe.height)
        for (const lock of game.encounters.hazards.locks) if (!lock.broken) clear(lock, 3)
        p.y += rise
        if (observing) this.pupil.rotation.x += 0.14 * rise
      }
    }
    this.pupil.visible =
      !!learner &&
      (learner.watching || !learner.out) &&
      // 08 fights its own copy of the boss. Its moves would point at the
      // wrong moth, or give the right one away.
      !(game.boss.active && game.level === 'turing') &&
      (!game.tunnel || learner.watching || learner.game.p.z > game.p.z + 4) &&
      // A missed jump by a racing teammate should not look like a lost
      // follower tumbling down the center of the player's landing sight.
      (learner.watching || learner.game.p.y > game.p.y - 3 || Math.abs(learner.game.p.x - game.p.x) > 2.5)
    // A single blast or chain can break several bots on the same tick.
    this.shards.count = 0
    let crashes = 0
    for (const hit of enc.bots) {
      if (reduced || !hit.dead || game.tick - hit.burstAt >= 45) continue
      const u = (game.tick - hit.burstAt) / 45,
        origin = world(hit.p)
      if (hit.crashed) {
        // Keep the blast anchored to the bot, even on a moving deck.
        if (!this.impacts[crashes]) {
          const root = add(this.crashes, new T.Group())
          this.impacts.push({ root, play: impact(root, 0xff5325) })
        }
        const { root, play } = this.impacts[crashes++]
        root.visible = true
        root.position.copy(origin)
        play(0, 0.9, 0, u, 3.2)
        continue
      }
      const m = new T.Matrix4(),
        size = new T.Vector3()
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12
        size.set(0.64, 0.74, 1.3 + (i % 3) * 0.65).multiplyScalar(1 - u)
        m.makeRotationY(a + u * 4)
          .scale(size)
          .setPosition(
            origin.x + Math.sin(a) * 3 * u,
            origin.y + 1 + u * (6 + (i % 4) - u * 11),
            origin.z + Math.cos(a) * 3 * u,
          )
        this.shards.setMatrixAt(this.shards.count++, m)
      }
    }
    for (let i = crashes; i < this.impacts.length; i++) this.impacts[i].root.visible = false
    this.shards.visible = this.shards.count > 0
    if (this.shards.visible) this.shards.instanceMatrix.needsUpdate = true
    this.bots.forEach((pair, i) => {
      const bot = enc.bots[i]
      pair.forEach(({ g, cargo, fan }, n) => {
        g.visible =
          !!bot &&
          (!bot.dead || (!!bot.strike && game.tick - bot.burstAt < 0.72 * HZ)) &&
          Number(bot.spec.kind === 'collector') === n
        if (!g.visible) return
        g.position.copy(world(bot.p))
        g.rotation.set(
          0,
          Math.atan2(game.p.x - bot.p.x, bot.p.z - game.p.z) * 0.62,
          reduced ? 0 : Math.sin(t * 6 + i) * 0.08,
          'XYZ',
        )
        cargo.visible = !!bot.caught
        fan.rotation.z = reduced ? 0 : -t * (bot.caught ? 12 : 7)
        if (bot.dead) throwPatrol(g, bot, game.tick, reduced, this.low)
        else if (!reduced && n === 0) {
          // Anticipate the spring launch and compress on return. The top
          // of the shell stays within a few centimeters of its stomp plane.
          const phase = t * 4.6 + bot.spec.z
          const squat = Math.max(0, -Math.sin(phase)) ** 4
          g.scale.set(1 + 0.036 * squat, 1 - 0.048 * squat, 1 + 0.028 * squat)
        } else g.scale.setScalar(1)
      })
    })
    this.items.forEach((pair, i) => {
      const q = enc.items[i]
      const size = !q ? 0 : touring ? 1 : pickupScale(q.z - game.p.z)
      pair.forEach((group, n) => {
        group.visible = size > 0 && !enc.used.has(i) && q.kind === kinds[n]
        if (group.visible) {
          group.scale.setScalar(size)
          group.position.copy(world(q))
          group.position.y += reduced ? 0 : Math.sin(4 * t + i) * 0.17
          group.rotation.y = reduced ? 0 : Math.sin(t * 3) * 0.33
        }
      })
    })
    this.weapons.update(game, reduced)
    const strike = this.shield(game, reduced)
    const u = this.activation(game, reduced)
    let count = 0
    const m = new T.Matrix4(),
      color = new T.Color()
    const echo = (x: number, y: number, z: number, col: number, size: number) => {
      m.makeScale(size, size, size).setPosition(x, y, -z)
      this.echoes.setMatrixAt(count, m)
      this.echoes.setColorAt(count++, color.setHex(col))
    }
    if (learner?.racing && game.tick && this.pupil.visible && !game.boss.active) {
      const team = learner.game
      const p = team.p
      // Fade the other warp out as it closes in on 07.
      const apart = T.MathUtils.smoothstep(world(game.p).distanceTo(world(p)), 2.5, 7)
      for (let i = 1; i < team.lanes; i++) {
        const wide = slot(i, team.tight)
        const d = team.overclock ? carve(team, wide) : (team.split?.follower(i, wide) ?? wide)
        echo(
          (team.split && i % 2 ? team.split.right : p.x) + d.x * 0.72,
          p.y + 0.37 + d.y,
          p.z + d.z * 0.72,
          0x33efff,
          0.83 * apart,
        )
      }
    }
    this.extra.visible = !!reserve
    if (reserve) {
      const team = reserve.game,
        p = team.p
      this.extra.position.copy(world(p))
      const near =
        this.extra.position.distanceToSquared(world(game.p)) < 4 ||
        this.extra.position.distanceToSquared(this.pupil.position) < 4
      if (!game.tick || near) this.extra.position.add(new T.Vector3(2.2, 1.6, -0.6))
      this.extra.rotation.y = game.tick ? Math.PI + Math.atan2(-team.v.x, team.v.z) : 0.3
      if (game.tick)
        for (let i = 1; i < team.lanes; i++) {
          const wide = slot(i, team.tight),
            d = team.overclock ? carve(team, wide) : wide,
            pos = this.extra.position
          echo(pos.x + d.x * 0.62, pos.y + 0.4 + d.y, -pos.z + d.z * 0.62, 0xafff33, near ? 0.52 : 0.83)
        }
    }
    if (game.clone || strike) {
      const onRail = game.rail >= 0 && !strike
      for (let i = 0; i < (onRail ? 1 : game.lanes); i++) {
        const raw = slot(i || 1, game.tight)
        const trail = 2.2 * Math.min(1, u * 1.65)
        const d = game.overclock
          ? carve(game, { x: i ? raw.x : 0, y: raw.y, z: (i ? raw.z : 0) - trail })
          : raw
        let x = game.p.x + (i || game.overclock ? d.x : 0)
        let y = game.p.y + 0.6 + d.y
        let z = game.p.z + (game.overclock ? d.z : (i ? d.z : 0) - trail)
        let size = onRail ? 0.82 : i ? 1.5 : 2.6
        if (strike) {
          const { lock, aim, age, fade } = strike
          const side = i % 2 ? 1 : -1
          const blend = T.MathUtils.lerp
          x = blend(x, lock.x + side * (1.52 + age * 10) + (((i >> 1) % 4) - 1.5) * 0.45, aim)
          y = blend(y, lock.y + 1.1 + ((i >> 3) - 1.5) * 0.41 + age * (8 - 17 * age), aim)
          z = blend(z, lock.z - 1.1 + age * 5, aim)
          size = blend(size, 1.2, aim) * fade
        }
        echo(x, y, z, 0xc48cff, size)
      }
    }
    this.echoes.material.uniforms.copies.value = count
    if (!reduced && (game.ride || enc.effect === 'cache')) {
      // Fine streaks from the lifting spool leave the pack visible during
      // launch. Align the streaks to the jump, even on a diagonal arc.
      const { p, v } = game
      const { axis, forward, size, position, facing } = this.spool
      axis.set(-v.x, -v.y, v.z)
      const speed = axis.length()
      if (speed > 1) {
        facing.setFromUnitVectors(forward, axis.normalize())
        color.setHex(game.ride ? 0x34efff : 0xbdff21).multiplyScalar(1.7)
        for (let i = 0; i < 14; i++) {
          const u = (i + ((t * 16) % 1)) / 14
          const tail = Math.min(7, speed * 0.3) * u
          const a = u * 19 + t * 7
          position
            .set(p.x + 0.16 * Math.cos(a), p.y + 0.24 + 0.08 * Math.sin(a), -p.z)
            .addScaledVector(axis, tail)
          size.set(0.19, 0.16, 1.58).multiplyScalar(1 - u)
          this.echoes.setMatrixAt(count, m.compose(position, facing, size))
          this.echoes.setColorAt(count++, color)
        }
      }
    }
    this.echoes.count = count
    this.echoes.visible = count > 0
    if (count) {
      this.echoes.instanceMatrix.needsUpdate = true
      this.echoes.instanceColor!.needsUpdate = true
    }
    this.aura.visible = game.mega
    this.aura.scale.setScalar(0.5 + 0.5 * Math.min(1, u * 2))
    this.aura.position.copy(world(game.p))
  }
}
