import * as T from 'three'
import type { Surface } from './course.ts'
import { fuse, masked, overlap, bankAge, beat, refill } from './machinery.ts'
import type { Game } from './sim.ts'

// Every deck with a mechanism shares one instanced draw. The state arrives as
// four numbers per deck, so banks, cache lines, masks and belts animate on
// the simulation clock and always show exactly what a landing will find.
const kinds = { bank: 0, cache: 1, mask: 2, belt: 3 }

export function deckMachines(root: T.Group, decks: Surface[]) {
  const count = decks.length
  const geometry = new T.InstancedBufferGeometry().copy(new T.BoxGeometry(1, 1, 1) as never)
  const size = new Float32Array(count * 3)
  const state = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const kind = new Float32Array(count * 2)
  decks.forEach((s, i) => {
    size.set([s.w!, 1.2, s.d!], i * 3)
    const m = s.mech!
    const flavour =
      m.kind === 'bank'
        ? m.phase
        : m.kind === 'mask'
          ? Number(m.when === 'spread')
          : m.kind === 'belt'
            ? m.z
            : 0
    kind.set([kinds[m.kind], flavour], i * 2)
  })
  geometry.setAttribute('size', new T.InstancedBufferAttribute(size, 3))
  geometry.setAttribute('kind', new T.InstancedBufferAttribute(kind, 2))
  geometry.setAttribute('state', state)
  const uniforms = {
    clock: { value: 0 },
    air: { value: new T.Color() },
  }
  const mesh = new T.InstancedMesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
        attribute vec3 size; attribute vec2 kind; attribute vec4 state;
        varying vec3 at, side, extent; varying vec2 what; varying vec4 now; varying float depth;
        void main() {
          at = position*size; side = normal; extent = size; what = kind; now = state;
          vec4 eye = viewMatrix*modelMatrix*instanceMatrix*vec4(at,1.);
          depth = -eye.z;
          gl_Position = projectionMatrix*eye;
        }`,
      fragmentShader: `
        uniform float clock; uniform vec3 air;
        varying vec3 at, side, extent; varying vec2 what; varying vec4 now; varying float depth;
        float line(float v, float w){ return 1.-smoothstep(w,w+.05,abs(v)); }
        void main() {
          // now: solid, urgency, progress, unused
          bool top = side.y > .5;
          vec2 p = vec2(at.x,-at.z);
          vec2 rim = extent.xz*.5-abs(p);
          float edge = min(rim.x,rim.y);
          vec3 tint;
          if (what.x < .5) tint = what.y < .5 ? vec3(.12,.85,1.) : vec3(1.,.28,.85);
          else if (what.x < 1.5) tint = mix(vec3(1.,.66,.16),vec3(1.,.13,.08),now.y);
          else if (what.x < 2.5) tint = what.y < .5 ? vec3(.2,1.,.74) : vec3(1.,.42,.6);
          else tint = what.y > 0. ? vec3(.3,1.,.55) : vec3(1.,.42,.2);

          // An absent deck leaves a faint wire frame so its place is known.
          if (now.x < .5) {
            float frame = top ? line(edge-.08,.05) : line(at.y-.55,.05);
            vec2 q = abs(fract(p*.5)-.5);
            float dots = top ? step(.44,q.x)*step(.44,q.y) : 0.;
            // The outline fills in from the front as the deck comes back.
            float returning = top ? step((p.y/extent.z+.5),now.z)*step(.72,fract((p.x+p.y)*.6)) : 0.;
            float ink = max(max(frame,dots),returning*.8);
            if (ink < .3) discard;
            gl_FragColor = vec4(tint*(.55+.5*returning),1.);
          } else if (top) {
            vec3 c = vec3(.028,.043,.09)+tint*.035;
            float ink = 0.;
            if (what.x < .5) {
              // Memory cells, with a bar draining along both edges.
              vec2 q = abs(fract(p*.9)-.5);
              ink = .22*step(max(q.x,q.y),.3);
              ink += .75*step(rim.x,.5)*step(p.y/extent.z+.5,1.-now.z);
              ink *= 1.-.75*now.y*step(.5,fract(clock*7.));
            } else if (what.x < 1.5) {
              // A line of tags burns away from both ends.
              vec2 q = abs(fract(p*.7)-.5);
              float burnt = step(1.-now.z,abs(p.y)/extent.z*2.);
              ink = .3*step(max(q.x,q.y),.34)*(1.-burnt);
              c += burnt*now.y*vec3(.5,.07,.02);
              float crack = abs(sin(p.x*2.1+sin(p.y*3.1)*1.7)+sin(p.y*2.7+sin(p.x*2.3)));
              ink += now.y*(1.-smoothstep(.0,.13,crack));
            } else if (what.x < 2.5) {
              // Chevrons close in for Gather and open out for Spread.
              float dir = what.y < .5 ? 1. : -1.;
              float wave = fract((abs(p.x)*dir+abs(fract(p.y*.25)-.5)*2.)*.42+clock*.9);
              ink = .55*smoothstep(.62,.7,wave)*(1.-smoothstep(.82,.9,wave));
              ink += .8*line(length(p)-(what.y < .5 ? .9 : 2.1),.09);
              ink *= 1.-.6*now.y*step(.5,fract(clock*8.));
            } else {
              float v = p.y-abs(p.x)*.55*sign(what.y);
              float wave = fract(v*.34-clock*what.y*.34);
              ink = .85*smoothstep(.55,.6,wave)*(1.-smoothstep(.78,.83,wave))*step(.5,rim.x);
              vec2 q = vec2(p.x,p.y-clock*what.y);
              ink += .1*step(.9,fract(q.y*1.4));
            }
            float border = 1.-smoothstep(.13,.19,edge);
            c += tint*(ink*.8+border*1.35);
            gl_FragColor = vec4(c,1.);
          } else {
            // Edge connector fingers.
            float along = abs(side.x) > .5 ? at.z : at.x;
            float pin = step(.32,fract(along*1.7))*step(-.35,at.y)*step(at.y,.2);
            vec3 c = mix(vec3(.02,.028,.06),vec3(.34,.17,.07),pin);
            c += tint*1.2*line(at.y-.5,.055);
            gl_FragColor = vec4(c,1.);
          }
          float haze = 1.-exp(-depth*depth*.00017);
          gl_FragColor.rgb = mix(gl_FragColor.rgb,air,haze);
          #include <colorspace_fragment>
        }`,
    }),
    count,
  )
  mesh.frustumCulled = false
  root.add(mesh)
  const m = new T.Matrix4()
  decks.forEach((s, i) => mesh.setMatrixAt(i, m.makeTranslation(s.x, s.y - 0.6, -s.z)))
  return (g: Game, t: number, air: T.Color) => {
    uniforms.clock.value = t
    uniforms.air.value.copy(air)
    const now = state.array
    decks.forEach((s, i) => {
      const k = s.mech!
      let solid = 1,
        urgent = 0,
        progress = 0,
        sink = 0
      if (k.kind === 'bank') {
        const age = bankAge(k.phase, g.tick)
        const on = beat + overlap
        solid = Number(age < on)
        urgent = Number(solid && age > on - 52)
        progress = solid ? age / on : (age - on) / (2 * beat - on)
      } else if (k.kind === 'mask') {
        solid = Number(!masked(k.when, g.tight))
        // Warn while the formation is about to cross the mask.
        urgent = Number(solid && g.gathering !== (k.when === 'gather'))
        progress = 0
      } else if (k.kind === 'cache') {
        const since = g.touched.get(s.id)
        if (since !== undefined) {
          const age = g.tick - since
          if (age < fuse) {
            urgent = progress = age / fuse
            sink = 0.14 * progress
          } else if (age <= refill) {
            solid = 0
            progress = (age - fuse) / (refill - fuse)
          }
        }
      }
      now[i * 4] = solid
      now[i * 4 + 1] = urgent
      now[i * 4 + 2] = progress
      if (k.kind === 'cache') mesh.setMatrixAt(i, m.makeTranslation(s.x, s.y - 0.6 - sink, -s.z))
    })
    state.needsUpdate = mesh.instanceMatrix.needsUpdate = true
  }
}
