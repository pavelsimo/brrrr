import './style.css'
import { Clock, Game, throughput, type Input } from './sim.ts'
import { View } from './view.ts'
import { Storage, type Settings } from './save.ts'
import { Audio } from './audio.ts'
import { HZ } from './course.ts'
import { courses, levels, type Level } from './levels.ts'
import { Student, Demonstration, type Lesson } from './student.ts'
const el = (id: string) => document.getElementById(id)!
const storage = new Storage(),
  settings = storage.settings,
  audio = new Audio(),
  clock = new Clock()
const result = el('result') as HTMLDialogElement
const selector = el('courses') as HTMLDialogElement
let game = new Game(),
  student = new Student('hopper', storage.lessons.hopper),
  demo = new Demonstration()
const graduated = () => levels.filter((id) => storage.lessons[id]?.passed).length
const nextCourse = () => levels[(levels.indexOf(game.level) + 1) % levels.length]
const progress = (z: number, level: Level) =>
  Math.max(0, Math.min(99, Math.floor((100 * z) / courses[level].finish))) + '%'
function record(lesson: Lesson | undefined, level: Level) {
  if (!lesson) return 'New'
  return (
    'v' +
    lesson.version +
    ' · ' +
    (lesson.passed ? '✓ ' + (lesson.ticks / HZ).toFixed(2) + 's' : progress(lesson.reached, level))
  )
}
const lights = Array.from({ length: 32 }, () => el('grid').appendChild(document.createElement('i')))
const canvas = el('game') as HTMLCanvasElement
const menu = el('pauseMenu') as HTMLDialogElement
const keys = settings.keys
type Action = keyof Settings['keys']
let view: View
let pending: Input = {},
  held = new Set<string>(),
  padButtons: boolean[] = [],
  padActive = false
