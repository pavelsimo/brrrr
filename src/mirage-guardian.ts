import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bake } from './batch.ts'
import { localLights } from './geometry.ts'
import { cues, joint, rise, type Performance, type Rig } from './headliner-art.ts'

// Use the same head, star, wing facets and mount points as trailer scene 19.
// Keep Blender's individual finishes and the original bloodstone eye swap.
export function mirage({ core, head, banks }: Rig, source: T.Group): Performance {
  const iris = joint(head, 0, 0, 0, 'Pupils')
  const eyes = new T.MeshStandardMaterial({ color: 0x5c0010, emissive: 0xff0028, emissiveIntensity: 1.48 })
  eyes.name = 'Mirage glow'
  const palette = new Map<T.MeshStandardMaterial, T.MeshStandardMaterial>()
  let index = 0
  for (const root of [head, ...banks]) {
    const original = source.getObjectByName(root.name)!
    root.position.copy(original.position)
    original.updateWorldMatrix(true, true)
    const inverse = original.matrixWorld.clone().invert()
    const groups = new Map<T.Object3D, Map<T.MeshStandardMaterial, T.BufferGeometry[]>>()
    for (const part of original.children) {
      // gltfpack can add a child transform for quantized coordinates.
      const mesh = part.getObjectByProperty('isMesh', true) as T.Mesh<
        T.BufferGeometry,
        T.MeshStandardMaterial
      >
      const local = mesh.clone()
      local.matrix
        .multiplyMatrices(inverse, mesh.matrixWorld)
        .decompose(local.position, local.quaternion, local.scale)
      const geo = bake(local)
      geo.computeBoundingBox()
      const c = geo.boundingBox!.getCenter(new T.Vector3())
      const n = geo.attributes.position.count
      const piece = new T.BufferAttribute(new Float32Array(n * 4), 4)
      const seed = (++index * 0.61803398875) % 1
      for (let j = 0; j < n; j++) piece.setXYZW(j, c.x, c.y, c.z, seed)
      geo.setAttribute('piece', piece)
      const target = /Pupil|Gleam/.test(part.name) ? iris : root
      if (!groups.has(target)) groups.set(target, new Map())
      const group = groups.get(target)!
      const pigment = /Prism[_ ]eye/.test(part.name) ? eyes : mesh.material
      if (!group.has(pigment)) group.set(pigment, [])
      group.get(pigment)!.push(geo)
    }
    for (const [pivot, group] of groups)
      for (const [pigment, geos] of group) {
        let mat = palette.get(pigment)
        if (!mat) {
          mat = pigment === eyes ? eyes : pigment.clone()
          mat.onBeforeCompile = localLights
          palette.set(pigment, mat)
        }
        pivot.add(new T.Mesh(mergeGeometries(geos), mat))
      }
  }

  return (g, t, still) => {
    const { b, side, h, hit, recoil, aim, load, press, intro, ko } = cues(g, still)
    const sway = Math.sin(t * 3.1)
    const beat = Math.sin(t * 5.1)
    const bow = 1 - rise(intro, 18, 98)
    const dx = g.p.x - b.center.x
    const dz = b.center.z - g.p.z
    const pitch = Math.atan2(3.35 + b.center.y - g.p.y, Math.hypot(dx, 8.5 + dz))
    const turn = Math.atan2(dx, Math.max(7, 8 + dz))
    const kick = h < 0 ? 0 : (1 - rise(h, 0, 56)) * Math.sin(Math.min(1, h / 56) * 5.5)
    const fall = rise(ko, 0.25, 0.53)
    const jolt = Math.sin(Math.PI * rise(ko, 0, 0.36))
    // The vault adds the original Reflections and Eclipse poses once
    // the body has settled. Keep the raised eyes on 07 during the turn.
    iris.position.set(0.079 * aim, 0.034 * Math.sin(t * 2.7) - 0.055 * bow, 0)
    eyes.emissiveIntensity = 1.48 + 0.51 * load + 0.85 * hit - 0.86 * bow - 0.95 * fall
    core.position.set(
      -side * (1.51 * hit - 0.8 * recoil),
      4.15 + 0.31 * sway + 0.57 * kick - 1.04 * hit + 1.73 * load - 1.68 * press + 1.32 * jolt - 1.78 * fall,
      -8.5 - 1.12 * kick - 1.6 * load + 1.67 * press - 1.18 * bow,
    )
    core.rotation.set(
      -0.34 + 0.48 * (pitch - 0.32) - 0.28 * kick + 0.28 * press - 0.17 * load + 0.22 * bow + 0.34 * fall,
      turn * 0.86 * (1 - 0.88 * load) - 0.39 * bow,
      0.08 * sway +
        side * (0.58 * hit - 0.27 * recoil + 0.21 * press - 0.19 * load - 0.42 * jolt + 0.29 * fall),
    )
    core.scale.setScalar(1.13 * (1 + 0.23 * load))
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      const near = s === side
      const wing = banks[i]
      wing.position.set(
        s * (2 + 0.41 * load + 0.61 * jolt + 0.45 * fall) + (near ? 0 : side * (0.42 * hit - 1.42 * recoil)),
        0.28 * beat + 0.88 * load - 1.15 * press + 0.87 * jolt - fall * (i ? 0.75 : 0.32),
        -0.4 + 0.67 * kick + (near ? 1.36 * hit : 0) + 1.38 * press,
      )
      wing.rotation.set(
        0.44 * fall,
        s * (0.68 * press + 0.53 * bow - (near ? 0.91 * hit - 0.36 * recoil : 0)),
        s * (0.14 * sway + 0.64 * kick + 0.71 * load - 1.16 * press + jolt - 0.54 * fall - 0.52 * bow),
      )
    }
  }
}
