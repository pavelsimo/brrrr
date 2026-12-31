import * as T from 'three'
import { beat, bound, flight } from './beetle.ts'
import type { Bot } from './encounters.ts'
import { shell as paint, type CityEnemies } from './enemy-models.ts'
import { shade } from './geometry.ts'

const ease = T.MathUtils.smoothstep
const shoe = new T.Vector3(),
  socket = new T.Vector3(),
  knee = new T.Vector3()
const matrix = new T.Matrix4(),
  hinge = new T.Matrix4()
const floor = new T.PlaneGeometry(3.55, 3.09).rotateX(-Math.PI / 2)
const legs = [-1, 1].flatMap((s) =>
  [-1, 0, 1].map((d) => ({
    x: s * (0.714 - 0.13 * Math.abs(d)),
    z: d * 0.411,
    dx: s * Math.cos(d * 0.744),
    dz: Math.sin(d * 0.744),
    d,
  })),
)

export function beetleRig(parent: T.Group, cities: CityEnemies) {
  function links(part: string) {
    const geometry = (cities.get('tesla', 'dropout_' + part)!.children[0] as T.Mesh).geometry
    const mesh = new T.InstancedMesh(geometry, paint, 6)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.65, 0), 1.85)
    parent.add(mesh)
    return mesh
  }
  const arms = links('arm'),
    shins = links('shin'),
    feet = links('foot')
  const shadow = new T.Mesh(
    floor,
    new T.MeshBasicMaterial({ color: 0x0a0817, map: shade, transparent: true, depthWrite: false }),
  )
  parent.add(shadow)
  function show(visible: boolean) {
    arms.visible = shins.visible = feet.visible = shadow.visible = visible
  }
  function pose(shell: T.Mesh, bot: Bot, target: Bot['p'], reduced: boolean) {
    const { age, side, u, y } = bound(bot.motionTick, bot.spec.hopOffset ?? 0)
    const wind = ease(age, beat - 29, beat - 8) * (1 - ease(age, beat - 8, beat))
    const contact = ease(age, flight - 2, flight + 5) * (1 - ease(age, flight + 5, flight + 22))
    const recoil = ease(age, flight + 6, flight + 19) * (1 - ease(age, flight + 19, flight + 37))
    const air = Math.sin(Math.PI * u)
    const tilt = reduced ? 0 : side * (0.1 * wind - 0.157 * air * (1 - 1.6 * u) - 0.07 * contact)
    const pitch = reduced ? 0 : 0.096 * wind - 0.136 * Math.sin(2 * Math.PI * u) + 0.089 * contact
    // Aim the visor independently. Keep the yaw bounded as the player
    // crosses behind the patrol, avoiding an atan2 flip at the centre.
    const gaze = 0.34 * Math.atan2(target.x - bot.p.x, Math.max(4, bot.p.z - target.z))
    shell.rotation.set(pitch, gaze + (reduced ? 0 : side * (0.142 * air - 0.109 * wind)), tilt, 'YXZ')
    const lift = reduced ? 0 : -0.179 * wind - 0.173 * contact + 0.052 * recoil
    shell.position.set(0, 0.71, 0).applyQuaternion(shell.quaternion).multiplyScalar(-1)
    shell.position.y += 0.71 + lift
    shell.updateMatrix()
    shadow.visible = !bot.dead
    shadow.position.y = 0.069 + bot.spec.y - bot.p.y
    shadow.material.opacity = 0.82 - 0.36 * y
    shadow.scale.setScalar(1 + 0.1 * y)
    for (const [i, leg] of legs.entries()) {
      const { x, z, dx, dz, d } = leg
      socket.set(x, 0.71, z).applyMatrix4(shell.matrix)
      // The leading pair opens first. Absolute foot targets stay fixed on
      // the deck for the whole load, launch and landing compression.
      const tuck = reduced
        ? 0
        : ease(u, 0.05 - d * 0.04, 0.43 - d * 0.07) * (1 - ease(u, 0.57 - d * 0.07, 0.96 - d * 0.04))
      const reach = 0.69 - 0.19 * tuck
      shoe.set(x + dx * reach, 0.12 + 0.241 * tuck, z + dz * reach)
      const ax = shoe.x - socket.x,
        ay = shoe.y - socket.y,
        az = shoe.z - socket.z
      const yaw = Math.atan2(-az, ax)
      const span = Math.hypot(ax, az)
      const r = Math.hypot(span, ay)
      const a = 0.46,
        b = 0.63
      const angle =
        Math.atan2(ay, span) + Math.acos(T.MathUtils.clamp((r * r + a * a - b * b) / (2 * r * a), -1, 1))
      matrix.makeRotationY(yaw).multiply(hinge.makeRotationZ(angle)).setPosition(socket)
      arms.setMatrixAt(i, matrix)
      knee.set(a, 0, 0).applyMatrix4(matrix)
      const lower = Math.atan2(shoe.y - knee.y, span - a * Math.cos(angle))
      matrix.makeRotationY(yaw).multiply(hinge.makeRotationZ(lower)).setPosition(knee)
      // The telescoping piston takes up the last few millimetres at full reach.
      const length = knee.distanceTo(shoe) / b
      for (let j = 0; j < 3; j++) matrix.elements[j] *= length
      shins.setMatrixAt(i, matrix)
      matrix
        .makeRotationY(Math.atan2(-dz, dx))
        .multiply(hinge.makeRotationZ(-0.49 * tuck))
        .setPosition(shoe)
      feet.setMatrixAt(i, matrix)
    }
    arms.instanceMatrix.needsUpdate =
      shins.instanceMatrix.needsUpdate =
      feet.instanceMatrix.needsUpdate =
        true
  }
  return { show, pose }
}
