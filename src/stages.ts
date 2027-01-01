import { boardHeight, on } from './course.ts'
import { strips } from './track.ts'
import { routeEdge } from './route-clearance.ts'
import { fittings, discFittings } from './district-features.ts'
import { manual, hydraulic, foldingDeck } from './moving-hardware.ts'
import { iceShelf } from './glacier.ts'
import { liftGauges } from './lift-gauges.ts'
import { carrier, transfers } from './carriers.ts'
import { foundry, port } from './industrial.ts'
import { copperDistrict } from './copper.ts'
import { binaryStars } from './orbit-view.ts'
import { craneArt } from './crane-view.ts'
import { gantryLights } from './lighting.ts'
import { docks } from './grid.ts'
import { checkpointSlab } from './arena.ts'
import { Scenery, type DistrictKit } from './batch.ts'
import { BreakawayDeck } from './breakaway-deck.ts'
import { deckFace, housing, inlay, lidInset } from './deck.ts'
import { floorIntakes, grateHeight, intakeAt, shaftLights } from './turbines.ts'
import { accelerators, maglev, railArt } from './rail-view.ts'
import { ribbon, skyway } from './skyways.ts'
import * as T from 'three'
import { barrierArt, guide, slab } from './board.ts'
import type { Level } from './levels.ts'
import type { Game } from './sim.ts'
import {
  add,
  box,
  black,
  steel,
  copper,
  metal,
  localLights,
  bright,
  amber,
  batch,
  drum,
  hoop,
  tau,
} from './geometry.ts'

