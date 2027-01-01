import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { HZ } from '../src/course.ts'
import { sampleInterval } from '../src/sim.ts'
import { revealTicks } from '../src/chase.ts'
import { courses, levels } from '../src/levels.ts'
import { decode, Storage } from '../src/save.ts'
import { Demonstration, readLesson, Student } from '../src/student.ts'
import { frames } from './routes.ts'
import routes from './pilot/routes.json' with { type: 'json' }
const { blackwell, rail } = routes

function saves(t: TestContext) {
  const values = new Map<string, string>()
  const localStorage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  }
  const descriptors = Object.getOwnPropertyDescriptors(globalThis)
  for (const [key, value] of Object.entries({ window: { localStorage }, localStorage })) {
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (descriptors[key]) Object.defineProperty(globalThis, key, descriptors[key])
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  return values
}

function legacy(script: string, sm?: string) {
  const demo = new Demonstration()
  for (const input of frames(script)) demo.record(input)
  return { chunks: demo.chunks, sm, layout: 20, version: 7, reached: 1, ticks: 1, lanes: 1, passed: true }
}

const hopper = 'brrrr.student.hopper.acts1'
test('race HUD defaults to Clean and only restores supported modes', (t) => {
  const values = saves(t)
  const storage = new Storage()
  assert.equal(storage.settings.hud, 'Clean')
  for (const hud of ['Medal chase', 'Original'] as const) {
    storage.settings.hud = hud
    storage.writeSettings()
    assert.equal(new Storage().settings.hud, hud)
  }
  values.set('brrrr.warp.settings', JSON.stringify({ hud: 'unknown', hints: false }))
  storage.readSettings()
  assert.equal(storage.settings.hud, 'Clean')
  assert.equal(storage.settings.hints, false)
})

test('Gather toggles by default for returning players and remembers an explicit hold preference', (t) => {
  const values = saves(t)
  values.set('brrrr.warp.settings', JSON.stringify({ gatherToggle: false }))
  const storage = new Storage()
  assert.equal(storage.settings.holdGather, false)
  storage.settings.holdGather = true
  storage.writeSettings()
  assert.equal(new Storage().settings.holdGather, true)
})

test('NVLink ghosts keep steering offsets on the new bends and only move once', (t) => {
  const values = saves(t)
  // Each ghost is steering up at the midpoint. The spawn sample must stay put.
  for (const [level, z, x, y, newX, newY] of [
    ['volta', 13300, 0, 1645, 0, 3045],
    ['maxwell', 18700, -300, 945, 200, 245],
    ['turing', 28200, -200, 2345, 900, 2345],
  ] as const) {
    const key = 'brrrr.warp.best.' + level + '.acts1'
    const original = JSON.stringify({ ticks: 16, lanes: 28, trace: [0, 0, 0, x, z, y] })
    values.set(key, original)
    const storage = new Storage()
    storage.level = level
    const moved = { ticks: 16, lanes: 28, trace: [0, 0, 0, newX, z, newY] }
    assert.deepEqual(storage.best, moved)
    assert.equal(values.get(key), original)
    const improved = { ...moved, lanes: 32 }
    assert.ok(storage.submit(improved))
    assert.deepEqual(new Storage().records[level], improved)
  }
})

test('version two ghosts follow the new sightlines and the map rename never moves an orbital ghost', () => {
  for (const [level, z, x, y, newX, newY] of [
    ['volta', 13300, 0, 3045, 0, 3045],
    ['maxwell', 18700, 500, 2245, 200, 245],
    ['turing', 28200, 1200, 2345, 900, 2345],
    ['blackwell', 21700, 0, 4000, 0, 4000],
  ] as const) {
    const raw = { ticks: 8, lanes: 32, trace: [x, z, y] }
    const trace = [newX, z, newY]
    assert.deepEqual(decode(JSON.stringify({ ...raw, nvlink: 2 }), level)?.trace, trace)
    assert.deepEqual(decode(JSON.stringify({ ...raw, trace, nvlink: 3 }), level)?.trace, trace)
    if (level === 'blackwell') assert.deepEqual(decode(JSON.stringify(raw), level), raw)
  }
})

