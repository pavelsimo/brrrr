import { arrows } from './board.ts'
import * as T from 'three'
import {
  add,
  batch,
  black,
  box,
  bright,
  copper,
  drum,
  gold,
  halo,
  hoop,
  mint,
  metal,
  steel,
  tau,
} from './geometry.ts'
import { beamStart, blastTick, clamp, fists, lockTick, reactor, reveal, shuffled, towers } from './boss.ts'
import type { Game } from './sim.ts'

const glow = bright(mint, 1.5),
  scarlet = bright(0xff314c, 2),
  yellow = bright(gold, 1.7),
  blue = bright(0x43caff, 1.7)
const smooth = (t: number) => T.MathUtils.smoothstep(t, 0, 1)
type Update = (g: Game, time: number, back: T.Group) => void

// A gyroscope with two counter-rotating rotors and a suspended lens.
export function helix() {
  const model = new T.Group()
  const shell = metal(0xed5931, 0.42),
    lamp = metal(mint)
  lamp.emissive.setHex(mint).multiplyScalar(1.7)
  const head = add(model, new T.Group())
  head.name = 'rubinHead'
  add(head, new T.Mesh(new T.IcosahedronGeometry(1.85, 1), shell))
  box(head, black, 3.55, 1.56, 1.35, 0, 0, 1.1, 0.5)
  for (const s of [-1, 1]) {
    box(head, lamp, 0.88, 0.32, 0.15, s * 0.77, 0, 1.8, 0.07).rotation.z = s * 0.28
    const rotor = add(model, new T.Group())
    rotor.name = s < 0 ? 'rubinLeft' : 'rubinRight'
    const r = s < 0 ? 2.85 : 3.65
    hoop(rotor, copper, r, 0.24, 0, false)
    hoop(rotor, lamp, r - 0.18, 0.073, 0, false)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6
      box(rotor, shell, 1.12, 0.62, 0.8, r * Math.sin(a), r * Math.cos(a), 0, 0.15).rotation.z = -a
    }
  }
  return model
}