// Fixed circular landings sit on a flared radiator. Carry the punch pattern
// through from the shafts, leaving the bright playable rim above the vents.
const radiator = metal(0x38536b, 0.64, 0.34)
radiator.onBeforeCompile = (shader, renderer) => {
  localLights(shader, renderer)
  shaftLights(shader)
  const vars = 'varying vec4 fin; varying vec3 lightColor;\n'
  shader.vertexShader =
    vars +
    'attribute vec4 plate; attribute vec3 ink;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nfin=plate; lightColor=ink;',
    )
  shader.fragmentShader =
    vars +
    shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
    float h=fin.y;
    float arc=fin.x;
    float aa=clamp(.53*max(fwidth(h),fwidth(arc)*fin.z*6.28),.002,.14);
    float band=1.-smoothstep(.31,.37,abs(h-.80));
    float seams=abs(fract(arc*12.)-.5);
    float cut=smoothstep(.372,.41,seams);
    if(h<1.38){
      // A warm internal baffle behind a stamped, staggered metal grille.
      vec2 uv=vec2(arc*fin.w,(h-.8)*5.+.5);
      uv.x+=.5*mod(floor(uv.y),2.);
      float hole=length(fract(uv)-.5);
      float open=1.-smoothstep(.265-aa*4.,.344+aa*4.,hole);
      open=mix(open,.3,smoothstep(.032,.086,aa));
      float rib=1.-smoothstep(.04,.06,seams);
      float vent=band*(1.-cut);
      float led=1.-smoothstep(.035,.045+aa,abs(h-.436));
      float bolt=1.-smoothstep(.041,.062+aa,length(vec2((seams-.5)*1.3,h-.78)));
      diffuseColor.rgb=mix(vec3(.16,.27,.39),vec3(.025,.056,.104),vent);
      diffuseColor.rgb*=1.-.86*max(bolt,open*vent);
      diffuseColor.rgb+=vec3(.41,.14,.037)*smoothstep(.965,1.3,h);
      totalEmissiveRadiance+=lightColor*(.39*led+.17*vent*open);
      totalEmissiveRadiance+=vec3(.078,.032,.013)*vent*open;
      totalEmissiveRadiance+=vec3(.09,.112,.14)*rib*band*.25;
    }else{
      float sleeve=1.-smoothstep(.88,.9,abs(h-2.52));
      float turn=fract((h-1.6)*2.65);
      float ring=smoothstep(.57,.61,turn);
      float groove=smoothstep(.85,.89,turn);
      float pipe=1.-smoothstep(.063,.099,seams);
      diffuseColor.rgb*=.71-.59*pipe;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.174,.035),sleeve*ring);
      diffuseColor.rgb*=1.-.73*sleeve*groove;
      totalEmissiveRadiance+=lightColor*sleeve*(.03+.42*(1.-ring))*(1.-cut);
      totalEmissiveRadiance+=vec3(.012,.036,.083)*pipe;
    }
  `,
    )
}
function pedestal(g: T.Group, level: Level, x: number, y: number, z: number, r: number, color: T.Color) {
  const base = grateHeight(level, x, z)
  const height = y - (base ?? y - 26)
  // Turn a single profile including the undercut behind the top plate.
  const profile = [
    [1.32, height],
    [1.32, 3.8],
    [1.64, 3.62],
    [1.64, 3.46],
    [1.52, 3.36],
    [1.52, 1.7],
    [1.8, 1.55],
    [1.8, 1.37],
    [1.55, 1.3],
    [r - 0.38, 1.3],
    [r - 0.12, 1.12],
    [r - 0.12, 0.51],
    [r - 0.05, 0.42],
    [r - 0.05, 0.24],
  ]
  const sides = 40
  const geo = new T.LatheGeometry(
    profile.map(([radius, h]) => new T.Vector2(radius, -h)),
    sides,
  )
  const pos = geo.attributes.position
  const plate = new T.BufferAttribute(new Float32Array(pos.count * 4), 4)
  const ink = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
  for (let i = 0; i < pos.count; i++) {
    plate.setXYZW(i, Math.floor(i / profile.length) / sides, -pos.getY(i), r, Math.round(r * 2.7) * 12)
    ink.setXYZ(i, color.r, color.g, color.b)
  }
  geo.setAttribute('plate', plate)
  geo.setAttribute('ink', ink)
  add(g, new T.Mesh(geo, radiator), x, y, -z)
  if (base !== undefined) {
    drum(g, black, 2.1, 0.55, 0, 24).position.set(x, base + 0.14, -z)
    drum(g, copper, 1.87, 0.15, 0, 24).position.set(x, base + 0.48, -z)
    drum(g, steel, 1.66, 0.35, 0, 24).position.set(x, base + 0.68, -z)
  }
}

export function stage(game: Game, copperWorks?: DistrictKit, carriers?: DistrictKit) {
  const { level, course, paths: flights } = game
  const root = new T.Group(),
    g = add(root, new Scenery())
  const volta = level === 'volta',
    ampere = level === 'ampere'
  const extra = level === 'kepler' || level === 'turing' || level === 'maxwell' || level === 'pascal'
  const bottom = boardHeight(course.terrain)
  const neon = bright(course.color, 1.3),
    low = bright(course.color, 0.19)
  low.color.lerp(new T.Color(0x415678), 0.26)
  const accent = bright(volta ? 0xffbe50 : ampere ? 0xff7f36 : 0xff508d, 0.32)
  const gold = bright(amber, 1.45)
  const rim = level === 'tesla' ? bright(0x64ffe1, 1.05) : level === 'maxwell' ? bright(0x4abaff, 1.08) : neon
  const paint = metal(volta ? 0x106758 : ampere ? 0x17507d : 0x492472, 0.35, 0.42)
  const lit = bright(course.color, 0.65)

  // Build each well into the trench. The fixed guard shares the static
  // metal batches so the moving parts never need a cutout shader.
  for (const [z, y, r, x] of floorIntakes(level)) {
    const h = y - 0.61 * r + 16
    housing(g, 2.4 * r, h, 2.4 * r, x, h / 2 - 16, -z)
    box(g, steel, 2.5 * r, 0.27, 2.5 * r, x, y - r * 0.63, -z)
    for (let i = 0; i < 6; i++) {
      const radius = r * (0.26 + 0.14 * i)
      const ring = new T.RingGeometry(radius - 0.07, radius + 0.07, 32 + i * 4)
      add(g, new T.Mesh(ring, steel), x, y + 0.032 * r, -z).rotation.x = -Math.PI / 2
      box(g, black, r * 2.15, 0.18, 0.21, x, y + 0.035 * r, -z).rotation.y = (i * tau) / 12
    }
  }
  const [pursuit] = course.chases
  const breakawayDeck = pursuit && new BreakawayDeck(root, pursuit, neon)
  for (const surface of course.terrain) {
    if (breakawayDeck?.replace(surface)) continue
    const s = checkpointSlab(surface, course)
    if (level === 'kepler' && s.id !== 'dome' && iceShelf(g, s, gold)) continue
    if (s.id === 'dome' || s.id === 'elevator' || s.id.startsWith('mask') || s.mech) continue
    const { x, y, z } = s
    if (s.id === 'ampLaunch' || s.id === 'ampCatch') {
      // Both coils carry the same target. Inset the first into the approach
      // and leave the copper windings exposed on the free-standing one.
      if (s.w) slab(g, s, gold)
      else {
        deckFace(g, gold, 2 * s.r, 2 * s.r, x, y, -z, s.id, true)
        pedestal(g, level, x, y, z, s.r, gold.color)
        for (let i = 0; i < 4; i++) {
          const h = y - 1.4 - i * 0.6
          const radius = s.r - 0.5 - i * 0.34
          drum(g, copper, radius, 0.42, 0, 40).position.set(x, h, -z)
          drum(g, gold, radius - 0.28, 0.21, 0, 40).position.set(x, h - 0.31, -z)
        }
      }
      const radius = (s.r || s.d! / 2) - 0.48
      inlay(g, x, y, z, 0, gold.color, 'spring', radius * 1.46, radius * 1.46)
      hoop(g, copper, radius, 0.14).position.set(x, y, -z)
      hoop(g, gold, radius, 0.065).position.set(x, y + 0.13, -z)
      for (let i = 0; i < 16; i++) {
        const a = (i * tau) / 16
        const r = radius - 0.32
        box(
          g,
          gold,
          i % 4 ? 0.14 : 0.6,
          0.06,
          0.24,
          x + Math.sin(a) * r,
          y + 0.04,
          -z + Math.cos(a) * r,
        ).rotation.y = a
      }
      continue
    }
    if (s.w) {
      if (level === 'fermi' && s.id.startsWith('cadence')) {
        manual(g, s, false)
        continue
      }
      const supported = slab(g, s, s.id === 'port' ? gold : rim, level)
      if (level === 'ampere' && s.id === 'sector0Gallery') {
        inlay(g, x, y, z + s.d! / 2 - 2, 0, gold.color)
      } else if (level === 'blackwell' && (s.id === 'sector1Gallery' || s.id === 'sector1Shutter')) {
        inlay(g, x + 1, y, z + s.d! / 2 - 2, 0, gold.color)
      } else if (level === 'blackwell' && s.id === 'sling') {
        for (const offset of [-1, 1]) {
          box(g, gold, 0.11, 0.08, 4.2, x - 5.6 + offset * 1.55, y + 0.04, -z)
          inlay(g, x - 5.6, y, z + offset * 1.3, 0, gold.color, 'forward', 2.45, 1.8)
        }
        // Rotor in the eye of the orbit, below the sightline to the exit.
        const rotor = add(g, new T.Group(), x + 0.8, y - 2.8, -z)
        drum(rotor, black, 3.6, 4.1, -0.28, 24)
        drum(rotor, gold, 3.35, 0.17, 1.86, 32)
        drum(rotor, steel, 2.95, 0.42, 2, 24)
        drum(rotor, neon, 1.7, 0.18, 2.28, 32)
      } else if ((level === 'pascal' || level === 'ada') && s.id === course.crossing) {
        inlay(g, x, y, z + 4.5, 0, gold.color)
      } else if (s.id === 'dockL' || s.id === 'dockR') {
        inlay(g, x, y, z + 2, s.id === 'dockL' ? -0.32 : 0.32, s.id === 'dockL' ? neon.color : gold.color)
      } else if (ampere && s.id === course.crossing) {
        const pad = course.terrain.find((q) => q.id === 'ampLaunch')!
        inlay(g, pad.x, y, z + 5.5, 0, gold.color)
        inlay(g, x, y, z + 1.5, 0.62, gold.color)
      } else if (level === 'fermi' && s.id === course.crossing) {
        for (const side of [-1, 1]) inlay(g, x + side * 3, y, z + 3, -side * 0.53, gold.color)
      } else if (level === 'rubin' && s.id === course.crossing) {
        inlay(g, x + 1.5, y, z + 1, -0.68, gold.color)
        inlay(g, x + 5, y, z + 5.5, 0, gold.color)
      } else if (
        !docks[level].some((dock) => dock.surface === surface.id) &&
        !course.pulses?.[s.id] &&
        s.d! >= 11 &&
        !strips[level][s.id] &&
        !course.district.strips[s.id] &&
        !course.stations.some((p) => p.deck === s.id) &&
        !course.rails.some((link) => link.from === surface)
      ) {
        const launch = flights.find((path) => path.from === surface)
        guide(g, surface, course.terrain, surface.z + 1, neon, launch?.pad.z)
      }
      if (s.w >= 10 && !supported) {
        const h = y - bottom
        housing(g, s.w - 0.8, h, s.d! - 0.8, x, y - 1.4 - h / 2, -z)
        for (let i = 0; i < 6; i++)
          box(g, i === 1 ? paint : steel, s.w - 0.5, 0.24, s.d! - 0.5, x, y - 2.2 - 1.6 * i, -z)
        for (const sign of [-1, 1])
          box(g, lit, 0.14, h, 0.08, x + sign * (s.w / 2 - 1), y - 1.55 - h / 2, -z + s.d! / 2 - 0.4)
      }
    } else {
      const boost = course.pads.includes(s.id),
        rim = boost ? gold : neon
      const flush = boost && course.terrain.some((q) => q.w && Math.abs(q.y - y) < 0.2 && on(s, q))
      // A spring can overlap the approach even when its centre is past the edge.
      // Lift the whole assembly clear of the deck trim, keeping its pedestal.
      const overlap = boost && course.terrain.some((q) => q.w && q.y === y && on(s, q, s.r - lidInset))
      const top = y + (overlap ? 0.14 : flush ? 0.035 : 0)
      deckFace(g, rim, 2 * s.r, 2 * s.r, x, top, -z, s.id, true)
      if (!s.overpass && !flush) pedestal(g, level, x, top, z, s.r, rim.color)
      discFittings(g, { ...s, y: top }, level)
      if (boost) {
        const diameter = Math.min(3.83, s.r * 1.25)
        inlay(g, x, top, z, 0, gold.color, 'spring', diameter, diameter)
        // The landing is above the horizon. Climbing chevrons mark the
        // far edge of a high spring without covering the takeoff circle.
        if (s.launchRise) {
          for (let n = 0; n < 3; n++) {
            for (const sign of [-1, 1]) {
              const u = x + sign * 0.49
              const v = top + 1.35 + n * 1.24
              const w = -z - s.r * 0.77
              box(g, black, 1.32, 0.42, 0.16, u, v, w).rotation.z = -sign * 0.55
              box(g, gold, 1.19, 0.21, 0.08, u, v, w + 0.09).rotation.z = -sign * 0.55
            }
          }
        }
      }
    }
  }
  const initial = course.lifts(0).map((s) => (s.full ? { ...s, ...s.full } : s))
  const stars =
    level === 'ada'
      ? binaryStars(
          root,
          course.terrain.find((s) => s.id === course.crossing)!,
        )
      : undefined
  let crane: ReturnType<typeof craneArt> | undefined
  const wake = carriers && level === 'maxwell' ? port(g, root, carriers, course.arena) : undefined
  const folds = new Map<number, ReturnType<typeof foldingDeck>>()
  const lifts = initial.map((s, i) => {
    const mesh = add(root, new T.Group())
    if (s.id.startsWith('bloom') || s.id.startsWith('stamp') || s.id.startsWith('mirrorHand')) return mesh
    if (stars && s.id.startsWith('orbit')) {
      stars.mount(mesh, s)
      return mesh
    }
    if (s.id === 'skyCrane') {
      crane = craneArt(g, mesh, s)
      return mesh
    }
    if (level === 'rubin' && s.id === 'signB') {
      // Short cross-traffic cab, with only its roof at landing height.
      const w = s.w!,
        d = s.d!
      deckFace(mesh, neon, w, d, 0, 0, 0, s.id)
      box(mesh, steel, w, 2.6, d, 0, -1.43, 0, 0.47)
      box(mesh, black, w + 0.04, 1.25, d + 0.04, 0, -1.34, 0, 0.3)
      for (const sign of [-1, 1]) {
        box(mesh, neon, w - 0.8, 0.1, 0.13, 0, -1.89, (sign * d) / 2)
        box(mesh, gold, 0.17, 0.2, d - 1, (sign * w) / 2, -0.44, 0)
      }
      inlay(mesh, 0, 0, 0, -0.72, neon.color, 'slide', 3.3, 2.6)
      batch(mesh)
      return mesh
    }
    if (s.id.startsWith('metro')) {
      maglev(g, mesh, s)
      batch(mesh)
      return mesh
    }
    if (carriers && carrier(g, mesh, level, s, wake)) return mesh
    if (s.overpass && s.w) {
      slab(mesh, { ...s, x: 0, z: 0, y: 0 }, gold)
      inlay(mesh, 0, 0, 0, 0, gold.color, 'slide', Math.min(4.7, s.w * 0.62), 3.2)
    } else if (level === 'fermi') manual(mesh, s, true)
    else if (level === 'pascal') hydraulic(mesh, s)
    else if (level === 'turing') {
      folds.set(i, foldingDeck(mesh, s))
      return mesh
    } else {
      slab(mesh, { ...s, x: 0, z: 0, y: 0 }, gold)
      inlay(mesh, 0, 0, 0, 0, gold.color, 'slide', Math.min(4.7, s.w! * 0.62), 3.2)
      for (const sign of [-1, 1]) {
        // Cover the full stroke and the two jaws, with stops before side intakes.
        const span = (s.travel?.range ?? 0) + s.w! / 2
        const left = Math.max(
          intakeAt(level, -1, s.z, 3) ? -15.6 : -19,
          s.travel ? s.travel.center - span : -19,
        )
        const right = Math.min(intakeAt(level, 1, s.z, 3) ? 15.6 : 19, s.travel ? s.travel.center + span : 19)
        const center = (left + right) / 2
        const z = -s.z + sign * 2.7
        box(g, copper, right - left, 0.22, 0.33, center, s.y - 1.8, z)
        box(g, low, right - left, 0.07, 0.07, center, s.y - 1.66, z)
        // The rails terminate on independent bearings clear of the rotor.
        for (const x of [left, right]) {
          if (Math.abs(x) >= 18) continue
          box(g, steel, 0.74, s.y + 14, 0.72, x, (s.y - 18) / 2, z)
          box(g, black, 1.22, 1.14, 1.14, x, s.y - 1.91, z)
          box(g, copper, 1.27, 0.23, 1.25, x, s.y - 1.47, z)
          box(g, lit, 0.68, 0.11, 0.08, x, s.y - 1.83, z + 0.57)
        }
        // The jaws travel with the deck, around the fixed guide rails.
        for (const end of [-1, 1]) {
          const x = end * (s.w! / 2 - 0.86)
          box(mesh, steel, 1.23, 0.79, 0.79, x, -1.65, sign * 2.7)
          box(mesh, black, 0.97, 0.44, 0.85, x, -1.72, sign * 2.7)
          box(mesh, copper, 0.76, 0.23, 0.87, x, -1.72, sign * 2.7)
        }
      }
    }
    batch(mesh)
    return mesh
  })
  // Cull a whole moving deck before traversing its fittings. Only the
  // parent moves, so its local bounds include the trim and piston shaft.
  const bounds = lifts.map((lift) => new T.Box3().setFromObject(lift).expandByScalar(0.01))
  const boxAt = new T.Box3()
  const barriers = barrierArt(root, course.gates)
  const length = course.finish + 42
  box(g, black, 90, 1, length, 0, bottom, -length / 2 + 12)
  // Copper traces step around banks of memory below the running deck.
  // Keep the entire circuit below all playable routes and recovery paths.
  for (let bank = 0; bank < length; bank += 32) {
    const shift = bank % 64 ? 1 : -1
    for (const side of [-1, 1]) {
      const x = side * 7.8
      box(g, steel, 4.6, 0.48, 6, x, bottom + 0.73, -bank - 8)
      box(g, black, 4.1, 0.38, 5.4, x, bottom + 1.1, -bank - 8)
      for (let pin = -2; pin <= 2; pin++) {
        box(g, copper, 5.25, 0.25, 0.45, x, bottom + 0.87, -bank - 8 + pin)
      }
      for (let i = 0; i < 6; i++) {
        const line = i % 3 ? steel : low
        const a = side * (1.4 + i * 0.52)
        const b = a + shift * side * 1.3
        box(g, line, 0.2, 0.11, 15, a, bottom + 0.8, -bank - 7.5)
        box(g, line, 0.2, 0.11, Math.hypot(1.3, 2), (a + b) * 0.5, bottom + 0.8, -bank - 16).rotation.y =
          -Math.atan2(b - a, 2)
        box(g, line, 0.2, 0.11, 13, b, bottom + 0.8, -bank - 23.5)
        box(g, line, 0.2, 0.11, Math.hypot(1.3, 2), (a + b) * 0.5, bottom + 0.8, -bank - 31).rotation.y =
          Math.atan2(b - a, 2)
      }
    }
  }
  for (const rail of course.rails) railArt(g, rail)
  if (carriers && ampere) foundry(g, root, carriers, game)
  if (level === 'tesla' && copperWorks) copperDistrict(g, game, copperWorks)
  fittings(g, game)
  if (extra) skyway(game, g, root, neon, gold)
  else if (course.slides?.length) {
    const asphalt = metal(0x453277, 0.39, 0.48)
    for (const road of course.slides) ribbon(g, road, asphalt, neon, gold)
  }
  if (volta || ampere || level === 'blackwell') {
    for (let i = 0; i < 5; i++) {
      const z = 24 + i * 38,
        y = z * (volta ? 0.095 : ampere ? 0.05 : 0.16)
      if (!ampere && !intakeAt(level, 1, z) && !intakeAt(level, -1, z)) {
        // The middle dish on Blackwell extends beyond the usual 18 m arch.
        const radius = Math.max(
          volta ? 22 : 18,
          ...[-1, 1].map((side) => routeEdge(course.terrain, course.slides, side, z + 1, 2.5) + 2),
        )
        for (let j = 0; j < 5; j++) {
          const ring = hoop(
            g,
            j === 0 ? low : j === 4 ? accent : volta ? copper : paint,
            radius + 0.3 * j,
            0.17,
            0,
            false,
          )
          ring.position.set(0, y, -z - j * 0.52)
        }
        for (let j = 0; j < 32; j++) {
          const a = (tau * j) / 32
          box(
            g,
            j % 4 ? paint : lit,
            1.9,
            0.85,
            2.65,
            (radius + 1) * Math.sin(a),
            y + (radius + 1) * Math.cos(a),
            -z - 1,
          ).rotation.z = -a
        }
      }
      if (ampere) add(root, new T.PointLight(0xff5d1b, 730, 40), i % 2 === 0 ? -8 : 10, y + 1, -z)
      else add(root, new T.PointLight(course.color, 420, 39), 0, y + 9, -z)
    }
  }
  batch(g, 'course')
  const lights = extra ? gantryLights(root) : undefined
  function cull(frustum: T.Frustum) {
    lights?.(frustum)
    for (const [i, lift] of lifts.entries()) {
      lift.updateMatrix()
      lift.visible = frustum.intersectsBox(boxAt.copy(bounds[i]).applyMatrix4(lift.matrix))
    }
  }
  return {
    root,
    folds,
    gauges: level === 'fermi' || level === 'pascal' ? liftGauges(root, level, initial) : undefined,
    transfers: carriers && (ampere || level === 'maxwell') ? transfers(root, game, initial) : undefined,
    motors: level === 'rubin' || level === 'maxwell' ? accelerators(root, course.rails) : undefined,
    barriers,
    crane,
    stars,
    lifts,
    initial,
    scenery: g,
    breakawayDeck,
    cull: lights || lifts.length ? cull : undefined,
  }
}
