import { HZ } from './course.ts'
import type { Game } from './sim.ts'
import { courses, levels, worlds, type Level } from './levels.ts'
import type { Storage } from './save.ts'
import type { View } from './view.ts'
import { accent } from './carousel.ts'
import { skyline } from './skyline.ts'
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

  function draw() {
    if (!city || !ready) return
    const t = duration ? Math.min(1, elapsed / duration) : 1
    index = departure + (selected - departure) * t * t * (3 - 2 * t)
    const flight = Math.sin(t * Math.PI) ** 2
    city.draw(index, flight, Math.sign(selected - departure), time, pan, storage.adventureClears)
    map.classList.toggle('traveling', t < 1)
    crossing.hidden = t >= 1
    tag.hidden = t < 0.95
    for (const [i, node] of nodes.entries()) {
      if (Math.abs(i - selected) > 1) continue
      const { top, center } = city.project(i)
      const active = selected === i
      node.hidden = center.z > 1 || center.z < -1 || Math.abs(center.x) > 0.93
      if (node.hidden) continue
      node.style.left = 50 * (1 + center.x) + '%'
      node.style.top = 50 * (1 - (active ? center.y : center.y - 0.13)) + '%'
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
  function advance(dt: number) {
    if (!ready || storage.settings.reduced) return
    time += dt
    elapsed += dt
    pan += (target - pan) * (1 - Math.exp(-4 * dt))
    draw()
  }
  function select(i: number, from: number) {
    const id = levels[i]
    if (!id) return
    const locked = !storage.canPlay(id)
    if (!locked) warm(id)
    selected = i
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
    crossing.textContent = 'InfiniBand  /  ' + course.name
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
    const count = storage.adventureClears
    const current = game ? levels.indexOf(game.level) : Math.min(count, last)
    const destination = game?.finished ? Math.min(current + 1, last) : current
    el('clears').textContent = count + ' / ' + levels.length
    nodes.forEach((node, i) => {
      node.classList.toggle('locked', !storage.canPlay(levels[i]))
      node.classList.toggle('cleared', i < count)
      const state = i < count ? 'cleared' : i === count ? 'available' : 'locked'
      node.setAttribute('aria-label', `${number(i)} ${courses[levels[i]].name}, ${state}`)
    })
    time = target = pan = 0
    select(destination, current)
    if (!city && !failed) {
      try {
        city = skyline(canvas, view())
        city.ready
          .then(() => {
            ready = true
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
    failed = true
    ready = false
    nodes.forEach((node) => (node.hidden = true))
    el('mapLoading').textContent = '3D map unavailable'
    tag.hidden = false
  }
  function play() {
    if (storage.canPlay(levels[selected])) launch(levels[selected])
  }
  function move(delta: number) {
    select(selected + delta, index)
  }
  el('cluster').onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !e.key.startsWith('Arrow')) return
    e.preventDefault()
    move(e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1)
  }
  let startX = 0,
    swiped = false
  map.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    ;(e.target as Element).setPointerCapture(e.pointerId)
    startX = e.clientX
    swiped = false
  }
  map.onpointermove = (e) => {
    if (e.pointerType !== 'touch') target = (e.clientX / innerWidth - 0.5) * 3
  }
  map.onpointerleave = () => {
    target = 0
  }
  map.onpointerup = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    swiped = Math.abs(e.clientX - startX) > 48
    if (swiped) move(e.clientX < startX ? 1 : -1)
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
  return { open, play, move, advance }
}
