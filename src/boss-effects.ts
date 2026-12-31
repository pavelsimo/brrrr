import { performFounder } from './founders.ts'
import { performHeadliner } from './headliners.ts'
import { pilotWindow } from './arena-machines.ts'
import * as T from 'three'
import { linkage, stops } from './arena-linkage.ts'
import { add, halo, hoop, shade } from './geometry.ts'
import type { Game } from './sim.ts'

const ease = (u: number) => T.MathUtils.smoothstep(u, 0, 1)
export function contactShadow(parent: T.Group, width: number, depth: number) {
  const mesh = add(
    parent,
    new T.Mesh(
      new T.PlaneGeometry(width, depth),
      new T.MeshBasicMaterial({ color: 0x020615, map: shade, transparent: true, depthWrite: false }),
    ),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = -1
  return (x: number, z: number, height: number) => {
    mesh.visible = height < 30
    if (!mesh.visible) return
    mesh.position.set(x, 0.1, z)
    mesh.scale.setScalar(1 + height * 0.05)
    mesh.material.opacity = 0.78 / (1 + height * 0.24)
  }
}

// Radial fins, an expanding pressure wave and scattered hot chips share the
// same simulation tick. No trail history or per-frame particle allocations.
export function impact(parent: T.Group, color: number) {
  const wave = add(parent, new T.Group())
  const edge = new T.MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const ripple = hoop(wave, edge, 1, 0.035)
  const flare = halo(wave, color, 10, 0.88)
  const chips = add(wave, new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 36))
  const matrix = new T.Matrix4(),
    size = new T.Vector3()
  chips.frustumCulled = false
  for (let i = 0; i < chips.count; i++)
    chips.setColorAt(i, new T.Color(i % 3 ? color : 0xfffce0).multiplyScalar(1.5))
  return (x: number, y: number, z: number, u: number, radius: number) => {
    wave.visible = u >= 0 && u < 1
    if (!wave.visible) return
    wave.position.set(x, y, z)
    const front = 1 - (1 - u) ** 3
    flare.material.opacity = 0.64 * (1 - ease(u * 3.2))
    flare.position.y = Math.max(0, 0.66 - y)
    flare.scale.setScalar(radius * (1.9 + front))
    ripple.position.y = 0.17 - y
    ripple.scale.setScalar(0.2 + radius * front)
    edge.opacity = (1 - u) ** 2
    for (let i = 0; i < chips.count; i++) {
      const streak = i % 2 === 0
      const a = i * 2.39996,
        h = ((i * 11) % 17) / 17
      const d = radius * (0.42 + 0.62 * h) * (streak ? front : u)
      const t = ease((u - 0.04) / (streak ? 0.46 : 0.97))
      const w = (streak ? 0.116 : 0.18) * (1 - t)
      size.set(w, w, streak ? (1 - t) * radius * 0.22 : w * 1.72)
      matrix.makeRotationY(a)
      matrix
        .scale(size)
        .setPosition(
          d * Math.sin(a),
          streak ? 0.1 : radius * u * (0.88 + 1.5 * h - u * 2.15),
          d * Math.cos(a),
        )
      chips.setMatrixAt(i, matrix)
    }
    chips.instanceMatrix.needsUpdate = true
  }
}

// Articulation belongs to each character. Only the game-space joints, pilot
// occlusion window and contact effects are shared by all twelve machines.
export function guardianRig(arena: T.Group, core: T.Object3D, wings: T.Object3D[], game: Game) {
  const { level } = game
  const head = core.getObjectByName(level + 'Head')!
  const act = performFounder(core) ?? performHeadliner(core)!
  const joint = level === 'ampere' ? linkage(arena, level, core, head, wings) : undefined
  const stop = level === 'ampere' ? stops(core, head, wings, level) : undefined
  const bind = core.children.map((node) => ({
    node,
    p: node.position.clone(),
    q: node.quaternion.clone(),
    s: node.scale.clone(),
    visible: node.visible,
  }))
  const pilot = pilotWindow(core)
  const fx = add(arena, new T.Group())
  const shadow = contactShadow(fx, 15, 7.5)
  const hit = impact(fx, game.course.color)
  const nova = impact(fx, game.course.color)
  const lens = new T.Vector3()
  return (g: Game, t: number, still: boolean, encounter: () => void) => {
    const b = g.boss
    fx.visible = b.active
    if (!b.active) {
      joint?.(b, still)
      return
    }
    for (const { node, p, q, s, visible } of bind) {
      node.position.copy(p)
      node.quaternion.copy(q)
      node.scale.copy(s)
      node.visible = visible
    }
    pilot.set(g.p.x, g.p.y + 0.91, -g.p.z)
    const aim = Math.atan2(g.p.x - b.center.x, Math.max(7, 8 + b.center.z - g.p.z))
    core.rotation.set(-0.34, aim * 0.86, 0)
    core.position.set(0, 4.15, -8.5)
    core.scale.setScalar(1.13)
    const h = b.contactAge
    const u = b.collapse
    const disabled = b.defeated && h >= 0
    if (!disabled || (level === 'blackwell' && h < 22)) encounter()
    act(g, still ? 0 : t, still)
    stop?.(b)
    joint?.(b, still)
    core.updateMatrix()
    if (u >= (still ? 0.55 : 0.96)) core.visible = false
    const body = level === 'ampere' && !disabled ? head : core
    shadow(
      body.position.x,
      body.position.z,
      core.visible ? body.position.y + ease((u - 0.44) / 0.28) * 40 : 100,
    )
    if (level === 'pascal' && b.act !== 2) {
      head.updateMatrix()
      lens.set(0, 0.02, 2.52).applyMatrix4(head.matrix).applyMatrix4(core.matrix)
      hit(lens.x, lens.y, lens.z, still ? 1 : h / 43, 3.8)
    } else if (b.replyTicks)
      hit(core.position.x, core.position.y + 0.45, core.position.z + 2.1, still ? 1 : h / 48, 5.4)
    else hit(b.impact.x, b.impact.y, -b.impact.z, still ? 1 : h / 51, 4.6)
    nova(0, 3.4, -8, still ? 1 : (u - 0.54) / 0.46, 10)
  }
}
