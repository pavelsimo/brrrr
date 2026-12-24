import * as T from 'three'
import { add, localLights, metal } from './geometry.ts'

// Turning the section on a lathe leaves a broad polished shoulder on each
// side. Two recessed channels carry light all the way around the bearing.
export function pickup() {
  const ring = new T.Group()
  const profile = [
    [0.438, -0.074],
    [0.446, -0.096],
    [0.488, -0.116],
    [0.615, -0.116],
    [0.694, -0.066],
    [0.694, 0.066],
    [0.615, 0.116],
    [0.488, 0.116],
    [0.446, 0.096],
    [0.438, 0.074],
    [0.438, -0.074],
  ]
  const rim = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    64,
  )
  rim.rotateX(Math.PI / 2)
  const brass = metal(0xffaf29, 0.79, 0.188)
  brass.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    shader.vertexShader =
      'varying vec3 bearing;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbearing=position;')
    shader.fragmentShader =
      'varying vec3 bearing;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        float r = length(bearing.xy);
        float aa = max(.001, .5*fwidth(r));
        float bezel = 1.-smoothstep(.019-aa,.019+aa,abs(r-.478));
        float stripe = 1.-smoothstep(.038-aa,.038+aa,abs(r-.564));
        vec2 axis = bearing.xy/r;
        float groove = min(abs(axis.x),abs(axis.y));
        float shadow = 1.-smoothstep(.068-aa,.068+aa,groove);
        float burnish = .55+.45*sin(dot(axis,vec2(4.,6.)));
        diffuseColor.rgb *= 1.-.86*shadow;
        totalEmissiveRadiance += vec3(1.,.297,.004)*(.13+burnish*.69+stripe*1.82)*(1.-shadow*.94);
        totalEmissiveRadiance += bezel*vec3(2.4,1.52,.55);
      `,
      )
  }
  add(ring, new T.Mesh(rim, brass))
  // Fade the glints at distance, leaving the gold silhouette for navigation.
  const gleam = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 p;
      varying float flash;
      void main(){
        p = position.xy;
        vec4 eye = modelViewMatrix*vec4(position,1.);
        float bank = dot(normalize(modelViewMatrix[0].xyz),vec3(0.,0.,1.));
        flash = (.36+.64*pow(max(0.,1.-abs(bank-.14)),6.))*(1.-smoothstep(8.,20.,-eye.z));
        gl_Position = projectionMatrix*eye;
      }
    `,
    fragmentShader: `
      varying vec2 p;
      varying float flash;
      void main(){
        vec2 d = abs(p);
        float star = max(0.,1.-(d.x+d.y+58.*d.x*d.y)*2.6);
        float aura = exp(-12.*length(d));
        gl_FragColor = vec4(vec3(2.,1.33,.68),flash*(3.8*star*star+aura));
        #include <colorspace_fragment>
      }
    `,
  })
  add(ring, new T.Mesh(new T.PlaneGeometry(0.86, 0.86), gleam), 0.4, 0.414, 0.135)
  return ring
}

// Preserve the cut and hue baked into the GLB and catch the studio strips
// independently on every facet as the crystal spins.
export function gemstone() {
  const material = new T.MeshBasicMaterial({ vertexColors: true })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 facet;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfacet=normalMatrix*normal;',
      )
    shader.fragmentShader =
      'varying vec3 facet;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 n=normalize(facet);
      float rim=pow(max(0.,1.-abs(n.z)),2.);
      float spark=pow(max(0.,dot(n,normalize(vec3(-.43,.57,.72)))),48.);
      diffuseColor.rgb*=1.24+.88*rim;
      diffuseColor.rgb+=vec3(.62,.86,1.)*(1.56*spark+.15*rim);
      `,
      )
  }
  return material
}
