import { sampleInterval, type Run } from './sim.ts'

// Compare first crossings, including alternate routes. Sample both sides
// identically so replaying a record always produces an exact tie.
export class Splits {
  private marks: { z: number; tick: number }[] = []
  private next = 0

  constructor(finish: number, ghost?: Run) {
    if (!ghost) return
    for (let i = 1; i < ghost.trace.length; i += 3) {
      const z = finish * (this.marks.length + 1) * 10
      if (ghost.trace[i] >= z) this.marks.push({ z, tick: ((i - 1) / 3) * sampleInterval })
      if (this.marks.length === 9) break
    }
  }

  update(tick: number, z: number) {
    const mark = this.marks[this.next]
    if (!mark || tick % sampleInterval || Math.round(z * 100) < mark.z) return
    this.next++
    return { percent: this.next * 10, delta: tick - mark.tick }
  }
}
