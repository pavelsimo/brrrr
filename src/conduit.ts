import * as T from 'three'
import { grain } from './deck.ts'
import { black, copper, steel, tau, mint, ice } from './geometry.ts'
import { bank, center, edge, openings, radius, type Tunnel } from './tunnel.ts'
import type { Level } from './levels.ts'

// The tunnel builder supplies the bent casing and its animated bus. Reuse
// its flight uniforms, but light the whole assembly together. Coordinates
// are measured in metres down the bore, independent of the world-space bend.
const panel = 0,
  iron = 1,
  bronze = 2,
  alloy = 3,
  lens = 4,
  collar = 5,
  stator = 6

// A returned lip on the transverse girders. The outer shoulders bury
// themselves in the existing wall, the narrow central slot holds a lamp.
// Each cross section follows the centreline even on the spiral link.
function ribProfiles(tube: Tunnel, spiral: boolean) {
  const profile = [
    [-0.49, 5.99],
    [-0.44, 5.82],
    [-0.32, 5.66],
    [-0.22, 5.585],
    [-0.11, 5.565],
    [-0.066, 5.6],
    [0.066, 5.6],
    [0.11, 5.565],
    [0.22, 5.585],
    [0.36, 5.71],
    [0.47, 5.97],
  ]
  const { entry, end, walls } = tube
  const pos: number[] = []
  const pitch = walls[1].z - walls[0].z
  const tangent = Math.tan(tau / 16)
  for (let z = 0; z < end - entry.z; z += 6) {
    for (let i = 0; i < 8; i++) {
      if (tube.kind === 'freight' && (i < 3 || i > 5)) continue
      const rows = profile.map(([along, r]) => {
        const at = entry.z + z + along
        const axis = center(tube, at)
        const turn = spiral ? T.MathUtils.clamp((at - walls[0].z) / pitch, 0, walls.length - 1) : 0
        const a = ((i + turn) * tau) / 8
        const c = Math.cos(a),
          s = Math.sin(a)
        return [-1, 1].map((sign) => [
          axis.x - entry.x + r * (sign * tangent * c - s),
          axis.y - entry.y - radius + r * (sign * tangent * s + c),
          -z - along,
        ])
      })
      for (let j = 1; j < rows.length; j++) {
        const [a, b] = rows[j - 1],
          [c, d] = rows[j]
        pos.push(...a, ...c, ...b, ...c, ...d, ...b)
      }
    }
  }
  return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3))
}

// A switch has a circular field, with the smaller port almost tangent to
// its edge. Let the octagonal ribs open up around it, then turn a round
// seat into the steel. The front bevel follows the bend right to the gate.
function switchSeats(tube: Tunnel) {
  const { entry, walls } = tube
  const pos: number[] = []
  const profile = [
    [-0.88, 7.88],
    [-0.71, 7.22],
    [-0.38, 6.97],
    [-0.34, 6.75],
    [-0.24, 6.63],
    [-0.11, 6.46],
    [0.13, 6.46],
    [0.29, 6.67],
    [0.65, 7.89],
  ]
  for (const wall of walls) {
    if (tube.kind !== 'iris' || !wall.portRadius) continue
    const rows = profile.map(([dz, r]) => {
      const axis = center(tube, wall.z + dz)
      return Array.from({ length: 64 }, (_, i) => [
        axis.x - entry.x - r * Math.sin((i * tau) / 64),
        axis.y - entry.y - radius + r * Math.cos((i * tau) / 64),
        entry.z - wall.z - dz,
      ])
    })
    for (let i = 0; i < 64; i++) {
      const next = (i + 1) % 64
      for (let j = 1; j < rows.length; j++) {
        const a = rows[j - 1],
          b = rows[j]
        pos.push(...a[i], ...a[next], ...b[i], ...a[next], ...b[next], ...b[i])
      }
    }
  }
  return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3))
}

