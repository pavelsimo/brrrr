import { HZ } from './course.ts'
import type { Game } from './sim.ts'
import { courses, levels, worlds, type Level } from './levels.ts'
import type { Storage } from './save.ts'
import type { View } from './view.ts'
import { accent } from './carousel.ts'
import { Flight, cities, columnWidth, rowDepth, neighbor } from './flight.ts'
import { skyline, rail } from './skyline.ts'
import './cluster.css'

const el = (id: string) => document.getElementById(id)!
const button = (id: string) => el(id) as HTMLButtonElement
const number = (i: number) => String(i + 1).padStart(2, '0')
const last = levels.length - 1

const story: Record<Level, string> = {
  tesla: 'Mirage is erasing our cities. Wake the threads!',
  hopper: 'Mirage locked the switchyard. Break through!',
  volta: 'The coils still have power. Light the next city.',
  ampere: '08 found the erase signal in the memory channel.',
  kepler: 'Follow the signal across the ice.',
  rubin: 'The signal splits here. Which one is real?',
  fermi: '08 hears a pattern under the static.',
  maxwell: 'Mirage wants every city for his copies.',
  pascal: 'Find the transmitter above the lifts.',
  turing: 'The copies are decoys. 08 traced the original!',
  blackwell: 'One link left. Break the blackout.',
  ada: 'Shatter Mirage’s prisms to stop the wipe.',
}

