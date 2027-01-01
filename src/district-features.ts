import * as T from 'three'
import { add, box, black, steel, copper, metal, bright, drum, hoop, tau } from './geometry.ts'
import type { Surface } from './course.ts'
import type { Game } from './sim.ts'
import { loft } from './loft.ts'

const brass = metal(0xe4a43b, 0.72, 0.24),
  nickel = metal(0x9caec9, 0.65, 0.25)
const verdigris = metal(0x10625c, 0.52, 0.33),
  violet = metal(0x472962, 0.53, 0.26)
const amber = bright(0xffbf59, 1.3),
  aqua = bright(0x70fffb, 1.04)
const green = bright(0x4bfab1, 0.89),
  blue = bright(0x7187ff, 1.2)
const blackHole = bright(0x040311)
const ruby = bright(0xff5372, 1.17)

function arc(
  g: T.Group,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  start: number,
  angle: number,
) {
  const mesh = add(g, new T.Mesh(new T.TorusGeometry(r, t, 6, 40, angle), m), x, y, -z)
  mesh.rotation.z = start
}

// A vaulted bus hall. Both departure boards sit above the highest arc of
// the crew and leave the title, jump signs and race lamps in the foreground.
export function exchange(g: T.Group) {
  for (const [x, y, z] of [
    [-3.38, 15, 80],
    // Keep the bottom of the clock above the camera on the jump to Warp Split.
    [-3.38, 26, 160],
    // The airborne Overclock exit needs the entire sightline to the train.
    [-3.38, 19.5, 461],
  ]) {
    for (let i = 0; i < 3; i++) {
      const dz = z - 11 * i
      arc(g, verdigris, x, y + 5, dz, 20, 0.71, 0, Math.PI)
      arc(g, brass, x, y + 5, dz, 19.46, 0.21, 0, Math.PI)
      arc(g, aqua, x, y + 5, dz, 19.25, 0.069, 0, Math.PI)
      for (const side of [-1, 1]) {
        const tx = x + side * 20
        drum(g, verdigris, 0.88, 40, 0, 12).position.set(tx, y - 15, -dz)
        for (const h of [-4, 3.8, 5]) drum(g, brass, 1.12, 0.4, 0, 16).position.set(tx, y + h, -dz)
        box(g, amber, 0.14, 18, 0.15, tx - side * 0.9, y - 4, -dz)
      }
      for (let j = 1; j < 12; j++) {
        const a = (j * Math.PI) / 12
        box(g, brass, 0.23, 0.23, 11, x + 20 * Math.cos(a), y + 5 + 20 * Math.sin(a), -dz + 5.5)
      }
    }
    const cy = y + 17.6
    box(g, steel, 34, 2, 1.3, x, cy, -z)
    for (const side of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const tx = x + side * (7 + i * 1.1)
        box(g, i % 2 ? brass : verdigris, 0.9, 1.56, 0.36, tx, cy, -z + 0.7)
        box(g, i % 3 ? amber : aqua, 0.38, 0.38, 0.17, tx, cy, -z + 0.96)
      }
    const dial = drum(g, black, 6.1, 1, 0, 48)
    dial.position.set(x, cy, -z + 1)
    dial.rotation.x = Math.PI * 0.5
    for (const [r, t, m] of [
      [6.2, 0.44, brass],
      [5.75, 0.066, amber],
      [5.44, 0.18, verdigris],
      [4.43, 0.075, brass],
      [3.77, 0.074, aqua],
      [1.44, 0.29, copper],
    ] as const)
      hoop(g, m, r, t, 0, false).position.set(x, cy, -z + 1.56)
    for (let i = 0; i < 60; i++) {
      const a = (tau * i) / 60
      box(
        g,
        i % 5 ? nickel : amber,
        i % 5 ? 0.092 : 0.28,
        i % 5 ? 0.43 : 1.04,
        0.21,
        x + Math.sin(a) * 4.9,
        cy + Math.cos(a) * 4.9,
        -z + 1.66,
      ).rotation.z = -a
    }
    for (const [angle, r, m] of [
      [0.92, 4.36, aqua],
      [-0.93, 3.12, amber],
    ] as const) {
      box(
        g,
        m,
        0.29,
        r,
        0.28,
        x + Math.sin(angle) * r * 0.5,
        cy + Math.cos(angle) * r * 0.5,
        -z + 1.99,
      ).rotation.z = -angle
    }
    hoop(g, brass, 0.54, 0.27, 0, false).position.set(x, cy, -z + 2)
  }
}