function casing(shell: T.Group, tube: Tunnel, level: Level, bus: T.ShaderMaterial) {
  const spiral = level === 'turing'
  const { entry, end, walls } = tube
  const length = end - entry.z
  const sill = (entry.d ? entry.d / 2 : entry.r) + 0.28
  const first = walls[0].z - entry.z,
    pitch = walls[1].z - walls[0].z
  const facets = tau / 8
  const meshes = shell.children.filter((m): m is T.Mesh<T.BufferGeometry, T.Material> => m instanceof T.Mesh)
  // The interior conceals most of the exterior copper and bus bars.
  // Put it first in every bin so depth testing rejects that overdraw.
  meshes.sort((a, b) => Number(b.material === bus) - Number(a.material === bus))
  const lips = ribProfiles(tube, spiral)
  const seats = switchSeats(tube)
  const count = meshes.reduce(
    (n, m) => n + m.geometry.attributes.position.count,
    lips.attributes.position.count + seats.attributes.position.count,
  )
  const pos = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const skin = new T.BufferAttribute(new Float32Array(count * 4), 4)
  const axis = new T.BufferAttribute(new Float32Array(count * 2), 2)
  const geo = new T.BufferGeometry()
  // Sort whole faces into six-metre bays. Remain one draw even when the
  // whole link is visible from outside in the course flyover.
  const bins = Array.from({ length: Math.ceil(length / 6) }, () => ({
    box: new T.Box3(),
    indices: [] as number[],
    start: 0,
  }))
  const cursor = new T.Vector3()
  function station(z: number) {
    const k = T.MathUtils.clamp((z - first) / pitch, 0, walls.length - 1)
    const wall = walls[Math.round(k)]
    const turn = spiral ? facets * k : 0
    const inlet = 1 - T.MathUtils.smoothstep(z, 0, 18)
    const outlet = 1 - T.MathUtils.smoothstep(length - z, 0, 10)
    const socket = wall.portRadius
      ? 0.218 * (1 - T.MathUtils.smoothstep(Math.abs(z + entry.z - wall.z), 0, 7.4))
      : 0
    return {
      axis: center(tube, z + entry.z),
      cos: Math.cos(turn),
      sin: Math.sin(turn),
      inlet,
      outlet,
      socket,
      // Flare the bays between stations. Keep the collars circular at
      // each gate and never intrude on the pilot or the camera.
      bay: T.MathUtils.smoothstep(Math.abs(z + entry.z - wall.z), 2, 11) * (1 - inlet) * (1 - outlet),
    }
  }
  const sections = new Map<number, ReturnType<typeof station>>()
  let offset = 0
  function append(geometry: T.BufferGeometry, type: number) {
    const src = geometry.attributes.position
    for (let i = 0; i < src.count; i++) {
      const z = -src.getZ(i)
      let section = sections.get(z)
      if (!section) sections.set(z, (section = station(z)))
      const { axis: c, cos, sin, inlet, outlet, socket } = section
      const x = src.getX(i) - c.x + entry.x
      const y = src.getY(i) - c.y + entry.y + radius
      const j = offset + i
      // Keep untwisted sheet coordinates for the metalwork and the true
      // cross section for the lights, which must line up with the gates.
      skin.setXYZW(j, x * cos + y * sin, y * cos - x * sin, z, type)
      axis.setXY(j, x, y)
      // Bell mouth. Set the first collar back from the launch line, open
      // up the corners, and sink the lower sill below the deck surface.
      const flare = inlet + 0.58 * outlet
      const relief = type === stator ? 0 : socket
      let dx = 0,
        dy = 0
      if (level === 'maxwell') {
        // The coolant channel has wide, squared shoulders.
        dx = x * section.bay * (0.62 + (0.29 * Math.abs(y)) / radius)
        dy = (y * section.bay * 0.32 * Math.abs(x)) / radius
      } else if (spiral && section.bay) {
        // Move the eight corners along the three fins. Interpolate the
        // displacement across each flat face so external bus bars cannot
        // cut through the liner on the inside of a tight turn.
        const theta = Math.atan2(skin.getY(j), skin.getX(j))
        const left = (Math.round(theta / facets) - 0.5) * facets
        const right = left + facets
        const scale = (section.bay * Math.hypot(x, y)) / Math.sin(facets)
        const a = scale * Math.sin(right - theta) * (0.32 + 0.27 * Math.sin(3 * left))
        const b = scale * Math.sin(theta - left) * (0.32 + 0.27 * Math.sin(3 * right))
        const u = a * Math.cos(left) + b * Math.cos(right)
        const v = a * Math.sin(left) + b * Math.sin(right)
        dx = u * cos - v * sin
        dy = u * sin + v * cos
      } else if (level === 'volta') {
        dy = y * 0.43 * section.bay
      }
      pos.setXYZ(
        j,
        src.getX(i) + (0.69 * flare + relief) * x + dx,
        src.getY(i) + (0.135 * flare + relief) * y + dy,
        // The last twisted rib on Turing shares the approach to the exit deck.
        -z - sill * inlet + (spiral ? 2.4 : 1.5) * outlet,
      )
    }
    // Rejoin the two longitudinal edges of each liner after batching.
    // Shared normals carry highlights through each bend, while the eight
    // facets and the surrounding steelwork retain their hard corners.
    const seam = new Map<number, number>()
    // The source is batched as non-indexed triangles. Choose the frame of
    // each facet once, including at the seam shared with its neighbour.
    for (let j = offset; j < offset + src.count; j += 3) {
      const x = skin.getX(j) + skin.getX(j + 1) + skin.getX(j + 2)
      const y = skin.getY(j) + skin.getY(j + 1) + skin.getY(j + 2)
      const side = Math.round(Math.atan2(-x, y) / facets)
      const a = side * facets
      const z = (skin.getZ(j) + skin.getZ(j + 1) + skin.getZ(j + 2)) / 3
      const bin = bins[T.MathUtils.clamp(Math.floor(z / 6), 0, bins.length - 1)]
      for (let k = j; k < j + 3; k++) {
        const u = skin.getX(k),
          v = skin.getY(k)
        skin.setXYZW(
          k,
          u * Math.cos(a) + v * Math.sin(a),
          v * Math.cos(a) - u * Math.sin(a),
          skin.getZ(k),
          type * 8 + ((side + 8) % 8),
        )
        let index = k
        if (type === panel) {
          // Each axial sample has eight facets with two ends apiece.
          const key = Math.round(skin.getZ(k) * 1000) * 16 + 2 * skin.getW(k) + Number(skin.getX(k) > 0)
          index = seam.get(key) ?? k
          if (index === k) seam.set(key, k)
        }
        bin.indices.push(index)
        bin.box.expandByPoint(cursor.fromBufferAttribute(pos, index))
      }
    }
    offset += src.count
  }
  append(seats, stator)
  append(lips, collar)
  for (const mesh of meshes) {
    const type =
      mesh.material === bus
        ? panel
        : mesh.material === black
          ? iron
          : mesh.material === copper
            ? bronze
            : mesh.material === steel
              ? alloy
              : lens
    append(mesh.geometry, type)
    shell.remove(mesh)
    mesh.geometry.dispose()
  }
  const indices = new Uint32Array(count)
  let n = 0
  for (const bin of bins) {
    bin.start = n
    indices.set(bin.indices, n)
    n += bin.indices.length
  }
  geo.setAttribute('position', pos)
  geo.setAttribute('skin', skin)
  geo.setAttribute('section', axis)
  geo.setIndex(new T.BufferAttribute(indices, 1))
  geo.computeVertexNormals()
  const bounds = new T.Box3()
  function visible(frustum: T.Frustum) {
    let start = 0,
      stop = bins.length
    const hits = (i: number) =>
      frustum.intersectsBox(bounds.copy(bins[i].box).applyMatrix4(shell.matrixWorld))
    while (start < stop && !hits(start)) start++
    if (start === stop) return false
    while (stop > start + 1 && !hits(stop - 1)) stop--
    const begin = bins[start].start
    geo.setDrawRange(begin, (bins[stop]?.start ?? count) - begin)
    return true
  }
  return { geo, visible }
}

