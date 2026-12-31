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
  can,
  dial,
  sides,
  tau,
  pulse,
  rise,
  enamel,
  copper,
  graphite,
  silver,
  steel,
  brass,
  black,
  aqua,
  white,
  ember,
} from './founder-kit.ts'

const porcelain = 0xfef5cf,
  teal = 0x03939a,
  vermilion = 0xff4125

// Deadlock has a smokebox door for a single eye. The scoring plane must
// stay at the end of the boiler as it rotates onto its back for the stomp.
export const deadlock: Sculpt = ({ root, head, wings }) => {
  const carriage = joint(head, 'Carriage')
  hull(carriage, teal, [
    [-4.41, 1.27, 1.31],
    [-4.06, 1.76, 1.76],
    [-1.41, 1.86, 1.86],
    [0.53, 1.88, 1.88],
  ])
  for (const z of [-3.32, -1.92, -0.71]) {
    ring(carriage, graphite, 1.8, 0.165, 0, 0, z)
    ring(carriage, brass, 1.88, 0.082, 0, 0, z + 0.147)
  }
  block(carriage, graphite, 4.52, 0.62, 5.6, 0, -1.69, -1.85, 0.19)
  block(carriage, vermilion, 4.74, 0.22, 5.72, 0, -1.38, -1.85, 0.094)
  // The split windscreen and swept overhanging sun visor give the cab
  // a recognizable cap even in silhouette.
  const cab = joint(carriage, 'Cab', 0, 0.67, -3.12)
  block(cab, teal, 4.4, 3.8, 2.97, 0, 0.53, 0, 0.51)
  block(cab, porcelain, 4.52, 1.66, 2.96, 0, 1.93, 0, 0.35)
  block(cab, enamel, 4.98, 0.49, 3.73, 0, 2.85, 0.24, 0.218)
  block(cab, brass, 4.87, 0.144, 3.55, 0, 2.61, 0.14, 0.069)
  for (const s of sides) {
    block(cab, black, 1.83, 1.26, 0.27, s * 1.058, 1.91, 1.475, 0.123)
    block(cab, teal, 1.61, 0.87, 0.104, s * 1.058, 1.97, 1.605, 0.051)
    block(cab, aqua, 1.16, 0.093, 0.069, s * 1.078, 2.246, 1.665).rotation.z = s * 0.063
    block(cab, black, 0.227, 1.21, 1.67, s * 2.166, 1.87, 0.1, 0.097)
  }

  const stack = joint(carriage, 'Chimney', 0, 1.64, 0.11)
  can(stack, brass, 0.57, 0.84, 0.64, 0, 0.11, 0)
  can(stack, graphite, 0.55, 0.44, 1.57, 0, 0.89, 0)
  can(stack, enamel, 1.01, 0.54, 0.88, 0, 1.27, 0)
  can(stack, brass, 1, 1.02, 0.16, 0, 1.74, 0)
  can(stack, graphite, 0.94, 1, 0.32, 0, 1.96, 0)
  can(stack, black, 0.75, 0.75, 0.1, 0, 2.106, 0)
  can(stack, ember, 0.54, 0.54, 0.061, 0, 2.166, 0)
  const steam = Array.from({ length: 3 }, (_, k) => {
    const puff = joint(stack, 'Exhaust', 0, 2.07, 0)
    for (let i = 0; i < 4; i++) {
      const a = i * 2.39 + k
      oval(
        puff,
        i === 0 ? silver : porcelain,
        0.47,
        0.42,
        0.49,
        0.48 * Math.sin(a),
        0.33 * Math.sin(2 * a),
        0.45 * Math.cos(a),
        10,
      )
    }
    return puff
  })

  dial(head, graphite, 2.15, 1.46, 0, 0, 0.72, 32)
  dial(head, vermilion, 2.11, 1.21, 0, 0, 1.1, 32)
  ring(head, brass, 1.98, 0.14, 0, 0, 1.67, 36)
  dial(head, black, 1.86, 0.34, 0, 0, 1.71, 32)
  ring(head, teal, 1.67, 0.126, 0, 0, 1.895, 36)
  ring(head, porcelain, 1.571, 0.08, 0, 0, 1.993)
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    dial(
      head,
      i % 4 ? copper : porcelain,
      i % 4 ? 0.077 : 0.105,
      0.146,
      1.965 * Math.cos(a),
      1.965 * Math.sin(a),
      1.78,
      6,
    )
  }
  // An isolated material lets the live control tint the entire sight cyan
  // before the landing. The pupil and shutter use independent pivots.
  const lens = dial(head, white, 1.44, 0.162, 0, 0, 1.957, 36)
  lens.material = new T.MeshStandardMaterial({
    name: 'hopper glow',
    color: 0xff9e14,
    emissive: 0xffb91b,
    emissiveIntensity: 1.75,
  })
  lens.geometry.setAttribute(
    'piece',
    new T.BufferAttribute(new Float32Array(lens.geometry.attributes.position.count * 4), 4),
  )
  const pupil = joint(head, 'Headlamp', 0, 0, 2.069)
  dial(pupil, black, 0.784, 0.094, 0, 0, 0, 28)
  ring(pupil, copper, 0.726, 0.051, 0, 0, 0.053)
  dial(pupil, teal, 0.473, 0.048, 0, 0, 0.048)
  dial(pupil, black, 0.325, 0.043, 0, 0, 0.081)
  dial(pupil, white, 0.238, 0.066, -0.244, 0.236, 0.097)
  dial(pupil, white, 0.092, 0.057, 0.27, -0.11, 0.105)
  const lid = joint(head, 'Sunshade', 0, 1.31, 2.057)
  plate(
    lid,
    graphite,
    [
      [-1.71, -0.25],
      [-1.32, 0.37],
      [-0.64, 0.69],
      [0.64, 0.69],
      [1.32, 0.37],
      [1.71, -0.25],
      [0, -0.87],
    ],
    0.18,
    0,
    0,
    0.031,
  )
  plate(
    lid,
    enamel,
    [
      [-1.69, -0.118],
      [-1.26, 0.44],
      [-0.66, 0.74],
      [0.66, 0.74],
      [1.26, 0.44],
      [1.69, -0.118],
      [0, -0.69],
    ],
    0.22,
    0,
    0.022,
    0.097,
  )
  // Brass winged badge on the red brow.
  dial(lid, brass, 0.445, 0.13, 0, 0.046, 0.289, 12)
  dial(lid, black, 0.351, 0.07, 0, 0.046, 0.369)
  plate(
    lid,
    white,
    [
      [0, 0.289],
      [0.136, 0.069],
      [0.052, -0.204],
      [-0.152, -0.029],
    ],
    0.032,
    0,
    0,
    0.436,
    1,
    0.01,
  )

  const pilot = joint(head, 'Cowcatcher', 0, -1.61, 0.84)
  block(pilot, graphite, 5.78, 0.45, 0.82, 0, -0.05, 0, 0.158)
  block(pilot, vermilion, 5.96, 0.29, 0.88, 0, 0.069, 0, 0.105)
  // The door stays still while the outer pressure clamps close over the
  // cylinder on contact. Its recess leaves the whole cyan plane visible.
  const relief = joint(head, 'Pressure ring', 0, 0, 1.76)
  for (let n = 0; n < 12; n++) {
    const a = (n * tau) / 12
    block(
      relief,
      n % 3 ? vermilion : porcelain,
      0.813,
      0.236,
      0.253,
      2.07 * Math.sin(a),
      2.07 * Math.cos(a),
      0,
      0.072,
    ).rotation.z = -a
    block(
      relief,
      n % 3 ? brass : ember,
      0.459,
      0.067,
      0.107,
      2.123 * Math.sin(a),
      2.123 * Math.cos(a),
      0.118,
    ).rotation.z = -a
  }
  const running = sides.map((s, i) => {
    for (let k = 0; k < 2; k++)
      plate(
        lid,
        brass,
        [
          [0.415, 0.037],
          [1.359, 0.24],
          [1.183, 0.041],
          [0.451, -0.128],
        ],
        0.104,
        0,
        0.16 - 0.24 * k,
        0.254,
        s,
        0.026,
      )
    // Taper the red pilot to the steel point between the two rails.
    plate(
      pilot,
      enamel,
      [
        [0, -0.142],
        [1.93, -0.121],
        [2.61, -1.06],
        [0, -1.53],
      ],
      0.54,
      0,
      0,
      0.56,
      s,
    ).rotation.y = s * 0.39
    for (let k = 0; k < 5; k++) {
      const x = 0.25 + 0.426 * k
      const bar = block(
        pilot,
        k === 0 ? porcelain : black,
        0.213,
        1.21 - k * 0.102,
        0.215,
        s * x,
        -0.769 + 0.046 * k,
        0.895 - x * 0.378,
        0.049,
      )
      bar.rotation.set(-0.04, s * 0.39, s * 0.26)
    }
    rod(pilot, brass, 0.113, [0, -1.52, 1.02], [s * 2.5, -1.04, -0.015])
    dial(pilot, brass, 0.376, 0.28, s * 2.29, 0.033, 0.42)
    dial(pilot, white, 0.275, 0.14, s * 2.29, 0.033, 0.62)
    const bogie = wings[i]
    bogie.position.set(1.69 * s, 0, -0.52)
    block(bogie, teal, 2.12, 1.74, 3.21, 1.47 * s, 0.086, 0.2, 0.39)
    block(bogie, porcelain, 2.22, 0.651, 3.42, 1.52 * s, 0.8, 0.267, 0.229)
    block(bogie, vermilion, 2.36, 0.355, 3.51, 1.52 * s, 1.03, 0.267, 0.145)
    for (let k = 0; k < 3; k++) {
      const x = s * (0.88 + 0.56 * k)
      can(bogie, brass, 0.223, 0.275, 0.936, x, 1.42 + 0.26 * k, 0.136)
      can(bogie, black, 0.211, 0.211, 0.187, x, 1.76 + 0.26 * k, 0.136)
      can(bogie, brass, 0.261, 0.227, 0.098, x, 1.88 + 0.26 * k, 0.136)
    }
    const semaphore = joint(bogie, 'Semaphore', s * 1.51, 0.528, 0.82)
    plate(
      semaphore,
      enamel,
      [
        [-0.36, -0.16],
        [-0.31, 1.98],
        [0, 2.28],
        [0.31, 1.98],
        [0.36, -0.16],
      ],
      0.255,
      0,
      0,
      0,
    )
    block(semaphore, porcelain, 0.664, 0.37, 0.31, 0, 1.537, 0, 0.045)
    dial(semaphore, black, 0.392, 0.28, 0, 0.724, 0.139)
    dial(semaphore, ember, 0.269, 0.139, 0, 0.724, 0.303)
    const wheel = joint(bogie, 'Driver', s * 1.7, -0.58, 1.76)
    dial(wheel, graphite, 1.48, 1.09, 0, 0, 0, 24)
    dial(wheel, black, 1.264, 0.19, 0, 0, 0.564, 24)
    ring(wheel, 0x17bec1, 1.342, 0.214, 0, 0, 0.515)
    ring(wheel, porcelain, 1.39, 0.108, 0, 0, 0.666)
    ring(wheel, brass, 1.144, 0.077, 0, 0, 0.612)
    ring(wheel, ember, 1.069, 0.055, 0, 0, 0.718)
    for (let k = 0; k < 9; k++) {
      const a = (k * tau) / 9
      block(
        wheel,
        k % 3 ? vermilion : porcelain,
        0.272,
        0.986,
        0.245,
        0.744 * Math.sin(a),
        0.744 * Math.cos(a),
        0.614,
        0.054,
      ).rotation.z = -a
    }
    dial(wheel, brass, 0.53, 0.21, 0, 0, 0.694, 12)
    dial(wheel, graphite, 0.38, 0.201, 0, 0, 0.744, 10)
    dial(wheel, white, 0.211, 0.181, 0, 0, 0.797)
    dial(wheel, silver, 0.216, 0.199, 0, -0.746, 0.745)
    const link = joint(bogie, 'Coupling rod', s * 1.7, -0.58, 2.63)
    dial(link, brass, 0.338, 0.427, 0, 0, 0.084, 10)
    dial(link, graphite, 0.224, 0.2, 0, 0, 0.281, 6)
    dial(link, silver, 0.135, 0.12, 0, 0, 0.368, 6)
    // The rod slides into its sleeve at the crosshead as the crank
    // turns. The cab end stays behind the edge of the stomp target.
    const drawbar = joint(root, 'Piston', s * 1.704, -0.69, 1.934)
    block(drawbar, steel, 1.064, 0.446, 0.352, 0.5, 0, 0, 0.111)
    block(drawbar, porcelain, 1.026, 0.275, 0.392, 0.5, 0, 0, 0.093)
    block(drawbar, graphite, 0.47, 0.552, 0.528, 0.208, 0, 0, 0.133)
    block(drawbar, vermilion, 0.322, 0.566, 0.55, 0.199, 0, 0, 0.091)
    return { s, bogie, semaphore, wheel, link, drawbar }
  })
  const pin = new T.Vector3()
  const axis = new T.Vector3(1, 0, 0)
  return ({
    game,
    time,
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
    damage,
  }) => {
    const b = game.boss
    const t = b.phase
    const ko = b.defeated && b.contactAge >= 0
    const wheel = b.lastHit === b.wheelHit
    const launch = still ? 0 : pulse(t, 1, 35, 41, 70)
    const approach = 1 - rise(opening, 0.11, 0.73)
    const brake = pulse(opening, 0.43, 0.69, 0.73, 0.96)
    const chug = still ? 0 : Math.sin(time * 16)
    if (ko) {
      // Unseat the locomotive from the stomp point, shear the axles, then
      // let the pressure in the boiler toss the stack clear of the roof.
      const riseUp = still ? 1 : rise(b.collapse, 0, 0.34)
      const kick = Math.sin(Math.PI * riseUp)
      const mount = wheel ? 1 : riseUp
      root.position.set(
        b.impact.x * (1 - riseUp) + 1.4 * kick,
        0.26 + 4.64 * mount + 2.03 * kick - 1.6 * burst,
        -b.impact.z * (1 - riseUp) - 8.5 * riseUp,
      )
      root.rotation.set(
        T.MathUtils.lerp(-Math.PI / 2, -0.26, mount) - 0.34 * kick,
        0.58 * kick,
        (damage % 2 ? 1 : -1) * fall * 1.41,
      )
      root.scale.set(1.15 + 0.34 * mount, 1.15 + 0.34 * mount, 0.66 + 0.83 * mount)
    }
    const stand = rise(root.rotation.x, -1.5, -0.46)
    const flat = 1 - stand
    if (!ko && !b.wheel) {
      root.position.y +=
        stand * (0.73 + 0.091 * chug + 0.69 * load - 1.34 * drive - 0.74 * brake + 1.04 * hit)
      root.position.z +=
        stand *
        (0.72 - 1.94 * panic - 2.45 * load + 1.54 * drive - 8.8 * approach + 1.43 * brake - 1.43 * hit)
      root.position.x += stand * (-3.86 * approach + 0.66 * brake)
      root.rotation.z += stand * (0.33 * brake - 0.24 * drive - 0.4 * hit + 0.21 * recoil)
      root.rotation.y += stand * (0.76 * approach - 0.32 * brake)
      root.scale.multiplyScalar(1 + stand * (0.286 + 0.096 * over - 0.145 * panic))
    }
    const seat = still ? 0 : pulse(t - b.slamTick, 0, 7, 9, 38)
    const vent = flat * (1 - seat)
    relief.visible = flat > 0.01
    relief.rotation.z = 0.27 * seat + 0.18 * vent
    relief.position.z = 1.49 + 0.327 * vent
    relief.scale.setScalar(0.91 + 0.102 * vent)
    const returnShot = !!b.wheel?.returned
    const pop = returnShot ? 1 : 0
    head.rotation.x = stand * (0.12 * launch - 0.27 * hit + 0.18 * recoil)
    carriage.scale.z = Math.max(0.086, stand)
    carriage.scale.y = 1 - 0.23 * flat + 0.09 * chug * stand - 0.13 * brake
    stack.scale.x = stack.scale.z = 1 + 0.21 * stand
    stack.scale.y = Math.max(0.18, stand * (1.34 + 0.63 * brake + 0.076 * chug + 0.117 * load + 0.068 * over))
    stack.position.y = 1.67 + 4.2 * burst
    stack.rotation.z = 0.078 * chug * stand + 0.47 * hit - 2.45 * burst
    cab.rotation.set(0.16 * brake + 0.17 * recoil, 0, 0.07 * chug + 0.49 * hit)
    cab.position.y = 0.51 + 0.14 * launch - 0.44 * flat + 1.61 * burst
    const open = flat * rise(t, b.slamTick - 28, b.slamTick)
    lid.scale.y = 0.98 - 0.91 * open + 0.52 * close + 0.53 * load + 0.67 * hit + 0.59 * fall - 0.59 * pop
    lid.position.y = 1.38 - 0.24 * launch - 0.3 * drive + 0.34 * pop + 0.34 * open - 0.47 * fall
    lid.position.z = 2.026 - 1.04 * flat
    pupil.position.set(
      0.416 * aim * stand + 0.21 * aim * flat,
      -0.22 + 0.22 * open + 0.28 * pop,
      2.069 - 0.094 * seat,
    )
    // Extinguish the one-piece lamp with its pupil before the smokebox
    // separates. Its emissive lens has no individual rivets to scatter.
    lens.scale.setScalar(1 - 0.99 * rise(fall, 0.29, 0.88))
    lens.visible = fall < 0.88
    pupil.scale.setScalar(1 - 0.55 * pop - 0.36 * brake - 0.39 * open - 0.39 * seat - 0.97 * fall)
    pilot.scale.set(0.85 + 0.37 * stand, 0.86 + 0.35 * stand, 0.45 + 0.76 * stand)
    pilot.position.set(
      0,
      -1.61 - 0.21 * flat + 0.16 * launch - 0.29 * drive - 1.58 * burst,
      0.84 + 0.51 * flat + 0.74 * drive + 0.88 * brake,
    )
    pilot.rotation.x = 0.44 * load - 0.09 * chug - 0.63 * drive
    for (let i = 0; i < steam.length; i++) {
      const puff = steam[i]
      const f = (time * 1.54 + i / 3) % 1
      puff.visible = !still && stand > 0.66
      puff.position.set(Math.sin(4 * f + i) * 0.3, 2.1 + f * (1.64 + 2 * burst), -f * (1.37 + 3 * approach))
      puff.scale.setScalar((0.67 + 0.24 * over + 0.78 * burst) * Math.sin(Math.PI * f))
    }
    for (const { s, bogie, semaphore, wheel, link, drawbar } of running) {
      const spin = still ? 0 : s * (time * (4 + over * 2) + 11 * burst + 4.72 * brake)
      wheel.rotation.z = spin
      link.position.x = s * 1.7 + 0.746 * Math.sin(spin)
      link.position.y = -0.58 - 0.746 * Math.cos(spin)
      link.visible = burst < 0.25
      const broken = damage >= (s > 0 ? 1 : b.pips - 1)
      semaphore.rotation.z =
        -s *
        (0.55 +
          0.72 * launch +
          0.94 * brake +
          0.61 * drive +
          0.35 * pop +
          1.24 * Number(broken) +
          0.65 * fall)
      semaphore.scale.y = 1 + 0.22 * over - 0.31 * Number(broken)
      // Let the engine settle into the two lower wheel colliders. Never
      // move the axle relative to the grip solved by flywheelView.
      if (!b.wheel) {
        bogie.position.x += s * (0.22 * launch + 0.29 * load + 0.33 * drive + 0.52 * hit + 4.91 * burst)
        bogie.position.y += 0.36 * launch + 0.91 * load - 1.13 * drive + 0.49 * recoil + 1.15 * burst
        bogie.rotation.z +=
          s * (0.29 * load - 0.39 * drive + 0.37 * hit + 0.43 * fall) - stand * bogie.rotation.z * 0.38
        bogie.rotation.y += s * (0.29 * launch - 0.39 * drive + 0.46 * fall)
        bogie.position.x = T.MathUtils.lerp(bogie.position.x, s * 1.43, flat)
        bogie.position.y = T.MathUtils.lerp(bogie.position.y, 0.37, flat)
        bogie.position.z = T.MathUtils.lerp(bogie.position.z, -0.39 - 0.17 * seat, flat)
        bogie.scale.set(1 - 0.31 * flat, 1 - 0.31 * flat, 1 - 0.46 * flat)
        bogie.rotation.z *= stand
      }
      bogie.updateMatrix()
      drawbar.position.z = 1.934 - flat * 1.39
      pin.copy(link.position).applyMatrix4(bogie.matrix).sub(drawbar.position)
      drawbar.visible = burst < 0.25
      drawbar.scale.set(pin.length(), 1 - 0.22 * flat, 1 - 0.31 * flat)
      // Each rod has a symmetric cross-section, so mirror the driver's
      // local X direction on the left. This prevents a roll at dead centre.
      drawbar.scale.x *= s
      drawbar.quaternion.setFromUnitVectors(axis, pin.normalize().multiplyScalar(s))
    }
  }
}
