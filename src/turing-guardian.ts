import * as T from 'three'
import type { Game } from './sim.ts'
import {
  type Performance,
  joint,
  bulb,
  gem,
  panel,
  path,
  paint,
  glass,
  lamp,
  ink,
  gilt,
  white,
  sides,
  pi,
  sin,
  rise,
  pulse,
  type Rig,
} from './headliner-art.ts'

// Race Condition. Two actors sharing one mask. One side wears the laughing
// face, the other a tear. Each wing is a folded fan with a closed eye.
export function race({ core, head, banks }: Rig): Performance {
  const plum = paint(0x592558),
    pink = paint(0xee2858),
    blue = paint(0x3371e7)
  const rose = lamp(0xff3d81),
    sky = lamp(0x76b8ff)
  const pearl = glass(0xffd9d4)
  const outline = [
    [0, -1.62],
    [1.49, -0.56],
    [1.92, 0.93],
    [1.05, 1.42],
    [0, 1.05],
  ]
  for (const [i, wing] of banks.entries()) {
    const s = i ? 1 : -1
    const paper = i ? blue : pink,
      light = i ? sky : rose
    const cheek = joint(head, 0, 0, 0.4, 'cheek' + i)
    panel(cheek, gilt, s, outline, 0.02, 0.67, 0.072)
    panel(cheek, i ? ink : pearl, s, outline, 0.69, 0.32, 0.034).scale.set(0.93, 0.93, 1)
    // An angled eyebrow and two opposite expressions in theatrical makeup.
    const gaze = joint(cheek, s * 0.83, 0.23, 1.09, 'gaze' + i)
    if (i) {
      panel(
        gaze,
        white,
        s,
        [
          [-0.6, 0.02],
          [0.64, 0.52],
          [0.35, -0.18],
          [0.04, -0.35],
          [-0.43, -0.22],
        ],
        0.01,
        0.087,
        0.033,
      )
      gem(gaze, plum, 0, 0.02, 0.17, 0.13, 0.27, 0.11)
      gem(cheek, light, 1.07, -0.44, 1.18, 0.19, 0.319, 0.14, -0.22)
    } else {
      path(
        gaze,
        ink,
        [
          [-0.57, -0.19, 0],
          [-0.31, 0.11, 0],
          [-0.04, 0.24, 0],
          [0.27, 0.14, 0],
          [0.51, -0.14, 0],
        ],
        0.122,
      )
      bulb(cheek, paper, -1.08, -0.28, 1.15, 0.28, 0.16, 0.054)
    }
    panel(
      cheek,
      paper,
      s,
      [
        [0.13, 0.53],
        [1.46, 0.92],
        [1.37, 1.12],
        [0.47, 0.96],
      ],
      1.08,
      0.12,
      0.021,
    )
    panel(
      cheek,
      i ? white : ink,
      s,
      [
        [0, -0.8],
        [0.54, i ? -0.9 : -0.54],
        [0.23, -1.02],
        [0, -1.08],
      ],
      1.09,
      0.055,
      0.017,
    )
    // Fox ears and antennae are creased out of the same sheet.
    const ear = joint(cheek, s * 1.14, 0.91, 0.11, 'ear' + i)
    panel(
      ear,
      paper,
      s,
      [
        [-0.54, -0.22],
        [0.72, -0.34],
        [1.13, 1.78],
        [0.12, 0.91],
      ],
      0.01,
      0.35,
      0.052,
    )
    panel(
      ear,
      light,
      s,
      [
        [0.13, 0.12],
        [0.53, 0.1],
        [0.89, 1.32],
      ],
      0.38,
      0.05,
      0.019,
    )
    path(
      ear,
      gilt,
      [
        [-s * 0.81, 0.04, 0.32],
        [-s * 0.67, 1.08, 0.42],
        [0.12 * s, 1.76, 0.49],
        [0.55 * s, 1.83, 0.5],
      ],
      0.073,
      0.04,
    )
    gem(ear, light, 0.57 * s, 1.82, 0.5, 0.21, 0.33, 0.23, s * 0.46)
    wing.position.set(s * 1.13, 0, -0.39)
    // Stagger the folds in Z. Each paired triangle has a different plane,
    // so the light travels down the wing as the moth banks.
    const folds = [
      [0.18, 0.03],
      [0.82, 1.41],
      [2.16, 2.54],
      [3.86, 2.94],
      [3.51, 1.06],
      [3.09, 0.31],
      [2.37, -0.21],
      [3.31, -0.7],
      [3.02, -1.77],
      [2.14, -2.62],
      [1.27, -1.31],
    ]
    panel(wing, plum, s, folds, -0.28, 0.25, 0.079)
    for (let k = 1; k < folds.length - 1; k++) {
      const a = folds[k],
        b = folds[k + 1]
      const tint = [gilt, pearl, paper, light, paper, pearl, light, paper, pearl, paper][k]
      panel(
        wing,
        tint,
        s,
        [
          [0.32, 0],
          [a[0] * 0.97, a[1] * 0.96],
          [b[0] * 0.97, b[1] * 0.96],
        ],
        0.05,
        0.072,
        0.018,
      ).rotation.y = (k % 2 ? -0.023 : 0.033) * s
    }
    const spot = joint(wing, s * 2.39, 1.22, 0.25, 'spot' + i)
    gem(spot, gilt, 0, 0, 0, 1.16, 0.94, 0.18, s * 0.61)
    gem(spot, ink, 0, 0, 0.19, 0.96, 0.73, 0.11, s * 0.61)
    gem(spot, i ? rose : sky, 0, 0, 0.3, 0.28, 0.56, 0.11, s * 0.16)
    gem(spot, white, -0.066, 0.15, 0.41, 0.09, 0.21, 0.08)
    const tail = joint(wing, 1.61 * s, -1.28, -0.06, 'tail' + i)
    panel(
      tail,
      paper,
      s,
      [
        [0.07, 0.42],
        [0.68, 0.22],
        [1.18, -0.71],
        [0.31, -1.88],
        [0.63, -0.69],
      ],
      0,
      0.14,
    )
    panel(
      tail,
      white,
      s,
      [
        [0.57, -0.82],
        [0.96, -0.72],
        [0.34, -1.65],
      ],
      0.17,
      0.071,
      0.01,
    )
    panel(
      head,
      paper,
      s,
      [
        [0, -1.07],
        [1.12, -1.16],
        [1.39, -2.21],
        [0.13, -1.81],
      ],
      0.32,
      0.42,
    )
  }
  gem(head, gilt, 0, 1.05, 1.37, 0.37, 0.69, 0.26)
  gem(head, rose, 0, 1.08, 1.64, 0.23, 0.47, 0.12)
  gem(head, gilt, 0, -1.57, 1.25, 0.45, 0.48, 0.27)
  gem(head, sky, 0, -1.63, 1.5, 0.23, 0.31, 0.16)
  const fold = foldMoth(core)
  return (g, t, still) => {
    const b = g.boss
    if (!b.defeated || b.contactAge < 0) return
    const u = still ? 0 : b.collapse
    const lift = rise(u, 0, 0.31),
      tear = rise(u, 0.17, 0.58)
    core.position.set(b.impact.x * (1 - lift), 3.38 + 1.26 * lift - 0.76 * tear, -b.impact.z - 7.5 * lift)
    core.scale.setScalar(0.54 + 0.51 * lift)
    core.rotation.set(-0.37 + 0.24 * tear, 0, 0.38 * sin(lift * pi) - 0.18 * tear)
    banks.forEach((wing, i) => {
      const s = i ? 1 : -1
      wing.rotation.set(0.5 * tear, s * (0.42 * sin(t * 16) + 1.4 * tear), s * (0.78 * lift - 1.72 * tear))
      wing.position.x = s * (1.13 + tear * 3.1)
    })
    fold(b, t, still, 0, 0, 0, 0, tear)
  }
}