test('a legacy demonstration and its SM copy validate once and retain their generations', (t) => {
  const values = saves(t)
  values.set(hopper, JSON.stringify(legacy(rail)))
  values.set(hopper + '.02', JSON.stringify({ ...legacy(rail, '02'), version: 4 }))
  const step = t.mock.method(Student.prototype, 'step')
  const first = new Storage()
  assert.equal(first.plan?.passed, true)
  assert.equal(first.plan?.sm, '02')
  assert.equal(first.plan?.lanes, 32)
  assert.ok(Math.abs(first.plan!.ticks - frames(rail).length) <= 4)
  assert.equal(first.plan?.version, 7)
  assert.equal(first.paths.hopper.get('02')?.version, 4)
  assert.equal(step.mock.callCount(), first.plan?.ticks)
  const reload = new Storage()
  assert.deepEqual(reload.plan, first.plan)
  assert.equal(step.mock.callCount(), first.plan?.ticks)
  values.delete(hopper + '.02')
  assert.equal(new Storage().paths.hopper.get('02')?.passed, true)
})

const oldSplit = routes.splitRun.replace('96 a,1 dgb,50 dg,45,36 wt', '161 a,1 dgb,74 dg,143,36 wt')

test('08 retimes the old Warp Split controls without dropping the rest of the race', (t) => {
  const values = saves(t)
  assert.notEqual(oldSplit, routes.splitRun)
  const saved = { ...legacy(oldSplit, '02'), layout: 50 }
  values.set(hopper, JSON.stringify(saved))
  const plan = new Storage().plan!
  assert.ok(plan.passed)
  assert.equal(plan.version, saved.version)
  assert.equal(plan.ticks, frames(routes.splitRun).length)
  assert.equal(plan.lanes, 32)
  assert.deepEqual(plan.chunks.slice(-10), saved.chunks.slice(-10))
  const student = new Student('hopper', plan)
  let hits = 0
  for (let i = 0; i < plan.ticks; i++) {
    student.step()
    if (student.game.split) hits = student.game.split.hits
  }
  assert.equal(hits, 3)
  assert.ok(student.game.finished)
  assert.deepEqual(new Storage().plan, plan)
})

test('moving the split pad rechecks the old approach and keeps a working Hopper lesson', (t) => {
  const values = saves(t)
  const left = oldSplit.replace('49 wdg,35 wg,1 jg,161 a', '61 wag,53 wg,1 jg,131 a')
  assert.notEqual(left, oldSplit)
  const split = { ...legacy(left, '02'), layout: 33 }
  const other = { ...legacy(rail, '02'), layout: 33 }
  values.set(hopper, JSON.stringify(split))
  values.set(hopper + '.02', JSON.stringify(other))
  const storage = new Storage()
  assert.ok(storage.plan?.passed)
  assert.deepEqual(storage.plan.chunks, other.chunks)
  assert.ok(Math.abs(storage.plan.ticks - frames(rail).length) <= 4)
  const saved = readLesson(values.get(hopper)!)
  assert.equal(saved?.passed, false)
  assert.deepEqual(saved?.chunks, split.chunks)
})

test('old success flags cannot start a race or alter the saved ghost, medals or settings', (t) => {
  const values = saves(t)
  const prior = new Storage()
  prior.submit({ ticks: 4, lanes: 32, trace: [0, 0, 0] }, 15)
  prior.settings.muted = true
  prior.writeSettings()
  const records = [...values]
  const stale = legacy('100 w', '02')
  values.set(hopper, JSON.stringify(stale))
  values.set(hopper + '.02', JSON.stringify({ ...stale, layout: 6 }))
  assert.equal(new Student('hopper', stale).racing, false)
  assert.equal(readLesson(values.get(hopper)!)?.passed, false)
  const first = new Storage()
  assert.equal(first.plan?.passed, false)
  assert.equal(first.paths.hopper.size, 0)
  assert.deepEqual(first.plan?.chunks, stale.chunks)
  assert.ok(first.plan!.ticks > stale.ticks)
  assert.equal(JSON.parse(values.get(hopper + '.02')!).passed, false)
  const step = t.mock.method(Student.prototype, 'step')
  const reload = new Storage()
  assert.equal(step.mock.callCount(), 0)
  assert.deepEqual(reload.plan, first.plan)
  assert.deepEqual(reload.best, prior.best)
  assert.deepEqual(reload.goals('hopper'), prior.goals('hopper'))
  assert.equal(reload.settings.muted, true)
  for (const [key, value] of records) assert.equal(values.get(key), value)
})

