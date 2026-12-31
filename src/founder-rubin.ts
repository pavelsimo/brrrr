import * as T from 'three'
import {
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
  sides,
  tau,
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

const raspberry = 0xcb124f,
  lacquer = 0xfe245f,
  navy = 0x1b2453
const pink = light(0xff1369),
  sky = light(0x44edff),
  violet = glass(0x561495),
  flash = light(0xffaa26)

// Helix. A midnight taxi with two split flyovers for pincers. The traffic
// camera balances on the tip of a three-axis scorpion tail.
export const helix: Sculpt = ({ root, head, wings }) => {
  const carriage = joint(root, 'Interchange')
  hull(
    carriage,
    navy,
    [
      [-3.13, 0.53, 0.42],
      [-2.81, 1.54, 0.87],
      [-1.54, 2.24, 1.1],
      [0.09, 2.29, 1.24],
      [1.93, 2.01, 0.92],
      [2.65, 0.91, 0.61],
    ],
    22,
    0.61,
  )
  hull(
    carriage,
    raspberry,
    [
      [-2.17, 1.38, 0.67, 0.26],
      [-0.62, 2.32, 0.93, 0.42],
      [0.43, 2.31, 0.84, 0.38],
      [1.71, 2.09, 0.61, 0.16],
      [2.76, 0.66, 0.29, -0.06],
    ],
    24,
    0.58,
  )
  hull(
    head,
    black,
    [
      [-0.56, 1.41, 0.84, 0.51],
      [0.64, 1.74, 0.87, 0.53],
      [1.47, 1.89, 0.71, 0.24],
      [2.16, 1.87, 0.52, 0.06],
      [2.5, 1.18, 0.44, -0.15],
    ],
    24,
    0.63,
  )
  // Three cab lights reflected in the dark glass of the bonnet.
  block(head, navy, 2.63, 0.526, 1.13, 0, 1.29, 0.304, 0.235)
  for (let i = 0; i < 7; i++)
    block(head, i % 2 ? black : flash, 0.295, 0.25, 0.482, 0.321 * (i - 3), 1.45, 0.755, 0.062)
  for (let k = 0; k < 4; k++) {
    block(
      head,
      k % 2 ? steel : black,
      1.87 - 0.22 * k,
      0.081,
      0.217,
      0,
      -0.69 + 0.122 * k,
      2.46 + 0.049 * k,
      0.04,
    )
  }
  // The hood-mounted hydraulic snubber follows the camera through each
  // sweep. Its sleeves stay visible when the tail folds behind the cabin.
  const brace = joint(root, 'Lens support', 0, 1.17, 0)
  rod(brace, navy, 0.56, [0, 0, 0], [0, 1, 0], 0.43)
  for (let j = 0; j < 3; j++) {
    const y = j / 3
    rod(brace, lacquer, 0.69, [0, y, 0], [0, y + 0.23, 0], 0.59, 12)
    rod(brace, sky, 0.61, [0, y + 0.19, 0], [0, y + 0.23, 0], 0.61, 12)
  }
  const mast = joint(carriage, 'Sting', 0.49, 0.17, -1.89)
  const chain = [mast]
  const span = [1.93, 1.89, 1.67]
  for (let j = 0; j < span.length; j++) {
    const link = chain[j],
      len = span[j]
    rod(link, steel, 0.48, [0, 0, 0], [0, len, 0], 0.37)
    block(link, navy, 1.25, len * 0.69, 1.26, 0, len * 0.51, 0, 0.29)
    for (let k = 0; k < 3; k++) {
      const y = len * (0.31 + 0.21 * k)
      block(link, k === 1 ? raspberry : lacquer, 1.43, 0.347, 1.36, 0, y, 0, 0.109)
      block(link, k === 1 ? sky : navy, 0.53, 0.145, 0.12, 0, y, 0.679)
    }
    dial(link, navy, 0.667, 1.39, 0, 0, 0, 12)
    dial(link, silver, 0.482, 0.164, 0, 0, 0.751, 10)
    dial(link, black, 0.367, 0.117, 0, 0, 0.871, 10)
    ring(link, pink, 0.291, 0.051, 0, 0, 0.962, 16)
    chain.push(joint(link, j === 2 ? 'Traffic eye' : 'Vertebra', 0, len, 0))
  }
  const lens = chain[3]
  block(lens, navy, 3.54, 2.79, 2.76, 0, 0, 0.12, 0.64)
  block(lens, raspberry, 3.64, 2.96, 1.46, 0, 0.02, 0.84, 0.515)
  dial(lens, black, 1.604, 1.11, 0, 0, 1.11, 24)
  ring(lens, silver, 1.481, 0.146, 0, 0, 1.64)
  // The split beacon rocks on a yoke above the speed camera.
  const beacon = joint(lens, 'Patrol beacon', 0, 1.405, 0.473)
  block(beacon, graphite, 1.24, 0.71, 0.91, 0, 0.28, 0, 0.18)
  block(beacon, navy, 2.86, 0.269, 1.1, 0, 0.61, 0, 0.116)
  for (const s of sides) {
    block(beacon, s < 0 ? raspberry : 0x126dc9, 1.19, 0.719, 1.023, 0.682 * s, 1, 0, 0.19)
    block(beacon, s < 0 ? pink : sky, 1.176, 0.263, 1.059, 0.682 * s, 1.03, 0, 0.097)
  }
  const focus = joint(lens, 'Zoom', 0, 0, 1.37)
  dial(focus, navy, 1.377, 1.024, 0, 0, 0.41, 28)
  ring(focus, pink, 1.267, 0.101, 0, 0, 0.934)
  dial(focus, graphite, 1.171, 0.187, 0, 0, 1, 24)
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    block(
      focus,
      i % 4 === 0 ? sky : silver,
      0.091,
      0.192,
      0.089,
      1.087 * Math.sin(a),
      1.087 * Math.cos(a),
      1.109,
    ).rotation.z = -a
  }
  dial(focus, black, 0.972, 0.17, 0, 0, 1.097, 24)
  const iris = joint(focus, 'Iris', 0, 0, 1.178)
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7
    plate(
      iris,
      i % 2 ? raspberry : lacquer,
      [
        [0.27, 0.41],
        [-0.16, 0.52],
        [-0.48, 0.8],
        [0.12, 0.93],
        [0.44, 0.68],
      ],
      0.055,
      0,
      0,
      0,
      1,
      0.014,
    ).rotation.z = -a
  }
  ring(iris, light(0xff529e), 0.787, 0.102, 0, 0, 0.097)
  oval(iris, violet, 0.69, 0.69, 0.24, 0, 0, 0.128, 22)
  const stabilizer = joint(iris, 'Gimbal')
  const pupil = joint(stabilizer, 'Reticle', 0, 0, 0.35)
  ring(pupil, sky, 0.472, 0.067, 0, 0, 0)
  oval(pupil, black, 0.422, 0.422, 0.147, 0, 0, 0.032)
  oval(pupil, white, 0.157, 0.163, 0.057, -0.171, 0.187, 0.17, 12)
  oval(pupil, sky, 0.078, 0.078, 0.051, 0.19, -0.157, 0.16, 10)
  const shutter = joint(focus, 'Flash', 0, 0, 1.364)
  ring(shutter, flash, 1.024, 0.077, 0, 0, 0)
  for (let i = 0; i < 4; i++) {
    const a = (tau * (i + 0.5)) / 4
    block(shutter, white, 0.34, 0.196, 0.14, 1.045 * Math.sin(a), 1.045 * Math.cos(a), 0.056).rotation.z = -a
  }
  for (const s of sides) {
    const visor = plate(
      lens,
      navy,
      [
        [0, 0.96],
        [0.82, 1.56],
        [2.34, 2.06],
        [1.92, 1.22],
        [0.36, 0.71],
      ],
      0.823,
      0,
      0,
      1.53,
      s,
      0.058,
    )
    visor.rotation.y = 0.12 * s
    plate(
      lens,
      lacquer,
      [
        [0, 0.96],
        [0.82, 1.56],
        [2.34, 2.06],
        [1.92, 1.22],
        [0.36, 0.71],
      ],
      0.181,
      0,
      0,
      1.914,
      s,
      0.045,
    ).rotation.y = 0.12 * s
    rod(lens, pink, 0.078, [s * 0.21, 0.95, 2.058], [s * 2.18, 1.93, 1.792], 0.039)
    block(lens, steel, 0.531, 1.613, 1.21, s * 1.7, -0.14, 0.093, 0.149)
    for (let i = 0; i < 3; i++) block(lens, sky, 0.42, 0.13, 0.1, s * 1.74, 0.26 - i * 0.337, 0.732)
  }

  const claws = sides.map((s, i) => {
    const lamps = joint(head, 'Daylights', s * 0.958, 0.092, 2.43)
    lamps.rotation.y = s * 0.255
    plate(
      lamps,
      pink,
      [
        [-0.81, -0.24],
        [0.14, 0.312],
        [0.891, 0.46],
        [0.54, -0.057],
        [-0.61, -0.43],
      ],
      0.135,
      0,
      0,
      0,
      s,
    )
    plate(
      lamps,
      white,
      [
        [-0.57, -0.212],
        [0.42, 0.235],
        [0.141, -0.043],
        [-0.426, -0.265],
      ],
      0.081,
      0,
      0,
      0.135,
      s,
      0.023,
    )
    plate(
      head,
      navy,
      [
        [0.049, -0.688],
        [1.14, -0.348],
        [2.21, 0.167],
        [1.74, -0.746],
        [0.37, -1.014],
      ],
      0.675,
      0,
      0,
      1.927,
      s,
    ).rotation.y = s * 0.19
    rod(head, sky, 0.078, [s * 0.17, -0.74, 2.33], [s * 2.084, -0.12, 1.962], 0.034)
    plate(
      head,
      lacquer,
      [
        [0.27, 0.144],
        [1.82, 0.972],
        [2.51, 0.931],
        [2.097, 0.497],
      ],
      0.43,
      0,
      0.038,
      2.274,
      s,
    ).rotation.y = s * 0.123
    // A long shallow spoiler joins the two runner banks behind the cab.
    rod(carriage, steel, 0.166, [s * 1.52, 0.47, -2.14], [s * 2.15, 1.44, -2.27])
    block(carriage, navy, 3.11, 0.29, 0.91, s * 1.544, 1.48, -2.34, 0.116)
    block(carriage, lacquer, 3.13, 0.14, 0.95, s * 1.548, 1.62, -2.34, 0.062)
    block(carriage, raspberry, 0.238, 1.043, 1.27, s * 3.13, 1.46, -2.34, 0.107).rotation.x = 0.32
    const tracks = [0, 1, 2].map((j) => {
      const leg = joint(carriage, 'Runner', s * 1.62, -0.52, 0.41 - j * 1.34)
      const reach = 1.37 + 0.66 * j
      rod(leg, steel, 0.239, [0, 0, 0], [s * reach, 0.59, -0.57], 0.329)
      rod(leg, raspberry, 0.38, [s * reach, 0.59, -0.57], [s * (reach + 0.41), -1.11, -0.33], 0.14)
      rod(leg, pink, 0.09, [s * reach, 0.49, -0.246], [s * (reach + 0.41), -1.04, -0.15], 0.045)
      dial(leg, navy, 0.461, 0.514, s * reach, 0.51, -0.47, 8)
      dial(leg, silver, 0.311, 0.147, s * reach, 0.51, -0.169, 8)
      block(leg, black, 1.171, 0.534, 1.19, s * (reach + 0.41), -1.157, -0.29, 0.113)
      block(leg, sky, 0.91, 0.104, 0.941, s * (reach + 0.41), -1.394, -0.19, 0.042)
      return { leg, j }
    })
    const claw = wings[i]
    claw.position.set(s * 4.06, 0.02, 0.56)
    // The opposing jaws wrap the actual hoop during windup. A narrow
    // opening in the end lets the illuminated ring peel cleanly away.
    const jaws = sides.map((u) => {
      const jaw = joint(claw, 'Flyover', s * 1.12, 0.39 * u, -0.24)
      const shape = [
        [0.26, -0.32],
        [0.874, 0.54],
        [0.32, 1.41],
        [-0.84, 1.956],
        [-1.964, 1.694],
        [-2.63, 0.66],
        [-1.34, 0.84],
        [-0.59, 0.67],
        [-0.33, 0.16],
        [-0.48, -0.17],
      ]
      const coords = shape.map(([x, y]) => [x, y * u])
      plate(jaw, navy, coords, 0.69, 0, 0, 0, s, 0.087)
      plate(jaw, u > 0 ? lacquer : raspberry, coords, 0.29, 0, 0, 0.277, s, 0.064)
      wire(jaw, u > 0 ? pink : sky, 0.124, [
        [s * 0.21, u * 0.05, 0.44],
        [-0.063 * s, u * 0.721, 0.451],
        [-0.89 * s, u * 1.264, 0.47],
        [-1.72 * s, u * 1.2, 0.47],
        [-2.38 * s, u * 0.78, 0.47],
      ])
      for (let j = 0; j < 3; j++)
        block(
          jaw,
          silver,
          0.174,
          0.391,
          0.127,
          -s * (0.24 + j * 0.271),
          u * (1.025 + 0.118 * j),
          0.44,
          0.027,
        ).rotation.z = s * u * 0.72
      return { jaw, u }
    })
    dial(claw, graphite, 0.734, 0.9, s * 1.24, 0, 0, 12)
    dial(claw, silver, 0.537, 0.39, s * 1.24, 0, 0.361, 12)
    dial(claw, black, 0.423, 0.216, s * 1.24, 0, 0.569, 12)
    dial(claw, pink, 0.261, 0.137, s * 1.24, 0, 0.692, 8)
    const strut = joint(root, 'Axle', s * 1.61, -0.44, -0.15)
    rod(strut, steel, 0.38, [0, 0, 0], [1, 0, 0], 0.31)
    rod(strut, lacquer, 0.432, [0.18, 0, 0], [0.58, 0, 0], 0.398)
    return { s, claw, lamps, tracks, jaws, strut }
  })
  const pin = new T.Vector3(),
    axis = new T.Vector3(1, 0, 0),
    up = new T.Vector3(0, 1, 0)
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
    const lane = b.hoop.x
    const lead = lane < 0 ? -1 : 1
    const high = b.hoop.high
    const track = still ? 0 : Math.sin(time * 3.1)
    const step = still ? 0 : Math.sin(time * 13)
    const unfurl = rise(opening, 0.21, 0.69)
    const wind = Math.max(load, still ? 0 : pulse(t, 1, 48, 57, 79))
    const whip = Math.max(drive, still ? 0 : pulse(t, 58, 83, 106, 165))
    const exposed = still ? 0 : pulse(t, 43, 56, 59, 68)
    const brake = pulse(opening, 0.42, 0.67, 0.71, 0.96)
    const hitch = lead * (0.34 * wind - 0.46 * whip)
    const scan = aim * (1 - wind) + lane * 0.157 * wind
    root.position.set(
      1.43 * aim + lead * (1.54 * wind - 1.13 * whip) - 1.96 * side * hit - 5.67 * (1 - unfurl),
      2.73 +
        0.085 * step -
        0.29 * wind +
        0.25 * whip +
        0.86 * hit -
        0.45 * recoil +
        0.51 * panic +
        0.06 * over +
        1.27 * fall,
      -8.97 -
        1.53 * wind +
        1.18 * whip -
        2.56 * near -
        1.8 * panic -
        2.21 * hit -
        4.91 * (1 - unfurl) +
        1.55 * brake,
    )
    root.rotation.set(
      -0.073 + 0.124 * whip - 0.25 * hit,
      0.24 * aim + hitch + 0.81 * (1 - unfurl),
      0.039 * step - 0.124 * hitch + 0.24 * hit * side,
    )
    root.scale.setScalar(1.47 - 0.162 * panic + 0.061 * over)
    carriage.rotation.z = -0.37 * hitch
    carriage.rotation.y = 0.17 * track + 0.42 * whip + 0.71 * side * hit + 0.59 * fall
    head.rotation.set(
      -0.18 - 0.17 * wind + 0.14 * whip + 0.13 * recoil,
      0.25 * aim - 0.37 * hitch,
      -0.09 * track - 0.51 * hitch + 0.44 * fall,
    )
    head.position.y = 0.09 * track + 0.26 * hit
    const a =
      -1.24 + 0.14 * track + 0.61 * unfurl - 0.26 * wind + 0.24 * whip - 0.91 * side * hit + 0.41 * fall
    const c =
      -0.24 - 0.34 * track + 0.41 * unfurl + 0.81 * wind - 0.54 * whip + 0.42 * side * hit - 1.04 * fall
    const d = -0.52 + 0.11 * track + 2.06 * unfurl - 0.59 * whip - 0.12 * wind + 0.39 * recoil - 0.91 * fall
    mast.rotation.z = a
    chain[1].rotation.z = c - a
    chain[2].rotation.z = d - c
    lens.rotation.set(
      -0.19 - 0.17 * wind + 0.26 * whip + 0.42 * recoil,
      0.49 * aim + 0.12 * scan - root.rotation.y - carriage.rotation.y + 0.41 * fall,
      -d + 0.11 * track - 0.36 * hitch + 0.52 * recoil + tau * burst,
      'ZXY',
    )
    lens.position.y = span[2] + 2.97 * burst
    lens.scale.setScalar(1 + 0.12 * brake + 0.21 * shock + 0.13 * over + 0.14 * fall)
    pin.set(0, -0.77, 0.45)
    for (let j = chain.length - 1; j >= 0; j--) {
      chain[j].updateMatrix()
      pin.applyMatrix4(chain[j].matrix)
    }
    carriage.updateMatrix()
    pin.applyMatrix4(carriage.matrix).sub(brace.position)
    brace.scale.y = pin.length()
    brace.quaternion.setFromUnitVectors(up, pin.normalize())
    brace.visible = burst < 0.18
    beacon.rotation.y = 0.52 * track + 1.16 * hitch + tau * burst
    beacon.position.y = 1.405 + 0.29 * wind + 2.91 * burst
    focus.position.z = 1.22 + 0.46 * wind - 0.43 * whip + 0.15 * track + 0.41 * shock
    focus.rotation.z = time * 0.74 + 1.56 * wind - 1.36 * whip
    iris.rotation.z = -time * 1.21 - 1.96 * wind + 0.81 * whip + Math.PI * fall
    stabilizer.rotation.z = -focus.rotation.z - iris.rotation.z
    pupil.position.x = 0.257 * aim - 0.052 * track
    pupil.position.y = T.MathUtils.clamp((game.p.y - b.center.y) * 0.046 - 0.125, -0.18, 0.16)
    iris.scale.setScalar(
      Math.max(0.06, 1 - 0.24 * wind + 0.07 * whip - 0.79 * close + 0.22 * shock - 0.81 * hit - 0.56 * burst),
    )
    const blink = Math.max(exposed, brake, still ? 0 : pulse(b.collapse, 0.21, 0.27, 0.31, 0.42))
    shutter.visible = blink > 0.012
    shutter.scale.setScalar(0.91 + 0.14 * blink)
    for (const { s, claw, lamps, tracks, jaws, strut } of claws) {
      lamps.scale.y = Math.max(
        0.052,
        1 - 0.91 * Math.max(close, hit * (side === s ? 1 : 0.33)) - 0.19 * wind - 0.79 * fall,
      )
      const effort = lead === s ? 1 : 0.43
      const draw = effort * wind
      const cast = effort * whip
      const limp = damage >= (s > 0 ? 1 : b.pips - 1) ? 1 : 0
      claw.position.set(
        s * (4.21 + 0.45 * draw + 1.96 * cast + 1.18 * hit + 3.33 * burst),
        0.34 +
          0.24 * s * track +
          (high ? 1.98 : 0.42) * draw +
          2.29 * cast +
          0.43 * hit -
          0.51 * limp +
          0.74 * panic,
        0.87 - 0.81 * draw + 2.53 * cast - 0.91 * hit,
      )
      claw.rotation.set(
        -0.19 - 0.17 * draw + 0.39 * cast + 0.46 * hit,
        s * (-0.27 * draw + 0.21 * cast),
        s * (0.21 * track + 1.21 * draw - 0.93 * cast - 0.63 * limp + 0.81 * hit + Math.PI * fall),
      )
      claw.scale.setScalar(1.046 + 0.164 * draw + 0.123 * cast + 0.164 * over - 0.092 * limp)
      claw.updateMatrix()
      pin
        .set(s * 1.24, 0, -0.31)
        .applyMatrix4(claw.matrix)
        .sub(strut.position)
      strut.scale.x = pin.length()
      strut.quaternion.setFromUnitVectors(axis, pin.normalize())
      for (const { jaw, u } of jaws)
        jaw.rotation.z = -s * u * (0.11 + 0.11 * track + 0.78 * cast - 0.41 * draw + 0.73 * hit + 0.42 * limp)
      for (const { leg, j } of tracks) {
        const walk = (j % 2 ? 1 : -1) * s * step
        leg.rotation.set(
          0.36 * walk + 0.26 * hit,
          s * (0.42 + 0.16 * walk),
          s * (0.17 * walk + 0.29 * whip + 0.47 * hit + 0.64 * fall),
        )
        leg.position.y = -0.52 + 0.16 * walk
      }
    }
  }
}
