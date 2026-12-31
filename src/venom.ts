import * as T from 'three'
import { poison, type ChaseSpec } from './chase.ts'
import type { Game } from './sim.ts'

const { clamp, lerp, smoothstep } = T.MathUtils

// The serrated rim is always the damage radius. The skull gives the
// warning a different silhouette from a collectible, even without colour.
function puddle() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: { value: 0 },
      countdown: { value: 0 },
      fade: { value: 1 },
    },
    vertexShader: `
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float clock,countdown,fade;
      void main(){
        float r=length(p),aa=max(.007,fwidth(r)),a=atan(p.y,p.x);
        if(r>1.)discard;
        vec3 lime=vec3(.68,1.52,.025);
        vec3 dark=vec3(.009,.042,.024);
        float border=1.-smoothstep(.045,.045+aa,abs(r-.937));
        vec3 c;
        if(countdown>0.){
          vec2 q=vec2(abs(p.x),p.y);
          float skull=min(length((q-vec2(0.,.12))*vec2(.87,1.))-.36,
                          max(q.x-.24,abs(q.y+.236)-.146));
          float cut=min(length(q-vec2(.168,.083))-.108,
                        max(abs(q.x-.085)-.026, q.y+.244));
          float icon=1.-smoothstep(-aa,aa,max(skull,-cut));
          float warning=step(.08,cos(a*12.))*smoothstep(.75,.79,r);
          float dial=1.-smoothstep(.026,.026+aa,abs(r-.53-countdown*.34));
          c=mix(mix(dark,lime,max(.65*warning,dial)),vec3(2.,2.48,.98),icon);
        }else{
          // Acid etches parallel conductors out of the landing.
          float wave=sin(6.*a+2.*clock)*.052+sin(11.*a-5.*clock)*.03;
          float s=r+wave*r;
          float ripple=.5+.5*sin(23.*s-11.*clock);
          c=mix(vec3(.016,.22,.025),lime,.32*ripple+.61*s);
          float rail=abs(fract(p.x*3.2+.49)-.5);
          float conductor=1.-smoothstep(.049,.084,rail);
          c+=conductor*vec3(.44,.8,.39)*smoothstep(.1,.8,cos(p.y*18.-clock*13.));
          c=mix(c,dark,smoothstep(.78,.93,s));
        }
        gl_FragColor=vec4(mix(c,lime,border),fade*(1.-smoothstep(1.-aa,1.,r)));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2 * poison.radius, 2 * poison.radius), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = 1
  return mesh
}

// A single batch for the jet, globs, splash crowns and rising gas bubbles.
// Sphere normals keep the liquid highlights round as the camera turns.
export class Venom {
  // Include the first warning decal in course warmup.
  private pools = [puddle()]
  private pose = new T.Object3D()
  private drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 16, 12),
    new T.ShaderMaterial({
      vertexShader: `
      varying vec3 n;
      varying vec3 v;
      void main(){
        vec4 pos=modelViewMatrix*instanceMatrix*vec4(position,1.);
        n=normalMatrix*mat3(instanceMatrix)*normal;
        v=-pos.xyz;
        gl_Position=projectionMatrix*pos;
      }`,
      fragmentShader: `
      varying vec3 n;
      varying vec3 v;
      void main(){
        vec3 N=normalize(n),V=normalize(v);
        float rim=pow(1.-clamp(dot(N,V),0.,1.),2.);
        vec3 c=mix(vec3(.03,.38,.003),vec3(.62,1.45,.01),.47+.45*N.y);
        c+=vec3(.44,.77,.015)*rim;
        float spec=pow(max(0.,dot(N,normalize(V+vec3(-.57,.85,.18)))),38.);
        gl_FragColor=vec4(c+spec*vec3(2.6,2.7,1.65),1.);
        #include <colorspace_fragment>
      }`,
    }),
    192,
  )
  private parent: T.Group

  constructor(parent: T.Group) {
    this.parent = parent
    this.drops.frustumCulled = false
    this.pools[0].visible = false
    parent.add(this.drops, this.pools[0])
  }

  private glob(x: number, y: number, z: number, r: number, height = 1, depth = 1) {
    const p = this.pose
    p.position.set(x, y, z)
    p.scale.set(r, r * height, r * depth)
    p.updateMatrix()
    this.drops.setMatrixAt(this.drops.count++, p.matrix)
  }

  update(
    g: Game,
    run: ChaseSpec,
    z: number,
    mouth: T.Vector3,
    exit: number,
    reduced: boolean,
    low: boolean,
    jet = 1,
  ) {
    const t = reduced ? 0 : (z - g.chase.entryZ) / run.speed
    this.drops.count = 0
    // Acid streams from the jaw and fans out across the edge of the break.
    const flow = smoothstep(z - g.chase.entryZ, 0.5, 2.7) * (1 - smoothstep(exit, 0.03, 0.31))
    const front = -(g.chase.collapseFront(run, g.tick) ?? Math.min(z - 3.75, g.chase.destroyedZ))
    if (flow > 0) {
      for (let i = 0; jet > 0 && i < 18; i++) {
        const u = i / 17
        this.glob(
          lerp(mouth.x, run.x, u) + 0.13 * Math.sin(t * 21 + u * 5) * u,
          lerp(mouth.y, run.y + 0.16, u * u),
          lerp(mouth.z, front, u) - 1.2 * u * (1 - u),
          jet * flow * (0.28 + 0.26 * u + 0.059 * Math.sin(u * 27 - t * 23)),
          1,
          1.46,
        )
      }
      for (let i = 0; i < 35; i++) {
        const x = (i - 17) * 0.4
        this.glob(
          run.x + x,
          run.y + 0.04,
          front + 0.3 * Math.sin(x * 2 + t * 9),
          flow * (0.68 + 0.21 * Math.cos(x * 4 - t * 12)),
          0.54,
          1.56,
        )
      }
      for (let i = 0; i < (low ? 16 : 45); i++) {
        const u = (i * 0.621 + t * (1 + (i % 3) * 0.3)) % 1
        this.glob(
          run.x + Math.sin(i * 24.7) * (4.1 + u * 3),
          run.y + u * (1 - u) * (3 + (i % 9)),
          front + Math.cos(i * 5) * u * 2,
          flow * (0.081 + (i % 5) * 0.06) * (1 - u * u),
        )
      }
    }
    let count = 0
    for (const q of run.shots) {
      const d = q.z - z
      if (d > poison.warning || d < -3 || g.encounters.hazards.tripped.has(q)) continue
      if (count === this.pools.length) {
        const mesh = puddle()
        this.pools.push(mesh)
        this.parent.add(mesh)
      }
      const pool = this.pools[count++]
      pool.visible = true
      pool.position.set(q.x, q.y + 0.067, -q.z)
      const uniforms = pool.material.uniforms
      uniforms.clock.value = t
      uniforms.countdown.value = clamp((d - poison.impact) / (poison.warning - poison.impact), 0, 1)
      const fade = smoothstep(d, -3, -poison.radius)
      uniforms.fade.value = fade
      if (d > poison.impact) {
        if (reduced || d > poison.descent) continue
        // Lob from the flank, keeping split shots apart as they descend.
        const flight = (poison.descent - d) / (poison.descent - poison.impact)
        const bend = Math.sign(q.x - run.x)
        for (let i = 0; i < 9; i++) {
          const u = Math.max(0, flight - i * 0.023)
          this.glob(
            lerp(mouth.x, q.x, u) + bend * u * (1 - u) * 4 + Math.sin(i * 2) * i * 0.034,
            lerp(mouth.y, q.y + 0.36, u) + u * (1 - u) * 7,
            lerp(mouth.z, -q.z, u),
            0.73 / (1 + i * 0.65),
            1,
            1.38,
          )
        }
        continue
      }
      const age = (poison.impact - d) / run.speed
      const burst = reduced ? 1 : Math.min(1, age * 2.95)
      for (let i = 0; i < (low ? 10 : 19); i++) {
        const angle = i * 2.4
        const u = (i * 0.576 + t * 1.35) % 1
        const radius = burst < 1 ? 0.23 + burst * (1.05 + 0.19 * (i % 4)) : u * 1.36
        const h = burst < 1 ? burst * (1 - burst) * (3 + (i % 6)) : u * u * (0.62 + 0.25 * (i % 4))
        this.glob(
          q.x + radius * Math.sin(angle),
          q.y + 0.11 + h,
          -q.z + radius * Math.cos(angle),
          (0.13 + 0.051 * (i % 5)) * fade * (1 - u * u * 0.88),
          1.18,
        )
      }
    }
    for (; count < this.pools.length; count++) this.pools[count].visible = false
    this.drops.instanceMatrix.needsUpdate = true
  }
}
