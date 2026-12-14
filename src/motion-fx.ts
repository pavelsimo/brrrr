import * as T from 'three'
import { amber, mint, bright, tau, add } from './geometry.ts'

const samples = 20
const interval = 1 / 60

// Two tapered exhaust ribbons in one draw. Keep the samples on a fixed time
// grid, independent of how often the renderer runs.
export class Exhaust {
  private positions = new T.BufferAttribute(new Float32Array(samples * 2 * 3 * 3), 3)
  private colors = new T.BufferAttribute(new Float32Array(samples * 2 * 3 * 4), 4)
  private histories = [-1, 1].map((side) => ({
    side,
    points: Array.from({ length: samples }, () => new T.Vector3()),
    last: new T.Vector3(),
    tip: new T.Vector3(),
  }))
  private previous = -1
  private next = 0
  private tint = new T.Color()
  private axis = new T.Vector3()
  private sight = new T.Vector3()
  mesh: T.Mesh
  constructor() {
    const indices = []
    for (let wing = 0; wing < 2; wing++) {
      for (let i = 0; i < samples - 1; i++) {
        const a = (wing * samples + i) * 3
        indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4)
      }
    }
    const geometry = new T.BufferGeometry().setIndex(indices)
    geometry.setAttribute('position', this.positions.setUsage(T.DynamicDrawUsage))
    geometry.setAttribute('color', this.colors.setUsage(T.DynamicDrawUsage))
    const material = new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
    })
    material.forceSinglePass = true
    this.mesh = new T.Mesh(geometry, material)
    this.mesh.frustumCulled = false
  }
  clear() {
    this.mesh.visible = false
    this.previous = -1
  }
  update(hull: T.Object3D, camera: T.Camera, t: number, thrust: number, tint: number) {
    hull.updateWorldMatrix(true, false)
    const reset = this.previous < 0 || t < this.previous || t - this.previous > 0.15
    if (reset) this.next = t + interval
    const radius = 0.145 * thrust
    const count = 8 + Math.min(1, thrust) * 11
    this.tint.setHex(tint)
    let k = 0
    for (const { side, tip, points, last } of this.histories) {
      tip.set(side * 0.74, -0.3, 0.39).applyMatrix4(hull.matrixWorld)
      if (reset) for (const p of points) p.copy(tip)
      for (let sample = this.next; sample <= t; sample += interval) {
        const p = points.pop()!
        points.splice(1, 0, p.lerpVectors(last, tip, (sample - this.previous) / (t - this.previous)))
      }
      points[0].copy(tip)
      last.copy(tip)
      for (let j = 0; j < samples; j++) {
        const p = points[j]
        const fade = Math.max(0, 1 - j / count)
        this.sight.subVectors(camera.position, p)
        this.axis
          .subVectors(points[Math.max(0, j - 1)], points[Math.min(samples - 1, j + 1)])
          .cross(this.sight)
          .setLength(radius * fade)
        for (let edge = -1; edge <= 1; edge++) {
          this.positions.setXYZ(
            k,
            p.x + edge * this.axis.x,
            p.y + edge * this.axis.y,
            p.z + edge * this.axis.z,
          )
          const strength = edge ? 1 : 2.4
          this.colors.setXYZW(
            k++,
            this.tint.r * strength,
            this.tint.g * strength,
            this.tint.b * strength,
            edge ? 0 : fade,
          )
        }
      }
    }
    while (this.next <= t) this.next += interval
    this.colors.needsUpdate = this.positions.needsUpdate = true
    this.previous = t
    this.mesh.visible = true
  }
}

