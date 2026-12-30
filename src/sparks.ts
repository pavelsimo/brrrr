import * as T from 'three'
import { gems } from './crystals.ts'

// A short fan of luminous flakes. The vertices follow a ballistic arc in
// world space, so the warp can overtake its own shower during a boost.
export class Sparks {
  private start = -1
  private uniforms = {
    age: { value: 0 },
    tint: { value: new T.Color() },
    spread: { value: 1 },
    thrust: { value: 0 },
    pickup: { value: 0 },
  }
  mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        uniform float age, spread, thrust, pickup;
        varying vec2 coord;
        varying float fade, glint, shard;
        void main() {
          float id = float(gl_InstanceID);
          float angle = id*2.39996;
          float seed = fract(id*.38197 + .37);
          float speed = fract(id*.7241+.1);
          float t = max(0.,age-seed*.05);
          vec3 velocity = vec3(cos(angle)*(4.+speed*6.)*spread,
                               1.+6.*fract(id*.451),sin(angle)*3.-thrust);
          // On crystal collection four arcs of the gold bezel fly apart
          // while the gem itself breaks into a shower in its own color.
          shard = pickup * (1.-step(4.,id));
          float theta = (id+.5)*1.570796;
          vec3 arc = vec3(cos(theta),sin(theta),0.);
          velocity = mix(velocity,vec3(arc.xy*vec2(6.7,3.8),-5.)+vec3(0.,2.8,0.),shard);
          vec3 p = velocity*t + arc*(.56*shard);
          p.y -= 12.*t*t;
          vec4 eye = modelViewMatrix*vec4(p,1.);
          vec2 dir = (mat3(modelViewMatrix)*(velocity-vec3(0.,24.*t,0.))).xy;
          dir /= max(length(dir),.001);
          float life = t/mix(.26+.26*speed,.25,shard);
          fade = (1.-smoothstep(.19,1.,life))*smoothstep(-.86,-.4,p.y);
          glint = step(.67, seed)*(1.-shard);
          float angleOut = theta+1.57+t*4.;
          dir = mix(dir,vec2(cos(angleOut),sin(angleOut)),shard);
          vec2 size = mix(mix(vec2(.95,.18),vec2(.31),glint),vec2(.79,.39),shard)*fade;
          eye.xy += mat2(dir,vec2(-dir.y,dir.x))*(size*position.xy);
          coord = position.xy*2.;
          gl_Position = projectionMatrix*eye;
        }`,
      fragmentShader: `
        uniform vec3 tint;
        varying vec2 coord;
        varying float fade, glint, shard;
        void main(){
          vec2 p = abs(coord);
          float shape = mix(p.x + p.y*1.6,p.x+p.y+6.*p.x*p.y,glint);
          float core = 1.-smoothstep(.15,.83,shape);
          float glow = max(0.,1.-length(p));
          float band = abs(length(vec2(.68*coord.x,1.-.34*coord.y))-1.);
          float edge = 1.-smoothstep(.73,.97,p.x);
          core = mix(core,(1.-smoothstep(.035,.086,band))*edge,shard);
          vec3 color = mix(tint*1.7,vec3(2.4,.81,.018),shard);
          gl_FragColor = vec4(color+core*core,fade*(core+.46*glow*glow));
          #include <colorspace_fragment>
        }`,
    }),
    32,
  )
  constructor() {
    this.mesh.visible = false
    this.mesh.frustumCulled = false
  }
  fire(event: string, value: number, time: number, position: T.Vector3) {
    if (event === 'recover') this.start = -1
    const boost = event === 'coalesce' || event === 'warpPop' || event === 'parry' || event === 'railBoost'
    const hit = event === 'loss' || event === 'hit' || event === 'overheat'
    if (!boost && !hit && event !== 'crystal') return
    this.start = time
    this.mesh.position.copy(position).y += boost ? 0.37 : 0.92
    this.uniforms.tint.value.setHex(
      event === 'railBoost' ? 0xffbc28 : boost ? 0x61ffdc : hit ? 0xff4821 : gems[value].color,
    )
    this.uniforms.spread.value = boost ? 1.65 : hit ? 1.15 : 0.86
    this.uniforms.thrust.value = boost ? 3 : hit ? 0 : 6
    this.uniforms.pickup.value = Number(event === 'crystal')
    this.mesh.count = boost ? 32 : hit ? 25 : 22
  }
  update(time: number, enabled: boolean) {
    const age = time - this.start
    this.mesh.visible = enabled && age >= 0 && age < 0.57
    this.uniforms.age.value = age
  }
}
