import * as T from 'three'
// Prefilter highlights at quarter size. Three radii keep the glow off dark edges.
export class Bloom {
  sceneTarget = new T.WebGLRenderTarget(1, 1, { samples: 4 })
  light = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial())
  material(fragmentShader: string) {
    return new T.ShaderMaterial({
      uniforms: {
        source: { value: this.sceneTarget.texture },
        bloom: { value: this.light.texture },
        pixel: { value: new T.Vector2() },
      },
      vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 v; uniform sampler2D source,bloom; uniform vec2 pixel;' + fragmentShader,
    })
  }
  pre = this.material(`
 vec3 high(vec2 p){
 vec3 c=texture2D(source,p).rgb;
 return c*smoothstep(.53,1.,max(c.r,max(c.g,c.b)));
 }
 void main(){
 vec2 d=pixel*.25;
 gl_FragColor=vec4(.25*(high(v+d)+high(v-d)+high(v+vec2(d.x,-d.y))+high(v+vec2(-d.x,d.y))),1.);
 }`)
  post = this.material(`
 vec3 blur(float r){
 vec3 sum=vec3(0.);
 for(int i=0;i<12;i++){
 float a=6.283185*float(i)/12.;
 sum+=texture2D(bloom,v+vec2(cos(a),sin(a))*r*pixel).rgb;
 }
 return sum/12.;
 }
 void main(){
 vec3 c=texture2D(source,v).rgb;
 vec3 light=blur(1.)*.22+blur(2.4)*.16+blur(4.7)*.09;
 c=max(vec3(.002),c*1.04-.009)+light;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`)
  draw(r: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
    const w = r.domElement.width,
      h = r.domElement.height
    this.sceneTarget.setSize(w, h)
    this.light.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    r.setRenderTarget(this.sceneTarget)
    r.render(scene, camera)
    this.quad.material = this.pre
    this.pre.uniforms.pixel.value.set(4 / w, 4 / h)
    r.setRenderTarget(this.light)
    r.render(this.quad, this.camera)
    this.quad.material = this.post
    this.post.uniforms.pixel.value.set(4 / w, 4 / h)
    r.setRenderTarget(null)
    r.render(this.quad, this.camera)
  }
}
