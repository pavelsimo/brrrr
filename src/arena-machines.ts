import * as T from 'three'

// When a guardian passes between the camera and 07, cut a small window
// through the foreground armor. Project onto the player's sightline
// in view space so the window follows a jump without another render.
export function pilotWindow(core: T.Object3D) {
  const pilot = { value: new T.Vector3() }
  const patched = new Set<T.Material>()
  core.traverse((o) => {
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial) || patched.has(o.material))
      return
    const mat = o.material
    patched.add(mat)
    const compile = mat.onBeforeCompile
    const key = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => key + '-pilot'
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer)
      shader.uniforms.pilot = pilot
      shader.vertexShader =
        'uniform vec3 pilot; varying vec3 sight;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        vec3 rider=(viewMatrix*vec4(pilot,1.)).xyz;
        sight=vec3(mvPosition.xy*rider.z-mvPosition.z*rider.xy,mvPosition.z-rider.z);
      `,
        )
      shader.fragmentShader =
        'varying vec3 sight;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
        #include <clipping_planes_fragment>
        if (sight.z>-.12){
          float clear=length(sight.xy)/max(1.,vViewPosition.z);
          if(clear<1.58 && clear<1.04+.54*fract((gl_FragCoord.x+gl_FragCoord.y)*.25))discard;
        }
      `,
        )
    }
  })
  return pilot.value
}
