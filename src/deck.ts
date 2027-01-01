import * as T from 'three'
import { roundedBox } from './batch.ts'
import type { Game } from './sim.ts'
import type { Sky } from './atmosphere.ts'
import { grating, machineLight } from './grating.ts'
import { shaftLights } from './turbines.ts'
import { add, metal, localLights } from './geometry.ts'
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
const fold = { value: 0 }
const deckSun = { value: new T.Vector4() }
const dial = { value: 0 }
const dials: Partial<Record<Game['level'], number>> = { hopper: 1, volta: 2, fermi: 3, blackwell: 4 }
export function deckTime(flow: number, sky: Sky, game: Game) {
  fold.value = game.tight
  dial.value = dials[game.level] ?? 0
  clock.value = flow
  const { r, g, b } = sky.radiance.value
  const power = 0.38 + 0.62 * sky.weather.value.w
  const sun = sky.daylight.value
  deckSun.value.set(r * power, g * power, b * power, sun.x / -sun.z)
}

export function updateDeckLights(hero: T.Group, coins: T.Group[], actors: Actors, threats: Threats) {
  count.value = 0
  function reflect(obj: T.Group, elevation: number, shape: 'lamp' | 'ring' | 'hazard', tint?: T.Color) {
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
    sources[i].set(x, y + elevation, z, shape === 'ring' ? 2 : shape === 'hazard' ? -obj.scale.x : 0)
    colors[i].copy(tint).multiplyScalar(1 - T.MathUtils.smoothstep(dist, 12 ** 2, 20 ** 2))
  }
  reflect(hero, 0.63, 'lamp', amber)
  reflect(actors.pupil, 0.41, 'lamp', blue)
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
export const grain = brushedMetal()

// The eye is on the +Z side of the plate when running into the sun.
// Stretch the solar image along the grain. The broader lobe on a rough
// plate is dimmer and bluer than on a freshly polished one.
const reflectedSky = `
  uniform vec4 deckSun;
  vec3 horizonGlint(vec2 slope, float polish, float satin) {
    float reach = smoothstep(.75,2.52,slope.y);
    float across = slope.x+deckSun.w*slope.y+polish*.35;
    float blur = .19+.34*satin;
    float light = blur*blur/(across*across+blur*blur);
    float warm = .058/(.058+across*across);
    float rail = abs(slope.x)-.76;
    float bar = .019/(.019+rail*rail);
    vec3 sunset = deckSun.rgb*(.18*light*(1.-satin*.63)+.126*warm*warm);
    return (sunset + vec3(.017,.05,.101)*bar)*reach*max(0.,1.+polish*1.52);
  }
`

// Use the same bounded set of local highlights and contact shadows on
// solid decks and working mechanisms. This runs in the surface pass.
export function deckReflections(shader: T.WebGLProgramParametersWithUniforms) {
  shaftLights(shader)
  shader.uniforms.deckSun = deckSun
  shader.uniforms.deckGrain = { value: grain }
  shader.uniforms.deckLights = { value: sources }
  shader.uniforms.deckColors = { value: colors }
  shader.uniforms.deckCount = count
  shader.fragmentShader =
    reflectedSky +
    `
      uniform sampler2D deckGrain;
      uniform vec4 deckLights[${sources.length}];
      uniform vec3 deckColors[${sources.length}];
      uniform int deckCount;
      float pool(vec2 q){
        float v = 1./(1.+dot(q,q));
        return v*v;
      }
      vec3 contacts(vec3 vDeck, vec2 slope, float polish, out float occlusion) {
        occlusion = 0.;
        vec3 gleam = vec3(0.);
        // Low graphics disables shadow maps. Leave the static gleam on
        // that path but compile out the per-light reflections.
        #ifdef USE_SHADOWMAP

        float reach = max(.01,length(slope));
        vec2 axis = slope/reach;
        for(int i=0; i<deckCount; i++){
          vec3 delta = deckLights[i].xyz-vDeck;
          if(delta.y < -.61 || delta.y > 3.) continue;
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
        return gleam;
      }
    ` +
    shader.fragmentShader
}

// Each enamel face keeps its own coordinates when the stage is batched.
// The same pattern scales from narrow pins to the dispatch platform.
const enamel = metal(0x224466, 0.62, 0.31)
enamel.onBeforeCompile = (shader, renderer) => {
  localLights(shader, renderer)
  shader.uniforms.current = clock
  shader.uniforms.fold = fold
  shader.uniforms.dial = dial
  deckReflections(shader)
  // Grate counts must agree across the whole lid, even at a rounding
  // boundary like Ada's 20 × 30 prismSocket. Swept decks still vary in width.
  const panel = `
    varying vec4 vPlate;
    varying vec3 vInk, vDeck;
    varying vec2 vTrim;
    flat varying vec2 vGrateSize;
  `
  shader.vertexShader =
    panel +
    'attribute vec4 plate; attribute vec4 ink;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vPlate = plate; vInk = ink.rgb; vTrim=vec2(ink.w,max(0.,normal.y));
      vGrateSize = abs(plate.zw);
      #ifdef USE_INSTANCING
      vDeck = (modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      #else
      vDeck = (modelMatrix*vec4(position,1.)).xyz;
      #endif
`,
    )
  shader.fragmentShader =
    panel +
    `
      uniform float current;
      uniform float fold, dial;
      float band(float d, float width, float aa){
        return 1. - smoothstep(max(0.,width-aa), width+aa, abs(d));
      }
      ${grating}
    ` +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      vec2 p = vPlate.xy;
      float finish = vTrim.x;
      #ifdef COPPER_DECK
      float route = floor((finish+.25)/32.);
      finish -= route*32.;
      #endif
      float grate = floor((finish+.25)*.5);
      vec2 halfSize = grate>.5 ? vGrateSize : abs(vPlate.zw);
      float serial = finish-grate*2.;
      bool disc = vPlate.z < 0.;
      float aa = clamp(.54*max(fwidth(p.x),fwidth(p.y)),.002,.16);
      float fine = 1.-smoothstep(.018,.075,aa);
      float width = smoothstep(1.7,4.7,halfSize.x);
      float inset = .61 + .55*width;
      vec2 edge = halfSize-abs(p);
      float rim = min(edge.x,edge.y);
      float face = min(min(edge.x-inset,edge.y-.60),.707*(edge.x+edge.y-inset-1.22));
      vec2 inward = edge.x-inset < edge.y-.60 ? vec2(1.,0.) : vec2(0.,1.);
      if (disc) {
        rim = halfSize.x-length(p);
        face = rim-.82;
        inward = abs(p)/max(.001,length(p));
      }
      float middle = smoothstep(-aa,aa,face);

      // Stamp separate armour panels into the tray. Vary the width of
      // the blanks and the direction of their finish between production runs.
      vec2 span = 2.*max(vec2(.8),halfSize-vec2(inset,.60));
      vec2 cells = max(vec2(1.),round(span/vec2(3.35+serial*1.35,4.8-serial)));
      // Stamp a single structural collar around each inspection cover.
      if(grate>.5) cells=vec2(1.,max(1.,round(span.y/8.5)));
      vec2 pitch = span/cells;
      vec2 panelUV = p/pitch+.5*cells;
      vec2 tile = floor(panelUV);
      float shade = fract(dot(tile,vec2(.611,.271))+serial);
      vec2 q = (fract(panelUV)-.5)*pitch;
      vec2 gap = .5*pitch-abs(q);
      float bevel = mix(.16,.37,step(0.,q.x*q.y));
      float seam = min(min(gap.x,gap.y),.707*(gap.x+gap.y-bevel));
      vec2 bevelDir = sign(q)*step(gap,gap.yx);
      if (disc || face < seam) {
        seam = face;
        bevelDir = sign(p)*inward;
      }
      float joint = middle*(1.-smoothstep(.015-aa,.05+aa,seam));
      float chamfer = band(seam-.087,.049,aa)*middle;
      vec2 brush = p + vec2(serial*12.,0.);
      float streak = texture2D(deckGrain,brush*vec2(.023,.33)).r-.5;
      float grain = texture2D(deckGrain,brush*.19).r-.5;
      float patina = texture2D(deckGrain,brush*vec2(.007,.018)).r-.5;
      float polish = .21*grain+.41*streak+.17*patina;
      float satin = mix(shade,serial,.45);
      vec3 body = mix(vec3(.016,.043,.082),vec3(.096,.144,.202),satin*satin);
      #ifdef HAULER
      // The load carries a painted chip, with a quiet centre and exposed
      // copper contacts along the rim of the package.
      body = diffuse * (.64+.47*satin);
      #ifdef WATER_BLOCK
        // Acrylic lid over paired milled channels, with a bank of exposed
        // copper microfins either side of the direction marker.
        vec2 ap = abs(p);
        vec2 boxEdge = ap - halfSize + vec2(2.42,1.88);
        float arc=length(max(boxEdge,0.))+min(0.,max(boxEdge.x,boxEdge.y));
        float conduit = arc-.52;
        float bed=band(conduit,.49,aa)*middle;
        float seal=band(abs(conduit)-.306,.041,aa);
        float split=band(conduit,.053,aa);
        float trench = bed*band(conduit,.259,aa)*(1.-split);
        float fin=band(arc+.21,.225,aa)*smoothstep(1.34,2.38,ap.y);
        float rake=band(fract(p.x*6.)-.5,.34,aa*6.);
        body=mix(body,vec3(.32,.107,.038)*(.13+.81*rake),fin);
        body=mix(body,vec3(.008,.025,.048),bed);
        body+=vec3(.14,.21,.23)*seal;
        body+=vec3(.09,.072,.054)*split;
        float run = atan(p.y,p.x)*6.+current*.35;
        float pulse = pow(.5+.5*cos(run),5.);
        totalEmissiveRadiance+=vec3(.001,.42,.76)*(trench*(.25+.64*pulse)+.037*bed);
        vec2 notch=vec2(halfSize.x-2.34,halfSize.y-1.81);
        float lengthToPort=length(ap-notch);
        float sealCap=band(lengthToPort,.46,aa);
        body=mix(body,vec3(.018,.035,.057),sealCap);
        body+=vec3(.61,.38,.147)*band(lengthToPort-.35,.042,aa);
        totalEmissiveRadiance+=vec3(.044,.69,1.2)*band(lengthToPort-.21,.046,aa);
      #endif
      #endif
      #ifdef COPPER_DECK
      body = mix(vec3(.16,.034,.021),vec3(.57,.154,.049),satin);
      #endif
      body *= (1.+polish);
      body *= smoothstep(-.12,.13,seam);
      body *= 1.-.91*joint;
      body += chamfer*vec3(.12,.17,.22)*(.78+.36*bevelDir.y);

      // The central running surface stays quiet. Keep test pads, bolts and
      // fine copper traces close to the milled edges of the plate.
      float hole = length(gap-.28);
      float bolt = band(hole,.088,aa)*middle*fine;
      float print = 0.;
      float data = 0.;
      vec3 plating = mix(vec3(1.,.51,.19),vInk,.38);
      if (!disc && grate<.5) {
        body *= 1.-.94*bolt;
        body += vec3(.12,.18,.24)*band(hole,.043,aa)*fine*middle;
        float lane = abs(q.y + (fract(tile.y*.382)-.5)*.4);
        float bend = clamp(1.88-edge.y,0.,.75)+clamp(1.24-lane,0.,.38);
        float trace = edge.x-inset-.39-bend;
        float stop = smoothstep(.94,1.1,edge.y)*(1.-smoothstep(.24,.35,abs(trace)));
        float branch = .14*round(trace/.14);
        float lead = lane - (.45+1.85*branch);
        float lines = band(trace-branch,.022,aa)*smoothstep(-aa,aa,lead);
        float via = band(length(vec2(trace-branch,lead))-.058,.022,aa);
        print = (lines+via)*stop*width*middle*fine;
        data = pow(max(0.,cos(p.y*1.6+current*1.3+branch*11.)),12.);
        body += print*plating*.40;
        vec2 label = q+.5*pitch-vec2(.86,.30);
        float mark = band(label.x+label.y*.47,.185,aa)*band(label.y,.102,aa);
        mark *= band(fract((label.x+label.y*.47)/.126)-.5,.29,aa/.126);
        body += vec3(.056,.076,.098)*mark*middle*fine*step(.5,shade);
      } else {
        bolt = 0.;
        body += vec3(.043,.061,.084)*band(face-.18,.028,aa);
      }

      vec3 eye = cameraPosition-vDeck;
      vec2 slope = eye.xz/max(eye.y,.5);
      vec4 well=vec4(0.);
      float grateMask=0.;
      if (grate>.5 && vTrim.y>.99 && face>0.) {
        grating(p,halfSize,grate,slope,aa,polish+.32*patina,body,joint,
                chamfer,bevelDir,satin,well,grateMask);
      }
      // Sand-cast shoulder, bright-cut outer radius and sunken ventilation
      // slots. A continuous landing light wraps the near lip, with shorter
      // repeaters along the flanks so it reads even at a shallow angle.
      float contour = vTrim.y;
      float flank = edge.x / inset;
      float along = p.y;
      float ends = edge.y;
      float nose = edge.y;
      float corner = edge.x;
      if (disc) {
        flank = rim/.82;
        along = atan(p.x,p.y+.00001)*halfSize.x;
        ends = 2.;
        nose = rim;
        corner = 2.;
      }
      float armor = smoothstep(-.04-aa,.015+aa,-face);
      float boundary = band(face+.035,.064,aa);
      float lip = 1.-smoothstep(.12,.2,rim);
      float tool = 1.-smoothstep(.08,.14,abs(flank-.53));
      float cap = 1.-smoothstep(1.4,1.55,ends+flank*.43);
      float channel = band(flank-.55,.22,aa)*(1.-cap);
      float latch = band(fract(along*.225+serial)-.5,.30,.028+aa*.22);
      float grille = band(fract((along+flank*.14)*3.9)-.5,.29,aa*3.9);
      vec2 key = vec2(edge.x-min(.58,inset*.60),ends-.63);
      float socket = band(length(key),.164,aa);
      float screw = band(length(key),.114,aa)*(1.-.94*band(key.x+.59*key.y,.028,aa)*fine);
      float jointLine = ends+.43*flank-1.48;
      float collar = band(jointLine,.042,aa)*(1.-smoothstep(.76,1.,flank));
      float guard = cap*band(flank-.59,.33,aa);
      float ribs = band(ends-1.02,.16,aa)*band(fract((ends+flank*.43)*6.5)-.5,.25,aa*6.5);
      vec3 alloy = mix(vec3(.106,.195,.32),vec3(.46,.51,.56),serial);
      #ifdef COPPER_DECK
      alloy = mix(vec3(.017,.077,.089),vec3(.056,.178,.192),serial);
      #endif
      #ifdef HAULER
        alloy=vec3(.063,.093,.132);
        float contact = band(fract(along*1.72)-.5,.27,aa*1.72)*band(flank-.85,.063,aa);
        alloy += vec3(.88,.47,.13)*contact;
      #endif
      vec3 metalTrim = alloy*(.97+.19*polish+.07*vInk);
      metalTrim *= 1.-.85*channel;
      metalTrim *= 1.-.88*channel*grille*fine;
      metalTrim *= .67+.33*cap;
      metalTrim += guard*(.11+.045*vInk);
      metalTrim *= 1.-.88*max(collar,guard*ribs*fine);
      metalTrim *= 1.-.91*socket;
      metalTrim += vec3(.38,.47,.54)*screw;
      metalTrim = mix(metalTrim,vec3(.48,.57,.67),lip);
      metalTrim *= .40+.60*contour;
      #ifdef COPPER_DECK
      metalTrim = mix(metalTrim,vec3(.78,.32,.11),lip);
      // The bus physically narrows to the two-file Gather formation, then
      // fans out after the byte. Match the pitch at both sides of the gap.
      if (route>.5) {
        bool exitLane = route>2.5;
        float reach = halfSize.y+(exitLane ? -p.y : p.y);
        float spread = route==2. ? 0. : clamp(reach-1.6,0.,halfSize.x-inset-1.99);
        float track = abs(p.x)-1.12-spread;
        float signal = exitLane ? 1.-fold : fold;
        float pulse = pow(max(0.,cos((vDeck.z+current)*.57)),8.);
        float ribbon = band(track,.13,aa);
        float rails = band(abs(track)-.31,.038,aa);
        float mask = band(track,.42,aa);
        float live = ribbon*middle*contour;
        body *= 1.-.91*mask;
        body += vec3(.96,.54,.16)*rails;
        totalEmissiveRadiance += vec3(.046,.91,.72)*live*(.50+.70*signal+.86*pulse)
          + vec3(.94,.44,.10)*rails*middle*contour*(.26+.48*pulse);
      }
      #endif
      // Etch the inboard part of the annulus only. Direction marks,
      // gold spring targets and the playable rim remain unobstructed.
      if(disc && dial>.5 && halfSize.x>2.6 && contour>.98){
        float a=atan(p.y,p.x+.00001);
        float r=length(p);
        float fibre=band(rim-1.30,.42,aa);
        float wire=band(rim-1.,.026,aa);
        vec3 glow=vInk;
        float charge=.45;
        if(dial<1.5){
          float major=band(sin(6.*a)*r/6.,.074,aa);
          float tick=band(sin(30.*a)*r/30.,.021,aa);
          wire+=fibre*(major+tick*step(rim,1.24)*fine);
          charge+=pow(max(.0,cos(a+current*.051)),6.);
        }else if(dial<2.5){
          float coil=fract(3.2*rim+a*.159155)-.5;
          wire+=fibre*band(coil,.24,aa*3.2);
          glow=mix(vec3(.94,.31,.06),vec3(.16,.97,.74),fold);
          charge+=fold*(.52+.46*cos(4.*a+current*.43));
        }else if(dial<3.5){
          float meter=.31+.23*cos(floor(a*12.)*7.9+current*.41);
          wire+=band(fract(a*12.)-.5,.29,aa*3.)*fibre*step(rim,1.06+meter);
        }else{
          wire+=band(rim-1.43+.22*sin(2.*a),.04,aa);
          charge+=pow(max(.0,cos(2.*a+current*.13)),16.);
        }
        wire=clamp(wire,0.,1.)*(1.-armor);
        body*=1.-.78*wire;
        totalEmissiveRadiance+=glow*wire*charge*.8;
      }
      body = mix(body,metalTrim,armor);
      body *= 1.-.91*boundary;

      float sideLight = tool*channel*(1.-latch);
      float lamp = band(nose-.29,.112,aa)*smoothstep(.74,.87,corner);
      float gasket = band(nose-.29,.202,aa)*smoothstep(.68,.77,corner);
      float terminals = smoothstep(.95,1.08,corner)*(1.-smoothstep(1.47,1.56,corner));
      float brightEdge = disc ? .92 : (p.y > 0. ? 1. : .53);
      float lens = max(sideLight,lamp*brightEdge);
      // A sliver of the same light is visible across a rising jump even
      // when the landing surface is edge-on to the camera.
      float running = smoothstep(.68,.84,corner)*(1.-smoothstep(.006,.026,nose));
      running *= (1.-contour)*brightEdge;
      if(disc) {
        float stop = smoothstep(.065,.105,abs(fract(along*.64)-.5));
        lens *= .46+.54*stop;
        running *= stop;
      }
      body *= 1.-.94*gasket;
      diffuseColor.rgb = body;
      totalEmissiveRadiance += plating*(.045+.15*data)*print
        + vInk*(lens*(1.33+.63*terminals)+.060*exp(-rim*3.6)+.46*running)
        + vec3(.34,.36,.38)*lens*terminals;

      // Reflect the broken strip lights above each rail and project local
      // emissive objects back onto their own deck using the mirrored eye.
      vec2 rack = p-1.82*slope;
      float margin = abs(rack.x)-halfSize.x-.15+polish*.32;
      float bars = .3+.7*band(fract(rack.y*.22)-.5,.29,.12);
      vec3 gleam = mix(vInk,vec3(.51,.81,1.),.29)*bars*
          (.041/(1.+margin*margin)+.082/(1.+margin*margin*18.));
      float occlusion;
      gleam += contacts(vDeck,slope,polish,occlusion);
      // Strip reflections grazing both shoulders and a long sunlit
      // streak where the sun glances down the street between buildings.
      gleam += horizonGlint(slope,polish,satin);
      totalEmissiveRadiance += gleam*middle*(.78+.54*satin+polish*1.8)*(1.-joint)*(1.-chamfer*.77);
      `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      roughnessFactor = mix(.24+.225*satin+.55*polish+.22*joint-.12*chamfer-.067*print,
                            .32+.17*channel-.13*lip+.13*polish,armor);
      roughnessFactor = clamp(roughnessFactor,.18,.72);
    `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec2 bump = bevelDir*chamfer*.34+vec2(grain*.041,polish*.095);
      #ifdef WATER_BLOCK
      bump+=.24*sign(conduit)*seal*sign(p)*step(boxEdge.yx,boxEdge);
      #endif
      bump += normalize(abs(gap-.28)+.001)*bolt*.32*sign(q);
      bump -= inward*sign(p)*band(face+.14,.072,aa)*.35;
      bump.x -= sign(p.x)*sign(flank-.55)*band(abs(flank-.55)-.22,.056,aa)*armor*(1.-cap)*.38;
      bump.y -= sign(p.y)*sign(nose-.29)*band(abs(nose-.29)-.18,.047,aa)*.39;
      normal = normalize(normal + mat3(viewMatrix)*vec3(bump.x,0.,bump.y)*contour);
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      #ifdef COPPER_DECK
      // Compress sun glints on the running surface so the little white
      // shells and their shadows still separate on the brightest panel.
      outgoingLight /= 1.+.56*max(0.,outgoingLight.r-.36)*middle;
      #endif
      if(grateMask>0.){
        // Roll off sun glare on the tiny punched lands. Cast shadows
        // still read across the sheet even over the warmest motor poles.
        float peak = max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
        outgoingLight /= 1.+.57*peak*grateMask;
        outgoingLight = mix(outgoingLight,well.rgb*(1.-occlusion*.62),well.a);
      }
      #include <opaque_fragment>
      `,
      )
      .replace(
        '#include <aomap_fragment>',
        `
      #include <aomap_fragment>
      // Occlusion from the canyon walls leaves a narrow strip of skylight.
      // Keep direct lights and the visible reflections of moving actors.
      reflectedLight.indirectSpecular *= mix(vec3(.39,.49,.59),vec3(.91,.97,1.),armor)*(1.-.91*joint);
      float cavity = 1.-.94*max(max(boundary,gasket),max(max(collar,socket)*armor,channel*.81));
      reflectedLight.indirectSpecular *= cavity;
      reflectedLight.directSpecular *= cavity;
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

function paintedFace(color: number, defines: Record<string, number>) {
  const mat = metal(color, 0.52, 0.31)
  mat.defines = { ...mat.defines, ...defines }
  mat.onBeforeCompile = enamel.onBeforeCompile
  return mat
}

const finishes = {
  copper: paintedFace(0xdc7035, { COPPER_DECK: 1 }),
  casting: paintedFace(0xff7627, { HAULER: 1 }),
  waterBlock: paintedFace(0x332f3b, { HAULER: 1, WATER_BLOCK: 1 }),
}
export type Finish = keyof typeof finishes

export const lidInset = 0.19

// Sweep a short rolled edge around a rounded rectangle. The flat face and
// the radii share vertices, so grazing highlights travel around the corners.
// Keep the highest point exactly at the simulated landing height.
export function deckBlank(w: number, d: number, profile: 'lid' | 'machine' | 'badge', disc = false) {
  const badge = profile === 'badge'
  const casing = profile === 'machine'
  const pos: number[] = [],
    normals: number[] = [],
    indices: number[] = []
  // A tighter corner folds the top ring back on itself on narrow stair treads.
  const radius = disc ? w / 2 : Math.max(lidInset, Math.min(0.69, d * 0.41, w * 0.12))
  const steps = disc ? (badge ? 8 : 12) : casing || badge ? 1 : 3
  const n = 4 * (disc ? steps : steps + 1)
  // Inset, drop, normal angle from vertical
  for (const [inset, drop, tilt] of badge
    ? [
        [0.12, 0, 0],
        [0.02, 0.14, 1.2],
        [0, 0.32, Math.PI / 2],
      ]
    : [
        [lidInset, 0, 0],
        [0.085, 0.019, 0.37],
        [0.022, 0.067, 0.96],
        [0, 0.136, Math.PI / 2],
        [0, 0.255, Math.PI / 2],
        [0.058, 0.32, 2.38],
        ...(casing
          ? [
              [0.12, 0.34, Math.PI / 2],
              [0.12, 1.1, Math.PI / 2],
              [0.2, 1.2, Math.PI],
            ]
          : []),
      ]) {
    const row = pos.length / 3
    for (let i = 0; i < n; i++) {
      const corner = Math.floor(i / (n / 4))
      const a = ((corner + (i % (n / 4)) / steps) * Math.PI) / 2
      const x = Math.cos(a),
        z = Math.sin(a)
      pos.push(
        (w / 2 - radius) * (corner === 0 || corner === 3 ? 1 : -1) + (radius - inset) * x,
        -drop,
        (d / 2 - radius) * (corner < 2 ? 1 : -1) + (radius - inset) * z,
      )
      normals.push(x * Math.sin(tilt), Math.cos(tilt), z * Math.sin(tilt))
      const j = (i + 1) % n
      if (row) indices.push(row + i - n, row + j - n, row + i, row + i, row + j - n, row + j)
      else if (i > 0 && j) indices.push(0, j, i)
    }
  }
  const last = pos.length / 3 - n
  for (let i = 1; i < n - 1; i++) indices.push(last, last + i, last + i + 1)
  return new T.BufferGeometry()
    .setIndex(indices)
    .setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    .setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
}

export function deckFace(
  group: T.Group,
  rim: T.MeshBasicMaterial,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  id = 'runway',
  disc = false,
  grate = 0,
  paint?: Finish,
) {
  const geo = deckBlank(w, d, 'lid', disc)
  const surface = new T.Mesh(geo, paint ? finishes[paint] : enamel)
  surface.position.set(x, y, z)
  group.add(surface)
  // Local coordinates and a stable finish travel with each moving platform.
  let serial = 0
  for (const c of id) serial = (serial * 31 + c.charCodeAt(0) * 137) % 509
  // Reserve two units per grate so interpolating the finish can never select another layout.
  // A block of 32 covers all ten grate patterns, including the solid lid.
  const route = paint === 'copper' ? ['buffer', 'byte', 'runout'].indexOf(id) + 1 : 0
  finishPlate(geo, disc ? -w : w, d, rim.color, 32 * route + 2 * grate + serial / 509)
}

// The sign of the width distinguishes circles from rectangles on a batched lid.
function finishPlate(geo: T.BufferGeometry, w: number, d: number, tint: T.Color, variant: number) {
  const p = geo.getAttribute('position')
  const plate = new T.BufferAttribute(new Float32Array(p.count * 4), 4)
  const ink = new T.BufferAttribute(new Float32Array(p.count * 4), 4)
  for (let i = 0; i < p.count; i++) {
    plate.setXYZW(i, p.getX(i), p.getZ(i), w / 2, d / 2)
    ink.setXYZW(i, tint.r, tint.g, tint.b, variant)
  }
  geo.setAttribute('plate', plate)
  geo.setAttribute('ink', ink)
}

// Route symbols are milled into a dark, chamfered insert. The light lives
// in the grooves, so even the wide launch pads have a continuous falloff
// against the metal at every camera angle.
function insertMaterial() {
  const mat = metal(0xffffff, 0.53, 0.36)
  mat.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    const panel = 'varying vec4 vBadge, vMark;\n'
    shader.vertexShader =
      panel +
      'attribute vec4 plate, ink;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBadge=plate; vMark=ink;`,
      )
    shader.fragmentShader =
      panel +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec2 p = vBadge.xy;
      vec2 size = vBadge.zw;
      vec2 uv = abs(p)/size;
      vec2 edge = size-abs(p);
      float rim = min(min(edge.x,edge.y),.707*(edge.x+edge.y-.46));
      float aa = clamp(.56*max(fwidth(p.x),fwidth(p.y)),.002,.13);
      if (vMark.a > 3.5) {
        rim = size.x-length(p);
        uv *= 1.22;
      }
      float bezel = step(.5,vMark.a)*smoothstep(.038-aa,.052+aa,rim)*(1.-smoothstep(.096-aa,.12+aa,rim));
      float plate = vMark.a<.5 ? 1. : smoothstep(.15-aa,.22+aa,rim);
      // A paired slider points along its tracks. The two sets of arrowheads
      // terminate either side of the centre spindle, never across each other.
      bool slider = vMark.a > .5 && vMark.a < 2.5;
      bool pulse = vMark.a > 2.5 && vMark.a < 3.5;
      vec2 q = vec2(uv.x,sign(p.y)*uv.y);
      if (slider) q = vec2(uv.y,(uv.x-.5)*(vMark.a>1.5 ? 2. : -2.));
      float row = q.y - (q.x-.37)*(pulse ? .85 : .73);
      float id = clamp(round(row/.446),-1.,1.);
      if(slider) id = row>0. ? .50:-.50;
      float across = row-id*.446;
      vec2 delta = vec2(q.x-(slider ? .64:.72),abs(across)-.098);
      float glyph = min(max(delta.x,delta.y),0.)+length(max(delta,0.));
      float soft = clamp(.54*fwidth(glyph),.003,.16);
      float trench = 1.-smoothstep(.05-soft,.079+soft,glyph);
      float lens = 1.-smoothstep(-soft,soft,glyph);
      float cut = smoothstep(.048-soft,.069+soft,glyph)*(1.-smoothstep(.087-soft,.11+soft,glyph));
      float shaft = length(p);
      float notch = slider ? smoothstep(.13-aa,.17+aa,shaft)*(1.-smoothstep(.23-aa,.28+aa,shaft)) : 0.;
      if (slider) notch += .48*(1.-smoothstep(.01,.027,uv.x))*smoothstep(.29,.34,shaft);
      // Ordinary direction marks expose the deck between the milled cuts.
      if(vMark.a<.5 && glyph>.126) discard;
      vec3 light = vMark.rgb*diffuseColor.rgb;
      float halo = .108*exp(-max(0.,glyph)*13.);
      vec3 backing = vec3(.016,.036,.069)*(.54+.46*plate)*(1.-.91*trench);
      backing += vec3(.36,.43,.48)*(bezel+.55*notch+.54*cut*(.7+.3*sign(across)));
      diffuseColor.rgb = backing;
      float power = (slider ? 1.04 : .85-.28*id)*(pulse ? 1.32:1.);
      if(slider) power *= .85-.24*id;
      totalEmissiveRadiance += light*plate*(power*lens+halo)
        + vec3(.28,.29,.30)*lens*(1.-smoothstep(.0,.08,abs(across)))*max(0.,-id);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
      roughnessFactor += .10*plate-.15*bezel-.25*cut;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
      vec2 groove = vec2(-.49*sign(p.x),1.);
      if (slider) groove=vec2(sign(p.x)*(vMark.a>1.5 ? 1.:-1.),-.49*sign(p.y));
      normal = normalize(normal - mat3(viewMatrix)*vec3(groove.x,0.,groove.y)*cut*sign(across)*.43);`,
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
      float mask = (.20+.72*max(bezel,cut)+.32*plate)*(1.-.85*trench);
      reflectedLight.indirectSpecular *= mask;
      reflectedLight.directSpecular *= mask;`,
        )
  }
  return mat
}
const guides = insertMaterial()
const symbols = { forward: 0, slide: 1, pinch: 2, pulse: 3, spring: 4 }