function helix(
  g: T.Group,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  turns: number,
  height: number,
  t: number,
) {
  const path = Array.from({ length: turns * 18 + 1 }, (_, i) => {
    const a = (tau * i) / 18
    return new T.Vector3(x + r * Math.sin(a), y - (height * i) / (turns * 18), -z + r * Math.cos(a))
  })
  add(g, new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path), turns * 20, t, 7, false), m))
}

function inductor(g: T.Group, s: Surface) {
  const { x, y, z, r } = s
  const large = s.id.startsWith('coil')
  const stem = large ? 8.6 : 6.5
  helix(g, copper, x, y - 1.6, z, r * 0.72, 5, stem, 0.39)
  helix(g, green, x, y - 1.72, z, r * 0.82, 5, stem, 0.045)
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    box(
      g,
      verdigris,
      0.58,
      stem,
      0.45,
      x + Math.sin(a) * r * 0.48,
      y - 1.87 - stem * 0.5,
      -z + Math.cos(a) * r * 0.48,
    ).rotation.y = a
    const radius = r - 0.46
    const dx = x + radius * Math.sin(a),
      dz = -z + radius * Math.cos(a)
    box(g, brass, 0.41, 0.83, 0.5, dx, y - 0.31, dz, 0.08).rotation.y = a
    drum(g, black, 0.107, 0.04, 0, 6).position.set(dx, y + 0.12, dz)
    if (!large) {
      // Eight leaf-shaped printed windings let the pilot distinguish
      // receiving pads from the gold launch pads across a gap.
      for (const side of [-1, 1]) {
        const da = a + side * 0.31
        const loop = hoop(g, green, r * 0.29, 0.037)
        loop.scale.set(0.39, 1.14, 1)
        loop.position.set(x + Math.sin(da) * r * 0.46, y + 0.046, -z + Math.cos(da) * r * 0.46)
        loop.rotation.order = 'YXZ'
        loop.rotation.y = da
      }
    }
  }
  hoop(g, brass, r - 0.16, 0.117).position.set(x, y - 0.04, -z)
  hoop(g, large ? amber : aqua, r - 0.32, 0.053).position.set(x, y + 0.046, -z)
  drum(g, steel, r * 0.86, 0.64, 0, 32).position.set(x, y - stem - 1.92, -z)
}

// The service caps either bleed coolant or drive a resonator under the
// keyboard. Each cap has an uninterrupted flat contact patch inside its rim.
export function discFittings(g: T.Group, s: Surface, level: Game['level']) {
  const { x, y, z, r } = s
  if (level === 'volta') inductor(g, s)
  if (level === 'maxwell' && s.id.startsWith('bleed')) {
    hoop(g, copper, r - 0.28, 0.21).position.set(x, y - 0.11, -z)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6
      box(
        g,
        nickel,
        0.24,
        0.046,
        r * 0.77,
        x + Math.sin(a) * r * 0.45,
        y + 0.029,
        -z + Math.cos(a) * r * 0.45,
        0.02,
      ).rotation.y = a
    }
    hoop(g, aqua, r * 0.24, 0.082).position.set(x, y + 0.07, -z)
    for (let i = 0; i < 6; i++)
      hoop(g, i === 2 ? aqua : steel, r * 0.75, 0.16).position.set(x, y - 1.37 - i * 0.34, -z)
  }
  if (level === 'fermi') {
    drum(g, copper, r - 0.1, 2.4, 0, 32).position.set(x, y - 1.46, -z)
    for (const h of [-0.24, -2.61]) {
      hoop(g, brass, r - 0.05, 0.185).position.set(x, y + h, -z)
      hoop(g, aqua, r - 0.02, 0.071).position.set(x, y + h + 0.15, -z)
    }
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12
      const dx = x + Math.sin(a) * r,
        dz = -z + Math.cos(a) * r
      drum(g, nickel, 0.074, 2.28, 0, 8).position.set(dx, y - 1.41, dz)
      box(g, black, 0.26, 0.56, 0.27, dx, y - 1.31, dz).rotation.y = a
    }
  }
  if (level === 'blackwell') {
    // A dish of segmented, swept fins. The pale rim is the true diameter.
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12
      const edge = r * 0.78
      const petal = box(
        g,
        i % 2 ? nickel : steel,
        0.33 * r,
        0.26,
        r * 0.58,
        x + Math.sin(a) * edge,
        y - 1.21,
        -z + Math.cos(a) * edge,
        0.096,
      )
      petal.rotation.order = 'YXZ'
      petal.rotation.set(-0.58, a, 0.18)
      box(
        g,
        i % 3 ? blue : amber,
        0.21 * r,
        0.13,
        0.16,
        x + Math.sin(a) * r,
        y - 0.88,
        -z + Math.cos(a) * r,
      ).rotation.y = a
    }
    for (const h of [-1.96, -2.93]) hoop(g, violet, r * 0.69, 0.28).position.set(x, y + h, -z)
    hoop(g, amber, r - 0.24, 0.068).position.set(x, y + 0.014, -z)
  }
}

