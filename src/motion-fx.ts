import * as T from 'three'
import { roundedBox } from './batch.ts'
import { amber, mint, add } from './geometry.ts'
import { trails, type Trail } from './crystals.ts'
import { section, type Slide } from './slides.ts'
import type { Overclock } from './overclock.ts'
import type { Game } from './sim.ts'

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
  private reach = 1
  private power = new Float32Array(samples)
  private tint = new T.Color()
  private gradient: T.Color[] = []
  private plume = new T.Color()
  set trail(name: Trail) {
    this.gradient = name === 'Adaptive' ? [] : trails[name].colors.map((hex) => new T.Color(hex))
  }
  private axis = new T.Vector3()
  private across = new T.Vector3()
  private center = new T.Vector3()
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
  update(
    fins: T.Object3D,
    camera: T.Camera,
    t: number,
    thrust: number,
    tint: number,
    reach = 1,
    twin?: T.Matrix4,
  ) {
    fins.updateWorldMatrix(true, false)
    const reset = this.previous < 0 || t < this.previous || t - this.previous > 0.15
    // Let new samples fill the longer plume on exit. Expanding it faster
    // than the sampling rate would bring the old bend back into view.
    this.reach = reset ? reach : Math.min(reach, this.reach + (t - this.previous) * 2.5)
    // Store power at emission. Cutting the motors lets the old plume drift
    // away, and re-ignition can't relight a vertical ribbon above the deck.
    if (reset) {
      this.next = t + interval
      this.power.fill(thrust)
    }
    for (let sample = this.next; sample <= t; sample += interval) {
      this.power.copyWithin(2, 1)
      this.power[1] = T.MathUtils.lerp(this.power[0], thrust, (sample - this.previous) / (t - this.previous))
    }
    this.power[0] = thrust
    let k = 0
    for (const { side, tip, points, last } of this.histories) {
      // Warp Split hands one plume to the nozzle under the mint leader.
      if (twin && side < 0) {
        this.tint.setHex(mint)
        tip.set(0, -0.42, 0).applyMatrix4(twin)
      } else {
        this.tint.setHex(tint)
        tip.set(side * 0.753, 0.062, -0.567).applyMatrix4(fins.matrixWorld)
      }
      if (reset) for (const p of points) p.copy(tip)
      for (let sample = this.next; sample <= t; sample += interval) {
        const p = points[samples - 1]
        points.copyWithin(2, 1)
        points[1] = p.lerpVectors(last, tip, (sample - this.previous) / (t - this.previous))
      }
      points[0].copy(tip)
      last.copy(tip)
      this.across.setFromMatrixColumn(camera.matrixWorld, 0)
      for (let j = 0; j < samples; j++) {
        const power = this.power[j]
        const count = (8 + Math.min(1, power) * 11) * this.reach
        const fade = Math.max(0, 1 - j / count) * T.MathUtils.smoothstep(power, 0, 0.46)
        const a = points[Math.max(0, j - 1)]
        const b = points[Math.min(samples - 1, j + 1)]
        const p = this.center.copy(points[j])
        if (j) p.multiplyScalar(0.5).addScaledVector(a, 0.25).addScaledVector(b, 0.25)
        this.sight.subVectors(camera.position, p)
        // The projected tangent can reverse during a roll or pitch through
        // the eye. Keep the two edges on their own sides of the strip.
        this.axis.subVectors(a, b).cross(this.sight)
        if (this.axis.dot(this.across) < 0) this.axis.negate()
        if (this.axis.lengthSq() > 0.00001) this.across.copy(this.axis).normalize()
        this.axis.copy(this.across).multiplyScalar(0.196 * power * fade)
        // Keep the nozzle's boost cue and the split leader's mint signal.
        const color = this.plume.copy(this.tint)
        if (j && this.gradient.length && !(twin && side < 0)) {
          const stop = Math.min(1, (j - 1) / (count * 0.66)) * (this.gradient.length - 1)
          color.copy(this.gradient[Math.floor(stop)]).lerp(this.gradient[Math.ceil(stop)], stop % 1)
        }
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
            color.r * strength + heat,
            color.g * strength + heat,
            color.b * strength + heat,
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

// The two jet washes share a local frame. +Z points back down the approach.
// The hot print stays on the deck. Flecks thrown clear can sail over the rim.
export class Touchdown {
  root = new T.Group()
  private stamp = -1
  private contact = new T.Vector2()
  private plane = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  private patch = new T.PlaneGeometry(1, 1, 12, 10)
  private wave = {
    contact: { value: this.contact },
    curved: { value: false },
    extent: { value: new T.Vector2() },
    tint: { value: new T.Color() },
    age: { value: 0 },
    force: { value: 0 },
    speed: { value: 0 },
    tight: { value: 0 },
    seed: { value: 0 },
  }
  private wash = add(
    this.root,
    new T.Mesh(
      this.plane,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: this.wave,
        vertexShader: `
          uniform vec2 contact;
          uniform bool curved;
          varying vec2 deck, local;
          void main(){
            local = position.xz * vec2(length(modelMatrix[0].xyz), length(modelMatrix[2].xyz));
            deck = curved ? uv : contact + (mat3(modelMatrix) * position).xz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
          }
        `,
        fragmentShader: `
          uniform vec2 extent;
          uniform vec3 tint;
          uniform float age, force, speed, tight;
          varying vec2 deck, local;
          void main(){
            vec2 margin = extent - abs(deck);
            float edge = extent.y > 0. ? min(margin.x,margin.y) : extent.x - length(deck);
            float life = age / (.23 + .13 * force);
            float front = 1. - pow(max(0.,1. - life), 3.);
            vec2 p = vec2(abs(local.x),local.y);
            // The outside edge curls aft as the suspension drives forward.
            float reach = .41 + (1. + 1.53 * force - .67 * tight) * front;
            float x = (p.x - .27) / reach;
            float lead = (.55 + speed * 1.75) * front;
            float sweep = (.72 + speed * 1.3 + .56 * tight) * front;
            float arc = p.y + lead - x*x*(sweep+lead);
            float envelope = smoothstep(-.08,.38,x) * (1.-smoothstep(.59,1.,x));
            float d = abs(arc) / (.21 + .6*max(0.,x));
            float crest = 1. - smoothstep(.08,.36, d);
            float heat = 1. - smoothstep(0.,1.55, d);
            float echo = 1. - smoothstep(.0,.11,abs(arc-.5*x-.14));
            float spray = envelope * (crest + .54*heat + .65*echo);
            // A pair of narrow, longer tread marks when gathered.
            float line = abs(p.x - .54 - .14*p.y);
            float skid = (1.-smoothstep(.02,.13,line)) * (.35+.65*tight)
                       * smoothstep(-lead-.12,-lead+.5,p.y) * (1.-smoothstep(0.,.78,p.y));
            float flash = (1.-smoothstep(0.,.32,life)) * (1.-smoothstep(.31,1.55,length(p)));
            float fade = (1.-smoothstep(.2,1.,life)) * smoothstep(.035,.2,edge);
            vec3 col = tint * (spray + skid + flash) + vec3(.82,.86,1.) * (envelope*crest+flash);
            gl_FragColor = vec4(col,fade * (.5+force));
            #include <colorspace_fragment>
          }
        `,
      }),
    ),
  )
  private sparks = add(
    this.root,
    new T.InstancedMesh(
      new T.PlaneGeometry(),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: this.wave,
        vertexShader: `
          uniform float age, force, speed, tight, seed;
          varying vec2 uvSpark;
          varying float fade, heat;
          void main(){
            float i = float(gl_InstanceID);
            float side = mod(i,2.)*2.-1.;
            float k = i + seed * 71.;
            vec3 spray = fract((k*k+k) * vec3(.1329,.3287,.7419));
            float a = spray.x, b = spray.y, c = spray.z;
            float t = max(0.,age-(i<6. ? 0. : c*.047));
            float power = .52 + .56*force;
            float life = t / (.16 + .17*b + .09*force);
            float jet = step(.67,c);
            // A tight pack cuts a long groove, a wide pack kicks sideways.
            vec3 v = vec3(side*(3.+11.*c)*(1.-tight*.35),
                          1.1 + 6.3*b,
                          (a-.39)*12. + speed*(2.+4.*tight)) * power;
            vec3 p = vec3(side*.43,.08,0.) + v*t;
            p.y -= 18.*t*t;
            vec4 eye = modelViewMatrix*vec4(p,1.);
            vec2 dir = (mat3(modelViewMatrix)*(v-vec3(0.,36.*t,0.))).xy;
            float len = length(dir);
            dir /= max(len,.001);
            fade = smoothstep(-.2,.06,p.y) * (1.-smoothstep(.28,1.,life)) * smoothstep(0.,.012,t);
            float trail = min(1.85,.13+len*(.021+.075*jet)) * (1.-.7*life);
            vec2 size = vec2(max(.08,trail),.078+.091*b+.052*jet)*(.56+.54*power);
            eye.xy += mat2(dir,vec2(-dir.y,dir.x))*(size*position.xy);
            uvSpark = uv;
            heat = .28+.72*b;
            gl_Position = projectionMatrix*eye;
          }`,
        fragmentShader: `
          uniform vec3 tint;
          varying vec2 uvSpark;
          varying float fade, heat;
          void main(){
            float w = uvSpark.x;
            float d = abs(2.*uvSpark.y-1.) + abs(w-.72)*(w<.72 ? 1.39 : 3.58);
            float core = 1.-smoothstep(.07,.61,d);
            float glow = 1.-smoothstep(.2,1.,d);
            gl_FragColor = vec4(tint*2.35 + vec3(core*heat*1.6),fade*(core+.46*glow));
            #include <colorspace_fragment>
          }`,
      }),
      40,
    ),
  )
  constructor() {
    this.sparks.frustumCulled = false
    this.wash.frustumCulled = false
  }
  // Sample a short section of bank or slide once at contact. Vertices are
  // in the incoming rider's frame, UVs measure distance to the track edges.
  private conform(track: Slide | Overclock) {
    const { position: origin, rotation } = this.root
    const { attributes, parameters } = this.patch
    const { widthSegments: cols, heightSegments: rows } = parameters
    const bank = 'floor' in track
    const width = bank ? 5.5 : track.width * 0.5
    const start = Math.max(-origin.z - 5, bank ? track.start : track.z)
    const end = Math.min(-origin.z + 5, bank ? track.start + track.lip : track.end)
    const sin = Math.sin(rotation.y),
      cos = Math.cos(rotation.y)
    this.wave.extent.value.set(width, (end - start) / 2)
    this.wash.geometry = this.patch
    this.wash.scale.setScalar(1)
    for (let row = 0, i = 0; row <= rows; row++) {
      const z = T.MathUtils.lerp(end, start, row / rows)
      const dz = -z - origin.z
      const slice = bank ? undefined : section(track, z)
      const center = bank ? track.center(z - track.start) : slice!.x
      for (let col = 0; col <= cols; col++, i++) {
        const x = width * ((2 * col) / cols - 1)
        const dx = center + x - origin.x
        const y = bank ? track.floor(z - track.start, x) : section(track, z, center + x).y
        attributes.position.setXYZ(i, cos * dx - sin * dz, y + 0.08 - origin.y, sin * dx + cos * dz)
        attributes.uv.setXY(i, x, z - (start + end) / 2)
      }
    }
    attributes.position.needsUpdate = attributes.uv.needsUpdate = true
  }
  clear() {
    this.root.visible = false
    this.stamp = -1
  }
  update(g: Game, event: number, age: number, impact: number, perfect: boolean, low: boolean) {
    const hit = g.touchdown
    const force = Math.min(1.7, impact + (perfect ? 0.36 : 0))
    if (!hit || age < 0 || age > 0.33 + 0.09 * force) return this.clear()
    const { contact, wave } = this
    if (this.stamp !== event) {
      this.stamp = event
      const { vx, vz, tight, surface } = hit
      this.root.rotation.y = Math.atan2(-vx, vz)
      wave.force.value = force
      wave.speed.value = T.MathUtils.clamp(Math.hypot(vx, vz) / 22, 0, 1.4)
      wave.seed.value = (event * 19.13) % 1
      wave.tight.value = tight
      wave.tint.value.setHex(perfect ? 0xffd25c : tight > 0.55 ? mint : amber)
      const pipe = g.halfpipe
      const track = surface === pipe.entry ? pipe : g.course.slides?.find((s) => s.id === surface.id)
      wave.curved.value = !!track
      if (track) {
        const x = surface.x + hit.x,
          z = surface.z + hit.z
        const d = z - pipe.start
        const y = track === pipe ? pipe.floor(d, x - pipe.center(d)) : surface.y
        this.root.position.set(x, y + 0.08, -z)
        this.conform(track)
      } else {
        // A lip catch can leave the pilot's centre beyond the supporting face.
        contact.set(hit.x, -hit.z)
        if (surface.w) {
          contact.x = T.MathUtils.clamp(contact.x, -surface.w / 2, surface.w / 2)
          contact.y = T.MathUtils.clamp(contact.y, -surface.d! / 2, surface.d! / 2)
        } else contact.clampLength(0, surface.r)
        this.wash.geometry = this.plane
        this.wash.scale.set(2 + 1.53 * force, 1, 1.8 + 1.75 * wave.speed.value)
      }
    }
    this.root.visible = true
    wave.age.value = age
    if (!wave.curved.value) {
      const surface =
        g.lifts.find((s) => s.id === hit.surface.id) ??
        g.moving.find((s) => s.id === hit.surface.id) ??
        hit.surface
      this.root.position.set(surface.x + contact.x, surface.y + 0.08, -surface.z + contact.y)
      if (surface.w) wave.extent.value.set(surface.w / 2, surface.d! / 2)
      else wave.extent.value.set(surface.r, 0)
    }
    this.wash.visible = age < 0.23 + 0.13 * force
    this.sparks.count = Math.min(40, Math.round(8 + 19 * force))
    this.sparks.visible = !low
  }
}

