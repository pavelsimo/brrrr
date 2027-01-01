import * as T from 'three'
import { add, mint } from './geometry.ts'
import { turboFan } from './lock-models.ts'
import { relayRadius, relayReadyTicks } from './panic.ts'

// The mint and gold floor marks keep their original pickup radius.
function socket(uniforms: Record<string, T.IUniform>) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform vec3 tint;
      uniform float high,seconds;
      void main(){
        float r=length(p);
        float aa=max(.005,fwidth(r)*.5);
        float d=min(abs(p.x),abs(p.y));
        float distanceToRing=abs(r-${relayRadius});
        float ring=1.-smoothstep(.078-aa,.078+aa,distanceToRing);
        float pins=1.-smoothstep(.056-aa,.056+aa,abs(mod(d+.12,.24)-.12));
        pins*=1.-smoothstep(.105-aa,.105+aa,abs(r-${relayRadius}+.27));
        float mask=mix(ring,pins,1.-smoothstep(.53,.57,d));
        // Arrows stay inside the socket even at a shallow viewing angle.
        float y=p.y+abs(p.x)-.36-.13*sin(seconds*4.);
        float arrow=max(abs(abs(y)-.36)-.145,abs(p.x)-.63);
        mask+=high*(1.-smoothstep(-aa,aa,arrow));
        float glow=exp(-6.*distanceToRing)*.33+.26*exp(-r*r);
        gl_FragColor=vec4(tint,min(1.,mask+glow));
        #include <colorspace_fragment>
      }`,
  })
}

export function fanRelay(arena: T.Group) {
  const root = add(arena, new T.Group())
  const fan = turboFan(root)
  const uniforms = { seconds: { value: 0 }, high: { value: 0 }, tint: { value: new T.Color() } }
  const pad = add(root, new T.Mesh(new T.PlaneGeometry(5.6, 5.6), socket(uniforms)), 0, 0.16)
  pad.rotation.x = -Math.PI / 2

  function update(high: boolean, age: number, time: number, reduced: boolean) {
    const t = reduced ? 0 : time
    const color = high ? 0xffc343 : mint
    uniforms.tint.value.setHex(color).multiplyScalar(1.85)
    fan.update(t, color, age >= relayReadyTicks)
    uniforms.high.value = Number(high)
    uniforms.seconds.value = t
    fan.root.position.y = (high ? 2.92 : 0.78) + Math.sin(t * 3.4) * 0.075
    fan.root.rotation.x = high ? 0.88 : 0.51
    fan.root.scale.setScalar(0.87 * (reduced ? 1 : T.MathUtils.smoothstep(age, 0, relayReadyTicks)))
  }
  return { root, update }
}