function pipes(g: T.Group, x: number, y: number, z: number) {
  for (let i = -5; i <= 5; i++) {
    const height = 10 + 8 * Math.cos(i * 0.48) + 2 * Math.cos(i * 1.92)
    const tx = x + 1.42 * i
    drum(g, brass, 0.63, height + 12, 0, 16).position.set(tx, y + height / 2 - 6, -z)
    for (const [offset, m] of [
      [0, copper],
      [-0.35, amber],
      [-3, steel],
      [-7, copper],
    ] as const)
      drum(g, m, 0.74, 0.19, 0, 16).position.set(tx, y + height + offset, -z)
    box(g, black, 0.75, 1.7, 0.14, tx, y + height - 2, -z + 0.59)
    for (let j = 0; j < 4; j++)
      box(g, amber, 0.064, 1.2, 0.14, tx + 0.15 * (j - 1.5), y + height - 2, -z + 0.68)
  }
}

function prismGate(g: T.Group, x: number, y: number, z: number) {
  for (const sign of [-1, 1]) {
    const tx = x + sign * 16
    for (let j = 0; j < 3; j++) {
      const px = tx + sign * j * 1.48
      const h = y + 11 + j * 1.7
      box(g, violet, 1.32, 38, 1.32, px, h - 19, -z)
      box(g, j === 1 ? ruby : aqua, 0.17, 31, 0.14, px, h - 16, -z + 0.72)
      for (const dy of [-1, -2, -9]) box(g, brass, 1.61, 0.3, 1.61, px, h + dy, -z)
      const beam = box(
        g,
        j === 1 ? nickel : brass,
        0.31,
        Math.hypot(16 + 1.48 * j, 11),
        0.5,
        (px + x) * 0.5,
        h + 5.5,
        -z,
      )
      beam.rotation.z = sign * Math.atan2(16 + 1.48 * j, 11)
    }
    for (let j = 0; j < 7; j++) {
      const gem = add(
        g,
        new T.Mesh(new T.OctahedronGeometry(1), j % 2 ? nickel : violet),
        x + sign * (4 + j * 1.6),
        y + 20 - j * 0.93,
        -z,
      )
      gem.scale.set(0.72, 2.1 + j * 0.41, 0.72)
      gem.rotation.y = 0.72
      box(g, j % 2 ? ruby : aqua, 0.068, 2.33 + j * 0.28, 0.08, gem.position.x, y + 20 - j * 0.93, -z + 0.63)
    }
  }
  hoop(g, brass, 2.01, 0.22, 0, false).position.set(x, y + 21, -z + 1)
  hoop(g, aqua, 1.72, 0.083, 0, false).position.set(x, y + 21, -z + 1)
}

function lattice(g: T.Group, s: Pick<Surface, 'x' | 'y' | 'z'>, side: number) {
  // A ribbon of inverted stair treads comes back on itself, outside
  // both the chute and its lateral cut. Only the lit wings are solid.
  const count = 38
  const at = (i: number, edge: number) => {
    const a = (i * tau) / count
    const r = 6 + edge * Math.cos(a * 0.5)
    return new T.Vector3(
      s.x + side * (22 + r * Math.cos(a)),
      s.y + 5 + 4 * Math.sin(2 * a) + edge * Math.sin(0.5 * a),
      -s.z + 11 * Math.sin(a),
    )
  }
  for (let i = 0; i < count; i++) {
    const center = at(i, 0)
    const step = box(g, i % 4 ? steel : violet, 3.5, 0.51, 1.31, center.x, center.y, center.z)
    step.rotation.set(
      0.55 * Math.cos((i * 2 * tau) / count),
      (-i * tau) / count,
      (i * Math.PI) / count,
      'YXZ',
    )
  }
  for (const sign of [-1, 1]) {
    const path = Array.from({ length: count + 1 }, (_, i) => at(i, sign * 1.76))
    add(
      g,
      new T.Mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(path), 80, 0.077, 6, false),
        sign < 0 ? ruby : blue,
      ),
    )
  }
}