test('an obsolete preferred route falls back to a passing SM and cannot run as reserve', (t) => {
  const values = saves(t)
  const model = 'brrrr.student.blackwell.acts1'
  values.set(model, JSON.stringify(legacy('100 w', '32')))
  values.set(model + '.32', values.get(model)!)
  values.set(model + '.31', JSON.stringify({ ...legacy(blackwell, '31'), layout: 54 }))
  values.set('brrrr.plan.blackwell.acts1', JSON.stringify('32'))
  for (const storage of [new Storage(), new Storage()]) {
    storage.level = 'blackwell'
    assert.equal(storage.plan?.sm, '31')
    assert.ok(storage.plan?.passed)
    assert.ok(Math.abs(storage.plan.ticks - frames(blackwell).length) <= 4)
    assert.equal(storage.reserve, undefined)
    assert.deepEqual([...storage.paths.blackwell.keys()], ['31'])
  }
})

test('current demonstrations store Gather and brake independently, older ones retain their pace', () => {
  const demo = new Demonstration()
  demo.record({ gather: true })
  demo.record({ brake: true })
  demo.record({ gather: true, brake: true })
  const saved = { ...legacy('1 w'), chunks: demo.chunks, sm: '02', layout: 13 }
  assert.deepEqual(
    readLesson(JSON.stringify(saved))?.chunks.map((chunk) => chunk[4]),
    [2, 4, 6],
  )
  const old = { ...legacy('1 wg,1 wjg'), layout: 12 }
  assert.deepEqual(
    readLesson(JSON.stringify(old))?.chunks.map((chunk) => chunk[4]),
    [6, 7],
  )
})

test('an existing B binding never engages the new brake with Gather', (t) => {
  const values = saves(t)
  values.set('brrrr.warp.settings', JSON.stringify({ keys: { gather: 'KeyB' } }))
  const { keys } = new Storage().settings
  assert.equal(keys.gather, 'KeyB')
  assert.notEqual(keys.brake, keys.gather)
})

test('the three-act course keeps its records separate from the previous Blackwell run', (t) => {
  const values = saves(t)
  const key = 'brrrr.warp.best.blackwell.fabric1'
  const original = JSON.stringify({ ticks: 8, lanes: 32, trace: [0, 0, 0] })
  values.set(key, original)
  const storage = new Storage()
  storage.level = 'blackwell'
  assert.equal(storage.best, undefined)
  const run = { ticks: 16, lanes: 24, trace: [0, 0, 0, 325, 21000, 1750] }
  assert.ok(storage.submit(run))
  assert.equal(values.get(key), original)
  assert.deepEqual(new Storage().records.blackwell, run)
})

test('Adventure saves only consecutive clears, including Free Play records', (t) => {
  const values = saves(t)
  const practice = new Storage()
  practice.level = 'tesla'
  practice.submit({ ticks: 4, lanes: 32, trace: [0, 0, 0] })
  assert.equal(new Storage().adventureClears, 1)
  for (const [i, level] of levels.entries()) {
    if (!i) continue
    const storage = new Storage()
    assert.equal(storage.adventureClears, i)
    assert.deepEqual(
      levels.filter((id) => storage.canPlay(id)),
      levels.slice(0, i + 1),
    )
    storage.clearAdventure(levels[(i + 1) % levels.length])
    assert.equal(storage.adventureClears, i)
    storage.clearAdventure(level)
    storage.clearAdventure(level)
    assert.equal(storage.adventureClears, i + 1)
  }
  assert.equal(new Storage().adventureClears, levels.length)
  for (const broken of ['oops', '-1', '1.5', '13']) {
    values.set('brrrr.adventure.cleared', broken)
    assert.equal(new Storage().adventureClears, 1)
  }
})

test('unselected courses do not replay legacy lessons on startup', (t) => {
  const values = saves(t)
  const key = 'brrrr.student.blackwell.acts1'
  values.set(key, JSON.stringify(legacy('100 w', '32')))
  const step = t.mock.method(Student.prototype, 'step')
  const storage = new Storage()
  assert.equal(Boolean(storage.plan), false)
  assert.equal(step.mock.callCount(), 0)
  storage.level = 'blackwell'
  assert.equal(storage.plan?.passed, false)
  assert.ok(step.mock.callCount() > 0)
})

