import { fractures } from './ice-field.ts'
import * as T from 'three'
import { deckBlank, deckReflections, inlay } from './deck.ts'
import { add, batch, black, box, bright, copper, drum, hoop, localLights, metal, tau } from './geometry.ts'
import type { Surface } from './course.ts'
import { fuse, masked, overlap, bankAge, beat, refill } from './machinery.ts'
import type { Game } from './sim.ts'

// Rectangular mechanisms share one instanced draw. The state arrives as
// four numbers per deck, so banks, cache lines, masks and belts animate on
// the simulation clock and always show exactly what a landing will find.
const kinds = { bank: 0, cache: 1, mask: 2, belt: 3 }

export function deckMachines(root: T.Group, surfaces: Surface[]) {
  const drums = surfaces.filter((s) => s.r).map((s) => drumDeck(root, s))
  const decks = surfaces.filter((s) => s.w)
  const count = decks.length
  const geometry = deckBlank(4, 4, 'machine')
  const size = new Float32Array(count * 3)
  const state = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const kind = new Float32Array(count * 2)
  decks.forEach((s, i) => {
    size.set([s.w!, 1.2, s.d!], i * 3)
    const m = s.mech!
    const flavour =
      m.kind === 'bank'
        ? m.phase
        : m.kind === 'mask'
          ? Number(m.when === 'spread')
          : m.kind === 'belt'
            ? m.z
            : Number(m.kind === 'cache' && !!m.ice)
    kind.set([kinds[m.kind], flavour], i * 2)
  })
  geometry.setAttribute('size', new T.InstancedBufferAttribute(size, 3))
  geometry.setAttribute('kind', new T.InstancedBufferAttribute(kind, 2))
  geometry.setAttribute('state', state)
  const uniforms = {
    clock: { value: 0 },
    air: { value: new T.Color() },
  }
  // Only extend the straight sections of the blank: the radius, metal
  // thickness and light channel remain the same for every instance.
  const material = metal(0x263953, 0.55, 0.37)
  material.alphaToCoverage = true
  material.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    deckReflections(shader)
    shader.uniforms.crystals = shader.uniforms.deckGrain
    shader.fragmentShader = fractures + shader.fragmentShader
    Object.assign(shader.uniforms, uniforms)
    const varyings = `
      varying vec3 at, extent;
      varying vec2 what;
      varying vec4 now;
      varying float serial;
    `
    shader.vertexShader =
      varyings +
      `
      attribute vec3 size;
      attribute vec2 kind;
      attribute vec4 state;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.xz += sign(position.xz)*(size.xz*.5-2.);
      transformed.y += .6;
      at = transformed;
      extent = size;
      what = kind;
      now = state;
      serial = fract(float(gl_InstanceID)*.618);
    `,
      )
    shader.fragmentShader =
      varyings +
      `
      uniform float clock;
      uniform vec3 air;
      float line(float v, float w, float aa){
        return 1.-smoothstep(w-aa,w+aa,abs(v));
      }
    ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec2 p = vec2(at.x,-at.z);
      vec2 rim = extent.xz*.5-abs(p);
      float edge = min(min(rim.x,rim.y),.707*(rim.x+rim.y-.48));
      float drop = .6-at.y;
      float aa = clamp(.54*max(fwidth(p.x),fwidth(p.y)),.002,.16);
      vec3 tint;
      if (what.x < .5) tint = what.y < .5 ? vec3(.12,.85,1.) : vec3(1.,.28,.85);
      else if (what.x < 1.5) tint = mix(vec3(1.,.66,.16),vec3(1.,.13,.08),now.y);
      else if (what.x < 2.5) tint = what.y < .5 ? vec3(.2,1.,.74) : vec3(1.,.42,.6);
      else tint = what.y > 0. ? vec3(.3,1.,.55) : vec3(1.,.42,.2);

      // Point inward to gather, outward to spread, on both states of a mask.
      float symbol = 0.;
      if(what.x > 1.5 && what.x < 2.5 && drop < .01){
        vec2 s = abs(p) / min(1.,min(extent.x,extent.z)*.22);
        float tip = what.y < .5 ? .32 + s.y : 1.32 - s.y;
        symbol = line(s.x-tip,.135,aa)*(1.-smoothstep(.88,.96,s.y));
      }
      // Leave only the return outline when the simulation removes a deck.
      if (now.x < .5) {
        float frame = 1.-smoothstep(.15-aa,.15+aa,edge+drop*1.35);
        vec2 q = abs(fract(p*.5)-.5);
        float dots = step(drop,.01)*step(.44,q.x)*step(.44,q.y);
        float returning = step(drop,.01)*step(p.y/extent.z+.5,now.z)*step(.72,fract((p.x+p.y)*.6));
        float coverage = max(max(frame,dots),max(returning,symbol));
        if (coverage <= .001) discard;
        float haze = 1.-exp(-vViewPosition.z*vViewPosition.z*.00017);
        gl_FragColor = vec4(mix(tint*(.55+.5*returning)+vec3(symbol),air,haze),coverage);
        #include <colorspace_fragment>
        return;
      }

      float occlusion = 0.;
      float rough = .33;
      float cavity = 0.;
      vec2 slope = vec2(0.);
      if (drop > .25) {
        // Recessed gold fingers sit between two end caps.
        float flank = step(rim.x,rim.y);
        float along = mix(p.x,p.y,flank);
        float ends = max(rim.x,rim.y);
        float connector = along*1.72;
        float v = fract(connector)-.5;
        float bank = line(drop-.69,.30,.05)*smoothstep(.72,.82,ends);
        // A keyed gap separates the two contact banks on each socket.
        float keyway = line(floor(connector)-floor((serial-.5)*5.),.5,.04);
        float pin = line(v,.28,.05)*line(drop-.71,.21,.036)*bank*(1.-keyway);
        vec3 brass = vec3(.67,.218,.048)+vec3(.16,.36,.19)*line(drop-.57,.034,.02);
        brass *= .65+.5*smoothstep(-.28,.14,v);
        brass *= 1.-.7*line(drop-.84,.022,.018);
        float key = line(ends-.47,.29,aa)*line(drop-.71,.32,.035);
        vec3 shell = vec3(.048,.075,.135)*(1.-.91*bank);
        diffuseColor.rgb = mix(shell,brass,pin);
        diffuseColor.rgb += key*vec3(.17,.205,.28)*(1.-line(drop-.65,.15,.035));
        cavity = bank*(1.-pin);
        totalEmissiveRadiance += tint*(.24*line(drop-.28,.043,.027)
          + 1.32*line(drop-.63,.084,.032)*line(ends-.47,.165,aa));
      } else {
        vec2 uv = p + vec2(serial*12.,0.);
        bool belt = what.x > 2.5;
        // The motors turn at the same speed but the treads are not locked
        // in phase. Keep brush marks, cleats and inlays on the same tread.
        float track = p.y-clock*what.y+serial*3.36;
        if (belt && edge > .58) uv.y=track;
        float brush = texture2D(deckGrain,uv*vec2(.024,.32)).r-.5;
        float patina = texture2D(deckGrain,uv*.009).r-.5;
        float polish = brush*.42+patina*.19;
        float fine = 1.-smoothstep(.025,.12,aa);
        vec3 bed = vec3(.029,.059,.11)*(1.+polish+.33*serial);
        float ink = 0.;
        float warning = 0.;
        float progress = 0.;
        if(what.x < 1.5) {
          // Recessed banks of memory cells. Fit whole packages on the
          // usable area and vary their polish, keeping the state colours.
          bool bank = what.x < .5;
          vec2 span = extent.xz-1.18;
          vec2 cells = max(vec2(1.),round(span/(bank ? 1.07 : 1.40)));
          vec2 pitch = span/cells;
          vec2 grid = p/pitch+.5*cells;
          vec2 tile = (fract(grid)-.5)*pitch;
          vec2 b = pitch*.5-abs(tile);
          float seam = min(min(b.x,b.y),.707*(b.x+b.y-.17));
          float bevel = line(seam-.135,.044,aa);
          float face = smoothstep(.10-aa,.16+aa,seam);
          float shade = fract(dot(floor(grid),vec2(.339,.765))+serial);
          slope += sign(tile)*step(b,b.yx)*bevel*.45;
          rough = .27+.17*shade;
          bed *= .23+face*(.92+.83*shade);
          bed += vec3(.14,.20,.27)*bevel;
          // Two contact pads sit along one edge of each package.
          float pins = line(tile.y+.5*pitch.y-.255,.034,aa)
            * line(abs(tile.x)-.105,.056,aa)*fine;
          bed += vec3(.54,.32,.19)*pins;
          cavity = 1.-smoothstep(.04-aa,.135+aa,seam);
          if(bank) {
            progress = step(p.y/extent.z+.5,1.-now.z);
            warning = now.y*step(.5,fract(clock*7.));
            ink = face*(.105+.065*shade)*(1.-.78*warning);
          } else {
            // Eviction burns from the ends and cracks the remaining cells.
            float burnt = step(1.-now.z,abs(p.y)/extent.z*2.);
            ink = (.135+.068*shade)*face*(1.-burnt);
            float crack = abs(sin(p.x*2.1+sin(p.y*3.1)*1.7)+sin(p.y*2.7+sin(p.x*2.3)));
            if(what.y>.5){
              // Reuse the chute fracture field. Open the fissures as
              // the touched cache line approaches its eviction tick.
              float frost=floe(uv*5.);
              vec2 fault=fracture(uv*.65+(frost-.5)*.084);
              float vein=1.-smoothstep(.0,.015+.07*now.y+aa,fault.x);
              bed=mix(vec3(.006,.058,.18),vec3(.074,.41,.69),floe(uv)+fault.y*.24);
              bed=mix(bed,vec3(.52,.75,.9),smoothstep(.51,1.07,frost+exp(-edge*1.2)*.62));
              rough=.18;
              cavity*=.23;
              slope*=.14;
              totalEmissiveRadiance+=vein*mix(vec3(.32,.54,.67),tint,now.y);
              crack=fault.x;
            }
            ink += now.y*(1.-smoothstep(.0,.13,crack));
            totalEmissiveRadiance += burnt*now.y*vec3(.5,.07,.02);
          }
        } else if(!belt) {
          // Keep the formation and its centre ring visible on the glass.
          float dir = what.y < .5 ? 1. : -1.;
          float v = abs(p.x)*dir+abs(fract(p.y*.25)-.5)*2.;
          // A pair of fixed chevrons reads as squeeze or fan out even
          // when motion is reduced or the two hues look identical.
          vec2 glyph = vec2(abs(p.x),mod(p.y+2.,4.)-2.);
          float head = line(glyph.x-1.28-dir*(abs(glyph.y)-.45),.13,aa);
          head *= 1.-smoothstep(.8-aa,.83+aa,abs(glyph.y));
          totalEmissiveRadiance += vec3(1.45)*head;
          float wave = fract(v*.42+clock*.9);
          float groove = line(wave-.76,.125,aa*.42);
          ink = .47*line(wave-.76,.077,aa*.42);
          ink += .84*line(length(p)-(what.y < .5 ? .9 : 2.1),.115,aa);
          warning = now.y*step(.5,fract(clock*8.));
          ink *= 1.-.6*warning;
          bed *= 1.-.76*groove;
          cavity = groove;
        } else {
          // Conveyor treads wrap under the fixed end rollers. Point the
          // inlaid arrows along the actual velocity, in course coordinates.
          float dir = sign(what.y);
          float run = track*dir;
          float width = extent.x*.5-.61;
          float joint = fract(run/1.12)-.5;
          float gap = .5-abs(joint);
          float bevel = line(gap-.072,.042,aa);
          float groove = line(gap,.036,aa);
          float tooth = line(rim.x-.88,.165,aa)*line(joint,.28,aa);
          float cleat = line(rim.x-.88,.115,aa)*line(joint,.215,aa);
          float socket = line(length(vec2(rim.x-.88,joint)),.074,aa);
          float rake = .385+.12*serial;
          float row = mod(run+abs(p.x)*rake,3.36)-1.68;
          float arrow = max(abs(row)-.228,abs(p.x)-width*.71);
          float trim = line(arrow-.116,.028,aa);
          float fillet = line(row-.15,.032,aa);
          float slit = 1.-smoothstep(.068-aa,.11+aa,arrow);
          float lens = 1.-smoothstep(-aa,aa,arrow);
          float glow = .094*exp(-abs(arrow)*5.5);
          float wear = fract(floor(run/1.12)*.379+serial);
          // Polished wheel paths and recessed grip cuts in the shoulders.
          float path = line(abs(p.x)-width*.42,width*.13,.26);
          float ribs = line(rim.x-1.28,.145,aa)*line(joint,.29,aa);
          ribs *= line(fract(joint*5.)-.5,.30,aa*5.)*fine*step(3.,width);
          rough = .32+.20*wear-.13*bevel-.105*path+.18*ribs;
          bed *= mix(vec3(.64,.74,.91),vec3(1.43,1.22,1.08),serial);
          bed *= (1.-.91*groove)*(1.-.89*slit)*(.83+.92*wear+.28*path);
          bed += vec3(.105,.16,.22)*bevel*(1.-slit);
          bed *= 1.-.92*ribs;
          bed *= 1.-.92*tooth;
          bed += vec3(.53,.259,.093)*cleat*(1.-.88*socket);
          bed += vec3(.163,.22,.28)*trim;
          slope.y += sign(joint)*dir*bevel*.28;
          slope += vec2(sign(p.x)*rake,dir)*sign(row)*line(arrow-.12,.048,aa)*-.33;
          float edgeFade = smoothstep(.55,.94,rim.y);
          ink = ((.54+.35*fillet+.23*polish+.14*wear)*lens+glow)*(1.-.84*groove)*edgeFade;
          cavity = max(max(groove,slit),max(tooth-cleat,ribs));
        }

        // Brushed casing, rubber gasket, flush corner screws and lenses.
        float rail = 1.-smoothstep(.52-aa,.60+aa,edge);
        float seal = line(edge-.58,.06,aa);
        float bolt = line(length(rim-.38),.117,aa);
        float lamp = line(rim.y-.28,.115,aa)*smoothstep(.54,.70,rim.x);
        float side = line(rim.x-.29,what.x<.5 ? .15 : .105,aa)*smoothstep(.6,.81,rim.y);
        float repeater = line(fract(p.y*.35)-.5,.265,.025+aa*.35);
        if(what.x < .5) repeater = progress*(1.-.75*warning);
        float lenses = max(lamp,side*repeater);
        vec3 alloy = mix(vec3(.136,.214,.34),vec3(.51,.55,.59),serial)*(.97+.22*polish);
        float cut = max(max(bolt,side),lamp);
        float inset = max(line(rim.y-.28,.19,aa)*smoothstep(.53,.66,rim.x),
                          line(rim.x-.29,.162,aa)*smoothstep(.58,.79,rim.y));
        alloy *= 1.-.83*inset;
        alloy *= (1.-.92*cut)*(1.-.63*smoothstep(.04,.17,drop));
        diffuseColor.rgb = mix(bed,alloy,rail)*(1.-.91*seal);
        float front = smoothstep(.08,.14,drop)*smoothstep(.66,.86,rim.x);
        totalEmissiveRadiance += vec3(symbol)+tint*(ink*(1.-rail)+lenses*1.52+.063*exp(-edge*3.)+.62*front);
        rough = clamp(mix(rough,.29,rail)+.56*polish,.19,.64);
        cavity = max(seal,mix(cavity,cut,rail));
        vec2 outward = sign(p)*step(rim,rim.yx);
        slope = mix(slope,vec2(0.),rail)-outward*line(edge-.47,.056,aa)*.37;
        slope += vec2(brush*.037,polish*.102)*fine;

        vec3 eye = vViewPosition*mat3(viewMatrix);
        vec2 viewSlope = eye.xz/max(.5,eye.y);
        vec3 gleam = contacts(cameraPosition-eye,viewSlope,polish,occlusion);
        gleam += horizonGlint(viewSlope,polish,rough*1.7);
        totalEmissiveRadiance += gleam*(1.-rail)*(1.-cavity)*(.88+polish);
        totalEmissiveRadiance *= 1.-.71*occlusion;
      }
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      float roughnessFactor = rough;
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      normal = normalize(normal + mat3(viewMatrix)*vec3(slope.x,0.,-slope.y));
    `,
        )
        .replace(
          '#include <aomap_fragment>',
          `
      reflectedLight.indirectDiffuse *= 1.-.94*occlusion;
      cavity = max(cavity,occlusion);
      reflectedLight.indirectSpecular *= .77*(1.-.94*cavity);
      reflectedLight.directSpecular *= 1.-.86*cavity;
    `,
        )
  }
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  root.add(mesh)
  const m = new T.Matrix4()
  decks.forEach((s, i) => mesh.setMatrixAt(i, m.makeTranslation(s.x, s.y - 0.6, -s.z)))
  return (g: Game, t: number, air: T.Color) => {
    for (const update of drums) update(g, t === 0)
    uniforms.clock.value = t
    uniforms.air.value.copy(air)
    const now = state.array
    let moved = false,
      changed = false
    decks.forEach((s, i) => {
      const k = s.mech!
      let solid = 1,
        urgent = 0,
        progress = 0,
        sink = 0
      if (k.kind === 'bank') {
        const age = bankAge(k.phase, g.tick)
        const on = beat + overlap
        solid = Number(age < on)
        urgent = Number(solid && age > on - 52)
        progress = solid ? age / on : (age - on) / (2 * beat - on)
      } else if (k.kind === 'mask') {
        solid = Number(!masked(k.when, g.tight))
        // Warn while the formation is about to cross the mask.
        urgent = Number(solid && g.gathering !== (k.when === 'gather'))
        progress = 0
      } else if (k.kind === 'cache') {
        const since = g.touched.get(s.id)
        if (since !== undefined) {
          const age = g.tick - since
          if (age < fuse) {
            urgent = progress = age / fuse
            sink = 0.14 * progress
          } else if (age <= refill) {
            solid = 0
            progress = (age - fuse) / (refill - fuse)
          }
        }
      }
      const j = i * 4
      if (now[j] !== solid || now[j + 1] !== Math.fround(urgent) || now[j + 2] !== Math.fround(progress)) {
        state.setXYZ(i, solid, urgent, progress)
        changed = true
      }
      // Only a sinking cache line moves. Belts and banks animate in the shader.
      if (k.kind === 'cache') {
        const y = Math.fround(s.y - 0.6 - sink)
        if (mesh.instanceMatrix.array[i * 16 + 13] !== y) {
          mesh.setMatrixAt(i, m.makeTranslation(s.x, y, -s.z))
          moved = true
        }
      }
    })
    if (changed) state.needsUpdate = true
    if (moved) mesh.instanceMatrix.needsUpdate = true
  }
}

