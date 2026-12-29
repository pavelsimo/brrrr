import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Level } from './levels.ts'

// Station along the course, axle height, signed radius (left/right wall).
// A fourth coordinate turns the intake upwards under a jump, at that X.
// The openings follow the route, including the vertical climb on Pascal.
// Leave the tunnels, rail motors, boss arenas and the skyline between banks open.
type Intake = [z: number, y: number, radius: number, floorX?: number]
const stations: Record<Level, Intake[]> = {
  volta: [
    [38, 1, -11],
    [58, 6, 8],
    [246, 8, 12],
    [238, -5, 9, 2],
    [274, 11, -9],
    [308, 14, 7],
    [388, 16, -12],
    [385, 3, 11, 0],
    [427, 12, 9],
    [504, 16, -7],
    [590, 12, 11],
    [681, 14, -10],
    [756, 11, 12],
  ],
  ampere: [
    [36, 4, 8],
    [71, 3, -11],
    [124, 6, 10],
    [169, 11, -8],
    [242, 7, -11],
    [322, 6, 9],
    [401, 8, -8],
    [466, 8, 11],
    [530, 7, -8],
    [584, 10, 12],
    [619, 8, -9],
    [686, 9, 8],
  ],
  pascal: [
    [48, 10, 11],
    [48, -5, 9, 6],
    [90, 23, -10],
    [128, 36, 9],
    [139, 25, 9, 5],
    [182, 56, -13],
    [282, 69, 12],
    [358, 78, -8],
    [396, 83, 8],
    [504, 87, -11],
    [500, 69, 10, 5],
    [590, 90, 8],
    [659, 88, -12],
  ],
  fermi: [
    [56, 5, -8],
    [99, 9, 11],
    [167, 14, -9],
    [260, 14, -12],
    [252, 4, 11, 0],
    [337, 21, 8],
    [447, 19, -10],
    [551, 23, 9],
    [643, 21, -11],
  ],
  blackwell: [
    [43, 6, -12],
    [74, 9, 10],
    [101, 4, 10, -1],
    [116, 17, -8],
    [345, 23, 12],
    [395, 28, -8],
    [455, 30, -12],
    [454, 19, 11, 2],
    [543, 44, 9],
    [673, 43, 13],
    [680, 27, 11, 0],
    [774, 45, -9],
    [855, 46, 10],
    [960, 42, -12],
    [1027, 45, 9],
  ],
  maxwell: [
    [40, 4, -9],
    [93, 5, 11],
    [320, 8, -9],
    [376, 8, 12],
    [457, 12, -9],
    [528, 7, 8],
    [633, 8, 12],
    [726, 10, -10],
    [820, 9, -11],
    [879, 12, 8],
  ],
  kepler: [
    [83, 19, -10],
    [174, 9, 8],
    [249, 4, -10],
    [353, 1, 8],
    [442, 0, -9],
    [538, -2, 12],
    [615, -3, -8],
    [694, 0, 9],
  ],
  turing: [
    [53, 24, 9],
    [145, 18, -10],
    [421, 10, 11], // Keep the angled housing behind the bank3 fan roof.
    [536, 3, -8],
    [643, 1, 9],
    [754, 1, -10],
    [864, 0, 11],
    [935, -2, -8],
    [1066, 0, 9],
  ],
  tesla: [
    [37, 5, 7],
    [68, 3, -8],
    [136, 5, 9],
    [233, 8, -9],
    [314, 7, 11],
    [398, 8, 7],
    [484, 15, -10],
    [559, 14, 9],
  ],
  hopper: [
    [77, 15, 9],
    [135, 18, -10],
    [243, 19, 9],
    [328, 18, -10],
    [448, 20, 10],
    [527, 18, -8],
    [601, 21, 10],
  ],
  rubin: [
    [84, 16, -8],
    [157, 2, 8],
    [267, 20, 10],
    [387, 11, -12],
    [450, 15, 8],
    [553, 13, 11],
    [621, 18, -10],
    [752, 14, 9],
  ],
  ada: [
    [87, 7, -8],
    [176, 12, 9],
    [280, 14, -8],
    [374, 11, 10],
    [491, 18, -10],
    [579, 14, 8],
    [688, 18, 9],
    [769, 19, -8],
  ],
}

