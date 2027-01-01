import type { Settings, Storage } from './save.ts'
import type { Game } from './sim.ts'

const el = (id: string) => document.getElementById(id)!
type Action = keyof Settings['keys']
export function display(code: string, keys: Settings['keys']) {
  if (code === 'ShiftRight') return 'Right Shift'
  if (code === 'ShiftLeft')
    return keys.gather === code && !Object.values(keys).includes('ShiftRight') ? 'Shift' : 'Left Shift'
  return code.replace(/^Key|^Digit/, '')
}

function gameTips(game: Game) {
  const { course } = game
  const flight = {
    helix: 'Hold left along the rising copper coil. Release to fly through the center of the last ring.',
    freight: 'Dive under the freight. Hold down through three doors and up through the last two.',
    iris: 'Aim for mint. Steer down, release for two gates, then climb. Finish down-right, then up-left.',
    orbit:
      'Hold one direction for mint or two for gold. Gold bends your next approach. Look for the new mint port. Two gold ports fill shared memory.',
  }
  const tips = [
    ...course.tips,
    'Warp Shuffle once per jump. Stay spread, steer sideways, hold Brake and tap Jump. On touch, steer lightly to brake.',
    'Hold Gather until the ring turns gold. Release to blast nearby bots and boost your speed!',
    'Gather for five seconds and one thread slips away every second. Spread to cool down and rescue them.',
    'Gold rings wake four threads and bank shop credits. At 32 threads, rings keep your speed up.',
    'Stomp bots for a bounce. A side hit blows them up and costs up to four threads. Gather to dodge purple Collectors.',
    'Gather at SM docks or on amber lanes to protect four threads on narrow landings.',
    'The grid clock stops when everyone finishes. Take a different dock from 08 to avoid the recharge delay.',
    'Click 08’s route at the starting line to switch between saved routes.',
  ]
  if (game.paths.length)
    tips.splice(
      game.glide || game.glideHint ? 0 : 2,
      0,
      'Jump while gathered on a wing pad. Spread for gold and gather for mint. Jump again to roll through the drones.',
    )
  if (Object.values(game.encounters.strips).some((strip) => strip.kind === 'cache'))
    tips.push('Step on the round pad under a green bolt for a Warp Boost.')
  if (game.level === 'ampere')
    tips.push('Step on the pink forge to form a Thread Block and ram through obstacles.')
  if (course.tunnel) {
    const index = game.tunnel ? 0 : 1
    tips.splice(index, 0, 'NVLink · ' + flight[course.tunnel.kind])
    if (course.tunnel.kind !== 'orbit')
      tips.splice(
        index + 1,
        0,
        'For a boost, fly diagonally into gold, then tap Jump (Boost on touchscreens) before the gate. Two peer copies fill shared memory.',
      )
  }
  if (course.beams?.length)
    tips.push(
      'Jump red beams or cross when the posts glow green. Amber means the beam is about to switch on.',
    )
  if (course.heat.length) tips.push('Jump over hot red vents to avoid slowing down.')
  tips.splice(
    game.boss.active ? 0 : tips.length,
    0,
    game.boss.spec.tip,
    'Tap Gather when the red circle turns amber to parry a volley. Your guard absorbs the next hit. Spread before the next parry.',
  )
  if (game.halfpipe.enabled)
    tips.splice(
      game.branch ? 0 : tips.length,
      0,
      'Gather to fit the narrow mint track. On purple, steer up the walls of the Overclock halfpipe. Ride the gold strips for speed and jump to cut across a bend.',
    )
  if (game.hopper)
    tips.splice(
      game.split ? 0 : 3,
      0,
      'Jump with Gather on the twin arrows on the right before the fork. Steer both packs left, right, then center. Gather for mint and spread for gold.',
    )
  tips.push(
    'For a Perfect Gather, jump wide with all 32, then gather in the air. Fit a narrow landing without spending shared memory.',
  )
  return tips
}

