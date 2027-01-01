import { fractures } from './ice-field.ts'
import * as T from 'three'
import { add, black, box, bright, copper, drum, hoop, localLights, metal, steel } from './geometry.ts'
import { grain } from './deck.ts'
import { runout, section, type Slide } from './slides.ts'
import { loft } from './loft.ts'
import type { Surface } from './course.ts'

// Two planes of inclusions. The deeper fissures move under the polish as
// the player turns. The upper scratches follow the current down the trough.
export const glaze = metal(0xffffff, 0.09, 0.19)
glaze.onBeforeCompile = (shader, renderer) => {
  localLights(shader, renderer)
  shader.uniforms.crystals = { value: grain }
  const vary = 'varying vec3 iceWorld; varying vec2 iceUv;\n'
  shader.vertexShader =
    'attribute vec2 plate;\n' +
    vary +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
 #include <begin_vertex>
 iceWorld=position;
 iceUv=plate;
 `,
    )
  shader.fragmentShader =
    vary +
    `
${fractures}
 ` +
    shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
 #include <emissivemap_fragment>
 vec2 uv=iceWorld.xz+iceWorld.y*vec2(.31,.53);
 vec3 eye=normalize(cameraPosition-iceWorld);
 float powder=floe(uv*4.7);
 float bubbles=speck(uv*78.);
 vec2 ripples=vec2(floe(uv*.74),powder)-.5;
 vec2 p=uv+vec2(.5,.23)*ripples+.015*(bubbles-.5);
 vec2 top=fracture(p*.48);
 vec2 deep=fracture((p-1.07*eye.xz)*.8+9.);
 float frost=smoothstep(.50,1.08,abs(iceUv.x)+.82*(powder-.55));
 frost=mix(frost,1.,smoothstep(.88,1.09,abs(iceUv.x)));
 float veins=(1.-smoothstep(.0,.014+.4*fwidth(top.x),top.x))*smoothstep(.28,.65,powder);
 float split=exp(-19.*deep.x);
 float gouge=speck(iceUv*vec2(280.,.59));
 float haze=floe(p*.83-.23*eye.xz);
 float s=clamp(.19+.9*(haze-.35)+.17*deep.y+.12*(gouge-.5)+.22*split,0.,1.);
 vec3 body=mix(vec3(.002,.047,.155),vec3(.072,.47,.74),s);
 body+=vec3(.12,.2,.24)*(veins+exp(-38.*top.x)*.55+.43*smoothstep(.78,.97,bubbles));
 vec3 crust=mix(vec3(.14,.41,.62),vec3(.88,.97,1.),smoothstep(.27,.75,powder));
 vec3 tint=mix(body,crust,frost);
 diffuseColor.rgb=tint*.62;
 roughnessFactor=mix(.14+.065*gouge,.61,frost);
 vec3 r=reflect(-eye,normalize(vNormal*mat3(viewMatrix)));
 float gleam=smoothstep(.72,.96,cos(r.x*9.+ripples.x*.64))*smoothstep(.03,.61,r.y);
 totalEmissiveRadiance+=tint*.38+vec3(.16,.3,.34)*(gleam*.56+veins+split*.17)*(1.-frost);
 `,
    )
}
const snow = metal(0xb9dbef, 0.04, 0.57)
const blue = metal(0x458cb5, 0.21, 0.23)
const jacket = metal(0xe06924, 0.55, 0.31)
const luminous = bright(0x9cffff, 1.34)
const hash = (n: number) => T.MathUtils.euclideanModulo(Math.sin(n * 279.67 + 47.2) * 3452.4, 1)

function icicle(g: T.Group, x: number, y: number, z: number, seed: number) {
  const h = 0.37 + 2.6 * hash(seed + 33) ** 3
  const mesh = add(
    g,
    new T.Mesh(new T.ConeGeometry(0.05 + 0.116 * hash(seed), h, 5), hash(seed * 4) > 0.6 ? snow : blue),
    x,
    y - h * 0.43,
    -z,
  )
  mesh.rotation.z = Math.PI + 0.09 * (hash(seed - 5) - 0.5)
}