export function clusterMap(
  storage: Storage,
  launch: (id: Level) => void,
  view: () => View,
  warm: (level: Level) => void,
  shop: () => void,
) {
  const map = el('fabric')
  const tag = el('cityTag')
  const crossing = el('crossing')
  const deploy = button('deploy')
  const previous = button('previousGPU')
  const next = button('nextGPU')
  const canvas = el('skyline') as HTMLCanvasElement
  let inRun = false
  let city: ReturnType<typeof skyline> | undefined
  let selected = 0,
    index = 0,
    departure = 0
  let time = 0,
    elapsed = 0,
    duration = 0
  let ready = false,
    failed = false
  let target = 0,
    pan = 0
  const fly = button('fly')
  fly.disabled = true
  const panel = el('cluster')
  const held = new Set<string>()
  let pilot: Flight | undefined
  let stickX = 0,
    stickZ = 0,
    lift = 0,
    boost = false,
    centered = true,
    dragX = 0,
    dragZ = 0
  function reset() {
    held.clear()
    stickX = stickZ = lift = dragX = dragZ = 0
    boost = false
  }
  function steer(pad?: Gamepad | null) {
    const axis = (i: number) => {
      const n = pad?.axes[i] ?? 0
      return Math.abs(n) > 0.2 ? n : 0
    }
    stickX = axis(0)
    stickZ = axis(1)
    lift = -axis(3)
    boost = !!pad?.buttons[7]?.pressed
    // A stick still held from the race must not start a flight.
    if (!stickX && !stickZ && !lift) centered = true
    else if (!centered) stickX = stickZ = lift = 0
  }
  function freeFlight(active: boolean) {
    if (active && !ready) return
    pilot = active ? new Flight(rail(index)) : undefined
    fly.setAttribute('aria-pressed', String(active))
    fly.textContent = active ? 'City view' : 'Free flight'
    panel.classList.toggle('flying', active)
    if (active) {
      panel.focus({ preventScroll: true })
      el('mirage').hidden = true
      nodes.forEach((node) => (node.hidden = true))
      elapsed = duration = 0
    } else reset()
  }
  fly.onclick = () => {
    if (pilot) select(selected, selected)
    else freeFlight(true)
  }
  window.addEventListener('blur', reset)
  window.addEventListener('keyup', (e) => held.delete(e.code))
  const nodes = levels.map((_, i) => {
    const node = document.createElement('button')
    node.className = 'gpu'
    node.tabIndex = -1
    node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path class="lock" d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3"/>
        <path class="available" fill="currentColor" d="M7 4l12 8-12 8z"/>
        <path class="check" d="m3 12 6 6 12-13"/>
      </svg>`
    node.onclick = () => {
      if (swiped) return
      if (i === selected) play()
      else select(i, index)
    }
    map.append(node)
    return node
  })

  // A persistent overview keeps off-camera locks and the pilot in the same frame.
  const chart = document.createElement('div')
  chart.id = 'routeChart'
  chart.setAttribute('role', 'group')
  chart.setAttribute('aria-label', 'Cluster overview')
  const pins = nodes.map((node, i) => {
    const pin = document.createElement('button')
    pin.innerHTML = node.innerHTML + '<b>' + number(i) + '</b>'
    pin.style.gridColumn = String(1 + cities[i].x / columnWidth)
    pin.style.gridRow = String(3 + cities[i].z / rowDepth)
    pin.onclick = () => select(i, pilot ? selected : index)
    chart.append(pin)
    return pin
  })
  const dot = document.createElement('i')
  chart.append(dot)
  panel.append(chart)
  let highlighted = -1
  function highlight() {
    if (highlighted === selected) return
    pins[highlighted]?.removeAttribute('aria-current')
    pins[selected].setAttribute('aria-current', 'true')
    highlighted = selected
  }
  function draw() {
    if (!city || !ready) return
    const t = duration ? Math.min(1, elapsed / duration) : 1
    const progress = t * t * (3 - 2 * t)
    index = pilot?.index ?? departure + (selected - departure) * progress
    const shortcut =
      !pilot && t < 1 && Math.abs(selected - departure) > 1
        ? { start: departure, end: selected, progress }
        : undefined
    const flight = Math.sin(t * Math.PI) ** 2
    city.draw(
      index,
      flight,
      Math.sign(selected - departure),
      time,
      pan,
      storage.adventureClears,
      pilot,
      shortcut,
    )
    map.classList.toggle('traveling', t < 1)
    crossing.hidden = t >= 1
    tag.hidden = !!pilot || t < 0.95
    dot.hidden = !pilot
    if (pilot) {
      dot.style.left = 12.5 + (pilot.x / columnWidth) * 25 + '%'
      dot.style.top = (100 * (2.5 + pilot.z / rowDepth)) / 3 + '%'
    }
    if (pilot) return
    for (const [i, node] of nodes.entries()) {
      const { top, center, sign } = city.project(i)
      const active = selected === i
      const point = active ? center : sign
      node.hidden = point.z > 1 || point.z < -1 || Math.abs(point.x) > 0.96 || Math.abs(point.y) > 0.88
      if (node.hidden) continue
      node.style.left = 50 * (1 + point.x) + '%'
      node.style.top = 50 * (1 - point.y) + '%'
      if (active) {
        tag.style.left = 50 * (1 + top.x) + '%'
        tag.style.setProperty('--position', 50 * (1 - top.y) + '%')
      }
    }
  }
  function resize() {
    const w = map.clientWidth,
      h = map.clientHeight
    if (!w || !h || !city) return
    city.resize(w, h, storage.settings.low)
    draw()
  }
  new ResizeObserver(resize).observe(map)
  function label(node: Element, value: string) {
    if (node.textContent !== value) node.textContent = value
  }
  function navigate(p: Flight) {
    const dock = p.nearest
    selected = dock.i
    highlight()
    const id = levels[selected]
    const locked = !dock.shop && !storage.canPlay(id)
    const name = dock.shop ? 'Crystal shop' : number(selected) + ' · ' + courses[id].name
    const bearing = Math.round((Math.atan2(dock.z - p.z, dock.x - p.x) * 4) / Math.PI)
    const direction = '→↘↓↙←↖↑↗'[(bearing + 8) % 8]
    panel.style.setProperty('--chip', dock.shop ? '#ffcd52' : accent(id))
    label(
      el('sector'),
      p.inRange ? 'In range' : 'Nearest · ' + direction + ' ' + Math.ceil(p.distance) + ' m',
    )
    label(el('clusterTitle'), name)
    label(
      el('mapHint'),
      locked
        ? 'Clear ' + courses[levels[selected - 1]].name + ' to unlock'
        : dock.shop
          ? 'Trade crystals for upgrades and looks'
          : inRun
            ? 'Starting a course ends this run.'
            : courses[id].title,
    )
    previous.disabled = selected === 0
    next.disabled = selected === last
    deploy.disabled = !p.inRange || locked
    const action = !p.inRange ? 'Approach' : locked ? 'Locked' : dock.shop ? 'Shop' : 'Play course'
    label(deploy.querySelector('span')!, action)
    deploy.setAttribute('aria-label', action + ' · ' + name)
  }
  function advance(dt: number) {
    if (!ready) return
    const key = (code: string) => Number(held.has(code))
    const x = key('KeyD') - key('KeyA') + stickX + dragX
    const z = key('KeyS') - key('KeyW') + stickZ + dragZ
    const y = key('KeyE') - key('KeyQ') + lift
    if (!pilot && (x || z || y)) freeFlight(true)
    if (pilot) {
      pilot.step(
        dt,
        x,
        z,
        y,
        boost || held.has('ShiftLeft') || held.has('ShiftRight'),
        storage.settings.reduced,
      )
      navigate(pilot)
    } else if (storage.settings.reduced) return
    if (!storage.settings.reduced) time += dt
    elapsed += dt
    pan += (target - pan) * (1 - Math.exp(-4 * dt))
    draw()
  }
  function select(i: number, from: number) {
    const id = levels[i]
    if (!id) return
    freeFlight(false)
    const locked = !storage.canPlay(id)
    if (!locked) warm(id)
    selected = i
    highlight()
    index = departure = from
    elapsed = 0
    duration = storage.settings.reduced || i === from ? 0 : Math.min(1.45, 0.58 + 0.23 * Math.abs(from - i))
    el('cluster').style.setProperty('--chip', accent(id))
    const course = courses[id]
    const world = worlds.find((w) => w.courses.some((c) => c === id))!
    el('sector').textContent = 'Adventure  ·  ' + world.name
    el('clusterTitle').textContent = world.title
    el('nodeName').textContent = number(i) + ' · ' + course.name
    const best = storage.fastest[id]
    const earned = storage.goals(id).filter((m) => m.earned).length
    el('mapHint').textContent =
      inRun && !locked
        ? 'Starting a course ends this run.'
        : storage.adventureClears === levels.length
          ? 'Cluster complete!'
          : story[id]
    el('mirage').hidden =
      (inRun && !locked) ||
      storage.adventureClears === levels.length ||
      !['tesla', 'maxwell', 'ada'].includes(id)
    el('nodeTitle').textContent = locked
      ? 'Clear ' + courses[levels[i - 1]].name + ' to unlock'
      : best
        ? earned +
          '/3 medals · ' +
          (best / HZ).toFixed(2) +
          's · ' +
          (storage.scores[id] ?? 0).toLocaleString() +
          ' TFLOPS'
        : course.title
    crossing.textContent = (Math.abs(i - from) > 1 ? 'Flying to ' : 'InfiniBand  /  ') + course.name
    deploy.disabled = locked
    deploy.querySelector('span')!.textContent = locked
      ? 'Locked'
      : i < storage.adventureClears
        ? 'Replay course'
        : 'Play course'
    deploy.setAttribute('aria-label', deploy.textContent + ' · ' + course.name)
    previous.disabled = i === 0
    next.disabled = i === last
    nodes.forEach((node, j) => {
      node.setAttribute('aria-current', String(i === j))
      node.hidden = true
    })
    const focus = locked ? el('cluster') : deploy
    focus.focus({ preventScroll: true })
    tag.hidden = !ready && !failed
    draw()
  }
  function open(game: Game | undefined, running: boolean) {
    inRun = running
    centered = false
    storage.refreshAdventure()
    const count = storage.adventureClears
    const current = game ? levels.indexOf(game.level) : Math.min(count, last)
    const destination = game?.finished ? Math.min(current + 1, last) : current
    el('clears').textContent = count + ' / ' + levels.length
    nodes.forEach((node, i) => {
      node.classList.toggle('locked', !storage.canPlay(levels[i]))
      node.classList.toggle('cleared', i < count)
      const state = i < count ? 'cleared' : i === count ? 'available' : 'locked'
      const name = `${number(i)} ${courses[levels[i]].name}, ${state}`
      node.setAttribute('aria-label', name)
      pins[i].setAttribute('aria-label', name)
      pins[i].title = name
      pins[i].className = state
    })
    time = target = pan = 0
    select(destination, current)
    if (!city && !failed) {
      try {
        city = skyline(canvas, view())
        city.ready
          .then(() => {
            ready = true
            tag.classList.add('mounted')
            fly.disabled = false
            el('mapLoading').hidden = true
            draw()
          })
          .catch(unavailable)
      } catch {
        unavailable()
      }
    }
    resize()
  }
  function unavailable() {
    fly.hidden = true
    tag.classList.remove('mounted')
    failed = true
    ready = false
    nodes.forEach((node) => (node.hidden = true))
    el('mapLoading').textContent = '3D map unavailable'
    tag.hidden = false
  }
  function play() {
    if (pilot) {
      if (!pilot.inRange) return
      if (pilot.nearest.shop) {
        reset()
        return shop()
      }
    }
    if (storage.canPlay(levels[selected])) launch(levels[selected])
  }
  function move(delta: number) {
    select(selected + delta, pilot ? selected : index)
  }
  function direction(x: number, z: number) {
    const i = neighbor(selected, x, z)
    if (i !== undefined) select(i, selected)
  }
  el('cluster').onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (/^Key[WASDQE]$|^Shift(Left|Right)$/.test(e.code)) {
      if (!e.code.startsWith('Shift')) e.preventDefault()
      if (!e.repeat) held.add(e.code)
      return
    }
    if (pilot && e.target === panel && ['Enter', 'Space', 'NumpadEnter'].includes(e.code)) {
      e.preventDefault()
      if (!e.repeat) play()
      return
    }
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    direction(
      Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'),
      Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp'),
    )
  }
  let startX = 0,
    startY = 0,
    swiped = false
  map.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    ;(e.target as Element).setPointerCapture(e.pointerId)
    startX = e.clientX
    startY = e.clientY
    swiped = false
  }
  map.onpointermove = (e) => {
    if (pilot && e.isPrimary && e.buttons & 1) {
      dragX = (e.clientX - startX) / 60
      dragZ = (e.clientY - startY) / 60
      return
    }
    if (e.pointerType !== 'touch') target = (e.clientX / innerWidth - 0.5) * 3
  }
  map.onpointerleave = () => {
    target = 0
  }
  map.onlostpointercapture = () => {
    dragX = dragZ = 0
  }
  map.onpointerup = (e) => {
    if (pilot) {
      dragX = dragZ = 0
      return
    }
    if (!e.isPrimary || e.button !== 0) return
    const x = startX - e.clientX,
      z = startY - e.clientY
    swiped = Math.max(Math.abs(x), Math.abs(z)) > 48
    if (swiped) {
      if (Math.abs(x) > Math.abs(z)) direction(Math.sign(x), 0)
      else direction(0, Math.sign(z))
    }
  }
  // Stop a handled swipe becoming a browser fling that eats the next tap.
  map.addEventListener(
    'touchmove',
    (e) => {
      if (e.cancelable) e.preventDefault()
    },
    { passive: false },
  )
  previous.onclick = () => move(-1)
  next.onclick = () => move(1)
  deploy.onclick = play
  return { open, play, move, direction, advance, steer }
}
