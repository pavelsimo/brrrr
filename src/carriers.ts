import * as T from 'three'
import { add, batch, black, box, bright, copper, drum, metal, steel } from './geometry.ts'
import { waterHeight } from './cooling.ts'
import { slab } from './board.ts'
import { inlay } from './deck.ts'
import { mount, overlap, transferLinks } from './moving-decks.ts'
import type { Surface } from './course.ts'
import type { Game } from './sim.ts'

const saffron = metal(0xff9b24, 0.35, 0.37)
const nickel = metal(0x697e94, 0.72, 0.24)
// At the hand-off the camera can pass through a moving hoist. Clip only
// the near part of that cable. Keep the distant pair visible for aiming.
const cable = metal(0x697e94, 0.72, 0.24)
cable.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>',
    '#include <clipping_planes_fragment>\n if (vViewPosition.z < 2.75) discard;',
  )
}
const coolant = bright(0x18bfff, 1.76)
const lamp = bright(0xffcc5a, 1.3)
const running = bright(0x61ffdc, 1.28)
export function carrier(
  g: T.Group,
  moving: T.Group,
  level: Game['level'],
  s: Surface,
  wake?: T.ShaderMaterial,
) {
  const kind = mount(level, s)
  if (!kind) return false
  const w = s.w!,
    d = s.d!
  const load = kind === 'waterBlock'
  slab(moving, { ...s, x: 0, y: 0, z: 0 }, running, undefined, load ? 'waterBlock' : 'casting')
  inlay(moving, 0, 0, 0, 0, lamp.color, 'slide', Math.min(4.7, w * 0.62), 3.2)
  if (load) waterBlock(moving, w, d, s.y)
  else if (kind === 'suspended') suspended(g, moving, s)
  else foundryTrack(g, moving, s)
  batch(moving)
  if (load && wake) {
    add(
      moving,
      new T.Mesh(new T.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), wake),
      0,
      waterHeight + 0.07 - s.y,
      0,
    )
  }
  return true
}

// A sealed copper cold plate on a sliding bearing. Its neck reaches the
// coolant at every elevation and the moving fins stay inside the footprint.
function waterBlock(m: T.Group, w: number, d: number, height: number) {
  box(m, black, w - 0.36, 1.9, d - 0.36, 0, -1.69, 0, 0.45)
  box(m, nickel, w - 0.25, 0.35, d - 0.25, 0, -2.62, 0, 0.15)
  box(m, black, w - 1, 0.57, d - 1, 0, -2.97, 0, 0.25)
  drum(m, steel, 2.52, 0.83, -3.39, 20)
  drum(m, coolant, 2.3, 0.16, -3.84, 32)
  drum(m, black, 1.97, height + 2.6, -5.22 - height * 0.5, 32)
  for (let i = 0; i < 3; i++) {
    const y = -4.5 - (i * (height + 0.16)) / 3
    drum(m, steel, 2.035, 0.49, y, 32)
    drum(m, i === 2 ? coolant : nickel, 2.067, 0.084, y + 0.134, 32)
  }
  for (const side of [-1, 1]) {
    const z = side * (d / 2 - 0.23)
    box(m, copper, w - 1.6, 0.89, 0.16, 0, -1.87, z)
    box(m, coolant, w - 2.14, 0.135, 0.21, 0, -2.38, z)
    for (let i = -16; i <= 16; i++) {
      const tx = ((w - 2.4) * i) / 32
      box(m, black, 0.107, 0.95, 0.32, tx, -1.85, z)
      box(m, nickel, 0.051, 0.89, 0.32, tx + 0.049, -1.85, z)
    }
    const x = side * (w / 2 - 0.26)
    for (let j = 0; j < 5; j++) {
      box(m, j === 2 ? coolant : steel, 0.33, 0.126, d - 1.67, x, -1.48 - j * 0.211, 0)
    }
    for (const dir of [-1, 1]) {
      const tx = dir * (w / 2 - 0.76)
      box(m, steel, 1.27, 1.57, 0.82, tx, -1.82, z - side * 0.24, 0.19)
      box(m, black, 0.95, 1.24, 0.81, tx, -1.84, z - side * 0.19, 0.14)
      for (const [r, mat] of [
        [0.382, nickel],
        [0.303, copper],
        [0.233, black],
        [0.143, coolant],
      ] as const) {
        const flange = drum(m, mat, r, 0.1, -1.84, r > 0.3 ? 8 : 16)
        flange.rotation.x = Math.PI / 2
        flange.position.set(tx, -1.84, z + side * (0.29 - 0.17 * r))
      }
      box(m, saffron, 1.12, 0.25, 1.28, tx, -0.47, z - side * 0.48, 0.12)
    }
  }
}

