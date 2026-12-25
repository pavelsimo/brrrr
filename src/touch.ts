import './touch.css'

export function touchControls(jump: () => void, toggleGather: () => void, sensitivity: () => number) {
  const stick = document.getElementById('stick')!
  const knob = stick.querySelector('i')!
  const gather = document.getElementById('gather')!
  const leap = document.getElementById('jump')!
  const input = { x: 0, z: 0, brake: false, gatherHeld: false, jumpHeld: false }
  let owner: number | undefined
  let originX = 0,
    originY = 0,
    travel = 0

  function steer(e: PointerEvent) {
    if (e.pointerId !== owner) return
    const dx = e.clientX - originX
    const dy = e.clientY - originY
    // A soft snap keeps a long straight run steady without a step when banking.
    const x = Math.sign(dx) * Math.max(0, Math.abs(dx) - Math.abs(dy) * 0.28)
    const y = Math.sign(dy) * Math.max(0, Math.abs(dy) - Math.abs(dx) * 0.28)
    const distance = Math.hypot(dx, dy)
    // Let the origin follow a long drag so reversing takes the same
    // distance even when the thumb has slipped outside the ring.
    const extra = distance - travel * 1.6
    if (extra > 0) {
      originX += (dx * extra) / distance
      originY += (dy * extra) / distance
    }
    const strength = distance < 6 ? 0 : Math.min(1, (distance * sensitivity()) / travel)
    const scale = strength / (Math.hypot(x, y) || 1)
    input.brake = strength > 0 && strength < 0.55
    input.x = x * scale
    input.z = -y * scale
    knob.style.transform = `translate(${input.x * travel}px, ${-input.z * travel}px)`
  }

  stick.onpointerdown = (e) => {
    if (owner !== undefined || e.button !== 0) return
    e.preventDefault()
    owner = e.pointerId
    stick.setPointerCapture(owner)
    const box = stick.getBoundingClientRect()
    originX = box.left + box.width / 2
    originY = box.top + box.height / 2
    travel = box.width * 0.26
    // Grab anywhere on the cap to start a relative drag. Tap the rim for instant movement.
    if (Math.hypot(e.clientX - originX, e.clientY - originY) < box.width * 0.2) {
      originX = e.clientX
      originY = e.clientY
    }
    stick.classList.add('pressed')
    steer(e)
  }
  stick.onpointermove = steer
  function center() {
    owner = undefined
    input.x = input.z = 0
    input.brake = false
    knob.style.transform = ''
    stick.classList.remove('pressed')
  }
  stick.onpointerup =
    stick.onpointercancel =
    stick.onlostpointercapture =
      (e) => {
        if (e.pointerId === owner) center()
      }

  // A slide can still combine the two actions. Only trigger each once per contact.
  const contacts = new Map<number, HTMLElement>()
  function press(id: number, button: HTMLElement) {
    contacts.set(id, button)
    if (button === leap) jump()
    else toggleGather()
    showJump()
  }
  function showJump() {
    const active = Array.from(contacts.values())
    input.jumpHeld = active.includes(leap)
    input.gatherHeld = active.includes(gather)
    leap.classList.toggle('pressed', input.jumpHeld)
  }
  for (const button of [gather, leap]) {
    button.onpointerdown = (e) => {
      if (e.button !== 0) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      press(e.pointerId, button)
    }
    button.onpointermove = (e) => {
      const id = e.pointerId
      if (contacts.get(id) !== button) return
      const next = button === leap ? gather : leap
      const box = next.getBoundingClientRect()
      const dx = e.clientX - box.left - box.width / 2
      const dy = e.clientY - box.top - box.height / 2
      if (Math.hypot(dx, dy) < box.width * 0.5) press(id, next)
    }
    button.onpointerup =
      button.onpointercancel =
      button.onlostpointercapture =
        (e) => {
          contacts.delete(e.pointerId)
          showJump()
        }
  }

  function clear() {
    center()
    contacts.clear()
    showJump()
  }
  window.addEventListener('resize', clear)
  return { input, clear }
}
