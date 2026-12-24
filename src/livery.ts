import * as T from 'three'
import { add, batch, black, box, bright, drum, halo, hoop, localLights, metal } from './geometry.ts'

// Iridescent, smoke-tinted glass. The skyline rides over the curved brow as
// the robot turns, including in the shop where there's no city to reflect.
export function faceplate() {
  const glass = metal(0x080d24, 0.41, 0.165)
  glass.envMapIntensity = 0.67
  glass.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      vec3 eye = normalize(vViewPosition);
      vec3 sky = transformDirectionByInverseViewMatrix(reflect(-eye, normalize(vNormal)),viewMatrix);
      float azimuth = atan(sky.x,sky.z)*19.;
      float tower = fract(sin(floor(azimuth)*13.17)*924.61);
      float skyline = smoothstep(.08+.17*tower,.115+.17*tower,sky.y);
      float highlight = pow(max(0.,1.-abs(dot(eye, normalize(vNormal)))),2.);
      vec3 reflection = mix(vec3(1.,.32,.08),vec3(.09,.52,1.),smoothstep(-.4,.4,sky.x));
      totalEmissiveRadiance += reflection * (.21 * highlight + .19 * skyline * exp(-abs(sky.y-.16)*6.));
      `,
    )
  }
  return glass
}

// Keep the race number large enough to read when the camera pulls back.
// The cut corners and forward lean mirror the BRRRR lettering.
function racingNumber(mesh: T.Mesh) {
  function polygon(points: number[][]) {
    return new T.Shape(points.map(([x, y]) => new T.Vector2((x + y * 0.19) * 0.0095, y * 0.01)))
  }
  const zero = polygon([
    [-27, -14],
    [-27, 14],
    [-22, 19],
    [-6, 19],
    [-1, 14],
    [-1, -14],
    [-6, -19],
    [-22, -19],
  ])
  zero.holes.push(
    polygon([
      [-18, -11],
      [-10, -11],
      [-10, 11],
      [-18, 11],
    ]),
  )
  const seven = polygon([
    [3, 19],
    [27, 19],
    [27, 11],
    [15, -19],
    [4, -19],
    [17, 10],
    [3, 10],
  ])
  mesh.geometry = new T.ShapeGeometry([zero, seven])
  mesh.rotation.set(0, Math.PI, 0)
  mesh.position.set(0, -0.035, -0.795)
  mesh.material = bright(0xfff8ea, 1.24)
}

function fairing(shell: T.MeshStandardMaterial, trim: T.MeshStandardMaterial) {
  shell.color.setHex(0xf6e6d0)
  shell.metalness = 0.21
  shell.roughness = 0.213
  // Follow the curvature of the molded shell. Use the actual trim color so
  // every cosmetic kit swaps the paint and pinstripes together.
  shell.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    shader.uniforms.paint = { value: trim.color }
    shader.vertexShader =
      'varying vec3 casing;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncasing = position;')
    shader.fragmentShader =
      'varying vec3 casing; uniform vec3 paint;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        float x = abs(casing.x);
        float aa = max(.001, .5*fwidth(casing.x));
        float stripe = 1.-smoothstep(.049-aa,.049+aa,abs(x-.311));
        float keyline = 1.-smoothstep(.014-aa,.014+aa,abs(x-.405));
        diffuseColor.rgb = mix(diffuseColor.rgb,paint,stripe);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.013,.029,.074),keyline);
        diffuseColor.rgb *= mix(.58,1.,smoothstep(-.5,.25,casing.y));
      `,
      )
  }
}

// Mount the fairing trim in the Blender model's coordinate system, so it
// follows the suspension and also appears on the shop's independent copy.
export function livery(model: T.Group, fins: T.Group) {
  const fittings = new T.Group()
  const vents = new T.Group()
  const orange = (model.getObjectByName('Backplate') as T.Mesh).material as T.MeshStandardMaterial
  const shell = (model.getObjectByName('Shell') as T.Mesh).material as T.MeshStandardMaterial
  fairing(shell, orange)
  const titanium = metal(0x9aaccd, 0.83, 0.24)
  const runningLight = bright(0xffb347, 2.8)
  racingNumber(model.getObjectByName('07') as T.Mesh)
  const visor = model.getObjectByName('Visor') as T.Mesh
  visor.material = faceplate()
  box(fittings, black, 0.783, 0.565, 0.092, 0, -0.035, -0.744, 0.045)
  for (const sign of [-1, 1]) {
    const x = sign * 0.34
    for (const y of [-0.253, 0.171]) {
      box(fittings, titanium, 0.04, 0.04, 0.015, x, y, -0.79)
    }
    // A matched pair of turbofans with bright ceramic throats.
    const pod = add(vents, new T.Group(), sign * 0.753, -0.288, -0.426)
    pod.rotation.x = -Math.PI / 2
    drum(pod, black, 0.158, 0.31, 0, 24)
    drum(pod, orange, 0.162, 0.13, 0.024, 24)
    drum(pod, titanium, 0.149, 0.055, 0.134, 24)
    drum(pod, black, 0.126, 0.024, 0.165, 24)
    hoop(pod, runningLight, 0.094, 0.017, 0.181)
    drum(pod, runningLight, 0.05, 0.024, 0.184, 16)
    for (const part of [...pod.children]) vents.attach(part)
    pod.removeFromParent()
  }
  hoop(fittings, runningLight, 0.37, 0.015, -0.754)
  hoop(fittings, titanium, 0.36, 0.024, -0.797)
  batch(vents)
  vents.position.copy(fins.position).negate()
  fins.add(vents)
  batch(fittings)
  model.add(fittings)
  halo(model, 0xff950c, 1.6, 0.75, 0, -0.92, -0.33)
}
