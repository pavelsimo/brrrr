import { captains, captainHint, hitPause } from './captains.ts'
import { forms } from './mirage.ts'
import { drives } from './track.ts'
import { inRoom } from './foes.ts'
import { crewNames, spinTicks } from './crew-powers.ts'
import { warpShop } from './shop.ts'
import { liftTicks } from './arena.ts'
import { capacity } from './coherence.ts'
import { onSplitPad } from './warp-split.ts'
import { battleSound } from './battle-sound.ts'
import { Splits } from './splits.ts'
import { passage, center, gateFor } from './tunnel.ts'
import { Tutorial } from './tutorial.ts'
import { Companion } from './companion.ts'
import './companion.css'
import { coach } from './coaching.ts'
import { briefing } from './briefing.ts'
import { grade, showMedals, targets, tflops } from './medals.ts'
import { Chain } from './chain.ts'
import { films } from './films.ts'
import { Launch } from './launch/entrance.ts'
import { Grid, docks, hopperRoutes } from './grid.ts'
import { seconds, threads, showDelivery } from './results.ts'
import './pause.css'
import './tutorial.css'
import { touchControls } from './touch.ts'
import { clusterMap } from './cluster.ts'
import { accent, coursePicker, preview } from './carousel.ts'
import { Clock, Game, direction, type Input } from './sim.ts'
import { View } from './view.ts'
import { wallTickLength } from './wall-camera.ts'
import { Storage, switches, sliders } from './save.ts'
import './hud.css'
import { display, pauseMenu } from './pause.ts'
import { Audio } from './audio.ts'
import { HZ } from './course.ts'
import { courses, levels, type Level } from './levels.ts'
import { trainer } from './training.ts'
import { Student, Demonstration } from './student.ts'
const el = (id: string) => document.getElementById(id)!
const storage = new Storage(),
  settings = storage.settings,
  audio = new Audio(),
  clock = new Clock()
const film = films(settings)
const teach = trainer(storage)
storage.level = levels[0]
let companion = new Companion()
const radio = el('radio')
const coaching = el('coach')
const notice = el('toast')
const speech = el('speech')
let lastRemark = ''
let quietUntil = 0
const result = el('result') as HTMLDialogElement
const selector = el('courses') as HTMLDialogElement
const title = el('title') as HTMLDialogElement
let splits = new Splits(0)
let splitUntil = 0
let chain = new Chain()
let gainUntil = 0
let gainAmount = 0
let game = new Game(storage.level, { bossIntro: true }),
  student = new Student(storage.level, storage.plan),
  grid = new Grid(game, student),
  demo = new Demonstration()
const nextCourse = () => levels[(levels.indexOf(game.level) + 1) % levels.length]
const progress = (z: number, level: Level) =>
  Math.max(0, Math.min(99, Math.floor((100 * z) / courses[level].finish))) + '%'
type Mode = 'adventure' | 'free'
let mode: Mode = 'free'
let warmTimer = 0
const courseLoad = el('courseLoad')
let paintLoading = false
function previewLevel(level: Level) {
  clearTimeout(warmTimer)
  warmTimer = window.setTimeout(() => {
    if (ready && (title.open || selector.open || game.level === level) && !lostGraphics)
      void view.warm(level).catch((error) => console.warn('Course preview unavailable', error))
  }, 350)
}
const picker = coursePicker(storage, (level) => restart(level, 'free'), previewLevel)
const cluster = clusterMap(
  storage,
  (level) => restart(level, 'adventure'),
  () => view,
  previewLevel,
  openShop,
)
const onMap = () => selector.open && !el('cluster').hidden
const lights = Array.from({ length: 32 }, () => el('grid').appendChild(document.createElement('i')))
const canvas = el('game') as HTMLCanvasElement
const menu = el('pauseMenu') as HTMLDialogElement
const keys = settings.keys
const paused = pauseMenu(storage, controls, resume)
let view: View
let earnedCredits = 0
let payoutUntil = 0
function finishLook() {
  const canvas = el('finishLook') as HTMLCanvasElement
  const { you, friends } = storage.wallet
  canvas.hidden = you === 'Classic' && friends === 'Classic'
  if (!canvas.hidden) view.wardrobe.preview(canvas, you, friends)
}
function applyLoadout() {
  const { you, friends, trail } = storage.wallet
  view.wardrobe.wear(you, friends)
  view.exhaust.trail = trail
}
const shop = warpShop(storage, () => {
  applyLoadout()
  game.magnet = storage.wallet.magnet
  if (result.open) finishLook()
  if (onMap()) el('cluster').focus({ preventScroll: true })
  else if (title.open && !menu.open)
    el(el('moreChoices').hidden ? 'adventure' : 'titleShop').focus({ preventScroll: true })
  el('session').hidden = !storage.sessionOnly
  if (!title.open && !menu.open && !result.open && !selector.open) {
    guardRun()
    el('wallet').blur()
    audio.unlock()
  }
})
function openShop() {
  if (!ready || shop.dialog.open) return
  clear()
  audio.pause()
  storage.refreshWallet()
  shop.open(view)
}
for (const id of ['titleShop', 'wallet', 'pauseShop', 'resultShop']) el(id).onclick = openShop
let intro: Launch | undefined
let pending: Input = {},
  held = new Set<string>(),
  padButtons: boolean[] = []
