import * as T from 'three'
import { tau } from './geometry.ts'
import { contact } from './arena-joints.ts'
import { blastTick, lockTick } from './boss.ts'
import {
  type Performance,
  joint,
  box,
  bulb,
  disk,
  gem,
  panel,
  path,
  rim,
  tube,
  paint,
  lamp,
  ink,
  gilt,
  sides,
  pi,
  sin,
  cos,
  rise,
  pulse,
  type Rig,
  cues,
} from './headliner-art.ts'

// A lensed event horizon painted into the throat, using the same clock as
// the moving lock. The centre stays pitch black until the instant of fire.
export const eventHorizon = `
if(coat.z > 4.5) {
  vec2 e = localPoint.xy*.47;
  float r = length(e);
  float sweep = atan(e.y,e.x+.0001) + r*6. - optics.x;
  float ooze = sin(4.*sweep) + .47*sin(11.*sweep) + .19*cos(18.*sweep);
  float shade = r + .057*ooze;
  float lip = .54 - .35*optics.y + .28*optics.z;
  float eclipse = smoothstep(lip-.026,lip+.022,shade);
  float glow = (1.-smoothstep(.0,.14,abs(shade-lip)))*eclipse;
  vec3 arcColor = mix(vec3(1.,.112,.018),vec3(.99,.004,.094),optics.y);
  vec3 band = arcColor*(.5+.25*ooze+.29*sin(shade*22.+sweep*3.));
  outgoingLight = vec3(.001,.0006,.004) + band*eclipse;
  outgoingLight += (glow+.26*glow*ooze)*vec3(2.,.84,.12);
  outgoingLight += vec3(1.5,.38,.04)*exp(-9.*r)*optics.y;
}
#include <opaque_fragment>`

