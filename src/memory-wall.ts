import * as T from 'three'
import { add, box, drum, tau } from './geometry.ts'
import type { Game } from './sim.ts'
import { scanRail } from './wall-bolts.ts'

// These are bake inputs. Use the same finishes as the smaller malware rigs.
function coat(name: string, color: number) {
  const mat = new T.MeshStandardMaterial({ color })
  mat.name = name
  return mat
}
const enamel = coat('Enamel', 0xe31930)
const oxblood = coat('Enamel', 0x7d0823)
const gunmetal = coat('Graphite', 0x293248)
const black = coat('Visor', 0x030618)
const steel = coat('Titanium', 0x9daec6)
const ivory = coat('Ceramic', 0xfff3db)
const gold = coat('Gilt', 0xffa025)
const hot = coat('Glow', 0xff2911)
const amber = coat('Glow', 0xff8a0a)
const flare = coat('Glow', 0xffe786)

function panel(g: T.Group, mat: T.Material, points: number[][], z: number, depth: number, bevel = 0.08) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  })
  return add(g, new T.Mesh(geo, mat), 0, 0, z)
}
function hub(g: T.Group, mat: T.Material, r: number, depth: number, z: number, n = 48) {
  const h = drum(g, mat, r, depth, 0, n)
  h.rotation.x = Math.PI / 2
  h.position.z = z
  return h
}
function rim(g: T.Group, mat: T.Material, r: number, thickness: number, z: number) {
  add(g, new T.Mesh(new T.TorusGeometry(r, thickness, 8, 64), mat), 0, 0, z)
}
function joint(g: T.Group, name: string, x = 0, y = 0, z = 0) {
  const part = add(g, new T.Group(), x, y, z)
  part.name = name
  return part
}

// Each compressor is recessed in a gimballed shoulder. The swept impeller
// is a single moving part, with a fixed armoured collar and heat shield.
function intake(root: T.Group, side: number) {
  const stator = add(root, new T.Group(), side * 10.15, 4, -0.78)
  stator.scale.x = side
  hub(stator, gunmetal, 3.05, 3.3, -1.7, 12)
  hub(stator, enamel, 2.88, 0.52, -0.18, 12)
  rim(stator, steel, 2.55, 0.13, 0.36)
  rim(stator, gunmetal, 2.29, 0.21, 0.38)
  rim(stator, hot, 2.04, 0.105, 0.36)
  hub(stator, black, 2.03, 0.22, 0.07)
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    const lug = box(
      stator,
      i % 3 === 0 ? gold : gunmetal,
      0.47,
      0.29,
      0.26,
      2.62 * Math.sin(a),
      2.62 * Math.cos(a),
      0.45,
      0.06,
    )
    lug.rotation.z = -a
    if (i % 3 === 0)
      box(stator, flare, 0.21, 0.09, 0.08, lug.position.x, lug.position.y, 0.59).rotation.z = -a
  }
  const rotor = joint(root, side === 1 ? 'wall_fanR' : 'wall_fanL', side * 10.15, 4, -0.57)
  for (let i = 0; i < 12; i++) {
    // Twist the airfoil toward the rim to catch a moving highlight.
    const foil = new T.PlaneGeometry(1, 1, 8, 4)
    const p = foil.attributes.position
    for (let j = 0; j < p.count; j++) {
      const u = p.getX(j) + 0.5
      const v = p.getY(j)
      const radius = 0.68 + 1.24 * u
      const angle = 0.58 * u * u + v * 0.48
      p.setXYZ(
        j,
        radius * Math.cos(angle),
        radius * Math.sin(angle),
        0.19 + 0.23 * v * (1 + u) - 0.32 * v * v,
      )
    }
    foil.computeVertexNormals()
    const blade = add(rotor, new T.Mesh(foil, steel))
    blade.scale.x = side
    blade.rotation.z = (tau * i) / 12
  }
  hub(rotor, gunmetal, 0.92, 0.54, 0.24, 10)
  rim(rotor, gold, 0.82, 0.075, 0.52)
  hub(rotor, hot, 0.68, 0.21, 0.49)
  hub(rotor, black, 0.56, 0.17, 0.57, 8)
  hub(rotor, amber, 0.46, 0.15, 0.61, 8)
  hub(rotor, flare, 0.29, 0.15, 0.65, 6)
}

