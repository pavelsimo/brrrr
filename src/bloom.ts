import * as T from 'three'

// Keep the scene linear through the light pass. Mip levels give a bright strip
// both a sharp core and a much wider pool of light without a large blur kernel.
export class Bloom {
  sceneTarget = new T.WebGLRenderTarget(1, 1, {
    samples: 4,
    depthTexture: new T.DepthTexture(1, 1),
  })
  light = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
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
        pixel: { value: new T.Vector2() },
        lens: { value: new T.Vector2() },
        sky: { value: new T.Color() },
        ray: { value: new T.Matrix4() },
      },
      vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        'varying vec2 v; uniform sampler2D source,bloom,depth; uniform vec2 pixel;' + fragmentShader,
    })
  }
  pre = this.material(`
    vec3 high(vec2 p){
      vec3 c = texture2D(source,p).rgb;
      return c*smoothstep(.42,.95,max(c.r,max(c.g,c.b)));
    }
    void main(){
      vec2 d = pixel*.25;
      gl_FragColor = vec4(.25*(high(v+d)+high(v-d)+high(v+vec2(d.x,-d.y))+high(v+vec2(-d.x,d.y))),1.);
    }`)
  post = this.material(`
    uniform mat4 ray;
    uniform vec2 lens;
    uniform vec3 sky;
    vec3 diffusion(float level){
      vec2 d = pixel*exp2(level)*.73;
      vec2 e = vec2(d.x,-d.y);
      return .25*(textureLod(bloom,v+d,level).rgb + textureLod(bloom,v-d,level).rgb
                + textureLod(bloom,v+e,level).rgb + textureLod(bloom,v-e,level).rgb);
    }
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
      vec2 d = pixel * clamp(16./z,.7,2.5);
      float ao = crease(z,d*vec2(1.,0.))+crease(z,d*vec2(0.,1.))
                +crease(z,d*vec2(1.7,-1.7))+crease(z,d*vec2(1.7,1.7));
      c *= 1.-.104*ao;
      vec3 light = diffusion(0.)*.235 + diffusion(1.3)*.17
                 + diffusion(2.6)*.15 + diffusion(4.)*.11;
      vec3 dir = normalize((ray*vec4(v*2.-1.,1.,1.)).xyz);
      float dusk = smoothstep(13.,88.,z);
      float valley = smoothstep(13.,38.,-dir.y*z);
      float sun = max(dot(dir,normalize(vec3(-.25,.25,-1.))),0.);
      vec3 haze = sky * vec3(.51,.76,1.32) * (.54 + 1.3*smoothstep(-.55,.1,dir.y))
                 + vec3(.37,.105,.034)*pow(sun,42.);
      float falloff = min(.94,dusk*.9+valley*.45);
      c = max(vec3(.002),c*1.07-.008) + light;
      if (depthHere < 1.) c = mix(c,haze,falloff);
      vec2 edge = 2.*v-1.;
      c *= 1.-.2*smoothstep(.35,1.8,dot(edge,edge));
      gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }`)
  draw(r: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
    const w = r.domElement.width,
      h = r.domElement.height
    this.sceneTarget.setSize(w, h)
    this.light.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    r.setRenderTarget(this.sceneTarget)
    r.render(scene, camera)
    // Both passes overwrite every pixel and never touch depth.
    const clear = r.autoClear
    r.autoClear = false
    this.quad.material = this.pre
    this.pre.uniforms.pixel.value.set(4 / w, 4 / h)
    r.setRenderTarget(this.light)
    r.render(this.quad, this.camera)
    this.quad.material = this.post
    const u = this.post.uniforms
    u.pixel.value.set(4 / w, 4 / h)
    u.sky.value.copy(scene.fog!.color)
    const scale = camera.far / (camera.far - camera.near)
    u.lens.value.set(camera.near * scale, scale)
    u.ray.value.copy(camera.matrixWorld).setPosition(0, 0, 0).multiply(camera.projectionMatrixInverse)
    r.setRenderTarget(null)
    r.render(this.quad, this.camera)
    r.autoClear = clear
  }
}
