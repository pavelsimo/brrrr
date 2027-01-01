import { fractures } from './ice-field.ts'
import { grain } from './deck.ts'
import * as T from 'three'
import { add, batch, black, box, bright, hoop, steel } from './geometry.ts'
import { rim, takeoffKey, type Overclock } from './overclock.ts'
import type { Game } from './sim.ts'
import { HZ } from './course.ts'

const gold = bright(0xffbb39, 2)
const samplesPerMetre = 4

// Paint in road coordinates. The piano keys mark takeoff, gold always marks contact.
const patterns = {
  wide: `
    col+=cyan*line(x-.44,.055)*.46;
    col+=violet*smoothstep(2.,5.,x)*.28;
  `,
  wall: `
    float high=smoothstep(.15,3.,lane.x);
    col+=high*(violet*.36+cyan*line(mod(d+lane.x*1.25,3.)-1.5,.32)*.45);
    col+=cyan*line(lane.x-2.42,.09)*.8;
  `,
  rhythm: `
    float key=0.;
    for(int i=1;i<4;i++) key=max(key,line(d-(pads[i].x-${takeoffKey.lead.toFixed(1)}),${takeoffKey.half.toFixed(1)}));
    float tooth=mod(d,1.5);
    float ivory=line(tooth-.75,.66)*line(x-4.,1.);
    float ebony=line(mod(d,4.5)-1.5,.4)*line(x-4.5,.55);
    col=mix(col,cyan*(.28+key*.55),ivory*(1.-ebony));
    col+=key*line(x,2.95)*cyan*(.12+.65*line(mod(d+.55*x,2.)-1.,.15));
  `,
  stairs: `
    float shoulder=line(lane.x+1.5,1.05);
    col+=shoulder*violet*(.17+.54*line(mod(d-lane.x*1.2,2.4)-1.2,.52));
    col+=cyan*line(lane.x+2.67,.08)*.85;
    col+=violet*line(lane.x+3.99,1.22)*.27;
  `,
  rollers: `
    float beats=length(vec2(x,mod(d,9.)-4.5));
    col+=cyan*line(mod(beats-clock,1.5)-.75,.074)*.19;
  `,
  slalom: `
    float guide=mix(pads[0].z,pads[1].z,smoothstep(6.,19.,d));
    guide=mix(guide,pads[2].z,smoothstep(22.,41.,d));
    guide=mix(guide,pads[3].z,smoothstep(45.,60.,d));
    col+=cyan*line(lane.x-guide,.09)*.5;
  `,
  sweep: 'col+=cyan*line(mod(d+x*.9-clock*6.,6.)-3.,.11)*.23;',
  carve: 'col+=cyan*line(x-.45,.065)*.34;',
}

