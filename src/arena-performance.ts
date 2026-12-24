import * as T from 'three'
import { beamStart, type Boss } from './boss.ts'
import { followThrough } from './arena-linkage.ts'
import type { Game } from './sim.ts'
import type { Level } from './levels.ts'

const rise = T.MathUtils.smoothstep
const pulse = (t: number, a: number, b: number, c: number, d: number) => rise(t, a, b) * (1 - rise(t, c, d))

// Sample the support hull once in bind space. Tight points matter here:
// the bounding box of an outstretched feather would stop the wing midair.
function support(node: T.Object3D) {
  const tips: T.Vector3[] = []
  const v = new T.Vector3()
  if (node instanceof T.Mesh) {
    const points = node.geometry.getAttribute('position')
    const seen = new Set<number>()
    for (let i = 0; i < 27; i++) {
      const x = (i % 3) - 1,
        y = (Math.floor(i / 3) % 3) - 1,
        z = Math.floor(i / 9) - 1
      let best = -Infinity,
        index = 0
      for (let j = 0; j < points.count; j++) {
        const d = points.getX(j) * x + points.getY(j) * y + points.getZ(j) * z
        if (d > best) {
          best = d
          index = j
        }
      }
      if (!seen.has(index)) tips.push(v.fromBufferAttribute(points, index).clone())
      seen.add(index)
    }
  }
  return tips
}

function contact(node: T.Object3D) {
  const own = support(node)
  const children = node.children.filter((c) => c instanceof T.Mesh).map((c) => ({ c, tips: support(c) }))
  const matrix = new T.Matrix4(),
    local = new T.Matrix4(),
    inverse = new T.Matrix4()
  const v = new T.Vector3(),
    up = new T.Vector3()
  function depth(b: Boss, points: T.Vector3[], m: T.Matrix4) {
    let push = -Infinity
    for (const point of points) {
      v.copy(point).applyMatrix4(m)
      if (v.y < 1.72 - push) push = Math.max(push, 0.12 + b.elevation(v.x, -v.z) - v.y)
    }
    return push
  }
  return (b: Boss, parent: T.Matrix4, plant = 0) => {
    node.updateMatrix()
    matrix.multiplyMatrices(parent, node.matrix)
    let push = depth(b, own, matrix)
    for (const { c, tips } of children) {
      if (!c.visible) continue
      c.updateMatrix()
      local.multiplyMatrices(matrix, c.matrix)
      push = Math.max(push, depth(b, tips, local))
    }
    const dy = Math.max(-plant, push)
    if (dy) node.position.addScaledVector(up.setFromMatrixColumn(inverse.copy(parent).invert(), 1), dy)
  }
}

// A pauldron, a pincer and a fan of flight feathers have different pivots.
// Save the socket in arena space at impact, then let the armor fly free.
function release(fx: T.Group, guard: T.Mesh, s: number) {
  const shell = guard.clone()
  const clear = contact(shell)
  const ground = new T.Matrix4()
  fx.add(shell)
  shell.visible = false
  const p = new T.Vector3(),
    q = new T.Quaternion(),
    k = new T.Vector3(),
    m = new T.Matrix4()
  let owner: Boss | undefined,
    at = -1
  return (b: Boss, threshold: number, still: boolean) => {
    const age = b.contactAge
    const broken = b.damage > threshold || (b.damage === threshold && age >= 0)
    shell.visible = broken && !still && b.damage === threshold && age < 65
    if (!shell.visible) {
      owner = undefined
      return
    }
    if (owner !== b || at !== b.lastHit) {
      owner = b
      at = b.lastHit
      guard.updateWorldMatrix(true, false)
      m.copy(fx.parent!.matrixWorld).invert().multiply(guard.matrixWorld).decompose(p, q, k)
    }
    const u = age / 65
    shell.position.copy(p)
    shell.position.x += s * u * 10
    shell.position.y += u * (11 - 15 * u)
    shell.position.z += u * 2
    shell.quaternion.copy(q)
    shell.rotateZ(-s * u * 4.5)
    shell.rotateX(u * 3.1)
    shell.scale.copy(k).multiplyScalar(1 - rise(u, 0.38, 1))
    clear(b, ground)
  }
}

