import * as T from 'three'
import { add, batch, black, box, bright, halo, hoop, metal, steel, tau } from './geometry.ts'
import {
  beamRadius,
  beamReach,
  shotTicks,
  spinTicks,
  tileCount,
  tileDepth,
  tileStagger,
  tileWidth,
} from './crew-powers.ts'
import { slot, type Game } from './sim.ts'
import { liftY, type Point } from './course.ts'
import { powerColors } from './power-badge.ts'

const smooth = T.MathUtils.smoothstep
const mix = T.MathUtils.lerp
const aqua = powerColors.bridge.ring
const amber = powerColors.runners.ring
const gold = powerColors.beam.ring
const core = bright(0xfff9d8, 2.4)
const mint = bright(aqua, 1.9)
const voltage = bright(0xffcd28, 2)

// Move the existing instances out of the formation, then hand each one
// back to the normal pursuit animation at its own position in the pack.
export function crewLane(g: Game, n: number, home: Point, reduced: boolean) {
  const c = g.crew
  const flight = c.runner(g, n, home)
  if (flight) return { ...flight, color: amber, roll: reduced ? 0 : (flight.x - home.x) * 0.052 }
  if (c.built !== undefined && n <= tileCount) {
    const deck = c.tiles[n - 1]
    const age = g.tick - c.built
    const u = smooth(age, (n - 1) * 3, 21 + (n - 1) * tileStagger) * (1 - smooth(g.p.z - deck.z, 0, 4))
    if (u > 0) {
      const x = deck.x + (n % 2 ? 1 : -1) * (tileWidth / 2 - 0.4)
      return {
        x: mix(home.x, x, u),
        y: mix(home.y, liftY(deck, g.p.z) + 0.58, u) + (reduced ? 0 : Math.sin(u * Math.PI) * 1.95),
        z: mix(home.z, deck.z, u),
        roll: 0,
        color: aqua,
      }
    }
  }
  if (c.spinning !== undefined || c.shot) {
    const age = c.shot ? spinTicks + g.tick - c.shot.start : g.tick - c.spinning!
    const f = smooth(age, 0, spinTicks)
    const phase = (tau * (n - 1)) / Math.max(1, g.lanes - 1)
    const theta = phase + (reduced ? 0 : tau * (0.4 * f + 1.55 * f * f))
    const fold = smooth(age, 0, 23) * (1 - smooth(age, spinTicks + 4, spinTicks + 35))
    const r = 3.24 - 1.6 * smooth(f, 0.62, 1)
    return {
      x: mix(home.x, g.p.x + Math.cos(theta) * r, fold),
      y: mix(home.y, g.p.y + 1.22 + 0.69 * Math.sin(theta) + 0.25 * Math.cos(3 * phase), fold),
      z: mix(home.z, g.p.z + r * Math.sin(theta) * 0.78 + 0.3, fold),
      roll: reduced ? 0 : Math.sin(theta) * fold * 0.6,
      color: gold,
    }
  }
}

function panel() {
  const tile = new T.Group()
  const w = tileWidth,
    d = tileDepth
  box(tile, black, w, 0.47, d - 0.036, 0, -0.265, 0, 0.11)
  box(tile, steel, w - 0.11, 0.28, d - 0.075, 0, -0.17, 0, 0.088)
  box(tile, metal(0x0d788e, 0.3), w - 0.38, 0.14, d - 0.12, 0, -0.07, 0, 0.052)
  for (const s of [-1, 1]) {
    box(tile, mint, w - 0.48, 0.031, 0.048, 0, 0.012, s * (d / 2 - 0.11))
    box(tile, mint, 0.12, 0.19, d - 0.12, s * (w / 2 - 0.17), -0.07, 0)
    box(tile, mint, 0.046, 0.026, d - 0.23, s * 2.7, 0.02, 0)
    box(tile, core, 0.99, 0.025, 0.129, s * 0.405, 0.022, 0).rotation.y = -s * 0.525
    for (const n of [-1, 1]) {
      box(tile, steel, 0.51, 0.28, 0.35, s * (w / 2 - 0.22), -0.051, n * 0.97, 0.04)
      box(tile, core, 0.3, 0.04, 0.16, s * (w / 2 - 0.22), 0.09, n * 0.97)
      box(tile, mint, 0.63, 0.03, 0.063, s * 2.41, 0.016, n * 0.83)
    }
  }
  batch(tile)
  return tile
}

