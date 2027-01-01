import { captainWave } from './captains.ts'
import { patrols } from './patrols.ts'
import { strips } from './track.ts'
import { districts } from './districts.ts'
import { crossingAt } from './crossings.ts'
import { cityRoutes, finishRoute } from './city-routes.ts'
import { deckRadius, liftHeight } from './arena.ts'
import { boarding, swing } from './crane.ts'
import { cones, disc, HZ, rect, railAt, railLink } from './course.ts'
import { Overclock } from './overclock.ts'
import { satellite, starZ, drop, orbitRadius } from './orbit.ts'
import { finale, build } from './finale.ts'
import type { Course, Level } from './levels.ts'
import { acts, stageAct, type Act } from './acts.ts'
import type { ChaseSpec } from './chase.ts'
import type { FoeSpec, SyncSpec } from './foes.ts'

// Each section includes its exit checkpoint. The next one starts there.
const programs = {
  tesla: ['forkR', 'stride', 'burst'],
  fermi: ['forkL', 'chimes', 'organ'],
  ada: ['forkR', 'spectrum', 'refraction'],
  rubin: ['forkL', 'drop', 'skyline'],
  hopper: ['forkR', 'switchyard', 'deadlock'],
  volta: ['forkL', 'capacitors', 'discharge'],
  ampere: ['forkR', 'channel', 'bandwidth'],
  blackwell: ['forkL', 'gravity', 'crossfire'],
  kepler: ['forkR', 'crystals', 'avalanche'],
  maxwell: ['forkL', 'transfer', 'crusher'],
  pascal: ['forkR', 'liftOff', 'penthouse'],
  turing: ['forkL', 'blink', 'race'],
} as const satisfies Record<Level, readonly string[]>

export type FinaleSection = Exclude<(typeof programs)[Level][number], 'forkL' | 'forkR' | 'drop'>

