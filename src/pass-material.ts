import * as T from 'three'
import { localLights, metal } from './geometry.ts'

// Three strips of reflected sky and the bars of light on the racks give
// the moving surfaces a consistent horizon as the player turns underneath.
const reflections = `
float ribbon(float x,float w,float blur) {
  return 1.-smoothstep(w,w+blur+fwidth(x),abs(x));
}
vec3 environment(vec3 r,float gloss){
  float y=r.y+.12*r.x;
  float blur=.014+.095*(1.-gloss);
  float cold=ribbon(y-.62,.048,blur)+.48*ribbon(y-.74,.008,blur);
  float sunset=ribbon(y+.36,.034,blur*1.6)+.4*ribbon(y+.44,.006,blur);
  float rack=ribbon(fract(.5+2.7*r.x+1.6*r.z)-.5,.04,blur*1.5);
  return vec3(.34,.66,1.)*(cold+.31*rack*ribbon(y-.12,.31,.05)+.26*smoothstep(.04,.75,y))+
    vec3(1.,.51,.19)*sunset+vec3(.11,.35,1.)*ribbon(y+.79,.03,blur);
}
`

const noise2D = `
    float hash(vec2 p){
      vec3 a=fract(vec3(p.xyx)*.1031);
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
    }
`

export function bodywork() {
  const mat = metal(0xffffff, 0.34, 0.29)
  mat.vertexColors = true
  mat.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    shader.vertexShader =
      'varying vec3 modelPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      modelPoint=position;`,
      )
    shader.fragmentShader =
      'varying vec3 modelPoint;\n' +
      reflections +
      noise2D +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      vec3 paint=vColor.rgb;
      float lamp=step(.99,max(paint.r,paint.g));
      float ao=mix(.16,1.,vColor.a);
      // Break up the long highlights with directional machining and patina.
      vec2 uvMetal=modelPoint.xy+modelPoint.z*vec2(.673,.441);
      float fade=1.-smoothstep(.034,.12,length(fwidth(uvMetal)));
      float roll=noise(uvMetal*vec2(4.,56.))-.5;
      float grain=noise(uvMetal*89.)-.5;
      float weather=noise(uvMetal*5.2)*.54+noise(uvMetal*14.)*.46;
      float wear=fade*(roll*.14+grain*.19)+(weather-.5)*.136;
      float alloy=1.-smoothstep(.15,.43,paint.r+paint.g);
      float gold=smoothstep(.49,.81,paint.r)*smoothstep(.18,.28,paint.g)*(1.-smoothstep(.18,.29,paint.b));
      float polish=max(alloy,gold);
      roughnessFactor=clamp(mix(.32,.19,polish)+wear,.15,.44);
      `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
      #include <metalnessmap_fragment>
      metalnessFactor=mix(.22,.62,polish);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      vec3 n=normalize(normal*mat3(viewMatrix));
      vec3 v=normalize(vViewPosition*mat3(viewMatrix));
      vec3 r=reflect(-v,n);
      float fresnel=pow(1.-clamp(dot(n,v),0.,1.),3.);
      vec3 refl=environment(r,.8);
      float key=max(0.,dot(n,normalize(vec3(.64,.77,.29))));
      float rim=pow(max(0.,dot(n,normalize(vec3(-.72,.56,-.44)))),3.);
      vec3 sky=mix(vec3(.27,.29,.45),vec3(.67,.89,1.3),n.y*.5+.5);
      vec3 lacquer=.64*totalDiffuse+paint*(.36*sky+vec3(.77,.44,.17)*key);
      vec3 tint=mix(vec3(1.),vec3(1.,.51,.16),gold);
      vec3 glint=min(totalSpecular,vec3(1.2))*.52+refl*(.046+.089*polish+fresnel*.56)*tint;
      glint+=vec3(.23,.58,1.02)*rim*(.25+fresnel)+vec3(.116,.23,.36)*fresnel;
      outgoingLight=(lacquer+glint*(1.+wear))*ao*ao*(1.+wear)+paint*lamp*3.1;
      #include <opaque_fragment>`,
        )
  }
  return mat
}

