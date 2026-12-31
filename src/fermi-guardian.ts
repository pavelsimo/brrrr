import * as T from 'three'
import { add, tau } from './geometry.ts'
import { contact } from './arena-joints.ts'
import { pipeKey } from './arena-relief.ts'
import {
  type Performance,
  joint,
  box,
  bulb,
  gem,
  panel,
  path,
  rim,
  tube,
  paint,
  lamp,
  dark,
  ink,
  gilt,
  brass,
  ivory,
  white,
  aqua,
  sin,
  cos,
  rise,
  pulse,
  type Rig,
  cues,
} from './headliner-art.ts'

// Discord. A bandmaster in a drum-major's shako. His grin is an actual
// keyboard. Each of the eight stop valves follows the corresponding bank.
export function discord({ core, head, banks }: Rig): Performance {
  const teal = paint(0x077364),
    red = paint(0xc41334),
    leather = paint(0x471933)
  const gas = lamp(0xbdff3a)
  const pear = joint(head, 0, -0.8, 0)
  const hem = contact(head)
  tube(pear, teal, 0, -0.46, 0, 2.13, 1.8, 1.63, 24)
  for (let k = 0; k < 4; k++) {
    const y = -1.24 + 0.44 * k
    rim(pear, k === 0 ? gilt : leather, 0, y, 0, 2.06 - 0.12 * k, 0.132, true)
    rim(pear, k === 0 ? brass : gilt, 0, y + 0.14, 0, 2.05 - 0.12 * k, 0.052, true)
  }
  bulb(head, teal, 0, 0.26, 0, 2.1, 1.75, 1.63, 24)
  box(head, dark, 3.8, 1.63, 1.62, 0, 0.32, 0.98, 0.62)
  box(head, ink, 3.47, 1.34, 0.66, 0, 0.31, 1.59, 0.31)
  const hat = joint(head, 0, 1.22, -0.13)
  tube(hat, teal, 0, 0.84, 0, 1.58, 1.58, 1.72, 24)
  tube(hat, red, 0, 0.29, 0, 1.63, 0.43, 1.64, 24)
  for (const y of [0.04, 0.49, 1.54]) rim(hat, gilt, 0, y, 0, 1.63 + y * 0.073, 0.093, true)
  bulb(hat, dark, 0, 0.04, 1.18, 1.86, 0.19, 1.12)
  gem(hat, gilt, 0, 0.78, 1.73, 0.63, 0.74, 0.18)
  gem(hat, teal, 0, 0.78, 1.89, 0.44, 0.55, 0.09)
  gem(hat, gas, 0, 0.78, 1.96, 0.29, 0.39, 0.09)
  // Two swept plumes, one lying low over the rim.
  const feather = joint(hat, 0.39, 1.43, 0.31)
  panel(
    feather,
    red,
    1,
    [
      [-0.27, 0],
      [0.22, 0.93],
      [1.14, 1.68],
      [2.12, 1.74],
      [1.96, 1.45],
      [2.41, 1.49],
      [2.76, 0.86],
      [1.21, 0.93],
      [0.34, 0],
    ],
    0,
    0.4,
    0.06,
  )
  path(
    feather,
    gilt,
    [
      [0, 0, 0.49],
      [0.74, 1, 0.49],
      [1.74, 1.37, 0.49],
      [2.45, 1.15, 0.49],
    ],
    0.095,
    0.02,
  )
  const jaw = joint(head, 0, -0.89, 1.65)
  box(jaw, ink, 2.82, 0.8, 0.55, 0, -0.08, 0.04, 0.16)
  for (let k = -4; k <= 4; k++) {
    const x = k * 0.288,
      y = x * x * 0.134
    box(jaw, ivory, 0.253, 0.57, 0.17, x, y, 0.3, 0.03).rotation.z = x * 0.18
    if (![-4, 0, 3, 4].includes(k)) box(jaw, dark, 0.133, 0.32, 0.09, x + 0.12, 0.16 + y, 0.41)
  }
  const nose = joint(head, 0, -0.17, 2.06)
  bulb(nose, brass, 0, 0.02, 0, 0.39, 0.29, 0.42)
  bulb(nose, gilt, 0, 0.08, 0.15, 0.35, 0.23, 0.33)
  bulb(pear, red, 0, -0.95, 2.08, 0.31, 0.32, 0.34)
  const limbs = banks.map((bank, i) => {
    const s = i ? 1 : -1
    panel(
      pear,
      red,
      s,
      [
        [0.05, -0.91],
        [0.78, -0.56],
        [0.9, -1.34],
        [0.11, -1.04],
      ],
      1.89,
      0.26,
      0.055,
    )
    const eye = joint(head, s * 0.78, 0.35, 1.96)
    bulb(eye, white, 0, 0, 0, 0.46, 0.49, 0.13)
    bulb(eye, ink, -s * 0.078, -0.01, 0.12, 0.258, 0.36, 0.065)
    bulb(eye, aqua, -s * 0.062, 0.03, 0.19, 0.094, 0.185, 0.021)
    const brow = joint(head, s * 0.76, 0.82, 2.05)
    panel(
      brow,
      gilt,
      s,
      [
        [-0.62, 0.02],
        [-0.6, -0.19],
        [0.04, -0.09],
        [0.86, 0.32],
        [0.27, 0.31],
      ],
      0,
      0.11,
      0.06,
    )
    const curl = joint(nose, 0, -0.08, 0.06)
    path(
      curl,
      gilt,
      [
        [s * 0.14, 0.06, 0.02],
        [s * 0.73, -0.18, 0.16],
        [s * 1.49, -0.13, 0.14],
        [s * 1.94, 0.37, 0.11],
        [s * 1.8, 0.63, 0.14],
        [s * 1.61, 0.39, 0.14],
      ],
      0.242,
      0.047,
      23,
    )
    const foot = joint(core, s * 1.23, -2.36, 0.14)
    tube(foot, gilt, 0, -0.23, 0, 0.46, 0.8)
    bulb(foot, dark, 0, -0.65, 0.43, 0.85, 0.56, 1.18)
    bulb(foot, ivory, 0, -0.67, 1.05, 0.77, 0.44, 0.77)
    box(foot, teal, 1.63, 0.24, 2.12, 0, -1.02, 0.52, 0.11)
    // The tuba bells turn forward on the downbeat. Model both the tapered
    // throat and the rolled lip so the opening reads at shallow angles.
    bank.position.set(s * 2.7, 0.1, -0.02)
    path(
      bank,
      brass,
      [
        [-s * 1, -0.49, 0],
        [s * 0.01, -1.17, 0.23],
        [s * 1.68, -1.58, 0.04],
        [s * 2.42, -0.75, 0],
        [s * 1.72, 0.34, 0.02],
      ],
      0.42,
      0.51,
      20,
    )
    path(
      bank,
      gilt,
      [
        [-s * 0.95, -0.47, 0.24],
        [s * 0.02, -1, 0.49],
        [s * 1.63, -1.34, 0.38],
        [s * 2.14, -0.67, 0.36],
        [s * 1.72, 0.3, 0.23],
      ],
      0.19,
      0.28,
      20,
    )
    const bell = joint(bank, s * 1.44, 0.36, 0.16)
    const profile = [
      [0.37, -0.43],
      [0.53, -0.42],
      [0.61, 0.38],
      [0.78, 0.85],
      [1.15, 1.24],
      [1.72, 1.49],
      [1.72, 1.6],
      [1.47, 1.59],
      [0.97, 1.33],
      [0.57, 0.96],
      [0.41, 0.4],
      [0.37, -0.43],
    ]
    add(
      bell,
      new T.Mesh(
        new T.LatheGeometry(
          profile.map(([r, y]) => new T.Vector2(r, y)),
          32,
        ),
        gilt,
      ),
    )
    rim(bell, gilt, 0, 1.58, 0, 1.71, 0.122, true)
    tube(bell, leather, 0, 1.26, 0, 1.02, 0.15)
    rim(bell, brass, 0, 1.35, 0, 0.97, 0.083, true)
    rim(bell, gas, 0, 1.37, 0, 0.68, 0.069, true)
    tube(bell, ink, 0, 1.39, 0, 0.57, 0.06)
    const pipes = Array.from({ length: 4 }, (_, j) => {
      const x = s * (0.25 + j * 0.79),
        y = -0.91 + j * 0.1
      tube(bank, teal, x, y, -0.6, 0.41, 1.12)
      rim(bank, gilt, x, y + 0.51, -0.6, 0.411, 0.077, true)
      const pipe = joint(bank, x, y, -0.6)
      const height = 4.57 - 0.39 * j
      tube(pipe, gilt, 0, height * 0.51, 0, 0.33, height)
      tube(pipe, brass, 0, height - 0.15, 0, 0.37, 0.19)
      tube(pipe, ink, 0, height + 0.025, 0, 0.25, 0.06)
      box(pipe, dark, 0.46, 0.49, 0.16, 0, height - 0.6, 0.25, 0.068)
      box(pipe, gas, 0.39, 0.105, 0.08, 0, height - 0.54, 0.35)
      return { pipe, j, key: i ? j + 4 : 3 - j }
    })
    // The cuffs are on independent pivots so the baton can snap forward
    // while his sleeve and plume are still finishing the previous beat.
    const arm = joint(core, s * 1.48, -1.1, 1.13)
    path(
      arm,
      teal,
      [
        [0, 0, 0],
        [1.02 * s, -0.49, 0.74],
        [1.68 * s, -0.16, 1.41],
      ],
      0.38,
      0.42,
    )
    bulb(arm, gilt, 1.59 * s, -0.22, 1.33, 0.58, 0.54, 0.39)
    const glove = joint(arm, 1.88 * s, 0.09, 1.59)
    bulb(glove, ivory, 0, 0, 0, 0.51, 0.55, 0.5)
    for (let j = -1; j < 2; j++) bulb(glove, ivory, -s * 0.22, j * 0.26, 0.33, 0.32, 0.172, 0.252, 10)
    if (i) {
      // A marching mace with a striped shaft and a weighted finial. Keep
      // the stop light broad enough to follow through a moving downbeat.
      tube(glove, leather, 0, 0.18, 0.12, 0.226, 1.82)
      tube(glove, ivory, 0, 2.18, 0.12, 0.186, 2.92, 0.133)
      for (let k = 0; k < 4; k++) tube(glove, red, 0, 1.03 + 0.61 * k, 0.12, 0.191, 0.29, 0.192)
      tube(glove, gilt, 0, 3.26, 0.12, 0.26, 0.54, 0.48)
      bulb(glove, red, 0, 3.74, 0.12, 0.59, 0.63, 0.59)
      rim(glove, gilt, 0, 3.74, 0.12, 0.61, 0.087, true)
      bulb(glove, gas, 0, 3.96, 0.12, 0.49, 0.48, 0.49)
      tube(glove, gilt, 0, 4.46, 0.12, 0.21, 0.49, 0.021)
      bulb(glove, gilt, 0, -0.83, 0.12, 0.29)
    } else bulb(glove, ivory, -0.1, 0.64, 0.18, 0.21, 0.56, 0.25)
    return {
      bank,
      s,
      brow,
      eye,
      curl,
      foot,
      bell,
      pipes,
      arm,
      glove,
      step: contact(foot),
      clear: contact(arm),
      lift: contact(bank),
    }
  })
  return (g, t, still) => {
    const { b, age, intro, ko, phase, aim, side, load, press, hit, recoil, panic, last, blink, injured } =
      cues(g, still)
    const closed = 1 - rise(intro, 25, 86)
    const salute = pulse(intro, 40, 78, 87, 122)
    const top = rise(ko, 0.12, 0.54)
    const topple = rise(ko, 0.33, 0.64)
    const shot = b.volley[0]
    const off = shot ? phase - shot.start : -150
    const wind = Math.max(salute, load, pulse(off, -1, 15, 18, 31))
    const play = Math.max(press, pulse(off, 13, 31, 34, 67))
    const rhythm = still ? 0 : sin(t * 5.7)
    const bounce = still ? 0 : Math.abs(rhythm)
    const near = rise(g.p.z - b.center.z, -1, 5)
    core.position.set(
      1.11 * aim - 1.42 * side * hit,
      4.07 + 0.45 * bounce + 0.21 * salute + 0.33 * hit - 0.53 * play - 0.48 * recoil + panic * 0.94,
      -8.7 - 2.23 * panic - 2.65 * near - 1.85 * hit + 1.14 * play,
    )
    core.scale.setScalar(1.14 + 0.068 * wind - 0.08 * panic)
    core.rotation.set(
      -0.11 + 0.22 * play - 0.32 * hit,
      0.39 * aim - 0.24 * wind + 0.32 * play,
      0.054 * rhythm + 0.39 * side * hit - 0.26 * side * recoil + 0.41 * top,
    )
    head.rotation.set(
      0.58 * closed - 0.21 * salute + 0.32 * recoil - 0.32 * top,
      aim * 0.24,
      0.08 * rhythm - 1.18 * topple,
    )
    head.position.y = -0.91 * closed - 0.34 * play + 1.28 * top
    jaw.position.y = -0.87 - 0.13 * bounce - 0.31 * wind - 0.64 * hit - 0.52 * top
    hat.position.y = 1.22 + 0.34 * recoil + 0.86 * hit + 2.68 * top
    hat.rotation.set(
      0.52 * hit + 0.59 * top,
      top * tau,
      0.18 - 0.08 * rhythm + side * 0.59 * hit - 0.22 * recoil + topple,
    )
    feather.rotation.z = 0.13 * rhythm + play * 0.58 - 0.41 * hit
    pear.scale.y = 0.94 + 0.13 * bounce + 0.18 * wind - 0.29 * play - 0.42 * top
    core.updateMatrix()
    hem(b, core.matrix)
    for (const { s, bank, bell, eye, brow, curl, pipes, arm, glove, foot, step, clear, lift } of limbs) {
      const wrong = s === side ? hit : recoil
      const beat = s * rhythm
      const strike = s > 0 ? play : wind
      bank.rotation.set(
        -0.23 * wind + 0.61 * play,
        s * (0.42 * closed - 0.26 * wind),
        s * (0.86 * closed + 0.16 * beat - 0.24 * wind + 0.31 * play - 0.87 * wrong - 1.48 * top),
      )
      bank.position.y = 0.12 + 0.21 * beat - 0.82 * wrong + 0.43 * last + 0.65 * top
      bank.position.x = s * (2.53 + 0.25 * wind + 0.39 * panic + 1.53 * top)
      bell.rotation.set(
        0.89 + 0.16 * beat + 0.39 * play + 0.25 * last - 0.42 * wind,
        -s * 0.13,
        -s * (0.64 + 0.11 * beat - 0.39 * play),
      )
      eye.scale.y = Math.max(0.086, 1 - 0.94 * blink - 0.76 * wrong + 0.25 * hit - 0.84 * top)
      eye.position.x = s * 0.78 + 0.12 * aim
      brow.rotation.z = s * (-0.36 * salute + 0.43 * play + 0.36 * last - 0.92 * wrong)
      curl.rotation.z = s * (0.09 * beat + 0.32 * wind - 0.36 * play - 0.78 * wrong - 1.3 * top)
      arm.rotation.set(
        -0.53 * wind + 0.38 * play + 0.39 * wrong,
        0,
        s * (0.22 * beat + 0.71 * wind - 0.41 * play - 0.32 * wrong + top),
      )
      glove.rotation.z =
        s > 0
          ? -0.47 + 0.23 * beat - 0.63 * wind - 0.81 * strike + top * tau
          : s * (0.22 + 0.46 * beat + 0.52 * wind - 0.91 * strike + top * tau)
      glove.rotation.x = 0.74 * strike - 0.16 * wind + 0.34 * wrong
      clear(b, core.matrix)
      foot.position.y = -2.32 + 0.51 * Math.max(0, beat) + 0.51 * play - 0.52 * closed
      foot.rotation.x = 0.44 * Math.max(0, -beat) - 0.59 * hit
      step(b, core.matrix, (1 - Math.max(0, beat)) * 0.84)
      for (const { pipe, j, key } of pipes) {
        const shift = (b.plates.cycle % 2 ? key : 7 - key) * 2.4
        const sound = pipeKey(key, b.plates.cycle) ? pulse(age - shift, 0, 27, 118, 153) : 0
        const flourish = rise(ko, 0.12 + j * 0.03, 0.5 + j * 0.03)
        pipe.scale.y =
          0.89 - 0.69 * closed + 0.06 * cos(t * 6 + j) + 0.11 * last - 0.39 * sound - 0.32 * wrong
        pipe.position.y = -0.91 + j * 0.1 + flourish * (3.74 - j * 0.54)
        pipe.rotation.z = s * (0.08 - 0.072 * j + 0.17 * last - flourish * (j * 0.16 + 0.3))
      }
      lift(b, core.matrix)
    }
    feather.rotation.x = (injured >= 3 ? 1 - 0.56 * last : 0) * 0.81 + topple * 1.22
  }
}