// Narrow, tapered glints sweep out of the peripheral view during a boost.
// Use the race clock directly, with no particles or history to simulate.
export class Slipstream {
  private material = new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      strength: { value: 0 },
      lean: { value: 0 },
      travel: { value: 0 },
      boost: { value: 0 },
    },
    vertexShader: `
      uniform float time, strength, lean, travel, boost;
      varying float glow;
      varying vec3 tint;
      void main() {
        float i = position.z;
        tint = vec3(.71,.91,1.);
        // Two banks of close lights. Project their trails from consecutive
        // depths so they widen and accelerate as they pass the lens.
        if(i>=64.){
          float side = mod(i,2.)*2.-1.;
          float h = fract(i*.618034);
          float z = 12.-9.*fract(i*.427 + travel/9.);
          float scale = 5.6/(z+(1.-position.x)*2.1);
          vec2 dir = vec2(side, h*1.56-1.11);
          vec2 point = vec2(lean*.16,.26)+scale*dir;
          point += vec2(-dir.y,side)*position.y*scale*(.003+.009*fract(i*.312));
          gl_Position = vec4(point,0.,1.);
          tint = mix(vec3(.23,.94,1.),vec3(1.,.64,.21),step(.71,fract(i*.293)));
          glow = boost*smoothstep(.57,.94,abs(point.x))*(.12+.48*position.x);
          return;
        }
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
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,glow);
        #include <colorspace_fragment>
      }
    `,
  })
  mesh: T.Mesh
  constructor() {
    const vertices = []
    for (let i = 0; i < 104; i++) vertices.push(0, 0, i, 1, -1, i, 1, 1, i)
    const geometry = new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute(vertices, 3),
    )
    this.mesh = new T.Mesh(geometry, this.material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 20
  }
  update(time: number, strength: number, lean: number, travel: number, boost: number) {
    this.mesh.visible = strength > 0.02
    this.material.uniforms.time.value = time
    this.material.uniforms.strength.value = strength
    this.material.uniforms.lean.value = lean
    this.material.uniforms.travel.value = travel
    this.material.uniforms.boost.value = boost
  }
}

