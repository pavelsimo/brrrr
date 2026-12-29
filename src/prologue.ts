import type { Settings } from './save.ts'

const key = 'brrrr.prologue.blackout'

export function prologue(settings: Settings) {
  const panel = document.querySelector<HTMLDialogElement>('#prologue')!
  const film = panel.querySelector('video')!
  const skip = panel.querySelector('button')!
  let seen = false
  let next: (() => void) | undefined
  let timeout = 0

  try {
    seen = localStorage.getItem(key) === '1'
  } catch {
    // Session-only progress.
  }

  function finish(watched: boolean) {
    if (!panel.open) return
    clearTimeout(timeout)
    film.pause()
    film.removeAttribute('src')
    film.load()
    panel.close()
    if (watched && !seen) {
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
    film.muted = settings.muted
    film.volume = settings.volume / 100
  }

  function play(resume?: () => void) {
    if (panel.open) return
    if (resume && (seen || settings.reduced || !navigator.onLine)) return resume()
    next = resume
    panel.showModal()
    film.src = import.meta.env.BASE_URL + 'blackout.mp4'
    syncVolume()
    waiting()
    film.play().catch((error) => {
      // Removing the source on skip also aborts a pending play request.
      if (error.name !== 'AbortError') finish(false)
    })
  }
  return {
    play,
    syncVolume,
    get open() {
      return panel.open
    },
    skip: () => finish(true),
  }
}
