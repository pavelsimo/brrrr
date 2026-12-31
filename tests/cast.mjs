// Fixed gameplay camera proofs for the cast. Use ROOT to sample a snapshot
// outside the working tree, OUT to keep runs separate, and REEL=1 for motion.
// OUT=test-results/cast node tests/cast.mjs [level...]
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import clears from './pilot/clears.json' with { type: 'json' }

const root = resolve(process.env.ROOT ?? '.')
const out = resolve(process.env.OUT ?? 'test-results/cast')
const reel = !!process.env.REEL
const bosses = !!process.env.BOSSES
const motion = !!process.env.MOTION
const signals = !!process.env.SIGNALS
const width = Number(process.env.WIDTH ?? 1280)
const portrait = !!process.env.PORTRAIT
const height = Math.round(width * (portrait ? 16 / 9 : 9 / 16))
const server = await createServer({ root, server: { host: '127.0.0.1', hmr: false, watch: null } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=gl'] })
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 800))
    }
  })
  await page.route('**/proof.html', (r) => r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }))
  await page.goto(server.resolvedUrls.local[0] + 'proof.html')
  await page.exposeFunction('saveImage', (name, data) =>
    writeFileSync(out + '/' + name, Buffer.from(data.split(',')[1], 'base64')),
  )
  const device = await page.evaluate(
    async ({ low, reduced, portrait }) => {
      const [{ View }, { Game }, { Student }, { defaults }, { decode }, T] = await Promise.all([
        import('./src/view.ts'),
        import('./src/sim.ts'),
        import('./src/student.ts'),
        import('./src/save.ts'),
        import('./tests/pilot/tape.ts'),
        import('./node_modules/three/build/three.module.js'),
      ])
      const canvas = document.querySelector('canvas'),
        view = new View(canvas)
      const gl = view.renderer.getContext(),
        info = gl.getExtension('WEBGL_debug_renderer_info')
      Object.assign(defaults, { low, reduced })
      view.touch = portrait
      view.resize(low)
      await view.load()
      view.wardrobe.wear('Classic', 'Classic')
      window.cast = { view, Game, Student, defaults, decode, canvas, gl, T }
      return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    },
    { low: !!process.env.LOW, reduced: !!process.env.REDUCED, portrait },
  )
  console.log(device)
  const ids = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(clears)
  for (const id of ids) {
    mkdirSync(out + '/' + id, { recursive: true })
    const meta = await page.evaluate(
      async ({ id, tape, bosses, reel, motion, signals }) => {
        const { view: v, Game, Student, defaults, decode, canvas, gl, T } = window.cast
        const s = new Student(id)
        await v.warm(id)
        if (id === 'hopper') await new Promise((r) => setTimeout(r, 500))
        let g
        const shot = (key, mask = false) =>
          window.saveImage(
            id + '/' + key + (mask ? '.png' : '.jpg'),
            canvas.toDataURL(mask ? 'image/png' : 'image/jpeg', 0.955),
          )
        const render = (reset = false) => {
          if (reset) v.resetCamera = true
          v.last.set(g.p.x, g.p.y, -g.p.z)
          v.render(g, defaults, 1 / 30, 1, undefined, s)
        }
        const result = { shots: {}, counts: {}, clips: [], bounds: {} }
        function record(key) {
          const { calls, triangles } = v.renderer.info.render
          result.counts[key] = { calls, triangles }
        }
        // A second pass draws only the character in flat ink. Preserve the
        // complete world matrix and the same camera as the first pass.
        const silhouettes = new T.Scene()
        silhouettes.matrixWorldAutoUpdate = false
        silhouettes.background = new T.Color(0xffffff)
        silhouettes.overrideMaterial = new T.MeshBasicMaterial({ color: 0 })
        const mask = document.createElement('canvas')
        mask.width = canvas.width
        mask.height = canvas.height
        const ctx = mask.getContext('2d', { willReadFrequently: true })
        async function isolate(key, objects) {
          const hidden = []
          for (const root of objects) {
            if (!root) throw Error('missing rig ' + id + '/' + key)
            root.traverseVisible((o) => {
              if (o.isSprite || o.material?.transparent || o.isLine) {
                hidden.push(o)
                o.visible = false
              }
            })
          }
          silhouettes.children = objects
          v.renderer.render(silhouettes, v.camera)
          ctx.drawImage(canvas, 0, 0)
          const { width: w, height: h } = canvas
          const data = ctx.getImageData(0, 0, w, h).data
          let minX = w,
            maxX = 0,
            minY = h,
            maxY = 0
          for (let i = 0; i < w * h; i++)
            if (data[i * 4] < 128) {
              const x = i % w,
                y = Math.floor(i / w)
              minX = Math.min(minX, x)
              maxX = Math.max(maxX, x)
              minY = Math.min(minY, y)
              maxY = Math.max(maxY, y)
            }
          if (maxX <= minX) throw Error('Empty silhouette ' + id + '/' + key)
          result.bounds[key] = [minX, minY, maxX - minX + 1, maxY - minY + 1]
          await shot(key + '-ink', true)
          const lights = []
          v.scene.traverseVisible((o) => {
            if (o.isLight) lights.push(o)
          })
          const children = v.scene.children
          const old = v.scene.background
          v.scene.background = new T.Color(0x10192c)
          v.scene.children = [...lights, ...objects]
          v.renderer.render(v.scene, v.camera)
          v.scene.children = children
          v.scene.background = old
          for (const o of hidden) o.visible = true
          await shot(key + '-solo', true)
        }
        // Pin the runner at a common viewing distance from each real spawn.
        // Use this for comparable scale even when the pilot takes another fork.
        if (!bosses) {
          g = new Game(id)
          const cast = [...g.course.enemies, ...g.course.foes]
          const extra = {
            tesla: ['scoreboard', 'leak'],
            ampere: ['scoreboard'],
            kepler: ['scoreboard'],
            fermi: ['scoreboard'],
            turing: ['interrupt'],
          }
          for (const kind of extra[id] ?? []) {
            const mark = g.course.foes.find((q) => q.kind === 'interrupt') ?? g.course.foes[0]
            cast.push({ kind, x: mark.x, y: mark.y, z: mark.z, summon: true })
          }
          for (const kind of new Set(cast.map((q) => q.kind))) {
            g = new Game(id)
            const { bots, foes } = g.encounters
            const spec = cast.find((q) => q.kind === kind && !q.wave) ?? cast.find((q) => q.kind === kind)
            if (spec.summon) {
              foes.list.length = 0
              foes.add(spec)
            }
            const index = bots.findIndex((b) => b.spec === spec)
            const unit =
              index >= 0 ? bots[index] : foes.list.find((f) => f.spec === spec || f.flight?.origin === spec)
            // Keep the entire dive formation, excluding distant instances
            // from the same multidraw when measuring the selected silhouette.
            foes.list = foes.list.filter((f) => f.spec === spec || f.flight?.origin === spec)
            g.tick = 590
            g.encounters.advance(g.tick, g.lifts)
            if (index < 0) {
              unit.seen = g.tick - 149
              unit.since = unit.seen
              if (kind === 'interrupt' || kind === 'conflict') unit.set('windup', g.tick - 36)
            }
            g.p = { x: unit.p.x - 3.5, y: spec.y, z: spec.z - 8.3 }
            const deck = g.course.terrain.find(
              (q) =>
                Math.abs(q.y - spec.y) < 0.2 &&
                Math.abs(q.z - spec.z) < (q.d ?? 10) / 2 + 1 &&
                Math.abs(q.x - spec.x) < (q.w ?? 10) / 2 + 1,
            )
            if (deck) {
              g.ground = deck.id
              g.anchor = deck
            }
            g.v.z = 11
            render(true)
            record(kind)
            const at = new T.Vector3(unit.p.x, unit.p.y + 1, -unit.p.z).project(v.camera)
            result.shots[kind] = {
              x: ((1 + at.x) * canvas.width) / 2,
              y: ((1 - at.y) * canvas.height) / 2,
              z: spec.z,
              summon: spec.summon,
            }
            await shot(kind)
            const t = v.threats
            const objects =
              index >= 0
                ? [v.actors.bots[index][Number(kind === 'collector')].g]
                : kind === 'scoreboard'
                  ? [t.guns.batch.rig]
                  : kind === 'miss'
                    ? [t.misses.rig.rig, t.misses.eyes]
                    : t.pool
                        .get(kind)
                        .filter((m) => m.root.visible && Math.abs(m.root.position.z + unit.p.z) < 0.1)
                        .map((m) => m.root)
            await isolate(kind, objects)
            if (motion) {
              g.v.z = 0
              if (index < 0) {
                for (const f of foes.list) {
                  f.seen = -1
                  f.since = 0
                  f.state = 'idle'
                }
                if (spec.wave) foes.armed.set(spec.wave, g.tick)
                if (kind === 'conflict') g.p.z = spec.z - 4.5
              }
              // Exercise the real patrol / threat state machines, even when
              // this tape takes a shortcut. Keep 07 stationary in these clips.
              for (let n = 0; n < 216; n++) {
                g.tick++
                g.encounters.advance(g.tick, g.lifts)
                foes.step(g, g.p)
                if (n % 4 === 0) {
                  render(!n)
                  await shot(kind + '-' + String(n / 4).padStart(2, '0'))
                }
              }
            }
          }
          // Launch from the actual wing pad. Follow an interceptor and the
          // paired gate guards at the end of the first flight.
          g = new Game(id)
          const path = g.paths[0]
          g.anchor = { ...path.from }
          g.p = { ...path.pad }
          g.ground = path.from.id
          g.step({ jump: true, gather: true })
          let drone = false,
            pair = false
          while (g.glide && !pair) {
            const flight = g.glide
            const d = flight.drones[0]
            if (!drone && g.tick > 1 && d.p.z - g.p.z < 6.2) {
              render(true)
              record('interceptor')
              await shot('interceptor')
              await isolate('interceptor', [v.glide.drones[0].root.children[0]])
              drone = true
            }
            if (flight.approach >= 0.816) {
              render(true)
              record('sentry')
              await shot('sentry')
              await isolate('sentry', v.glide.impact.root.children.slice(0, 2))
              pair = true
            }
            g.step({})
          }
          if (!pair || !drone) throw Error('Missing flight footage ' + id)
          if (motion) {
            const end = g.tick
            g = new Game(id)
            g.anchor = { ...path.from }
            g.p = { ...path.pad }
            g.ground = path.from.id
            g.step({ jump: true, gather: true })
            for (let n = 0; g.glide && g.tick < end + 48; n++) {
              if (n % 4 === 0) {
                render(!n)
                await shot('flight-' + String(n / 4).padStart(3, '0'))
              }
              g.step({})
            }
          }
        }
        const inputs = [...decode(tape)]
        g = new Game(id)
        // Select a real approach by distance, keeping the complete input tape unchanged.
        let first = 0,
          second = 0,
          third = 0,
          ko = 0,
          near = -1,
          score = Infinity,
          pursuit = 0,
          leave = 0
        // Find the cue from the simulation, then replay an uninterrupted
        // window around it so the footage includes the approach and release.
        const cues = new Map()
        for (const [j, i] of inputs.entries()) {
          g.step(i)
          const b = g.boss
          if (signals && !b.active) {
            if (!cues.has('pulse') && g.ride?.kind === 'pulse') cues.set('pulse', Math.max(0, j - 100))
            const c = g.chase.active
            if (
              id === 'ada' &&
              !cues.has('split') &&
              c?.shots.some((q) => q.z > g.p.z + 1 && q.z < g.p.z + 18)
            )
              cues.set('split', Math.max(0, j - 80))
            if (
              !cues.has('rush') &&
              g.encounters.foes.list.some(
                (f) => !f.dead && f.state === 'windup' && f.p.z > g.p.z && f.p.z < g.p.z + 16,
              )
            )
              cues.set('rush', Math.max(0, j - 84))
          }
          if (g.chase.active) {
            pursuit ||= j
            leave = j
          }
          if (b.active) {
            first ||= j
            if (b.act === 2) second ||= j
            if (b.act === 3) third ||= j
            if (b.defeated && b.contactAge >= 0) ko ||= j
          } else if (!first && !g.glide && !g.tunnel) {
            for (const f of [...g.encounters.bots, ...g.encounters.foes.list]) {
              if (f.dead || f.p.z < g.p.z + 4 || f.p.z > g.p.z + 11 || f.flight?.slot) continue
              const d =
                Math.hypot(f.p.x - g.p.x, f.p.y - g.p.y, f.p.z - g.p.z - 7) +
                (f.kind === 'scoreboard' || f.kind === 'interrupt' ? 0.05 : 1)
              if (d < score) {
                near = j
                score = d
              }
            }
          }
          if (g.finished) break
        }
        const marks = {
          opening: first + 84,
          summon: second + 175,
          final: third + 58,
          collapse: ko + 49,
          approach: near,
        }
        if (signals) {
          cues.set('arena', first + 12)
          Object.assign(marks, {
            lock: first + 149,
            late: first + 210,
            bright: first + 108,
            delivery: first + 32,
            curl: third + 98,
            loop: third + 77,
          })
          result.cues = Object.fromEntries(cues)
          // Stay at the first fence through one full off/warm/on cycle.
          const q = g.course.beams?.[0]
          if (q) {
            g = new Game(id)
            g.p = { x: q.x, y: q.y, z: q.z - 8 }
            g.v.z = 11
            for (let f = 0; f < 75; f++) {
              g.tick = 1800 + 150 - q.phase + 4 * f
              render(!f)
              await shot('fence-' + String(f).padStart(2, '0'))
            }
          }
        }
        if (pursuit) {
          marks.chase = pursuit + 61
          marks.escape = leave + 29
          await v.pursuers.get(id)?.ready
        }
        result.frames = marks
        const clips = [
          [near - 132, near + 60],
          [first - 50, first + 142],
          [second + 70, second + 214],
          [ko - 78, ko + 174],
        ]
        if (pursuit) clips.push([pursuit, pursuit + 192])
        const targets = new Map()
        if (reel) result.events = []
        if (reel)
          for (const [a, b] of clips) {
            result.clips.push([a, b])
            for (let j = a; j < b; j += 4) targets.set(j, 'frame-' + String(targets.size).padStart(3, '0'))
          }
        g = new Game(id, { bossIntro: true })
        let last = -1000
        for (const [j, i] of inputs.entries()) {
          g.step(i)
          if (reel && g.events.length && clips.some(([a, b]) => j >= a && j < b))
            result.events.push({ j, p: { ...g.p }, events: structuredClone(g.events) })
          while (g.boss.charging) {
            if ((g.boss.introAge - 1) % 4 === 0) {
              render(g.boss.introAge === 1)
              const frame = (g.boss.introAge - 1) / 4
              if (reel) await shot('intro-' + String(frame).padStart(2, '0'))
              if (frame === 24) {
                render(true)
                await shot('reveal')
                const roots = []
                v.hardware.get(id).root.traverseVisible((o) => {
                  if (o.name === id + 'Head') roots.push(o.parent)
                })
                await isolate('boss', roots)
              }
            }
            g.step()
          }
          for (const [label, start] of cues) {
            const frame = (j - start) / 4
            if (frame < 0 || frame >= 75 || !Number.isInteger(frame)) continue
            render(j - last > 8)
            last = j
            await shot(label + '-' + String(frame).padStart(2, '0'))
          }
          const key = Object.keys(marks).find((k) => marks[k] === j)
          if (key || targets.has(j)) {
            render(j - last > 8)
            last = j
            const video = targets.has(j) ? shot(targets.get(j)) : undefined
            if (key) {
              record(key)
              await shot(key)
            }
            await video
          }
          if (g.finished) break
        }
        if (!g.finished || gl.isContextLost()) throw Error('Replay failed ' + id)
        result.memory = { ...v.renderer.info.memory, programs: v.renderer.info.programs.length }
        result.name = g.boss.spec.name
        result.finish = [g.tick, g.lanes]
        return result
      },
      { id, tape: clears[id].tape, bosses, reel, motion, signals },
    )
    console.log(id, meta.name, meta.finish, meta.memory, meta.counts.opening)
    writeFileSync(out + '/' + id + '/run.json', JSON.stringify({ device, ...meta }, null, 2))
    if (errors.length) throw Error(errors[0])
  }
} finally {
  await browser?.close()
  await server.close()
}