// Frost gathers up the steel duct. Keep the service collar high enough to
// see through from both cameras during takeoff, including a full-height jump.
function collar(g: T.Group, x: number, y: number, z: number) {
  for (const [dz, r, t, m] of [
    [0, 12, 1.26, steel],
    [1.2, 12, 0.87, black],
    [-1.2, 12, 0.82, copper],
    [-1.63, 11.67, 0.43, jacket],
    [-1.65, 11, 0.113, luminous],
    [1.5, 11.18, 0.13, luminous],
  ] as const)
    hoop(g, m, r, t, 0, false).position.set(x, y + 1, -z - dz)
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const bracket = (m: T.Material, r: number, w: number, h: number, d: number, offset: number) => {
      box(g, m, w, h, d, x + Math.sin(a) * r, y + 1 + Math.cos(a) * r, -z + offset, 0.075).rotation.z = -a
    }
    bracket(i % 3 ? steel : jacket, 12, 1.58, 2.52, 3.8, 0)
    bracket(black, 12, 1.19, 1.52, 0.24, 1.99)
    bracket(i % 3 ? blue : luminous, 12, 0.24, 1.24, 0.15, 2.13)
  }
}

export function flume(g: T.Group, s: Slide, gold: T.Material) {
  const n = (s.end - s.z) * 3,
    w = s.width * 0.5
  const rows = Array.from({ length: n + 1 }, (_, i) => section(s, s.z + i / 3))
  const height = (i: number, dx: number) => section(s, rows[i].z, rows[i].x + dx).y
  loft(g, glaze, n, 24, (i, j) => {
    const u = j / 12 - 1,
      p = rows[i]
    return [p.x + u * w, height(i, u * w), p.z, u, p.z]
  })
  for (const side of [-1, 1]) {
    // An irregular overhang and a sheared blue underside, with clamps
    // gripping the trough from below. The luminous seam is the safe edge.
    loft(g, glaze, n, 5, (i, j) => {
      const p = rows[i],
        k = side > 0 ? j : 5 - j
      const rough = hash(i + side * 87 + s.z),
        h = height(i, w * side)
      const dx = [0, 0.17, 0.42, 0.55, 0.48, -0.4][k]
      const dy = [0, 0.12, 0.17, -0.18, -0.78, -1.34][k]
      const jitter = k === 0 ? 0 : (rough - 0.5) * 0.39
      return [
        p.x + side * (w + dx + jitter * 0.54),
        h + dy + jitter,
        p.z,
        [1, 1.1, 1.1, 0.94, 0.46, 0.12][k],
        p.z,
      ]
    })
    for (const [offset, width, m] of [
      [0.14, 0.23, black],
      [0.14, 0.108, luminous],
    ] as const) {
      loft(g, m, n, 1, (i, j) => {
        const dx = side * (w - offset) + (j - 0.5) * width,
          p = rows[i]
        return [p.x + dx, height(i, dx) + (m === black ? 0.032 : 0.055), p.z]
      })
    }
    for (let i = 2; i < n; i += 2) {
      const p = rows[i],
        x = p.x + side * (w + 0.36),
        y = height(i, w * side)
      if (i % 18 === 4) {
        const angle = Math.atan((rows[i + 1].x - rows[i - 1].x) * 1.5)
        for (const [d, h, off, m] of [
          [0.64, 1.24, -0.36, steel],
          [0.48, 1.26, -0.33, jacket],
          [0.29, 0.17, -0.31, luminous],
        ] as const) {
          box(g, m, m === luminous ? 0.69 : 0.64, h, d, x, y + off, -p.z, 0.08).rotation.y = -angle
        }
      } else icicle(g, x, y - 0.26, p.z, i + s.z + side)
    }
  }
  for (const i of [0, n]) {
    loft(g, glaze, 1, 24, (a, j) => {
      const u = j / 12 - 1,
        p = rows[i],
        v = i ? a : 1 - a
      return [p.x + u * w, height(i, u * w) - v * 1.27, p.z, u * (1 - v * 0.4), p.z]
    })
  }
  for (let i = n - 3 * runout + 3; i < n; i += 6)
    for (const d of [-1, 1]) {
      const p = rows[i]
      box(g, gold, w * 0.69, 0.046, 0.25, p.x + d * w * 0.31, p.y + 0.043, -p.z).rotation.y = -d * 0.43
    }
  const throat = rows[n - 3 * runout]
  // The spillway's second jump takes the camera over the left floe
  // while the player is already descending. Centre the duct on both
  // exits and leave headroom for the camera at the top of its arc.
  // The crevasse carries both a chute and a suspended line. Fit one
  // larger collar around the lower banks and the camera above the fin.
  if (s.id === 'slideCrevasse') {
    const duct = add(g, new T.Group(), throat.x + 1.5, throat.y + 8.5, -throat.z)
    duct.scale.set(1.3, 1.42, 1)
    collar(duct, 0, -1, 0)
    return
  }
  const split = s.id === 'slide4'
  collar(g, throat.x - (split ? 2.6 : 0), throat.y + (split ? 5 : 3.5), throat.z)
}

