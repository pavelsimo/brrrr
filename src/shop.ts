import {
  ringCredits,
  outfits,
  prices,
  styles,
  trailNames,
  trails,
  type Crew,
  type Outfit,
  type Trail,
  type Upgrade,
} from './crystals.ts'
import type { Storage } from './save.ts'
import type { View } from './view.ts'
import './shop.css'

const el = (id: string) => document.getElementById(id)!
const image = (name: string) =>
  import.meta.env.BASE_URL + (name === 'Classic' ? 'previews/runner.webp' : 'shop/' + name + '.png')
const ring = '<img src="' + import.meta.env.BASE_URL + 'shop/ring.svg" alt="">'
const check = '<svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>'
const lock =
  '<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/></svg>'
const products = { ...outfits, ...trails }
const credits = (amount: number) => amount.toLocaleString('en-US')
const hex = (color: number) => '#' + color.toString(16).padStart(6, '0')
const upgrades = {
  magnet: {
    title: 'Credit magnet',
    detail: 'Bank credits from farther away.',
    stat: (level: number) => '+' + level + ' m',
    icon: 'M4 4v10a8 8 0 0 0 16 0V4h-5v10a3 3 0 0 1-6 0V4ZM4 9h5m6 0h5',
  },
  bonus: {
    title: 'Credit boost',
    detail: 'Earn more credits from every reward.',
    stat: (level: number) => '+' + (ringCredits + level) + ' per ring',
    icon: 'M13 2 4 14h7l-1 8 10-13h-8Z',
  },
}
const upgradeKeys = Object.keys(upgrades) as Upgrade[]
const tabs = ['outfitTab', 'trailTab', 'upgradeTab'] as const
type Tab = (typeof tabs)[number]

