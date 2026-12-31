import type { Settings } from './save.ts'

const key = 'brrrr.prologue.blackout'
const mirage = import.meta.env.BASE_URL + 'mirage.mp4'
const blackout = import.meta.env.BASE_URL + 'blackout.mp4'

export function films(settings: Settings) {
  const panel = document.querySelector<HTMLDialogElement>('#prologue')!
  const film = panel.querySelector('video')!
  const skip = panel.querySelector('button')!
  const title = panel.ariaLabel
  const description = film.ariaLabel
  let seen = false
  let next: (() => void) | undefined
  let timeout = 0

  try {
    seen = localStorage.getItem(key) === '1'
  } catch {
    // Session-only progress.
  }

  function unload() {
    if (!film.hasAttribute('src')) return
    film.pause()
    film.removeAttribute('src')
    film.preload = 'none'
    film.load()
  }

  function finish(watched: boolean) {
    if (!panel.open) return
    clearTimeout(timeout)
    const opening = film.getAttribute('src') === blackout
    unload()
    panel.close()
    if (opening && watched && !seen) {
      seen = true
      try {
        localStorage.setItem(key, '1')
      } catch {
        // Keep the flag in memory when saves are disabled.
      }
    }
    const resume = next
    next = undefined
    resume?.()
  }
  function waiting() {
    if (!panel.open) return
    panel.ariaBusy = 'true'
    clearTimeout(timeout)
    timeout = window.setTimeout(() => finish(false), 8000)
  }
  film.onwaiting = waiting
  film.onplaying = () => {
    panel.ariaBusy = 'false'
    clearTimeout(timeout)
  }
  film.onended = () => finish(true)
  film.onerror = () => finish(false)
  skip.onclick = () => finish(true)
  panel.oncancel = (e) => {
    e.preventDefault()
    finish(true)
  }

  function syncVolume() {
    const effects = film.getAttribute('src') === mirage ? settings.effectsVolume / 100 : 1
    film.muted = settings.muted || !effects || !settings.volume
    film.volume = (settings.volume / 100) * effects
  }

  function play(src: string, resume?: () => void) {
    if (panel.open) return
    next = resume
    panel.ariaLabel = src === blackout ? title : 'The Last Signal · Mirage'
    film.ariaLabel =
      src === blackout
        ? description
        : '07 sends a ping. The captive Threads answer. Mirage cuts their signal and spreads his wings.'
    if (film.getAttribute('src') !== src) film.src = src
    panel.showModal()
    syncVolume()
    waiting()
    film.play().catch((error) => {
      // Removing the source on skip also aborts a pending play request.
      if (!panel.open || error.name === 'AbortError') return
      // The lift reaches the vault without a fresh user gesture on mobile.
      if (error.name === 'NotAllowedError' && !film.muted) {
        film.muted = true
        film.play().catch(() => finish(false))
      } else finish(false)
    })
  }
  return {
    opening(resume?: () => void) {
      if (resume && (seen || settings.reduced || !navigator.onLine)) return resume()
      play(blackout, resume)
    },
    prepareMirage() {
      if (settings.reduced || !navigator.onLine) return
      film.preload = 'auto'
      film.src = mirage
    },
    arrival(resume: () => void) {
      if (settings.reduced || !navigator.onLine || film.error) {
        unload()
        return false
      }
      play(mirage, resume)
      return true
    },
    unload,
    syncVolume,
    get open() {
      return panel.open
    },
    skip: () => finish(true),
  }
}
