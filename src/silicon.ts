import * as T from 'three'
import { moduleBank, visibleInstances, type DistrictKit } from './batch.ts'
import { add, batch, black, box, copper, localLights, metal, steel } from './geometry.ts'
import type { Game } from './sim.ts'
import { machines, onSilicon, workstations, type District } from './workstations.ts'

// The glTF has three reserved enamel swatches. Mix the LED rails here
// rather than baking a new mesh whenever an accent changes.
function enamel(level: District, kit: DistrictKit) {
  const spec = machines[level]
  const skin = metal(0xffffff, 0.56, 0.31)
  skin.vertexColors = true
  skin.customProgramCacheKey = () => (level === 'fermi' ? 'meter' : 'enamel')
  skin.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    Object.assign(shader.uniforms, {
      bus: kit.flow,
      surge: kit.surge,
      primaryInk: { value: new T.Color(spec.main) },
      secondaryInk: { value: new T.Color(spec.secondary) },
    })
    const header = 'varying vec3 station; varying float phase;\n'
    shader.vertexShader =
      header +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      station=(instanceMatrix*vec4(position,1.)).xyz;
      phase=instanceMatrix[3].z;
    `,
      )
    shader.fragmentShader =
      header +
      'uniform vec3 primaryInk, secondaryInk; uniform float bus, surge;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      vec3 coat=vColor.rgb;
      float wave=1.-smoothstep(0.,13.,abs(station.z+surge));
      vec3 N=normalize(normal*mat3(viewMatrix));
      vec3 eye=normalize(cameraPosition-station);
      float rim=pow(1.-clamp(dot(N,eye),0.,1.),3.);
      float load=.5+.5*cos(.32*(station.z+bus)-station.y*1.1);
      totalEmissiveRadiance+=coat*.062+primaryInk*(rim*.043+wave*.047);
      if(coat.b>.97){
        diffuseColor.rgb=vec3(.009,.015,.04);
        vec3 hue=mix(primaryInk,secondaryInk,coat.r);
        float power=.46+.64*load*load+.92*wave;
        ${
          level === 'fermi'
            ? `float meter=.5+.5*cos(floor(station.z*.46)*1.71+bus*.23);
        power*=.12+smoothstep(.38,.66,meter+.3*wave);`
            : ''
        }
        if(coat.g<.1&&coat.r<.1){
          vec3 ref=reflect(-eye,N);
          float seam=sin(dot(ref,vec3(3.,4.,8.))+station.y*.31+phase);
          float band=pow(abs(seam),8.);
          hue=mix(primaryInk,secondaryInk,.5+.5*seam);
          totalEmissiveRadiance=hue*(.056+.13*load+.5*rim+band*.32)+.33*vec3(band*rim);
        }else totalEmissiveRadiance=hue*power;
      }
    `,
      )
  }
  return skin
}

// Mechanical motion uses the same clock as the deck. Apply the transform
// around the origin of the exported part, after meshopt dequantisation.
function actuator(root: T.Group, kit: DistrictKit, stations: T.Matrix4[], clock: boolean) {
  const name = clock ? 'Escapement' : 'Ram'
  const mesh = kit.source.getObjectByName(name)?.getObjectByProperty('isMesh', true)
  if (!(mesh instanceof T.Mesh)) return
  const pivot = mesh.worldToLocal(new T.Vector3())
  const skin = enamel(clock ? 'hopper' : 'pascal', kit)
  const compile = skin.onBeforeCompile
  skin.customProgramCacheKey = () => name
  skin.onBeforeCompile = (shader, renderer) => {
    compile.call(skin, shader, renderer)
    shader.uniforms.pivot = { value: pivot }
    shader.vertexShader =
      'uniform vec3 pivot; uniform float bus;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
        #include <beginnormal_vertex>
        float beat=bus*.062+instanceMatrix[3].z;
        mat2 spin=mat2(cos(beat),-sin(beat),sin(beat),cos(beat));
        ${clock ? 'objectNormal.xy=spin*objectNormal.xy;' : ''}
      `,
        )
        .replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        ${
          clock
            ? 'transformed.xy=spin*(transformed.xy-pivot.xy)+pivot.xy;'
            : 'transformed.y+=1.02*cos(beat)/length(instanceMatrix[1].xyz);'
        }
      `,
        )
  }
  const mount = clock
    ? new T.Matrix4().makeTranslation(0, 5, 1.79)
    : new T.Matrix4().makeTranslation(0, 11.06, -0.35)
  const poses = stations.map((p) => p.clone().multiply(mount))
  // Conservative bounds for the swept hands and the vertical stroke.
  const extent = new T.Box3(new T.Vector3(-6, -6, -4), new T.Vector3(6, 6, 4))
  root.add(
    visibleInstances(
      mesh.geometry,
      skin,
      poses.map((p) => ({
        pose: p.clone().multiply(mesh.matrixWorld),
        bounds: extent.clone().applyMatrix4(p),
      })),
    ),
  )
}

