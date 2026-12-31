import {
  type Sculpt,
  joint,
  block,
  oval,
  rod,
  plate,
  wire,
  can,
  dial,
  sides,
  tau,
  pulse,
  rise,
  copper,
  graphite,
  steel,
  silver,
  brass,
  black,
  white,
  ember,
  light,
} from './founder-kit.ts'

const rust = 0xb43115,
  carbon = 0x332732,
  yellow = 0xffad0e,
  orange = 0xf05217
const slag = light(0xff3d06),
  core = light(0xffbb1b)

// Surge. The trunnions, bucket and grate are bolted to a walking ladle.
// Each split casting die slides along the rod that serves as its muzzle.
export const surge: Sculpt = ({ root, head, wings }) => {
  can(head, carbon, 2.77, 1.91, 3.98, 0, -0.04, 0, 12)
  can(head, rust, 2.82, 2.23, 2.31, 0, 0.68, 0, 12)
  // The tub pivots above the mask on its own trunnions. Cant it towards
  // the pilot so the pool stays visible as the shoulders roll back.
  const ladle = joint(head, 'Ladle', 0, 1.66, 0)
  can(ladle, graphite, 2.96, 2.63, 1.62, 0, 0.19, 0, 12)
  can(ladle, orange, 3.16, 2.96, 0.41, 0, 0.89, 0, 12)
  can(ladle, steel, 3.2, 3.18, 0.19, 0, 1.17, 0, 12)
  can(ladle, black, 2.88, 2.91, 0.132, 0, 1.21, 0, 12)
  const bath = joint(ladle, 'Pour', 0, 1.22, 0)
  can(bath, slag, 2.78, 2.74, 0.21, 0, 0, 0, 24)
  oval(bath, core, 2.16, 0.19, 2.16, 0, 0.08, 0, 24)
  for (let i = 0; i < 9; i++) {
    const a = 2.39 * i
    const radius = 0.49 + 0.43 * (i % 4)
    oval(
      bath,
      i % 2 ? slag : white,
      0.32,
      0.16 + 0.061 * (i % 3),
      0.32,
      radius * Math.cos(a),
      0.2,
      radius * Math.sin(a),
      12,
    )
  }
  const eruptions = Array.from({ length: 5 }, (_, k) => {
    const stream = joint(ladle, 'Spatter', 0, 1.38, 0)
    const a = (k * tau) / 5,
      x = Math.sin(a),
      z = Math.cos(a)
    for (let j = 0; j < 4; j++) {
      const r = 1.36 + (j % 2) * 0.31
      oval(
        stream,
        j % 2 ? core : slag,
        0.16 + 0.06 * (j % 3),
        0.29 + 0.12 * (j % 2),
        0.19,
        x * r + 0.14 * j,
        0.18 + j * 0.18,
        z * r,
        10,
      )
    }
    return { stream, k }
  })
  // Under the furnace, a spring-bellows waist and an array of fire bars.
  can(head, graphite, 2.23, 2.05, 0.81, 0, -1.62, 0, 12)
  for (let k = 0; k < 4; k++) can(head, k % 2 ? carbon : slag, 1.94, 1.86, 0.19, 0, -2 - 0.16 * k, 0, 12)
  can(head, rust, 1.61, 1.94, 0.39, 0, -2.61, 0, 12)
  block(head, black, 4.87, 1.52, 1.16, 0, 0.42, 2.06, 0.39)
  const lip = joint(head, 'Bellows', 0, -1.23, 1.84)
  block(lip, carbon, 4.62, 1.74, 1.64, 0, 0, 0, 0.367)
  block(lip, rust, 4.84, 0.49, 1.62, 0, -0.84, 0.154, 0.156)
  for (const s of sides) {
    plate(
      lip,
      orange,
      [
        [1.54, -1.1],
        [2.48, -0.62],
        [2.72, 0.59],
        [2.34, 1.05],
        [1.94, 0.61],
      ],
      0.71,
      0,
      0,
      0.436,
      s,
      0.12,
    )
    dial(lip, silver, 0.146, 0.19, s * 2.39, 0.416, 0.812, 6)
  }
  const heat = joint(lip, 'Heat channels', 0, -0.63, 1)
  for (let n = -2; n <= 2; n++) {
    const x = n * 0.561
    wire(heat, n % 2 ? slag : core, 0.091, [
      [x, 0.47, 0],
      [x, -0.21, 0.11],
      [x * 1.41, -0.644, 0.016],
      [x * 1.41, -1.046, -0.06],
    ])
    oval(heat, n % 2 ? slag : core, 0.13, 0.21, 0.122, x * 1.41, -1.062, -0.06, 10)
  }
  const maw = joint(head, 'Grate', 0, -1.09, 2.67)
  block(maw, black, 3.56, 0.91, 0.39, 0, 0, 0, 0.131)
  block(maw, slag, 3.33, 0.79, 0.33, 0, 0, 0.107, 0.079)
  block(maw, core, 3.24, 0.47, 0.23, 0, 0.037, 0.179, 0.062)
  for (let k = -4; k <= 4; k++)
    block(
      maw,
      graphite,
      0.155,
      1.083 - 0.043 * Math.abs(k),
      0.251,
      0.373 * k,
      0.06,
      0.265,
      0.047,
    ).rotation.z = k * 0.028
  block(maw, steel, 3.84, 0.173, 0.24, 0, -0.476, 0.281, 0.064)
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.49
    wire(ladle, graphite, 0.197, [
      [x, 1.29, 2.1],
      [x, 1.32, 2.99],
      [x, 0.97, 3.09],
      [x, 0.36, 3.05],
    ])
    wire(ladle, core, 0.101, [
      [x, 1.39, 2.09],
      [x, 1.44, 3.09],
      [x, 1.02, 3.26],
      [x, 0.42, 3.19],
    ])
  }
  const sidesRig = sides.map((s, i) => {
    const eye = joint(head, 'Kiln eye', s * 1.04, 0.39, 2.68)
    plate(
      eye,
      slag,
      [
        [-0.82, 0.004],
        [0.96, 0.55],
        [0.76, -0.19],
        [0.32, -0.52],
        [-0.42, -0.45],
      ],
      0.149,
      0,
      0,
      0,
      s,
    )
    plate(
      eye,
      core,
      [
        [-0.71, 0.003],
        [0.79, 0.396],
        [0.64, -0.132],
        [0.27, -0.427],
        [-0.34, -0.359],
      ],
      0.065,
      0,
      0,
      0.092,
      s,
      0.015,
    )
    plate(
      eye,
      white,
      [
        [-0.52, -0.082],
        [0.071, 0.018],
        [-0.089, -0.213],
      ],
      0.041,
      0,
      0,
      0.146,
      s,
      0.013,
    )
    const brow = joint(head, 'Firewall', s * 1.47, 1.03, 2.39)
    plate(
      brow,
      graphite,
      [
        [-1.42, -0.59],
        [-1.18, 0.27],
        [0.61, 0.98],
        [1.33, 0.66],
        [1.16, -0.011],
        [-0.42, -0.32],
      ],
      0.881,
      0,
      0,
      0,
      s,
      0.103,
    )
    plate(
      brow,
      orange,
      [
        [-1.32, -0.274],
        [-1.14, 0.36],
        [0.61, 1.05],
        [1.38, 0.73],
        [1.18, 0.25],
        [0.52, 0.41],
      ],
      0.38,
      0,
      0,
      0.376,
      s,
      0.069,
    )
    for (let k = 0; k < 4; k++) {
      const x = -0.93 + 0.47 * k
      block(brow, yellow, 0.225, 0.379, 0.08, s * x, 0.113 + 0.35 * x, 0.617).rotation.z = -s * 0.43
    }
    dial(brow, silver, 0.124, 0.23, s * 0.934, 0.514, 0.543, 6)
    const trunnion = joint(head, 'Trunnion', s * 2.39, 0.08, 0.28)
    block(trunnion, graphite, 1.21, 2.31, 2.66, 0, 0, 0, 0.27)
    dial(trunnion, copper, 0.744, 0.46, s * 0.12, 0.02, 1.34, 12)
    dial(trunnion, steel, 0.525, 0.258, s * 0.12, 0.02, 1.589, 8)
    dial(trunnion, slag, 0.278, 0.158, s * 0.12, 0.02, 1.727, 8)
    for (let j = 0; j < 3; j++) block(trunnion, orange, 1.32, 0.19, 2.26, 0, 0.58 - 0.56 * j, -0.58, 0.075)
    // The pair of outward-canted chimneys work like relief valves.
    const valve = joint(head, 'Flue', s * 2.02, 0.37, -1.47)
    can(valve, graphite, 0.651, 0.74, 2.96, 0, 1.19, 0, 10)
    can(valve, orange, 0.66, 0.72, 1.41, 0, 1.11, 0, 10)
    for (let j = 0; j < 4; j++)
      can(valve, j % 2 ? black : ember, 0.715, 0.715, 0.219, 0, 2.11 + 0.206 * j, 0, 10)
    can(valve, copper, 0.81, 0.76, 0.21, 0, 2.986, 0, 10)
    can(valve, black, 0.62, 0.62, 0.17, 0, 3.063, 0, 10)
    can(valve, core, 0.44, 0.44, 0.073, 0, 3.131, 0, 10)
    for (let k = 0; k < 2; k++) {
      const shoe = joint(head, 'Support', s * 1.42, -1.71, k === 0 ? -0.92 : 0.65)
      rod(shoe, orange, 0.51, [0, 0, 0], [s * 1.16, 0.02, -0.26], 0.61)
      rod(shoe, steel, 0.431, [s * 1.16, 0.02, -0.26], [s * 1.73, -1.34, -0.16], 0.26)
      block(shoe, graphite, 1.21, 0.56, 1.46, s * 1.71, -1.41, -0.16, 0.136)
      block(shoe, yellow, 0.88, 0.208, 0.178, s * 1.71, -1.38, 0.59)
      dial(shoe, carbon, 0.557, 0.78, s * 1.1, -0.114, 0.16, 10)
      dial(shoe, copper, 0.318, 0.24, s * 1.1, -0.114, 0.607, 6)
    }
    const plume = joint(valve, 'Jet', 0, 3.08, 0)
    for (let k = 0; k < 4; k++) {
      const a = (k * tau) / 4
      rod(
        plume,
        k % 2 ? core : slag,
        0.247,
        [0.29 * Math.sin(a), 0, 0.29 * Math.cos(a)],
        [0.62 * Math.sin(a), 1.79 + 0.41 * Math.cos(a), 0.62 * Math.cos(a)],
        0.02,
      )
    }
    rod(plume, white, 0.28, [0, 0, 0], [0, 2.23, 0], 0.014)
    const ram = wings[i]
    const x = s * 1.7,
      y = -0.58
    // Four guide rails slide past a housing of progressively thicker rings.
    dial(ram, black, 1.16, 1.23, x, y, 0.23, 10)
    for (let n = 0; n < 3; n++) dial(ram, n === 1 ? slag : steel, 1.19, 0.186, x, y, 0.185 + n * 0.26, 10)
    block(ram, rust, 2.83, 2.53, 1.39, x, y, 1.29, 0.386)
    for (const dir of sides) {
      block(ram, graphite, 3.01, 0.36, 1.48, x, y + dir * 1.1, 1.26, 0.15)
      block(ram, 0x25457e, 0.384, 2.36, 1.52, x + dir * 1.326, y, 1.19, 0.11)
      for (const row of sides) dial(ram, silver, 0.216, 1.5, x + dir * 1.09, y + row * 0.917, 1.624, 8)
    }
    const press = joint(ram, 'Die', x, y, 2.11)
    block(press, 0x25457e, 3.1, 2.78, 0.67, 0, 0, 0.014, 0.249)
    block(press, black, 2.83, 2.53, 0.61, 0, 0, 0.167, 0.212)
    for (const dir of sides) {
      const offset = dir * 0.762
      plate(
        press,
        orange,
        [
          [0.184, 0.12],
          [0.182, 0.978],
          [0.973, 0.945],
          [1.19, 0.69],
          [1.19, 0.247],
        ],
        0.136,
        0,
        0,
        0.492,
        dir,
      )
      plate(
        press,
        rust,
        [
          [0.179, -0.109],
          [1.186, -0.233],
          [1.19, -0.668],
          [1.02, -0.94],
          [0.182, -0.98],
        ],
        0.136,
        0,
        0,
        0.492,
        dir,
      )
      block(press, graphite, 1.26, 0.462, 0.232, offset, 1.081, 0.541, 0.067)
      for (let k = -1; k <= 1; k++)
        block(press, yellow, 0.207, 0.445, 0.087, offset + k * 0.383, 1.078, 0.686).rotation.z = -0.49
      block(press, slag, 0.15, 1.94, 0.12, dir * 1.073, 0, 0.632)
      block(press, graphite, 0.356, 2.623, 0.521, dir * 1.36, 0, 0.36, 0.116)
      for (const up of sides) {
        block(press, silver, 0.393, 0.692, 0.592, dir * 1.358, up * 0.941, 0.389, 0.117)
        dial(press, graphite, 0.126, 0.142, dir * 1.36, up * 0.902, 0.689, 6)
      }
      block(press, yellow, 0.16, 0.921, 0.089, dir * 1.36, 0, 0.643)
    }
    dial(press, black, 0.994, 0.213, 0, 0, 0.546, 8)
    dial(press, brass, 0.854, 0.171, 0, 0, 0.711, 8)
    dial(press, graphite, 0.715, 0.145, 0, 0, 0.806, 8)
    const hot = joint(press, 'Hot die', 0, 0, 0.903)
    dial(hot, slag, 0.621, 0.119, 0, 0, 0, 8)
    for (let j = -1; j <= 1; j++)
      block(hot, core, 0.19, 0.872 - 0.137 * Math.abs(j), 0.073, j * 0.281, 0, 0.089, 0.036)
    return { s, i, eye, brow, trunnion, valve, plume, ram, press, hot }
  })
  return ({
    game,
    time,
    t,
    opening,
    hit,
    recoil,
    aim,
    fall,
    burst,
    drive,
    load,
    over,
    panic,
    still,
    close,
    side,
    damage,
  }) => {
    const b = game.boss
    const ko = b.defeated && b.contactAge >= 0
    const open = rise(opening, 0.19, 0.68)
    const pound = pulse(opening, 0.45, 0.69, 0.74, 1)
    const draw = still ? 0 : pulse(t % 216, 1, 25, 32, 49)
    const strike = still ? 0 : pulse(t % 216, 31, 43, 47, 83)
    const surge = Math.max(load, draw, 0.7 * panic)
    const slam = Math.max(pound, drive, strike)
    const boil = still ? 0 : Math.sin(time * 8.46)
    const lift = still ? 0 : Math.sin(time * 3.06)
    const pressure = 0.75 * hit + 0.42 * slam + 0.23 * surge + (0.54 * damage) / b.pips + 1.24 * fall
    if (ko) {
      // The visor is the last live target. Throw the cauldron back from
      // its actual braced position and vent the contents before it ruptures.
      const riseUp = still ? 1 : rise(b.collapse, 0, 0.37)
      const kick = Math.sin(Math.PI * riseUp)
      root.position.set(0, 0, 0)
      root.rotation.set(0, 0, 0)
      root.scale.setScalar(1)
      head.position.set(-1.64 * kick, 2.21 + 2.03 * riseUp + 1.96 * kick, -5.24 - 3.13 * riseUp)
      head.rotation.set(
        -0.29 - 0.39 * kick + 0.86 * fall,
        aim * 0.24 - 0.6 * kick,
        0.27 - 0.87 * kick + 0.46 * fall,
      )
      head.scale.setScalar(1.11 + 0.23 * riseUp)
    } else {
      head.position.y += 2.21 * (1 - open) - 0.49 * pound + 1.41 * panic + 0.85 * load - 0.79 * drive
      head.position.z -= 1.69 * (1 - open) + 2.23 * panic + 0.5 * load
      head.rotation.z += 0.24 * (1 - open) - 0.18 * hit * side + 0.114 * side * recoil
      head.scale.y *= 0.61 + 0.39 * open - 0.11 * pound + 0.075 * load
    }
    const gape = 0.93 + 0.18 * lift + 0.49 * surge + 0.42 * hit + 0.68 * fall + 0.32 * over
    ladle.rotation.x = 0.33 + 0.07 * lift + 0.16 * slam + 0.06 * over
    ladle.position.y = 1.94 + 0.08 * lift + 0.32 * surge
    lip.position.y = -1.24 - 0.31 * (gape - 1)
    lip.rotation.x = 0.12 + 0.21 * slam
    heat.visible = pressure > 0.12
    heat.scale.y = Math.max(0.01, Math.min(0.94, pressure * 0.73))
    maw.position.y = -1.08 - 0.31 * (gape - 1)
    maw.scale.set(1.11, gape, 1)
    bath.scale.x = bath.scale.z = 0.88 + 0.16 * over
    bath.scale.y = 1 + 0.22 * boil + 0.64 * pressure
    bath.rotation.y = time * 1.46 + 0.47 * hit
    for (const { stream, k } of eruptions) {
      const u = (time * (1.68 + 0.12 * k) + k * 0.59) % 1
      const value = 4 * u * (1 - u)
      stream.visible = !still && (pressure > 0.05 || over > 0.01)
      stream.position.y = 1.28 + value * (1.96 * pressure + 0.44 * over)
      stream.scale.setScalar(Math.max(0.01, (pressure + 0.54 * over) * value))
      stream.rotation.set(0.18 * u, time + k * 1.83, -0.47 * fall)
    }
    for (const { s, i, eye, brow, trunnion, valve, plume, ram, press, hot } of sidesRig) {
      const broken = b.broken.has(i)
      const injured = broken ? 1 : 0
      eye.scale.y = Math.max(
        0.052,
        1 - 0.93 * Math.max(close, s === side ? hit : 0.36 * hit) + 0.33 * slam - 0.93 * fall,
      )
      eye.rotation.z = s * (-0.11 * surge - 0.32 * hit + 0.14 * slam)
      brow.rotation.z =
        s * (0.159 * surge - 0.17 * slam + 0.21 * hit - 0.44 * recoil - 0.24 * injured - 0.37 * fall)
      brow.position.y = 1.03 - 0.22 * surge + 0.28 * slam + 0.19 * injured
      trunnion.rotation.z = s * (0.52 * hit + 0.92 * drive - 1.42 * injured + 0.67 * load)
      valve.rotation.z = -s * (0.47 + 0.28 * pound + 0.29 * slam + 0.31 * hit + 0.69 * burst)
      valve.position.x = s * (2.27 + 6.92 * burst)
      plume.visible = pressure > 0.075
      plume.scale.y = Math.min(1.54, pressure * (0.74 + 0.23 * boil) + 0.37 * over)
      valve.position.y = 0.37 + 3.06 * burst
      valve.scale.y = Math.max(
        0.11,
        1 + 0.145 * boil + 0.32 * surge + 0.35 * over - 0.43 * injured - 0.21 * slam,
      )
      if (ko) {
        ram.visible = !broken && !still && burst < 0.98
        ram.position.set(s * (4.42 + 4.86 * fall), 3.93 + 2.72 * hit - 2.1 * fall, -5.97)
        ram.rotation.set(0.2 + 6 * fall, 0.13 * s, s * (-0.81 + 4.76 * fall))
        ram.scale.setScalar(1 - 0.84 * burst)
      } else {
        ram.position.z -= 5.01 * (1 - open)
        ram.position.y += 2.43 * (1 - open) - 0.49 * pound
        ram.rotation.z += s * 0.66 * (1 - open)
      }
      press.position.z = 2.11 + 0.49 * slam - 0.34 * surge + 0.2 * lift * injured
      press.scale.x = 1 + 0.09 * slam
      hot.scale.setScalar(0.78 + 0.18 * lift + 0.22 * surge + 0.28 * slam + 0.17 * over)
    }
  }
}
