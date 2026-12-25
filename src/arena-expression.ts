import * as T from 'three'
import type { Boss } from './boss.ts'
import type { Level } from './levels.ts'

// Keep the little mechanisms rigid through batching. The sign names the
// side, the magnitude identifies the linkage. ink survives batch(...,'faces').
const lens = 1,
  iris = 2,
  brow = 3,
  jaw = 4,
  ear = 5,
  knuckle = 6,
  barrel = 7,
  arm = 8,
  key = 9
export function tagMechanisms(model: T.Object3D, level: Level) {
  function linkage(mesh: T.Mesh, head: boolean) {
    const { x, y, z } = mesh.position
    const name = mesh.name
    const material = Array.isArray(mesh.material) ? '' : mesh.material.name
    if (!head) {
      if ((level === 'blackwell' || level === 'pascal') && y < -1.78 && z > 1) return knuckle
      return z > 2.15 && Math.abs(y + 0.58) < 0.12 ? barrel : arm
    }
    if (level === 'ampere' && y > 1.65) return ear
    if (level === 'fermi' && /Ebony|Ivory/.test(name)) return key
    if (y < -1.25 && Math.abs(x) < 1 && z > 0.18) return jaw
    if (Math.abs(y) > 1.05 || z < 1.6) return 0
    if (
      /Arch|Brow|Swell/.test(name) ||
      (y > 0.55 && z > 1.82 && (material === 'Gilt' || material === 'Ceramic'))
    )
      return brow
    if (
      (material === 'Visor' && z > 1.93) ||
      (material === 'Hot pixel' && level !== 'fermi' && level !== 'tesla')
    )
      return iris
    if (material === level + ' glow' || material === 'Hot pixel' || material === 'Lens') return lens
    return 0
  }
  if (level === 'tesla') {
    // Replace the narrow LEDs with individual round instrument lenses.
    const mask = model.getObjectByName('teslaHead')!
    for (const node of mask.children.slice()) {
      if (!(node instanceof T.Mesh)) continue
      if (/Pulse|Sightline/.test(node.name)) mask.remove(node)
      if (/Surge[ _]eye/.test(node.name)) {
        node.geometry = new T.SphereGeometry(0.61, 16, 10)
        node.scale.set(1.13, 1, 0.34)
        node.rotation.set(0, 0, 0)
        node.position.y = 0
      }
      if (node.name.includes('Brow')) node.position.y = 0.79
    }
  }
  if (level === 'turing' || level === 'kepler') {
    const mask = model.getObjectByName(level + 'Head')!
    const moth = level === 'turing'
    for (const node of mask.children.slice()) {
      if (!(node instanceof T.Mesh)) continue
      const { x, y, z } = node.position
      const material = node.material.name
      if (y < -1.25 || (moth && material === 'Gilt' && y < -0.4 && z > 1.8)) mask.remove(node)
      if (Math.abs(x) < 0.5 || Math.abs(y) > 0.35 || z < 1.7) continue
      if (material === level + ' glow') {
        node.geometry = moth ? new T.IcosahedronGeometry(0.73, 1) : new T.TorusGeometry(0.68, 0.13, 10, 36)
        node.scale.set(moth ? 0.85 : 1, moth ? 1.26 : 1, 0.65)
        node.rotation.set(0, 0, moth ? -Math.sign(x) * 0.29 : 0)
        node.position.set(Math.sign(x) * 0.86, 0, 2.05)
      }
      if (material === 'Hot pixel') {
        node.position.z = 2.57
        node.scale.multiplyScalar(moth ? 1.24 : 1.55)
      }
    }
  }
  for (const part of model.children) {
    const head = part.name === level + 'Head'
    for (const mesh of part.children) {
      if (!(mesh instanceof T.Mesh)) continue
      const id = linkage(mesh, head)
      const side = head ? Math.sign(mesh.position.x) || 1 : part.name.endsWith('Left') ? -1 : 1
      const ids = new Int8Array(mesh.geometry.getAttribute('position').count)
      mesh.geometry.setAttribute('ink', new T.BufferAttribute(ids.fill(side * id), 1))
    }
  }
}

const rise = T.MathUtils.smoothstep
const pulse = (t: number, a: number, b: number, c: number, d: number) => rise(t, a, b) * (1 - rise(t, c, d))

