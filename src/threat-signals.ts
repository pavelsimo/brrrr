import * as T from 'three'
import type { Packet } from './foes.ts'

const seconds = { value: 0 }

export function updateSignals(t: number, reduced: boolean) {
  seconds.value = reduced ? 0 : t
}

function signal(effect: string) {
  const material = new T.ShaderMaterial({
    uniforms: { seconds },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 at;
      varying float reach;
      void main(){
        reach = length(modelMatrix[2].xyz);
        at = uv;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform float seconds;
      varying float reach;
      varying vec2 at;
      void main(){
        ${effect}
        #include <colorspace_fragment>
      }
    `,
  })
  material.forceSinglePass = true
  return material
}

// The UV origin is at the far end of the cast. Keep both edges stationary
// while the chevron train travels out from the charging Interrupt.
export function aimMaterial() {
  return signal(`
    float x = abs(at.x*2.-1.);
    float y = 1.-at.y;
    float edge = smoothstep(.89,.94,x);
    float cap = smoothstep(.988,.994,y);
    float progress = y*reach*.318;
    float band = abs(fract(progress + x*.21 - seconds*1.83)-.5);
    float aa = min(.12,fwidth(progress)*.58);
    float arrows = (1.-smoothstep(.085-aa,.102+aa,band))*(1.-smoothstep(.63,.68,x));
    float marks = (1.-smoothstep(.19,.28,abs(fract(progress*3.+x*.42)-.5)))
                  *smoothstep(.69,.75,x)*(1.-smoothstep(.83,.88,x));
    float glow = exp(-7.*(1.-x));
    float line = max(edge,cap);
    vec3 hot = vec3(1.1,.008,.024);
    vec3 color = mix(hot,vec3(2.25,.25,.086),max(line,arrows));
    color = mix(color,vec3(.11,.004,.03),marks);
    gl_FragColor = vec4(color,.27+.14*glow+.58*line+(.46*arrows+.44*marks)*(1.-line));
  `)
}

// Divergence retains a continuous plasma core even at the trough between
// pulses. Filaments leave one coil and rejoin precisely at the other.
export function tetherMaterial() {
  return signal(`
    float x = at.x;
    float y = at.y*2.-1.;
    float wave = sin(6.283185*x*4. - seconds*8.)*sin(x*3.141593);
    float bolt = y-.48*wave;
    float fuzz = min(.24,fwidth(y)*.42);
    float core = 1.-smoothstep(.09-fuzz,.17+fuzz,abs(y));
    float arc = 1.-smoothstep(.018-fuzz,.086+fuzz,abs(bolt));
    float glow = exp(-abs(y)*3.);
    float nodes = pow(max(0.,cos(18.85*x-seconds*6.)),6.);
    vec3 color = mix(vec3(2.,.058,.44),vec3(.39,1.7,2.1),arc);
    color += vec3(.38,1.1,1.62)*core*(1.+nodes*.64);
    gl_FragColor = vec4(color,min(1.,.61*glow+core+arc*.85)*(1.-smoothstep(.74,1.,abs(y))));
  `)
}

// A single ribbon pass for the active packet pool. The long axis follows
// velocity in 3D while the short axis always faces the camera. A deflection
// restarts the wake in mint so it is clear which shots have been returned.
export class PacketWakes {
  private pose = new T.Matrix4()
  private velocity = new T.Vector3()
  private origin = new T.Vector3()
  private up = new T.Vector3(0, 1, 0)
  private inbound = new T.Color(0xff6a16)
  private reflected = new T.Color(0x20ffd2)
  mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec2 at;
        varying vec3 tint;
        void main(){
          at = vec2(uv.x,2.*uv.y-1.);
          tint = instanceColor;
          vec4 eye = modelViewMatrix*instanceMatrix[3];
          vec3 travel = mat3(modelViewMatrix)*instanceMatrix[2].xyz;
          vec3 across = cross(eye.xyz,travel);
          across /= max(length(across),.001);
          eye.xyz += across*at.y*.52 - travel*at.x;
          gl_Position = projectionMatrix*eye;
        }
      `,
      fragmentShader: `
        varying vec2 at;
        varying vec3 tint;
        void main(){
          float y = abs(at.y);
          float width = 1.-at.x;
          float streak = 1.-smoothstep(.0,.41*width+.02,y);
          float rail = 1.-smoothstep(.02,.09,abs(y-.63*width));
          float halo = width*(1.-smoothstep(.0,.98,y));
          gl_FragColor = vec4(tint+vec3(.83,.56,.14)*streak, width*(streak+.51*rail+.42*halo));
          #include <colorspace_fragment>
        }
      `,
    }),
    8,
  )
  constructor() {
    this.mesh.frustumCulled = false
    this.mesh.material.forceSinglePass = true
    this.mesh.visible = false
  }
  update(packets: Packet[], reduced: boolean, tick: number) {
    const mesh = this.mesh
    mesh.visible = !reduced && packets.length > 0
    if (!mesh.visible) return
    mesh.count = Math.min(mesh.instanceMatrix.count, packets.length)
    for (let i = 0; i < mesh.count; i++) {
      const { p, v, returned, born } = packets[i]
      this.velocity.set(v.x, v.y, -v.z)
      this.pose.lookAt(this.velocity, this.origin, this.up)
      const length = Math.min(1, (tick - born) / 14) * (returned ? 4.6 : 3.1)
      this.pose.scale(this.velocity.set(1, 1, length))
      this.pose.setPosition(p.x, p.y, -p.z)
      mesh.setMatrixAt(i, this.pose)
      mesh.setColorAt(i, returned ? this.reflected : this.inbound)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
  }
}
