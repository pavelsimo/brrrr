import * as T from 'three'
import { roundedBox, Scenery } from './batch.ts'
import type { Point } from './course.ts'
export { batch } from './batch.ts'
export const tau = Math.PI * 2
export const mint = 0x65ffdc,
  rose = 0xff5187,
  amber = 0xff9034,
  gold = 0xffc258,
  ice = 0x85e9ff
// Point lights along the course have a finite range. Outside it Three's
// attenuation is exactly zero, so skip the entire specular calculation.
const lighting = T.ShaderChunk.lights_fragment_begin.replace(
  /getPointLightInfo\([^;]+;[\s\S]*?RE_Direct\([^;]+;/,
  `if (pointLight.distance == 0. || distance(pointLight.position, geometryPosition) < pointLight.distance) {
    $&
  }`,
)
// SwiftShader spends more time branching per pixel than evaluating the
// lights directly. Keep Three's original loop there. Probe once per renderer.
const useLightBounds = new WeakMap<T.WebGLRenderer, boolean>()
export function localLights(shader: T.WebGLProgramParametersWithUniforms, renderer: T.WebGLRenderer) {
  if (!useLightBounds.has(renderer)) {
    const gl = renderer.getContext()
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    useLightBounds.set(renderer, !info || !/SwiftShader/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))
  }
  if (!useLightBounds.get(renderer)) return
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lighting)
}
export function metal(color: number, metalness = 0.5, roughness = 0.32) {
  const mat = new T.MeshStandardMaterial({ color, metalness, roughness })
  mat.onBeforeCompile = localLights
  return mat
}
export const bright = (color: number, strength = 1) =>
  new T.MeshBasicMaterial({ fog: false, color: new T.Color(color).multiplyScalar(strength) })
export const steel = metal(0x324766, 0.55, 0.44),
  black = metal(0x0b1628),
  copper = metal(0xb25428, 0.8),
  cream = metal(0xb9ad96, 0.28)
export const world = (p: Point) => new T.Vector3(p.x, p.y, -p.z)
export const add = <O extends T.Object3D>(group: T.Object3D, obj: O, x = 0, y = 0, z = 0) => {
  obj.position.set(x, y, z)
  group.add(obj)
  return obj
}
export const box = (
  g: T.Object3D,
  mat: T.Material,
  w: number,
  h: number,
  d: number,
  x = 0,
  y = 0,
  z = 0,
  r = 0,
) => {
  const create = () => (r ? roundedBox(w, h, d, r) : new T.BoxGeometry(w, h, d))
  const geo = g instanceof Scenery ? g.template(`box:${w}:${h}:${d}:${r}`, create) : create()
  return add(g, new T.Mesh(geo, mat), x, y, z)
}
export const drum = (g: T.Object3D, mat: T.Material, r: number, h: number, y: number, n = 64) => {
  const create = () => new T.CylinderGeometry(r, r, h, n)
  const geo = g instanceof Scenery ? g.template(`drum:${r}:${h}:${n}`, create) : create()
  return add(g, new T.Mesh(geo, mat), 0, y)
}
export const hoop = (g: T.Object3D, mat: T.Material, r: number, t: number, y = 0, flat = true) => {
  const create = () => new T.TorusGeometry(r, t, 8, 64)
  const geo = g instanceof Scenery ? g.template(`hoop:${r}:${t}`, create) : create()
  const mesh = add(g, new T.Mesh(geo, mat), 0, y)
  if (flat) mesh.rotation.x = Math.PI / 2
  return mesh
}
export function gradient(shadow = false) {
  const cvs = document.createElement('canvas')
  cvs.width = cvs.height = 128
  const ctx = cvs.getContext('2d')!,
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [t, a] of shadow
    ? [
        [0, 1],
        [0.5, 0.87],
        [1, 0],
      ]
    : [
        [0, 1],
        [0.15, 0.62],
        [0.4, 0.22],
        [0.65, 0.07],
        [1, 0],
      ])
    grad.addColorStop(t, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(cvs)
}
export const soft = gradient(),
  shade = gradient(true)
export function halo(g: T.Object3D, col: number, size: number, opacity: number, x = 0, y = 0, z = 0) {
  const s = add(
    g,
    new T.Sprite(
      new T.SpriteMaterial({
        map: soft,
        color: col,
        blending: T.AdditiveBlending,
        opacity,
        transparent: true,
        depthWrite: false,
      }),
    ),
    x,
    y,
    z,
  )
  s.scale.setScalar(size)
  return s
}