// The same boost paint sits on different hardware. These marks stay in
// road coordinates, so even at the crest they never drift across a pad.
const linings = {
  tesla: `
    float copperTrace=x-.9-.28*clamp(abs(mod(d,12.)-6.)-3.,0.,1.5);
    float via=length(vec2(x-1.32,mod(d+6.,12.)-6.));
    col+=vec3(.39,.11,.036)*(.27+.67*line(copperTrace,.037)+line(via-.22,.07));
  `,
  hopper: `
    float tie=line(mod(d,1.05)-.525,.09);
    col+=vec3(.31,.14,.037)*(.27*tie+line(x-1.58,.075));
    col+=cyan*line(x-1.58,.041)*exp(-mod(d-clock*12.,5.));
  `,
  volta: `
    vec2 disc=vec2(x-3.9,mod(d,5.)-2.5);
    float radius=length(disc);
    float loop=fract(radius*2.7-atan(disc.y,disc.x)*.15915);
    col+=vec3(.52,.173,.045)*line(loop-.5,.144)*line(radius-.91,.72);
  `,
  ampere: `
    vec2 seam=abs(mod(lane,vec2(2.5,4.))-vec2(1.25,2.));
    float pool=1.-smoothstep(.0,.13,min(seam.x,seam.y));
    col+=vec3(.95,.12,.012)*pool*(.21+.11*sin(d+clock*3.));
    col+=trim*edge*line(mod(d+1.23*x,1.)-.5,.19)*.33;
  `,
  kepler: `
    vec2 uv=lane*.63;
    float snow=floe(uv*3.2);
    float fog=smoothstep(.43,1.09,edge+.59*(snow-.5));
    vec2 cracks=fracture(uv+.22*(snow-.5)-.28*normalize(eye).xz);
    float vein=exp(-31.*cracks.x);
    vec3 sheet=vec3(.04,.34,.62)*(.16+.6*snow+.22*cracks.y);
    col=mix(col,sheet+vec3(.22,.37,.44)*vein,.81);
    col+=vec3(.32,.54,.67)*fog*snow*1.35;
  `,
  rubin: `
    vec2 slot=abs(fract(lane*vec2(1.73,.7))-.5);
    float windows=line(slot.x,.21)*line(slot.y,.32);
    col+=mix(rail,trim,step(0.,lane.x))*edge*windows*(.33+.18*sin(floor(d*.7)*3.1-clock*2.));
  `,
  fermi: `
    float staff=0.;
    for(int j=0;j<5;j++)staff+=line(x-.64-float(j)*.25,.017);
    col+=vec3(.29,.145,.045)*staff;
  `,
  maxwell: `
    float wave=sin(d*1.4-clock*4.+sin(x*4.))*.19;
    float liquid=line(x-1.42,.77);
    float flow=line(mod(d-clock*7.+x*.4+wave,3.)-1.5,.087);
    col+=trim*liquid*(.055+.16*flow+.052*cos((x+wave)*13.));
    col+=vec3(.19,.27,.39)*(line(x-.62,.048)+line(x-2.23,.048));
  `,
  pascal: `
    col+=vec3(.61,.33,.041)*line(x-3.92,.56)*line(mod(d-.9*x,1.54)-.77,.35);
  `,
  turing: `
    vec2 cell=abs(fract((lane+vec2(.0,clock*.13))*.33)-.5);
    float crease=line(cell.x-cell.y,.021);
    col+=mix(rail,trim,step(cell.x,cell.y))*(.045+.25*crease);
  `,
  blackwell: `
    vec2 orbit=vec2(lane.x,mod(d+7.,14.)-7.);
    float radius=length(orbit);
    float band=line(radius-3.46,.06)+line(radius-4.1,.029);
    col+=mix(rail,trim,.5+.5*cos(atan(orbit.y,orbit.x)-clock*2.))*band*.46;
  `,
  ada: `
    float phase=mod(d+.74*x,5.);
    float facet=abs(phase-2.5)*.4;
    vec3 glass=mix(trim,rail,step(facet,fract(x*.64)));
    col+=glass*(.064+.19*line(facet-fract(x*.64),.024));
  `,
}