// Stare at the returning shot, clamp the struck eye shut on impact,
// then reopen the other eye first. Even the brows have their own hinges.
export function expression() {
  const face = { value: new T.Vector4() }
  const drive = { value: new T.Vector4() }
  const motors = { value: new T.Vector2() }
  const update = (b: Boss, still: boolean, t: number) => {
    const h = b.contactAge,
      age = b.age - b.plates.at
    const side = Math.sign(b.impact.x) || (b.damage % 2 ? 1 : -1)
    const wind = pulse(age, 0, 66, 92, 119)
    const firing = wind * 0.65 + pulse(age, 76, 96, 103, 127) * 0.35
    const aim = b.level === 'ampere' ? pulse(b.phase % 216, 1, 39, 53, 83) : 0
    const over = b.act === 3 ? 1 : b.act === 2 && b.switching ? rise(h, 12, 82) : 0
    const hit = still ? 0 : pulse(h, 0, 6, 24, 76)
    const surprise = still ? 0 : pulse(h, -26, -5, 0, 10)
    const startle = still ? 0 : pulse(h, 20, 45, 56, 85)
    const focus = still
      ? 0
      : Math.max(wind, aim, b.level === 'blackwell' ? pulse(b.phase, 65, 123, 195, 216) : 0)
    const fatigue = still ? 0 : rise(h, 45, 78) * (1 - rise(h, 142, 201))
    const eye = (s: number) => {
      const bad = side === s
      const wince = bad ? hit : still ? 0 : pulse(h, 0, 7, 10, 26)
      const awake = 1.09 + 0.36 * surprise - 0.23 * focus + (bad ? -0.24 * fatigue : 0.34 * startle)
      return T.MathUtils.lerp(awake, 0.075, wince)
    }
    face.value.set(eye(-1), eye(1), Math.max(hit, surprise * 0.7), over)
    drive.value.set(side, hit, focus, t)
    const motor = (i: number) => {
      if (b.level === 'ampere' && (b.broken.has(i) || b.act === 2)) return 0
      const lead = side === (i ? 1 : -1)
      const power = b.level === 'blackwell' ? pulse(b.phase, 94, 189, 208, 216) : aim
      return Math.max(power, firing * (lead || b.level === 'ampere' ? 1 : 0.58))
    }
    if (still) motors.value.set(0, 0)
    else motors.value.set(motor(0), motor(1))
  }
  return { uniforms: { face, drive, motors }, update }
}

export const jointUniforms = `
  uniform vec4 face,drive;
  uniform vec2 motors;
  varying float joint;
`

export function articulate(level: Level) {
  const single = level === 'hopper' || level === 'pascal'
  return `
    joint=ink;
    float part=abs(ink), hand=sign(ink);
    float openEye=${single ? 'min(face.x,face.y)' : '(hand<0.?face.x:face.y)'};
    float tension=(hand<0.?motors.x:motors.y);
    float sideHit=max(0.,hand*drive.x)*drive.y;
    if (part==${lens}. || part==${iris}.) {
      float shutter=openEye*(1.-state.x);
      transformed.y*=shutter;
      transformed.xy+=vec2(gaze.x, gaze.y*shutter) * (part==${iris}.?1.:.32);
      ${single ? 'transformed.x += gaze.x*.26;' : 'transformed.x-=hand*.082*face.z;'}
      ${
        level === 'fermi'
          ? `
        float pipeId=floor((abs(position.x)-.232)/.247);
        transformed.y+=shutter*(.11+.10*drive.z)*sin(11.*drive.w+pipeId*2.2);
      `
          : ''
      }
    } else if (part==${brow}.) {
      float lift=clamp((openEye-1.)*1.6 + .23 - .35*drive.z,-.46,1.);
      float turn=hand*(-.57*lift+.23*sideHit);
      float c=cos(turn),s=sin(turn);
      vec2 pin=vec2(1.13*hand,.61);
      transformed.xy=pin+mat2(c,s,-s,c)*(position.xy-pin);
      transformed.y+=.46*lift+.15*sideHit;
    } else if (part==${jaw}.) {
      transformed.y-=.23*face.z;
      transformed.z+=.13*face.z;
    } else if (part==${ear}.) {
      float angle=-hand*(.84*sideHit+.59*drive.z+.12*sin(drive.w*5.+hand));
      float c=cos(angle),s=sin(angle);
      vec2 pin=vec2(hand*1.33,1.17);
      transformed.xy=pin+mat2(c,s,-s,c)*(position.xy-pin);
    } else if (part==${knuckle}.) {
      float openHand=1.-tension;
      float angle=-.64*openHand+.16*sideHit;
      float c=cos(angle),s=sin(angle);
      vec2 pin=vec2(-1.43,1.);
      transformed.yz=pin+mat2(c,s,-s,c)*(position.yz-pin);
      transformed.x+=(position.x-1.67*hand)*(.21*openHand);
    } else if (part==${barrel}.) {
      transformed.z+=.52*tension;
    } else if (part==${key}.) {
      transformed.y-=face.z*.37+.074*drive.z*(1.+sin(12.*drive.w+floor(position.x*3.4+.5)*2.1));
    }
  `
}