// A single gradient definition per product, shared by its tile and the large preview.
function streak(name: Trail) {
  const { colors } = trails[name]
  const stops = colors
    .map((color, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${hex(color)}"/>`)
    .join('')
  return `<svg viewBox="0 0 200 112" aria-hidden="true">
    <defs>
      <linearGradient id="tail${name}" x1="1" x2="0" y1=".65" y2=".35">${stops}</linearGradient>
      <g id="jet${name}" fill="url(#tail${name})" stroke="none">
        <path d="M2 5Q39 87 178 59L198 67C77 100 19 65 2 5"/>
        <path d="M6 36Q43 93 178 81L186 88Q46 106 6 36"/>
        <path d="M32 25Q76 70 172 49Q77 76 32 25M27 75Q78 111 164 96Q79 115 27 75"/>
        <path fill="white" d="M57 63Q99 81 198 65Q100 86 57 63M104 89L186 85Q150 91 104 89"/>
      </g>
    </defs>
    <use href="#jet${name}"/>
  </svg>`
}

export function warpShop(storage: Storage, onClose: () => void) {
  const wallet = storage.wallet
  const dialog = el('shop') as HTMLDialogElement
  const equip = el('equip') as HTMLButtonElement
  const canvas = el('crew') as HTMLCanvasElement
  const notice = el('shopNotice')
  let wardrobe: View['wardrobe']
  let tab: Tab = 'outfitTab'
  let who: Crew = 'you'
  let outfit: Outfit = 'Classic'
  let trail: Trail = 'Adaptive'
  let angle = 0.51
  let noticeTimer = 0

  function balance() {
    for (const node of document.querySelectorAll('[data-balance]')) node.textContent = credits(wallet.balance)
    el('wallet').setAttribute('aria-label', 'Warp shop, ' + wallet.balance + ' credits')
  }
  balance()
  function message(text = '') {
    clearTimeout(noticeTimer)
    notice.textContent = text
    if (text) noticeTimer = window.setTimeout(() => message(), 2200)
  }
  function preview() {
    const target = tab === 'outfitTab' ? who : 'you'
    const look = tab === 'outfitTab' ? outfit : wallet.you
    wardrobe.inspect(canvas, target, look, angle, tab === 'trailTab')
    canvas.setAttribute(
      'aria-label',
      (target === 'you' ? '07' : '08') +
        ' wearing ' +
        look +
        (tab === 'trailTab' ? ', ' + trail + ' exhaust' : ''),
    )
  }
  function selectedButton() {
    if (tab === 'upgradeTab')
      return el('upgrades').querySelector<HTMLButtonElement>('button:enabled') ?? el(tab)
    return el(tab === 'outfitTab' ? 'look' + outfit : 'trail' + trail)
  }
  function update() {
    balance()
    const flying = tab === 'trailTab'
    const upgrading = tab === 'upgradeTab'
    dialog.dataset.category = tab
    for (const key of tabs) {
      el(key).setAttribute('aria-pressed', String(tab === key))
      el(el(key).getAttribute('aria-controls')!).hidden = tab !== key
    }
    for (const key of ['you', 'friends'] as const) el(key).setAttribute('aria-pressed', String(who === key))
    el('crewTabs').hidden = tab !== 'outfitTab'
    el('ringReward').hidden = tab === 'outfitTab'
    el('ringReward').innerHTML = flying
      ? storage.settings.low
        ? 'Low graphics hides trails during races'
        : 'Thread 07 · Twin exhaust'
      : ring + '+' + (ringCredits + wallet.bonus) + ' credits per ring'
    el('turnLeft').hidden = el('turnRight').hidden = flying
    el('trailPreview').innerHTML = flying ? `<svg viewBox="0 0 200 112"><use href="#jet${trail}"/></svg>` : ''
    equip.parentElement!.hidden = upgrading
    if (upgrading) updateUpgrades()
    else updateProducts(flying)
    preview()
    // A purchase can disable the focused button. Keep the D-pad in the shop.
    const active = document.activeElement
    if (dialog.open && (!dialog.contains(active) || active?.matches(':disabled, [hidden], [hidden] *')))
      selectedButton().focus({ preventScroll: true })
  }
  function updateProducts(flying: boolean) {
    const current = flying ? wallet.trail : wallet[who]
    const selected = flying ? trail : outfit
    const owned: readonly string[] = flying ? wallet.ownedTrails : wallet.owned
    const list = flying ? trailNames : styles
    for (const name of list) {
      const btn = el((flying ? 'trail' : 'look') + name)
      btn.setAttribute('aria-pressed', String(name === selected))
      const unlocked = owned.includes(name)
      const status = name === current ? 'Equipped' : unlocked ? 'Owned' : credits(products[name].price)
      btn.classList.toggle('owned', unlocked)
      btn.querySelector('span')!.innerHTML = (unlocked ? check : ring) + status
      btn.setAttribute('aria-label', name + ', ' + status + (unlocked ? '' : ' credits'))
    }
    const unlocked = owned.includes(selected)
    const equipped = current === selected
    const price = products[selected].price
    const missing = price - wallet.balance
    const note = el('lookNote')
    el('lookName').textContent = selected
    if (!unlocked && missing > 0) note.textContent = 'Need ' + credits(missing) + ' more credits'
    else if (flying)
      note.textContent = trail === 'Adaptive' ? 'Changes color with your boost' : 'Exhaust trail for 07'
    else if (!unlocked) note.textContent = 'Unlock for you and friends'
    else note.textContent = who === 'you' ? 'Thread 07' : 'Your pack, 08 and 09'

    if (unlocked) {
      equip.innerHTML = equipped ? check + 'Equipped' : 'Equip'
      equip.removeAttribute('aria-label')
    } else {
      equip.innerHTML = (missing > 0 ? lock : 'Buy &amp; equip') + ring + credits(price)
      equip.setAttribute('aria-label', 'Buy and equip for ' + credits(price) + ' credits')
    }
    equip.disabled = equipped || (!unlocked && missing > 0)
  }
  function updateUpgrades() {
    for (const key of upgradeKeys) {
      const { stat, title } = upgrades[key]
      const level = wallet[key]
      const cost = prices[key][level]
      const row = el('upgrade' + key)
      row.querySelector('small')!.textContent = 'Level ' + level + ' / ' + prices[key].length
      row.querySelector('b')!.innerHTML =
        stat(level) + (cost === undefined ? '' : ' → <em>' + stat(level + 1) + '</em>')
      row.querySelectorAll('i').forEach((pip, i) => pip.classList.toggle('on', i < level))
      const btn = row.querySelector('button')!
      btn.disabled = cost === undefined || cost > wallet.balance
      btn.innerHTML = cost === undefined ? check + 'Max' : ring + credits(cost)
      btn.setAttribute('aria-label', title + (cost === undefined ? ' max level' : ', ' + cost + ' credits'))
    }
  }
  function select(key: Tab) {
    tab = key
    outfit = wallet[who]
    trail = wallet.trail
    angle = 0.51
    message()
    update()
  }
  function save(text: string) {
    storage.saveWallet()
    message(text + (storage.sessionOnly ? ' · Session only' : ''))
    update()
  }
  for (const key of tabs) el(key).onclick = () => select(key)
  for (const key of ['you', 'friends'] as const)
    el(key).onclick = () => {
      who = key
      select('outfitTab')
    }
  function product(id: string, name: string, color: number, art: string, choose: () => void) {
    const btn = document.createElement('button')
    btn.id = id
    btn.style.setProperty('--tone', hex(color))
    btn.innerHTML = '<div class="productArt">' + art + '</div><b>' + name + '</b><span></span>'
    btn.onclick = () => {
      choose()
      message()
      update()
    }
    return btn
  }
  for (const name of styles) {
    const { shell, accent } = outfits[name]
    const color = ['Ronin', 'Inferno', 'Eclipse', 'Zenith'].includes(name) ? accent : shell
    el('looks').append(
      product('look' + name, name, color, '<img src="' + image(name) + '" alt="" draggable="false">', () => {
        outfit = name
      }),
    )
  }
  for (const name of trailNames)
    el('trails').append(
      product('trail' + name, name, trails[name].colors[1], streak(name), () => {
        trail = name
      }),
    )
  equip.onclick = () => {
    storage.refreshWallet()
    if (tab === 'trailTab' && wallet.equipTrail(trail)) save(trail + ' equipped on 07')
    else if (tab === 'outfitTab' && wallet.equip(who, outfit))
      save(outfit + ' equipped on ' + (who === 'you' ? '07' : 'your friends'))
    else update()
  }
  for (const key of upgradeKeys) {
    const { title, detail, icon } = upgrades[key]
    const row = document.createElement('div')
    row.id = 'upgrade' + key
    row.innerHTML = `<div class="module"><svg viewBox="0 0 24 24"><path d="${icon}"/></svg></div>
       <div><strong>${title}</strong><p>${detail}</p>
         <b></b><div class="levelPips">${'<i></i>'.repeat(prices[key].length)}<small></small></div>
       </div><button></button>`
    row.querySelector('button')!.onclick = () => {
      storage.refreshWallet()
      if (wallet.upgrade(key)) save(title + ' upgraded to level ' + wallet[key])
      else update()
    }
    el('upgrades').append(row)
  }

  function turn(delta: number) {
    angle += delta
    preview()
  }
  el('turnLeft').onclick = () => turn(-Math.PI / 4)
  el('turnRight').onclick = () => turn(Math.PI / 4)
  let lastX = 0
  let dragFrame = 0
  canvas.onpointerdown = (event) => {
    if (tab === 'trailTab' || !event.isPrimary) return
    canvas.setPointerCapture(event.pointerId)
    lastX = event.clientX
  }
  canvas.onpointermove = (event) => {
    if (!canvas.hasPointerCapture(event.pointerId)) return
    angle += ((event.clientX - lastX) * Math.PI * 2) / canvas.clientWidth
    lastX = event.clientX
    // At most one readback per frame, even with high polling rate mice.
    if (!dragFrame)
      dragFrame = requestAnimationFrame(() => {
        dragFrame = 0
        if (dialog.open) preview()
      })
  }

  function close() {
    dialog.close()
    onClose()
  }
  el('closeShop').onclick = close
  dialog.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  function move(delta: number, vertical = false) {
    const items = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button:enabled')).filter(
      (button) => !button.closest('[hidden]'),
    )
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    const active = items[i]
    if (vertical && active?.closest('.products')) {
      const next = items[i + delta * (tab === 'outfitTab' ? 5 : 3)]
      if (next?.closest('.products')) return next.focus()
      if (delta > 0 && !equip.disabled) return equip.focus()
      return el(tab).focus()
    }
    if (vertical && (active?.parentElement === el('shopTabs') || active === equip)) {
      if (active === equip || delta > 0) return selectedButton().focus()
      return el(tab === 'outfitTab' ? who : 'closeShop').focus()
    }
    items[(i + items.length + delta) % items.length].focus()
  }
  dialog.onkeydown = (e) => {
    if (e.code.startsWith('Arrow')) {
      e.preventDefault()
      move(
        e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 1,
        e.code === 'ArrowUp' || e.code === 'ArrowDown',
      )
    } else if (e.repeat && (e.code === 'Enter' || e.code === 'Space')) e.preventDefault()
  }
  return {
    dialog,
    balance,
    open(view: View) {
      wardrobe = view.wardrobe
      who = 'you'
      select('outfitTab')
      if (storage.sessionOnly) message('Saved for this session only')
      dialog.showModal()
      dialog.scrollTop = 0
    },
    gamepad(pressed: (n: number) => boolean) {
      if (pressed(1) || pressed(9)) close()
      else if (pressed(12)) move(-1, true)
      else if (pressed(13)) move(1, true)
      else if (pressed(14)) move(-1)
      else if (pressed(15)) move(1)
      else if (pressed(0) && document.activeElement instanceof HTMLButtonElement)
        document.activeElement.click()
    },
  }
}
