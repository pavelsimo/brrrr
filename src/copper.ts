import * as T from 'three'
import { visibleInstances } from './batch.ts'
import { boardStations } from './landmarks.ts'
import { railEdge } from './course.ts'
import { add, black, box, bright, drum, localLights, metal, steel } from './geometry.ts'
import type { Game } from './sim.ts'
import { intakeAt } from './turbines.ts'

export type CopperWorks = {
  source: T.Group
  flow: { value: number }
  surge: { value: number }
}

type Part = 'Capacitor' | 'HeatSink' | 'Relay'

// Build in card space. Gaps between banks frame the outer district and the sun.
export function copperDistrict(root: T.Group, game: Game, { source, flow, surge }: CopperWorks) {
  heatPipes(root, game)
  const stations = boardStations(game)
  source.updateMatrixWorld(true)
  const finish = metal(0xffffff, 0.36, 0.34)
  finish.vertexColors = true
  finish.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    // The enamel's mint bands receive the same moving wave as the board.
    // Run this on vertices so the cost is independent of screen coverage.
    shader.uniforms.flow = flow
    shader.uniforms.surge = surge
    const signal = 'varying float vSignal;\n'
    shader.vertexShader =
      signal +
      'uniform float flow, surge;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 tower = (instanceMatrix * vec4(position,1.)).xyz;
      float wave = 1.-smoothstep(0.,8.,abs(tower.z+surge));
      float ripple = .5+.5*cos(.26*(flow+tower.z)-.39*tower.y);
      vSignal = .45+.52*ripple+1.6*wave;
    `,
      )
    shader.fragmentShader =
      signal +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      vec3 paint = vColor.rgb;
      float status = smoothstep(.47,.78,paint.g-paint.r);
      totalEmissiveRadiance += paint*(.088+status*vSignal);
    `,
      )
  }
  const modules: Record<Part, T.Matrix4[]> = { Capacitor: [], HeatSink: [], Relay: [] }
  const place = (name: Part, x: number, z: number, width: number, height: number, angle: number) => {
    const pose = new T.Matrix4().makeRotationY(angle)
    pose.scale(new T.Vector3(width, height, width))
    modules[name].push(pose.setPosition(x, -16, -z))
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < game.course.finish / 14; i++) {
      const z = 14 * i + (side > 0 ? 7 : 0)
      const phase = (i + (side > 0 ? 3 : 0)) % 8
      let clearance = Math.max(game.halfpipe.edge(side, z, 9), railEdge(game.course.rails, side, z, 10))
      for (const pin of stations) {
        if (Math.abs(pin.z - z) < 14) clearance = Math.max(clearance, side * pin.x + 5)
      }
      const wave = Math.sin(i * 1.37 + side)
      const x = Math.max(22 + 2 * wave, clearance + 9)
      if (!intakeAt('tesla', side, z, 6)) {
        if (phase === 0 || phase === 5) {
          place('Relay', side * x, z, 0.94, 0.72 + 0.14 * wave, -side * 0.54)
        } else if (phase === 2 || phase === 4) {
          place('HeatSink', side * x, z, 1.08, 0.87 + 0.19 * wave, -side * 0.29)
        } else if (phase !== 7) {
          place('Capacitor', side * x, z, 0.98, 1.14 + 0.24 * wave, 0)
          place('Capacitor', side * (x - 1.6), z + 6, 0.68, 0.94 + 0.15 * wave, 0)
        }
      }
      if (phase % 3 === 0 && x < 26 && !intakeAt('tesla', side, z + 3, 5))
        place('Relay', side * (x + 12), z + 3, 1.06, 1.02 + 0.21 * wave, -side * 0.24)
    }
  }
  for (const name of Object.keys(modules) as Part[]) {
    // Meshopt stores a dequantisation transform below the named node.
    const mesh = source.getObjectByName(name)?.getObjectByProperty('isMesh', true)
    if (!(mesh instanceof T.Mesh)) continue
    const geometry: T.BufferGeometry = mesh.geometry
    geometry.computeBoundingBox()
    const units = modules[name].map((pose) => {
      pose.multiply(mesh.matrixWorld)
      return { pose, bounds: geometry.boundingBox!.clone().applyMatrix4(pose) }
    })
    const bank = visibleInstances(geometry, finish, units)
    bank.name = name
    root.add(bank)
  }
}

// A row of cooling pipes under the lip of each landing. Keep the entire
// bend below the playable plane and the open centre clear across the jump.
function heatPipes(root: T.Group, game: Game) {
  const pipe = metal(0xef743a, 0.54, 0.27)
  const ring = bright(0x64ffe1, 1.12)
  const radius = 1.86
  const elbow = new T.TorusGeometry(radius, 0.43, 12, 10, Math.PI / 2)
  const reach = 2.6
  const drop = 13
  const height = drop - 2 * radius
  for (const s of game.course.terrain) {
    if (s.id !== 'buffer' && s.id !== 'runout' && s.id !== 'bus') continue
    for (const sign of [-1, 1]) {
      const x = s.x + (sign * s.w!) / 2
      const y = s.y - 1.53
      const z = -s.z + s.d! * 0.21
      const column = x + sign * (reach + radius)
      box(root, steel, 1.24, 1.47, 5.63, x, y, z, 0.16)
      box(root, black, 0.55, 1.22, 5.26, x + sign * 0.63, y, z, 0.1)
      for (let j = -2; j <= 2; j++) {
        const depth = z + j * 1.04
        // A matched pair of quarter turns brings every line back to the
        // housing, with the same cross section all the way round the bend.
        for (const end of [0, 1]) {
          const level = y - end * drop
          const corner = add(
            root,
            new T.Mesh(elbow, pipe),
            x + sign * reach,
            level + (2 * end - 1) * radius,
            depth,
          )
          if (sign < 0) corner.rotation.y = Math.PI
          if (end) corner.rotation.x = Math.PI
          const arm = drum(root, pipe, 0.43, reach + 1, level, 12)
          arm.rotation.z = Math.PI / 2
          arm.position.set(x + (sign * (reach - 1)) / 2, level, depth)
        }
        drum(root, pipe, 0.43, height, y - drop / 2, 12).position.set(column, y - drop / 2, depth)
        for (const [mat, offset, r, w] of [
          [steel, 1, 0.5, 0.42],
          [ring, 1.2, 0.48, 0.12],
          [black, 1.33, 0.47, 0.12],
        ] as const) {
          const sleeve = drum(root, mat, r, w, y, 12)
          sleeve.rotation.z = Math.PI / 2
          sleeve.position.set(x + sign * offset, y, depth)
        }
      }
      for (const clamp of [3, 10]) {
        box(root, steel, 1.29, 0.87, 5.6, column, y - clamp, z, 0.16)
        box(root, black, 1.34, 0.42, 5.64, column, y - clamp, z)
        box(root, ring, 1.37, 0.13, 5.69, column, y - clamp, z)
      }
    }
  }
}
