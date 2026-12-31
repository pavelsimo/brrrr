import { arenaRadius, deckRadius } from './arena.ts'
import * as T from 'three'
import { beamStart, clamp, type Boss } from './boss.ts'
import { add, batch, box, bright } from './geometry.ts'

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

// Radius is always the tested footprint. The inner sweep counts down to
// contact without expanding the apparent danger zone beyond the hitbox.
export function target(parent: T.Group, radius: number, color: number) {
  const uniforms = {
    tint: { value: new T.Color(color) },
    charge: { value: 0 },
    strength: { value: 1 },
    angle: { value: 0 },
    warning: { value: 0 },
  }
  const scale = 2.45 * radius
  const mesh = add(
    parent,
    new T.Mesh(
      new T.PlaneGeometry(scale, scale),
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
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
        float sector=abs(fract((a+angle)*.63661977+.5)-.5);
        float clock=1.-smoothstep(charge,charge+.008,sweep);
        float outside=band(r,.99,.021);
        float wash=pow(max(0.,1.-abs(.96-r)),9.);
        float arc=band(r,.88,.052)*clock;
        float wedge=1.-smoothstep(.0,.018,sector*2.7 + abs(1.115-r)*.58 - .061);
        float pip=band(r,.76,.045)*step(.425,fract(24.*sweep))*step(.0,charge);
        float inner=warning * step(r,.96)*(.1 + charge*.11 + .045*step(.6,fract(4.*(v.x+v.y))));
        float light=outside+.43*wash+arc*.83+wedge+.23*pip+inner;
        vec3 col=tint*light+vec3(.39)*(outside*clock+wedge*.45);
        gl_FragColor=vec4(col,strength);
        #include <colorspace_fragment>
      }`,
      }),
    ),
  )
  mesh.rotation.x = -Math.PI * 0.5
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
  ) => {
    mesh.visible = visible
    if (!visible) return
    mesh.position.set(x, y, z)
    uniforms.charge.value = charge
    uniforms.angle.value = t
    uniforms.tint.value.setHex(tint)
    uniforms.warning.value = Number(warning)
    uniforms.strength.value = opacity * (warning ? 0.83 + 0.16 * charge : 0.73)
  }
}

// The lane shrinks behind a moving projectile and stops at the playable edge.
export function lane(parent: T.Group, color: number, radius: number) {
  const group = add(parent, new T.Group())
  const surface = new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const line = new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.47,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const path = add(group, new T.Group())
  box(path, surface, 2 * radius, 0.012, 1, 0, 0, 0.5)
  for (const s of [-1, 1]) box(path, line, 0.055, 0.022, 1, s * radius, 0, 0.5)
  batch(path)
  const chevrons = add(group, new T.Group())
  const light = bright(color, 1.12)
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1])
      box(chevrons, light, 0.54, 0.035, 0.092, 0.225 * s, 0, 3 * i + 0.21).rotation.y = s * 0.48
  batch(chevrons)
  return (visible: boolean, x: number, z: number, t: number, aligned: boolean, tint = color) => {
    group.visible = visible
    if (!visible) return
    group.position.set(x, 0.124, z)
    const length = Math.max(0.01, Math.sqrt(Math.max(0, arenaRadius ** 2 - x * x)) - z)
    path.scale.z = length
    line.color.setHex(tint)
    surface.color.setHex(tint)
    light.color.setHex(tint)
    surface.opacity = aligned ? 0.17 : 0.075
    chevrons.position.z = length * 0.13
    chevrons.scale.z = length * 0.063
    chevrons.scale.x = aligned ? 1.24 : 0.94
    light.color.multiplyScalar(0.74 + 0.26 * Math.sin(t * 7))
  }
}

// A fixed pool of bright, irregular segments, updated in one draw. Endpoints
// are dynamic, so electric arcs follow the hand and the moving projectile.
export function arc(parent: T.Group, color: number) {
  const count = 16
  const links = add(parent, new T.InstancedMesh(new T.BoxGeometry(), bright(color, 1.32), count))
  links.frustumCulled = false
  const from = new T.Vector3(),
    to = new T.Vector3(),
    dir = new T.Vector3()
  const z = new T.Vector3(0, 0, 1),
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
      scale.set(width, width, dir.length() + width * 0.42)
      q.setFromUnitVectors(z, dir.normalize())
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
        float wave=fract((z+halfStripe*1.17)*.40-time*1.56);
        float edge=1.-smoothstep(.0,.51,abs(z));
        float stripe=smoothstep(.71,.84,wave)*step(0.,z)*(1.-smoothstep(.18,.34,halfStripe));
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
