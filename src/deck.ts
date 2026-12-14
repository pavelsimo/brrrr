import * as T from 'three'
import { box, metal, localLights } from './geometry.ts'

// Each enamel face keeps its own coordinates when the stage is batched.
// The same pattern scales from narrow pins to the dispatch platform.
const enamel = metal(0x224466, 0.37, 0.53)
enamel.onBeforeCompile = (shader, renderer) => {
  localLights(shader, renderer)
  const panel = 'varying vec4 vPlate; varying vec3 vInk;\n'
  shader.vertexShader =
    panel +
    'attribute vec4 plate; attribute vec3 ink;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvPlate = plate; vInk = ink;',
    )
  shader.fragmentShader =
    panel +
    `
      float band(float d, float width, float aa){
        return 1. - smoothstep(max(0.,width-aa), width+aa, abs(d));
      }
    ` +
    shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 p = vPlate.xy;
      vec2 halfSize = vPlate.zw;
      vec2 edge = halfSize-abs(p);
      float aa = clamp(.54*max(fwidth(p.x),fwidth(p.y)),.002,.16);
      float fine = 1.-smoothstep(.028,.12,aa);
      float width = smoothstep(1.7,4.7,halfSize.x);
      float inset = .68 + .51*width;
      float face = min(min(edge.x-inset,edge.y-.48),
                       .707*(edge.x+edge.y-inset-1.08));
      float side = smoothstep(.1,.42,edge.x)*(1.-smoothstep(-.06,.02,face));
      float middle = smoothstep(.15,.55,face);
      float lamp = exp(-max(0.,min(edge.x,edge.y))*1.74);

      // Recessed central panels with a polished chamfer and staggered seams.
      vec2 pitch = halfSize*2./max(vec2(1.),round(halfSize/vec2(1.9,1.58)));
      vec2 panelUV = (p+halfSize)/pitch;
      vec2 gap = abs(fract(panelUV+.5)-.5)*pitch;
      float seam = min(gap.x,gap.y);
      float chamfer = band(seam-.04,.012,aa);
      float shade = mod(floor(panelUV.x)+floor(panelUV.y),2.);
      float pocket = band(face,.033,aa);
      vec3 body = vec3(.023,.055,.119) + vInk*.043;
      body *= .68+.32*middle;
      body += side * (vec3(.007,.012,.023) + vInk*.19);
      body *= 1. - middle*shade*.063;
      body *= 1.-fine*middle*band(seam,.02,aa)*.53;
      body += middle*fine*chamfer*.033;
      body *= 1.-pocket*.75;
      body += band(face-.062,.016,aa)*fine*vec3(.066,.082,.103);

      // Twin traces bend in at the ends. Sloped hatching calls out the
      // takeoff lip while keeping the center free for hazards and rings.
      float bend = clamp(1.88-edge.y,0.,.66);
      float trace = edge.x-inset-.23-bend;
      float lines = band(trace,.018,aa) + band(trace-.14,.018,aa);
      float e = edge.x+.58*edge.y;
      float hatch = band(fract(e/.44)-.5,.19,aa/.44);
      float lip = smoothstep(.06,.13,edge.y)*(1.-smoothstep(.35,.38,edge.y));
      float terminals = smoothstep(.61,.72,edge.x)*(1.-smoothstep(inset+.63,inset+.75,edge.x));
      body += fine * width * lines * middle * (.05 + .049*vInk);
      body += lip * terminals * (.17+.39*vInk) * hatch;
      diffuseColor.rgb = body;
      totalEmissiveRadiance += vInk*(.092*lamp+.01*side+.024*lip);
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
