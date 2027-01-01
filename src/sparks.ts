import * as T from 'three'

// A short fan of luminous flakes. The vertices follow a ballistic arc in
// world space, so the warp can overtake its own shower during a boost.
export class Sparks {
  private start = -1
  private uniforms = {
    age: { value: 0 },
    tint: { value: new T.Color() },
    spread: { value: 1 },
    thrust: { value: 0 },
    impact: { value: false },
  }
  mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        uniform float age, spread, thrust;
        uniform bool impact;
        varying vec2 coord;
        varying float fade, glint;
        void main() {
          float id = float(gl_InstanceID);
          coord = position.xy*2.;
          // One expanding rim around the pilot, already open during hitstop.
          if (impact && gl_InstanceID == 0) {
            vec4 eye = modelViewMatrix[3];
            fade = 1.-smoothstep(0.,.16,age);
            glint = -1.;
            if (fade > 0.) eye.xy += coord*(1.15+1.65*(1.-fade));
            gl_Position = projectionMatrix*eye;
            return;
          }
          float angle = id*2.39996;
          float seed = fract(id*.38197 + .37);
          float speed = fract(id*.7241+.1);
          float t = max(0.,age-seed*.05);
          vec3 velocity = vec3(cos(angle)*(4.+speed*6.)*spread,
                               1.+6.*fract(id*.451),sin(angle)*3.-thrust);
          if (impact) {
            t = age+.055;
            velocity = vec3(cos(angle),sin(angle),fract(id*.537)*.8-.4)*(8.+11.*speed);
            velocity.y += 3.;
          }
          vec3 p = velocity*t;
          p.y -= 12.*t*t;
          vec4 eye = modelViewMatrix*vec4(p,1.);
          vec2 dir = (mat3(modelViewMatrix)*(velocity-vec3(0.,24.*t,0.))).xy;
          dir /= max(length(dir),.001);
          float life = t/(.26+.26*speed);
          fade = (1.-smoothstep(.19,1.,life))*smoothstep(-.86,-.4,p.y);
          glint = step(.67, impact ? fract(id*.213) : seed);
          vec2 size = mix(vec2(.95,.18),vec2(.31),glint)*fade;
          if (impact) size *= mix(vec2(1.2+speed,.98),vec2(1.6),glint);
          eye.xy += mat2(dir,vec2(-dir.y,dir.x))*(size*position.xy);
          gl_Position = projectionMatrix*eye;
        }`,
      fragmentShader: `
        uniform vec3 tint;
        uniform bool impact;
        varying vec2 coord;
        varying float fade, glint;
        void main(){
          vec2 p = abs(coord);
          float shape = mix(p.x + p.y*1.6,p.x+p.y+6.*p.x*p.y,glint);
          float core = 1.-smoothstep(.15,.83,shape);
          float glow = max(0.,1.-length(p));
          if (glint < 0.) {
            float edge = abs(length(p)-.82);
            core = 1.-smoothstep(.0,.008+.044*fade,edge);
            glow = 1.-smoothstep(.0,.18,edge);
          }
          vec3 color = tint*1.7;
          if (impact) color.g += .46*fade*(1.+glint);
          gl_FragColor = vec4(color+core*core,fade*(core+.46*glow*glow));
          #include <colorspace_fragment>
        }`,
    }),
    49,
  )
  constructor() {
    this.mesh.visible = false
    this.mesh.frustumCulled = false
  }
  fire(event: string, time: number, position: T.Vector3) {
    if (event === 'recover') this.start = -1
    const boost =
      event === 'respawn' ||
      event === 'coalesce' ||
      event === 'warpPop' ||
      event === 'parry' ||
      event === 'railBoost'
    const impact = event === 'hit' || event === 'crash' || event === 'snatch'
    const hit = impact || event === 'loss' || event === 'overheat'
    if (!boost && !hit && event !== 'ring') return
    if (this.uniforms.impact.value && time - this.start < 0.18 && !impact) return
    this.start = time
    this.uniforms.impact.value = impact
    this.mesh.position.copy(position).y += boost ? 0.37 : 0.92
    this.uniforms.tint.value.setHex(
      event === 'railBoost' ? 0xffbc28 : boost ? 0x61ffdc : hit ? 0xff4821 : 0xffbf43,
    )
    this.uniforms.spread.value = boost ? 1.65 : hit ? 1.15 : 0.86
    this.uniforms.thrust.value = boost ? 3 : hit ? 0 : 6
    this.mesh.count = impact ? 49 : boost ? 32 : hit ? 25 : 6
  }
  update(time: number, enabled: boolean) {
    const age = time - this.start
    this.mesh.visible = enabled && age >= 0 && age < 0.57
    this.uniforms.age.value = age
  }
}
