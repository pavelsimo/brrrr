import * as T from 'three'
import { inBlast } from './foes.ts'
import { HZ } from './course.ts'
import type { Game } from './sim.ts'

const ringRadius = 1.95
const glow = {
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  side: T.DoubleSide,
  forceSinglePass: true,
}
const energy = `
  varying vec2 coord;
  const float tau = 6.2831853;
  const vec3 mint = vec3(.025, .88, .8);
  const vec3 gold = vec3(1.5, .53, .023);
  float line(float d, float w){
    float aa = max(.002, fwidth(d) * .55);
    return 1. - smoothstep(w - aa, w + aa, abs(d));
  }
`

// The first ring fills around the crew. It stays legible over bright decks
// thanks to a dark underlay, even with bloom disabled.
function capacitor() {
  const mat = new T.ShaderMaterial({
    ...glow,
    blending: T.NormalBlending,
    uniforms: { heat: { value: 0 }, charge: { value: 0 }, clock: { value: 0 }, opacity: { value: 1 } },
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader:
      energy +
      `
      uniform float heat, charge, clock, opacity;
      void main(){
        float r = length(coord);
        float angle = atan(coord.x, coord.y) / tau + .5;
        float full = step(1., charge);
        float d = r - ${ringRadius};
        float light = step(angle, charge);
        float cell = line(fract(angle * 24.) - .5, .44);
        float band = line(d, .095);
        float guide = line(d, .14);
        vec3 tint = mix(mix(mint, gold, full), vec3(1.,.025,.01), heat);
        float fill = band * mix(cell,1.,full) * light;
        float trim = line(d + .16,.019) * (.35 + .55 * charge);
        // Current runs inward along curved paths and collects on the rim.
        float spiral = fract(angle * 12. + d * .35);
        float t = fract(d * .78 + clock * 1.65 + floor(angle*12. + d*.35) * .38);
        float stream = line(spiral-.5,.06) * pow(1.-t,1.6)
                     * smoothstep(.1,.25,d) * (1.-smoothstep(.25,1.24,d));
        float halo = exp(-abs(d)*7.) * (.34 + .35*light + full*.23);
        float head = 1.-smoothstep(.0,.32,length(coord-${ringRadius}*vec2(-sin(charge*tau),-cos(charge*tau))));
        float spark = head*(1.-full)+full*pow(.5+.5*cos(angle*tau*3.-clock*5.),10.);
        float power = fill*(1.+spark)+stream+trim+halo*.45;
        vec3 col = mix(vec3(.012,.028,.05),tint,min(1.,power)) + fill*(.36+.62*spark)+stream*.85;
        float alpha = max(guide*.87,halo+stream*1.7+trim+fill);
        gl_FragColor = vec4(col,min(1.,alpha)*smoothstep(0.,.1,charge)*opacity);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(6.6, 6.6), mat)
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

// A lifted luminous front with a slower trailing ripple and radial fragments.
// The outside edge reaches the gameplay radius and dissipates there.
function blast() {
  const mat = new T.ShaderMaterial({
    ...glow,
    uniforms: { life: { value: 0 }, motion: { value: 1 } },
    vertexShader: `
      uniform float life, motion;
      varying vec2 coord;
      void main(){
        coord = position.xy;
        float d = length(coord) - .94;
        float spikes = pow(.5+.5*sin(atan(coord.y,coord.x)*12.+life*8.),2.);
        float crest = exp(-d*d*240.)*(.54+.25*spikes);
        float lift = crest * motion * (1.-smoothstep(.32,1.,life));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(coord,lift,1.);
      }`,
    fragmentShader:
      energy +
      `
      uniform float life, motion;
      void main(){
        float r = length(coord);
        float a = atan(coord.y,coord.x);
        float d = r - .94;
        float front = line(d,.024);
        float lip = line(r-1.,.009);
        float wake = line(r-.56-.29*life,.014);
        float glow = exp(-abs(d)*15.);
        float tail = smoothstep(.18,.94,r)*(1.-smoothstep(.94,.99,r));
        float rays = pow(.5+.5*cos(a*53.+sin(a*17.)*3.),15.);
        float shards = rays * line(r-.7-.18*sin(a*13.)-.24*life,.078);
        float sparks = pow(.5+.5*sin(a*11.+life*8.*motion),4.);
        vec3 rim = mix(gold, mint, smoothstep(-.035,.01,d));
        vec3 col = rim*(front+glow*.85+tail*.22) + mint*(lip+.52*wake)
                 + gold*motion*(shards+tail*sparks*.43) + front*.84;
        float fade = (1.-smoothstep(.28,1.,life))*mix(.52,1.,motion);
        gl_FragColor = vec4(col,fade);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.RingGeometry(0.002, 1.18, 144, 64), mat)
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

// Broken gold circles mark the bots that the crew can hit right now.
function targets() {
  const mat = new T.ShaderMaterial({
    ...glow,
    blending: T.NormalBlending,
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position.x,0.,position.y,1.);
      }`,
    fragmentShader:
      energy +
      `
      void main(){
        float r = length(coord);
        float axis = min(abs(coord.x),abs(coord.y));
        float bracket = line(r-1.,.049)*smoothstep(.1,.17,axis);
        float arrow = 1.-smoothstep(.105,.135,abs(r-1.18)+axis);
        float ink = max(bracket,arrow);
        float edge = line(r-1.,.094)*step(.1,axis);
        gl_FragColor = vec4(mix(vec3(.12,.05,0.),gold+vec3(.45,.35,.12),ink),max(.72*edge,ink));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(2.7, 2.7), mat, 32)
  mesh.frustumCulled = false
  return mesh
}

export class WarpPop {
  readonly root = new T.Group()
  private ring = capacitor()
  private wave = blast()
  private marks = targets()
  private matrix = new T.Matrix4()

  constructor() {
    this.root.add(this.ring, this.wave, this.marks)
  }

  update(g: Game, pilot: T.Vector3, reduced: boolean) {
    const charge = g.drainingCoherence ? g.coherence.charge : 0
    // Flash gold at full charge. Bring the ring back as the crew heats up.
    const heat = g.coherence.strain
    const opacity =
      heat > 0
        ? reduced
          ? 1
          : 0.75 + 0.25 * Math.cos((g.tick / HZ) * 16)
        : 1 - T.MathUtils.smoothstep(g.coherence.chargedTicks, 0, HZ * 0.12)
    this.ring.visible = charge > 0 && opacity > 0
    if (this.ring.visible) {
      this.ring.position.copy(pilot).y += 0.28
      const u = this.ring.material.uniforms
      u.heat.value = Math.min(1, heat * 1.6)
      u.charge.value = charge
      u.clock.value = reduced ? 0 : g.tick / HZ
      // The charge dial and eye sight overlap in a stomp. Let the sight
      // lead while aiming, but keep the overheat warning at full strength.
      u.opacity.value = opacity * (!heat && g.eyeLanding ? 0.18 : 1)
    }
    const marks = this.marks
    marks.count = 0
    if (charge === 1) {
      for (const group of [g.encounters.bots, g.encounters.foes.list]) {
        for (const enemy of group) {
          if (marks.count === marks.instanceMatrix.count) break
          if (!inBlast(g, enemy)) continue
          const { x, y, z } = enemy.p
          const size = 'size' in enemy ? enemy.size : 1.32
          marks.setMatrixAt(marks.count++, this.matrix.makeScale(size, 1, size).setPosition(x, y + 0.1, -z))
        }
      }
    }
    marks.visible = marks.count > 0
    if (marks.visible) marks.instanceMatrix.needsUpdate = true
    const origin = g.shockwave
    const life = (g.tick - g.warpPopTick) / (HZ * 0.48)
    this.wave.visible = !!origin && life >= 0 && life < 1
    if (!origin || !this.wave.visible) return
    this.wave.position.set(origin.x, origin.y + 0.22, -origin.z)
    const radius = reduced
      ? origin.radius
      : T.MathUtils.lerp(ringRadius, origin.radius, 1 - (1 - Math.min(1, life * 2.4)) ** 3)
    this.wave.scale.set(radius, radius, 1)
    this.wave.material.uniforms.life.value = life
    this.wave.material.uniforms.motion.value = reduced ? 0 : 1
  }
}
