import * as T from 'three'
import { add, batch, black, box, bright, copper, cream, drum, hoop, metal, steel, tau } from '../geometry.ts'
import { crew, takeoff, flight, launch, path, type pose } from './trajectory.ts'

const { smoothstep, clamp } = T.MathUtils
const orange = bright(0xff9421, 2.4)
const mint = bright(0x25ffdf, 1.9)
const ice = bright(0xfffac3, 2.4)

function catapult() {
  const base = new T.Group()
  drum(base, black, 3.54, 0.9, -0.62)
  drum(base, copper, 3.36, 0.21, -0.19)
  drum(base, steel, 3.29, 0.21, -0.105)
  drum(base, black, 2.83, 0.07, -0.029)
  hoop(base, orange, 3.41, 0.054, -0.24)
  hoop(base, mint, 3.26, 0.029, 0.012)
  hoop(base, steel, 2.32, 0.08, 0.008)
  hoop(base, orange, 1.03, 0.024, 0.019)
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * tau
    const stripe = box(
      base,
      i % 4 === 0 ? orange : cream,
      i % 4 === 0 ? 0.18 : 0.061,
      0.026,
      0.29,
      Math.sin(a) * 3,
      0.009,
      Math.cos(a) * 3,
    )
    stripe.rotation.y = a
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      box(base, i === 0 ? ice : orange, 0.76, 0.018, 0.12, 0.33 * s, 0.032, -1.34 - i * 0.27).rotation.y =
        -s * 0.48
    }
    for (let j = 0; j < 3; j++) box(base, copper, 0.095, 0.025, 3.18, s * (1.38 + j * 0.17), 0.014, 0)
    box(base, steel, 0.49, 0.5, 2.23, 2.61 * s, 0.14, 0.12, 0.09)
    box(base, orange, 0.13, 0.032, 1.83, 2.61 * s, 0.397, 0.12)
  }
  // Bank of magnets behind the launch platform.
  const gate = add(base, new T.Group(), 0, 0.52, 2.1)
  const enamel = metal(0xe56c21, 0.32)
  for (const [r, t, mat] of [
    [3.31, 0.27, black],
    [3.1, 0.084, orange],
    [2.99, 0.031, ice],
    [3.62, 0.092, steel],
  ] as const) {
    hoop(gate, mat, r, t, 0, false)
  }
  for (let j = 0; j < 24; j++) {
    const angle = (j / 24) * tau
    const arm = add(gate, new T.Group())
    arm.rotation.z = angle
    box(arm, j % 3 ? steel : enamel, 0.81, 0.54, 0.67, 0, 3.41, 0, 0.058)
    box(arm, j % 3 ? mint : ice, 0.44, 0.085, 0.025, 0, 3.38, -0.34)
    for (const s of [-1, 1]) box(arm, black, 0.058, 0.33, 0.043, s * 0.31, 3.4, -0.347)
  }
  for (const arm of [...gate.children])
    if (arm instanceof T.Group) {
      for (const piece of [...arm.children]) gate.attach(piece)
      arm.removeFromParent()
    }
  batch(gate)
  batch(base)
  return base
}

// Fill both sides of the launch ring from back to front. Everything sits on
// the deck so there's no camera-facing light plane cutting through the floor.
function chargeRing(base: T.Group) {
  const steps = 18
  const ticks = add(base, new T.InstancedMesh(new T.BoxGeometry(0.092, 0.015, 0.13), ice, steps * 2))
  const matrix = new T.Matrix4()
  for (let i = 0; i < steps; i++) {
    const angle = ((i + 0.5) * Math.PI) / steps
    for (const side of [-1, 1]) {
      const a = angle * side
      matrix.makeRotationY(a).setPosition(Math.sin(a) * 0.886, 0.025, Math.cos(a) * 0.886)
      ticks.setMatrixAt(2 * i + (side > 0 ? 1 : 0), matrix)
    }
  }
  ticks.computeBoundingSphere()
  return (charge: number) => {
    ticks.count = 2 * Math.round(steps * charge)
  }
}