// Cut a matching opening all the way through the rows of local scenery.
// The far city still shows through gaps between the housings.
export function intakeAt(level: Level, side: number, z: number, margin = 0) {
  return stations[level].some(
    ([at, , r, floorX]) =>
      floorX === undefined && side * r > 0 && Math.abs(z - at) < Math.abs(r) * 1.32 + margin,
  )
}

export function floorIntakes(level: Level) {
  return stations[level].filter((s): s is [number, number, number, number] => s[3] !== undefined)
}

// End the pistons on the load-bearing grille, above the rotor.
export function grateHeight(level: Level, x: number, z: number) {
  for (const [at, y, r, floorX] of stations[level]) {
    if (floorX !== undefined && Math.max(Math.abs(at - z), Math.abs(x - floorX)) < 1.38 * r)
      return y + 0.047 * r
  }
}

const tau = Math.PI * 2
const maxBlades = 9
let assembly: T.BufferGeometry

// Local +Z points out of the bore. Keep the lips, impeller, guide rails and
// backplate in a single indexed mesh. The backplate sits half a radius down.
function intakeGeometry() {
  const parts: T.BufferGeometry[] = []
  function part(geometry: T.BufferGeometry, kind: number) {
    geometry.deleteAttribute('uv')
    const ids = new Uint8Array(geometry.attributes.position.count).fill(kind)
    geometry.setAttribute('part', new T.BufferAttribute(ids, 1))
    parts.push(geometry)
  }
  // Sweep a profile from the axle outward. The last rows of the housing
  // transition from a round bell mouth to the chamfered wall opening.
  function sweep(kind: number, sides: number, ...rows: [r: number, z: number, square?: boolean][]) {
    const pos: number[] = [],
      idx: number[] = []
    for (const [r, z, square] of rows) {
      const offset = pos.length / 3
      for (let j = 0; j < sides; j++) {
        const a = (tau * j) / sides
        const x = Math.cos(a),
          y = Math.sin(a)
        const radius = square ? r / Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.56) : r
        pos.push(x * radius, y * radius, z)
        if (!offset) continue
        const i = offset + j,
          next = offset + ((j + 1) % sides)
        idx.push(i - sides, i, next, i - sides, next, next - sides)
      }
    }
    const geo = new T.BufferGeometry()
      .setIndex(idx)
      .setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.computeVertexNormals()
    part(geo, kind)
  }
  part(new T.CircleGeometry(1.026, 48).translate(0, 0, -0.55), 0)
  sweep(1, 48, [1.02, -0.56], [1.02, -0.48], [0.986, -0.42], [0.986, -0.072], [1.016, -0.016], [1.046, 0.012])
  sweep(2, 48, [1.046, 0.012], [1.064, 0.024], [1.142, 0.024], [1.174, -0.017], [1.188, -0.052])
  sweep(
    3,
    48,
    [1.188, -0.052],
    [1.215, -0.053],
    [1.31, -0.053, true],
    [1.356, -0.105, true],
    [1.356, -0.72, true],
  )
  for (let i = 0; i < maxBlades; i++) {
    const blade = new T.PlaneGeometry(1, 1, 4, 8)
    const p = blade.attributes.position
    for (let j = 0; j < p.count; j++) {
      const u = p.getX(j),
        v = p.getY(j) + 0.5
      const a = 0.68 * v * v - 0.22 * v + u * (0.74 - 0.3 * v)
      const r = 0.18 + 0.775 * v
      // Consecutive sections change both pitch and camber.
      const z = -0.234 + 0.168 * u * (0.57 + 0.43 * v) + (0.25 - u * u) * 0.105 + 0.029 * v * v
      p.setXYZ(j, r * Math.cos(a), r * Math.sin(a), z)
    }
    blade.computeVertexNormals()
    part(blade, 20 + i)
  }
  part(new T.CircleGeometry(0.17, 32).translate(0, 0, -0.041), 5)
  sweep(5, 32, [0.17, -0.041], [0.199, -0.05], [0.235, -0.104], [0.248, -0.13], [0.248, -0.329])
  // Fixed uprights extend into the lower shaft. Side rails throw
  // highlights along the gap in the surrounding banks of capacitors.
  for (const s of [-1, 1]) {
    part(new T.BoxGeometry(0.145, 4.6, 0.38).translate(s * 1.225, -1.02, -0.174), 6)
    part(new T.BoxGeometry(0.089, 4.56, 0.09).translate(s * 1.227, -1.04, 0.046), 7)
    part(new T.BoxGeometry(0.29, 1.98, 0.54).translate(s * 0.89, -2.31, -0.29), 6)
    for (const y of [-0.89, 0.89]) {
      part(new T.BoxGeometry(0.32, 0.147, 0.21).translate(s * 1.213, y, 0.016), 6)
    }
  }
  part(new T.BoxGeometry(2.48, 0.21, 0.64).translate(0, -1.31, -0.26), 6)
  part(new T.BoxGeometry(2.28, 1.93, 0.36).translate(0, -2.3, -0.3), 8)
  // Feet land on the fixed truss over the floor units. The shorter
  // wall fans also carry a four-arm bearing support across their mouths.
  for (let i = 0; i < 4; i++) {
    const brace = new T.BoxGeometry(0.91, 0.077, 0.091)
    brace.translate(0.62, 0, 0.012).rotateZ((tau * (i + 0.5)) / 4)
    part(brace, 10)
  }
  sweep(10, 32, [0.191, -0.059], [0.191, 0.043], [0.208, 0.067], [0.228, 0.058], [0.242, -0.084])
  part(new T.CircleGeometry(0.2, 32).translate(0, 0, 0.042), 10)
  // A pair of slanted guards on either side of the open centerline.
  for (const height of [-0.78, -0.435, 0.435, 0.78]) {
    const width = 2 * Math.sqrt(1.12 * 1.12 - height * height)
    part(new T.BoxGeometry(width, 0.055, 0.17).rotateX(-0.37).translate(0, height, 0.066), 11)
  }
  // Submit the rotor and lip before the recessed, perforated back wall.
  parts.reverse()
  const assembly = mergeGeometries(parts)
  assembly.computeBoundingBox()
  return assembly
}

