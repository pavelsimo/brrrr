import * as T from 'three'
import { add, box } from './geometry.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'

export type Performance = (g: Game, time: number, still: boolean) => void
export const rise = T.MathUtils.smoothstep
export const pulse = (t: number, a: number, b: number, c: number, d: number) =>
  rise(t, a, b) * (1 - rise(t, c, d))
export const sides = [-1, 1]
export const pi = Math.PI
export const { sin, cos } = Math
export function joint(parent: T.Object3D, x = 0, y = 0, z = 0, name = '') {
  const part = add(parent, new T.Group(), x, y, z)
  part.name = name
  return part
}
export function armature(level: Level) {
  const core = new T.Group()
  core.name = level
  const head = joint(core, 0, 0, 0, level + 'Head')
  const banks = sides.map((s) => joint(core, 0, 0, 0, level + (s < 0 ? 'Left' : 'Right')))
  return { core, head, banks }
}

// Pigments are authoring data only. The finished rig uses the same baked
// enamel, glass, iridescence and self-lit inlays as the street enemies.
export function paint(color: number, metalness = 0.29, roughness = 0.29, coat = 0) {
  const material = new T.MeshStandardMaterial({ color, metalness, roughness })
  material.userData.coat = coat
  return material
}
export const lamp = (color: number) => paint(color, 0.16, 0.29, 1)
export const glass = (color: number) => paint(color, 0.45, 0.17, 4)
export const dark = paint(0x16172e, 0.42, 0.31)
export const ink = paint(0x040828, 0.19, 0.16, 3)
export const gilt = paint(0xffad39, 0.65, 0.25)
export const brass = paint(0xc15b1b, 0.58, 0.23)
export const chrome = paint(0xcddeee, 0.66, 0.23)
export const ivory = paint(0xfff0cf, 0.18, 0.23)
export const white = lamp(0xfff6cf)
export const aqua = lamp(0x43f9e3)
export const fire = lamp(0xff2f14)

type M = T.MeshStandardMaterial
type G = T.Object3D
export { box }

export function bulb(g: G, m: M, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, n = 16) {
  const o = add(g, new T.Mesh(new T.SphereGeometry(1, n, Math.ceil(n * 0.625)), m), x, y, z)
  o.scale.set(rx, ry, rz)
  return o
}
export function tube(
  g: G,
  m: M,
  x: number,
  y: number,
  z: number,
  radius: number,
  length: number,
  top = radius,
  n = 16,
) {
  return add(g, new T.Mesh(new T.CylinderGeometry(top, radius, length, n), m), x, y, z)
}
export function rim(g: G, m: M, x: number, y: number, z: number, r: number, w: number, flat = false, n = 26) {
  const node = add(g, new T.Mesh(new T.TorusGeometry(r, w, 6, n), m), x, y, z)
  if (flat) node.rotation.x = pi / 2
  return node
}
export function disk(g: G, m: M, x: number, y: number, z: number, r: number, d = 0.08, n = 16) {
  const node = tube(g, m, x, y, z, r, d, r, n)
  node.rotation.x = pi / 2
  return node
}
export function path(g: G, m: M, p: number[][], width: number, tip = width, n = 14) {
  const curve = new T.CatmullRomCurve3(p.map(([x, y, z]) => new T.Vector3(x, y, z)))
  const shape = new T.TubeGeometry(curve, n, width, 8)
  if (tip !== width) {
    const v = new T.Vector3(),
      center = new T.Vector3(),
      pos = shape.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const t = Math.floor(i / 9) / n
      curve.getPointAt(t, center)
      v.fromBufferAttribute(pos, i)
        .sub(center)
        .multiplyScalar(1 + t * (tip / width - 1))
        .add(center)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    shape.computeVertexNormals()
  }
  return add(g, new T.Mesh(shape, m))
}
export function panel(g: G, m: M, s: number, coords: number[][], z: number, d = 0.12, bevel = 0.035) {
  const shape = new T.Shape(coords.map(([x, y]) => new T.Vector2(x * s, y)))
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
  })
  return add(g, new T.Mesh(geometry, m), 0, 0, z)
}
export function gem(g: G, m: M, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
  const node = add(g, new T.Mesh(new T.OctahedronGeometry(1), m), x, y, z)
  node.scale.set(w, h, d)
  node.rotation.z = angle
  return node
}
export function bar(g: G, m: M, a: number[], b: number[], w: number, d = w) {
  const [x, y, z] = a,
    [u, v, k] = b
  const dir = new T.Vector3(u - x, v - y, k - z)
  const o = box(g, m, w, dir.length(), d, (x + u) / 2, (y + v) / 2, (z + k) / 2)
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())
  return o
}

export { bakeJoints as finish } from './guardian-bake.ts'

export type Rig = ReturnType<typeof armature>

// Attack, charge and collapse all read the simulation clock, including when
// the replay jumps into the middle of a fight without visiting its intro.
export function cues(g: Game, still: boolean) {
  const b = g.boss
  const h = still ? 1000 : b.contactAge
  const intro = still ? 180 : b.introAge + b.age
  const ko = still ? 0 : b.collapse
  const age = still || !(b.resting || b.act === 2) ? 1000 : b.age - b.plates.at
  const phase = still ? -100 : b.phase
  const aim = T.MathUtils.clamp((g.p.x - b.center.x) / 9, -1, 1)
  const side = Math.sign(b.impact.x) || (b.damage % 2 ? 1 : -1)
  const load = pulse(age, 0, 66, 74, 96)
  const press = pulse(age, 74, 96, 109, 163)
  const hit = pulse(h, 0, 10, 14, 55)
  const recoil = pulse(h, 10, 34, 41, 81)
  const form = b.act + (b.switching && !still ? rise(h, 5, 56) : 0)
  const panic = 1 - Math.abs(2 - form)
  const last = rise(form, 2, 3)
  const blink = still ? 0 : 1 - rise(Math.abs((b.age % 337) - 246), 0, 11)
  const injured = b.damage - Number(b.contactAge < 0)
  return { b, h, intro, ko, age, phase, aim, side, load, press, hit, recoil, panic, last, blink, injured }
}
