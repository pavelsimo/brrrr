import * as T from 'three'
import type { Boss } from './boss.ts'
import type { Level } from './levels.ts'

// Time of arrival at each point in the model's rest pose. Keep the first
// dive and the crown shuffle readable even if the player moves immediately.
const entrances = {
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
    color: 0xbe54ff,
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
    color: 0xff3605,
    // A flame front climbs the armor in tongues of different heights.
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
  const particles: T.ShaderMaterial[] = []
  // Batch first, then patch only the guardian's materials. The GLB shares
  // metals between courses, while the three moth clones share this clock.
  for (const part of core.children) {
    const rest = { value: part.position.clone() }
    const targets: number[] = []
    for (const mesh of part.children) {
      if (!(mesh instanceof T.Mesh)) continue
      // Sample actual surface vertices, so sparks land on the moving parts.
      const points = mesh.geometry.getAttribute('position')
      for (let i = 0; i < points.count; i += Math.ceil(points.count / 40))
        targets.push(points.getX(i), points.getY(i), points.getZ(i))
      const mat = mesh.material.clone() as T.MeshStandardMaterial
      mat.customProgramCacheKey = () => 'materialize-' + level
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, { formation, ion, rest })
        shader.vertexShader =
          'varying vec3 vRest; uniform vec3 rest;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvRest = position + rest;',
          )
        shader.fragmentShader =
          timing +
          'varying vec3 vRest;\n' +
          shader.fragmentShader.replace('#include <opaque_fragment>', resolve)
      }
      mesh.material = mat
    }
    // Each spark spirals in just ahead of its own patch of armor.
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(targets, 3))
    const sparks = new T.ShaderMaterial({
      uniforms: { formation, ion, rest },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        timing +
        `
        uniform vec3 rest;
        varying float light;
        void main() {
          float s = seed(position.xy + position.z);
          float t = clamp((arrival(position + rest) - formation) * 2.4, 0., 1.);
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
    particles.push(sparks)
    part.add(new T.Points(geometry, sparks))
  }

  // Practice starts inside the dome with the simulation idle. The display
  // clock still runs there and stops in menus. Retries reuse the same art.
  let previous: Boss | undefined
  return (boss: Boss, dt: number, reduced: boolean) => {
    if (previous !== boss) {
      previous = boss
      formation.value = 0
    }
    formation.value = reduced ? 1 : Math.min(1, formation.value + dt / seconds)
    for (const sparks of particles) sparks.visible = formation.value < 1
    return formation.value
  }
}