export function glazing(density: number, tint: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { tint: { value: new T.Color(tint) }, density: { value: density } },
    vertexShader: `
    varying vec3 ray,n;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      ray=p.xyz; n=normalMatrix*normal;
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:
      reflections +
      `
    varying vec3 ray,n;
    uniform vec3 tint;
    uniform float density;
    void main(){
      vec3 v=normalize(ray),m=normalize(n);
      vec3 r=reflect(v,m)*mat3(viewMatrix);
      float rim=pow(1.-clamp(dot(-v,m),0.,1.),2.);
      vec3 env=environment(r,1.);
      float stripe=abs(r.y+.81-.067*r.x);
      float light=ribbon(stripe,.01,.04);
      float alpha=density+.46*rim+.16*light+.084*env.g;
      gl_FragColor=vec4(tint+env*.54+vec3(.57,.74,.98)*(light+rim),min(.96,alpha)*smoothstep(3.,10.,length(ray)));
      #include <colorspace_fragment>
    }`,
  })
}

// A displaced sheet wraps around the bow. Water moves aft in ship coordinates,
// so both the ridge of the bow wave and the streaks shed behind it break up.
export function bowWave(time: { value: number }) {
  return new T.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
    uniform float time;
    varying vec2 stream;
    void main(){
      float d=uv.x*23.;
      float y=(uv.y-.5)*2.;
      float r=sqrt(d+.01)*1.44+.053*d;
      float crest=exp(-y*y*13.)*exp(-d*.31)*smoothstep(0.,.61,d);
      float side=r+y*(.69+d*.091);
      float roll=sin(side*8.+d*4.+time*25.)*.121;
      vec3 p=vec3(5.96-d,.066+crest*(.722+roll)+.046*sin(d*4.+time*19.-side),side);
      stream=vec2(d,y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `
    varying vec2 stream;
    uniform float time;
${noise2D}
    void main(){
      float d=stream.x;
      vec2 p=vec2(d-time*8.,stream.y)*vec2(1.6,7.);
      float surf=noise(p)*.51+noise(p*2.7+time)*.29+noise(p*7.9)*.2;
      float ridge=abs(stream.y+.43*(surf-.5));
      float a=(1.-smoothstep(.15,.83,ridge))*(1.-smoothstep(4.,23.,d))*smoothstep(0.,.48,d);
      float foam=smoothstep(.33,.664,surf+.065-ridge*.264);
      gl_FragColor=vec4(mix(vec3(.021,.284,.57),vec3(1.21,1.58,1.79),foam),a*(.253+.738*foam));
      #include <colorspace_fragment>
    }`,
  })
}

// Bright compression cells fade into a cool, transparent plume. Fade
// by viewing angle so the sides never draw a solid triangle in silhouette.
export function exhaust(time: { value: number }) {
  return new T.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      varying float aft;
      varying vec3 ray,n;
      void main(){
        aft=uv.y;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        ray=mv.xyz;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform float time;
      varying float aft;
      varying vec3 ray,n;
      void main(){
        float core=max(0.,dot(-normalize(ray),normalize(n)));
        float pulse=.55+.45*cos(aft*42.-time*39.);
        float intensity=pow(1.-aft,2.4)*pow(core,2.14);
        vec3 plume=mix(vec3(.026,.26,1.9),vec3(.503,2.3,3.8),intensity);
        gl_FragColor=vec4(plume,intensity*(.63+pulse*.57));
        #include <colorspace_fragment>
      }`,
  })
}

// Cylindrical vapour sheet, confined between the two receiver valves.
export function pressureTrail(travel: { value: number }) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { travel },
    vertexShader: `
    varying vec2 stream;
    varying float facing;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      stream=uv;
      facing=dot(-normalize(mv.xyz),normalMatrix*normal);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:
      noise2D +
      `
    varying vec2 stream;
    varying float facing;
    uniform float travel;
    void main(){
      float d=stream.y;
      float x=travel-6.13-d*16.;
      vec2 p=vec2(d*4.-travel*.27,stream.x*19.);
      float f=noise(p)*.54+noise(2.4*p+travel*.1)*.32+noise(6.8*p)*.14;
      float valve=smoothstep(-18.,-16.,x)*(1.-smoothstep(15.,18.,x));
      float a=valve*(1.-smoothstep(.12,1.,d))*smoothstep(0.,.069,d)*max(facing,0.);
      gl_FragColor=vec4(mix(vec3(.21,1.21,2.4),vec3(.93,1.08,1.14),smoothstep(.0,.32,d)),a*smoothstep(.22,.85,f)*.86);
      #include <colorspace_fragment>
    }`,
  })
}