const chrome = metal(0xb7d3de, 0.72, 0.23)
const skin = metal(0xf6e6c6, 0.12, 0.48)
const warning = new T.Color(0xff3322).multiplyScalar(1.7)

// The ripple hits the hoop on the same tick that the head gives way.
function drumDeck(root: T.Group, s: Surface) {
  const { x, y, z, r } = s
  const body = add(root, new T.Group(), x, y, -z)
  const center = s.id === 'kick'
  const gold = s.id === 'snareL' || s.id === 'tomL'
  const light = bright(center ? 0xb5ff45 : gold ? 0xffb52b : 0x4effe2, 1.45)
  const ready = light.color.clone()
  const shell = metal(center ? 0x558727 : gold ? 0xbf4216 : 0x047674, 0.43, 0.24)
  const depth = center ? 4.5 : 3.25
  drum(body, shell, r - 0.24, depth, -depth / 2 - 0.15)
  drum(body, skin, r - 0.16, 0.18, -0.09)
  for (const h of [-0.2, -depth]) {
    drum(body, chrome, r, 0.34, h)
    drum(body, light, r + 0.02, 0.12, h)
  }
  for (const sign of [-1, 1]) drum(body, copper, r - 0.2, 0.12, -depth * 0.5 + sign * 0.21)
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    const dx = (r - 0.06) * Math.sin(a),
      dz = (r - 0.06) * Math.cos(a)
    drum(body, chrome, 0.083, depth, 0, 8).position.set(dx, -depth / 2, dz)
    for (const h of [-0.69, -depth + 0.49]) box(body, black, 0.43, 0.58, 0.48, dx, h, dz, 0.09).rotation.y = a
    drum(body, copper, 0.14, 0.1, 0, 6).position.set(dx, 0.02, dz)
  }
  hoop(body, black, r - 0.47, 0.063)
  hoop(body, light, r - 0.73, 0.096)
  const ink = new T.Color(0x213452)
  if (center) {
    for (const side of [-1, 1]) inlay(body, side * 1.86, 0, 1.15, -side * 0.55, ink, 'forward', 2.45, 2.6)
  } else inlay(body, 0, 0, 1.25, Math.sign(x) * 0.44, ink, 'forward', 3.6, 3.4)
  batch(body)
  const wave = hoop(body, light, 1, 0.046, 0.09)
  return (g: Game, reduced: boolean) => {
    const age = g.tick - (g.touched.get(s.id) ?? -Infinity)
    const dropped = age >= fuse && age <= refill
    body.visible = Math.abs(g.p.z - z) < 95 && (!dropped || (!reduced && age < fuse + 48))
    if (!body.visible) return
    const u = age > refill ? 0 : Math.min(1, age / fuse)
    light.color.copy(ready).lerp(warning, u)
    wave.visible = !reduced && u > 0 && u < 1
    wave.scale.setScalar(Math.max(0.1, u * (r - 0.73)))
    body.position.y = dropped ? y - 0.012 * (age - fuse) ** 2 : y
  }
}