function cowl(g: T.Group) {
  // The exposed ends of the stacked memory dies form a swept crown.
  for (let i = 0; i < 4; i++) {
    const y = 7.99 + i * 0.39
    const x = 1.65 + i * 1.98
    box(g, gunmetal, 1.87, 2.4, 2.5, x, y - 1.3, -2.62, 0.16)
    for (let pin = -2; pin <= 2; pin++) box(g, gold, 0.19, 0.28, 0.36, x + pin * 0.31, y - 0.16, -1.64, 0.035)
    for (let j = 0; j < 3; j++)
      box(g, j === 1 ? amber : steel, 1.55, 0.115, 0.22, x, y - 0.5 - 0.32 * j, -1.31)
  }
  panel(
    g,
    oxblood,
    [
      [0.14, 5.3],
      [7.49, 8.47],
      [8.46, 8.47],
      [7.2, 5.72],
      [0.81, 4.76],
    ],
    -1.52,
    1.41,
    0.16,
  )
  panel(
    g,
    enamel,
    [
      [0.17, 5.76],
      [6.88, 8.21],
      [8.35, 8.21],
      [7.18, 7.02],
      [0.72, 4.98],
      [0.17, 5.16],
    ],
    0.13,
    0.51,
    0.12,
  )
  panel(
    g,
    gold,
    [
      [0.69, 5.69],
      [6.9, 7.91],
      [7.57, 7.91],
      [0.69, 5.43],
    ],
    0.71,
    0.07,
    0.03,
  )
  panel(
    g,
    amber,
    [
      [0.7, 5.37],
      [6.88, 7.48],
      [6.26, 7.15],
      [0.7, 5.21],
    ],
    0.7,
    0.09,
    0.02,
  )
  // Brow vents continue into the cheek and the outboard ram.
  panel(
    g,
    enamel,
    [
      [5.1, 3.56],
      [6.12, 4.36],
      [6.63, 6.51],
      [7.42, 6.77],
      [7.19, 3.6],
      [6.34, 2.79],
    ],
    -0.74,
    1.14,
    0.11,
  )
  for (let i = 0; i < 3; i++)
    box(g, black, 0.66, 0.15, 0.16, 6.5 + 0.09 * i, 3.96 + 0.44 * i, 0.55, 0.062).rotation.z = 0.4
  panel(
    g,
    enamel,
    [
      [7.96, 6.46],
      [8.9, 7.95],
      [11.68, 7.95],
      [13.46, 6.1],
      [13.46, 4.96],
      [11.25, 6.7],
      [9.28, 6.7],
    ],
    -3.82,
    3.4,
    0.15,
  )
  for (let i = 0; i < 3; i++)
    box(g, i === 0 ? flare : amber, 0.38, 0.77, 0.21, 9.42 + i * 0.82, 7.34, -0.36, 0.06).rotation.z = -0.42
  panel(
    g,
    oxblood,
    [
      [7.64, 1.7],
      [9.94, 0.76],
      [12.72, 1.59],
      [12.07, 0.01],
      [8.7, -0.76],
      [7.64, -0.33],
    ],
    -3.02,
    2.68,
    0.15,
  )
  panel(
    g,
    hot,
    [
      [8.26, 0.83],
      [10, 0.39],
      [11.68, 0.85],
      [10, 0.15],
    ],
    -0.24,
    0.08,
    0.04,
  )
}

function optic(g: T.Group) {
  panel(
    g,
    hot,
    [
      [0.87, 4.74],
      [6.11, 6.37],
      [5.48, 4.66],
      [4.29, 3.98],
      [1.38, 4.05],
    ],
    0.14,
    0.1,
    0.07,
  )
  panel(
    g,
    amber,
    [
      [1.27, 4.75],
      [5.82, 6.13],
      [5.28, 4.78],
      [4.18, 4.2],
      [1.52, 4.25],
    ],
    0.26,
    0.08,
    0.04,
  )
  panel(
    g,
    flare,
    [
      [1.64, 4.74],
      [5.39, 5.86],
      [4.98, 4.91],
      [4.06, 4.33],
      [1.74, 4.38],
    ],
    0.35,
    0.05,
    0.03,
  )
  panel(
    g,
    black,
    [
      [2.69, 5.04],
      [3.29, 5.25],
      [3.64, 4.92],
      [3.29, 4.19],
      [2.98, 4.21],
    ],
    0.41,
    0.08,
    0.034,
  )
  box(g, ivory, 0.23, 0.17, 0.06, 3.34, 5.02, 0.52, 0.04)
}

