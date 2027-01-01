import * as T from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import type { Point } from './course.ts'
import { grain } from './deck.ts'
import { channelSurface } from './industrial.ts'
import type { View } from './view.ts'

const { smoothstep: ease } = T.MathUtils
const contact = 12 / 60
const duration = 66 / 60

// The keyed crown carries the heavy sheet. Individual beads pull free
// from it in two bursts, stretching along the tangent of their own arc.
function spray(age: T.IUniform<number>, hot: T.IUniform<boolean>) {
  const mesh = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.ShaderMaterial({
      uniforms: { age, hot },
      vertexShader: `
        uniform float age;
        uniform bool hot;
        varying vec3 N;
        varying float spark;
        void main(){
          float i=float(gl_InstanceID);
          float a=i*2.39996;
          vec2 dir=vec2(cos(a),sin(a));
          float seed=fract(i*.4123);
          float fine=fract(i*.781);
          spark=step(.51,fine);
          float t=age-.1*seed-.38*step(118.,i);
          float speed=(1.1+4.3*fract(i*.184))*(hot?.73:1.);
          float lift=(3.1+8.8*seed)*(.88-.3*dir.y);
          float gravity=hot?17.:21.;
          // A few incandescent flecks stay aloft after the heavier metal falls back.
          if(hot && spark<.5 && seed>.53) {
            lift*=.43;
            speed*=.76;
            gravity=1.8;
          }
          float y=t*(lift-gravity*t);
          vec3 center=vec3(dir.x,0.,dir.y)*(.63+speed*t);
          center.y=y;
          vec3 tangent=normalize(vec3(dir.x*speed,lift-2.*gravity*t,dir.y*speed));
          float radius=(.011+.052*pow(fine,3.))*(hot?1.12:.9);
          float lengthen=(.44+spark)*(hot?2.45:1.)*abs(1.-2.*gravity*t/lift);
          vec3 bead=position+tangent*dot(tangent,position)*lengthen;
          N=normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(center+bead*radius,1.);
          if(t<0. || y<0.) gl_Position=vec4(2.,2.,2.,1.);
        }`,
      fragmentShader: `
        uniform bool hot;
        varying vec3 N;
        varying float spark;
        void main(){
          float light=smoothstep(.22,.85,dot(normalize(N),vec3(-.44,.78,.44)));
          vec3 c=hot?mix(vec3(1.7,.06,.004),vec3(4.,1.23,.09),spark):
                     mix(vec3(.004,.24,.64),vec3(.13,1.02,1.67),spark);
          gl_FragColor=vec4(c+light*vec3(1.7,1.7,1.4),1.);
          #include <colorspace_fragment>
        }`,
    }),
    152,
  )
  mesh.frustumCulled = false
  return mesh
}

// Steam rolls off the hot rim and thins as the last embers rise.
function steam(age: T.IUniform<number>) {
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: { age, tile: { value: grain } },
      depthWrite: false,
      transparent: true,
      vertexShader: `
      uniform float age;
      varying vec2 mist;
      varying float life, seed;
      void main(){
        float i=float(gl_InstanceID);
        seed=fract(i*.412);
        life=clamp((age-seed*.43)*1.58,0.,1.);
        float a=i*2.4;
        float r=.81+.8*life;
        vec3 p=vec3(cos(a)*r,life*(1.57+seed),sin(a)*r);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        mist=position.xy;
        eye.xy+=mist*(.71+life*1.52);
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      uniform sampler2D tile;
      varying vec2 mist;
      varying float life, seed;
      void main(){
        vec2 p=mist*6.+vec2(seed*107.,-life*2.);
        float n=texture2D(tile,p/256.).r+.43*texture2D(tile,p*2.92/256.).r;
        float cloud=smoothstep(.22,1.1,n)*(1.-smoothstep(.07,.5,length(mist)));
        float fade=smoothstep(.0,.27,life)*(1.-smoothstep(.34,1.,life));
        vec3 tint=mix(vec3(1.34,.42,.13),vec3(.21,.084,.093),life);
        gl_FragColor=vec4(tint,cloud*fade*.59);
        #include <colorspace_fragment>
      }`,
    }),
    17,
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return mesh
}

