import * as T from 'three'
import { contact } from './arena-joints.ts'
import { socketCharge } from './boss.ts'
import {
  type Sculpt,
  type Point,
  joint,
  block,
  ring,
  oval,
  wire,
  rod,
  plate,
  hull,
  dial,
  sides,
  tau,
  pulse,
  rise,
  enamel,
  copper,
  graphite,
  brass,
  black,
  aqua,
  white,
} from './founder-kit.ts'

const claret = 0x9f0e2e,
  red = 0xff3830,
  insulator = 0x07aeba

// Sample the baked soles, once. Doing this while modelling would retain
// every unbatched busbar for the lifetime of the course.
function shoe(node: Parameters<typeof contact>[0]): ReturnType<typeof contact> {
  let clear: ReturnType<typeof contact> | undefined
  return (b, matrix, plant) => {
    clear ??= contact(node)
    clear(b, matrix, plant)
  }
}

// Short Circuit. Six contact shoes, a pair of wing covers and two live
// antennae. The firing pins are part of the spring legs, not floating guns.
export const shortCircuit: Sculpt = ({ root, head, wings }) => {
  hull(root, claret, [
    [-5, 0.18, 0.18, 1.52],
    [-4.7, 1.14, 1.09, 1.36],
    [-3.72, 1.95, 1.81, 1.1],
    [-2.64, 2.24, 2.16, 0.83],
    [-1.42, 2.19, 1.84, 0.49],
    [-0.8, 1.78, 1.56, 0.31],
    [0.32, 1.4, 1.22],
  ])
  // Exposed battery between the wing covers.
  for (let i = 0; i < 5; i++) {
    const band = ring(root, i % 2 ? copper : aqua, 1.84, 0.14, 0, 0.68 + 0.13 * i, -1.69 - i * 0.45)
    band.scale.set(1.13, 1.04, 1.4)
    band.rotation.x = 0.24
  }
  hull(
    head,
    graphite,
    [
      [-1.64, 0.72, 0.74],
      [-1.12, 1.98, 1.62],
      [-0.32, 2.23, 1.82],
      [0.8, 2.17, 1.65],
      [1.32, 1.96, 1.42],
      [1.68, 1.59, 1.04],
    ],
    24,
    0.74,
  )
  hull(
    head,
    black,
    [
      [0.86, 2.02, 1.18],
      [1.42, 2.11, 1.17],
      [1.82, 1.93, 1.08],
      [2.05, 1.57, 0.96],
      [2.17, 0.77, 0.71],
    ],
    24,
    0.78,
  )
  // Armoured hood projects forward to a point between the eyes.
  hull(
    head,
    enamel,
    [
      [-1.24, 1.1, 0.69, 0.78],
      [-0.86, 1.92, 0.98, 0.89],
      [-0.1, 2.35, 0.93, 1.09],
      [0.95, 2.26, 0.79, 1.11],
      [1.64, 1.97, 0.53, 1.16],
      [2.02, 1.49, 0.25, 1.04],
    ],
    24,
    0.74,
  )
  const crest = plate(
    head,
    red,
    [
      [0, 0.17],
      [0.75, 0.79],
      [0.5, 1.21],
      [0, 1.49],
      [-0.5, 1.21],
      [-0.75, 0.79],
    ],
    0.31,
    0,
    0,
    2.12,
  )
  crest.rotation.x = -0.26
  plate(
    head,
    brass,
    [
      [0.17, 1.61],
      [-0.39, 1.02],
      [-0.08, 1.05],
      [-0.19, 0.56],
      [0.43, 1.23],
      [0.08, 1.17],
    ],
    0.055,
    0,
    0,
    2.18,
    1,
    0.018,
  ).rotation.x = -0.04
  const coil = Array.from({ length: 61 }, (_, i): Point => {
    const f = i / 60,
      a = f * 3 * tau
    return [0.728 * Math.sin(a), -1.68 * f, 0.728 * Math.cos(a)]
  })
  const limbs = sides.map((s, i) => {
    const cover = joint(root, 'Elytron', 0, 1.8, -1)
    hull(cover, red, [
      [-3.87, 0.22, 0.21, 0.03, 0.38 * s],
      [-3.53, 0.81, 0.76, 0.14, 0.95 * s],
      [-2.8, 1.15, 1.05, 0.29, 1.18 * s],
      [-1.46, 1.31, 1.32, 0.16, 1.3 * s],
      [-0.44, 1.19, 1.14, -0.12, 1.28 * s],
      [0.08, 0.67, 0.54, -0.48, 1.34 * s],
    ])
    wire(cover, brass, 0.085, [
      [0.26 * s, 0.15, -3.85],
      [0.19 * s, 0.92, -3.1],
      [0.18 * s, 1.08, -1.8],
      [0.22 * s, 0.56, -0.52],
      [0.79 * s, 0.02, 0.15],
    ])
    for (let k = 0; k < 3; k++) {
      const vent = block(
        cover,
        k === 0 ? black : claret,
        1.22,
        0.33,
        0.15,
        1.51 * s,
        1.23,
        -1.78 - 0.46 * k,
        0.071,
      )
      vent.rotation.set(-0.05, 0, -s * 0.28)
    }
    const foil = joint(root, 'Flight foil', s * 1.35, 0.74, -1.36)
    plate(
      foil,
      insulator,
      [
        [0, 0],
        [0.9, 1.42],
        [3.58, 2.53],
        [4.29, 2.4],
        [3.26, 0.74],
        [1.13, -0.41],
      ],
      0.15,
      0,
      0,
      0,
      s,
    )
    for (let k = 0; k < 3; k++)
      rod(foil, aqua, 0.07, [s * 0.41, 0.18, 0.14], [s * (3.92 - 0.31 * k), 2.33 - 0.66 * k, 0.14], 0.032)

    // Each ceramic feeler whips back on the second beat of the hit.
    const feeler = joint(head, 'Feeler', s * 1.21, 1.43, 0.57)
    wire(feeler, copper, 0.116, [
      [0, 0, 0],
      [s * 0.14, 0.64, 0],
      [s * 0.78, 1.6, 0.06],
      [s * 1.59, 1.91, 0.37],
    ])
    for (let k = 0; k < 3; k++) {
      const swivel = oval(
        feeler,
        k === 1 ? aqua : insulator,
        0.31,
        0.16,
        0.31,
        s * 0.08 * k,
        0.18 + k * 0.21,
        0,
        12,
      )
      swivel.rotation.z = -s * 0.39
    }
    oval(feeler, brass, 0.39, 0.39, 0.39, s * 1.59, 1.91, 0.37)
    oval(feeler, aqua, 0.28, 0.28, 0.22, s * 1.62, 1.95, 0.59, 12)

    const eye = joint(head, 'Compound eye', s * 0.93, -0.016, 2.128)
    plate(
      eye,
      white,
      [
        [-0.67, 0.09],
        [0.61, 0.62],
        [0.68, 0.37],
        [0.54, -0.19],
        [0.24, -0.47],
        [-0.18, -0.54],
        [-0.51, -0.39],
      ],
      0.11,
      0,
      0,
      0,
      s,
      0.051,
    )
    const pupil = joint(eye, 'Pupil', 0, -0.116, 0.165)
    oval(pupil, black, 0.23, 0.32, 0.068, 0, 0, 0)
    oval(pupil, aqua, 0.12, 0.17, 0.065, -s * 0.042, 0.03, 0.044, 12)
    oval(pupil, white, 0.072, 0.077, 0.045, -0.104, 0.103, 0.086, 10)
    const brow = joint(head, 'Hood hinge', s * 1.53, 0.91, 1.94)
    plate(
      brow,
      claret,
      [
        [-1.49, -0.65],
        [-1.08, 0.064],
        [0.29, 0.49],
        [0.68, 0.24],
        [0.14, 0.086],
      ],
      0.45,
      0,
      0,
      0.058,
      s,
    )
    plate(
      brow,
      red,
      [
        [-1.43, -0.54],
        [-1.02, 0.089],
        [0.29, 0.54],
        [0.68, 0.24],
        [0.08, 0.13],
      ],
      0.19,
      0,
      0,
      0.215,
      s,
    )
    rod(brow, brass, 0.06, [s * -1.28, -0.48, 0.343], [s * 0.23, 0.26, 0.343], 0.115)

    const tusk = joint(head, 'Mandible', s * 1.48, -0.77, 1.36)
    dial(tusk, copper, 0.415, 0.84, 0, 0, 0.3)
    dial(tusk, insulator, 0.285, 0.18, 0, 0, 0.75)
    dial(tusk, aqua, 0.108, 0.13, 0, 0, 0.87)
    const mandible = [
      [-0.31, -0.06],
      [0.24, -0.17],
      [0.33, -0.74],
      [0.13, -1.19],
      [-0.36, -1.52],
      [-1.23, -1.32],
      [-0.55, -0.84],
      [-0.84, -0.61],
      [-0.38, -0.54],
    ]
    plate(tusk, graphite, mandible, 0.56, 0, 0, 0.23, s, 0.08)
    plate(tusk, copper, mandible, 0.29, 0, 0, 0.47, s)
    plate(
      tusk,
      brass,
      [
        [-0.34, -1.51],
        [-1.2, -1.32],
        [-0.55, -0.86],
        [-0.09, -1.11],
      ],
      0.36,
      0,
      0,
      0.49,
      s,
      0.02,
    )
    for (let k = 0; k < 2; k++) {
      const rail = wire(head, k ? brass : copper, k ? 0.044 : 0.13, [
        [0.74 * s, 1.83, -0.68],
        [0.74 * s, 2.02, 0.07],
        [0.74 * s, 1.85, 1.02],
        [0.84 * s, 1.52, 1.72],
        [0.89 * s, 1.08, 2],
      ])
      if (k) rail.position.y = 0.12
    }

    // Two pairs of folded busbars at the rear. The inner rail carries
    // current down to the little fork at the end of each leg.
    const rear = [0, 1].map((k) => {
      const leg = joint(root, 'Busbar', s * 1.62, -0.51, -1.39 - k * 1.3)
      const reach = 4.46 - 0.49 * k
      const top: Point = [s * (3.09 + 0.18 * k), 0.98 + 0.79 * k, -0.22]
      const toe: Point = [s * reach, -2.36, -0.58]
      rod(leg, copper, 0.38, [0, 0, 0], top, 0.4)
      rod(leg, graphite, 0.261, top, toe, 0.184)
      const reachAxis = new T.Vector3(...toe).sub(new T.Vector3(...top))
      const length = reachAxis.length()
      const winding = Array.from({ length: 65 }, (_, i): Point => {
        const f = i / 64
        const a = f * tau * 4
        const r = 0.52 - 0.113 * f
        return [r * Math.sin(a), -length * f, r * Math.cos(a)]
      })
      const spring = wire(leg, k ? copper : brass, 0.152, winding, 56)
      spring.position.set(...top)
      spring.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), reachAxis.normalize())
      oval(leg, red, 0.56, 0.58, 0.6, ...top, 12)
      dial(leg, graphite, 0.35, 0.29, top[0], top[1], 0.32)
      dial(leg, aqua, 0.2, 0.1, top[0], top[1], 0.48)
      block(leg, graphite, 1.18, 0.34, 1, ...toe, 0.13)
      for (const f of [-1, 0, 1]) block(leg, brass, 0.26, 0.25, 0.68, toe[0] + f * 0.31, -2.44, -0.055, 0.052)
      return { leg, clear: shoe(leg) }
    })

    const fore = wings[i]
    fore.position.set(s * 1.91, 0, 0.11)
    rod(fore, graphite, 0.52, [0, 0, 0], [s * 1.64, 0.18, 0.4], 0.65)
    const shoulder = joint(fore, 'Contact shell', s * 1.58, 0.08, 0.51)
    oval(shoulder, red, 1.05, 1.11, 0.94, 0, 0, 0)
    dial(shoulder, graphite, 0.83, 0.3, 0, 0.09, 0.63)
    dial(shoulder, brass, 0.71, 0.18, 0, 0.09, 0.88)
    dial(shoulder, insulator, 0.53, 0.18, 0, 0.09, 0.95)
    ring(shoulder, aqua, 0.395, 0.079, 0, 0.09, 1.05)
    dial(shoulder, black, 0.24, 0.14, 0, 0.09, 1.06, 6)
    const winding = wire(fore, copper, 0.196, coil, 50)
    winding.position.set(1.61 * s, -0.43, 0.64)
    rod(fore, aqua, 0.296, [s * 1.61, -0.3, 0.64], [s * 1.61, -2.2, 0.64])
    block(fore, graphite, 1.81, 0.91, 1.76, 1.61 * s, -2.29, 0.74, 0.28)
    for (let k = -1; k <= 1; k++) {
      block(fore, brass, 0.41, 0.42, 1.54, s * 1.61 + k * 0.445, -2.5, 1.06, 0.095)
      block(fore, aqua, 0.29, 0.12, 0.12, s * 1.61 + k * 0.445, -2.46, 1.83)
    }
    return { s, fore, clear: shoe(fore), cover, foil, feeler, brow, tusk, eye, pupil, rear, shoulder }
  })
  return ({
    game,
    t,
    time,
    still,
    opening,
    hit,
    recoil,
    shock,
    close,
    aim,
    near,
    side,
    load,
    drive,
    over,
    panic,
    damage,
    fall,
    burst,
  }) => {
    const b = game.boss
    const stretch = pulse(opening, 0.23, 0.55, 0.69, 0.98)
    const spring = still ? 0 : Math.sin(time * (4.4 + 2 * over))
    const wind = Math.max(load, still ? 0 : pulse(t, 1, 20, 30, 41))
    const throwArc = Math.max(drive, still ? 0 : pulse(t, 28, 42, 71, 109))
    const fear = still ? 0 : Math.max(shock, b.chargeTicks / socketCharge)
    const lead = damage > 0 && damage < b.pips - 1 ? 1 : -1
    const beat = still ? 0 : Math.sin(time * 8.7)
    const flap = still ? 0 : Math.sin(time * 22)
    const reveal = rise(opening, 0.18, 0.61)
    const flight = Math.max(stretch, shock, 0.76 * panic, over)
    const bounce = hit * (still ? 0 : Math.sin(b.contactAge * 0.34))
    const reverse = rise(fall, 0, 0.68)
    root.position.set(
      1.94 * aim + lead * (0.74 * wind - 1.4 * throwArc) - side * (2.04 * hit - 1.14 * recoil),
      4.65 +
        0.24 * spring -
        1.26 * wind +
        0.86 * throwArc +
        1.5 * hit -
        1.46 * recoil +
        1.09 * flight +
        1.04 * stretch -
        1.93 * (1 - reveal) -
        1.45 * fall,
      -8.34 -
        1.21 * wind +
        2.08 * throwArc -
        2.27 * hit -
        near * 3.8 -
        panic * 2 -
        4.1 * (1 - reveal) +
        1.55 * stretch,
    )
    root.scale.setScalar(1.56 - 0.18 * panic + 0.079 * over - 0.044 * stretch)
    root.rotation.set(
      -0.05 + 0.12 * wind - 0.18 * throwArc - 0.56 * hit + 0.12 * recoil - 0.18 * reverse,
      0.35 * aim + lead * (0.41 * wind - 0.32 * throwArc) + side * 0.6 * hit,
      0.038 * beat +
        lead * (-0.17 * wind + 0.25 * throwArc) +
        side * (0.29 * hit - 0.24 * recoil + Math.PI * reverse),
    )
    head.position.set(
      0,
      0.1 + 0.083 * spring + 0.32 * throwArc - 0.39 * recoil,
      0.39 + 0.39 * throwArc - 0.42 * hit,
    )
    head.rotation.set(
      -0.24 - 0.16 * wind + 0.29 * throwArc - 0.28 * fear + 0.54 * recoil,
      0.15 * aim - 0.2 * lead * wind,
      side * 0.25 * bounce - 0.091 * spring,
    )
    root.updateMatrix()
    for (const { s, fore, clear, cover, foil, feeler, brow, tusk, eye, pupil, rear, shoulder } of limbs) {
      const effort = s === lead ? 1 : 0.54
      const wince = s === side ? hit : hit * 0.45
      const reach = wind * effort
      const strike = throwArc * effort
      eye.scale.y = Math.max(
        0.052,
        1 - 0.93 * Math.max(close, wince) + 0.29 * fear - 0.24 * wind - 0.83 * fall,
      )
      eye.rotation.y = 0.27 * s
      pupil.position.x = 0.17 * aim - 0.08 * s * wind
      pupil.scale.setScalar(0.94 - 0.38 * fear + 0.22 * recoil)
      brow.rotation.z = s * (-0.54 * fear + 0.2 * wind + 0.34 * wince - 0.23 * recoil - 0.32 * fall)
      tusk.rotation.z =
        s * (-0.04 + 0.21 * spring + 0.52 * wind - 0.42 * throwArc + 0.85 * fear + 0.58 * hit + 0.91 * fall)
      tusk.rotation.y = s * (0.11 - 0.22 * wind + 0.39 * throwArc)
      feeler.rotation.z = s * (0.14 * spring - 0.64 * recoil + 0.29 * fear + 0.59 * bounce - 1.54 * fall)
      feeler.rotation.x = 0.09 * beat - 0.61 * hit - 0.19 * wind + 0.42 * throwArc
      cover.rotation.set(
        0.16 + 0.51 * flight,
        -s * (0.035 + 0.14 * wind + 0.83 * flight + 1.02 * fall),
        s * (0.08 * spring + 0.54 * flight),
      )
      cover.position.set(s * (0.19 + 4.4 * burst), 1.81 + 1.54 * burst, -1.18)
      const deployed = Math.max(flight, 0.41 * wind, 0.92 * fall)
      foil.visible = deployed > 0.01
      foil.scale.setScalar(deployed)
      foil.rotation.set(-0.57 * flight, 0.27 * s * flap, s * (0.42 * flap - 0.22 * wince))
      // Tuck the two contact shoes, snap them out to the sides, then
      // raise the plugs clear of the charging socket.
      const recoilSpring = still ? 0 : pulse(t, 63, 90, 119, 168)
      const salute = Math.max(fear, recoilSpring * (s === lead ? 0.59 : 1))
      fore.rotation.set(
        -0.23 * reach + 0.19 * strike - 0.44 * hit,
        s * (-0.19 * reach - 0.29 * strike),
        s *
          (0.08 +
            0.07 * beat +
            1.63 * reach +
            0.49 * strike +
            1.32 * salute +
            0.53 * hit +
            0.27 * bounce +
            0.93 * fall +
            0.31 * fall * flap),
      )
      fore.position.set(
        s * (1.95 + 0.31 * reach + 0.29 * strike),
        -0.08 + 0.23 * spring + 1.28 * reach + 0.74 * strike + 0.83 * salute + 0.67 * wince,
        0.25 - 0.68 * reach + 1.93 * strike,
      )
      const force = Math.max(reach, strike, salute)
      fore.scale.set(
        1 + 0.22 * force,
        1 - 0.16 * wind + 0.39 * strike + 0.22 * salute + 0.11 * bounce - 0.18 * (1 - reveal),
        1 + 0.17 * force,
      )
      const spent = damage >= (s < 0 ? 1 : b.pips - 1)
      const tear = spent ? (damage === (s < 0 ? 1 : b.pips - 1) && !still ? rise(b.contactAge, 0, 62) : 1) : 0
      shoulder.position.set(s * (1.58 + 4.8 * tear), 0.08 + 3 * tear * (1 - tear), 0.51 + 0.7 * tear)
      shoulder.rotation.z = s * (2.4 * tear + 0.24 * reach)
      shoulder.scale.setScalar((0.88 + 0.05 * wind) * (1 - 0.99 * rise(tear, 0.58, 1)))
      shoulder.visible = tear < 1
      if (!fall) clear(b, root.matrix)
      for (const [k, { leg, clear }] of rear.entries()) {
        const gait = beat * (k ? 1 : -1) * s
        leg.position.y = -0.51 + 0.34 * gait
        leg.rotation.set(
          0.32 * gait + 0.77 * hit + 0.64 * fall,
          -s * (0.26 + 0.26 * gait),
          s * (0.19 * spring + 0.18 * gait + 0.38 * flight + 0.58 * fall + 0.42 * fall * flap),
        )
        if (!fall) clear(b, root.matrix, 0.72)
      }
    }
  }
}
