import * as T from 'three'
import { contact } from './arena-joints.ts'
import type { Boss } from './boss.ts'
import type { Level } from './levels.ts'

// A telescoping ram between a shoulder trunnion and the back of each weapon.
// All sleeves, hinge pins and piston rods on both sides share one draw.
export function linkage(
  arena: T.Group,
  level: Level,
  core: T.Object3D,
  head: T.Object3D,
  wings: T.Object3D[],
) {
  const cat = level === 'ampere'
  const siege = level === 'blackwell'
  if (!cat && !siege && level !== 'pascal') return () => {}
  const rig = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 10),
    new T.MeshStandardMaterial({ roughness: 0.31, metalness: 0.48, flatShading: true }),
    30,
  )
  arena.add(rig)
  rig.frustumCulled = false
  const shoulder = new T.Vector3(),
    elbow = new T.Vector3(),
    wrist = new T.Vector3()
  const pinA = new T.Vector3(),
    pinB = new T.Vector3()
  const metal = new T.Color(0x302a4b)
  const jacket = new T.Color(cat ? 0xaa3612 : siege ? 0x482b62 : 0x148b91)
  const gold = new T.Color(cat ? 0xffad48 : 0xffae33)
  const silver = new T.Color(0xb7bed1)
  const light = new T.Color(cat ? 0xffdc64 : siege ? 0xff285e : 0xffe235).multiplyScalar(2.4)
  const tint = new T.Color()
  const unit = new T.Vector3(0, 1, 0),
    point = new T.Vector3(),
    axis = new T.Vector3(),
    scale = new T.Vector3()
  const rotation = new T.Quaternion(),
    matrix = new T.Matrix4(),
    local = new T.Matrix4()
  let n = 0
  function tube(a: T.Vector3, b: T.Vector3, start: number, end: number, r: number, color: T.Color) {
    point.lerpVectors(a, b, (start + end) * 0.5)
    axis.subVectors(b, a)
    scale.set(r, axis.length() * (end - start), r)
    rotation.setFromUnitVectors(unit, axis.normalize())
    rig.setMatrixAt(n, matrix.compose(point, rotation, scale))
    rig.setColorAt(n++, color)
  }
  return (b: Boss, reduced: boolean) => {
    const age = b.contactAge
    const reveal = reduced ? 1 : T.MathUtils.smoothstep(b.age + b.introAge, 46, 99)
    const fade = reveal * (1 - T.MathUtils.smoothstep(b.collapse, 0.24, 0.63))
    rig.visible = b.active && fade > 0
    if (!rig.visible) return
    n = 0
    core.updateMatrix()
    head.updateMatrix()
    local.multiplyMatrices(core.matrix, head.matrix)
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      const wing = wings[i]
      const spent = cat && b.broken.has(i)
      const sever = spent && !reduced && b.impact.x === 5 * s ? 1 - T.MathUtils.smoothstep(age, 0, 36) : 0
      if (!wing.visible && !sever) continue
      shoulder.set(s * 1.86, 0.02, 0.08).applyMatrix4(local)
      wing.updateMatrix()
      wrist
        .set(s * 1.63, -0.5, 0.14)
        .applyMatrix4(wing.matrix)
        .applyMatrix4(core.matrix)
      const weight = fade * (spent ? sever : Math.min(1, wing.scale.x))
      if (weight <= 0) continue
      elbow.lerpVectors(shoulder, wrist, 0.48)
      elbow.x += s * (cat ? 2.45 : siege ? 2.04 : 1.55)
      elbow.y += cat ? 1.06 : 0.45
      elbow.z -= cat ? 1.48 : 2.26
      if (spent) {
        wrist.lerp(elbow, 1 - 0.34 * sever)
        elbow.lerp(shoulder, 1 - sever)
        wrist.lerp(shoulder, 1 - sever)
      }
      const k = weight * (cat ? 0.88 : siege ? 1.07 : 0.9)
      tint.copy(light).lerp(gold, spent ? 1 : 0)
      tube(shoulder, elbow, 0, 1, 0.48 * k, metal)
      tube(shoulder, elbow, 0.05, 0.67, 0.75 * k, jacket)
      tube(shoulder, elbow, 0.18, 0.27, 0.78 * k, gold)
      tube(shoulder, elbow, 0.51, 0.58, 0.78 * k, tint)
      tube(shoulder, elbow, 0.68, 0.85, 0.55 * k, silver)
      tube(elbow, wrist, 0, 1, 0.4 * k, silver)
      tube(elbow, wrist, 0.08, 0.54, 0.67 * k, metal)
      tube(elbow, wrist, 0.12, 0.43, 0.72 * k, jacket)
      tube(elbow, wrist, 0.43, 0.48, 0.74 * k, gold)
      tube(elbow, wrist, 0.75, 0.98, 0.58 * k, metal)
      tube(elbow, wrist, 0.77, 0.84, 0.62 * k, tint)
      pinA.copy(elbow)
      pinB.copy(elbow)
      pinA.z -= 0.78 * k
      pinB.z += 0.78 * k
      tube(pinA, pinB, 0, 1, 0.94 * k, jacket)
      tube(pinA, pinB, 0.83, 1.08, 0.7 * k, gold)
      tube(pinA, pinB, 1.08, 1.12, 0.52 * k, metal)
      tube(pinA, pinB, 1.12, 1.17, 0.29 * k, tint)
    }
    rig.count = n
    rig.instanceMatrix.needsUpdate = true
    if (rig.instanceColor) rig.instanceColor.needsUpdate = true
  }
}