// Build only the moving parts required by this course. Each cached model
// goes back to its neutral pose on a retry or when shown in the flythrough.
export function encounterArt(arena: T.Group, game: Game, core: T.Object3D, wings: T.Object3D[]): Update {
  const parts = add(arena, new T.Group())
  const home = core.children.map((o) => o.position.clone())
  const level = game.level
  const marker = (parent: T.Group, material: T.Material, r: number) => {
    const g = add(parent, new T.Group())
    hoop(g, material, r, 0.072)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4
      box(g, material, 0.15, 0.09, 0.7, r * Math.sin(a), 0, r * Math.cos(a)).rotation.y = a
    }
    batch(g)
    return g
  }
  function build(): Update {
    switch (level) {
      case 'rubin': {
        const high = hoop(parts, yellow, 1.8, 0.16, 0, false)
        const low = hoop(parts, glow, 1.8, 0.16, 0, false)
        const shadow = marker(parts, glow, 1.8)
        return ({ boss: b }, time) => {
          const { x, z, high: jump } = b.hoop
          high.visible = jump
          low.visible = !jump
          const ring = jump ? high : low
          ring.position.set(x, jump ? 2.95 : 0.96, -z)
          shadow.position.set(x, 0.09, -z)
          wings.forEach((wing, i) => {
            wing.rotation.x = (i ? -1 : 1) * 0.63
            wing.rotation.z += (i ? -1 : 1) * time
          })
        }
      }
      case 'hopper': {
        const danger = marker(parts, scarlet, 3.2)
        const eye = marker(parts, glow, 1.5)
        const pulse = hoop(parts, scarlet, 1, 0.045, 0.15)
        return ({ boss: b }, time, back) => {
          const t = b.phase
          const returning = 1 - smooth((b.age - b.lastHit) / 40)
          const dive = returning + smooth((t - 42) / 63) * (1 - smooth((t - 324) / 36))
          const { x, z } = b.eye
          danger.visible = t < 105
          danger.position.set(x, 0.12, -z)
          danger.rotation.y = time * 2
          pulse.visible = t >= 105 && t < 134
          pulse.position.set(x, 0.15, -z)
          pulse.scale.setScalar(1 + clamp((t - 105) / 29) * 2.2)
          back.visible = dive < 0.3
          const q = returning ? b.impact : b.eye
          core.position.lerp(new T.Vector3(q.x, 0.26, -q.z), dive)
          core.rotation.x += (-Math.PI / 2 - core.rotation.x) * dive
          core.rotation.y *= 1 - dive
          core.rotation.z *= 1 - dive
          core.scale.set(1 + 0.12 * dive, 1 + 0.12 * dive, 1 - 0.34 * dive)
          eye.visible = t >= 105 && t <= 324
          eye.position.set(x, 1.8, -z)
          eye.rotation.y = -time * 3
        }
      }
      case 'volta': {
        const orb = add(parts, new T.Group())
        const ball = add(orb, new T.Mesh(new T.IcosahedronGeometry(0.83, 1), blue))
        const arc = hoop(orb, glow, 1.13, 0.052)
        hoop(orb, glow, 1.13, 0.052, 0, false)
        halo(orb, 0x24cdff, 6, 0.83)
        const path = box(parts, blue, 0.11, 0.08, 17, 0, 0.09, 2)
        const shadow = hoop(parts, blue, 1.5, 0.06, 0.12)
        return (g, time) => {
          const b = g.boss,
            q = b.bolt
          const held = !!b.caught
          path.visible = !held
          path.position.x = q.x
          shadow.visible = !held
          shadow.position.set(q.x, 0.12, -q.z)
          orb.position.set(q.x, 1.12, -q.z)
          if (held) orb.position.set(g.p.x - b.center.x, g.p.y - b.center.y + 2.55, b.center.z - g.p.z)
          else orb.position.y += 3.5 * (1 - smooth(b.phase / 72))
          const u = clamp((b.age - b.lastHit) / 40)
          if (u < 1) orb.position.set(b.impact.x * (1 - u), 2.55 + 2 * u, -b.impact.z * (1 - u) - 8 * u)
          orb.rotation.set(time * 4, time * 2, time * 3)
          arc.rotation.z = time * 6
          ball.material = u < 1 ? yellow : held ? (b.age - b.caught > 120 ? scarlet : yellow) : blue
        }
      }
      case 'ampere': {
        const pink = bright(0xf961ff, 1.75)
        const pickup = add(parts, new T.Group(), reactor.x, 1.15, -reactor.z)
        box(pickup, pink, 1.6, 1.6, 0.57, 0, 0, 0, 0.12).rotation.z = Math.PI / 4
        box(pickup, black, 1.1, 0.72, 0.28, 0, 0, 0.28, 0.13)
        for (const s of [-1, 1]) box(pickup, pink, 0.15, 0.33, 0.13, s * 0.23, 0, 0.43)
        halo(pickup, 0xff38ff, 6, 0.78)
        const marks = fists.map((q) => marker(parts, glow, 1.9))
        const head = core.getObjectByName('ampereHead')!
        return (g, time, back) => {
          const b = g.boss
          pickup.visible = !g.mega
          pickup.position.y = 1.2 + 0.22 * Math.sin(time * 5)
          pickup.rotation.y = 0.33 * Math.sin(time * 3)
          // Separate the two Blender gauntlets so each is a physical target.
          core.position.set(0, 0, 0)
          core.rotation.set(0, 0, 0)
          core.scale.setScalar(1)
          head.position.set(0, b.hits < 2 ? 4.6 : 2.1, b.hits < 2 ? -8.7 : -5.2)
          head.rotation.x = -0.24
          back.visible = b.hits < 2
          wings.forEach((wing, i) => {
            wing.visible = !b.broken.has(i)
            wing.position.set((i ? 1 : -1) * 3.3, 2.1 + Math.sin(time * 4 + i) * 0.3, -1.5)
            wing.rotation.z = 0.14 * Math.cos(time * 3 + i)
          })
          marks.forEach((m, i) => {
            m.visible = !b.broken.has(i) && (i < 2 || b.hits === 2)
            m.position.set(fists[i].x, 0.1, -fists[i].z)
            m.rotation.y = time
          })
        }
      }
      case 'blackwell': {
        const nodes = towers.map((q) => {
          const g = add(parts, new T.Group(), q.x, 0, -q.z)
          drum(g, black, 1.26, 0.42, 0.2, 8)
          drum(g, copper, 0.86, 1.9, 1, 8)
          for (const y of [0.5, 1.1, 1.7]) hoop(g, yellow, 0.92, 0.09, y)
          add(g, new T.Mesh(new T.OctahedronGeometry(0.8), yellow), 0, 2.7)
          halo(g, gold, 5, 0.65, 0, 2.6)
          batch(g)
          return g
        })
        const track = marker(parts, yellow, 3.2),
          locked = marker(parts, scarlet, 3.2)
        const laser = drum(parts, scarlet, 0.05, 12, 6)
        const blast = drum(parts, bright(0xffbd63, 1.8), 3.2, 12, 6)
        return ({ boss: b }, time) => {
          nodes.forEach((o, i) => (o.visible = !b.broken.has(i)))
          const { x, z } = b.lock
          track.visible = b.phase < lockTick
          locked.visible = !track.visible
          for (const m of [track, locked]) {
            m.position.set(x, 0.18, -z)
            m.rotation.y = time * 2
          }
          laser.position.set(x, 6, -z)
          const r = 0.06 + clamp((b.phase - lockTick) / (blastTick - lockTick)) ** 3 * 0.36
          laser.scale.set(r / 0.05, 1, r / 0.05)
          const age = b.age - b.lastBlast
          blast.position.set(b.blast.x, 6, -b.blast.z)
          blast.visible = age < 22
          blast.scale.setScalar(1 - clamp(age / 22))
        }
      }
      case 'kepler': {
        const ice = add(
          parts,
          new T.Mesh(
            new T.CircleGeometry(12, 80),
            new T.MeshBasicMaterial({ transparent: true, opacity: 0.23, color: 0x78dcff, depthWrite: false }),
          ),
          0,
          0.07,
        )
        ice.rotation.x = -Math.PI / 2
        hoop(parts, blue, 6, 0.045, 0.11).position.z = 2
        const shards = Array.from({ length: 6 }, (_, i) => {
          const g = add(parts, new T.Group()),
            mat = i % 2 ? scarlet : blue
          if (i % 2) {
            for (const sign of [-1, 1])
              box(g, mat, 0.34, 2.25, 0.45, 0, 1.1, 0, 0.07).rotation.z = sign * 0.76
          } else {
            add(g, new T.Mesh(new T.OctahedronGeometry(1), mat), 0, 1.25).scale.y = 1.32
            hoop(g, glow, 1.31, 0.064, 1.2)
          }
          hoop(g, mat, 1.45, 0.055, 0.15)
          halo(g, i % 2 ? 0xff3049 : 0x00ddff, 5, 0.65, 0, 1.1)
          batch(g)
          return g
        })
        return ({ boss: b }, time) =>
          shards.forEach((s, i) => {
            const q = b.crystal(i)
            s.visible = !b.broken.has(i)
            s.position.set(q.x, 0, -q.z)
            if (!(i % 2)) s.rotation.y = time * 2
          })
      }
      case 'maxwell':
      case 'pascal': {
        const wall = add(parts, new T.Group())
        box(wall, scarlet, 1, 0.8, 0.44, 0, 0.47, 0)
        box(wall, yellow, 1, 0.11, 0.5, 0, 0.88, 0)
        box(wall, scarlet, 1, 0.07, 1, 0, 0.12, 0)
        const piston = add(parts, new T.Group())
        drum(piston, steel, 1.83, 0.5, 0, 12)
        hoop(piston, glow, 1.7, 0.1, 0.29)
        arrows(piston, 0, 0.29, 0.45, 0, glow)
        const eye = marker(parts, yellow, 1.32)
        eye.rotation.x = Math.PI / 3
        return ({ boss: b }, time, back) => {
          const d = b.front,
            side = b.beamAxis === 'x'
          wall.visible = b.phase >= beamStart && Math.abs(d) < 14
          wall.position.set(side ? d : 0, 0, side ? 0 : -d)
          wall.rotation.y = side ? Math.PI / 2 : 0
          wall.scale.x = 2 * Math.sqrt(Math.max(0, 196 - d * d))
          piston.visible = eye.visible = level === 'pascal'
          if (level === 'pascal') {
            const x = b.piston.x
            const lift = b.launched ? Math.max(0, 1 - b.launchAge / 35) : 0
            piston.position.set(x, lift, -b.piston.z)
            core.position.set(x, 4.7, -6.25)
            back.position.x = x
            core.rotation.set(-0.26, 0, 0)
            eye.position.set(x, 5.3, -3.65)
            eye.rotation.y = time * 2
          }
        }
      }
      case 'turing': {
        const copies = [core.clone(), core.clone(), core.clone()]
        const crown = add(parts, new T.Group())
        for (const s of [-1, 0, 1])
          box(crown, yellow, 0.4, s ? 0.81 : 1.15, 0.42, s * 0.54, 0, 0, 0.06).rotation.z = -s * 0.32
        box(crown, yellow, 1.6, 0.27, 0.54, 0, -0.43, 0)
        halo(crown, gold, 5, 0.7)
        for (const o of copies) parts.add(o)
        const rings = copies.map(() => marker(parts, glow, 1.93))
        return ({ boss: b }, time, back) => {
          core.visible = back.visible = false
          crown.visible = b.phase < reveal
          copies.forEach((o, i) => {
            const q = b.moth(i)
            o.position.set(q.x, 2.25 + 0.16 * Math.sin(time * 4), -q.z)
            o.rotation.set(-0.39, 0, 0)
            o.scale.setScalar(0.52)
            rings[i].visible = b.phase >= shuffled
            rings[i].position.set(q.x, 0.09, -q.z)
            if (i === b.real) crown.position.set(q.x, 5, -q.z)
            for (const sign of [-1, 1])
              o.getObjectByName(sign < 0 ? 'turingLeft' : 'turingRight')!.rotation.y =
                sign * 0.43 * Math.sin(time * 7)
          })
        }
      }
    }
  }
  const update = build()
  return (g, time, back) => {
    parts.visible = g.boss.active && !g.boss.defeated
    if (parts.visible) update(g, time, back)
    else if (level === 'ampere')
      core.children.forEach((o, i) => {
        o.visible = true
        o.position.copy(home[i])
        if (o.name === 'ampereHead') o.rotation.x = 0
      })
  }
}
