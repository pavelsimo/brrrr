import * as T from 'three'
import { skies, type Sky } from './atmosphere.ts'
import { district } from './city.ts'
import type { Course, Level } from './levels.ts'

// The same tile supplies cloud formations, turbulent bands on the planet,
// and the last few levels of detail on the horizon. Share it across courses.
function cloudNoise() {
  const size = 256
  let seed = 924
  const pixels = Uint8Array.from({ length: size * size }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed >>> 24
  })
  const tile = new T.DataTexture(pixels, size, size, T.RedFormat)
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.magFilter = T.LinearFilter
  tile.minFilter = T.LinearMipmapLinearFilter
  tile.generateMipmaps = true
  tile.needsUpdate = true
  return tile
}

const noise = cloudNoise()

// Use one radiance function both on unobstructed rays and for the last
// stretch of city before clipping. It must see the chase camera's position
// in both passes, including when projected from the full-screen quad.
export const skyShader = `
  uniform vec3 zenith, band, air, radiance, daylight, orbit;
  uniform vec4 weather;
  uniform sampler2D mist;
  uniform float clock;
  float hash(vec2 p) {
    vec3 q = fract(p.xyx*vec3(.1031,.103,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float turbulence(vec2 p){
    #ifdef LOW
    return .66*texture2D(mist,p).r+.34*texture2D(mist,p*2.15).r;
    #else
    return dot(vec4(texture2D(mist,p).r,texture2D(mist,p*2.15).r,
              texture2D(mist,p*4.9).r,texture2D(mist,p*11.3).r),vec4(.49,.29,.15,.07));
    #endif
  }
  float stars(vec2 p){
    vec2 cell = floor(p);
    float power = hash(cell);
    vec2 s = fract(p)-.2-.6*vec2(hash(cell+17.),hash(cell-13.));
    float r = length(s);
    return smoothstep(.955,.999,power)*(1.-smoothstep(.0,.115,r)+.08*exp(-r*7.));
  }
  vec3 planet(vec3 d, vec3 sky, bool eclipse){
    if(orbit.z==0.) return sky;
    vec3 axis = normalize(vec3(orbit.xy,-1.));
    if (dot(d, axis)<.90) return sky;
    vec3 right = normalize(cross(axis,vec3(0.,1.,0.)));
    vec3 up = cross(right,axis);
    vec2 p = vec2(dot(right,d),dot(up,d))/orbit.z;
    p = mat2(.96,-.28,.28,.96)*p;
    float r = length(p);
    float face = 1.-smoothstep(.992,1.008,r);
    if(eclipse){
      // A sliver of direct light on the limb, a darker lunar face and
      // fine radial streamers where the corona escapes the umbra.
      float angle = atan(p.y,p.x);
      float plume = texture2D(mist,vec2(angle*.049,.39)).r;
      float corona = exp(-abs(r-1.)*47.) + .42*exp(-abs(r-1.)*(5.+13.*plume));
      float tangent = exp(-length(d-daylight)*16.);
      vec3 shade = zenith*(.26+.54*r*r)+air*.05;
      sky = mix(sky,shade,face);
      return sky+radiance*(.59+2.25*tangent)*corona;
    }
    float z = sqrt(max(0.,1.-r*r));
    vec2 coord = vec2(p.x*.008+clock*.000012,p.y*.061-.023*z);
    float bands = turbulence(coord+vec2(0.,.017*turbulence(coord*.26)));
    vec2 sunward = normalize(mat2(.96,-.28,.28,.96)*(daylight.xy-orbit.xy));
    float light = clamp(dot(p, sunward)+.21*z,0.,1.);
    vec3 dusk = mix(zenith,air,.34)*.56;
    vec3 disk = mix(dusk,band*.44+radiance*.18,light);
    disk += (.26*band+.36*radiance)*(bands-.43)*(light+.065);
    disk += radiance*.72*pow(light,5.);
    float rim = exp(-abs(r-1.)*47.);
    sky = mix(sky,disk,face);
    sky += mix(air*1.25,radiance*1.58,light)*(rim+.37*exp(-abs(r-1.)*7.));

    if(weather.x<=0.) return sky;
    // Compressed concentric bands of ice and copper dust. Cut a
    // dark channel through the rings and eclipse the rear arcs.
    float radius = length(p*vec2(1.,5.8));
    float aa = max(.01,fwidth(radius));
    float belt = smoothstep(1.52,1.88,radius)*(1.-smoothstep(2.15,2.52,radius));
    float gap = smoothstep(.016,.03+aa,abs(radius-2.11));
    float ice = .36+.13*cos(radius*54.)*(1.-smoothstep(.025,.073,aa));
    float ring = ice*belt*gap+.47*exp(-abs(radius-1.79)*40.)+.3*exp(-abs(radius-2.45)*51.);
    vec3 dust = mix(band,1.7*radiance+vec3(.46),smoothstep(-2.,1.,p.x));
    return sky+weather.x*dust*ring*(1.-face*step(0.,p.y));
  }
  // A pair of shuttles on the orbital approach. Leave the exhaust
  // inside the sky pass so towers and the playing surface occlude it.
  vec3 shuttle(vec3 d, float phase, float height, float slope){
    float x = d.x-fract(phase)+.5;
    float y = abs(d.y-height-slope*d.x);
    float lamp = exp(-425.*length(vec2(x,y)));
    float trail = exp(-y*810.)*smoothstep(-.072,0.,x)*(1.-step(0.,x));
    float gate = 1.-smoothstep(-.945,-.89,d.z);
    return vec3(1.,.72,.46)*(2.9*lamp+.74*trail)*gate;
  }
  // Three concentric districts. Break the roof line into clusters, then
  // vary setbacks, spires, sloping collectors and service floors per lot.
  // Moving the eye through the cylinders separates their silhouettes.
  vec3 city(vec3 sky, vec3 d, vec3 eye, float radius, float count,
            float base, float contrast, float glow) {
    vec3 v = normalize(d + eye/radius);
    float x = atan(v.x,-v.z)*count/6.2831853;
    float id = floor(x);
    float seed = hash(vec2(id,count+weather.z));
    float form = hash(vec2(id,weather.z));
    float cluster = hash(vec2(floor(id*.21),count+weather.z));
    float width = .29+.194*form;
    float u = (fract(x)-.5+(.5-seed)*(.48-width))/width;
    float edge = abs(u);
    float roof = base+.031*cluster+.052*seed*seed+.012*form;
    float shaft = v.y-roof;
    float cap = .005*step(edge,.68);
    if(form<.3) {
      // The control room of the relay is wider than its mast.
      cap += .011*step(edge,.39)+.034*step(edge,.075)*step(.45,seed);
    } else if(form<.67) {
      cap += .014*max(0.,1.-abs(u+.34)*.94)+.007*step(edge,.26);
    } else {
      cap += .006*step(edge,.79)+.004*step(abs(u-.46),.08);
    }
    float mask = (1.-smoothstep(cap,cap+.0018,shaft))*(1.-smoothstep(.93,1.,edge));
    float face = u*sign(daylight.x-d.x);
    float facing = smoothstep(.08,.15,face);
    vec3 facade = air*(1.47-contrast+.23*facing)+radiance*glow*(.77-.54*contrast+.11*facing);
    facade += band*(1.-contrast)*.45;
    // Warm slit windows and roof lights sit below the brightest haze.
    float lit = smoothstep(.68,.95,hash(vec2(id,floor(shaft*163.))));
    float floorLight = smoothstep(.69,.94,fract(shaft*163.))*(1.-smoothstep(.52,.8,edge));
    float rail = 1.-smoothstep(.0004,.0017,abs(shaft+.005));
    float beacon = step(.67,form)*rail;
    float gleam = glow*smoothstep(.78,.97,face);
    facade += radiance*contrast*(.076*floorLight*lit+.081*beacon+.18*gleam);
    // Occlude the gaps between bases with the roof of a lower block.
    float podium = 1.-smoothstep(-.052,-.026,v.y-base-.019*cluster);
    return mix(sky,facade,(.57+.4*contrast)*mix(mask,1.,podium));
  }
  // Narrow, folded curtains of charged particles above the cloud tops.
  // Warp a single strip, then sample the filaments along its length so the
  // lower edge stays crisp even at the shallow angle of the chase camera.
  vec3 aurora(vec3 d){
    if(weather.y<=0. || d.y<.03) return vec3(0.);
    float x = d.x+.38*d.z+weather.z*7.+clock*.000041;
    float k = .087*sin(7.*x)+.027*sin(19.*x)+.014*sin(38.*x);
    float h = d.y-.12-k*.83;
    float q = x-.24*h;
    float stream = texture2D(mist,vec2(q*.14,.83)).r;
    float lines = texture2D(mist,vec2(q*1.63,.19)).r;
    float folds = .22+stream*.56+lines*.3;
    float arc = exp(-abs(h)*15.)*smoothstep(-.009,.019,h);
    arc += .38*exp(-abs(h+.021+.011*sin(x*30.))*59.);
    vec3 ion = mix(band*1.78+radiance*.13,vec3(.27,.18,.84),smoothstep(.0,.14,h));
    return ion * (weather.y*folds*arc*smoothstep(.03,.13,d.y));
  }
  vec3 skyAt(vec3 d, vec3 eye){
    vec3 valley = air*.49+vec3(.003,.01,.042);
    if(d.y<=-.22) return valley;
    bool eclipse = length(normalize(vec3(orbit.xy,-1.))-daylight) < orbit.z;
    float angle = length(d-daylight);
    float glow = exp(-angle*5.2)*weather.w;
    float dusk = exp(-10.*abs(d.y-.062));
    vec3 sky = zenith*(.53+.47*exp(-4.*abs(d.y)))+air*.52*exp(-6.*abs(d.y));
    sky += band*.62*dusk+radiance*.21*glow;
    sky += stars(d.xy*78.+20.*d.z)*smoothstep(.09,.34,d.y);
    sky += aurora(d);
    sky = planet(d,sky,eclipse);

    // High cirrus casts a cool shadow with the sunlit edges facing down.
    vec2 uv = vec2(d.x-.5*d.z,d.y-.07*d.x)*vec2(.042,.23)+vec2(clock*.000017,weather.z);
    uv.y += .017*turbulence(uv*.38);
    float veil = turbulence(uv);
    float cloud = smoothstep(.46,.68,veil);
    float fringe = max(0.,veil-turbulence(uv-vec2(0.,.0018)));
    float layer = exp(-abs(d.y-.147)*5.);
    sky = mix(sky,zenith*.58+air*.31,.73*cloud*layer);
    sky += layer*(cloud*.13+fringe*1.8)*radiance*(.34+glow*1.55);
    sky += radiance*(eclipse ? .15 : .65)*glow*dusk;
    sky += shuttle(d,.622+.0023*clock,.167,.22);
    sky += shuttle(vec3(-d.x,d.yz),.204+.0014*clock,.096,-.18);
    if(d.y<.34 && d.y>-.23){
      #ifndef LOW
      sky = city(sky,d,eye,2600.,423.,.004,.34,glow);
      #endif
      sky = city(sky,d,eye,1720.,180.,-.022,.59,glow);
      sky = city(sky,d,eye,1050.,98.,-.073,.79,glow);
    }
    if(!eclipse) sky += radiance*weather.w*1.94*(exp(-angle*28.)+2.6*(1.-smoothstep(.017,.019,angle)));
    // Between two towers a glimpse of the valley has the same density as
    // the atmosphere on their lower floors, all the way to the vanishing point.
    // Keep the undersides of the far districts in the low cloud bank.
    vec3 fog = air*.74 + vec3(.007,.015,.048) + radiance*glow*.21;
    vec3 bank = mix(valley,fog,smoothstep(-.22,-.028,d.y));
    return mix(bank,sky,smoothstep(-.115,.034,d.y));
  }`

export function skyUniforms(sky: Sky) {
  return { ...sky, mist: { value: noise }, clock: { value: 0 } }
}

export function horizon(root: T.Group, course: Course, level: Level) {
  const uniforms = skyUniforms(skies[level])
  district(root, course, uniforms.clock, skies[level], level)
  const sky = new T.Mesh(
    new T.BoxGeometry(2, 2, 2),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 direction;
        void main(){
          direction = position;
          vec4 clip = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
          gl_Position = clip.xyww;
        }`,
      fragmentShader: `
        varying vec3 direction;
        ${skyShader}
        void main(){
          gl_FragColor = vec4(skyAt(normalize(direction),cameraPosition),1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 100
  root.add(sky)
  return (flow: number, low: boolean) => {
    if (low !== !!sky.material.defines.LOW) {
      sky.material.defines = low ? { LOW: 1 } : {}
      sky.material.needsUpdate = true
    }
    uniforms.clock.value = flow
    return uniforms
  }
}
