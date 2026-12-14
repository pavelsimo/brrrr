import './touch.css'

export function touchControls(jump: () => void) {
  const stick = document.getElementById('stick')!
  const knob = stick.querySelector('i')!
  const gather = document.getElementById('gather')!
  const input = { x: 0, z: 0, gather: false }

  function steer(e: PointerEvent) {
    const { left, top, width } = stick.getBoundingClientRect()
    const dx = e.clientX - left - width / 2
    const dy = e.clientY - top - width / 2
    const scale = Math.max(width * 0.3, Math.hypot(dx, dy))
    // Let a thumb drift slightly without veering off a straight runway.
    input.x = Math.abs(dx) < scale * 0.2 ? 0 : dx / scale
    input.z = Math.abs(dy) < scale * 0.2 ? 0 : -dy / scale
    knob.style.transform = `translate(${input.x * 75}%, ${-input.z * 75}%)`
  }

  // Each finger owns its control until release, even outside the original target.
  function bind(node: HTMLElement, press: (e: PointerEvent) => void, release?: () => void) {
    let owner: number | undefined
    function reset() {
      owner = undefined
      node.classList.remove('pressed')
      release?.()
    }
    node.onpointerdown = (e) => {
      if (owner !== undefined || e.button !== 0) return
      e.preventDefault()
      owner = e.pointerId
      node.setPointerCapture(owner)
      node.classList.add('pressed')
      press(e)
    }
    node.onpointermove = (e) => {
      if (node === stick && e.pointerId === owner) steer(e)
    }
    node.onpointerup =
      node.onpointercancel =
      node.onlostpointercapture =
        (e) => {
          if (e.pointerId === owner) reset()
        }
    return reset
  }

  const releaseStick = bind(stick, steer, () => {
    input.x = input.z = 0
    knob.style.transform = ''
  })
  const releaseGather = bind(
    gather,
    () => (input.gather = true),
    () => (input.gather = false),
  )
  const releaseJump = bind(document.getElementById('jump')!, jump)
  function clear() {
    releaseStick()
    releaseGather()
    releaseJump()
  }
  return { input, clear }
}
