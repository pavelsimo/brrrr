import { crystal, crystalMaterial, rayMaterial, rayMesh } from './energy.ts'
import * as T from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { attacks, pulseRadius, type ChaseSpec } from './chase.ts'
import { HZ } from './course.ts'
import type { Game } from './sim.ts'
import { chaseTurn } from './wall-camera.ts'
import { batch } from './batch.ts'

const { lerp, smoothstep, clamp } = T.MathUtils
// Take the side opposite the camera crane, then aim back across the road.
const design = {
  Railjaw: { tint: 0xff6817, side: 1, scale: 1.32, icon: 0 },
  Pulseclaw: { tint: 0x28dfff, side: -1, scale: 1.25, icon: 1 },
  Nullkraken: { tint: 0xb658ff, side: 1, scale: 1.14, icon: 2 },
  Prismfang: { tint: 0xff538e, side: -1, scale: 0.94, icon: 3 },
}
type Monster = keyof typeof design
export const isMonster = (name: ChaseSpec['pursuer']): name is Monster => Object.hasOwn(design, name)

export function onPursuitPath(run: ChaseSpec, side: number, z: number) {
  return isMonster(run.pursuer) && design[run.pursuer].side === side && z > run.z - 5 && z < run.end + 12
}

// The marked disk is the full danger area. Different silhouettes make it
// readable without relying on colour or moving projectiles.
function marker(name: Monster) {
  const { tint, icon } = design[name]
  const size = 2 * attacks[name].radius
  const mesh = new T.Mesh(
    new T.PlaneGeometry(size, size),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        ink: { value: new T.Color(tint).multiplyScalar(2.1) },
        symbol: { value: icon },
        remaining: { value: 1 },
        reach: { value: 1 },
        fade: { value: 1 },
      },
      vertexShader: `varying vec2 p;
      void main(){
        p = uv*2.-1.;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 p;
      uniform vec3 ink;
      uniform float remaining, reach, fade, symbol;
      void main(){
        float r=length(p), aa=max(fwidth(r),.008);
        if(r>1.) discard;
        float a=atan(p.y,p.x);
        vec2 q=abs(p);
        float mark;
        if(symbol<.5) mark=r-.32-.14*pow(abs(cos(a*4.)),6.);
        else if(symbol<1.5) mark=min(abs(r-.36)-.055,r-.15);
        else if(symbol<2.5) mark=min(abs(r-.29)-.055,abs(length(p*vec2(.48,2.1))-.225)-.042);
        else mark=abs(q.x+q.y*.77-.39)-.069;
        float glyph=1.-smoothstep(-aa,aa,mark);
        float rim=1.-smoothstep(.049,.049+aa,abs(r-.93));
        // A keyed bevel surrounds the lane glyph. The clock closes into
        // the diamond, but the outer perimeter never leaves the hit disk.
        float bevel=1.-smoothstep(.022,.022+aa,abs(r-.738));
        float keys=step(.51,cos(4.*a));
        vec3 c=vec3(.04,.008,.04)+ink*(.19*bevel*keys+.086*exp(-abs(mark)*9.));
        if(symbol>2.5) {
          float inner=1.-smoothstep(.12,.17+aa,q.x+q.y*.77);
          c+=ink*(.65*inner+.34*step(.91,cos(a*4.))*step(.6,r));
        }
        if(remaining>0.){
          float dial=1.-smoothstep(.025,.025+aa,abs(r-.52-.32*remaining));
          c+=ink*(rim*step(-.4,cos(a*12.))+dial);
        }else{
          c+=ink*(rim+.65*(1.-smoothstep(reach-aa,reach+aa,r)));
        }
        gl_FragColor=vec4(mix(c,vec3(2.),glyph),fade*(1.-smoothstep(1.-aa,1.,r)));
        #include <colorspace_fragment>
      }`,
    }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = 1
  return mesh
}

const forward = new T.Vector3(0, 0, 1)
const ring = new T.TorusGeometry(1, 0.058, 6, 36)
const sphere = new T.SphereGeometry(1, 16, 12)
const diamond = new T.OctahedronGeometry(1)
const prism = crystal()
const dark = new T.MeshBasicMaterial({ color: 0x09051b })
const flare = new T.MeshBasicMaterial({ color: new T.Color(2, 1.9, 1.45) })
const beams = [0xff217e, 0xffab0e, 0x10eaff]