// Hot exhaust, sky reflection and casing enamel. The lamp behind the
// impeller and the light outside the duct are deliberately different.
const finishes: Record<Level, [number, number, number]> = {
  volta: [0xff6025, 0x68ffdc, 0x14796f],
  pascal: [0xff5322, 0xf6ff9a, 0x6a8240],
  ampere: [0x1be0ff, 0xa0e8ff, 0x255c85],
  fermi: [0xffad38, 0xc0ff86, 0x326954],
  hopper: [0xff7038, 0x84e7ff, 0xb84729],
  tesla: [0xff7427, 0x82c7ff, 0x3d5f86],
  kepler: [0x469fff, 0x7dffff, 0x617bb6],
  blackwell: [0xee4397, 0x59d8ff, 0x623d95],
  maxwell: [0xff4222, 0xffcb70, 0xb0442c],
  rubin: [0xff825e, 0x7adeff, 0x245781],
  turing: [0xff3f72, 0x9a80ff, 0x8e2556],
  ada: [0x9d48ff, 0xff9ecd, 0x672c8a],
}

// The forging and freight lines have safety louvres. The fast transit
// lines use a denser impeller and a deeper, annular light chamber.
const louvres = new Set<Level>(['maxwell', 'tesla', 'hopper', 'pascal'])
const transit = new Set<Level>(['rubin', 'ampere', 'ada', 'turing'])
const style = (level: Level) => (louvres.has(level) ? 1 : transit.has(level) ? 2 : 0)
const wallX = (r: number) => Math.sign(r) * (16 + 0.62 * Math.abs(r))
const yaw = 1.12
// Reuse the rotor's actual phase and projected silhouette on both the
// shaft walls and the metalwork in front of them. No shadow render pass.
const rotation = `
  uniform float shaftType;
  float vaneCount(float size,float floorUnit){
    if(floorUnit>.5)return 9.;
    if(shaftType>1.5)return size<9.5 ? 7. : 9.;
    return size<9.5 ? 6. : 7.;
  }
  float shaftSpin(vec3 base,float size,float t){
    float seed=fract(base.z*.0347);
    float speed=(.53+.38*seed)*sign(base.x+.01)*(10./size);
    return t*speed+seed*6.28;
  }
`
const penumbra = `
  float bladeShadow(float radius,float angle,float depth,float spin,float blades){
    float projected=radius/(1.+max(0.,depth+.22)*1.76);
    float v=clamp((projected-.18)/.775,0.,1.);
    float sweep=angle-spin-(.68*v-.22)*v;
    float halfWidth=(.74-.30*v)*.5;
    float sector=6.28318530718/blades;
    float offset=abs(fract(sweep/sector+.5)-.5)*sector;
    float feather=.025+.18*min(1.1,abs(depth+.22))+.052*max(radius-1.,0.);
    return 1.-smoothstep(halfWidth-feather,halfWidth+feather,offset);
  }
`

