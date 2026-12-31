import * as T from 'three'
import { fireRain } from './chase.ts'
import { HZ } from './course.ts'
import { FireRain, flameShader } from './fire-rain.ts'
import type { Game } from './sim.ts'

const { smoothstep } = T.MathUtils

// One billboard pass. The jet is attached to the animated lower bill. At the
// deck it splits into two sheets, shedding sparks along the outer edges.
function fire() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      mouth: { value: new T.Vector3() },
      hit: { value: new T.Vector3() },
      clock: { value: 0 },
      burn: { value: 0 },
      gap: { value: 0 },
      jet: { value: 1 },
    },
    vertexShader: `
      uniform vec3 mouth,hit;
      uniform float clock,burn,gap,jet;
      varying vec2 q;
      varying vec3 life;
      float hash(float x){return fract(sin(x*74.39)*15431.329);}
      void main(){
        float i=float(gl_InstanceID);
        float seed=hash(i+1.),a=hash(i+17.),b=hash(i+109.);
        float side=mod(i,2.)*2.-1.;
        float t=fract(seed+clock*(1.13+.64*a));
        vec3 p=hit;
        float size=1.,spark=0.,heat=.66;
        if(i<32.){
          t=(i+.5)/32.;
          p=mix(mouth,hit,t);
          p.x+=t*(.29*sin(14.*t-clock*18.)+.22*(a-.5));
          size=jet*(.72+2.55*t*t+.55*b*t)*smoothstep(0.,.22,burn-t*.75);
          heat=.95-.33*t;
        }else if(i<100.){
          p.x=mix(hit.x,side*7.6,t);
          p.y+=.08+t*(1.-t)*(1.5+a*4.3);
          p.z+=(b-.65)*4.*t;
          size=(1.12+1.55*a)*(1.-t*t)*burn;
          heat=.87-.56*t;
        }else if(i<160.){
          p.x=side*(6.25+.42*b+t*2.4);
          p.y+=t*(1.-t)*(1.7+5.9*a);
          p.z-=t*min(6.,gap)+b*.5;
          size=(1.48+1.45*b)*(1.-t)*burn;
          heat=.62-.45*t;
        }else{
          p.x=mix(hit.x,side*(5.5+a*4.),smoothstep(0.,.52,t));
          p.z-=t*(b*gap+11.);
          p.y+=t*(1.-t)*(4.+b*13.);
          size=(.046+.088*a)*(1.-t*t)*burn;
          spark=1.;
          heat=.91;
        }
        vec4 v=viewMatrix*vec4(p,1.);
        v.xy+=position.xy*size*vec2(1.,1.18+spark*3.8);
        gl_Position=projectionMatrix*v;
        q=position.xy*2.;
        life=vec3(heat,seed,spark);
      }`,
    fragmentShader: flameShader,
  })
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), material, 332)
  mesh.frustumCulled = false
  return mesh
}

