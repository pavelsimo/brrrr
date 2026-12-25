import { train, type Demonstration, type Lesson } from './student.ts'
import type { Level } from './levels.ts'
import type { Storage } from './save.ts'

export function trainer(storage: Storage) {
  let worker: Worker | undefined
  let unavailable = false
  const queue: { level: Level; demo: Demonstration; done?: () => void }[] = []
  function complete(lesson?: Lesson) {
    const { level, done } = queue.shift()!
    if (lesson) storage.keepLesson(level, lesson)
    done?.()
    if (queue.length) run()
  }
  function fallback() {
    unavailable = true
    worker?.terminate()
    worker = undefined
    if (!queue.length) return
    const { level, demo } = queue[0]
    setTimeout(() => complete(train(level, undefined, demo)), 0)
  }
  function run() {
    if (unavailable) return fallback()
    try {
      if (!worker) {
        worker = new Worker(new URL('./training-worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = (e) => complete(e.data)
        worker.onerror = (event) => {
          event.preventDefault()
          fallback()
        }
        worker.onmessageerror = fallback
      }
      const { level, demo } = queue[0]
      worker.postMessage({ level, demo })
    } catch {
      fallback()
    }
  }
  return (level: Level, demo: Demonstration, done?: () => void) => {
    if (!demo.checkpoint) return
    queue.push({ level, demo, done })
    if (queue.length === 1) run()
  }
}
