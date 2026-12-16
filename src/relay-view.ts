import { HZ } from './course.ts'
import * as T from 'three'
import { add, batch, black, box, bright, halo, hoop, metal, steel, tau } from './geometry.ts'
import type { Game } from './sim.ts'
import { bashRange, type Relay } from './relay.ts'

const mint = bright(0x48ffdf, 1.65)
const amber = bright(0xffad33, 1.65)
const shells = [metal(0x13dfb6, 0.18), metal(0xff841b, 0.18)]
const ivory = bright(0xfff6d9, 1.3)
const fault = bright(0xff134b, 1.6)

// A wind-up beetle. The heavy shell and feet bounce together, with
// the face tipped up toward the chase camera.
function beetle(root: T.Group, mask: number, queen: boolean) {
  const body = add(root, new T.Group())
  const shell = shells[mask],
    lamp = mask ? amber : mint
  box(body, shell, 2.12, 1.65, 1.95, 0, 0.1, 0, 0.55)
  box(body, black, 1.94, 1.08, 0.55, 0, 0.05, 0.82, 0.24)
  box(body, lamp, 0.2, 0.05, 1.12, 0, 0.93, -0.02)
  for (const s of [-1, 1]) {
    box(body, lamp, 0.54, 0.26, 0.12, s * 0.43, 0.15, 1.1, 0.06).rotation.z = s * 0.36
    box(body, ivory, 0.22, 0.32, 0.18, s * 0.29, -0.41, 1.08, 0.05)
    box(body, black, 0.11, 0.9, 0.11, s * 0.74, 1, 0.06).rotation.z = -s * 0.52
    box(body, lamp, 0.33, 0.33, 0.33, s * 0.98, 1.4, 0.06, 0.12)
    box(body, lamp, 0.1, 0.54, 0.48, s * 1.05, 0.06, 0.16)
    for (let i = -1; i <= 1; i++) {
      const x = 1.21 - Math.abs(i) * 0.14
      box(body, steel, 0.27, 0.82, 0.22, s * x, -0.54, i * 0.63).rotation.z = s * 0.75
      box(body, shell, 0.47, 0.35, 0.52, s * (x + 0.23), -0.85, i * 0.67, 0.12)
    }
  }
  if (queen) {
    box(body, amber, 1.14, 0.23, 0.76, 0, 1.12, 0.3, 0.06)
    box(body, ivory, 0.24, 0.24, 0.09, 0, 1.16, 0.71).rotation.z = Math.PI / 4
    for (const i of [-1, 0, 1])
      box(body, amber, 0.26, i ? 0.38 : 0.58, 0.44, i * 0.44, 1.37, 0.32).rotation.z = -i * 0.24
  }
  batch(body)
  return body
}

