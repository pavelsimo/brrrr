import * as T from 'three'
import { HZ } from './course.ts'
import { add, batch, black, box, bright, copper, halo, hoop, metal, steel, tau } from './geometry.ts'
import { aperture, freightHalfWidth, irisAngle, packetRadius, type Gate, type TunnelRun } from './tunnel.ts'

const mint = bright(0x71ffbf, 1.65)
const hot = bright(0xffeb9b, 1.85)
const red = bright(0xfd531c, 1.5)
const violet = bright(0xb279ff, 1.8)
const brass = metal(0xd78829, 0.41, 0.42)

function bezel(root: T.Group, r: number, lamp: T.Material, arrow: T.Material, neutral = false) {
  const rim = add(root, new T.Group())
  hoop(rim, steel, r + 0.24, 0.22, 0, false)
  hoop(rim, black, r + 0.16, 0.18, 0, false).position.z = 0.14
  hoop(rim, lamp, r + 0.08, 0.092, 0, false).position.z = 0.29
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    box(rim, arrow, 0.36, 0.1, 0.12, -Math.sin(a) * (r + 0.25), Math.cos(a) * (r + 0.25), 0.34).rotation.z = a
  }
  if (neutral) hoop(rim, arrow, r * 0.41, 0.065, 0, false)
  else
    for (const sign of [-1, 1]) {
      const dx = sign * r * 0.26
      box(rim, black, r * 0.68 + 0.18, 0.38, 0.12, dx, 0, 0.16).rotation.z = -sign * 0.62
      box(rim, arrow, r * 0.68, 0.21, 0.1, dx, 0, 0.28).rotation.z = -sign * 0.62
    }
  batch(rim)
  return rim
}

// The moving doors are open all the way through. Horizontal flanges and
// their warning stripes expose the direction of travel even without light.
function bulkhead(panel: T.Group, wall: Gate, trim: T.Material) {
  const r = wall.portRadius,
    half = freightHalfWidth
  const door = add(panel, new T.Group())
  for (const sign of [-1, 1]) {
    const x = sign * (half + 2.29)
    const y = sign * (r + 3.91)
    box(panel, steel, 4.58, 13, 1.07, x, 0, 0)
    box(panel, black, 3.97, 12.62, 0.24, x, 0, 0.61)
    for (let j = -4; j <= 4; j++) {
      box(panel, steel, 3.82, 1.12, 0.38, x, j * 1.33, 0.78)
      box(panel, j % 3 ? brass : red, 2.72, 0.17, 0.1, x, j * 1.33 - 0.22, 1)
    }
    box(panel, brass, 0.48, 13, 0.74, sign * (half + 0.27), 0, 0.86)
    box(door, steel, half * 2, 7.82, 0.74, 0, y, 0)
    for (let i = 0; i < 5; i++) box(door, black, half * 1.9, 0.13, 0.15, 0, y + i * 1.31 - 2.62, 0.42)
    box(door, red, half * 2, 0.63, 0.57, 0, sign * (r + 0.55), 0.58)
    for (let i = -5; i <= 5; i++)
      box(door, black, 0.33, 0.84, 0.12, i * 0.6, sign * (r + 0.55), 0.95).rotation.z = -0.5
    box(door, trim, half * 2 + 0.42, 0.19, 0.21, 0, sign * (r + 0.1), 1.28)
    box(door, trim, 0.19, r * 2, 0.21, sign * (half + 0.1), 0, 1.28)
    // Keep the eye of the opening clear so the next door is visible.
    box(door, mint, 1.05, 0.17, 0.13, sign * 0.37, wall.opening === 'down' ? -1.42 : 1.42, 1.4).rotation.z =
      sign * (wall.opening === 'down' ? 0.6 : -0.6)
  }
  batch(panel)
  batch(door)
  return (z: number) => {
    door.position.y = aperture(wall, z).y
  }
}