export class Firehawk {
  private rig: T.Object3D
  private head: T.Object3D
  private jaw: T.Object3D
  private tail: T.Object3D
  private wings
  private flames = fire()
  private wash = new T.Mesh(
    new T.PlaneGeometry(13, 15),
    new T.ShaderMaterial({
      uniforms: this.flames.material.uniforms,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p; uniform float burn,clock;
      void main(){
        float band=.74+.26*cos(clock*18.+p.x*16.+sin(p.y*62.));
        float heat=exp(-p.y*5.)*(1.-smoothstep(.7,1.,p.y))*smoothstep(0.,.08,p.y)*(1.-smoothstep(.44,.5,abs(p.x-.5)));
        gl_FragColor=vec4(3.,.58,.031,burn*band*heat);
        #include <colorspace_fragment>
      }`,
    }),
  )
  readonly group = new T.Group()
  private rain = new FireRain(this.group)

  constructor(scene: T.Scene, asset: T.Group) {
    scene.add(this.group)
    this.group.visible = false
    this.rig = asset.getObjectByName('Firehawk')!
    this.group.add(this.rig, this.flames, this.wash)
    this.wash.rotation.x = -Math.PI / 2
    const part = (id: string) => this.rig.getObjectByName(id)!
    this.head = part('Skull')
    this.jaw = part('Mandible')
    this.tail = part('Rudder')
    this.wings = ['L', 'R'].map((s, i) => ({
      side: i ? 1 : -1,
      arm: part('Wing' + s),
      wrist: part('Wrist' + s),
      foot: part('Claw' + s),
    }))
  }

  update(g: Game, p: T.Vector3, reduced: boolean, low: boolean) {
    const { active, escape, entryZ } = g.chase
    const run = active ?? escape?.run
    const exit = escape ? (g.tick - escape.tick) / HZ : 0
    this.group.visible = run?.pursuer === 'Firehawk' && (!!active || (!reduced && exit < 0.68))
    if (!this.group.visible || !run) return
    this.rain.update(g, -p.z, reduced, low)
    const dist = Math.max(0, -p.z - entryZ)
    const approach = 1 - smoothstep(dist, 0, 4.8)
    const pull = smoothstep(exit, 0.04, 0.65)
    const t = reduced ? 0 : dist / run.speed
    const beat = t * 6.3 + (1 - approach) * 1.75 + 1.6
    const bank = reduced ? 0 : Math.sin(t * 2.7) * 0.11
    const gap = g.chase.gap(g)
    const burn = smoothstep(dist, 0.76, 1.96) * (1 - smoothstep(exit, 0.06, 0.33))
    // Bellows compress in the shoulders, then a kick travels down the tail.
    let heave = 0,
      snap = 0
    if (active && !reduced)
      for (const q of run.shots) {
        const d = q.z + p.z - fireRain.descent
        heave = Math.max(
          heave,
          (1 - smoothstep(d, 0, fireRain.warning - fireRain.descent)) * smoothstep(d, -2, 0),
        )
        snap = Math.max(snap, (1 - smoothstep(d, -3, 0)) * smoothstep(d, -9, -3))
      }
    const front = -p.z - gap
    const x = run.x + Math.sin(t * 2.7) * 1.9
    const y = run.y + 6.25 + approach * 1.1 - 0.51 * Math.sin(beat) + pull * 5.2
    this.rig.position.set(x, y, -front + 5.85 + approach * 2.2 - exit * 8)
    this.rig.rotation.set(-0.07 + 0.32 * pull, -bank, bank - 0.36 * pull)
    this.head.rotation.set(-0.05 - 0.32 * burn + 0.22 * pull, bank * 1.6, -bank * 0.85)
    this.jaw.rotation.x = -0.1 - 0.65 * burn + 0.18 * heave - 0.14 * snap
    this.tail.rotation.x = 0.17 + 0.13 * Math.cos(beat) - 0.21 * snap
    for (const { arm, wrist, foot, side } of this.wings) {
      arm.rotation.z = side * (0.24 * Math.sin(beat) - 0.095 + 0.19 * pull + 0.12 * heave - 0.14 * snap)
      wrist.rotation.z = side * (0.27 * Math.sin(beat - 0.95) - 0.19)
      wrist.rotation.y = side * (-0.15 + 0.16 * Math.cos(beat))
      foot.rotation.x = -0.28 + 0.32 * Math.sin(beat - 0.7)
    }
    const u = this.flames.material.uniforms
    this.jaw.localToWorld(u.mouth.value.set(0, 0.16, -1.55))
    u.hit.value.set(run.x + Math.sin(t * 4) * 2.2, run.y + 0.28, -front)
    u.clock.value = reduced ? 0 : t * 1.75 + (1 - approach) * 1.1
    u.gap.value = gap
    u.burn.value = burn
    this.wash.position.set(run.x, run.y + 0.067, -front - 7.5)
    this.wash.visible = this.flames.visible = burn > 0
    this.flames.count = reduced ? 100 : low ? 184 : 332
  }

  frame(camera: T.PerspectiveCamera) {
    if (!this.group.visible) return
    // Keep the wings and flame jet behind the chase lens during steering.
    this.rig.visible = camera.position.z < this.rig.position.z - 5.4
    this.flames.material.uniforms.jet.value = Number(this.rig.visible)
  }
}
