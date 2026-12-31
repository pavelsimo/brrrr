import { disc, rect, type Point, type Surface } from './course.ts'
import { shape } from './contours.ts'
import type { Level } from './levels.ts'

// Place choices before the rail clearance pass. All distances are metres in
// the assembled course (including the tunnel). Neither the renderer nor the
// pilot gets a separate, rectangular approximation of these footprints.
export function cityRoutes(level: Level, terrain: Surface[], rings: Point[]) {
  const deck = (id: string) => {
    const surface = terrain.find((s) => s.id === id)
    if (!surface) throw new Error('Missing ' + level + ' landing ' + id)
    return surface
  }
  const line = (id: string, ...stations: [number, number][]) => shape(deck(id), stations)
  const facet = (id: string, ...stations: [number, number][]) => shape(deck(id), stations, true)
  function cut(id: string, side: number, neck = 0.6) {
    const w = deck(id).w!
    shape(
      deck(id),
      [
        [side, w * neck],
        [0, w],
        [-side, w * neck],
      ],
      true,
    )
  }
  function prize(s: Surface) {
    terrain.push(s)
    rings.push({ x: s.x, y: s.y + 1, z: s.z })
  }
  switch (level) {
    case 'tesla':
      line('runway', [0, 10], [0, 12], [0, 10], [0, 7])
      line('address', [0, 10], [0, 10], [0.8, 11.6], [1.2, 12.4], [0, 10])
      // Gather entering the neck. Two contact fingers separate from the
      // main bus and follow the outside of the turbine to the right.
      line('buffer', [0, 10], [0, 15], [0, 14.8], [0, 10.6], [0, 5])
      line('byte', [0, 5], [-0.35, 5], [-0.91, 5], [-0.35, 5], [0, 5])
      line('runout', [0, 5], [0.5, 9], [1.35, 12.4], [2.25, 13.8], [1, 14], [0, 14])
      prize(rect('fingerIn', 9.6, 134, 5.25, 4, 8))
      prize(rect('fingerOut', 10.4, 145, 5.75, 4.4, 9))
      line('fingerIn', [-0.7, 2.4], [0, 4], [0.9, 3.2])
      line('fingerOut', [0.8, 2.8], [0, 4.4], [-1.5, 3.9])
      line('stride', [0, 4.9], [0.95, 4], [0, 4.9])
      line('fragmentA', [0.7, 5.4], [0, 7], [-0.4, 5])
      line('fragmentB', [-0.7, 5], [0, 7], [0.4, 5.4])
      line('burstEnd', [0, 9], [0, 14], [0, 14])
      break
    case 'hopper': {
      // All seven sleepers meet on the same centreline at the joints.
      const joins = [0.95, 2.7, 5.1, 7.4, 8, 6.25, 3.75, 1.3]
      for (let i = 0; i < 7; i++) {
        const s = deck('eastBend' + i)
        line(
          s.id,
          [joins[i] - s.x, i ? 8.8 : 4.8],
          [0, i === 0 ? 5.8 : 6.4],
          [joins[i + 1] - s.x, i === 6 ? 6.2 : 8.8],
        )
      }
      line('link', [0, 3.1], [-0.3, 3.7], [0, 3.1], [-0.3, 3.7], [0, 3.1])
      line('link2', [0, 3.1], [0.3, 3.7], [0, 3.1])
      line('west2', [1.2, 7], [0, 10], [1.4, 7])
      line('freight', [0, 7], [1.2, 8.7], [2.5, 10], [1, 8.4], [0, 7])
      line('express', [0, 8], [-1.3, 10.6], [-2, 12], [-1.3, 10.6], [0, 8])
      line('flyover', [0, 7], [0, 7], [-1, 8.6], [-1.5, 7.3])
      line('offramp', [-0.5, 7.2], [0, 7], [1, 6.3])
      break
    }
    case 'volta':
      // The tight inductor stack and the high outer winding share sync.
      for (const [i, x, z, y, r] of [
        [1, 9, 227, 6.8, 4],
        [2, 12.6, 238, 8.4, 4.5],
        [3, 8.5, 248.5, 9.7, 3.6],
      ])
        prize(disc('winding' + i, x, z, y, r))
      line('runway', [0, 8.5], [0, 11], [0, 8])
      line('fuse', [0, 6], [0, 10], [0, 6.4])
      line('west', [0, 8], [-1, 10], [-1.5, 11])
      line('west2', [1, 10], [-0.8, 11.6], [1.8, 11])
      line('highWire', [0, 6], [1, 8], [2.6, 11.2], [1, 8], [0, 6])
      line('relay', [-0.25, 10.5], [-1.4, 12.8], [0, 10])
      line('earth', [0, 11], [-1, 11], [-2, 9], [0, 7])
      break
    case 'ampere':
      // The unbroken cool route curls tightly around the die. The other
      // side alternates between split ladles above the casting trough.
      line('cacheIn', [1, 4.6], [0, 6.8], [-0.8, 5.5])
      line('cacheBend', [-0.3, 5.5], [-2.2, 6.6], [-1.4, 6.9], [1.3, 6])
      line('cacheTurn', [-1.7, 6], [0, 8.8], [1.7, 5.5])
      line('cacheOut', [-1.3, 5.5], [0.2, 7], [1.7, 4.2])
      facet('bridge', [1, 5], [0, 6], [-1.2, 4.4])
      facet('bridge2', [1.1, 4.2], [0, 6], [-0.6, 5])
      facet('east2', [-1.3, 6.2], [0, 9], [-1, 5.2])
      facet('east3', [0, 10], [-1, 8], [-2, 6])
      line('northBus', [0.7, 7], [1.4, 8], [-0.5, 8])
      line('southBus', [1.5, 8], [-1.5, 8.6], [0, 7])
      line('ram', [0, 14], [1.8, 12.4], [0, 16], [-1.6, 14], [0, 14])
      break
    case 'kepler':
      line('runway', [0, 11], [0, 12], [0, 9])
      line('spillLip', [-0.2, 3.5], [-0.75, 4.6], [-0.75, 4.6], [0.6, 3.4])
      line('spillShoe', [0.2, 3.6], [0, 4], [0.6, 2.8])
      line('bank2', [0, 8], [0.5, 9], [0, 8])
      line('bank1', [0, 8], [0, 9], [0, 8])
      line('bank3', [0.75, 8], [1.25, 9], [0.75, 8])
      line('iceRun', [0, 12], [0, 13], [0, 6])
      line('iceLip', [0, 6], [0, 9], [0, 5.5])
      line('iceShelf', [0, 6], [0, 11.8], [0, 12])
      line('westIce', [0, 10], [-1.5, 13], [0, 10])
      line('westCurl', [0, 6], [0.36, 6.72], [0, 6])
      line('westHook', [0, 6.5], [-0.8, 8.1], [0, 6.5])
      line('blueRun', [0, 8], [0.8, 9.6], [2.65, 13.3], [1.4, 10.8], [0, 8])
      line('iceField', [0, 7.6], [1.8, 8.5], [0, 5.8])
      for (const id of ['toboggan', 'skiJump']) cut(id, 0, 0.8)
      break
    case 'rubin':
      // Step off the descending rail onto three staggered light boxes.
      // The last roof feeds the lower deck from the outside of the turn.
      prize(rect('signA', 11, 101, 15.2, 6, 8))
      rings.push({ x: 13, z: 113, y: 11.4 })
      prize(rect('signC', 9, 124, 5.4, 4.8, 7.8))
      line('signA', [-1.3, 4], [0, 6], [1, 4])
      line('signC', [1, 4], [0, 4.8], [-1.8, 3.6])
      line('roof', [0, 9], [0, 15], [0, 14])
      line('west', [1, 7], [0, 10], [-1, 6])
      line('east', [-1, 7], [0, 10], [1, 6])
      line('ridge', [0, 14], [0, 16], [0, 10])
      line('valley', [0, 9], [-1.2, 12], [0, 13])
      line('runout', [0, 15], [1.7, 14], [3, 12], [1.8, 12], [-1, 14], [0, 15])
      break
    case 'fermi':
      // Foot pedals provide a cadence between the moving manuals. Neither
      // replaces the key hit required for the three-note rescue.
      prize(disc('pedalLow', 8.4, 39, 2.25, 3.4))
      prize(disc('pedalHigh', -8.4, 123, 10.25, 3.4))
      for (const id of ['treble', 'chord', 'octave']) line(id, [0, 8.2], [0, 13], [0, 14], [0, 13], [0, 8.2])
      line('bass', [-0.9, 5.5], [0.8, 5.2], [0.4, 4])
      line('bassOut', [1.4, 4.2], [0, 7], [-1.6, 4])
      line('crescendo', [0, 7], [0, 12], [0, 10])
      break
    case 'maxwell':
      // A diverging pair of pressure lines. Outside the ferry travel, two
      // small valve caps are a high-risk alternative to waiting on a block.
      prize(disc('bleedA', -13.35, 34, 2, 2.6))
      prize(disc('bleedB', -10.4, 45, 2.65, 2.85))
      line('bank', [-0.7, 11], [0, 15], [1.4, 10])
      line('sync', [-0.7, 5], [0, 6.5], [0, 6.5])
      line('merge', [0, 6.5], [0, 6.5], [-0.6, 5])
      line('loading', [0, 6.5], [-1.5, 5.2], [-1, 4.6])
      line('unloading', [0, 5], [-2, 7], [0, 9])
      line('gantry', [0, 5], [-0.5, 6], [-0.65, 5])
      line('catwalk', [0, 3.8], [-1.7, 3.6], [0.4, 3.6])
      line('escape', [-1.6, 3.6], [0, 6], [1, 5])
      line('smelter', [0, 7], [-2.5, 6.4], [-3.8, 6], [-1, 7], [0, 8])
      line('foundry', [0, 10], [1.5, 9.5], [2.4, 9.6], [1.5, 9.5], [0, 10])
      break
    case 'pascal':
      for (const [i, side] of [
        [2, -1],
        [5, 1],
        [8, -1],
      ]) {
        const s = deck('ledge' + i)
        facet(s.id, [0, 12], [0, 15], [0, 15], [side * 2, 10])
      }
      facet('truss', [0, 4.2], [-0.7, 5.6], [-2, 8.2], [-0.7, 5.6], [0, 4.2])
      facet('beam', [0, 7], [1.4, 9.8], [1.4, 9.8], [0, 7])
      cut('dockL', -1, 0.78)
      cut('dockR', 1, 0.78)
      break
    case 'turing':
      facet('runway', [0, 8], [0, 12], [0, 12], [0, 7.6])
      for (let i = 1; i <= 4; i++) facet('bank' + i, [0, 13], [0, 13], [0, 13], [0, 13], [0, 8])
      for (const i of [1, 4]) {
        const sign = i === 1 ? 1 : -1
        facet('cut' + i, [0, 3.2], [sign * 1.25, 5.7], [sign * 1.25, 5.7], [0, 3.2])
      }
      cut('glitch', 1)
      cut('reset', 0)
      cut('rightInput', -1)
      cut('leftOutput', 1)
      facet('race', [0, 5], [2, 9], [2, 9], [0, 5])
      break
    case 'blackwell':
      // Broad dishes hang outside the translating docking fins.
      for (const [i, x, z, y, r] of [
        [1, 14, 94, 15.5, 4],
        [2, 15, 105, 16.75, 4.9],
        [3, 14, 116, 18, 4],
      ])
        prize(disc('dish' + i, x, z, y, r))
      for (const id of ['west', 'west3', 'violet']) cut(id, 0, 0.72)
      line('eclipse', [0, 6], [-1, 8], [-1.6, 9.2], [0, 6])
      break
    case 'ada':
      // Cut facets retain a full-width waist at the actual prism targets.
      // The two banks mirror one another with reversed elevation.
      for (const id of ['west', 'east', 'sky', 'dawn', 'moon', 'sun', 'focus', 'flare']) {
        const s = deck(id),
          a = Math.sign(s.x)
        facet(id, [0, 6.6], [a * 0.7, 9], [0, 11], [-a * 0.55, 9], [0, 6.6])
      }
      for (const id of ['rose', 'violet', 'facet', 'lens', 'red', 'green', 'blue', 'jade', 'honey'])
        cut(id, 0, 0.67)
      for (const id of ['runway', 'prism', 'merge']) {
        const w = deck(id).w!
        facet(id, [0, w * 0.57], [0, w], [0, w], [0, w * 0.57])
      }
      prize(rect('reflex', -2, 62, 4.5, 6, 8))
      prize(rect('echo', 2, 148, 10.5, 6, 8))
      cut('reflex', 1.25)
      cut('echo', -1.25)
      break
  }
}