test('a stale tab keeps better records, Adventure clears and earned credits', (t) => {
  saves(t)
  const first = new Storage(),
    stale = new Storage()
  first.level = stale.level = 'tesla'
  const fast = { ticks: 8, lanes: 32, trace: [0, 0, 0] }
  first.submit(fast, 12)
  const score = first.highScore
  const grid = (ticks: number) => ({
    ticks,
    lanes: 64,
    blocks: ['91', '92'].map((sm) => ({ sm, lanes: 32, ticks, delay: 0 })),
  })
  first.submitGrid(grid(8))
  first.level = 'hopper'
  first.submit(fast)
  const initial = first.wallet.earn(5)
  first.saveWallet()
  assert.equal(stale.submit({ ...fast, ticks: 16, trace: [0, 0, 0, 325, 21000, 1750] }), false)
  assert.equal(stale.submitGrid(grid(16)), false)
  stale.refreshWallet()
  const extra = stale.wallet.earn(6)
  stale.saveWallet()
  const saved = new Storage()
  saved.level = 'tesla'
  assert.equal(saved.highScore, score)
  assert.deepEqual(saved.best, fast)
  assert.deepEqual(saved.grids.tesla, grid(8))
  assert.equal(saved.wallet.balance, initial + extra)
  assert.equal(saved.adventureClears, 2)
})

test('the winning demonstration also serves as its dock recording without a second copy', (t) => {
  const values = saves(t)
  const demo = new Demonstration()
  for (const input of frames(rail)) demo.record(input)
  demo.checkpoint = demo.ticks
  assert.ok(new Storage().teach(demo)?.passed)
  assert.ok(values.has(hopper))
  assert.equal(values.has(hopper + '.02'), false)
  assert.equal(new Storage().paths.hopper.get('02')?.passed, true)
})

test('Ampere keeps a faster slide record but only races a ghost that crossed the coils', (t) => {
  const values = saves(t)
  const coil = courses.ampere.terrain.find((s) => s.id === 'ampCatch')!
  const z = (coil.z + 10) * 100
  const finish = courses.ampere.finish * 100
  const old = { ticks: 16, lanes: 32, trace: [400, z, 450, 0, finish, 0] }
  values.set('brrrr.warp.best.ampere.acts1', JSON.stringify(old))
  const storage = new Storage()
  storage.level = 'ampere'
  assert.equal(storage.ghost, undefined)
  const fresh = { ticks: 24, lanes: 32, trace: [0, 0, 0, 400, z, (coil.y + 6) * 100, 0, finish, 0] }
  storage.submit(fresh)
  const reload = new Storage()
  reload.level = 'ampere'
  assert.deepEqual(reload.best, old)
  assert.deepEqual(reload.ghost, fresh)
})

for (const level of ['rubin', 'fermi', 'maxwell', 'pascal', 'ada'] as const)
  test(level + ' keeps the slide record but only races the new crossing', (t) => {
    const values = saves(t)
    const finish = courses[level].finish * 100
    const old = { ticks: 16, lanes: 32, trace: [400, 54000, 1500, 0, finish, 0] }
    const key = 'brrrr.warp.best.' + level + '.acts1'
    values.set(key, JSON.stringify(old))
    values.set(key + '.spillway', JSON.stringify(old))
    const load = () => {
      const storage = new Storage()
      storage.level = level
      return storage
    }
    const storage = load()
    assert.equal(storage.ghost, undefined)
    const fresh = { ticks: 24, lanes: 32, trace: [500, 53400, 1700, -500, 55200, 1500, 0, finish, 0] }
    storage.submit(fresh)
    assert.deepEqual(load().best, old)
    assert.deepEqual(load().ghost, fresh)
    const faster = { ...old, ticks: 15 }
    storage.submit(faster)
    assert.deepEqual(load().ghost, faster)
  })

