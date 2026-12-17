import type { Point, Surface } from './course.ts'
import type { Level } from './levels.ts'

// Four signed inputs per strip. B is stored by column so the two strips
// visible at a cell can be read in exactly the order we multiply them.
function product(a: string[], b: string[]) {
  const signs = (strip: string) => Array.from(strip, (sign) => (sign === '+' ? 1 : -1))
  const rows = a.map(signs)
  const columns = b.map(signs)
  const cells = rows.map((row) =>
    columns.map((column) => row.reduce((sum, value, k) => sum + value * column[k], 0)),
  )
  return { rows, columns, cells }
}

const mirror = ['----', '---+', '--++', '-+++', '--++', '---+', '----']
const diagonal = ['----', '---+', '--++', '-+++', '++++', '+++-', '++--']
const patterns = {
  diamond: product(mirror, ['++++', '-+++', '--++', '---+', '--++', '-+++', '++++']),
  chevron: product(mirror, ['---+', '--++', '-+++', '++++', '-+++', '--++', '---+']),
  stripe: product(diagonal, diagonal),
}
const placements: Record<Level, Record<string, keyof typeof patterns>> = {
  hopper: { bus: 'diamond', bank: 'chevron' },
  volta: { runway: 'stripe', sync: 'chevron', join2: 'diamond' },
  ampere: { merge: 'stripe', join0: 'diamond' },
  blackwell: { sync: 'chevron', peak: 'diamond' },
  kepler: { bank1: 'stripe', bank3: 'chevron' },
  maxwell: { merge: 'diamond', join2: 'stripe' },
  pascal: { join0: 'chevron', join2: 'stripe' },
  turing: { join0: 'diamond', join5: 'chevron', join9: 'stripe' },
  tesla: { buffer: 'stripe', join0: 'chevron' },
  fermi: { treble: 'diamond', join2: 'stripe' },
  ada: { merge: 'chevron', join2: 'diamond' },
  rubin: { roof: 'chevron', join0: 'stripe' },
}

export type MatrixFloor = {
  deck: Surface
  width: number
  depth: number
  pattern: ReturnType<typeof product>
}

export function matrixFloors(level: Level, terrain: Surface[]) {
  const floors = new Map<string, MatrixFloor>()
  for (const [id, name] of Object.entries(placements[level])) {
    const deck = terrain.find((s) => s.id === id)!
    const width = deck.w! - 2
    const depth = Math.min(deck.d! - 1.4, width * 1.45)
    floors.set(id, { deck, width, depth, pattern: patterns[name] })
  }
  return floors
}

// Half a tile around the product carries the inputs. Row zero faces
// the far lip, so increasing course Z moves toward smaller row indices.
export function matrixCell({ deck, width, depth, pattern }: MatrixFloor, p: Point) {
  const col = Math.floor(3.5 + (8 * (p.x - deck.x)) / width)
  const row = Math.floor(3.5 - (8 * (p.z - deck.z)) / depth)
  const value = pattern.cells[row]?.[col]
  if (value !== undefined) return { row, col, value }
}