export function paintMechanisms(level: Level) {
  const pupil = {
    tesla: 'length(vec2(p.x*1.14,p.y*.89))',
    rubin: 'length(p)+.036*cos(5.*atan(p.y,p.x+.00001))',
    ampere: 'abs(p.x)*1.24+abs(p.y)*.59',
    blackwell: 'max(abs(p.x),abs(p.y))',
    maxwell: 'abs(p.x+.32*p.y)+.64*abs(p.y)',
    volta: 'length(vec2(p.x*1.1,p.y*.91))',
  }
  const shape = pupil[level as keyof typeof pupil]
  return `
    float part=floor(abs(joint)+.5), hand=sign(joint);
    float tension=hand<0.?motors.x:motors.y;
    float sideHit=smoothstep(-.65,.85,vRest.x*drive.x);
    ${
      shape
        ? `
      if(part==${lens}.){
        vec2 p=vRest.xy-vec2(hand*.86,.025)-gaze.xy*.68;
        p.y-=.11*p.x*hand;
        float d=${shape};
        float r=.269-.065*drive.z+.044*face.z;
        float cut=1.-smoothstep(r-.02,r+.014,d);
        vec3 pupil=mix(vec3(.002,.006,.02),vec3(.03,.003,.022),face.w);
        float glint=1.-smoothstep(.063,.088,length(p+vec2(.097,-.094)));
        outgoingLight=mix(outgoingLight,pupil,cut)+vec3(2.4*glint);
      }
    `
        : ''
    }
    if(part>=${knuckle}. && part<=${arm}.) {
      // The weapon lights from the breech out to the barrel.
      float heat=tension*smoothstep(-.3,.5,4.2*tension-vRest.z-1.);
      vec3 hot=mix(ion,vec3(1.,.092,.018),tension);
      outgoingLight+=heat*hot*(.12+rim+eye*1.7);
      if(part==${barrel}. && eye>.5) outgoingLight=mix(outgoingLight,vec3(2.1,.19,.018),tension);
    }
    // A hot edge runs across the struck side, leaving the enamel and
    // features legible. Let the opposite side stay in shadow.
    float local=state.y*(.09+.91*sideHit);
    // Stressed seams on the struck panel stay hot into the next cast.
    if (part==${arm}. && state.z>0.) {
      vec2 u=vec2(abs(vRest.x),vRest.y);
      float seam=abs(u.x+.22*u.y-3.54-.09*sin(u.y*13.)-.12*sin(u.y*5.));
      float size=smoothstep(.04,.44,state.z);
      float scar=(1.-smoothstep(.02,.07,seam))*size*sideHit;
      outgoingLight*=1.-.39*size*sideHit;
      outgoingLight+=mix(ion,vec3(1.,.26,.012),.68)*scar*(1.+drive.y);
    }
    outgoingLight+=local*(.36*outgoingLight+(.27+rim*2.)*mix(ion,vec3(1.,.38,.05),.64));
    if(part==${lens}. || part==${iris}.) {
      outgoingLight+=face.w*.4*outgoingLight;
      if(part==${iris}.) {
        float aperture=${level === 'hopper' || level === 'pascal' ? 'min(face.x,face.y)' : '(hand<0.?face.x:face.y)'};
        outgoingLight*=smoothstep(.15,.55,aperture*(1.-state.x));
      }
    } else {
      outgoingLight+=face.w*(.14+.66*rim)*vec3(1.,.043,.012);
    }
  `
}
