import * as T from 'three'
import { add } from './geometry.ts'
import { streamPoint, streamLength } from './pulse.ts'
import type { Game } from './sim.ts'

// A folded metal tray with a recessed running light on each shoulder.
// Keep the cross-section full width all the way into the deck sockets.
const profile = [
  [-0.91, -0.21],
  [-0.91, 0.085],
  [-0.84, 0.16],
  [-0.67, 0.16],
  [-0.61, 0.02],
  [-0.55, 0],
  [0.55, 0],
  [0.61, 0.02],
  [0.67, 0.16],
  [0.84, 0.16],
  [0.91, 0.085],
  [0.91, -0.21],
  [-0.91, -0.21],
]
const segments = 52
function track(root: T.Group, side: number) {
  const geometry = new T.PlaneGeometry(1, 1, profile.length - 1, segments)
  const positions = geometry.getAttribute('position') as T.BufferAttribute
  positions.setUsage(T.DynamicDrawUsage)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      tint: { value: new T.Color(side < 0 ? 0x50ffdd : 0xffad30) },
      lengthM: { value: 1 },
      power: { value: 1 },
    },
    vertexShader: `
      varying vec2 lane;
      void main(){
        lane=vec2(uv.x*12.,1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 lane;
      uniform vec3 tint;
      uniform float lengthM,power;
      void main(){
        float x=abs(lane.x-5.5);
        float t=lane.y;
        float z=t*lengthM;
        float cap=1.-smoothstep(.42,.51,min(t,1.-t)*lengthM);
        float grain=.5+.5*sin(z*3.6);
        vec3 metal=vec3(.042,.078,.132);
        vec3 color=metal*(.78+.25*grain);
        if(x<.51){
          float joint=abs(fract(z*.91)-.5);
          color*=.42+.58*smoothstep(.009,.037,joint);
          float tip=abs(fract(t*max(2.,floor(lengthM*.4))+.31*x)-.5);
          float arrow=(1.-smoothstep(.047,.067,tip))*(1.-smoothstep(.32,.38,x));
          color+=tint*arrow*power*.68;
          color+=vec3(.16,.23,.31)*smoothstep(.38,.49,x);
        }else if(x<4.5){
          float strip=1.-smoothstep(.21,.32,abs(x-3.));
          color+=vec3(.34,.43,.53)*(.32+.68*grain)*smoothstep(1.7,2.1,x);
          color=mix(color,tint*power*1.52,strip);
          color+=vec3(.45,.51,.56)*(1.-smoothstep(.04,.14,abs(x-3.56)));
        }else color=metal*(.31+.48*grain);
        color=mix(color,metal*1.9+tint*power*.25,cap*.75);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = add(root, new T.Mesh(geometry, material))
  mesh.frustumCulled = false
  return { mesh, positions, material, side }
}

export function streamArt(root: T.Group, game: Game) {
  const rails = [track(root, -1), track(root, 1)]
  const deck = (id: string) => game.course.terrain.find((s) => s.id === id)!
  const sync = deck('sync'),
    merge = deck('merge'),
    hub = deck('hub0')
  return (g: Game) => {
    const stream = g.ride?.stream
    // Only one pair is active. Preview the approach to a carrier before
    // touchdown, but never stack tracks from successive ferries.
    const lift =
      stream?.lift ??
      g.lifts.find((p) => p.id === g.ground) ??
      (!g.ride && g.lifts.find((p) => p.id.startsWith('carrier') && p.z >= g.p.z && p.z - g.p.z < 16))
    for (const { mesh, positions, material, side } of rails) {
      mesh.visible = !!lift
      if (!lift) continue
      const end = lift.id === 'carrier' ? sync : lift.id.startsWith('k0xf') ? hub : merge
      material.uniforms.lengthM.value = streamLength(lift, end)
      material.uniforms.power.value = stream && stream.side !== side ? 0.18 : 1
      for (let j = 0; j <= segments; j++) {
        const u = j / segments
        const q = streamPoint(lift, end, side, u)
        // The rail ends sit flush in the deck instead of leaving open tubes.
        const cap = Math.min(1, j / 2, (segments - j) / 2)
        for (const [k, [x, y]] of profile.entries())
          positions.setXYZ(j * profile.length + k, q.x + x, q.y + cap * (y + 0.08) - 0.08, -q.z)
      }
      positions.needsUpdate = true
      mesh.geometry.boundingSphere = null
    }
  }
}
