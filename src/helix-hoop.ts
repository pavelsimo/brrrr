import * as T from 'three'
import { arenaRadius } from './arena.ts'
import { impact } from './boss-effects.ts'
import { lane, target } from './boss-signals.ts'
import { clamp, hoopDepth } from './boss.ts'
import { returnPosition } from './counterstrike.ts'
import { add, batch, black, box, bright, gold, hoop, metal, mint, tau } from './geometry.ts'
import type { Game } from './sim.ts'

// Model in units of aperture radius. The rotor spins inside the oval
// transform so the opening never changes width as the clamps go round.
function rotor(parent: T.Group) {
  const rim = add(parent, new T.Group())
  const enamel = metal(0x44618a, 0.39, 0.28)
  const chrome = metal(0xd0e3ff, 0.53, 0.25)
  const lamp = bright(mint)
  hoop(rim, black, 1.103, 0.126, 0, false).scale.z = 1.42
  hoop(rim, chrome, 1.192, 0.033, 0, false).position.z = 0.084
  hoop(rim, lamp, 1.012, 0.049, 0, false).position.z = 0.115
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4
    for (const [material, radius, width, length, depth] of [
      [enamel, 1.144, 0.091, 1.25, 0.093],
      [black, 1.144, 0.052, 1.12, 0.155],
      [lamp, 1.144, 0.026, 1.045, 0.193],
    ] as const) {
      const curve = new T.TorusGeometry(radius, width, 6, 20, length)
      add(rim, new T.Mesh(curve, material), 0, 0, depth).rotation.z = a + (Math.PI / 2 - length) / 2
    }
    const x = Math.cos(a),
      y = Math.sin(a)
    box(rim, chrome, 0.29, 0.385, 0.31, x * 1.14, y * 1.14, 0.061, 0.07).rotation.z = a
    box(rim, black, 0.31, 0.3, 0.32, x * 1.14, y * 1.14, 0.079, 0.054).rotation.z = a
    box(rim, lamp, 0.195, 0.195, 0.06, x * 1.14, y * 1.14, 0.237, 0.025).rotation.z = a + Math.PI / 4
  }
  batch(rim)
  // Keep a narrow sight through the throwing claw as it closes on the rim.
  const trace = new T.MeshBasicMaterial({
    transparent: true,
    depthFunc: T.GreaterDepth,
    depthWrite: false,
    opacity: 0.8,
    fog: false,
  })
  trace.color = lamp.color
  const sight = hoop(parent, trace, 0.98, 0.032, 0, false)
  sight.renderOrder = 6
  return { rim, lamp, sight }
}