function locatorIcon() {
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
  return map
}

// Draw after opaque scenery but before 07. The reverse depth test leaves a
// compact locator only where a foreground surface covers the player.
export function bossLocator() {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: locatorIcon(),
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

// In the pilot's silhouette, reopen a fraction of the foreground depth
// samples. The deck remains continuous across the descending chassis.
export function fallWindow() {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { size: { value: 1 }, falling: { value: false } },
      depthFunc: T.GreaterDepth,
      alphaToCoverage: true,
      vertexShader: `
        uniform float size;
        varying vec2 offset;
        void main(){
          offset = position.xy * 1.68;
          vec4 eye = modelViewMatrix * vec4(0.,0.,0.,1.);
          eye.xy += offset * size;
          eye.xyz *= 1. - 1.1 * size / min(eye.z, -0.1);
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `
        uniform bool falling;
        varying vec2 offset;
        void main(){
          float body = 1.-smoothstep(.85,1.49,length(offset));
          float line = step(1.,mod(floor(gl_FragCoord.y),4.));
          // A downward tick distinguishes a fall from a successful catch.
          float bar = abs(offset.y + 1.34 - .5*abs(offset.x));
          float down = falling ? 1.-smoothstep(.055,.105,max(bar,abs(offset.x)-.35)) : 0.;
          float rim=falling ? 1.-smoothstep(.055,.105,abs(length(offset)-1.21)):0.;
          down=max(rim,down);
          float coverage = max(down,body * (falling ? .88 : .32+.43*line));
          if (coverage < .02) discard;
          gl_FragColor = vec4(mix(vec3(.007,.019,.057),vec3(1.,.32,.055),down),coverage);
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 12
  mesh.visible = false
  return mesh
}

// Keep the centre on the actual forecast. When the shot lines up with
// the pilot, open the two sides just enough to read around the hull.
export function landingGuide() {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(4, 4).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        pilot: { value: new T.Vector3() },
        ink: { value: new T.Color() },
        miss: { value: false },
        lock: { value: 0 },
      },
      // Write the forecast depth even over a void, so the far-distance
      // fog pass won't erase the half of an X that hangs off the lip.
      alphaToCoverage: true,
      depthFunc: T.AlwaysDepth,
      vertexShader: `
        uniform vec3 pilot;
        uniform float lock;
        uniform bool miss;
        varying vec2 local;
        varying float overlap;
        void main(){
          vec3 at = (viewMatrix * vec4(pilot,1.)).xyz;
          vec3 target = (modelViewMatrix * vec4(0.,0.,0.,1.)).xyz;
          float scale = target.z / min(at.z,-.1);
          vec2 delta = target.xy / max(.1,scale) - at.xy;
          overlap = 1. - smoothstep(.48,1.54,length(delta*vec2(.88,1.09)));
          local = position.xz;
          vec2 stretch = 1. + (miss ? vec2(.0,.32) : vec2(.44,.16)) * overlap;
          vec2 pad = local * stretch * clamp(scale,.93,1.28) * (1.-.26*lock*(1.-overlap));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pad.x,0.,pad.y,1.);
        }`,
      fragmentShader: `
        uniform vec3 ink;
        uniform bool miss;
        varying vec2 local;
        varying float overlap;
        void main(){
          vec2 p = abs(local);
          float d;
          if (miss) {
            // Part the X into two inward arrows as the pilot crosses it.
            p.x = max(0.,p.x-.9*overlap);
            vec2 crossbar = vec2(p.x+p.y,abs(p.x-p.y))*.7071;
            d = max(max(crossbar.x-.91,crossbar.y-.124),.9*overlap-abs(local.x)-.08);
          } else {
            float radius = length(p);
            float arc = max(abs(radius-.86)-.076,max(.15-p.y,.15+.46*overlap-p.x));
            // Inward ticks remain visible either side of the battery
            // until the final frames of the approach.
            float tick = max(abs(p.x-1.06-.65*p.y)-.075,p.y-.21);
            d = min(min(arc,radius-.132+.22*overlap),tick+.16*(1.-overlap));
          }
          float aa = clamp(.58*fwidth(d),.005,.06);
          float alpha = 1.-smoothstep(.064-aa,.064+aa,d);
          if (alpha < .01) discard;
          vec3 color = mix(ink,vec3(.003,.011,.036),smoothstep(-aa,aa,d));
          gl_FragColor = vec4(color,alpha);
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.renderOrder = 14
  mesh.visible = false
  return mesh
}

// The companion packs are holograms, so the floor and
// the player's real formation remain visible through each projected body.
export function holograms() {
  const mesh = new T.InstancedMesh(
    roundedBox(0.394, 0.325, 0.322, 0.091),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: { copies: { value: 0 }, pilot: { value: new T.Vector3() } },
      vertexShader: `
        uniform float copies;
        uniform vec3 pilot;
        varying vec3 local,tint;
        varying float edge, streak, visibility;
        void main(){
          local = position/vec3(.197,.1625,.161);
          tint = instanceColor;
          streak = step(copies,float(gl_InstanceID));
          vec4 eye = modelViewMatrix*instanceMatrix*vec4(position,1.);
          // Project onto the pilot's plane. Clear just the holograms
          // between the lens and the chassis, even on a banked turn.
          vec3 at = (viewMatrix*vec4(pilot,1.)).xyz;
          float gap = length(eye.xy * (at.z / min(-.1,eye.z)) - at.xy);
          visibility = 1. - smoothstep(.05,.5,eye.z-at.z) * (1.-smoothstep(.65,1.5,gap));
          vec3 n = normalMatrix*normal;
          edge = pow(1.-clamp(dot(n,-normalize(eye.xyz)),0.,1.),1.8);
          gl_Position = projectionMatrix*eye;
        }
      `,
      fragmentShader: `
        varying vec3 local,tint;
        varying float edge, streak, visibility;
        void main(){
          vec3 p = abs(local);
          float panel = smoothstep(.83,.96,p.z)*(1.-smoothstep(.48,.63,p.y));
          float eyes = panel*(1.-smoothstep(.10,.167,abs(p.x-.327)))*(1.-smoothstep(.22,.38,p.y));
          float crown = smoothstep(.89,.99,local.y)*(1.-smoothstep(.06,.13,abs(p.x-.293)));
          float shade = (.42+.33*local.y)*(1.-.91*panel);
          vec3 col = tint*(shade+crown*.87+edge*2.+eyes*1.65)+eyes*.61;
          float alpha = min(.91,.42+.45*edge+.41*eyes+.13*crown);
          gl_FragColor = mix(vec4(col,alpha),vec4(tint,.71),streak);
          gl_FragColor.a *= visibility;
          #include <colorspace_fragment>
        }
      `,
    }),
    112,
  )
  mesh.setColorAt(0, new T.Color())
  return mesh
}
