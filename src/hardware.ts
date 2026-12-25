import { railArt } from './rail-view.ts'
import { pulseArt } from './pulse-view.ts'
import { splitArt } from './split-view.ts'
import { atSpur, canCutHopper } from './rail-cuts.ts'
import { matrixArt } from './matrix-view.ts'
import { bankMarkers } from './bank-view.ts'
import { overclockArt } from './overclock-view.ts'
import { express } from './freight.ts'
import { horizon } from './horizon.ts'
import { circuit, dome } from './dome.ts'
import { buildTunnel } from './tunnel-view.ts'
import * as T from 'three'
import {
  add,
  box,
  black,
  steel,
  copper,
  metal,
  bright,
  halo,
  shade,
  batch,
  hoop,
  drum,
  world,
  tau,
} from './geometry.ts'
import { docks, hopperRoutes, recharge } from './grid.ts'
import { heatCycle, hot, beamPhase, blockerX, blockerY, live } from './hazards.ts'
import { HZ, railAt, cones, deck } from './course.ts'
import type { Game } from './sim.ts'
import type { Student } from './student.ts'

const cyan = bright(0x49faff, 1.4),
  orange = bright(0xff9827, 1.6),
  gold = metal(0xffaf20, 0.23, 0.27)
const flame = bright(0xff3611, 2.1)
// Share signs across cached courses. Keep the lettering in the same display
// face as the race HUD, with a solid backing for contrast against the sky.
const signs = new Map<string, T.MeshBasicMaterial>()
function plaque(g: T.Group, text: string, width: number, color: string, x: number, y: number, z: number) {
  const key = text + color
  let material = signs.get(key)
  if (!material) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 144
    const c = canvas.getContext('2d')!
    c.translate(256, 72)
    c.transform(1, 0, -0.105, 1, 0, 0)
    c.beginPath()
    c.moveTo(-224, -68)
    c.lineTo(244, -68)
    c.lineTo(244, 46)
    c.lineTo(223, 68)
    c.lineTo(-244, 68)
    c.lineTo(-244, -48)
    c.closePath()
    c.fillStyle = '#09122b'
    c.fill()
    c.strokeStyle = color
    c.lineWidth = 6
    c.stroke()
    c.setTransform(1, 0, 0, 1, 256, 72)
    c.fillStyle = color
    c.font = 'italic 900 110px "Barlow Condensed", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, 0, 3, 428)
    const map = new T.CanvasTexture(canvas)
    map.minFilter = T.LinearMipmapNearestFilter
    map.colorSpace = T.SRGBColorSpace
    material = new T.MeshBasicMaterial({ map, fog: false, alphaTest: 0.42 })
    signs.set(key, material)
  }
  return add(g, new T.Mesh(new T.PlaneGeometry(width, (width * 144) / 512), material), x, y, z)
}

function turbine(g: T.Group, x: number, mat: T.Material) {
  const core = add(g, new T.Group(), x, 4.7, 0)
  const fan = add(core, new T.Group())
  for (let i = 0; i < 14; i++) {
    const a = (tau * i) / 14
    box(
      fan,
      i % 2 ? steel : copper,
      0.85,
      2.1,
      0.38,
      1.86 * Math.sin(a),
      1.86 * Math.cos(a),
      0.25,
      0.12,
    ).rotation.z = -a + 0.46
    box(fan, mat, 0.085, 1.4, 0.08, 2 * Math.sin(a), 2 * Math.cos(a), 0.46).rotation.z = -a + 0.46
  }
  box(core, black, 7.6, 8.5, 0.9, 0, 0, -0.7, 0.32)
  for (const r of [3.4, 3.16, 1, 0.62])
    hoop(core, r === 3.16 ? copper : mat, r, 0.075, 0, false).position.z = 0.62
  const hub = drum(core, steel, 1, 0.74, 0, 32)
  hub.rotation.x = Math.PI / 2
  hub.position.z = 0.29
  halo(core, mat === cyan ? 0x01adff : 0xff9922, 6, 0.45, 0, 0, 0.7)
  batch(core)
  batch(fan)
  return fan
}

