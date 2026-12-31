import * as T from 'three'
import { poison } from './chase.ts'
import { HZ } from './course.ts'
import type { Game } from './sim.ts'
import { Venom } from './venom.ts'
import { chaseTurn } from './wall-camera.ts'

const { lerp, smoothstep } = T.MathUtils

export class Stingwing {
  readonly group = new T.Group()
  private body: T.Object3D
  private head: T.Object3D
  private tail: T.Object3D
  private sides
  private mouth = new T.Vector3()
  private venom = new Venom(this.group)

  constructor(scene: T.Scene, asset: T.Group) {
    this.group.visible = false
    scene.add(this.group)
    this.body = asset.getObjectByName('Stingwing')!
    // Match the twin maglev buses. Keep the etchant and its warning
    // disks lime so the damage radius reads against the copper track.
    this.body.traverse((node) => {
      if (!(node instanceof T.Mesh)) return
      const skin = node.material
      switch (skin.name) {
        case 'Lime shell':
          skin.color.setHex(0xf0672b)
          skin.emissive.setHex(0x381006)
          break
        case 'Citrus edge':
          skin.color.setHex(0xff9a48)
          skin.emissive.setHex(0xb53805)
          break
        case 'Emerald':
          skin.color.setHex(0x0085a4)
          skin.emissive.setHex(0x00818d)
          break
      }
    })
    this.group.add(this.body)
    const part = (name: string) => this.body.getObjectByName(name)!
    this.head = part('Mask')
    this.tail = part('Stinger')
    this.sides = ['L', 'R'].map((id, i) => ({
      sign: i ? 1 : -1,
      fore: part('Forewing' + id),
      hind: part('Hindwing' + id),
      legs: part('Legs' + id),
      jaw: part('Mandible' + id),
    }))
  }

  update(g: Game, p: T.Vector3, reduced: boolean, low: boolean) {
    const { active, escape, entryZ } = g.chase
    const run = active ?? escape?.run
    const exit = escape ? (g.tick - escape.tick) / HZ : 0
    this.group.visible = run?.pursuer === 'Stingwing' && (!!active || (!reduced && exit < 0.65))
    if (!run || !this.group.visible) return
    const z = -p.z
    const t = reduced ? 0 : Math.max(0, z - entryZ) / run.speed
    const beat = t * 27
    // Fly around the outside of the camera sweep and fire from the flank.
    // Drop behind the final gate in time for the reverse escape shot.
    const turn = chaseTurn(run, entryZ, z, reduced)
    const returning = reduced ? 0 : 1 - smoothstep(run.end - z, 1, 21)
    const flank = turn * (1 - returning)
    const bank = Math.sin(flank * Math.PI)
    const pull = smoothstep(exit, 0.12, 0.65)
    const sway = Math.sin(t * 3.6)
    let spit = 0,
      recoil = 0
    if (!reduced) {
      for (const q of run.shots) {
        const d = q.z - z - poison.descent
        recoil = Math.max(recoil, (1 - smoothstep(d, -3, 0)) * smoothstep(d, -8, -3))
        spit = Math.max(spit, (1 - smoothstep(d, 0, 4)) * smoothstep(d, -5, -1))
      }
    }
    const { body, head } = this
    // Once off the left edge, keep the wings clear of the forward lens
    // until the camera cuts back. The damage line stays visible throughout.
    body.visible = !active || returning < 0.53
    body.position.set(
      run.x + sway * 1.6 - 12 * flank - (5 + 22 * returning) * bank,
      run.y + 5.85 + 0.52 * Math.sin(t * 5) - 0.45 * bank + 4.8 * pull - 0.55 * spit,
      p.z + lerp(g.chase.gap(g) + 4.8 - exit * 8, -15, flank),
    )
    body.rotation.set(
      -0.06 + 0.37 * pull + 0.155 * recoil,
      -1.94 * flank,
      sway * 0.11 + 0.39 * bank - 0.42 * pull,
      'YXZ',
    )
    head.rotation.set(-0.13 - 0.26 * spit, lerp(-0.047 * (p.x - body.position.x), -0.22, flank), -0.08 * sway)
    this.tail.rotation.x = 0.15 + 0.17 * Math.sin(t * 5 - 1) - 0.38 * spit + 0.31 * recoil
    for (const { sign, fore, hind, legs, jaw } of this.sides) {
      fore.rotation.z = sign * (0.31 * Math.sin(beat) + 0.16 * pull)
      fore.rotation.y = -sign * 0.17 * Math.cos(beat)
      hind.rotation.z = sign * (0.23 * Math.sin(beat - 0.74) + 0.16 * pull)
      legs.rotation.x = -0.24 + 0.16 * sway + 0.46 * spit - 0.27 * recoil
      jaw.rotation.z = sign * (0.08 + 0.35 * spit + 0.14 * (1 - flank))
    }
    head.localToWorld(this.mouth.set(0, -1.08, -3.41))
    this.venom.update(g, run, z, this.mouth, exit, reduced, low, 1 - smoothstep(active ? turn : 0, 0, 0.22))
  }
}
