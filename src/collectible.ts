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
    16,
    0.032,
    Math.PI / 2 - 0.064,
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
  // All four quarters share a single draw. On contact they fan out to
  // the four corners where the crew appears. Glints stay on intact rings.
  const rings = new T.InstancedMesh(rim, brass, coins.length * 4)
  const glints = new T.InstancedMesh(new T.PlaneGeometry(0.86, 0.86), gleam, coins.length)
  rings.instanceMatrix.setUsage(T.DynamicDrawUsage)
  glints.instanceMatrix.setUsage(T.DynamicDrawUsage)
  rings.frustumCulled = glints.frustumCulled = false
  const root = new T.Group()
  root.add(rings, glints)
  const bounds = new T.Sphere()
  const pose = new T.Matrix4()
  const size = new T.Vector3()
  const splitAt = new Map<number, number>()
  function update(frustum: T.Frustum, time: number) {
    rings.count = glints.count = 0
    for (const [i, coin] of coins.entries()) {
      const start = splitAt.get(i)
      const u = start === undefined ? 0 : (time - start) / 0.24
      if (u >= 1 || u < 0) splitAt.delete(i)
      const splitting = splitAt.has(i)
      if (!coin.visible && !splitting) continue
      bounds.set(coin.position, splitting ? 2 : 1.21 * coin.scale.x)
      if (!frustum.intersectsSphere(bounds)) continue
      coin.updateMatrix()
      if (!splitting) glints.setMatrixAt(glints.count++, coin.matrix)
      for (let k = 0; k < 4; k++) {
        const angle = (k * Math.PI) / 2
        pose.makeRotationZ(angle)
        if (splitting) {
          const side = k < 2 ? 1 : -1
          const up = k === 1 || k === 2 ? 1 : -1
          const out = 1 - (1 - u) ** 2
          pose.scale(size.setScalar(1 - u * u))
          pose.setPosition(side * 0.86 * out, (0.46 + up * 0.38) * out, 0)
        }
        rings.setMatrixAt(rings.count++, pose.premultiply(coin.matrix))
      }
    }
    root.visible = rings.count > 0
    if (rings.count) rings.instanceMatrix.needsUpdate = true
    if (glints.count) glints.instanceMatrix.needsUpdate = true
  }
  return { root, update, splitAt }
}
