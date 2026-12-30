import * as T from 'three'
import { skies } from './atmosphere.ts'
import { skyShader, skyUniforms } from './horizon.ts'

// Use the same transmission for the visible sun, its shafts and the city.
// Clip space depth changes with the camera's near plane during a jump.
const transmission = `
  uniform vec2 lens, horizon;
  float atmosphere(float z){return smoothstep(horizon.x,horizon.y,z);}
`

// Keep the scene linear through the light pass. Mip levels give a bright strip
// both a sharp core and a much wider pool of light without a large blur kernel.
export class Bloom {
  sceneTarget = new T.WebGLRenderTarget(1, 1, {
    samples: 4,
    storeMultisampledDepthBuffer: false,
    depthTexture: new T.DepthTexture(1, 1),
  })
  light = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  private glow = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  private low = false
  configure(renderer: T.WebGLRenderer, low = false) {
    // The small buffer needs only colour and depth for the sky transition.
    // Keep the low path free of HDR, the light pyramid and its sampling.
    this.low = low
    if (low) this.glow.dispose()
    this.post.defines = low ? { LOW: 1 } : {}
    this.post.needsUpdate = true
    this.sceneTarget.samples = low ? 2 : 4
    this.sceneTarget.texture.format = T.RGBAFormat
    this.sceneTarget.texture.type = T.UnsignedByteType
    this.sceneTarget.texture.colorSpace = low ? T.SRGBColorSpace : T.NoColorSpace
    if (low) return
    const gl = renderer.getContext() as WebGL2RenderingContext
    if (!renderer.extensions.has('EXT_color_buffer_float')) return
    // Bloom reads RGB only. Prefer packed HDR when the device can
    // resolve it with the same sample count as the normal scene.
    const packed: Int32Array = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES)
    if (packed?.includes(4)) {
      this.sceneTarget.texture.format = T.RGBFormat
      this.sceneTarget.texture.type = T.UnsignedInt101111Type
      return
    }
    const samples: Int32Array = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)
    if (!samples.length) return
    this.sceneTarget.samples = Math.min(4, samples[0])
    this.sceneTarget.texture.type = T.HalfFloatType
  }
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial())
  material(fragmentShader: string) {
    return new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        source: { value: this.sceneTarget.texture },
        depth: { value: this.sceneTarget.depthTexture },
        bloom: { value: this.light.texture },
        glow: { value: this.glow.texture },
        pixel: { value: new T.Vector2() },
        lens: { value: new T.Vector2() },
        horizon: { value: new T.Vector2() },
        hazeStrength: { value: 1 },
        speedBlur: { value: 0 },
        practiceFocus: { value: 0 },
        eye: { value: new T.Vector3() },
        ray: { value: new T.Matrix4() },
        solar: { value: new T.Vector3() },
      },
      vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        'varying vec2 v; uniform sampler2D source,bloom,depth; uniform vec2 pixel;' + fragmentShader,
    })
  }
  pre = this.material(`
    ${transmission}
    vec4 high(vec2 p){
      vec3 c = texture2D(source,p).rgb;
      // Reuse alpha for the sky visibility pyramid. Closed structures
      // block the sunlight even if they have bright emissive panels.
      float d = texture2D(depth,p).r;
      float openSky = atmosphere(lens.x/(lens.y-d));
      if(d<1.) c *= 1.-openSky;
      float energy = max(c.r,max(c.g,c.b));
      return vec4(c*smoothstep(.55,1.62,energy)/max(1.,energy*.62),openSky);
    }
    void main(){
      vec2 d = pixel*.25;
      gl_FragColor = .25*(high(v+d)+high(v-d)+high(v+vec2(d.x,-d.y))+high(v+vec2(-d.x,d.y)));
    }`)
  private scatter = this.material(`
    uniform mat4 ray;
    uniform vec3 solar, eye;
    ${transmission}

    float shafts(float z,vec3 dir,float jitter){
      if(solar.z<=0. || z<11.) return 0.;
      vec2 delta = solar.xy-v;
      float radius = length(delta*vec2(pixel.y/pixel.x,1.));
      float reach = (1.-smoothstep(.09,.68,radius))*smoothstep(11.,45.,z);
      if(reach<=0.) return 0.;
      // Integrate the visible arc between the fragment and the sun.
      // Widen the footprint toward the light to hide discrete samples.
      float sum = 0.;
      for(int i=0;i<12;i++){
        float t = (float(i)+jitter)/12.;
        vec2 uv = v + delta*t;
        float window = 1.-smoothstep(.47,.51,max(abs(uv.x-.5),abs(uv.y-.5)));
        sum += textureLod(bloom,uv,1.1+t*1.65).a*window;
      }
      float flare = exp(-abs(delta.y)*135.-radius*4.);
      return reach*sum*(.012+.019*flare)*smoothstep(-.46,.06,dir.y);
    }
    vec3 diffusion(float level){
      vec2 d = pixel*exp2(level)*.73;
      vec2 e = vec2(d.x,-d.y);
      return .25*(textureLod(bloom,v+d,level).rgb + textureLod(bloom,v-d,level).rgb
                + textureLod(bloom,v+e,level).rgb + textureLod(bloom,v-e,level).rgb);
    }
    void main(){
      float z = lens.x/(lens.y-texture2D(depth,v).r);
      vec3 dir = normalize((ray*vec4(v*2.-1.,1.,1.)).xyz);
      float noise = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 light = diffusion(0.)*.154 + diffusion(1.3)*.108
                 + diffusion(2.6)*.091 + diffusion(4.)*.066;
      gl_FragColor = vec4(light,shafts(z,dir,noise));
    }`)
  post = this.material(`
    uniform mat4 ray;
    uniform vec3 eye;
    uniform sampler2D glow;
    uniform float hazeStrength, speedBlur, practiceFocus;
    ${transmission}
    ${skyShader}
    float distanceAt(vec2 uv){
      return lens.x/(lens.y - texture2D(depth,uv).r);
    }
    // Opposing taps cancel the slope of a flat deck, leaving only the soft
    // contact darkening where two surfaces meet.
    float crease(float z,vec2 offset){
      vec2 dz = vec2(z-distanceAt(v+offset),z-distanceAt(v-offset));
      vec2 local = dz * (1.-smoothstep(.75,2.,abs(dz)));
      return smoothstep(.015,.36,local.x+local.y);
    }
    void main(){
      vec3 c = texture2D(source,v).rgb;
      float depthHere = texture2D(depth,v).r;
      float z = lens.x/(lens.y-depthHere);
      float noise = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      #ifdef LOW
      vec3 light = vec3(0.);
      #else
      // Protect the whole width of the near deck and the next landing
      // toward the centre. Check along the streak too, so background
      // pixels don't pull a glowing pickup across its silhouette.
      float margin = abs(v.x-.5);
      float focus = 26.-12.*smoothstep(.29,.42,margin);
      // Separate the crew and next landing from the tiny windows and
      // luminous signs beyond them. Keep the low-power path unchanged.
      if(practiceFocus > 0. && z > practiceFocus) {
        float farField = smoothstep(practiceFocus, practiceFocus + 17., z);
        vec2 r = pixel * vec2(.13,.37);
        vec2 d = pixel * vec2(.37,-.13);
        vec3 soft = texture2D(source,v+r).rgb + texture2D(source,v-r).rgb
                  + texture2D(source,v+d).rgb + texture2D(source,v-d).rgb;
        c = mix(c,soft*.25,.8*farField);
        c = mix(c,vec3(.024,.043,.115),.34*farField);
      }
      if(speedBlur>0. && margin>.26 && z>focus){
        vec2 rayOut = v-vec2(.5,.72);
        vec2 trail = rayOut*(.048*speedBlur*smoothstep(.26,.5,margin));
        float front = min(z,min(distanceAt(v-trail*.5),distanceAt(v-trail)));
        vec2 stepUV = trail*(smoothstep(focus,focus+6.,front)/6.);
        // Stagger the taps so window lights form continuous streaks.
        c *= .28;
        for(int i=0;i<6;i++) c += .12*texture2D(source,v-stepUV*(float(i)+noise)).rgb;
      }
      // Contact shadows disappear into the air column well before the skyline.
      if(z<48.){
        vec2 d = pixel * clamp(16./z,.7,2.5);
        float ao = crease(z,d*vec2(1.,0.))+crease(z,d*vec2(0.,1.))
                  +crease(z,d*vec2(1.7,-1.7))+crease(z,d*vec2(1.7,1.7));
        c *= 1.-.087*ao*(1.-smoothstep(27.,48.,z));
      }
      vec4 scattered = texture2D(glow,v);
      vec3 light = scattered.rgb;
      #endif
      vec3 dir = normalize((ray*vec4(v*2.-1.,1.,1.)).xyz);
      float dusk = smoothstep(21.,87.,z);
      float valley = smoothstep(9.,36.,-dir.y*z);
      float sun = max(dot(dir,daylight),0.);
      vec3 haze = (air*.64+vec3(.004,.012,.041)) * (.56 + .76*smoothstep(-.55,.14,dir.y))
                 + radiance*weather.w*.37*pow(sun,32.)
                 + vec3(.005,.027,.065)*smoothstep(.12,.79,dir.x);
      haze += vec3(.002,.011,.036)*valley;
      // Beyond the last legible platform, dissolve the entire silhouette
      // into the same cloud, star or skyline that will be revealed. Keep
      // foreground effects against open sky intact.
      float openSky = atmosphere(z);
      if(depthHere<1.){
        float falloff = hazeStrength * min(.94,dusk*.84+valley*.47);
        c = mix(c,haze,falloff);
        light *= 1.-falloff*(1.-openSky);
      } else {
        // The MSAA colour resolve may contain a sliver of a building even
        // when the chosen depth sample landed on sky. Match its neighbours'
        // transmission at that edge. Leave unobstructed sky and FX alone.
        vec2 s = vec2(pixel.x,0.)*.25;
        vec2 t = vec2(0.,pixel.y)*.25;
        float nearest = min(min(texture2D(depth,v+s).r, texture2D(depth,v-s).r),
                            min(texture2D(depth,v+t).r, texture2D(depth,v-t).r));
        openSky = nearest<1. ? atmosphere(lens.x/(lens.y-nearest)) : 0.;
      }
      if(openSky>0.) c = mix(c,skyAt(dir,eye),openSky);
      #ifdef LOW
      gl_FragColor = vec4(c,1.);
      #else
      c += light + radiance*weather.w*scattered.a;

      // Bloom in scene light, then roll off the highlights. A soft toe keeps
      // detail in navy enamel without lifting the black of robot visors.
      c = max(vec3(0.),c);
      vec2 edge = 2.*v-1.;
      c *= 1.-.18*smoothstep(.42,1.72,dot(edge,edge));
      c *= mix(vec3(.85,.96,1.11),vec3(1.045,1.,.94),smoothstep(.015,.38,c));
      c = c*(1.67*c+.108) / (c*(1.56*c+.67)+.13);
      c = mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.055);
      gl_FragColor = vec4(max(vec3(.002,.003,.009),c),1.);
      #endif
      #include <colorspace_fragment>
      gl_FragColor.rgb += (noise-.5)/255.;
    }`)
  private weather = skyUniforms(skies.hopper)
  setSky(weather: typeof this.weather) {
    if (weather === this.weather) return
    this.weather = weather
    Object.assign(this.post.uniforms, weather)
  }
  draw(
    r: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    w = r.domElement.width,
    h = r.domElement.height,
  ) {
    this.sceneTarget.setSize(w, h)
    r.setRenderTarget(this.sceneTarget)
    r.render(scene, camera)
    // Three r187 leaves the multisample draw FBO bound after resolving
    // both attachments. Never invalidate the texture-backed resolve target
    // (including the multisampled-render-to-texture extension path).
    const gl = r.getContext() as WebGL2RenderingContext
    const target = r.properties.get(this.sceneTarget) as { __webglMultisampledFramebuffer?: WebGLFramebuffer }
    if (this.sceneTarget.samples && target.__webglMultisampledFramebuffer)
      gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT])
    // Both passes overwrite every pixel and never touch depth.
    const clear = r.autoClear
    r.autoClear = false
    const scale = camera.far / (camera.far - camera.near)
    const limit = camera.far - 6
    const u = this.post.uniforms
    u.lens.value.set(camera.near * scale, scale)
    u.horizon.value.set(limit * 0.57, limit)
    u.pixel.value.set(4 / w, 4 / h)
    if (!this.low) {
      this.light.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
      this.quad.material = this.pre
      const pre = this.pre.uniforms
      pre.lens.value.copy(u.lens.value)
      pre.horizon.value.copy(u.horizon.value)
      pre.pixel.value.copy(u.pixel.value)
      r.setRenderTarget(this.light)
      r.render(this.quad, this.camera)
    }
    u.eye.value.setFromMatrixPosition(camera.matrixWorld)
    const sun = u.solar.value.copy(this.weather.daylight.value).transformDirection(camera.matrixWorldInverse)
    const forward = -sun.z
    if (forward > 0) sun.applyMatrix4(camera.projectionMatrix).multiplyScalar(0.5).addScalar(0.5)
    sun.z = forward
    u.ray.value.copy(camera.matrixWorld).setPosition(0, 0, 0).multiply(camera.projectionMatrixInverse)
    if (!this.low) {
      // Keep geometry, edge darkening and the sky at full resolution.
      // Only upsample the smooth light field and solar visibility.
      this.glow.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
      const scatter = this.scatter.uniforms
      for (const name of ['pixel', 'horizon', 'lens', 'ray', 'solar']) scatter[name] = u[name]
      this.quad.material = this.scatter
      r.setRenderTarget(this.glow)
      r.render(this.quad, this.camera)
    }
    this.quad.material = this.post
    r.setRenderTarget(null)
    r.render(this.quad, this.camera)
    r.autoClear = clear
  }
}