for (const [level, offset] of [
  ['ada', -6000],
  ['tesla', 9900],
] as const) {
  test(level + ' keeps old records but races the best trace on the new layout', (t) => {
    const values = saves(t)
    const end = courses[level].finish * 100
    const old = { ticks: 8, lanes: 32, trace: [0, end + offset, 0] }
    values.set('brrrr.warp.best.' + level + '.acts1', JSON.stringify(old))
    const storage = new Storage()
    storage.level = level
    assert.equal(storage.ghost, undefined)
    const fresh = { ticks: 16, lanes: 32, trace: [0, 0, 0, 0, end - 25, 0] }
    storage.submit(fresh)
    const reload = new Storage()
    reload.level = level
    assert.deepEqual(reload.best, old)
    assert.deepEqual(reload.ghost, fresh)
    assert.ok(reload.full.has(level))
  })
}

test('a shorter course keeps earned time medals without awarding the old target on new runs', (t) => {
  const values = saves(t)
  for (const prior of [159, 160]) {
    values.clear()
    const old = {
      ticks: 160 * HZ,
      lanes: 32,
      trace: Array((3 * 160 * HZ) / sampleInterval).fill(0),
      courseRevision: 3,
    }
    values.set('brrrr.warp.best.hopper.acts1', JSON.stringify(old))
    values.set('brrrr.fastest.hopper.acts1', JSON.stringify(prior * HZ))
    const storage = new Storage()
    assert.equal(storage.goals('hopper')[2].earned, prior < 160)
    assert.equal(storage.ghost, undefined)
    storage.submit({ ticks: 110 * HZ, lanes: 8, trace: [] })
    const reload = new Storage()
    assert.equal(reload.fastest.hopper, 110 * HZ)
    assert.equal(reload.goals('hopper')[2].earned, prior < 160)
  }
})

test('layout 25 clears retain their timing with explicit brake taps when charging again', (t) => {
  const values = saves(t)
  // Remove only the single-tick boost cuts. Keep the sustained braking on the early jumps.
  const original = rail.replace(/\b1 ([a-z]*g[a-z]*)b(t?)(?=,|$)/g, '1 $1$2')
  assert.notEqual(original, rail)
  const prior = { ...legacy(original, '02'), layout: 25 }
  values.set(hopper, JSON.stringify(prior))
  const plan = new Storage().plan
  assert.ok(plan?.passed)
  assert.ok(Math.abs(plan.ticks - frames(rail).length) <= 4)
  assert.equal(plan.lanes, 32)
  assert.equal(plan.version, prior.version)
  assert.deepEqual(new Storage().plan, plan)
})

test('revision 4 distinguishes the two courses and preserves strict time and chain medals', (t) => {
  const values = saves(t)
  for (const [finish, seconds, combo] of [
    [897, 90, 18],
    [640, 56, 8],
  ]) {
    for (const earned of [true, false]) {
      values.clear()
      const ticks = seconds * HZ - Number(earned)
      const trace = Array(3 * Math.ceil(ticks / sampleInterval)).fill(0)
      trace[trace.length - 2] = finish * 100
      const record = { ticks, lanes: 32, trace, courseRevision: 4 }
      const key = 'brrrr.warp.best.hopper.acts1'
      values.set(key, JSON.stringify(record))
      values.set(
        key + '.city2',
        JSON.stringify({
          ...record,
          trace: trace.map((_, i) => (i % 3 === 1 ? courses.hopper.finish * 100 : 0)),
        }),
      )
      values.set('brrrr.chain.hopper.acts1', String(combo - Number(!earned)))
      const storage = new Storage()
      assert.equal(storage.ghost, undefined)
      assert.deepEqual(
        storage.goals('hopper').map((m) => m.earned),
        [true, earned, earned],
      )
      storage.submit({ ticks: HZ * 300, lanes: 1, trace: [] }, 1)
      assert.deepEqual(
        new Storage().goals('hopper').map((m) => m.earned),
        [true, earned, earned],
      )
    }
  }
})

test('layout 59 demonstrations retain the training generation after revalidation', (t) => {
  const values = saves(t)
  values.set(hopper, JSON.stringify({ ...legacy(rail, '02'), layout: 59 }))
  const plan = new Storage().plan
  assert.ok(plan?.passed)
  assert.equal(plan.layout, 66)
  assert.equal(plan.version, 7)
  assert.deepEqual(new Storage().plan, plan)
})
