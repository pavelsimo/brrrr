import * as T from 'three'

// All ribbons use normalized longitudinal coordinates so bright points
// stay on the emitters even as the distance between them changes.
export const signalTime = { value: 0 }

export function linkMaterial(kind: 'fence' | 'flight' | 'tether') {
  const material = new T.ShaderMaterial({
    uniforms: {
      seconds: signalTime,
      tether: { value: Number(kind === 'tether') },
      fence: { value: Number(kind === 'fence') },
    },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 at;
      varying float span;
      void main() {
        at = vec2(uv.x,2.*uv.y-1.);
        span = length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 at;
      varying float span;
      uniform float seconds, tether, fence;
      void main(){
        float x=at.x, y=at.y, edge=min(x,1.-x)*span;
        float px=clamp(fwidth(y)*.46,.012,.27);
        float d=abs(y);
        float hot=1.-smoothstep(.072-px,.12+px,d);
        float pulse=cos(3.6*edge+seconds*11.);
        float arc=sin(21.*x+seconds*6.2)+.32*sin(56.*x-seconds*17.);
        float strand=abs(y-(.17+.24*tether)*arc*sin(x*3.141593));
        float wire=1.-smoothstep(.027-px,.065+px,strand);
        float shell=abs(d-.43-.055*pulse);
        float rails=1.-smoothstep(.038-px,.074+px,shell);
        float flare=exp(-3.2*edge)*max(0.,1.-d);
        float spark=pow(max(0.,pulse),7.);
        vec3 hue=mix(vec3(1.86,.008,.057),vec3(1.12,.012,.33),tether);
        vec3 ice=mix(vec3(2.,.44,.15),vec3(.16,1.42,2.1),tether);
        vec3 color=hue*(.83+.28*spark+.42*rails)+ice*wire;
        color+=vec3(1.72,1.46,1.28)*(hot+.54*flare)+ice*spark*rails;
        float a=hot+wire*.68+rails*(.41+.51*fence)+flare+.63*exp(-3.35*d);
        gl_FragColor=vec4(color,min(1.,a)*(1.-smoothstep(.76,1.,d)));
        #include <colorspace_fragment>
      }`,
  })
  material.forceSinglePass = true
  return material
}

// A ribbon with its long axis along local Z. Project the short axis into
// the view plane so even an end-on laser reads against a busy background.
export function rayMaterial(color: T.Color) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { ink: { value: color }, seconds: signalTime },
    vertexShader: `
      varying vec2 at;
      void main(){
        vec3 z = modelViewMatrix[2].xyz;
        vec3 eye = modelViewMatrix[3].xyz;
        vec3 across = cross(z,eye);
        float r = length(modelViewMatrix[0].xyz);
        at=vec2(uv.x,uv.y*2.-1.);
        eye += z*position.x + across*(r*at.y*4.2/max(.00001,length(across)));
        gl_Position=projectionMatrix*vec4(eye,1.);
      }`,
    fragmentShader: `
      varying vec2 at;
      uniform vec3 ink;
      uniform float seconds;
      void main(){
        float d=abs(at.y);
        float aa=clamp(fwidth(d)*.5,.015,.29);
        float hot=1.-smoothstep(.073-aa,.166+aa,d);
        float wave=pow(max(0.,cos(20.*at.x-seconds*18.)),5.);
        float rim=1.-smoothstep(.032-aa,.09+aa,abs(d-.39-.04*wave));
        float glow=1.-smoothstep(.05,1.,d);
        vec3 rgb=ink*(1.+.63*wave)+vec3(1.9,1.74,1.32)*hot;
        gl_FragColor=vec4(rgb,min(1.,hot+.49*glow*glow+.41*rim));
        #include <colorspace_fragment>
      }`,
  })
  mat.forceSinglePass = true
  return mat
}

export function rayMesh(material: T.ShaderMaterial) {
  const mesh = new T.Mesh(new T.PlaneGeometry(), material)
  // Shader extrudes a unit plane along Z rather than X.
  mesh.frustumCulled = false
  return mesh
}

// A narrow polished girdle separates the crown and pavilion. The diagonal
// facets catch opposite highlights as a prism turns toward the camera.
export function crystal() {
  const geo = new T.LatheGeometry(
    [
      new T.Vector2(0, -1),
      new T.Vector2(0.97, -0.095),
      new T.Vector2(1, 0.044),
      new T.Vector2(0.52, 0.63),
      new T.Vector2(0, 1),
    ],
    6,
    Math.PI / 6,
  ).toNonIndexed()
  geo.computeVertexNormals()
  return geo
}

export function crystalMaterial(color: T.Color) {
  return new T.ShaderMaterial({
    uniforms: { ink: { value: color } },
    vertexShader: `
      varying vec3 face,eye;
      varying float altitude;
      void main(){
        vec4 p=vec4(position,1.);
        vec3 n=normal;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
          mat3 basis=mat3(instanceMatrix);
          n/=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
          n=basis*n;
        #endif
        eye=-(modelViewMatrix*p).xyz;
        altitude=position.y;
        face=normalMatrix*n;
        gl_Position=projectionMatrix*vec4(-eye,1.);
      }`,
    fragmentShader: `
      varying vec3 face,eye;
      varying float altitude;
      uniform vec3 ink;
      void main(){
        vec3 n=normalize(face), v=normalize(eye);
        float light=dot(n,normalize(vec3(-.72,.4,.6)));
        float cut=.16+.72*max(light,0.)+.36*max(-n.y,0.);
        float seam=1.-smoothstep(.042,.095,abs(altitude+.024));
        float edge=pow(1.-clamp(dot(n,v),0.,1.),2.);
        float flash=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.4,.52,.78)))),8.);
        vec3 col=ink*(cut+edge)+vec3(.05,.06,.20)*max(-light,0.);
        col+=vec3(1.5,1.52,1.73)*(flash+.62*edge+.7*seam);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// The plate, inset symbol and four edge lights are baked into the same
// draw. Sweep a highlight across the bevels, leaving the glyph filled in.
export function powerEnamel(color: T.Color) {
  return new T.ShaderMaterial({
    uniforms: { ink: { value: color }, seconds: signalTime },
    vertexShader: `
      varying vec3 local, face;
      void main(){
        local=position;
        face=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 local, face;
      uniform vec3 ink;
      uniform float seconds;
      void main(){
        vec2 p=local.xy;
        vec3 n=normalize(face);
        float d=abs(p.x)+abs(p.y);
        float edge=smoothstep(.72,.81,d);
        float glyph=smoothstep(.246,.26,local.z);
        float stripe=abs(p.x-.55*p.y+1.6-3.4*fract(.53*seconds));
        float shine=1.-smoothstep(.0,.21,stripe);
        float bright=pow(max(0.,dot(n,normalize(vec3(-.6,.6,.54)))),5.);
        float corner=pow(max(0.,cos(4.5*(p.x+p.y*.63)-seconds*6.)),5.);
        float cut=step(abs(p.x),abs(p.y));
        float inset=1.-smoothstep(.008,.04,abs(d-.665));
        vec3 glass=vec3(.003,.005,.021)+ink*(.004+.013*cut+.055*inset);
        vec3 rim=ink*(.81+.48*p.y+.45*bright+.43*corner);
        rim+=vec3(.83,.96,1.)*(.54*shine+.57*corner+.18*bright);
        // Keep the glyph at its original contrast even under a white glint.
        gl_FragColor=vec4(mix(mix(glass,ink,glyph),rim,edge),1.);
        #include <colorspace_fragment>
      }`,
  })
}