// A socket can be released at any point in a wind-up. Keep the last
// rendered pose through the first few ticks of the return flight so the
// attack clock resetting doesn't teleport the head or fists.
export function followThrough(objects: T.Object3D[]) {
  const poses = objects.map((node) => ({
    node,
    p: new T.Vector3(),
    q: new T.Quaternion(),
    s: new T.Vector3(),
  }))
  let previous: Boss | undefined
  let tick = 0,
    phase = 0,
    act = 0,
    start = -1000
  return (b: Boss, still: boolean) => {
    if (!still && b === previous && b.age >= tick && b.age - tick < 18) {
      if (b.phase < phase || act !== b.act || (phase === 0 && b.phase > 0)) start = b.age
      const u = T.MathUtils.smoothstep(b.age - start, 0, 22)
      if (u < 1)
        for (const { node, p, q, s } of poses) {
          node.position.lerp(p, 1 - u)
          node.quaternion.slerp(q, 1 - u)
          node.scale.lerp(s, 1 - u)
        }
    } else start = -1000
    tick = b.age
    phase = b.phase
    act = b.act
    previous = b
    if (tick - start >= 22 || still || start < 0)
      for (const { node, p, q, s } of poses) {
        p.copy(node.position)
        q.copy(node.quaternion)
        s.copy(node.scale)
      }
  }
}

// Protect the low corners of the cuffs when the chassis twists. Correct in
// arena space, then take that displacement back through the parent's rotation.
export function stops(core: T.Object3D, head: T.Object3D, wings: T.Object3D[], level: Level) {
  const cat = level === 'ampere'
  if (level === 'volta') {
    const tips = wings.map((wing) => contact(wing))
    return (b: Boss) => {
      if (b.defeated) return
      core.updateMatrix()
      for (const clear of tips) clear(b, core.matrix)
    }
  }
  const pipes = level === 'fermi'
  const fingers = level === 'blackwell' || level === 'pascal'
  if (!cat && !pipes && !fingers && level !== 'maxwell') return () => {}
  const mat = new T.Matrix4(),
    inverse = new T.Matrix4(),
    up = new T.Vector3(),
    p = new T.Vector3()
  function clearance(b: Boss, x: number, y: number, z: number) {
    p.set(x, y, z).applyMatrix4(mat)
    return b.elevation(p.x, -p.z) + 0.1 - p.y
  }
  return (b: Boss) => {
    if (b.defeated && b.contactAge >= 0) return
    core.updateMatrix()
    inverse.copy(core.matrix).invert()
    up.setFromMatrixColumn(inverse, 1)
    if (cat) {
      head.updateMatrix()
      mat.multiplyMatrices(core.matrix, head.matrix)
      let delta = 0
      for (const s of [-1, 1])
        delta = Math.max(delta, clearance(b, 1.05 * s, -2.16, 0.83), clearance(b, 1.77 * s, -1.42, 0.23))
      head.position.addScaledVector(up, delta)
    }
    wings.forEach((wing, i) => {
      if (!wing.visible || (cat && b.broken.has(i))) return
      wing.updateMatrix()
      mat.multiplyMatrices(core.matrix, wing.matrix)
      const s = i ? 1 : -1
      let delta = 0
      if (pipes) {
        // The four boots are staggered and can land on different keys.
        for (let k = 0; k < 4; k++)
          delta = Math.max(delta, clearance(b, s * (0.76 + k * 0.857), -1.74 + 0.245 * k, 0.41 + 0.05 * k))
      } else {
        for (const x of [s * 0.98, s * 2.35]) {
          delta = Math.max(delta, clearance(b, x, -1.66, 0.25), clearance(b, x, -1.66, 1.91))
          if (fingers) delta = Math.max(delta, clearance(b, x, -2.25, 2.06))
        }
      }
      wing.position.addScaledVector(up, delta)
    })
  }
}
