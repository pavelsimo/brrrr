import * as T from 'three'
import type { Packet } from './foes.ts'

import { signalTime as seconds } from './energy.ts'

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

// A lock can hide an entire charger on a stair. Repeat its lane chevrons
// above the obstruction, with the same warning colour and movement.
export function blindCorner() {
  const ink = signal(`
    vec2 p=at*2.-1.;
    float d=abs(abs(p.y-.52*abs(p.x)+.23+.055*sin(seconds*11.))-.30);
    float edge=max(d,abs(p.x)-.65);
    vec3 col=mix(vec3(1.,.026,.061),vec3(.029,.008,.047),smoothstep(.133,.175,edge));
    col+=vec3(.85,.52,.21)*(1.-smoothstep(.01,.058,edge));
    gl_FragColor=vec4(col,1.-smoothstep(.22,.255,edge));`)
  ink.depthTest = false
  const mesh = new T.Mesh(new T.PlaneGeometry(1.48, 1.39), ink)
  mesh.visible = false
  mesh.renderOrder = 4
  return mesh
}

// The UV origin is at the far end of the cast. Keep both edges stationary
// while the chevron train travels out from the charging Interrupt.
export function aimMaterial() {
  return signal(`
    float x=abs(at.x*2.-1.);
    float z=(1.-at.y)*reach;
    float aa=clamp(fwidth(z)*.54,.013,.21);
    float phase=z*.36-seconds*1.94;
    float cut=abs(fract(phase+.24*x)-.5);
    float chevron=(1.-smoothstep(.061-aa*.36,.097+aa*.36,cut))*(1.-smoothstep(.52,.61,x));
    float tick=(1.-smoothstep(.15,.23,abs(fract(phase*3.+x*.4)-.5)))*
      smoothstep(.65,.72,x)*(1.-smoothstep(.82,.88,x));
    float front=1.-smoothstep(.05,.21,reach-z);
    float line=max(smoothstep(.86,.95,x),front);
    float sweep=pow(max(0.,cos(1.78*z-seconds*11.)),4.);
    float rim=exp(-7.*(1.-x));
    vec3 inside=vec3(.19,.006,.034)+vec3(.34,.012,.004)*(rim+sweep*.31);
    vec3 color=mix(inside,vec3(1.34,.052,.026),tick+.66*rim);
    color=mix(color,vec3(1.91,.73,.11),line);
    color=mix(color,vec3(2.15,1.65,.71),chevron);
    color+=line*sweep*vec3(.67,1.,.79);
    gl_FragColor=vec4(color,min(1.,.47+.28*rim+.17*tick+.53*max(line,chevron)));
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

// A single transparent pass for the captain's sight, the dive wakes and
// contact flashes. instanceColor carries the shape, progress and intensity.
export function diveSignals(capacity: number) {
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 at;
        varying vec3 cue;
        void main() {
          cue = instanceColor;
          at = uv*2.-1.;
          vec4 eye = modelViewMatrix*instanceMatrix[3];
          if (cue.x < .5) {
            // Strike ring sits on the surface.
            eye = modelViewMatrix*instanceMatrix*vec4(position,1.);
          } else if (cue.x < 2.5) {
            // Sight and jet wakes are foreshortened ribbons in world space.
            vec3 path = mat3(modelViewMatrix)*instanceMatrix[2].xyz;
            vec3 across = cross(eye.xyz,path);
            across /= max(length(across),.001);
            eye.xyz += across*at.y*instanceMatrix[0].x + path*uv.x;
            at.x = uv.x;
          } else {
            // The flash faces the camera, right at the contact point.
            eye.xy += position.xy * instanceMatrix[0].x;
          }
          gl_Position = projectionMatrix*eye;
        }
      `,
      fragmentShader: `
        varying vec2 at;
        varying vec3 cue;
        void main() {
          float u = cue.y;
          float d = length(at);
          float a = atan(at.y,at.x);
          float alpha;
          vec3 pink = vec3(1.7,.009,.12);
          vec3 sun = vec3(2.6,.93,.12);
          vec3 light = vec3(2.8,2.1,1.3);
          vec3 ink;
          if (cue.x < .5) {
            float aa = clamp(fwidth(d),.01,.1);
            float rim = 1.-smoothstep(.043,.043+aa,abs(d-.66));
            float arc = (1.-smoothstep(.045,.045+aa,abs(d-(.97-.31*u))))
              *smoothstep(-.4,.15,cos(a*4.));
            vec2 q = abs(at);
            float teeth = step(.58,max(q.x,q.y))*step(max(q.x,q.y),.85)
              *step(min(q.x,q.y),.68*(max(q.x,q.y)-.57));
            float point = 1.-smoothstep(.09,.09+aa,d);
            ink = mix(pink,sun,max(arc,teeth)*(.45+.55*u)) + point*light;
            alpha = .17*(1.-smoothstep(.52,.67,d)) + max(max(rim,arc),max(point,teeth));
          } else if (cue.x < 1.5) {
            float y = abs(at.y);
            float dash=abs(fract(6.*at.x-u*2.)-.5);
            float pin=1.-smoothstep(.17,.38,y);
            float facet=1.-smoothstep(.18,.28,dash+.26*y);
            ink=mix(pink,sun,facet)+light*.57*pin;
            alpha=(.33+.67*facet)*(1.-smoothstep(.21,1.,y))+pin*.26;
          } else if (cue.x < 2.5) {
            float w = 1.-at.x;
            float y = abs(at.y);
            float core = 1.-smoothstep(.03,.38*w+.04,y);
            alpha = (core+.65*max(0.,1.-y))*w;
            vec3 jet = u < 0. ? vec3(.56,.09,2.) : mix(pink,sun,u);
            ink = mix(jet,light,core*.86);
          } else if (cue.x < 3.5) {
            float star = .37+.48*pow(abs(cos(a*3.+.34)),9.);
            float slash = 1.-smoothstep(star-.06,star+.02,d);
            float ring = 1.-smoothstep(.014,.079,abs(d-.41-.49*u));
            ink = mix(vec3(.16,2.6,2.),sun,slash) + light*max(0.,1.-2.*d);
            alpha = max(slash*(1.-u),ring*.9)*(1.-u*u);
          } else if (cue.x < 4.5) {
            // Split the lens into two bright half-rings.
            float arc = abs(d-.48-.43*u);
            float edge = 1.-smoothstep(.06,.13,arc);
            ink = mix(sun,light,edge);
            alpha = edge*smoothstep(.04,.21,abs(at.x))*(1.-u*u);
          } else {
            // A pair of shearing wing strokes leaves the centre open.
            vec2 q = abs(at);
            float ray = abs(q.y-.54*q.x-.27*u);
            ink = mix(vec3(.85,.13,2.),light,1.-d);
            alpha = (1.-smoothstep(.0,.13,ray))*smoothstep(.06,.25,q.x)
                   *(1.-smoothstep(.67,1.,d))*(1.-u*u);
          }
          gl_FragColor = vec4(ink,clamp(alpha*cue.z,0.,1.));
          #include <colorspace_fragment>
        }`,
    }),
    capacity,
  )
  mesh.material.forceSinglePass = true
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return mesh
}

