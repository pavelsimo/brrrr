import * as T from 'three'
import { box, metal, localLights } from './geometry.ts'
import type { Threats } from './threats.ts'
import type { Actors } from './actors.ts'

// Mirror only the nearby light sources in the anodized deck. Unlike a planar
// reflection pass, the cost is bounded even when the warp fills all 32 lanes.
const sources = Array.from({ length: 10 }, () => new T.Vector4())
const colors = sources.map(() => new T.Color())
const clock = { value: 0 }
const count = { value: 0 }
const amber = new T.Color(0xff9834)
const gold = new T.Color(0xffc33e)
const alarm = new T.Color()
const blue = new T.Color(0x20dcff)
export function deckTime(flow: number) {
  clock.value = flow
}

export function updateDeckLights(hero: T.Group, coins: T.Group[], actors: Actors, threats: Threats) {
  count.value = 0
  function reflect(
    obj: T.Group,
    elevation: number,
    shape: 'lamp' | 'power' | 'ring' | 'hazard',
    tint?: T.Color,
  ) {
    if (!obj.visible || count.value === sources.length) return
    const dist = obj.position.distanceToSquared(hero.position)
    if (dist >= 20 ** 2) return
    if (!tint) {
      const glow = obj.children.find((o) => o instanceof T.Sprite)
      if (!glow) return
      tint = glow.material.color
    }
    const i = count.value++
    const { x, y, z } = obj.position
    sources[i].set(
      x,
      y + elevation,
      z,
      shape === 'power' ? 1 : shape === 'ring' ? 2 : shape === 'hazard' ? -obj.scale.x : 0,
    )
    colors[i].copy(tint).multiplyScalar(1 - T.MathUtils.smoothstep(dist, 12 ** 2, 20 ** 2))
  }
  reflect(hero, 0.63, 'lamp', amber)
  reflect(actors.pupil, 0.41, 'lamp', blue)
  for (const pair of actors.items) for (const item of pair) reflect(item, 0, 'power')
  for (const pair of actors.bots) for (const bot of pair) reflect(bot.g, 0.6, 'lamp')
  threats.deckEmitters((enemy, color) => reflect(enemy, 0, 'hazard', alarm.setHex(color)))
  for (const coin of coins) reflect(coin, 0, 'ring', gold)
}

// One mipmapped noise channel supplies both the satin finish and fine tooling
// streaks. Sampling in plate space keeps the brush marks attached to lifts.
function brushedMetal() {
  const size = 256
  const pixels = new Uint8Array(size * size)
  let seed = 113
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    pixels[i] = seed >>> 24
  }
  const texture = new T.DataTexture(pixels, size, size, T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}
const grain = brushedMetal()

