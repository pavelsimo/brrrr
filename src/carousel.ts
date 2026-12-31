import { showMedals } from './medals.ts'
import { courses, levels, worlds, type Level } from './levels.ts'
import { HZ } from './course.ts'
import type { Storage } from './save.ts'

const hooks: Record<Level, string> = {
  tesla: 'Gather on mint and jump across a whole row of memory in one burst.',
  fermi: 'Spread on gold to vault the moving banks. Gather to land on the pins.',
  ada: 'Jump from a prism. Gather for mint on the left or spread for gold on the right.',
  rubin: 'Ride four PCIe rails between rooftops. Choose a dock before the first drop.',
  hopper: 'Ride the PCIe Rail, climb the HBM Stack or dive into the L2 Bypass.',
  volta: 'Hold the rising NVLink coil, then release through its center.',
  ampere: 'Jump between moving carriers and dodge sliding blocks on the bridges.',
  blackwell: 'Fly the NVLink switches. Two different docks unlock 09.',
  kepler: 'Dodge patrols on the five slides of the Shader Pipeline.',
  maxwell: 'Dive under freight. Hold one depth through three doors.',
  pascal: 'Time your climb past moving blocks and pulsing beams.',
  turing: 'Ride shrinking pads and predict the rotating NVLink gates.',
}
const el = (id: string) => document.getElementById(id)!
const list = el('list'),
  dialog = el('courses') as HTMLDialogElement
const size = levels.length
const wrap = (n: number) => ((n % size) + size) % size
export const preview = (id: Level) => import.meta.env.BASE_URL + 'previews/' + id + '.webp'
export const accent = (id: Level) => '#' + courses[id].color.toString(16).padStart(6, '0')

