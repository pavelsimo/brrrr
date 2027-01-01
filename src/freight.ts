import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { add, localLights, metal } from './geometry.ts'
import { carPitch, MetroTraffic } from './metro.ts'
import type { Rail } from './course.ts'
import type { Game } from './sim.ts'

// Use the same enamel for the station, suspension and train. Only the
// lamp and glass swatches in sky_metro.py have a full red channel.
function enamel() {
  const skin = metal(0xffffff, 0.24, 0.31)
  skin.vertexColors = true
  skin.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       vec3 paint = vColor.rgb;
       vec3 n = normalize(normal * mat3(viewMatrix));
       vec3 eye = normalize(vViewPosition * mat3(viewMatrix));
       vec3 r = reflect(-eye, n);
       float edge = pow(1.0 - clamp(dot(n,eye),0.,1.), 3.);
       float strip = smoothstep(.91,.995,dot(r,normalize(vec3(.1,.92,-.52))));
       float lamp = step(.989,paint.r);
       totalEmissiveRadiance += paint * (.09 + 1.42*lamp);
       totalEmissiveRadiance += (.14*edge + .33*strip)*vec3(.42,.67,1.);
       if (lamp > .5) diffuseColor.rgb *= .12;`,
    )
    // Keep blue stage lights as edge highlights on the warm lacquer.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `outgoingLight = totalDiffuse + min(totalSpecular, vec3(.51,.42,.36)) + totalEmissiveRadiance;
       #include <opaque_fragment>`,
    )
  }
  return skin
}

// Tinted panoramic glass reflects long light strips from the surrounding
// server racks. The cabin, passengers' seats and lights are behind the pane.
function glazing() {
  const glass = new T.MeshBasicMaterial({ transparent: true, depthWrite: false })
  glass.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 reflection; varying float edge;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
      vec3 v = normalize(-mvPosition.xyz);
      reflection = reflect(-v,n) * mat3(viewMatrix);
      edge = pow(1.-clamp(dot(n,v),0.,1.),3.);`,
      )
    shader.fragmentShader =
      'varying vec3 reflection; varying float edge;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `vec3 r=normalize(reflection);
       float b=r.x+r.y*.32;
       float glint = 1.-smoothstep(.049,.064,abs(b-.412));
       glint += .7*(1.-smoothstep(.007,.012,abs(b-.51)));
       glint += .58*(1.-smoothstep(.024,.037,abs(b+.532)));
       float sky = smoothstep(.1,.84,r.y);
       diffuseColor = vec4(mix(vec3(.95,.205,.011),vec3(.68,.27,.12),sky)+glint*vec3(.65,.97,1.3),
                           .22+.13*sky+.18*edge+.18*glint);`,
      )
  }
  return glass
}

// Each Blender module is one mesh. Keep its quantization transform inside
// the placement matrix, so only the ten roller matrices change during a pass.
function assemble(source: T.Group) {
  source.updateMatrixWorld()
  const skin = enamel()
  const panes = glazing()
  const mesh = (name: string) => source.getObjectByName(name)!.getObjectByProperty('isMesh', true) as T.Mesh
  const span = mesh('Viaduct')
  span.material = skin
  const train = new T.Group()
  function place(name: string, offsets: number[], material: T.Material = skin) {
    const part = mesh(name)
    const copies = add(train, new T.InstancedMesh(part.geometry, material, offsets.length))
    const pose = new T.Matrix4()
    for (const [i, offset] of offsets.entries()) {
      pose.makeRotationY(offset === -2 ? Math.PI : 0)
      pose.setPosition(offset * carPitch, 0, 0)
      copies.setMatrixAt(i, pose.multiply(part.matrixWorld))
    }
  }
  place('Cab', [-2, 2])
  place('Windshield', [-2, 2], panes)
  place('Coach', [-1, 0, 1])
  place('Glass', [-1, 0, 1], panes)
  place('Bellows', [-1.5, -0.5, 0.5, 1.5])
  const wheel = mesh('Roller')
  const pose = new T.Matrix4()
  return (parent: T.Group, cars: T.Group) => {
    parent.add(span.clone())
    cars.add(train.clone())
    const rollers = add(cars, new T.InstancedMesh(wheel.geometry, skin, 10))
    rollers.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // The full train fits within this sphere for every wheel rotation.
    rollers.boundingSphere = new T.Sphere(new T.Vector3(0, 4.24, 0), 16)
    return (x: number) => {
      for (let i = 0; i < 10; i++) {
        const axle = (Math.floor(i / 2) - 2) * carPitch + (i % 2 ? 0.91 : -0.91)
        pose.makeRotationZ(-x / 0.72).setPosition(axle, 4.24, 0)
        rollers.setMatrixAt(i, pose.multiply(wheel.matrixWorld))
      }
      rollers.instanceMatrix.needsUpdate = true
    }
  }
}

export function express(root: T.Group, rails: Rail[]) {
  const traffic = new MetroTraffic(rails)
  const stations = traffic.lines.map((line) => {
    const station = add(root, new T.Group(), 0, line.y, -line.z)
    station.rotation.y = line.angle
    station.scale.setScalar(line.scale)
    const train = add(station, new T.Group())
    train.visible = false
    return { station, train, line, spin: undefined as ((x: number) => void) | undefined }
  })
  const ready = new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(import.meta.env.BASE_URL + 'sky-metro.glb')
    .then(({ scene }) => {
      const install = assemble(scene)
      for (const item of stations) item.spin = install(item.station, item.train)
    })
    .catch((error) => console.warn('Sky Metro unavailable', error))
  return {
    ready,
    update(g: Game, reduced: boolean) {
      traffic.update(g, reduced)
      for (const { station, train, line, spin } of stations) {
        station.visible = line.z > g.p.z - 40 && line.z < g.p.z + 240
        train.visible = line.active
        if (!train.visible) continue
        train.position.x = line.x
        spin?.(line.x)
      }
    },
  }
}