function projectile(name: Monster) {
  const group = new T.Group()
  const floor = marker(name)
  const shot = new T.Group()
  group.add(floor, shot)
  const light = new T.MeshBasicMaterial({ color: new T.Color(design[name].tint).multiplyScalar(2) })
  const casing =
    name === 'Railjaw'
      ? new T.MeshStandardMaterial({ color: 0x057ad7, emissive: 0x00349a, metalness: 0.33, roughness: 0.16 })
      : dark
  const core =
    name === 'Prismfang' ? new T.Mesh(prism, crystalMaterial(light.color)) : new T.Mesh(sphere, casing)
  const hoops = Array.from({ length: 3 }, (_, i) => new T.Mesh(ring, i === 1 ? flare : light))
  shot.add(core, ...hoops)
  if (name === 'Railjaw') {
    hoops[0].rotation.x = Math.PI / 2
    hoops[1].rotation.y = Math.PI / 2
    for (let i = 0; i < 6; i++) {
      const pin = new T.Mesh(diamond, light)
      pin.scale.set(0.18, 0.18, 0.38)
      pin.rotation.y = (i * Math.PI) / 3
      pin.translateZ(1.09)
      shot.add(pin)
    }
  }
  if (name === 'Nullkraken') {
    hoops[0].scale.setScalar(1.46)
    hoops[0].rotation.x = 1.36
    hoops[1].scale.setScalar(1.02)
    hoops[2].scale.setScalar(1.86)
    hoops[2].rotation.x = 1.47
  }
  if (name === 'Pulseclaw') core.visible = false
  const rays = []
  if (name === 'Prismfang') {
    const ray = rayMaterial(light.color)
    for (let i = 0; i < 4; i++) rays.push(rayMesh(ray))
    // The girdle turns with the split crystal. The two crossed meridians
    // are narrow enough to show the beam passing through the cut faces.
    hoops[0].rotation.x = Math.PI / 2
    hoops[0].scale.setScalar(1.13)
    for (let i = 1; i <= 2; i++) {
      hoops[i].rotation.y = (i === 1 ? -1 : 1) * 0.84
      hoops[i].scale.set(1.27, 1.08, 0.76)
    }
  }
  for (const r of rays) group.add(r)
  return { group, floor, shot, hoops, light, rays }
}

function beam(mesh: T.Mesh, a: T.Vector3, b: T.Vector3, r: number) {
  mesh.position.subVectors(b, a)
  mesh.scale.set(r, r, mesh.position.length())
  mesh.quaternion.setFromUnitVectors(forward, mesh.position.normalize())
  mesh.position.lerpVectors(a, b, 0.5)
}

// A translucent pulse train under the scorpion's feet supports its
// side run without suggesting an extra lane the pilot can land on.
function sonicRail() {
  const rail = new T.Mesh(
    new T.PlaneGeometry(7.6, 13),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { travel: { value: 0 } },
      vertexShader: `varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying vec2 p;
      uniform float travel;
      void main(){
        float x=abs(p.x);
        float edge=smoothstep(.88,.96,x);
        float line=step(.93,fract(6.*p.y+travel-.36*x));
        float prism=step(.88,fract(3.*p.y+travel*.5+.71*x));
        float a=(1.-smoothstep(.48,1.,abs(p.y)))*(.33+.5*edge+.16*line);
        gl_FragColor=vec4(mix(vec3(.19,.012,.29)+vec3(1.,.04,.28)*prism,vec3(.22,1.44,2.),max(edge,line)),a);
        #include <colorspace_fragment>
      }`,
    }),
  )
  rail.rotation.x = -Math.PI / 2
  return rail
}