const vertex = `
  attribute vec4 skin;
  attribute vec2 section;
  varying vec3 sheet,eye,N,shadow;
  varying vec2 cell;
  flat varying float side,kind;
  uniform vec3 formation;
  void main(){
    side=mod(skin.w,8.);
    kind=floor(skin.w/8.);
    sheet=skin.xyz;
    cell=section;
    N=normal;
    vec4 world=modelMatrix*vec4(position,1.);
    eye=cameraPosition-world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
    vec4 target=projectionMatrix*modelViewMatrix*vec4(formation,1.);
    shadow=vec3(gl_Position.xy-target.xy*gl_Position.w/max(.01,target.w),gl_Position.w);
    shadow.x*=projectionMatrix[1][1]/projectionMatrix[0][0];
  }
`

const fragment = `
  varying vec3 sheet,eye,N,shadow;
  varying vec2 cell;
  flat varying float side,kind;
  uniform vec4 gates[6];
  uniform vec3 sockets[6];
  uniform float pitch,first,last,sleeve,time,burst,pilot;
  uniform bool low;
  uniform sampler2D brush;
  uniform vec3 tint,other;
  const vec3 mint=vec3(.033,1.,.79);
  const vec3 arc=vec3(1.,.126,.025);
  const vec3 brass=vec3(1.,.29,.046);
  const vec3 ice=vec3(.58,.78,1.);
  float band(float distance,float width,float aa){
    return 1.-smoothstep(width-aa,width+aa,abs(distance));
  }
  float pool(float delta,float radius){
    float u=delta/radius;
    return 1./(1.+u*u);
  }
  float hash(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  // Light from the active barrier is split by its actual cutout. The
  // opening is a half-plane on standard gates and a disc on the switches.
  void main(){
    float x=sheet.x;
    float u=abs(x);
    float r=sheet.y;
    float z=sheet.z;
    vec3 V=normalize(eye);
    vec3 normal=N*inversesqrt(max(dot(N,N),.00001));
    vec3 R=reflect(-V,normal);
    vec2 pixel=clamp(.53*fwidth(vec2(x,z)),.001,.3);
    float aa=pixel.x;
    float az=pixel.y;
    float fine=1.-smoothstep(.028,.12,max(aa,az));
    float face=abs(dot(V,normal));
    float odd=mod(side,2.);
    float index=floor(z/6.);
    float dz=mod(z,6.)-3.;
    float joint=3.-abs(dz);
    float seed=hash(vec2(index,side));
    vec3 enamel=mix(tint,other,odd);
    vec3 ambient=mix(ice,enamel,.14);
    float turn=side*.7853981634;
    float upper=.5+.5*cos(turn);
    float sky=.5+.5*R.y;
    float bounce=.44+.56*upper;
    float lamp=pool(R.x-.31,.14)+pool(R.y-.35,.09);
    float glare=pool(abs(R.x)-.68,.06);
    vec2 uv=vec2(x,z);
    float grain=low ? 0. : texture2D(brush,uv*vec2(.45,.017)).r-.5;
    float scuff=low ? 0. : texture2D(brush,uv*vec2(.008,.025)).r-.5;
    float skybox=lamp*.48+glare*.32+.26*sky;
    float fresnel=(1.-face)*(1.-face);
    float aperture=1.-smoothstep(0.,8.,abs(z));
    float exitLight=smoothstep(last+10.,last+24.,z);
    // Each bay is illuminated only by its nearest station. The field
    // stays hot for a short distance after 07 crosses the threshold.
    int id=int(clamp(floor((z-first)/pitch+.5),0.,(last-first)/pitch));
    vec4 gate=gates[id];
    vec3 packet=sockets[id];
    float ahead=gate.z-pilot;
    float plane=gate.z-z;
    float depth=abs(plane);
    float cutout=gate.w>0. ? gate.w-length(cell-gate.xy*${bank}) : dot(cell,gate.xy)-${edge};
    float safe=gate.w>0. ? 1.-smoothstep(gate.w+.63,gate.w+2.42,length(cell-gate.xy*${bank})) : smoothstep(-1.85,.61,cutout);
    float express=abs(packet.z-gate.z)<.1?1.:0.;
    float gold=express*(1.-smoothstep(1.48,3.54,length(cell-packet.xy)));
    float lampOn=smoothstep(-11.,-.3,ahead)*(1.-smoothstep(39.,53.,ahead));
    float energy=lampOn*(1.-smoothstep(8.,11.9,depth));
    float spill=pool(depth,3.8)*energy;
    float highlight=pool(depth,1.63)*energy;
    float edgeLight=pool(depth,.29)*energy;
    float port=max(gold,safe);
    vec3 beacon=mix(mint,vec3(1.,.46,.035),gold);
    vec3 castLight=mix(arc,beacon,port);
    float facing=dot(normal,normalize(vec3(-cell,-plane)));
    float hot=.19+.81*max(0.,facing);
    float power=burst*pool(z-pilot-(1.-burst)*28.+5.,3.7);
    float ship=pool(z-pilot,3.9);
    // Light strikes the leading edge and leaves a contact shadow behind
    // the rib. A softbox in every fourth bay grazes the opposite shoulder.
    float behind=smoothstep(.03,.24,dz*sign(plane));
    float shelter=mix(.13,1.,smoothstep(.31,1.14+.66*behind,joint));
    float row=mod(floor(z/6.+.5),4.);
    float key=pool(mod(z+12.+side*6.,24.)-12.,2.74);
    vec3 light=castLight*spill*hot*.38;
    light+=ambient*(.023+.043*skybox)*bounce;
    light+=ice*(.054*ship+.22*power+.17*key);
    light+=vec3(1.,.58,.36)*(.42*aperture+.57*exitLight);
    // The halo of the gold socket is confined to its own corner.
    float goldDistance=length(cell-packet.xy);
    light+=brass*(1.-express)*pool(z-packet.z,2.4)*pool(goldDistance,2.35)*.59*
           smoothstep(-3.,1.,packet.z-pilot)*(1.-smoothstep(25.,40.,packet.z-pilot));
    // The city skylight enters through Volta's open rails. Elsewhere,
    // reflected light comes from the ceiling diffusers and recessed grilles.
    float fill=(1.-spill)*(1.-aperture)*(1.-exitLight);
    vec3 skylight=mix(vec3(.98,.76,.55),ice,smoothstep(-.93,.15,R.x));
    float window=pool(R.y-.37,.32)*(.38+.62*sky);
    light+=skylight*(.034+.14*window+.04*skybox);
    if(sleeve==0.)light+=vec3(.023,.099,.094)*fill*bounce;
    if(sleeve==1.)light+=tint*fill*(.02+.09*pool(x,.81)*(1.-odd));
    if(sleeve==2.)light+=ice*fill*(.046+.08*key);
    float shade=length(shadow.xy/max(.01,shadow.z)*vec2(.79,1.2));
    // The front of each bay catches the next work light. Keep alternate
    // banks in shadow and let the guide stand clear of the far wall.
    float contrast=.38+.62*smoothstep(.12,.56,shade);
    float ceiling=clamp(.5+.082*cell.y,0.,1.);
    float keyway=pool(mod(z+12.,24.)-12.,4.5);
    float indirect=.42+.24*ceiling+.27*keyway+.13*window;
    float beyond=smoothstep(0.,7.,-plane)*lampOn*smoothstep(0.,6.,ahead);
    contrast*=mix(indirect,1.,max(aperture,exitLight))*(1.-.58*beyond);
    vec3 color=vec3(0.);
    if(kind<.5){
      // Embossed, bead-blasted panels with polished returns. Deep gasket
      // behind the lip and a dark pocket beneath each transverse rib.
      float roll=pool(u-1.87,.079);
      float chamfer=min(min(1.91-u,joint-.51),.707*(joint-u+1.10));
      float plate=smoothstep(-aa,aa,chamfer);
      float gasket=band(chamfer+.032,.044,aa);
      float bevel=band(chamfer-.067,.062,aa);
      float edge=band(u-2.25,.071,aa);
      float seam=band(u-2.05,.021,aa);
      float polish=.59+.51*seed+.49*grain+.15*scuff;
      float satin=.034+.024*odd+.094*seed;
      float reflection=pool(x-1.32*R.y-.12*dz,.56+.52*seed)+.72*pool(u-1.39,.24);
      vec3 base=vec3(.001,.0035,.009)+ambient*(.004+.005*odd);
      base+=light*(satin+.058*reflection)*polish;
      base+=ice*(.005+.019*skybox)*fresnel*polish;
      // Look down the polished sheet at the reflection of the far field.
      // Soften the shape as the reflected ray crosses rougher panels.
      float blur=.54+.55*seed;
      float travel=plane/max(.07,-R.z);
      vec2 hit=cell+R.xy*travel;
      float extent=length(hit);
      float rim=gate.w>0. ? gate.w-length(hit-gate.xy*${bank}) : dot(hit,gate.xy)-${edge};
      float field=1.-smoothstep(-blur,blur,rim);
      float echo=pool(extent-5.,1.2+blur);
      float falloff=smoothstep(0.,.76,plane)*(1.-smoothstep(5.,9.,extent))*energy;
      float haze=pool(plane+.74*R.z,.87)*(.22+.57*reflection);
      base+=castLight*(.04*highlight+.07*haze*energy);
      float boltLight=.35+.16*cos(4.4*dot(hit,gate.xy)+grain*2.);
      vec3 mirror=mix(arc*field*boltLight+mint*(1.-field)*.31,brass*.72,express*pool(length(hit-packet.xy),1.69));
      base+=mirror*(.16+.15*echo)*falloff*polish;
      base+=ice*key*(.14+.18*fresnel)*pool(u-1.14+.34*R.z,.17+.18*seed)*polish;
      base+=light*roll*.14;
      base+=brass*.008*seed;
      // Powder-coated fairings on the diagonal fins. Their interrupted
      // orange stripes echo the racing stripes on 07 and the deck latches.
      float fairing=sleeve==2. ? odd : sleeve==0. && side==4. ? 1. : 0.;
      float rimShadow=smoothstep(.02,.23,chamfer);
      vec3 porcelain=vec3(.83,.87,.94)*(.115+.16*upper+.064*seed+.23*window);
      porcelain+=light*.53+vec3(.05*scuff+.043*grain);
      porcelain*=.74+.26*smoothstep(.48,1.6,joint);
      porcelain+=skylight*(.11*pool(x+1.1*R.y,.25)+.28*glare);
      float paint=band(u-1.67,.11,aa)+band(u-1.47,.025,aa);
      porcelain=mix(porcelain,vec3(.89,.19,.028)*(.59+.41*sky)+.19*light,paint);
      base=mix(base,porcelain*(.54+.46*rimShadow),fairing);
      color=mix(base*.27,base,plate);
      color*=1.-.9*max(seam,gasket);
      float luster=pool(R.y-.19+.32*sign(x),.18)+pool(R.x+.28,.097);
      color+=(light+.13*ice)*(.55*edge+.41*bevel)*(.18+.64*luster+.34*skybox);
      color*=shelter;
      // Exposed bright metal on worn edges, plus the narrow shadow
      // beneath the lip. The grain is mipmapped to keep it still at speed.
      float scratch=smoothstep(.23,.48,grain+scuff*.41)*fine;
      float worn=band(chamfer-.029,.009+scratch*.04,aa);
      color+=worn*(.27+scratch)*(.17*ice+light)*(.22+luster);
      color+=band(u-2.27,.039,aa)*(.15*ice+light)*(.12+.46*luster);
      // Chamfered screw seats below each corner, with a transverse slot.
      vec2 bolt=vec2(u-1.52,abs(dz)-2.01);
      float hole=length(bolt);
      color*=1.-.92*band(hole,.127,aa)*fine;
      color+=fine*(light+.11*ice)*band(hole,.086,aa)*(.79-.76*band(bolt.x+.43*bolt.y,.021,aa));

      // Service wells: different cooling hardware on the four links.
      float well=min(min(1.09-u,joint-1.19),.707*(joint-u-.44));
      float cover=smoothstep(-aa,aa,well);
      float depthRim=band(well-.024,.058,aa);
      float slot=band(well+.134,.04,aa);
      // Cluster hardware into banks. Occasional smooth armour lets the
      // reflected field stretch across a whole bay without a break.
      float bay=step(.48,fract(side*.5+index*.5+.17))*step(.19,seed);
      if(sleeve==1.)bay=1.-odd;
      if(sleeve==2.)bay=(1.-odd)*step(.5,mod(index+side*.5,3.));
      // Project through the glass into a pocket behind the mounting lip.
      vec3 tangent=vec3(-normal.y,normal.x,0.)/max(length(normal.xy),.01);
      vec2 pocket=vec2(x,dz)+vec2(-dot(V,tangent),V.z)*.235/max(face,.17);
      float inner=min(1.09-abs(pocket.x),1.81-abs(pocket.y));
      float ao=smoothstep(-.19,.44,inner)*smoothstep(.02,.23,well);
      vec3 inset=vec3(.002,.005,.012)+light*.038;
      float flow=z-time*7.+side*5.;
      float pulse=pool(mod(flow,16.)-8.,1.4);
      float bright=.29+.35*pulse+.29*seed;
      if(sleeve<.5){
        // Deep, staggered punch plate over a warm copper inductor.
        vec2 q=vec2(x,dz)*7.5;
        q.x+=.5*mod(floor(q.y),2.);
        float d=length(fract(q)-.5);
        float holes=mix(.37,band(d,.348,max(aa,az)*6.8),fine);
        float filament=.14+.74*pool(pocket.x,.59);
        float winding=fract(3.2*pocket.y-.27*pocket.x);
        filament*=.34+.87*pool(winding-.55,.16);
        inset+=brass*holes*filament*bright*ao*(.43+.75*seed);
        inset+=(light+.049*ice)*(.22-.21*holes);
      }else if(sleeve<1.5){
        // Dyed coolant behind slanted radiator fins, flowing back toward the port.
        float grate=fract((dz-.38*x)*2.7);
        float gap=band(grate-.42,.134,az*2.7);
        float eddy=.5+.5*cos(z*2.9+time*8.+sin(7.*pocket.x+time*3.));
        vec3 water=mix(vec3(.006,.08,.54),tint,eddy);
        inset+=water*(.08+gap*(.77+.86*eddy))*(.13+.84*pool(pocket.x,.73))*ao*(.58+seed);
        inset+=(light+.08*ice)*.31*smoothstep(.55,1.,grate);
      }else if(sleeve<2.5){
        // Two copper coolant pipes behind a smoked cover, held by
        // cross braces. The highlights follow the cylinders in the turn.
        float tube=abs(pocket.x)-.41;
        float pipe=band(tube,.195,aa);
        float clampBar=band(abs(pocket.y)-1.02,.095,az);
        vec3 tubeMetal=vec3(.53,.164,.045)*(.09+.59*pool(tube+.075,.081));
        tubeMetal+=vec3(.94,.64,.37)*pool(tube+.088,.021)*(.27+.73*skybox);
        inset+=ao*pipe*tubeMetal;
        inset=mix(inset,(light+.22*ice)*(.45+.55*pipe),clampBar*ao);
        inset+=ice*.037*pool(pocket.x+.38*R.y,.36);
      }else{
        vec2 tiles=pocket*vec2(5.,6.);
        vec2 q=abs(fract(tiles)-.5);
        float tile=band(max(q.x,q.y),.37,aa*4.);
        float data=hash(floor(tiles)+side*51.+index*3.);
        inset+=tile*(light*.28+enamel*(.048+.34*smoothstep(.88,.96,data)*bright));
      }
      inset*=.42+.58*ao;
      inset+=base*.14;
      color=mix(color,inset,cover*bay);
      color+=bay*depthRim*(light+.15*ambient)*(.12+.45*skybox+.32*luster);
      color+=bay*band(well-.075,.017,aa)*(.18*ice+light)*(.2+luster);
      color*=1.-.79*slot*bay;
      // Baffled work lamps. Sparse, white sources give the polished
      // edging something to reflect in the long dark stretches.
      float fixture=step(.69,seed)*bay*(1.-spill);
      float lens=band(x,.68,aa)*band(dz-1.49,.082,az);
      color+=fixture*vec3(.69,.85,1.)*(lens*1.36+.19*pool(dz-1.49,.35)*pool(x,1.04));
      // Interrupted trunk lighting. At a live gate the line on the
      // safe side comes up in cyan and leads into the open section.
      float rail=band(u-1.32,.065,aa);
      float socket=band(u-1.32,.142,aa);
      float marker=band(abs(dz)-.96,.79,az)*(1.-fairing);
      float on=marker*rail;
      float guide=port*lampOn*(1.-smoothstep(3.,13.,plane))*smoothstep(-2.,.7,plane);
      float ripple=pool(mod(plane+time*10.,7.)-3.5,1.66);
      color*=1.-.83*socket*marker;
      color+=enamel*(on+.114*pool(u-1.32,.19)*marker)*(.045+.18*pulse+.26*power);
      color+=beacon*(.28+.5*ripple)*guide*(on+.23*pool(u-1.32,.24)*marker);
      color+=castLight*edgeLight*.18;
    }else if(kind>5.5){
      // The leading bevel of a switch. Leave the incandescent core for
      // the actual port. Its coloured reflection rolls around the seat.
      float radius=length(cell);
      float angle=atan(cell.y,cell.x);
      float tooth=fract(angle*5.09295818);
      float shineBand=pool(sin(angle*3.+.24),.146);
      float lug=length(vec2((tooth-.5)*1.31,radius-7.11));
      float ring=band(radius-6.697,.036,aa);
      float lip=pool(radius-6.49,.054);
      float grooves=band(radius-6.90,.033,aa);
      float shine=pool(R.y-.37,.12)+pool(R.x+.67,.08);
      vec3 metal=vec3(.34,.44,.61);
      color=metal*(ice*.078+light*.39)+ice*(.007+.09*shine);
      color*=.81+.42*grain+.36*scuff;
      color+=(ice*.14+light*.48)*shineBand;
      color*=1.-.67*band(radius-6.826,.056,aa);
      color+=(ice*.28+light*.71)*pool(radius-6.97,.024)*(.23+.81*shine);
      color*=1.-.79*band(lug,.129,aa);
      color+=band(lug,.073,aa)*(ice*.23+light*.23)*(1.-.84*band(tooth-.5,.015,aa));
      color*=1.-.68*band(tooth-.066,.019,aa)*smoothstep(6.94,7.01,radius);
      color+=(ice*.24+castLight*.27*energy)*lip*(.37+shine);
      color*=1.-.86*grooves;
      color+=ring*(light*.24+castLight*energy*(.31+.67*port));
    }else if(kind>4.5){
      // A formed steel lip with a glowing bar sunk into the central slot.
      float copper=step(.5,1.-row);
      vec3 metal=mix(vec3(.48,.62,.75),vec3(.94,.48,.235),copper);
      float glint=pool(R.y-.53,.083)+pool(R.x+.42,.061)+.34*pool(R.z+.64,.051);
      float latch=band(u-1.64,.35,aa);
      float screw=length(vec2(u-1.64,joint-.224));
      float groove=band(joint-.31,.021,az);
      float fold=pool(joint-.14,.031)+.4*pool(joint-.384,.017);
      float rub=.82+.48*grain+.29*scuff;
      color=metal*(light*(.32+.67*hot)+ice*(.026+.074*skybox))*rub;
      color+=(ice*.24+light*.61)*glint*(.38+.96*fold)*rub;
      color+=(metal*.067+.61*light)*fold;
      color*=.62+.38*max(copper,max(spill,key));
      color*=1.-.79*max(groove,band(screw,.069,aa));
      color+=ice*.34*band(screw,.043,aa);
      color*=1.-.39*latch;
      float pane=band(joint,.089,az);
      float clip=band(u,.97,aa);
      color*=1.-.92*pane;
      // Lamps sit inside the steel ribs, with opaque end caps. Only
      // the lamps on the correct side activate as the gate approaches.
      float live=step(.5,port)*spill;
      float strip=clip*step(.5,mod(row+side,2.));
      vec3 led=mix(vec3(1.,.93,.81),ice,odd);
      led=mix(led,beacon,live);
      color+=pane*(ambient*.025+led*(2.28*strip+1.41*live+.37*aperture));
      color+=led*pool(joint,.17)*(.13*strip+.12*live);
    }else{
      // Machined transverse frames. Keep the external conductors bright
      // on flyovers. Inside, broad highlights roll over the metal faces.
      float depthFace=abs(normal.z);
      float flank=1.-smoothstep(.025,.083,abs(u-2.06));
      float recess=band(u-1.94,.09,aa);
      float flange=pool(joint-.248,.041)+pool(r-5.77,.046);
      float glint=pool(u-1.17-.52*R.x,.27)+pool(x+.28-.87*R.y,.34);
      vec3 metal=(kind==2. ? vec3(.83,.37,.155) : kind==3. ? vec3(.49,.6,.78) : vec3(.29,.386,.53));
      color=metal*(vec3(.036,.054,.096)*(.4+.71*skybox)+light*(.67+.34*glint));
      color+=(ice*.066+light*.37)*(.33+.84*flange)*(.29+.52*glint+.42*fresnel);
      color+=castLight*highlight*(.14+.2*glint);
      color*=1.-.71*recess;
      color+=flank*(.12*ice+.36*light);
      color*=.63+.37*depthFace;
      // The inlet's sunlit face has its own double seal. The outer
      // flange carries inset running lights under a bronze retaining strip.
      if(kind==2. && z<0. && depthFace>.8){
        float outer=step(6.3,r);
        float offset=r-mix(5.95,6.74,outer);
        float width=mix(.225,.315,outer);
        float bevel=pool(abs(offset)-width+.029,.023);
        float valley=band(abs(offset)-width+.087,.034,aa);
        float seam=band(u-2.37,.024,aa);
        float socket=length(vec2(u-2.08,offset));
        float sun=pool(x+.31*side-1.6,.38)+.58*pool(u-1.03,.21);
        float vent=band(u,.97,aa);
        float core=band(offset,.058,aa);
        vec3 gold=vec3(.69,.31,.16);
        color=gold*(.27+.25*upper+.23*sun+.19*outer);
        color+=vec3(.96,.75,.49)*bevel*(.23+.72*sun);
        color*=.85+.36*grain+.24*scuff;
        color*=1.-.81*max(valley,seam);
        color*=1.-.94*max(band(socket,.118,aa),band(offset,.118,aa)*vent*outer);
        color+=(ice*.18+.23)*band(socket,.071,aa)*(1.-.91*band(offset+.4*(u-2.08),.018,aa));
        color+=mix(ice,enamel,.45)*outer*vent*(.21*pool(offset,.23)+core*1.35);
        color*=1.-.49*outer*band(u-1.53,.28,aa)*band(fract((u+.42*offset)*7.)-.5,.23,aa*6.);
      }
      if(kind==4.){
        float outside=smoothstep(6.31,6.52,r);
        float clampLight=band(u-1.55,.38,aa);
        float lens=band(u,.97,aa);
        float lit=.029+.078*clampLight+.079*lens*mod(floor(z/6.+.5),2.);
        color=ambient*(lit+.02*skybox)+light*.32;
        color+=beacon*port*spill*(.54+.7*clampLight)+arc*(1.-port)*spill*.29;
        color+=enamel*(1.15*outside+.6*aperture);
        color+=ice*.13*power;
        if(sleeve==1. && joint>.7 && r<6.){
          float border=pool(u-.61,.019);
          color=brass*(.063+.17*skybox)+light*.26+border*(.31*light+.069*ice);
          color*=.78+.59*grain+.31*scuff;
        }
      }
    }
    // Anisotropic glints from the work lamps break up broad flat areas
    // without tinting the whole casing or obscuring the next shutter.
    float catchLight=pool(R.x-.42*sign(cell.x),.065)+pool(R.y-.31,.072);
    color+=skylight*catchLight*keyway*(.028+.14*face)*(.66+.67*grain)*shelter;
    color*=contrast;
    float mist=smoothstep(19.,76.,length(eye));
    color=mix(color,vec3(.041,.072,.108),mist*.86);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }
`

