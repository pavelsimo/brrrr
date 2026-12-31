import * as T from 'three'
import { HZ } from './course.ts'
import type { Level } from './levels.ts'

// Time of arrival at each point in the model's rest pose.
const entrances = {
  tesla: { seconds: 0.91, color: 0xffbe47, field: 'return .15 + .12*abs(p.x) + .043*floor(p.y*2.);' },
  fermi: { seconds: 1.04, color: 0xadff52, field: 'return .31 + .21*sin(3.*p.x) + .09*p.y;' },
  ada: {
    seconds: 1.15,
    color: 0xff66ca,
    field: 'return .1 + .12*length(p.xy) + .13*cos(5.*atan(p.y,p.x+.0001));',
  },
  rubin: {
    seconds: 1.05,
    color: 0x54ffdc,
    field: `
      return .45 + .085*p.y + .21*sin(p.y*1.6 + p.x) + .035*abs(p.x);`,
  },
  hopper: {
    seconds: 0.72,
    color: 0xff740e,
    // The eye powers up first, then concentric locks snap into place.
    field: `
      float r = length(p.xy);
      return .06 + .075 * floor(r * 1.6) + .065 * r
        + .045 * cos(6. * atan(p.y, p.x + .0001));`,
  },
  volta: {
    seconds: 1.12,
    color: 0x18ffbe,
    // Branching lightning conducts down the mask and out to the wing tips.
    field: `
      float arc = p.x + .54*sin(p.y*3.) + .19*sin(p.y*9.) + .06*sin(p.y*23.);
      return .23 - .065*p.y + .11*abs(arc) + .05*sin(arc*6.);`,
  },
  ampere: {
    seconds: 1.12,
    color: 0xff7816,
    // Two banks of power cells close in from the gauntlets.
    field: `
      vec2 cell = floor(vec2(abs(p.x), p.y) * 2.7);
      return .69 - .049*cell.x + .21*seed(cell);`,
  },
  blackwell: {
    seconds: 1.32,
    color: 0xff1649,
    // A rotating aperture opens in six spiral blades.
    field: `
      float angle = atan(p.y, p.x + .0001);
      return .12*length(p.xy) + .34*fract(angle*.955 + length(p.xy)*.19);`,
  },
  kepler: {
    seconds: 1.32,
    color: 0x35ccff,
    // A lattice of triangular ice facets grows up from the chin.
    field: `
      vec2 grid = vec2(p.x - .58*p.y, 1.155*p.y) * 1.55;
      vec2 cell = floor(grid);
      float side = step(1., dot(fract(grid), vec2(1.)));
      return .29 + .102*p.y + .048*abs(p.x) + .19*seed(cell + side*.37);`,
  },
  maxwell: {
    seconds: 1.18,
    color: 0x29cbff,
    // Ripples travel up the pump casing.
    field: `
      float x = p.x + .19*sin(p.y*3.2 + p.x);
      return .42 + .128*p.y + .12*sin(2.7*x) + .06*sin(6.3*x) + .034*sin(16.*x);`,
  },
  pascal: {
    seconds: 1.15,
    color: 0xbaff20,
    // Interleaved rows print from alternating sides.
    field: `
      float row = floor((p.y + 2.4)*2.1);
      float sweep = mix(p.x, -p.x, mod(row, 2.));
      return .18 + row*.054 + .037*sweep;`,
  },
  turing: {
    seconds: 0.92,
    color: 0xff208b,
    // Broken horizontal data strips resolve across the three moths.
    field: `
      float line = floor(p.y*4.);
      return .27 + .06*p.x + .38*seed(vec2(line, 1.)) + .07*seed(vec2(line, floor(p.x)));`,
  },
} satisfies Record<Level, { seconds: number; color: number; field: string }>

const common = `
uniform float formation;
uniform vec3 ion;
float seed(vec2 cell) {
  vec3 q = fract(cell.xyx * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
`