// Keep a shark on screen even when the optional rig is late or unavailable.
// Built only if the chase actually starts without it. The mouth is also
// the firing pivot, so the mines always leave a visible source.
function reserveShark() {
  const root = new T.Group()
  const steel = new T.MeshStandardMaterial({ color: 0x38456d, metalness: 0.45 })
  const orange = new T.MeshBasicMaterial({ color: 0xff501a })
  const ivory = new T.MeshBasicMaterial({ color: 0xfff6d5 })
  const throat = new T.MeshBasicMaterial({ color: 0x160e20 })
  const hull = new T.SphereGeometry(1, 16, 10)
  const fin = new T.ConeGeometry(1, 1, 4)
  function part(
    geometry: T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    root.add(mesh)
    return mesh
  }
  part(hull, steel, 0, 3.8, -1.6, 2.1, 1.8, 5.4)
  part(fin, orange, 0, 6.3, -1, 0.32, 3, 1.9).rotation.x = -0.5
  part(hull, steel, 0, 4.5, 2.5, 2.1, 1, 3.3)
  part(hull, throat, 0, 3.1, 3.35, 2, 1.75, 1.45)
  part(hull, steel, 0, 2, 2.6, 1.95, 0.52, 2.9)
  for (const side of [-1, 1]) {
    part(fin, steel, 0, 3.7 + side * 1.15, -6.5, 0.35, 3.3, 1.2).rotation.x = -side * 0.55
    part(hull, orange, side * 1.45, 4.35, 4.5, 0.73, 0.18, 0.52).rotation.z = side * 0.3
    part(fin, orange, side * 3, 3.35, -1, 0.26, 4.6, 1.65).rotation.z = -side * 1.85
    for (let i = -4; i <= 4; i++)
      part(fin, ivory, i * 0.39, 3.1 + side * 0.62, 4.88 - 0.067 * i * i, 0.22, -side * 1.1, 0.24)
  }
  const jaw = new T.Object3D()
  jaw.name = 'Mandible'
  jaw.position.set(0, 3, 1.5)
  root.add(jaw)
  return { root, port: jaw }
}

// Keep the same silhouette and tail emitter if Turing starts before
// the skinned model arrives. Batch the rigid armour by finish.
function reserveScorpion() {
  const root = new T.Group()
  const blue = new T.MeshStandardMaterial({ color: 0x224ad7, metalness: 0.5, roughness: 0.32 })
  const shell = new T.MeshStandardMaterial({ color: 0x101539 })
  const cyan = new T.MeshBasicMaterial({ color: new T.Color(0x21eaff).multiplyScalar(2) })
  const hull = new T.SphereGeometry(1, 12, 8)
  const spike = new T.ConeGeometry(1, 1, 8)
  const lens = new T.TorusGeometry(0.61, 0.1, 6, 20)
  function add(part: T.Object3D, x: number, y: number, z: number) {
    part.position.set(x, y, z)
    root.add(part)
    return part
  }
  function plate(mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const part = add(new T.Mesh(hull, mat), x, y, z)
    part.scale.set(w, h, d)
    return part
  }
  plate(blue, 0, 2, -0.5, 1.95, 1.32, 2.85)
  plate(shell, 0, 2, 1.6, 1.8, 1, 1.32)
  for (const s of [-1, 1]) {
    plate(cyan, s * 0.76, 2.3, 2.72, 0.57, 0.17, 0.2).rotation.z = s * 0.34
    for (let i = 0; i < 4; i++) {
      const z = 1.35 - 1.27 * i
      plate(blue, s * 2.1, 2.5, z, 1.5, 0.34, 0.42).rotation.z = s * 0.39
      plate(cyan, s * 3.28, 2.9, z, 0.35, 0.35, 0.35)
      const leg = add(new T.Mesh(spike, shell), s * 3.6, 1.45, z)
      leg.scale.set(0.42, 3, 0.42)
      leg.rotation.z = Math.PI + s * 0.23
    }
    plate(blue, s * 2.66, 2, 1.9, 0.55, 0.6, 2.15).rotation.y = s * 0.8
    plate(blue, s * 4, 2.2, 3.6, 1.18, 1, 1.3)
    add(new T.Mesh(lens, cyan), s * 4, 2.2, 4.7)
    for (const h of [-1, 1]) plate(blue, s * 4, 2.2 + h * 0.8, 4.7, 0.59, 0.36, 1.26).rotation.x = h * 0.25
  }
  for (let i = 0; i <= 8; i++) {
    const a = i * 0.46 - 0.67
    plate(i % 2 ? cyan : blue, 0, 4.24 + 2.7 * Math.sin(a), -1.68 - 2.7 * Math.cos(a), 0.75, 0.79, 0.79)
  }
  plate(blue, 0, 4.65, 1.2, 1, 1, 1.5)
  add(new T.Mesh(lens, cyan), 0, 4.65, 2.45)
  const port = add(new T.Object3D(), 0, 4.65, 1.2)
  port.name = 'Resonator'
  batch(root)
  return { root, port }
}

