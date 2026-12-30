import { copperDistrict, type CopperWorks } from './copper.ts'
import { binaryStars } from './orbit-view.ts'
import { craneArt } from './crane-view.ts'
import { gantryLights } from './lighting.ts'
import { docks } from './grid.ts'
import { checkpointSlab } from './arena.ts'
import { Scenery } from './batch.ts'
import { BreakawayDeck } from './breakaway-deck.ts'
import { deckFace, housing, inlay } from './deck.ts'
import { floorIntakes, grateHeight, intakeAt, shaftLights } from './turbines.ts'
import { pulseCity } from './pulse-view.ts'
import { accelerators, maglev, railArt, skyline } from './rail-view.ts'
import { skyway } from './skyways.ts'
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
  halo,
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

export function stage(game: Game, copperWorks?: CopperWorks) {
  const { level, course, paths: flights, halfpipe } = game
  const root = new T.Group(),
    g = add(root, new Scenery())
  const volta = level === 'volta',
    ampere = level === 'ampere'
  const extra = level === 'kepler' || level === 'turing' || level === 'maxwell' || level === 'pascal'
  const neon = bright(course.color, 1.3),
    low = bright(course.color, 0.19)
  low.color.lerp(new T.Color(0x415678), 0.26)
  const accent = bright(volta ? 0xffbe50 : ampere ? 0xff7f36 : 0xff508d, 0.32)
  const gold = bright(amber, 1.45)
  const rim = level === 'tesla' ? bright(0x64ffe1, 1.05) : neon
  const paint = metal(volta ? 0x106758 : ampere ? 0x17507d : 0x492472, 0.35, 0.42)
  const lit = bright(course.color, 0.65)
  const ivory = metal(0xe4cfa8, 0.18, 0.24)
  const towers = metal(level === 'rubin' ? 0x123353 : volta ? 0x113643 : ampere ? 0x163758 : 0x301e4e)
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
      const supported = slab(g, s, s.id === 'port' ? gold : rim, level)
      if ((level === 'pascal' || level === 'ada') && s.id === 'hub1') {
        inlay(g, x, y, z + 4.5, 0, gold.color)
      } else if (s.id === 'dockL' || s.id === 'dockR') {
        inlay(g, x, y, z + 2, s.id === 'dockL' ? -0.32 : 0.32, s.id === 'dockL' ? neon.color : gold.color)
      } else if (ampere && s.id === 'hub1') {
        const pad = course.terrain.find((q) => q.id === 'ampLaunch')!
        inlay(g, pad.x, y, z + 5.5, 0, gold.color)
        inlay(g, x, y, z + 1.5, 0.62, gold.color)
      } else if (level === 'fermi' && s.id === 'hub1') {
        for (const side of [-1, 1]) inlay(g, x + side * 3, y, z + 3, -side * 0.53, gold.color)
      } else if (level === 'rubin' && s.id === 'hub1') {
        inlay(g, x + 1.5, y, z + 1, -0.68, gold.color)
        inlay(g, x + 5, y, z + 5.5, 0, gold.color)
      } else if (
        !docks[level].some((dock) => dock.surface === surface.id) &&
        !course.pulses?.[s.id] &&
        s.d! >= 11 &&
        !course.shields.has(s.id) &&
        !course.rails.some((link) => link.from === surface)
      ) {
        const launch = flights.find((path) => path.from === surface)
        guide(g, surface, course.terrain, surface.z + 1, neon, launch?.pad.z)
      }
      if (level === 'fermi' && /^k3x[0-7]$/.test(s.id)) {
        // An octave of inlaid keys, with the playable key picked out in gold.
        const key = Number(s.id.slice(-1))
        for (let n = 0; n < 8; n++) {
          const tx = x + (n - 3.5) * 0.93
          box(g, n === key ? gold : ivory, 0.87, 0.054, 3.8, tx, y + 0.07, -z + 1.25)
          if ([0, 1, 3, 4, 5].includes(n)) box(g, black, 0.53, 0.13, 2.1, tx + 0.46, y + 0.135, -z + 0.44)
        }
      }
      if (s.w >= 10 && !supported) {
        const h = y + 16
        housing(g, s.w - 0.8, h, s.d! - 0.8, x, y - 1.4 - h / 2, -z)
        for (let i = 0; i < 6; i++)
          box(g, i === 1 ? paint : steel, s.w - 0.5, 0.24, s.d! - 0.5, x, y - 2.2 - 1.6 * i, -z)
        for (const sign of [-1, 1])
          box(g, lit, 0.14, h, 0.08, x + sign * (s.w / 2 - 1), y - 1.55 - h / 2, -z + s.d! / 2 - 0.4)
      }
    } else {
      const boost = course.pads.includes(s.id),
        rim = boost ? gold : neon
      deckFace(g, rim, 2 * s.r, 2 * s.r, x, y, -z, s.id, true)
      pedestal(g, level, x, y, z, s.r, rim.color)
      if (boost) {
        const diameter = Math.min(3.83, s.r * 1.25)
        inlay(g, x, y, z, 0, gold.color, 'spring', diameter, diameter)
      }
    }
  }
  const initial = course.lifts(0).map((s) => (s.full ? { ...s, ...s.full } : s))
  const stars =
    level === 'ada'
      ? binaryStars(
          root,
          course.terrain.find((s) => s.id === 'hub1')!,
        )
      : undefined
  let crane: ReturnType<typeof craneArt> | undefined
  const lifts = initial.map((s) => {
    const mesh = add(root, new T.Group())
    if (stars && s.id.startsWith('orbit')) {
      stars.mount(mesh, s)
      return mesh
    }
    if (s.id === 'skyCrane') {
      crane = craneArt(g, mesh, s)
      return mesh
    }
    if (s.id.startsWith('metro')) {
      maglev(g, mesh, s)
      batch(mesh)
      return mesh
    }
    slab(mesh, { ...s, x: 0, z: 0, y: 0 }, gold)
    if (level === 'pascal' || level === 'fermi') {
      drum(mesh, steel, 1.25, 8, 0, 24).position.y = -5
      for (let n = 0; n < 6; n++)
        drum(mesh, n % 2 ? neon : copper, 1.4, 0.26, 0, 24).position.y = -1.42 - 0.58 * n
      inlay(mesh, 0, 0, 0, 0, neon.color, 'forward', 3.64, 3.58)
    } else if (level === 'turing') {
      inlay(mesh, 0, 0, 0, 0, neon.color, 'pinch', s.w! * 0.62, s.d! * 0.35)
    } else {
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
  box(g, black, 90, 1, length, 0, -16, -length / 2 + 12)
  // Copper traces step around banks of memory below the running deck.
  // Keep the entire circuit below all playable routes and recovery paths.
  for (let bank = 0; bank < length; bank += 32) {
    const shift = bank % 64 ? 1 : -1
    for (const side of [-1, 1]) {
      const x = side * 7.8
      box(g, steel, 4.6, 0.48, 6, x, -15.27, -bank - 8)
      box(g, black, 4.1, 0.38, 5.4, x, -14.9, -bank - 8)
      for (let pin = -2; pin <= 2; pin++) {
        box(g, copper, 5.25, 0.25, 0.45, x, -15.13, -bank - 8 + pin)
      }
      for (let i = 0; i < 6; i++) {
        const line = i % 3 ? steel : low
        const a = side * (1.4 + i * 0.52)
        const b = a + shift * side * 1.3
        box(g, line, 0.2, 0.11, 15, a, -15.2, -bank - 7.5)
        box(g, line, 0.2, 0.11, Math.hypot(1.3, 2), (a + b) * 0.5, -15.2, -bank - 16).rotation.y =
          -Math.atan2(b - a, 2)
        box(g, line, 0.2, 0.11, 13, b, -15.2, -bank - 23.5)
        box(g, line, 0.2, 0.11, Math.hypot(1.3, 2), (a + b) * 0.5, -15.2, -bank - 31).rotation.y = Math.atan2(
          b - a,
          2,
        )
      }
    }
  }
  for (const rail of course.rails) railArt(g, rail)
  function finish() {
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
  if (extra || level === 'rubin' || course.pulses) {
    if (level === 'tesla' && copperWorks) copperDistrict(g, game, copperWorks)
    else if (course.pulses) pulseCity(g, level, length, neon)
    else if (level === 'rubin') skyline(g, length, neon, course.rails)
    else skyway(game, g, root, neon, gold)
    return finish()
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < length / 6; i++) {
      const z = i * 6 - 7
      if (intakeAt(level, sign, z, 3)) continue
      const x = sign * (24 + 2 * Math.sin(i * 7)),
        top =
          (volta ? 4 : ampere ? 12 : 19) +
          z * (volta ? 0.095 : ampere ? 0.055 : 0.16) +
          6 * Math.sin(i * 23 + sign)
      box(g, towers, 10, top + 18, 5.75, sign * 32, (top - 18) / 2, -z)
      for (let j = 0; j < 10; j++) {
        box(g, steel, 10.3, 0.13, 5.8, sign * 32, top - 2 * j, -z)
        box(g, j % 4 ? low : lit, 0.14, 0.12, 2.1, sign * 26.8, top - 2 * j - 1, -z)
      }
      if (volta) {
        // Leave the outer wall and the chase camera clear through the apex.
        if (halfpipe.edge(sign, z, 11) + 4 > Math.abs(x)) continue
        // Copper windings sit on a forest of porcelain insulators.
        drum(g, paint, 2.68, top + 17, 0, 24).position.set(x, (top - 17) / 2, -z)
        for (let j = 0; j < 7; j++)
          drum(g, j % 3 ? copper : low, 2.84, 0.26, 0, 24).position.set(x, top - 0.7 * j, -z)
        // Long porcelain cores are jacketed in staggered broad copper taps.
        const first = top - 8 - (i % 3) * 1.7
        for (let band = first; band > -14; band -= 10.8) {
          drum(g, steel, 2.77, 0.92, 0, 16).position.set(x, band, -z)
          drum(g, copper, 2.83, 0.24, 0, 16).position.set(x, band + 0.16, -z)
          drum(g, low, 2.82, 0.096, 0, 16).position.set(x, band - 0.21, -z)
        }
        for (const lane of [-1, 1]) {
          const tx = x - sign * 2.52
          box(g, steel, 0.31, top + 11, 0.36, tx, (top - 21) / 2, -z + lane * 0.76)
          box(g, copper, 0.12, top + 11, 0.17, tx - sign * 0.17, (top - 21) / 2, -z + lane * 0.76)
        }
        drum(g, steel, 1.9, 1, 0, 24).position.set(x, top + 0.5, -z)
        drum(g, accent, 0.54, 1.36, 0, 24).position.set(x, top + 1.6, -z)
        if (i % 3 === 0) halo(g, course.color, 8, 0.2, x, top + 0.6, -z)
      } else if (ampere) {
        // Coolant manifolds, fins and the two memory banks.
        box(g, paint, 6, top + 16, 5.1, x, (top - 16) / 2, -z)
        for (let j = 0; j < 12; j++) {
          box(g, j % 4 === 0 ? copper : steel, 6.6, 0.47, 5.3, x, top - 1.9 * j, -z)
          box(g, j % 3 ? low : accent, 0.12, 0.17, 3.8, x - sign * 3.1, top - 1.9 * j - 0.57, -z)
        }
        if (i % 2 === 0) {
          const pipe = drum(g, copper, 0.75, top + 15, 0, 16)
          pipe.position.set(x - sign * 4.9, (top - 17) / 2, -z)
          for (let n = 0; n < 5; n++)
            drum(g, low, 0.84, 0.17, 0, 16).position.set(pipe.position.x, top - 3 - n * 3.5, -z)
        }
      } else {
        // Blackwell's memory stacks follow the road. Break the long walls
        // into recessed service bays with contacts, handles and status lamps.
        const deck = course.terrain.reduce((a, b) => (Math.abs(a.z - z) < Math.abs(b.z - z) ? a : b))
        const cap = deck.y + 6 + 4 * Math.sin(i * 0.68)
        const tx = x - 2.52 * sign
        box(g, towers, 5, cap + 20, 5.75, x, (cap - 20) / 2, -z)
        for (let j = 0; j < 4; j++) {
          const y = cap - 3 - j * 6.4
          box(g, steel, 0.48, 6.12, 5.46, tx, y, -z)
          box(g, black, 0.65, 4.7, 4.54, tx, y, -z)
          for (const d of [-1, 1]) {
            box(g, copper, 0.87, 0.42, 3.25, tx, y + d * 1.83, -z)
            box(g, lit, 0.78, 0.28, 1.9, tx, y + d * 1.11, -z + 0.62)
          }
          box(g, paint, 0.94, 2.68, 0.78, tx, y, -z - 1.42)
        }
      }
    }
  }
  // Large silhouettes frame the route and distinguish each channel at a distance.
  for (let i = 0; i < 5; i++) {
    const z = 24 + i * 38,
      y = z * (volta ? 0.095 : ampere ? 0.05 : 0.16)
    if (!ampere && !intakeAt(level, 1, z) && !intakeAt(level, -1, z)) {
      const radius = volta ? 22 : 18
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
    add(root, new T.PointLight(course.color, 420, 39), 0, y + 9, -z)
  }
  return finish()
}