// A sparse holographic outline leads the white-hot seam. Behind it the
// original lit enamel, emissive details and reflections gradually return.
const resolve = `
if (formation < 1.) {
  float d = formation - arrival(vRest);
  float rim = pow(1. - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.);
  float lines = .5 + .5*cos(vRest.y*32. - formation*18.);
  if (d < -.055 && (d < -.2 || rim + lines*.36 < .63)) discard;
  float edge = 1. - smoothstep(.0, .026, abs(d));
  float heat = 1. - smoothstep(.0, .15, abs(d));
  vec3 plasma = ion * (.18 + .54*lines + 1.5*rim + heat*1.6) + vec3(edge);
  plasma *= smoothstep(-.27, -.05, d) * smoothstep(0., .08, formation);
  outgoingLight = mix(plasma, outgoingLight, smoothstep(.018, .18, d));
}
#include <opaque_fragment>
`

// Keep a whole rivet, key or feather on one trajectory. Each primitive
// carries its own local centre and a stable seed from the indexed bake.
function departure(level: Level) {
  switch (level) {
    case 'tesla':
      return 'flight += vec3(side*3., 6.*abs(sin(d*8.+h))* (1.-d)-6.*d,-5.-3.*h);'
    case 'hopper':
      // Crush the boiler plates into the blast before the surrounding
      // rings fly clear, so a detached disk can't read like another shot.
      return `
        flight = vec3(side*(4.+h*8.),5.*sin(h*42.)+3.-8.*d,-2.-h);
        if (length(piece.xy) < .1) offset *= 1.-smoothstep(.15,.64,damage.y);
      `
    case 'volta':
      return 'flight = vec3(9.*cos(h*41.+d), 4.+7.*sin(h*41.+d)-d*6., -4.*h);'
    case 'ampere':
      return 'flight += vec3(side*4., 7.+12.*h - d*15.,-3.*h);'
    case 'kepler':
      return 'flight = vec3(side*(7.+h*6.),2.*sin(h*31.)-5.*d,5.*cos(h*39.));'
    case 'rubin':
      return 'flight = vec3(cos(d*4.+h*21.),sin(d*4.+h*21.),-h)*(6.+h*5.);'
    case 'fermi':
      return 'flight += vec3(side*(4.+4.*h), 13.*h+4.-d*11., -1.5);'
    case 'maxwell':
      return 'flight += vec3(side*6., (9.+9.*h)*(1.-d)-4.*d, -2.*h);'
    case 'pascal':
      return 'flight += vec3(side*3.*h, 15.+5.*h-d*25.,-3.+4.*h);'
    case 'turing':
      return 'flight += vec3(side*6.*h,5.+3.*sin(h*79.+d*4.),-3.*h);'
    case 'blackwell':
      return 'flight = -piece.xyz + vec3(2.*cos(angle),2.*sin(angle),-5.*d)*(1.-d);'
    case 'ada':
      return 'flight *= 1.42; flight.y += 4.*h + 3.*d;'
    default:
      return 'flight.y += 3.-10.*d;'
  }
}