export class Pursuer {
  readonly group = new T.Group()
  private body = new T.Group()
  private reserve?: { root: T.Group; port: T.Object3D }
  private mixer?: T.AnimationMixer
  private ports: T.Object3D[] = []
  private name: Monster
  private targets: ReturnType<typeof projectile>[]
  private origin = new T.Vector3()
  private aim = new T.Vector3()
  private rail?: ReturnType<typeof sonicRail>
  private debris?: T.InstancedMesh
  private chip = new T.Object3D()

  constructor(name: Monster) {
    this.name = name
    this.group.visible = false
    this.group.add(this.body)
    // Two pairs of targets can overlap on the shortest runway.
    this.targets = Array.from({ length: 4 }, () => projectile(name))
    for (const target of this.targets) this.group.add(target.group)
    if (name === 'Pulseclaw') {
      this.rail = sonicRail()
      this.group.add(this.rail)
    } else if (name === 'Nullkraken') {
      this.debris = new T.InstancedMesh(
        new T.BoxGeometry(0.37, 0.19, 0.55),
        new T.MeshStandardMaterial({ color: 0x7967ac, emissive: 0x321263 }),
        24,
      )
      this.debris.frustumCulled = false
      this.body.add(this.debris)
    }
  }

  install({ scene, animations }: GLTF) {
    if (this.reserve) {
      this.body.remove(this.reserve.root)
      const resources = new Set<T.BufferGeometry | T.Material>()
      this.reserve.root.traverse((part) => {
        if (part instanceof T.Mesh) {
          resources.add(part.geometry)
          resources.add(part.material)
        }
      })
      for (const resource of resources) resource.dispose()
      this.reserve = undefined
    }
    this.body.add(scene)
    this.mixer = new T.AnimationMixer(scene)
    this.mixer.clipAction(animations[0]).play()
    const bones = {
      Railjaw: ['Mandible'],
      Pulseclaw: ['Resonator'],
      Nullkraken: ['Mantle'],
      Prismfang: ['Crown_-1', 'Crown_+0', 'Crown_+1'],
    }[this.name]
    this.ports = bones.map((n) => scene.getObjectByName(n)!)
  }