export function coursePicker(storage: Storage, launch: (id: Level) => void, warm: (id: Level) => void) {
  let selected = 0
  const play = () => launch(levels[selected])
  const worldOf = (id: Level) => worlds.find((world) => world.courses.some((course) => course === id))!
  const cards = levels.map((id, i) => {
    const card = document.createElement('button')
    const course = courses[id]
    const world = worldOf(id)
    card.style.setProperty('--chip', accent(id))
    card.classList.toggle('longName', course.name.length > 9)
    card.innerHTML = `
      <img fetchpriority="low" alt="" draggable="false" src="${preview(id)}">
      <span class="number"><b>${world.name}</b> Course ${String(i + 1).padStart(2, '0')}</span>
      <span class="caption"><strong>${course.name}</strong><span>${course.title}</span></span>
      <span class="medals"></span><span class="fastest"></span>`
    card.onclick = () => (i === selected ? play() : select(i, true))
    list.append(card)
    return card
  })
  const markers = levels.map((id, i) => {
    const dot = document.createElement('button')
    dot.setAttribute('aria-label', 'Preview ' + courses[id].name)
    dot.onclick = () => select(i)
    el('markers').append(dot)
    return dot
  })
  function select(index: number, slide = false) {
    if (list.contains(document.activeElement)) el('play').focus({ preventScroll: true })
    // Jump straight to a marker, or when input outruns the previous slide.
    list.classList.toggle('sliding', slide && !cards[selected].getAnimations().length)
    selected = wrap(index)
    const id = levels[selected]
    warm(id)
    const active = worldOf(id)
    dialog.style.setProperty('--chip', accent(id))
    dialog.style.setProperty('--scene', 'url("' + preview(id) + '")')
    el('hook').textContent = hooks[id]
    el('hook').setAttribute(
      'aria-label',
      `${active.name} · ${courses[id].name}. ${hooks[id]} Course medals. ` +
        storage
          .goals(id)
          .map((goal) => goal.label + (goal.earned ? ', earned' : ', open'))
          .join('. '),
    )
    el('play').setAttribute('aria-label', 'Play ' + courses[id].name)
    cards.forEach((card, i) => {
      // Only the two neighbors are visible. Wrap cards on the far side offscreen.
      const offset = wrap(i - selected + size / 2) - size / 2
      // Retry failed background requests when a card comes into view.
      if (Math.abs(offset) <= 1) {
        const image = card.querySelector('img')!
        if (image.complete && !image.naturalWidth) image.src = preview(levels[i])
      }
      card.style.setProperty('--offset', String(offset))
      card.dataset.side = offset > 0 ? 'right' : 'left'
      card.classList.toggle('near', Math.abs(offset) === 1)
      card.classList.toggle('current', offset === 0)
      card.classList.toggle('away', Math.abs(offset) > 1)
      card.tabIndex = -1
      card.inert = Math.abs(offset) > 1
      card.setAttribute('aria-label', (offset ? 'Preview ' : 'Play ') + courses[levels[i]].name)
      markers[i].setAttribute('aria-current', String(i === selected))
    })
  }
  function move(delta: number) {
    select(selected + delta, true)
  }
  el('prevCourse').onclick = () => move(-1)
  el('nextCourse').onclick = () => move(1)
  el('play').onclick = play
  // Clicking empty space moves the focus to the dialog itself.
  dialog.onkeydown = (e) => {
    if (el('freePlay').hidden || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target === dialog && !e.repeat && ['Enter', 'NumpadEnter', 'Space'].includes(e.code)) {
      e.preventDefault()
      play()
      return
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      move(e.key === 'ArrowLeft' ? -1 : 1)
      el('play').focus({ preventScroll: true })
    }
  }
  let wheel = 0,
    lastWheel = -Infinity
  dialog.onwheel = (e) => {
    if (
      el('freePlay').hidden ||
      e.ctrlKey ||
      (dialog.scrollHeight > dialog.clientHeight && Math.abs(e.deltaY) > Math.abs(e.deltaX))
    )
      return
    e.preventDefault()
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (e.timeStamp - lastWheel < 240) return
    wheel += e.deltaMode ? delta * 32 : delta
    if (Math.abs(wheel) < 36) return
    move(Math.sign(wheel))
    wheel = 0
    lastWheel = e.timeStamp
  }
  let drag: { id: number; x: number } | undefined
  let swiped = false
  list.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    swiped = false
    drag = { id: e.pointerId, x: e.clientX }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  list.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x
    if (Math.abs(dx) > 6) list.classList.add('dragging')
    if (list.classList.contains('dragging')) list.style.setProperty('--drag', dx * 0.75 + 'px')
  }
  // Stop a handled swipe becoming a browser fling that eats the next tap.
  list.addEventListener(
    'touchmove',
    (e) => {
      if (e.cancelable && list.classList.contains('dragging')) e.preventDefault()
    },
    { passive: false },
  )
  list.onpointerup = list.onpointercancel = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x
    swiped = list.classList.contains('dragging')
    drag = undefined
    list.style.removeProperty('--drag')
    list.classList.remove('dragging')
    if (e.type === 'pointerup' && Math.abs(dx) > 36) move(-Math.sign(dx))
  }
  // An intentional swipe must never start a course on release.
  list.addEventListener(
    'click',
    (e) => {
      if (swiped && e.detail) e.stopPropagation()
    },
    true,
  )

  function open(level: Level, running: boolean) {
    cards.forEach((card, i) => {
      const goals = storage.goals(levels[i])
      showMedals(card.querySelector('.medals')!, goals)
      markers[i].classList.toggle(
        'complete',
        goals.every((goal) => goal.earned),
      )
      const best = storage.fastest[levels[i]]
      const fastest = card.querySelector('.fastest')!
      fastest.textContent = best ? 'Best  ' + (best / HZ).toFixed(2) + 's' : ''
    })
    const total = levels.flatMap((id) => storage.goals(id)).filter((goal) => goal.earned).length
    el('medalTotal').textContent = total + ' / ' + levels.length * 3
    el('warning').hidden = !running
    select(levels.indexOf(level))
    el('play').focus({ preventScroll: true })
  }
  return { open, move, play }
}
