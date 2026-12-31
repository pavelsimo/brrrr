// From the matching checkout, run node output/gauntlet/jumps.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Game } from '../../src/sim.ts'
import { HZ, rect } from '../../src/course.ts'
import { shape } from '../../src/contours.ts'
import { levels } from '../../src/levels.ts'
import { clone } from '../../tests/pilot/pilot.ts'
import { decode } from '../../tests/pilot/tape.ts'
const here = (path) => new URL(path, import.meta.url)
const records = JSON.parse(readFileSync(here('after.json'), 'utf8'))
const skipped = [],
  rows = []
const round = (n) => +n.toFixed(3)
const names = (g) => g.events.map((e) => e.type)
function mode(g) {
  return g.rail >= 0
    ? 'rail'
    : g.ride?.kind ||
        (g.overclock && 'overclock') ||
        (g.glide && 'glide') ||
        (g.split && 'split') ||
        (g.chase.active && 'chase') ||
        (g.tunnel && 'tunnel') ||
        (g.boss.active && 'boss')
}
function foot(g, k) {
  const s = g.tops.find((s) => s.id === g.ground)
  return {
    k,
    id: g.ground,
    x: g.p.x,
    y: g.p.y,
    z: g.p.z,
    moving: g.lifts.includes(s) || g.moving.includes(s),
    mech: s?.mech?.kind,
    slide: !!g.slide,
    speed: g.currentSpeed,
    lanes: g.lanes,
    boost: g.warpPopBoost > 0,
  }
}
function survey(id, tag, tape, ref) {
  const g = new Game(id),
    list = []
  let src,
    pending,
    press = -Infinity,
    pre = true,
    boss,
    first
  function skip(reason) {
    skipped.push({ id, tag, launch: pending.launch, reason, from: pending.src?.id })
    pending = undefined
  }
  for (const [k, input] of tape.entries()) {
    if (input.jump) press = k
    if (pre && g.ground) src = foot(g, k)
    const special = mode(g)
    g.step(input)
    if (names(g).includes('dome')) boss ??= round(g.tick / HZ)
    if (names(g).includes('strike')) first ??= round(g.tick / HZ)
    if (!pre) continue
    const events = names(g)
    if (events.includes('jump')) {
      if (pending) skip('second launch')
      pending = { id, tag, src, press, launch: k, begin: Math.max(0, Math.min(press - 12, src?.k ?? k)) }
      if (special || !src || k - src.k > 12 || k - press >= 14) skip(special || 'untraced source')
    }
    if (pending) {
      const interrupt = events.find((e) => ['recover', 'spring', 'shuffle'].includes(e)) || mode(g)
      if (interrupt) skip(interrupt)
      else if (g.ground) {
        list.push({ ...pending, dst: foot(g, k + 1) })
        pending = undefined
      }
    }
    if (g.boss.active) pre = false
  }
  assert(
    boss === ref.bossAt &&
      first === ref.firstHitAt &&
      g.finished &&
      g.lanes === 32 &&
      g.tick === ref.ticks &&
      g.recoveries === ref.falls,
    id + ' ' + tag + ' tape mismatch',
  )
  return list
}
// Append a floor after all stock surfaces so equal-height real decks win ties.
// Only the local clone can see it. No change to shared course or forecast data.
const stock = Object.getOwnPropertyDescriptor(Game.prototype, 'tops').get
function addFloor(g, a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  const bridge = rect(
    'auditFloor',
    (a.x + b.x) / 2,
    (a.z + b.z) / 2,
    a.y,
    Math.abs(dx) + 6,
    Math.max(1, Math.abs(dz)),
  )
  if (Math.abs(dz) > 1)
    shape(
      bridge,
      [
        [(-Math.sign(dz) * dx) / 2, 6],
        [(Math.sign(dz) * dx) / 2, 6],
      ],
      true,
    )
  Object.defineProperty(g, 'tops', {
    get() {
      return [...stock.call(this), bridge]
    },
  })
}
function trial(seed, tape, plan, kind) {
  const { src: a, dst: b, press, begin } = plan
  const g = clone(seed)
  const dx = b.x - a.x,
    dz = b.z - a.z,
    len = Math.hypot(dx, dz)
  const filled = kind === 'fill',
    walk = filled || kind === 'walk'
  const shift = kind === 'early' ? -12 : kind === 'late' ? 12 : 0
  const start = press + shift
  if (start < 0) return { result: 'outside' }
  let floorTicks = 0,
    air = 0,
    takeoff,
    landed,
    first,
    visits = [],
    events = []
  let prev = g.ground
  function stop(result, k) {
    return {
      result,
      k,
      delta: k - b.k,
      lanes: g.lanes,
      speed: round(g.currentSpeed),
      flow: round(g.flow),
      dx: round(g.p.x - b.x),
      dz: round(g.p.z - b.z),
      air,
      floorTicks,
      takeoff,
      landed,
      visits,
      events,
    }
  }
  for (let k = begin; k < Math.min(tape.length, b.k + 36); k++) {
    if (filled && k === a.k) addFloor(g, a, b)
    const i = tape[k]
    let input = i
    if (kind !== 'base' && k >= Math.min(press, start)) {
      input = {
        ...i,
        jump: !walk && k === start,
        jumpHeld: !walk && k >= start && !!tape[k - shift]?.jumpHeld,
      }
    }
    g.step(input)
    if (k < Math.min(a.k, start, press)) continue
    const ns = names(g)
    for (const n of ns) if (!['jump', 'land', 'slide'].includes(n)) events.push(n)
    if (ns.includes('recover')) return stop('recover', k + 1)
    if (ns.includes('jump') && k >= Math.min(press, start)) takeoff = k

    if (g.ground === 'auditFloor') floorTicks++
    if (k >= a.k && !g.ground) air++
    if (prev !== g.ground && g.ground) visits.push(g.ground)
    prev = g.ground
    if (mode(g)) return stop(mode(g), k + 1)
    if (ns.includes('spring')) return stop('spring', k + 1)
    if (!walk && takeoff !== undefined && g.ground && !first) {
      first = g.ground
      landed = k + 1
      if (first !== b.id) return stop('other', k + 1)
    }
    if (k < a.k || g.ground !== b.id) continue
    if (!walk) {
      if (first) return stop('hit', k + 1)
    } else if ((g.p.x - b.x) * dx + (g.p.z - b.z) * dz >= -0.18 * len || g.ascending)
      return stop('hit', k + 1)
  }
  return stop(takeoff === undefined && !walk ? 'no launch' : 'miss', b.k + 36)
}
function inspect(g, tape, p) {
  const { src: a, dst: b } = p
  const r = { ...p }
  for (const kind of ['base', 'walk', 'fill', 'early', 'late']) r[kind] = trial(g, tape, p, kind)
  assert(
    r.base.result === 'hit' &&
      r.base.k === b.k &&
      r.base.dx === 0 &&
      r.base.dz === 0 &&
      r.base.lanes === b.lanes,
    JSON.stringify(r),
  )
  const { fill: f, walk: w, base, early, late } = r
  const intact = (t) => t.lanes >= base.lanes && !t.events.some((e) => ['loss', 'overheat'].includes(e))
  const arrival = (t) => t.result === 'hit'
  const differences = base.events.filter((e) => !f.events.includes(e))
  assert(w.takeoff === undefined && f.takeoff === undefined)
  r.extra = f.events.filter((e) => !base.events.includes(e))
  r.rise = round(b.y - a.y)
  r.lost = differences
  r.vote =
    a.id === b.id
      ? 'same deck'
      : arrival(w)
        ? intact(w)
          ? 'walkable'
          : 'walk cost'
        : Math.abs(r.rise) > 0.3
          ? 'height'
          : a.slide || b.slide
            ? 'slide'
            : !arrival(f) || !f.floorTicks
              ? 'unresolved'
              : !intact(f) || differences.length || r.extra.length
                ? 'event'
                : a.moving || b.moving || a.mech || b.mech
                  ? 'mechanism'
                  : !arrival(early) || !arrival(late)
                    ? 'timing'
                    : f.air > 0 ||
                        Math.abs(f.delta) > 12 ||
                        Math.abs(f.speed - base.speed) > 1 ||
                        Math.abs(f.dx) > 1 ||
                        Math.abs(f.dz) > 1
                      ? 'line'
                      : 'review'
  return r
}
for (const id of levels)
  for (const tag of ['ordinary', 'fast']) {
    const ref = records[id][tag]
    const tape = [...decode(ref.tape)]
    const plans = survey(id, tag, tape, ref)
    const prior = rows.length
    const g = new Game(id)
    for (const [k, input] of tape.entries()) {
      for (const p of plans.filter((p) => p.begin === k)) rows.push(inspect(g, tape, p))
      g.step(input)
      if (g.boss.active) break
    }
    assert.equal(rows.length - prior, plans.length)
  }