  update(g: Game, p: T.Vector3, reduced: boolean, low: boolean, aspect = 16 / 9) {
    const { active, escape, entryZ } = g.chase
    const run = active ?? escape?.run
    const exit = escape ? (g.tick - escape.tick) / HZ : 0
    const name = this.name
    this.group.visible = run?.pursuer === name && (!!active || (!reduced && exit < 0.65))
    if (!this.group.visible || !run) return
    const z = -p.z
    const time = reduced ? 0 : Math.max(0, z - entryZ) / run.speed
    const { side, scale } = design[name]
    const turn = chaseTurn(run, entryZ, z, reduced)
    // Keep the shark and scorpion alongside until the actual reverse cut.
    const shark = name === 'Railjaw'
    const scorpion = name === 'Pulseclaw'
    const alongside = shark || scorpion
    if (alongside && !this.mixer && !this.reserve) {
      this.reserve = shark ? reserveShark() : reserveScorpion()
      this.body.add(this.reserve.root)
      this.ports = [this.reserve.port]
    }
    const returning = alongside ? (active ? 0 : 1) : reduced ? 0 : 1 - smoothstep(run.end - z, 1, 20)
    const flank = turn * (1 - returning)
    const arc = Math.sin(flank * Math.PI)
    const end = smoothstep(exit, 0.05, 0.64)
    const body = this.body
    body.visible = !active || returning < 0.54
    const winged = name === 'Prismfang'
    const narrow = 1 - smoothstep(aspect, 0.65, 1.42)
    const lateral = alongside ? 12.8 - 1.6 * narrow : winged ? 12 : 11.1
    body.position.set(
      run.x + side * (lateral * flank + (6 + 21 * returning) * arc),
      run.y + flank * (scorpion ? 1.5 : 1),
      p.z + lerp(g.chase.gap(g) + 5.5, alongside ? -9 - 6 * narrow : -15, flank),
    )
    body.rotation.set(0, side * (Math.PI + flank * (alongside ? 2.24 : 1.98)), -side * 0.24 * arc, 'YXZ')
    const size = shark ? 1.28 - 0.22 * narrow : scorpion ? 1 - 0.24 * narrow : winged ? 0.53 : 0.71
    body.scale.setScalar(lerp(scale, size, flank))
    this.mixer?.setTime(time)
    // Cock the body on the existing warning and kick back on release.
    // Sample by distance so knockback, pauses and replays agree with the
    // shot. The port follows the rig. The target stays on its deck mark.
    let load = 0,
      kick = 0
    if (active && !reduced) {
      const { descent, warning } = attacks[name]
      for (const q of run.shots) {
        const age = z + descent - q.z
        if (age < descent - warning || age > 6) continue
        load = Math.max(load, smoothstep(age, descent - warning, 0) * (1 - smoothstep(age, 0, 1.4)))
        kick = Math.max(kick, smoothstep(age, 0, 1.4) * (1 - smoothstep(age, 1.4, 6)))
      }
    }
    if (this.rail) {
      this.rail.visible = flank > 0.82 && body.visible
      this.rail.position.copy(body.position)
      this.rail.position.y -= 0.09
      this.rail.material.uniforms.travel.value = time * 12
    }
    if (name === 'Railjaw') {
      // Breach, then dive under the broken runway after the last bite.
      const rise = reduced ? 1 : smoothstep(time, 0, 0.65)
      body.position.y -= 4.6 * (1 - rise) + end * 8
      body.rotation.x += end * 1.2 - 0.34 * (1 - rise) + 0.073 * load - 0.16 * kick
      body.position.y += 0.44 * kick - 0.19 * load - flank * (1.3 - narrow)
    } else if (scorpion) {
      body.rotation.x += end * 0.83 - 0.11 * load + 0.19 * kick
      body.scale.y *= 1 - 0.09 * load + 0.07 * kick
      body.position.y -= end * 3
    } else if (name === 'Nullkraken') {
      body.scale.multiplyScalar(1 - 0.99 * end)
      body.position.y += 5 * end
      body.rotation.z += end * 3.1 + 0.18 * load - 0.09 * kick
      body.scale.x *= 1 - 0.13 * load + 0.11 * kick
      body.scale.y *= 1 + 0.105 * load - 0.077 * kick
      const debris = this.debris!
      debris.count = low || reduced || !this.mixer ? 0 : 24
      for (let i = 0; i < debris.count; i++) {
        const a = i * 2.4 + time * (1.6 + 0.1 * (i % 4)) + end * 4
        const r = (5.4 + (i % 5) * 0.8) * (1 - end)
        this.chip.position.set(r * Math.cos(a), 5 + 2.7 * Math.sin(a + i), r * 0.63 * Math.sin(a))
        this.chip.rotation.set(a, i + a * 2, a * 3)
        this.chip.updateMatrix()
        debris.setMatrixAt(i, this.chip.matrix)
      }
      debris.instanceMatrix.needsUpdate = true
    } else {
      body.position.y += end * 9
      body.rotation.x -= 0.59 * end
      body.rotation.z += 0.52 * end + side * (0.14 * load - 0.24 * kick)
      body.position.y += 0.36 * load - 0.55 * kick
    }
    this.fire(g, run, z, time, reduced, low)
  }

