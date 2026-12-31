import * as T from 'three'
import { add, batch, black, box, bright, copper, steel } from './geometry.ts'
import type { Finish } from './deck.ts'
import type { ChaseSpec } from './chase.ts'
type Track = { light: number; face?: Finish; pattern: string }

// A pair of guideways under the outboard seams. Keep signatures off the
// three racing lanes, where floor markings always mean an incoming shot.
export const tracks: Record<ChaseSpec['pursuer'], Track> = {
  'Memory Wall': {
    light: 0x42ffdb,
    face: 'copper',
    pattern: `
    float finger=abs(fract(z*.55)-.5);
    float printed=abs(x-.18-.27*smoothstep(.04,.31,finger));
    mask=line(printed,.038)+line(x-.71,.04)+line(length(vec2(x-.46,finger-.43))-.07,.035);
    flow=packet(z+2.*x,1.64);
 `,
  },
  Firehawk: {
    light: 0xff6419,
    face: 'casting',
    pattern: `
    float slag=sin(7.*x+sin(z*1.6)+clock*.9)+.6*sin(z*3.1-clock*2.+4.*x);
    mask=.4+.34*slag+.7*exp(-abs(slag)*7.);
    flow=.37+.41*packet(z+x,1.);
 `,
  },
  Stingwing: {
    light: 0x12eae5,
    pattern: `
    mask=line(x-.2,.09)+line(x-.74,.12)+.24*step(.6,fract(z*.56));
    flow=packet(z+floor(x*2.)*5.,3.2);
 `,
  },
  Railjaw: {
    light: 0x0fbdff,
    face: 'waterBlock',
    pattern: `
    float a=sin(z*1.2-clock*4.+x*3.);
    float curl=cos(9.*x+.48*a+z*.8-clock*2.);
    mask=.24+.36*a*a+.48*curl*curl+.74*line(x-.18,.051);
    flow=packet(z+.3*curl,1.2);
 `,
  },
  Pulseclaw: {
    light: 0xff4b99,
    pattern: `
    float facet=abs(fract(z*.46)-.5);
    mask=line(facet-.52*x,.04)+line(facet-.24*x,.029);
    flow=packet(z+x,1.3);
 `,
  },
  Nullkraken: {
    light: 0xc07dff,
    pattern: `
    float d=length(vec2(x-.5,1.27*(fract(z*.29)-.5)));
    mask=line(d-.36,.048)+line(d-.24,.024)+.2*line(x-.5,.03);
    flow=.3+.7*packet(z+1.4*d,1.2);
 `,
  },
  Prismfang: {
    light: 0xff335b,
    pattern: `
    float facet=abs(fract(z*.37)-.5)+.72*abs(x-.5);
    mask=line(facet-.34,.035)+line(facet-.22,.02);
    flow=packet(z+.91*facet,1.8);
 `,
  },
}

export function guideways(root: T.Group, run: ChaseSpec) {
  const { pattern, light } = tracks[run.pursuer]
  const trim = bright(light, 0.8)
  const frame = add(root, new T.Group())
  // The damage on the approach is the first glimpse of the pursuer.
  // Keep the marks beyond both shoulders. A live shot always targets a lane.
  const approach = run.approach
  const shoulder = approach.w! / 2 + 0.72
  const warning = run.pursuer === 'Stingwing' ? bright(0xa6ff10, 1.25) : trim
  for (const side of [-1, 1]) {
    const x = run.x + side * shoulder
    box(frame, black, 1.35, 0.72, approach.d!, x, run.y - 0.5, -approach.z)
    for (const i of [-1, 0, 1]) {
      const z = -approach.z + 4.65 * i
      const y = run.y - 0.12
      switch (run.pursuer) {
        case 'Memory Wall':
          for (let j = 0; j < 4; j++) box(frame, trim, 0.87, 0.09, 0.16, x, y, z + j * 0.44)
          break
        case 'Railjaw':
          for (let j = 0; j < 3; j++)
            box(frame, trim, 1, 0.08, 0.23, x, y, z + j * 0.57).rotation.y = side * 0.51
          break
        case 'Prismfang':
          for (const d of [-1, 1]) box(frame, trim, 0.12, 0.08, 2.4, x, y, z).rotation.y = 0.41 * d
          break
        case 'Firehawk':
          for (const d of [-1, 1])
            box(frame, trim, 0.28, 0.08, 2.7, x + d * 0.27, y, z + d * 0.52).rotation.y = side * 0.1
          break
        case 'Stingwing':
          for (const d of [-1, 1])
            add(
              frame,
              new T.Mesh(new T.CylinderGeometry(0.41, 0.44, 0.12, 7), warning),
              x + d * 0.16,
              y,
              z + d * 0.62,
            )
          break
        case 'Nullkraken':
        case 'Pulseclaw':
          for (const radius of [0.28, 0.57]) {
            const arc = run.pursuer === 'Pulseclaw' ? Math.PI : Math.PI * 2
            const imprint = new T.RingGeometry(radius - 0.11, radius, 18, 1, 0, arc)
            add(frame, new T.Mesh(imprint.rotateX(-Math.PI / 2), trim), x, y, z)
          }
      }
    }
  }
  const start = run.z,
    len = run.end - start
  const uniforms = { ink: { value: new T.Color(light) }, clock: { value: 0 }, front: { value: -100 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
    varying vec2 coord;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      coord=vec2(uv.x,-p.z);
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
    fragmentShader: `
    varying vec2 coord;
    uniform vec3 ink;
    uniform float front,clock;
    float line(float d,float w){return 1.-smoothstep(w,w+max(fwidth(d)*.7,.009),abs(d));}
    float packet(float z,float rate){return pow(.5+.5*cos(.48*z-rate*clock*3.),8.);}
    void main(){
      float z=coord.y,x=coord.x,mask,flow;
      ${pattern}
      float lead=1.-smoothstep(0.,8.,abs(front-z));
      float joint=step(.02,fract(z*.4));
      vec3 rgb=vec3(.006,.016,.047)+ink*max(0.,mask)*joint*(.31+.78*flow+lead);
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`,
  })
  for (const s of [-1, 1]) {
    const x = run.x + s * 8.15
    const z = -start - len / 2
    const rail = add(
      root,
      new T.Mesh(new T.PlaneGeometry(1.47, len).rotateX(-Math.PI / 2), mat),
      x,
      run.y - 1.42,
      z,
    )
    if (s < 0) rail.rotation.y = Math.PI
    box(frame, black, 2.1, 1.19, len, x, run.y - 2.03, z)
    for (const edge of [-1, 1]) {
      box(frame, steel, 0.24, 0.31, len, x + 0.91 * edge, run.y - 1.47, z)
      box(frame, trim, 0.08, 0.096, len, x + 0.91 * edge, run.y - 1.3, z)
    }
    for (let i = 1; i < len / 5; i++) {
      const at = -start - 5 * i
      box(frame, copper, 2.29, 0.57, 0.6, x, run.y - 2.03, at)
      if (i % 3) continue
      box(frame, steel, 0.86, 6, 0.86, x + s * 1.23, run.y - 4.1, at)
      box(frame, black, 1.18, 2, 1.36, x + s * 1.23, run.y - 1.32, at)
      for (let j = 0; j < 3; j++) box(frame, trim, 1.22, 0.11, 1.39, x + s * 1.23, run.y - 0.6 - 0.37 * j, at)
    }
  }
  batch(frame, 'course')
  return (z: number, t: number, reduced: boolean) => {
    uniforms.clock.value = reduced ? 0 : t
    uniforms.front.value = reduced ? -100 : z
  }
}
