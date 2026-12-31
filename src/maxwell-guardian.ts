import * as T from 'three'
import type { Game } from './sim.ts'
import { tau } from './geometry.ts'
import { windup as chargeTicks } from './foes.ts'
import { contact } from './arena-joints.ts'
import { beamStart } from './boss.ts'
import {
  type Performance,
  joint,
  bar,
  box,
  bulb,
  disk,
  panel,
  path,
  rim,
  tube,
  paint,
  lamp,
  dark,
  ink,
  gilt,
  chrome,
  ivory,
  white,
  fire,
  sides,
  pi,
  sin,
  cos,
  rise,
  pulse,
  type Rig,
  cues,
} from './headliner-art.ts'

// Riptide is the dry dock itself gone feral. The short forward legs and
// ribbed freight block fold up behind the two orange breakwater shears.
export function riptide({ core, head, banks }: Rig): Performance {
  const vermilion = paint(0xef421a),
    red = paint(0xac2414),
    blue = paint(0x146abc)
  const navy = paint(0x143457),
    amber = paint(0xffb019),
    ice = lamp(0x31dedf)
  const rubber = paint(0x0b1628, 0.17, 0.45)
  const steel = paint(0xd0f5ff, 0.29, 0.23)
  const hot = lamp(0xff9a22)
  // A wedge of scarlet armour over the black intake. The lower rack of
  // teeth slides behind the long upper cutters when the jaw locks shut.
  bulb(head, red, 0, 0.34, 0, 3.04, 1.77, 2.13, 24)
  box(head, navy, 5.2, 2.61, 3.57, 0, 0.22, 0.09, 0.66)
  box(head, ink, 4.65, 2.47, 1.54, 0, -0.13, 1.46, 0.68)
  box(head, rubber, 4.98, 1.73, 1.54, 0, 1.02, 1.55, 0.45)
  const mandible = joint(head, 0, -0.94, 1.42)
  panel(
    mandible,
    navy,
    1,
    [
      [-2.2, 0.65],
      [-1.88, -0.23],
      [-1.06, -0.64],
      [1.06, -0.64],
      [1.88, -0.23],
      [2.2, 0.65],
      [1.6, 0.24],
      [0, 0.04],
      [-1.6, 0.24],
    ],
    -0.7,
    1.56,
    0.085,
  )
  panel(
    mandible,
    vermilion,
    1,
    [
      [-1.96, 0.26],
      [-1.72, -0.19],
      [-1, -0.49],
      [1, -0.49],
      [1.72, -0.19],
      [1.96, 0.26],
      [1.22, -0.07],
      [0, -0.19],
      [-1.22, -0.07],
    ],
    0.88,
    0.21,
    0.04,
  )
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const x = 0.2 + i * 0.4,
        y = 0.16 + x * x * 0.079
      const length = i === 3 ? 1.04 : i === 0 ? 0.56 : 0.46
      panel(
        head,
        steel,
        s,
        [
          [x - 0.2, y],
          [x + 0.2, y + 0.06],
          [x + 0.09, y - length * 0.63],
          [x - 0.08, y - length],
        ],
        2.25,
        0.3,
        0.018,
      )
      const u = x + 0.12
      panel(
        mandible,
        ivory,
        s,
        [
          [u - 0.19, y - 0.18],
          [u + 0.16, y - 0.13],
          [u - 0.1, y + (i === 4 ? 0.66 : 0.28)],
        ],
        0.65,
        0.25,
        0.015,
      )
    }
    // Central prow bridges the two independently raking brows.
    panel(
      head,
      navy,
      s,
      [
        [0, 0.87],
        [0.68, 1.65],
        [0.47, 2.1],
        [0, 2.32],
      ],
      0.49,
      1.63,
      0.043,
    )
    panel(
      head,
      vermilion,
      s,
      [
        [0, 1.02],
        [0.45, 1.58],
        [0, 2.18],
      ],
      2.04,
      0.52,
      0.027,
    )
    // Swept shell spines frame the head even in the low charging stance.
    panel(
      head,
      red,
      s,
      [
        [1.54, 0.38],
        [2.59, -0.34],
        [3.36, 0.68],
        [2.95, 0.61],
        [3.66, 1.64],
        [2.99, 1.44],
        [3.34, 2.77],
        [1.57, 1.94],
      ],
      -0.34,
      1.56,
      0.078,
    )
    panel(
      head,
      vermilion,
      s,
      [
        [1.71, 0.34],
        [2.32, -0.41],
        [2.82, 0.08],
        [2.63, 0.11],
        [3.12, 1.25],
        [2.56, 1.03],
        [2.6, 1.95],
        [1.91, 1.55],
      ],
      1.2,
      0.91,
      0.073,
    )
    for (let j = 0; j < 3; j++)
      bar(
        head,
        j === 0 ? ice : navy,
        [s * (2.07 + j * 0.095), 0.17 + j * 0.25, 2.21],
        [s * (2.48 + j * 0.095), 0.36 + j * 0.25, 2.21],
        0.13,
        0.09,
      )
    panel(
      head,
      vermilion,
      s,
      [
        [0, 0.02],
        [1.64, 0.17],
        [2.15, 0.6],
        [1.39, 0.45],
        [0.06, 0.37],
      ],
      2.41,
      0.25,
      0.047,
    )
  }
  // The stolen container and hook kick up behind the cab on a sudden stop.
  const freight = joint(head, 0, 1.43, -0.75)
  box(freight, blue, 4.73, 1.77, 2.02, 0, 0, 0, 0.16)
  for (const s of sides) {
    for (let i = 0; i < 5; i++)
      box(freight, navy, s === -1 ? 0.16 : 0.17, 1.53, 0.1, s * (0.42 + 0.38 * i), 0, 1.02)
    box(freight, chrome, 0.083, 1.64, 0.1, s * 0.18, 0, 1.09)
    box(freight, amber, 4.71, 0.13, 2.14, 0, s * 0.81, 0, 0.054)
    box(freight, amber, 0.14, 1.61, 2.11, s * 2.33, 0, 0)
    box(freight, white, 0.48, 0.12, 0.17, s * 1.83, 0.56, 1.09)
  }
  const boom = joint(head, -1.34, 2.24, -1.07)
  bar(boom, amber, [0, 0, 0], [1.36, 2.01, 0], 0.57, 0.79)
  bar(boom, ink, [0.53, 0, 0.28], [1.36, 1.74, 0.28], 0.16, 0.19)
  box(boom, amber, 4.7, 0.48, 0.68, 2.81, 1.97, 0, 0.083)
  box(boom, navy, 4.41, 0.138, 0.17, 2.83, 1.84, 0.32)
  path(
    boom,
    chrome,
    [
      [0.5, 2, 0.08],
      [1.58, 2.86, 0.08],
      [4.72, 2.16, 0.08],
    ],
    0.054,
  )
  for (let i = 0; i < 3; i++) box(boom, ink, 0.19, 0.39, 0.11, 4.48 - i * 0.41, 2.01, 0.31).rotation.z = 0.39
  disk(boom, navy, 1.17, 1.97, 0.31, 0.51, 0.28)
  disk(boom, gilt, 1.17, 1.97, 0.5, 0.31, 0.15)
  const hook = joint(boom, 4.96, 2.04, 0.05)
  tube(hook, rubber, 0, -0.64, 0, 0.078, 1.51)
  disk(hook, amber, 0, -1.37, 0, 0.38, 0.39)
  path(
    hook,
    chrome,
    [
      [0, -1.54, 0],
      [0.09, -2.16, 0],
      [0.43, -2.31, 0],
      [0.72, -2.17, 0],
      [0.72, -1.74, 0],
    ],
    0.139,
    0.067,
  )
  // Narrow the full depth of both plate and blade towards a common
  // cutting point. The talons have to read edge-on during a slam.
  function sharpen(finger: T.Group, tip: number) {
    for (const piece of finger.children) {
      if (!(piece instanceof T.Mesh)) continue
      const pos = piece.geometry.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const h = pos.getY(i) + piece.position.y
        const pinch = T.MathUtils.clamp((h - 1.36) / (tip - 1.36), 0, 1)
        const z = pos.getZ(i) + piece.position.z
        pos.setZ(i, T.MathUtils.lerp(z, 0.3, 0.91 * pinch) - piece.position.z)
      }
      piece.geometry.computeVertexNormals()
    }
  }
  const claws = banks.map((claw, i) => {
    const s = i ? 1 : -1
    // A black brow casts a hard diagonal over each burning slit.
    const brow = joint(head, 0, 0.71, 2.01)
    panel(
      brow,
      ink,
      s,
      [
        [0, 0.19],
        [0.2, -0.32],
        [1.66, -0.34],
        [2.39, 0.51],
        [2.61, 1.49],
        [0.32, 0.76],
      ],
      -0.56,
      1.04,
      0.07,
    )
    const lens = joint(brow)
    panel(
      lens,
      fire,
      s,
      [
        [0.17, 0.08],
        [0.56, -0.24],
        [1.5, -0.16],
        [1.88, 0.19],
        [2.02, 0.9],
      ],
      0.51,
      0.09,
      0.021,
    )
    panel(
      lens,
      hot,
      s,
      [
        [0.34, 0.07],
        [0.58, -0.14],
        [1.4, -0.07],
        [1.76, 0.31],
        [1.87, 0.72],
      ],
      0.61,
      0.05,
      0.014,
    )
    const eye = joint(lens, s * 1.03, 0.125, 0.69)
    panel(
      eye,
      white,
      s,
      [
        [-0.22, 0.19],
        [0.27, 0.39],
        [0.12, -0.1],
        [-0.08, -0.19],
      ],
      0,
      0.05,
      0.01,
    )
    panel(
      eye,
      ink,
      s,
      [
        [-0.09, 0.29],
        [0.14, 0.37],
        [0.01, -0.14],
      ],
      0.06,
      0.04,
      0.012,
    )
    panel(
      brow,
      red,
      s,
      [
        [0, 0.1],
        [2.15, 0.96],
        [2.83, 1.98],
        [1.6, 1.45],
        [0.32, 0.89],
      ],
      -1.16,
      1.91,
      0.067,
    )
    panel(
      brow,
      vermilion,
      s,
      [
        [0.02, 0.13],
        [2.11, 0.94],
        [2.67, 1.78],
        [1.84, 1.26],
        [0.27, 0.61],
      ],
      0.76,
      0.09,
      0.04,
    )
    // Stagger the legs in depth so all three toes read against the deck.
    const legs = Array.from({ length: 3 }, (_, j) => {
      const leg = joint(core, (j === 1 ? 2.16 : 1.79) * s, -0.41, (1 - j) * 1.13)
      bar(leg, red, [0, 0, 0], [s * 1.42, 0.51, 0], 0.71, 0.69)
      bar(leg, chrome, [0, 0.26, 0.29], [s * 1.42, 0.7, 0.29], 0.15, 0.12)
      bulb(leg, vermilion, s * 1.42, 0.51, 0, 0.64, 0.65, 0.63)
      disk(leg, dark, s * 1.42, 0.53, 0.58, 0.41, 0.19)
      disk(leg, ice, s * 1.42, 0.53, 0.69, 0.22, 0.11)
      panel(
        leg,
        vermilion,
        s,
        [
          [1.18, 0.41],
          [1.81, 0.69],
          [2.77, -0.44],
          [2.61, -1.19],
          [1.81, -0.71],
        ],
        -0.36,
        0.72,
        0.084,
      )
      panel(
        leg,
        navy,
        s,
        [
          [1.89, -0.77],
          [2.72, -0.63],
          [2.77, -1.87],
          [2.34, -2.68],
          [1.99, -1.72],
        ],
        -0.33,
        0.66,
        0.077,
      )
      panel(
        leg,
        steel,
        s,
        [
          [2.01, -1.87],
          [2.67, -2.14],
          [2.34, -2.71],
        ],
        0.325,
        0.07,
        0.018,
      )
      bar(leg, ice, [s * 2.26, -1.13, 0.36], [s * 2.39, -1.82, 0.36], 0.157, 0.13)
      return { j, leg, stand: contact(leg) }
    })
    // A sliding hydraulic ram keeps each wrist fastened to its socket
    // while the heavy claw plants against the changing deck height.
    const arm = joint(core, 2.14 * s, 0.12, 0.1)
    tube(arm, chrome, 0, 0.49, 0, 0.32, 1, 0.32, 10)
    tube(arm, navy, 0, 0.3, 0, 0.5, 0.62, 0.5, 10)
    tube(arm, ice, 0, 0.48, 0, 0.51, 0.09, 0.51, 10)
    tube(arm, navy, 0, 0.83, 0, 0.45, 0.28, 0.45, 10)
    bulb(claw, red, 2.57 * s, 0.13, 0.61, 1.24, 1.43, 1.2)
    disk(claw, navy, 2.45 * s, 0.11, 1.49, 0.94, 0.46)
    rim(claw, chrome, 2.45 * s, 0.11, 1.79, 0.81, 0.099)
    disk(claw, ice, 2.45 * s, 0.11, 1.83, 0.66, 0.1)
    disk(claw, ink, 2.45 * s, 0.11, 1.9, 0.56, 0.095)
    const impeller = joint(claw, s * 2.45, 0.11, 1.98)
    for (let k = 0; k < 6; k++) {
      const a = (k * tau) / 6
      const vane = panel(
        impeller,
        steel,
        1,
        [
          [0, 0.09],
          [0.22, 0.26],
          [0.23, 0.48],
          [0, 0.52],
          [0.04, 0.29],
        ],
        0,
        0.09,
        0.013,
      )
      vane.rotation.z = a
    }
    disk(impeller, ice, 0, 0, 0.13, 0.19, 0.08)
    // The tips share a hinge and meet at the centreline. The outer
    // hook passes just in front of the shorter serrated blade.
    const pincer = joint(claw, s * 2.57, 0.13, 0.81)
    panel(
      pincer,
      vermilion,
      s,
      [
        [0.04, -0.8],
        [1.17, -1.15],
        [2.1, -0.61],
        [2.76, 0.69],
        [2.42, 0.63],
        [2.86, 2.16],
        [2.38, 1.86],
        [2.14, 3.04],
        [0.98, 3.98],
        [-0.62, 4.02],
        [1.21, 2.98],
        [1.19, 1.85],
        [0.72, 1.02],
        [0.11, 0.73],
      ],
      -0.81,
      1.59,
      0.097,
    )
    panel(
      pincer,
      red,
      s,
      [
        [0.77, -0.58],
        [1.6, -0.55],
        [2.31, 0.6],
        [2.34, 1.85],
        [2.05, 2.69],
        [1.69, 1.28],
        [0.92, 0.69],
      ],
      0.82,
      0.12,
      0.048,
    )
    panel(
      pincer,
      steel,
      s,
      [
        [-0.71, 4.04],
        [0.79, 3.72],
        [1.7, 2.59],
        [1.51, 1.61],
        [0.84, 1.09],
        [0.53, 1.21],
        [1.01, 1.75],
        [0.59, 1.97],
        [1.04, 2.21],
        [0.53, 2.54],
        [0.83, 2.78],
        [0.47, 3.5],
      ],
      -0.36,
      1.32,
      0.022,
    )
    panel(
      pincer,
      ink,
      s,
      [
        [1.1, 0.12],
        [1.57, -0.18],
        [2.23, 0.85],
        [2.23, 1.36],
        [1.71, 1.15],
      ],
      0.95,
      0.09,
      0.04,
    )
    for (let j = 0; j < 3; j++)
      bar(
        pincer,
        amber,
        [s * (1.18 + 0.23 * j), 0.19 + j * 0.39, 1.07],
        [s * (1.68 + 0.22 * j), 0.13 + j * 0.38, 1.07],
        0.195,
        0.09,
      )
    const thumb = joint(claw, s * 2.57, 0.13, 0.38)
    panel(
      thumb,
      vermilion,
      s,
      [
        [0.19, -0.52],
        [-0.67, -0.68],
        [-1.47, 0.34],
        [-1.77, 1.95],
        [-1.38, 1.68],
        [-1.31, 2.75],
        [-0.55, 3.54],
        [0.5, 3.94],
        [-0.51, 2.24],
        [-0.12, 1.3],
        [0.25, 0.8],
      ],
      -0.74,
      1.34,
      0.088,
    )
    panel(
      thumb,
      steel,
      s,
      [
        [0.53, 3.97],
        [-0.53, 3.24],
        [-0.89, 2.68],
        [-0.96, 1.69],
        [-0.56, 1.12],
        [-0.01, 1.32],
        [-0.39, 1.79],
        [-0.05, 2.06],
        [-0.44, 2.29],
        [-0.09, 2.62],
        [-0.42, 2.82],
        [-0.13, 3.34],
      ],
      -0.37,
      1.12,
      0.024,
    )
    panel(
      thumb,
      red,
      s,
      [
        [-0.64, 0.48],
        [-1.23, 0.31],
        [-1.54, 1.54],
        [-1.39, 1.39],
        [-1.31, 2.28],
        [-1.01, 1.68],
      ],
      0.65,
      0.09,
      0.03,
    )
    sharpen(pincer, 4.02)
    sharpen(thumb, 3.94)
    return { s, claw, arm, thumb, pincer, impeller, legs, brow, lens, eye, clear: contact(claw) }
  })
  let previous: Game['boss'] | undefined,
    tick = 0,
    yaw = 0
  const into = new T.Vector3()
  const wrist = new T.Vector3()
  const up = new T.Vector3(0, 1, 0)
  return (g, t, still) => {
    const { b, h, intro, phase, ko, aim, side, load, press, hit, recoil, last, blink, injured } = cues(
      g,
      still,
    )
    const pop = pulse(intro, 25, 72, 78, 111)
    const dive = 1 - rise(intro, 24, 71)
    const wind = Math.max(load, pulse(phase, 1, beamStart - 18, beamStart - 13, beamStart))
    const crush = Math.max(press, pulse(phase, beamStart - 16, beamStart + 3, beamStart + 11, beamStart + 72))
    const haul = rise(ko, 0.05, 0.47)
    const flip = rise(ko, 0.24, 0.72)
    const lean = b.beamAxis === 'x' ? b.beamDirection : -1
    const near = rise(g.p.z - b.center.z, -4, 5)
    const idle = still ? 0 : sin(t * 3.6)
    const x = aim * 2.18 + lean * (1.17 * wind - 1.57 * crush) - hit * side * 1.54
    core.scale.setScalar(1.33 + 0.073 * wind)
    core.position.set(
      x,
      4.15 + 0.72 * wind - 0.61 * crush + hit * 0.51 + pop * 0.89 - 2.16 * dive + 0.72 * haul,
      -8.71 - 2.5 * near + 1.76 * crush - 1.54 * wind - hit * 1.52,
    )
    core.rotation.set(
      -0.1 - 0.14 * wind + 0.19 * crush - 0.34 * hit,
      aim * 0.36 + lean * (0.26 * wind - 0.16 * crush),
      lean * (0.11 * wind - 0.091 * crush) + 0.28 * side * hit - 0.22 * side * recoil,
      'YXZ',
    )
    // In the stampede this IS the charging Interrupt. Bind to its actual
    // direction, lift and radius, even with reduced motion or on a seek.
    const f = b.act === 2 ? b.panic?.foes[0] : undefined
    const charge = f
      ? still
        ? 1
        : rise(b.age - b.actAt, 40, 83) * (b.switching ? 1 - rise(h, 20, 56) : 1)
      : 0
    const age = f ? g.tick - f.since : 0
    const skid = !still && f?.state === 'stun' ? pulse(age, 0, 9, 15, 54) : 0
    const brace = f?.state === 'windup' ? rise(age, 0, chargeTicks) : 0
    const run = f?.state === 'charge' ? 1 : 0
    if (f && charge) {
      const theta = Math.atan2(f.dir.x, -f.dir.z)
      const dt = g.tick - tick
      if (still || previous !== b || dt > 20 || dt < 0 || charge < 0.08) yaw = theta
      const speed = (f.state === 'idle' ? 0.086 : f.state === 'windup' ? 0.17 : 0.2) * dt
      yaw += T.MathUtils.clamp(
        Math.atan2(sin(theta - yaw), cos(theta - yaw)),
        -Math.abs(speed),
        Math.abs(speed),
      )
      if (b.switching) yaw = Math.atan2(sin(yaw), cos(yaw))
      const qx = f.p.x - b.center.x,
        qz = b.center.z - f.p.z
      into.set(
        qx - 0.78 * sin(yaw),
        2.27 + b.elevation(qx, -qz) - 0.37 * brace - 0.32 * run + 0.82 * skid,
        qz - 0.78 * cos(yaw),
      )
      core.position.lerp(into, charge)
      core.position.y += 2.41 * sin(charge * pi)
      core.scale.setScalar(T.MathUtils.lerp(core.scale.x, 0.714, charge))
      core.rotation.set(0.16 * brace - 0.17 * skid, yaw * charge, 0.32 * skid, 'YXZ')
    }
    previous = b
    tick = g.tick
    core.rotation.x += flip * 2.39
    head.position.y = -0.67 * recoil + 0.11 * idle
    freight.rotation.set(
      0.24 * wind - 0.31 * crush - 0.71 * recoil - 0.65 * haul,
      0.21 * skid - 0.29 * last,
      0.11 * idle + 0.32 * hit + 1.55 * haul + 0.056 * injured,
    )
    freight.position.y = 1.46 + hit * 0.92 + skid * 0.58 + 2.67 * haul
    boom.rotation.z = 0.044 * idle + 0.27 * wind - 0.26 * crush + 0.61 * recoil - 1.87 * haul
    boom.scale.y = 1 - 0.63 * charge + 0.18 * pop
    hook.rotation.z = -boom.rotation.z + 0.57 * idle + 0.81 * crush - 0.55 * recoil
    const roar = Math.max(pop, wind, hit, brace)
    mandible.position.y = -0.8 - 0.46 * roar + 0.12 * crush + 0.09 * idle
    mandible.rotation.x = 0.27 * roar - 0.14 * crush
    head.rotation.x = -0.13 * roar - 0.1 * crush - 0.14 * charge
    head.rotation.y = (0.12 * aim + 0.11 * lean * crush) * (1 - charge) - 0.27 * hit * side
    core.updateMatrix()
    for (const { s, claw, arm, pincer, thumb, brow, lens, eye, impeller, legs, clear } of claws) {
      const leading = (b.crossfire || s === lean ? 1 : 0.27) * (1 - charge)
      const draw = wind * leading
      const strike = crush * leading
      const surrender = s === side ? hit : recoil
      const snap = Math.max(pop, draw, brace, surrender)
      const rake = still ? 0 : sin(t * 3.1 + s * 1.57) * (1 - charge) * (1 - crush)
      // Each claw snaps in turn until a wave or charge takes over.
      const bite = still
        ? 0
        : pulse((b.age + (s + 1) * 63) % 264, 143, 151, 155, 192) * (1 - snap) * (1 - charge)
      const reach = 0.38 * rake + 0.67 * bite
      const sweep = 0.49 * draw - 1.09 * strike + 0.095 * rake + 0.42 * surrender
      claw.position.set(
        s * (2.62 + 0.31 * draw + 0.69 * strike - 0.39 * charge + 0.52 * haul),
        0.07 + 1.38 * draw - 0.62 * strike + 0.45 * rake - 0.28 * bite + 0.36 * surrender + 0.48 * charge,
        0.28 + 1.62 * strike - 1.41 * draw + reach + 1.99 * charge,
      )
      claw.rotation.set(
        -0.04 - 0.47 * draw + 0.2 * strike - 0.24 * pop + 0.23 * bite - 0.58 * surrender + 0.27 * run,
        s * (0.21 * draw - 0.13 * strike - 0.08 * charge),
        s * (sweep - 0.19 * charge - 0.07 * pop + flip * 1.7),
      )
      claw.scale.setScalar(1.14 - 0.53 * charge + 0.09 * last + 0.08 * strike)
      const gap = (1 - Math.max(strike, run, bite)) * (0.36 + 0.09 * snap + 0.066 * rake)
      pincer.rotation.z = s * (-0.276 - gap - 0.56 * haul)
      thumb.rotation.z = s * (-0.022 + 0.54 * gap + 0.51 * haul)
      impeller.rotation.z = s * (t * 2.2 + strike * 3.79)
      clear(b, core.matrix)
      claw.updateMatrix()
      wrist
        .set(2.57 * s, 0.13, 0.28)
        .applyMatrix4(claw.matrix)
        .sub(arm.position)
      arm.scale.y = wrist.length()
      arm.quaternion.setFromUnitVectors(up, wrist.normalize())
      brow.rotation.z = s * (0.041 * roar + 0.13 * surrender - 0.032 * crush)
      lens.scale.y = Math.max(0.04, 1 - 0.96 * blink - 0.72 * surrender - 0.27 * brace - 0.91 * haul)
      eye.position.x = s * 1.03 + 0.21 * aim * (1 - charge)
      for (const boot of legs) {
        const { leg, j } = boot
        const step = still ? 0 : sin((run ? 31 : 6.7) * t + s + j * 2)
        leg.rotation.set(
          0.16 * run * step,
          -s * (1 - j) * 0.77,
          s * ((j === 1 ? 0.17 : 0) + 0.05 * step + 0.12 * crush + 0.42 * skid - 0.92 * flip),
        )
        leg.position.y = -0.4 + Math.max(0, step) * (0.13 + 0.51 * run)
        leg.position.z = (1 - j) * 1.13 + 0.34 * run * step
        boot.stand(b, core.matrix, (1 - flip) * (1.3 - Math.max(0, step) * run))
      }
    }
  }
}