const counts = (arr, key) =>
  Object.fromEntries(
    [...new Set(arr.map((x) => x[key]))].map((n) => [n, arr.filter((x) => x[key] === n).length]),
  )
console.log(rows.length, counts(rows, 'vote'), counts(skipped, 'reason'))
writeFileSync(
  here('jumps.json'),
  JSON.stringify({ rows, skipped }, (_, v) => (typeof v === 'number' ? round(v) : v)) + '\n',
)
const cross = rows.filter((r) => r.src.id !== r.dst.id)
const unique = (rs) => new Set(rs.map((r) => r.id + '/' + r.src.id + '/' + r.dst.id)).size
const hits = (rs, key) => rs.filter((r) => r[key].result === 'hit').length
const recovered = (rs) => rs.filter((r) => r.walk.result === 'recover').length
const filled = (rs) =>
  rs.filter((r) => r.walk.result !== 'hit' && r.fill.result === 'hit' && r.fill.floorTicks)
const review = cross.filter((r) => r.vote === 'review')
const fmt = (o) =>
  Object.entries(o)
    .map(([k, v]) => v + ' ' + k)
    .join(', ')
const pct = (n, total) => n + ' / ' + total + ' (' + Math.round((100 * n) / total) + '%)'
const mean = (rs, fn) => round(rs.reduce((a, r) => a + fn(r), 0) / Math.max(1, rs.length))
const at = (r) => ((r.launch + 1) / HZ).toFixed(3)
const pair = (r) => r.src.id + ' → ' + r.dst.id
const report = []
const line = (...s) => report.push(...s, '')
function table(head, body) {
  report.push('| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |')
  for (const cells of body) report.push('| ' + cells.join(' | ') + ' |')
  report.push('')
}
line('# Which jumps change the run?')
line(
  'Rebuild with `node output/gauntlet/jumps.mjs` from the matching game checkout. [Inputs](after.json) · [Trial details](jumps.json). All ' +
    levels.length * 2 +
    ' baseline tapes reproduced boss entry, first hit, recoveries, finish tick and 32 lanes at the finish. Each local baseline also reproduced its exact target, tick, lane count and landing position to the millimetre.',
)
line(
  'The pilot made **' +
    cross.length +
    ' deck transfers across ' +
    unique(cross) +
    ' different city and deck pairs**. Without Jump on the original course, ' +
    hits(cross, 'walk') +
    ' reached the landing station. ' +
    recovered(cross) +
    ' triggered recovery. The remaining ' +
    (cross.length - hits(cross, 'walk') - recovered(cross)) +
    ' changed mode or missed the local target. A temporary bridge restored ' +
    filled(cross).length +
    ' missed transfers with actual foot contact on the added floor.',
)
line('## First cuts to try')
if (!review.length)
  line(
    'The [five trial joins](gap-trial.md) are now walkable. Both recordings are unchanged inputs, so some pilots still jump from old habits. No further pair met all filters. A failed trial with fixed inputs is not evidence that a jump is fun.',
  )
