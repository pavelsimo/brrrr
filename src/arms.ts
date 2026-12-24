import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { threadCasing } from './thread-geometry.ts'

const length = 0.43
const porcelain = 0xfff6df
const rubber = 0x14203c
const alloy = 0x61749a
const paint = 0xff620d

// Each side has a shoulder, a forearm, a palm and a row of knuckles.
// Model each part in its joint's own space. Both arms share one skin,
// including in the shadow pass. The elbow and cuff cover the seams.
function gloves(accent: number) {
  const parts: T.BufferGeometry[] = []
  function part(geo: T.BufferGeometry, bone: number, tint: number) {
    const n = geo.attributes.position.count
    const joints = new T.Uint16BufferAttribute(new Uint16Array(n * 4), 4)
    const weights = new T.Uint8BufferAttribute(new Uint8Array(n * 4), 4, true)
    const colors = new T.Float32BufferAttribute(new Float32Array(n * 3), 3)
    const c = new T.Color(tint)
    for (let i = 0; i < n; i++) {
      joints.setX(i, bone)
      weights.setX(i, 1)
      colors.setXYZ(i, c.r, c.g, c.b)
    }
    geo.deleteAttribute('uv')
    geo.setAttribute('skinIndex', joints)
    geo.setAttribute('skinWeight', weights)
    geo.setAttribute('color', colors)
    parts.push(geo)
  }
  const tube = (r: number, h: number, y: number) => new T.CylinderGeometry(r, r, h, 10).translate(0, y, 0)
  for (const [i, side] of [-1, 1].entries()) {
    const base = i * 4
    part(tube(0.094, length, length / 2), base, rubber)
    part(tube(0.116, 0.147, 0.17), base, alloy)
    part(new T.SphereGeometry(0.143, 10, 6), base + 1, rubber)
    part(tube(0.113, 0.32, 0.16), base + 1, alloy)
    part(tube(0.173, 0.174, 0.217), base + 1, accent)
    part(tube(0.18, 0.046, 0.254), base + 1, porcelain)
    part(tube(0.151, 0.058, 0.313), base + 1, rubber)
    part(threadCasing(0.386, 0.26, 0.334, 0.114), base + 2, porcelain)
    part(
      threadCasing(0.17, 0.214, 0.19, 0.08)
        .rotateZ(side * 0.56)
        .translate(-side * 0.181, 0.042, 0.073),
      base + 2,
      porcelain,
    )
    // Thin rubber between the curled fingers, visible even as a fist.
    part(threadCasing(0.342, 0.096, 0.275, 0.038).translate(0, 0.118, 0), base + 2, rubber)
    for (let j = -1; j <= 1; j++) {
      const finger = threadCasing(0.122, j ? 0.145 : 0.179, 0.28, 0.059)
      part(finger.rotateZ(-0.085 * j).translate(0.128 * j, 0.074, 0), base + 3, porcelain)
    }
  }
  return mergeGeometries(parts)
}

const suit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.31, metalness: 0.19 })
const kits = new Map<number, T.BufferGeometry>()

function kit(tint: number) {
  if (!kits.has(tint)) kits.set(tint, gloves(tint))
  return kits.get(tint)!
}

class Arm {
  upper = new T.Bone()
  elbow = new T.Bone()
  palm = new T.Bone()
  fingers = new T.Bone()
  private axis = new T.Vector3()
  private aim = new T.Vector3()
  private reachAt = new T.Vector3()
  private bend = new T.Vector3()
  private open = 0
  private grip = 0
  readonly side: number

  constructor(side: number) {
    this.side = side
    this.axis.set(side, 0, 0)
    this.palm.add(this.fingers)
    this.palm.scale.setScalar(1.13)
  }

  // Reach is relative to the bearing. Positive x is outboard on either
  // side, positive z points forward in both robots' modelling frames.
  reach(x: number, y: number, z: number, open: number, weight = 1) {
    const p = this.aim
    if (weight === 1) {
      p.set(this.side * x, y, z)
      this.open = open
      return
    }
    p.x += (this.side * x - p.x) * weight
    p.y += (y - p.y) * weight
    p.z += (z - p.z) * weight
    this.open += (open - this.open) * weight
  }