export function pauseMenu(storage: Storage, controls: () => void, resume: () => void) {
  const menu = el('pauseMenu') as HTMLDialogElement
  const home = el('pauseHome')
  const preferences = el('preferences')
  const tips = el('tips')
  const guide = el('controlSettings')
  const { settings } = storage
  const { keys } = settings
  let messages: string[] = []
  let index = 0
  let elapsed = 0
  let standalone = false
  let rebinding: Action | null = null

  function tip(delta: number) {
    index = (index + delta + messages.length) % messages.length
    el('tip').textContent = messages[index]
    elapsed = 0
  }
  el('prevTip').onclick = () => tip(-1)
  el('nextTip').onclick = () => tip(1)

  function advance(dt: number) {
    if (
      preferences.hidden ||
      standalone ||
      tips.hidden ||
      settings.reduced ||
      tips.matches(':hover, :focus-within')
    )
      return
    elapsed += dt
    if (elapsed >= 8) tip(1)
  }

  const actions = Object.keys(keys) as Action[]
  function bindings() {
    for (const key of actions) {
      const button = el('bind-' + key)
      button.textContent = rebinding === key ? 'Press a key…' : display(keys[key], keys)
    }
  }
  for (const key of actions) {
    const label = document.createElement('label')
    label.textContent = key[0].toUpperCase() + key.slice(1)
    const button = document.createElement('button')
    button.id = 'bind-' + key
    button.onclick = () => {
      el('keyError').textContent = ''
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

  function refresh() {
    tips.hidden = standalone || !guide.hidden || !settings.hints
    bindings()
  }

  function showSettings(open: boolean, showGuide = false) {
    const returning = open && !guide.hidden
    guide.hidden = !showGuide
    el('settingsGrid').hidden = showGuide
    el('pauseShop').hidden = standalone || showGuide
    el('settingsTitle').textContent = showGuide ? 'Controls' : 'Settings'
    el('keyError').textContent = ''
    home.hidden = open
    preferences.hidden = !open
    menu.setAttribute('aria-labelledby', open ? 'settingsTitle' : 'pauseTitle')
    menu.classList.toggle('still', settings.reduced)
    menu.scrollTop = 0
    rebinding = null
    refresh()
    if (menu.open) el(!open ? 'settings' : returning ? 'controlGuide' : 'settingsBack').focus()
  }

  function open(game: Game, settingsOnly = false) {
    standalone = settingsOnly
    el('pausedCourse').textContent = game.course.name
    el('pausedRoute').textContent = game.boss.active ? game.boss.spec.name : game.course.title
    messages = gameTips(game)
    index = 0
    tip(0)
    showSettings(standalone)
    menu.showModal()
    if (standalone) el('settingsBack').focus()
  }
  function back() {
    if (!guide.hidden) showSettings(true)
    else if (standalone) menu.close()
    else if (home.hidden) showSettings(false)
    else resume()
  }
  el('settings').onclick = () => showSettings(true)
  el('controlGuide').onclick = () => showSettings(true, true)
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
    ).filter((item) => item.getClientRects().length)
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
      } else if (code !== 'Escape')
        el('keyError').textContent = display(code, keys) + ' is reserved. Choose another key.'
      rebinding = null
      bindings()
      controls()
    } else if (code === 'Escape') {
      e.preventDefault()
      if (!e.repeat) back()
    } else if (code === 'ArrowDown' || code === 'ArrowUp') {
      e.preventDefault()
      move(code === 'ArrowDown' ? 1 : -1)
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
    else if (
      (pressed(14) || pressed(15)) &&
      document.activeElement instanceof HTMLInputElement &&
      document.activeElement.type === 'range'
    ) {
      const input = document.activeElement
      if (pressed(14)) input.stepDown(5)
      else input.stepUp(5)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    } else if (pressed(0) && document.activeElement instanceof HTMLElement) document.activeElement.click()
    else if (!home.hidden) {
      if (pressed(3)) el('restart').click()
    }
  }
  return { open, keydown, gamepad, advance, refresh }
}
