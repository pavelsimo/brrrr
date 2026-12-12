import type { Signal } from './sim.ts'
export class Audio {
  ctx?: AudioContext
  master?: GainNode
  muted = false
  unlock() {
    try {
      if (!this.ctx) {
        const c = (this.ctx = new AudioContext())
        const limit = c.createDynamicsCompressor()
        this.master = c.createGain()
        this.master.connect(limit)
        limit.connect(c.destination)
        this.master.gain.value = this.muted ? 0 : 0.65
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
    } catch {
      /* Movement and the visual score stay available without Web Audio. */
    }
  }
  pause() {
    const c = this.ctx
    if (c) {
      this.master?.disconnect()
      void c.close().catch(() => {})
      this.ctx = undefined
    }
  }
  mute(muted: boolean) {
    this.muted = muted
    if (this.ctx) this.master?.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.01)
  }
  tone(
    hz: number,
    duration: number,
    level: number,
    wave: OscillatorType = 'sine',
    at = this.ctx?.currentTime ?? 0,
    end = hz,
  ) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const osc = ctx.createOscillator(),
      env = ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(hz, at)
    osc.frequency.exponentialRampToValueAtTime(end, at + duration * 0.62)
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(level, at + 0.009)
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    osc.connect(env)
    env.connect(this.master)
    osc.start(at)
    osc.stop(at + duration + 0.01)
  }

  play({ type }: Signal) {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime
    if (type === 'spring' || type === 'jump')
      this.tone(105, type === 'jump' ? 0.18 : 0.4, 0.17, 'triangle', t, type === 'jump' ? 280 : 600)
    if (type === 'land') this.tone(95, 0.14, 0.12, 'sine', t, 32)
    if (type === 'rail') this.tone(80, 0.35, 0.15, 'triangle', t, 380)
    if (type === 'wake') this.tone(510, 0.24, 0.14, 'sine', t, 1030)
    if (type === 'checkpoint') this.tone(410, 0.34, 0.15, 'sine', t, 610)
    if (type === 'loss' || type === 'recover') this.tone(210, 0.32, 0.13, 'triangle', t, 55)
    if (type === 'smash') this.tone(80, 0.29, 0.26, 'triangle', t, 720)
    if (type === 'snatch' || type === 'hit')
      this.tone(type === 'hit' ? 180 : 560, 0.36, 0.15, 'sawtooth', t, 45)
    if (type === 'clock' || type === 'mega') {
      const f = type === 'clock' ? 420 : 120
      for (let j = 0; j < 3; j++)
        this.tone(f * (1 + j), 0.4, 0.15, 'triangle', t + 0.076 * j, f * (1 + j) * 2)
    }
    if (type === 'finish')
      [330, 440, 554, 660].forEach((hz, i) => this.tone(hz, 0.62, 0.14, 'triangle', t + i * 0.085))
  }
}