// Each enamel face keeps its own coordinates when the stage is batched.
// The same pattern scales from narrow pins to the dispatch platform.
const enamel = metal(0x224466, 0.72, 0.31)
enamel.onBeforeCompile = (shader, renderer) => {
  localLights(shader, renderer)
  shader.uniforms.current = clock
  shader.uniforms.deckGrain = { value: grain }
  shader.uniforms.deckLights = { value: sources }
  shader.uniforms.deckColors = { value: colors }
  shader.uniforms.deckCount = count
  const panel = 'varying vec4 vPlate; varying vec3 vInk, vDeck;\n'
  shader.vertexShader =
    panel +
    'attribute vec4 plate; attribute vec3 ink;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vPlate = plate; vInk = ink;
      vDeck = (modelMatrix*vec4(position,1.)).xyz;`,
    )
  shader.fragmentShader =
    panel +
    `
      uniform sampler2D deckGrain;
      uniform float current;
      uniform vec4 deckLights[${sources.length}];
      uniform vec3 deckColors[${sources.length}];
      uniform int deckCount;
      float band(float d, float width, float aa){
        return 1. - smoothstep(max(0.,width-aa), width+aa, abs(d));
      }
      float pool(vec2 q){
        float v = 1./(1.+dot(q,q));
        return v*v;
      }
    ` +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      vec2 p = vPlate.xy;
      vec2 halfSize = vPlate.zw;
      vec2 edge = halfSize-abs(p);
      float aa = clamp(.54*max(fwidth(p.x),fwidth(p.y)),.002,.16);
      float fine = 1.-smoothstep(.018,.075,aa);
      float width = smoothstep(1.7,4.7,halfSize.x);
      float inset = .68 + .51*width;
      float face = min(min(edge.x-inset,edge.y-.48),
                       .707*(edge.x+edge.y-inset-1.08));
      float middle = smoothstep(-aa,aa,face);
      float rim = min(edge.x,edge.y);

      // Clip opposite corners on each armor plate. The darker gasket below
      // the chamfer keeps the joints readable under the raking highlights.
      vec2 span = 2.*max(vec2(.8),halfSize-vec2(inset,.48));
      vec2 pitch = span/max(vec2(1.),round(span/vec2(3.2,3.8)));
      vec2 panelUV = p/pitch+.5*round(span/pitch);
      vec2 tile = floor(panelUV);
      float shade = fract(dot(tile,vec2(.611,.271)));
      vec2 q = (fract(panelUV)-.5)*pitch;
      vec2 gap = .5*pitch-abs(q);
      float bevel = mix(.13,.31,step(0.,q.x*q.y));
      float seam = min(min(gap.x,gap.y),.707*(gap.x+gap.y-bevel));
      seam = min(seam,face);
      float joint = middle*(1.-smoothstep(.017-aa,.045+aa,seam));
      float chamfer = band(seam-.06,.017,aa)*middle*fine;
      float streak = texture2D(deckGrain,p*vec2(.036,.58)).r-.5;
      float grain = texture2D(deckGrain,p*.31).r-.5;
      float patina = texture2D(deckGrain,p*.013).r-.5;
      float polish = .18*grain+.31*streak+.17*patina;
      vec3 body = vec3(.008,.025,.060)*(1.+polish+.45*shade);
      body += vec3(.011,.026,.049)*band(face-.17,.078,aa);
      body = mix(vec3(.008,.015,.033),body,middle);
      body *= 1.-.84*joint;
      body += chamfer*vec3(.058,.096,.14)*(.86+.64*sign(q.y));

      // Recessed fasteners, socket rails and plated vias. Keep contrast low
      // across the centerline, with the brighter etchings at the margins.
      float hole = length(gap-.23);
      float bolt = band(hole,.07,aa)*middle*fine;
      body *= 1.-.91*bolt;
      body += vec3(.08,.14,.21)*band(hole,.038,aa)*fine*middle;
      // Gold-plated traces fan out into through-holes at staggered
      // intervals. Vary the tap location on consecutive rows.
      float lane = abs(q.y + (fract(tile.y*.382)-.5)*.4);
      float bend = clamp(1.88-edge.y,0.,.75)+clamp(1.24-lane,0.,.38);
      float trace = edge.x-inset-.35-bend;
      float stop = smoothstep(.82,.94,edge.y)*(1.-smoothstep(.25,.36,abs(trace)));
      float branch = .14*round(trace/.14);
      float lead = lane - (.45+1.85*branch);
      float lines = band(trace-branch,.022,aa)*smoothstep(-aa,aa,lead);
      float via = band(length(vec2(trace-branch,lead))-.058,.022,aa);
      float print = (lines+via)*stop*width*middle*fine;
      float data = pow(max(0.,cos(p.y*1.6+current*1.3+branch*11.)),12.);
      vec3 plating = mix(vec3(1.,.51,.19),vInk,.38);
      body += print*plating*.45;
      body += vec3(.064,.087,.134)*band(face-.075,.024,aa)*fine;

      // Tiny etched register labels on selected plates, with a matching
      // three-slash signal and a short row of unwired test contacts.
      vec2 label = q+.5*pitch-vec2(.66,.27);
      float mark = band(label.x+label.y*.47,.185,aa)*band(label.y,.102,aa);
      mark *= band(fract((label.x+label.y*.47)/.126)-.5,.29,aa/.126);
      float pads = band(q.y,.46,aa)*band(gap.x-.17,.073,aa);
      pads *= band(fract(q.y*7.)-.5,.24,aa*7.);
      body += vec3(.026,.046,.078)*(mark+pads)*middle*fine*step(.5,shade);
      float slots = band(edge.x-.69,.184,aa) * band(fract((p.y+.13*edge.x)*5.)-.5,.29,5.*aa);
      float shoulder = smoothstep(.36,.52,edge.x)*(1.-smoothstep(inset-.09,inset,edge.x));
      body += shoulder*(.021+.075*vInk);
      float cut = band(edge.x-.69,.22,aa) * band(fract((p.y+.13*edge.x)/2.8)-.5,.4,aa/2.8);
      float slit = band(edge.x-.69,.064,aa)*(1.-cut)*shoulder;
      body *= 1.-.68*cut*shoulder;
      body *= 1.-.79*slots*fine*shoulder;
      float stripe = band(edge.x-inset+.143,.059,aa)*width;
      float hatch = band(fract((edge.x+.56*edge.y)/.48)-.5,.20,aa/.48);
      float approach = band(edge.y-.35,.155,aa)*smoothstep(.58,.8,edge.x);
      float terminals = 1.-smoothstep(1.2,2.4,edge.x-inset);
      body += (.1+.22*vInk)*approach*terminals*hatch;
      diffuseColor.rgb = body;
      totalEmissiveRadiance += plating*(.074+.15*data)*print
        + vInk*(.21*stripe+.092*exp(-rim*3.1)+.67*slit*fine);

      // Reflect the broken strip lights above each rail and project local
      // emissive objects back onto their own deck using the mirrored eye.
      vec3 eye = cameraPosition-vDeck;
      vec2 slope = eye.xz/max(eye.y,.5);
      vec2 rack = p-1.82*slope;
      float margin = abs(rack.x)-halfSize.x-.15+polish*.32;
      float bars = .3+.7*band(fract(rack.y*.22)-.5,.29,.12);
      vec3 gleam = mix(vInk,vec3(.51,.81,1.),.29)*bars*
          (.041/(1.+margin*margin)+.082/(1.+margin*margin*18.));
      // Low graphics disables shadow maps. Leave the static gleam on
      // that path but compile out the per-light reflections.
      #ifdef USE_SHADOWMAP
      float occlusion = 0.;
      float reach = max(.01,length(slope));
      vec2 axis = slope/reach;
      for(int i=0; i<deckCount; i++){
        vec3 delta = deckLights[i].xyz-vDeck;
        if(deckLights[i].w<0.){
          float scale = max(-deckLights[i].w,.03);
          float sameDeck = 1.-smoothstep(.06,.61,abs(delta.y));
          vec2 offset = delta.xz / scale;
          float feet = pool(offset*.67)*sameDeck;
          occlusion=max(occlusion,feet);
          vec2 spill = offset+slope*.58;
          gleam += deckColors[i]*sameDeck*(.087*pool(spill*vec2(1.64,.72))+.039*feet);
          continue;
        }
        float falloff = smoothstep(-.18,.27,delta.y)*(1.-smoothstep(1.25,3.,delta.y));
        vec2 spot = delta.xz+slope*delta.y;
        spot.x += polish*.59;
        spot.y += polish*1.36;
        float glow = .092*pool(delta.xz*.87)+.54*pool(spot*vec2(2.7,.98));
        if (i==0 && deckLights[i].w==0.){
          // The underside of 07 is polished ceramic around an amber motor.
          vec2 shell = vec2(dot(spot,vec2(axis.y,-axis.x)),dot(spot,axis)/reach);
          float enamel = pool((max(abs(shell)-vec2(.45,.32),0.))*vec2(3.8,2.1));
          gleam += vec3(.132,.156,.205)*enamel*falloff;
          glow += pool(shell*vec2(2.,2.8))*.22;
        }
        // Project a frosted outline along the camera's azimuth. Fade
        // when viewed from above, where the edge-on ring disappears.
        if (deckLights[i].w > .5){
          vec2 uv = vec2(dot(spot,vec2(axis.y,-axis.x)),dot(spot,axis)/reach);
          float border = deckLights[i].w > 1.5 ? length(uv)-.56 : dot(abs(uv),vec2(.707))-.59;
          glow += .15*pool(vec2(border*6.,0.))*smoothstep(.45,1.35,reach);
        }
        gleam += deckColors[i]*glow*falloff;
      }
      #endif
      // Strip reflections grazing both shoulders and a long copper
      // streak where the sun glances down the street between buildings.
      vec2 reflected = slope + vec2(.09,.0) + vec2(polish*.24,0.);
      float west = smoothstep(.02,.74,reflected.x);
      float line = abs(abs(reflected.x)-.68);
      float reachSky = smoothstep(.75,2.6,-slope.y);
      gleam += mix(vec3(.05,.46,1.),vec3(1.,.37,.11),west)
             * (.094*pool(vec2(line*7.,0.))+.024)*reachSky;
      gleam += vec3(.35,.099,.022)*pool(vec2((reflected.x-.19)*4.,0.))*reachSky;
      totalEmissiveRadiance += gleam*middle*(1.+polish*1.4)*(1.-joint);
      `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      roughnessFactor += polish*.36+.19*joint-.09*chamfer+.065*(1.-middle)+.05*shade-.065*print;
    `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec2 slopeUV = sign(q)*step(gap,gap.yx);
      vec2 bump = slopeUV*chamfer*.52+vec2(grain*.027,polish*.084);
      bump += normalize(abs(gap-.23)+.001)*bolt*.32*sign(q);
      bump.x += .048*sign(trace-branch)*print;
      normal = normalize(normal + mat3(viewMatrix)*vec3(bump.x,0.,bump.y));
    `,
      )
      .replace(
        '#include <aomap_fragment>',
        `
      #include <aomap_fragment>
      // Occlusion from the canyon walls leaves a narrow strip of skylight.
      // Keep direct lights and the visible reflections of moving actors.
      reflectedLight.indirectSpecular *= vec3(.255,.36,.46)*(1.-.91*joint);
      reflectedLight.directSpecular *= 1.-.75*joint;
      #ifdef USE_SHADOWMAP
      reflectedLight.indirectSpecular *= 1.-.96*occlusion;
      reflectedLight.directSpecular *= 1.-.92*occlusion;
      reflectedLight.indirectDiffuse *= 1.-.94*occlusion;
      totalEmissiveRadiance *= 1.-.71*occlusion;
      #endif
    `,
      )
}
export function deckFace(
  group: T.Group,
  rim: T.Material,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
) {
  const surface = box(group, enamel, w, 0.13, d, x, y - 0.065, z, 0.05)
  const tint = (rim as T.MeshBasicMaterial).color
  const geo = surface.geometry
  const p = geo.getAttribute('position')
  const plate = new T.BufferAttribute(new Float32Array(p.count * 4), 4)
  const ink = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
  for (let i = 0; i < p.count; i++) {
    plate.setXYZW(i, p.getX(i), p.getZ(i), w / 2, d / 2)
    ink.setXYZ(i, tint.r, tint.g, tint.b)
  }
  geo.setAttribute('plate', plate)
  geo.setAttribute('ink', ink)
}

