import * as T from 'three'
import { fireRain } from './chase.ts'
import type { Game } from './sim.ts'

// Shared by Firehawk's breath, falling comets and the fire left on the deck.
export const flameShader = `
      varying vec2 q;
      varying vec3 life;
      uniform float clock;
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
      }
      void main(){
        float d=dot(q,q);
        if(d>1.)discard;
        vec2 p=q*vec2(3.,2.)+life.y*32.-vec2(0,clock*5.);
        float wind=noise(p)*.63+noise(p*2.3)*.25+noise(p*4.9)*.12;
        float h=life.x+.29-.74*d+(wind-.5)*.97;
        vec3 c=mix(vec3(.65,.019,.003),vec3(2.1,.18,.006),smoothstep(.15,.5,h));
        c=mix(c,vec3(3.6,1.47,.075),smoothstep(.48,.86,h));
        c=mix(c,vec3(4.,3.3,1.65),smoothstep(.8,1.09,h));
        float alpha=(1.-smoothstep(.16,1.,d))*smoothstep(.03,.42,h);
        gl_FragColor=vec4(c,alpha*(.86+.14*life.z));
        #include <colorspace_fragment>
      }`

const { clamp, smoothstep } = T.MathUtils

function drop() {
  const group = new T.Group()
  const uniforms = {
    clock: { value: 0 },
    remaining: { value: 1 },
    height: { value: 0 },
    burst: { value: 0 },
    landed: { value: 0 },
    fade: { value: 1 },
  }
  // The outer rim marks the actual hit radius. A bright dial contracts
  // toward the warning symbol as the falling core approaches the deck.
  const target = new T.Mesh(
    new T.PlaneGeometry(2 * fireRain.radius, 2 * fireRain.radius),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;
        void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
        uniform float clock,remaining,landed,burst,fade;
        varying vec2 p;
        void main(){
          float r=length(p), aa=max(fwidth(r),.008);
          if(r>1.)discard;
          float a=atan(p.y,p.x);
          float ticks=step(-.53,cos(12.*a));
          float band=1.-smoothstep(.052,.052+aa,abs(r-.913));
          float dial=1.-smoothstep(.026,.026+aa,abs(r-.39-remaining*.41));
          float stripes=smoothstep(.22,.38,cos((p.x-p.y)*17.));
          vec3 hot=vec3(2.4,.14,.012);
          vec3 yellow=vec3(3.3,1.52,.19);
          float stem=1.-smoothstep(.082,.082+aa,max(abs(p.x),abs(p.y-.13)-.12));
          float dotMark=1.-smoothstep(.093,.093+aa,length(p+vec2(0.,.218)));
          vec3 alert=vec3(.075,.007,.008)+hot*(.15*stripes*smoothstep(.33,.71,r)+.48*band);
          alert+=vec3(3.,.035,.06)*(band*ticks+.94*dial);
          alert+=vec3(3.,2.25,1.18)*max(stem,dotMark);
          float coal=.5+.5*sin(a*8.+clock*6.+sin(15.*r+3.*a));
          vec3 pool=hot*(.25+.62*coal)*(1.-r)+mix(hot,yellow,burst)*band;
          gl_FragColor=vec4(mix(alert,pool,landed),fade*.96*(1.-smoothstep(1.-aa,1.,r)));
          #include <colorspace_fragment>
        }`,
    }),
  )
  target.rotation.x = -Math.PI / 2
  target.position.y = 0.065
  target.renderOrder = 1
  // A white-hot core, trailing fire and sparks that scatter on impact.
  const trail = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 q;
      varying vec3 life;
      uniform float height,clock,landed,burst,fade;
      float hash(float n){return fract(sin(n*27.31)*6827.59);}
      void main(){
        float i=float(gl_InstanceID);
        float a=hash(i+1.),b=hash(i+9.),c=hash(i+143.);
        float age=fract(clock*(1.25+b)+c);
        vec2 dir=vec2(cos(a*6.283),sin(a*6.283));
        float hot=1.,size=1.,spark=0.;
        vec3 p=vec3(0,height,0);
        if(i<15.){
          float t=i/15.;
          p.y+=t*4.4;
          p.xz=dir*t*.46;
          size=(2.23-t*1.9)*(1.-landed);
          hot=1.19-.91*t;
        }else if(i<48.){
          float radius=(.18+1.13*b)*(landed+.21);
          p.xz=dir*radius;
          p.y+=age*mix(3.6,1.6+b,landed)+.08;
          size=(1.22+burst*.56)*(1.-age*age);
          hot=.84-age*.46;
        }else{
          spark=1.;
          p.xz=dir*age*mix(.85,1.95+burst,landed);
          p.y+=age*mix(5.,(1.-age)*(6.+5.*b),landed);
          size=(.06+.105*c)*(1.-age);
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);
        eye.xy+=position.xy*size*vec2(1.,1.22+spark*1.8)*fade;
        gl_Position=projectionMatrix*eye;
        q=position.xy*2.;
        life=vec3(hot,a,spark);
      }`,
      fragmentShader: flameShader,
    }),
    96,
  )
  trail.frustumCulled = false
  trail.renderOrder = 2
  group.add(target, trail)
  return { group, trail, uniforms }
}

export class FireRain {
  // Give course warmup a warning decal and a fire trail to compile.
  private drops = [drop()]
  private parent: T.Group
  constructor(parent: T.Group) {
    this.parent = parent
    this.drops[0].group.visible = false
    parent.add(this.drops[0].group)
  }

  update(g: Game, z: number, reduced: boolean, low: boolean) {
    let n = 0
    for (const q of g.chase.active?.shots ?? []) {
      const d = q.z - z
      if (d > fireRain.warning || d < -3 || g.encounters.hazards.tripped.has(q)) continue
      if (n === this.drops.length) {
        const next = drop()
        this.parent.add(next.group)
        this.drops.push(next)
      }
      const { group, trail, uniforms: u } = this.drops[n++]
      group.visible = true
      group.position.set(q.x, q.y, -q.z)
      const fall = clamp((fireRain.descent - d) / (fireRain.descent - fireRain.impact), 0, 1)
      u.remaining.value = clamp((d - fireRain.impact) / (fireRain.warning - fireRain.impact), 0, 1)
      u.landed.value = fall === 1 ? 1 : 0
      u.burst.value = reduced || fall < 1 ? 0 : 1 - smoothstep(fireRain.impact - d, 0, 2.7)
      u.fade.value = smoothstep(d, -3, -fireRain.radius)
      u.height.value = 11.6 * (1 - fall * fall)
      u.clock.value = reduced ? 0 : (z - q.z) / g.chase.active!.speed + q.x * 0.42
      trail.visible = reduced ? fall === 1 : fall > 0
      trail.count = reduced ? 48 : low ? 58 : 96
    }
    for (; n < this.drops.length; n++) this.drops[n].group.visible = false
  }
}
