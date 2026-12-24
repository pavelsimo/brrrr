import * as T from 'three'
import { roundedBox } from './batch.ts'
import { amber, mint, bright, tau, add } from './geometry.ts'

const samples = 20
const widths = [-1, -0.28, 0, 0.28, 1]
const interval = 1 / 60

// Two tapered exhaust ribbons in one draw. Keep the samples on a fixed time
// grid, independent of how often the renderer runs.
export class Exhaust {
  private positions = new T.BufferAttribute(new Float32Array(samples * 2 * widths.length * 3), 3)
  private colors = new T.BufferAttribute(new Float32Array(samples * 2 * widths.length * 4), 4)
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
        for (let j = 0; j < widths.length - 1; j++) {
          const a = (wing * samples + i) * widths.length + j
          const b = a + widths.length
          indices.push(a, a + 1, b, a + 1, b + 1, b)
        }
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
      blending: T.AdditiveBlending,
    })
    material.forceSinglePass = true
    this.mesh = new T.Mesh(geometry, material)
    this.mesh.frustumCulled = false
  }
  clear() {
    this.mesh.visible = false
    this.previous = -1
  }
  update(fins: T.Object3D, camera: T.Camera, t: number, thrust: number, tint: number) {
    fins.updateWorldMatrix(true, false)
    const reset = this.previous < 0 || t < this.previous || t - this.previous > 0.15
    if (reset) this.next = t + interval
    const radius = 0.196 * thrust
    const count = 8 + Math.min(1, thrust) * 11
    this.tint.setHex(tint)
    let k = 0
    for (const { side, tip, points, last } of this.histories) {
      // Local to the banked, extending control fins, at the nozzle exit.
      tip.set(side * 0.753, 0.062, -0.567).applyMatrix4(fins.matrixWorld)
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
        for (const edge of widths) {
          this.positions.setXYZ(
            k,
            p.x + edge * this.axis.x,
            p.y + edge * this.axis.y,
            p.z + edge * this.axis.z,
          )
          const strength = edge ? 1.65 : 3.2
          const heat = edge ? 0 : 0.92 * fade * fade
          this.colors.setXYZW(
            k++,
            this.tint.r * strength + heat,
            this.tint.g * strength + heat,
            this.tint.b * strength + heat,
            Math.abs(edge) === 1 ? 0 : edge ? 0.54 * fade : fade,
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
  private wave = {
    contact: { value: new T.Vector2() },
    extent: { value: new T.Vector2() },
    tint: { value: new T.Color() },
    fade: { value: 0 },
  }
  private rim = add(
    this.root,
    new T.Mesh(
      new T.RingGeometry(0.58, 1.08, 64).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.wave,
        vertexShader: `
          uniform vec2 contact;
          varying vec2 deck, radial;
          void main(){
            radial = position.xz;
            deck = contact + (mat3(modelMatrix) * position).xz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
          }
        `,
        fragmentShader: `
          uniform vec2 extent;
          uniform vec3 tint;
          uniform float fade;
          varying vec2 deck, radial;
          void main(){
            vec2 margin = extent - abs(deck);
            float edge = extent.y > 0. ? min(margin.x,margin.y) : extent.x - length(deck);
            float d = 1. - length(radial);
            float aa = max(.005, .55 * fwidth(d));
            float crest = 1. - smoothstep(.04-aa,.04+aa,abs(d));
            float glow = 1. - smoothstep(0.,.36,abs(d) * (d < 0. ? 5. : 1.));
            float alpha = smoothstep(.08,.26,edge) * fade * (.65*crest + .35*glow);
            gl_FragColor = vec4(mix(tint,vec3(1.),.4*crest*fade),alpha);
            #include <colorspace_fragment>
          }
        `,
      }),
    ),
  )
  private sparks = add(this.root, new T.InstancedMesh(new T.OctahedronGeometry(1), bright(0xffffff, 1.7), 32))
  constructor() {
    this.sparks.frustumCulled = false
  }
  clear() {
    this.root.visible = false
    this.stamp = -1
  }
  update(
    position: T.Vector3,
    event: number,
    age: number,
    impact: number,
    gathered: boolean,
    perfect = false,
    surface?: import('./course.ts').Surface,
  ) {
    const duration = perfect ? 0.48 : 0.34
    this.sparks.count = perfect ? 32 : 24
    if (age >= duration || age < 0) return this.clear()
    this.root.visible = true
    const contact = this.wave.contact.value
    if (this.stamp !== event) {
      this.stamp = event
      this.root.position.copy(position)
      if (surface) {
        // A lip catch can leave 07's centre just beyond the supporting face.
        contact.set(position.x - surface.x, position.z + surface.z)
        if (surface.w) {
          contact.x = T.MathUtils.clamp(contact.x, -surface.w / 2, surface.w / 2)
          contact.y = T.MathUtils.clamp(contact.y, -surface.d! / 2, surface.d! / 2)
        } else contact.clampLength(0, surface.r)
      }
      this.wave.tint.value.setHex(gathered ? mint : 0xffaf3a)
      const tint = new T.Color()
      for (let i = 0; i < this.sparks.count; i++)
        this.sparks.setColorAt(
          i,
          tint.setHex(perfect ? (i % 2 ? mint : amber) : i % 3 ? (gathered ? mint : amber) : 0xffefb5),
        )
      this.sparks.instanceColor!.needsUpdate = true
    }
    // Keep the contact in platform space as pistons rise and pads expand.
    // Only the ground wave is masked. Airborne shards can clear the lip.
    this.rim.visible = !!surface
    if (surface) {
      this.root.position.set(surface.x + contact.x, surface.y + 0.075, -surface.z + contact.y)
      if (surface.w) this.wave.extent.value.set(surface.w / 2, surface.d! / 2)
      else this.wave.extent.value.set(surface.r, 0)
    }
    const u = age / duration
    const reach = (perfect ? 1.38 : 1) * (1.1 + 1.65 * impact)
    const burst = reach * (1 - (1 - u) ** 3)
    this.rim.scale.setScalar(0.6 + reach * (1 - (1 - u) ** 4))
    this.wave.fade.value = 1 - T.MathUtils.smoothstep(u, 0.12, 0.86)
    for (let i = 0; i < this.sparks.count; i++) {
      const angle = tau * (i / this.sparks.count + (perfect ? 0 : 0.031 * Math.sin(i * 37)))
      const weight = 0.82 + 0.32 * Math.cos(i * 13.9)
      const r = 0.43 + burst * weight
      const h = 4 * u * (1 - u) * (0.5 + 0.36 * Math.sin(i * 17)) * (impact + 0.34)
      this.mat
        .makeRotationY(angle)
        .scale(
          this.scale
            .set(perfect ? 0.14 : 0.087, 0.085, (perfect ? 0.66 : 0.39) * weight)
            .multiplyScalar(1 - u),
        )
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

// The shield copies and companion packs are holograms, so the floor and
// the player's real formation remain visible through each projected body.
export function holograms() {
  const mesh = new T.InstancedMesh(
    roundedBox(0.394, 0.325, 0.322, 0.091),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: { copies: { value: 0 } },
      vertexShader: `
        uniform float copies;
        varying vec3 local,tint;
        varying float edge, streak;
        void main(){
          local = position/vec3(.197,.1625,.161);
          tint = instanceColor;
          streak = step(copies,float(gl_InstanceID));
          vec4 eye = modelViewMatrix*instanceMatrix*vec4(position,1.);
          vec3 n = normalMatrix*normal;
          edge = pow(1.-clamp(dot(n,-normalize(eye.xyz)),0.,1.),1.8);
          gl_Position = projectionMatrix*eye;
        }
      `,
      fragmentShader: `
        varying vec3 local,tint;
        varying float edge, streak;
        void main(){
          vec3 p = abs(local);
          float panel = smoothstep(.83,.96,p.z)*(1.-smoothstep(.48,.63,p.y));
          float eyes = panel*(1.-smoothstep(.10,.167,abs(p.x-.327)))*(1.-smoothstep(.22,.38,p.y));
          float crown = smoothstep(.89,.99,local.y)*(1.-smoothstep(.06,.13,abs(p.x-.293)));
          float shade = (.42+.33*local.y)*(1.-.91*panel);
          vec3 col = tint*(shade+crown*.87+edge*2.+eyes*1.65)+eyes*.61;
          float alpha = min(.91,.42+.45*edge+.41*eyes+.13*crown);
          gl_FragColor = mix(vec4(col,alpha),vec4(tint,.71),streak);
          #include <colorspace_fragment>
        }
      `,
    }),
    112,
  )
  mesh.setColorAt(0, new T.Color())
  return mesh
}
