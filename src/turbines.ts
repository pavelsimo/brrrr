import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { box, bright, steel } from './geometry.ts'
import { roundedBox } from './batch.ts'

// Leave the transverse pipes and service road clear of the rotor housings.
export const coolantStations = [23, 59, 95, 131, 167]
let rotor: T.BufferGeometry

// One instanced draw for the cooling plant. Each impeller is an array of
// swept, pitched blades turning in a chamfered housing. The shroud, rotor
// and brushed cap share a local light reflected off the copper bus below.
function impeller() {
  const parts: T.BufferGeometry[] = []
  function part(geometry: T.BufferGeometry, kind: number) {
    geometry.deleteAttribute('uv')
    const ids = new Uint8Array(geometry.attributes.position.count).fill(kind)
    geometry.setAttribute('part', new T.BufferAttribute(ids, 1))
    parts.push(geometry)
  }
  part(roundedBox(2.28, 2.28, 0.59, 0.13).translate(0, 0, -0.443), 0)
  part(new T.TorusGeometry(1, 0.052, 8, 56), 1)
  part(new T.CylinderGeometry(1, 1, 0.15, 56, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.075), 1)
  for (let i = 0; i < 9; i++) {
    const blade = new T.PlaneGeometry(1, 1, 3, 7)
    const p = blade.attributes.position
    for (let n = 0; n < p.count; n++) {
      const u = p.getX(n),
        v = p.getY(n) + 0.5
      const angle = (i * Math.PI * 2) / 9 + 0.55 * v * v + u * (0.64 - 0.15 * v)
      const r = 0.25 + 0.68 * v
      p.setXYZ(n, r * Math.sin(angle), r * Math.cos(angle), -0.064 + u * 0.14 * v)
    }
    blade.computeVertexNormals()
    part(blade, 2)
  }
  part(new T.CylinderGeometry(0.268, 0.282, 0.21, 40).rotateX(Math.PI / 2), 3)

  return mergeGeometries(parts)
}

export function turbines(
  root: T.Group,
  clock: { value: number },
  blocks: T.Group,
  shell: T.Material,
  course: 'Tesla' | 'Ampere',
) {
  const chilled = course === 'Ampere'
  const banks = chilled
    ? coolantStations.flatMap((z) => [-19, 19].map((x) => [x, 4.65 + 0.05 * z, z, 3.75]))
    : [
        [18.1, 6.45, 30, 4.2],
        [-18.8, 4.4, 48, 3.8],
        [-18.8, 4.4, 61, 3.8],
        [19.6, 9, 92, 4.6],
        [-18, 8, 138, 4],
      ]
  const material = new T.ShaderMaterial({
    uniforms: { clock, lamp: { value: new T.Color(chilled ? 0x4bddff : 0xff8f39) } },
    vertexShader: `
      attribute float part;
      uniform float clock;
      centroid varying vec3 p,n;
      varying float surface, transmission;
      void main(){
        p = position;
        n = normal;
        surface = part;
        if(part==2.){
          float s = sign(instanceMatrix[3].x);
          float angle = clock*.055*s+float(gl_InstanceID);
          mat2 blade = mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          p.xy = blade*p.xy;
          n.xy = blade*n.xy;
        }
        vec4 view = modelViewMatrix*instanceMatrix*vec4(p,1.);
        transmission = 1.-smoothstep(54.,134.,length(view.xyz));
        gl_Position = projectionMatrix*view;
      }
    `,
    fragmentShader: `
      uniform vec3 lamp;
      centroid varying vec3 p,n;
      varying float surface, transmission;
      void main(){
        float r = length(p.xy);
        float heat = pow(clamp(.14-p.y,0.,1.16),3.);
        vec3 color = vec3(.008,.013,.043);
        if(surface<.5){
          float channel = max(abs(p.x),abs(p.y));
          color += vec3(.15,.16,.28)*max(0.,dot(n,vec3(-.69,.67,0.)));
          vec2 corner = abs(p.xy)-.866;
          float bolt = length(corner);
          color += lamp*(1.-smoothstep(.023,.045,bolt))*.42;
          color *= .18+.82*smoothstep(.045,.065,bolt);
          color += vec3(.024,.022,.049)*step(1.47,abs(p.x)+abs(p.y));
          color += lamp*step(1.05,channel)*step(channel,1.069)*.33;
          if(r<1.) color = .25*color+lamp*(.034+heat*1.19);
          if(p.z<-.16){
            float ribs = fract(16.*p.y);
            color *= .22+.78*smoothstep(.28,.44,ribs);
          }
        } else if(surface<1.5){
          color += lamp*(.078+1.1*pow(clamp(n.z,0.,1.),8.)+.63*heat);
        } else if(surface<2.5){
          float slope = dot(normalize(n.xy),normalize(p.xy));
          float edge = 1.-smoothstep(.0,.075,.94-r);
          color += vec3(.19,.16,.26)*max(0.,n.x*.7+n.y*.33);
          color += lamp*(.019+.38*heat+edge*.32)*(.94+slope);
          color += lamp*.22*pow(max(0.,1.-abs(n.y-.29)),6.);
          color *= .53+.47*smoothstep(.27,.65,r);
        } else {
          float glint = pow(abs(dot(normalize(p.xy),vec2(.6,.8))),6.);
          color += vec3(.19,.17,.24)*(.34+glint)+lamp*(.03+.4*heat);
          color += lamp*smoothstep(.226,.26,r)*.6;
          // Three slashes stamped into the cap, echoing the wordmark.
          float mark = abs(p.x-.32*p.y);
          float stamp = 1.-smoothstep(.013,.029,min(mark,abs(mark-.069)));
          color *= 1.-.86*stamp*(1.-smoothstep(.07,.087,abs(p.y)));
        }
        // Keep the distant plant in silhouette on the direct path too.
        gl_FragColor = vec4(mix(vec3(.026,.039,.096),color,transmission),1.);
        #include <colorspace_fragment>
      }
    `,
  })
  rotor ??= impeller()
  const array = new T.InstancedMesh(rotor, material, banks.length)
  const filament = bright(chilled ? 0x52ceff : 0xff8234, 1.33)
  banks.forEach(([x, y, z, size], i) => {
    const sign = Math.sign(x)
    const top = y - 1.14 * size
    const base = x + sign * 0.65
    box(blocks, shell, 1.82 * size, top + 16, 4.2, base, (top - 16) / 2, -z - 1.6)
    box(blocks, steel, 2 * size, 0.44, 4.6, base, top - 0.24, -z - 1.6)
    for (const side of [-1, 1]) {
      const rail = base + side * 0.86 * size
      box(blocks, steel, 0.48, top + 16, 0.55, rail, (top - 16) / 2, -z + 0.61)
      box(blocks, filament, 0.088, top + 14, 0.04, rail, (top - 17) / 2, -z + 0.9)
    }
    const pose = new T.Matrix4().makeRotationY(-sign * 0.52)
    array.setMatrixAt(i, pose.scale(new T.Vector3(size, size, size)).setPosition(x, y, -z))
  })
  root.add(array)
}
