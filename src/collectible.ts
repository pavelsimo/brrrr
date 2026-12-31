import * as T from 'three'
import { localLights, metal } from './geometry.ts'

// Turning the section on a lathe leaves a broad polished shoulder on each
// side. Two recessed channels carry light all the way around the bearing.
export function pickupRings(coins: T.Group[]) {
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
        mat4 pose = modelViewMatrix*instanceMatrix;
        vec4 eye = pose*vec4(position+vec3(.4,.414,.135),1.);
        float bank = dot(normalize(pose[0].xyz),vec3(0.,0.,1.));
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
  // Share one stream of visible transforms between the brass and the
  // glints. The original poses also drive the reflections on the deck.
  const rings = new T.InstancedMesh(rim, brass, coins.length)
  const glints = new T.InstancedMesh(new T.PlaneGeometry(0.86, 0.86), gleam, coins.length)
  glints.instanceMatrix = rings.instanceMatrix.setUsage(T.DynamicDrawUsage)
  rings.frustumCulled = glints.frustumCulled = false
  const root = new T.Group()
  root.add(rings, glints)
  const bounds = new T.Sphere()
  function update(frustum: T.Frustum) {
    let count = 0
    for (const coin of coins) {
      if (!coin.visible) continue
      // Include the outer corner of the glint as it enters the shot.
      bounds.set(coin.position, 1.21 * coin.scale.x)
      if (!frustum.intersectsSphere(bounds)) continue
      coin.updateMatrix()
      rings.setMatrixAt(count++, coin.matrix)
    }
    root.visible = count > 0
    glints.count = rings.count = count
    if (count) rings.instanceMatrix.needsUpdate = true
  }
  return { root, update }
}

// Preserve the cut and hue baked into the GLB and catch the studio strips
// independently on every facet as the crystal spins.
export function gemstone() {
  const material = new T.MeshBasicMaterial({ vertexColors: true })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 facet; varying float heightOnCut;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfacet=normalMatrix*normal; heightOnCut=position.y;',
      )
    shader.fragmentShader =
      'varying vec3 facet; varying float heightOnCut;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 n=normalize(facet);
      float rim=pow(max(0.,1.-abs(n.z)),2.);
      float light=dot(n,normalize(vec3(-.65,.42,.64)));
      float flash=pow(max(0.,dot(n,normalize(vec3(-.43,.57,.72)))),32.);
      // Reflect the lower facets back through the belt of the stone.
      float belt=1.-smoothstep(.012,.065,abs(heightOnCut-.2));
      float bounce=max(0.,dot(n,normalize(vec3(.58,-.73,.54))));
      diffuseColor.rgb*=.57+max(0.,light)+.85*bounce+1.15*rim;
      diffuseColor.rgb+=vec3(.57,.84,1.)*(.23*rim+.26*pow(bounce,9.));
      diffuseColor.rgb+=vec3(1.,.94,.86)*(1.43*flash+.52*belt);
      `,
      )
  }
  return material
}