  private fire(g: Game, run: ChaseSpec, z: number, time: number, reduced: boolean, low: boolean) {
    const name = this.name
    const winged = name === 'Prismfang'
    const attack = attacks[name]
    let used = 0
    for (const q of run.shots) {
      const d = q.z - z
      if (!g.chase.active || d > attack.warning || d < -3 || g.encounters.hazards.tripped.has(q)) continue
      const { group, floor, shot, hoops, light, rays } = this.targets[used++]
      group.visible = true
      const lane = Math.sign(q.x - run.x) + 1
      floor.position.set(q.x, q.y + 0.075, -q.z)
      const u = floor.material.uniforms
      u.remaining.value = clamp((d - attack.impact) / (attack.warning - attack.impact), 0, 1)
      u.fade.value = smoothstep(d, -3, -attack.radius)
      u.reach.value = name === 'Pulseclaw' ? pulseRadius(d) / attack.radius : 1
      if (winged) {
        light.color.setHex(beams[lane]).multiplyScalar(2.1)
        u.ink.value.copy(light.color)
      }
      shot.visible = !reduced && d <= attack.descent && d > 0
      for (const r of rays) r.visible = false
      if (!shot.visible) continue
      const source = this.ports[winged ? lane : 0]
      if (source) {
        if (name === 'Railjaw') this.origin.set(0, 0, 3.54)
        else if (name === 'Pulseclaw') this.origin.set(0, 0, 1.7)
        else if (name === 'Nullkraken') this.origin.set(0, 1.33, 1.74)
        else this.origin.set(0, -0.52, 2.8)
        source.localToWorld(this.origin)
      } else this.origin.copy(this.body.position).y += 4
      this.aim.copy(floor.position).y += 0.19
      const progress = clamp((attack.descent - d) / (attack.descent - attack.impact), 0, 1)
      const live = d <= attack.impact
      shot.position.lerpVectors(this.origin, this.aim, progress)
      if (name === 'Railjaw') {
        const lob = Math.min(1, progress * 1.75)
        shot.position.lerpVectors(this.origin, this.aim, lob)
        shot.position.y += lob * (1 - lob) * 9 + 0.39
        shot.scale.setScalar(live ? 0.18 : 0.58)
        // The mine settles before its fuse runs out. The blast reaches
        // the perimeter before the pilot reaches the damage disk.
        const blast = 1 - smoothstep(d, attack.radius, attack.impact)
        for (const hoop of hoops) hoop.scale.setScalar(live ? (blast * attack.radius) / 0.18 : 1)
        shot.rotation.y = 12 * time
        light.color.setHex(live ? 0x4afaff : design[name].tint).multiplyScalar(2)
        // The splash crest reaches the marked boundary before contact.
        hoops[0].position.y = live ? Math.sin(blast * Math.PI) * 2.1 : 0
      } else if (name === 'Pulseclaw') {
        shot.quaternion.setFromUnitVectors(forward, this.aim.sub(this.origin).normalize())
        if (live) shot.rotation.set(-Math.PI / 2, 0, 0)
        shot.scale.setScalar(live ? Math.max(0.05, pulseRadius(d)) : 0.45 + 0.63 * progress)
        hoops.forEach((hoop, i) => {
          hoop.position.z = live ? 0 : -0.71 * i
          hoop.scale.setScalar(1 - 0.22 * i)
        })
      } else if (name === 'Nullkraken') {
        shot.position.y += 0.49 + progress * (1 - progress) * 5
        shot.scale.setScalar(0.24 + 0.54 * progress)
        shot.rotation.z = 0.45 * Math.sin(time * 5)
        shot.rotation.y = 0.6 * Math.sin(time * 3)
      } else {
        // The beam splits at the crystal and converges inside the marked lane.
        shot.position.lerpVectors(this.origin, this.aim, 0.52)
        shot.scale.set(0.61, 0.95, 0.61)
        shot.rotation.y = time * 6
        if (progress < 0.23 || d < attack.impact - 1.6) continue
        const width = live ? 0.095 : 0.028
        rays[0].visible = true
        beam(rays[0], this.origin, shot.position, width * 1.5)
        for (let i = 1; i <= 3; i++) {
          rays[i].visible = i === 2 || !low
          this.aim.x = q.x + (i - 2) * 1.03
          beam(rays[i], shot.position, this.aim, width)
        }
      }
    }
    for (; used < this.targets.length; used++) this.targets[used].group.visible = false
  }
}