function sheet(hot: T.IUniform<boolean>) {
  return new T.ShaderMaterial({
    uniforms: { hot },
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    vertexShader: `
      #include <common>
      #include <morphtarget_pars_vertex>
      varying vec3 pos, surfaceNormal;
      varying float lip;
      void main(){
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        surfaceNormal=vec3(objectNormal.x,objectNormal.y/modelMatrix[1].y,objectNormal.z);
        #include <begin_vertex>
        #include <morphtarget_vertex>
        pos=(modelMatrix*vec4(transformed,1.)).xyz;
        lip=1.-uv.y;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      varying vec3 pos, surfaceNormal;
      varying float lip;
      uniform bool hot;
      void main(){
        vec3 N=normalize(surfaceNormal);
        vec3 V=normalize(cameraPosition-pos);
        float edge=pow(1.-abs(dot(N,V)),3.);
        vec3 R=reflect(-V,N);
        float strip=pow(max(0.,1.-abs(R.y-.41)),9.);
        float folds=sin(pos.x*19.+pos.z*23.+sin(13.*pos.z-pos.y*7.));
        float foam=smoothstep(.84,1.,lip+.063*folds)+.32*edge;
        float glint=pow(max(0.,dot(R,normalize(vec3(-.2,.9,.4)))),40.);
        vec3 base=hot?vec3(.24,.009,.006):vec3(.002,.021,.14);
        vec3 crest=hot?vec3(3.2,1.25,.04):vec3(.64,1.91,2.4);
        vec3 scatter=hot?vec3(1.67,.124,.002):vec3(.002,.43,.69);
        vec3 c=base+scatter*(.72*lip+.52*abs(N.y)+.08*folds)+crest*(foam+.53*strip+glint);
        gl_FragColor=vec4(c,smoothstep(.0,.13,pos.y)*(.74+.26*foam));
        #include <colorspace_fragment>
      }`,
  })
}

// Shoot at the waterline in a separate scene. The race camera can be
// several decks above the actual surface, with a solid lift in between.
export class Plunge {
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(42, 1, 0.05, 110)
  private mixer: T.AnimationMixer
  private pilot: T.Object3D
  private crown: T.Mesh
  private hot = { value: false }
  private age = { value: 0 }
  private flow = { value: 0 }
  private tank = new T.Vector4()
  private pools = [false, true].map((hot) => channelSurface(this.flow, hot, this.tank, this.age))
  private surface = new T.Mesh(new T.PlaneGeometry(180, 180).rotateX(-Math.PI / 2), this.pools[0])
  private bounce = new T.PointLight(0xffffff, 5, 5)
  private steam = steam(this.age)
  private beads = spray(this.age, this.hot)
  private elapsed = 0
  private strength = 1
  private reduced = false
  active = false

  constructor(asset: GLTF, view: View) {
    this.pilot = asset.scene.getObjectByName('Pilot')!
    this.crown = asset.scene.getObjectByName('Crown') as T.Mesh
    this.crown.material = sheet(this.hot)
    this.mixer = new T.AnimationMixer(asset.scene)
    for (const clip of asset.animations) {
      const action = this.mixer.clipAction(clip)
      action.setLoop(T.LoopOnce, 1)
      action.clampWhenFinished = true
      action.play()
    }
    const key = new T.DirectionalLight(0xffedcd, 2.5)
    key.position.set(-4, 6, 3)
    const rim = new T.DirectionalLight(0x82cdff, 3.8)
    rim.position.set(3, 3, -4)
    this.bounce.position.set(0, 0.1, 1.1)
    this.scene.environment = view.scene.environment
    this.scene.environmentIntensity = 0.48
    this.scene.add(key, rim, this.bounce, this.surface, this.beads, this.steam, asset.scene)
    // Share 07, including the equipped hat and paint. Both roots are identity.
    this.scene.children.push(view.hero)
  }