// Use the same paint and running lights on entry, in flight and in
// exterior shots. Local emissive surfaces provide the course accents.
export function conduitMaterial(tube: Tunnel, level: Level) {
  const [sleeve, tint, other] =
    level === 'maxwell'
      ? [1, 0x25c5ff, 0x998fff]
      : level === 'turing'
        ? [2, ice, 0xe2f3ff]
        : level === 'blackwell'
          ? [3, 0x4cafff, 0x9dcfff]
          : [0, mint, 0x6ad3d8]
  const { entry, walls } = tube
  const gates: T.Vector4[] = [],
    sockets: T.Vector3[] = []
  for (let i = 0; i < 6; i++) {
    const wall = walls[Math.min(i, walls.length - 1)]
    const { x, y } = openings[wall.opening]
    gates.push(new T.Vector4(x, y, wall.z - entry.z, wall.portRadius))
    sockets.push(new T.Vector3(wall.packet.x, wall.packet.y, wall.packet.z - entry.z))
  }
  return new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      burst: { value: 0 },
      pilot: { value: 0 },
      formation: { value: new T.Vector3() },
      tint: { value: new T.Color(tint) },
      other: { value: new T.Color(other) },
      low: { value: false },
      brush: { value: grain },
      gates: { value: gates },
      sockets: { value: sockets },
      first: { value: walls[0].z - entry.z },
      last: { value: walls.at(-1)!.z - entry.z },
      pitch: { value: walls[1].z - walls[0].z },
      sleeve: { value: sleeve },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
  })
}

export function lightConduit(shell: T.Group, tube: Tunnel, level: Level, low: { value: boolean }) {
  const bus = shell.children.find(
    (part): part is T.Mesh<T.BufferGeometry, T.ShaderMaterial> =>
      part instanceof T.Mesh && part.material instanceof T.ShaderMaterial,
  )
  if (!bus) return
  const material = bus.material
  material.uniforms.low = low
  const { geo, visible } = casing(shell, tube, level, material)
  const mesh = new T.Mesh(geo, material)
  mesh.intersectsFrustum = visible
  shell.add(mesh)
}
