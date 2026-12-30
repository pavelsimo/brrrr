import * as T from 'three'
import { add, batch, black, box, bright, steel } from './geometry.ts'
import { courses } from './levels.ts'
import type { Game } from './sim.ts'

function screen(id: string, x: number, dz: number, height: number, scale = 1) {
  const deck = courses.ada.terrain.find((d) => d.id === id)!
  return { x, y: deck.y + height, z: deck.z + dz, scale }
}

const gateways = [
  screen('runway', 14, 16, 3.8, 0.79),
  screen('hub1', 19.5, -6, 5),
  screen('hub4', 19.5, -5, 5),
]
const singles = [
  screen('prism', 19, -6, 4),
  screen('merge', -18, 2, 6),
  screen('join1', 16, 11, 5),
  screen('spillway', 17, -6, 5),
  screen('hub2', 17, -8, 4),
  screen('hub5', -16, -13, 5),
  screen('elevator', 0, 9.5, 5.3, 0.93),
]

// Leave a clear sightline through the local crystals and socket towers.
export function screenAt(side: number, z: number) {
  return (
    gateways.some((p) => Math.abs(z - p.z) < 15) ||
    singles.some((p) => Math.sign(p.x) === side && Math.abs(z - p.z) < 15)
  )
}

// A faceted transmission of the vault rig. Paint the fixed facets just once.
// The display shader supplies both moving lenses behind the gold brows.
function mask() {
  const panel = document.createElement('canvas')
  panel.width = 1024
  panel.height = 512
  const c = panel.getContext('2d')!
  c.translate(512, 256)
  const glow = c.createRadialGradient(0, 0, 100, 0, 0, 530)
  glow.addColorStop(0, '#ff1644')
  glow.addColorStop(0.39, '#820a3a')
  glow.addColorStop(1, '#100923')
  c.fillStyle = glow
  c.fillRect(-512, -256, 1024, 512)
  for (const r of [274, 294, 302, 361, 439]) {
    c.strokeStyle = r === 294 ? '#ff4872' : '#c82655'
    c.lineWidth = r === 302 ? 11 : 3
    c.setLineDash(r === 302 ? [3, 10] : [])
    c.beginPath()
    c.arc(0, 0, r, 0, 2 * Math.PI)
    c.stroke()
  }
  function facet(color: string, ...points: number[]) {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.fill()
  }
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    // Reflected wing plates, cheek, swept ear and obsidian face.
    for (let i = -1; i <= 1; i++) {
      c.save()
      c.rotate(i * 0.41)
      facet('#fa4166', 266, 0, 339, -47, 477, 0, 339, 47)
      facet('#760f3e', 275, 0, 341, -39, 456, 0, 341, 39)
      facet('#c11649', 341, -39, 456, 0, 341, 39)
      facet('#ffb587', 286, 0, 316, -27, 351, 0, 316, 27)
      c.restore()
    }
    facet('#ffa469', 84, -112, 253, -231, 205, -28, 229, 42, 183, 162, 0, 243)
    facet('#ab1242', 103, -105, 242, -211, 191, -24, 142, 0)
    facet('#ff3863', 242, -211, 191, -24, 149, -69)
    facet('#631138', 219, 47, 176, 154, 0, 232, 0, 122)
    facet('#100b24', -1, -128, 178, -72, 207, 39, 170, 142, -1, 222)
    facet('#230e2c', 0, 153, 170, 142, 0, 222)
    facet('#40112d', 0, -128, 178, -72, 23, -10)
    // Crown and brow ridges.
    facet('#ffad64', -1, -254, 79, -145, -1, -40)
    facet('#9e2546', 0, -242, 68, -144, 0, -55)
    facet('#fff5ae', -1, -210, 34, -146, -1, -85)
    facet('#ffae74', 16, -3, 28, -35, 213, -119, 191, -54)
    facet('#f54855', 16, -3, 213, -119, 191, -54)
    facet('#ffe8a6', 0, 174, 28, 205, 0, 240)
    facet('#ff2d53', 0, 188, 16, 205, 0, 225)
    c.restore()
  }
  return new T.CanvasTexture(panel)
}