// Offset the two rows by half a pitch so that the teeth interlock.
function tooth(g: T.Group, x: number, lower: boolean) {
  const mount = add(g, new T.Group(), x, (lower ? 0.53 : 3.04) + 0.011 * x * x, 0.32)
  if (lower) mount.rotation.z = Math.PI
  const length = Math.abs(x) > 4.4 ? 1.43 : 1.04
  panel(
    mount,
    steel,
    [
      [-0.58, 0.04],
      [0.58, 0.04],
      [0.47, -0.42],
      [0.07, -length],
      [-0.07, -length],
      [-0.47, -0.42],
    ],
    -0.34,
    0.54,
    0.065,
  )
  // Cut a ridge down the ceramic insert. The two facets pick up
  // opposite sides of the skyline as the player changes lanes.
  const insert = new T.BufferGeometry()
  insert.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        -0.45,
        -0.08,
        0.27,
        0,
        -0.08,
        0.49,
        0.45,
        -0.08,
        0.27,
        -0.34,
        -0.43,
        0.28,
        0,
        -0.43,
        0.45,
        0.34,
        -0.43,
        0.28,
        0,
        -length + 0.04,
        0.29,
      ],
      3,
    ),
  )
  insert.setIndex([0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5, 3, 6, 4, 4, 6, 5])
  const facets = insert.toNonIndexed()
  facets.computeVertexNormals()
  add(mount, new T.Mesh(facets, ivory))
  box(mount, gunmetal, 1.23, 0.29, 0.81, 0, 0.07, -0.04, 0.07)
  box(mount, gold, 0.67, 0.11, 0.08, 0, 0.07, 0.39, 0.032)
  for (const s of [-1, 1]) box(mount, steel, 0.108, 0.106, 0.07, s * 0.46, 0.07, 0.39, 0.03)
}

export function memoryWall() {
  const rig = new T.Group()
  rig.name = 'wall'
  const head = joint(rig, 'wall_head')
  const jaw = joint(rig, 'wall_jaw')
  box(head, gunmetal, 16, 6.95, 3.25, 0, 3.55, -2.84, 0.85)
  box(head, black, 14.4, 4.4, 1.42, 0, 5.11, -0.62, 0.74)
  box(head, black, 14.1, 3.44, 1.1, 0, 1.83, -0.85, 0.44)
  // Incandescent feed rollers deep in the throat.
  for (let j = 0; j < 5; j++)
    box(head, j === 2 ? amber : j % 2 ? hot : oxblood, 13, 0.11, 0.3, 0, 1.23 + j * 0.36, -0.19, 0.08)
  for (let i = -9; i <= 9; i++) box(head, oxblood, 0.19, 2.12, 0.15, i * 0.692, 1.9, 0.04, 0.065)
  for (let i = 0; i < 3; i++)
    box(head, i === 1 ? hot : steel, 2.1 + i * 0.7, 0.13, 0.27, 0, 6.53 + i * 0.29, 0.09, 0.04)
  for (const s of [-1, 1]) {
    const side = add(head, new T.Group())
    side.scale.x = s
    cowl(side)
    optic(side)
    intake(head, s)
    box(side, gunmetal, 1.34, 4.16, 2.1, 7.21, 1.87, -0.57, 0.32)
    const hinge = add(side, new T.Group(), 7.28, 2.01, 0.5)
    hub(hinge, steel, 0.8, 0.42, 0, 8)
    hub(hinge, gunmetal, 0.59, 0.22, 0.23, 8)
    hub(hinge, amber, 0.34, 0.16, 0.34, 6)
    box(side, enamel, 1.05, 2.05, 0.6, 7.14, 0.66, 0.39, 0.16)
    for (let j = 0; j < 3; j++)
      box(side, j === 0 ? amber : gunmetal, 0.69, 0.14, 0.12, 7.15, 0.12 + j * 0.31, 0.68, 0.045).rotation.z =
        0.32
    for (let j = 0; j < 4; j++)
      box(
        side,
        j === 0 ? amber : steel,
        0.2,
        0.39,
        0.16,
        11.82 + j * 0.31,
        7.28 - j * 0.315,
        -0.22,
        0.04,
      ).rotation.z = 0.39
  }
  panel(
    head,
    gunmetal,
    [
      [0, 3.48],
      [0.87, 4.79],
      [0.54, 6.21],
      [0, 6.53],
      [-0.54, 6.21],
      [-0.87, 4.79],
    ],
    -0.63,
    1.41,
    0.11,
  )
  panel(
    head,
    gold,
    [
      [0, 4.08],
      [0.47, 5.13],
      [0, 6.03],
      [-0.47, 5.13],
    ],
    0.86,
    0.13,
    0.07,
  )
  panel(
    head,
    hot,
    [
      [0, 4.49],
      [0.23, 5.13],
      [0, 5.63],
      [-0.23, 5.13],
    ],
    1,
    0.09,
    0.035,
  )
  for (let i = -4; i <= 4; i++) tooth(head, i * 1.4, false)
  for (let i = -4; i < 4; i++) tooth(jaw, (i + 0.5) * 1.4, true)
  box(jaw, gunmetal, 13.43, 0.97, 1.91, 0, 0.01, -0.05, 0.24)
  box(jaw, enamel, 12.81, 0.58, 0.47, 0, 0.02, 0.78, 0.13)
  for (let i = -3; i <= 3; i++) box(jaw, black, 1.13, 0.19, 0.14, i * 1.64, 0.04, 1.02, 0.07)
  return rig
}

