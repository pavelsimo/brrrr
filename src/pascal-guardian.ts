import * as T from 'three'
import { tau } from './geometry.ts'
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
  white,
  fire,
  sides,
  sin,
  cos,
  rise,
  pulse,
  type Rig,
  cues,
} from './headliner-art.ts'

// Stack Overflow. A construction jack on tracks trying to balance a column
// of RAM. The deck, flywheel and eye stay separate from the loose upper load.
export function overflow({ core, head, banks }: Rig): Performance {
  const yellow = paint(0xffb809),
    orange = paint(0xef4e0a),
    mint = paint(0x24af8c)
  const hazard = paint(0xc32915)
  const slate = paint(0x383c64),
    green = lamp(0x99ec11),
    amber = lamp(0xffad27)
  box(head, dark, 4.76, 2.52, 2.89, 0, 0, -0.01, 0.36)
  box(head, yellow, 4.94, 1.61, 3.01, 0, -0.41, 0.03, 0.24)
  box(head, orange, 4.81, 0.39, 3.03, 0, 1.11, 0, 0.132)
  box(head, dark, 5.08, 0.24, 3.2, 0, 1.23, 0, 0.093)
  // The lens front sits immediately behind the existing playable sight.
  disk(head, ink, 0, 0, 1.26, 1.53, 0.61, 12)
  disk(head, chrome, 0, 0, 1.66, 1.34, 0.33, 12)
  disk(head, ink, 0, 0, 1.84, 1.14, 0.28, 24)
  rim(head, amber, 0, 0, 1.98, 1.08, 0.074)
  const iris = joint(head, 0, 0.02, 2)
  bulb(iris, amber, 0, 0, 0, 0.86, 0.89, 0.24, 20)
  bulb(iris, ink, 0, -0.018, 0.19, 0.61, 0.72, 0.21)
  bulb(iris, white, -0.221, 0.21, 0.37, 0.21, 0.21, 0.086)
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10
    disk(head, dark, 1.24 * sin(a), 1.24 * cos(a), 1.84, 0.077, 0.092, 6)
  }
  const chassis = joint(core, 0, -3.04, -0.23)
  box(chassis, slate, 5.82, 0.96, 2.99, 0, 0.01, 0, 0.24)
  box(chassis, yellow, 5.95, 0.42, 3.18, 0, 0.36, 0, 0.105)
  box(chassis, ink, 3.13, 0.91, 0.48, 0, -0.04, 1.49, 0.18)
  for (let i = -3; i <= 3; i++)
    box(chassis, i % 2 ? orange : yellow, 0.23, 0.55, 0.09, 0.38 * i, -0.028, 1.74).rotation.z = 0.34
  tube(chassis, slate, 0, 0.77, 0, 1.48, 0.61)
  rim(chassis, green, 0, 1.09, 0, 1.41, 0.094, true)
  const ram = joint(core, 0, -1.69, 0)
  tube(ram, chrome, 0, 0, 0, 1.01, 2.43)
  for (let j = 0; j < 4; j++) rim(ram, j % 2 ? dark : gilt, 0, -0.87 + 0.42 * j, 0, 1.11, 0.156, true)
  const struts = banks.map((rod, i) => {
    const s = i ? 1 : -1
    // A broad tread with a visible return run. Keep the two moving shoes
    // out at the corners so the jet from 07's launch stays in the clear.
    const shoe = joint(chassis, s * 2.85, -0.18, 0.06)
    box(shoe, ink, 1.94, 1.51, 3.71, 0, 0, 0, 0.39)
    box(shoe, slate, 1.86, 0.52, 3.94, 0, 0, 0, 0.22)
    for (let k = 0; k < 6; k++) {
      box(shoe, dark, 1.99, 0.23, 0.43, 0, 0.71, k * 0.54 - 1.36, 0.055)
      box(shoe, chrome, 0.11, 0.099, 0.31, s * 0.94, 0.8, k * 0.54 - 1.36)
    }
    for (const dy of [-0.54, -0.22, 0.13, 0.48]) box(shoe, dark, 2.01, 0.232, 0.31, 0, dy, 1.78, 0.082)
    box(shoe, yellow, 2.06, 0.54, 3.6, 0, 0.98, 0, 0.168)
    box(shoe, white, 0.71, 0.18, 0.16, 0, 1.01, 1.83, 0.061)
    // The rods are guided by the feet. A large rising collar follows
    // the eye carriage, then takes a moment to settle after a compression.
    rod.position.set(s * 2.36, -1.15, 0.22)
    tube(rod, chrome, 0, 0, 0, 0.36, 3.64)
    tube(rod, yellow, 0, -0.83, 0, 0.63, 1.87)
    for (const y of [-1.52, -0.17, 0.23]) tube(rod, y === -0.17 ? orange : slate, 0, y, 0, 0.71, 0.28)
    tube(rod, green, 0, 0.46, 0, 0.472, 0.111)
    const hose = joint(head, s * 1.72, 0.35, -0.73)
    path(
      hose,
      mint,
      [
        [0, 0.03, 0],
        [1.23 * s, 0.45, 0],
        [1.78 * s, 0.04, 0],
        [1.82 * s, -1.86, 0],
        [1.12 * s, -2.66, 0],
        [0.56 * s, -2.71, 0],
      ],
      0.234,
    )
    path(
      hose,
      dark,
      [
        [0, 0.02, 0.38],
        [0.94 * s, 0.43, 0.38],
        [1.42 * s, 0.06, 0.38],
        [1.43 * s, -1.69, 0.38],
        [0.61 * s, -2.27, 0.38],
      ],
      0.17,
    )
    box(head, slate, 0.75, 2.86, 2.43, s * 2.18, 0.02, 0, 0.18)
    tube(head, chrome, s * 2.29, 0.17, 0.67, 0.48, 2.72)
    tube(head, yellow, s * 2.29, 0.83, 0.67, 0.58, 1.52)
    for (const y of [-0.88, 0.18, 1.46]) tube(head, dark, s * 2.29, y, 0.67, 0.636, 0.26)
    for (let j = 0; j < 3; j++) {
      box(head, dark, 0.31, 0.16, 0.13, s * 1.71, -0.62 + j * 0.36, 1.55)
      box(head, j ? green : amber, 0.18, 0.071, 0.15, s * 1.71, -0.62 + j * 0.36, 1.61)
    }
    const lid = joint(head, s * 1.18, 1.11, 1.71)
    const brow = [
      [-1.07, -0.32],
      [-0.99, 0.29],
      [1.22, 0.42],
      [1.61, 0.17],
      [1.22, -0.23],
      [-0.62, -0.48],
    ]
    panel(lid, ink, s, brow, -0.23, 0.69, 0.096)
    panel(lid, orange, s, brow, 0.45, 0.16, 0.046).scale.set(0.93, 0.83, 1)
    panel(
      lid,
      yellow,
      s,
      [
        [-0.92, 0.17],
        [1.23, 0.29],
        [0.86, 0.079],
        [-0.91, -0.028],
      ],
      0.65,
      0.094,
      0.038,
    )
    disk(lid, dark, 0.84 * s, -0.02, 0.71, 0.18, 0.17, 8)
    disk(lid, chrome, 0.84 * s, -0.02, 0.82, 0.087, 0.09, 6)
    const piston = joint(head, s * 2.29, 1.64, 0.67)
    tube(piston, chrome, 0, 0.51, 0, 0.293, 1.22)
    tube(piston, slate, 0, 1.04, 0, 0.46, 0.39)
    tube(piston, amber, 0, 1.31, 0, 0.35, 0.21)
    // Counterweighted driver arms. The heavy foot slides out of the
    // elbow housing on the downstroke, stopping against the live deck.
    const arm = joint(core, 2.38 * s, 0.14, -0.27)
    bar(arm, slate, [0, 0, 0], [1.91 * s, 0.52, 0.52], 1.22, 1.07)
    bar(arm, yellow, [0.11 * s, 0.14, 0.56], [1.81 * s, 0.69, 1.11], 0.61, 0.29)
    path(
      arm,
      hazard,
      [
        [0.13 * s, -0.25, 0],
        [1.16 * s, -0.61, 0.49],
        [1.67 * s, -0.26, 0.94],
        [1.89 * s, 0.39, 1.1],
      ],
      0.193,
      0.17,
    )
    const driver = joint(arm, 2.15 * s, 0.56, 0.67)
    tube(driver, slate, 0, 0.03, 0, 0.92, 2.68, 0.92, 10)
    tube(driver, orange, 0, 0.07, 0, 0.954, 1.87, 0.954, 10)
    for (const y of [-1.12, 1.16]) {
      tube(driver, ink, 0, y, 0, 1.03, 0.39, 1.03, 10)
      tube(driver, yellow, 0, y + 0.031, 0, 1.047, 0.17, 1.047, 10)
    }
    tube(driver, chrome, 0, 1.51, 0, 0.71, 0.46, 0.71, 10)
    tube(driver, slate, 0, 1.77, 0, 0.87, 0.27, 0.87, 10)
    tube(driver, mint, 0, 1.96, 0, 0.69, 0.17, 0.69, 10)
    // The rams carry a single broad crosshead. Its descent previews the
    // stroke without putting two competing circular sights by the target.
    box(driver, slate, 2.19, 2.64, 1.39, 0, 0.02, 0.35, 0.33)
    box(driver, ink, 1.31, 2.31, 0.42, 0, 0.02, 0.939, 0.18)
    for (const edge of sides) {
      box(driver, yellow, 0.41, 2.09, 0.63, edge * 0.831, 0.02, 0.801, 0.119)
      box(driver, chrome, 0.163, 2.02, 0.14, edge * 0.323, 0.02, 1.13, 0.051)
    }
    const slide = joint(driver, 0, 0, 1.26)
    box(slide, orange, 1.44, 0.69, 0.35, 0, 0, 0, 0.133)
    box(slide, yellow, 1.31, 0.29, 0.37, 0, 0.11, 0.032, 0.074)
    const press = joint(driver, 0, -1.47, 0)
    tube(press, chrome, 0, 0.59, 0, 0.686, 2.13)
    tube(press, dark, 0, -0.42, 0, 0.85, 0.39, 0.85, 10)
    box(press, ink, 2.68, 0.97, 2.34, 0, -0.91, 0, 0.21)
    box(press, yellow, 2.73, 0.71, 2.39, 0, -0.83, 0, 0.132)
    for (let i = -1; i <= 1; i++)
      box(press, ink, 0.31, 0.601, 0.087, i * 0.59, -0.84, 1.19).rotation.z = -0.49
    box(press, orange, 2.74, 0.19, 2.42, 0, -1.29, 0, 0.073)
    return { s, rod, lid, piston, hose, arm, driver, press, slide, clear: contact(arm) }
  })
  // Each cassette tilts around the one underneath. A hit makes the whole
  // tower whip over and can throw off its load, exposing more piston.
  const plates = Array.from({ length: 4 }, (_, j) => {
    const board = joint(head, 0, 1.73 + 0.67 * j, -0.23)
    const w = 4.19 - (j % 2) * 0.67
    box(board, dark, w, 0.61, 2.76, 0, 0, 0, 0.12)
    box(board, j % 2 ? yellow : mint, w + 0.27, 0.35, 2.89, 0, 0.15, 0, 0.08)
    box(board, green, w - 0.52, 0.11, 0.07, 0, 0.18, 1.45)
    for (const s of sides) {
      box(board, chrome, 0.31, 0.51, 2.91, s * (w * 0.5 - 0.076), 0.02, 0.04, 0.056)
      box(board, amber, 0.12, 0.23, 0.097, s * (w * 0.5 - 0.068), 0.012, 1.531)
      for (let k = 0; k < 4; k++) box(board, gilt, 0.089, 0.22, 0.076, s * (0.12 + k * 0.24), -0.16, 1.39)
    }
    return { board, j }
  })
  const beacon = joint(plates[3].board, 0.72, 0.24, 0.14)
  tube(beacon, slate, 0, 0.14, 0, 0.61, 0.27)
  tube(beacon, orange, 0, 0.47, 0, 0.46, 0.51)
  bulb(beacon, fire, 0, 0.71, 0, 0.44, 0.33, 0.44)
  box(beacon, white, 0.27, 0.39, 0.21, 0, 0.58, 0.41)
  const plant = contact(chassis)
  const lens = new T.Vector3()
  return (g, t, still) => {
    const { b, h, intro, phase, ko, aim, side, load, press, hit, recoil, panic, last, blink, injured } = cues(
      g,
      still,
    )
    const opening = 1 - rise(intro, 12, 77)
    const spring = pulse(intro, 28, 69, 76, 108)
    const tension = Math.max(load, pulse(phase, 1, beamStart - 18, beamStart - 12, beamStart))
    const slam = Math.max(press, pulse(phase, beamStart - 12, beamStart + 1, beamStart + 6, beamStart + 41))
    const launch = b.launched ? rise(b.launchAge, 0, 18) : 0
    const wobble = sin(t * 3.1)
    const rev = still ? 0 : sin(t * 5.3)
    const settle = pulse(phase, beamStart + 3, beamStart + 14, beamStart + 16, beamStart + 39)
    const surprise = pulse(h, -22, -2, 1, 14)
    const p = b.piston.x
    const pad = T.MathUtils.lerp(b.impact.x, p, rise(h, 18, 70))
    const roll = rise(ko, 0.26, 0.56)
    const blow = rise(ko, 0.06, 0.38)
    const retreat = (1 - launch) * rise(g.p.z - b.center.z, -4, 4)
    const x = pad * (1 - panic)
    const height =
      5.28 +
      0.21 * wobble +
      1.11 * tension -
      1.73 * slam +
      0.5 * settle +
      1.04 * spring -
      1.81 * opening -
      0.62 * launch +
      1.06 * hit -
      1.13 * recoil +
      0.38 * panic +
      0.84 * blow -
      2.31 * roll
    const scale = 1.28 + 0.059 * last
    core.scale.setScalar(scale)
    core.position.set(
      x,
      height,
      -7.46 - 3.1 * retreat - 1.63 * panic - hit * 1.67 + 1.76 * launch + 0.52 * slam,
    )
    core.rotation.set(0, 0, 0)
    core.updateMatrix()
    head.rotation.set(
      -0.19 - 0.24 * tension + 0.12 * slam - 0.49 * hit + 0.42 * recoil + 0.09 * launch + 0.77 * roll,
      0.23 * aim * (1 - launch) - 0.51 * hit * side,
      (0.076 + 0.074 * last) * wobble * (1 - launch) + side * (0.33 * hit - 0.19 * recoil + 1.07 * roll),
    )
    head.position.x = -side * 1.32 * hit + 0.31 * aim * (1 - launch)
    // Square the target up with the exact launch lane. This also keeps
    // the sight and flying fragments anchored through the head recoil.
    if (launch) {
      lens.set(0, 0.02, 2.46).applyQuaternion(head.quaternion)
      head.position.x = T.MathUtils.lerp(head.position.x, -lens.x, launch)
      head.position.z = launch * ((-2.65 - core.position.z) / scale - lens.z)
    }
    const floor = b.elevation(x, -core.position.z)
    chassis.position.y = 0.99 + (floor - height) / scale
    chassis.rotation.y = 0.13 * aim
    plant(b, core.matrix, 0.63)
    const base = chassis.position.y
    ram.scale.y = Math.max(0.31, (-base - 1.52) / 2.13)
    ram.position.y = 0.5 * base
    iris.position.x = 0.21 * aim * (1 - launch)
    iris.scale.set(
      1 + 0.12 * surprise,
      Math.max(0.075, 1 - 0.94 * blink - 0.69 * recoil - 0.84 * blow + 0.21 * surprise),
      1,
    )
    beacon.rotation.y = t * 8
    for (const { s, rod, lid, piston, hose, arm, driver, press: shoe, slide, clear } of struts) {
      rod.position.y = 0.5 * base
      rod.scale.y = Math.max(0.26, -base * 0.26)
      rod.rotation.z = s * (-0.125 - 0.26 * roll) + 0.1 * side * hit
      lid.position.y = 1.16 + 0.24 * hit + 0.37 * surprise - 0.21 * slam + 0.073 * rev * s
      lid.rotation.z = s * (0.29 + 0.14 * tension - 0.39 * hit - 0.55 * surprise + 0.18 * slam - 0.51 * roll)
      const beat = s * rev
      const lift =
        0.48 + 0.16 * beat + 0.57 * tension + 0.32 * spring - 0.64 * opening - 0.86 * slam + 0.31 * settle
      const jam = s === side ? hit : recoil
      arm.position.y = -0.12 + 0.32 * lift + 0.81 * jam + 0.52 * blow
      arm.rotation.set(
        -0.21 * tension + 0.29 * slam + 0.63 * jam,
        -s * (0.33 * slam + 0.57 * opening),
        s * (lift - 0.16 - 0.53 * jam - 0.98 * roll),
      )
      driver.rotation.z =
        s * (-0.47 * lift + 0.23 * slam - 0.21 + 0.66 * jam + 0.11 * beat - 0.24 * opening + 1.36 * roll)
      driver.rotation.x = 0.14 + 0.36 * tension - 0.38 * slam
      slide.position.y = 0.68 * tension - 0.88 * slam + 0.21 * beat + 0.46 * jam - 0.57 * blow
      shoe.position.y = -1.52 + 0.39 * tension - 0.67 * slam + 0.17 * beat - 0.67 * blow
      clear(b, core.matrix)
      piston.scale.y = 0.64 + 0.73 * tension - 0.29 * slam + 0.32 * last + 1.12 * hit + 0.26 * s * wobble
      hose.scale.y = 1 + 0.24 * tension - 0.17 * slam + 0.12 * wobble * s
    }
    for (const { j, board } of plates) {
      const sway = sin(3.83 * t - j * 0.48)
      const late = pulse(h, 3 + j * 3, 15 + j * 3, 22 + j * 3, 71 + j * 5)
      const jump = rise(ko, 0.09 + 0.025 * j, 0.44 + 0.025 * j)
      const shift = 1 + last * 0.63 + panic * 0.29 + injured * 0.075
      board.position.set(
        0.22 * sway * (1 + j * 0.34) * shift +
          side * (0.58 * late - 0.93 * recoil) +
          jump * (j % 2 ? 1 : -1) * 3.78,
        1.76 +
          j * (0.65 + 0.088 * tension + 0.051 * last) +
          (0.49 + 0.12 * j) * late +
          jump * (0.72 + 0.16 * j) -
          0.57 * opening -
          0.24 * slam +
          0.19 * settle,
        -0.23 + 0.08 * sway,
      )
      board.rotation.set(
        0.17 * late + 0.51 * jump,
        0.16 * sway + 0.37 * late * side + jump * (j - 1),
        -0.093 * sway * shift + 0.34 * late * side + jump * (j % 2 ? 1 : -1),
      )
    }
  }
}
