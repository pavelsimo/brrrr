import * as T from 'three'
import { add, batch, black, box, bright, copper, steel, tau } from './geometry.ts'
import { center, edge, openings, radius, type Tunnel } from './tunnel.ts'
import type { Game } from './sim.ts'

const guide = bright(0x71ffbf, 1.6)
const electrode = bright(0xff65d5, 2)

// Anchor the filaments to both banks of contacts. Smaller branches peel
// away from each bolt and meet it again. The boundary never moves.
function electricity() {
  return new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform float time;
      float zig(float x, float t) {
        float a = floor(x);
        return mix(sin(a * 2.71 + t), sin((a+1.) * 2.71 + t), fract(x));
      }
      void main(){
        float x = coord.x;
        float y = coord.y * 5.;
        float row = floor(y);
        float t = time * 5. + row * 17.;
        float span = 1. - smoothstep(.34,.48,abs(x-.5));
        float a = zig(x*11., t) * .19 + zig(x*27., -t*1.25) * .085 + zig(x*69., t*.8) * .052;
        float offset = fract(y) - .5 - a*span;
        float branch = offset - span * (.19 + .18 * zig(x*8., -t) + .064 * zig(x*33., t));
        float d = abs(offset);
        float aa = max(.014, fwidth(y)*.6);
        float arc = 1. - smoothstep(.009, .013+aa, d);
        float fork = 1. - smoothstep(.002, aa+.004, abs(branch));
        float rim = exp(-abs(5.-y)*12.);
        float glow = exp(-d*8.) + .42*exp(-abs(branch)*13.);
        vec3 light = vec3(.085,.012,.22) + glow*vec3(.62,.085,1.3);
        light += vec3(1.6,1.45,2.)*(arc + fork*.52) + vec3(1.,.12,.42)*rim;
        gl_FragColor = vec4(light, min(1.,.68 + glow + rim));
        #include <colorspace_fragment>
      }`,
  })
}

function barrier(field: T.ShaderMaterial) {
  const panel = new T.Group()
  const height = radius + edge
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const y = edge - (height * (i + 0.5)) / 5
      const x = sign * Math.min(radius - 0.26, radius * Math.SQRT2 - Math.abs(y) - 0.23)
      box(panel, black, 0.85, 0.9, 0.85, x, y, 0, 0.12)
      box(panel, copper, 0.62, 0.62, 0.96, x, y, 0, 0.1)
      box(panel, electrode, 0.31, 0.36, 1, x - sign * 0.29, y, 0)
    }
    for (let i = 0; i < 2; i++)
      box(panel, guide, 1.66, 0.32, 0.24, sign * 0.665, 2.84 + i * 1.08, 0.44).rotation.z = -sign * 0.58
  }
  batch(panel)
  // Add after batching to preserve the field's UVs.
  add(panel, new T.Mesh(new T.PlaneGeometry(radius * 2, height), field), 0, edge - height / 2)
  return panel
}

export function buildTunnel(root: T.Group, tube: Tunnel, color: number) {
  const { entry, walls, end } = tube
  const housing = add(root, new T.Group(), entry.x, entry.y + radius, -entry.z)
  const length = end - entry.z
  const neon = bright(color, 1.25)
  const blue = bright(0x439dff)
  const dim = bright(0x224272)
  const shell = add(housing, new T.Group())
  const width = 2 * radius * Math.tan(Math.PI / 8)
  for (let side = 0; side < 8; side++) {
    const angle = (side * tau) / 8
    function strip(
      material: T.Material,
      w: number,
      h: number,
      d: number,
      offset: number,
      r: number,
      z: number,
    ) {
      const x = offset * Math.cos(angle) - r * Math.sin(angle)
      const y = offset * Math.sin(angle) + r * Math.cos(angle)
      const geo = new T.BoxGeometry(w, h, d, 1, 1, Math.ceil(d / 2))
      add(shell, new T.Mesh(geo, material), x, y, -z).rotation.z = angle
    }
    strip(black, width + 0.3, 0.4, length, 0, radius + 0.28, length / 2)
    // Insulated external bus bars frame the bends during the flyover.
    for (const sign of [-1, 1]) {
      strip(steel, 0.62, 0.32, length, sign * 1.65, radius + 0.54, length / 2)
      strip(side % 2 ? blue : neon, 0.19, 0.1, length, sign * 1.65, radius + 0.74, length / 2)
    }
    strip(steel, width - 0.72, 0.12, length, 0, radius + 0.04, length / 2)
    for (const sign of [-1, 1]) {
      strip(dim, 0.12, 0.1, length, sign * 1.55, radius - 0.06, length / 2)
      strip(side % 2 ? blue : neon, 0.09, 0.12, length, sign * 2.23, radius, length / 2)
    }
    for (let z = 0; z < length; z += 6) {
      const rim = z % 24 === 0
      strip(rim ? copper : black, width + 0.1, 0.45, 0.56, 0, radius - 0.05, z)
      strip(rim ? neon : dim, width - 0.22, 0.1, 0.17, 0, radius - 0.29, z)
      strip(black, 1.48, 0.12, 4.45, 0, radius - 0.08, z + 3)
      strip(side % 2 ? neon : blue, 0.18, 0.08, 2.5, 0, radius - 0.16, z + 3)
      if (rim) {
        strip(copper, width + 0.92, 0.63, 1.8, 0, radius + 0.74, z)
        strip(neon, width + 1, 0.2, 0.51, 0, radius + 1.1, z)
      }
    }
  }
  batch(shell, 'faces')
  // Bend every longitudinal strip and rib at its own depth. All sides
  // share the same samples so bends have continuous seams.
  for (const part of shell.children) {
    if (!(part instanceof T.Mesh)) continue
    const positions = part.geometry.getAttribute('position')
    for (let i = 0; i < positions.count; i++) {
      const axis = center(tube, entry.z - positions.getZ(i))
      positions.setXY(
        i,
        positions.getX(i) + axis.x - entry.x,
        positions.getY(i) + axis.y - housing.position.y,
      )
    }
    part.geometry.computeVertexNormals()
  }
  const field = electricity()
  const prototype = barrier(field)
  const panels = walls.map(({ z, opening }) => {
    const axis = center(tube, z)
    const panel = add(housing, prototype.clone(), axis.x - entry.x, axis.y - housing.position.y, entry.z - z)
    const { x, y } = openings[opening]
    panel.rotation.z = Math.atan2(-x, y)
    return panel
  })
  return (g: Game, t: number) => {
    field.uniforms.time.value = t
    housing.visible = g.p.z < end
    panels.forEach((p, i) => {
      // Retire each wall on contact so it never passes between the chase camera and 07.
      const distance = walls[i].z - g.p.z
      p.visible = distance > 0 && distance < 48 && i === (g.tunnel?.next ?? 0)
    })
  }
}

// Follow the curve on a short chord, keeping the horizon level. Steering
// moves the ship within the frame without changing the camera heading.
export function tunnelCamera(camera: T.PerspectiveCamera, p: T.Vector3, g: Game, reduced: boolean) {
  const tube = g.tunnel!.tube
  const { entry, end } = tube
  const z = -p.z
  const blend = Math.min(T.MathUtils.smoothstep(z - entry.z, 0, 12), T.MathUtils.smoothstep(end - z, 0, 17))
  const arm = 11.2 + (reduced ? 6 * blend : 0)
  const axis = center(tube, z)
  const back = center(tube, z - arm)
  const ahead = center(tube, z + (reduced ? 0 : 4))
  const dx = ahead.x - back.x
  const dy = ahead.y - back.y
  const depth = arm + (reduced ? 0 : 4)
  camera.position.set(
    back.x + (reduced ? 0 : (p.x - axis.x) * 0.17),
    T.MathUtils.lerp(entry.y + 10.4, back.y + (reduced ? 0 : (p.y + 0.8 - axis.y) * 0.4), blend),
    p.z + arm,
  )
  camera.rotation.set(
    T.MathUtils.lerp(-0.67, Math.atan2(dy, Math.hypot(dx, depth)), blend),
    -Math.atan2(dx, depth) * blend,
    0,
    'YXZ',
  )
}
