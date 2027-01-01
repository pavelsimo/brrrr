import * as T from 'three'
import { add, batch, box, bright, halo, hoop, drum, steel, black } from './geometry.ts'
import { turboFan } from './lock-models.ts'
import { iceTicks } from './boss.ts'
import type { Game } from './sim.ts'

// Use the painted face gradients as the deep colour. Reflect a bank of
// narrow lights and refract a second cut inside the stone, so the two
// layers shift against one another without a scene colour or depth pass.
function iceGlass(tint: number, exposure = 1, scale = 1) {
  return new T.ShaderMaterial({
    vertexColors: true,
    uniforms: { tint: { value: new T.Color(tint) }, exposure: { value: exposure }, scale: { value: scale } },
    vertexShader: `
      varying vec3 fire, p, n, eye, incident, axis;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        fire = color.rgb;
        p = position;
        n = normalMatrix * normal;
        eye = -mv.xyz;
        incident = mv.xyz * mat3(modelViewMatrix);
        axis = normal;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 fire, p, n, eye, incident, axis;
      uniform vec3 tint;
      uniform float exposure, scale;
      void main() {
        vec3 N = normalize(n), V = normalize(eye);
        vec3 R = reflect(-V,N);
        vec3 ray = refract(normalize(incident),normalize(axis),.69);
        vec3 q = p * scale + .93 * ray;
        vec2 cut = abs(fract(vec2(q.x + q.z*.64, q.x*.32 - q.z) * .81 + q.y*.54) - .5);
        float facet = max(cut.x, cut.y);
        float vein = 1. - smoothstep(.0,.033,abs(cut.x - cut.y));
        float facetLight = smoothstep(.18,.34,facet);
        float sparkle = smoothstep(.427,.495,facet)*vein;
        float rim = pow(1.-clamp(dot(N,V),0.,1.),3.);
        float strip = abs(dot(R,vec3(.69,.66,.29)) - .35);
        float flash = 1. - smoothstep(.012,.085,strip);
        float sky = smoothstep(.3,.95,R.y);
        vec3 body = fire * (.34 + .73*facetLight + sky*.42);
        body += tint * (.17*vein + .38*rim + .28*smoothstep(.35,.5,facet));
        body += (.25*tint + .75) * exposure * (.93*flash + .38*rim + .15*sky*sky + .68*sparkle);
        gl_FragColor = vec4(body * exposure, 1.);
        #include <colorspace_fragment>
      }`,
  })
}

export function frostbiteModels(source: T.Group) {
  const bank = source.getObjectByName('Serac') as T.Mesh
  bank.material = iceGlass(0x00b5f5, 0.32, 0.24)
  return { bank }
}

export type ArenaModels = { frost: ReturnType<typeof frostbiteModels> }

// Keep the contact shadow and the warning in a single draw. The broken
// line closes at the instant a collision starts counting.
function footprint(danger: boolean) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      tone: { value: new T.Color(danger ? 0xff143d : 0x008aff) },
      ready: { value: 0 },
      rise: { value: 0 },
    },
    vertexShader: `
      varying vec2 floorPoint;
      void main() {
        floorPoint = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 floorPoint;
      uniform vec3 tone;
      uniform float ready, rise;
      void main() {
        float r = length(floorPoint);
        float w = max(fwidth(r),.014);
        float angle = atan(floorPoint.y, floorPoint.x + .00001);
        float segment = smoothstep(-.38,.05,cos(6.*angle));
        float d = abs(r - 1.48);
        float ring = 1. - smoothstep(.032,.032+w,d);
        float fill = 1. - smoothstep(.6,1.58,r);
        float flare = exp(-6.*d)*(1.-smoothstep(1.58,1.77,r));
        float edge = mix(segment*.58,1.,ready)*ring;
        vec3 ice = tone * (.21 + .63 * exp(-2.2*r) + .43*flare);
        vec3 light = mix(ice,tone*1.65 + vec3(.32)*ready,edge);
        float alpha = max(fill*(.16+.63*rise),edge + flare*.5*rise);
        gl_FragColor = vec4(light, min(alpha,1.));
        #include <colorspace_fragment>
      }`,
  })
}

export function frostbiteOrbit(parts: T.Group) {
  const track = hoop(parts, bright(0x43caff, 1.7), 8.5, 0.045, 0.11)
  track.position.z = 2
  const stop = footprint(true)
  const go = footprint(false)
  const warning = bright(0xffe6c6, 1.55)
  const edge = bright(0x70011c)
  const floor = new T.PlaneGeometry(3.55, 3.55).rotateX(-Math.PI / 2)
  const targets = Array.from({ length: 6 }, (_, i) => {
    const danger = i % 2 === 1
    const base = add(parts, new T.Group())
    const stone = add(base, new T.Group())
    stone.name = danger ? 'Hot Vent' : 'Turbo Fan'
    add(base, new T.Mesh(floor, danger ? stop : go), 0, 0.15)
    const glow = halo(base, danger ? 0xff1844 : 0x009dff, 5, 0.58, 0, 1.16)
    const fan = danger ? undefined : turboFan(stone)
    if (danger) {
      drum(stone, steel, 1.24, 0.28, 0.22)
      drum(stone, black, 1.12, 0.36, 0.33)
      hoop(stone, bright(0xff1030, 1.75), 1.08, 0.075, 0.53)
      for (let j = -3; j <= 3; j++) box(stone, edge, 1.89 - 0.075 * j * j, 0.076, 0.12, 0, 0.54, j * 0.238)
      stone.rotation.x = 0.56
      stone.position.y = 0.54
      for (const sign of [-1, 1]) {
        box(stone, edge, 0.37, 0.14, 1.61, 0, 0.61, 0, 0.054).rotation.y = sign * 0.785
        box(stone, warning, 0.203, 0.08, 1.43, 0, 0.69, 0, 0.035).rotation.y = sign * 0.785
      }
      batch(stone)
    } else if (fan) {
      fan.root.scale.setScalar(0.74)
      fan.root.rotation.x = 0.55
      fan.root.position.y = 0.57
    }
    return { base, stone, glow, danger, fan }
  })
  return (g: Game, time: number, reduced = false) => {
    const b = g.boss
    const rise = b.resting ? (reduced ? 0 : T.MathUtils.smoothstep(b.age - b.restUntil, -32, 0)) : 1
    const blue = b.resting
      ? 0
      : reduced
        ? Number(b.phase >= iceTicks)
        : T.MathUtils.smoothstep(b.phase, iceTicks - 32, iceTicks)
    stop.uniforms.ready.value = Number(!b.resting)
    go.uniforms.ready.value = Number(!b.resting && b.phase >= iceTicks)
    stop.uniforms.rise.value = rise
    go.uniforms.rise.value = blue
    track.visible = b.lift < 0.055
    targets.forEach(({ base, stone, glow, danger, fan }, i) => {
      const q = b.crystal(i)
      base.visible = !b.switching && !b.broken.has(i)
      base.position.set(q.x, b.elevation(q.x, q.z), -q.z)
      const u = danger ? rise : 0.61 * rise + 0.39 * blue
      stone.visible = glow.visible = u > 0
      stone.scale.setScalar(u)
      glow.material.opacity = 0.52 * u
      fan?.update(reduced ? 0 : time, 0x32ecff, blue === 1, false, g.gathering)
    })
  }
}