let gatherOn = false
let gatherHeld = false
let hitstop = 0
let lastSmash = -Infinity
let resumeStick: { x: number; z: number; until: number } | undefined
let lastLook = -Infinity
let lastTap = -Infinity
let resultAt = -Infinity
// A jump mashed through the gate must not press a button on the results.
const resultReady = () => performance.now() - resultAt > 400
let criticalUntil = 0
let forwardHeld = false
function recenter() {
  view.yaw = view.pitch = 0
  lastLook = -Infinity
}
function toggleGather() {
  if (intro || game.boss.charging || game.chase.active || settings.holdGather) return
  gatherOn = !gatherOn
}
function holdingGather(padButtonsNow: boolean[]) {
  const otherShift =
    keys.gather === 'ShiftLeft' && held.has('ShiftRight') && !Object.values(keys).includes('ShiftRight')
  return (
    held.has(keys.gather) || otherShift || !!padButtonsNow[2] || !!padButtonsNow[5] || touch.input.gatherHeld
  )
}
const touch = touchControls(
  () => (pending.jump = true),
  toggleGather,
  () => settings.sensitivity / 100,
)
const defaultDevice = () => (matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard')
type Device = 'touch' | 'keyboard' | 'gamepad'
let device: Device = defaultDevice()
let jumpKey = '',
  gatherKey = ''
let toastUntil = 0,
  celebration = 0
let ready = false
let tutorial: Tutorial | undefined
const controller = () => navigator.getGamepads?.().find((o) => o?.connected)
function useDevice(next: Device) {
  if (device === next) return
  touch.clear()
  device = next
  controls()
}
function controls() {
  const padActive = device === 'gamepad'
  document.body.classList.toggle('touch', device === 'touch')
  view.touch = device === 'touch'
  jumpKey = device === 'touch' ? 'Jump' : padActive ? 'A' : display(keys.jump, keys)
  gatherKey = device === 'touch' ? 'Gather' : padActive ? 'X' : display(keys.gather, keys)
  courseLabel()
  menu.classList.toggle('gamepad', padActive)
  el('flightHelp').textContent =
    device === 'touch'
      ? 'Drag to fly · Release to hover'
      : padActive
        ? 'Left stick to fly · Right stick altitude · RT boost'
        : 'WASD to fly · Q/E altitude · Shift boost'
  el('resume').title = padActive ? 'Start' : 'Esc'
  el('restart').title = padActive ? 'Y' : display(keys.restart, keys)
  el('switch').title = padActive ? 'Back' : 'L'
  el('skipKey').textContent = jumpKey
  for (const [id, key, button] of [
    ['adventure', 'Enter', 'A'],
    ['start', 'F', 'Y'],
    ['tutorial', 'T', 'LB'],
    ['titleShop', 'S', 'X'],
  ])
    el(id).title = padActive ? button : key
  for (const [id, key, button] of [
    ['courseTutorial', 'T', 'LB'],
    ['toAdventure', 'A', 'Y'],
    ['toFree', 'F', 'Y'],
    ['deploy', 'Enter', 'A'],
  ])
    el(id).querySelector('kbd')!.textContent = padActive ? button : key
  const gatherVerb = settings.holdGather ? 'Hold Gather' : 'Toggle Gather'
  const entries = padActive
    ? [
        ['L', 'Move'],
        ['A', 'Jump'],
        ['X / RB', gatherVerb],
        ['Y', 'Restart'],
        ['Start', 'Pause'],
      ]
    : [
        ['WASD', 'Move'],
        [display(keys.jump, keys), 'Jump'],
        [display(keys.gather, keys), gatherVerb],
        [display(keys.restart, keys), 'Restart'],
        ['L', mode === 'adventure' ? 'Map' : 'Courses'],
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
function courseLabel() {
  const exitKey = device === 'touch' ? '' : device === 'gamepad' ? 'Back · ' : 'L · '
  const adventure = mode === 'adventure'
  const label = adventure ? 'Cluster map' : 'Courses'
  el('course').textContent = tutorial
    ? exitKey + 'Exit tutorial'
    : (adventure ? 'GPU ' + (levels.indexOf(game.level) + 1) + ' · ' : '') + game.course.name
  el('choose').setAttribute('aria-label', label)
  el('choose').title = label + ' (L)'
  el('switch').querySelector('span')!.textContent = label
  el('browse').querySelector('span')!.textContent = adventure ? 'Free play' : 'Courses'
}
function refresh() {
  paused.refresh()
  for (const dialog of [title, menu, selector, result]) dialog.classList.toggle('still', settings.reduced)
  courseLabel()
  const [pace, combo] = targets[game.level]
  el('timeTarget').textContent = '< ' + pace + 's'
  el('chainTarget').textContent = ' / ' + combo
  document.querySelector<HTMLElement>('.record')!.hidden = !!tutorial
  const pb = grid.reserve ? storage.trio : storage.grids[game.level]
  el('gridBest').textContent = pb
    ? 'Grid best ' + seconds(pb.ticks)
    : grid.reserve
      ? 'Grid · 3 blocks'
      : 'Grid · 2 blocks'
  const route = docks[game.level].find((d) => d.id === student.plan)
  const plan = el('plan') as HTMLButtonElement
  plan.hidden = !route
  plan.disabled = storage.paths[game.level].size < 2
  plan.textContent = route ? 'SM ' + route.id + ' · ' + route.name : ''
  plan.title = plan.disabled ? 'One route available' : 'Switch 08’s route'
  plan.setAttribute('aria-label', plan.title + ', ' + plan.textContent)
  el('session').hidden = !storage.sessionOnly
  el('best').textContent = storage.highScore ? storage.highScore.toLocaleString() : '—'
  el('mute')
    .querySelector('use')!
    .setAttribute('href', settings.muted ? '#silent' : '#sound')
  el('mute').setAttribute('aria-label', settings.muted ? 'Unmute' : 'Mute')
  for (const k of switches) {
    const node = document.getElementById(k) as HTMLInputElement | null
    if (node) node.checked = settings[k]
  }
  document.body.classList.toggle('leftHanded', settings.leftHanded)
  document.body.style.setProperty('--controlSize', String(settings.controlSize / 100))
  document.body.style.setProperty('--controlHeight', settings.controlHeight + 'px')
  for (const id of sliders) {
    const input = el(id) as HTMLInputElement
    input.value = String(settings[id])
    const min = Number(input.min)
    const max = Number(input.max || 100)
    input.style.setProperty('--fill', ((input.valueAsNumber - min) / (max - min)) * 100 + '%')
    const value = input.value + (id === 'controlHeight' ? ' px' : '%')
    input.setAttribute('aria-valuetext', value)
    input.nextElementSibling!.textContent = value
  }
  audio.volumes(settings.volume, settings.musicVolume, settings.effectsVolume)
  audio.mute(settings.muted)
  film.syncVolume()
  syncMusic()
}
function syncMusic(restart = false) {
  const playing = !game.finished || !el('reunion').hidden
  audio.soundtrack(settings.music && !title.open && playing ? game : undefined, restart)
}
// Browsing the other mode doesn't change the run underneath the dialog.
function choose(target: Mode = mode) {
  if (!ready) return
  if (title.open && !el('moreChoices').hidden) titleMore(false)
  if (target === 'adventure' && title.open && !storage.adventureClears) {
    film.opening(() => openCourses(target))
    return
  }
  openCourses(target)
}
function openCourses(target: Mode) {
  clear(true)
  audio.pause()
  const map = target === 'adventure'
  const inRun = game.tick > 0 && !game.finished
  el('cluster').hidden = !map
  el('freePlay').hidden = map
  selector.setAttribute('aria-labelledby', map ? 'clusterTitle' : 'pickerTitle')
  selector.classList.toggle('still', settings.reduced)
  if (!selector.open) selector.showModal()
  selector.scrollTop = 0
  if (map) cluster.open(mode === 'adventure' ? game : undefined, inRun)
  else picker.open(game.level, inRun)
}
function back() {
  const wasMap = onMap()
  selector.close()
  if (title.open) el(wasMap ? 'adventure' : 'start').focus({ preventScroll: true })
  if (!title.open && !menu.open && !result.open) {
    // The browser's Back button may have used up its step while this was open.
    guardRun()
    el('choose').blur()
    audio.unlock()
  }
}
function titleMore(open: boolean) {
  el('mainChoices').hidden = open
  el('moreChoices').hidden = !open
  el(open ? 'titleSettings' : 'more').focus({ preventScroll: true })
}
el('more').onclick = () => titleMore(true)
el('moreBack').onclick = () => titleMore(false)
title.oncancel = (e) => {
  e.preventDefault()
  if (!el('moreChoices').hidden) titleMore(false)
}
el('start').onclick = el('toFree').onclick = () => choose('free')
el('adventure').onclick = el('toAdventure').onclick = () => choose('adventure')
selector.oncancel = (e) => {
  e.preventDefault()
  back()
}
el('choose').onclick = el('switch').onclick = () => choose()
el('browse').onclick = () => choose('free')
el('back').onclick = el('closeMap').onclick = back
function startTutorial() {
  restart('hopper', 'tutorial')
}
el('tutorial').onclick = el('courseTutorial').onclick = startTutorial
function advanceRound() {
  if (tutorial) {
    const start = () => restart('tesla', 'adventure')
    if (storage.adventureClears) start()
    else film.opening(start)
  } else if (mode === 'adventure') choose()
  else restart(nextCourse())
}
el('next').onclick = advanceRound
el('plan').onclick = () => {
  if (game.tick || menu.open || selector.open || result.open) return
  const routes = [...storage.paths[game.level].keys()]
  if (routes.length < 2) return
  storage.choosePlan(routes[(routes.indexOf(student.plan) + 1) % routes.length])
  restart()
}
function courseNumber() {
  return 'Course ' + String(levels.indexOf(game.level) + 1).padStart(2, '0')
}
function showIntro(play: boolean) {
  audio.launchAt()
  intro = play && !settings.reduced ? new Launch(game) : undefined
  const overlay = el('intro')
  overlay.hidden = !intro
  document.body.classList.toggle('touring', !!intro)
  if (!intro) return
  overlay.style.setProperty('--chip', accent(game.level))
  el('introNumber').textContent = courseNumber()
  el('introName').textContent = game.course.name
  el('introTitle').textContent = game.course.title
  overlay.style.setProperty('--caption', '0')
}
el('skip').onclick = () => showIntro(false)

// Back pauses once during play. A second Back from pause leaves normally.
function guardRun() {
  if (history.state?.brrrrRun) return
  try {
    history.pushState({ brrrrRun: true }, '')
  } catch {
    /* Embedded page */
  }
}
window.addEventListener('popstate', () => {
  if (!history.state?.brrrrRun) pause()
})
const fullScreen = el('fullScreen')
fullScreen.hidden = !document.fullscreenEnabled
document.addEventListener('fullscreenchange', () => {
  fullScreen.querySelector('span')!.textContent = document.fullscreenElement
    ? 'Exit full screen'
    : 'Full screen'
})
fullScreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    fullScreen.querySelector('span')!.textContent = 'Full screen unavailable'
  }
}
document.addEventListener(
  'click',
  (event) => {
    if (event.target instanceof Element && event.target.closest('dialog[open] button')) audio.select(true)
  },
  true,
)
document.addEventListener('focusin', (event) => {
  if (
    ready &&
    document.hasFocus() &&
    event.target instanceof Element &&
    event.target.closest('dialog[open] button:focus-visible') &&
    navigator.userActivation?.hasBeenActive
  )
    audio.select()
})
// Explicit course launches play the tour. Quick retries and route changes stay instant.
function restart(course?: Level, target: Mode | 'tutorial' = !course && tutorial ? 'tutorial' : mode) {
  const level = course ?? game.level
  if (target === 'adventure' && !storage.canPlay(level)) return
  film.unload()
  guardRun()
  const previousMode = mode
  mode = target === 'tutorial' ? 'free' : target
  if (selector.open) selector.close()
  if (title.open) title.close()
  if (!tutorial && !game.finished) teach(game.level, demo)
  tutorial = target === 'tutorial' ? new Tutorial() : undefined
  view.tutorial = tutorial
  document.body.classList.toggle('guided', !!tutorial)
  storage.level = level
  demo = new Demonstration()
  companion = new Companion(!course)
  lastRemark = ''
  quietUntil = 0
  radio.hidden = true
  speech.hidden = true
  view.actors.speakingAt = -Infinity
  student = new Student(level, tutorial ? undefined : storage.plan, student)
  if (tutorial) student.watching = true
  clear(!course)
  if (menu.open) menu.close()
  if (result.open) result.close()
  setReunion(false)
  gatherOn = false
  recenter()
  criticalUntil = hitstop = 0
  if (view.plunge) view.plunge.active = false
  canvas.style.opacity = ''
  resumeStick = undefined
  lastSmash = -Infinity
  forwardHeld = false
  game = new Game(level, { bossIntro: true })
  tutorial?.prepare(game)
  clearTimeout(warmTimer)
  paintLoading = !view.cached(level)
  courseLoad.hidden = !paintLoading
  if (paintLoading) {
    courseLoad.style.setProperty('--scene', 'url("' + preview(level) + '")')
    courseLoad.style.setProperty('--chip', accent(level))
    courseLoad.classList.toggle('longName', game.course.name.length > 9)
    el('loadNumber').textContent = tutorial ? 'Tutorial' : courseNumber()
    el('loadName').textContent = game.course.name
    el('loadTitle').textContent = game.course.title
    el('loadTip').textContent = tutorial ? 'Follow the gold rings to wake up your crew.' : game.course.tips[0]
  } else previewLevel(level)
  game.magnet = storage.wallet.magnet
  earnedCredits = payoutUntil = 0
  grid = new Grid(
    game,
    student,
    !tutorial && storage.reserve ? new Student(level, storage.reserve, grid.reserve) : undefined,
  )
  toastUntil = gainUntil = 0
  splits = new Splits(game.course.finish, tutorial ? undefined : storage.ghost)
  splitUntil = 0
  chain = new Chain()
  view.signal('recover', 0, game.p.z)
  view.flash = view.landTime = view.springTime = view.shakeTime = view.popTime = -99
  view.last.set(game.p.x, game.p.y, -game.p.z)
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  audio.unlock()
  if (previousMode !== mode) controls()
  refresh()
  showIntro(!tutorial && !!course)
  // Cover the last title or course frame until the tour camera has rendered.
  canvas.style.visibility = intro ? 'hidden' : ''
}
function setReunion(open: boolean) {
  el('reunion').hidden = !open
  result.classList.toggle('encore', open)
  result.setAttribute('aria-labelledby', open ? 'thanks' : 'verdict')
}
function showResults() {
  if (!resultReady()) return
  setReunion(false)
  result.classList.remove('entering')
  celebration = 2
  resultAt = performance.now()
  el('next').focus()
  syncMusic()
}
el('resultsButton').onclick = showResults
function finish() {
  el('runCredits').textContent = '+' + earnedCredits
  const team = grid.resolve()
  const gridBest = team ? storage.submitGrid(team) : false
  if (team) audio.play({ type: 'grid', value: team.lanes })
  const run = game.run
  const previous = storage.goals(game.level)
  const prevScore = storage.highScore
  const points = tflops(game.level, run.ticks, run.lanes, chain.best, game.warpPops)
  if (!tutorial) storage.submit(run, chain.best, game.warpPops)
  const improved = !tutorial && points === storage.highScore && points > prevScore
  el('earned').hidden = !!tutorial
  if (!tutorial)
    showMedals(el('earned'), storage.goals(game.level), {
      previous,
      lanes: run.lanes,
      ticks: run.ticks,
      chain: chain.best,
    })

  result.style.setProperty('--chip', accent(game.level))
  result.style.setProperty('--scene', 'url("' + preview(game.level) + '")')
  el('route').textContent = game.course.name + '  /  ' + (game.route || game.course.title)
  const { rank, goal } = grade(game.level, run.ticks, run.lanes)
  el('rank').textContent = rank
  el('verdict').innerHTML = team ? 'Grid <em>clear!</em>' : 'Course <em>clear!</em>'
  result.classList.toggle('still', settings.reduced)
  el('delivery').hidden = !!tutorial
  showDelivery(game, team)
  el('yourThreads').innerHTML = run.lanes + '<small> / 32</small>'
  el('bestChain').textContent = String(chain.best)
  el('elapsed').innerHTML = (run.ticks / HZ).toFixed(2) + '<small>s</small>'
  result.classList.toggle('completed', mode === 'adventure' && game.level === levels.at(-1))
  el('again').querySelector('span')!.textContent = 'Retry'
  el('medalNote').hidden = !result.classList.contains('completed')
  const outcome = el('outcome')
  outcome.hidden = !tutorial && !gridBest
  el('highlight').textContent = gridBest ? 'Grid record' : ''
  if (!tutorial) {
    const completed = game
    teach(game.level, demo, () => {
      if (game !== completed || !result.open) return
      if (!team)
        el('gridNote').textContent = storage.plan?.passed
          ? 'Retry to race 08'
          : storage.plan
            ? '08 reached ' + progress(storage.plan.reached, completed.level) + ' · Try again'
            : 'Retry to help 08'
      if (!grid.reserve && storage.reserve) {
        outcome.hidden = false
        el('highlight').textContent = gridBest ? 'Grid record · 09 unlocked' : '09 unlocked'
      }
      el('saveWarning').hidden = !storage.sessionOnly
    })
  }
  const next = el('next').querySelector('span')!
  if (mode === 'adventure') {
    storage.clearAdventure(game.level)
    const final = game.level === levels.at(-1)
    if (final) {
      el('verdict').innerHTML = 'Cluster <em>complete!</em>'
      el('route').textContent = 'Mirage defeated · All twelve GPUs online'
      const earned = levels.reduce((sum, id) => sum + storage.goals(id).filter((m) => m.earned).length, 0)
      el('medalNote').textContent =
        'Adventure complete! ' +
        earned +
        ' / 36 medals · ' +
        (earned === 36 ? 'Every medal collected!' : 'Replay any GPU to finish the set.')
    }
    next.textContent = final ? 'View cluster' : 'Next GPU · ' + courses[nextCourse()].name
  } else next.textContent = 'Next · ' + courses[nextCourse()].name
  el('score').innerHTML = points.toLocaleString() + ' <small>TFLOPS</small>'
  const { smashed, rescued } = game.encounters
  const stats = tutorial
    ? [game.boss.spec.name, 'Chain ' + chain.best]
    : [
        'PB ' + seconds(storage.fastest[game.level]!),
        ...(game.warpPops ? [game.warpPops + (game.warpPops === 1 ? ' warp pop' : ' warp pops')] : []),
        smashed + ' ' + (smashed === 1 ? 'bot' : 'bots') + ' smashed',
        rescued + ' rescued',
        ...(game.breakers.count
          ? [game.breakers.count + (game.breakers.count === 1 ? ' breaker' : ' breakers')]
          : []),
        ...(game.shuffles ? [game.shuffles + (game.shuffles === 1 ? ' shuffle' : ' shuffles')] : []),
        ...(game.perfectGathers
          ? [game.perfectGathers + (game.perfectGathers === 1 ? ' perfect gather' : ' perfect gathers')]
          : []),
        chain.falls + (chain.falls === 1 ? ' fall' : ' falls'),
      ]
  el('stats').replaceChildren(
    ...stats.map((text) => {
      const stat = document.createElement('span')
      stat.textContent = text
      return stat
    }),
  )
  const gridPB = team && (grid.reserve ? storage.trio : storage.grids[game.level])
  el('math').textContent =
    threads(run.lanes) +
    ' delivered in ' +
    (run.ticks / HZ).toFixed(2) +
    's' +
    (gridPB ? ' · Best Grid ' + seconds(gridPB.ticks) : '') +
    (goal && !tutorial ? ' · ' + goal : '')
  el('compare').textContent = tutorial
    ? 'Tutorial · No records saved'
    : improved
      ? 'New personal best'
      : 'Best · ' + storage.highScore.toLocaleString() + ' TFLOPS'
  el('coachName').hidden = !tutorial || !settings.dialogue
  if (tutorial) {
    el('route').textContent = 'Hopper · ' + threads(run.lanes) + ' home'
    el('verdict').innerHTML = 'Tutorial <em>clear!</em>'
    el('highlight').textContent = settings.dialogue
      ? 'What a stomp, 07! Race you to Tesla!'
      : 'Deadlock defeated!'
    el('again').querySelector('span')!.textContent = 'Replay tutorial'
    next.textContent = 'Race on ' + courses.tesla.name
  }
  details(false)
  setReunion(game.level === 'ada' && !tutorial)
  refresh()
  clear(true)
  celebration = settings.reduced ? 2 : 0
  result.classList.toggle('entering', !settings.reduced)
  el('saveWarning').hidden = !storage.sessionOnly
  finishLook()
  result.showModal()
  resultAt = performance.now()
  el(el('reunion').hidden ? 'next' : 'resultsButton').focus()
}
function details(open: boolean) {
  result.setAttribute('aria-labelledby', open ? 'compare' : 'verdict')
  result.classList.toggle('breakdown', open)
  el('runDetails').hidden = !open
  el('summary').hidden = open
  el('showDetails').setAttribute('aria-expanded', String(open))
  el('showDetails').querySelector('span')!.textContent = open ? 'Summary' : 'Run details'
}
el('showDetails').onclick = () => details(!!el('runDetails').hidden)
for (let i = 0; i < 30; i++) {
  const spark = document.createElement('i')
  const angle = i * 2.4
  const r = 39 + (i % 5) * 3
  spark.style.left = 50 + Math.cos(angle) * r + '%'
  spark.style.top = 46 + Math.sin(angle) * r * 0.9 + '%'
  spark.style.rotate = i * 59 + 'deg'
  spark.style.animationDelay = -i * 0.29 + 's'
  el('sparks').append(spark)
}
el('restart').onclick = el('again').onclick = () => restart()
function leaveResult() {
  if (!el('reunion').hidden) showResults()
  else if (!el('runDetails').hidden) details(false)
  else choose()
}
result.oncancel = (e) => {
  e.preventDefault()
  leaveResult()
}
// Keyup still runs in menus. Keep held movement on manual pause and quick retry.
function clear(keepHeld = false) {
  if (!keepHeld) held.clear()
  touch.clear()
  gatherHeld = false
  pending = {}
  clock.fraction = 0
}
function pause() {
  if (title.open || selector.open || menu.open || result.open || shop.dialog.open || !ready) return
  if (film.open) film.skip()
  if (device === 'touch' && !game.ground && (touch.input.x || touch.input.z))
    resumeStick = { x: touch.input.x, z: touch.input.z, until: game.tick + 48 }
  clear(true)
  audio.pause()
  paused.open(game)
}
function resume() {
  guardRun()
  clear(true)
  if (!lostGraphics) el('failure').hidden = true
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
// A second thumb may never get a click. Act on contact, then consume
// that finger's synthesized click even if a dialog has opened beneath it.
let hudTouch: PointerEvent | undefined
document.addEventListener(
  'pointerdown',
  () => {
    hudTouch = undefined
  },
  true,
)
document.addEventListener(
  'click',
  (event) => {
    if (!hudTouch || !event.detail) return
    const touch = hudTouch
    hudTouch = undefined
    if (Math.hypot(event.clientX - touch.clientX, event.clientY - touch.clientY) < 24) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  },
  true,
)
for (const id of ['menu', 'mute', 'choose', 'wallet']) {
  const button = el(id)
  button.onpointerdown = (event) => {
    if (event.pointerType !== 'touch') return
    event.preventDefault()
    hudTouch = event
    button.click()
  }
}
window.addEventListener('gamepaddisconnected', () => {
  if (device === 'gamepad') pause()
})
screen.orientation?.addEventListener('change', () => {
  if (device === 'touch' && game.tick) pause()
})
el('resume').onclick = resume
el('mute').onclick = mute
for (const k of switches) {
  const toggle = document.getElementById(k) as HTMLInputElement | null
  if (!toggle) continue
  toggle.onchange = () => {
    settings[k] = toggle.checked
    if (k === 'holdGather') gatherOn = false
    storage.writeSettings()
    refresh()
    controls()
    if (k === 'low') resize()
    if (k === 'reduced' && toggle.checked) showIntro(false)
  }
}
for (const id of sliders) {
  const slider = el(id) as HTMLInputElement
  slider.oninput = () => {
    settings[id] = slider.valueAsNumber
    storage.writeSettings()
    refresh()
  }
}
window.addEventListener('storage', (e) => {
  if (e.key !== 'brrrr.warp.settings' || !e.newValue || !ready) return
  const { holdGather, low } = settings
  storage.readSettings()
  if (settings.holdGather !== holdGather) gatherOn = false
  refresh()
  controls()
  if (settings.low !== low) resize()
})
const courseKeys = [...'1234567890'].map((n) => 'Digit' + n).concat('Minus', 'Equal')
window.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || !ready) return
  const code = e.code
  useDevice('keyboard')
  if (film.open) {
    if (code === keys.mute && !e.repeat) mute()
    if (['Enter', 'NumpadEnter', 'Space', 'Escape', keys.jump].includes(code)) {
      e.preventDefault()
      if (!e.repeat) film.skip()
    }
    return
  }
  if (shop.dialog.open || lostGraphics) return
  if (result.open && !selector.open && !el('reunion').hidden) {
    if (['Enter', 'NumpadEnter', 'Space', 'Escape', keys.jump].includes(code)) {
      e.preventDefault()
      if (!e.repeat) showResults()
    }
    if (code === keys.mute && !e.repeat) mute()
    return
  }
  const shortcut = levels[courseKeys.indexOf(code)]
  if (menu.open && !selector.open && paused.keydown(e, !!shortcut)) return
  if (e.ctrlKey || e.altKey || e.metaKey) return
  if ((menu.open || selector.open) && !title.open && /^Key[WASD]$|^Arrow/.test(code)) held.add(code)
  if (menu.open && !selector.open && shortcut) return
  const activate = code === 'Enter' || code === 'NumpadEnter' || code === 'Space'
  if (title.open || selector.open) {
    if (activate && e.repeat) {
      e.preventDefault()
      return
    }
    if (!e.repeat && code === 'KeyT' && !onMap()) {
      e.preventDefault()
      startTutorial()
      return
    }
    if (!e.repeat && code === 'KeyF' && (!selector.open || onMap())) {
      choose('free')
      return
    }
    if (!e.repeat && code === 'KeyA' && !onMap()) {
      choose('adventure')
      return
    }
    if (!selector.open) {
      if (code === 'Escape') {
        e.preventDefault()
        if (!e.repeat && !el('moreChoices').hidden) titleMore(false)
      } else if (code === 'KeyS' && !e.repeat) openShop()
      else if (activate) {
        e.preventDefault()
        if (e.target instanceof HTMLButtonElement) e.target.click()
        else choose('adventure')
      }
      return
    }
  }
  if (!e.repeat && !Object.values(keys).includes(code)) {
    if (code === 'KeyL') {
      selector.open ? back() : choose()
      return
    }
    if (shortcut) {
      if (selector.open ? !onMap() : mode === 'free') restart(shortcut, 'free')
      return
    }
  }
  // Chrome closes a dialog on the second Escape in a row whatever oncancel
  // says, so answer the key itself.
  if (code === 'Escape' && (selector.open || result.open)) {
    e.preventDefault()
    if (!e.repeat) selector.open ? back() : leaveResult()
    return
  }
  if (selector.open) return
  if (result.open) {
    if (activate && (e.repeat || !resultReady())) {
      e.preventDefault()
      return
    }
    if (code === 'ArrowLeft' || code === 'ArrowRight') {
      e.preventDefault()
      const choices = Array.from(result.querySelectorAll('button')).filter((b) => b.getClientRects().length)
      const index = choices.indexOf(document.activeElement as HTMLButtonElement)
      choices[(index + (code === 'ArrowLeft' ? -1 : 1) + choices.length) % choices.length].focus()
    }
    if (!e.repeat && code === keys.restart) restart()
    return
  }
  if (menu.open) return
  if (code === 'Escape') {
    e.preventDefault()
    if (!e.repeat) pause()
    return
  }
  if (e.target instanceof HTMLButtonElement && (code === 'Space' || code === 'Enter')) return
  audio.unlock()
  if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault()
  if (e.repeat && /^Key[WASD]$|^Arrow/.test(code)) held.add(code)
  if (e.repeat || held.has(code)) return
  if (intro && (code === keys.jump || code === 'Enter')) {
    e.preventDefault()
    showIntro(false)
    return
  }
  held.add(code)
  if (code === keys.mute) mute()
  if (code === 'KeyQ') recenter()
  if (code === keys.restart) restart()
  if (code === keys.jump) pending.jump = true
  const otherShift =
    keys.gather === 'ShiftLeft' && code === 'ShiftRight' && !Object.values(keys).includes(code)
  if (code === keys.gather || otherShift) toggleGather()
})
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') useDevice('touch')
  if (!film.open && !title.open && !menu.open && !selector.open && !result.open && !shop.dialog.open && ready)
    audio.unlock()
})
window.addEventListener('keyup', (e) => held.delete(e.code))
function loseFocus() {
  held.clear()
  pause()
}
window.addEventListener('blur', loseFocus)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) loseFocus()
})
function resize() {
  view?.resize(settings.low)
  // Resizing clears WebGL's buffer. Redraw the frozen scene without advancing the run.
  if (menu.open) view.draw(intro?.cameraFor(view.camera))
}
window.addEventListener('resize', resize)
canvas.onpointerdown = (e) => {
  audio.unlock()
  if (e.pointerType === 'touch') {
    if (e.timeStamp - lastTap < 300) recenter()
    lastTap = e.timeStamp
  }
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  if (tutorial || intro || game.tunnel || !canvas.hasPointerCapture(e.pointerId) || !ready) return
  lastLook = game.tick
  view.yaw += (e.movementX || 0) * 0.005
  view.pitch = Math.min(0.18, Math.max(-0.55, view.pitch - (e.movementY || 0) * 0.004))
}
function navigate(panel: HTMLDialogElement, pressed: (n: number) => boolean) {
  const buttons = Array.from(panel.querySelectorAll('button')).filter(
    (b) => !b.disabled && b.getClientRects().length,
  )
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
  if (pressed(0)) buttons[index]?.click()
  else if (pressed(12) || pressed(13) || pressed(14) || pressed(15))
    buttons[(index + (pressed(12) || pressed(14) ? -1 : 1) + buttons.length) % buttons.length]?.focus()
}
function poll(dt: number) {
  const pad = controller()
  const b = pad?.buttons.map((k) => k.pressed) ?? []
  if (onMap() && !shop.dialog.open) cluster.steer(pad)
  else if (pad) {
    b[12] ||= pad.axes[1] < -0.6
    b[13] ||= pad.axes[1] > 0.6
    b[14] ||= pad.axes[0] < -0.6
    b[15] ||= pad.axes[0] > 0.6
  }
  const pressed = (n: number) => b[n] && !padButtons[n]
  const usingPad = pad && (b.some(Boolean) || pad.axes.some((a) => Math.abs(a) > 0.2))
  if (usingPad) useDevice('gamepad')
  else if (!pad && device === 'gamepad') useDevice(defaultDevice())
  if (film.open) {
    if (pressed(0) || pressed(1) || pressed(9)) film.skip()
    else if (pressed(2)) mute()
    padButtons = b
    return {}
  }
  if (shop.dialog.open) {
    shop.gamepad(pressed)
    padButtons = b
    return {}
  }
  if (menu.open && !selector.open) {
    if (pressed(9) && !title.open) resume()
    else if (pressed(2)) mute()
    else paused.gamepad(pressed)
    padButtons = b
    return {}
  }
  if ((title.open || selector.open) && pressed(4)) {
    startTutorial()
    padButtons = b
    return {}
  }
  if (selector.open) {
    const active = onMap() ? cluster : picker
    if (pressed(1) || pressed(8)) back()
    else if (pressed(3)) choose(onMap() ? 'free' : 'adventure')
    else if (pressed(0)) active.play()
    else if (onMap()) {
      if (pressed(12)) cluster.direction(0, -1)
      else if (pressed(13)) cluster.direction(0, 1)
      else if (pressed(14)) cluster.direction(-1, 0)
      else if (pressed(15)) cluster.direction(1, 0)
    } else if (pressed(12) || pressed(14)) picker.move(-1)
    else if (pressed(13) || pressed(15)) picker.move(1)
    padButtons = b
    return {}
  }
  if (title.open) {
    if (pressed(1) && !el('moreChoices').hidden) titleMore(false)
    else if (pressed(9)) choose('adventure')
    else if (pressed(3)) choose('free')
    else if (pressed(2)) openShop()
    else navigate(title, pressed)
    padButtons = b
    return {}
  }
  if (result.open && !el('reunion').hidden) {
    if (pressed(0) || pressed(1) || pressed(2) || pressed(9)) showResults()
    padButtons = b
    return {}
  }
  if (pressed(8)) {
    choose()
    padButtons = b
    return {}
  }
  if (result.open) {
    // X is also Gather, so a late tap can land here too.
    if (!resultReady()) {
      padButtons = b
      return {}
    }
    if (pressed(1)) choose()
    else if (pressed(2)) advanceRound()
    else if (pressed(3)) restart()
    else navigate(result, pressed)
    padButtons = b
    return {}
  }
  if (usingPad) {
    if (pressed(9)) {
      pause()
    } else {
      audio.unlock()
      if (pressed(0)) {
        if (intro) showIntro(false)
        else pending.jump = true
      }
      if (pressed(2) || pressed(5)) toggleGather()
      if (pressed(3)) restart()
      if (pressed(11)) recenter()
      if (Math.abs(pad.axes[2]) > 0.2 || Math.abs(pad.axes[3]) > 0.2) lastLook = game.tick
      if (!tutorial && !intro && !game.tunnel && Math.abs(pad.axes[2]) > 0.2)
        view.yaw += pad.axes[2] * dt * 2.7
      if (!tutorial && !intro && !game.tunnel && Math.abs(pad.axes[3]) > 0.2)
        view.pitch = Math.max(-0.55, Math.min(0.18, view.pitch - pad.axes[3] * dt * 1.6))
    }
  }
  padButtons = b
  const down = (a: string, b: string) => Number(held.has(a) || held.has(b))
  const x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
  // Running into a tunnel often leaves W held. Pressing S there means down.
  const reverse = down('KeyS', 'ArrowDown')
  const z = game.tunnel && reverse ? -1 : down('KeyW', 'ArrowUp') - reverse
  // Take both axes from one device so drift cannot bypass the stick dead zone.
  if (
    game.tick >= (resumeStick?.until ?? 0) ||
    game.ground ||
    touch.input.x ||
    touch.input.z ||
    device !== 'touch'
  )
    resumeStick = undefined
  const move = x || z ? { x, z } : touch.input.x || touch.input.z ? touch.input : resumeStick
  if (device !== 'keyboard' && game.tick - lastLook > HZ * 0.5 && game.currentSpeed > 1) {
    view.yaw = Math.atan2(Math.sin(view.yaw), Math.cos(view.yaw)) * Math.exp(-dt * 5)
    view.pitch *= Math.exp(-dt * 5)
  }
  const axis = (value: number) => Math.round(value * 64) / 64
  const forward = axis(move?.z ?? -(pad?.axes[1] ?? 0))
  if (!game.tunnel) forwardHeld = forward > 0.25
  else if (
    (forward < 0.25 && !down('KeyW', 'ArrowUp')) ||
    (device === 'touch' && Math.abs(touch.input.x) > 0.28)
  )
    forwardHeld = false
  const wall = game.tunnel && gateFor(game.tunnel)
  const steer = axis(move?.x ?? pad?.axes[0] ?? 0)
  // W held since the entrance doesn't climb at a side gate, unless 07 is
  // reaching for a packet or gold port up on that side.
  const passed = !!wall && !wall.express && game.tunnel!.packet > game.tunnel!.next
  const reaching =
    !!wall && (!passed || wall.kind === 'helix') && wall.packet.y > 0 && steer * wall.packet.x > 0
  // A tap latches Gather. Holding through the charge also lets the same
  // press fire on release, across keyboard, controller and touch.
  const heldNow = holdingGather(b)
  if (!settings.holdGather && gatherHeld && !heldNow && game.drainingCoherence && game.coherence.popReady)
    gatherOn = false
  gatherHeld = heldNow
  const sideways =
    (wall?.opening === 'left' || wall?.opening === 'right' || wall?.opening === 'center') && !reaching
  return {
    x: steer,
    z: forwardHeld && sideways && forward > 0 ? 0 : forward,
    jumpHeld: held.has(keys.jump) || !!b[0] || touch.input.jumpHeld,
    gather: settings.holdGather ? gatherHeld : gatherOn,
    brake: held.has(keys.brake) || !!b[6] || touch.input.brake,
    yaw: game.boss.active ? 0 : Math.round(view.yaw * 512) / 512,
  }
}
// Replacing unchanged text nodes still invalidates HUD layout.
function hudText(id: string, value: string) {
  const node = el(id)
  if (node.textContent === value) return
  if (node.childNodes.length === 1 && node.firstChild instanceof Text) node.firstChild.data = value
  else node.textContent = value
}
function hudVisible(node: HTMLElement, visible: boolean) {
  if (node.hidden === visible) node.hidden = !visible
}
function updateCoherence() {
  const { remaining, stage, popReady, overheat } = game.coherence
  const meter = el('coherence')
  const gathered = settings.holdGather ? game.gathering : gatherOn
  const active = gathered || remaining < capacity || overheat > 0
  hudVisible(meter, active)
  const fraction = remaining / capacity
  const color =
    stage === 'overheat'
      ? '#ff4d4f'
      : stage === 'critical'
        ? '#ff625d'
        : stage === 'unstable'
          ? '#ff9d38'
          : popReady
            ? '#ffe45e'
            : 'var(--mint)'
  if (active) {
    const percent = String(Math.ceil((1 - fraction) * 100))
    if (meter.ariaValueNow !== percent) meter.ariaValueNow = percent
    meter.style.setProperty('--charge', String(1 - fraction))
    meter.parentElement!.style.setProperty('--signal', color)
    meter.parentElement!.classList.toggle('pop-ready', popReady && gathered)
    meter.parentElement!.classList.toggle('overheat', overheat > 0)
  }
  if (device === 'touch') {
    const button = el('gather')
    if (button.ariaPressed !== String(gathered)) button.ariaPressed = String(gathered)
    button.classList.toggle('pressed', gathered)
    button.classList.toggle('charging', active)
    button.style.setProperty('--charge', (1 - fraction) * 100 + '%')
    button.style.setProperty('--signal', color)
    const ready = game.drainingCoherence && popReady
    const action = settings.holdGather || (ready && gatherHeld) ? 'Release' : ready ? 'Blast' : 'Spread'
    hudText('gatherLabel', gathered ? action : 'Gather')
  }
}
function formationStatus() {
  const { stage, popReady, overheat } = game.coherence
  const release = settings.holdGather || gatherHeld
  if (game.drainingCoherence && (overheat || stage === 'critical'))
    return release ? 'Release now!' : device === 'touch' ? 'Tap Blast!' : 'Tap ' + gatherKey + '!'
  if (game.glide) return 'Drones ' + game.glide.kills + '/' + game.glide.drones.length
  if (game.drainingCoherence && popReady) {
    if (tutorial) return 'Warp Pop ready'
    if (device === 'touch') return game.hammer ? 'Hammer Ready' : 'Warp Pop Ready'
    return (release ? 'Release ' : 'Tap ') + gatherKey + (game.hammer ? ' · Hammer' : ' · Blast')
  }
  if (game.drainingCoherence && game.coherence.charge > 0) return 'Charging…'
  if (tutorial?.stage === 'rings') return '32 = 1 warp'
  if (tutorial) {
    if (game.rail >= 0 && game.boostUntil > game.tick) return 'Rail boost!'
    if (game.warpPopBoost > 0) return 'Warp Pop!'
    if (game.gathering || game.tight > 0.55) return 'Gathered'
    return game.lanes === 32 ? 'Full warp' : 'Threads'
  }
  if (game.overclock) return 'Overclock · ' + game.overclock.hits.size + '/' + game.overclock.strips.length
  if (game.split) return 'Warp Split'
  if (game.boss.active && game.boss.crewShield) return 'Thread shield'
  if (game.boss.active && game.boss.guard) return 'Guard ready'
  if (game.shared && !game.boss.active) return 'Shared Memory ×' + game.shared
  if (game.armored) return 'Merged'
  if (game.warpPopBoost > 0) return 'WARP POP!'
  return game.gathering || game.tight > 0.55 ? 'Gathered' : 'Threads'
}
function updatePowerTimer() {
  const crew = game.crew
  const active = crew.active
  if (active) {
    const kind = active.kind
    const timer = el('powerTimer')
    const pending =
      kind === 'beam' ? crew.spinning === undefined : kind === 'bridge' && crew.built === undefined
    const charge = crew.spinning === undefined ? 0 : (game.tick - crew.spinning) / spinTicks
    const fraction = pending
      ? 1
      : kind === 'beam'
        ? charge
        : (active.end - game.p.z) / (active.end - active.z)
    hudVisible(el('effect'), true)
    if (timer.dataset.power !== kind) timer.dataset.power = kind
    timer.style.setProperty('--remaining', Math.min(100, Math.max(0, 100 * fraction)) + '%')
    hudText('powerName', crewNames[kind])
    hudText('powerTime', pending ? 'Ready' : kind === 'beam' ? Math.round(charge * 100) + '%' : '')
    hudVisible(el('powerHint'), settings.hints)
    hudText(
      'powerHint',
      kind === 'runners'
        ? 'Threads fetch nearby rings'
        : kind === 'beam'
          ? pending
            ? 'Gather to break the wall'
            : 'Firing at the wall'
          : pending
            ? 'Gather to build'
            : 'Cross the cyan tiles',
    )
    return
  }
  const { effect, until } = game.encounters
  const show = effect === 'mega'
  hudVisible(el('effect'), show && !game.glide && !game.split)
  if (!show) return
  const timer = el('powerTimer')
  const { name, ticks, hint } = drives[effect]
  const left = until - game.tick
  if (timer.dataset.power !== effect) timer.dataset.power = effect
  timer.style.setProperty('--remaining', (100 * left) / ticks + '%')
  hudText('powerName', name)
  hudText('powerTime', (Math.ceil((10 * left) / HZ) / 10).toFixed(1) + 's')
  hudVisible(el('powerHint'), settings.hints && !game.boss.active && !game.tunnel)
  hudText('powerHint', hint)
}
function gridTally(id: string, runner: Game, status = '') {
  if (!status && runner.finished) status = '✓ ' + seconds(runner.tick)
  if (!status && runner.delay) status = '+' + seconds(runner.delay)
  const value = status || String(runner.lanes)
  const node = el(id)
  if (node.textContent === value) return
  hudText(id, value)
  node.classList.toggle('count', !status)
  node.setAttribute('aria-label', status || threads(runner.lanes))
}
function updateGrid() {
  hudVisible(el('tracker'), !tutorial && (student.racing || !!grid.reserve))
  hudVisible(el('plan'), !game.tick && !!student.plan && student.racing)
  const other = student.game
  const dock = other.dock || student.plan
  hudText('playerDock', game.dock ? 'SM ' + game.dock : 'You')
  hudText('partnerDock', dock ? 'SM ' + dock : '')
  el('playerProgress').style.width = game.finished ? '100%' : progress(game.p.z, game.level)
  el('progress').style.width = other.finished
    ? '100%'
    : progress(student.watching ? game.p.z : student.farthest, game.level)
  gridTally('playerStatus', game)
  const ready = student.racing ? 'Race ready' : 'Ready'
  gridTally('status', other, student.watching ? 'Following' : game.tick ? '' : ready)
  const third = grid.reserve
  hudVisible(el('reserve'), !!third)
  if (third) {
    hudText('third', 'SM ' + (third.game.dock || third.plan))
    gridTally('thirdStatus', third.game, game.tick ? '' : 'Race ready')
    el('thirdProgress').style.width = third.game.finished ? '100%' : progress(third.farthest, game.level)
  }
}
function hud() {
  hudVisible(el('payout'), game.tick < payoutUntil)
  document.body.classList.toggle('running', !!game.tick || !!tutorial)
  if (tutorial) {
    const [n, key, action, tip] = tutorial.prompt(
      device !== 'keyboard',
      jumpKey,
      gatherKey,
      settings.holdGather ? gatherHeld : gatherOn,
      settings.holdGather || gatherHeld,
      game.coherence.overheat > 0,
    )
    const guide = el('guide')
    if (guide.dataset.step !== String(n)) {
      guide.dataset.step = String(n)
      hudText('guideProgress', 'Tutorial ' + n + ' / 7')
      el('guideTrack')
        .querySelectorAll('i')
        .forEach((tick, i) => {
          tick.className = i + 1 < n ? 'done' : i + 1 === n ? 'current' : ''
        })
    }
    const cue = el('guideKey')
    if (cue.textContent !== key) {
      // Separate the alternate keys and the press verb without changing the spoken instruction.
      const parts = key.split(/( \/ |^Stick |^Tap |^Hold |^Release )/).filter(Boolean)
      cue.replaceChildren(
        ...parts.map((part) => {
          const label = document.createElement(part.endsWith(' ') ? 'span' : 'b')
          label.textContent = part
          const turn = '→↓←↑'.indexOf(part)
          if (turn >= 0) {
            label.className = 'arrow'
            label.style.setProperty('--turn', turn * 90 + 'deg')
          }
          return label
        }),
      )
    }
    const control = key.startsWith('Stick')
      ? 'stick'
      : key === jumpKey
        ? 'jump'
        : key.endsWith(gatherKey) || key.endsWith('Blast')
          ? 'gather'
          : ''
    if (guide.dataset.control !== control) guide.dataset.control = control
    // Read analogue deflection, including gentle turns below the menu's D-pad threshold.
    const axes = device === 'gamepad' && control === 'stick' ? controller()?.axes : undefined
    const x = axes?.[0] ?? touch.input.x
    const z = axes ? -axes[1] : touch.input.z
    const steering =
      (key.endsWith('↑') && forwardHeld) ||
      (key.endsWith('←') && (held.has('KeyA') || held.has('ArrowLeft') || x < -0.25)) ||
      (key.endsWith('→') && (held.has('KeyD') || held.has('ArrowRight') || x > 0.25)) ||
      (key.endsWith('↓') && (held.has('KeyS') || held.has('ArrowDown') || z < -0.25))
    const pressed =
      steering ||
      (control === 'jump' && (held.has(keys.jump) || padButtons[0] || touch.input.jumpHeld)) ||
      (control === 'gather' && gatherHeld)
    guide.classList.toggle('pressed', pressed)
    guide.classList.toggle('compact', (steering && tutorial.stage !== 'rail') || key === '✓')
    guide.classList.toggle('ready', game.coherence.popReady && control === 'gather')
    guide.classList.toggle('reward', key === '✓' || tutorial.stage === 'finish')
    hudText('guideAction', action)
    hudText('guideTip', tip)
  }
  updateGrid()
  const powered = !!game.encounters.effect || !!game.crew.active
  hudVisible(el('gain'), game.tick < gainUntil)
  hudVisible(el('chain'), !!chain.count)
  hudVisible(el('split'), game.tick < splitUntil && settings.ghost && !powered && !game.boss.active)
  hudText('time', (game.tick / HZ).toFixed(2).padStart(5, '0'))
  el('timeTarget').classList.toggle('missed', game.tick >= targets[game.level][0] * HZ)
  updatePowerTimer()
  updateCoherence()
  hudText('state', formationStatus())
  hudText('lanes', String(game.lanes))
  el('lanes').classList.toggle('full', game.lanes === 32)
  const vote = settings.hints && game.landingVote
  const hot = game.drainingCoherence && (game.coherence.stage === 'critical' || game.coherence.overheat > 0)
  lights.forEach((lamp, n) => {
    const state =
      n < game.lanes
        ? (hot && n === game.lanes - 1 && n > 0) || (vote && vote.risk & (1 << n))
          ? 'risk'
          : game.split && n % 2 === 0
            ? 'gold'
            : 'lit'
        : n < game.awake
          ? 'out'
          : ''
    if (lamp.className !== state) lamp.className = state
  })
  const run = game.tunnel
  const wall = run && gateFor(run)
  const pipe = game.overclock
  if (device === 'touch') {
    el('touchControls').classList.toggle('flying', !!run)
    el('touchControls').classList.toggle('routing', run?.tube.kind === 'orbit')
    el('jump').classList.toggle('charged', !!run?.loaded && !run.armed)
    hudText('jumpLabel', run ? (run.armed ? 'Armed' : 'Boost') : game.glide ? 'Roll' : 'Jump')
  }
  const boss = game.boss
  const fork = !!pipe || !!game.split
  hudVisible(el('guide'), !!tutorial && !boss.charging)
  hudVisible(
    el('rush'),
    !pipe && (!tutorial || boss.charging) && (!!wall || boss.active || game.ascending || !!game.split),
  )
  el('rush').classList.toggle('charging', boss.charging)
  // Live speed / flow meter hooks (gracefully optional for redesigned HUD)
  const speedNode = document.getElementById('speed')
  if (speedNode) hudText('speed', String(Math.round((pipe?.pace ?? game.currentSpeed) * 10)))
  const flow = pipe ? pipe.hits.size / pipe.strips.length : Math.min(1, game.flow + game.warpPopBoost * 0.4)
  document.getElementById('flowBar')?.style.setProperty('--flow', String(flow))
  document.body.classList.toggle('brrrr', !!pipe || game.flow > 0.65 || game.warpPopBoost > 0)
  // Give one cue at a time. An optional target should never displace a landing cue.
  let tip
  let caption = false
  if (settings.hints && !tutorial && !intro && !boss.active && !game.ascending && !fork && !run) {
    const flight =
      game.level !== 'tesla' || game.glide || game.paths.some(({ pad }) => Math.abs(pad.x - game.p.x) < 2.5)
        ? game.glideHint
        : undefined
    const pad = game.splitRoute?.pad
    const launch = (game.gatheredForLaunch ? '' : gatherKey + ' + ') + jumpKey
    if (
      pad &&
      !game.splitUsed &&
      game.lanes > 1 &&
      game.ground !== 'sprint' &&
      pad.z - game.p.z < 14 &&
      pad.z - game.p.z > -pad.d / 2 &&
      game.p.x > pad.x - 6
    ) {
      tip = onSplitPad(game)
        ? [launch, 'Warp Split']
        : [
            Math.abs(game.p.x - pad.x) < pad.w / 2
              ? 'Warp Split'
              : game.p.x < pad.x
                ? 'Warp Split →'
                : '← Warp Split',
            launch + ' on twin arrows',
          ]
      caption = tip[0] !== launch
    } else if (flight) {
      caption = true
      const glide = game.glide
      let label = 'Glider · Gather to fire'
      if (glide) {
        const gate = glide.gates[glide.next]
        label = 'Landing'
        if (gate) {
          label = 'Gate ' + (glide.next + 1) + '/' + glide.gates.length
          if (glide.next === glide.gates.length - 1)
            label += device === 'touch' ? ' · Then tap Roll' : ' · Then ' + jumpKey + ' to roll'
          else if (gate.fold) label += ' · Gather to fire'
          else if (!glide.path.stunts.has(glide.next)) label += ' · Roll for credits'
        }
      }
      const cue = glide
        ? flight.replace('Jump to roll', device === 'touch' ? 'Roll' : jumpKey + ' to roll')
        : flight.replace('Gather + Jump', launch)
      tip = [label, cue]
    } else {
      const move = !storage.best && coach(game, device !== 'keyboard', jumpKey, gatherKey, device === 'touch')
      const lineUp = !!move && /^Steer|left|right/.test(move[1])
      tip = briefing(game, gatherKey, !!move && move[0].includes(jumpKey), lineUp)
      // Hopping straight ahead is no help if the next tile is off to one side.
      if (tip?.[0] === 'Cache lines' && lineUp) tip = undefined
      caption = !!tip && tip[0] !== gatherKey && tip[0] !== 'Spread'
      if (!tip && !move && game.locks.hint) {
        tip = game.locks.hint
        caption = true
      }
      if (!tip && move) tip = move
      if (!tip && !game.ride && !game.glide && game.breakers.hint) {
        tip = ['Breaker', game.breakers.hint]
        caption = true
      }
    }
  }
  const guards = game.encounters.foes
  const room = game.course.syncs.find(
    (s) => !s.destructible && guards.armed.has(s.id) && !guards.opened.has(s.id) && inRoom(s, game.p),
  )
  const barrier = el('syncStatus')
  hudVisible(barrier, !!room && !intro)
  if (room) {
    const captain = room.captain && guards.list.find((f) => f.spec.captain && !f.dead)
    if (captain) {
      tip = undefined
      const plates = '◆'.repeat(captain.plates) + '◇'.repeat(3 - captain.plates)
      hudText('syncTitle', captains[game.level].name + '   ' + plates)
      hudText(
        'syncCount',
        game.tick - captain.lastPlate < hitPause ? 'Plate broken!' : captainHint(captain, gatherKey),
      )
    } else {
      const age = game.tick - guards.armed.get(room.id)!
      const count = guards.list.filter((f) => !f.dead && f.spec.wave === room.id).length
      hudText('syncTitle', 'Synchronized barrier')
      hudText(
        'syncCount',
        room.duration
          ? 'Clear or survive ' + Math.max(0, (room.duration - age) / HZ).toFixed(1) + 's'
          : count
            ? 'Defeat ' + count + (count === 1 ? ' enemy' : ' enemies')
            : 'One more incoming',
      )
    }
  }
  const chased = !!game.chase.active
  const alarm = el('wall')
  hudVisible(alarm, chased)
  if (chased) {
    const gap = Math.max(0, game.chase.gap(game))
    hudText('pursuer', game.chase.active!.pursuer)
    hudText('wallGap', Math.round(gap) + ' m')
    tip = undefined
    alarm.classList.toggle('near', gap < 9)
    // The alarm's two light strips close in as the wall gains ground.
    alarm.style.setProperty('--proximity', Math.max(0, 100 - Math.round(gap * 8)) + '%')
  }
  document.body.classList.toggle('chased', chased)
  // A hit message can wait for a cue that prevents the next fall.
  const urgent =
    !!tip &&
    (tip[0].includes(jumpKey) || ['Memory banks', 'Sync barrier'].includes(tip[0]) || /decks$/.test(tip[1]))
  if (criticalUntil > game.tick && !urgent) tip = undefined
  hudVisible(coaching, !!tip)
  if (tip) {
    if (criticalUntil <= game.tick || urgent) toastUntil = 0
    coaching.classList.toggle('captioned', caption || tip[0].length > 9)
    hudText('cueLine', tip[1])
    const key = el('cueKey')
    if (key.textContent !== tip[0]) {
      key.textContent = tip[0]
      const arrow = tip[0].length === 1 ? '→↓←↑'.indexOf(tip[0]) : -1
      key.classList.toggle('arrow', arrow >= 0)
      if (arrow >= 0) key.style.setProperty('--turn', arrow * 90 + 'deg')
    }
  }
  hudVisible(
    el('controls'),
    !tutorial &&
      settings.hints &&
      !tip &&
      !run &&
      !boss.active &&
      !fork &&
      game.tick <= HZ * 2 &&
      (!settings.dialogue || !game.tick),
  )
  el('rush').classList.toggle('twin', !!game.split)
  el('rush').classList.toggle('battle', boss.active || game.ascending)
  hudVisible(el('boss'), boss.active)
  if (boss.active) {
    const hp = el('health')
    hudText('bossName', boss.spec.name)
    hudVisible(el('bossForm'), game.level === 'ada')
    if (game.level === 'ada') hudText('bossForm', 'I'.repeat(boss.act) + ' · ' + forms[boss.act - 1])
    if (hp.childElementCount !== boss.pips)
      hp.replaceChildren(...Array.from({ length: boss.pips }, () => document.createElement('i')))
    const damage = boss.damage - Number(boss.contactAge < 0)
    // Three acts, three stretches of the health bar.
    if (boss.acts)
      Array.from(hp.children).forEach((pip, i) => {
        const hit = hp.childElementCount - 1 - i
        pip.classList.toggle('panic', hit >= boss.spec.hp && hit < boss.spec.hp + 3)
        pip.classList.toggle('overdrive', hit >= boss.spec.hp + 3)
        pip.classList.toggle('notch', hit === boss.spec.hp - 1 || hit === boss.spec.hp + 2)
      })
    for (let i = 0; i < hp.childElementCount; i++)
      hp.children[i].classList.toggle('empty', i >= hp.childElementCount - damage)
    hp.classList.toggle('impact', !settings.reduced && boss.contactAge >= 0 && boss.contactAge < 22)
    const cue = boss.cue(game)
    const gathered = settings.holdGather ? game.gathering : gatherOn
    hudText('rushCount', boss.charging && !tutorial ? jumpKey + ' to skip' : cue.label)
    const parry = gathered
      ? settings.holdGather
        ? 'Release, then gather'
        : 'Spread, then gather'
      : cue.action.replace(/(tap) Gather/i, '$1 ' + gatherKey)
    hudText(
      'rushCue',
      tutorial && boss.charging
        ? jumpKey + ' when he dives'
        : /tap Gather/i.test(cue.action)
          ? parry
          : cue.action,
    )
    el('rushMeter').style.width = cue.progress * 100 + '%'
    el('rush').classList.toggle('warning', cue.warning)
  } else {
    el('rush').classList.toggle('warning', false)
    if (game.ascending) {
      hudText('rushCount', 'Arena lift')
      hudText('rushCue', boss.spec.name)
      el('rushMeter').style.width = (game.liftAge / liftTicks) * 100 + '%'
    } else if (game.split) {
      const { gate, route, next, hits } = game.split
      const dir =
        gate && gate.x < route.center ? '← Left' : gate && gate.x > route.center ? 'Right →' : 'Center'
      hudText('rushCount', 'Warp Split · ' + hits + ' / ' + route.gates.length)
      hudText(
        'rushCue',
        gate
          ? dir + ' · ' + (gate.gather ? 'Gather' : 'Spread')
          : hits === route.gates.length
            ? 'Full boost!'
            : 'Reunite',
      )
      const upcoming = route.gates[next + 1]
      hudText(
        'rushNext',
        upcoming
          ? 'Next ' +
              (upcoming.x < route.center ? '←' : upcoming.x > route.center ? '→' : 'Center') +
              (upcoming.gather ? ' Gather' : ' Spread')
          : '',
      )
      const start = route.gates[next - 1]?.z ?? route.pad.z
      el('rushMeter').style.width =
        Math.max(0, (100 * (game.p.z - start)) / ((gate?.z ?? route.to.z) - start)) + '%'
    }
  }
  hudVisible(el('rushNext'), !!wall || !!game.split?.route.gates[game.split.next + 1])
  const port = run && wall && passage(game.p, center(run.tube, game.p.z), wall)
  el('rush').classList.toggle('aligned', !!port || !!game.split?.aligned(game))
  el('rush').classList.toggle('express', port === 'gold')
  const gold = run && wall && run.packet === run.next
  el('rush').classList.toggle('packet', !!(wall?.express || gold || run?.loaded))
  if (run && wall) {
    const { walls, entry } = run.tube
    const last = walls[run.next - 1]?.z ?? entry.z
    const cues = {
      center: 'Release · Center',
      left: '← Left',
      right: 'Right →',
      up: '↑ Up',
      down: '↓ Down',
      '↘': '↓ + →',
      '↖': '↑ + ←',
      '↙': '↓ + ←',
      '↗': '↑ + →',
    }
    const count = run.next + 1 + '/' + walls.length
    const action = wall.express
      ? 'Boost ' + wall.packet.corner
      : run.armed
        ? 'Armed'
        : run.loaded
          ? device === 'touch'
            ? 'Tap Boost'
            : jumpKey + ' boost'
          : gold
            ? 'Gold ' + wall.packet.corner
            : wall.portRadius
              ? 'Port'
              : 'NVLink'
    hudText('rushCount', action + ' · ' + count)
    const hold = walls[run.next - 1]?.opening === wall.opening && wall.opening !== 'center' && !wall.express
    hudText(
      'rushCue',
      port === 'gold' ? cues[wall.packet.corner] : (hold ? 'Hold ' : '') + cues[wall.opening],
    )
    const next = gateFor(run, 1, port === 'gold')
    const preview = next && (run.armed || port === 'gold') ? next.packet.corner + ' · ' : ''
    hudText('rushNext', next ? 'Next ' + preview + cues[next.opening] : 'Last gate')
    el('rushMeter').style.width = (100 * (game.p.z - last)) / (wall.z - last) + '%'
  }
  hudVisible(notice, !tutorial && !game.finished && game.tick < toastUntil)
  radio.classList.toggle('routing', !!wall || !!game.split)
}
function message(type: string, value: number) {
  // Keep the boss's timing cue and the tunnel steering prompt in charge.
  if ((game.boss.active || game.tunnel || game.split) && (type === 'warpPop' || type === 'shuffle')) return
  const dropped = game.loose.some((q) => q.tick === game.tick)
  switch (type) {
    case 'stunt':
      return 'Barrel roll · Credits earned!'
    case 'glideMiss':
      return 'Slowed · Wrong ' + (value ? 'wing shape' : 'side')
    case 'warpPop':
      return 'Warp Pop! · Shockwave'
    case 'overheat':
      return 'Overheated · −1 thread'
    case 'parry':
      return game.boss.reversal === game.boss.age ? 'Sweep reversed!' : 'Parry! · Guard ready'
    case 'chase': {
      if (game.chase.caught === game.tick) return 'Caught! · Chase restarted'
      const name = game.chase.active!.pursuer
      const cue = {
        'Memory Wall': 'Steer clear of bolts',
        Firehawk: 'Dodge blocks and fire',
        Stingwing: 'Avoid the rail acid',
        Railjaw: 'Dodge pressure mines',
        Pulseclaw: 'Avoid the shockwaves',
        Nullkraken: 'Steer away from gravity wells',
        Prismfang: 'Dodge the split beams',
      }[name]
      return name + ' · ' + cue
    }
    case 'outrun': {
      const name = game.chase.escape!.run.pursuer
      return (name === 'Memory Wall' ? 'Outran the Memory Wall' : 'Escaped ' + name) + '! · Shared Memory ×4'
    }
    case 'ambush':
      return value ? 'Sync Captain · Break three plates' : 'Sync barrier · Fight to open'
    case 'sync':
      return value ? 'Wall shattered!' : 'Synchronized! · Barrier open'
    case 'panic':
      return game.boss.crewShield ? 'Kernel Panic · Thread shield ready' : 'KERNEL PANIC!'
    case 'overdrive':
      return game.boss.crewShield ? 'Overdrive · Thread shield ready' : 'OVERDRIVE!'
    case 'sidestep':
      return 'Dodged! · Flow up'
    case 'bonus':
      return 'Amber lane! · 4 thread saves'
    case 'threadLock':
      return !value ? 'Thread freed!' : value === 1 ? 'Snap Socket · Beam fired!' : 'Memory Slot · Triple shot!'
    case 'breaker':
      return 'Breaker ×' + value + ' · Shared Memory ×4'
    case 'decoy':
      return 'Decoy! Watch the crown'
    case 'miss':
      return 'Missed the tower'
    case 'clear':
      return 'Dome open · Cross the line!'
    case 'launchRamp':
      return value === game.halfpipe.strips.length ? 'Full throttle! · Shared Memory ×4' : undefined
    case 'charged':
      return 'Perfect! · Shared Memory full'
    case 'coalesce':
      return 'Perfect Gather!'
    case 'splitMiss':
      return 'Missed pair'
    case 'rejoin':
      return value === 3 ? 'Perfect split! · Shared Memory ×4' : 'Reconverged!'
    case 'tunnel':
      if (game.tunnel?.tube.kind === 'orbit') return 'NVLink · Gold bends the next approach'
      return settings.hints
        ? device !== 'keyboard'
          ? 'Left stick · Steer'
          : 'Steer · WASD or arrows'
        : undefined
    case 'shuffle':
      return 'Warp Shuffle ' + (value % 2 ? '→' : '←') + ' Lane ' + String(value).padStart(2, '0')
    case 'peerCopy':
      if (game.tunnel?.tube.kind === 'orbit')
        return game.tunnel.copies === 2 ? 'Express · Shared Memory ×4' : 'Express ×' + value + ' · Boost!'
      return game.tunnel?.copies === 2 ? 'Peer copy · Shared Memory ×4' : 'Peer copy ×' + value + ' · Boost!'
    case 'shield':
      return 'Impact blocked'
    case 'crash':
      if (game.tunnel?.impact) return value ? 'Impact! −' + threads(value) : 'Impact! Last thread'
      return dropped ? 'Impact! · Grab loose threads' : 'Impact!'
    case 'exit':
      return 'Transfer complete · ' + value + ' / ' + game.course.tunnel!.walls.length
    case 'rail':
      return settings.hints ? 'Lean into the arrows to boost' : hopperRoutes.rail
    case 'dodge':
      return game.rail >= 0 ? 'Rail boost!' : undefined
    case 'slide':
      return 'Shader Pipeline · ' + game.ground.slice(5) + ' / ' + game.course.slides!.length
    case 'busy':
      return 'SM busy · +' + seconds(value) + ' transfer'
    case 'shared':
      return 'Shared Memory saved ' + threads(value)
    case 'dock':
      if (!student.racing && !game.shared) return
      return (
        'SM ' + String(value).padStart(2, '0') + (game.shared ? ' · Shared Memory ×4' : ' · Block docked')
      )
    case 'refract':
      return 'Refracted!'
    case 'express':
      return 'Caught the express! · Speed boost'
    case 'chord':
      return 'Three keys · Chord complete!'
    case 'catapult':
      return 'SM launch!'
    case 'heat':
      return 'Thermal throttle · Slowed'
    case 'smash':
      return value ? 'Rescued ' + threads(value) : undefined
    case 'snatch':
      return 'Captured! · Stomp to rescue'
    case 'hit':
      return dropped ? 'Threads loose · Grab them!' : 'Impact!'
    case 'loss':
      return dropped ? 'Threads loose · Grab them!' : undefined
    case 'fall':
      return 'Missed the landing'
    case 'recover':
      return dropped ? 'Back in play · Grab loose threads' : 'Back in play'
    case 'checkpoint':
      if (game.halfpipe.enabled && game.anchor.id === 'dispatch')
        return {
          wide: 'Overclock · Cross once through the S',
          wall: 'Overclock · Hold the high wall',
          rhythm: 'Overclock · Jump on the keys',
          stairs: 'Overclock · Climb both shelves',
          carve: 'Overclock · Ride both banks',
          sweep: 'Overclock · Stay high past the bot',
          rollers: 'Overclock · Ride the hills',
          slalom: 'Overclock · Weave past the bots',
        }[game.halfpipe.style]
      return game.anchor.z === game.course.arena.z - 20
        ? 'Board the lift · ' + game.boss.spec.name
        : undefined
  }
}
// Wake, rescue and regroup can land within a few ticks of each other. Show
// the actual change beside the counter, even when the last pickup was capped.
function showThreadChange(delta: number) {
  const badge = el('gain')
  const sameBurst = gainUntil - game.tick > HZ / 2 && Math.sign(gainAmount) === Math.sign(delta)
  gainAmount = sameBurst ? gainAmount + delta : delta
  gainUntil = game.tick + HZ * 0.85
  badge.classList.toggle('lost', delta < 0)
  badge.textContent = (delta > 0 ? '+' : '−') + Math.abs(gainAmount)
  badge.setAttribute('aria-label', threads(Math.abs(gainAmount)) + (delta > 0 ? ' gained' : ' lost'))
  if (!settings.reduced && !settings.low) {
    badge.animate([{ scale: '1.23' }, { scale: '1' }], { duration: 180, easing: 'ease-out' })
    if (delta > 0)
      for (const [i, lamp] of lights.slice(game.lanes - delta, game.lanes).entries())
        lamp.animate([{ transform: 'scale(1.7)', background: 'white' }, { transform: 'scale(1)' }], {
          duration: 220,
          delay: i * 22,
        })
  }
}
function step(input: Input) {
  // The lift can dock on the first of several physics ticks in one frame.
  if (game.finished || film.open || view.plunge?.active) return
  view.last.set(game.p.x, game.p.y, -game.p.z)
  const raw = { ...input, ...pending }
  pending = {}
  // Keep the reveal on the fixed clock but out of splits, demos and grid races.
  if (game.boss.charging) {
    tutorial?.input(raw)
    if (raw.jump && !tutorial) game.boss.skipIntro()
    game.step()
    audio.scoreStep(game)
    battleSound(audio, game)
    tutorial?.update(game)
    return
  }
  const action = tutorial ? tutorial.input(raw) : raw
  if (!action) return
  const anchor = game.anchor.id
  const split = splits.update(game.tick, game.p.z)
  if (split) {
    const { percent, delta } = split
    const label = el('split')
    label.textContent =
      percent + '%  ·  ' + (delta === 0 ? 'Tied' : (delta > 0 ? '+' : '−') + seconds(Math.abs(delta)))
    label.classList.toggle('behind', delta > 0)
    splitUntil = game.tick + 2 * HZ
  }
  view.trail.record(game.p.x)
  const priorLanes = game.lanes
  game.step(action)
  if (tutorial) {
    if (tutorial.stage === 'dome') view.signal('recover', game.tick / HZ, game.p.z)
    tutorial.update(game)
  }
  if (game.lanes !== priorLanes) showThreadChange(game.lanes - priorLanes)
  if (game.boss.active) {
    audio.scoreStep(game)
    battleSound(audio, game)
  }
  if (!tutorial && game.tick) {
    demo.record(action)
    if (game.tick === 1) game.emit('kernel')
    grid.follow()
    companion.update(game)
    if (game.tick < quietUntil) companion.defer(game)
    if (game.anchor.id !== anchor || game.finished) demo.checkpoint = demo.ticks
  }
  if (chain.update(game)) {
    const n = chain.count
    const target = targets[game.level][1]
    // The medal uses the best streak in this run. Keep its gold pin if a later streak breaks.
    const dial = el('chain')
    const met = chain.best >= target
    el('chainCount').textContent = String(n)
    if (n === 1) dial.classList.remove('fresh')
    if (met && !dial.classList.contains('earned')) dial.classList.add('fresh')
    dial.classList.toggle('earned', met)
    if (!met) el('chainArc').style.strokeDashoffset = String(1 - n / target)
    if (!settings.reduced && !settings.low)
      el('chainCount').animate([{ transform: 'scale(1.27)' }, { transform: 'scale(1)' }], {
        duration: 210,
        easing: 'ease-out',
      })
    audio.play({ type: 'chain', value: n })
  }
  // The iris also breaks under armor. Keep the shield confirmation and
  // replace only the generic crash on the exact frame the panel fractures.
  const shatter = game.tunnel?.impact?.tick === game.tick
  if (shatter) audio.play({ type: 'shatter', value: 0 })
  for (const { type, value, source } of game.events) {
    if (
      device === 'gamepad' &&
      settings.vibration &&
      !settings.reduced &&
      ['warpPop', 'strike', 'hit', 'land', 'crash'].includes(type)
    ) {
      const heavy = type !== 'land'
      void controller()
        ?.vibrationActuator?.playEffect?.('dual-rumble', {
          duration: heavy ? 110 : 34,
          strongMagnitude: heavy ? 0.65 : 0.1,
          weakMagnitude: heavy ? 0.42 : 0.18,
        })
        .catch(() => {})
    }
    if (type === 'plunge' && source && view.plunge) {
      hitstop = 0
      view.plunge.start(
        source,
        value,
        game.level === 'ampere',
        view.power.uniforms.flow.value,
        settings.reduced,
      )
      continue
    }
    if (type === 'recover' && !settings.reduced && !view.plunge?.active) {
      canvas.animate([{ opacity: 0.18 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' })
    }
    if (type === 'credits' && !tutorial) {
      storage.refreshWallet()
      const gain = storage.wallet.earn(value)
      earnedCredits += gain
      storage.saveWallet()
      shop.balance()
      const label = el('payout')
      label.textContent = '+' + gain
      payoutUntil = game.tick + HZ * 0.75
      if (!settings.reduced && !settings.low)
        label.animate([{ scale: '1.22' }, { scale: '1' }], { duration: 180, easing: 'ease-out' })
    }
    if ((type === 'coalesce' || type === 'fullWarp') && !settings.reduced && !settings.low) {
      lights.forEach((lamp, i) =>
        lamp.animate(
          [
            { transform: 'scale(1.6)', background: '#ffbd45' },
            { transform: 'scale(1)', background: '#65ffdc' },
          ],
          { duration: 280, delay: type === 'fullWarp' ? 100 : Math.abs((i % 8) - 3.5) * 35 },
        ),
      )
    }
    if (type === 'regroup' && notice.classList.contains('loss')) toastUntil = 0
    if (type === 'elevator' || type === 'dome') toastUntil = criticalUntil = 0
    if (game.level === 'ada') {
      if (type === 'elevator') film.prepareMirage()
      if (type === 'dome' && film.arrival(() => audio.unlock())) {
        clear(true)
        audio.pause()
      }
    }
    if (type === 'chase' || type === 'outrun' || type === 'dome' || type === 'clear')
      syncMusic(type === 'chase')
    if (!settings.reduced) {
      if (type === 'strike') hitstop = Math.max(hitstop, 0.055)
      else if (type === 'warpPop' || type === 'coalesce') hitstop = Math.max(hitstop, 0.036)
      else if (type === 'hit' || type === 'crash') hitstop = Math.max(hitstop, 0.032)
      else if (type === 'smash' && game.tick - lastSmash > 30) {
        hitstop = Math.max(hitstop, 0.028)
        lastSmash = game.tick
      }
    }
    // A ring can wake the last threads on the same tick. Play just the
    // strongest cue so the motor rev has room to come through.
    const crew = type === 'wake' || type === 'regroup'
    const covered =
      (crew || type === 'ring') &&
      game.events.some((e) => e.type === 'fullWarp' || (type === 'ring' && e.type === 'wake'))
    if (!covered && !(shatter && type === 'crash'))
      audio.play(
        { type, value: crew ? game.lanes : value, source },
        game.p,
        view.yaw,
        wallTickLength(game, settings.reduced),
      )
    view.signal(type, game.tick / HZ, game.p.z, value, type === 'ring' ? source : game.p)
    if (type === 'strike' && game.boss.defeated) audio.play({ type: 'defeat', value: 1 })
    if (type === 'finish') {
      finish()
      return
    }
    const toast = message(type, value)
    if (
      toast &&
      (game.tick >= criticalUntil || ['loss', 'hit', 'crash', 'overheat', 'recover'].includes(type)) &&
      !(type === 'shuffle' && game.tick < toastUntil) &&
      (type === 'loss' || !game.events.some((e) => e.type === 'loss')) &&
      (type !== 'checkpoint' ||
        !game.events.some((e) => ['dock', 'busy', 'heat'].includes(e.type) || Object.hasOwn(drives, e.type)))
    ) {
      notice.classList.toggle(
        'perfect',
        ['coalesce', 'launchRamp', 'outrun', 'sync', 'clear', 'breaker'].includes(type),
      )
      const [headline, detail] = toast.split(' · ')
      hudText('callTitle', headline)
      hudText('callDetail', detail ?? '')
      notice.classList.toggle(
        'loss',
        [
          'fall',
          'hit',
          'snatch',
          'loss',
          'heat',
          'busy',
          'crash',
          'chase',
          'panic',
          'overdrive',
          'overheat',
          'decoy',
          'miss',
          'splitMiss',
        ].includes(type),
      )
      // Clear the impact before the next iris, and make room for 08's attack cues.
      const changingAct = type === 'panic' || type === 'overdrive'
      const duration =
        game.glide || type === 'splitMiss' ? 0.4 : shatter || (changingAct && settings.dialogue) ? 0.75 : 1.65
      toastUntil = game.tick + Math.round(HZ * duration)
      if (notice.classList.contains('loss') || type === 'shared' || type === 'glideMiss')
        criticalUntil = Math.min(toastUntil, game.tick + Math.round(0.8 * HZ))
      // Bring the next instruction straight back for the retry.
      if (type === 'recover') criticalUntil = game.tick
    }
  }
}
// Let an interrupted line resume in the next quiet moment, without
// repeating the chirp or delaying a jump or hazard warning.
function dialogue() {
  const line =
    settings.dialogue && !intro && !tutorial && !game.finished && companion.message(game, student.racing)
  const remark = el('remark')
  if (!line) lastRemark = ''
  // Don't squeeze half a word of banter into a gap between two instructions.
  const busy = !coaching.hidden || !notice.hidden
  if (busy) quietUntil = game.tick + HZ * 0.35
  const chatting = !!line && !busy && (!settings.hints || game.tick >= quietUntil)
  hudVisible(speech, chatting || (!coaching.hidden && settings.dialogue))
  hudVisible(remark, chatting)
  hudVisible(radio, chatting || busy)
  if (chatting && line !== lastRemark) {
    lastRemark = line
    hudText('remark', line)
    audio.chirp()
    view.actors.speakingAt = game.tick
  }
  // Only anchor the greeting to the robot while the camera is steady.
  if (game.tick || !chatting) {
    speech.classList.toggle('nearby', false)
    if (speech.dataset.face !== view.actors.portrait) speech.dataset.face = view.actors.portrait
    return
  }
  const point = view.actors.pupil.position.clone()
  point.y += 1.65
  point.project(view.camera)
  const nearby =
    point.z < 1 && (innerHeight > innerWidth || (Math.abs(point.x) < 0.8 && Math.abs(point.y) < 0.45))
  speech.classList.toggle('nearby', nearby)
  if (nearby) {
    radio.style.setProperty('--speaker-x', (1 + point.x) * 50 + 'vw')
    radio.style.setProperty('--speaker-y', (1 - point.y) * 50 + '%')
  }
}
let time = 0
let lostGraphics = false
function failure(message: string) {
  const panel = el('failure')
  ;(document.querySelector('dialog:modal') ?? document.body).append(panel)
  el('reason').textContent = message
  panel.hidden = false
}
el('retryLoad').onclick = () => location.reload()
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault()
  lostGraphics = true
  pause()
  failure('Graphics interrupted. Waiting for the display to reconnect.')
})
canvas.addEventListener('webglcontextrestored', () => {
  try {
    view.restore()
    lostGraphics = false
    el('failure').hidden = true
    resize()
  } catch {
    failure('The display could not reconnect. Reload to try again.')
  }
})
function frame(now: number) {
  if (lostGraphics || !el('failure').hidden) {
    requestAnimationFrame(frame)
    return
  }
  try {
    animate(now)
  } catch (error) {
    console.error(error)
    pause()
    failure('Drawing stopped. Resume to try again or reload the game.')
    requestAnimationFrame(frame)
  }
}
function animate(now: number) {
  const dt = Math.min(0.25, Math.max(0, (now - time) / 1000))
  time = now
  const input = poll(dt)
  if (film.open || shop.dialog.open) {
    requestAnimationFrame(frame)
    return
  }
  if (!title.open && !selector.open && !menu.open && !result.open) {
    // Polling can launch a course too. Paint its artwork before building the scene.
    if (!courseLoad.hidden) {
      const paint = paintLoading && (intro || settings.reduced || tutorial)
      paintLoading = false
      if (paint) {
        // Keep prompts and the race clock in sync even before the first 3D frame.
        hud()
        requestAnimationFrame(frame)
        return
      }
      void view.warm(game.level).catch((error) => console.warn('Course preview unavailable', error))
    }
    if (intro) {
      const move = direction(input)
      if (move.x || move.z) showIntro(false)
    }
    if (intro) {
      intro.advance(dt)
      el('intro').style.setProperty('--caption', String(intro.caption))
      audio.launchAt(intro.progress * intro.seconds)
      if (intro.progress >= 1) showIntro(false)
    }
    if (hitstop > 0 && !view.plunge?.active) {
      hitstop = Math.max(0, hitstop - dt)
      view.render(game, settings, 0, 1, tutorial ? undefined : storage.ghost, student, grid.reserve, intro)
      requestAnimationFrame(frame)
      return
    }
    // Finish the shot on a stationary checkpoint frame before sampling
    // fresh input. Neither the race nor its recording consumes these frames.
    const plunge = view.plunge
    const hold = intro || plunge?.active
    if (plunge?.active) {
      if (plunge.advance(dt)) audio.play({ type: game.level === 'ampere' ? 'sizzle' : 'splash', value: 0 })
      if (!plunge.active) {
        canvas.style.opacity = ''
        audio.play({ type: 'respawn', value: 0 })
        if (!settings.reduced) {
          canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 225, easing: 'ease-out' })
          view.respawn(game)
        }
        pending = {}
      }
    }
    const alpha = hold
      ? 1
      : clock.advance(
          dt,
          () => step(input),
          () => wallTickLength(game, settings.reduced),
        )
    if (plunge?.active) {
      radio.hidden = true
      view.draw()
      audio.drive(game, settings.reduced)
      requestAnimationFrame(frame)
      return
    }
    hud()
    // Resizing clears the WebGL buffer. Paint the new size in this frame.
    if (!intro && game.tick > HZ) view.adapt(dt)
    view.render(game, settings, dt, alpha, tutorial ? undefined : storage.ghost, student, grid.reserve, intro)
    canvas.style.visibility = ''
    if (!courseLoad.hidden) courseLoad.hidden = true
    dialogue()
    audio.drive(game, settings.reduced)
  } else if (onMap()) {
    cluster.advance(dt)
  } else if (menu.open && !selector.open) {
    paused.advance(dt)
  } else if (result.open && !el('reunion').hidden) {
    celebration += dt
    if (celebration < 1) view.finish(game, celebration, dt)
    else {
      view.dance(settings.reduced ? 0.24 : (audio.danceTime ?? celebration))
      result.classList.remove('entering')
    }
  } else if (result.open && celebration < 1.3) {
    celebration += dt
    view.finish(game, celebration, dt)
    if (celebration >= 1) result.classList.remove('entering')
  }
  requestAnimationFrame(frame)
}
async function boot() {
  view = new View(canvas)
  view.resize(settings.low)
  await view.load()
  applyLoadout()
  controls()
  refresh()
  view.last.set(game.p.x, game.p.y, -game.p.z)
  hud()
  view.resetCamera = true
  view.render(game, settings, 1, 1, storage.ghost, student, grid.reserve)
  padButtons = controller()?.buttons.map((k) => k.pressed) ?? []
  ready = true
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    void navigator.serviceWorker
      .register(import.meta.env.BASE_URL + 'sw.js')
      .catch((error) => console.warn('Offline play unavailable', error))
  }
  previewLevel(game.level)
  el('load').hidden = true
  el('mainChoices').hidden = false
  el('titleSettings').onclick = () => paused.open(game, true)
  el('watchIntro').onclick = () => film.opening()
  el('adventure').focus({ preventScroll: true })
  requestAnimationFrame(frame)
}
boot().catch((error) => {
  el('load').hidden = true
  failure(
    canvas.getContext('webgl2')
      ? 'Game assets failed to load. Check your connection.'
      : 'WebGL 2 is unavailable. Check your graphics settings.',
  )
  console.error(error)
})