export function inlay(
  group: T.Group,
  x: number,
  y: number,
  z: number,
  angle: number,
  color: T.Color,
  symbol: keyof typeof symbols = 'forward',
  w = 3.12,
  d = 3.04,
) {
  const mat = symbol === 'pulse' ? insertMaterial() : guides
  const geo =
    symbol === 'forward'
      ? new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
      : deckBlank(w, d, 'badge', symbol === 'spring')
  finishPlate(geo, w, d, color, symbols[symbol])
  const insert = new T.Mesh(geo, mat)
  const height = symbol === 'pulse' ? 0.165 : 0.039
  insert.position.set(x, y + height, -z)
  insert.scale.y = (height + 0.02) / 0.32
  insert.rotation.y = angle
  group.add(insert)
  return mat
}

// Recessed cartridges under each landing. Coordinates live on the casing
// so the same machining follows a moving platform after batching.
export const cartridge = metal(0x1b2c4a, 0.53, 0.37)
cartridge.onBeforeCompile = (shader, renderer) => {
  localLights(shader, renderer)
  shaftLights(shader)
  shader.uniforms.flow = clock
  shader.vertexShader =
    'attribute vec4 plate; varying vec4 socket;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsocket=plate;')
  shader.fragmentShader =
    'varying vec4 socket; uniform float flow;\n' +
    machineLight +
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
      if(h<0.){
        // Negative height marks the recessed edge of a grated deck.
        // Match the visible coils to the light through the walking surface.
        vec3 lamp = machineLight(machineType(-h));
        vec2 mesh = uv*vec2(4.,4.62);
        mesh.x += .5*mod(floor(mesh.y),2.);
        float d = length(fract(mesh)-.5);
        float open = 1.-smoothstep(.332-aa*2.2,.36+aa*2.2,d);
        open = mix(.38,open,detail);
        float slot = 1.-smoothstep(.36,.44+aa,abs(uv.y-.64));
        float wire = abs(fract(uv.x*.47+.5)-.5);
        float heat = 1.-smoothstep(.14,.41,wire);
        float flowLight = .5+.5*cos(uv.x*1.12+flow*.18);
        float light = .078+.33*heat+.13*flowLight;
        float contact = exp(-12.*abs(uv.y-.93));
        diffuseColor.rgb = mix(vec3(.096,.14,.21),vec3(.029,.05,.077),slot);
        diffuseColor.rgb *= (1.-.91*open*slot)*smoothstep(.0,.54,uv.y);
        totalEmissiveRadiance = lamp*light*(.06+.90*slot*open+.17*contact);
      }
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
  grate = 0,
) {
  const geo = r ? roundedBox(w, h, d, r) : new T.BoxGeometry(w, h, d)
  add(group, new T.Mesh(geo, cartridge), x, y, z)
  const p = geo.attributes.position
  const local = new T.BufferAttribute(new Float32Array(p.count * 4), 4)
  for (let i = 0; i < p.count; i++) {
    const front = Math.abs(geo.attributes.normal.getZ(i)) > 0.5
    local.setXYZW(i, front ? p.getX(i) : p.getZ(i), h * 0.5 - p.getY(i), front ? w : d, grate ? -grate : h)
  }
  geo.setAttribute('plate', local)
}

// A swept landing uses the same brushed metal, recesses, shadowing and
// reflections as flat lids. Give each scanline its own local half-width.
export function sweptFinish(paint?: Finish) {
  return paint ? finishes[paint] : enamel
}
export function sweptPlate(
  geo: T.BufferGeometry,
  d: number,
  tint: T.Color,
  rows: { x: number; w: number }[],
  cols: number,
  z: number,
  id: string,
) {
  const route = ['buffer', 'byte', 'runout'].indexOf(id) + 1
  finishPlate(geo, 1, d, tint, route * 32)
  const { plate, position } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const row = rows[Math.floor(i / (cols + 1))]
    plate.setXYZW(i, position.getX(i) - row.x, position.getZ(i) + z, row.w / 2, d / 2)
  }
}
