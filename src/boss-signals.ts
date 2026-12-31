import { arenaRadius, deckRadius } from './arena.ts'
import * as T from 'three'
import { beamStart, clamp, type Boss } from './boss.ts'
import { add, box, bright } from './geometry.ts'

// Opaque ink separates the sight from emissive armor, dust and the guard
// ring. Draw after the crew, before the pilot, without changing depth.
function sight(parent: T.Group, color: number, shape: string) {
  const mesh = add(
    parent,
    new T.Mesh(
      new T.PlaneGeometry(3.2, 3.2),
      new T.ShaderMaterial({
        uniforms: {
          ink: { value: new T.Color(color) },
          locked: { value: false },
          charge: { value: 1 },
        },
        depthFunc: T.AlwaysDepth,
        depthWrite: false,
        alphaToCoverage: true,
        vertexShader: `
          varying vec2 p;
          void main(){
            p=position.xy;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader: `
          varying vec2 p;
          uniform vec3 ink;
          uniform bool locked;
          uniform float charge;
          void main(){
            vec3 tint=ink;
            ${shape}
            float aa=clamp(.65*fwidth(d),.005,.046);
            float alpha=1.-smoothstep(.05-aa,.05+aa,d);
            if(alpha<.01) discard;
            gl_FragColor=vec4(mix(tint,vec3(.003,.012,.04),smoothstep(-aa,aa,d)),alpha);
            #include <colorspace_fragment>
          }`,
      }),
    ),
  )
  mesh.renderOrder = 12
  return mesh
}

// Keep the iris open. Four arrowheads close into a solid ring when the
// current flight will connect. The colored arc drains as the eye closes.
export function eyeSight(parent: T.Group, color: number) {
  return sight(
    parent,
    color,
    `
    float r=length(p);
    vec2 a=abs(p);
    float side=min(a.x,a.y);
    float end=max(a.x,a.y);
    float tip=locked ? .94 : 1.09;
    float arrow=max(abs(end-tip-.66*side)-.085,side-.26);
    float rim=abs(r-.95)-.052;
    float d=min(arrow,locked ? rim : max(rim,.15-side));
    float clock=fract(.5+atan(p.x,p.y+.00001)/6.283185);
    if(locked) tint=vec3(.022,1.35,.49);
    else if(clock>charge) tint*=.24;
    if(arrow<rim) tint=mix(tint,vec3(1.),.86);
  `,
  )
}

// An amber arrow points from the projected touchdown to the eye. Its
// center dot stays on the exact crossing, even near the edge of the disc.
export function eyeCorrection(parent: T.Group) {
  const mark = sight(
    parent,
    0xffae24,
    `
    float r=length(p);
    float side=abs(p.x);
    float arrow=max(abs(p.y-1.11+.68*side)-.14,side-.66);
    float d=min(arrow,min(r-.22,max(abs(r-.66)-.1,.17-side)));
    if(r<.34) tint=vec3(1.);
  `,
  )
  mark.rotation.order = 'YXZ'
  mark.rotation.x = -Math.PI / 2
  mark.scale.setScalar(1.05)
  return mark
}

// Slivers of light lift off the contacts around the pad. Both faces of
// one flared cylinder carry the sparks, with no particle state to reset.
function padLight(parent: T.Mesh, uniforms: Record<string, T.IUniform>) {
  const curtain = new T.CylinderGeometry(1.05, 0.86, 0.62, 64, 1, true)
  curtain.translate(0, 0.31, 0).rotateX(Math.PI / 2)
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform vec3 tint;
      uniform float angle,charge,strength;
      void main(){
        float u=fract(v.x+angle*.095)*48.;
        float seed=fract(sin(floor(u)*46.4)*223.);
        float age=fract(seed*7.+angle*(.9+seed));
        float h=age*(.49+.51*seed);
        float x=abs(fract(u)-.5);
        float d=x*4.8+abs(v.y-h)*(7.+6.*seed);
        float spark=(1.-smoothstep(.42,.82,d))*sin(age*3.141593);
        float tail=exp(-x*16.-abs(v.y-h)*7.)*(1.-age);
        float light=exp(-v.y*6.)*(.44+.56*seed);
        vec3 col=tint*(light+tail+spark)+vec3(.86)*spark;
        gl_FragColor=vec4(col,strength*(.38+.62*charge)*(1.-smoothstep(.72,1.,v.y)));
        #include <colorspace_fragment>
      }`,
  })
  material.forceSinglePass = true
  const light = add(parent, new T.Mesh(curtain, material))
  light.renderOrder = 2
  return light
}

// The outer rail stays at the tested radius. Charge lights both halves
// of the dial from the near edge, so 07 can obscure either side of it.
export function target(parent: T.Group, radius: number, color: number, sparks = false) {
  const uniforms = {
    tint: { value: new T.Color(color) },
    charge: { value: 0 },
    strength: { value: 1 },
    angle: { value: 0 },
    warning: { value: 0 },
  }
  const mesh = add(
    parent,
    new T.Mesh(
      new T.PlaneGeometry(2.45, 2.45),
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: `
      varying vec2 v;
      void main() {
        v = (uv - .5) * 2.45;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
        fragmentShader: `
      varying vec2 v;
      uniform vec3 tint;
      uniform float charge,angle,strength,warning;
      float band(float r, float d, float halfWidth) {
        float aa = max(.004,fwidth(r)*.68);
        return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(r-d));
      }
      void main(){
        float r=length(v);
        float a=atan(v.x,v.y+.00001);
        float sweep=fract(.5+a/6.283185);
        float arc=1.-abs(a)/3.141593;
        float clock=1.-smoothstep(charge-.008,charge+.008,arc);
        float cap=1.-smoothstep(.0,.032,abs(charge-arc));
        float cell=fract(24.*sweep+.58*r);
        float notch=smoothstep(.04,.18,cell)*(1.-smoothstep(.94,1.,cell));
        float meter=band(r,.866,.051)*notch;
        float rail=band(r,.986,.016);
        float bevel=band(r,.887,.111);
        float halo=exp(-abs(.98-r)*16.);
        float inside=1.-smoothstep(.96,1.,r);
        float hatch=1.-smoothstep(.11,.18,abs(fract(3.6*(v.x+v.y))-.5));
        float heat=warning*(.23+.18*charge+.18*hatch);
        // A rotating set of contacts runs under four fixed inward teeth.
        float slot=abs(fract(sweep*4.+angle*.19)-.5);
        float brush=(1.-smoothstep(.22,.27,slot))*band(r,.729,.014);
        float head=pow(max(0.,cos(2.*a-angle*3.)),12.);
        float tooth=min(abs(v.x),abs(v.y));
        float tip=max(abs(v.x),abs(v.y))-.68-.68*tooth;
        float arrow=band(tip,0.,.042)*(1.-smoothstep(.125,.146,tooth));
        float inlay=band(r,.758,.008)+band(r,.946,.007);
        vec3 ink=vec3(.003,.011,.036);
        vec3 plate=ink+tint*(.038+.08*head+.18*inlay);
        float ripple=band(r,.3+.37*fract(angle*.9),.012)*(1.-fract(angle*.9));
        vec3 glass=ink+tint*(.035+heat+.14*halo+.085*r*r+.26*ripple);
        vec3 col=mix(glass,plate,bevel);
        col+=tint*(meter*(.10+clock*1.42)+rail*1.47+brush*.95+arrow*1.6);
        col+=vec3(1.,1.,.92)*(meter*cap*1.52+.63*arrow+rail*(.19+head*1.3));
        col+=tint*halo*(.32+.58*head)*(1.-bevel);
        float alpha=inside*(.57+heat)+bevel+brush+arrow+.56*halo;
        gl_FragColor=vec4(col,min(1.,alpha)*strength);
        #include <colorspace_fragment>
      }`,
      }),
    ),
  )
  mesh.rotation.x = -Math.PI * 0.5
  mesh.renderOrder = 1
  const light = sparks && padLight(mesh, uniforms)
  return (
    visible: boolean,
    x: number,
    z: number,
    t: number,
    charge = 0,
    warning = false,
    y = 0.145,
    tint = color,
    opacity = 1,
    size = radius,
  ) => {
    mesh.visible = visible
    if (!visible) return
    mesh.position.set(x, y, z)
    mesh.scale.setScalar(size)
    if (light) light.visible = t !== 0 && opacity > 0.5
    uniforms.charge.value = charge
    uniforms.angle.value = t
    uniforms.tint.value.setHex(tint)
    uniforms.warning.value = Number(warning)
    uniforms.strength.value = opacity * (warning ? 0.88 + 0.11 * charge : 0.93)
  }
}

// Measure distance back from the destination in world units so the
// markings stay the same size as the remaining track gets shorter.
export function lane(parent: T.Group, color: number, radius: number) {
  const uniforms = {
    tint: { value: new T.Color(color) },
    span: { value: 1 },
    time: { value: 0 },
    power: { value: 0 },
  }
  const mesh = add(
    parent,
    new T.Mesh(
      new T.PlaneGeometry(radius * 2.4, 1),
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: `
        varying vec2 v;
        void main(){
          v=vec2((uv.x-.5)*2.4,uv.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
        fragmentShader: `
        varying vec2 v;
        uniform vec3 tint;
        uniform float span,time,power;
        float stripe(float d,float w,float aa){
          return 1.-smoothstep(w-aa,w+aa,abs(d));
        }
        void main(){
          float x=abs(v.x);
          float z=v.y*span;
          float aa=max(.004,.64*fwidth(x));
          float edge=x-1.;
          float rail=stripe(edge,.018,aa);
          float bed=1.-smoothstep(-aa,aa,edge);
          float glow=exp(-abs(edge)*10.);
          float notch=abs(fract(z*.81-.98*x)-.5);
          float teeth=stripe(x-.88,.055,aa)*(1.-smoothstep(.15,.23,notch));
          // Pairs of travelling highlights pass under the slotted fins.
          float run=z+time*5.2-1.24*x;
          float head=mod(run+1.6,3.2)-1.6;
          float dz=max(.015,.6*fwidth(run));
          float arrow=stripe(head,.12,dz)*(1.-smoothstep(.31-aa,.31+aa,x));
          float echo=stripe(head-.34,.058,dz)*(1.-smoothstep(.22-aa,.22+aa,x));
          float mask=smoothstep(.0,.62,min(z,span-z));
          float pulse=1.-smoothstep(.0,1.52,abs(mod(run+3.2,6.4)-3.2));
          float lit=(arrow+echo*.58)*(.55+.45*pulse);
          float streak=stripe(x-.765,.008,aa)*pulse;
          float light=rail+teeth*(.43+.4*pulse)+lit+streak;
          vec3 ink=vec3(.002,.007,.026)+tint*(.025+.055*power);
          vec3 col=ink+tint*(light+glow*(.21+power*.33+1.1*pulse));
          col+=vec3(.88)*(pulse*rail+lit*(.13+.59*power));
          float alpha=bed*(.43+.13*power)+glow*.33+light;
          gl_FragColor=vec4(col,min(1.,alpha)*mask);
          #include <colorspace_fragment>
        }`,
      }),
    ),
  )
  mesh.rotation.order = 'YXZ'
  mesh.rotation.x = -Math.PI * 0.5
  return (
    visible: boolean,
    x: number,
    z: number,
    t: number,
    aligned: boolean,
    tint = color,
    endX = x,
    endZ = Math.max(z, Math.sqrt(Math.max(0, arenaRadius ** 2 - x * x))),
    y = 0.124,
    width = radius,
  ) => {
    mesh.visible = visible
    if (!visible) return
    mesh.position.set((x + endX) / 2, y, (z + endZ) / 2)
    mesh.rotation.y = Math.atan2(endX - x, endZ - z)
    mesh.scale.x = width / radius
    mesh.scale.y = uniforms.span.value = Math.max(0.01, Math.hypot(endX - x, endZ - z))
    uniforms.tint.value.setHex(tint)
    uniforms.power.value = Number(aligned)
    uniforms.time.value = t
  }
}

// A ribbon follows the actual curved shot until it enters the straight
// catch lane. Space its pulses by distance travelled, including bends.
export function boltGuide(parent: T.Group) {
  const count = 80
  const strip = new T.PlaneGeometry(1, 1, 1, count)
  const { position, uv } = strip.attributes
  const time = { value: 0 }
  const mesh = add(
    parent,
    new T.Mesh(
      strip,
      new T.ShaderMaterial({
        uniforms: { time },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.BackSide,
        vertexShader: `
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
        fragmentShader: `
      varying vec2 v;
      uniform float time;
      void main(){
        float x=abs(v.x);
        float head=abs(fract(.38*v.y+time*1.95)-.5);
        float line=1.-smoothstep(.13,.31,x);
        float flare=1.-smoothstep(.69,.94,x+head*5.7);
        vec3 col=vec3(.013,.48,1.)*(line*.77+exp(-4.*x)*.37+flare);
        col+=vec3(.74,1.,1.)*flare*line;
        gl_FragColor=vec4(col,.85);
        #include <colorspace_fragment>
      }`,
      }),
    ),
  )
  mesh.frustumCulled = false
  return (visible: boolean, b: Boss, end: number, t: number) => {
    mesh.visible = visible
    if (!visible) return
    time.value = t
    let travel = 0,
      prev = b.boltX(-1)
    const dz = (end + 1) / count
    for (let i = 0; i <= count; i++) {
      const z = -1 + i * dz,
        x = b.boltX(z)
      if (i) travel += Math.hypot(dz, x - prev)
      const dx = b.boltX(z + 0.02) - b.boltX(z - 0.02)
      const scale = 0.43 / Math.hypot(dx, 0.04)
      for (let j = 0; j < 2; j++) {
        const side = j * 2 - 1
        position.setXYZ(2 * i + j, x + side * scale * 0.04, 0.18, -z + side * scale * dx)
        uv.setXY(2 * i + j, side, travel)
      }
      prev = x
    }
    position.needsUpdate = uv.needsUpdate = true
  }
}

// Face the camera across the beam while keeping both endpoints on the
// actual sight line. The bright centre stays legible at grazing angles.
const beamVertex = `
  varying vec2 v;
  void main(){
    mat4 frame=modelViewMatrix;
    #ifdef USE_INSTANCING
      frame=frame*instanceMatrix;
    #endif
    vec3 mid=frame[3].xyz;
    vec3 axis=frame[1].xyz;
    vec3 across=normalize(cross(mid,axis));
    vec3 p=mid+position.y*axis+position.x*across*length(frame[0].xyz);
    v=vec2(position.x,uv.y);
    gl_Position=projectionMatrix*vec4(p,1.);
  }`

export function targetingBeam(parent: T.Group) {
  const uniforms = {
    tint: { value: new T.Color() },
    time: { value: 0 },
    power: { value: 0 },
    radius: { value: 0 },
  }
  const mesh = add(
    parent,
    new T.Mesh(
      new T.PlaneGeometry(2, 1),
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: beamVertex,
        fragmentShader: `
        varying vec2 v;
        uniform vec3 tint;
        uniform float time,power,radius;
        void main(){
          float x=abs(v.x);
          float a=v.y;
          float aa=max(.003,.58*fwidth(v.x));
          float pulse=abs(fract(3.*a-time*2.35)-.5);
          float spark=1.-smoothstep(.0,.24,pulse);
          float w=radius*(1.+.27*spark);
          float filament=1.-smoothstep(w*.48-aa,w*.48+aa,x);
          float shell=1.-smoothstep(w-aa,w*1.3+aa,x);
          float bloom=exp(-x/(.12+.19*power));
          float cap=smoothstep(0.,.14,min(a,1.-a));
          float flank=abs(x-w*1.7-.11+.18*pulse);
          float streak=(1.-smoothstep(.008,.04+aa,flank))*spark*cap;
          float flare=(1.-cap)*exp(-x*3.);
          vec3 col=tint*(.85*shell+.42*bloom+.8*streak+.55*flare);
          col+=vec3(.93,.88,.79)*filament*(.49+.43*spark+.24*power);
          gl_FragColor=vec4(col,1.-smoothstep(.7,1.,x));
          #include <colorspace_fragment>
        }`,
      }),
    ),
  )
  const up = new T.Vector3(0, 1, 0),
    axis = new T.Vector3()
  return {
    mesh,
    uniforms,
    align(source: T.Vector3, destination: T.Vector3) {
      axis.subVectors(destination, source)
      mesh.scale.y = axis.length()
      mesh.position.lerpVectors(destination, source, 0.5)
      mesh.quaternion.setFromUnitVectors(up, axis.normalize())
    },
  }
}

// A fixed pool of bright, irregular segments, updated in one draw. Endpoints
// are dynamic, so electric arcs follow the hand and the moving projectile.
export function arc(parent: T.Group, color: number) {
  const count = 16
  const discharge = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color) } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: beamVertex,
    fragmentShader: `
      uniform vec3 tint;
      varying vec2 v;
      void main(){
        float x=abs(v.x);
        float aa=max(.02,.57*fwidth(v.x));
        float wire=1.-smoothstep(.13-aa,.13+aa,x);
        float glow=exp(-x*4.5)*(1.-smoothstep(.75,1.,x));
        vec3 col=tint*(.85*wire+.48*glow)+vec3(.5)*wire;
        gl_FragColor=vec4(col,.91);
        #include <colorspace_fragment>
      }`,
  })
  const links = add(parent, new T.InstancedMesh(new T.PlaneGeometry(2, 1), discharge, count))
  links.frustumCulled = false
  const from = new T.Vector3(),
    to = new T.Vector3(),
    dir = new T.Vector3()
  const up = new T.Vector3(0, 1, 0),
    q = new T.Quaternion(),
    matrix = new T.Matrix4(),
    scale = new T.Vector3()
  return (visible: boolean, a: T.Vector3, b: T.Vector3, t: number, width: number, spread: number) => {
    links.visible = visible
    if (!visible) return
    from.copy(a)
    for (let i = 0; i < count; i++) {
      const u = (i + 1) / count
      const w = spread * Math.sin(u * Math.PI)
      const phase = i * 37.7 + Math.floor(t * 22)
      to.lerpVectors(a, b, u)
      to.x += w * Math.sin(phase * 1.76)
      to.y += w * Math.sin(phase * 2.3)
      to.z += w * Math.cos(phase * 0.66)
      dir.subVectors(to, from)
      const pulse = 1 + 0.22 * Math.cos(u * 11 - t * 16)
      scale.set(width * 4 * pulse, dir.length() + width * 0.68, 1)
      q.setFromUnitVectors(up, dir.normalize())
      from.lerp(to, 0.5)
      links.setMatrixAt(i, matrix.compose(from, q, scale))
      from.copy(to)
    }
    links.instanceMatrix.needsUpdate = true
  }
}

// Both axes share one local frame. +z points along travel. A striped pool
// projects ahead of the leading edge during windup, even on a side sweep.
export function pressureWall(parent: T.Group, coolant: boolean) {
  const root = add(parent, new T.Group())
  const uniforms = {
    span: { value: 0 },
    time: { value: 0 },
    power: { value: 0 },
    origin: { value: 0 },
  }
  const vertexShader = `
    varying vec2 v;
    void main(){
      v=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`
  const pool = add(
    root,
    new T.Mesh(
      new T.PlaneGeometry(2 * deckRadius, 6),
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader,
        fragmentShader: `
      varying vec2 v;
      uniform float origin,time,power;
      void main(){
        float x=(v.x-.5)*${2 * deckRadius}.;
        float z=5.-v.y*6.;
        float r=length(vec2(x,z+origin));
        if(r>${deckRadius - 0.3}) discard;
        float halfStripe=abs(fract(x*.36+.5)-.5);
        float wave=fract((z+halfStripe*1.73)*.40-time*1.56);
        float edge=1.-smoothstep(.0,.51,abs(z));
        float head=1.-smoothstep(.036,.088,abs(wave-.78));
        float tail=1.-smoothstep(.013,.052,abs(wave-.60));
        float stripe=(head+.45*tail)*step(0.,z)*(1.-smoothstep(.24,.30,halfStripe));
        float fade=smoothstep(-1.,.04,z)*(1.-smoothstep(2.,5.,z));
        vec3 col=${coolant ? 'vec3(.009,.31,.95)' : 'vec3(1.,.085,.019)'}*(edge*.76+fade*.23)
            +${coolant ? 'vec3(.14,.81,1.)' : 'vec3(1.,.28,.032)'}*stripe*fade*.87;
        gl_FragColor=vec4(col,power);
        #include <colorspace_fragment>
      }`,
      }),
    ),
    0,
    0.145,
    2,
  )
  pool.rotation.x = -Math.PI * 0.5
  // Curl the pressure front back toward the pumps at the foot and forward
  // at the crest. It crosses the warning stripe at the actual hit height.
  const sheet = new T.PlaneGeometry(1, 1.56, 1, coolant ? 16 : 1)
  if (coolant) {
    const { position, uv } = sheet.attributes
    for (let i = 0; i < position.count; i++) {
      const y = uv.getY(i) * 1.56
      const lip = Math.exp(-18 * (y - 0.85) ** 2)
      position.setZ(i, -0.84 * Math.max(0, 1 - y / 0.85) ** 2 + 0.29 * lip)
    }
  }
  const frontMesh = add(
    root,
    new T.Mesh(
      sheet,
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader,
        fragmentShader: `
      varying vec2 v;
      uniform float span,time,power;
      void main() {
        vec2 p=vec2((v.x-.5)*span,v.y*1.56);
        float a=sin(p.x*3.1+time*8.)*.46 + sin(p.x*9.3-time*11.)*.23;
        ${
          coolant
            ? `
        float curl=sin(p.x*2.9+time*5.+a);
        float crest=.85+curl*.10+.056*sin(11.*p.x-time*7.);
        float d=p.y-crest;
        float foam=1.-smoothstep(.0,.17,abs(d));
        float lace=sin(p.x*22.+p.y*4.+time*9.)+cos(p.y*19.-time*6.+curl*4.);
        float caustic=1.-smoothstep(.02,.31,abs(lace));
        vec3 col=mix(vec3(.001,.018,.19),vec3(.0,.43,.79),smoothstep(.32,.85,p.y));
        col+=vec3(.57,.98,1.)*(foam*1.21+caustic*.43);
        // Drips clear the lip on brief parabolic arcs.
        float cell=floor(p.x*6.);
        float age=fract(time*2.7+.79*sin(cell*41.));
        float drop=4.*age*(1.-age)*(.19+.38*fract(sin(cell*23.)*47.));
        float spray=1.-smoothstep(.021,.058,length(vec2((fract(p.x*6.)-.5)*.24,(d-drop)*.66)));
        col+=vec3(.44,.84,.99)*spray;
        gl_FragColor=vec4(col,power*max(.91*(1.-smoothstep(.0,.089,d)),spray));
        `
            : `
        float crest=.97+.20*a+.18*pow(.5+.5*cos(p.x*15.+a*2.+time*10.),2.);
        float rim=1.-smoothstep(crest-.22,crest,p.y);
        float band=.42+.42*sin(p.x*5.-time*9.+p.y*7.);
        vec3 col=mix(vec3(.94,.025,.015),vec3(1.,.36,.018),band*.45+.32*p.y);
        col+=vec3(.52,.3,.05)*smoothstep(.6,.9,p.y);
        gl_FragColor=vec4(col,power*rim*.63);
        `
        }
        #include <colorspace_fragment>
      }`,
      }),
    ),
    0,
    0.78,
    0,
  )
  frontMesh.material.forceSinglePass = true
  const edge = add(root, new T.Group())
  if (!coolant) {
    box(edge, bright(0xff4808, 1.7), 1, 0.25, 0.5, 0, 0.68)
    box(edge, bright(0xffb345, 1.2), 1, 0.096, 0.56, 0, 0.81)
  }
  box(edge, bright(0xff2b21, 1.7), 1, 0.105, 0.62, 0, 0.19)
  return (d: number, side: boolean, active: boolean, direction: number, phase: number, time: number) => {
    const launched = phase >= beamStart
    const front = launched ? d * direction : 1 - deckRadius
    root.visible = active && Math.abs(front) < deckRadius
    if (!root.visible) return
    const power = clamp(phase / beamStart)
    uniforms.origin.value = front
    uniforms.time.value = time
    uniforms.power.value = 0.27 + 0.73 * power
    root.position.set(side ? front * direction : 0, 0, side ? 0 : -front * direction)
    root.rotation.y = side ? Math.PI * 0.5 * direction : direction > 0 ? Math.PI : 0
    const span = 2 * Math.sqrt(Math.max(0, deckRadius ** 2 - front * front))
    uniforms.span.value = span
    edge.scale.set(span, launched ? 1 : 0.17 + 0.68 * power, 1)
    frontMesh.scale.set(span, edge.scale.y, 1)
    frontMesh.position.y = 0.78 * edge.scale.y
  }
}

export function shockwave(parent: T.Group) {
  // Clip the expanding ring at the lip of the deck.
  const wave = add(
    parent,
    new T.Mesh(
      new T.CircleGeometry(deckRadius - 0.1, 96),
      new T.ShaderMaterial({
        uniforms: { center: { value: new T.Vector2() }, radius: { value: 0 } },
        vertexShader: `
    varying vec2 p;
    void main() {
      p = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
        fragmentShader: `
    varying vec2 p;
    uniform vec2 center;
    uniform float radius;
    void main() {
      float d = length(p-center) - radius;
      float band = 1. - smoothstep(.08,.18,abs(d));
      float trail = smoothstep(-1.3,0.,d) * (1.-smoothstep(.2,.52,d));
      gl_FragColor = vec4(vec3(1.,.04,.08) + vec3(1.,.55,.15)*band, max(band, trail*.84));
      #include <colorspace_fragment>
    }`,
        transparent: true,
        depthWrite: false,
      }),
    ),
    0,
    0.23,
  )
  wave.rotation.x = -Math.PI / 2
  return (b: Boss) => {
    wave.visible = b.shockwave && b.phase >= b.slamTick && b.shock < arenaRadius + deckRadius
    wave.material.uniforms.center.value.set(b.slam.x, b.slam.z)
    wave.material.uniforms.radius.value = b.shock
  }
}