// A short bank of projectors follows the visible stretch of road. Each
// position carries a signed radius so the two orientations share a pass.
const lamps = Array.from({ length: 6 }, () => new T.Vector4())
const lampCount = { value: 0 }
const lampClock = { value: 0 }
const lampType = { value: 0 }
const lampColor = new T.Color()
export function updateShaftLights(level: Level, z: number, t: number) {
  lampClock.value = t
  lampType.value = style(level)
  lampColor.setHex(finishes[level][0])
  let i = 0
  for (const [at, y, r, x] of stations[level]) {
    if (at < z - 53 || at > z + 82) continue
    lamps[i++].set(x ?? wallX(r), y, -at, x === undefined ? Math.abs(r) : -r)
    if (i === lamps.length) break
  }
  lampCount.value = i
}
export function shaftLights(shader: T.WebGLProgramParametersWithUniforms) {
  shader.uniforms.shaftType = lampType
  shader.uniforms.intakes = { value: lamps }
  shader.uniforms.intakeCount = lampCount
  shader.uniforms.intakeTime = lampClock
  shader.uniforms.backlight = { value: lampColor }
  shader.fragmentShader =
    `
    #ifdef USE_SHADOWMAP
    uniform vec4 intakes[${lamps.length}];
    uniform int intakeCount;
    uniform vec3 backlight;
    uniform float intakeTime;
    ${rotation}
    ${penumbra}
    vec3 shaftLight(vec3 eye,vec3 N){
      if(intakeCount==0 || dot(eye,eye)>4096.) return vec3(0.);
      vec3 worldPos=cameraPosition-eye;
      vec3 R=reflect(-normalize(eye),N);
      float light=0.;
      for(int i=0;i<intakeCount;i++){
        vec4 unit=intakes[i];
        float size=abs(unit.w);
        vec3 delta=(worldPos-unit.xyz)/size;
        float d2=dot(delta,delta);
        if(d2>=9.)continue;
        float s=sign(unit.x);
        vec3 p=unit.w<0. ? vec3(delta.x,-delta.z,delta.y) :
          vec3(delta.x*${Math.cos(yaw)}+s*delta.z*${Math.sin(yaw)},delta.y,
               delta.z*${Math.cos(yaw)}-s*delta.x*${Math.sin(yaw)});
        if(p.z<=0.)continue;
        vec3 L=-delta*inversesqrt(max(.001,d2));
        float radial=length(p.xy);
        float beam=1.-smoothstep(.75,1.52,radial/(1.+.45*p.z));
        float phase=shaftSpin(unit.xyz,size,intakeTime);
        float vanes=vaneCount(size,unit.w<0. ? 1. : 0.);
        float shade=bladeShadow(radial,atan(p.y,p.x+.0001),p.z,phase,vanes);
        float diffuse=max(0.,dot(N,L));
        float shine=smoothstep(.57,.98,dot(R,L));
        float falloff=(1.-smoothstep(2.4,9.,d2))/(1.+.43*d2);
        light+=beam*falloff*(1.-.86*shade)*(.041+.41*diffuse+.39*shine*shine);
      }
      return backlight*light*(1.-smoothstep(1024.,4096.,dot(eye,eye)));
    }
    #endif
  ` +
    shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `
    #include <lights_fragment_end>
    #ifdef USE_SHADOWMAP
      reflectedLight.indirectSpecular+=shaftLight(vViewPosition*mat3(viewMatrix),normal*mat3(viewMatrix));
    #endif
  `,
    )
}

