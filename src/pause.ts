import { overdriveTips } from './boss.ts'
import type { Settings, Storage } from './save.ts'
import type { Game } from './sim.ts'

const el = (id: string) => document.getElementById(id)!
type Action = keyof Settings['keys']
export const display = (code: string) => code.replace(/^Key|^Digit|Left$|Right$/g, '')

function gameTips(game: Game) {
  const { course } = game
  const flight = 'In NVLink, hold a direction to fly through the green arrows. Release to center.'
  const tips = [
    ...course.tips,
    'Gather before a tight landing to keep your lanes together. Release to build speed for a long jump.',
    'Each gold ring wakes four lanes. Your score is the number of lanes you deliver per second.',
    'Stomp red Dropouts for a bounce. Gather to slip past purple Collectors or stomp them to free stolen lanes.',
    'Dock while gathered to fill shared memory. It can save up to four lanes at a gate or landing.',
    'The grid clock stops when everyone finishes. Take a different dock from 08 to avoid the recharge delay.',
    'Click 08’s route at the starting line to switch between saved routes.',
  ]
  tips.splice(
    game.glide || game.glideHint ? 0 : 2,
    0,
    'On a wing pad, hold Gather and jump. Bank left or right. Release Gather for gold and hold for mint. Jump again to roll through the drones.',
  )
  if (course.tunnel) tips.splice(game.tunnel ? 0 : 1, 0, flight)
  if (course.beams?.length)
    tips.push(
      'Jump red beams or cross when the posts glow green. Amber means the beam is about to switch on.',
    )
  if (course.locks.length)
    tips.push('Stomp either yellow robot to break a Deadlock. Jump over hot red vents to avoid slowing down.')
  tips.push(
    'The blue bolt lets you gather at full speed for three seconds. Pink Megacore turns you into a giant for four seconds.',
    'Green Cache Hit boosts your speed. Orange Tensor Core rolls through enemies. Purple Warp Clone shields your lanes.',
  )
  tips.splice(
    game.boss.active ? 0 : tips.length,
    0,
    game.boss.overdrive ? overdriveTips[game.level] : game.boss.spec.tip,
    'Tap Gather when the red circle turns amber to parry a volley. Your guard absorbs the next hit. Release and tap again for another parry.',
  )
  tips.splice(
    game.branch ? 0 : tips.length,
    0,
    'Gather on the narrow mint track for full speed. Purple runs even and odd lanes one after the other.',
  )
  return tips
}

export function pauseMenu(storage: Storage, controls: () => void, resume: () => void) {
  const menu = el('pauseMenu') as HTMLDialogElement
  const home = el('pauseHome')
  const preferences = el('preferences')
  const tips = el('tips')
  const { settings } = storage
  const { keys } = settings
  let messages: string[] = []
  let index = 0
  let elapsed = 0
  let rebinding: Action | null = null

  function tip(delta: number) {
    index = (index + delta + messages.length) % messages.length
    el('tip').textContent = messages[index]
    elapsed = 0
  }
  el('prevTip').onclick = () => tip(-1)
  el('nextTip').onclick = () => tip(1)

  function advance(dt: number) {
    if (home.hidden || tips.hidden || settings.reduced || tips.matches(':hover, :focus-within')) return
    elapsed += dt
    if (elapsed >= 8) tip(1)
  }

  const actions = Object.keys(keys) as Action[]
  function bindings() {
    for (const key of actions) {
      const button = el('bind-' + key)
      button.textContent = rebinding === key ? 'Press a key…' : display(keys[key])
    }
  }
  for (const key of actions) {
    const label = document.createElement('label')
    label.textContent = key[0].toUpperCase() + key.slice(1)
    const button = document.createElement('button')
    button.id = 'bind-' + key
    button.onclick = () => {
      rebinding = key
      bindings()
    }
    button.onblur = () => {
      rebinding = null
      bindings()
    }
    label.append(button)
    el('bindings').append(label)
  }

  function showSettings(open: boolean) {
    home.hidden = open
    preferences.hidden = !open
    menu.setAttribute('aria-labelledby', open ? 'settingsTitle' : 'pauseTitle')
    menu.classList.toggle('still', settings.reduced)
    menu.scrollTop = 0
    tips.hidden = !settings.hints
    rebinding = null
    bindings()
    if (menu.open) el(open ? 'settingsBack' : 'settings').focus()
  }

  function open(game: Game) {
    const rush = game.boss.overdrive
    el('pausedCourse').textContent = rush ? game.route : game.course.name
    el('pausedRoute').textContent = game.boss.active ? game.boss.spec.name : game.course.title
    el('restartLabel').textContent = rush ? 'Retry fight' : 'Restart'
    messages = gameTips(game)
    index = 0
    tip(0)
    showSettings(false)
    menu.showModal()
  }
  function back() {
    if (home.hidden) showSettings(false)
    else resume()
  }
  el('settings').onclick = () => showSettings(true)
  el('settingsBack').onclick = back
  menu.oncancel = (e) => {
    e.preventDefault()
    back()
  }

  function move(delta: number) {
    const items = Array.from(
      (home.hidden ? preferences : home).querySelectorAll<HTMLElement>(
        home.hidden ? 'button, input' : '.pauseActions button',
      ),
    )
    const current = items.indexOf(document.activeElement as HTMLElement)
    items[current < 0 ? 0 : (current + delta + items.length) % items.length].focus()
  }

  function keydown(e: KeyboardEvent, shortcut: boolean) {
    const code = e.code
    if (rebinding) {
      e.preventDefault()
      if (e.repeat) return true
      if (
        /^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ShiftRight|Backspace)$/.test(code) &&
        !shortcut &&
        !/^Key[WASDQL]$/.test(code)
      ) {
        const existing = actions.find((k) => keys[k] === code)
        if (existing) keys[existing] = keys[rebinding]
        keys[rebinding] = code
        storage.writeSettings()
      }
      rebinding = null
      bindings()
      controls()
    } else if (code === 'Escape') {
      e.preventDefault()
      if (!e.repeat) back()
    } else if (code === 'ArrowDown' || code === 'ArrowUp') {
      e.preventDefault()
      move(code === 'ArrowDown' ? 1 : -1)
    } else if (!home.hidden && !tips.hidden && (code === 'ArrowLeft' || code === 'ArrowRight')) {
      e.preventDefault()
      tip(code === 'ArrowLeft' ? -1 : 1)
    } else if (!home.hidden && !e.repeat && code === keys.restart) {
      e.preventDefault()
      el('restart').click()
    } else if (code === 'Enter' && e.target instanceof HTMLInputElement) {
      e.preventDefault()
      e.target.click()
    }
    return home.hidden || e.defaultPrevented
  }
  function gamepad(pressed: (index: number) => boolean) {
    if (pressed(1)) back()
    else if (pressed(12) || pressed(13)) move(pressed(12) ? -1 : 1)
    else if (pressed(0) && document.activeElement instanceof HTMLElement) document.activeElement.click()
    else if (!home.hidden) {
      if (pressed(3)) el('restart').click()
      if (pressed(14) || pressed(15)) tip(pressed(14) ? -1 : 1)
    }
  }
  return { open, keydown, gamepad, advance }
}