export function performanceRig(
  arena: T.Group,
  fx: T.Group,
  core: T.Object3D,
  head: T.Object3D,
  wings: T.Object3D[],
  level: Level,
) {
  const frame = arena.getObjectByName(level + 'Frame')
  if (!frame) return
  const press = level === 'pascal',
    bird = level === 'kepler'
  const firstLoss = bird ? -1 : 1
  core.add(frame)
  const steel = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.31,
    roughness: 0.36,
    side: T.DoubleSide,
  })
  steel.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    float edge = 1.-abs(dot(normal,normalize(vViewPosition)));
    outgoingLight+=vec3(.09,.15,.23)*edge*edge;
    if(vColor.g>.96 && (vColor.r>.93 || vColor.b>.93)) outgoingLight+=vColor.rgb*1.35;
    #include <opaque_fragment>`,
    )
  }
  const pieces = frame.children.slice() as T.Mesh[]
  for (const mesh of pieces) mesh.material = steel
  const part = (name: string) => frame.getObjectByName(level + name) as T.Mesh
  const chest = part('Chest')
  const beak = part('Beak')
  if (beak) head.add(beak)
  const legs = contact(chest)
  const arms = wings.map((wing, i) => {
    const s = i ? 1 : -1,
      n = i ? 'R' : 'L'
    const foot = part('Foot' + n),
      guard = part('Guard' + n),
      palm = part('Palm' + n)
    wing.add(palm)
    palm.position.set(0, 0, 0)
    if (!press) {
      wing.add(guard)
      guard.position.set(0, 0.12, 0)
    }
    return {
      s,
      foot,
      guard,
      palm,
      wing,
      ankle: contact(foot),
      wrist: contact(wing),
      shed: release(fx, guard, s),
    }
  })
  const lower = new T.Matrix4(),
    inverse = new T.Matrix4()
  const fist = new T.Vector3(),
    backward = new T.Vector3()
  const blend = followThrough([core, head, ...wings])
  return (g: Game, time: number, still: boolean, back: T.Group) => {
    const b = g.boss,
      t = b.phase,
      h = b.contactAge,
      ko = b.collapse
    const broken = b.damage - Number(h < 0)
    const injured = broken >= 1,
      bare = broken >= b.pips - 1
    const hit = still ? 0 : pulse(h, 0, 10, 15, 62)
    const stagger = still ? 0 : pulse(h, 11, 35, 42, 85)
    const fall = still ? 0 : rise(ko, 0.12, 0.58)
    const age = b.age - b.plates.at
    const floor = b.resting || b.act === 2
    const load = still || !floor ? 0 : pulse(age, 0, 68, 77, 97)
    const slam = still || !floor ? 0 : pulse(age, 76, 97, 109, 166)
    const px = g.p.x - b.center.x
    const aim = T.MathUtils.clamp(px / 9, -1, 1)
    const breathe = Math.sin(time * 3.7)
    const build = still ? 1 : rise(b.age + b.introAge, 26, bird ? 124 : 91) * (1 - rise(ko, 0.5, 0.89))
    const stance =
      b.act === 2 ? rise(b.age - b.actAt, 0, 42) * (1 - rise(h, 36, 110) * Number(b.switching)) : 0
    back.visible = false
    frame.position.set(0, 0, 0)
    frame.rotation.set(0, 0, 0)
    frame.scale.setScalar(1)
    for (const piece of pieces) {
      piece.visible = build > 0.001
      piece.scale.setScalar(Math.max(0.001, build))
      piece.rotation.set(0, 0, 0)
    }
    chest.position.set(0, -0.9, -1)
    for (const { foot, guard, s } of arms) {
      foot.position.set(1.47 * s, -1.96, -0.73)
      guard.visible = build > 0.001 && broken < (s === firstLoss ? 1 : b.pips - 1)
    }
    if (press) {
      // Stack Overflow winds a single hammer across the chest. Once the
      // right stack blows he leads left, then drops both bare rams together.
      const pad = b.piston.x
      const x = T.MathUtils.lerp(b.impact.x, pad, rise(h, 18, 70))
      const open = b.launched ? rise(b.launchAge, 0, 18) : 0
      const pull = Math.max(load, still ? 0 : pulse(t, 0, beamStart - 18, beamStart - 13, beamStart))
      const strike = Math.max(
        slam,
        still ? 0 : pulse(t, beamStart - 14, beamStart, beamStart + 7, beamStart + 47),
      )
      const side = injured ? -1 : 1
      const twist = side * (0.43 * pull - 0.36 * strike) * (1 - open) * (bare ? 0.25 : 1)
      const reach = rise(h, 10, 43) * (1 - stance)
      core.position.set(
        x * (1 - stance) - side * (hit * 1.4 - stagger * 0.74),
        5.74 + 0.11 * breathe + 0.42 * pull - 0.79 * strike + hit * 0.64 - 1.6 * fall - 0.78 * open,
        -7.65 - 1.74 * stance - 1.84 * hit + 0.92 * strike + 0.53 * open,
      )
      core.scale.setScalar(1.56 - 0.25 * stance)
      core.rotation.set(
        0.02 - 0.19 * pull + 0.19 * strike - 0.54 * hit + 0.4 * fall,
        twist + side * 0.53 * hit,
        side * (0.14 * pull - 0.11 * strike - 0.28 * hit + 0.21 * stagger - 0.66 * fall),
      )
      head.rotation.set(
        -0.19 - 0.24 * hit + 0.34 * stagger + 0.52 * fall,
        -0.79 * twist + 0.34 * aim * reach * (1 - open),
        -0.54 * core.rotation.z,
      )
      head.position.z = 0.34 * open - 0.45 * hit
      head.position.y = -0.31 * open
      head.rotation.x += 0.12 * open
      for (const { wing, s, guard, foot, palm } of arms) {
        const power = bare || s === side ? 1 : 0.19
        const wind = power * pull,
          drive = power * strike
        wing.position.set(
          s * (2.03 + 0.51 * wind + 0.63 * drive + 1.07 * open + 0.88 * hit),
          -0.72 + 1.34 * wind - 2.42 * drive - 0.59 * hit - 2.1 * fall,
          0.28 - 1.29 * wind + 2.15 * drive + 0.7 * hit + 0.53 * stagger,
        )
        wing.rotation.set(
          -0.46 * wind + 0.56 * drive - 0.47 * hit + 0.63 * fall,
          s * (0.42 * wind - 0.21 * drive - 0.14 * open),
          s * (0.47 * wind - 0.4 * drive + 0.23 * hit - 0.56 * fall),
        )
        guard.rotation.z = s * (0.24 * wind - 0.2 * drive + 0.26 * hit)
        palm.rotation.x = 0.22 * wind - 0.19 * drive + 0.39 * stagger
        foot.position.z += s * side * (0.57 * pull - 0.66 * strike + 0.61 * stagger)
        foot.rotation.y = s * 0.14
      }
    } else if (bird) {
      // Frostbite closes the fans, scissors them forward to throw the
      // ice, then brakes with her feet. A torn fan makes her list and
      // compensate with a much deeper stroke of the surviving wing.
      const far = rise(b.center.z - g.p.z, 4, 13)
      const cycle = t % 216
      const fold = Math.max(load, still ? 0 : pulse(cycle, 0, 14, 17, 40))
      const rake = Math.max(slam, still ? 0 : pulse(cycle, 16, 39, 50, 104))
      const beat = Math.sin(time * (bare ? 8 : 5.7)) * (1 - fold) * (1 - rake)
      const bank = injured ? (bare ? -0.12 : 0.19) : 0
      const brake = rise(g.p.z - b.center.z, 0, 5) * rake
      const side = injured ? -1 : 1
      const spook = still ? 0 : pulse(h, -27, -3, 0, 19)
      core.position.set(
        aim * 2.35 - side * 2.34 * hit + 1.2 * stagger + 3.1 * fall,
        5.17 +
          0.54 * beat +
          0.81 * fold +
          1.12 * brake -
          1.04 * rake +
          0.47 * spook +
          0.59 * hit -
          1.6 * fall,
        -8.16 - 1.35 * stance - 0.91 * fold + 2.18 * rake - 1.38 * brake - 1.85 * hit + 1.25 * stagger,
      )
      core.scale.setScalar(1.5 + 0.23 * far - 0.21 * stance)
      core.rotation.set(
        -0.07 + 0.48 * rake - 0.42 * fold - 0.32 * hit + 0.44 * stagger + 0.42 * fall,
        aim * 0.46 + 0.29 * hit - 0.27 * stagger,
        bank - 0.21 * aim - side * 0.53 * hit + 0.21 * stagger - 1.91 * fall,
      )
      head.rotation.set(
        -0.14 - 0.46 * rake + 0.37 * fold - 0.39 * spook - 0.22 * hit + 0.36 * stagger,
        -0.35 * aim + 0.41 * stagger,
        -0.68 * bank + 0.28 * aim + 0.39 * spook - 0.43 * stagger,
      )
      head.position.z = 0.51 * rake + 0.34 * hit
      beak.rotation.x = 0.36 * spook + 0.42 * rake - 0.15 * hit
      for (const { s, wing, guard, foot, palm } of arms) {
        const effort = injured && s > 0 && !bare ? 1.31 : 1
        const flap = effort * (0.34 * beat + 0.64 * fold - 0.76 * rake)
        wing.rotation.set(
          -0.21 * fold + 0.32 * rake - 0.26 * hit,
          s * (0.65 * fold - 0.84 * rake + 0.57 * stagger + 0.92 * fall + 0.23 * hit),
          s * (flap - 0.13 + 0.39 * spook + 0.19 * hit - 0.64 * stagger - 0.9 * fall) + side * 0.36 * hit,
        )
        wing.position.set(
          1.94 * s,
          0.26 * beat + 0.5 * fold - 0.61 * rake,
          0.22 - 1.04 * fold + 0.74 * rake - 1.26 * hit,
        )
        guard.rotation.z = s * (0.27 * fold - 0.25 * rake + 0.38 * hit)
        palm.rotation.y = s * (0.25 * fold - 0.32 * rake)
        foot.position.z += 1.38 * rake + 0.69 * spook
        foot.rotation.x = -0.96 * rake + 0.93 * hit + 0.49 * fall
      }
    } else {
      // Deadlock plants the good claw to lever himself off the deck.
      // Keep the playable lens and the flywheel grip in their solved poses.
      const stand = rise(core.rotation.x, -1.54, -0.48)
      const crab = 1 - stand
      const launch = still ? 0 : pulse(t, 0, 31, 43, 72) * 0.65
      if (!b.wheel) {
        core.scale.multiplyScalar(1 + stand * (0.32 - 0.16 * stance))
        core.position.y += stand * (1.12 + 0.31 * load - 0.76 * slam)
        core.position.z += stand * (0.6 - 1.82 * stance + 1.18 * slam)
        core.rotation.z += stand * (0.19 * load - 0.27 * slam + 0.36 * stagger)
        core.rotation.y *= 1 - 0.37 * stand
        head.rotation.x = stand * (0.3 * launch - 0.47 * hit + 0.38 * slam)
        head.rotation.y = stand * (0.19 * aim - 0.42 * load + 0.32 * slam)
        for (const { s, wing, guard, palm } of arms) {
          const power = injured && s > 0 && !bare ? 0.36 : 1
          const wind = power * (load + launch)
          wing.position.x += s * (0.64 * wind + 0.52 * hit + 0.24 * crab)
          wing.position.y += stand * (1.14 * wind - 2.8 * slam * power) + s * 0.52 * hit
          wing.position.z += stand * (1.43 * slam - 0.62 * wind) + 0.77 * crab
          wing.rotation.x += 0.59 * slam - 0.4 * wind + 0.47 * hit
          wing.rotation.z += s * (0.33 * wind - 0.54 * slam * power + 0.59 * hit - 0.82 * fall)
          guard.rotation.z = s * (0.45 * wind - 0.33 * slam + 0.39 * hit)
          palm.rotation.x = 0.47 * wind - 0.38 * slam
        }
      }
      if (!still) core.rotation.z += fall * 1.48
    }
    blend(b, still)
    if (!press && !bird) {
      const flat = 1 - rise(core.rotation.x, -1.54, -0.48)
      frame.rotation.x = flat * 1.57
      // Tuck the lock behind the visor before the sweep hits the
      // deck. Otherwise the foot stops push its badge over the eye.
      const tuck = (1 - rise(core.position.y, 2.5, 5.2)) * (1 - flat)
      frame.position.set(0, flat * 2.15, flat * 3.7 - 2.32 * tuck)
      frame.scale.setScalar(1 - flat * 0.32)
      for (const { foot, s } of arms) foot.rotation.x = flat * (-0.86 + 0.25 * s * breathe)
    }
    core.updateMatrix()
    frame.updateMatrix()
    lower.multiplyMatrices(core.matrix, frame.matrix)
    legs(b, lower)
    for (const { s, wing, ankle, wrist, shed } of arms) {
      if (press || bird) {
        // Leave the pilot in front of the nearest fist or wing when
        // they run underneath the strike. Ease back out on the flank.
        wing.updateMatrix()
        fist
          .set((bird ? 2.53 : 1.76) * s, bird ? 0 : -0.6, bird ? 0.33 : 2.1)
          .applyMatrix4(wing.matrix)
          .applyMatrix4(core.matrix)
        const near = 1 - rise(Math.abs(px - fist.x), 2.7, 5.5)
        const retreat = T.MathUtils.clamp(fist.z + g.p.z - b.center.z + 1.62, 0, bird ? 2.1 : 4.1)
        backward.setFromMatrixColumn(inverse.copy(core.matrix).invert(), 2)
        wing.position.addScaledVector(backward, -near * retreat)
      }
      ankle(b, lower, press ? 1.1 : 0)
      wrist(b, core.matrix)
      shed(b, s === firstLoss ? 1 : b.pips - 1, still)
    }
  }
}