else {
  line(
    '**' +
      unique(review) +
      ' pairs merit a playable comparison.** On ' +
      review.length +
      ' approaches the runner used the bridge, stayed grounded, kept at least the recorded crew and saw the same set of event types apart from jump, land and slide. Both timing probes also landed on the original deck. These are possible filler gaps. Each jump still adds some flow. The mean advantage at landing was ' +
      mean(review, (r) => r.base.flow - r.fill.flow) +
      ' on a 0–1 scale. Check how that changes the following approach before connecting the decks.',
  )
  table(
    [
      'City',
      'Decks',
      'Route',
      'Launch s',
      'Live without Jump',
      'On bridge s',
      'Arrival Δ ms',
      'Speed Δ m/s',
      'Flow Δ',
    ],
    review.map((r) => [
      r.id,
      pair(r),
      r.tag,
      at(r),
      r.walk.result,
      round(r.fill.floorTicks / HZ),
      Math.round((1000 * r.fill.delta) / HZ),
      round(r.fill.speed - r.base.speed),
      round(r.fill.flow - r.base.flow),
    ]),
  )
  line(
    'Try the transitions flagged on both tapes first. Check for shared approaches before treating a second observation as independent evidence. The signs in the table are bridge minus original jump.',
  )
  if (
    cross.some(
      (r) =>
        r.id === 'hopper' &&
        pair(r) === 'sprint → dispatch' &&
        r.tag === 'ordinary' &&
        r.late.result === 'recover',
    )
  )
    line(
      'Hopper’s sprint → dispatch also has an ordinary run where a late press led to recovery. Keep the timing challenge in mind.',
    )
}
if (cross.some((r) => r.id === 'volta' && pair(r) === 'pin3 → sync' && r.extra.includes('memoryShield')))
  line(
    'Volta’s pin3 → sync awards a memory shield on the bridge. That changes the stakes even though the runner arrives on time.',
  )