// The rims of the isolated floes are real circles, matching the landing test.
export function iceShelf(g: T.Group, s: Surface, gold: T.Material) {
  const { x, y, z, r } = s
  if (!r) return false
  drum(g, blue, r * 0.94, 1.13, 0, 20).position.set(x, y - 0.68, -z)
  hoop(g, snow, r - 0.12, 0.15).position.set(x, y - 0.16, -z)
  hoop(g, gold, r - 0.36, 0.057).position.set(x, y + 0.014, -z)
  loft(g, glaze, 1, 48, (i, j) => {
    const a = (j * Math.PI) / 24
    return [x + Math.cos(a) * r * i, y, z - Math.sin(a) * r * i, i, z]
  })
  for (let i = 0; i < 36; i++) icicle(g, x + Math.cos(i * 2.4) * r, y - 0.1, z + Math.sin(i * 2.4) * r, i + z)
  return true
}

// Cascades freeze where they strike the cold plate. Each cluster hangs off
// a pair of clamped rails outside the playable space. Column height follows
// the local fall of the coolant, leaving the pipe mouths exposed above.
export function coldPlates(g: T.Group, terrain: Surface[], slides: Slide[], arena: Surface) {
  const facet = metal(0x256384, 0.07, 0.29)
  facet.flatShading = true
  facet.emissive.setHex(0x03192d)
  const shell = metal(0x183359, 0.55, 0.31)
  const core = bright(0x3dbeee, 0.53)
  const crystal = new T.IcosahedronGeometry(1, 0)
  for (const side of [-1, 1]) {
    for (let z = 12 + (side < 0 ? 0 : 16); z < arena.z + 34; z += 32) {
      if (z > 269 && z < 360) continue
      const slide = slides.find((s) => s.z < z && s.end > z)
      const floor = slide
        ? section(slide, z)
        : terrain.reduce((a, b) => (Math.abs(a.z - z) < Math.abs(b.z - z) ? a : b))
      const late = z > arena.z - 32
      const y = (late ? arena.y : floor.y) - 5 + hash(z) * 2.1
      const x = side * (late ? 26 : 16.5 + hash(z + 17) * 2.7)
      const depth = 14 + hash(z + side) * 10
      box(g, shell, 7.6, 18, depth, x + side * 2.7, y - 10, -z, 0.61)
      for (const h of [-0.9, -2.5, -12.1]) {
        box(g, steel, 9.45, 0.67, depth + 0.2, x + side * 2.4, y + h, -z)
        box(g, h === -2.5 ? core : copper, 0.42, 0.23, depth + 0.2, x - side * 2.39, y + h, -z)
      }
      // Frozen spill forms a continuous irregular cornice. Sweep the
      // snow cap into long glacial ribs using the ice material on the flume.
      loft(g, glaze, 48, 7, (i, j) => {
        const k = side > 0 ? 7 - j : j,
          seed = z * 9 + i
        const wave = hash(seed) * 0.55 + 0.45 * Math.sin(i * 0.48)
        const drift = hash(seed + 92) + Math.cos(i * 0.21)
        const dx = [5, 2, 0.55, -1.2, -1.53, -1.48, -1.24, -0.54][k]
        const dy = [-0.5, 0.2, 0.6, 0.51, -0.24, -2, -6.5, -11][k]
        const frost = [0.64, 0.77, 0.94, 1.02, 0.92, 0.6, 0.23, 0.09][k]
        return [
          x + side * (dx - wave),
          y + dy + (k >= 5 ? 2.7 : 1) * drift,
          z + (i / 48 - 0.5) * depth,
          frost,
          i / 3,
        ]
      })
      for (let j = 0; j < 20; j++) {
        const seed = z * 8 + j
        const height = 4 + hash(seed) * 10
        const tx = x + side * (hash(seed + 61) * 2.3 - 0.97)
        const tz = z + ((j - 9.5) * depth) / 20
        const crown = y + hash(seed + 112) * 0.52 + Math.cos(j * 0.46) * 0.51
        const shard = add(g, new T.Mesh(crystal, j % 4 ? facet : blue), tx, crown - height * 0.55, -tz)
        shard.scale.set(1.33 + hash(seed - 9), height * 0.62, 1.3 + hash(seed + 7))
        shard.rotation.set(0.07 * hash(seed * 4), seed, 0.14 * side * hash(seed - 17))
        if (j % 3 === 0) icicle(g, tx - side * 1.35, crown - 0.3, tz, seed)
      }
    }
  }
}