function lock(g: T.Group, index: number) {
  // The two casings share geometry. Keep their pivots at the centers of mass
  // so the impact sends each one cartwheeling away from the split.
  const body = new T.Group()
  box(body, gold, 2.94, 1.63, 1.68, 0, 0, 0, 0.29)
  box(body, black, 2.58, 0.72, 0.23, 0, 0.13, 0.83, 0.15)
  for (const n of [-1, 1]) {
    box(body, flame, 0.69, 0.15, 0.12, n * 0.55, 0.12, 1, 0.05).rotation.z = n * 0.45
    box(body, black, 0.79, 0.43, 1.32, n * 0.82, -0.77, 0, 0.09)
    box(body, orange, 0.66, 0.05, 0.06, n * 0.82, -0.8, 0.69)
  }
  for (let i = -2; i <= 2; i++) box(body, steel, 0.24, 0.31, 0.06, i * 0.47, -0.51, 0.87).rotation.z = 0.36
  batch(body)
  const halves = [-1, 1].map((s) => ({
    s,
    shell: add(g, body.clone(), s * 1.52, 1),
    hook: hoop(g, copper, 0.56, 0.14, 1.83, false),
  }))
  const latch = add(g, new T.Group())
  box(latch, black, 0.78, 0.62, 0.44, 0, 0, 0, 0.08)
  box(latch, orange, 0.15, 0.31, 0.07, 0, 0, 0.25)
  const sparks = add(g, new T.InstancedMesh(new T.BoxGeometry(), orange, 24))
  sparks.frustumCulled = false
  const transform = new T.Object3D()
  const flash = halo(g, 0xffb52a, 6, 0, 0, 1.3, 1)
  let resting = false
  return (game: Game, _: unknown, time: number) => {
    const { impact, z } = game.encounters.hazards.locks[index]
    const age = impact ? (game.tick - impact.tick) / HZ : 0
    g.visible = impact ? !!time && age < 0.68 : Math.abs(game.p.z - z) < 80
    if (!g.visible || (!impact && resting)) return
    resting = !impact
    const hit = impact?.x ?? 0
    const t = age
    const size = 1 - T.MathUtils.smoothstep(t, 0.42, 0.68)
    for (const { s, shell, hook } of halves) {
      const impulse = s * hit
      shell.position.set(
        s * (1.52 + t * (10 + impulse)),
        1 + t * (8 + 0.65 * impulse - 17 * t),
        -t * (5 + impulse),
      )
      shell.rotation.set(-4 * t, s * 3 * t, -s * t * (7 + impulse))
      shell.scale.setScalar(size)
      hook.position.set(s * (1.52 + 6 * t), 1.83 + t * (11 + s - 19 * t), -t * (6 + s))
      hook.rotation.set(10 * t, s * 8 * t, 0)
      hook.scale.setScalar(size)
    }
    latch.position.set((hit > 0 ? -7 : 7) * t, 1.12 + t * (13 - 21 * t), 0.87 - 9 * t)
    latch.rotation.set(15 * t, 6 * t, 10 * t)
    latch.scale.setScalar(size)
    flash.visible = !!impact && t < 0.14
    flash.position.x = hit
    flash.material.opacity = 0.96 * (1 - t / 0.14)
    sparks.visible = !!impact && t < 0.36
    if (!sparks.visible) return
    const fade = 1 - t / 0.36
    for (let i = 0; i < sparks.count; i++) {
      const a = (i * tau) / sparks.count
      const speed = 9 + ((i * 7) % 11)
      const vx = Math.cos(a) * speed,
        vy = Math.sin(a) * speed + 5
      transform.position.set(hit + t * vx, 1.28 + t * (vy - 16 * t), 1 - t * (3 + (i % 7)))
      transform.rotation.z = Math.atan2(vy - 32 * t, vx)
      transform.scale.set(0.13 + 0.86 * fade, 0.1 * fade, 0.1 * fade)
      transform.updateMatrix()
      sparks.setMatrixAt(i, transform.matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}

function blocker(contrast: boolean) {
  const block = new T.Group()
  const red = bright(contrast ? 0xffe471 : 0xff284f, 1.65)
  const enamel = metal(contrast ? 0x182444 : 0xb52042, 0.3)
  box(block, black, 2.12, 0.56, 1.42, 0, 0.09, 0, 0.12)
  box(block, enamel, 1.97, 3, 1.28, 0, 1.67, 0, 0.17)
  box(block, black, 1.62, 1.63, 0.15, 0, 1.86, 0.62, 0.07)
  for (const sign of [-1, 1]) {
    box(block, red, 1.58, 0.23, 0.1, 0, 1.86, 0.72).rotation.z = sign * 0.785
    box(block, red, 0.1, 2.56, 0.1, sign * 0.89, 1.69, 0.64)
    box(block, red, 0.12, 2.36, 0.55, sign * 0.97, 1.72)
  }
  for (let n = -2; n <= 2; n++) box(block, orange, 0.18, 0.4, 0.09, n * 0.29, 0.64, 0.67).rotation.z = -0.5
  box(block, red, 1.58, 0.11, 0.72, 0, 3.17)
  batch(block)
  return block
}

export class Hardware {
  root = new T.Group()
  tunnelShell?: T.Group
  private machine = new T.Group()
  celebrate: (t: number) => void
  ticks: ((g: Game, b: Student | undefined, t: number, third?: Student) => void)[] = []
  private freight?: ReturnType<typeof express>
  private combat: ReturnType<typeof dome>
  atmosphere: ReturnType<typeof horizon>
  constructor(game: Game, model: T.Object3D) {
    const c = game.course,
      root = this.root
    this.atmosphere = horizon(root, c, game.level)
    if (c.pulses) this.ticks.push(pulseArt(root, game, plaque))
    if (game.level === 'rubin') this.freight = express(root)
    circuit(root, game)
    if (game.hopper) {
      const railGroup = add(root, new T.Group())
      for (const rail of c.rails) railArt(railGroup, rail)
      batch(railGroup, 'course')
    }
    for (const floor of c.matrices.values()) this.ticks.push(matrixArt(root, floor))
    if (game.banks.size) this.ticks.push(bankMarkers(root, game))
    const mint = c.terrain.find((s) => s.id === 'uniform0')!
    const pipe = game.halfpipe
    this.ticks.push(overclockArt(root, pipe, game.hopper ? mint.x : undefined))
    const fork = add(root, new T.Group(), 0, mint.y + 3.4, -pipe.start - 2)
    plaque(fork, 'OVERCLOCK', 5.2, '#ec94ff', pipe.entry.x, 0, 0)
    plaque(fork, 'UNIFORM', 3.75, '#63ffdf', mint.x, 0, 0)
    this.ticks.push((g) => {
      const remaining = pipe.start - g.p.z
      fork.visible = remaining > 0 && remaining < 28 && !g.split
      fork.scale.y = T.MathUtils.smoothstep(remaining, 0, 3)
    })
    if (game.splitRoute) {
      const { pad } = game.splitRoute
      const update = splitArt(root, game.splitRoute)
      const sign = plaque(root, 'WARP SPLIT', 3.65, '#ffd966', pad.x, pad.y + 2.6, -pad.z - 1.6)
      this.ticks.push((g) => {
        sign.visible = !g.splitUsed && g.lanes > 1 && g.p.z < pad.z - 2 && g.p.z > pad.z - 24
        update(g)
      })
    }
    this.combat = dome(root, game, model)
    if (game.hopper) {
      const gate = c.gates[0]
      const rail = plaque(root, hopperRoutes.rail, 4.4, '#73ffcd', -6.3, 5.6, -deck.z)
      const leap = plaque(root, 'JUMP → 02', 4.3, '#73ffcd', -16.9, 14, -31.79)
      const stack = plaque(root, hopperRoutes.pads, 4.4, '#ff80bd', 6.3, 5.6, -deck.z)
      const bypass = plaque(
        root,
        hopperRoutes.bypass,
        gate.width - 0.2,
        '#ffb762',
        gate.x,
        gate.y + 2.7,
        -gate.z,
      )
      this.ticks.push((g) => {
        leap.visible = canCutHopper(g)
        rail.visible = stack.visible = g.p.z < deck.z && Math.abs(g.p.x) < 6 && g.p.y > -1
        bypass.visible = g.p.z < gate.z - 1 && g.p.y < -1
      })
    }
    if (c.tunnel) {
      const { entry } = c.tunnel
      const sign = plaque(
        root,
        c.tunnel.name.toUpperCase(),
        5.6,
        '#73ffcd',
        entry.x,
        entry.y + 6.4,
        -entry.z + 0.45,
      )
      const { shell, update } = buildTunnel(root, c.tunnel, c.color, game.level)
      this.tunnelShell = shell
      this.ticks.push((g, _, t) => {
        sign.visible = g.p.z < entry.z && g.p.z > entry.z - 32
        // Retract the illuminated nameplate as the camera enters the bell mouth.
        sign.scale.y = t ? T.MathUtils.smoothstep(entry.z - g.p.z, 0, 2.9) : 1
        update(g, t)
      })
    }
    const light = bright(c.color, 1.38)
    const port = c.terrain.find((s) => s.id === 'port')!
    const machine = add(root, this.machine, port.x, port.y, -c.finish - 5)
    const fans = [turbine(machine, -8.5, orange), turbine(machine, 8.5, cyan)]
    const display = add(machine, new T.Group(), 0, 5, 0.25)
    box(display, black, 9.3, 7, 0.6, 0, 0, -0.43, 0.31)
    plaque(display, 'GRID', 5.1, '#e6f4ff', 0, 2.25, 0)
    const lamps = new T.InstancedMesh(new T.BoxGeometry(0.78, 0.29, 0.17), bright(0xffffff, 1.5), 96)
    for (let i = 0; i < 96; i++)
      lamps.setMatrixAt(
        i,
        new T.Matrix4().makeTranslation(((i % 8) - 3.5) * 1.03, 1.1 - Math.floor(i / 8) * 0.385, 0),
      )
    display.add(lamps)
    const sparks = new T.InstancedMesh(new T.BoxGeometry(0.23, 0.23, 0.55), bright(0xffffff, 1.8), 96)
    sparks.frustumCulled = false
    machine.add(sparks)
    const m = new T.Matrix4(),
      sparkColor = new T.Color()
    this.celebrate = (t) => {
      let count = 0
      for (const [i, fan] of fans.entries()) fan.rotation.z = t * (i ? 1 : -1) * 10
      sparks.visible = true
      for (let j = 0; j < lamps.count; j++) {
        lamps.getColorAt(j, sparkColor)
        if (sparkColor.r + sparkColor.g + sparkColor.b < 0.4) continue
        const u = (t - 0.009 * (j % 32)) / 0.7
        if (u < 0 || u > 1) continue
        const a = (tau * (j % 32)) / 32
        const x = ((j % 8) - 3.5) * 1.03,
          y = 5 + lamps.scale.y * (1.1 - Math.floor(j / 8) * 0.385)
        const r = (1 - u) * 3.3
        m.makeRotationZ(t * 7 + a).setPosition(
          x * u + r * Math.cos(a),
          1 + (y - 1) * u + Math.sin(u * Math.PI) * 2.8 + r * Math.sin(a) * 0.33,
          5.6 - 5 * u,
        )
        sparks.setMatrixAt(count, m)
        sparks.setColorAt(count++, sparkColor)
      }
      sparks.count = count
      sparks.instanceMatrix.needsUpdate = true
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true
    }
    this.ticks.push((g, b, t, third) => {
      sparks.visible = false
      if (!machine.visible) return
      const color = new T.Color()
      lamps.count = third ? 96 : 64
      lamps.scale.y = third ? 1 : 1.28
      for (let j = 0; j < (third ? 3 : 2); j++) {
        const team = j === 0 ? g : j === 2 ? third?.game : b?.racing ? b.game : undefined
        if (fans[j]) fans[j].rotation.z = t * (j ? 1 : -1) * (0.75 + (team?.lanes ?? 0) * 0.09)
        for (let i = 0; i < 32; i++)
          lamps.setColorAt(
            j * 32 + i,
            color.setHex(i < (team?.lanes ?? 0) ? (j === 2 ? 0xa9ff44 : j ? 0x40faff : 0xff9222) : 0x162d43),
          )
      }
      lamps.instanceColor!.needsUpdate = true
    })
    for (const { from, to } of c.rails) {
      if (from.id === 'spur') {
        const sign = plaque(root, '↖ JUMP', 4.1, '#ffcb53', from.x - 1.4, from.y + 4.7, -from.z)
        this.ticks.push((g) => {
          sign.visible = atSpur(g)
        })
      } else if (to.y > from.y)
        plaque(root, '▲ ' + String(to.y), 6, '#7effe2', to.x, to.y - 3.85, -to.z + to.d! / 2 + 0.1)
    }
    for (const [index, d] of docks[game.level].entries()) {
      const s = c.terrain.find((q) => q.id === d.surface)!
      const g = add(root, new T.Group(), s.x, s.y, -s.z)
      const radius = Math.min(3, s.w ? s.w / 2 - 0.28 : s.r - 0.25)
      const ring = bright(c.color, 1.35)
      for (let i = 0; i < 3; i++) hoop(g, i === 1 ? steel : ring, radius - i * 0.23, 0.06, 0.085)
      const rot = add(g, new T.Group())
      for (let i = 0; i < 12; i++) {
        const a = (tau * i) / 12
        box(
          rot,
          i % 3 ? ring : orange,
          0.22,
          0.07,
          0.45,
          Math.max(0.45, radius - 0.91) * Math.sin(a),
          0.1,
          Math.max(0.45, radius - 0.91) * Math.cos(a),
        ).rotation.y = a
      }
      batch(rot)
      for (const side of [-1, 1]) {
        const x = side * radius
        box(g, steel, 0.55, 0.08, 1.95, x, 0.04, -1)
        box(g, ring, 0.23, 0.04, 1.62, x, 0.09, -1)
      }
      batch(g)
      const sign = plaque(g, 'SM ' + d.id, d.id === '33' ? 3.3 : 4.1, '#fff6b8', 0, 3.55, -1.62)
      const marker = plaque(g, '08', 1.65, '#53faff', 0, 4.53, -1.62)
      const extra = plaque(g, '09', 1.65, '#afff4b', 0, 4.53, -1.62)
      const trace = add(root, new T.Group())
      const pts =
        game.hopper && index === 0
          ? Array.from({ length: 35 }, (_, i) => railAt(i * 0.94))
          : game.hopper && index === 1
            ? cones
            : []
      for (const p of pts) box(trace, cyan, 0.14, 0.14, 0.14, p.x, p.y + 0.67, -p.z)
      batch(trace)
      const burst = add(g, new T.Group())
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * tau
        box(burst, ring, 0.085, 1.2 + (i % 3) * 0.65, 0.085, radius * Math.sin(a), 0, radius * Math.cos(a))
      }
      batch(burst)
      const glow = halo(g, c.color, 6, 0.52, 0, 0.35, 0)
      this.ticks.push((player, b, t, third) => {
        extra.visible = !!third?.racing && third.plan === d.id
        const planned = b?.racing && b.plan === d.id
        const occupied = third?.game.dock === d.id ? third : b?.racing && b.game.dock === d.id ? b : undefined
        const ago =
          player.tick -
          Math.max(player.dock === d.id ? player.dockedAt : -999, occupied ? occupied.game.dockedAt : -999)
        const active = ago < recharge
        ring.color
          .setHex(active ? 0xff8222 : extra.visible ? 0xa9ff44 : planned ? 0x36efff : c.color)
          .multiplyScalar(1.38)
        rot.rotation.y = t * 2
        marker.visible = !!planned
        trace.visible = !!planned && !player.dock
        // The large numbers on Hopper's towers already mark the routes.
        // Reserve overhead dock IDs for races, where 08/09 pick a dock.
        const distance = s.z - player.p.z
        sign.visible =
          !!(b?.racing || third?.racing) && distance < 38 && distance > (c.pulses?.[s.id] ? 7 : -1)
        g.visible = player.p.z < s.z + 14
        // A short rim pulse acknowledges docking without crossing the next jump cue.
        const pulse = Math.min(1, ago / (0.32 * HZ))
        burst.visible = pulse < 1
        burst.scale.y = 0.45 * (1 - pulse)
        burst.position.y = 0.2 + pulse * 0.75
        glow.material.opacity = active ? 0.9 : 0.34
      })
    }
    for (const q of c.beams ?? []) {
      const frame = add(root, new T.Group(), q.x, q.y, -q.z)
      const lamp = bright(0x56ffcf)
      const beam = add(frame, new T.Group())
      const red = bright(0xff1746, 2)
      for (const sign of [-1, 1]) {
        const x = (sign * q.width) / 2
        box(frame, black, 0.68, 1.82, 0.86, x, 0.85, 0, 0.14)
        box(frame, steel, 0.74, 0.83, 0.9, x, 0.8, 0, 0.11)
        for (let i = 0; i < 3; i++) box(frame, lamp, 0.49, 0.12, 0.09, x, 0.54 + i * 0.26, 0.46)
        box(frame, lamp, 0.53, 0.19, 0.67, x, 1.69)
        box(beam, red, q.width, 0.11, 0.13, 0, 0.74 + sign * 0.19)
      }
      box(beam, bright(0xffc7aa, 1.7), q.width, 0.08, 0.1, 0, 0.74)
      for (let j = 0; j < q.width; j++) box(frame, lamp, 0.6, 0.04, 0.12, j - q.width / 2 + 0.5, 0.05)
      batch(frame)
      batch(beam)
      this.ticks.push((g) => {
        const tripped = g.encounters.hazards.tripped.has(q)
        beam.visible = !tripped && live(q, g.tick)
        lamp.color.setHex(
          beam.visible ? 0xff2245 : !tripped && beamPhase(q, g.tick) > 0.82 ? 0xffb629 : 0x54fbd3,
        )
      })
    }
    const shadow = new T.MeshBasicMaterial({
      map: shade,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      color: 0x030618,
    })
    function contact(parent: T.Group, w: number, d: number) {
      const foot = add(parent, new T.Mesh(new T.PlaneGeometry(w, d), shadow), 0, 0.095)
      foot.rotation.x = -Math.PI / 2
    }
    if (c.blockers?.length) {
      const prototype = blocker(game.level === 'turing')
      contact(prototype, 4.7, 3.8)
      for (const q of c.blockers) {
        const rail = add(root, new T.Group(), 0, q.y, -q.z)
        const block = add(rail, prototype.clone())
        if (q.range) {
          box(rail, steel, 2 * q.range + 1.9, 0.12, 0.64, q.x)
          box(rail, orange, 2 * q.range + 1.9, 0.05, 0.11, q.x, 0.07)
        }
        this.ticks.push((g) => {
          rail.position.y = blockerY(q, g)
          block.position.x = blockerX(q, g.tick)
          block.visible = !g.encounters.hazards.tripped.has(q) && g.p.z < q.z + 1
        })
      }
    }
    game.encounters.hazards.locks.forEach((q, i) => {
      const m = add(root, new T.Group(), q.x, q.y, -q.z)
      this.ticks.push(lock(m, i))
      contact(m, 7, 3.5)
    })
    game.encounters.hazards.heat.forEach((q) => {
      const g = add(root, new T.Group(), q.x, q.y, -q.z)
      const jets = add(g, new T.Group())
      const strip = bright(0xff5d10)
      for (let j = -10; j <= 10; j++) {
        box(g, steel, 0.43, 0.14, 1.37, j * 0.49, 0.04, 0)
        box(g, strip, 0.25, 0.06, 1, j * 0.49, 0.135, 0)
        box(jets, flame, 0.24, 0.86 + 0.22 * Math.sin(j), 0.25, j * 0.49, 0.56, 0)
      }
      for (const s of [-1, 1]) {
        box(g, black, 0.84, 2.4, 1.6, 5.25 * s, 1.14, 0, 0.16)
        for (let j = 0; j < 4; j++) box(g, strip, 0.57, 0.17, 0.1, s * 5.25, 0.65 + j * 0.42, 0.83)
      }
      batch(g)
      batch(jets)
      this.ticks.push((game, _, t) => {
        jets.visible = hot(game.tick)
        jets.scale.y = 1 + 0.22 * Math.sin(t * 22)
        strip.color.setHex(heatCycle(game.tick) > 0.55 ? 0xff4b14 : 0x357991).multiplyScalar(1.6)
      })
    })
    if (game.level === 'ampere') {
      for (const [i, lift] of game.lifts.entries()) {
        const ferry = lift.id.startsWith('k0xf')
        if (!ferry && !lift.id.startsWith('carrier')) continue
        const end = c.terrain.find((q) => q.id === (ferry ? 'hub0' : i ? 'merge' : 'sync'))!
        const stream = add(root, new T.Group())
        for (let j = 0; j < 15; j++) {
          const a = j / 15
          for (const s of [-1, 1])
            box(
              stream,
              light,
              0.13,
              0.06,
              0.59,
              s * 0.68,
              a * (end.y - lift.y) + 0.08,
              -a * (end.z - 3 - lift.z),
            )
        }
        batch(stream)
        this.ticks.push((g) => {
          const p = g.lifts[i]
          stream.visible = g.p.z < p.z + 4 && (!ferry || g.ground === lift.id)
          stream.position.copy(world(p))
          stream.rotation.y = -Math.atan2(end.x - p.x, end.z - 3 - p.z)
        })
      }
    }
  }
  update(game: Game, student: Student | undefined, reduced: boolean, third?: Student, preview = false) {
    this.freight?.(game, reduced)
    this.combat(game, reduced ? 0 : (game.tick + game.boss.introAge) / HZ, preview, reduced)
    this.machine.visible = preview || game.p.z > game.course.finish - 92
    for (const tick of this.ticks) tick(game, student, reduced ? 0 : game.tick / HZ, third)
  }
}
