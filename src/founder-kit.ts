import * as T from 'three'
import { roundedBox } from './batch.ts'
import type { Game } from './sim.ts'

export const tau = Math.PI * 2
export const sides = [-1, 1]
export const rise = T.MathUtils.smoothstep
export const pulse = (t: number, a: number, b: number, c: number, d: number) =>
  rise(t, a, b) * (1 - rise(t, c, d))
export const steel = 0x455679,
  black = 0x090d20,
  graphite = 0x1d2541,
  silver = 0xd5e6f4
export const brass = 0xffb03f,
  copper = 0xf37832,
  enamel = 0xe22334
export const light = (hex: number) => hex + 0x1000000
export const glass = (hex: number) => hex + 0x2000000
export const white = light(0xffefd0),
  aqua = light(0x56ffef),
  ember = light(0xff6419)
export type Part = T.Group
export type Point = [number, number, number]

export function joint(parent: Part, name: string, x = 0, y = 0, z = 0) {
  const part = new T.Group()
  part.name = name
  part.position.set(x, y, z)
  parent.add(part)
  return part
}

// Numeric swatches are only consumed during the bake. Every articulated
// part gets one draw, including all its ceramic, gilt and luminous surfaces.
const swatches = new Map<number, T.MeshStandardMaterial>()
function cast(g: Part, color: number, geo: T.BufferGeometry, x: number, y: number, z: number) {
  let mat = swatches.get(color)
  if (!mat) {
    mat = new T.MeshStandardMaterial({ color: color & 0xffffff })
    mat.name =
      color >= 0x2000000
        ? 'Crystal'
        : color >= 0x1000000
          ? 'Glow'
          : color === black
            ? 'Visor'
            : color === steel || color === graphite
              ? 'Graphite'
              : color === silver
                ? 'Titanium'
                : color === brass || color === copper
                  ? 'Gilt'
                  : 'Enamel'
    swatches.set(color, mat)
  }
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  g.add(m)
  return m
}

export { bakeJoints } from './guardian-bake.ts'

export function block(
  g: Part,
  c: number,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  r = 0,
) {
  return cast(g, c, r ? roundedBox(w, h, d, r) : new T.BoxGeometry(w, h, d), x, y, z)
}
export function oval(
  g: Part,
  c: number,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  n = 16,
) {
  const m = cast(g, c, new T.SphereGeometry(1, n, Math.max(6, n / 2)), x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function ring(g: Part, c: number, r: number, t: number, x: number, y: number, z: number, n = 28) {
  return cast(g, c, new T.TorusGeometry(r, t, 6, n), x, y, z)
}
export function can(
  g: Part,
  c: number,
  top: number,
  bottom: number,
  h: number,
  x: number,
  y: number,
  z: number,
  n = 16,
) {
  return cast(g, c, new T.CylinderGeometry(top, bottom, h, n), x, y, z)
}
export function dial(g: Part, c: number, r: number, d: number, x: number, y: number, z: number, n = 16) {
  const m = can(g, c, r, r, d, x, y, z, n)
  m.rotation.x = Math.PI / 2
  return m
}
export function rod(g: Part, c: number, r: number, start: Point, end: Point, tip = r, n = 10) {
  const a = new T.Vector3(...start),
    b = new T.Vector3(...end)
  const v = a.clone().lerp(b, 0.5)
  const m = can(g, c, tip, r, a.distanceTo(b), v.x, v.y, v.z, n)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize())
  return m
}
export function wire(g: Part, c: number, r: number, points: Point[], n = 16) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  return cast(g, c, new T.TubeGeometry(curve, n, r, 8), 0, 0, 0)
}

// Deep, bevelled profiles. The origin of the outline is also its pivot.
export function plate(
  g: Part,
  c: number,
  outline: number[][],
  d: number,
  x: number,
  y: number,
  z: number,
  s = 1,
  r = 0.045,
) {
  const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x * s, y)))
  const geo = new T.ExtrudeGeometry(shape, {
    depth: d,
    bevelSize: r,
    bevelThickness: r,
    bevelSegments: 1,
    bevelEnabled: r > 0,
  })
  geo.translate(0, 0, -0.5 * d)
  return cast(g, c, geo, x, y, z)
}

// Loft elliptical stations along the long axis. In each section set the
// width, height, and an independent centerline for the spine of the shell.
export function hull(g: Part, c: number, stations: number[][], n = 24, exponent = 1) {
  const pos: number[] = [],
    indices: number[] = []
  const round = (f: number) => Math.sign(f) * Math.abs(f) ** exponent
  for (let j = 0; j < stations.length; j++) {
    const [z, w, h, y = 0, x = 0] = stations[j]
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n
      pos.push(x + w * round(Math.cos(a)), y + h * round(Math.sin(a)), z)
      if (!j) continue
      const k = j * n + i,
        l = j * n + ((i + 1) % n)
      indices.push(k - n, l - n, k, k, l - n, l)
    }
  }
  const last = (stations.length - 1) * n
  for (let i = 1; i < n - 1; i++) indices.push(0, i + 1, i, last, last + i, last + i + 1)
  const geo = new T.BufferGeometry().setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.computeVertexNormals()
  return cast(g, c, geo, 0, 0, 0)
}

export type Rig = {
  root: Part
  head: Part
  wings: Part[]
}
export type Pose = {
  game: Game
  t: number
  time: number
  still: boolean
  opening: number
  hit: number
  recoil: number
  shock: number
  close: number
  side: number
  aim: number
  near: number
  load: number
  drive: number
  panic: number
  over: number
  damage: number
  fall: number
  burst: number
}
export type Sculpt = (rig: Rig) => (pose: Pose) => void
