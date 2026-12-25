import * as T from 'three'
import { add, batch, black, box, bright, hoop, steel } from './geometry.ts'
import type { Overclock } from './overclock.ts'
import type { Game } from './sim.ts'
import { HZ } from './course.ts'

const violet = bright(0xb668ff, 1.8)
const ice = bright(0x55faff, 1.8)
const gold = bright(0xffbb39, 2)

// Cross sections are sampled more finely on the steep walls. The track UVs
// are in simulation units so the lit strips line up with their contact areas.
function road(pipe: Overclock) {
  const pos = [],
    uv = [],
    indices = []
  const columns = 48
  for (let i = 0; i <= pipe.lip * 2; i++) {
    const d = i * 0.5
    for (let j = 0; j <= columns; j++) {
      const x = 5.5 * Math.sin(Math.PI * (j / columns - 0.5))
      pos.push(pipe.center(d) + x, pipe.floor(d, x), -pipe.start - d)
      uv.push(x, d)
      if (!i || !j) continue
      const k = i * (columns + 1) + j
      const prev = k - columns - 1
      indices.push(prev - 1, prev, k, prev - 1, k, k - 1)
    }
  }
  const geo = new T.BufferGeometry().setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      clock: { value: 0 },
      trim: {
        value: {
          carve: new T.Vector3(0.03, 1.19, 1.42),
          sweep: new T.Vector3(0.12, 1.45, 0.65),
          slalom: new T.Vector3(1.48, 0.14, 0.7),
          rollers: new T.Vector3(0.45, 0.65, 1.65),
        }[pipe.style],
      },
      pads: { value: pipe.strips.map((s) => new T.Vector4(s.start, s.end, s.x, s.half)) },
      boost: { value: 0 },
      leader: { value: new T.Vector2() },
    },
    vertexShader: `
      varying vec2 lane;
      varying vec3 n, eye;
      void main(){
        lane = uv;
        n = normal;
        eye = cameraPosition - position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 lane;
      varying vec3 n, eye;
      uniform float clock, boost;
      uniform vec3 trim;
      uniform vec2 leader;
      uniform vec4 pads[${pipe.strips.length}];
      float line(float d,float w){
        float aa = max(.005, fwidth(d)*.55);
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      void main(){
        float x=abs(lane.x), d=lane.y;
        vec3 violet = vec3(.51,.065,1.3);
        vec3 cyan = trim;
        vec3 neon=mix(violet,cyan,boost*.55);
        vec3 N=normalize(n);
        float gloss=pow(max(0.,dot(reflect(-normalize(eye),N),normalize(vec3(.25,.68,-.66)))),12.);
        float edge=smoothstep(2.2,5.5,x);
        vec3 col=mix(vec3(.02,.031,.083),vec3(.103,.031,.24),edge);
        col+=vec3(.08,.095,.2)*gloss;
        // Recessed panel seams, lane dots, twin illuminated rails.
        col*=1.-.55*max(line(mod(d+2.,4.)-2.,.035),line(x-2.7,.03));
        col+=violet*(.085*line(x-2.75,.026)+.48*line(x-4.92,.045));
        col+=neon*(line(x-5.39,.062)*1.5+line(x-3.08,.055)*.68+.21*exp(-abs(x-3.08)*5.));
        col+=neon*(.16+.42*boost)*line(x-2.45,.055)*line(mod(d,2.)-1.,.55);
        float stripe=mod(d+.85*x,2.1);
        col+=cyan*line(stripe-1.,.27)*line(x-5.19,.084);
        float pulse=mod(d-clock*17.,14.);
        col+=neon*line(x-4.55,.064)*(.18+1.6*exp(-pulse*1.1));
        col+=violet*line(x-3.7,.42)*line(mod(d+1.4*x,4.)-2.,.17)*.85;
        for(int i=0;i<${pipe.strips.length};i++){
          vec4 s=pads[i];
          float dx=abs(lane.x-s.z);
          float t=d-s.x;
          float span=s.y-s.x;
          float chevron=mod(t+dx*.61,1.64);
          float pad=line(t-span*.5,span*.5)*line(dx,s.w);
          float border=max(line(dx-s.w,.11),line(t-span*.5,span*.5)-line(t-span*.5,span*.5-.12));
          float arrows=line(chevron-.86,.32)*line(dx,s.w-.34);
          vec3 strip=vec3(.32,.058,.018)+vec3(1.9,.61,.038)*(border+arrows);
          strip+=vec3(.29,.14,.01)*(.5+.5*sin(t*2.-clock*10.));
          col=mix(col,strip,pad);
        }
        vec2 diff=(lane-leader)*vec2(.75,.55);
        col*=1.-.72*exp(-dot(diff,diff));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  return new T.Mesh(geo, mat)
}

export function overclockArt(root: T.Group, pipe: Overclock, mintX?: number) {
  const group = add(root, new T.Group())
  const track = add(group, road(pipe))
  const trim = add(group, new T.Group())
  // The rims are solid, with luminous edge markers sweeping past at speed.
  for (const side of [-1, 1]) {
    const x = side * 5.5
    const point = (d: number) => new T.Vector3(pipe.center(d) + x, pipe.floor(d, x), -pipe.start - d)
    for (let d = 0; d < pipe.lip; d++) {
      const a = point(d),
        b = point(d + 1)
      const mid = a.clone().lerp(b, 0.5)
      const beam = box(trim, black, 0.36, 0.48, a.distanceTo(b) + 0.1, mid.x, mid.y - 0.13, mid.z)
      beam.lookAt(b)
      const lamp = d >= 56 ? gold : d % 4 ? violet : ice
      box(trim, lamp, 0.21, 0.1, a.distanceTo(b) * 0.92, mid.x, mid.y + 0.12, mid.z).quaternion.copy(
        beam.quaternion,
      )
      if (d % 4 === 0) {
        box(trim, steel, 0.47, 0.8, 0.42, a.x, a.y - 0.17, a.z, 0.065)
        box(trim, lamp, 0.5, 0.16, 0.44, a.x, a.y + 0.15, a.z)
      }
    }
  }
  batch(trim)
  const hoops = add(group, new T.Group())
  if (mintX !== undefined) {
    for (const u of [0.35, 0.58, 0.81]) {
      const ring = hoop(hoops, ice, 1.5, 0.075, 1 + 9 * u * (1 - u), false)
      ring.position.x = pipe.center(12) + (mintX - pipe.center(12)) * u
      ring.position.z = -pipe.start - 12 - 16 * u
      ring.position.y += pipe.entry.y
      ring.rotation.y = -0.63
    }
  }
  const uniforms = track.material.uniforms
  return (g: Game, _: unknown, t: number) => {
    const d = g.p.z - pipe.start
    // Keep the banks visible alongside mint until its camera passes under the bend.
    group.visible = d < 35 || !!g.overclock
    if (!group.visible) return
    hoops.visible = !!g.overclock?.canCross(g)
    uniforms.clock.value = t
    uniforms.boost.value =
      t && g.overclock ? Math.max(0, 1 - (g.tick - g.overclock.boostTick) / (HZ * 0.46)) : 0
    uniforms.leader.value.set(g.overclock?.offset ?? 0, g.overclock ? d : -30)
  }
}

// The wing tips follow the curved surface a few metres behind 07.
export function carve(g: Game, wide: T.Vector3Like) {
  const run = g.overclock!
  const d = g.p.z - run.start
  const z = wide.z - 0.7
  if (run.flight)
    return {
      x: wide.x * 0.82,
      y: wide.y + z * T.MathUtils.clamp(g.v.y / Math.max(1, g.v.z), -1.4, 1.4) * 0.46,
      z,
    }
  const x = T.MathUtils.clamp(run.offset * 0.66 + wide.x * 0.49, -5.22, 5.22)
  return {
    x: run.center(d + z) - run.center(d) + x - run.offset,
    y: wide.y + run.floor(d + z, x) - run.floor(d, run.offset),
    z,
  }
}