function foundryTrack(g: T.Group, m: T.Group, s: Surface) {
  const { center, range } = s.travel!
  const half = s.w! * 0.5
  const span = range + half
  for (const side of [-1, 1]) {
    const p = side * (s.d! * 0.5 - 1.13),
      z = -s.z + p
    box(g, steel, span * 2, 0.68, 0.79, center, s.y - 1.98, z)
    box(g, copper, span * 2, 0.21, 0.9, center, s.y - 1.62, z)
    box(g, lamp, span * 2, 0.095, 0.96, center, s.y - 1.59, z)
    for (const edge of [-1, 1]) {
      const x = center + edge * span
      const h = s.y + 13
      box(g, steel, 0.7, h, 0.9, x, s.y - 2 - h / 2, z)
      box(g, black, 1.1, 1.37, 1.41, x, s.y - 1.76, z)
      box(g, saffron, 1.12, 0.34, 1.42, x, s.y - 1.28, z)
      box(g, lamp, 0.69, 0.19, 1.44, x, s.y - 1.74, z)
      // Rollers enclose the guides at both extremes of travel.
      const tx = edge * (half - 0.8)
      box(m, black, 1.58, 1.18, 1.43, tx, -1.23, p, 0.19)
      box(m, saffron, 1.59, 0.49, 1.54, tx, -1.35, p)
      box(m, steel, 1.06, 1.1, 0.36, tx, -0.97, side * (s.d! * 0.5 - 0.13), 0.1)
      box(m, lamp, 0.58, 0.21, 0.42, tx, -0.99, side * (s.d! * 0.5 - 0.13))
    }
  }
}

// A bar on each facing lip for a jump. On contiguous loads use one
// continuous strip, clipped to the actual shared edge each frame.
export function transfers(root: T.Group, game: Game, lifts: Surface[]) {
  const links = transferLinks(game.level, game.course.terrain, lifts)
  if (!links.length) return
  const strips = add(
    root,
    new T.InstancedMesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        vertexShader: `
      varying vec2 v;
      void main(){
        v=vec2(uv.x*length(instanceMatrix[0].xyz),uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
        fragmentShader: `
      varying vec2 v;
      void main(){
        float x=abs(fract(v.x*.75)-.5);
        float mark=1.-smoothstep(.15,.16+fwidth(v.y),abs(v.y+${game.level === 'maxwell' ? '0.0' : 'x-.25'}-.5));
        gl_FragColor=vec4(mix(vec3(.006,.17,.19),vec3(.31,2.1,1.42),mark),1.);
        #include <colorspace_fragment>
      }
    `,
      }),
      links.length * 2,
    ),
  )
  strips.frustumCulled = false
  const pose = new T.Matrix4()
  return (current: Surface[]) => {
    let n = 0
    for (const link of links) {
      const a = link.from(current),
        b = link.to(current)
      const shared = overlap(a, b)
      if (!shared) continue
      const { x, span } = shared
      if (link.walk) {
        strips.setMatrixAt(n++, pose.makeScale(span, 1, 0.91).setPosition(x, a.y + 0.032, -a.z - a.d! * 0.5))
      } else {
        for (const [s, sign] of [
          [a, 1],
          [b, -1],
        ] as const)
          strips.setMatrixAt(
            n++,
            pose.makeScale(span, 1, 0.57).setPosition(x, s.y + 0.032, -s.z - sign * (s.d! * 0.5 - 0.36)),
          )
      }
    }
    strips.count = n
    strips.instanceMatrix.needsUpdate = true
  }
}

// Keep the cables on the four corners. The moving trolley overhead and
// the two strips on the lip both follow the real load, including on retry.
function suspended(g: T.Group, m: T.Group, s: Surface) {
  const { center, range } = s.travel!,
    w = s.w!,
    d = s.d!
  // The quay gantries straddle the full road and its side piers. Keep
  // the legs stationary while the trolley travels across the crossbeam.
  const radius = s.overpass ? 16 : range + w / 2 + 1.5
  const axis = s.overpass ? 0 : center
  const boom = s.overpass ? 21 : 13
  // Over the walkable quay the hoist carries a shallow pallet, leaving
  // the marked lower route open. The freight over water stays full size.
  const height = s.overpass ? 0.72 : 3.8
  const bodyY = -0.72 - height / 2
  box(m, black, w - 0.35, 0.4, d - 0.1, 0, -0.63 - height, 0)
  box(m, saffron, w - 0.16, height, d - 0.18, 0, bodyY, 0, 0.25)
  for (const side of [-1, 1]) {
    const z = side * (d / 2 - 1.1)
    box(g, steel, 2 * radius, 0.55, 0.72, axis, s.y + boom, -s.z + z)
    box(g, lamp, 2 * radius, 0.09, 0.74, axis, s.y + boom - 0.14, -s.z + z)
    box(g, black, 0.65, s.y + boom + 7, 0.8, axis + side * radius, (s.y + boom - 7) / 2, -s.z + z)
    box(m, saffron, w, 1, 0.95, 0, boom - 0.75, z, 0.15)
    for (let j = -6; j <= 6; j++)
      box(m, copper, 0.38, s.overpass ? 0.6 : 3.15, 0.22, j * 0.94, bodyY + 0.04, side * (d / 2 - 0.13))
    for (const dir of [-1, 1]) {
      const x = dir * (w / 2 - 0.29)
      box(m, cable, 0.085, boom - 1, 0.085, x, (boom - 1) / 2, z)
      box(m, black, 0.65, 1.42, 0.84, x, -0.36, z, 0.1)
      box(m, lamp, 0.68, 0.17, 0.86, x, 0.19, z)
      box(m, running, 0.14, 0.035, 1.24, x - dir * 0.43, 0.035, z)
    }
  }
}