  warm(renderer: T.WebGLRenderer, hot: boolean) {
    const current = this.surface.material
    this.surface.material = this.pools[Number(hot)]
    try {
      renderer.compile(this.scene, this.camera)
    } finally {
      this.surface.material = current
    }
  }

  start(point: Point, speed: number, hot: boolean, flow: number, reduced: boolean) {
    this.active = true
    this.reduced = reduced
    this.elapsed = reduced ? contact - 0.02 : 0
    this.hot.value = hot
    this.tank.set(-point.x, -point.y, point.z, 1)
    this.flow.value = flow
    this.surface.material = this.pools[Number(hot)]
    this.strength = T.MathUtils.clamp(speed / 24, 0.85, 1.28)
    this.bounce.color.setHex(hot ? 0xff580d : 0x26ccff)
  }

  advance(dt: number) {
    const before = this.elapsed
    this.elapsed += dt * (this.reduced ? 1.65 : 1)
    if (!this.reduced) this.flow.value += dt * 11
    this.active = this.elapsed < duration
    return before < contact && this.elapsed >= contact
  }

  draw(view: View) {
    const { elapsed: t, camera, pilot, crown } = this
    const age = t - contact
    const hot = this.hot.value
    this.age.value = age
    // Slow the recoil in viscous metal, then catch up during the final dip.
    this.mixer.setTime(hot && age > 0 ? t - 0.059 * Math.sin((Math.PI * age) / (duration - contact)) : t)
    crown.scale.y = this.strength * (hot ? 0.79 : 1)
    this.steam.visible = hot && !this.reduced && !view.low
    this.beads.visible = !this.reduced
    this.beads.count = view.low ? 70 : hot ? 128 : 152
    const { hero, hull, antenna, fins, eye } = view
    hero.position.copy(pilot.position)
    hero.quaternion.copy(pilot.quaternion)
    if (this.reduced) hero.rotation.set(-0.42, 0, 0)
    hero.rotateY(Math.PI)
    hero.scale.copy(pilot.scale)
    hull.position.y = 0
    hull.rotation.set(0, 0, 0)
    hull.scale.z = 1
    const kick = Math.sin(Math.max(0, age) * 32) * Math.exp(-Math.max(0, age) * 5)
    antenna.rotation.set(-0.35 + 0.9 * kick, 0, 0.4 * Math.sin(t * 23))
    fins.rotation.x = 0.8 * Math.sin(age * 20) - 0.24
    if (eye) eye.scale.y = 0.1 + 1.08 * ease(Math.abs(age - 0.066), 0.024, 0.084)
    const hit = this.reduced ? 0 : Math.exp(-Math.abs(age - 0.07) * 11)
    this.bounce.intensity = 3 + hit * 9
    camera.aspect = view.camera.aspect
    const pull = Math.max(1, 0.84 / camera.aspect)
    camera.position.set(
      0.56 - t * 0.94,
      (3.58 + 0.39 * t + 1.22 * (1 - ease(t, 0, 0.24))) * pull,
      (4.56 - 0.55 * t) * pull,
    )
    camera.lookAt(0, 0.39 + Math.max(0, pilot.position.y - 0.48) * 0.8 - 0.09 * kick, 0)
    if (this.reduced) {
      camera.position.set(0, 3.8 * pull, 4.6 * pull)
      camera.lookAt(0, 0.52, 0)
    }
    camera.updateProjectionMatrix()
    view.bloom.post.uniforms.speedBlur.value = 0
    view.bloom.draw(view.renderer, this.scene, camera)
    if (!this.reduced) view.renderer.domElement.style.opacity = String(1 - ease(t, 0.932, duration))
  }
}