// Local UVs stay on the face even when a station turns away from the track.
const effects = {
  volta: `
    float x=uv.x*2.-1.;
    float phase=13.*x+t*6.;
    float envelope=1.-x*x;
    float bend=envelope*(sin(phase)*.12+.09*sin(phase*3.3+t*4.)+.037*sin(x*91.-t*11.));
    float d=abs(uv.y-.5-bend);
    float fork=abs(uv.y-.5+bend*.7);
    vec3 rgb=vec3(.21,1.,.86)*(exp(-d*12.)+.56*exp(-fork*38.))+vec3(1.6)*exp(-d*120.);
  `,
  blackwell: `
    vec2 p=uv*2.-1.;
    p.y+=p.x*.24;
    float r=length(p);
    float a=atan(p.y,p.x+.00001);
    float h=abs(p.y)-.055;
    float lens=.341/(1.+8.*p.x*p.x);
    float disc=abs(h-lens);
    float n=.5+.5*cos(31.*r-4.*a+2.7*t+.46*sin(47.*a+t));
    vec3 fire=mix(vec3(.33,.041,1.),vec3(1.,.39,.057),.5+.5*cos(a+.8));
    vec3 rgb=fire*((.39+.61*n)*exp(-disc*19.)+1.4*exp(-abs(r-.402)*76.));
    rgb+=vec3(.61,.33,.79)*exp(-abs(p.y+.04)*39.)*smoothstep(.32,.54,r);
    rgb+=vec3(.28,.071,.7)*exp(-abs(r-.46)*4.)*n*n;
    rgb*=smoothstep(.338,.405,r)*(1.-smoothstep(.8,1.,r));
    if(r<.375){gl_FragColor=vec4(.001,.0,.008,1.);return;}
  `,
  turing: `
    vec2 p=2.*uv-1.;
    float a=atan(p.y,p.x+.00001)+t*.29;
    float r=length(p);
    float blade=r*cos(mod(a+1.0472,2.0944)-1.0472);
    float edge=abs(blade-.41);
    float slash=abs(sin(a*3.+r*5.));
    vec3 rgb=mix(vec3(.03,.24,.92),vec3(.98,.04,.34),step(.0,cos(a*3.)));
    rgb*=(exp(-edge*38.)+.23*exp(-slash*4.)+.86*exp(-r*6.))*(1.-smoothstep(.85,1.,r));
  `,
  kepler: `
    float d=abs(uv.x-.5)*2.;
    float y=uv.y*4.+t;
    float stream=sin(uv.x*66.+sin(y*4.)*.73);
    float spray=pow(.5+.5*sin(uv.x*112.+sin(y*19.)*.8),5.);
    float streak=pow(.5+.5*cos(y*8.+stream+uv.x*33.),4.);
    vec3 rgb=mix(vec3(.009,.13,.43),vec3(.16,.76,.98),.16+spray*.4+streak*.32);
    rgb*=smoothstep(.0,.48,uv.y)*(1.-smoothstep(.65,.97,d))*(1.+.33*stream);
  `,
}

function field(root: T.Group, level: keyof typeof effects, flow: DistrictKit['flow'], stations: T.Matrix4[]) {
  const jet = level === 'kepler',
    dark = level === 'blackwell',
    bolt = level === 'volta'
  const radius = bolt ? 2 : dark ? 6.6 : 2.69
  const geo = jet ? new T.PlaneGeometry(3.21, 24, 1, 24) : new T.PlaneGeometry(radius * 2, radius * 2)
  const poses = stations.flatMap((p) =>
    jet
      ? [0, 1, 2].map((i) =>
          p.clone().multiply(new T.Matrix4().makeTranslation((i - 1) * 4.4, -4.1 + 3 * i, 4.24)),
        )
      : [
          p
            .clone()
            .multiply(new T.Matrix4().makeTranslation(0, bolt ? 15.7 : dark ? 5 : 4, bolt ? -0.4 : 1.04)),
        ],
  )
  if (jet) {
    // A laminar jet leaves each outlet horizontally and falls under gravity.
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const u = 1 - geo.attributes.uv.getY(i)
      pos.setXYZ(i, pos.getX(i) * (1 + 0.36 * u), 12 - 24 * u * u, 6 * u)
    }
  }
  const mat = new T.ShaderMaterial({
    uniforms: { flow },
    transparent: !dark,
    depthWrite: dark,
    side: T.DoubleSide,
    blending: dark ? T.NormalBlending : T.AdditiveBlending,
    vertexShader: `
      uniform float flow;
      varying vec2 coord;
      varying float t;
      void main(){
        coord=uv;
        t=flow*.051+instanceMatrix[3].z;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      varying float t;
      void main(){
        vec2 uv=coord;
        ${dark ? 'if(length(uv-.5)>.49)discard;' : ''}
        ${effects[level]}
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }
    `,
  })
  mat.forceSinglePass = true
  geo.computeBoundingBox()
  root.add(
    visibleInstances(
      geo,
      mat,
      poses.map((pose) => ({ pose, bounds: geo.boundingBox!.clone().applyMatrix4(pose) })),
    ),
  )
}

export function stationBank(root: T.Group, level: District, kit: DistrictKit, stations: T.Matrix4[]) {
  moduleBank(root, kit.source, machines[level].part, enamel(level, kit), stations)
  if (level === 'hopper' || level === 'pascal') actuator(root, kit, stations, level === 'hopper')
  if (level === 'kepler' || level === 'blackwell' || level === 'volta' || level === 'turing')
    field(root, level, kit.flow, stations)
}

export function silicon(root: T.Group, game: Game, kit: DistrictKit) {
  const { level } = game
  if (!onSilicon(level)) return
  const stations = workstations(game)
  stationBank(root, level, kit, stations)
  const support = add(root, new T.Group())
  for (const pose of stations) {
    const p = new T.Vector3().setFromMatrixPosition(pose)
    const h = p.y - 12 * pose.getMaxScaleOnAxis() + 16
    if (h <= 0) continue
    box(support, black, 7, h, 7, p.x, h * 0.5 - 16, p.z)
    for (const s of [-1, 1]) {
      box(support, steel, 1.5, h, 7.8, p.x + s * 3, h * 0.5 - 16, p.z)
      box(support, copper, 0.48, h, 8.08, p.x + s * 3, h * 0.5 - 16, p.z)
    }
  }
  batch(support, 'course')
}