line('## Timing and crew')
line(
  'At 100 ms early, ' +
    pct(hits(cross, 'early'), cross.length) +
    ' still landed first on the same deck. At 100 ms late, ' +
    pct(hits(cross, 'late'), cross.length) +
    ' did. The groups below overlap. They describe recorded approaches, including the pilot’s chosen steering and Gather. They do not isolate the effect of warp size or speed.',
)
const summarize = ([label, rs]) => [
  label,
  rs.length,
  unique(rs),
  hits(rs, 'walk'),
  recovered(rs),
  hits(rs, 'fill'),
  filled(rs).length,
  hits(rs, 'early'),
  hits(rs, 'late'),
  rs.filter((r) => r.vote === 'review').length,
]
table(
  [
    'Sample',
    'Transfers',
    'Pairs',
    'Walk hit',
    'Walk recovery',
    'Fill hit',
    'Restored',
    'Early hit',
    'Late hit',
    'Review',
  ],
  [
    ['All', cross],
    ...['ordinary', 'fast'].map((tag) => [tag, cross.filter((r) => r.tag === tag)]),
    ['Under 32', cross.filter((r) => r.src.lanes < 32)],
    ['32 lanes', cross.filter((r) => r.src.lanes === 32)],
    ['Pop boost', cross.filter((r) => r.src.boost)],
    ['No Pop boost', cross.filter((r) => !r.src.boost)],
    ...levels.map((id) => [id, cross.filter((r) => r.id === id)]),
  ].map(summarize),
)
line('## What the simulation tests')
line(
  '1. Replay every pre-boss jump event to first ground contact. Track the last supported frame, including coyote time, and the press that caused a buffered takeoff. Branch from the real approach with the pilot’s game clone. Preserve all movement, braking and Gather inputs.',
  '2. Suppress Jump and its hold until the local trial ends. Repeat with a temporary six-metre-wide strip along the chord from last support to recorded landing, level with last support. Near sideways transfers use a rectangle spanning the endpoints. Only this clone sees the new collision surface. Real equal-height decks take priority.',
  '3. A run counts on the original destination at or past the recorded landing plane along the chord, allowing 18 cm or entry into the elevator. Stop on recovery, another traversal mode, or 300 ms after the original touchdown. Walking can include a drop or intermediate platform. A missed run establishes a local need for Jump with these controls. A rise over 30 cm, drop, moving platform, or different line can defeat a flat bridge.',
  '4. On unmodified terrain, shift the press and held-input sequence by 12 ticks each way, suppressing extra presses. A timing hit means first ground contact after a launch was the original destination. Buffering can absorb an early press. It may also change the takeoff deck. These probes cannot establish the full timing window.',
)
line('## Reading the ledger')
line(
  '**Walkable** reaches the same station without Jump. **Walk cost** also reaches it but has fewer lanes or a loss or overheat event. **Height** marks over 30 cm of vertical change after a failed walk. **Slide** and **unresolved** need a different connection or steering test. **Event** marks a difference in crew safety or event types. **Mechanism** crosses moving or mechanical ground. **Timing** missed at least one shifted press. **Line** changed airtime or missed the comparison tolerances. **Review** passes every preceding check and remains within 100 ms, 1 m/s and 1 m per horizontal axis of the recorded landing. These are screening thresholds. Only playtesting can judge rhythm, readability and physical pleasure.',
)
line(
  'Counts by primary label are ' +
    fmt(counts(cross, 'vote')) +
    '. Another ' +
    (rows.length - cross.length) +
    ' normal jumps returned to their own deck. The JSON includes those trials and lists ' +
    skipped.length +
    ' interrupted or special launches separately (' +
    fmt(counts(skipped, 'reason')) +
    '). Untaken branches, boss combat, camera visibility and downstream effects are outside this sample.',
)
line(
  'Each row gives the route, launch time, source and destination, height difference, crew on the original landing, and the outcomes. Floor counts ticks on the added deck at ' +
    HZ +
    ' Hz. Early and late describe first contact. Other means another deck. A miss means the target was absent at the deadline.',
)
for (const id of levels) {
  line('### ' + id[0].toUpperCase() + id.slice(1))
  table(
    ['Route', 'Time s', 'Transfer', 'Rise m', 'Crew', 'Walk', 'Fill', 'Floor', 'Early', 'Late', 'Read'],
    cross
      .filter((r) => r.id === id)
      .map((r) => [
        r.tag,
        at(r),
        pair(r),
        r.rise,
        r.base.lanes,
        r.walk.result,
        r.fill.result,
        r.fill.floorTicks,
        r.early.result,
        r.late.result,
        r.vote,
      ]),
  )
}
writeFileSync(here('jumps.md'), report.join('\n'))
