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
  const flight =
    course.tunnel?.name === 'InfiniBand'
      ? 'Steer through either InfiniBand port. Mint is wide. Hold two directions for a gold speed boost. Two gold ports fill shared memory.'
      : 'In NVLink, aim for mint. Hold both directions for diagonal gates. For a boost, fly diagonally into gold, then tap Jump (Boost on touchscreens) before the gate. Two peer copies fill shared memory.'
  const tips = [
    ...course.tips,
    'Warp Shuffle once per jump. Stay spread, steer sideways, hold Brake and tap Jump. On touch, steer lightly to brake.',
    'Hold Gather until the ring turns gold. Release to blast nearby bots and boost your speed!',
    'Gather for five seconds and one thread slips away every second. Spread to cool down and rescue them.',
    'Collect crystals inside the gold rings. Open the shop to upgrade your magnet or dress up your crew.',
    'Each gold ring wakes four threads. Earn TFLOPS from speed, full warp, Clean Chains and Warp Pops.',
    'Stomp bots for a bounce. A side hit blows them up and costs up to four threads. Gather to dodge purple Collectors.',
    'Collect a gold shield or gather on amber lanes to protect four threads on narrow landings.',
    'The grid clock stops when everyone finishes. Take a different dock from 08 to avoid the recharge delay.',
    'Click 08’s route at the starting line to switch between saved routes.',
  ]
  tips.splice(
    game.glide || game.glideHint ? 0 : 2,
    0,
    'Jump while gathered on a wing pad. Spread for gold and gather for mint. Jump again to roll through the drones.',
  )
  if (course.powers.length)
    tips.splice(
      game.encounters.effect ? 0 : 2,
      0,
      'One power at a time. Green arrows boost speed. A purple shield blocks hits. Breaking a lock spends the shield.',
      'The pink Thread Block turns you into a giant and doubles ring rewards. The yellow Kernel Strike automatically fires at bots.',
    )
  if (course.tunnel) tips.splice(game.tunnel ? 0 : 1, 0, flight)
  if (course.beams?.length)
    tips.push(
      'Jump red beams or cross when the posts glow green. Amber means the beam is about to switch on.',
    )
  if (course.locks.length)
    tips.push('Stomp either yellow robot to break a Mutex. Jump over hot red vents to avoid slowing down.')
  tips.splice(
    game.boss.active ? 0 : tips.length,
    0,
    game.boss.spec.tip,
    'Tap Gather when the red circle turns amber to parry a volley. Your guard absorbs the next hit. Spread before the next parry.',
  )
  tips.splice(
    game.branch ? 0 : tips.length,
    0,
    'Gather to fit the narrow mint track. On purple, steer up the walls of the Overclock halfpipe. Ride the gold strips for speed and jump to cut across a bend.',
  )
  if (game.hopper)
    tips.splice(
      game.split ? 0 : 3,
      0,
      'Jump with Gather on the twin arrows before the fork. Steer both packs left, right, then center. Gather for mint and spread for gold.',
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
    if (home.hidden || tips.hidden || settings.reduced || tips.matches(':hover, :focus-within')) return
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
    if (standalone) menu.close()
    else if (home.hidden) showSettings(false)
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
      if (pressed(14) || pressed(15)) tip(pressed(14) ? -1 : 1)
    }
  }
  return { open, keydown, gamepad, advance }
}
