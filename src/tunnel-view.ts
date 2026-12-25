import * as T from 'three'
import { add, batch, black, box, bright, copper, halo, hoop, steel, tau } from './geometry.ts'
import {
  passage,
  bank,
  center,
  edge,
  openings,
  packetRadius,
  radius,
  type Gate,
  type Tunnel,
} from './tunnel.ts'
import type { Game } from './sim.ts'

const guide = bright(0x71ffbf, 1.6)
const electrode = bright(0xff65d5, 2)
const amber = bright(0xff9612, 1.8)
const hot = bright(0xffeb9b, 1.85)

// Four parallel traces per facet. Light travels both ways along the link,
// with a faster wave racing down the outgoing bus on a successful copy.
function dataBus(forge: boolean, spiral: boolean, fabric: boolean) {
  return new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      burst: { value: 0 },
      pilot: { value: 0 },
      formation: { value: new T.Vector3() },
      tint: { value: new T.Color(fabric ? 0x11dfff : forge ? 0xff4c27 : spiral ? 0xa535ff : 0x00ebb8) },
      other: { value: new T.Color(fabric ? 0xff54ae : forge ? 0xff842e : spiral ? 0x1e82ff : 0x0094ff) },
    },
    vertexShader: `
      attribute vec3 lane;
      varying vec3 v;
      uniform vec3 formation;
      varying vec3 offset;
      void main(){
        v=lane;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        // Keep a dark patch behind 07 even when the camera rolls or
        // a hairpin places the opposite wall directly behind the warp.
        vec4 ship=projectionMatrix*modelViewMatrix*vec4(formation,1.);
        offset=vec3(gl_Position.xy-ship.xy*gl_Position.w/max(.01,ship.w),gl_Position.w);
        offset.x*=projectionMatrix[1][1]/projectionMatrix[0][0];
      }`,
    fragmentShader: `
      varying vec3 v;
      varying vec3 offset;
      uniform vec3 tint,other;
      uniform float time,burst,pilot;
      void main(){
        float x=v.x;
        float z=v.z;
        float side=floor(v.y+.5);
        float odd=mod(side,2.);
        float line=floor(x+2.);
        float seed=side*5.7+line*12.3;
        float phase=z+time*(13.+sin(seed)*5.)*sign(x)+seed;
        float tracer=1.-smoothstep(.1,6.+5.*burst,mod(phase,17.));
        float distanceToWave=z-pilot-(1.-burst)*42.+7.;
        float wave=1.-smoothstep(.2,5.8,abs(distanceToWave));
        vec3 hue=mix(tint,other,odd);
        float flux=burst*(.43+wave*1.8);
        hue=mix(hue,vec3(.68,.76,1.),min(.42,flux*.26));
        float track=abs(fract(x)-.5);
        float mask=1.-smoothstep(.038,.07+fwidth(x),track);
        float glow=exp(-track*6.);
        float under=1.-smoothstep(.2,2.1,abs(x));
        vec3 base=vec3(.006,.011,.036)+hue*(.009+.025*under);
        float blade=abs(abs(x)-1.96);
        base+=hue*(.6*exp(-blade*40.)+.11*exp(-blade*6.));
        float pulse=(.07+tracer*tracer*(1.15+flux))*smoothstep(-2.,-1.6,x)*(1.-smoothstep(1.6,2.,x));
        base+=hue*(mask+.13*glow)*pulse;
        base+=hue*(.25*wave+.15*under)*flux;
        ${
          fabric
            ? `
          float strand = 1.24*sin(z*.29 + side*1.57);
          vec2 fiber = abs(vec2(x-strand,x+strand));
          vec2 light = exp(-fiber*22.) + .18*exp(-fiber*4.);
          base += (light.x*tint + light.y*other)*(.62+flux+.34*cos(z-time*12.));
        `
            : forge
              ? `
          float tooth=mod(z-abs(x)*.92,3.);
          float band=(1.-smoothstep(.25,.36,abs(tooth-.65)))*under;
          base+=hue*band*(.11+odd*.54+flux);
        `
              : spiral
                ? `
          float twist=cos(x*3.14+z*.58+side*2.35+time*3.);
          base+=mix(tint,other,.5+.5*twist)*(.024+.36*pow(abs(twist),32.))*under;
        `
                : `
          float winding=mod(z+.57*x+side*2.25-time*4.,18.);
          float coil=exp(-abs(winding-6.)*2.);
          base+=hue*coil*(.26+under*.37);
        `
        }
        float rim=1.-smoothstep(.08,.38,abs(distanceToWave));
        base+=burst*(rim*.84+.13*wave)*vec3(.5,.8,1.);
        float shadow=length((offset.xy/offset.z)*vec2(.72,1.3));
        base*=.14+.86*smoothstep(.15,.55,shadow);
        gl_FragColor=vec4(base,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// A bundle of four words in a rotating socket. Once aligned, let the
// packet close up before its hot core can obscure the pilot's silhouette.
function packetArt(root: T.Group, tube: Tunnel) {
  const socket = add(root, new T.Group())
  const ring = bright(0xff9f14, 1.5)
  hoop(socket, black, 1.45, 0.2, 0, false)
  hoop(socket, ring, 1.45, 0.092, 0, false).position.z = 0.153
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4
    box(socket, hot, 0.3, 0.59, 0.34, Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0.12).rotation.z = a
  }
  batch(socket)
  const data = add(socket, new T.Group())
  box(data, copper, 1.38, 1.38, 0.45, 0, 0, 0, 0.22)
  box(data, amber, 1.24, 1.24, 0.49, 0, 0, 0, 0.16)
  for (const x of [-0.26, 0.26])
    for (const y of [-0.26, 0.26]) box(data, hot, 0.4, 0.4, 0.16, x, y, 0.25, 0.07)
  batch(data)
  const light = halo(socket, 0xff8f09, 6, 0.8, 0, 0, 0.3)
  const rim = hoop(root, bright(0xffc241, 1.6), 1, 0.021, 0, false)
  // The tracking reticle extends past a chamfered corner. Draw it over
  // the ribs, then let the pilot occlude it as it collapses on pickup.
  rim.material.transparent = true
  rim.material.depthWrite = false
  rim.renderOrder = 1
  const { entry } = tube
  return (g: Game, t: number) => {
    const run = g.tunnel
    const wall = run && tube.walls[run.next]
    socket.visible = rim.visible = false
    if (!wall || !run) return
    const { x, y, z } = wall.packet
    const ahead = z - g.p.z
    const px = g.p.x - entry.x,
      py = g.p.y + 0.8 - root.position.y
    // The thin outer ring stays beyond the wingtips until contact, then
    // closes around the collected packet as 07 turns to face the gate.
    if (run.loaded && t && ahead > -4) {
      rim.visible = true
      rim.material.depthTest = true
      rim.material.opacity = 1
      rim.scale.setScalar(2.42 * (1 - T.MathUtils.smoothstep(-ahead, 0, 4)))
      rim.position.set(px, py, entry.z - g.p.z - 0.24)
      return
    }
    if (run.packet !== run.next) return
    socket.visible = true
    const axis = center(tube, z)
    const here = center(tube, g.p.z)
    const offset = Math.hypot(g.p.x - here.x - x, g.p.y + 0.8 - here.y - y)
    const lock = 1 - T.MathUtils.smoothstep(offset, packetRadius * 0.6, packetRadius)
    const focus = lock * (1 - T.MathUtils.smoothstep(ahead, 1.5, 9.5))
    socket.position.set(axis.x - entry.x + x, axis.y - root.position.y + y, entry.z - z)
    socket.rotation.z = t * 1.8
    data.rotation.z = tau / 8 - socket.rotation.z + 0.11 * Math.sin(t * 7)
    data.scale.setScalar(Math.max(0.01, 1 - focus))
    ring.color.setHex(0xffa014).multiplyScalar(1.62 - 1.33 * focus)
    light.material.opacity = 0.56 * (1 - focus)
    rim.visible = focus > 0
    rim.material.depthTest = false
    rim.material.opacity = T.MathUtils.smoothstep(focus, 0.12, 0.78)
    rim.position.copy(socket.position)
    rim.scale.setScalar(1.45 + 0.97 * focus)
  }
}

// End the line at the current target. Drawing the following packet over
// a live barrier can make a charged panel look like a safe opening.
function flightLine(root: T.Group, tube: Tunnel) {
  const steps = 48
  const wake = 12
  const path = Array.from({ length: steps + wake + 1 }, () => new T.Vector3())
  const geometry = new T.PlaneGeometry(1, 1, 1, steps + wake)
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    const n = Math.floor(i / 2) - wake
    uv.setY(i, n / (n < 0 ? wake : steps))
  }
  let last = -1,
    thrust = 0
  const local = new T.Vector2()
  const previous = new T.Vector3()
  const positions = geometry.getAttribute('position')
  const tangents = new T.BufferAttribute(new Float32Array(positions.count * 3), 3)
  geometry.setAttribute('tangent3', tangents)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { time: { value: 0 }, goldTarget: { value: 0 }, power: { value: 0 } },
    vertexShader: `
      attribute vec3 tangent3;
      varying vec2 coord;
      uniform float power;
      void main(){
        coord=vec2(uv.x*2.-1.,uv.y);
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 tangent=mat3(modelViewMatrix)*tangent3;
        vec2 side=cross(tangent,p.xyz).xy;
        float width=coord.y<0.?(.34+1.12*power)*(1.+coord.y):mix(.5+.25*power,.38,coord.y);
        p.xy+=side/max(length(side),.0001)*width*coord.x;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform float time,goldTarget,power;
      void main(){
        float x=abs(coord.x), u=coord.y;
        float pulse=pow(.5+.5*cos(u*13.-time*14.),6.);
        float core=1.-smoothstep(.11,.22+fwidth(x),x);
        float glow=exp(-4.2*x)*(1.-x);
        vec3 gold=vec3(1.,.34,.008);
        vec3 hue=mix(vec3(.085,1.,.61),gold,goldTarget);
        vec3 color=hue*1.3+vec3(1.,.86,.52)*core*(.39+.44*pulse);
        float fade=smoothstep(0.,.12,u)*(1.-smoothstep(.91,1.,u));
        float strength=.88+.12*power;
        if(u<0.){
          color=gold*1.7+vec3(.76,.71,.55)*core;
          strength=power;
          fade=smoothstep(-1.,-.59,u)*(1.-smoothstep(-.18,0.,u));
        }
        gl_FragColor=vec4(color,fade*strength*min(1.,core+glow*.85)*(.77+.23*pulse));
        #include <colorspace_fragment>
      }`,
  })
  material.forceSinglePass = true
  const line = add(root, new T.Mesh(geometry, material))
  line.frustumCulled = false
  line.renderOrder = 1
  const span = new T.Vector3()
  const { entry } = tube
  return (g: Game, t: number) => {
    const run = g.tunnel
    const wall = run && tube.walls[run.next]
    line.visible = false
    if (!run || !wall || !t) {
      last = -1
      return
    }
    const origin = center(tube, g.p.z)
    const dx = g.p.x - origin.x,
      dy = g.p.y + 0.8 - origin.y
    const routing = wall.express && dx * wall.packet.x > 1 && dy * wall.packet.y > 1
    const packet = routing || run.packet === run.next ? wall.packet : undefined
    const dir = openings[wall.opening]
    const length = (packet?.z ?? wall.z) - g.p.z
    if (length < 0.35) return
    line.visible = true
    const uniforms = material.uniforms
    uniforms.time.value = t
    uniforms.goldTarget.value = packet ? 1 : 0
    const dt = t - last
    const reset = last < 0 || dt < 0 || dt > 0.15
    const speed = reset || !dt ? 0 : Math.hypot(dx - local.x, dy - local.y) / dt
    local.set(dx, dy)
    const power = Math.max(run.boost, Math.min(1, speed / 22))
    thrust = reset ? 0 : thrust + (power - thrust) * (1 - Math.exp(-dt * (power > thrust ? 23 : 9)))
    uniforms.power.value = thrust
    previous.copy(path[wake])
    const vx = (packet?.x ?? dir.x * bank) - dx,
      vy = (packet?.y ?? dir.y * bank) - dy
    const lead = T.MathUtils.clamp((Math.abs(vx) - Math.abs(vy)) / bank, -1, 1)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const z = g.p.z + length * u
      const axis = center(tube, z)
      // Lead with the shorter axis for a rounded corner.
      const x = dx + vx * T.MathUtils.smoothstep(u, 0, 1 + 0.52 * Math.min(0, lead))
      const y = dy + vy * T.MathUtils.smoothstep(u, 0, 1 - 0.52 * Math.max(0, lead))
      path[i + wake].set(axis.x - entry.x + x, axis.y - root.position.y + y, entry.z - z)
    }
    // Age the exhaust in seconds so the taper follows the actual bank.
    for (let i = 0; i < wake; i++) {
      const n = i + dt * 56
      const k = Math.floor(n)
      if (reset) path[i].copy(path[wake])
      else if (n >= wake) path[i].lerpVectors(previous, path[wake], (n - wake) / (dt * 56))
      else path[i].copy(path[k]).lerp(k + 1 === wake ? previous : path[k + 1], n - k)
    }
    last = t
    for (let i = 0; i <= steps + wake; i++) {
      span.subVectors(path[Math.min(steps + wake, i + 1)], path[Math.max(0, i - 1)])
      const p = path[i]
      for (let j = 2 * i; j <= 2 * i + 1; j++) {
        positions.setXYZ(j, p.x, p.y, p.z)
        tangents.setXYZ(j, span.x, span.y, span.z)
      }
    }
    positions.needsUpdate = tangents.needsUpdate = true
  }
}

// Stream packets in conduit coordinates, so even the steepest corkscrew
// never sends the guide through the roof. An armed copy streams to green.
function stream(root: T.Group, tube: Tunnel) {
  const trail = add(root, new T.InstancedMesh(new T.OctahedronGeometry(), bright(0xffbc32, 1.7), 32))
  const m = new T.Matrix4(),
    s = new T.Vector3(),
    tint = new T.Color()
  trail.frustumCulled = false
  const { entry } = tube
  return (g: Game, t: number) => {
    const run = g.tunnel
    const wall = run && tube.walls[run.next]
    trail.visible = !!run && !!wall && (run.loaded || run.packet === run.next)
    if (!trail.visible || !run || !wall) return
    const dir = openings[wall.opening]
    const target = run.loaded ? { x: dir.x * bank, y: dir.y * bank, z: wall.z } : wall.packet
    const origin = center(tube, g.p.z)
    const dx = g.p.x - origin.x,
      dy = g.p.y + 0.8 - origin.y
    const length = target.z - g.p.z
    const count = Math.min(32, Math.max(0, Math.floor(length * 1.6)))
    trail.count = count
    trail.material.color.setHex(run.armed ? 0x7affda : 0xffb219).multiplyScalar(1.7)
    for (let i = 0; i < count; i++) {
      const u = (i + ((t * 9) % 1)) / count
      const eased = u * u * (3 - 2 * u)
      const z = g.p.z + length * u
      const axis = center(tube, z)
      const theta = u * tau * 1.2 - t * 4
      const coil = (i % 2 ? -1 : 1) * Math.sin(Math.PI * u) * 0.43
      const x = axis.x - entry.x + dx + (target.x - dx) * eased + Math.cos(theta) * coil
      const y = axis.y - entry.y - radius + dy + (target.y - dy) * eased + Math.sin(theta) * coil
      const size = 0.11 + 0.04 * Math.sin(i * 1.7)
      m.makeRotationZ(theta)
        .scale(s.set(size, size, 0.27))
        .setPosition(x, y, entry.z - z)
      trail.setMatrixAt(i, m)
      trail.setColorAt(i, tint.setScalar(i % 4 ? 1 : 2.4))
    }
    trail.instanceMatrix.needsUpdate = true
    if (trail.instanceColor) trail.instanceColor.needsUpdate = true
  }
}

// Gold lanes peel off the warp and stretch into the slipstream as the
// copy completes. The burst follows the pilot through bends.
function transferArt(root: T.Group, tube: Tunnel) {
  const sparks = add(root, new T.InstancedMesh(new T.OctahedronGeometry(), bright(0xffffff, 1.8), 64))
  sparks.frustumCulled = false
  const m = new T.Matrix4(),
    angle = new T.Matrix4(),
    scale = new T.Vector3(),
    tint = new T.Color()
  for (let i = 0; i < sparks.count; i++)
    sparks.setColorAt(i, tint.setHex(i % 4 === 0 ? 0xfff3ae : i % 2 ? 0xff9a0b : 0x55ffe9))
  const light = halo(root, 0xff950d, 5, 0.45)
  return (g: Game, t: number) => {
    const run = g.tunnel
    const level = t ? (run?.boost ?? 0) : 0
    light.visible = !!run && (run.loaded || level > 0)
    if (light.visible) {
      light.position.set(
        g.p.x - tube.entry.x,
        g.p.y + 0.8 - tube.entry.y - radius,
        tube.entry.z - g.p.z - 0.6,
      )
      light.material.color.setHex(run!.armed ? 0x24ffbb : 0xff950d)
      light.scale.setScalar(3 + 2 * level)
      light.material.opacity = 0.35 + 0.1 * Math.sin(10 * t)
    }
    sparks.visible = !!t && level > 0
    if (!sparks.visible) return
    const axis = center(tube, g.p.z)
    for (let i = 0; i < sparks.count; i++) {
      const a = i * 2.4
      const u = 1 - level
      const r = (0.44 + (1 - level ** 4) * 4.2) * (0.72 + 0.27 * Math.sin(i * 38))
      const len = (0.86 + 0.49 * Math.cos(i * 13.9)) * level
      const z = g.p.z - u * (4 + Math.sin(i * 13.4) * 7)
      const path = center(tube, z)
      const x = path.x - tube.entry.x + (g.p.x - axis.x) * level + Math.cos(a) * r
      const y = path.y - tube.entry.y - radius + (g.p.y + 0.8 - axis.y) * level + Math.sin(a) * r
      m.makeRotationZ(a)
        .multiply(angle.makeRotationY(0.55 * level))
        .scale(scale.set(0.082 * level, 0.052 * level, len))
        .setPosition(x, y, tube.entry.z - z)
      sparks.setMatrixAt(i, m)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}

// Anchor the filaments to both banks of contacts. Smaller branches peel
// away from each bolt and meet it again. The boundary never moves.
function electricity(fabric: boolean) {
  return new T.ShaderMaterial({
    defines: fabric ? { FABRIC: 1 } : {},
    uniforms: { time: { value: 0 }, pilot: { value: new T.Vector3() } },
    transparent: true,
    // Use the gate depth for haze, even with distant scenery behind the arcs.
    depthWrite: true,
    vertexShader: `
      varying vec2 coord;
      uniform vec3 pilot;
      varying vec3 relative;
      void main(){
        coord = uv;
        relative = (modelMatrix * vec4(position,1.)).xyz - pilot;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying vec3 relative;
      uniform float time;
      float zig(float x, float t) {
        float a = floor(x);
        return mix(sin(a * 2.71 + t), sin((a+1.) * 2.71 + t), fract(x));
      }
      void main(){
        #ifdef FABRIC
        vec2 cell = coord*24.;
        float grid = length(fract(cell)-.5);
        float ping = pow(.5+.5*cos(floor(cell.x)*.8+floor(cell.y)*.5-time*5.),6.);
        vec3 light = vec3(.034,.009,.08)+vec3(.7,.06,.24)*(.38+ping)*(1.-smoothstep(.1,.24,grid));
        gl_FragColor = vec4(light, 1.);
        #else
        float x = coord.x;
        float y = coord.y * 5.;
        float row = floor(y);
        float t = time * 5. + row * 17.;
        float span = 1. - smoothstep(.34,.48,abs(x-.5));
        float a = zig(x*11., t) * .19 + zig(x*27., -t*1.25) * .085 + zig(x*69., t*.8) * .052;
        float offset = fract(y) - .5 - a*span;
        float branch = offset - span * (.19 + .18 * zig(x*8., -t) + .064 * zig(x*33., t));
        float d = abs(offset);
        float aa = max(.014, fwidth(y)*.6);
        float arc = 1. - smoothstep(.009, .013+aa, d);
        float fork = 1. - smoothstep(.002, aa+.004, abs(branch));
        float rim = exp(-abs(5.-y)*12.);
        float glow = exp(-d*8.) + .42*exp(-abs(branch)*13.);
        vec3 light = vec3(.105,.003,.18) + glow*vec3(.85,.052,.77);
        light += vec3(1.6,1.45,2.)*(arc + fork*.52) + vec3(1.3,.12,.42)*rim;
        gl_FragColor = vec4(light, min(1.,.87 + glow + rim));
        #endif
        // After crossing, clear the pilot's sightline first. Let the
        // edges of the field sweep past instead of cutting the whole view.
        if (relative.z >= 0.) {
          float radius = 1.15 + relative.z * 2.6;
          float cover = smoothstep(radius, radius + .8, length(relative.xy));
          if (cover < .01) discard;
          gl_FragColor.a *= cover * (1. - smoothstep(.5, 4., relative.z));
        }
        #include <colorspace_fragment>
      }`,
  })
}

function barrier(field: T.ShaderMaterial, trim: T.Material) {
  const panel = new T.Group()
  const height = radius + edge
  // Frame the safe side in the same orientation as the opening, independent
  // of the twist in the housing. The middle stays clear for the pack.
  box(panel, trim, 4.5, 0.18, 0.32, 0, 5.38, 0)
  for (const sign of [-1, 1]) {
    box(panel, trim, 3.9, 0.18, 0.32, sign * 3.58, 4, 0).rotation.z = (-sign * Math.PI) / 4
    box(panel, trim, 0.18, 1.24, 0.32, sign * 4.96, 2.03, 0)
    for (let i = 0; i < 5; i++) {
      const y = edge - (height * (i + 0.5)) / 5
      const x = sign * Math.min(radius - 0.26, radius * Math.SQRT2 - Math.abs(y) - 0.23)
      box(panel, black, 0.85, 0.9, 0.85, x, y, 0, 0.12)
      box(panel, copper, 0.62, 0.62, 0.96, x, y, 0, 0.1)
      box(panel, electrode, 0.31, 0.36, 1, x - sign * 0.29, y, 0)
    }
    for (let i = 0; i < 2; i++)
      box(panel, guide, 1.66, 0.32, 0.24, sign * 0.665, 2.84 + i * 1.08, 0.44).rotation.z = -sign * 0.58
  }
  batch(panel)
  // Add after batching to preserve the field's UVs.
  add(panel, new T.Mesh(new T.PlaneGeometry(radius * 2, height), field), 0, edge - height / 2)
  return panel
}

// Cut real holes in the electrical field. The bezel, arrow and collision
// check all use the same local center and radius, even on a diagonal.
function switchPanel(wall: Gate, field: T.Material, trim: T.Material, gold: T.Material) {
  const panel = new T.Group()
  const face = new T.Shape()
  const span = radius / Math.cos(Math.PI / 8)
  face.absarc(0, 0, span, 0, tau, false)
  function port(x: number, y: number, r: number, lamp: T.Material, arrow: T.Material) {
    const hole = new T.Path()
    hole.absarc(x, y, r, 0, tau, true)
    face.holes.push(hole)
    const angle = Math.atan2(-x, y)
    hoop(panel, black, r + 0.1, 0.2, y, false).position.x = x
    hoop(panel, lamp, r, 0.095, y, false).position.set(x, y, 0.2)
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12
      box(
        panel,
        arrow,
        0.36,
        0.1,
        0.12,
        x - Math.sin(a) * (r + 0.25),
        y + Math.cos(a) * (r + 0.25),
        0.19,
      ).rotation.z = a
    }
    for (const sign of [-1, 1]) {
      const dx = sign * r * 0.26
      box(
        panel,
        arrow,
        r * 0.68,
        0.21,
        0.15,
        x + dx * Math.cos(angle),
        y + dx * Math.sin(angle),
        0.25,
      ).rotation.z = angle - sign * 0.62
    }
  }
  const dir = openings[wall.opening]
  port(dir.x * bank, dir.y * bank, wall.portRadius, trim, guide)
  if (wall.express) port(wall.packet.x, wall.packet.y, packetRadius, gold, hot)
  batch(panel)
  const geometry = new T.ShapeGeometry(face, 32)
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * span) + 0.5, uv.getY(i) / (2 * span) + 0.5)
  add(panel, new T.Mesh(geometry, field))
  return panel
}

export function buildTunnel(root: T.Group, tube: Tunnel, color: number, level: Game['level']) {
  const { entry, walls, end } = tube
  const fabric = tube.name === 'InfiniBand'
  const forge = level === 'maxwell'
  const spiral = level === 'turing'
  const housing = add(root, new T.Group(), entry.x, entry.y + radius, -entry.z)
  const length = end - entry.z
  const neon = bright(color, 1.25)
  const accent = bright(fabric ? 0x47eaff : forge ? 0xffc04b : spiral ? 0x528aff : 0x29baff)
  const dim = bright(forge ? 0x752d23 : spiral ? 0x462e84 : 0x14505e)
  const bus = dataBus(forge, spiral, fabric)
  const shell = add(housing, new T.Group())
  const width = 2 * radius * Math.tan(Math.PI / 8)
  for (let side = 0; side < 8; side++) {
    const angle = (side * tau) / 8
    function strip(
      material: T.Material,
      w: number,
      h: number,
      d: number,
      offset: number,
      r: number,
      z: number,
    ) {
      const x = offset * Math.cos(angle) - r * Math.sin(angle)
      const y = offset * Math.sin(angle) + r * Math.cos(angle)
      const geo = new T.BoxGeometry(w, h, d, 1, 1, Math.ceil(d / 2))
      const mesh = add(shell, new T.Mesh(geo, material), x, y, -z)
      mesh.rotation.z = angle
      return mesh
    }
    strip(black, width + 0.3, 0.4, length, 0, radius + 0.28, length / 2)
    // Insulated external bus bars frame the bends during the flyover.
    for (const sign of [-1, 1]) {
      strip(steel, 0.62, 0.32, length, sign * 1.65, radius + 0.54, length / 2)
      strip(side % 2 ? accent : neon, 0.19, 0.1, length, sign * 1.65, radius + 0.74, length / 2)
    }
    strip(bus, width - 0.22, 0.12, length, 0, radius, length / 2)
    for (let z = 0; z < length; z += 6) {
      const rim = z % 24 === 0
      strip(rim ? copper : black, width + 0.1, 0.45, 0.56, 0, radius - 0.05, z)
      strip(rim ? neon : dim, width - 0.22, 0.1, 0.17, 0, radius - 0.29, z)
      if (forge && side % 2) {
        // Recessed hazard stripes on the four chamfered freight girders.
        for (const step of [-1, 0, 1])
          strip(accent, 1.35, 0.08, 0.36, 0, radius - 0.16, z + 3 + step * 1.24).rotateY(
            side % 4 === 1 ? 0.52 : -0.52,
          )
      }
      if (rim) {
        strip(copper, width + 0.92, 0.63, 1.8, 0, radius + 0.74, z)
        strip(neon, width + 1, 0.2, 0.51, 0, radius + 1.1, z)
        if (level === 'volta' && z > 0) {
          // Paired copper windings on either side of the live coil.
          for (const sign of [-1, 1]) {
            strip(copper, width, 0.5, 0.35, 0, radius - 0.12, z + sign * 0.86)
            strip(neon, width - 0.3, 0.1, 0.09, 0, radius - 0.38, z + sign * 0.86)
          }
        }
      }
    }
  }
  batch(shell, 'faces')
  // Fill the tunnel depth before drawing any exterior geometry.
  shell.renderOrder = -3
  // Bend every longitudinal strip and rib at its own depth. All sides
  // share the same samples so bends have continuous seams.
  for (const part of shell.children) {
    if (!(part instanceof T.Mesh)) continue
    const positions = part.geometry.getAttribute('position')
    const lane =
      part.material === bus ? new T.BufferAttribute(new Float32Array(positions.count * 3), 3) : undefined
    for (let i = 0; i < positions.count; i++) {
      const z = entry.z - positions.getZ(i)
      const axis = center(tube, z)
      // Leave space for a wide entry to bank into the octagon before
      // the corner of the first rib crosses the chase camera's sightline.
      if (z < entry.z + 12) positions.setZ(i, positions.getZ(i) - 3.2 * (1 - (z - entry.z) / 12))
      // One octagon face per interval keeps the contacts flush at every gate.
      const turns = spiral
        ? T.MathUtils.clamp((z - walls[0].z) / (walls[1].z - walls[0].z), 0, walls.length - 1)
        : 0
      const angle = (turns * tau) / 8
      const x = positions.getX(i),
        y = positions.getY(i)
      if (lane) {
        const side = Math.round((Math.atan2(-x, y) * 8) / tau)
        const theta = (side * tau) / 8
        lane.setXYZ(i, x * Math.cos(theta) + y * Math.sin(theta), (side + 8) % 8, z - entry.z)
      }
      positions.setXY(
        i,
        x * Math.cos(angle) - y * Math.sin(angle) + axis.x - entry.x,
        y * Math.cos(angle) + x * Math.sin(angle) + axis.y - housing.position.y,
      )
    }
    if (lane) part.geometry.setAttribute('lane', lane)
    else part.geometry.computeVertexNormals()
  }
  const field = electricity(fabric)
  const gold = bright(0xff9f14)
  const trim = bright(0x15967e)
  const prototype = walls.every((w) => w.portRadius) ? undefined : barrier(field, trim)
  const animatePacket = fabric ? undefined : packetArt(housing, tube)
  const animateLine = flightLine(housing, tube)
  const animateStream = fabric ? undefined : stream(housing, tube)
  const animateTransfer = transferArt(housing, tube)
  const panels = walls.map((wall) => {
    const axis = center(tube, wall.z)
    const panel = wall.portRadius ? switchPanel(wall, field, trim, gold) : prototype!.clone()
    if (!wall.portRadius) {
      const { x, y } = openings[wall.opening]
      panel.rotation.z = Math.atan2(-x, y)
    }
    return add(housing, panel, axis.x - entry.x, axis.y - housing.position.y, entry.z - wall.z)
  })
  function update(g: Game, t: number) {
    field.uniforms.time.value = t
    field.uniforms.pilot.value.set(g.p.x, g.p.y + 0.8, -g.p.z)
    housing.visible = g.p.z < end
    const run = g.tunnel
    bus.uniforms.time.value = t
    bus.uniforms.burst.value = t && run ? run.boost : 0
    bus.uniforms.pilot.value = g.p.z - entry.z
    bus.uniforms.formation.value.set(g.p.x - entry.x, g.p.y + 0.8 - housing.position.y, entry.z - g.p.z)
    const wall = run && walls[run.next]
    animatePacket?.(g, t)
    animateLine(g, t)
    animateStream?.(g, t)
    animateTransfer(g, t)
    const port = wall && passage(g.p, center(tube, g.p.z), wall)
    gold.color.setHex(0xff9f14).multiplyScalar(port === 'gold' ? 2.8 : 1)
    const ready = port === 'mint'
    trim.color.setHex(ready ? 0x65ffbf : 0x15967e).multiplyScalar(ready ? 1.75 : 1)
    panels.forEach((p, i) => {
      const distance = walls[i].z - g.p.z
      const passed = !!t && !!run && i === run.next - 1 && distance > -4
      p.visible = passed || (distance > 0 && distance < 48 && i === (run?.next ?? 0))
      if (p.visible)
        for (const part of p.children)
          part.visible = !passed || (part instanceof T.Mesh && part.material === field)
    })
  }
  return { shell, update }
}