// Blackout. A deep-space anglerfish whose stomach has collapsed into a
// black hole. Its bait, spines and orbital debris all pitch into the mouth.
export function blackout({ core, head, banks }: Rig, optics: T.Vector4): Performance {
  const plum = paint(0x501b67, 0.46, 0.29),
    black = paint(0x100d22, 0.57, 0.23),
    red = paint(0xc01032)
  const voidGlass = paint(0x040115, 0.13, 0.43, 5)
  const ember = lamp(0xff4a05),
    sun = lamp(0xffb312),
    ruby = lamp(0xf70b4d),
    teeth = paint(0xffdea8, 0.52, 0.23)
  bulb(head, black, 0, 0.4, -0.92, 3.54, 3.01, 2.38, 28)
  bulb(head, plum, 0, 0.44, 0.28, 3.22, 2.94, 1.39, 24)
  disk(head, ink, 0, 0, 1.34, 2.84, 0.92, 32)
  rim(head, red, 0, 0, 1.76, 2.48, 0.26, false, 36)
  disk(head, voidGlass, 0, 0, 1.88, 2.32, 0.08, 48)
  const hunger = joint(head, 0, 0, 2.03)
  rim(hunger, ember, 0, 0, 0, 2.02, 0.08, false, 42)
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18
    gem(hunger, i % 3 ? ruby : sun, 1.85 * sin(a), 1.85 * cos(a), 0, 0.22, 0.33, 0.13, -a + 0.36)
  }
  const jaws = sides.map((s) => {
    const jaw = joint(head, 0, 0, 2.09)
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.284
      const x = 2.57 * sin(a),
        y = s * 2.39 * cos(a)
      const long = i === 3 || i === -3
      box(jaw, i % 2 ? plum : black, 0.79, 0.64, 0.65, x, y, 0, 0.113).rotation.z = -a * s
      box(jaw, gilt, 0.49, 0.11, 0.08, x * 1.042, y * 1.042, 0.351).rotation.z = -a * s
      const spike = tube(
        jaw,
        teeth,
        0.844 * x,
        0.82 * y,
        0.26,
        0.04,
        long ? 1.18 : 0.68,
        long ? 0.34 : 0.24,
        6,
      )
      spike.rotation.z = -a * s + (s < 0 ? pi : 0)
      spike.rotation.x = -s * 0.12
    }
    return { s, jaw }
  })
  // A fishing light suspended in front of the dorsal armour.
  const lure = joint(head, 0, 2.77, -0.41)
  path(
    lure,
    gilt,
    [
      [0, 0, 0],
      [0.11, 1.46, 0.21],
      [0.83, 2.53, 1.32],
      [1.68, 2.66, 2.47],
      [2.12, 1.69, 3.12],
    ],
    0.17,
    0.085,
    22,
  )
  bulb(lure, red, 2.12, 1.69, 3.12, 0.33)
  bulb(lure, sun, 2.12, 1.39, 3.12, 0.54)
  rim(lure, ember, 2.12, 1.34, 3.12, 0.54, 0.07, true)
  const fins = banks.map((fin, i) => {
    const s = i ? 1 : -1
    const eyes = joint(head, s * 1.85, 2.23, 1.34)
    panel(
      eyes,
      ink,
      s,
      [
        [-1.31, -0.02],
        [-0.65, -0.61],
        [0.64, -0.33],
        [1.62, 1.24],
        [0.14, 0.91],
      ],
      0.51,
      0.53,
      0.109,
    )
    panel(
      eyes,
      ember,
      s,
      [
        [-0.96, 0.14],
        [-0.58, -0.34],
        [0.39, -0.07],
        [1.11, 0.85],
        [0.21, 0.66],
      ],
      1.07,
      0.15,
      0.057,
    )
    gem(eyes, sun, 0.18 * s, 0.21, 1.27, 0.62, 0.34, 0.087, s * 0.36)
    gem(eyes, ink, 0.12 * s, 0.18, 1.36, 0.108, 0.379, 0.071, s * 0.16)
    panel(
      eyes,
      gilt,
      s,
      [
        [-1.41, 0.03],
        [-0.88, 0.44],
        [0.39, 1.05],
        [1.81, 1.73],
        [1.21, 0.91],
        [0.41, 0.77],
      ],
      1.23,
      0.18,
      0.063,
    )
    panel(
      eyes,
      red,
      s,
      [
        [-1.31, 0.27],
        [-0.54, 1.21],
        [1.52, 1.6],
        [0.21, 1.05],
      ],
      0.81,
      0.35,
      0.052,
    )
    fin.position.set(2.53 * s, -0.06, -0.66)
    for (let k = 0; k < 4; k++) {
      const y = 1.73 - k * 0.93
      const tip = 3.97 - 0.31 * k
      panel(
        fin,
        black,
        s,
        [
          [0, y - 0.74],
          [0.52, y + 0.24],
          [tip, y + 1.47 - 0.68 * k],
          [tip - 0.6, y + 0.37 - 0.53 * k],
          [1.41, y - 0.84],
        ],
        -0.71 - k * 0.27,
        0.42,
        0.074,
      )
      panel(
        fin,
        k % 2 ? gilt : red,
        s,
        [
          [0.25, y - 0.23],
          [0.59, y + 0.08],
          [tip - 0.42, y + 1.25 - 0.64 * k],
          [1.42, y - 0.52],
        ],
        -0.23 - k * 0.27,
        0.078,
        0.041,
      )
      gem(fin, ruby, s * 0.69, y - 0.41, 0.17, 0.148, 0.57, 0.14, -s * 0.44)
    }
    for (let j = 0; j < 3; j++) {
      const y = 1.05 - j * 0.76
      const gill = 2.95 - 0.17 * j
      gem(head, gilt, gill * s, y, 1.21, 0.61, 0.41, 0.42, 0.42 * s)
      gem(head, ruby, gill * s, y, 1.58, 0.42, 0.24, 0.18, 0.42 * s)
    }
    return { s, fin, eyes, clear: contact(fin) }
  })
  // Vertebrae follow each other in a curved wake. The split tail breaks
  // the outline on one side only, even when the head is looking straight on.
  let previous = head
  const spine = Array.from({ length: 5 }, (_, i) => {
    const bone = joint(previous, i ? 1.28 : 2.22, i ? 0.19 : -0.34, i ? 0 : -2.18)
    previous = bone
    const r = 1.73 - 0.26 * i
    bulb(bone, black, 0, 0, 0, 1.61, r, r)
    rim(bone, i % 2 ? ember : gilt, 0.17, 0, 0, r, 0.119, false, 16).rotation.y = pi / 2
    panel(
      bone,
      red,
      1,
      [
        [-0.92, r * 0.76],
        [-0.17, r + 0.64],
        [0.83, r + 0.87],
        [0.43, r * 0.7],
      ],
      -0.16,
      0.32,
      0.073,
    )
    if (i === 4) {
      for (const s of sides) {
        panel(
          bone,
          plum,
          1,
          [
            [0, 0],
            [0.57, s * 0.88],
            [2.71, s * 1.77],
            [1.81, s * 0.43],
            [0.37, 0],
          ],
          -0.25,
          0.53,
          0.067,
        )
        panel(
          bone,
          gilt,
          1,
          [
            [0.19, 0],
            [2.44, s * 1.54],
            [1.67, s * 0.41],
          ],
          0.33,
          0.142,
          0.03,
        )
      }
    }
    return bone
  })
  const belt = joint(core, 0, -0.29, 0)
  const orbit = joint(belt)
  rim(orbit, ember, 0, 0, 0, 4.87, 0.067, true, 60)
  rim(orbit, sun, 0, 0, 0, 5.55, 0.039, true, 60)
  for (let i = 0; i < 29; i++) {
    const a = (i * tau) / 29,
      r = 4.2 + 1.61 * ((i * 0.618) % 1)
    const size = 0.13 + 0.23 * ((i * 0.31) % 1)
    const rock = gem(
      orbit,
      i % 5 ? plum : gilt,
      r * sin(a),
      0.21 * sin(i * 27),
      r * cos(a),
      size,
      size * 0.72,
      size * 1.73,
    )
    rock.rotation.set(a, i * 1.63, i * 9.1)
    box(orbit, i % 3 ? ruby : ember, 0.47, 0.093, 0.13, r * sin(a), 0, r * cos(a)).rotation.y = a
  }
  return (g, t, still) => {
    const { b, phase, intro, ko, load, press, hit, recoil, aim, side, panic, last, blink, injured } = cues(
      g,
      still,
    )
    const burst = still ? 0 : 1 - rise(b.age - b.lastBlast, 0, 38)
    const dive = 1 - rise(intro, 1, 69)
    const snap = pulse(intro, 34, 72, 81, 114)
    const charging = rise(phase, lockTick - 21, blastTick - 6)
    const shut = rise(ko, 0.12, 0.54)
    const sink = rise(ko, 0.41, 0.76)
    const bite = Math.max(press, burst)
    const draw = Math.max(charging, load, snap)
    const track = T.MathUtils.lerp(aim, T.MathUtils.clamp(b.lock.x / 8, -1, 1), b.phase ? 1 : burst)
    const drift = sin(t * 1.8)
    const yaw = 0.29 * track + 0.13 * drift - 0.38 * side * hit
    core.scale.setScalar(
      (1.11 + 0.046 * draw + 0.039 * last - 0.12 * panic - 0.09 * dive) * (1 - 0.97 * sink),
    )
    core.position.set(
      track * 2.23 + 1.31 * drift - 1.6 * side * hit,
      4.74 + 0.21 * cos(t * 3.6) - 0.32 * draw + 0.74 * hit - 0.26 * recoil + 1.63 * panic,
      -9.41 - 2.57 * panic + 0.96 * draw - 1.6 * burst - 6.2 * dive,
    )
    core.rotation.set(
      -0.3 - 0.18 * draw + 0.24 * bite - 0.23 * hit,
      yaw * (1 - sink),
      -0.12 * drift - 0.17 * track + 0.27 * side * hit + 2.32 * dive + 5.23 * sink,
    )
    head.rotation.set(0, 0, 0.12 * drift)
    head.scale.y = 1 + 0.069 * draw - 0.17 * bite
    optics.set(t * 2.4 + 3.4 * draw + 9.7 * sink, Math.max(charging, load), shut, 0)
    hunger.rotation.z = t * 0.83 + draw * 1.8 + shut * 11.4
    hunger.scale.setScalar(1 - 0.17 * draw - 0.33 * sink)
    lure.rotation.set(
      0.14 * drift + 0.39 * draw - 0.37 * bite,
      0.34 * sin(t * 3.96),
      0.27 + 0.25 * drift + 0.91 * hit - 1.63 * shut - 0.057 * injured,
    )
    lure.scale.y = 0.69 - 0.14 * draw
    for (const { s, jaw } of jaws) {
      jaw.position.y = s * (0.11 + 0.18 * drift + 0.47 * draw - 0.65 * bite + 0.49 * hit - 0.49 * shut)
      jaw.rotation.x = s * (-0.36 * draw + 0.16 * bite + 0.13 * hit)
      jaw.rotation.z = s * 0.121 * hit
    }
    core.updateMatrix()
    for (const { s, fin, eyes, clear } of fins) {
      fin.position.set(s * (2.51 + 0.46 * draw + 0.33 * panic), 0.41 + 0.34 * recoil, -0.66)
      fin.rotation.set(
        0.12 * drift,
        s * (0.42 + 0.39 * draw - 0.61 * bite + 0.72 * hit),
        s * (0.19 * drift + 0.32 * draw - 0.24 * bite - 0.34 * recoil - 0.85 * shut),
      )
      fin.scale.setScalar(1 + 0.09 * last - 0.36 * sink - 0.19 * shut - 0.29 * dive)
      clear(b, core.matrix)
      eyes.position.y = 2.26 + 0.26 * draw + 0.21 * hit - 0.77 * shut
      eyes.scale.y = Math.max(0.083, 1 - 0.7 * blink - 0.41 * draw - 0.77 * shut)
      eyes.rotation.z = s * (0.31 * draw - 0.56 * hit)
    }
    belt.rotation.set(0.31 + 0.12 * drift + 0.16 * draw, 0, 0.13 - 0.14 * drift - 0.29 * hit)
    belt.scale.setScalar((1 - 0.21 * draw + 0.41 * burst + 0.11 * last) * (1 - 0.89 * shut))
    orbit.rotation.y = 1.08 * t + 3.5 * charging + 14 * shut
    spine.forEach((bone, i) => {
      const swish = sin(2.38 * t - 0.71 * i)
      bone.rotation.set(
        0.16 * swish,
        0.23 * swish - 0.14 * draw,
        i === 0 ? 0.061 + 0.14 * swish + 0.09 * track : 0.11 * swish + 0.03 + 0.021 * draw + 0.42 * shut,
      )
      bone.scale.setScalar(1 - 0.21 * shut)
    })
  }
}
