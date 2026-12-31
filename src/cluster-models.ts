import * as T from 'three'
import { moduleBank, type DistrictKit } from './batch.ts'
import { districtParts, mountAt } from './cluster-parts.ts'
import { copperFinish } from './copper.ts'
import { cities } from './flight.ts'
import { channelSurface, impellers, industrialFinish, pour } from './industrial.ts'
import { levels } from './levels.ts'
import { mirageDisplay } from './mirage-screens.ts'
import { stationBank } from './silicon.ts'
import type { View } from './view.ts'
import { machines, onSilicon } from './workstations.ts'

// An independent clock lets the map keep running while a race is paused.
// All placements are world-space, including the instance culling boxes.
export function clusterModels(scene: T.Scene, sources: View['clusterSources']) {
  const flow = { value: 0 }
  const kit = (source: T.Group): DistrictKit => ({ source, flow, surge: { value: -1000 } })
  const { mast, supports, signal } = mirageDisplay()
  const exhibits = cities.map((p) => {
    const id = levels[p.i]
    const root = new T.Group()
    root.name = id + '-machinery'
    scene.add(root)
    const pose = mountAt(p)
    const parts = districtParts(id)
    if (onSilicon(id) && sources.silicon) {
      stationBank(root, id, kit(sources.silicon), parts[machines[id].part].map(pose))
    }
    if (id === 'ada') {
      mast.add(supports)
      mast.applyMatrix4(pose([0, 7.72, 4.62, 0.336, -0.3]))
      root.add(mast)
    }
    if (id === 'tesla' && sources.copper) {
      const finish = copperFinish(kit(sources.copper))
      for (const [part, mounts] of Object.entries(parts))
        moduleBank(root, sources.copper, part, finish, mounts.map(pose))
    }
    if (id === 'ampere' || id === 'maxwell' || id === 'kepler') {
      const hot = id === 'ampere'
      const tank = new T.Vector4(p.x, p.y - 0.17, p.z - 5.62, hot ? 4.2 : 3.2)
      const floor = new T.Mesh(
        new T.PlaneGeometry(13.18, 10.79).rotateX(-Math.PI / 2),
        channelSurface(flow, hot, tank),
      )
      floor.position.set(tank.x, tank.y, tank.z)
      root.add(floor)
    }
    if ((id === 'maxwell' || id === 'ampere') && sources.carriers) {
      const hot = id === 'ampere'
      const hardware = kit(sources.carriers)
      const finish = industrialFinish(hot, hardware)
      for (const [part, mounts] of Object.entries(parts))
        moduleBank(root, hardware.source, part, finish, mounts.map(pose))
      if (hot) {
        for (const mount of parts.Caster) {
          const stream = new T.Group()
          pour(stream, hardware, 0, 0, 0)
          stream.applyMatrix4(pose(mount))
          root.add(stream)
        }
      } else impellers(root, hardware, parts.Loop.map(pose))
    }
    root.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    return { root, p }
  })
  return (time: number, position: T.Vector3) => {
    flow.value = time * 18
    signal.uniforms.clock.value = time
    // Keep neighbouring stations visible during turns and free flight.
    for (const { root, p } of exhibits) root.visible = Math.hypot(p.x - position.x, p.z - position.z) < 72
  }
}
