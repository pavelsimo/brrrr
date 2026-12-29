import * as T from 'three'
import { add, batch, box, bright, drum, halo, hoop, metal, mint, gold, tau } from './geometry.ts'

// A separate stage keeps the rescued robots out of scoring, ghost traces
// and player formation. The track is 120 BPM with eight-beat dance phrases.
export function reunion(hull: T.Group, buddy: T.Group, prisoner: T.Mesh) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(39, 1, 0.08, 120)
  const sky = new T.Mesh(
    new T.PlaneGeometry(110, 65),
    new T.ShaderMaterial({
      vertexShader: `
    varying vec2 v;
    void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
    varying vec2 v;
    void main(){
      float glow=exp(-length(v*vec2(.052,.15)));
      vec3 c=mix(vec3(.006,.009,.057),vec3(.33,.041,.33),glow);
      c+=vec3(.95,.18,.082)*exp(-abs(v.y)*.45);
      vec2 uv=v*2.;
      float seed=fract(sin(dot(floor(uv),vec2(4.31,23.1)))*452.25);
      c+=step(.92,seed)*vec3(.32,.68,1.)*exp(-length(fract(uv)-.5)*22.);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  add(scene, sky, 0, 0, -28)
  const set = add(scene, new T.Group())
  const shades = [0x37efff, 0xff57aa, 0xffc549, 0x966aff, 0x67ffb1]
  const neon = shades.map((c) => bright(c, 1.6))
  const tower = metal(0x15193b)
  for (let i = 0; i < 62; i++) {
    const x = (i - 30.5) * 0.8
    const h = 1 + Math.abs(Math.sin(i * 53.7)) * (1.6 + Math.min(3, Math.abs(x) * 0.27))
    const z = -13 - 3 * Math.cos(i * 13.8)
    box(set, tower, 0.74, h + 4, 0.91, x, h / 2 - 2, z)
    const lamp = neon[i % 5]
    box(set, lamp, 0.64, 0.041, 0.92, x, h, z)
    box(set, lamp, 0.053, h * 0.8, 0.02, x + 0.23, h * 0.57, z + 0.46)
    for (let k = 0; k < 8; k++)
      if ((i * 3 + k * 7) % 11 > 3) box(set, lamp, 0.28, 0.05, 0.03, x - 0.11, h - k * 0.37 - 0.15, z + 0.46)
  }
  const stage = metal(0x212350, 0.57, 0.23)
  drum(set, stage, 10, 0.37, -0.21)
  for (let i = 0; i < 5; i++) hoop(set, neon[i], 3.24 + i * 1.52, 0.033, 0.01)
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48
    box(set, neon[i % 5], 0.23, 0.035, 0.68, 3.98 * Math.sin(a), 0.02, 3.98 * Math.cos(a)).rotation.y = a
  }
  for (const s of [-1, 1]) {
    drum(set, stage, 1.35, 0.31, 0.15).position.x = s * 1.36
    hoop(set, bright(s < 0 ? gold : mint, 1.8), 1.31, 0.044, 0.31).position.x = s * 1.36
    halo(scene, s < 0 ? 0xff3962 : 0x18adff, 15, 0.55, s * 5, 2, -7)
  }
  batch(set)
  scene.add(new T.HemisphereLight(0xffedff, 0xa37cff, 1.45))
  add(scene, new T.DirectionalLight(0xffddb5, 2.4), -4, 6, 6)
  add(scene, new T.DirectionalLight(0x59ddff, 3.8), 4, 3, -4)
  const stars = [add(scene, hull.clone()), add(scene, buddy.clone())]
  // The stage persists between clears. Pick up any visits to the shop.
  const accessories = [hull, buddy].map((model, i) => ({
    source: model.getObjectByName('Accessory') as T.Mesh,
    copy: stars[i].getObjectByName('Accessory') as T.Mesh,
  }))
  stars[1].visible = true
  stars[0].scale.setScalar(1.76)
  stars[1].scale.setScalar(1.55)
  const ceramic = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.22, roughness: 0.27 })
  ceramic.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      outgoingLight+=vColor.rgb*1.76*step(.89,vColor.b);
      #include <opaque_fragment>`,
    )
  }
  const dancers = add(scene, new T.InstancedMesh(prisoner.geometry, ceramic, 28))
  const ribbons = add(scene, new T.InstancedMesh(new T.BoxGeometry(1, 1, 0.16), bright(0xffffff, 2.3), 400))
  ribbons.frustumCulled = dancers.frustumCulled = false
  const transform = new T.Object3D()
  prisoner.updateMatrix()
  for (let i = 0; i < 400; i++) ribbons.setColorAt(i, new T.Color(shades[i % 5]))
  return (aspect: number, seconds: number, environment: T.Texture | null) => {
    for (const { source, copy } of accessories) {
      copy.visible = source.visible
      copy.geometry = source.geometry
    }
    scene.environment = environment
    scene.environmentIntensity = 0.54
    const beats = seconds * 2
    const portrait = Math.max(0.5, Math.min(1, aspect))
    camera.aspect = aspect
    camera.position.set(0.35 * Math.sin(seconds * 0.79), 3.7, 11.45 / portrait)
    camera.lookAt(0, 2.47 / portrait, 0)
    camera.updateProjectionMatrix()
    for (const [i, star] of stars.entries()) {
      const side = i * 2 - 1
      const beat = beats + i * 0.1
      const hop = Math.max(0, Math.sin(Math.PI * (beat % 1)))
      const twist = Math.PI * beat
      const spin = T.MathUtils.smootherstep(beat % 8, 5.9, 7.15)
      star.position.set(side * 1.43 + 0.19 * Math.cos(twist), (i ? 0.38 : 1.55) + 0.51 * hop, 0)
      star.rotation.set(
        0.13 * Math.cos(tau * beat),
        (i ? 0 : Math.PI) - side * (0.21 + tau * spin) + 0.15 * Math.sin(twist),
        0.24 * Math.cos(twist),
      )
    }
    for (let i = 0; i < 28; i++) {
      const side = i % 2 ? 1 : -1
      const j = Math.floor(i / 2)
      const row = Math.floor(j / 5)
      const slot = j % 5
      const beat = beats - 0.12 * slot + 0.4 * row
      const bounce = Math.sin(Math.PI * (beat - Math.floor(beat)))
      const x = side * (0.72 + slot * 1.67 + (row === 0 ? 2.45 : 0))
      transform.position.set(
        x + 0.22 * Math.sin(beat * Math.PI),
        0.98 + 0.81 * row + 0.62 * bounce,
        -1.23 - row * 1.53,
      )
      transform.rotation.set(0.21 * Math.cos(beat * tau), -x * 0.059, 0.33 * Math.cos(beat * Math.PI))
      transform.scale.setScalar(0.85)
      transform.updateMatrix()
      dancers.setMatrixAt(i, transform.matrix.multiply(prisoner.matrix))
    }
    dancers.instanceMatrix.needsUpdate = true
    for (let i = 0; i < ribbons.count; i++) {
      // Stagger four fountains, with a ballistic arc and a tumbling foil tail.
      const k = i % 4,
        side = k % 2 ? 1 : -1
      const u = (beats * 0.24 + k * 0.25 + 0.1 * Math.sin(i)) % 1
      const angle = i * 2.39
      const speed = 3 + 3 * Math.sin(i * 81)
      transform.position.set(
        side * (k < 2 ? 5 : 9) + speed * u * Math.cos(angle),
        2.1 + u * (16 + speed * Math.sin(angle) - 18 * u),
        -6 + 3 * Math.sin(i * 27) + 4 * u,
      )
      transform.rotation.set(angle + u * 7, i + u * 5, angle + u * 4)
      const w = 0.08 * Math.sin(u * Math.PI)
      transform.scale.set(w, w * 2.75, w)
      transform.updateMatrix()
      ribbons.setMatrixAt(i, transform.matrix)
    }
    ribbons.instanceMatrix.needsUpdate = true
    return { scene, camera }
  }
}