function intakeMaterial(level: Level, time: { value: number }, low: { value: boolean }) {
  const [fire, sky, paint] = finishes[level].map((c) => new T.Color(c))
  return new T.ShaderMaterial({
    uniforms: {
      fire: { value: fire },
      sky: { value: sky },
      paint: { value: paint },
      // The climb repeatedly puts the landing right against the fan.
      exposure: { value: level === 'pascal' ? 0.65 : 1 },
      shaftType: { value: style(level) },
      time,
      low,
    },
    side: T.DoubleSide,
    vertexShader: `
      ${rotation}
      attribute float part;
      uniform float time;
      varying vec3 p,n,eye;
      varying float range;
      flat varying float surface,spin,blades,grated,coverage;
      void main(){
        p = position;
        n = normal;
        surface = part;
        // Phase belongs to the physical station, even as the draw list changes.
        vec3 base=instanceMatrix[3].xyz;
        float size=length(instanceMatrix[0].xyz);
        // Use the entire housing's angular radius, so the blade, hub and
        // guard stay in the same light as the camera passes the intake.
        coverage=smoothstep(.15,.55,size/max(1.,distance(cameraPosition,base)));
        grated=step(.5,instanceMatrix[2].y);
        blades=vaneCount(size,grated);
        // The large, open impellers turn more slowly.
        spin=shaftSpin(base,size,time);
        if(part>=20.+blades || (part==10. && blades!=6. && grated<.5)
           || (part==11. && (shaftType!=1. || grated>.5))
           || (grated>.5 && part>=6. && part<=8.)){
          gl_Position=vec4(0.,0.,2.,1.);
          return;
        }
        if(part>=20.){
          surface=4.;
          float a=spin+(part-20.)*6.28318530718/blades;
          mat2 rotor = mat2(cos(a),sin(a),-sin(a),cos(a));
          p.xy=rotor*p.xy;
          n.xy=rotor*n.xy;
        }
        vec4 world = instanceMatrix*vec4(p,1.);
        eye=(cameraPosition-world.xyz)*mat3(instanceMatrix);
        range=distance(cameraPosition,world.xyz);
        gl_Position=projectionMatrix*modelViewMatrix*world;
      }
    `,
    fragmentShader: `
      varying vec3 p,n,eye;
      varying float range;
      flat varying float surface,spin,blades,grated,coverage;
      uniform vec3 fire,sky,paint;
      uniform float shaftType,exposure;
      uniform bool low;
      const float tau=6.28318530718;
      float band(float q, float w, float aa) {
        return 1.-smoothstep(w-aa,w+aa,abs(q));
      }
      float spot(float d,float w){
        float x=d/w;
        return 1./(1.+x*x);
      }
      ${penumbra}
      // A subpixel hole converges to the average openness of the grille.
      float perforations(vec2 q,float pixel){
        q.x += .5*mod(floor(q.y),2.);
        float r=length(fract(q)-.5);
        float holes=band(r,.332,pixel*.57);
        return mix(holes,.347,smoothstep(.22,.81,pixel));
      }
      void main(){
        vec3 N=normalize(n)*(gl_FrontFacing ? 1. : -1.);
        vec3 V=normalize(eye);
        vec3 R=reflect(-V,N);
        float r=length(p.xy);
        float a=atan(p.y,p.x+.00001);
        float aa=clamp(.54*max(fwidth(p.x),fwidth(p.y)),.00045,.04);
        float detail=1.-smoothstep(.004,.015,aa);
        vec2 q=abs(p.xy);
        float heat=clamp(.39-.58*p.y,0.,1.);
        float spoke=bladeShadow(r,a,p.z,spin,blades);
        float beam=1.-.91*spoke;
        float key=clamp(.48+.42*N.y+.18*N.z-.23*N.x,.04,1.);
        float catchLight=spot(R.y-.46,.095)+.47*spot(R.x+.54,.077);
        vec3 cold=vec3(.46,.69,1.)*.61+.39*sky;
        vec3 metal=vec3(.052,.085,.133)*key+cold*(.021+.082*catchLight);
        vec3 color=vec3(0.);
        if(surface<.5){
          // Recessed, backlit punch plate with dark radial stiffeners.
          float dots=low ? .347 : perforations(p.xy*36.,aa*72.);
          float rim = spot(r-.81,.29);
          float rib=band(fract(a*12./tau)-.5,.034,aa*2.);
          float grille = (.035+.97*dots)*(.07+.93*rim);
          float lamp=spot(r-.82,.13)*spot(p.x-.18,.58);
          color=fire*grille*(.42+.86*heat+1.1*lamp)*(.88-.74*rib);
          color+=(fire+.19)*.36*spot(r-.94,.019);
          if(shaftType==2.){
            float coils=spot(r-.72,.025)+.63*spot(r-.84,.017);
            color=fire*(.07+.28*dots+coils)*(.96-.72*rib);
            color+=sky*.37*coils*coils;
          }
          color*=.55+.45*beam;
        }else if(surface<1.5){
          // The diverging light projects a broad moving shadow on the
          // interior walls, with two narrow bands of reflected copper.
          float cut=band(fract(a*44./tau)-.5,.28,aa*7.)*detail;
          float wall=band(p.z+.275,.13,aa);
          float strip=band(p.z+.116,.014,aa);
          float reflection=spot(p.z+.055,.014);
          color=metal*.44+fire*(.22+.85*heat)*beam;
          color*=1.-.73*cut*wall;
          color+=cold*(.089+.24*beam)*reflection;
          color+=fire*(.19+1.28*heat)*strip*beam;
          color+=cold*.16*key*step(-.04,p.z);
        }else if(surface<2.5){
          float segment=fract(a*16./tau+.5)-.5;
          float joint=band(abs(segment)-.5,.019,aa*2.7);
          float screw=length(vec2(segment*.41,r-1.10));
          float gasket=band(r-1.154,.017,aa);
          float bolt=band(screw,.022,aa);
          float strip=band(r-1.057,.011,aa);
          float nick=band(r-1.114,.003,aa)*detail;
          vec3 enamel=mix(vec3(.39,.455,.51),paint,.46)*(.57+.6*key);
          color=enamel*(.5+.5*beam)+metal*(.33+.31*catchLight);
          color+=fire*(.63*heat+.053)*beam;
          color+=.54*cold*spot(r-1.049,.008);
          color*=1.-.9*max(max(joint,gasket),max(bolt,nick*.72));
          color+=vec3(.23,.29,.34)*band(screw,.012,aa);
          if(shaftType==2.){
            color*=.57;
            color+=fire*band(r-1.09,.021,aa)*band(segment,.31,.043);
          }
          color+=sky*strip*band(segment,.29,.025);
        }else if(surface<3.5){
          // Cast corner plates, diagonal louvres and recessed fasteners.
          float edge=max(q.x,q.y);
          float vent=band(edge-1.145,.073,aa)*smoothstep(1.235,1.31,r);
          float slit=band(fract((q.x+.37*q.y)*16.)-.5,.29,aa*16.);
          float fastener=length(q-vec2(.972));
          float recess=band(fastener,.066,aa);
          float flange = smoothstep(1.217,1.24,r);
          color=metal*.54+paint*(.22+.64*key)*flange;
          color+=fire*beam*(.17+.54*heat)*spot(r-1.05,.42);
          color*=1.-.85*max(recess,vent*(.21+.79*slit));
          color+=cold*.29*band(fastener,.043,aa);
          color+=cold*.68*band(edge-1.296,.009,aa);
          if(shaftType==1.){
            float caution=band(edge-1.255,.047,aa)*band(q.x,.82,aa);
            float flash=step(.51,fract((q.x+.55*q.y)*6.));
            color=mix(color,vec3(.61,.24,.026)*flash+.018,caution*detail);
          }
          color*=.28+.72*smoothstep(-.44,-.05,p.z);
        }else if(surface<4.5){
          float v=clamp((r-.18)/.775,0.,1.);
          float polar=(a-spin-(.68*v-.22)*v)*blades/tau;
          float across=(fract(polar+.5)-.5)*(tau/blades)/(.74-.30*v);
          float lip=band(abs(across)-.48,.022,aa*1.7);
          float red=band(v-.876,.039,aa);
          float tip=band(v-.949,.012,aa);
          float brushed=low ? 0. : sin(420.*r+across*4.)*.089*detail;
          float light=spot(R.y-.16,.19)*(.26+.58*v)+.49*spot(R.x+.41,.11);
          float occlusion=smoothstep(.04,.40,v)*(1.-.57*smoothstep(.87,1.,v));
          // A narrow, polished leading edge against satin rolled metal.
          float glint=spot(R.y-.19,.045)*spot(R.z-.83,.38);
          color=metal*.35+cold*light*(.295+.34*across+brushed)+cold*.43*glint;
          color+=paint*(.046+.14*key);
          color+=fire*(.023+.26*heat)*(.31+2.*across*across);
          color+=cold*(lip*(.16+.39*key)+.11*tip)+fire*.44*red;
          color*=.13+.87*occlusion;
          if(blades==6.||grated>.5)color*=1.-.56*band(fract(a*4./tau)-.5,.053,.04);
          if(shaftType==1.)color*=1.-.54*band(abs(q.y-.61)-.17,.064,.053);
          if(shaftType==2.){
            color*=.79;
            color+=fire*(.9*tip+.24*lip)+sky*.16*band(v-.407,.013,aa);
          }
        }else if(surface<5.5){
          float angle=abs(cos(a+1.07));
          float trim=band(r-.209,.011,aa);
          float facet=fract(a*6./tau+.5)-.5;
          float bolt=length(vec2(facet*.129,r-.129));
          if(shaftType==2.){
            float iris=band(r-.101,.022,aa);
            color=metal*.68+fire*iris*(.57+.55*beam);
            color+=sky*(.52*band(r,.046,aa)+.26*spot(r-.151,.013));
          }else{
            float cut=abs(p.x-.30*p.y);
            float slot=band(min(cut,abs(cut-.054)),.012,aa)*band(p.y,.059,aa);
            color=mix(metal,vec3(.19,.27,.39)+cold*pow(angle,6.)*.45,1.-smoothstep(.163,.19,r));
            color*=1.-.91*max(slot,band(bolt,.014,aa));
            color*=1.-.75*band(r-.098,.005,aa);
          }
          color+=sky*.67*trim+fire*heat*spot(r-.233,.019)*.46;
          color+=cold*.32*spot(r-.161,.006);
        }else if(surface>10.5){
          float louvre=p.z+.39*(q.y-(q.y>.61?.78:.435))*sign(p.y);
          color=metal+paint*.27+fire*.48*beam*heat;
          color*=.34+.66*smoothstep(.011,.16,louvre);
          color+=cold*.28*band(louvre-.144,.008,aa);
          color+=vec3(.64,.22,.036)*step(.97,r);
        }else if(surface>9.5){
          float ridge=band(abs(q.x-q.y)-.041,.008,aa);
          float hole=length(q-vec2(.71));
          if(r<.25){
            float disc=1.-smoothstep(.173,.193,r);
            float vent=band(fract(r*22.)-.5,.24,aa*22.)*step(.06,r);
            color=metal+paint*.26+fire*.22*beam;
            color*=1.-.85*vent*disc;
            color+=sky*.67*band(r-.156,.009,aa);
            color+=cold*.23*band(r,.049,aa);
          }else{
            color=metal*.78+paint*.18+fire*.29*beam;
            color*=.4+.6*smoothstep(-.032,.053,p.z);
            color+=cold*.28*ridge;
            color*=1.-.86*band(hole,.027,aa);
            color+=cold*.33*band(hole,.016,aa);
          }
        }else{
          // Vertical feed rails carry the moving pool of light below
          // the intake, into the otherwise unlit service trench.
          float pool=spot(r-1.1,.84);
          float spill=pool*beam*(.24+.84*heat);
          if(surface<6.5){
            color=metal*.63+paint*.17*key+fire*.48*spill;
            color+=sky*.52*band(q.y-.89,.018,aa)*step(.06,p.z);
          }else if(surface<7.5){
            float seam=band(fract(p.y*.82+.5)-.5,.046,aa);
            float highlight=spot(q.x-1.21,.009);
            color=metal*.31+vec3(.32,.08,.019)*key+fire*spill*.94;
            color+=cold*.19*spot(R.y-.47,.073)+vec3(.36,.23,.076)*highlight;
            color*=1.-.79*seam;
          }else{
            float row=fract(p.y*8.);
            float grille=band(row-.5,.29,aa*8.);
            color=metal*.24+fire*(.064+.71*spill)*(.22+.78*grille);
          }
          color*=.16+.84*smoothstep(-3.4,-1.23,p.y);
        }
        // Keep the rotating satin highlights but roll off the bright rim
        // and hot grille below the deck lighting. Cool reflected sky fills
        // the deepest shadows, especially when the duct fills the view.
        float luma=dot(color,vec3(.2126,.7152,.0722));
        float peak=max(color.r,max(color.g,color.b));
        float shade=(1.-exposure)*coverage;
        color=mix(vec3(luma),color,.70-.20*coverage-.24*shade);
        color*=exposure*(.75-.22*coverage)*(1.-.48*grated)/(1.+(.82+shade)*mix(peak,luma,.24));
        color=mix(color,vec3(.048,.057,.082),.084+.11*coverage+.18*shade);
        // The neighbouring heat shield on the climb reflects neutral fill.
        color=mix(color,vec3(dot(color,vec3(.2126,.7152,.0722))),shade*.95);
        float fog=smoothstep(25.,136.,range);
        vec3 mist=vec3(.054,.066,.102)+vec3(.083,.015,.061)*fog;
        gl_FragColor=vec4(mix(color,mist,fog),1.);
        #include <colorspace_fragment>
      }
    `,
  })
}

