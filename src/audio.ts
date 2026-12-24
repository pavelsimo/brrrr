import type { Game, Signal } from './sim.ts'
import type { Level } from './levels.ts'
import { airBuffer, raceAudio } from './race-audio.ts'

type Track = Level | 'boss'

export class Audio {
  ctx?: AudioContext
  master?: GainNode
  muted = false
  private paused = false
  private level?: Level
  private track?: Track
  private buffers = new Map<Track, AudioBuffer>()
  private request?: AbortController
  private music?: { source: AudioBufferSourceNode; volume: GainNode }
  private air?: AudioBuffer
  private movement?: ReturnType<typeof raceAudio>

  unlock() {
    try {
      if (!this.ctx) {
        const c = (this.ctx = new AudioContext())
        const limit = c.createDynamicsCompressor()
        this.master = c.createGain()
        this.master.connect(limit)
        limit.connect(c.destination)
        this.master.gain.value = this.muted ? 0 : 0.65
        this.loadMusic()
      }
      if (this.paused || this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
      this.paused = false
    } catch {
      /* Movement and the visual score stay available without Web Audio. */
    }
  }
  pause() {
    // Freeze the audio clock as well as gameplay, preserving the beat on resume.
    this.paused = true
    void this.ctx?.suspend().catch(() => {})
  }
  mute(muted: boolean) {
    this.muted = muted
    if (this.ctx) this.master?.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.01)
  }

  drive(game: Game, reduced = false) {
    const { ctx, master } = this
    if (!ctx || !master || this.paused) return
    if (this.muted || !game.tick || game.finished || game.boss.charging) {
      this.movement?.stop()
      this.movement = undefined
      return
    }
    this.air ??= airBuffer(ctx)
    this.movement ??= raceAudio(ctx, master, this.air)
    this.movement.update(game, reduced)
  }

  soundtrack(game?: Game) {
    const level = game?.level
    const track = game?.boss.active ? 'boss' : level
    if (level !== this.level) {
      this.request?.abort()
      if (this.level) this.buffers.delete(this.level)
      this.level = level
      this.loadMusic()
    }
    if (track === this.track) return
    this.track = track
    this.switchMusic()
  }

