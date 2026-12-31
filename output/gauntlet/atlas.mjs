import { Game } from '../../src/sim.ts'
import { levels } from '../../src/levels.ts'
import { acts } from '../../src/acts.ts'
import { section } from '../../src/slides.ts'
import { spanAt } from '../../src/contours.ts'
import { writeFileSync } from 'node:fs'
const atlas = {}
for (const id of levels) {
  const g = new Game(id),
    c = g.course
  const beds = [
    ...c.terrain,
    ...g.lifts,
    ...(c.slides ?? []).flatMap((s) =>
      Array.from({ length: Math.ceil(s.end - s.z) }, (_, i) => ({ ...section(s, s.z + i + 0.5), d: 1 })),
    ),
  ]
  const decks = beds.map((s) => {
    const r = s.d / 2 || s.r,
      b = [[], []]
    for (let j = 0; j <= 8; j++) {
      const z = s.z + r * (j / 4 - 1),
        { x, w } = s.r
          ? { x: s.x, w: 2 * Math.sqrt(Math.max(0, r * r - (z - s.z) ** 2)) }
          : s.contour
            ? spanAt(s, z)
            : s
      b[0].push([z, x - w / 2])
      b[1].unshift([z, x + w / 2])
    }
    return [s.id, s.y, b.flat(), !!(s.travel || s.full || g.lifts.includes(s))]
  })
  const jumps = c.checkpoints.map((k) => [k, c.terrain.find((q) => q.id === k)?.z])
  const { enemies, foes, chases, syncs, powers, finish } = c
  const plan = acts[id].flat().map((a) => a.kind)
  atlas[id] = {
    decks,
    foes: [...enemies, ...foes],
    powers,
    jumps,
    chases,
    syncs,
    finish,
    plan,
    glides: g.paths.map((a) => [a.from.id, a.to.id]),
    rails: c.rails.map((r) => r.path.map((p) => [p.z, p.x, p.y])),
    practice: g.breakers.targets?.map((b) => [b.kind, b.base.z]),
  }
  console.log(
    id,
    finish.toFixed(),
    plan.join('/'),
    syncs.length,
    enemies.length + foes.length,
    powers.length,
    atlas[id].glides.join(';'),
  )
}
writeFileSync(
  'output/gauntlet/' + process.argv[2] + '-layout.json',
  JSON.stringify(atlas, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)),
)
