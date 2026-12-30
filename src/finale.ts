import { disc, rect, HZ, type Point, type Surface } from './course.ts'
import type { FinaleSection } from './kernel.ts'
import type { Course, Power } from './levels.ts'
import { chute, section } from './slides.ts'

// Local distances are measured from the preceding checkpoint. Each route
// rejoins at 40, eight units before the next checkpoint's centre.
export function finale(course: Course) {
  const slides = [...(course.slides ?? [])]
  const pads = [...course.pads]
  const locks = [...course.locks]
  const enemies = [...course.enemies]
  const blockers = [...(course.blockers ?? [])]
  const heat = [...course.heat]
  const moving: ((tick: number, craneAt?: number) => Surface)[] = []
  const lifts = (tick: number, craneAt?: number) => [
    ...course.lifts(tick),
    ...moving.map((f) => f(tick, craneAt)),
  ]
  return { slides, pads, locks, enemies, blockers, heat, lifts, moving }
}

type Layout = ReturnType<typeof finale> &
  Pick<Course, 'terrain' | 'powers' | 'rings'> &
  Required<Pick<Course, 'beams' | 'railLinks' | 'foes'>>

export function build(name: FinaleSection | (string & {}), c: Layout, origin: Point) {
  const point = (x: number, z: number, y = 0) => ({ x: origin.x + x, z: origin.z + z, y: origin.y + y })
  function road(id: string, x: number, start: number, end: number, width: number, y = 0) {
    c.terrain.push(rect(id, origin.x + x, origin.z + (start + end) / 2, origin.y + y, width, end - start))
  }
  function drum(id: string, x: number, z: number, r: number, y = 0, launch = false) {
    c.terrain.push(disc(id, origin.x + x, origin.z + z, origin.y + y, r))
    if (launch) c.pads.push(id)
  }
  function item(kind: Power['kind'], x: number, z: number, y = 0) {
    c.powers.push({ kind, ...point(x, z, y + 1) })
  }
  function bot(x: number, z: number, range: number, y = 0, kind: 'dropout' | 'collector' = 'dropout') {
    c.enemies.push({ kind, ...point(x, z, y), range })
  }
  function block(x: number, z: number, range = 0, y = 0, platform?: string) {
    c.blockers.push({ ...point(x, z, y), range, platform })
  }
  function beam(x: number, z: number, width: number, phase: number, y = 0) {
    c.beams.push({ ...point(x, z, y), width, phase })
  }
  function lock(x: number, z: number, y = 0) {
    c.locks.push(point(x, z, y))
  }
  function ferry(
    id: string,
    x: number,
    z: number,
    y: number,
    width: number,
    depth: number,
    range: number,
    phase: number,
  ) {
    const deck = rect(id, origin.x + x, origin.z + z, origin.y + y, width, depth)
    deck.travel = { center: deck.x, range }
    c.moving.push((t) => ({ ...deck, x: deck.x + range * Math.sin((t / HZ) * 1.6 + phase) }))
  }
  function piston(id: string, z: number, base: number, phase: number, x = 0, width = 8) {
    const deck = rect(id, origin.x + x, origin.z + z, origin.y + base, width, 11)
    c.moving.push((t) => ({ ...deck, y: deck.y + 2.2 * (1 - Math.cos(((t - phase) * Math.PI) / 125)) }))
  }
  function pulse(id: string, x: number, z: number, y: number, phase: number) {
    const deck = rect(id, origin.x + x, origin.z + z, origin.y + y, 12, 12)
    deck.full = { w: deck.w!, d: deck.d! }
    c.moving.push((t) => {
      const u = 0.5 + 0.5 * Math.cos((t / HZ) * 2.7 + phase)
      return { ...deck, w: 3.3 + 8.7 * u, d: 10.8 + 1.2 * u }
    })
  }
  switch (name) {
    case 'stride':
      road('interleave', 0, 8, 18, 12)
      road('stride', 0, 21, 29, 5, 1)
      c.rings.push(point(0, 25, 2))
      road('write', 0, 33, 40, 10, 2)
      return 2
    case 'burst':
      road('fragmentA', -3, 11, 19, 7)
      road('fragmentB', 2, 22, 30, 7)
      road('burstEnd', 0, 32, 40, 14)
      block(-3, 16, 2)
      break
    case 'chimes':
      drum('bellA', -2, 15, 4.5, 1)
      drum('bellB', 2, 26, 4, 2)
      drum('bellC', -1, 36, 3.5, 3)
      road('bass', 10, 10, 23, 6, 1.5)
      road('bassOut', 9, 26, 39, 7, 3)
      block(10, 19, 1.5, 1.5)
      item('cache', 9, 29, 3)
      return 3
    case 'organ':
      piston('keyA', 14, 0, 60, -3)
      piston('keyB', 25, 2, 135, 3)
      road('crescendo', 0, 32, 40, 12, 5)
      return 5
    case 'spectrum':
      road('red', 0, 8, 17, 15)
      road('green', 0, 20, 29, 11, 1)
      road('blue', 0, 32, 40, 7, 2)
      block(-4, 12, 2)
      block(4, 12, 2)
      c.foes.push({ kind: 'divergence', ...point(0, 28, 1), span: 2.4 })
      item('clone', 0, 24, 1)
      lock(0, 35, 2)
      return 2
    case 'refraction':
      road('jade', -5, 22, 36, 7, 4)
      road('honey', 5, 22, 36, 10, 1)
      c.foes.push({ kind: 'divergence', ...point(-5, 34.5, 4), span: 1 })
      item('mega', 5, 30, 1)
      bot(5, 34, 3, 1, 'collector')
      return 2
    // Cut left and weave through traffic or flatten the convoy on the right.
    case 'switchyard':
      road('freight', 4.5, 8, 40, 7)
      road('express', -4.5, 8, 40, 8)
      item('cache', -4.5, 10)
      block(-6, 18)
      block(-3, 28)
      block(-5.4, 36, 1.7)
      item('mega', 4.5, 15)
      bot(4.5, 19, 1.5)
      lock(4.5, 25)
      bot(4.5, 30, 1, 0, 'collector')
      bot(4.5, 35, 1.5)
      break
    case 'deadlock':
      road('key', 0, 8, 20, 5)
      road('latch', 0, 20, 33, 3.8)
      road('release', 0, 33, 40, 7)
      item('clone', 0, 15)
      block(0, 20, 1.3)
      lock(0, 28)
      road('flyover', -7, 10, 26, 7, 1.6)
      road('offramp', -8, 29, 39, 7, 1)
      beam(-7, 22, 6, 40, 1.6)
      break
    // Spend Clone on the left landing, then hook right onto the exit coil.
    case 'capacitors':
      drum('contact', 3.8, 15.3, 5.2)
      drum('terminal', -2.2, 30.5, 5.3)
      item('clone', 3.8, 15)
      lock(-2.2, 28)
      block(-2.2, 33, 0.65)
      drum('coilH', 1.85, 35.9, 2.6, 0.2, true)
      drum('coilC', -8, 11, 3.2, 0, true)
      drum('coilD', -9, 26, 3.6, 2, true)
      item('cache', -8, 19, 6.8)
      break
    case 'arc':
      road('cathode', 0, 8, 21, 13)
      road('anode', 0, 23, 40, 12)
      item('cache', 0, 9)
      beam(0, 18, 12, 95)
      beam(0, 34, 11, 35)
      block(-3.2, 26, 1.5)
      block(3.2, 26, 1.5)
      break
    case 'transformer':
      road('transformer', 0, 10, 21, 9, 1.5)
      road('relay', 0, 26, 39, 10, 3)
      item('mega', 0, 16, 1.5)
      block(0, 19, 3, 1.5)
      bot(0, 30, 1, 3, 'collector')
      lock(0, 36, 3)
      drum('coilE', 8, 12, 3, 0, true)
      road('highWire', 8.5, 18, 37, 6, 5)
      return 3
    case 'overload':
      road('shortCircuit', -4.5, 8, 40, 8)
      item('mega', -4.5, 16)
      bot(-4.5, 20, 1.7)
      c.heat.push(point(-4.5, 25))
      bot(-4.5, 29, 1, 0, 'collector')
      bot(-4.5, 34, 1)
      drum('coilF', 5, 11, 3, 0, true)
      drum('coilG', 7, 26, 3.3, 1, true)
      item('cache', 6, 19, 6.8)
      break
    case 'discharge':
      drum('socket', 0, 16, 5.2, -1.5)
      road('earth', 0, 25, 39, 11, -3)
      item('mega', 0, 16, -1.5)
      c.heat.push(point(0, 29, -3))
      bot(0, 34, 1.6, -3)
      return -3
    // Hug the inside of the S, or swing wide onto the express rail.
    case 'channel':
      road('northBus', 3, 8, 23, 9)
      road('southBus', -1, 23, 40, 9)
      item('mega', 3, 15)
      block(4.4, 20, 2)
      lock(-1, 27)
      bot(-2, 33, 1.8, 0, 'collector')
      road('feed', -6, 8, 13, 6)
      road('return', 6.6, 35, 40, 5)
      c.railLinks.push(['feed', 'return', -5])
      break
    case 'bandwidth':
      road('ram', 0, 8, 40, 16)
      item('cache', 0, 9)
      beam(-2.5, 18, 11, 245)
      block(5, 23, 2)
      beam(2.5, 34, 11, 70)
      block(-5, 29, 2)
      break
    // A chain of coils flanks the two rising sockets. Both routes
    // emerge at the same height for a crossing on the upper terrace.
    case 'gravity':
      drum('gravityA', 0, 15, 5, 1.65)
      drum('gravityB', 0, 31, 5.6, 3.55)
      item('mega', 0, 13, 1.65)
      bot(0, 18, 2, 1.65, 'collector')
      lock(0, 32, 3.55)
      drum('orbitA', -8, 11, 3.2, 0, true)
      drum('orbitB', -10, 25, 3.8, 3, true)
      item('cache', -8, 20, 6)
      ferry('shuttle', 11.5, 23, 2, 5.5, 21, 2.4, 1)
      return 3.55
    case 'crossfire':
      road('violet', 3.3, 9, 23, 8, 1.4)
      drum('singularity', -1.6, 31, 5.9, 3)
      item('mega', 3, 16, 1.4)
      bot(3, 20, 1.6, 1.4)
      bot(-1, 30, 2, 3, 'collector')
      block(-1.5, 34, 3, 3)
      drum('orbitC', -6, 12, 3, 0, true)
      road('eclipse', -10.6, 18, 37, 6, 4.5)
      item('cache', -10, 25, 4.5)
      return 3
    case 'iceBreak':
      road('iceRun', 0, 8, 21, 13)
      road('iceLip', 0, 23, 30, 9)
      road('iceShelf', 0, 35, 40, 12)
      item('cache', 0, 9)
      beam(0, 18, 12, 90)
      block(-2.2, 26, 1.2)
      block(2.2, 26, 1.2)
      break
    case 'crystals':
      road('westIce', -4, 8, 20, 10)
      road('westCurl', -2, 20, 30, 6)
      road('westHook', -5, 30, 40, 6.5)
      item('mega', -4.5, 15)
      block(-4.5, 16.9, 0.75)
      lock(-2, 23)
      bot(-1.6, 27, 0.8)
      bot(-5.3, 32, 0.8)
      lock(-5, 37)
      road('blueRun', 6, 8, 40, 8)
      item('cache', 6, 10)
      block(4, 17)
      block(7, 25)
      block(4, 34)
      break
    case 'frost':
      road('frozenLake', 0, 8, 40, 16)
      item('cache', 0, 9)
      beam(2, 18, 12, 162)
      beam(-2, 34, 12, 41)
      block(-5.8, 16, 1.4)
      block(5.8, 30, 1.4)
      break
    case 'avalanche':
      drum('floe', 4.5, 15, 5.3, -1.2)
      road('iceField', 5, 26, 39, 9, -2.5)
      item('mega', 4.5, 16, -1.2)
      bot(4.5, 29, 2, -2.5)
      block(5, 34, 3, -2.5)
      road('toboggan', -6, 8, 15, 7)
      road('skiJump', -6, 32, 40, 7, -2.5)
      c.railLinks.push(['toboggan', 'skiJump', -4])
      return -2.5
    // Spend Clone on the needle. Cross right past two sweepers, then
    // double back left for Cache before the last one.
    case 'skyline':
      road('needle', -3, 10, 18, 4.5, 2)
      road('crossbar', 0, 18, 24, 10, 2)
      road('spire', 3.65, 24, 30, 5.1, 2)
      road('elbow', 0, 30, 35, 10, 2)
      road('throat', -1.7, 35, 40, 4.4, 2)
      // Collect before takeoff so the player can still choose either bypass.
      item('clone', -0.5, 3.5)
      lock(-3, 16.3, 2)
      block(-3, 21.6, 0.95, 2)
      block(2.8, 25.8, 0.55, 2)
      block(2.5, 34, 0.65, 2)
      item('cache', -1.7, 37, 2)
      for (const side of [-1, 1]) {
        road('railIn' + side, side * 7.6, 8, 14, 4.6)
        road('railOut' + side, side * 7.6, 34, 40, 4.6, 2)
        c.railLinks.push(['railIn' + side, 'railOut' + side, side * 3.2])
      }
      return 2
    case 'helix':
      road('runout', 0, 8, 40, 15)
      item('cache', 0, 9)
      block(-4.4, 14, 2)
      block(4.4, 20, 2)
      beam(0, 34, 14, 100)
      break
    // Opposing freight pallets swing close together and then separate.
    case 'yard':
      road('loading', -4.5, 8, 21, 6.5)
      road('unloading', -5, 25, 40, 9)
      item('mega', -4.5, 15)
      bot(-4.5, 19, 1.5)
      bot(-5, 29, 1, 0, 'collector')
      c.heat.push(point(-5, 34))
      ferry('crateA', 6, 16, 1, 7, 10, 2.5, 0)
      ferry('crateB', 6, 32, 1, 7, 10, 2.5, Math.PI)
      item('cache', 6, 11, 1)
      break
    case 'furnace':
      road('intake', 3.3, 8, 22, 6.5)
      road('kiln', -1.6, 24, 40, 11)
      item('mega', 3, 16)
      c.heat.push(point(3.3, 20), point(-1.6, 32))
      lock(-1.5, 28)
      bot(-2, 36, 1)
      drum('launcher', -6.5, 12, 3, 0, true)
      item('mega', -6.5, 20, 6.2)
      break
    case 'firewall':
      road('firewall', 0, 8, 40, 16)
      item('cache', 0, 9)
      beam(-2, 18, 12, 165)
      beam(2, 34, 12, 60)
      block(5.5, 18, 1.7)
      block(-5.5, 34, 1.7)
      break
    // Run across the first pallet before it retreats, then jump from
    // its right lip. The upper catwalk gives a narrow alternative.
    case 'transfer':
      ferry('palletA', 0.5, 15, 0, 6.5, 14, 2.8, 4.52)
      ferry('palletB', 7, 33.5, 1.4, 8.5, 13, 2.7, 5.35)
      block(1.45, 20, 1.1, 0, 'palletA')
      item('cache', 5, 31, 1.4)
      road('gantry', -8.7, 10, 20, 5, 1.4)
      road('catwalk', -10, 20, 31, 4, 1.4)
      road('escape', -7.6, 31, 40, 6, 1.4)
      item('cache', -8, 14, 1.4)
      block(-9.1, 23, 0, 1.4)
      block(-9.5, 33, 0, 1.4)
      return 1.4
    case 'crusher':
      road('foundry', 4.5, 8, 40, 10)
      item('mega', 4.5, 16)
      bot(4.5, 20, 1)
      lock(4.5, 25)
      bot(4.5, 30, 1, 0, 'collector')
      bot(4.5, 35, 1)
      road('smelter', -5.3, 8, 40, 8)
      item('cache', -5.3, 9)
      block(-7, 17, 1)
      block(-4, 25, 1)
      beam(-5.3, 34, 7, 30)
      break
    // Catch Tensor on the upstroke to shatter the barrier on landing.
    case 'liftOff':
      piston('jackA', 15, 1.3, 210, 5, 6.5)
      road('anvil', 0, 23, 38, 8, 7)
      lock(0, 26, 7)
      item('mega', 5, 16, 3.2)
      drum('winch', -8, 12, 3, 0, true)
      drum('winch2', -8, 23.5, 3.5, 5, true)
      item('cache', -8, 16, 6.8)
      road('landingA', -7.5, 35, 40, 6, 9)
      return 9
    case 'girders':
      road('truss', 0, 8, 40, 4.2)
      item('clone', 0, 16)
      block(0, 20, 1.1)
      lock(0, 32)
      road('beam', 6, 10, 38, 7, 1.8)
      item('cache', 6, 14, 1.8)
      block(7, 22, 1, 1.8)
      block(5, 32, 1, 1.8)
      break
    case 'penthouse':
      piston('jackC', 15, 1.35, 230)
      piston('jackD', 31, 5.5, 140)
      item('mega', 0, 16, 2.7)
      drum('hoist', 8, 12, 3, 0, true)
      drum('hoist2', 9, 23.5, 3.5, 5, true)
      item('cache', 8, 16, 6.8)
      road('landingB', 7.5, 35, 40, 6, 9.5)
      return 9.5
    case 'blink':
      road('glitch', 0, 8, 17, 12)
      pulse('blink', 0, 26, 0, -1)
      road('reset', 0, 36, 40, 12)
      item('cache', 0, 9)
      block(-3.1, 15, 1.8)
      block(3.1, 15, 1.8)
      break
    case 'flip':
      pulse('flip', 4.5, 15, 0, 0)
      pulse('flop', 4.5, 31, 0, Math.PI)
      item('mega', 4.5, 16)
      block(4.5, 32, 2.5)
      road('switch', -6, 8, 40, 6)
      block(-7, 17)
      block(-5, 27)
      block(-7, 36)
      break
    case 'toggle':
      drum('switchA', 0, 15, 4.9, 1.6)
      pulse('switchB', 0, 31, 3, 1)
      item('mega', 0, 16, 1.6)
      lock(0, 31, 3)
      drum('jumpA', 8, 12, 3, 0, true)
      drum('jumpB', 10.5, 25, 3.6, 3, true)
      item('cache', 8, 19, 6.8)
      return 3
    case 'mirror':
      road('positive', 3, 8, 23, 9)
      road('negative', -3, 23, 40, 9)
      item('mega', 3, 16)
      bot(3, 20, 2)
      bot(-3, 28, 2)
      bot(-3, 35, 2)
      break
    case 'sweep':
      road('sweep', 0, 8, 40, 16)
      item('cache', 0, 9)
      beam(2, 18, 12, 105)
      beam(-2, 34, 12, 290)
      block(5.8, 31, 2)
      block(-5.8, 17, 2)
      break
    case 'shift':
      pulse('leftPulse', -4.5, 15, 0, 1.5)
      road('leftOutput', -4.5, 24, 40, 10)
      item('mega', -4.5, 16)
      lock(-4.5, 29)
      bot(-4.5, 35, 2, 0, 'collector')
      road('rightInput', 6, 8, 18, 8)
      pulse('rightPulse', 7.5, 31, 1, 4.5)
      item('cache', 6, 12)
      break
    case 'cascade': {
      drum('bit', 0, 16, 5.4, -1.5)
      pulse('byte', 0, 32, -3, 1)
      item('mega', 0, 16, -1.5)
      block(0, 32, 0.5, -3)
      // The outside line stays grounded. Carry a wide turn through
      // the bend then cut inside the second blocker on the runout.
      const bend = chute('switchback', 8, 9.6, origin.z + 8, origin.z + 40, origin.y, 6.4, 3)
      bend.drop = 3
      c.slides.push(bend)
      // The next deck ends short of the slide's outer edge.
      road('runoff', 10.4, 40, 50, 4.8, -3)
      for (const [offset, side] of [
        [17, -1.45],
        [29, 1.35],
      ]) {
        const { x, y, z } = section(bend, origin.z + offset)
        c.blockers.push({ x: x + side, y, z, range: 0 })
      }
      return -3
    }
    case 'surge':
      road('surge', 0, 8, 40, 14)
      item('cache', 0, 9)
      beam(0, 18, 14, 160)
      beam(0, 34, 14, 140)
      block(-4, 27, 2)
      block(4, 27, 2)
      break
    case 'race':
      road('race', 0, 8, 40, 5)
      item('clone', -7, 10)
      block(0, 21, 1)
      lock(0, 30)
      pulse('photoFinish', -9, 24, 0, 0)
      drum('overtake', -7, 11, 3, 0, true)
      road('pass', -7, 33, 40, 7)
      break
  }
  return 0
}
