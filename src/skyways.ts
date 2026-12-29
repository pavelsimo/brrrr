import { grateHeight, intakeAt } from './turbines.ts'
import { pistonBase, stroke } from './expansion.ts'
import { center } from './tunnel.ts'
import * as T from 'three'
import { prismPaint } from './city.ts'
import { add, box, black, steel, copper, metal, bright, halo, drum, hoop, tau } from './geometry.ts'
import { runout, section, type Slide } from './slides.ts'
import type { Game } from './sim.ts'

// Strips share their sampling with collision and have continuous outside edges.
export function ribbon(g: T.Group, s: Slide, paint: T.Material, light: T.Material, gold: T.Material) {
  const n = (s.end - s.z) * 2,
    lip = n - runout * 2,
    w = s.width / 2
  const samples = Array.from({ length: n + 1 }, (_, i) => section(s, s.z + i * 0.5))
  function strip(mat: T.Material, left: number, right: number, h: number, start = 0, end = n, rise = 0) {
    const vertices: number[] = [],
      triangles: number[] = []
    for (let i = start; i <= end; i++) {
      const p = samples[i]
      vertices.push(p.x + left, p.y + h, -p.z, p.x + right, p.y + h + rise, -p.z)
      const k = (i - start) * 2
      if (i < end) triangles.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.setIndex(triangles)
    geo.computeVertexNormals()
    g.add(new T.Mesh(geo, mat))
  }
  strip(paint, -w, w, 0)
  strip(steel, -w, -w, -0.6, 0, n, 0.6)
  strip(steel, w, w, 0, 0, n, -0.6)
  for (const sign of [-1, 1]) {
    const x = sign * (w - 0.11)
    strip(light, x - 0.11, x + 0.11, 0.04, 0, lip)
    strip(gold, x - 0.11, x + 0.11, 0.04, lip)
    strip(copper, x * 0.87 - 0.07, x * 0.87 + 0.07, 0.018)
    strip(steel, x * 0.54 - 0.06, x * 0.54 + 0.06, 0.018)
  }
  for (let i = 1; i < lip; i += 4) {
    for (const side of [-1, 1]) {
      const center = side * (w - 0.58)
      strip(black, center - 0.28, center + 0.28, 0.02, i, i + 1)
    }
    if (i % 12 === 1) {
      for (const sign of [-1, 1]) {
        const p = samples[i]
        const a = box(g, light, 1.05, 0.05, 0.16, p.x + sign * 0.44, p.y + 0.065, -p.z)
        a.rotation.order = 'XYZ'
        a.rotation.x = Math.atan(samples[i + 1].y - samples[i - 1].y)
        a.rotation.y = -sign * 0.51
      }
    }
  }
  for (let i = lip + 1; i <= n - 1; i += 3) {
    for (const sign of [-1, 1]) {
      const p = samples[i]
      box(g, gold, 2.4, 0.05, 0.23, p.x + sign * 1.04, p.y + 0.06, -p.z).rotation.y = -sign * 0.43
    }
  }
  for (let i = 4; i < n; i += 16) {
    const p = samples[i]
    box(g, steel, s.width, 0.6, 0.35, p.x, p.y - 0.33, -p.z)
    box(g, black, 1.15, p.y + 16, 1.15, p.x, (p.y - 16) / 2 - 0.6, -p.z)
    box(g, light, 0.12, p.y + 16, 0.1, p.x, (p.y - 16) / 2 - 0.6, -p.z + 0.6)
  }
}

export function skyway(
  { level, course: c, updrafts }: Game,
  g: T.Group,
  root: T.Group,
  light: T.Material,
  gold: T.Material,
) {
  const length = c.finish + 24
  const ice = level === 'kepler',
    forge = level === 'maxwell',
    climb = level === 'pascal'
  const paint = metal(ice ? 0x146ba5 : forge ? 0x7d2827 : climb ? 0x355346 : 0x9b2365, 0.36, 0.33)
  if (level === 'turing') {
    paint.roughness = 0.21
    const light = paint.onBeforeCompile
    paint.onBeforeCompile = (shader, renderer) => {
      light.call(paint, shader, renderer)
      shader.vertexShader =
        'varying vec3 road;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nroad=position;')
      shader.fragmentShader =
        'varying vec3 road;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        vec2 grid=road.xz*vec2(1.7,.32);
        grid.x+=.12*sin(grid.y*3.);
        vec2 lines=abs(fract(grid)-.5);
        float trace=1.-smoothstep(.012,.012+fwidth(grid.x),lines.x);
        float pad=1.-smoothstep(.065,.105,length(lines));
        diffuseColor.rgb*=.78+.22*sin(road.z*39.);
        diffuseColor.rgb+=vec3(.34,.094,.18)*(trace+pad);
      `,
        )
    }
  }
  const iceGlass = ice ? prismPaint(0x146ba5) : paint
  const towers = metal(ice ? 0x21406d : forge ? 0x452a39 : climb ? 0x234a52 : 0x422055)
  // The climb looks down on the roofs. Diffuse the sun there so the
  // unplayable tower tops never shine like the next brushed landing.
  if (climb) towers.roughness = 0.78
  // Only the piston gauges and playable rails need full-strength strips.
  const dim = climb ? bright(0xa6c094, 0.22) : forge ? bright(0xd2815d, 0.24) : bright(c.color, 0.43),
    accent = bright(ice ? 0xada6ff : forge ? 0xf9ca60 : climb ? 0x43f8e6 : 0x9d8aff, 1.38)
  const end = c.terrain.find((s) => s.id === 'dispatch')!
  const base = (z: number) =>
    z > end.z ? end.y : climb ? z * 0.303 : forge ? z * 0.056 : c.terrain[0].y * (1 - z / end.z)
  for (const s of c.slides ?? []) if (!s.id.endsWith('Chute')) ribbon(g, s, iceGlass, light, gold)
  for (const [i, lift] of c.lifts(0).entries()) {
    const { x, y, z } = lift
    if (climb) {
      if (!lift.id.startsWith('piston')) continue
      const bottom = pistonBase(i)
      for (const sign of [-1, 1]) {
        const edge = x + sign * (lift.w! / 2 + 0.42)
        // The narrow ledge piers expose the feet of the guide rails.
        // Tie them back to the fixed column, below the piston stroke.
        const arm = Math.abs(edge - x) - 1.35
        const brace = box(
          g,
          steel,
          Math.hypot(arm, 1.7),
          0.38,
          0.56,
          edge - (sign * arm) / 2,
          bottom - 4.4,
          -z,
        )
        brace.rotation.z = sign * Math.atan2(1.7, arm)
        box(g, copper, 0.57, 0.39, 0.79, edge, bottom - 3.61, -z)
        box(g, steel, 0.49, 9, 0.71, edge, bottom + 0.7, -z)
        box(g, accent, 0.18, stroke, 0.1, edge, bottom + stroke / 2, -z + 0.39)
        for (let j = 0; j <= 4; j++)
          box(g, j === 4 ? gold : light, 0.68, 0.11, 0.21, edge, bottom + (stroke * j) / 4, -z + 0.45)
      }
      const foot = grateHeight(level, x, z) ?? -15
      drum(g, black, 1.58, bottom - 2 - foot, 0, 20).position.set(x, (bottom - 2 + foot) / 2, -z)
      drum(g, copper, 2, 0.81, 0, 20).position.set(x, bottom - 1.99, -z)
    } else if (lift.full) {
      const { w, d } = lift.full
      for (const sign of [-1, 1]) {
        box(g, dim, w, 0.05, 0.1, x, y - 0.5, -z + (sign * d) / 2)
        box(g, dim, 0.1, 0.05, d, x + (sign * w) / 2, y - 0.5, -z)
      }
      for (let j = 0; j < 3; j++)
        hoop(g, j === 1 ? accent : steel, 2 + j * 0.76, 0.085).position.set(x, y - 2 - j * 0.35, -z)
    }
  }
  for (const sign of [-1, 1]) {
    for (let j = 0; j < length / 7; j++) {
      const z = 7 * j,
        x = sign * (26 + 3 * Math.sin(j * 3.4)),
        h = base(z) + 10 + 9 * Math.sin(j * 5.13 + sign)
      if (intakeAt(level, sign, z, 3.8)) continue
      if (ice) {
        const crystal = add(
          g,
          new T.Mesh(new T.CylinderGeometry(0.1, 5, 21, 5), j % 3 ? iceGlass : steel),
          x,
          h - 7,
          -z,
        )
        crystal.rotation.z = sign * (0.1 + 0.2 * Math.sin(j))
        drum(g, towers, 3.8, h + 10, 0, 32).position.set(x, (h - 22) / 2, -z)
        for (let k = 0; k < 4; k++)
          hoop(g, k % 2 ? dim : accent, 4, 0.09).position.set(x, h - 9 - k * 0.68, -z)
      } else if (forge) {
        drum(g, paint, 3, h + 16, 0, 18).position.set(x, (h - 16) / 2, -z)
        for (let k = 0; k < 6; k++)
          drum(g, k === 0 ? dim : k % 2 ? steel : copper, 3.3, 0.55, 0, 18).position.set(x, h - k * 1.32, -z)
        halo(g, 0xf38658, 10, 0.29, x, h + 1, -z)
        for (const side of [-1, 1])
          box(g, dim, 0.19, h + 16, 0.14, x - sign * 3, (h - 16) / 2, -z + side * 0.77)
      } else {
        box(g, towers, 7, h + 16, 6.6, x, (h - 16) / 2, -z)
        for (let k = 0; k < 7; k++) {
          const a = x - sign * 3.55
          if (climb) {
            box(g, k % 3 ? steel : dim, 0.44, h + 16, 0.21, a, (h - 16) / 2, -z + k - 0.5 * 6)
            box(g, k === 0 ? dim : paint, 0.7, 0.25, 6.55, a, h - k * 1.5, -z)
          } else {
            box(g, k % 2 ? paint : steel, 0.74, 1.55, 5.9, a, h - k * 2.35, -z)
            box(g, k % 2 ? dim : accent, 0.12, 0.17, 3.9, a - sign * 0.42, h - k * 2.35, -z)
          }
        }
      }
    }
  }
  for (let j = 0; j < length / 31; j++) {
    const z = 18 + 31 * j,
      // Raise the gantry behind spring launches to clear the chase camera.
      launch = forge && c.terrain.some((s) => c.pads.includes(s.id) && Math.abs(z - s.z) < 14),
      // Bouncing off enemies lifts the camera well above an ambush room.
      room = c.syncs.some((q) => z > q.z - 54 && z < q.z + 2),
      // Keep the gantry clear of the conduit even at the top of a turn.
      axis = c.tunnel && z >= c.tunnel.entry.z && z <= c.tunnel.end ? center(c.tunnel, z) : undefined,
      y = axis ? axis.y : base(z) + (launch ? 9 : climb ? 8 : 0)
    // Keep crossbeams out of the halfpipe and its launch arc.
    if (room || (z > end.z + 15 && z < end.z + 105)) continue
    if (Math.abs(z - c.arena.z) < 23 || (climb && z > end.z)) continue
    if (j % 2 === 0 && z < end.z) add(root, new T.PointLight(c.color, 360, 40), 0, y + 8, -z)
    if (intakeAt(level, 1, z) || intakeAt(level, -1, z)) continue
    // The Memory Wall is played from straight above.
    if (c.chases.some((q) => z > q.z - 4 && z < q.end + 8)) continue
    // Turing's diagonal beams dip into the fan roofs. Include the protruding light strips.
    if (level === 'turing' && updrafts.some(({ roof }) => Math.abs(z - roof.z) <= roof.d! / 2 + 2.5)) continue
    if (ice || level === 'turing') {
      const count = ice ? 6 : 4
      for (let i = 0; i < count; i++) {
        const angle = ((i + 0.5) * tau) / count
        const x = 17 * Math.sin(angle),
          height = y + 17 * Math.cos(angle)
        const span = 34 * Math.tan(Math.PI / count)
        box(g, paint, span + 0.6, 1.2, 2, x, height, -z).rotation.z = -angle
        box(g, j % 2 ? accent : light, span, 0.22, 0.33, x, height, -z + 1.04).rotation.z = -angle
        box(g, dim, span, 0.17, 0.29, x, height, -z - 2).rotation.z = -angle
      }
    } else {
      for (const sign of [-1, 1]) {
        const x = sign * 17
        box(g, steel, 1.4, y + 29, 1.5, x, (y - 3) / 2, -z)
        for (let k = 0; k < 10; k++) {
          box(g, k % 2 ? paint : copper, 1.8, 1, 1.8, x, y + 11 - 2.2 * k, -z)
          box(g, dim, 1.8, 0.14, 1.9, x, y + 11.5 - 2.2 * k, -z)
        }
      }
      box(g, black, 36, 2, 1.5, 0, y + 14, -z)
      for (let i = -16; i < 17; i++)
        box(g, i % 2 ? dim : steel, 0.53, 1.6, 0.15, i, y + 14, -z + 0.82).rotation.z = 0.34
    }
  }
}
