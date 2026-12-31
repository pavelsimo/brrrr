import {
  type Sculpt,
  joint,
  block,
  ring,
  oval,
  rod,
  plate,
  hull,
  dial,
  sides,
  pulse,
  rise,
  graphite,
  steel,
  silver,
  black,
  white,
  glass,
  light,
} from './founder-kit.ts'

const cobalt = 0x0853bc,
  glacier = glass(0x54d6ff),
  peak = glass(0xbcedff)
const deep = 0x07275c,
  ice = light(0x63eaff),
  signal = 0xff7615,
  amber = light(0xff9827),
  pearl = 0xf3faff

// Frostbite swims in from broadside. Each caudal joint rotates about the
// trailing edge of the previous segment. The tip curls alongside the body
// before the turn, so it remains visible from the front of the ice.
export const frostbite: Sculpt = ({ root, head, wings }) => {
  hull(
    root,
    deep,
    [
      [-4.67, 1.02, 1.18, 0.49],
      [-3.4, 1.97, 1.82, 0.33],
      [-1.88, 2.52, 2.21, 0.17],
      [-0.49, 2.63, 2.09, 0.22],
      [0.69, 2.42, 1.74, 0.34],
      [1.36, 2.21, 1.61, 0.39],
    ],
    28,
  )
  hull(
    root,
    cobalt,
    [
      [-4.2, 1.36, 0.91, 1.14],
      [-2.64, 2.12, 1.36, 1.04],
      [-0.83, 2.59, 1.61, 0.98],
      [0.48, 2.49, 1.34, 0.9],
      [1.22, 2.26, 0.78, 0.99],
    ],
    24,
  )
  const sail = joint(root, 'Dorsal keel', 0, 1.8, -1.23)
  plate(
    sail,
    deep,
    [
      [-2.21, -0.51],
      [-1.31, 1.45],
      [-1.51, 3.54],
      [-0.24, 2.82],
      [0.71, 1.64],
      [1.64, -0.21],
    ],
    0.81,
    0,
    0,
    0,
  ).rotation.y = -Math.PI / 2
  plate(
    sail,
    glacier,
    [
      [-1.79, -0.08],
      [-1.18, 1.41],
      [-1.35, 3.32],
      [-0.29, 2.64],
      [0.58, 1.53],
      [1.27, 0.19],
    ],
    0.875,
    0,
    0,
    0,
  ).rotation.y = -Math.PI / 2
  plate(
    sail,
    peak,
    [
      [-1.35, 3.32],
      [-0.29, 2.64],
      [0.58, 1.53],
      [1.27, 0.19],
      [0.71, 0.19],
      [-0.39, 1.86],
    ],
    0.94,
    0,
    0,
    0,
  ).rotation.y = -Math.PI / 2
  for (let i = 0; i < 3; i++) block(sail, signal, 0.96, 0.232, 0.56, 0, 0.68 + 0.296 * i, -0.41, 0.054)
  const tail = joint(root, 'Peduncle', 0, 0.49, -3.82)
  hull(tail, cobalt, [
    [-3.26, 0.68, 0.78, 0.03],
    [-2.26, 0.96, 1.19, 0.03],
    [-0.87, 1.42, 1.36],
    [0.36, 1.48, 1.26],
  ])
  for (let j = 0; j < 3; j++) {
    const hoop = ring(tail, j === 1 ? signal : steel, 0.782 + 0.1 * j, 0.093, 0, 0.05, -2.93 + 0.26 * j)
    hoop.scale.y = 1.18
  }
  const fluke = joint(tail, 'Crescent', 0, 0.06, -2.81)
  for (const s of sides) {
    const fork = [
      [-0.1, -0.28],
      [-1.76, 0.86],
      [-3.17, 3.83],
      [-1.54, 3.18],
      [-0.33, 1.63],
      [0.34, 0],
    ]
    const fin = plate(fluke, glacier, fork, 0.47, 0, 0, 0)
    fin.rotation.y = -Math.PI / 2
    fin.scale.y = s
    const stripe = plate(
      fluke,
      deep,
      [
        [-0.01, -0.13],
        [-1.46, 1.01],
        [-2.65, 3.29],
        [-1.67, 2.78],
        [-0.23, 1.25],
        [0.29, 0],
      ],
      0.551,
      0,
      0,
      0,
    )
    stripe.rotation.y = -Math.PI / 2
    stripe.scale.y = s
  }
  // The head is a separate broad wedge, its belly curving up into the
  // leading edge. The black palate is visible even as the teeth close.
  hull(
    head,
    cobalt,
    [
      [-1.11, 2.43, 1.71, 0.56],
      [0.74, 2.78, 1.6, 0.64],
      [1.86, 2.66, 1.24, 0.61],
      [2.91, 2.25, 0.84, 0.47],
      [3.57, 1.38, 0.54, 0.36],
      [3.92, 0.51, 0.28, 0.31],
    ],
    32,
    0.84,
  )
  hull(
    head,
    silver,
    [
      [0.16, 2.51, 0.67, -0.23],
      [1.76, 2.65, 0.53, -0.14],
      [2.98, 2.24, 0.36, -0.09],
      [3.58, 1.39, 0.23, 0.015],
      [3.91, 0.54, 0.148, 0.13],
    ],
    28,
    0.83,
  )
  hull(
    head,
    black,
    [
      [0.1, 2.26, 0.94, -0.76],
      [1.36, 2.37, 1.05, -0.89],
      [2.18, 2.23, 0.83, -0.93],
      [2.69, 1.61, 0.63, -0.82],
    ],
    28,
  )
  const jaw = joint(head, 'Jaw', 0, -0.82, 0.34)
  hull(
    jaw,
    pearl,
    [
      [-1.21, 1.96, 0.68, -0.08],
      [-0.12, 2.37, 0.86, -0.39],
      [1.17, 2.45, 0.74, -0.45],
      [2.32, 2.07, 0.56, -0.44],
      [2.95, 1.12, 0.34, -0.32],
      [3.19, 0.46, 0.17, -0.21],
    ],
    26,
    0.79,
  )
  hull(
    jaw,
    black,
    [
      [0.29, 2.18, 0.33, 0.15],
      [1.76, 2.24, 0.37, -0.014],
      [2.48, 1.96, 0.23, -0.115],
      [2.91, 1.02, 0.16, -0.11],
    ],
    24,
  )
  for (const s of sides) {
    const upper = s === 1
    const row = upper ? head : jaw
    const count = upper ? 12 : 11
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * (i + (upper ? 1 : 1.5))) / 13
      const x = Math.cos(a) * (upper ? 2.54 : 2.28),
        z = 0.74 + Math.sin(a) * (upper ? 2.79 : 2.34)
      if (upper && (i === 3 || i === 8)) continue
      const length = (upper ? 0.91 : 0.64) * (i % 3 === 0 ? 1 : 0.76)
      const tooth = plate(
        row,
        i % 3 === 0 ? peak : pearl,
        [
          [-0.26, 0.11],
          [0.256, 0.08],
          [0.13, -0.39],
          [0.016, -length],
          [-0.17, -0.41],
        ],
        0.212,
        x,
        upper ? -0.266 : 0.048,
        z,
        1,
        0.022,
      )
      tooth.rotation.y = Math.PI / 2 - a
      if (!upper) tooth.rotation.z = Math.PI
      if (upper) rod(head, glacier, 0.21, [x * 0.87, -0.35, z * 0.84], [x * 0.86, -0.93, z * 0.85], 0.025, 5)
    }
  }
  const fins = sides.map((s, i) => {
    // Split facets catch the blue sky along the edges of the two sabres.
    const fang = joint(head, 'Ice fang', s * 1.476, -0.192, 3.18)
    fang.rotation.y = 0.3 * s
    plate(
      fang,
      glacier,
      [
        [-0.35, 0.08],
        [0.34, 0.12],
        [0.36, -0.59],
        [0.19, -1.23],
        [-0.18, -1.99],
        [-0.25, -0.77],
      ],
      0.358,
      0,
      0,
      0,
      s,
      0.038,
    )
    plate(
      fang,
      peak,
      [
        [-0.34, 0.074],
        [0.017, -0.12],
        [0.049, -0.69],
        [-0.18, -1.95],
        [-0.25, -0.77],
      ],
      0.052,
      0,
      0,
      0.209,
      s,
      0.019,
    )
    rod(fang, ice, 0.054, [s * 0.316, -0.24, 0.197], [s * -0.17, -1.96, 0.21], 0.008, 5)
    for (let k = 0; k < 3; k++) {
      const x = s * (0.55 + 0.58 * k),
        y = 1.6 - 0.174 * k
      const top = 1.68 - 0.28 * k
      plate(
        head,
        glacier,
        [
          [-0.53, -0.42],
          [-0.26, 0.52],
          [0.48, top],
          [0.41, 0.03],
          [0.17, -0.41],
        ],
        0.56,
        x,
        y,
        -0.44,
        s,
        0.035,
      )
      plate(
        head,
        peak,
        [
          [-0.46, -0.31],
          [-0.237, 0.49],
          [0.463, top],
          [0.05, 0.03],
        ],
        0.062,
        x,
        y,
        -0.123,
        s,
        0.015,
      )
    }
    const eye = joint(head, 'Eye', s * 1.72, 0.798, 2.94)
    eye.rotation.y = 0.56 * s
    plate(
      eye,
      deep,
      [
        [-1.01, -0.26],
        [-0.33, 0.31],
        [1.13, 0.77],
        [0.77, -0.32],
        [0.27, -0.6],
        [-0.48, -0.56],
      ],
      0.34,
      0,
      0,
      -0.084,
      s,
      0.084,
    )
    plate(
      eye,
      black,
      [
        [-0.843, -0.26],
        [-0.31, 0.29],
        [0.93, 0.62],
        [0.73, -0.22],
        [0.26, -0.491],
        [-0.42, -0.49],
      ],
      0.25,
      0,
      0,
      0.1,
      s,
    )
    const pupil = joint(eye, 'Glare', 0, -0.019, 0.271)
    plate(
      pupil,
      amber,
      [
        [-0.69, -0.224],
        [0.73, 0.46],
        [0.56, -0.174],
        [0.127, -0.38],
        [-0.34, -0.37],
      ],
      0.101,
      0,
      0,
      0,
      s,
    )
    oval(pupil, black, 0.139, 0.29, 0.097, 0.084 * s, -0.052, 0.07, 12)
    oval(pupil, white, 0.081, 0.094, 0.056, -0.018, 0.061, 0.14, 10)
    const brow = joint(eye, 'Orbital plate', s * 0.69, 0.42, 0.242)
    plate(
      brow,
      cobalt,
      [
        [-1.58, -0.59],
        [-0.74, 0.231],
        [0.33, 0.634],
        [0.62, 0.592],
        [0.27, 0.211],
      ],
      0.26,
      0,
      0,
      0,
      s,
      0.06,
    )
    rod(brow, ice, 0.046, [-1.46 * s, -0.56, 0.16], [0.27 * s, 0.21, 0.16], 0.092)
    oval(head, deep, 0.293, 0.123, 0.123, s * 0.74, 0.36, 3.826, 12).rotation.z = s * 0.36
    for (let j = 0; j < 3; j++) {
      const x = s * (2.51 - 0.053 * j)
      const z = 1.13 - j * 0.564
      rod(root, graphite, 0.132, [x, 0.74, z], [x, -0.32, z - 0.35], 0.189)
      rod(root, ice, 0.051, [x + s * 0.131, 0.72, z], [x + s * 0.129, -0.27, z - 0.35], 0.083)
    }
    const wing = wings[i]
    wing.position.set(s * 2.013, -0.27, -0.21)
    // Each scythe is a tapered stack of frozen cache tiles. Front
    // corners are aligned to the emitter used by Icefall.
    const tip = joint(wing, 'Rake')
    plate(
      wing,
      deep,
      [
        [-0.39, 0.05],
        [1.018, 1],
        [2.68, 0.78],
        [4.99, -0.75],
        [5.49, -1.67],
        [3.21, -1.07],
        [1.16, -1.02],
      ],
      0.81,
      0,
      0,
      -0.42,
      s,
      0.112,
    )
    plate(
      wing,
      cobalt,
      [
        [-0.28, 0.13],
        [1.146, 0.84],
        [2.53, 0.61],
        [4.11, -0.37],
        [3.21, -0.94],
        [1.04, -0.87],
      ],
      0.45,
      0,
      0,
      0.092,
      s,
      0.074,
    )
    plate(
      tip,
      glacier,
      [
        [1.81, 0.61],
        [3.16, 0.47],
        [4.97, -0.62],
        [5.62, -1.79],
        [4.02, -1.11],
        [3.16, -0.54],
      ],
      0.54,
      0,
      0,
      0.27,
      s,
      0.046,
    )
    plate(
      tip,
      peak,
      [
        [3.41, 0.033],
        [4.93, -0.62],
        [5.62, -1.79],
        [4.16, -0.918],
      ],
      0.57,
      0,
      0,
      0.37,
      s,
      0.023,
    )
    for (let k = 0; k < 4; k++) {
      const x = s * (1.17 + 0.601 * k)
      const top = 0.67 - 0.121 * k
      const blade = plate(
        tip,
        glacier,
        [
          [-0.34, 0],
          [0.112, 0.41],
          [0.36, 0.21],
          [0.18, -0.879],
          [0.04, -1.31],
          [-0.34, -0.75],
        ],
        0.292,
        x,
        top,
        0.511,
        s,
      )
      blade.rotation.z = s * 0.43
      block(tip, deep, 0.246, 0.581, 0.114, x + s * 0.109, top - 0.32, 0.681, 0.042).rotation.z = s * 0.43
    }
    const rime = joint(wing, 'Frozen trailing edge', 0, -0.66, 0.313)
    for (let k = 0; k < 5; k++) {
      const x = s * (1.24 + 0.625 * k),
        y = -0.069 * k
      const length = [1.01, 1.52, 1.15, 0.85, 0.58][k]
      plate(
        rime,
        glacier,
        [
          [-0.34, 0.17],
          [0.36, 0.097],
          [0.31, -0.34],
          [0.132, -length],
          [-0.22, -0.41],
        ],
        0.22,
        x,
        y,
        0,
        s,
        0.032,
      )
      plate(
        rime,
        peak,
        [
          [-0.28, 0.12],
          [0.014, 0.021],
          [0.132, -length],
          [-0.21, -0.37],
        ],
        0.038,
        x,
        y,
        0.148,
        s,
        0.018,
      )
    }
    dial(wing, signal, 0.636, 0.416, s * 0.286, -0.091, 0.452, 10)
    dial(wing, graphite, 0.446, 0.223, s * 0.286, -0.091, 0.692, 8)
    dial(wing, ice, 0.225, 0.129, s * 0.286, -0.091, 0.821, 8)
    return { s, eye, pupil, brow, wing, tip, rime, fang }
  })
  return ({
    game,
    time,
    t,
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
    const glide = still ? 0 : Math.sin(time * (2.82 + over * 1.14))
    const roll = still ? 0 : Math.sin(time * (2.82 + over * 1.14) - 1.32)
    const bank = rise(opening, 0.26, 0.81)
    const breach = pulse(opening, 0.31, 0.59, 0.65, 0.95)
    const cycle = t % b.iceInterval
    const draw = Math.max(load, still ? 0 : pulse(cycle, 0, 14, 18, 35))
    const lunge = Math.max(drive, still ? 0 : pulse(cycle, 15, 32, 40, 81))
    const lead = damage ? 1 : -1
    const curl = 1 - bank
    const wear = damage / b.pips
    root.position.set(
      2.37 * aim + 1.23 * glide + 9.83 * curl - lead * 1.01 * draw + lead * 1.31 * lunge - side * 1.94 * hit,
      5.79 +
        0.41 * roll +
        0.69 * draw -
        1.11 * lunge +
        0.79 * shock +
        1.19 * hit -
        1.43 * recoil +
        0.61 * breach -
        2.31 * fall,
      -9.71 - 2.81 * curl - 1.47 * draw + 1.69 * lunge - 3.71 * near - 1.68 * panic - 2.27 * hit,
    )
    root.scale.setScalar(1.56 + 0.119 * over - 0.21 * panic - 0.056 * breach)
    root.rotation.set(
      -0.192 - 0.22 * draw + 0.274 * lunge + 0.164 * roll - 0.28 * hit + 0.42 * recoil + 0.18 * fall,
      0.43 * aim + 0.41 * glide - 1.28 * curl + lead * (0.42 * draw - 0.31 * lunge) - side * 0.4 * hit,
      -0.23 * roll - 0.23 * aim + side * (0.66 * hit - 0.45 * recoil) + Math.PI * fall,
    )
    head.rotation.set(
      -0.17 * draw + 0.08 * lunge - 0.22 * shock + 0.26 * recoil,
      -0.23 * glide + 0.24 * aim - 0.19 * lead * draw,
      0.092 * roll,
    )
    const gape =
      0.222 +
      0.076 * glide +
      0.48 * draw -
      0.16 * lunge +
      0.62 * shock +
      0.37 * hit +
      0.26 * breach +
      0.18 * over -
      0.14 * fall
    jaw.rotation.x = gape
    jaw.position.y = -0.83 - 0.27 * gape
    sail.rotation.z = 0.14 * glide + 0.39 * hit + 0.21 * wear - 1.71 * burst
    sail.position.y = 1.76 - 0.12 * wear + 2.55 * burst
    tail.rotation.set(
      0.21 * roll + 0.46 * lunge + 0.83 * hit,
      0.87 + 0.57 * roll + 0.61 * draw - 0.75 * lunge - 0.49 * hit,
      0.16 * glide,
    )
    fluke.rotation.set(
      0.24 * glide,
      0.92 - 0.39 * glide + 0.31 * roll - 0.49 * lunge,
      -0.26 * roll + 0.46 * draw + 0.9 * burst,
    )
    for (const { s, eye, pupil, brow, wing, tip, rime, fang } of fins) {
      const injured = damage >= (s < 0 ? 1 : b.pips - 1)
      const tear =
        injured && damage === (s < 0 ? 1 : b.pips - 1) && !still ? rise(b.contactAge, 0, 69) : Number(injured)
      const power = lead === s ? 1 : 0.47
      const strike = lunge * power,
        pull = draw * power
      eye.rotation.y = s * 0.56 + 0.14 * aim
      pupil.scale.y = Math.max(
        0.083,
        1 - 0.93 * Math.max(close, hit * (side === s ? 1 : 0.38)) - 0.32 * pull + 0.32 * shock - 0.78 * fall,
      )
      pupil.position.x = 0.12 * aim - 0.21 * glide
      brow.rotation.z = s * (0.25 * pull - 0.46 * shock + 0.17 * hit - 0.35 * recoil)
      wing.rotation.set(
        0.34 * pull - 0.47 * strike + 0.29 * hit,
        s * (0.57 * pull - 0.49 * strike - 0.121 + 0.36 * recoil),
        s * (-0.07 + 0.16 * glide + 0.68 * pull - 0.28 * strike + 0.42 * hit - 0.39 * recoil - 0.41 * fall),
      )
      wing.position.z = -0.42 - 1.08 * pull + 0.45 * strike
      rime.scale.y = 0.74 + 0.26 * pull + 0.28 * over + 0.38 * tear
      fang.scale.y = 0.91 + 0.14 * pull + 0.17 * over + 0.08 * shock
      tip.position.set(s * 4.74 * tear, 3.98 * tear * (1 - tear), 1.53 * tear)
      tip.rotation.z = s * (0.09 * glide + 3.45 * tear)
      tip.scale.setScalar(1 - 0.99 * rise(tear, 0.58, 1))
      tip.visible = tear < 1
    }
  }
}
