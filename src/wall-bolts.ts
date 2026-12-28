import * as T from 'three'
import { shock } from './chase.ts'
import type { Point } from './course.ts'
import type { Game } from './sim.ts'

const { clamp, lerp, smoothstep } = T.MathUtils
export const scanRail = { x: 10.15, y: 1.15, launchZ: 12 }

// A contracting dial counts down to impact. Keep the bolt legible inside
// the live field even when reduced motion disables the sparks.
function marker() {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2 * shock.radius, 2 * shock.radius),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        remaining: { value: 1 },
        clock: { value: 0 },
        fade: { value: 1 },
      },
      vertexShader: `varying vec2 p;
        void main(){
          p=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 p;
        uniform float remaining,clock,fade;
        void main(){
          float r=length(p),aa=max(fwidth(r),.008);
          if(r>1.)discard;
          float a=atan(p.y,p.x);
          vec3 amber=vec3(2.4,.61,.012),white=vec3(3.,2.52,1.12);
          float rim=1.-smoothstep(.049,.049+aa,abs(r-.925));
          // Two opposing wedges make a lightning bolt.
          vec2 q=p.y>0.?p:-p;
          float bolt=max(q.y-.56,max(-.32+.76*q.y-q.x,q.x-.09-.09*q.y));
          float icon=1.-smoothstep(-aa,aa,bolt);
          vec3 c=vec3(.055,.008,.013);
          if(remaining>0.){
            float dial=1.-smoothstep(.023,.023+aa,abs(r-.48-.35*remaining));
            c+=amber*(rim*step(-.45,cos(12.*a))+dial);
          }else{
            float arc=.65+.086*sin(7.*a+clock*8.)+.048*sin(17.*a-clock*14.);
            float wire=1.-smoothstep(.018,.035+aa,abs(r-arc));
            c+=vec3(.74,.055,.003)*(.42+r)+amber*rim+white*wire;
          }
          gl_FragColor=vec4(mix(c,white,icon),fade*(1.-smoothstep(1.-aa,1.,r)));
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = 1
  mesh.visible = false
  return mesh
}

export class WallBolts {
  private markers = [marker()]
  private pose = new T.Object3D()
  private point = new T.Vector3()
  private previous = new T.Vector3()
  private color = new T.Color()
  // At most two overlapping pairs, with 16 pieces per bolt.
  private sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ fog: false }),
    64,
  )
  private parent: T.Group

  constructor(parent: T.Group) {
    this.parent = parent
    this.sparks.setColorAt(0, this.color)
    this.sparks.frustumCulled = false
    this.sparks.visible = false
    parent.add(this.markers[0], this.sparks)
  }

  private bolt(q: Point, railX: number, railZ: number, d: number, t: number, n: number) {
    const m = this.pose
    const flight = (shock.descent - d) / (shock.descent - shock.impact)
    const burst = (shock.impact - d) / 4
    if (burst >= 1) return
    for (let i = 0; i < n; i++) {
      const a = i * 2.4
      const tail = 1 - i / n
      if (flight < 1) {
        // Arc in from the scan rail. Join successive points with tapered
        // segments so the trail stays continuous even at low detail.
        const f = Math.max(0, flight - (0.34 * i) / n)
        const jitter = i ? 0.26 * Math.sin(a + t * 24) : 0
        this.point.set(
          lerp(railX, q.x, f * f),
          q.y + scanRail.y * (1 - f) + 15 * f * (1 - f) + jitter,
          lerp(railZ, -q.z, f),
        )
        m.position.copy(this.point)
        if (i === 0) {
          m.scale.setScalar(0.64)
          m.rotation.set(a, t * 9, a)
        } else {
          m.lookAt(this.previous)
          m.scale.set(0.23 * tail, 0.23 * tail, 0.76 * m.position.distanceTo(this.previous))
          m.position.lerp(this.previous, 0.5)
        }
        this.previous.copy(this.point)
      } else {
        const r = burst * (1 + 0.18 * (i % 4))
        m.position.set(
          q.x + Math.sin(a) * r,
          q.y + 0.12 + (4 + (i % 6)) * burst * (1 - burst),
          -q.z + Math.cos(a) * r,
        )
        m.scale.set(0.1, 0.48, 0.1).multiplyScalar(1 - burst)
        m.rotation.set(0, a, burst * 1.8)
      }
      m.updateMatrix()
      this.color.setRGB(3, 0.08 + 2 * tail ** 3, i ? 0.018 : 0.86)
      this.sparks.setColorAt(this.sparks.count, this.color)
      this.sparks.setMatrixAt(this.sparks.count++, m.matrix)
    }
  }

  update(g: Game, z: number, reduced: boolean, low: boolean) {
    const run = g.chase.active
    let used = 0
    this.sparks.count = 0
    if (run?.pursuer === 'Memory Wall') {
      const t = reduced ? 0 : (z - g.chase.entryZ) / run.speed
      for (const q of run.shots) {
        const d = q.z - z
        if (d > shock.warning || d < -3 || g.encounters.hazards.tripped.has(q)) continue
        if (used === this.markers.length) {
          const next = marker()
          this.markers.push(next)
          this.parent.add(next)
        }
        const target = this.markers[used++]
        target.visible = true
        target.position.set(q.x, q.y + 0.067, -q.z)
        const u = target.material.uniforms
        u.remaining.value = clamp((d - shock.impact) / (shock.warning - shock.impact), 0, 1)
        u.clock.value = t
        u.fade.value = smoothstep(d, -3, -shock.radius)
        if (reduced || d > shock.descent) continue
        const side = Math.sign(q.x - run.x) || 1
        this.bolt(q, run.x + side * scanRail.x, g.chase.gap(g) - z - scanRail.launchZ, d, t, low ? 9 : 16)
      }
    }
    for (; used < this.markers.length; used++) this.markers[used].visible = false
    this.sparks.visible = this.sparks.count > 0
    if (this.sparks.visible) {
      this.sparks.instanceMatrix.needsUpdate = true
      this.sparks.instanceColor!.needsUpdate = true
    }
  }
}