export class Touchdown {
  root = new T.Group()
  private mat = new T.Matrix4()
  private scale = new T.Vector3()
  private stamp = -1
  private rim = add(
    this.root,
    new T.Mesh(
      new T.RingGeometry(0.91, 1, 48),
      new T.MeshBasicMaterial({ color: 0xffe691, transparent: true, depthWrite: false }),
    ),
  )
  private sparks = add(this.root, new T.InstancedMesh(new T.OctahedronGeometry(1), bright(0xffffff, 1.7), 24))
  constructor() {
    this.rim.rotation.x = -Math.PI / 2
    this.sparks.frustumCulled = false
  }
  clear() {
    this.root.visible = false
    this.stamp = -1
  }
  update(position: T.Vector3, event: number, age: number, impact: number, gathered: boolean) {
    if (age >= 0.34 || age < 0) return this.clear()
    this.root.visible = true
    if (this.stamp !== event) {
      this.stamp = event
      this.root.position.copy(position)
      this.root.position.y += 0.09
      this.rim.material.color.setHex(gathered ? mint : 0xffe691)
      const tint = new T.Color()
      for (let i = 0; i < 24; i++)
        this.sparks.setColorAt(i, tint.setHex(i % 3 ? (gathered ? mint : amber) : 0xffefb5))
      this.sparks.instanceColor!.needsUpdate = true
    }
    const u = age / 0.34
    const burst = (1 - (1 - u) ** 3) * (1.1 + 1.65 * impact)
    this.rim.scale.setScalar(0.42 + burst)
    this.rim.material.opacity = (1 - u) ** 2
    for (let i = 0; i < 24; i++) {
      const angle = tau * (i / 24 + 0.031 * Math.sin(i * 37))
      const weight = 0.82 + 0.32 * Math.cos(i * 13.9)
      const r = 0.43 + burst * weight
      const h = Math.sin(Math.PI * u) * (0.36 + 0.32 * Math.sin(i * 17)) * (impact + 0.34)
      this.mat
        .makeRotationY(angle)
        .scale(this.scale.set(0.073, 0.076, 0.31 * weight).multiplyScalar(1 - u))
        .setPosition(Math.sin(angle) * r, h, Math.cos(angle) * r)
      this.sparks.setMatrixAt(i, this.mat)
    }
    this.sparks.instanceMatrix.needsUpdate = true
  }
}

// Narrow, tapered glints sweep out of the peripheral view during a boost.
// Use the race clock directly, with no particles or history to simulate.
export class Slipstream {
  private material = new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { time: { value: 0 }, strength: { value: 0 }, lean: { value: 0 } },
    vertexShader: `
      uniform float time, strength, lean;
      varying float glow;
      void main() {
        float i = position.z;
        float phase = fract(i * .857 + time * (1.34 + fract(i * .431)));
        float angle = i * 2.39996;
        vec2 axis = vec2(cos(angle),sin(angle));
        vec2 normal = vec2(-axis.y,axis.x);
        float extent = .18 + .21 * fract(i * .731);
        float radius = .6 + .88 * phase * phase + position.x * extent;
        vec2 offset = vec2(lean * .2, -.08);
        vec2 point = mix(offset,axis,radius) + normal * position.y * .004;
        gl_Position = vec4(point,0.,1.);
        glow = strength * smoothstep(.16,.71,phase) * (.11 + .23 * fract(i * .621)) * (1. - abs(position.x - .8));
      }
    `,
    fragmentShader: `
      varying float glow;
      void main(){
        gl_FragColor=vec4(.71,.91,1.,glow);
        #include <colorspace_fragment>
      }
    `,
  })
  mesh: T.Mesh
  constructor() {
    const vertices = []
    for (let i = 0; i < 64; i++) vertices.push(0, 0, i, 1, -1, i, 1, 1, i)
    const geometry = new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute(vertices, 3),
    )
    this.mesh = new T.Mesh(geometry, this.material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 20
  }
  update(time: number, strength: number, lean: number) {
    this.mesh.visible = strength > 0.02
    this.material.uniforms.time.value = time
    this.material.uniforms.strength.value = strength
    this.material.uniforms.lean.value = lean
  }
}

// Draw after opaque scenery but before 07. The reverse depth test leaves a
// compact locator only where a foreground surface covers the player.
export function bossLocator() {
  const icon = document.createElement('canvas')
  icon.width = icon.height = 128
  const ctx = icon.getContext('2d')!
  ctx.fillStyle = '#0a1427'
  ctx.strokeStyle = '#fff6dc'
  ctx.lineWidth = 7
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.roundRect(11, 38, 106, 47, 10)
  ctx.stroke()
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(21, 27, 86, 69, 16)
  ctx.stroke()
  ctx.fill()
  ctx.fillStyle = '#ffae3c'
  ctx.beginPath()
  ctx.roundRect(28, 34, 72, 55, 10)
  ctx.fill()
  ctx.strokeStyle = '#10172a'
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.roundRect(40, 47, 17, 29, 5)
  ctx.moveTo(67, 47)
  ctx.lineTo(87, 47)
  ctx.lineTo(74, 79)
  ctx.stroke()
  const map = new T.CanvasTexture(icon)
  map.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      fog: false,
      depthWrite: false,
      depthFunc: T.GreaterDepth,
      transparent: false,
      alphaTest: 0.45,
    }),
  )
  sprite.scale.setScalar(2.22)
  sprite.renderOrder = 10
  return sprite
}
