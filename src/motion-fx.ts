import * as T from 'three'
import { amber, mint, bright, tau, add } from './geometry.ts'

const samples = 20
const interval = 1 / 60

// Two tapered exhaust ribbons in one draw. Keep the samples on a fixed time
// grid, independent of how often the renderer runs.
export class Exhaust {
  private positions = new T.BufferAttribute(new Float32Array(samples * 2 * 3 * 3), 3)
  private colors = new T.BufferAttribute(new Float32Array(samples * 2 * 3 * 4), 4)
  private histories = [-1, 1].map(side => ({
    side, points: Array.from({length: samples}, () => new T.Vector3()),
    last: new T.Vector3(), tip: new T.Vector3(),
  }))
  private previous = -1
  private next = 0
  private tint = new T.Color()
  private axis = new T.Vector3()
  private sight = new T.Vector3()
  mesh: T.Mesh
  constructor() {
    const indices = []
    for (let wing = 0; wing < 2; wing++) {
      for (let i = 0; i < samples - 1; i++) {
        const a = (wing * samples + i) * 3
        indices.push(a,a+1,a+3,a+1,a+4,a+3, a+1,a+2,a+4,a+2,a+5,a+4)
      }
    }
    const geometry = new T.BufferGeometry().setIndex(indices)
    geometry.setAttribute('position', this.positions.setUsage(T.DynamicDrawUsage))
    geometry.setAttribute('color', this.colors.setUsage(T.DynamicDrawUsage))
    const material = new T.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
    })
    material.forceSinglePass = true
    this.mesh = new T.Mesh(geometry,material)
    this.mesh.frustumCulled = false
  }
  clear() {
    this.mesh.visible = false
    this.previous = -1
  }
  update(hull: T.Object3D, camera: T.Camera, t: number, thrust: number, tint: number) {
    hull.updateWorldMatrix(true,false)
    const reset = this.previous < 0 || t < this.previous || t - this.previous > 0.15
    if (reset) this.next = t + interval
    const radius = 0.145 * thrust
    const count = 8 + Math.min(1,thrust) * 11
    this.tint.setHex(tint)
    let k = 0
    for (const {side, tip, points, last} of this.histories) {
      tip.set(side * 0.74, -0.3, 0.39).applyMatrix4(hull.matrixWorld)
      if (reset) for (const p of points) p.copy(tip)
      for (let sample = this.next; sample <= t; sample += interval) {
        const p = points.pop()!
        points.splice(1,0,p.lerpVectors(last,tip,(sample-this.previous)/(t-this.previous)))
      }
      points[0].copy(tip)
      last.copy(tip)
      for (let j = 0; j < samples; j++) {
        const p = points[j]
        const fade = Math.max(0, 1 - j / count)
        this.sight.subVectors(camera.position,p)
        this.axis.subVectors(points[Math.max(0,j-1)], points[Math.min(samples-1,j+1)])
          .cross(this.sight).setLength(radius * fade)
        for(let edge = -1; edge <= 1; edge++) {
          this.positions.setXYZ(k, p.x + edge*this.axis.x, p.y + edge*this.axis.y, p.z + edge*this.axis.z)
          const strength = edge ? 1 : 2.4
          this.colors.setXYZW(k++,this.tint.r * strength, this.tint.g * strength, this.tint.b * strength, edge ? 0 : fade)
        }
      }
    }
    while (this.next <= t) this.next += interval
    this.colors.needsUpdate = this.positions.needsUpdate = true
    this.previous = t
    this.mesh.visible = true
  }
}

export class Touchdown {
  root = new T.Group()
  private mat = new T.Matrix4()
  private scale = new T.Vector3()
  private stamp = -1
  private rim = add(this.root,new T.Mesh(new T.RingGeometry(0.91,1,48),
    new T.MeshBasicMaterial({color:0xffe691,transparent:true,depthWrite:false})))
  private sparks = add(this.root, new T.InstancedMesh(new T.OctahedronGeometry(1),bright(0xffffff,1.7),24))
  constructor() {
    this.rim.rotation.x = -Math.PI / 2
    this.sparks.frustumCulled = false
  }
  clear() {
    this.root.visible = false
    this.stamp = -1
  }
  update(position: T.Vector3, event: number, age: number, impact: number, gathered: boolean) {
    if (age >= 0.34 || age < 0) return this.clear()
    this.root.visible = true
    if (this.stamp !== event) {
      this.stamp = event
      this.root.position.copy(position)
      this.root.position.y += 0.09
      this.rim.material.color.setHex(gathered ? mint : 0xffe691)
      const tint = new T.Color()
      for(let i=0;i<24;i++) this.sparks.setColorAt(i,tint.setHex(i%3 ? gathered ? mint : amber : 0xffefb5))
      this.sparks.instanceColor!.needsUpdate = true
    }
    const u = age / 0.34
    const burst = (1 - (1 - u)**3) * (1.1 + 1.65 * impact)
    this.rim.scale.setScalar(0.42 + burst)
    this.rim.material.opacity = (1 - u) ** 2
    for(let i=0;i<24;i++) {
      const angle = tau * (i / 24 + 0.031 * Math.sin(i*37))
      const weight = 0.82 + 0.32 * Math.cos(i * 13.9)
      const r = 0.43 + burst * weight
      const h = Math.sin(Math.PI * u) * (0.36 + 0.32 * Math.sin(i*17)) * (impact + 0.34)
      this.mat.makeRotationY(angle).scale(this.scale.set(0.073,0.076,0.31 * weight).multiplyScalar(1 - u))
        .setPosition(Math.sin(angle)*r,h,Math.cos(angle)*r)
      this.sparks.setMatrixAt(i,this.mat)
    }
    this.sparks.instanceMatrix.needsUpdate = true
  }
}