// The socket rack is shared. Its connector fans out from the arena and
// retains a twelve-metre straight across every chequered line.
export function finishRoute(level: Level, s: Surface) {
  switch (level) {
    case 'tesla':
      shape(s, [
        [0, 14],
        [0, 10],
        [0, 14],
        [0, 16],
        [0, 16],
      ])
      break
    case 'hopper':
      shape(s, [
        [0, 12],
        [0, 16],
        [0, 18],
        [0, 16],
        [0, 16],
      ])
      break
    case 'volta':
      shape(s, [
        [0, 14],
        [0, 17],
        [0, 14],
        [0, 16],
        [0, 16],
      ])
      break
    case 'ampere':
      shape(
        s,
        [
          [0, 14],
          [0, 12],
          [0, 12],
          [0, 16],
          [0, 16],
        ],
        true,
      )
      break
    case 'kepler':
      shape(s, [
        [0, 12],
        [0, 10],
        [0, 12],
        [0, 16],
        [0, 17],
      ])
      break
    case 'rubin':
      shape(s, [
        [0, 15],
        [-1.2, 14],
        [0.5, 15],
        [0, 16],
        [0, 16],
      ])
      break
    case 'fermi':
      shape(
        s,
        [
          [0, 12],
          [0, 16],
          [0, 16],
          [0, 15],
          [0, 16],
        ],
        true,
      )
      break
    case 'maxwell':
      shape(s, [
        [0, 12],
        [0, 16],
        [0, 15],
        [0, 16],
        [0, 18],
      ])
      break
    case 'pascal':
      shape(
        s,
        [
          [0, 15],
          [0, 15],
          [0, 12],
          [0, 16],
          [0, 16],
        ],
        true,
      )
      break
    case 'turing':
      shape(
        s,
        [
          [0, 12],
          [1.3, 14],
          [-1, 13],
          [0, 16],
          [0, 16],
        ],
        true,
      )
      break
    case 'blackwell':
      shape(s, [
        [0, 11],
        [0, 13],
        [0, 17],
        [0, 16],
        [0, 16],
      ])
      break
    case 'ada':
      shape(
        s,
        [
          [0, 13],
          [0, 17],
          [0, 11],
          [0, 16],
          [0, 16],
        ],
        true,
      )
      break
  }
}