// The face stays upright while the housing turns. Two streams of plasma
// run around the lip, then converge on the pilot's input symbol.
function field(parent: T.Group) {
  const uniforms = {
    high: { value: false },
    ready: { value: false },
    clock: { value: 0 },
    cue: { value: 0 },
  }
  const lens = add(
    parent,
    new T.Mesh(
      new T.PlaneGeometry(3.26, 3.26),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms,
        vertexShader: `
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
        fragmentShader: `
      varying vec2 p;
      uniform bool high, ready;
      uniform float clock, cue;
      float line(float d,float w){
        float aa=clamp(.65*fwidth(d),.005,.046);
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      void main(){
        float r=length(p);
        float a=atan(p.y,p.x+.00001);
        float spin=a-clock*2.;
        vec3 hue=high?vec3(1.,.44,.012):vec3(.006,1.,.58);
        vec3 deep=high?vec3(1.,.082,.002):vec3(.0,.32,1.);
        float ripple=.026*sin(7.*a+clock*5.)+.014*sin(11.*a-clock*9.);
        float edge=.965+.024*cos(3.*spin)+ripple;
        float fire=exp(-abs(r-edge)*10.);
        float core=line(r-edge,.021);
        float curl=fract((a+clock*2.7)*.477465);
        float wisp=line(r-1.22-.24*curl+.62*ripple,.022*(1.-curl))*(1.-curl);
        float glint=pow(max(0.,cos(4.*spin)),18.);
        float wave=sin(5.*a-18.*r+clock*6.+4.*ripple);
        float veil=smoothstep(.42,.99,r)*(1.-smoothstep(.88,1.,r));
        float inside=1.-smoothstep(.87,.99,r);
        float power=ready?1.:.26;
        vec3 col=vec3(.002,.012,.046)+deep*(.16+.15*wave)*veil;
        col+=hue*(fire*(.75+power+.41*glint)+.28*veil+1.6*wisp);
        col+=vec3(1.)*(core*1.61+fire*glint*.72+.69*wisp);
        float alpha=inside*(.7+.13*power)+fire+core+wisp;
        // Gold points up. Mint folds in from both sides. A lit diamond
        // replaces both arrows when the pilot can make the return.
        vec2 q=vec2(abs(p.x),p.y*(high?1.:.9));
        float pulse=.5+.5*sin(clock*7.);
        float dx=q.x-.26-.56*abs(q.y)-.055*pulse;
        float up=q.y+.64*q.x-.26-.05*pulse;
        float glyph=high?max(min(abs(up),abs(up+.34))-.09,q.x-.44)
                        :max(abs(dx)-.099,abs(q.y)-.43);
        float diamond=q.x+abs(q.y);
        if(ready) glyph=min(abs(diamond-.42)-.072,diamond-.19);
        else if(!high) glyph=min(glyph,diamond-.112);
        float aa=clamp(fwidth(glyph)*.55,.006,.04);
        float lit=1.-smoothstep(-aa,aa,glyph);
        float aura=exp(-max(0.,glyph)*13.);
        col+=cue*(hue*aura*1.36+vec3(1.)*lit*1.85);
        alpha+=cue*aura;
        gl_FragColor=vec4(col,min(1.,alpha));
        #include <colorspace_fragment>
      }`,
      }),
    ),
    0,
    0,
    0.195,
  )
  lens.renderOrder = 4
  return uniforms
}

// A short helical wake. Sample each chip's entire path from the throw
// clock so a skipped frame, retry or camera cut leaves no stale trail.
function wake(parent: T.Group) {
  const sparks = add(parent, new T.InstancedMesh(new T.OctahedronGeometry(1), bright(mint), 52))
  const pose = new T.Matrix4(),
    size = new T.Vector3()
  sparks.frustumCulled = false
  return (time: number, strength: number, color: number) => {
    sparks.visible = strength > 0
    if (!sparks.visible) return
    sparks.material.color.setHex(color).multiplyScalar(2.3)
    for (let i = 0; i < sparks.count; i++) {
      const u = (time * (1.7 + 0.28 * (i % 4)) + 0.618 * i) % 1
      const angle = 2.4 * i + time * 1.8 - u * 0.95
      const d = 1.18 + u * (0.24 + 0.115 * (i % 5))
      const w = (0.018 + 0.013 * (i % 3)) * Math.sin(Math.PI * u) * strength
      size.set(w, w * (i % 3 === 0 ? 5.3 : 1.55), w)
      pose
        .makeRotationZ(angle)
        .scale(size)
        .setPosition(d * Math.cos(angle), d * Math.sin(angle), -0.96 * u)
      sparks.setMatrixAt(i, pose)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}

export function helixHoop(parts: T.Group, core: T.Object3D, wings: T.Object3D[]) {
  const aperture = add(parts, new T.Group())
  const { rim, lamp, sight } = rotor(aperture)
  const lens = field(aperture)
  const trail = wake(aperture)
  const guide = lane(parts, gold, 1)
  const pad = target(parts, 1, gold, true)
  const burst = impact(parts, mint)
  const from = new T.Vector3()
  return (g: Game, time: number, reduced: boolean) => {
    if (!parts.visible) return
    const b = g.boss
    const { x, z, high, radius } = b.hoop
    const incoming = b.phase > 0 && !b.defeated
    const returning = !reduced && b.contactAge < 0
    const t = reduced ? 0 : time
    const tint = high ? gold : mint
    const here = g.p.z - b.center.z
    const gap = z - here
    const aligned = Math.abs(g.p.x - b.center.x - x) < radius
    const ready = aligned && (high ? g.p.y - b.center.y > 1.2 : b.mintReady(g))
    const height = (high ? 2.95 : 1.62) + b.elevation(x, z)
    // Keep the pad on the pilot's row. It marks where to meet the hoop
    // even while the gate is still up in the claw.
    const meet = Math.max(here, -Math.sqrt(Math.max(0, arenaRadius ** 2 - x * x)))
    const live = incoming && gap >= -hoopDepth
    guide(live && z > meet, x, -z, t, aligned, tint, x, -meet, 0.124, radius)
    pad(live, x, -meet, t, ready ? 1 : clamp(1 - gap / 13), false, 0.155, tint, 1, radius)
    aperture.visible = incoming || returning
    burst(b.impact.x, b.impact.y, -b.impact.z, reduced ? 1 : (b.age - b.lastHit) / 32, 3.8)
    if (!aperture.visible) return
    const flight = returning ? 1 + b.contactAge / b.replyTicks : 0
    const cast = reduced ? 1 : T.MathUtils.smoothstep(b.phase, 57, 90)
    if (returning) returnPosition(aperture.position, b, core.position, flight)
    else {
      aperture.position.set(x, height, -z)
      if (cast < 1) {
        const hand = wings[x < 0 ? 0 : 1]
        hand.updateMatrix()
        from.set(0, 0, 0.92).applyMatrix4(hand.matrix).applyMatrix4(core.matrix)
        aperture.position.lerp(from, 1 - cast)
      }
    }
    const scale = returning ? 1.86 - 1.22 * flight : radius * (0.72 + 0.28 * cast)
    aperture.scale.set(scale, scale * (returning || high ? 1 : 0.58), scale)
    aperture.rotation.x = returning ? -0.72 * Math.sin(Math.PI * flight) : 0
    rim.rotation.z = t * (high ? 1 : -1) * 1.77 + flight * tau
    const light = returning ? mint : tint
    lamp.color.setHex(light).multiplyScalar(ready || returning ? 2.95 : 1.62)
    sight.visible = incoming && cast < 1
    lens.clock.value = t
    lens.high.value = high && !returning
    lens.ready.value = ready || returning
    lens.cue.value = returning ? 0 : T.MathUtils.smoothstep(gap, 0.75, 2.4)
    trail(t, reduced ? 0 : returning || ready ? 1.22 : 0.91, light)
  }
}
