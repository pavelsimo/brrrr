import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const root = resolve(process.env.ROOT ?? '.'),
  out = resolve(process.env.OUT ?? 'test-results/nvlink')
const ids = process.argv.length > 2 ? process.argv.slice(2) : ['volta', 'maxwell', 'turing', 'blackwell']
const clears = JSON.parse(readFileSync(root + '/tests/pilot/clears.json', 'utf8'))
const width = Number(process.env.WIDTH ?? 960),
  height = Math.round((width * 9) / 16)
const server = await createServer({
  root,
  cacheDir: resolve(out, '.vite'),
  server: { host: '127.0.0.1', hmr: false, watch: null, fs: { allow: [root, process.cwd()] } },
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=gl'] })
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => console.error(e))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 2300))
  })
  await page.route('**/proof.html', (r) => r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }))
  await page.goto(server.resolvedUrls.local[0] + 'proof.html')
  await page.exposeFunction('saveImage', (name, data) =>
    writeFileSync(out + '/' + name, Buffer.from(data.split(',')[1], 'base64')),
  )
  const device = await page.evaluate(
    async ({ low, reduced }) => {
      const [{ View }, { Game }, { Student }, { defaults }, { decode }, tunnel] = await Promise.all([
        import('./src/view.ts'),
        import('./src/sim.ts'),
        import('./src/student.ts'),
        import('./src/save.ts'),
        import('./tests/pilot/tape.ts'),
        import('./src/tunnel.ts'),
      ])
      const canvas = document.querySelector('canvas'),
        view = new View(canvas),
        gl = view.renderer.getContext(),
        info = gl.getExtension('WEBGL_debug_renderer_info')
      Object.assign(defaults, { low, reduced })
      view.resize(low)
      await view.load()
      view.wardrobe.wear('Classic', 'Classic')
      window.nv = { view, Game, Student, defaults, decode, canvas, gl, tunnel }
      return [gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), canvas.width, canvas.height]
    },
    { low: !!process.env.LOW, reduced: !!process.env.REDUCED },
  )
  console.log(device)
  for (const id of ids) {
    const begin = Date.now()
    mkdirSync(out + '/' + id, { recursive: true })
    const report = await page.evaluate(
      async ({ id, tape, reel, bonus, fps, startMode, labels, duration }) => {
        const { view: v, Game, Student, defaults, decode, canvas, gl, tunnel } = window.nv
        const s = new Student(id)
        await v.warm(id)
        const g = new Game(id),
          inputs = Array.from(decode(tape))
        let start,
          hit = 0,
          crate = 0,
          finished = 0
        if (startMode === 'checkpoint') {
          g.anchor = { ...g.course.tunnel.entry }
          g.recover()
          g.step({ z: 1 })
          start = 1
        } else {
          const scout = new Game(id)
          for (const a of inputs) {
            scout.step(a)
            if (scout.tunnel) {
              start = scout.tick
              break
            }
          }
          if (!start) throw Error('Missing entrance for ' + id)
        }
        const keyList = [],
          meta = [],
          shots = [],
          render = document.createElement('canvas'),
          ctx = render.getContext('2d')
        const W = (render.width = canvas.width),
          H = (render.height = canvas.height)
        const snap = (name, c = canvas) =>
          window.saveImage(id + '/' + name + '.jpg', c.toDataURL('image/jpeg', 0.955))
        let n = 0,
          prior,
          lastJump = -Infinity
        const mode = bonus ? 'boost' : 'mint'
        const draw = (u, key, jump) => {
          ctx.drawImage(canvas, 0, 0)
          ctx.save()
          ctx.scale(W / 960, H / 540)
          const color = mode === 'boost' ? '#ffcd56' : '#78ffe1'
          ctx.fillStyle = '#061320e6'
          ctx.beginPath()
          ctx.roundRect(16, 441, 928, 82, 18)
          ctx.fill()
          ctx.textBaseline = 'middle'
          ctx.fillStyle = '#f6fbff'
          ctx.font = '700 28px sans-serif'
          ctx.fillText(
            labels
              ? id[0].toUpperCase() + id.slice(1)
              : 'ABCD'[['volta', 'maxwell', 'turing', 'blackwell'].indexOf(id)],
            36,
            468,
          )
          ctx.font = '600 17px sans-serif'
          ctx.fillStyle = color
          ctx.fillText(
            finished ? (finished / 120).toFixed(2) + ' s  ✓' : mode === 'boost' ? 'GOLD' : 'MINT',
            37,
            499,
          )
          const knots = [
            ['A', 0, 1],
            ['W', 1, 0],
            ['S', 1, 1],
            ['D', 2, 1],
          ]
          ctx.font = '700 21px sans-serif'
          ctx.textAlign = 'center'
          for (const [ch, c, r] of knots) {
            const x = 732 + 43 * c,
              y = 446 + 37 * r,
              active = key.includes(ch)
            ctx.fillStyle = active ? color : '#273c50'
            ctx.beginPath()
            ctx.roundRect(x, y, 39, 33, 6)
            ctx.fill()
            ctx.fillStyle = active ? '#081520' : '#a2b3c2'
            ctx.fillText(ch, x + 19.5, y + 18)
          }
          ctx.font = '700 14px sans-serif'
          ctx.fillStyle = jump ? '#ffcd56' : '#273c50'
          ctx.beginPath()
          ctx.roundRect(867, 484, 63, 32, 6)
          ctx.fill()
          ctx.fillStyle = jump ? '#081520' : '#a2b3c2'
          ctx.fillText('JUMP', 898, 501)
          const t = Math.max(0, finished ? finished / 120 : u),
            scale = 62
          ctx.strokeStyle = '#52687a'
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.moveTo(185, 483)
          ctx.lineTo(708, 483)
          ctx.stroke()
          ctx.textAlign = 'left'
          ctx.font = '600 14px sans-serif'
          for (let i = 0; i < 9; i++) {
            const x = 185 + i * scale
            ctx.fillStyle = '#a5b8c5'
            ctx.fillText(i + 's', x, 503)
            ctx.fillRect(x, 479, 1, 7)
          }
          for (let i = 0; i < keyList.length; i++) {
            const [a, k] = keyList[i],
              b = keyList[i + 1]?.[0] ?? t
            if (a < 0 || b <= a || a > 8.5) continue
            const x = 185 + a * scale,
              w = Math.max(1, (b - a) * scale - 2)
            ctx.fillStyle = k === '·' ? '#89a4c4' : color
            ctx.fillRect(x, 479, w, 7)
            ctx.fillStyle = k === '·' ? '#b9cadb' : '#ffffff'
            ctx.font = 'bold 18px sans-serif'
            ctx.fillText(k === '·' ? (w > 75 ? 'Release' : '•') : k, x, 465, Math.max(14, w - 1))
          }
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(184 + t * scale, 452, 2, 38)
          ctx.restore()
        }
        const stride = 120 / fps
        for (let guard = 0; guard < start + duration * 120; guard++) {
          const run = g.tunnel
          const elapsed = g.tick - start
          if (elapsed >= duration * 120) break
          let a = inputs[g.tick] ?? {},
            key = ''
          if (run) {
            const wall = run.tube.walls[run.next]
            const hold =
              wall && (wall.kind === 'freight' || (wall.kind === 'helix' && wall.opening !== 'center'))
            const packet = wall && mode === 'boost' && (wall.express || hold || run.packet === run.next)
            const aim = wall && (packet ? wall.packet : tunnel.openings[wall.opening])
            a = { x: Math.sign(aim?.x ?? 0), z: Math.sign(aim?.y ?? 0), jump: run.loaded && !run.armed }
            if (a.jump) lastJump = g.tick
          } else if (g.tick >= start) {
            if (!finished) finished = elapsed
            a = { z: 1 }
          }
          key = (a.z > 0 ? 'W' : a.z < 0 ? 'S' : '') + (a.x > 0 ? 'D' : a.x < 0 ? 'A' : '')
          const u = elapsed / 120
          if (elapsed >= 0 && !finished && prior !== key) {
            prior = key
            keyList.push([u, key || '·'])
          }
          if (elapsed >= -120 && elapsed % stride === 0) {
            if (elapsed === -120 || g.tick === start) v.resetCamera = true
            v.last.set(g.p.x, g.p.y, -g.p.z)
            v.render(g, defaults, 1 / fps, 1, undefined, s)
            if (elapsed % 15 === 0 && elapsed >= -60) {
              const name = 'still-' + String(elapsed + 120).padStart(4, '0')
              await snap(name)
              shots.push(name)
              const { calls, triangles } = v.renderer.info.render
              meta.push([elapsed, calls, triangles])
            }
            if (reel && elapsed >= -60) {
              if (!finished || elapsed <= finished + 24) draw(u, finished ? '' : key, g.tick - lastJump < 18)
              await snap('clip-' + String(n++).padStart(4, '0'), render)
            }
          }
          g.step(a)
          for (const ev of g.events) {
            if (ev.type === 'crash' && run) hit++
            if (ev.type === 'peerCopy' && run) crate++
          }
        }
        return { id, start, hit, crate, finished, keyList, meta, shots, frames: n }
      },
      {
        id,
        tape: clears[id].tape,
        reel: !!process.env.REEL,
        bonus: !!process.env.BONUS,
        fps: Number(process.env.FPS ?? 24),
        startMode: process.env.START ?? '',
        labels: !process.env.BLIND,
        duration: Number(process.env.DURATION ?? 8),
      },
    )
    writeFileSync(out + '/' + id + '/run.json', JSON.stringify(report))
    delete report.meta
    delete report.shots
    console.log(report, Math.round((Date.now() - begin) / 100) / 10 + ' s')
    if (
      report.hit ||
      !report.finished ||
      report.crate !== (process.env.BONUS ? { volta: 4, maxwell: 5, turing: 6, blackwell: 5 }[id] : 0)
    )
      throw Error('Invalid run ' + id)
  }
} finally {
  await browser?.close()
  await server.close()
}
