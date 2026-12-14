import * as T from 'three'

// A distant die seen edge-on. Its luminous rings and the slotted sunrise
// stay on the horizon as the player travels the length of the board.
export function horizon(root: T.Group, color: number) {
  const sky = new T.Mesh(
    new T.BoxGeometry(2, 2, 2),
    new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(color) } },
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
        uniform vec3 tint;
        float hash(vec2 p) {
          vec3 q = fract(p.xyx*vec3(.1031,.103,.0973));
          q += dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        void main(){
          vec3 d = normalize(direction);
          vec3 pole = normalize(vec3(-.25,.25,-1.));
          float r = length(d-pole);
          float angle = dot(d-pole,normalize(vec3(.24,.91,.16)));
          float disk = length(vec2(r, angle*3.5));
          float horizon = exp(-4.4*abs(d.y-.097));
          vec3 sky = vec3(.005,.012,.05)+vec3(.045,.15,.37)*horizon;
          sky += tint*(.17*horizon + .082*exp(-abs(d.y)*1.8));
          vec2 coords = d.xy*74.+d.z*32.;
          float seed = hash(floor(coords));
          float star = max(0.,1.-length(fract(coords)-.5)*7.);
          sky += smoothstep(.93,.99,seed)*star*.44;
          sky += vec3(.81,.17,.036)*exp(-r*5.2);
          float line = abs(disk-.32);
          float arc = exp(-line*220.) + .42*exp(-abs(disk-.35)*280.);
          sky += vec3(.56,.29,.12)*arc;
          float sun = 1.-smoothstep(.133,.135,r);
          float band = smoothstep(.04,.18,abs(fract(d.y*61.)-.5));
          sun *= mix(band,1.,smoothstep(.18,.28,d.y));
          sky += mix(vec3(1.,.22,.06),vec3(1.,.88,.5),smoothstep(.14,.37,d.y))*sun;
          gl_FragColor = vec4(sky,1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 100
  root.add(sky)
}
