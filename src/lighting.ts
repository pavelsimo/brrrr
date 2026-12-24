import * as T from 'three'

// Bake the warm horizon and luminous strips on the two banks of the canyon
// once. The metal and glass see the strips even when they are off camera.
export function cityReflections(renderer: T.WebGLRenderer) {
  const studio = new T.Scene()
  const shell = new T.Mesh(
    new T.BoxGeometry(20, 20, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader: `
        varying vec3 ray;
        void main() {
          ray = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 ray;
        void main() {
          vec3 d = normalize(ray);
          vec3 sky = mix(vec3(.032,.044,.105),vec3(.31,.43,.94),smoothstep(-.12,.8,d.y));
          sky += vec3(1.05,.34,.21)*exp(-abs(d.y-.14)*8.);
          sky += vec3(12.,5.,2.)*pow(max(dot(d,normalize(vec3(-.26,.28,-1.))),0.),60.);
          // Broken tower silhouettes interrupt the hot horizon in reflections.
          float tower = floor(atan(d.x,-d.z)*11.);
          float height = .07+.33*fract(sin(42.8*tower)*813.);
          float side = smoothstep(.15,.55,abs(d.x));
          sky *= 1.-.91*side*(1.-smoothstep(height,height+.008,d.y));
          sky += side*vec3(1.3,.5,.21)*exp(-abs(height-d.y)*172.);
          // Vertical softboxes, racing strips, and a broad skylight.
          vec2 uv = d.zy / max(abs(d.x),.01);
          vec3 tint = d.x < 0. ? vec3(1.,.51,.19) : vec3(.16,.66,1.);
          if (abs(uv.y-.18)<.63 && (abs(uv.x-.35)<.08 || abs(uv.x-.62)<.025)) sky += tint*13.;
          if (abs(uv.x)<1.9 && abs(uv.y+.18)<.03) sky += tint*9.;
          if (d.y > .48 && abs(d.x+.23)<.36 && abs(d.z-.67)<.08) sky += vec3(8.,9.,10.);
          gl_FragColor = vec4(sky,1.);
        }`,
    }),
  )
  studio.add(shell)
  const pmrem = new T.PMREMGenerator(renderer)
  const map = pmrem.fromScene(studio, 0.025)
  pmrem.dispose()
  shell.geometry.dispose()
  shell.material.dispose()
  return map.texture
}

// Limit the shadow pass to mobile silhouettes. Baked course geometry uses
// the main camera's draw ranges and must not be culled by the light camera.
export class RaceLighting {
  private sun = new T.DirectionalLight(0xffb079, 2.7)
  constructor(scene: T.Scene, renderer: T.WebGLRenderer) {
    scene.environment = cityReflections(renderer)
    scene.environmentIntensity = 0.39
    renderer.shadowMap.type = T.PCFShadowMap
    const light = this.sun
    light.castShadow = true
    const shadow = light.shadow
    shadow.mapSize.set(1024, 1024)
    Object.assign(shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 68 })
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias = 0.025
    shadow.bias = -0.00045
    shadow.radius = 2.35
    const bounce = new T.DirectionalLight(0xafcfff, 0.82)
    bounce.position.set(4, 5, 6)
    const edge = new T.DirectionalLight(0x2dc3ff, 2.2)
    edge.position.set(10, 2, -6)
    scene.add(light, light.target, bounce, edge, new T.HemisphereLight(0xffeeff, 0x689afb, 0.34))
  }

  update(p: T.Vector3) {
    this.sun.target.position.set(p.x, p.y, p.z - 5)
    this.sun.position.set(p.x - 16, p.y + 16, p.z - 26)
  }
}

export function lightSurfaces(group: T.Object3D, cast = false) {
  group.traverse((part) => {
    if (
      part instanceof T.Mesh &&
      part.material instanceof T.MeshStandardMaterial &&
      !part.material.transparent
    ) {
      part.receiveShadow = true
      part.castShadow = cast
    }
  })
}