// A shared sheet for hit shapes. The first column holds width, the second
// holds age or a world-space tail vector, and the third selects the cutout.
export function strikeMarks() {
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 at;
        varying vec3 tint;
        varying float shape, age;
        void main(){
          vec4 eye = modelViewMatrix * instanceMatrix[3];
          float width = instanceMatrix[0].x;
          age = instanceMatrix[1].y;
          shape = instanceMatrix[2].z;
          tint = instanceColor;
          at = 2.*uv-1.;
          if (instanceMatrix[0].w > 2.5) {
            shape = instanceMatrix[0].w;
            eye = modelViewMatrix * vec4((instanceMatrix*vec4(position,1.)).xyz,1.);
          } else if (shape > .5 && shape < 1.5) {
            vec3 path = mat3(modelViewMatrix)*instanceMatrix[1].xyz;
            vec3 across = cross(eye.xyz,path);
            float len = max(.001,length(across));
            eye.xyz += path*uv.x + across*(width*at.y/len);
            at.x = uv.x;
          } else {
            eye.xy += position.xy * width;
          }
          gl_Position = projectionMatrix*eye;
        }`,
      fragmentShader: `
        varying vec2 at;
        varying vec3 tint;
        varying float shape, age;
        void main(){
          vec3 paper = vec3(3.2,2.7,1.9);
          vec3 ink = tint*1.52;
          float alpha;
          if (shape < .5) {
            // Uneven spokes peel off the rim, leaving the victim exposed.
            float r = length(at);
            float a = atan(at.y,at.x);
            float edge = .27 + .48*age;
            float ray = max(pow(abs(cos(a*3.+.54)),16.),.68*pow(abs(cos(a*5.-.8)),26.));
            float outR = .34 + .62*ray + .25*age*(1.-ray);
            float splash = (1.-smoothstep(outR-.03,outR,r))*smoothstep(.10+.66*age,.2+.66*age,r);
            float band = abs(edge-r);
            float cut = smoothstep(-.8,.15,sin(3.*a+age*3.1));
            float arc = (1.-smoothstep(.032,.065,band))*cut;
            ink = mix(ink,paper,max(splash*(1.-smoothstep(.12,.65,r)),arc*step(band,.013)*.7));
            alpha = max(splash,arc)*(1.-age*age);
          } else if (shape < 1.5) {
            // One thick stroke with a thin parallel cut along each edge.
            float w = 1.-at.x;
            float d = abs(at.y-.23*at.x*w)/max(w,.035);
            float core = 1.-smoothstep(.23,.44,d);
            float sides = 1.-smoothstep(.042,.145,abs(d-.79));
            ink = mix(ink,paper,core*.53);
            alpha = (core+sides*.88+.32*max(0.,1.-d))*sqrt(w);
          } else if (shape < 2.5) {
            float a = age*2.9;
            vec2 p = abs(mat2(cos(a),sin(a),-sin(a),cos(a))*at);
            float star = min(p.x,p.y)*2.9 + max(p.x,p.y)*.65;
            ink = mix(paper,ink,smoothstep(.1,.45,star));
            alpha = (1.-smoothstep(.51,.61,star+.51*age*age))*(1.-age*age);
          } else {
            vec2 p = abs(at);
            float mask = length(p);
            if (shape < 3.5) {
              mask = length(max(p*vec2(2.,1.)-vec2(1.38,.38),vec2(0.)))+.38;
              p.x = abs(p.x*2.-.96);
            }
            float d = max(abs(p.x-p.y)*.71,max(p.x,p.y)-.35);
            float aa = clamp(fwidth(d)*.5,.04,.22);
            float crossEye = 1.-smoothstep(.2-aa,.2+aa,d);
            ink = mix(vec3(.015,.006,.034),1.85*ink,crossEye);
            alpha = 1.-smoothstep(.9,1.,mask);
          }
          gl_FragColor = vec4(ink,clamp(alpha,0.,1.));
          #include <colorspace_fragment>
        }`,
    }),
    48,
  )
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.material.forceSinglePass = true
  mesh.frustumCulled = mesh.visible = false
  mesh.renderOrder = 2
  return mesh
}

// A dashed sight runs along the actual bore. The last glint and the open
// pressure ring face the camera so the cube remains readable at release.
export function cannonSignals(capacity: number) {
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 cue;
        varying vec2 at;
        void main(){
          cue = instanceColor;
          at = uv*2.-1.;
          vec4 eye = modelViewMatrix*instanceMatrix[3];
          if (cue.x < .5) {
            vec3 travel = mat3(modelViewMatrix)*instanceMatrix[2].xyz;
            vec3 across = cross(eye.xyz,travel);
            across /= max(length(across),.001);
            eye.xyz += travel*uv.x + across*at.y*.235;
            at.x = uv.x;
          } else {
            eye.xy += position.xy*instanceMatrix[0].x;
          }
          gl_Position = projectionMatrix*eye;
        }
      `,
      fragmentShader: `
        varying vec3 cue;
        varying vec2 at;
        void main(){
          float t = cue.y;
          float d = length(at);
          vec3 hot = vec3(1.6,.084,.013);
          vec3 sun = vec3(2.,1.24,.42);
          if(cue.x < .5) {
            float y = abs(at.y);
            float d=abs(fract(6.*at.x-cue.z*2.35)-.5);
            float core=1.-smoothstep(.04,.23,y);
            float dart=1.-smoothstep(.14,.23,d+y*.27);
            float line=1.-smoothstep(.04,.18,abs(y-.64));
            float alpha=(.42*core+.28*(1.-y)+.6*dart+.25*line*dart)*(1.-smoothstep(.83,1.,at.x));
            gl_FragColor=vec4(mix(hot,sun,dart*.69)+sun*core*.36,alpha*t);
          } else if(cue.x < 1.5) {
            vec2 q = abs(at);
            float arm = min(q.y + q.x*.032, q.x + q.y*.081);
            float glint = (1.-smoothstep(.011,.053,arm))*(1.-smoothstep(.28,1.,d));
            float fire = (1.-smoothstep(.0,.48,d))*(.36+.44*t);
            gl_FragColor = vec4(mix(hot,sun,glint),cue.z*min(1.,fire+glint*t));
          } else {
            float radius = .28+.67*(1.-(1.-t)*(1.-t));
            float edge = 1.-smoothstep(.006,.072,abs(d-radius));
            float spoke = pow(abs(cos(atan(at.y,at.x)*5.)),12.)*smoothstep(.27,.53,d);
            gl_FragColor = vec4(mix(hot,sun,edge),cue.z*(1.-t)*max(edge,spoke*(1.-smoothstep(.54,.94,d))));
          }
          #include <colorspace_fragment>
        }
      `,
    }),
    capacity,
  )
  mesh.frustumCulled = false
  mesh.material.forceSinglePass = true
  mesh.visible = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}