export function crewArt(root: T.Group, game: Game) {
  const landing = game.course.terrain.find((s) => s.id === 'signalBox')
  const plate = panel()
  const tiles = Array.from({ length: tileCount }, () => {
    const g = add(root, plate.clone())
    const light = halo(g, aqua, 7, 0.55, 0, 0.16)
    return { g, light }
  })
  const beam = add(root, new T.Group())
  const shell = new T.MeshBasicMaterial({
    color: 0xff9d13,
    transparent: true,
    opacity: 0.27,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const flare = halo(beam, 0xffbb27, 10, 0.89)
  const tip = halo(beam, gold, 10, 1)
  const tube = new T.CylinderGeometry(1, 1, 1, 24).rotateX(-Math.PI / 2)
  const mantle = shell.clone()
  mantle.color.setHex(0xffc629)
  mantle.opacity = 0.63
  const shafts = [core, mantle, shell].map((m) => add(beam, new T.Mesh(tube, m)))
  const waves = Array.from({ length: 5 }, (_, i) => {
    const rim = hoop(beam, i % 2 ? voltage : core, 1, 0.022, 0, false)
    rim.scale.setScalar(0.001)
    return rim
  })
  const star = add(beam, new T.Mesh(new T.IcosahedronGeometry(1, 2), core))
  // One draw for arcs, runner wakes, impact sparks and tile lock lights.
  const bits = add(root, new T.InstancedMesh(new T.BoxGeometry(), bright(0xffffff, 1.65), 256))
  bits.frustumCulled = false
  bits.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const matrix = new T.Matrix4(),
    v = new T.Vector3(),
    size = new T.Vector3(),
    rot = new T.Quaternion(),
    axis = new T.Vector3(0, 0, 1),
    tint = new T.Color()
  const stroke = (
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    width: number,
    color: number,
  ) => {
    const len = v.set(dx, dy, -dz).length()
    if (len < 0.001 || width < 0.001 || bits.count >= 256) return
    rot.setFromUnitVectors(axis, v.normalize())
    v.set(x + dx * 0.5, y + dy * 0.5, -z - dz * 0.5)
    bits.setMatrixAt(bits.count, matrix.compose(v, rot, size.set(width, width, len * 1.04)))
    bits.setColorAt(bits.count++, tint.setHex(color))
  }
  const guards = (x: number, y: number, z: number, width: number, depth: number, u: number) => {
    const half = depth / 2 - 0.22
    for (const side of [-1, 1]) {
      const edge = x + side * (width / 2 - 0.17)
      stroke(edge, y + 0.36, z - half, 0, 0, 2 * half, 0.09 * u, aqua)
      for (const end of [-1, 1]) stroke(edge, y, z + end * half, 0, 0.36, 0, 0.1 * u, aqua)
    }
  }
  return (g: Game, _: unknown, t: number) => {
    const { crew: c, tick } = g
    bits.count = 0
    if (landing) guards(landing.x, landing.y, landing.z, landing.w!, landing.d!, 1)
    const reduced = t === 0
    const s = c.active
    if (s && !reduced) {
      const age = tick - c.since
      if (age < 53)
        for (let i = 0; i < 32; i++) {
          const a = i * 2.4,
            u = age / 53,
            r = 1.6 + u * 1.88
          stroke(
            s.x + r * Math.sin(a),
            s.y + u * (1 + (i % 6)) * (1 - 0.6 * u),
            s.z + r * Math.cos(a),
            0.04,
            0.4 * (1 - u),
            0.07,
            0.08 * (1 - u),
            powerColors[s.kind].ring,
          )
        }
    }
    for (const [i, tile] of tiles.entries()) {
      const q = c.tiles[i]
      const age = tick - (c.built ?? tick) - tileStagger * i
      tile.g.visible = !!q && (reduced || age >= 0)
      if (!tile.g.visible) continue
      const u = reduced ? 1 : smooth(age, 0, 13)
      const y = liftY(q, g.p.z)
      tile.g.position.set(q.x, y - 1.7 * (1 - u), -q.z)
      tile.g.scale.set(0.35 + 0.65 * u, 1, ((0.74 + 0.26 * u) * q.d!) / tileDepth)
      if (q.tileLift)
        guards(q.x, tile.g.position.y, q.z, tileWidth * tile.g.scale.x, tileDepth * tile.g.scale.z, u)
      tile.light.material.opacity =
        q.tileLift && g.ground === q.id ? 1 : reduced ? 0.28 : 0.28 + 0.62 * (1 - smooth(age, 10, 38))
      if (!reduced && age > 8 && age < 52)
        for (let j = 0; j < 12; j++) {
          const f = (age - 8) / 44
          const side = j % 2 ? 1 : -1
          stroke(
            q.x + side * (3.25 + f),
            y + 0.22 + f * (1 + (j % 4)),
            q.z + Math.sin(j * 12.7),
            0.12 * side,
            0.36 * (1 - f),
            0.13,
            0.061 * (1 - f),
            aqua,
          )
        }
    }
    if (!reduced)
      for (const [n, b] of c.runners) {
        const d = slot(n, g.tight)
        const home = { x: g.p.x + d.x, y: g.p.y + 0.48 + d.y, z: g.p.z + d.z }
        let q = c.runner(g, n, home)!
        const f = 1 - smooth(tick, b.hit + 15, b.hit + 34)
        for (let j = 1; j <= 12; j++) {
          const a = c.runner(g, n, home, tick - j * 1.65)!
          stroke(
            q.x,
            q.y,
            q.z,
            a.x - q.x,
            a.y - q.y,
            a.z - q.z,
            (0.133 - 0.01 * j) * f,
            j <= 3 ? 0xfff9cb : amber,
          )
          q = a
        }
      }
    beam.visible = c.spinning !== undefined || !!c.shot
    if (beam.visible) {
      const age = c.shot ? tick - c.shot.start : 0
      // Keep the tip on the simulated wavefront as 07 runs into the wake.
      const reach = c.shot?.stop ?? beamReach(age, c.shot?.length)
      const slope = c.shot?.slope ?? 0
      const drift = c.shot?.drift ?? 0
      const scaleZ = Math.hypot(1, slope, drift)
      const trim = c.shot ? Math.min(reach, Math.max(0, g.p.z + 1.55 - c.shot.z)) : 0
      const o = c.shot
        ? { ...c.shot, x: c.shot.x + drift * trim, z: c.shot.z + trim, y: c.shot.y + slope * trim }
        : { x: g.p.x, y: g.p.y + 1.35, z: g.p.z + 0.5 }
      const charge = c.shot ? 1 : smooth(tick - c.spinning!, 0, spinTicks)
      const fade = 1 - smooth(age, shotTicks * 0.63, shotTicks)
      const length = reach - trim
      const scale = charge * fade
      beam.position.set(o.x, o.y, -o.z)
      beam.rotation.set(Math.asin(slope / scaleZ), -Math.atan(drift), 0, 'YXZ')
      star.visible = flare.visible = !c.shot || length > 0
      star.scale.setScalar(scale * 0.7)
      flare.material.opacity = scale * (reduced ? 0.26 : 0.86)
      tip.visible = !!c.shot && length > 0
      tip.position.z = -length * scaleZ
      tip.material.opacity = fade
      for (const [j, l] of shafts.entries()) {
        l.visible = length > 0
        l.position.z = -length * scaleZ * 0.5
        const r = [0.32, 0.56, 1.28][j] * scale
        l.scale.set(r, r, length * scaleZ)
      }
      // Three right-handed filaments collapse onto the central emitter.
      if (!reduced && (!c.shot || length > 0))
        for (let j = 0; j < 3; j++) {
          let x = 0,
            y = 0,
            z = 0
          for (let i = 0; i <= 32; i++) {
            const u = i / 32
            const a = (j * tau) / 3 + u * tau * (c.shot ? 2.45 : 0.65) + t * 15
            const r = c.shot ? (1 + 0.03 * length * u) * scale : (1 - u) * (3.1 - 1.26 * charge)
            const b = o.x + drift * length * u + r * Math.cos(a),
              h = o.y + slope * length * u + r * Math.sin(a) * (c.shot ? 0.52 : 0.32)
            const d = o.z + (c.shot ? length * u : (u - 1) * 2.1)
            if (i)
              stroke(x, y, z, b - x, h - y, d - z, (c.shot ? 0.106 : 0.055) * fade, j === 1 ? 0xfffaf0 : gold)
            x = b
            y = h
            z = d
          }
        }
      for (const [i, w] of waves.entries()) {
        const u = c.shot ? (age * 0.021 + i * 0.2) % 1 : i * 0.2
        w.position.z = c.shot ? -u * length * scaleZ : u * 1.75
        const r = c.shot ? beamRadius(trim + u * length) * 0.76 : 2.5 - u * 1.75
        w.scale.setScalar(r * scale)
        w.visible = c.shot ? length > 0 : i === 0
      }
      if (!reduced && c.shot && length > 0)
        for (let j = 0; j < 54; j++) {
          const a = j * 2.4
          const r = beamRadius(reach) * (0.45 + 0.5 * Math.sin(j * 9 + age * 0.04))
          stroke(
            o.x + drift * length + r * Math.cos(a),
            o.y + slope * length + r * Math.sin(a) * 0.59,
            o.z + length,
            Math.cos(a) * 0.44,
            Math.sin(a) * 0.44,
            -1 - (j % 4),
            0.096 * fade,
            j % 3 ? gold : 0xfffcde,
          )
        }
    }
    bits.visible = bits.count > 0
    if (bits.visible) {
      bits.instanceMatrix.needsUpdate = true
      bits.instanceColor!.needsUpdate = true
    }
  }
}
