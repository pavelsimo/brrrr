import { boardHeight } from './course.ts'
import { routeEdge } from './route-clearance.ts'
import * as T from 'three'
import { skies, type Sky } from './atmosphere.ts'
import { add, batch, box, metal, localLights } from './geometry.ts'
import type { Level } from './levels.ts'
import type { Course } from './levels.ts'

// A second set of facets beneath the crystal surface catches light
// along the bevels as the chase camera moves past it.
export function prismPaint(color: number) {
  const paint = metal(color, 0.43, 0.21)
  paint.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    const header = 'varying vec3 vCrystal;\n'
    shader.vertexShader =
      header +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrystal = position;')
    shader.fragmentShader =
      header +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec3 eye = normalize(vViewPosition);
      vec3 refl = transformDirectionByInverseViewMatrix(reflect(-eye, normalize(vNormal)),viewMatrix);
      vec3 q = vCrystal+.89*refl;
      vec2 facets = vec2(q.z*.35+q.x*.47+q.y*.107,q.y*.16-q.x*.28-q.z*.24);
      vec2 vein = abs(fract(facets)-.5);
      float seam = min(vein.x,vein.y);
      float edge = 1.-smoothstep(.0,.018,seam);
      float flash = pow(max(0.,1.-abs(dot(eye,normalize(vNormal)))),3.);
      diffuseColor.rgb *= .71+.6*max(vein.x,vein.y);
      totalEmissiveRadiance += vec3(.16,.42,.78)*(.21*flash + .07*edge + .11*vein.x*vein.y);
      `,
      )
  }
  return paint
}

// Circuit boards seen edge-on. Address the window grid in world units so
// independent blocks, their setbacks and antenna housings share a floor pitch.
export function facade(tint: number, clock = { value: 0 }, sky = skies.hopper) {
  return new T.ShaderMaterial({
    uniforms: {
      tint: { value: new T.Color(tint) },
      clock,
      daylight: sky.daylight,
      radiance: sky.radiance,
      fogTint: sky.air,
    },
    vertexShader: `
      varying vec3 point, side;
      void main(){
        side = normal;
        point = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point,1.);
      }
    `,
    fragmentShader: `
      varying vec3 point, side;
      uniform vec3 tint, daylight, radiance, fogTint;
      uniform float clock;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx*vec3(.1031,.103,.0973));
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec3 dir = normalize(point-cameraPosition);
        vec2 uv = vec2(abs(side.x)>.5 ? point.z : point.x, side.y>.5 ? point.z : point.y);
        // Fins divide strips of blue glass into vertical bays. Neighbouring
        // bays share a temperature but switch individual floors on and off.
        vec2 tile = uv*vec2(2.7,1.96);
        vec2 cell = floor(tile);
        vec2 pixel = fwidth(tile);
        vec2 bay = floor(tile/vec2(4.,12.));
        float section = hash(bay);
        float face = dot(side,vec3(-.25,.25,-.6));
        vec3 body = vec3(.005,.011,.029)+.003*tint+face*vec3(.008,.009,.012);
        vec2 groove = abs(fract(tile/vec2(4.,12.))-.5);
        body *= .65+.7*section;
        body *= 1.-.75*smoothstep(.417,.495,max(groove.x,groove.y));
        vec2 d = abs(fract(tile)-.5);
        vec2 size = mix(vec2(.28,.11),vec2(.17,.36),step(.74,section));
        vec2 light = 1.-smoothstep(size-pixel*.49,size+pixel*.49,d);
        float row = hash(vec2(bay.x,cell.y));
        float n = hash(cell);
        float current = cos(clock*.046+cell.x*.24+row*23.);
        vec3 cold = mix(vec3(.05,.46,1.),tint,.19);
        vec3 warm = mix(vec3(1.,.303,.082),radiance,.51);
        vec3 windows = mix(cold,warm,step(.67,section));
        float powered = smoothstep(.91,1.01,n+.37*row+.038*current);
        float detail = 1.-smoothstep(.15,.83,max(pixel.x,pixel.y));
        float window = (.08+.68*row*row)*powered*detail*light.x*light.y;
        float bus = smoothstep(.45,.49,groove.x)*step(.896,section);
        float strip = step(.93,row)*(.15+.72*light.y)*(1.-smoothstep(.31,.44,groove.x));
        body += windows*(window+(bus*.34+strip*.32)*detail)*(1.-abs(side.y));

        // Substations catch the sky along their roof traces.
        float roof = smoothstep(.66,.93,side.y);
        float trace = 1.-smoothstep(.0,.038,abs(groove.y-.37));
        body += roof*(vec3(.011,.026,.057)+.08*cold*trace);
        float floorFog = smoothstep(-1.,15.,-point.y);
        float air = smoothstep(25.,89.,distance(point,cameraPosition));
        body += fogTint*(.21*air+.31*floorFog);
        body += radiance*.15*air*pow(max(0.,dot(dir,daylight)),12.);
        gl_FragColor = vec4(body,1.);
        #include <colorspace_fragment>
      }
    `,
  })
}

// One draw for the paired streams of headlights beneath the running surface.
// Slide a luminous core and a fading wake along each lane in the vertex shader.
function traffic(root: T.Group, length: number, clock: { value: number }) {
  const count = 4 * Math.ceil(length / 22)
  const cars = add(
    root,
    new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        uniforms: { clock, road: { value: length } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `
        uniform float clock, road;
        varying vec2 coord;
        varying vec3 light;
        void main(){
          float id = float(gl_InstanceID);
          float direction = mod(id,2.)*2.-1.;
          float lane = mod(floor(id*.5),2.);
          float seed = fract(sin(156.1*id)*4544.);
          float z = mod((id+seed*2.)*5.5+direction*clock*(1.12-.33*lane),road);
          float x = direction*(8.4+lane*1.6);
          float y = -5.7-lane*1.7;
          vec3 pos = vec3(x,y,-z+direction*position.x*8.);
          float fade = smoothstep(0.,5.,min(z,road-z))*(1.-smoothstep(20.,61.,distance(cameraPosition,pos)));
          light = (direction>0. ? vec3(1.,.23,.09) : vec3(.065,.58,1.))*(.68+.74*seed)*fade;
          coord = uv;
          gl_Position = projectionMatrix*(viewMatrix*vec4(pos,1.)+vec4(position.y*.85,0.,0.,0.));
        }
      `,
        fragmentShader: `
        varying vec2 coord;
        varying vec3 light;
        void main(){
          float x = coord.x-.77;
          float y = abs(coord.y-.5);
          float head = exp(-30.*abs(x));
          float trail = smoothstep(-.77,.0,x)*(1.-smoothstep(.0,.08,x));
          float core = 1.-smoothstep(.024,.135,y);
          float halo = exp(-y*7.);
          gl_FragColor = vec4(light*(core*(head+.28*trail)+halo*(.61*head+.13*trail)),1.);
          #include <colorspace_fragment>
        }
      `,
      }),
      count,
    ),
  )
  cars.frustumCulled = false
  cars.material.side = T.DoubleSide
  cars.material.forceSinglePass = true
}

// Short substations below the course and a second district above the
// outer wall. Reserve the central canyon for the lanes and their effects.
export function district(root: T.Group, course: Course, clock: { value: number }, sky: Sky, level: Level) {
  // Outer skyline height, distance between towers, and the tilt of
  // cooling fins. Keep the low docks clear of the playable platforms.
  const profiles: Record<Level, [number, number, number]> = {
    tesla: [0.65, 14, 0],
    hopper: [1, 9, 0.04],
    volta: [0.44, 20, 0],
    ampere: [0.6, 17, -0.22],
    kepler: [1.6, 17, 0.29],
    rubin: [1.95, 8, 0],
    fermi: [1.38, 11, 0],
    maxwell: [0.25, 28, 0],
    pascal: [0.3, 25, 0],
    turing: [1.13, 13, 0.18],
    blackwell: [2, 15, -0.3],
    ada: [1.55, 18, 0.26],
  }
  const [height, pitch, tilt] = profiles[level]
  const bottom = boardHeight(course.terrain)
  const decks = [...course.terrain, ...course.lifts(0)]
  const length = course.finish + 23
  const blocks = add(root, new T.Group())
  const shell = facade(course.color, clock, sky)
  const dispatch = course.terrain.find((s) => s.id === 'dispatch')!
  let seed = course.color
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (const sign of [-1, 1]) {
    for (let z = -4; z < length; z += pitch + random() * 5) {
      const x = sign * (39 + random() * 5)
      const h = T.MathUtils.lerp(course.terrain[0].y, dispatch.y, T.MathUtils.clamp(z / dispatch.z, 0, 1))
      const roof = h + (4 + random() * 14) * height
      const w = 4 + random() * 6
      if (tilt) {
        const edge = level === 'ada' && sign < 0 ? -tilt : tilt
        const rise = roof - bottom
        const tower = box(
          blocks,
          shell,
          w,
          rise / Math.cos(edge),
          7,
          x + sign * rise * Math.abs(Math.tan(edge)) * 0.5,
          (roof + bottom) / 2,
          -z,
        )
        tower.rotation.z = sign * edge
        continue
      }
      box(blocks, shell, w, roof - bottom, 7, x, (roof + bottom) / 2, -z)
      box(blocks, shell, w * 0.7, 2, 5, x, roof + 1, -z)
      if (random() > 0.56) {
        box(blocks, shell, w * 0.23, 5, 2, x, roof + 2.5, -z)
        box(blocks, shell, 0.14, 4, 0.14, x, roof + 7, -z)
      }
    }
    for (let z = -8; z < length; z += 4 + random() * 3) {
      const setback = 15 + random() * 3
      if (level === 'maxwell' && z < dispatch.z) continue
      const roof = -10 + random() * 6
      // The service column projects four metres toward the lower roads.
      const x = sign * Math.max(setback, routeEdge(decks, course.slides, sign, z, 2, roof + 2) + 5.5)
      box(blocks, shell, 6, roof - bottom, 3.8, x, (roof + bottom) / 2, -z)
      box(blocks, shell, 4.8, 0.56, 2.7, x, roof + 0.28, -z)
      box(blocks, shell, 1.17, roof - bottom, 1.8, x - sign * 3.4, (roof + bottom) / 2 - 0.54, -z)
    }
  }
  batch(blocks, 'course')
  traffic(root, length, clock)
}