export function fittings(g: T.Group, game: Game) {
  const { level, course: c } = game
  if (level === 'fermi') {
    for (const [x, y, z] of [
      [-16, 3, 58],
      [16, 8, 105],
      [-16, 11, 147],
      [16, 16, 268],
      [-21, 18, 445],
      [21, 17, 489],
      [-18, 16, 686],
      [17, 21, 747],
    ])
      pipes(g, x, y, z)
  }
  if (level === 'ada') {
    for (const id of ['sky', 'flare', 'blue', 'spillway', 'join1', 'hub0', 'hub1']) {
      const s = c.terrain.find((q) => q.id === id)!
      prismGate(g, 0, s.y, s.z)
    }
  }
  if (level === 'turing') {
    for (const [i, s] of c.slides!.entries()) {
      lattice(g, s, i % 2 ? -1 : 1)
    }
  }
  if (level === 'blackwell') {
    // Nested paths of the accretion disc around the switching fabric.
    for (const [x, y, z] of [
      [-29, 23, 85],
      [30, 35, 371],
      [-29, 36, 578],
      [34, 49, 708],
    ]) {
      const shade = blackHole
      const core = add(g, new T.Mesh(new T.SphereGeometry(9, 32, 20), shade), x, y, -z)
      core.scale.y = 0.98
      hoop(g, amber, 9.3, 0.24, 0, false).position.set(x, y, -z)
      for (let j = 0; j < 8; j++) {
        const r = 10 + j * 0.91
        loft(g, [amber, copper, blue, brass][j % 4], 80, 1, (i, k) => {
          const a = (i * tau) / 80
          const radius = r + k * (0.22 + 0.24 * Math.cos(3 * a + j))
          return [
            x + radius * Math.sin(a),
            y + radius * (0.18 * Math.sin(a) + 0.21 * Math.cos(a)),
            z - radius * Math.cos(a),
          ]
        })
      }
    }
  }
}