// Recessed cartridges under each landing. Coordinates live on the casing
// so the same machining follows a moving platform after batching.
export const cartridge = metal(0x1b2c4a, 0.53, 0.37)
cartridge.onBeforeCompile = (shader, renderer) => {
  localLights(shader, renderer)
  shader.uniforms.flow = clock
  shader.vertexShader =
    'attribute vec4 plate; varying vec4 socket;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsocket=plate;')
  shader.fragmentShader =
    'varying vec4 socket; uniform float flow;\n' +
    shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 uv = socket.xy;
      float aa = clamp(max(fwidth(uv.x),fwidth(uv.y)),.003,.17);
      float detail = 1.-smoothstep(.05,.17,aa);
      float width = socket.z;
      float h = socket.w;
      float side = width*.5-abs(uv.x);
      float vents = 1.-smoothstep(.18,.34,abs(fract(uv.x*4.)-.5));
      float grill = smoothstep(.22,.31,uv.y)*(1.-smoothstep(.53,.61,uv.y));
      float stripe = smoothstep(.23,.27,abs(fract((uv.x-sign(uv.x)*uv.y*.52)*1.48)-.5));
      float inset = smoothstep(.83,1.,side);
      vec3 brass = vec3(.67,.251,.041);
      diffuseColor.rgb *= 1.-.85*grill*vents*inset*detail;
      diffuseColor.rgb += stripe*grill*(1.-smoothstep(1.6,2.,side))*brass*detail;
      totalEmissiveRadiance += vec3(.21,.35,.72)*.23*exp(-16.*abs(uv.y-.18));
      // Tall supports carry banks of cache chips between the heat fins.
      if(h>2.){
        vec2 pitch=vec2(2.56,1.6);
        vec2 cell = vec2(uv.x,uv.y-.8)/pitch;
        vec2 d = (.5-abs(fract(cell)-.5))*pitch;
        float bevel = min(min(d.x,d.y),.707*(d.x+d.y-.34));
        float seed = fract(dot(floor(cell),vec2(.424,.369)));
        float lid = smoothstep(.18,.18+aa,bevel);
        float contact = 1.-smoothstep(.13,.21,d.x);
        float trace = 1.-smoothstep(.03,.055+aa,abs(bevel-.29));
        diffuseColor.rgb *= .32+lid*(.61+seed*.6);
        diffuseColor.rgb += (.12*trace + .41*contact*step(.5,fract(uv.y*5.)))*brass*detail;
        float lamps = smoothstep(.34,.42,d.y)*(1.-smoothstep(.72,.79,d.y));
        lamps *= 1.-smoothstep(.04,.085+aa,abs(d.x-.48));
        float on = smoothstep(.58,.93,cos(seed*31.+flow*.17));
        totalEmissiveRadiance += vec3(.045,.59,1.)*inset*lamps*(.06+.34*on)*detail;
        totalEmissiveRadiance += vec3(.02,.04,.16)*exp(-d.y*3.);
      }
    `,
    )
}

export function housing(
  group: T.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  r = 0,
) {
  const mesh = box(group, cartridge, w, h, d, x, y, z, r)
  const geo = mesh.geometry
  const p = geo.attributes.position
  const local = new T.BufferAttribute(new Float32Array(p.count * 4), 4)
  for (let i = 0; i < p.count; i++) {
    const front = Math.abs(geo.attributes.normal.getZ(i)) > 0.5
    local.setXYZW(i, front ? p.getX(i) : p.getZ(i), h * 0.5 - p.getY(i), front ? w : d, h)
  }
  geo.setAttribute('plate', local)
}