export function extend(level: Level, course: Course) {
  const start = course.terrain.find((s) => s.id === 'port')!
  const terrain = course.terrain.map((s) => (s === start ? { ...s, id: 'dispatch' } : s))
  const checkpoints = [...course.checkpoints, 'dispatch']
  const rings = [...course.rings]
  const beams = [...(course.beams ?? [])]
  const links = [...(course.railLinks ?? [])]
  const extra = finale(course)
  const foes: FoeSpec[] = [...(course.foes ?? [])]
  const syncs: SyncSpec[] = [...(course.syncs ?? [])]
  const chases: ChaseSpec[] = [...(course.chases ?? [])]
  const stations = [...(course.stations ?? [])]
  const layout = {
    stations,
    ...extra,
    terrain,
    beams,
    railLinks: links,
    rings,
    foes,
    syncs,
    chases,
    checkpoints,
  }
  const x = start.x
  let { z, y } = start
  const hub = (id: string) => {
    const deck = rect(id, x, z, y, 16, 16)
    terrain.push(deck)
    checkpoints.push(deck.id)
    rings.push({ x, z, y: y + 1 })
  }
  const extraPulses: NonNullable<Course['pulses']> = {}
  let act = 0
  let crossing: string | undefined
  const perform = (list: readonly Act[]) => {
    for (const next of list) {
      const tag = 'k' + act + 'x'
      if (next.kind === 'reflections') {
        extraPulses[checkpoints.at(-1)!] = { gather: tag + '0', spread: tag + '1' }
        extraPulses[tag + '2'] = { gather: tag + '3', spread: tag + '4' }
      }
      const { length, rise } = stageAct(next, layout, { x, y, z }, tag, level)
      z += length
      y += rise
      hub('hub' + act++)
    }
  }
  // Put the seal on solid ground after alternate routes merge. Keep
  // both checkpoint centres outside the net, even on a running jump.
  function captainCourt() {
    if (level === 'blackwell') {
      // The chase has its own run-up. Hand off over a short landing.
      terrain.push(rect('captainCourt', x, z + 21.5, y, 23, 27))
      syncs.push({ id: 'captain', captain: true, x, y, z: z + 32, depth: 24, width: 22, burst: 2 })
      z += 35
      terrain.push(rect('captainExit', x, z + 4, y, 16, 8))
      checkpoints.push('captainExit')
      rings.push({ x, z: z + 4, y: y + 1 })
      return
    }
    terrain.push(rect('captainCourt', x, z + 26, y, 23, 36))
    syncs.push({ id: 'captain', captain: true, x, y, z: z + 40, width: 22, burst: 2 })
    z += 52
    hub('captainExit')
  }
  function binaryStars() {
    const origin = { x, y, z }
    for (const second of [false, true]) {
      for (let i = 0; i < 3; i++) extra.moving.push((tick) => satellite(origin, second, i, tick))
      const sign = second ? 1 : -1
      const center = z + starZ(second)
      const h = y - drop(second) + 1
      for (const angle of [-0.62, 0, 0.62]) {
        rings.push({
          x: x + sign * orbitRadius * Math.cos(angle),
          z: center + orbitRadius * Math.sin(angle),
          y: h,
        })
      }
    }
    rings.push({ x, z: z + 34, y: y + 1.6 })
    z += 68
    y -= 5
    hub('spillway')
  }
  function doubleBounce() {
    // The first coil is flush with the lip. The second catches the descending
    // arc on the opposite side, with open air between their inside edges.
    const launch = rect('ampLaunch', x - 4.5, z + 11, y, 7, 6)
    const catchPad = disc('ampCatch', x + 4.8, z + 26, y + 1, 4)
    terrain.push(launch, catchPad)
    extra.pads.push(launch.id, catchPad.id)
    // Follow the first arc right, then bank left or stay high on the right.
    for (const [dx, dz, dy] of [
      [-3.5, 12, 5],
      [0, 17, 7],
      [3.8, 23, 5],
      [2, 32, 7],
      [-1, 36, 8],
      [-3.2, 40, 7],
      [-3.2, 46, 0],
    ])
      rings.push({ x: x + dx, z: z + dz, y: y + dy })
    z += 56
    y -= 5
    hub('spillway')
  }
  function maglevCrossing() {
    // The inside edges stay on opposite sides even at full travel. Board
    // and leave at deck height, with two diagonal jumps between cars.
    const car = (id: string, side: number, from: number, to: number, drop: number, phase: number) => {
      const roof = rect(id, x + side * 9.35, z + (from + to) / 2, y - drop, 14.4, to - from)
      const range = 1.55
      roof.travel = { center: roof.x, range }
      extra.moving.push((tick) => ({ ...roof, x: roof.x + range * Math.sin((2 * tick) / HZ + phase) }))
    }
    car('metroA', 1, 8, 21, 0, 0)
    car('metroB', -1, 25, 38, 2, -1.7)
    car('metroC', 1, 42, 56, 5, -3.4)
    for (const [dx, dz, dy] of [
      [5, 12, 1],
      [5, 17, 1],
      [0, 23, 3],
      [-5, 30, -1],
      [0, 40, 1],
      [5, 47, -4],
      [5, 52, -4],
    ])
      rings.push({ x: x + dx, z: z + dz, y: y + dy })
    z += 64
    y -= 5
    hub('spillway')
  }
  function drumBreak() {
    // The rim counts down from first contact, independently on each drum.
    const pad = (id: string, dx: number, dz: number, drop: number, hz: number) => {
      const s = disc(id, x + dx, z + dz, y - drop, dx ? 5.2 : 5)
      s.mech = { kind: 'cache', drum: hz }
      terrain.push(s)
      return s
    }
    for (const side of [-1, 1]) {
      const first = pad(side < 0 ? 'tomL' : 'tomR', side * 6.6, 16, 1.5, side < 0 ? 116 : 144)
      rings.push({ x: first.x, z: first.z, y: first.y + 1 })
      rings.push({ x: x + side * 3, z: z + 24, y: y + 2 })
    }
    const kick = pad('kick', 0, 30, 3, 54)
    rings.push({ x, z: kick.z, y: kick.y + 1 })
    const left = pad('snareL', -6.6, 44, 5, 195)
    pad('snareR', 6.6, 44, 5, 235)
    rings.push({ x: x - 3, z: z + 38, y }, { x: left.x, z: left.z, y: left.y + 1 })
    rings.push({ x: x - 5, z: z + 51, y: y - 2 })
    z += 60
    y -= 5
    hub('spillway')
  }
  function craneCrossing() {
    const load = rect('skyCrane', x, z + boarding, y - 0.75, 14, 9.5)
    extra.moving.push((tick, start) => (start === undefined ? load : swing(load, tick - start)))
    rings.push({ x, z: load.z, y: load.y + 1 })
    for (const side of [-1, 1]) {
      terrain.push(rect(side < 0 ? 'dockL' : 'dockR', x + side * 6.5, z + 44, y - 5, 9, 12))
      rings.push({ x: x + side * 5, z: z + 32, y })
    }
    rings.push({ x: x + 5, z: z + 38, y: y + 1.5 })
    for (const dz of [44, 47, 50]) rings.push({ x: x + 5, z: z + dz, y: y - 4 })
    z += 58
    y -= 5
    hub('spillway')
  }
  // A named departure keeps the rail, launch pad, signs and checkpoint
  // together even when the previous act disappears.
  const last = programs[level].length - 1
  for (const [i, section] of programs[level].entries()) {
    // The Overclock ramp lands on the second hub, so acts start after it.
    if (i === last) {
      if (level === 'turing') captainCourt()
      perform(acts[level][0])
      if (['ampere', 'rubin', 'fermi', 'maxwell', 'pascal', 'ada'].includes(level)) {
        const departure = checkpoints.at(-1)!
        // The crossing's first hub used to follow two mandatory acts.
        // Store the actual departure on the layout for the camera and signs.
        crossing = departure
      }
      if (level === 'ampere') doubleBounce()
      else if (level === 'rubin') maglevCrossing()
      else if (level === 'fermi') drumBreak()
      else if (level === 'maxwell') {
        links.push([checkpoints.at(-1)!, 'spillway', 10])
        z += 66
        y -= 5
        hub('spillway')
      } else if (level === 'pascal') craneCrossing()
      else if (level === 'ada') binaryStars()
    }
    const id = String(i)
    if (section === 'forkL' || section === 'forkR') {
      if (crossingAt(level, layout, { x, y, z })) {
        z += 48
        hub('join' + id)
        continue
      }
      const side = section === 'forkL' ? -1 : 1
      const glider = level === 'fermi' || level === 'maxwell'
      terrain.push(
        // Flat entry collider only. The halfpipe handles contact after entry.
        rect('mask' + id, x - side * (glider ? 2.5 : 1.5), z + 15, y, glider ? 10.4 : 12.4, 14),
        rect('uniform' + id, x + side * (glider ? 6 : 7), z + 24, y, glider ? 5.6 : 4.6, 32),
      )
    } else if (section === 'drop') {
      y -= 18
      links.push([checkpoints.at(-1)!, 'join' + id, -10])
    } else {
      y += build(section, layout, { x, y, z })
    }
    z += 48
    hub('join' + id)
  }
  if (['tesla', 'kepler', 'rubin', 'maxwell', 'blackwell'].includes(level)) captainCourt()
  perform(acts[level][1])
  if (level === 'ada') captainCourt()
  for (const room of syncs) if (room.captain) foes.push(...captainWave(level, room))
  const district = districts(level, layout, { x, y, z })
  z = district.z
  y = district.y
  perform(acts[level][2] ?? [])
  cityRoutes(level, terrain, rings)
  if (level === 'tesla') {
    // The fast branch flies over interleave. Both routes meet at burstEnd.
    // On the stairs guard the outside of each bend, clear of the ring line.
    function patrol(id: string, dx: number, dz: number, range: number, hopOffset?: number) {
      const deck = terrain.find((q) => q.id === id)!
      extra.enemies.push({
        kind: hopOffset === undefined ? 'collector' : 'dropout',
        x: deck.x + dx,
        y: deck.y,
        z: deck.z + dz,
        range,
        hopOffset,
      })
    }
    patrol('interleave', -3.2, -0.5, 1.45)
  }
  // Patrol the valley under the strips. Use the same positions and
  // swept shell collision as regular Dropouts, including jump clears.
  const pipe = new Overclock({ level, course: { terrain } })
  if (pipe.enabled && (pipe.style === 'slalom' || pipe.style === 'sweep' || pipe.style === 'wall')) {
    for (const d of pipe.style === 'slalom' ? [22, 44] : [32]) {
      extra.enemies.push({
        kind: 'dropout',
        x: pipe.center(d),
        y: pipe.floor(d, 0),
        z: pipe.start + d,
        range: 0.6,
      })
    }
  }
  const rails = links.map(([from, to, bend]) => {
    const start = terrain.find((s) => s.id === from)
    const end = terrain.find((s) => s.id === to)
    if (!start || !end)
      throw new Error('Unknown rail endpoint on ' + course.name + ' (' + from + ' to ' + to + ')')
    const rail = railLink(start, end, bend, terrain)
    const express = level === 'maxwell' && to === 'spillway'
    if (express) rail.speed = 26
    // Longer outbound bends have a faster drive so the transfer window stays open.
    if (level === 'rubin' && from === 'launch') rail.speed = 17.6
    if (level === 'ada' && from === 'sun') rail.speed = 18.27
    for (const fraction of express ? [0.12, 0.31, 0.5, 0.69, 0.88] : [0.23, 0.5, 0.77]) {
      const p = railAt(rail.path.at(-1)!.s * fraction, rail.path)
      rings.push({ ...p, y: p.y + 1 })
    }
    return rail
  })
  // A launch pad belongs on the last hub before its landing, or it would
  // throw 07 clean over the set pieces in between.
  const deckOf = (id: string) => terrain.find((s) => s.id === id)!
  const pulses =
    course.pulses &&
    Object.fromEntries(
      Object.entries(course.pulses).map(([id, pad]) => {
        const from = deckOf(id),
          to = deckOf((pad.gather ?? pad.spread)!)
        const last = terrain.findLast(
          (s) => (/^hub\d/.test(s.id) || s.id === 'spillway') && s.z > from.z && s.z < to.z,
        )
        return [last?.id ?? id, pad]
      }),
    )
  if (pulses) Object.assign(pulses, extraPulses)
  if (level === 'fermi') {
    // Keep an actual gap between the alternating banks. The centre
    // seam used to support 07 during every swap.
    for (const deck of terrain) {
      if (deck.mech?.kind !== 'bank') continue
      deck.x += Math.sign(deck.x - start.x) * 0.85
      if (deck.mech.phase === 0) rings.push({ x: deck.x, z: deck.z, y: deck.y + 1 })
    }
  }
  // Side routes carry their own ring trail, even with a full warp.
  const prizes: Partial<Record<Level, string[]>> = {
    hopper: cones.map((s) => s.id),
    rubin: ['needle', 'crossbar', 'spire', 'elbow'],
    pascal: ['hoist', 'landingB'],
    blackwell: ['eclipse'],
    turing: ['pass'],
    ada: ['jade'],
  }
  for (const id of prizes[level] ?? []) {
    const q = deckOf(id)
    const offsets = q.r || q.d! < 7 ? [0] : [-3, 0, 3]
    const strip = strips[level][id]
    for (const dz of offsets) {
      if (strip && Math.hypot(strip.x, strip.z - dz) < 3) continue
      rings.push({ x: q.x, z: q.z + dz, y: q.y + 1 })
    }
  }
  foes.push(...patrols(level, deckOf))
  const elevator = rect('elevator', x, z + 15, y, 18, 16)
  const arena = disc('dome', x, z + 20, y + liftHeight, deckRadius)
  const finish = arena.z + 24
  const port = rect('port', x, finish - 2, arena.y, 16, 20)
  finishRoute(level, port)
  terrain.push(elevator, arena, port)
  // Release a straight run from the arena rim only once it fits through
  // the narrowest part of this connector, including asymmetric bends.
  const exitRadius = Math.min(...port.contour!.stations.map(([dx, w]) => w / 2 - Math.abs(dx))) - 0.6
  return {
    ...course,
    district,
    stations: [...stations, ...district.stations],
    crossing,
    pulses,
    slides: extra.slides.length ? extra.slides : undefined,
    enemies: extra.enemies,
    lifts: extra.lifts,
    pads: extra.pads,
    blockers: extra.blockers,
    heat: extra.heat,
    rails,
    terrain,
    arena,
    elevator,
    checkpoints,
    rings,
    beams,
    foes,
    syncs,
    chases,
    mechs: new Map(terrain.filter((s) => s.mech).map((s) => [s.id, s])),
    exitRadius,
    finish,
  }
}