export function relayArt(root: T.Group, relay: Relay, crossover?: number) {
  const { deck, bugs } = relay
  const group = add(root, new T.Group(), deck.x, deck.y, -deck.z)
  // Keep the transfer hoops clear of the last beetle until the shortcut opens.
  const hoops =
    crossover === undefined
      ? []
      : [0.28, 0.53, 0.78].map((t) => {
          const ring = add(group, new T.Group())
          const start = deck.x + 3.8
          ring.position.set(start + (crossover - start) * t - deck.x, 1 + 8 * t * (1 - t), -2 - 10 * t)
          ring.rotation.y = -0.75
          hoop(ring, black, 1.68, 0.16, 0, false)
          hoop(ring, mint, 1.67, 0.092, 0, false).position.z = 0.13
          for (const sign of [-1, 1]) {
            box(ring, ivory, 0.25, 0.7, 0.23, -1.65, 0.23 * sign, 0.21).rotation.z = sign * 0.7
          }
          return { ring, z: deck.z - ring.position.z }
        })
  const targets = bugs.map(({ mask, x, z }, i) => {
    const lamp = mask ? amber : mint
    const base = add(group, new T.Group(), x - deck.x, 0, deck.z - z)
    const body = beetle(base, mask, i === bugs.length - 1)
    const pad = add(base, new T.Group())
    hoop(pad, black, 1.63, 0.16, 0.09)
    hoop(pad, lamp, 1.63, 0.075, 0.23)
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12
      box(pad, lamp, 0.16, 0.06, 0.32, 1.31 * Math.sin(a), 0.135, 1.31 * Math.cos(a)).rotation.y = a
    }
    batch(pad)
    const ring = hoop(base, ivory, 1.63, 0.055, 0.22)
    const flash = halo(base, mask ? 0xff8a15 : 0x39ffd5, 6, 0.7, 0, 1.3, 0.8)
    const sparks = add(base, new T.Group())
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16
      box(
        sparks,
        j % 2 ? lamp : ivory,
        0.1,
        0.24 + 0.22 * (j % 3),
        0.13,
        Math.sin(a),
        Math.cos(a),
        (j % 3) - 1,
      ).rotation.z = -a
    }
    batch(sparks)
    return { base, pad, body, ring, flash, sparks }
  })
  return (g: Game, _: unknown, time: number) => {
    group.visible = !g.split && Math.abs(g.p.z - deck.z) < 84
    if (!group.visible) return
    const live = g.relays.get(deck)!
    for (const { ring, z } of hoops) {
      const launched = g.railExit && g.p.z >= deck.z && g.p.z < z
      ring.visible = launched || live.canCross(g)
    }
    targets.forEach(({ base, pad, body, ring, flash, sparks }, i) => {
      const bug = bugs[i]
      const result = live.results[i]
      const age = result ? (g.tick - result.tick) / HZ : 0
      const distance = bug.z - g.p.z
      base.visible = distance > -9 && (!result || (result.tick >= 0 && age < 0.75))
      if (!base.visible) return
      const current = g.branch === deck && i === live.results.length
      const ready = current && (live.canBash(g) || live.bashing)
      const bounce = time ? Math.sin(time * 8 + i * 2) : 0
      const hit = !!result?.hit
      const fly = time && hit && result.bash ? Math.max(0, age - 0.055) : 0
      const squash = time && hit ? Math.min(1, age * 18) - Math.min(1, fly * 15) : 0
      body.visible = !result || (!!time && (!hit || !!result.bash || age < 0.24))
      body.scale.set(1 + 0.24 * squash, 1 - 0.85 * squash, 1)
      body.position.set(
        bug.side * fly * 12,
        1.29 + bounce * 0.14 - squash * 0.95 + fly * (15 - 21 * fly),
        -fly * 11,
      )
      body.rotation.set(-0.33 + fly * 11, -bug.side * 0.2, bounce * 0.09 - bug.side * fly * 16)
      pad.visible = !result
      ring.visible = current || (!!result && age < 0.3)
      ring.material = result && !hit ? fault : ready || hit ? ivory : bug.mask ? amber : mint
      ring.scale.setScalar(
        hit && time ? 1.14 + age * 5 : 1.14 + T.MathUtils.smoothstep(distance, bashRange, 6) * 0.42,
      )
      flash.visible = ready || (hit && !!time && age < 0.19)
      flash.material.opacity = hit ? 1.1 - age * 5 : 0.35 + bounce * 0.12
      sparks.visible = !!time && hit && age < 0.36
      if (sparks.visible) {
        const radius = (result.bash ? 4.3 : 2.8) * Math.sqrt(age / 0.36)
        sparks.position.y = 1 + age * (9 - age * 21)
        sparks.scale.set(radius, radius, radius * 0.44)
        sparks.rotation.z = bug.side * age * 2
      }
    })
  }
}

// Pull the active squad into an arc toward its beetle. Each row
// follows slightly behind the first, then fans out after impact.
export function squad(g: Game, n: number, wide: T.Vector3Like, moving: boolean) {
  const relay = g.relay!
  const mask = n % 2,
    side = mask ? -relay.mintSide : relay.mintSide
  const rank = (n - 1) >> 1,
    row = rank >> 2
  const active = mask === g.mask
  const u = T.MathUtils.smoothstep(16 - Math.abs(g.p.z - relay.deck.z), 0, 3)
  const last = relay.results.at(-1)
  const age = last?.hit ? (g.tick - last.tick) / HZ : 1
  const recoil =
    last?.hit && relay.bugs[relay.results.length - 1].mask === mask ? Math.max(0, 1 - age / 0.4) : 0
  const bug = recoil ? relay.bugs[relay.results.length - 1] : relay.next
  const windup = bug && relay.aligned(g) && active ? 1 - T.MathUtils.smoothstep(bug.z - g.p.z, 0, 2.1) : 0
  const attack = recoil || windup
  const x = side * 2.35 + ((rank % 4) - 1.5) * 0.63
  const z = -0.75 + 1.15 * (mask ? 1 - g.tight : g.tight) - row * 0.68
  const arc = moving ? Math.sin(Math.PI * attack) : 0
  const target = bug ? bug.x - g.p.x : 0
  return {
    x: T.MathUtils.lerp(wide.x, x + (target - side * 2.35) * attack, u),
    y: T.MathUtils.lerp(wide.y, attack * 0.68 + arc * (recoil ? 1 : 1.65) + row * 0.1, u),
    z: T.MathUtils.lerp(wide.z, T.MathUtils.lerp(z, 0.6 - row * 0.35, attack), u),
    active: active || !!recoil,
  }
}