// Keep the scan lines outside the widest road. They can overtake the
// chase camera without masking the next landing.
export function scanRails(parent: T.Group) {
  const geo = new T.PlaneGeometry(16, 1.15)
  geo.rotateY(Math.PI / 2)
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, pressure: { value: 0 } },
    side: T.DoubleSide,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `varying vec2 p;
    void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;uniform float time,pressure;
    void main(){
      float y=abs(p.y-.5);
      float streak=abs(fract(p.x*4.+time*2.6-y*.46)-.5);
      float beam=exp(-y*12.)+1.4*(1.-smoothstep(.021,.052,y));
      float flash=1.-smoothstep(.06,.12,streak);
      float fade=smoothstep(.0,.25,p.x);
      vec3 heat=vec3(1.,.017,.043)*beam+vec3(1.,.22,.025)*flash*(.24+pressure);
      gl_FragColor=vec4(heat,fade*(.51+.46*pressure)*(1.-smoothstep(.32,.5,y)));
      #include <colorspace_fragment>
    }`,
  })
  for (const s of [-1, 1]) add(parent, new T.Mesh(geo, mat), s * scanRail.x, scanRail.y, 8)
  // Broken strips of red light catch the grating beside the feed rollers.
  const wash = new T.ShaderMaterial({
    uniforms: mat.uniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: mat.vertexShader,
    fragmentShader: `varying vec2 p;uniform float time,pressure;
      void main(){
        float d=abs(p.x-.5)*2.;
        float lane=smoothstep(.3,.96,d);
        float glint=.52+.48*pow(.5+.5*cos(p.y*147.-time*32.),4.);
        float fade=smoothstep(0.,.18,p.y)*(1.-smoothstep(.68,1.,p.y));
        vec3 color=vec3(1.,.025,.008)*lane+vec3(1.,.22,.03)*pow(lane,12.)*.7;
        gl_FragColor=vec4(color,glint*fade*(.12+.72*pressure));
        #include <colorspace_fragment>
      }`,
  })
  add(parent, new T.Mesh(new T.PlaneGeometry(12.7, 18), wash), 0, 0.058, 9).rotation.x = -Math.PI / 2
  return mat.uniforms
}

export function driveWall(
  g: Game,
  parts: Map<string, T.Object3D>,
  rails: ReturnType<typeof scanRails>,
  time: number,
  reduced: boolean,
  pilotZ: number,
) {
  const pressure = 1 - T.MathUtils.smoothstep(g.chase.gap(g), 2, 12)
  const t = reduced ? 0 : time
  rails.time.value = t
  rails.pressure.value = pressure
  const head = parts.get('wall_head')!
  const jaw = parts.get('wall_jaw')!
  // Snap shut at contact, then release during the simulation's stagger.
  const strike = 1 - T.MathUtils.smoothstep(g.tick - g.chase.caught, 3, 22)
  const entry = T.MathUtils.smoothstep(pilotZ - g.chase.entryZ, 0, 7)
  const opening = reduced ? 0 : Math.sin(entry * Math.PI)
  const bite = reduced ? 0 : Math.max(strike, 1 - entry, Math.pow(0.5 + 0.5 * Math.sin(t * 5.7), 3) * entry)
  const bob = 0.12 + 0.08 * Math.sin(t * 3)
  // The upper plate buckles first. The jaw chatters once as the two
  // rows of rollers slip past each other on a successful bite.
  const recoil = reduced ? 0 : strike * Math.sin((g.tick - g.chase.caught) * 0.51)
  head.rotation.z = 0.016 * recoil
  jaw.position.x = 0.13 * recoil
  head.position.y = bob + opening * 0.43 - bite * 0.19
  jaw.position.y = bob - opening * 0.62 + bite * (0.45 + 0.19 * pressure)
  parts.get('wall_fanL')!.rotation.z = -t * 3.2
  parts.get('wall_fanR')!.rotation.z = t * 3.2
}