// A ribbon samples the ballistic curve at earlier times, so its length
// is identical at 30 and 120 fps, even on the first frame after a pause.
const steps = 21
function trail(color: number, opacity: number) {
  const vertices = new T.BufferAttribute(new Float32Array(steps * 6), 3).setUsage(T.DynamicDrawUsage)
  const g = new T.BufferGeometry()
  const tints = []
  const indices = []
  for (let i = 0; i < steps; i++) {
    const j = i * 2
    const col = new T.Color(color).multiplyScalar((1 - i / (steps - 1)) ** 1.25 * opacity)
    tints.push(col.r, col.g, col.b, col.r, col.g, col.b)
    if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  g.setIndex(indices)
  g.setAttribute('position', vertices)
  g.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  mesh.frustumCulled = false
  return { mesh, vertices }
}

export class Effects {
  root = new T.Group()
  private launcher = add(this.root, catapult(), launch.x, launch.y, launch.z)
  private charge = chargeRing(this.launcher)
  private parts = crew.map(({ color }, i) => {
    const core = trail(i === 4 ? 0x73ffff : 0xfff3bd, 2.05)
    const outer = trail(color, 0.91)
    this.root.add(core.mesh, outer.mesh)
    const material = bright(color, 2.8)
    material.transparent = true
    material.depthWrite = false
    const ring = hoop(this.root, material, 1, 0.023)
    return { core, outer, ring, material }
  })
  private sparks = add(
    this.root,
    new T.InstancedMesh(new T.OctahedronGeometry(1), bright(0xffffff, 2.8), 120),
  )
  private bit = new T.Object3D()
  private temp = new T.Vector3()
  private prev = new T.Vector3()
  private normal = new T.Vector3()
  private facing = new T.Vector3()
  private light = new T.Color()
  constructor(scene: T.Scene) {
    scene.add(this.root)
    this.root.visible = false
    this.sparks.frustumCulled = false
  }

  start(t: number, home: T.Vector3) {
    this.root.position.copy(home)
    this.launcher.visible = t < takeoff + flight
    const charge = smoothstep(t, 0.13, takeoff - 0.04) * (1 - smoothstep(t, takeoff, takeoff + 0.32))
    this.charge(charge)
    this.sparks.count = 0
    for (let i = 0; i < 18; i++) {
      const u = (t - takeoff + 0.36 - (i % 7) * 0.053) / 0.43
      if (u <= 0 || u >= 1) continue
      const a = i * 2.4
      const r = 0.92 + 0.33 * u
      this.bit.position.copy(launch)
      this.bit.position.x += Math.sin(a) * r
      this.bit.position.z += Math.cos(a) * r
      this.bit.position.y += 0.06 + u * u * (1.2 + (i % 4) * 0.36)
      this.bit.rotation.set(0, a, 0.12)
      const size = Math.sin(Math.PI * u) * 0.018
      this.bit.scale.set(size, size * (2 + 5 * u), size)
      this.bit.updateMatrix()
      this.sparks.setMatrixAt(this.sparks.count, this.bit.matrix)
      this.sparks.setColorAt(this.sparks.count++, this.light.setHex(i % 3 ? 0xff9a20 : 0xfffac3))
    }
  }

  flight(i: number, t: number, end: T.Vector3, camera: T.PerspectiveCamera, p: ReturnType<typeof pose>) {
    const { core, outer, ring, material } = this.parts[i]
    const { age, impact } = p
    const life = 1 - smoothstep(impact, 0, 0.19)
    const tail = i === 0 ? 0.53 : 0.39
    core.mesh.visible = outer.mesh.visible = age > 0.01 && life > 0
    if (core.mesh.visible) {
      const size = i === 0 ? 0.121 : i === 4 ? 0.086 : 0.052
      for (let j = 0; j < steps; j++) {
        const f = j / (steps - 1)
        const when = t - 0.017 - f * Math.min(age, tail)
        path(this.temp, i, when, end)
        path(this.prev, i, when - 0.002, end)
        this.prev.sub(this.temp)
        this.facing.copy(camera.position).sub(this.root.position).sub(this.temp)
        this.normal.crossVectors(this.prev, this.facing).normalize()
        this.temp.y += i === 0 ? 0.47 : i === 4 ? 0.18 : 0
        for (const lane of [outer, core]) {
          const r = size * life * (1 - f * f) * (lane === outer ? 1.64 : 0.54)
          for (const s of [-1, 1]) {
            lane.vertices.setXYZ(
              j * 2 + (s === 1 ? 1 : 0),
              this.temp.x + r * s * this.normal.x,
              this.temp.y + r * s * this.normal.y,
              this.temp.z + r * s * this.normal.z,
            )
          }
        }
      }
      core.vertices.needsUpdate = outer.vertices.needsUpdate = true
    }
    const fall = clamp(impact / 0.42, 0, 1)
    ring.visible = impact > 0 && fall < 1 && i !== 4
    if (ring.visible) {
      ring.position.set(end.x, 0.083, end.z)
      const radius = 0.14 + (i === 0 ? 2.45 : 0.85) * (1 - (1 - fall) ** 2)
      ring.scale.setScalar(radius)
      material.color.setHex(crew[i].color).multiplyScalar(3.2 * (1 - fall))
      material.opacity = 1 - fall
    }
    const count = i === 0 ? 30 : 14
    for (let n = 0; n < count; n++) {
      const kick = impact >= 0
      const u = kick ? fall : (n / count + Math.max(0, age) * 2.1) % 1
      if (age <= 0 || u >= 1 || (!kick && age < u * 0.5)) continue
      const a = n * 2.399 + i
      const radius = kick ? (0.45 + u * (1.2 + (n % 7) * 0.29)) * (i === 0 ? 1 : 0.54) : u * 0.9
      const part = this.bit
      if (kick) part.position.set(end.x, i === 4 ? end.y : 0.09, end.z)
      else path(part.position, i, t - u * 0.48, end)
      part.position.x += Math.cos(a) * radius
      part.position.z += Math.sin(a) * radius
      part.position.y += kick ? (1.9 + (n % 6) * 0.52) * u * (1 - u) : Math.sin(3 * a) * radius + 0.14
      part.rotation.set(a, t * 4 + a, -a)
      part.scale.setScalar((kick ? 0.085 : 0.064) * (1 - u) * (i === 0 ? 1 : 0.8))
      part.scale.y *= kick ? 1.74 : 1.04
      part.updateMatrix()
      this.sparks.setMatrixAt(this.sparks.count, part.matrix)
      this.sparks.setColorAt(this.sparks.count++, this.light.setHex(n % 3 ? crew[i].color : 0xfffee2))
    }
    this.sparks.instanceMatrix.needsUpdate = true
    if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true
  }
}