// Local coordinates of the readout rack. Keep the 32 sockets, the name
// plaque and the final two rows of the checkerboard clear of the dressing.
export function receiver(g: T.Group, level: Game['level'], lamp: T.Material) {
  for (const side of [-1, 1]) {
    const x = side * 8.46
    switch (level) {
      case 'tesla':
      case 'maxwell': {
        const coolant = level === 'maxwell'
        for (let i = 0; i < 3; i++) {
          const r = 0.33 + i * 0.04,
            dx = x + side * (i * 0.91 - 0.45)
          const line = [
            [-0.2, 5],
            [0, 5.1],
            [2, 5.6],
            [3.6 + i * 0.8, 4.2],
            [3.8 + i * 0.8, 2],
            [3.8 + i * 0.8, -1],
            [3 + i * 0.8, -2.36],
            [0, -3.15],
            [-2, -3.15],
          ]
          const path = new T.CatmullRomCurve3(line.map(([y, z]) => new T.Vector3(dx, y, z)))
          add(g, new T.Mesh(new T.TubeGeometry(path, 34, r, 10, false), coolant && i !== 1 ? lamp : copper))
          for (const j of [1, 4, 7]) {
            const band = drum(g, coolant ? steel : brass, r + 0.115, 0.43, 0, 12)
            band.position.copy(path.points[j])
            band.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), path.getTangent(j / 8))
          }
        }
        break
      }
      case 'ampere':
      case 'pascal': {
        const hot = level === 'ampere'
        for (const z of [-1.6, 4]) {
          box(g, black, 1.52, 10, 1.56, x, 2.1, z, 0.23)
          for (let i = 0; i < 7; i++) {
            const h = i * 1.35 - 0.8
            box(g, hot ? copper : brass, 1.63, 0.93, 1.67, x, h, z, 0.09)
            box(g, hot ? lamp : black, 1.29, 0.17, 1.79, x, h, z).rotation.z = side * 0.37
          }
          box(g, steel, 2.08, 0.7, 2.06, x, 7.99, z, 0.086)
        }
        box(g, hot ? copper : brass, 1.32, 0.82, 8.75, x, 7.97, 1.2)
        box(g, lamp, 0.34, 0.23, 7, x - side * 0.69, 7.93, 1.2)
        if (hot) {
          for (let j = 0; j < 3; j++) {
            const dx = x + side * (1.15 + j * 0.69)
            drum(g, lamp, 0.29, 13, 0, 10).position.set(dx, -1, 1.4)
            drum(g, black, 0.36, 1.72, 0, 12).position.set(dx, 6.1, 1.4)
            drum(g, brass, 0.44, 0.28, 0, 12).position.set(dx, 5.31, 1.4)
          }
        } else drum(g, nickel, 0.72, 8, 0, 24).position.set(x, 3.8, 1.24)
        break
      }
      case 'kepler':
      case 'blackwell': {
        const ice = level === 'kepler'
        const angle = side > 0 ? -0.44 : Math.PI - 0.91
        for (const [r, m] of [
          [8.9, steel],
          [9.4, ice ? copper : violet],
          [8.46, lamp],
        ] as const)
          arc(g, m, 0, 0.7, -0.85, r, m === lamp ? 0.089 : 0.4, angle, 1.35)
        for (let i = 0; i < 8; i++) {
          const a = i * 0.142 - 0.22
          const dx = Math.cos(a) * side * 9.15,
            h = 0.7 + 9.15 * Math.sin(a)
          box(g, ice ? nickel : brass, 1.62, 0.49, 1.15, dx, h, 0.85, 0.08).rotation.z = side * a
          if (ice) {
            const crystal = add(
              g,
              new T.Mesh(new T.OctahedronGeometry(1), i % 2 ? steel : nickel),
              dx + side * 1.5,
              h,
              1.68,
            )
            crystal.scale.set(0.55, 1.7 + Math.sin(i) * 0.7, 0.83)
            crystal.rotation.z = side * 0.32
          } else hoop(g, lamp, 0.21, 0.062, 0, false).position.set(dx, h, 1.48)
        }
        break
      }
      case 'fermi':
      case 'volta': {
        const keys = level === 'fermi'
        for (let i = 0; i < 4; i++) {
          const dx = x + side * i * 0.93
          const height = keys ? 3.5 + i * 1.43 : 5.72
          drum(g, keys ? brass : verdigris, 0.43, height + 2, 0, 20).position.set(dx, height / 2 - 1, 2.3)
          for (const h of [height, height - 0.37, 1])
            drum(g, h === height ? lamp : copper, 0.49, 0.21, 0, 16).position.set(dx, h, 2.3)
          if (keys) box(g, black, 0.46, 1.12, 0.17, dx, height - 1.3, 2.66)
          else helix(g, copper, dx, height - 1, 2.3, 0.46, 6, 3.6, 0.12)
        }
        break
      }
      case 'rubin':
      case 'hopper':
        for (let j = 0; j < 3; j++) {
          const h = 1 + j * 1.77
          box(g, black, 0.7, 0.71, 10, x + side * j * 0.46, h, 0.41)
          box(g, j === 1 ? amber : lamp, 0.81, 0.16, 10.12, x + side * j * 0.46, h, 0.41)
        }
        for (const z of [-1.6, 4.6]) {
          box(g, steel, 0.74, 8, 1, x + side, 2.55, z)
          hoop(g, brass, 1.45, 0.27, 0, false).position.set(x + side, 6, z)
          hoop(g, lamp, 1.17, 0.094, 0, false).position.set(x + side, 6, z)
        }
        break
      case 'ada':
      case 'turing':
        for (let j = 0; j < 4; j++) {
          const gem = add(
            g,
            new T.Mesh(new T.OctahedronGeometry(1), j % 2 ? nickel : violet),
            x + side * j * 0.81,
            2.43,
            3.9 - j * 1.48,
          )
          gem.scale.set(0.97, 3.4 + 0.84 * j, 0.95)
          gem.rotation.z = -side * 0.22
          box(
            g,
            j % 2 ? aqua : lamp,
            0.088,
            4.6 + j,
            0.16,
            gem.position.x,
            2.43,
            gem.position.z + 0.77,
          ).rotation.z = gem.rotation.z
        }
        break
    }
  }
}
