import { gems, outfits, prices, styles, type Crew, type Outfit, type Upgrade } from './crystals.ts'
import type { Storage } from './save.ts'
import type { View } from './view.ts'
import './shop.css'

const el = (id: string) => document.getElementById(id)!
const image = (name: string) =>
  import.meta.env.BASE_URL + (name === 'Classic' ? 'previews/runner.webp' : 'shop/' + name + '.png')
const gemIcon = '<img src="' + image('Azure') + '" alt="crystals">'
const crystals = (amount: number) => amount.toLocaleString('en-US')
const upgrades = {
  magnet: {
    title: 'Crystal magnet',
    detail: 'Collect from 1 m farther away per level.',
    icon: 'M4 4v10a8 8 0 0 0 16 0V4h-5v10a3 3 0 0 1-6 0V4ZM4 9h5m6 0h5',
  },
  bonus: {
    title: 'Crystal boost',
    detail: 'Earn 1 extra crystal per pickup per level.',
    icon: 'M13 2 4 14h7l-1 8 10-13h-8Z',
  },
}

export function crystalShop(storage: Storage, onClose: () => void) {
  const wallet = storage.wallet
  const dialog = el('shop') as HTMLDialogElement
  const equip = el('equip') as HTMLButtonElement
  const notice = el('shopNotice')
  let wardrobe: View['wardrobe']
  let who: Crew = 'you'
  let selected: Outfit = 'Classic'

  function balance() {
    for (const node of document.querySelectorAll('[data-balance]'))
      node.textContent = crystals(wallet.balance)
    el('wallet').setAttribute('aria-label', 'Crystal shop, ' + wallet.balance + ' crystals')
  }
  balance()
  function update() {
    balance()
    for (const key of ['you', 'friends'] as const) el(key).setAttribute('aria-pressed', String(who === key))
    for (const look of styles) {
      const btn = el('look' + look)
      btn.setAttribute('aria-pressed', String(selected === look))
      const unlocked = wallet.owned.includes(look)
      btn.classList.toggle('owned', unlocked)
      const status = wallet[who] === look ? 'Worn' : unlocked ? 'Owned' : crystals(outfits[look].price)
      btn.querySelector('span')!.textContent = status
      btn.setAttribute('aria-label', look + ', ' + status + (unlocked ? '' : ' crystals'))
    }
    const owned = wallet.owned.includes(selected)
    const equipped = wallet[who] === selected
    const price = outfits[selected].price
    el('lookName').textContent = selected
    el('lookNote').textContent = !owned
      ? 'Unlock for everyone'
      : who === 'you'
        ? 'Thread 07'
        : 'Pack, 08 and 09'
    equip.innerHTML = equipped ? 'Equipped' : owned ? 'Equip' : 'Buy ' + gemIcon + crystals(price)
    equip.disabled = equipped || (!owned && price > wallet.balance)
    if (!owned && price > wallet.balance)
      el('lookNote').textContent = 'Need ' + crystals(price - wallet.balance) + ' more'
    for (const key of Object.keys(upgrades) as Upgrade[]) {
      const level = wallet[key]
      const cost = prices[key][level]
      const row = el('upgrade' + key)
      row.querySelector('b')!.textContent = level + ' / ' + prices[key].length
      const btn = row.querySelector('button')!
      btn.disabled = cost === undefined || cost > wallet.balance
      btn.innerHTML = cost === undefined ? 'Max' : gemIcon + cost
      btn.setAttribute(
        'aria-label',
        upgrades[key].title + (cost === undefined ? ' max level' : ', ' + cost + ' crystals'),
      )
    }
    el('gemKey').innerHTML = gems
      .map(
        (g) =>
          '<span><img src="' +
          image(g.name) +
          '" alt="' +
          g.name +
          '">+' +
          (g.value + wallet.bonus) +
          '</span>',
      )
      .join('')
    wardrobe.preview(
      el('crew') as HTMLCanvasElement,
      who === 'you' ? selected : wallet.you,
      who === 'friends' ? selected : wallet.friends,
    )
    // Buying disables the button that had the focus, and the arrow keys with it.
    const active = document.activeElement
    if (dialog.open && (!dialog.contains(active) || (active as HTMLButtonElement).disabled))
      el('look' + selected).focus({ preventScroll: true })
  }
  function select(key: Crew, look = wallet[key]) {
    who = key
    selected = look
    notice.textContent = storage.sessionOnly ? 'Saved for this session only.' : ''
    update()
  }
  function save(message: string) {
    storage.saveWallet()
    notice.textContent = message + (storage.sessionOnly ? ' · Session only' : '')
    update()
  }
  for (const key of ['you', 'friends'] as const) el(key).onclick = () => select(key)
  for (const style of styles) {
    const btn = document.createElement('button')
    btn.id = 'look' + style
    btn.title = style
    btn.innerHTML = '<img src="' + image(style) + '" alt="' + style + '"><span></span>'
    btn.onclick = () => select(who, style)
    el('looks').append(btn)
  }
  equip.onclick = () => {
    storage.refreshWallet()
    if (wallet.equip(who, selected))
      save(selected + ' equipped for ' + (who === 'you' ? '07' : 'your friends') + '.')
    else update()
  }
  for (const key of Object.keys(upgrades) as Upgrade[]) {
    const { title, detail, icon } = upgrades[key]
    const row = document.createElement('div')
    row.id = 'upgrade' + key
    row.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="' +
      icon +
      '"/></svg><div><strong>' +
      title +
      ' <b></b></strong><small>' +
      detail +
      '</small></div><button></button>'
    row.querySelector('button')!.onclick = () => {
      storage.refreshWallet()
      if (wallet.upgrade(key)) save(title + ' upgraded to level ' + wallet[key] + '.')
      else update()
    }
    el('upgrades').append(row)
  }

  function close() {
    wardrobe.wear(wallet.you, wallet.friends)
    dialog.close()
    onClose()
  }
  el('closeShop').onclick = close
  dialog.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  function move(delta: number, vertical = false) {
    const items = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button:enabled'))
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    if (vertical && items[i]?.parentElement === el('looks')) {
      const next = items[i + delta * 5]
      if (next?.parentElement === el('looks')) return next.focus()
      const edge = delta < 0 ? el(who) : items.find((item) => item.closest('.outfitAction, #upgrades'))
      return (edge ?? el('closeShop')).focus()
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
      select('you')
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