let rebinding: Action | null = null
let toastUntil = 0
let ready = false
const display = (code: string) => code.replace(/^Key|^Digit|Left$|Right$/g, '')
function controls() {
  const entries = padActive
    ? [
        ['L', 'Move'],
        ['A', 'Jump'],
        ['X', 'Gather'],
        ['Y', 'Restart'],
        ['Start', 'Pause'],
      ]
    : [
        ['WASD', 'Move'],
        [display(keys.jump), 'Jump'],
        [display(keys.gather), 'Gather'],
        [display(keys.restart), 'Restart'],
        ['L', 'Courses'],
      ]
  el('controls').replaceChildren()
  for (const [key, caption] of entries) {
    const node = document.createElement('div'),
      kbd = document.createElement('kbd')
    kbd.textContent = key
    node.append(kbd, caption)
    el('controls').append(node)
  }
  el('controls').hidden = !settings.hints
}
function refresh() {
  const c = game.course
  el('course').textContent = c.name
  el('pausedCourse').textContent = c.name
  el('routeTitle').textContent = c.title + ' · Enemies & powers'
  el('routeTip').textContent = c.tip
  el('version').textContent = '08  /  v' + (storage.lessons[game.level]?.version ?? 0)
  el('session').hidden = !storage.sessionOnly
  el('best').textContent = storage.best ? throughput(storage.best).toFixed(2) : '—'
  el('mute')
    .querySelector('use')!
    .setAttribute('href', settings.muted ? '#silent' : '#sound')
  el('mute').setAttribute('aria-label', settings.muted ? 'Unmute' : 'Mute')
  for (const k of ['low', 'reduced', 'muted', 'hints', 'ghost'] as const)
    (el(k) as HTMLInputElement).checked = settings[k]
  audio.mute(settings.muted)
}
function choose() {
  if (!ready || selector.open) return
  clear()
  audio.pause()
  el('count').textContent = graduated() + ' / 4 learned'
  const list = el('list')
  list.replaceChildren()
  levels.forEach((id, i) => {
    const button = document.createElement('button'),
      c = courses[id]
    button.style.setProperty('--chip', '#' + c.color.toString(16).padStart(6, '0'))
    button.innerHTML =
      '<kbd>' +
      (i + 1) +
      '</kbd><div><b>' +
      c.name +
      '</b><small>' +
      c.title +
      '</small></div><span>' +
      record(storage.lessons[id], id) +
      '</span>'
    button.onclick = () => restart(id)
    list.append(button)
  })
  selector.showModal()
  ;(list.children[levels.indexOf(game.level)] as HTMLButtonElement).focus()
}
function back() {
  selector.close()
  if (!menu.open && !result.open) {
    el('choose').blur()
    audio.unlock()
  }
}
selector.oncancel = (e) => {
  e.preventDefault()
  back()
}
el('choose').onclick = el('switch').onclick = el('browse').onclick = choose
el('back').onclick = back
el('next').onclick = () => restart(nextCourse())
function restart(level: Level = game.level) {
  if (selector.open) selector.close()
  if (!game.finished) storage.teach(demo)
  storage.level = level
  demo = new Demonstration()
  student = new Student(level, storage.lessons[level])
  clear()
  if (menu.open) menu.close()
  if (result.open) result.close()
  game = new Game(level)
  toastUntil = 0
  view.signal('recover', 0)
  view.flash = view.landTime = view.springTime = -99
  view.last.set(game.p.x, game.p.y, -game.p.z)
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  audio.unlock()
  refresh()
}
function finish() {
  const run = game.run,
    prev = storage.best
  const improved = storage.submit(run)
  const old = storage.lessons[game.level]
  const model = storage.teach(demo)!
  const count = graduated(),
    rival = student.game
  el('route').textContent = game.course.name + ' · ' + (game.route || game.course.title)
  el('verdict').textContent =
    count === 4 && !old?.passed ? '08 graduated!' : model !== old ? '08 leveled up!' : 'Run complete'
  el('report').textContent =
    'Lane 08  /  Model v' + model.version + ' · ' + (model === old ? 'Best kept' : 'Trained')
  el('validation').textContent = model.passed
    ? 'Cleared ' +
      game.course.name +
      ' in ' +
      (model.ticks / HZ).toFixed(2) +
      's with ' +
      model.lanes +
      ' lanes.'
    : 'Reached ' + progress(model.reached, game.level) + '. Show 08 a cleaner route.'
  el('chips').replaceChildren(
    ...levels.map((id) => {
      const chip = document.createElement('span')
      chip.classList.toggle('passed', !!storage.lessons[id]?.passed)
      chip.textContent = courses[id].name
      return chip
    }),
  )
  el('again').textContent = model.passed ? 'Race 08' : 'Train again'
  el('next').textContent = courses[nextCourse()].name + ' →'
  let race = ''
  if (old?.passed) {
    race = 'You beat 08'
    if (rival.finished)
      race =
        rival.tick === run.ticks ? 'Tied 08' : '08 won by ' + ((run.ticks - rival.tick) / HZ).toFixed(2) + 's'
  }
  el('score').innerHTML = throughput(run).toFixed(2) + ' <small>lanes/s</small>'
  const { smashed, rescued } = game.encounters
  el('stats').textContent = [
    demo.jumps + ' jumps',
    smashed + ' ' + (smashed === 1 ? 'bot' : 'bots') + ' smashed',
    rescued + ' rescued',
  ].join(' · ')
  el('math').textContent = run.lanes + ' lanes delivered in ' + (run.ticks / HZ).toFixed(2) + ' seconds'
  el('compare').textContent =
    (race ? race + ' · ' : '') +
    (improved ? 'New personal best' : 'Best · ' + throughput(prev!).toFixed(2) + ' lanes/s')
  refresh()
  clear()
  result.showModal()
}
el('restart').onclick = el('again').onclick = () => restart()
result.oncancel = (e) => {
  e.preventDefault()
  restart()
}
function bindings() {
  el('bindings').replaceChildren()
  for (const key of Object.keys(keys) as Action[]) {
    const label = document.createElement('label')
    label.textContent = key[0].toUpperCase() + key.slice(1)
    const b = document.createElement('button')
    b.textContent = rebinding === key ? 'Press a key…' : display(keys[key])
    b.onclick = () => {
      rebinding = key
      bindings()
    }
    label.append(b)
    el('bindings').append(label)
  }
}
function clear() {
  held.clear()
  pending = {}
  clock.fraction = 0
  rebinding = null
}
function pause() {
  if (selector.open || menu.open || result.open || !ready) return
  clear()
  audio.pause()
  bindings()
  menu.showModal()
}
function resume() {
  clear()
  menu.close()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  audio.unlock()
}
function mute() {
  el('mute').blur()
  settings.muted = !settings.muted
  storage.writeSettings()
  refresh()
}
el('menu').onclick = pause
el('resume').onclick = resume
el('mute').onclick = mute
menu.oncancel = (e) => {
  e.preventDefault()
  resume()
}
for (const k of ['low', 'reduced', 'muted', 'hints', 'ghost'] as const) {
  const toggle = el(k) as HTMLInputElement
  toggle.onchange = () => {
    settings[k] = toggle.checked
    storage.writeSettings()
    refresh()
    controls()
    if (k === 'low') view.resize(toggle.checked)
  }
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || !ready) return
  const code = e.code
  if (!rebinding && !e.repeat && !Object.values(keys).includes(code)) {
    if (code === 'KeyL') {
      selector.open ? back() : choose()
      return
    }
    if (/^Digit[1-4]$/.test(code)) {
      restart(levels[Number(code.at(-1)) - 1])
      return
    }
  }
  if (selector.open) return
  if (result.open) {
    if (!e.repeat && code === keys.restart) restart()
    return
  }
  if (menu.open && rebinding) {
    e.preventDefault()
    if (
      /^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ShiftRight|Backspace)$/.test(code) &&
      !/^(Key[WASDQL]|Digit[1-4])$/.test(code)
    ) {
      const existing = (Object.keys(keys) as Action[]).find((k) => keys[k] === code)
      if (existing) keys[existing] = keys[rebinding]
      keys[rebinding] = code
      storage.writeSettings()
    }
    rebinding = null
    bindings()
    controls()
    return
  }
  if (code === 'Escape') {
    e.preventDefault()
    if (!e.repeat) menu.open ? resume() : pause()
    return
  }
  if (menu.open) return
  if (e.target instanceof HTMLButtonElement && code === 'Space') return
  audio.unlock()
  if (padActive) {
    padActive = false
    controls()
  }
  if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault()
  if (e.repeat || held.has(code)) return
  held.add(code)
  if (code === keys.mute) mute()
  if (code === 'KeyQ') view.yaw = view.pitch = 0
  if (code === keys.restart) restart()
  if (code === keys.jump) pending.jump = true
})
window.addEventListener('pointerdown', () => {
  if (!menu.open && ready) audio.unlock()
})
window.addEventListener('keyup', (e) => held.delete(e.code))
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('resize', () => view?.resize(settings.low))
canvas.onpointerdown = (e) => {
  audio.unlock()
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId) || !ready) return
  view.yaw += e.movementX * 0.005
  view.pitch = Math.min(0.18, Math.max(-0.55, view.pitch - e.movementY * 0.004))
}
function poll(dt: number) {
  const pad = navigator.getGamepads?.().find((o) => o?.connected)
  const b = pad?.buttons.map((k) => k.pressed) ?? []
  const pressed = (n: number) => b[n] && !padButtons[n]
  if (selector.open) {
    const choices = Array.from(el('list').querySelectorAll('button'))
    const n = choices.indexOf(document.activeElement as HTMLButtonElement)
    if (pressed(1) || pressed(8)) back()
    else if (pressed(0)) choices[n]?.click()
    else if (pressed(12) || pressed(13)) choices[(n + (pressed(12) ? 3 : 1)) % 4].focus()
    padButtons = b
    return {}
  }
  if (pressed(8)) {
    choose()
    padButtons = b
    return {}
  }
  if (result.open) {
    if (pressed(2)) restart(nextCourse())
    else if (pressed(0) || pressed(3)) restart()
    padButtons = b
    return {}
  }
  if (!pad && padActive) {
    padActive = false
    controls()
  }
  if (pad && (b.some(Boolean) || pad.axes.some((a) => Math.abs(a) > 0.2))) {
    if (!padActive) {
      padActive = true
      controls()
    }
    if (pressed(9)) {
      menu.open ? resume() : pause()
    } else if (menu.open) {
      if (pressed(0)) resume()
      if (pressed(2)) mute()
      if (pressed(3)) restart()
    } else {
      audio.unlock()
      if (pressed(0)) pending.jump = true
      if (pressed(3)) restart()
      if (Math.abs(pad.axes[2]) > 0.2) view.yaw += pad.axes[2] * dt * 2.7
      if (Math.abs(pad.axes[3]) > 0.2)
        view.pitch = Math.max(-0.55, Math.min(0.18, view.pitch - pad.axes[3] * dt * 1.6))
    }
  }
  padButtons = b
  const down = (a: string, b: string) => Number(held.has(a) || held.has(b))
  const x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
  const z = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')
  return {
    x: x || pad?.axes[0] || 0,
    z: z || -(pad?.axes[1] ?? 0),
    gather: held.has(keys.gather) || (keys.gather === 'ShiftLeft' && held.has('ShiftRight')) || b[2],
    yaw: view.yaw,
  }
}
function hint() {
  const gather = padActive ? 'X' : display(keys.gather)
  const s = game.ground,
    z = game.p.z
  if (!game.tick)
    return student.racing
      ? 'Beat Lane 08 to the gold gate'
      : 'Teach 08 to reach the gold gate  ·  Rings wake 4 lanes'
  const e = game.encounters
  if (e.effect === 'mega') return 'Smash through bots and gates!'
  if (e.effect === 'clock') return 'Hold ' + gather + ' to gather at full speed'
  const enemy = e.bots.find(
    (b) =>
      !b.dead &&
      b.p.z - z < 11 &&
      b.p.z - z > -2 &&
      Math.abs(game.p.x - b.p.x) < 5 &&
      Math.abs(game.p.y - b.p.y) < 4,
  )
  if (enemy)
    return enemy.spec.kind === 'dropout'
      ? 'Jump on the red Dropout'
      : enemy.caught
        ? 'Stomp the Collector to free your lanes'
        : 'Gather to dodge the purple vacuum'
  if (!game.hopper) {
    if (
      game.course.pads.some((id) => {
        const q = game.course.terrain.find((q) => q.id === id)!
        return q.z - z > 0 && q.z - z < 12
      })
    )
      return 'Copper coils launch you  ·  Hold forward'
    if (game.lifts.some((q) => q.z - z < 17 && q.z - z > -4)) return 'Time your jump onto the moving platform'
    if (game.course.gates.some((q) => q.z - z < 10 && q.z > z))
      return 'Hold ' + gather + ' to fit through the gate'
    return 'Jump at speed  ·  Gather before landing'
  }
  if (game.rail >= 0)
    return game.rail > 25 ? 'Jump toward 02 or stay on the rail' : 'Rail → 02   ·   Auto-gather'
  if (game.flight && game.route === 'Tunnel') return 'Hold forward to reach 04'
  if (game.p.y < -1 && z < 28) return 'Gather through the gates → orange vent'
  if (s === 'deck' || s === 'spindle') return '← Mint rail to 02    ·    Pink pads to 06 →'
  if (s.startsWith('cone')) return 'Hold ' + gather + ' to land together'
  if (['02', '03', '05', '06'].includes(s)) return 'Jump toward 04   ·   Hold ' + gather + ' before landing'
  if (s === 'bus' || s === '04') return 'Jump at speed, then hold ' + gather + ' before landing'
  if (s === 'sync' || s === 'shuttle') return 'Use the moving platform to reach the far bank'
  if (s === 'merge') return 'Release ' + gather + ' for a longer jump'
  if (s === 'sprint' && z < 158) return 'Hold ' + gather + ' to fit through the gate'
  return ''
}
function hud() {
  el('time').textContent = (game.tick / HZ).toFixed(2).padStart(5, '0')
  const e = game.encounters,
    other = student.game
  el('effect').hidden = !e.effect
  if (e.effect)
    el('effect').textContent =
      (game.mega ? 'Megacore' : 'Overclock') + '  ' + ((e.until - game.tick) / HZ).toFixed(1) + 's'
  const pct = other.finished ? '100%' : progress(student.watching ? game.p.z : student.farthest, game.level)
  el('progress').style.width = pct
  let status = student.racing ? 'Race ready' : 'Learning'
  if (student.watching) status = 'Watching'
  else if (other.finished) status = '✓ ' + (other.tick / HZ).toFixed(2) + 's'
  else if (game.tick) status = pct
  el('status').textContent = status
  el('state').textContent = game.mega ? 'Merged' : game.tight > 0.55 ? 'Gathered' : 'Warp lanes'
  el('lanes').textContent = String(game.lanes)
  lights.forEach((lamp, n) => {
    const state = n < game.lanes ? 'lit' : n < game.awake ? 'out' : ''
    if (lamp.className !== state) lamp.className = state
  })
  const cue = el('cue'),
    text = hint()
  if (cue.textContent !== text) cue.textContent = text
  cue.hidden = !settings.hints || !text
  el('toast').hidden = game.tick >= toastUntil
}
function message(type: string, value: number) {
  switch (type) {
    case 'clock':
      return 'Overclock!'
    case 'mega':
      return 'Megacore!'
    case 'smash':
      return value ? 'Rescued ' + value + ' lanes' : 'Smash!'
    case 'snatch':
      return 'Captured ' + value + ' · Stomp to rescue'
    case 'hit':
      return 'Dropout −' + value + ' lanes'
    case 'wake':
      return '+4 lanes'
    case 'loss':
      return '−' + value + (value === 1 ? ' lane' : ' lanes')
    case 'recover':
      return 'Back in play'
    case 'checkpoint':
      return demo.jumps
        ? '08 recorded ' + demo.jumps + (demo.jumps === 1 ? ' jump' : ' jumps') + ' · Checkpoint'
        : 'Checkpoint · 08 recorded your route'
  }
}
function step(input: Input) {
  if (game.finished) return
  view.last.set(game.p.x, game.p.y, -game.p.z)
  const action = { ...input, ...pending }
  const anchor = game.anchor.id
  game.step(action)
  if (game.tick) {
    demo.record(action)
    student.follow(game)
    if (game.events.some((e) => e.type === 'jump')) demo.jumps++
    if (game.anchor.id !== anchor || game.finished) demo.checkpoint = demo.ticks
  }
  pending = {}
  for (const { type, value } of game.events) {
    audio.play({ type, value })
    view.signal(type, game.tick / HZ)
    if (type === 'finish') {
      finish()
      return
    }
    const toast = message(type, value)
    if (toast && (type === 'loss' || !game.events.some((e) => e.type === 'loss'))) {
      el('toast').textContent = toast
      el('toast').classList.toggle('loss', ['hit', 'snatch', 'loss'].includes(type))
      toastUntil = game.tick + 105
    }
  }
}
let time = 0
function frame(now: number) {
  const dt = Math.min(0.1, (now - time) / 1000)
  time = now
  const input = poll(dt)
  if (!selector.open && !menu.open && !result.open) {
    const alpha = clock.advance(dt, () => step(input))
    hud()
    view.render(game, settings, dt, alpha, storage.best, student)
  }
  requestAnimationFrame(frame)
}
async function boot() {
  view = new View(canvas)
  view.resize(settings.low)
  await view.load()
  controls()
  refresh()
  view.last.set(game.p.x, game.p.y, -game.p.z)
  hud()
  view.render(game, settings, 1, 1, storage.best, student)
  ready = true
  el('load').hidden = true
  requestAnimationFrame(frame)
}
boot().catch((error) => {
  el('load').textContent = 'Could not load Hopper. Check WebGL 2 and reload.'
  console.error(error)
})
