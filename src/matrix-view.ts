import * as T from 'three'
import { HZ } from './course.ts'
import { add } from './geometry.ts'
import { matrixCell, type MatrixFloor } from './matrix.ts'
import type { Game } from './sim.ts'

const palette: Record<number, string[]> = {
  '-4': ['#70266c', '#ec5596', '#ffaad4'],
  '-2': ['#39286b', '#9051d8', '#c795ff'],
  '0': ['#122338', '#244460', '#487595'],
  '2': ['#074661', '#149cbe', '#60ede2'],
  '4': ['#ffa72c', '#fff297', '#502119'],
}

// Bake each product once. The border repeats the two operands on both
// sides of the deck so the pack can't obscure the only copy of a strip.
const maps = new Map<MatrixFloor['pattern'], T.CanvasTexture>()
function face(pattern: MatrixFloor['pattern']) {
  const cached = maps.get(pattern)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')!
  c.fillStyle = '#091528'
  c.fillRect(0, 0, 1024, 1024)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineWidth = 4
  const mark = (v: number, x: number, y: number) => {
    c.fillStyle = v > 0 ? '#5dfce8' : '#f78bcb'
    c.fillRect(x - 10, y - 3, 20, 6)
    if (v > 0) c.fillRect(x - 3, y - 10, 6, 20)
  }
  for (const [i, row] of pattern.cells.entries()) {
    for (const [j, value] of row.entries()) {
      const x = (1 + j) * 128
      const y = (1 + i) * 128
      const gold = value === 4
      const [base, edge, ink] = palette[value]
      c.beginPath()
      c.roundRect(x - 59, y - 59, 118, 118, 13)
      c.fillStyle = base
      c.fill()
      c.strokeStyle = edge
      c.stroke()
      if (gold) {
        c.fillStyle = '#fffddd'
        for (const side of [-1, 1]) c.fillRect(x - 25, y + side * 48 - 3, 50, 6)
      }
      c.fillStyle = ink
      c.font = gold ? '900 76px sans-serif' : 'bold 61px monospace'
      c.fillText(gold ? 'M+4' : value < 0 ? '◇' : value > 0 ? '◆' : '·', x, y + 5, 96)
    }
    for (const edge of [32, 992]) {
      const center = 128 * (i + 1)
      for (let k = 0; k < 4; k++) {
        const offset = (k - 1.5) * 28
        mark(pattern.rows[i][k], edge, center + offset)
        mark(pattern.columns[i][k], center + offset, edge)
      }
    }
  }
  c.font = 'bold 48px monospace'
  c.fillStyle = '#96d4ef'
  for (const x of [32, 992]) for (const y of [32, 992]) c.fillText('×', x, y)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  maps.set(pattern, map)
  return map
}

export function matrixArt(root: T.Group, floor: MatrixFloor) {
  const { deck, width, depth } = floor
  const uniforms = {
    face: { value: face(floor.pattern) },
    cursor: { value: new T.Vector2() },
    hit: { value: new T.Vector2() },
    age: { value: -1 },
    time: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform sampler2D face;
      uniform vec2 cursor, hit;
      uniform float age, time;
      void main(){
        vec3 col=texture2D(face,v).rgb;
        vec2 p=vec2(v.x,1.-v.y)*8.-1.;
        vec2 tile=floor(p+.5);
        vec2 d=abs(tile-cursor);
        float rim=smoothstep(.35,.47,max(abs(p.x-tile.x),abs(p.y-tile.y)));
        vec3 row=vec3(.02,.24,.14)*(1.-step(.5,d.y));
        vec3 column=vec3(.08,.14,.36)*(1.-step(.5,d.x));
        if(age<0.){
          col*=1.+.13*cos(time*3.+tile.x+tile.y);
        } else {
          // Spent boards cool down to blue. A diagonal wave runs from
          // the winning cell to the outermost corners of the product.
          vec2 offset=abs(tile-hit);
          float radius=offset.x+offset.y;
          float wave=1.-smoothstep(0.,1.7,abs(age*16.-radius));
          float light=dot(col,vec3(.3,.6,.1));
          col=mix(col,light*vec3(.15,.55,.88),smoothstep(0.,.45,age));
          col+=wave*vec3(1.,.51,.06)*(.31+rim*.88);
          col+=vec3(.04,.39,.27)*(1.-step(.5,radius));
        }
        col+=(row+column)*(.5+rim*1.35);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), material)
  add(root, mesh, deck.x, deck.y + 0.035, -deck.z).rotation.x = -Math.PI / 2
  return (g: Game, _: unknown, t: number) => {
    const cell = g.ground === deck.id && g.tick ? matrixCell(floor, g.p) : undefined
    const hit = g.matrixHits.get(deck.id)
    uniforms.time.value = t
    uniforms.cursor.value.set(cell?.col ?? -2, cell?.row ?? -2)
    uniforms.age.value = hit ? (t ? (g.tick - hit.tick) / HZ : 1) : -1
    if (hit) uniforms.hit.value.set(hit.col, hit.row)
  }
}