export function materialize(core: T.Object3D, level: Level) {
  const { field, color, seconds } = entrances[level]
  const formation = { value: 0 }
  const ion = { value: new T.Color(color) }
  const timing =
    common +
    `
    float field(vec3 p) { ${field} }
    float arrival(vec3 p) { return mix(.085, .82, clamp(field(p), 0., 1.)); }
  `
  const damage = { value: new T.Vector2() }
  const patched = new Set<T.Material>()
  const local = new T.Matrix4(),
    point = new T.Vector3()
  core.updateWorldMatrix(true, true)
  const inverse = core.matrixWorld.clone().invert()
  function prepare(mesh: T.Mesh, targets: number[]) {
    const geometry = mesh.geometry
    const points = geometry.getAttribute('position')
    local.multiplyMatrices(inverse, mesh.matrixWorld)
    const pose = new Int16Array(3 * points.count)
    const step = Math.ceil(points.count / 22)
    for (let i = 0; i < points.count; i++) {
      point.fromBufferAttribute(points, i).applyMatrix4(local)
      if (i % step === 0) targets.push(point.x, point.y, point.z)
      point.multiplyScalar(1024).toArray(pose, 3 * i)
    }
    geometry.setAttribute('bindPose', new T.BufferAttribute(pose, 3))
    const mat = mesh.material as T.MeshStandardMaterial
    if (patched.has(mat)) return
    patched.add(mat)
    const compile = mat.onBeforeCompile
    const key = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => key + '-guardian-' + level
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer)
      Object.assign(shader.uniforms, { formation, ion, damage })
      shader.vertexShader =
        `
        attribute vec3 bindPose;
        attribute vec4 piece;
        varying vec3 vRest;
        uniform vec2 damage;
      ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vRest = bindPose/1024.;
        if(damage.y > 0.) {
          float h = piece.w;
          float d = clamp(damage.y*1.35-h*.34,0.,1.);
          float side = sign(sin(53.*h));
          vec3 flight = normalize(vec3(2.*side,cos(h*24.),-h)+piece.xyz*.5)*(4.+5.*h);
          float angle = d*(h-.5)*18.;
          float cs = cos(angle), sn = sin(angle);
          vec3 offset = transformed-piece.xyz;
          offset.xy = mat2(cs,sn,-sn,cs)*offset.xy;
          offset.yz = mat2(cs,sn,-sn,cs)*offset.yz;
          ${departure(level)}
          transformed = piece.xyz+offset*(1.-smoothstep(.15,.96,d))+flight*d;
        }
      `,
        )
      shader.fragmentShader =
        timing +
        'varying vec3 vRest; uniform vec2 damage;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          if (damage.x > 0.) {
            float sparkRim = pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.);
            float pulseLine = 1.-smoothstep(0.,1.4,abs(length(vRest.xy)-(1.-damage.x)*7.));
            outgoingLight *= 1.+damage.x*.54;
            outgoingLight += damage.x*(vec3(.39,.085,.025)+ion*.14)*(sparkRim*2.7+.53*pulseLine);
          }
          ${resolve}
        `,
        )
    }
  }
  // The three moths share both the hit clock and the spark cloud.
  const targets: number[] = []
  core.traverse((mesh) => {
    if (mesh instanceof T.Mesh && mesh.material instanceof T.MeshStandardMaterial) prepare(mesh, targets)
  })
  // Each spark spirals in just ahead of its own patch of armor.
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(targets, 3))
  const sparks = new T.ShaderMaterial({
    uniforms: { formation, ion },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader:
      timing +
      `
        varying float light;
        void main() {
          float s = seed(position.xy + position.z);
          float t = clamp((arrival(position) - formation) * 2.4, 0., 1.);
          float angle = 6.283 * s + t * 1.8;
          vec3 from = vec3(cos(angle), sin(angle), .6) * (2. + 5.*s);
          vec4 view = modelViewMatrix * vec4(position + t*t*from, 1.);
          gl_Position = projectionMatrix * view;
          gl_PointSize = clamp((60. + 85.*s) / -view.z, 1., 7.);
          light = sin(t * 3.14159) * smoothstep(0., .1, formation);
        }`,
    fragmentShader: `
        uniform vec3 ion;
        varying float light;
        void main() {
          float glow = 1. - smoothstep(.0, .5, length(gl_PointCoord - .5));
          gl_FragColor = vec4(ion + .45*glow, glow * light);
          #include <colorspace_fragment>
        }`,
  })
  core.add(new T.Points(geometry, sparks))

  // The boss assembles during the opening power-up.
  return (age: number, reduced: boolean, hit: number, collapse: number) => {
    const flash =
      hit < 0
        ? 0
        : Math.max(
            (level === 'hopper' ? 0.52 : 0.73) * (1 - T.MathUtils.smoothstep(hit, 0, 17)),
            0.96 * (1 - T.MathUtils.smoothstep(Math.abs(collapse - 0.57), 0, 0.105)),
          )
    damage.value.set(reduced ? 0 : flash, reduced ? 0 : T.MathUtils.smoothstep(collapse, 0.52, 0.94))
    // Finish printing the shell before the camera pulls out. Keep the
    // old lock aperture on its own complete power-up clock.
    const arrival = reduced ? 1 : Math.min(1, age / (HZ * seconds))
    formation.value = Math.min(1, arrival * 2)
    sparks.visible = formation.value < 1
    return arrival
  }
}