// Cross sections are sampled more finely on the steep walls. The track UVs
// are in simulation units so the lit strips line up with their contact areas.
function road(pipe: Overclock) {
  const pos = [],
    uv = [],
    indices = []
  const columns = 48
  for (let i = 0; i <= pipe.lip * samplesPerMetre; i++) {
    const d = i / samplesPerMetre
    const center = pipe.center(d)
    for (let j = 0; j <= columns; j++) {
      const x = rim * Math.sin(Math.PI * (j / columns - 0.5))
      pos.push(center + x, pipe.floor(d, x), -pipe.start - d)
      uv.push(x, d)
      if (!i || !j) continue
      const k = i * (columns + 1) + j
      const prev = k - columns - 1
      indices.push(prev - 1, prev, k, prev - 1, k, k - 1)
    }
  }
  const geo = new T.BufferGeometry().setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      clock: { value: 0 },
      ...(pipe.level === 'kepler' ? { crystals: { value: grain } } : {}),
      trim: { value: new T.Color(pipe.route.light).multiplyScalar(1.5) },
      rail: { value: new T.Color(pipe.route.rail).multiplyScalar(1.45) },
      pads: { value: pipe.strips.map((s) => new T.Vector4(s.start, s.end, s.x, s.half)) },
      boost: { value: 0 },
      leader: { value: new T.Vector2() },
    },
    vertexShader: `
      varying vec2 lane;
      varying vec3 n, eye;
      void main(){
        lane = uv;
        n = normal;
        eye = cameraPosition - position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 lane;
      varying vec3 n, eye;
      uniform float clock, boost;
      uniform vec3 trim, rail;
      uniform vec2 leader;
      ${pipe.level === 'kepler' ? fractures : ''}
      uniform vec4 pads[${pipe.strips.length}];
      float line(float d,float w){
        float aa = max(.005, fwidth(d)*.55);
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      void main(){
        float x=abs(lane.x), d=lane.y;
        vec3 violet = rail;
        vec3 cyan = trim;
        vec3 neon=mix(violet,cyan,boost*.55);
        vec3 N=normalize(n);
        float gloss=pow(max(0.,dot(reflect(-normalize(eye),N),normalize(vec3(.25,.68,-.66)))),12.);
        float edge=smoothstep(2.2,5.5,x);
        vec3 col=vec3(.016,.019,.04)+rail*(.038+.18*edge);
        ${patterns[pipe.style]}
        ${linings[pipe.level]}
        col+=vec3(.08,.095,.2)*gloss;
        // Recessed panel seams, lane dots, twin illuminated rails.
        col*=1.-.55*max(line(mod(d+2.,4.)-2.,.035),line(x-2.7,.03));
        col+=violet*(.085*line(x-2.75,.026)+.48*line(x-4.92,.045));
        col+=neon*(line(x-5.39,.062)*1.5+line(x-3.08,.055)*.68+.21*exp(-abs(x-3.08)*5.));
        col+=neon*(.16+.42*boost)*line(x-2.45,.055)*line(mod(d,2.)-1.,.55);
        float stripe=mod(d+.85*x,2.1);
        col+=cyan*line(stripe-1.,.27)*line(x-5.19,.084);
        float pulse=mod(d+clock*12.,12.);
        col+=cyan*line(x-3.34,.067)*exp(-pulse*.42)*(.6+boost*1.3);
        col+=neon*line(x-4.55,.064)*(.18+1.6*exp(-pulse*1.1));
        col+=violet*line(x-3.7,.42)*line(mod(d+1.4*x,4.)-2.,.17)*.85;
        for(int i=0;i<${pipe.strips.length};i++){
          vec4 s=pads[i];
          float dx=abs(lane.x-s.z);
          float t=d-s.x;
          float span=s.y-s.x;
          float chevron=mod(t+dx*.61,1.64);
          float pad=line(t-span*.5,span*.5)*line(dx,s.w);
          float border=max(line(dx-s.w,.11),line(t-span*.5,span*.5)-line(t-span*.5,span*.5-.12));
          float arrows=line(chevron-.86,.32)*line(dx,s.w-.34);
          vec3 strip=vec3(.32,.058,.018)+vec3(1.9,.61,.038)*(border+arrows);
          strip+=vec3(.29,.14,.01)*(.5+.5*sin(t*2.-clock*10.));
          col=mix(col,strip,pad);
        }
        vec2 diff=(lane-leader)*vec2(.75,.55);
        col*=1.-.72*exp(-dot(diff,diff));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  return new T.Mesh(geo, mat)
}

// Sweep a clockwise profile through the very same rows as the road. Adjacent
// rows share vertices, so the highlight runs uninterrupted through each bend.
function rail(pipe: Overclock, side: number, profile: number[][], start = 0, end = pipe.lip) {
  const pos = []
  const indices = []
  const n = profile.length
  const rows = (end - start) * samplesPerMetre
  const x = side * rim
  for (let i = 0; i <= rows; i++) {
    const d = start + i / samplesPerMetre
    const edge = pipe.center(d) + x
    const height = pipe.floor(d, x)
    for (let j = 0; j < n; j++) {
      const [dx, dy] = profile[j]
      pos.push(edge + dx, height + dy, -pipe.start - d)
      if (!i) continue
      const a = (i - 1) * n + j
      const b = (i - 1) * n + ((j + 1) % n)
      indices.push(a, b, b + n, a, b + n, a + n)
    }
  }
  const last = rows * n
  for (let i = 1; i < n - 1; i++) {
    indices.push(0, i + 1, i, last, last + i, last + i + 1)
  }
  const geometry = new T.BufferGeometry().setIndex(indices)
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.computeVertexNormals()
  return geometry
}

// Bevelled channel and inset light guide, in metres relative to the wall.
const channel = [
  [-0.2, -0.27],
  [-0.2, 0.04],
  [-0.13, 0.12],
  [0.13, 0.12],
  [0.2, 0.04],
  [0.2, -0.27],
  [0.13, -0.35],
  [-0.13, -0.35],
]
const guide = [
  [-0.105, 0.12],
  [-0.105, 0.16],
  [-0.07, 0.19],
  [0.07, 0.19],
  [0.105, 0.16],
  [0.105, 0.12],
]

export function overclockArt(root: T.Group, pipe: Overclock, mintX?: number) {
  const violet = bright(pipe.route.rail, 1.8)
  const ice = bright(pipe.route.light, 1.8)
  const group = add(root, new T.Group())
  const track = add(group, road(pipe))
  const trim = add(group, new T.Group())
  for (const side of [-1, 1]) {
    add(trim, new T.Mesh(rail(pipe, side, channel), black))
    add(trim, new T.Mesh(rail(pipe, side, guide, 0, 56), violet))
    add(trim, new T.Mesh(rail(pipe, side, guide, 56), gold))
  }
  // Keep the high bank open. Fins trace Volta's outer arc and stacked
  // light bars mark the height of each Pascal shelf.
  if (pipe.style === 'wall' || pipe.style === 'stairs') {
    for (const [i, strip] of pipe.strips.slice(1, 3).entries()) {
      for (let d = strip.start; d <= strip.end; d += 2.5) {
        const x = pipe.center(d) + pipe.side * (rim + 0.4)
        const y = pipe.floor(d, pipe.side * rim)
        const z = -pipe.start - d
        const rows = pipe.style === 'wall' ? 1 : i + 1
        const height = pipe.style === 'wall' ? 2.6 : rows * 0.72
        box(trim, steel, 0.55, height + 1, 1.15, x, y + (height - 1) / 2, z)
        for (let j = 0; j < rows; j++) box(trim, ice, 0.64, 0.34, 1.22, x, y + height - j * 0.72, z)
      }
    }
  }
  if (pipe.style === 'rhythm') {
    // Short, swept running lights between the taller takeoff markers.
    for (let d = 2; d < 60; d += 3) {
      if (pipe.strips.some((s) => Math.abs(s.start - takeoffKey.lead - d) < 1.6)) continue
      for (const side of [-1, 1]) {
        // The inside posts share the fork with the level Uniform lane until the first crest.
        if (side === -pipe.side && d < 8) continue
        const x = pipe.center(d) + side * (rim + 0.38)
        const y = pipe.floor(d, side * rim)
        box(trim, steel, 0.5, 2.4, 0.48, x, y + 0.42, -pipe.start - d).rotation.x = -0.52
        box(trim, ice, 0.53, 1.34, 0.19, x, y + 0.84, -pipe.start - d + 0.07).rotation.x = -0.52
      }
    }
    for (const [i, strip] of pipe.strips.slice(1).entries()) {
      const d = strip.start - takeoffKey.lead
      for (const side of [-1, 1]) {
        if (side === -pipe.side && d < 8) continue
        const x = pipe.center(d) + side * (rim + 0.4)
        const y = pipe.floor(d, side * rim)
        box(trim, steel, 0.55, 3.8, 0.68, x, y + 0.9, -pipe.start - d)
        for (let j = 0; j <= i; j++) box(trim, ice, 0.72, 0.38, 0.84, x, y + 2.8 - j * 0.67, -pipe.start - d)
      }
    }
  }
  // Leave the launch and the airborne transfer clear of the track furniture.
  for (let d = 18; d <= 54; d += 9) {
    const y = pipe.floor(d, 0)
    if (pipe.style === 'rollers') {
      for (const side of [-1, 1]) {
        const mast = 2 + (d % 2) * 2
        const base = pipe.floor(d, side * rim) - 0.25
        box(
          trim,
          steel,
          0.56,
          mast,
          0.68,
          pipe.center(d) + side * (rim + 0.39),
          base + mast / 2,
          -pipe.start - d,
        )
        box(trim, ice, 0.64, 0.55, 0.78, pipe.center(d) + side * (rim + 0.39), base + mast, -pipe.start - d)
      }
    } else if (pipe.style === 'sweep') {
      const arc = hoop(trim, d % 2 ? ice : violet, 7.1, 0.14, y + 2.3, false)
      arc.position.set(pipe.center(d), y + 2.3, -pipe.start - d)
      arc.scale.y = 0.94
    } else if (pipe.style === 'slalom') {
      const side = Math.sign(pipe.center(d) - pipe.entry.x)
      for (let i = 0; i < 3; i++) {
        const x = pipe.center(d) + side * (6 + i * 0.8)
        box(trim, i === 1 ? ice : violet, 0.42, 6 - i, 1.4, x, y + 4, -pipe.start - d).rotation.z =
          -side * 0.24
      }
    }
  }
  batch(trim)
  const hoops = add(group, new T.Group())
  if (mintX !== undefined) {
    for (const u of [0.35, 0.58, 0.81]) {
      const ring = hoop(hoops, ice, 1.5, 0.075, 1 + 9 * u * (1 - u), false)
      ring.position.x = pipe.center(12) + (mintX - pipe.center(12)) * u
      ring.position.z = -pipe.start - 12 - 16 * u
      ring.position.y += pipe.entry.y
      ring.rotation.y = -0.63
    }
  }
  const uniforms = track.material.uniforms
  return (g: Game, _: unknown, t: number) => {
    group.visible = pipe.inView(g)
    if (!group.visible) return
    const d = g.p.z - pipe.start
    hoops.visible = !!g.overclock?.canCross(g)
    uniforms.clock.value = t
    uniforms.boost.value =
      t && g.overclock ? Math.max(0, 1 - (g.tick - g.overclock.boostTick) / (HZ * 0.46)) : 0
    uniforms.leader.value.set(g.overclock?.offset ?? 0, g.overclock ? d : -30)
  }
}

// The wing tips follow the curved surface a few metres behind 07.
export function carve(g: Game, wide: T.Vector3Like) {
  const run = g.overclock!
  const d = g.p.z - run.start
  const z = wide.z - 0.7
  if (run.flight)
    return {
      x: wide.x * 0.82,
      y: wide.y + z * T.MathUtils.clamp(g.v.y / Math.max(1, g.v.z), -1.4, 1.4) * 0.46,
      z,
    }
  const x = T.MathUtils.clamp(run.offset * 0.66 + wide.x * 0.49, -5.22, 5.22)
  return {
    x: run.center(d + z) - run.center(d) + x - run.offset,
    y: wide.y + run.floor(d + z, x) - run.floor(d, run.offset),
    z,
  }
}