// Clones share their immutable mesh buffers but never each other's poses.
// Animate all three masks identically until the real target has been hit.
export function foldMoth(body: T.Object3D) {
  const face = body.getObjectByName('turingHead')!
  const halves = sides.map((s, i) => ({
    s,
    cheek: body.getObjectByName('cheek' + i)!,
    eye: body.getObjectByName('gaze' + i)!,
    ear: body.getObjectByName('ear' + i)!,
    tail: body.getObjectByName('tail' + i)!,
    spot: body.getObjectByName('spot' + i)!,
    wing: body.getObjectByName('turing' + (s < 0 ? 'Left' : 'Right'))!,
  }))
  return (
    b: Game['boss'],
    time: number,
    still: boolean,
    index: number,
    air: number,
    shock: number,
    retreat: number,
    tear = 0,
  ) => {
    const t = still ? 0 : time
    const unfurl = still || !b.charging ? 1 : rise(b.introAge, 24, 84)
    const wake = 1 - unfurl
    const last = b.act === 3 ? 1 : 0
    const blink = still ? 0 : pulse(b.age % 231, 112, 118, 121, 131)
    const taunt = still ? 0 : sin(t * 5 + index * 2)
    if (b.charging && !still) {
      body.position.x *= unfurl
      body.position.y += 1.03 * (1 - rise(b.introAge, 80, 120)) + 1.37 * wake
      body.position.z -= 3 * wake
      body.rotation.z += (index - 1) * wake * 2.9
      // The centre mask approaches alone, pulling away as the two
      // impostors fan out. Settle before the first interactive frame.
      const close = 1 - rise(b.introAge, 52, 105)
      body.position.z += index === 1 ? 2.55 * close : 0
      body.scale.multiplyScalar(index === 1 ? 1 + 0.85 * wake + 0.72 * close : unfurl)
    }
    face.scale.setScalar(1.19 - 0.11 * tear)
    for (const { s, cheek, eye, ear, tail, spot, wing } of halves) {
      cheek.position.x = s * (0.39 * air + 0.61 * shock + 1.73 * tear)
      cheek.rotation.set(
        0.1 * s * taunt,
        s * (-0.21 * air - 0.63 * shock - 0.82 * tear),
        s * (0.07 * taunt + 0.48 * shock + 0.95 * tear),
      )
      eye.scale.set(1.13, Math.max(0.083, 1.26 - 1.18 * blink - 0.94 * shock - 0.95 * tear), 1)
      ear.rotation.z = s * (0.14 * taunt - 0.72 * shock - 0.38 * air - 1.24 * tear)
      tail.rotation.z = s * (0.54 * taunt - 0.36 * shock - 0.7 * air)
      spot.scale.y = 0.25 + 0.68 * Math.max(air, retreat, last, 0.54 + 0.38 * taunt)
      wing.rotation.y += s * (1.34 * wake + 0.42 * tear)
      wing.rotation.z *= 0.65
      wing.scale.set(1 + 0.12 * last, 1 + 0.29 * retreat, 1)
    }
  }
}