// Compact the visible units in one instanced draw. Test the housing as
// well as the blades, including when the rear-view camera looks back.
export function coolingWorks(root: T.Group, level: Level, time: { value: number }, low: { value: boolean }) {
  assembly ??= intakeGeometry()
  const units = stations[level].map(([z, y, r, floorX]) => {
    const scale = Math.abs(r)
    const side = Math.sign(r)
    const pose = new T.Matrix4()
    if (floorX !== undefined) {
      pose.makeRotationX(-Math.PI / 2).setPosition(floorX, y, -z)
    } else {
      pose.makeRotationY(-side * yaw).setPosition(wallX(r), y, -z)
    }
    pose.scale(new T.Vector3(scale, scale, scale))
    return { pose, bounds: assembly.boundingBox!.clone().applyMatrix4(pose) }
  })
  const array = new T.InstancedMesh(assembly, intakeMaterial(level, time, low), units.length)
  // Rotor spin lives in the shader. Only a change of visible housings
  // requires a new instance transform, even during a camera reversal.
  const uploaded: T.Matrix4[] = []
  array.intersectsFrustum = (frustum) => {
    let n = 0
    let changed = false
    for (const unit of units) {
      if (!frustum.intersectsBox(unit.bounds)) continue
      if (uploaded[n] !== unit.pose) {
        uploaded[n] = unit.pose
        array.setMatrixAt(n, unit.pose)
        changed = true
      }
      n++
    }
    array.count = n
    if (changed) array.instanceMatrix.needsUpdate = true
    return n > 0
  }
  root.add(array)
}