// Stagger the seams between rings. Each triangle retains its original dial
// coordinates for shading but can tumble independently around its centroid.
function irisPlate() {
  const segments = 18
  const rings = new T.RingGeometry(0, 6.6, segments, 5)
  const pos = rings.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i))
    const row = Math.floor(i / (segments + 1))
    const a = Math.atan2(pos.getY(i), pos.getX(i)) + (row * Math.PI) / segments
    pos.setXY(i, r * Math.cos(a), r * Math.sin(a))
  }
  const plate = rings.toNonIndexed()
  const vertices = plate.attributes.position
  const pivots = new T.BufferAttribute(new Float32Array(vertices.count * 2), 2)
  for (let i = 0; i < vertices.count; i += 3) {
    const x = (vertices.getX(i) + vertices.getX(i + 1) + vertices.getX(i + 2)) / 3
    const y = (vertices.getY(i) + vertices.getY(i + 1) + vertices.getY(i + 2)) / 3
    for (let j = 0; j < 3; j++) pivots.setXY(i + j, x, y)
  }
  return plate.setAttribute('pivot', pivots)
}

// Two independent readings of the same mechanism. The white rim is where
// the iris is now. The indexed mint reticle is where it will meet 07.
function iris(panel: T.Group, wall: Gate, trim: T.Material) {
  const r = wall.portRadius
  const target = aperture(wall)
  const dial = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      hole: { value: new T.Vector2() },
      sweep: { value: 0 },
      radius: { value: r },
      impact: { value: new T.Vector2() },
      age: { value: 0 },
    },
    vertexShader: `
      attribute vec2 pivot;
      uniform vec2 impact;
      uniform float age;
      varying vec3 seam;
      varying vec2 p;
      void main() {
        p = position.xy;
        vec3 shard = position;
        seam = vec3(0.);
        if (age > 0.) {
          seam[gl_VertexID % 3] = 1.;
          vec2 away = pivot - impact;
          float seed = sin(dot(pivot,vec2(37.1,81.7)));
          float spin = age * (9. + seed * 14.);
          vec2 local = (p - pivot) * (1. - smoothstep(0., .38, age));
          // Open the sightline at contact, flinging the inner pieces forward.
          float kick = 1. - smoothstep(0., 6., length(away));
          shard.xy = pivot + vec2(local.x, local.y * cos(spin))
            + away / max(.1, length(away)) * (.25 + age * (9. + 6. * kick + 3. * seed));
          shard.z = local.y * sin(spin) - age * (5. + 14. * kick + 4. * seed);
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(shard,1.);
      }`,
    fragmentShader: `
      uniform float age;
      varying vec3 seam;
      varying vec2 p;
      uniform vec2 hole;
      uniform float sweep,radius;
      void main() {
        float d=length(p-hole);
        if(d<radius) discard;
        float r=length(p);
        float a=atan(p.y,p.x)-sweep;
        float blade=fract(1.90986*a+.11*r);
        float tick=fract(11.45916*a);
        float light=.25+pow(.5+.5*cos(a+sweep+.6),4.);
        vec3 color=mix(vec3(.019,.032,.088),vec3(.29,.335,.47),blade)*light;
        color+=vec3(.12,.17,.23)*step(.85,blade)*light;
        color*=smoothstep(.017,.044,blade);
        color+=vec3(.98,.19,.012)*(1.-smoothstep(.014,.028,abs(blade-.1)));
        color+=vec3(.27,.53,.98)*step(.54,tick)*step(5.58,r);
        color+=vec3(.26,.65,1.)*exp(-abs(r-5.3)*35.);
        color+=vec3(.47,.68,.94)*exp(-abs(d-radius)*4.);
        if (age > 0.) {
          float edge = min(seam.x,min(seam.y,seam.z));
          float heat = 1. - smoothstep(.04,.33,age);
          color += vec3(2.4,.53,.065) * heat * (.08 + exp(-edge * 25.));
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
  add(panel, new T.Mesh(irisPlate(), dial))
  const moving = add(panel, new T.Group())
  hoop(moving, black, r + 0.14, 0.16, 0, false)
  hoop(moving, bright(0xe4f6ff, 1.6), r + 0.06, 0.073, 0, false).position.z = 0.12
  const aim = add(panel, new T.Group(), target.x, target.y, 0.45)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12
    box(aim, trim, 0.58, 0.17, 0.08, -r * Math.sin(a), r * Math.cos(a), 0.1).rotation.z = a
  }
  if (wall.opening === 'center') hoop(aim, mint, 0.65, 0.09, 0, false)
  else {
    aim.rotation.z = Math.atan2(-target.x, target.y)
    for (const sign of [-1, 1])
      box(aim, mint, 1.5, 0.28, 0.12, sign * 0.55, 0, 0.28).rotation.z = -sign * 0.62
  }
  batch(aim)
  return (z: number, t: number, _active: Gate, impact?: TunnelRun['impact']) => {
    moving.visible = aim.visible = !impact
    // Show cracks even during hitstop. Reduced motion holds one broken pose.
    dial.uniforms.age.value = impact ? (t ? t - impact.tick / HZ + 0.025 : 0.12) : 0
    if (impact) dial.uniforms.impact.value.set(impact.x, impact.y)
    const { x, y } = aperture(wall, z)
    moving.position.set(x, y, 0.09)
    dial.uniforms.hole.value.set(x, y)
    dial.uniforms.sweep.value = irisAngle(wall, z)
  }
}

function orbital(panel: T.Group, wall: Gate, trim: T.Material, gold: T.Material) {
  const mass = add(panel, new T.Group())
  add(mass, new T.Mesh(new T.IcosahedronGeometry(2.02, 2), black))
  hoop(mass, violet, 2, 0.072, 0, false)
  for (const sign of [-1, 1]) {
    const belt = hoop(mass, sign < 0 ? violet : copper, 2.27, 0.13, 0, false)
    belt.rotation.set(1.24, 0.43 * sign, 0)
    const pole = hoop(mass, steel, 2.01, 0.17, 0, false)
    pole.rotation.set(0.13, sign * 0.83, 0)
  }
  for (let j = 0; j < 18; j++) {
    const a = (j * tau) / 18
    box(
      mass,
      j % 3 ? steel : red,
      0.55,
      0.28,
      0.36,
      -2.18 * Math.sin(a),
      2.18 * Math.cos(a),
      0.21,
    ).rotation.z = a
  }
  // Strongly inclined luminous accretion disk gives the gravity well
  // astronomical scale without encroaching on the mint or gold ports.
  const accretion = hoop(mass, hot, 2.34, 0.085, 0, false)
  accretion.rotation.set(1.18, 0.34, 0)
  batch(mass)
  halo(mass, 0x944fff, 17, 0.9, 0, 0, -0.35)
  const safe = bezel(panel, wall.portRadius, trim, mint)
  const fast = bezel(panel, packetRadius, gold, hot)
  fast.position.set(wall.packet.x, wall.packet.y, 0)
  fast.rotation.z = Math.atan2(-wall.packet.x, wall.packet.y)
  return (_z: number, t: number, active: Gate) => {
    const { x, y } = aperture(active)
    safe.position.set(x, y, 0)
    safe.rotation.z = Math.atan2(-x, y)
    mass.rotation.z = 0.49 * t + wall.index
  }
}

export function portPanel(panel: T.Group, wall: Gate, trim: T.Material, gold: T.Material) {
  switch (wall.kind) {
    case 'freight':
      return bulkhead(panel, wall, trim)
    case 'iris':
      return iris(panel, wall, trim)
    case 'orbit':
      return orbital(panel, wall, trim, gold)
    case 'helix':
      bezel(panel, wall.portRadius, trim, mint, true)
      hoop(panel, copper, wall.portRadius + 0.74, 0.31, 0, false)
      hoop(panel, red, wall.portRadius + 0.64, 0.09, 0, false).position.z = 0.32
  }
}