  private loadMusic() {
    const { ctx, level } = this
    if (!ctx || !level) return
    // Keep just the current course and the shared battle loop ready for the dome.
    const { signal } = (this.request = new AbortController())
    const load = async (track: Track) => {
      if (this.buffers.has(track)) return
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}music/${track}.ogg`, { signal })
        if (!res.ok) throw new Error(res.statusText)
        const buffer = await ctx.decodeAudioData(await res.arrayBuffer())
        if (signal.aborted) return
        this.buffers.set(track, buffer)
        if (track === this.track) this.switchMusic()
      } catch (error) {
        if (!signal.aborted) console.warn('Could not play music for', track, error)
      }
    }
    void load(level)
    void load('boss')
  }

  private switchMusic() {
    if (this.music) {
      const { source, volume } = this.music
      const now = source.context.currentTime
      volume.gain.cancelScheduledValues(now)
      volume.gain.setTargetAtTime(0, now, 0.035)
      source.stop(now + (this.paused ? 0 : 0.2))
      this.music = undefined
    }
    const { ctx, master, track } = this
    const buffer = track && this.buffers.get(track)
    if (!ctx || !master || !buffer) return
    const source = ctx.createBufferSource()
    const volume = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    volume.gain.value = 0
    volume.gain.setTargetAtTime(0.3, ctx.currentTime, 0.045)
    source.connect(volume).connect(master)
    source.start()
    this.music = { source, volume }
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

  chirp() {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime
    this.tone(660, 0.09, 0.055, 'sine', t, 880)
    this.tone(988, 0.14, 0.045, 'sine', t + 0.085, 1175)
  }

  play({ type, value }: Signal) {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime
    if (type === 'crystal') {
      const note = [880, 1109, 1319, 1760][value]
      this.tone(note, 0.12, 0.065, 'sine', t)
      this.tone(note * 1.5, 0.19, 0.04, 'sine', t + 0.055)
    }
    if (type === 'spring' || type === 'jump')
      this.tone(105, type === 'jump' ? 0.18 : 0.4, 0.17, 'triangle', t, type === 'jump' ? 280 : 600)
    if (type === 'land') {
      const force = Math.min(1, value / 18)
      this.tone(135, 0.12 + force * 0.09, 0.08 + force * 0.18, 'sine', t, 36)
      this.tone(490, 0.06, 0.06 * force, 'triangle', t, 115)
    }
    if (type === 'coalesce') {
      // Four rising banks resolve into a short motor trill.
      for (const [i, hz] of [392, 494, 587, 784].entries()) {
        this.tone(hz, 0.28, 0.085, 'triangle', t + i * 0.038)
        this.tone(156 + i * 20, 0.084, 0.085, 'sawtooth', t + i * 0.038, 62)
      }
      this.tone(1568, 0.36, 0.05, 'sine', t + 0.155)
    }
    if (type === 'warpPop') {
      // Punchy sub-thump + crisp harmonic snap as the 32 threads burst outward!
      this.tone(150, 0.16, 0.22, 'sine', t, 48)
      this.tone(392, 0.2, 0.14, 'triangle', t, 784)
      this.tone(587, 0.24, 0.11, 'sine', t + 0.03, 1175)
      this.tone(1568, 0.28, 0.06, 'sine', t + 0.06)
    }
    if (type === 'overheat') {
      this.tone(520, 0.24, 0.14, 'sawtooth', t, 140)
      this.tone(190, 0.32, 0.12, 'triangle', t + 0.04, 72)
    }
    if (type === 'warpSplit') for (const end of [330, 988]) this.tone(494, 0.43, 0.12, 'triangle', t, end)
    if (type === 'splitMiss') this.tone(247, 0.27, 0.115, 'triangle', t, 98)
    if (type === 'chain') {
      const note = [392, 494, 587, 659, 784][(value - 1) % 5]
      this.tone(note, 0.22, 0.075, 'sine', t + 0.025)
      if (value % 5 === 0)
        for (const [i, hz] of [988, 1175, 1568].entries())
          this.tone(hz, 0.34, 0.066, 'sine', t + 0.09 + i * 0.062)
    }
    if (type === 'catch') this.tone(236, 0.36, 0.15, 'triangle', t, 1200)
    if (type === 'glide') {
      this.tone(75, 0.42, 0.18, 'triangle', t, 588)
      this.tone(147, 0.55, 0.12, 'sine', t + 0.04, 1175)
    }
    if (type === 'roll') {
      this.tone(760, 0.21, 0.079, 'triangle', t, 88)
      this.tone(88, 0.29, 0.105, 'triangle', t + 0.14, 760)
    }
    if (type === 'jet') {
      const pitch = [587, 740, 880, 1175][value - 1] ?? 1175
      this.tone(pitch * 0.5, 0.24, 0.11, 'triangle', t, pitch)
      this.tone(pitch * 2, 0.29, 0.065, 'sine', t + 0.046)
    }
    if (type === 'matrix') {
      for (const [i, hz] of [523, 784, 1047, 1568].entries())
        this.tone(hz, 0.26, 0.095, 'triangle', t + i * 0.049)
    }
    if (type === 'bump') this.tone(185, 0.16, 0.16, 'triangle', t, 55)
    if (type === 'breaker') {
      const pitch = [523, 659, 784, 988][(value - 1) % 4]
      this.tone(178, 0.17, 0.18, 'triangle', t, 52)
      this.tone(pitch, 0.21, 0.11, 'triangle', t + 0.012, pitch * 1.5)
      this.tone(pitch * 2, 0.35, 0.085, 'sine', t + 0.085)
    }
    if (type === 'decoy' || type === 'miss') this.tone(400, 0.48, 0.12, 'square', t, 95)
    if (type === 'warning') this.tone(236, 0.42, 0.13, 'triangle', t, 66)
    if (type === 'elevator') {
      this.tone(88, 0.18, 0.16, 'triangle', t, 32)
      this.tone(46, 1.34, 0.11, 'sawtooth', t + 0.08, 172)
      this.tone(164, 1.26, 0.08, 'sine', t + 0.1, 660)
    }
    if (type === 'dome') this.tone(50, 0.88, 0.18, 'sawtooth', t, 168)
    if (type === 'strike') {
      this.tone(145, 0.42, 0.16, 'sawtooth', t, 36)
      this.tone(240 + value * 80, 0.29, 0.15, 'triangle', t, 960)
    }
    if (type === 'clear' || type === 'rejoin')
      [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.45, 0.16, 'triangle', t + i * 0.085))
    if (type === 'tunnel') {
      this.tone(55, 1, 0.13, 'sawtooth', t, 640)
      this.tone(120, 1.4, 0.2, 'triangle', t, 960)
    }
    if (type === 'shuffle') {
      this.tone(185, 0.21, 0.14, 'triangle', t, 1175)
      this.tone(988, 0.15, 0.08, 'sine', t + 0.055, 494)
      this.tone(165, 0.15, 0.14, 'sine', t + 0.09, 61)
    }
    if (type === 'note') {
      const hz = [349, 440, 523, 392, 494, 587][value]
      this.tone(hz, 0.6, 0.16, 'sine', t)
      this.tone(hz * 2, 0.25, 0.07, 'triangle', t)
    }
    if (type === 'chord') for (const hz of [523, 659, 784]) this.tone(hz, 0.68, 0.1, 'triangle', t + 0.12)
    if (type === 'refract') this.tone(1320, 0.37, 0.13, 'sine', t, 440)
    if (type === 'pickup') {
      this.tone(740, 0.13, 0.11, 'triangle', t, 988)
      this.tone(1480, 0.21, 0.075, 'sine', t + 0.056)
    }
    if (type === 'peerCopy') {
      const note = [494, 587, 740, 988][Math.min(3, value - 1)]
      this.tone(145, 0.31, 0.24, 'sine', t, 39)
      this.tone(92, 0.43, 0.13, 'triangle', t, note)
      this.tone(note, 0.34, 0.075, 'sine', t + 0.082, note * 2)
    }
    if (type === 'overclock') this.tone(80, 0.42, 0.16, 'triangle', t, 520)
    if (type === 'strip') {
      const note = 330 * 2 ** (value / 4)
      this.tone(105, 0.26, 0.18, 'triangle', t, 35)
      this.tone(note, 0.31, 0.11, 'sine', t, note * 2)
    }
    if (type === 'launchRamp') {
      this.tone(175, 0.45, 0.12, 'triangle', t, 875)
      if (value === 4)
        [784, 988, 1175, 1568].forEach((note, i) =>
          this.tone(note, 0.28, 0.09, 'triangle', t + 0.1 + i * 0.05),
        )
    }
    if (type === 'dodge') this.tone(330 * 2 ** (value / 6), 0.23, 0.13, 'sine', t, 1280)
    if (type === 'crash') this.tone(185, 0.32, 0.21, 'sawtooth', t, 34)
    if (type === 'exit') this.tone(720, 0.62, 0.15, 'triangle', t, 130)
    if (type === 'slide') this.tone(88, 0.65, 0.14, 'triangle', t, 720)
    if (type === 'rail') this.tone(80, 0.35, 0.15, 'triangle', t, 380)
    if (type === 'wake' || type === 'regroup') {
      const note = [523, 587, 659, 784, 880, 988, 1047][value / 4 - 2] ?? 523
      this.tone(note * 0.75, 0.09, 0.1, 'triangle', t, note)
      this.tone(note, 0.36, 0.13, 'sine', t + 0.048)
      this.tone(note * 2, 0.2, 0.045, 'sine', t + 0.052)
      if (value === 32)
        for (const [i, hz] of [1319, 1568, 2093].entries())
          this.tone(hz, 0.47, 0.08, 'sine', t + 0.12 + i * 0.07)
    }
    if (type === 'checkpoint') this.tone(410, 0.34, 0.15, 'sine', t, 610)
    if (type === 'loss' || type === 'recover') this.tone(210, 0.32, 0.13, 'triangle', t, 55)
    if (type === 'salvo') {
      const root = 587
      this.tone(root, 0.18, 0.1, 'triangle', t, root * 1.5)
      this.tone(root * 2, 0.24, 0.09, 'sine', t + 0.08)
    }
    if (type === 'packet') {
      this.tone(980, 0.12, 0.075, 'square', t, 420)
      this.tone(320, 0.24, 0.1, 'triangle', t + 0.03, 640)
    }
    if (type === 'sidestep') {
      this.tone(620, 0.16, 0.09, 'sine', t, 1480)
      this.tone(1240, 0.2, 0.05, 'sine', t + 0.06, 1860)
    }
    if (type === 'summon') {
      this.tone(98, 0.5, 0.14, 'sawtooth', t, 392)
      this.tone(784, 0.18, 0.06, 'square', t + 0.34, 392)
    }
    if (type === 'ambush') {
      // Two stern alarm calls as the barrier rises.
      for (const beat of [0, 0.26]) {
        this.tone(330, 0.2, 0.12, 'square', t + beat, 247)
        this.tone(82, 0.24, 0.16, 'triangle', t + beat, 60)
      }
    }
    if (type === 'sync') {
      ;[392, 587, 784, 1175].forEach((hz, i) => this.tone(hz, 0.42, 0.11, 'triangle', t + i * 0.055))
      this.tone(70, 0.5, 0.18, 'sine', t, 210)
    }
    if (type === 'chase') {
      this.tone(41, 1.5, 0.24, 'sawtooth', t, 82)
      this.tone(62, 1.3, 0.14, 'square', t + 0.1, 44)
      this.tone(520, 0.7, 0.1, 'sawtooth', t + 0.15, 130)
    }
    if (type === 'outrun') {
      ;[523, 659, 784, 1046, 1318].forEach((hz, i) => this.tone(hz, 0.5, 0.11, 'triangle', t + i * 0.06))
      this.tone(120, 0.7, 0.16, 'sawtooth', t, 30)
    }
    if (type === 'panic' || type === 'overdrive') {
      const low = type === 'panic' ? 55 : 73
      this.tone(low, 1.1, 0.24, 'sawtooth', t, low * 2)
      for (const beat of [0, 0.18, 0.36]) this.tone(low * 8, 0.14, 0.11, 'square', t + beat, low * 6)
      this.tone(1760, 0.6, 0.06, 'sawtooth', t + 0.5, 220)
    }
    if (type === 'fireball') {
      this.tone(330, 0.3, 0.095, 'sawtooth', t, 45)
      this.tone(140, 0.34, 0.16, 'triangle', t, 58)
    }
    if (type === 'zap') {
      this.tone(1250, 0.15, 0.07, 'sawtooth', t, 140)
      this.tone(1660, 0.12, 0.055, 'square', t + 0.045, 360)
    }
    if (type === 'smash' || type === 'shield') this.tone(80, 0.29, 0.26, 'triangle', t, 720)
    if (type === 'snatch' || type === 'hit')
      this.tone(type === 'hit' ? 180 : 560, 0.36, 0.15, 'sawtooth', t, 45)
    if (type === 'hit') this.tone(135, 0.21, 0.26, 'sine', t, 38)
    if (type === 'mega') {
      const f = 120
      for (let j = 0; j < 3; j++)
        this.tone(f * (1 + j), 0.4, 0.15, 'triangle', t + 0.076 * j, f * (1 + j) * 2)
    }
    if (['cache', 'catapult', 'slipstream', 'pulse'].includes(type))
      this.tone(80, 0.6, 0.16, 'sawtooth', t, 680)
    if (['unlock', 'clone', 'dock'].includes(type))
      [196, 294, 392].forEach((hz, i) => this.tone(hz, 0.45, 0.18, 'triangle', t + 0.055 * i, hz * 2))
    if (['heat', 'busy'].includes(type)) this.tone(175, 0.35, 0.15, 'triangle', t, 62)
    if (type === 'kernel') this.tone(60, 0.34, 0.1, 'sine', t, 255)
    if (type === 'grid') {
      this.tone(40, 1.1, 0.14, 'sawtooth', t, 160)
      ;[523, 659, 784, 1046].forEach((hz, i) => this.tone(hz, 0.6, 0.12, 'sine', t + 0.3 + i * 0.085))
    }
    if (type === 'finish')
      [330, 440, 554, 660].forEach((hz, i) => this.tone(hz, 0.62, 0.14, 'triangle', t + i * 0.085))
  }
}
