import * as T from 'three'
import { district } from './city.ts'
import type { Course } from './levels.ts'

// The same tile supplies cloud formations, turbulent bands on the planet,
// and the last few levels of detail on the horizon. Share it across courses.
function cloudNoise() {
  const size = 256
  let seed = 924
  const pixels = Uint8Array.from({ length: size * size }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed >>> 24
  })
  const tile = new T.DataTexture(pixels, size, size, T.RedFormat)
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.magFilter = T.LinearFilter
  tile.minFilter = T.LinearMipmapLinearFilter
  tile.generateMipmaps = true
  tile.needsUpdate = true
  return tile
}

const noise = cloudNoise()
export function horizon(root: T.Group, course: Course) {
  const clock = { value: 0 }
  // Set the orbit by course so a replay always opens on the same vista.
  const color = course.color
  const phase = ((color >> 8) % 17) / 16
  const orbit = new T.Vector3(0.48 * phase - 0.24, 0.106 + 0.085 * phase, 0.097 + 0.042 * phase)
  // Place the disk in the opening between tall switching banks.
  if (course.name === 'Tesla') orbit.set(-0.157, 0.143, 0.112)
  if (course.name === 'Hopper') orbit.set(-0.116, 0.178, 0.094)
  if (course.name === 'Ampere') orbit.set(0.068, 0.148, 0.096)
  district(root, course, clock)
  const sky = new T.Mesh(
    new T.BoxGeometry(2, 2, 2),
    new T.ShaderMaterial({
      uniforms: {
        tint: { value: new T.Color(color) },
        clock,
        orbit: { value: orbit },
        mist: { value: noise },
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 direction;
        void main(){
          direction = position;
          vec4 clip = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
          gl_Position = clip.xyww;
        }`,
      fragmentShader: `
        varying vec3 direction;
        uniform vec3 tint, orbit;
        uniform sampler2D mist;
        uniform float clock;
        float hash(vec2 p) {
          vec3 q = fract(p.xyx*vec3(.1031,.103,.0973));
          q += dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        float turbulence(vec2 p){
          return dot(vec4(texture2D(mist,p).r,texture2D(mist,p*2.15).r,
                    texture2D(mist,p*4.9).r,texture2D(mist,p*11.3).r),vec4(.49,.29,.15,.07));
        }
        float stars(vec2 p){
          vec2 cell = floor(p);
          float power = hash(cell);
          vec2 s = fract(p)-.2-.6*vec2(hash(cell+17.),hash(cell-13.));
          float r = length(s);
          return smoothstep(.955,.999,power)*(1.-smoothstep(.0,.115,r)+.08*exp(-r*7.));
        }
        vec3 planet(vec3 d, vec3 sky){
          vec3 axis = normalize(vec3(orbit.xy,-1.));
          if (dot(d, axis)<.90) return sky;
          vec3 right = normalize(cross(axis,vec3(0.,1.,0.)));
          vec3 up = cross(right,axis);
          vec2 p = vec2(dot(right,d),dot(up,d))/orbit.z;
          p = mat2(.96,-.28,.28,.96)*p;
          float r = length(p);
          float face = 1.-smoothstep(.992,1.008,r);
          float z = sqrt(max(0.,1.-r*r));
          vec2 coord = vec2(p.x*.008+clock*.000012,p.y*.061-.023*z);
          float bands = turbulence(coord+vec2(0.,.017*turbulence(coord*.26)));
          float light = clamp(.45*p.x-.81*p.y+.24*z,0.,1.);
          vec3 disk = mix(vec3(.015,.017,.089),vec3(.46,.064,.125),light);
          disk += vec3(.52,.095,.073)*(bands-.43)*(light+.065);
          disk += vec3(1.,.51,.19)*pow(light,5.);
          float rim = exp(-abs(r-1.)*47.);
          sky = mix(sky,disk,face);
          sky += mix(vec3(.07,.12,.43),vec3(1.7,.54,.12),light)*(rim+.37*exp(-abs(r-1.)*7.));

          // Compressed concentric bands of ice and copper dust. Cut a
          // dark channel through the rings and eclipse the rear arcs.
          float radius = length(p*vec2(1.,5.8));
          float aa = max(.01,fwidth(radius));
          float belt = smoothstep(1.52,1.88,radius)*(1.-smoothstep(2.15,2.52,radius));
          float gap = smoothstep(.016,.03+aa,abs(radius-2.11));
          float ice = .36+.13*cos(radius*54.)*(1.-smoothstep(.025,.073,aa));
          float ring = ice*belt*gap+.47*exp(-abs(radius-1.79)*40.)+.3*exp(-abs(radius-2.45)*51.);
          vec3 dust = mix(vec3(.81,.23,.36),vec3(2.5,1.39,.68),smoothstep(-2.,1.,p.x));
          return sky+dust*ring*(1.-face*step(0.,p.y));
        }
        // A pair of shuttles on the orbital approach. Leave the exhaust
        // inside the sky pass so towers and the playing surface occlude it.
        vec3 shuttle(vec3 d, float phase, float height, float slope){
          float x = d.x-fract(phase)+.5;
          float y = abs(d.y-height-slope*d.x);
          float lamp = exp(-425.*length(vec2(x,y)));
          float trail = exp(-y*810.)*smoothstep(-.072,0.,x)*(1.-step(0.,x));
          float gate = 1.-smoothstep(-.945,-.89,d.z);
          return vec3(1.,.72,.46)*(2.9*lamp+.74*trail)*gate;
        }
        // A dropped shoulder, machine room and narrow mast on the skyline.
        // Shift the azimuth with camera translation to give the skyline depth.
        float city(vec3 d, float distance, float count, float base){
          vec3 v = normalize(d + cameraPosition/distance);
          float x = atan(v.x,-v.z)*count/6.2831853;
          float id = floor(x);
          float seed = hash(vec2(id,count));
          float u = abs(fract(x)-.5);
          float y = v.y-base;
          float roof = seed*.049-.008*step(.29,u)+.011*step(.64,seed)*step(u,.13);
          roof += step(u,.055)*step(.82,seed)*.024;
          return (1.-smoothstep(roof,roof+.0016,y))*step(u,.35+.12*seed);
        }
        void main(){
          vec3 d = normalize(direction);
          float dusk = exp(-11.*abs(d.y-.06));
          float angle = length(d-normalize(vec3(-.052,.087,-1.)));
          float sun = exp(-angle*5.2);
          vec3 sky = vec3(.006,.011,.061)+vec3(.049,.073,.23)*exp(-6.*abs(d.y));
          sky += tint*(.004+.044*dusk);
          sky += vec3(.51,.071,.074)*dusk+vec3(.32,.048,.032)*sun;
          sky += stars(d.xy*78.+20.*d.z)*smoothstep(.09,.34,d.y);
          sky = planet(d,sky);

          // Underlight the trailing edges of the high cloud bank.
          vec2 uv = vec2(d.x-.5*d.z,d.y-.07*d.x)*vec2(.042,.23)+vec2(clock*.000017,0.);
          uv.y += .017*turbulence(uv*.38);
          float veil = turbulence(uv);
          float cloud = smoothstep(.46,.68,veil);
          float fringe = max(0.,veil-turbulence(uv-vec2(0.,.0018)));
          float layer = exp(-abs(d.y-.147)*5.);
          sky = mix(sky,vec3(.025,.027,.093),.72*cloud*layer);
          sky += layer*(cloud*.13+fringe*1.7)*vec3(1.,.32,.16)*(.31+sun*1.55);
          sky += vec3(1.15,.25,.06)*sun*dusk;
          sky += shuttle(d,.622+.0023*clock,.167,.22);
          sky += shuttle(vec3(-d.x,d.yz),.204+.0014*clock,.096,-.18);
          sky = mix(sky,vec3(.21,.089,.29)+vec3(.92,.26,.09)*sun,.6*city(d,1800.,405.,.042));
          sky = mix(sky,vec3(.063,.036,.16)+vec3(.46,.13,.057)*sun,.73*city(d,975.,262.,.023));
          sky += vec3(2.7,.96,.27)*(exp(-angle*26.)+1.6*(1.-smoothstep(.019,.021,angle)));
          sky = mix(vec3(.013,.029,.081)+.02*tint,sky,smoothstep(-.156,.04,d.y));
          gl_FragColor = vec4(sky,1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 100
  root.add(sky)
  return (flow: number) => {
    clock.value = flow
  }
}
