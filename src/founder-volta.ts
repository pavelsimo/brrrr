import * as T from 'three'
import {
  type Point,
  type Sculpt,
  joint,
  block,
  ring,
  oval,
  rod,
  plate,
  hull,
  wire,
  dial,
  can,
  sides,
  tau,
  pulse,
  rise,
  copper,
  brass,
  graphite,
  steel,
  silver,
  black,
  white,
  light,
  glass,
} from './founder-kit.ts'

const lime = 0x91ce31,
  emerald = 0x02ad71,
  bud = 0x06725c
const coral = 0xff4121,
  hibiscus = 0xec1555,
  spark = light(0xffbd24)
const iris = light(0xc9ff31),
  pollen = light(0x24e4ff)

// Arc Flash opens in two stages. The hinged corolla unfurls first, then
// the two jaws part to reveal a spinning discharge turbine.
export const arcFlash: Sculpt = ({ root, head, wings }) => {
  const stem = joint(root, 'Peduncle', 0, -0.52, -0.72)
  wire(stem, bud, 0.49, [
    [0, 0, 0],
    [0.51, -0.89, -0.42],
    [-0.44, -2, 0.13],
    [0, -3.35, 0],
  ])
  const helix = Array.from({ length: 66 }, (_, k): Point => {
    const f = k / 65,
      a = f * tau * 4.8
    return [
      0.49 * Math.sin(f * tau) + 0.65 * Math.cos(a),
      -3.35 * f,
      0.65 * Math.sin(a) - 0.29 * Math.sin(f * tau),
    ]
  })
  wire(stem, copper, 0.126, helix, 73)
  const socket = joint(root, 'Socket')
  can(socket, graphite, 1.08, 1.42, 0.43, 0, 0.12, 0, 10)
  can(socket, brass, 0.94, 1.05, 0.14, 0, 0.39, 0, 10)
  can(socket, black, 0.79, 0.84, 0.16, 0, 0.52, 0, 10)
  for (const s of sides) {
    const leaf = plate(
      socket,
      emerald,
      [
        [-0.19, -0.13],
        [0.93, 1.14],
        [2.67, 1.44],
        [2.36, 0.71],
        [1.55, 0.14],
        [0.53, -0.18],
      ],
      0.23,
      0,
      0.21,
      0,
      s,
    )
    leaf.rotation.y = 0.12 * s
    rod(socket, lime, 0.11, [0.18 * s, 0.18, 0.18], [2.47 * s, 1.48, -0.144], 0.036)
    for (let k = 0; k < 3; k++) {
      const rootTip: Point = [s * (1.9 + 0.32 * k), -0.22, 1.66 - 1.5 * k]
      wire(
        socket,
        k === 1 ? copper : graphite,
        0.18,
        [[s * 0.55, 0.27, 0], [s * 1.35, 0.38, 0.86 - k], rootTip],
        8,
      )
    }
  }

  // Six cutting petals indexed around a common rotor. Each has a dark
  // spine, a split enamel shell and an exposed lightning-shaped trace.
  const flower = joint(head, 'Corolla', 0, 0.08, -0.51)
  dial(flower, graphite, 1.94, 1, 0, 0, -0.3)
  ring(flower, brass, 1.87, 0.14, 0, 0, 0.1)
  const petals = Array.from({ length: 6 }, (_, k) => {
    const lateral = k === 1 || k === 4
    const top = k === 0 || k === 5
    const angle = top ? 0.68 : lateral ? Math.PI / 2 : 2.46
    const a = k < 3 ? angle : -angle
    const petal = joint(flower, 'Petal')
    const s = (k < 3 ? 1 : -1) * (top ? 1 : -1)
    plate(
      petal,
      graphite,
      [
        [-0.4, 0],
        [-1.03, 1.8],
        [-0.65, 2.77],
        [0.76, 3.8],
        [1.13, 1.61],
        [0.39, 0],
      ],
      0.43,
      0,
      0,
      0,
      s,
    )
    plate(
      petal,
      hibiscus,
      [
        [-0.4, 0.44],
        [-1.18, 1.89],
        [-1.04, 2.94],
        [0.13, 3.71],
        [-0.39, 2.45],
        [-0.16, 1.41],
      ],
      0.38,
      0,
      0,
      0.19,
      s,
    )
    plate(
      petal,
      coral,
      [
        [-0.52, 2.1],
        [-0.04, 3.33],
        [1.05, 4.12],
        [0.92, 2.88],
        [1.21, 2.37],
        [0.85, 1.24],
        [0.31, 0.45],
        [0.43, 2.18],
      ],
      0.42,
      0,
      0,
      0.18,
      s,
    )
    plate(
      petal,
      brass,
      [
        [0.64, 1.23],
        [1, 2.36],
        [0.81, 2.7],
      ],
      0.06,
      0,
      0,
      0.43,
      s,
      0.02,
    )
    plate(
      petal,
      spark,
      [
        [-0.33, 1.12],
        [-0.39, 2.31],
        [-0.02, 2.22],
        [0.46, 3.46],
        [0.36, 1.86],
        [-0.04, 1.96],
      ],
      0.06,
      0,
      0,
      0.49,
      s,
      0.012,
    )
    for (let j = 0; j < 3; j++)
      block(petal, black, 0.36, 0.115, 0.08, -s * (0.83 - 0.05 * j), 1.96 + 0.23 * j, 0.39).rotation.z =
        s * 0.32
    return { petal, a, k, top, lateral }
  })

  // A black throat keeps the turbine visible between both moving jaws.
  hull(
    head,
    graphite,
    [
      [-1.54, 1.12, 1.15],
      [-0.68, 2.15, 1.69],
      [0.68, 2.28, 1.57],
      [1.38, 1.81, 1.08],
    ],
    12,
    0.65,
  )
  dial(head, black, 1.41, 0.4, 0, -0.17, 1.29).scale.x = 1.28
  const turbine = joint(head, 'Discharge', 0, -0.17, 1.56)
  dial(turbine, copper, 0.88, 0.53, 0, 0, 0, 10)
  dial(turbine, black, 0.79, 0.51, 0, 0, 0.12)
  ring(turbine, pollen, 0.61, 0.07, 0, 0, 0.39)
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    block(turbine, silver, 0.16, 0.29, 0.12, 0.68 * Math.sin(a), 0.68 * Math.cos(a), 0.41).rotation.z =
      0.34 - a
  }
  oval(turbine, glass(0x413bff), 0.5, 0.5, 0.4, 0, 0, 0.36)
  oval(turbine, white, 0.28, 0.28, 0.16, 0, 0, 0.7)
  const upper = joint(head, 'Trap', 0, 0.3, 0.25)
  const lower = joint(head, 'Pitcher', 0, -0.49, 0.31)
  hull(
    upper,
    bud,
    [
      [-1.42, 0.84, 0.49, 0.59],
      [-0.45, 2.08, 1.06, 0.91],
      [1.32, 2.23, 0.99, 0.88],
      [1.96, 1.73, 0.69, 0.79],
    ],
    12,
    0.49,
  )
  hull(
    lower,
    graphite,
    [
      [-1.18, 0.72, 0.35, -0.3],
      [-0.39, 1.88, 0.75, -0.4],
      [1.34, 2.06, 0.54, -0.27],
      [2.12, 1.17, 0.41, -0.19],
    ],
    12,
    0.58,
  )
  plate(
    upper,
    black,
    [
      [-2.2, 1.77],
      [-1.75, 0.34],
      [-0.51, 0.02],
      [0.51, 0.02],
      [1.75, 0.34],
      [2.2, 1.77],
      [0, 1.48],
    ],
    0.48,
    0,
    0,
    1.99,
    1,
    0.1,
  )
  plate(
    upper,
    emerald,
    [
      [-0.61, 1.89],
      [0, 2.71],
      [0.61, 1.89],
      [0, 0.85],
    ],
    0.58,
    0,
    0,
    2.03,
  )
  plate(
    upper,
    black,
    [
      [0, 2.46],
      [-0.39, 1.88],
      [0, 1.28],
      [0.39, 1.88],
    ],
    0.15,
    0,
    0,
    2.36,
  )
  plate(
    upper,
    spark,
    [
      [0.14, 2.28],
      [-0.23, 1.81],
      [0, 1.81],
      [-0.13, 1.47],
      [0.24, 1.99],
      [0.02, 1.99],
    ],
    0.06,
    0,
    0,
    2.47,
    1,
    0.01,
  )
  plate(
    lower,
    emerald,
    [
      [-1.95, 0.04],
      [-1.36, -0.63],
      [0, -1.04],
      [1.36, -0.63],
      [1.95, 0.04],
      [0, -0.28],
    ],
    0.53,
    0,
    0,
    1.96,
  )
  plate(
    lower,
    steel,
    [
      [-0.74, -0.21],
      [0, -1.16],
      [0.74, -0.21],
      [0, -0.4],
    ],
    0.23,
    0,
    0,
    2.21,
  )
  // Stagger the cutters in depth as well as across the bite. The two
  // long outer hooks shear past the lower rail when the trap snaps shut.
  for (const u of sides) {
    const jaw = u > 0 ? upper : lower
    const rail = [
      [-1.99, 0.23],
      [-1.95, -0.01],
      [-0.77, -0.23],
      [0.77, -0.23],
      [1.95, -0.01],
      [1.99, 0.23],
      [0.53, 0.036],
      [-0.53, 0.036],
    ]
    plate(
      jaw,
      graphite,
      rail.map(([x, y]) => [x, y * u]),
      0.33,
      0,
      0,
      2.13,
    )
    for (let i = -3; i <= 3; i++) {
      if (u < 0 && i === 3) continue
      const x = (i + (u > 0 ? 0 : 0.5)) * 0.54
      const canine = Math.abs(x) > 1.5
      const h = canine ? 1.08 : Math.abs(x) < 0.31 ? 0.65 : 0.55
      const z = canine ? 2.35 : u > 0 ? 2.21 : 2.04
      const y = u * (0.09 * Math.abs(x) - 0.15)
      const fang = [
        [-0.235, 0.06],
        [0.235, 0.06],
        [0.185, -h * 0.5],
        [canine ? -0.115 : -0.035, -h],
        [-0.23, -h * 0.38],
      ]
      plate(
        jaw,
        silver,
        fang.map(([x, y]) => [x, y * u]),
        0.24,
        x,
        y,
        z,
        Math.sign(x) || 1,
        0.024,
      )
      plate(
        jaw,
        canine ? iris : white,
        [
          [0.16, 0],
          [0.12, -0.45 * h],
          [canine ? -0.1 : -0.02, -0.88 * h],
          [-0.05, -0.36 * h],
        ].map(([x, y]) => [x, y * u]),
        0.027,
        x,
        y,
        z + 0.155,
        Math.sign(x) || 1,
        0.008,
      )
    }
  }

  const feelers = sides.map((s, i) => {
    const eye = joint(upper, 'Iris', s * 1.03, 0.85, 2.31)
    plate(
      eye,
      iris,
      [
        [-0.81, -0.15],
        [0.84, 0.61],
        [0.56, -0.11],
        [0.19, -0.37],
        [-0.48, -0.37],
      ],
      0.077,
      0,
      0,
      0,
      s,
      0.022,
    )
    const pupil = joint(eye, 'Scanner', 0, -0.076, 0.09)
    dial(pupil, black, 0.268, 0.062, 0, 0, 0, 8)
    dial(pupil, white, 0.145, 0.045, 0, 0, 0.055, 6)
    const brow = joint(upper, 'Brow', s * 0.14, 0.96, 2.27)
    plate(
      brow,
      emerald,
      [
        [0, -0.16],
        [0.46, 0.78],
        [1.26, 1.16],
        [2.57, 1.38],
        [1.91, 0.54],
        [0.23, -0.16],
      ],
      0.49,
      0,
      0,
      0,
      s,
    )
    plate(
      brow,
      lime,
      [
        [0.21, 0.05],
        [1.18, 0.78],
        [2.4, 1.27],
        [1.82, 0.64],
      ],
      0.082,
      0,
      0,
      0.256,
      s,
      0.022,
    )
    for (let j = 0; j < 3; j++)
      block(brow, black, 0.096, 0.32, 0.12, s * (0.63 + j * 0.205), 0.62 + j * 0.104, 0.24).rotation.z =
        -s * 0.46
    plate(
      upper,
      emerald,
      [
        [1.25, 0.25],
        [2.48, 1.12],
        [2.24, 0.19],
        [1.71, -0.25],
      ],
      0.54,
      0,
      0,
      1.94,
      s,
    )
    for (let j = 0; j < 3; j++)
      block(upper, pollen, 0.094, 0.28, 0.09, s * (1.72 + j * 0.16), 0.19 + j * 0.117, 2.25).rotation.z =
        -s * 0.41
    plate(
      lower,
      bud,
      [
        [1.01, -0.63],
        [2.25, -0.11],
        [2.01, -0.69],
        [0.84, -1.12],
      ],
      0.38,
      0,
      0,
      1.69,
      s,
    )
    // Sliding contact strips run down each side of the throat.
    for (let n = 0; n < 3; n++) {
      const x = s * (1.15 + 0.22 * n)
      block(head, steel, 0.14, 0.94, 0.13, x, -0.13, 1.43).rotation.z = s * 0.063
      block(head, pollen, 0.072, 0.44, 0.07, x, -0.13, 1.52).rotation.z = s * 0.063
    }
    dial(upper, brass, 0.145, 0.12, s * 2.15, 0.72, 2.24, 8)
    dial(upper, black, 0.072, 0.08, s * 2.15, 0.72, 2.3, 6)
    dial(lower, brass, 0.139, 0.11, s * 1.14, -0.38, 2.25, 8)
    dial(lower, black, 0.074, 0.06, s * 1.14, -0.38, 2.31, 6)
    // The wrist pin is the exact origin sampled by the arena lightning.
    const vine = wings[i]
    const pin: Point = [s * 1.52, 0.35, 0.9]
    rod(vine, steel, 0.23, [0, 0, 0], pin)
    rod(vine, brass, 0.37, [0, 0, 0], [s * 0.86, 0.2, 0.51])
    wire(vine, copper, 0.12, [[0, 0, 0], [0.53 * s, -0.55, 0.29], [1.31 * s, -0.42, 0.73], pin])
    const claw = joint(vine, 'Mandible', ...pin)
    plate(
      claw,
      graphite,
      [
        [-0.54, 0.12],
        [-0.17, 0.81],
        [0.85, 1.47],
        [0.46, 0.45],
        [0.7, -0.67],
        [0.13, -1.58],
        [-1.37, -2.16],
        [-0.26, -1.05],
      ],
      0.59,
      0,
      0,
      0,
      s,
    )
    plate(
      claw,
      emerald,
      [
        [0.12, 0.73],
        [0.87, 1.46],
        [0.48, 0.49],
        [0.68, -0.65],
        [0.07, -1.61],
        [-1.17, -2.06],
        [-0.03, -0.89],
      ],
      0.35,
      0,
      0,
      0.26,
      s,
    )
    plate(
      claw,
      iris,
      [
        [-0.53, -0.01],
        [0.01, -0.67],
        [-0.18, -1.28],
        [-1.41, -2.17],
        [-0.64, -1.11],
        [-0.87, -1.15],
      ],
      0.16,
      0,
      0,
      0.36,
      s,
      0.024,
    )
    plate(
      claw,
      lime,
      [
        [0.28, -0.64],
        [0.58, -0.54],
        [0.06, -1.49],
        [-0.65, -1.82],
      ],
      0.08,
      0,
      0,
      0.45,
      s,
      0.016,
    )
    dial(claw, brass, 0.66, 0.33, 0, 0, 0.42, 10)
    dial(claw, black, 0.52, 0.25, 0, 0, 0.53, 10)
    ring(claw, pollen, 0.35, 0.062, 0, 0, 0.69, 16)
    dial(claw, silver, 0.2, 0.19, 0, 0, 0.67, 6)
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6
      block(claw, steel, 0.09, 0.16, 0.12, 0.52 * Math.sin(a), 0.52 * Math.cos(a), 0.64).rotation.z = -a
    }
    return { s, brow, eye, pupil, vine, claw }
  })
  const axis = new T.Vector3(0, -1, 0),
    base = new T.Vector3(),
    inverse = new T.Matrix4()
  return ({
    game,
    t,
    time,
    still,
    hit,
    recoil,
    shock,
    aim,
    near,
    close,
    opening,
    load,
    drive,
    side,
    panic,
    over,
    damage,
    fall,
    burst,
  }) => {
    const b = game.boss
    const sway = still ? 0 : Math.sin(time * 3.13)
    const turn = Math.tanh(b.boltLane)
    const bloom = rise(opening, 0.32, 0.71)
    const overshoot = pulse(opening, 0.44, 0.69, 0.76, 0.98)
    const draw = Math.max(load, still ? 0 : pulse(t, 8, 47, 51, 73))
    const spit = Math.max(drive, still ? 0 : pulse(t, 50, 73, 82, 133))
    const lost = b.caught && !still ? rise(b.age - b.caught, 0, 31) : 0
    const fright = Math.max(lost, shock)
    const shiver = still ? 0 : Math.sin(time * 24) * fright
    const open =
      0.35 +
      0.08 * sway +
      0.49 * draw -
      0.19 * spit +
      0.66 * fright +
      0.43 * hit -
      0.45 * recoil +
      0.42 * overshoot +
      0.73 * fall
    const lean = turn * (-0.24 * draw + 0.31 * spit) + side * (0.4 * hit - 0.33 * recoil)
    root.position.set(
      1.53 * aim +
        turn * (-1.61 * draw + 1.99 * spit) +
        0.67 * sway +
        2.03 * aim * fright -
        side * 1.96 * hit,
      4.64 +
        0.27 * sway +
        0.79 * draw -
        0.72 * spit +
        0.58 * fright -
        1.42 * recoil -
        2.6 * (1 - bloom) +
        0.06 * overshoot -
        1.11 * fall,
      -9.34 -
        1.14 * draw +
        1.71 * spit -
        1.31 * fright -
        1.44 * hit +
        1.53 * recoil -
        3.62 * near -
        1.67 * panic,
    )
    root.scale.setScalar(1.36 - 0.1 * panic + 0.05 * over + 0.032 * overshoot)
    root.rotation.set(
      -0.19 - 0.24 * draw + 0.21 * spit - 0.34 * hit + 0.42 * recoil - 0.07 * fall,
      0.34 * aim + 0.38 * turn * (draw - spit),
      lean + 0.097 * sway + 0.21 * shiver + 0.88 * fall,
    )
    // Anchor the roots under the pitching head, stretching the coiled
    // stalk along the vector to the original patch of ground.
    root.updateMatrix()
    base.set(0, 0.1 + b.elevation(0, 9.3), -9.3).applyMatrix4(inverse.copy(root.matrix).invert())
    socket.position.copy(base)
    socket.quaternion.copy(root.quaternion).invert()
    base.sub(stem.position)
    stem.scale.y = base.length() / 3.35
    stem.quaternion.setFromUnitVectors(axis, base.normalize())
    upper.rotation.x = -0.39 * Math.max(0.11, open)
    lower.rotation.x = 0.62 * Math.max(0.11, open)
    turbine.scale.setScalar(Math.max(0.12, 0.48 + 0.68 * open + 0.21 * draw - 0.24 * burst))
    turbine.position.z = 1.48 + 0.38 * draw + 0.42 * spit + 0.22 * fright
    turbine.rotation.z = time * 2.8 + draw * 3.14 + spit * 4.7
    flower.scale.x = 1.08 + 0.08 * overshoot
    flower.position.y = 0.08 + 0.31 * overshoot
    flower.rotation.z =
      3.15 * (1 - bloom) +
      0.045 * sway -
      0.4 * turn * draw +
      0.52 * turn * spit +
      0.39 * recoil +
      3.45 * burst
    for (const { petal, a, k, top, lateral } of petals) {
      const offset = still ? 0 : Math.sin(time * (4.7 + over * 2.7) + k * 2.31)
      const detach = rise(burst, 0.032 * k, 0.61 + 0.041 * k)
      const f = 1.04 + 0.066 * offset + 0.065 * panic + 0.075 * over
      const crimp = lateral ? Math.min(1, damage / 3) : 0
      const reach = 1.06 + 5.41 * detach + 1.6 * (1 - bloom) + 0.12 * over
      petal.position.set(-reach * Math.sin(a), reach * Math.cos(a), -0.13 + 1.23 * detach)
      petal.rotation.set(
        1.18 * (1 - bloom) -
          0.14 +
          0.14 * offset +
          0.35 * draw -
          0.21 * spit -
          0.31 * hit +
          0.47 * recoil +
          1.94 * detach,
        0.15 * offset + 0.38 * shiver + crimp * 0.49,
        a + 0.038 * sway,
        'ZXY',
      )
      const spread = lateral ? 1.09 : top ? 0.94 - 0.055 * over - 0.08 * draw : 0.78
      petal.scale.set(f, f * (spread - 0.1 * crimp), 1)
    }
    for (const { s, brow, eye, pupil, vine, claw } of feelers) {
      brow.rotation.set(
        -0.05 + 0.23 * draw + 0.31 * fright,
        -0.09 * s + 0.09 * aim,
        s * (0.09 * draw - 0.1 * spit + 0.23 * fright),
      )
      eye.scale.y = Math.max(
        0.07,
        1 - 0.94 * Math.max(close, hit * (side === s ? 1 : 0.48)) - 0.21 * draw + 0.17 * fright - 0.86 * fall,
      )
      pupil.position.x = 0.17 * aim - 0.1 * s * draw
      pupil.scale.x = 1 + 0.56 * fright - 0.49 * spit + 0.82 * recoil
      vine.position.set(1.84 * s, -0.79, 0.47)
      vine.rotation.set(
        0.12 * draw - 0.23 * spit + 0.46 * hit,
        s * (0.14 * draw - 0.43 * spit + 0.21 * shiver),
        s *
          (0.1 * sway +
            0.18 * overshoot +
            0.54 * draw -
            0.28 * spit +
            0.48 * fright +
            0.58 * hit -
            0.5 * recoil -
            0.97 * fall),
      )
      vine.scale.setScalar(1 + 0.21 * over + 0.12 * panic)
      claw.rotation.z =
        s * (0.12 * sway + 0.25 * overshoot + 0.32 * draw - 0.35 * spit + 0.73 * fright - 0.91 * recoil)
      claw.scale.setScalar(1 + 0.11 * draw + 0.12 * hit)
    }
  }
}
