import * as T from 'three'
import type { Sky } from './atmosphere.ts'
import { aperture, bank, center, edge, freightHalfWidth, gateFor, type TunnelRun } from './tunnel.ts'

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

const daylight = new T.Color(0xffb079)
const skylight = new T.Color(0xa6c8ff)
const cityEdge = new T.Color(0x2dc3ff)
const field = new T.Color(0xff642c)
const port = new T.Color(0x41ffe1)
const express = new T.Color(0xffb038)

// Limit the shadow pass to mobile silhouettes. Baked course geometry uses
// the main camera's draw ranges and must not be culled by the light camera.
export class RaceLighting {
  private sun = new T.DirectionalLight(daylight, 2.7)
  private rim = new T.DirectionalLight(cityEdge, 2.2)
  private reflection = new T.Color()
  private scene: T.Scene
  constructor(scene: T.Scene, renderer: T.WebGLRenderer) {
    this.scene = scene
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
    this.rim.position.set(10, 2, -6)
    scene.add(light, light.target, bounce, this.rim, new T.HemisphereLight(0xffeeff, 0x689afb, 0.34))
  }

  update(p: T.Vector3, sky: Sky, run?: TunnelRun) {
    this.sun.target.position.set(p.x, p.y, p.z - 5)
    // Swing the baked sky on the brushed surfaces with the sun. Reuse
    // the single filtered environment even when courses change mid-frame.
    const solar = sky.daylight.value
    this.scene.environmentRotation.y = -0.25 - Math.atan2(solar.x, -solar.z)
    this.scene.environmentIntensity = 0.29 + 0.1 * sky.weather.value.w
    this.sun.position.set(p.x + solar.x * 63, p.y + 16, p.z - 26)
    this.sun.color.copy(daylight).lerp(sky.radiance.value, 0.64)
    this.sun.intensity = 2.26 + 0.44 * sky.weather.value.w
    this.rim.color.copy(cityEdge).lerp(sky.band.value, 0.29)
    this.rim.intensity = 2.2
    this.rim.position.set(10, 2, -6)
    if (!run) return
    const { tube } = run

    // Reuse the two outdoor lights on 07 and the escorts. Daylight fades
    // through the open ends. Along the link the nearest barrier becomes
    // the rim light, sweeping across the hull as the pilot banks.
    const z = -p.z
    const inside =
      (tube.kind === 'iris' ? 1 : 0.3) *
      T.MathUtils.smoothstep(Math.min(z - tube.entry.z, tube.end - z), 0, 15)
    this.sun.color.lerp(skylight, inside)
    this.sun.intensity -= 1.31 * inside
    this.rim.color.lerp(skylight, inside)
    this.rim.intensity -= 1.23 * inside
    for (const gate of tube.walls) {
      const wall = gate.index === run.next ? gateFor(run)! : gate
      const gap = wall.z - z
      if (Math.abs(gap) >= 12) continue
      const c = center(tube, z)
      const x = p.x - c.x,
        y = p.y + 0.8 - c.y
      const dir = aperture(wall, z)
      const margin =
        wall.kind === 'freight'
          ? Math.min(freightHalfWidth - Math.abs(x - dir.x), wall.portRadius - Math.abs(y - dir.y))
          : wall.portRadius
            ? wall.portRadius - Math.hypot(x - dir.x, y - dir.y)
            : (x * dir.x + y * dir.y) / bank - edge
      const clear = T.MathUtils.smoothstep(margin, -1.7, 0.85)
      const gold = wall.express
        ? 1 - T.MathUtils.smoothstep(Math.hypot(x - wall.packet.x, y - wall.packet.y), 1.2, 3.2)
        : 0
      const amount = 1 - T.MathUtils.smoothstep(Math.abs(gap), 0, 11)
      this.reflection.copy(field).lerp(port, clear).lerp(express, gold)
      this.rim.color.lerp(this.reflection, amount)
      this.rim.intensity += 2.96 * amount
      this.rim.position.x += (T.MathUtils.lerp(dir.x, wall.packet.x, gold) - 10) * amount
      this.rim.position.y += (T.MathUtils.lerp(dir.y, wall.packet.y, gold) - 2) * amount
      this.rim.position.z += (4.6 - 0.55 * gap) * amount
      break
    }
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

// Three includes the point light count in every shader key. Share the
// five-lamp setup of the other lit stages across the longer skyways.
// Reject only lights whose *entire* range misses the current camera.
// Wide or oblique views can keep extra lamps when necessary.
export function gantryLights(root: T.Group) {
  const lamps = root.children.filter((o): o is T.PointLight => o instanceof T.PointLight)
  const slots = 5
  while (lamps.length < slots) {
    const off = new T.PointLight(0, 0, 1)
    root.add(off)
    lamps.push(off)
  }
  for (const [i, lamp] of lamps.entries()) lamp.visible = i < slots
  if (lamps.length === slots) return
  const range = new T.Sphere()
  return (frustum: T.Frustum) => {
    let count = lamps.length
    for (const lamp of lamps) {
      // The stage root is at the origin. Allow for floating point error
      // at a grazing angle and keep the original light order.
      range.set(lamp.position, lamp.distance + 0.01)
      lamp.visible = count <= slots || !lamp.distance || frustum.intersectsSphere(range)
      if (!lamp.visible) count--
    }
  }
}