  solve(follow = 1, up?: T.Vector3, height = 0) {
    const root = this.upper.position.set(this.side * 0.91, -0.035, 0.018)
    // Let the hands follow a direction change, but enforce contact
    // *after* the lag so a hard bank can't pull a glove through the floor.
    const wrist = this.palm.position.copy(this.reachAt.lerp(this.aim, follow)).add(root)
    this.grip += (this.open - this.grip) * follow
    const open = this.grip
    if (up) {
      const room = 0.34 + open * 0.11
      wrist.addScaledVector(up, Math.max(0, room - height - up.dot(wrist)))
    }
    const aim = this.aim.subVectors(wrist, root)
    const distance = T.MathUtils.clamp(aim.length(), 0.12, length * 2 - 0.001)
    aim.normalize()
    wrist.copy(root).addScaledVector(aim, distance)
    // Transport the elbow plane from a straight lateral reach. The two
    // equal links form an isosceles triangle with the target at its tip.
    const q = this.upper.quaternion.setFromUnitVectors(this.axis, aim)
    const pole = this.bend.set(0, -0.6, -0.8).applyQuaternion(q)
    const elbow = this.elbow.position.lerpVectors(root, wrist, 0.5)
    elbow.addScaledVector(pole, Math.sqrt(length ** 2 - distance ** 2 / 4))
    // Keep the pivot outside the cheek even with a hand held high.
    elbow.x = this.side * Math.max(1.005, this.side * elbow.x)
    if (up) elbow.addScaledVector(up, Math.max(0, 0.183 - height - up.dot(elbow)))
    this.link(this.upper, elbow)
    const forearm = this.link(this.elbow, wrist)
    // Turn the knuckles out as the fist opens. A small outboard bias
    // keeps the wrist from spinning when the forearm points forwards.
    const x = this.side * Math.max(0.09, forearm.x * this.side)
    this.palm.rotation.set(
      Math.atan2(forearm.z, Math.hypot(x, forearm.y)) * (0.9 - 0.33 * open),
      this.side * (0.62 - 0.54 * open),
      Math.atan2(-x, forearm.y),
      'ZXY',
    )
    this.fingers.position.set(0, 0.112, 0.021 * (1 - open))
    this.fingers.rotation.x = 0.67 * (1 - open)
    this.fingers.scale.set(1 + open * 0.21, 1 + open * 0.82, 1 - open * 0.41)
  }

  private link(bone: T.Bone, end: T.Vector3) {
    const d = this.bend.subVectors(end, bone.position)
    const span = d.length()
    bone.scale.y = span / length
    bone.rotation.set(Math.atan2(d.z, Math.hypot(d.x, d.y)), 0, Math.atan2(-d.x, d.y), 'ZXY')
    return d
  }
}

// The race traverses visible nodes with updateWorldMatrix. Three only
// refreshes the skin's inverse in the recursive updateMatrixWorld path.
export class Sleeve extends T.SkinnedMesh {
  private original = this.geometry

  repaint(accent?: number) {
    this.geometry = accent === undefined ? this.original : kit(accent)
  }

  override updateWorldMatrix(parents: boolean, children: boolean, force = false) {
    super.updateWorldMatrix(parents, children, force)
    this.bindMatrixInverse.copy(this.matrixWorld).invert()
  }
}

export class Arms {
  mesh: Sleeve
  hands = [new Arm(-1), new Arm(1)]
  private last = -Infinity

  protected elapsed(t: number) {
    const dt = t - this.last
    this.last = t
    return dt < 0 || dt > 0.17 ? Infinity : dt
  }

  constructor(escort = false) {
    const mesh = new Sleeve(kit(escort ? 0x00b8e4 : paint), suit)
    const bones = this.hands.flatMap((h) => [h.upper, h.elbow, h.palm, h.fingers])
    for (const h of this.hands) mesh.add(h.upper, h.elbow, h.palm)
    mesh.bind(new T.Skeleton(bones))
    mesh.boundingSphere = new T.Sphere(new T.Vector3(), 2.3)
    if (escort) {
      mesh.scale.setScalar(0.74)
      mesh.position.y = 0.7
    }
    this.mesh = mesh
    this.rest()
  }

  rest() {
    this.last = -Infinity
    for (const h of this.hands) {
      h.reach(0.19, -0.49, 0.38, 0.18)
      h.solve()
    }
  }
}
