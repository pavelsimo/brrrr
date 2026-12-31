import * as T from 'three'
import { sculpt } from './enemy-models.ts'
import { black, block, brass, dial, graphite, light, plate, silver } from './founder-kit.ts'
import { add, box, halo, mint } from './geometry.ts'
import { relayRadius, relayReadyTicks } from './panic.ts'

// Model in the plane of the die. Bake all four banks of folded leads and
// their ceramic corner guards into the same enamel pass as the arena rigs.
function housing() {
  const body = new T.Group()
  const board = 0x097589
  const orange = 0xff5711
  block(body, graphite, 1.91, 1.91, 0.41, 0, 0, -0.07, 0.15)
  block(body, board, 1.93, 1.93, 0.16, 0, 0, 0.09, 0.08)
  block(body, silver, 1.58, 1.58, 0.15, 0, 0, 0.17, 0.068)
  block(body, black, 1.49, 1.49, 0.16, 0, 0, 0.21, 0.075)

  const lead = [
    [-0.19, 0.92],
    [-0.19, 1.14],
    [-0.07, 1.14],
    [-0.07, 1.06],
    [0.19, 1.06],
    [0.24, 1.01],
    [0.24, 0.82],
    [0.14, 0.82],
    [0.14, 0.92],
  ]
  for (let i = 0; i < 4; i++) {
    const side = add(body, new T.Group())
    side.rotation.z = (i * Math.PI) / 2
    for (let k = -2; k <= 2; k++) {
      const x = k * 0.237
      plate(side, brass, lead, 0.11, x, 0, 0, 1, 0.022).rotation.y = -Math.PI / 2
      block(side, light(0xffae3e), 0.116, 0.135, 0.018, x, 0.932, 0.256)
      block(side, light(0xff8c14), 0.116, 0.018, 0.075, x, 1.078, 0.138)
    }
    block(side, i === 1 ? orange : 0xffefd6, 0.44, 0.44, 0.54, 0.8, 0.8, -0.02, 0.115)
    if (i === 1) {
      // Pin one, on the same orange enamel as 07's racing stripe.
      plate(
        side,
        light(0xfff1cc),
        [
          [0.75, 0.9],
          [0.9, 0.75],
          [0.9, 0.9],
        ],
        0.01,
        0,
        0,
        0.253,
        1,
        0,
      )
    } else {
      dial(side, graphite, 0.069, 0.016, 0.832, 0.832, 0.251, 8)
      dial(side, silver, 0.035, 0.02, 0.832, 0.832, 0.255, 6)
    }
  }
  return sculpt(body)
}

// Light up the 4 × 4 array in diagonal waves under a single glass cap.
// Filter the gaps in screen space to keep the matrix legible on phones.
function matrix(uniforms: Record<string, T.IUniform>) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 p;
      varying vec3 face, eye;
      void main(){
        p=position.xy/.67;
        face=normalMatrix*normal;
        eye=-(modelViewMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*vec4(-eye,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      varying vec3 face, eye;
      uniform float seconds, high;
      void main(){
        vec2 grid=p*2.35+2.;
        vec2 cell=floor(grid);
        vec2 uv=fract(grid)-.5;
        vec2 q=abs(uv);
        float side=max(abs(p.x),abs(p.y));
        float aa=max(.01,max(fwidth(grid.x),fwidth(grid.y))*.46);
        float edge=max(max(q.x,q.y),.707*(q.x+q.y)-.125);
        float tile=1.-smoothstep(.401-aa,.401+aa,edge);
        tile*=1.-smoothstep(.81,.87,side);
        float wave=cos((cell.x-cell.y)*.87-seconds*3.6);
        float hot=pow(max(0.,wave),4.);
        vec3 base=mix(vec3(.004,.064,.66),vec3(.85,.055,.003),high);
        vec3 power=mix(vec3(.015,1.46,1.12),vec3(1.7,.73,.027),high);
        float load=.33+.23*wave+.18*p.y+hot;
        float facet=1.+.55*(uv.y-uv.x);
        vec3 ink=base*.07+tile*facet*(base+power*max(0.,load)+vec3(.65,.96,.93)*hot);
        vec3 view=normalize(eye);
        float glint=pow(1.-clamp(dot(normalize(face),view),0.,1.),2.);
        float rim=smoothstep(.89,.94,side);
        ink+=power*(rim*(.81+.38*(p.y-p.x))+.43*glint)+vec3(1.3)*glint;
        float sheen=dot(p,vec2(.57,.83))+view.x*.9;
        ink+=vec3(.134,.23,.26)*(1.-smoothstep(0.,.32,abs(sheen-.48)));
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// Four banks of contacts mark the pickup radius, like the pins above.
function socket(uniforms: Record<string, T.IUniform>) {
  return new T.ShaderMaterial({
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
      uniform vec3 tint;
      uniform float high,seconds;
      void main(){
        float r=length(p);
        float aa=max(.005,fwidth(r)*.5);
        float d=min(abs(p.x),abs(p.y));
        float distanceToRing=abs(r-${relayRadius});
        float ring=1.-smoothstep(.078-aa,.078+aa,distanceToRing);
        float pins=1.-smoothstep(.056-aa,.056+aa,abs(mod(d+.12,.24)-.12));
        pins*=1.-smoothstep(.105-aa,.105+aa,abs(r-${relayRadius}+.27));
        float mask=mix(ring,pins,1.-smoothstep(.53,.57,d));
        // Arrows stay inside the socket even at a shallow viewing angle.
        float y=p.y+abs(p.x)-.36-.13*sin(seconds*4.);
        float arrow=max(abs(abs(y)-.36)-.145,abs(p.x)-.63);
        mask+=high*(1.-smoothstep(-aa,aa,arrow));
        float glow=exp(-6.*distanceToRing)*.33+.26*exp(-r*r);
        gl_FragColor=vec4(tint,min(1.,mask+glow));
        #include <colorspace_fragment>
      }`,
  })
}

export function tensorRelay(arena: T.Group) {
  const root = add(arena, new T.Group())
  const core = add(root, housing())
  const uniforms = { seconds: { value: 0 }, high: { value: 0 }, tint: { value: new T.Color() } }
  box(core, matrix(uniforms), 1.34, 1.34, 0.13, 0, 0, 0.29, 0.06)
  const glow = halo(core, mint, 5, 0.48)
  const pad = add(root, new T.Mesh(new T.PlaneGeometry(5.6, 5.6), socket(uniforms)), 0, 0.16)
  pad.rotation.x = -Math.PI / 2

  function update(high: boolean, age: number, time: number, reduced: boolean) {
    const t = reduced ? 0 : time
    const color = high ? 0xffc343 : mint
    uniforms.tint.value.setHex(color).multiplyScalar(1.85)
    glow.material.color.setHex(color)
    uniforms.high.value = Number(high)
    uniforms.seconds.value = t
    core.position.y = (high ? 3.2 : 1.35) + Math.sin(t * 3.4) * 0.1
    core.rotation.set(
      -1.06 + 0.08 * Math.sin(t * 2),
      0.18 * Math.sin(t * 1.9),
      -0.39 + 0.07 * Math.sin(t * 1.5),
    )
    core.scale.setScalar(reduced ? 1 : T.MathUtils.smoothstep(age, 0, relayReadyTicks))
  }
  return { root, update }
}