export function mirageScreens(root: T.Group) {
  const signal = new T.ShaderMaterial({
    uniforms: { mask: { value: mask() }, clock: { value: 0 }, gaze: { value: 0 } },
    vertexShader: `
      varying vec2 cell;
      void main(){
        cell = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 cell;
      uniform sampler2D mask;
      uniform float clock, gaze;
      void main(){
        vec3 ink = texture2D(mask, cell).rgb;
        vec3 col = ink*ink;
        vec2 p = (cell-.5)*vec2(1024.,512.);
        float x = abs(p.x);
        // Close along the angry slant of the brow, then open more slowly.
        float phase = mod(clock+1.23,3.24);
        float openEye = 1.-smoothstep(0.,.11,phase)+smoothstep(.19,.46,phase);
        float y = p.y+59.-(x-103.)*.32;
        float halfHeight = min(57.,min((x-21.)*1.52,(181.-x)*1.24));
        float edge = min(halfHeight,halfHeight*openEye+2.-abs(y));
        float aa = max(1.,fwidth(p.x));
        float lens = smoothstep(-aa,aa,edge);
        float pupil = abs(x-91.-sign(p.x)*gaze)+abs(y)*.69;
        vec3 red = mix(vec3(1.42,.002,.033), vec3(2.4,.013,.046), smoothstep(-46.,34.,y));
        red = mix(red, vec3(.103,.001,.025), 1.-smoothstep(30.-aa,30.+aa,pupil));
        red += vec3(4.,2.8,1.9)*(1.-smoothstep(12.-aa,12.+aa,pupil));
        col = mix(col,red,lens*openEye);
        col += vec3(.43,.002,.02)*openEye*exp(-abs(edge)/19.);
        col += vec3(.82,.015,.045)*lens*(1.-openEye);
        // Filter out the raster at distance to avoid crawling lines.
        float scan = sin(cell.y*390.)*(1.-smoothstep(.002,.009,fwidth(cell.y)));
        float sweep = fract(cell.y-clock*.39);
        col *= .90+.13*scan+.24*smoothstep(.86,1.,sweep);
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  signal.addEventListener('dispose', () => signal.uniforms.mask.value.dispose())
  const mast = new T.Group()
  const rim = bright(0xff1742, 1.65)
  box(mast, steel, 16.9, 8.95, 1.25, 0, 0, -0.78, 0.32)
  box(mast, black, 16.52, 8.5, 0.32, 0, 0, -0.19, 0.12)
  const supports = new T.Group()
  for (const s of [-1, 1]) {
    box(supports, black, 1.45, 28, 1.9, s * 5.5, -12, -1.42)
    box(supports, rim, 0.13, 19, 0.14, s * 5.5, -14, -0.42)
    box(mast, rim, 13.6, 0.12, 0.18, 0, s * 4.23, 0)
    box(mast, steel, 0.73, 6, 1.8, s * 8.44, 0, -0.65, 0.15)
    for (let i = -2; i <= 2; i++) box(mast, rim, 0.32, 0.68, 0.1, s * 8.44, i, 0.26)
  }
  batch(supports)
  batch(mast)
  add(mast, new T.Mesh(new T.PlaneGeometry(16, 8), signal))
  const towers = add(root, new T.Group())
  const pairs = add(towers, new T.Group())
  const overhead = add(towers, new T.Group())
  function mount(group: T.Group, { x, y, z, scale }: ReturnType<typeof screen>) {
    const display = add(group, mast.clone(), x, y, -z)
    add(display, supports.clone()).rotation.z = group === overhead ? Math.PI : 0
    display.rotation.y = -Math.sign(x) * 0.54
    display.scale.setScalar(scale)
  }
  for (const site of singles) mount(towers, site)
  // Portrait cuts off the flanks. Suspend one common panel over each
  // fork or fight, well above the flight path and the jumping camera.
  for (const site of gateways) {
    mount(pairs, site)
    mount(pairs, { ...site, x: -site.x })
    mount(overhead, { x: 0, y: site.y + 16, z: site.z + 6, scale: 1 })
  }
  return (g: Game, _: unknown, time: number) => {
    towers.visible = !g.boss.entered
    overhead.visible = innerHeight > innerWidth
    pairs.visible = !overhead.visible
    signal.uniforms.clock.value = time
    signal.uniforms.gaze.value = time ? 12 * Math.tanh(g.p.x / 6) : 0
  }
}
