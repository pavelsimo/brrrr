import { launchSounds } from './launch/sound.ts'
import { castSound } from './cast-sound.ts'
import type { Game, Signal } from './sim.ts'
import { courses, type Level } from './levels.ts'
import { airBuffer, raceAudio } from './race-audio.ts'
import { MirageScore, samples, type Buffers } from './mirage-score.ts'

type Track = Level | 'boss' | 'chase' | 'reunion'
type Impact = 'hit' | 'shatter'

export function musicFile(track: Track, level: Level) {
  return track === 'boss' ? `boss-${level}` : track
}

// MIDI roots in art/score.py. Dome scores are written six semitones below their courses.
const tonic: Record<Exclude<Track, 'chase'>, number> = {
  hopper: 60,
  volta: 63,
  ampere: 62,
  blackwell: 59,
  kepler: 65,
  maxwell: 61,
  pascal: 58,
  turing: 64,
  rubin: 62,
  tesla: 60,
  fermi: 65,
  ada: 63,
  boss: 55,
  reunion: 63,
}
export function chime(track: Track, degree: number, level?: Level) {
  // Crush Zone uses A natural minor, the same notes as Tesla's C major pickups.
  const key = track === 'chase' ? 'tesla' : track
  const root = key === 'boss' && level ? tonic[level] - 6 : tonic[key]
  const mirage = key === 'ada' || (track === 'boss' && level === 'ada')
  const scale = mirage ? [0, 1, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
  const midi = root + scale[degree % 7] + 12 * Math.floor(degree / 7)
  return 440 * 2 ** ((midi - 69) / 12)
}

export class Audio {
  ctx?: AudioContext
  master?: GainNode
  effects?: GainNode
  private volume = 1
  private musicVolume = 0.8
  private fxVolume = 1
  private variation = 0
  private lastVoice = -Infinity
  volumes(overall: number, music: number, effects: number) {
    this.volume = overall / 100
    this.musicVolume = music / 100
    this.fxVolume = effects / 100
    if (!this.ctx) return
    this.mirage?.volume(this.musicVolume)
    this.effects?.gain.setTargetAtTime(this.fxVolume, this.ctx.currentTime, 0.025)
    this.music?.volume.gain.setTargetAtTime(0.35 * this.musicVolume, this.ctx.currentTime, 0.025)
  }
  muted = false
  private paused = false
  private level?: Level
  private track?: Track
  private buffers = new Map<Track, AudioBuffer>()
  private impacts = new Map<Impact, AudioBuffer>()
  private request?: AbortController
  private layers?: Buffers
  private mirage?: MirageScore
  private music?: {
    started: number
    source: AudioBufferSourceNode
    volume: GainNode
    filter: BiquadFilterNode
  }
  private air?: AudioBuffer
  private launch?: ReturnType<typeof launchSounds>

  launchAt(elapsed?: number) {
    if (elapsed === undefined) {
      this.launch?.stop()
      this.launch = undefined
    } else if (this.ctx && this.effects) {
      this.air ??= airBuffer(this.ctx)
      this.launch ??= launchSounds(this.ctx, this.effects, this.air)
      this.launch.advance(elapsed)
    }
  }
  private movement?: ReturnType<typeof raceAudio>

  // Menus must still respond while the game's audio clock is suspended.
  private ui?: AudioContext
  select(confirm = false) {
    if (this.muted || !this.volume || !this.fxVolume) return
    try {
      const ctx = (this.ui ??= new AudioContext())
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      const t = ctx.currentTime
      const osc = ctx.createOscillator(),
        gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(confirm ? 520 : 660, t)
      osc.frequency.exponentialRampToValueAtTime(confirm ? 1050 : 480, t + 0.055)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime((confirm ? 0.095 : 0.045) * this.volume * this.fxVolume, t + 0.004)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.1)
    } catch {
      /* Audio may be disabled by the browser. */
    }
  }
  unlock() {
    try {
      if (!this.ctx) {
        const c = (this.ctx = new AudioContext())
        const limit = c.createDynamicsCompressor()
        this.master = c.createGain()
        this.effects = c.createGain()
        this.effects.gain.value = this.fxVolume
        this.effects.connect(this.master)
        this.master.connect(limit)
        limit.connect(c.destination)
        this.master.gain.value = this.muted ? 0 : 0.65 * this.volume
        void this.loadImpact(c, 'hit')
        void this.loadImpact(c, 'shatter')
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
    if (this.ctx)
      this.master?.gain.setTargetAtTime(muted ? 0 : 0.65 * this.volume, this.ctx.currentTime, 0.01)
  }

  drive(game: Game, reduced = false) {
    const { ctx, master } = this
    if (!ctx || !master || this.paused) return
    if (this.music) {
      const intensity = game.boss.active
        ? game.boss.charging
          ? 0.16
          : 0.43 + game.boss.act * 0.08
        : 0.29 + game.lanes * 0.003 + (game.chase.active ? 0.09 : 0) + game.warpPopBoost * 0.04
      const cutoff =
        game.boss.active || game.chase.active
          ? 18500
          : Math.min(18500, 5200 + game.lanes * 285 + game.warpPopBoost * 4200)
      this.music.filter.frequency.setTargetAtTime(cutoff, ctx.currentTime, 0.32)
      this.music.volume.gain.setTargetAtTime(this.musicVolume * intensity, ctx.currentTime, 0.25)
    }
    if (this.muted || !game.tick || game.finished || game.boss.charging) {
      this.movement?.stop()
      this.movement = undefined
      return
    }
    this.air ??= airBuffer(ctx)
    this.movement ??= raceAudio(ctx, this.effects!, this.air)
    this.movement.update(game, reduced)
  }

  // Run once per physics tick. The directional warnings can fall between
  // two draws when several simulation ticks share one animation frame.
  scoreStep(game: Game) {
    this.mirage?.update(game)
  }

  soundtrack(game?: Game, restart = false) {
    const level = game?.level
    const track =
      game?.finished && level === 'ada'
        ? 'reunion'
        : game?.boss.active || (game?.boss.clear && this.mirage)
          ? 'boss'
          : game?.chase.active
            ? 'chase'
            : level
    const changed = level !== undefined && level !== this.level
    if (changed) {
      this.request?.abort()
      this.layers = undefined
      // Reuse the shared recording between pursuits, but release it on other courses.
      for (const key of this.buffers.keys()) {
        if (key !== 'chase' || !courses[level].chases.length) this.buffers.delete(key)
      }
      this.level = level
      this.loadMusic()
    }
    if (!changed && !restart && track === this.track) return
    this.track = track
    this.switchMusic()
  }

  // Both clips fit in the offline shell and survive course changes.
  private async loadImpact(ctx: AudioContext, name: Impact) {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}sfx/${name}.mp3`)
      if (!res.ok) throw new Error(res.statusText)
      this.impacts.set(name, await ctx.decodeAudioData(await res.arrayBuffer()))
    } catch (error) {
      console.warn('Using synthesized impact for', name, error)
    }
  }

  private loadMusic() {
    const { ctx, level } = this
    if (!ctx || !level) return
    // Preload the ending alongside Ada so it can start on the cut.
    const { signal } = (this.request = new AbortController())
    const vorbis = document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"')
    const read = async (file: string) => {
      const decode = async (extension: string) => {
        const res = await fetch(`${import.meta.env.BASE_URL}music/${file}.${extension}`, { signal })
        if (!res.ok) throw new Error(res.statusText)
        return ctx.decodeAudioData(await res.arrayBuffer())
      }
      try {
        return await decode(vorbis ? 'ogg' : 'm4a')
      } catch (error) {
        if (signal.aborted) throw error
        return decode(vorbis ? 'm4a' : 'ogg')
      }
    }
    const load = async (track: Track) => {
      if (this.buffers.has(track)) return
      try {
        const buffer = await read(musicFile(track, level))
        if (signal.aborted) return
        this.buffers.set(track, buffer)
        if (track === this.track && !this.mirage) this.switchMusic()
      } catch (error) {
        if (!signal.aborted) console.warn('Could not play music for', track, error)
      }
    }
    void load(level)
    if (courses[level].chases.length) void load('chase')
    void load('boss')
    if (level !== 'ada') return
    void load('reunion')
    // Preload the stereo arrangement too. It can cover a slow connection
    // or an incomplete offline cache. Never restart a fight mid-phrase.
    void samples(read)
      .then((layers) => {
        if (signal.aborted) return
        this.layers = layers
        if (this.track === 'boss' && !this.buffers.has('boss')) this.switchMusic()
      })
      .catch((error) => {
        if (!signal.aborted) console.warn('Using the stereo Mirage mix', error)
      })
  }

  private switchMusic() {
    // Keep the course audible until the next cue can take over.
    if (this.track === 'chase' && !this.buffers.has('chase')) return
    if (this.track === 'boss' && !this.buffers.has('boss') && !this.layers) return
    this.mirage?.stop(this.track === 'reunion' ? 0.12 : 0.025)
    this.mirage = undefined
    if (this.music) {
      const { source, volume } = this.music
      const now = source.context.currentTime
      volume.gain.cancelScheduledValues(now)
      volume.gain.setTargetAtTime(0, now, 0.035)
      source.stop(now + (this.paused ? 0 : 0.2))
      this.music = undefined
    }
    const { ctx, master, track } = this
    if (!ctx || !master || !track) return
    if (track === 'boss' && this.level === 'ada' && this.layers) {
      // Let the victory cue play across the open gate. Crossing the finish
      // starts Reunion immediately. A player who waits gets the course back.
      this.mirage = new MirageScore(ctx, master, this.layers, this.musicVolume, () => {
        this.track = 'ada'
        this.switchMusic()
      })
      return
    }
    const buffer = this.buffers.get(track)
    if (!buffer) return
    const source = ctx.createBufferSource()
    const volume = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    volume.gain.value = 0
    volume.gain.setTargetAtTime(0.35 * this.musicVolume, ctx.currentTime, 0.045)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 18000
    filter.Q.value = -3
    source.connect(filter).connect(volume).connect(master)
    const started = ctx.currentTime + (track === 'boss' ? 0.24 : 0)
    source.start(started)
    this.music = { started, source, volume, filter }
  }
  get danceTime() {
    if (this.track === 'reunion' && this.music && this.ctx?.state === 'running')
      return this.ctx.currentTime - this.music.started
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
    if (this.location) {
      const pan = ctx.createStereoPanner()
      pan.pan.value = this.location.pan
      const gain = ctx.createGain()
      gain.gain.value = this.location.gain
      env.connect(pan).connect(gain).connect(this.effects!)
    } else env.connect(this.effects!)
    osc.start(at)
    osc.stop(at + duration + 0.01)
  }

  chirp() {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime
    this.tone(660, 0.09, 0.055, 'sine', t, 880)
    this.tone(988, 0.14, 0.045, 'sine', t + 0.085, 1175)
  }

  private location?: { pan: number; gain: number }
  play(event: Signal, listener?: Game['p'], yaw = 0, tickLength = 1) {
    // The layered score supplies its own transitions. Keep the shatter
    // and all gameplay sounds, including the original cues with music off.
    if (this.mirage && this.musicVolume && ['panic', 'overdrive', 'clear'].includes(event.type)) return
    const q = event.source
    if (q && listener) {
      const x = q.x - listener.x,
        z = q.z - listener.z
      const range = Math.hypot(x, z, q.y - listener.y)
      this.location = {
        pan: (Math.cos(yaw) * x - Math.sin(yaw) * z) / Math.max(3, range),
        gain: 1 / (1 + range / 20),
      }
    }
    try {
      this.effect(event, tickLength)
    } finally {
      this.location = undefined
    }
  }
  private effect({ type, value }: Signal, tickLength: number) {
    const pitch = (degree: number) => chime(this.track ?? this.level ?? 'tesla', degree, this.level)
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime
    // One accent per burst, even if a single Warp Pop clears a swarm.
    if (
      this.level &&
      (type === 'dome' ||
        type === 'defeat' ||
        (t - this.lastVoice > 0.086 &&
          (type === 'snatch' || type === 'smash' || type === 'packet' || type === 'warning')))
    ) {
      this.lastVoice = t
      castSound(this, this.level, type, t)
    }
    const variation = 1 + 0.035 * Math.sin(++this.variation * 2.4)
    if (type === 'land' || type === 'jump' || type === 'spring' || type === 'rail')
      this.tone(
        (type === 'land' ? 1050 : 650) * variation,
        0.095,
        0.075,
        'triangle',
        t,
        type === 'land' ? 470 : 1470,
      )
    if (type === 'loss' || type === 'glideMiss' || type === 'warning')
      this.tone(1380 * variation, 0.2, 0.08, 'triangle', t, 485)
    if (type === 'parry' || type === 'shared' || type === 'charged')
      this.tone(820, 0.24, 0.1, 'sine', t, 1750)
    if (type === 'wake' || type === 'regroup' || type === 'loss') {
      for (let j = 0; j < Math.min(4, value); j++)
        this.tone(
          type === 'loss' ? (720 + j * 75) * variation : pitch(7 + j),
          0.1,
          0.036,
          'triangle',
          t + 0.036 * j,
          type === 'loss' ? 315 : pitch(14 + j),
        )
    }
    if (type === 'panic' || type === 'overdrive' || type === 'defeat') {
      this.tone(210, 0.92, 0.19, 'sawtooth', t, 39)
      this.tone(990, 0.64, 0.085, 'triangle', t + 0.09, 85)
    }
    if (type === 'ring') {
      const note = pitch(9)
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
      for (const [i, hz] of [pitch(0), pitch(2), pitch(4), pitch(7)].entries()) {
        this.tone(hz, 0.28, 0.085, 'triangle', t + i * 0.038)
        this.tone(156 + i * 20, 0.084, 0.085, 'sawtooth', t + i * 0.038, 62)
      }
      this.tone(pitch(14), 0.36, 0.05, 'sine', t + 0.155)
    }
    if (type === 'popReady') {
      this.tone(490, 0.11, 0.065, 'sine', t, 1190)
      this.tone(1440, 0.14, 0.042, 'sine', t + 0.075, 1520)
    }
    if (type === 'warpPop') {
      // Punchy sub-thump + crisp harmonic snap as the 32 threads burst outward!
      this.tone(150, 0.16, 0.22, 'sine', t, 48)
      this.tone(392, 0.2, 0.14, 'triangle', t, 784)
      this.tone(587, 0.24, 0.11, 'sine', t + 0.03, 1175)
      this.tone(1568, 0.28, 0.06, 'sine', t + 0.06)
    }
    if (type === 'heatWarning') this.tone(440, 0.32, 0.11, 'triangle', t, 1320)
    if (type === 'overheat') {
      this.tone(520, 0.24, 0.14, 'sawtooth', t, 140)
      this.tone(190, 0.32, 0.12, 'triangle', t + 0.04, 72)
    }
    if (type === 'warpSplit') for (const end of [330, 988]) this.tone(494, 0.43, 0.12, 'triangle', t, end)
    if (type === 'splitMiss') this.tone(247, 0.27, 0.115, 'triangle', t, 98)
    if (type === 'chain') {
      const note = pitch([0, 2, 4, 5, 7][(value - 1) % 5] + Math.min(3, Math.floor((value - 1) / 5)) * 3)
      this.tone(note, 0.22, 0.075, 'sine', t + 0.025)
      if (value % 5 === 0)
        for (const [i, hz] of [pitch(9), pitch(11), pitch(14)].entries())
          this.tone(hz, 0.34, 0.066, 'sine', t + 0.09 + i * 0.062)
    }
    if (type === 'catch') this.tone(236, 0.36, 0.15, 'triangle', t, 1200)
    if (type === 'glide') {
      this.tone(75, 0.42, 0.18, 'triangle', t, 588)
      this.tone(147, 0.55, 0.12, 'sine', t + 0.04, 1175)
    }
    if (type === 'blaster') {
      this.tone(1480 * variation, 0.13, 0.095, 'triangle', t, 235)
      this.tone(320, 0.075, 0.075, 'sawtooth', t, 72)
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
    if (type === 'bonus') {
      for (const [i, hz] of [523, 784, 1047, 1568].entries())
        this.tone(hz, 0.26, 0.095, 'triangle', t + i * 0.049)
    }
    if (type === 'bump') this.tone(185, 0.16, 0.16, 'triangle', t, 55)
    if (type === 'breaker' || type === 'threadLock') {
      const pitch = [523, 659, 784, 988][Math.max(0,value - 1) % 4]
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
    if (type === 'dome') {
      this.tone(520, 0.22, 0.12, 'triangle', t, 65)
      this.tone(160, 0.72, 0.27, 'sine', t + 0.24, 39)
      this.tone(1700, 0.3, 0.09, 'sawtooth', t + 0.24, 190)
    }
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
    if (type === 'drum') {
      // The stick attack falls into the head's resonance. Higher snares
      // have a short metallic rattle over the body of the hit.
      this.tone(value * 3.2, 0.075, 0.22, 'triangle', t, value)
      this.tone(value * 1.16, 0.55, 0.32, 'sine', t + 0.015, value)
      if (value > 180)
        for (const ratio of [6.7, 9.4, 12.2])
          this.tone(value * ratio, 0.16, 0.035, 'sawtooth', t, value * ratio * 0.64)
    }
    if (type === 'note') {
      const hz = pitch([0, 2, 4, 1, 3, 5, 6, 7][value] ?? 0)
      this.tone(hz, 0.6, 0.16, 'sine', t)
      this.tone(hz * 2, 0.25, 0.07, 'triangle', t)
    }
    if (type === 'chord')
      for (const hz of [pitch(4), pitch(7), pitch(9)]) this.tone(hz, 0.68, 0.1, 'triangle', t + 0.12)
    if (type === 'refract') this.tone(1320, 0.37, 0.13, 'sine', t, 440)
    if (type === 'pickup') {
      this.tone(pitch(8), 0.13, 0.11, 'triangle', t, pitch(11))
      this.tone(pitch(15), 0.21, 0.075, 'sine', t + 0.056)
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
    if (type === 'launchRamp' || type === 'express') {
      this.tone(175, 0.45, 0.12, 'triangle', t, 875)
      if (value === 4)
        [784, 988, 1175, 1568].forEach((note, i) =>
          this.tone(note, 0.28, 0.09, 'triangle', t + 0.1 + i * 0.05),
        )
    }
    if (type === 'dodge') this.tone(330 * 2 ** (value / 6), 0.23, 0.13, 'sine', t, 1280)
    if (type === 'exit') this.tone(720, 0.62, 0.15, 'triangle', t, 130)
    if (type === 'slide') this.tone(88, 0.65, 0.14, 'triangle', t, 720)
    if (type === 'rail') this.tone(80, 0.35, 0.15, 'triangle', t, 380)
    if (type === 'wake' || type === 'regroup') {
      const note = pitch(6 + Math.floor(value / 4))
      this.tone(note * 0.75, 0.09, 0.1, 'triangle', t, note)
      this.tone(note, 0.36, 0.13, 'sine', t + 0.048)
      this.tone(note * 2, 0.2, 0.045, 'sine', t + 0.052)
    }
    if (type === 'fullWarp') {
      // A synchronized motor spin-up followed by a short idling rattle.
      this.tone(88, 0.31, 0.12, 'triangle', t, 352)
      for (let i = 0; i < 8; i++) {
        const start = t + 0.065 + i * 0.035
        this.tone(176 + 12 * i, 0.051, 0.058 - i * 0.004, 'sawtooth', start, 81)
      }
    }
    if (type === 'checkpoint') this.tone(410, 0.34, 0.15, 'sine', t, 610)
    if ((type === 'sizzle' || type === 'splash') && this.effects) {
      const hot = type === 'sizzle'
      this.air ??= airBuffer(this.ctx)
      const burst = new AudioBufferSourceNode(this.ctx, { buffer: this.air })
      const filter = this.ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(hot ? 680 : 3100, t)
      filter.frequency.exponentialRampToValueAtTime(hot ? 6100 : 350, t + 0.38)
      const env = this.ctx.createGain()
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(0.32, t + 0.038)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.81)
      burst.connect(filter).connect(env).connect(this.effects)
      burst.start(t, 0, 0.82)
      this.tone(hot ? 119 : 185, 0.31, 0.23, 'sine', t, 38)
      if (!hot)
        for (let i = 0; i < 5; i++)
          this.tone(240 + i * 64, 0.103, 0.057, 'sine', t + 0.19 + i * 0.079, 710 + i * 73)
    }
    if (type === 'respawn') this.tone(155, 0.24, 0.085, 'triangle', t, 975)
    if (type === 'fall') this.tone(685, 0.37, 0.11, 'triangle', t, 104)
    if (type === 'loss' || type === 'recover') this.tone(210, 0.32, 0.13, 'triangle', t, 55)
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
    if (type === 'captainHit') {
      this.tone(155, 0.22, 0.17, 'triangle', t, 45)
      this.tone(1250 - value * 200, 0.28, 0.1, 'sine', t + 0.03, 1750 - value * 200)
    }
    if (type === 'ambush') {
      // Two stern alarm calls as the barrier rises.
      for (const beat of [0, 0.26]) {
        this.tone(330, 0.2, 0.12, 'square', t + beat, 247)
        this.tone(82, 0.24, 0.16, 'triangle', t + beat, 60)
      }
    }
    if (type === 'sync' && value) {
      // A sharp fracture, then heavy plates tumbling away from the core.
      this.tone(162, 0.48, 0.3, 'sine', t, 32)
      this.tone(800, 0.095, 0.09, 'sawtooth', t, 68)
      for (const [i, hz] of [617, 213, 475, 162, 335, 124].entries())
        this.tone(hz, 0.13, 0.085 - i * 0.012, 'triangle', t + 0.028 * i ** 1.5, hz * 0.32)
    } else if (type === 'sync') {
      ;[392, 587, 784, 1175].forEach((hz, i) => this.tone(hz, 0.42, 0.11, 'triangle', t + i * 0.055))
      this.tone(70, 0.5, 0.18, 'sine', t, 210)
    }
    if (type === 'chase' && this.level === 'rubin') {
      // A throat trill as the sac inflates, then a heavy, wet landing.
      for (let i = 0; i < 11; i++) {
        const hz = 125 + 44 * Math.sin(i * 0.36)
        this.tone(hz, 0.14, 0.12, 'triangle', t + i * 0.055, hz * 0.64)
        this.tone(hz * 3.1, 0.086, 0.04, 'sawtooth', t + i * 0.055, hz * 1.9)
      }
      this.tone(118, 0.72, 0.25, 'sine', t + 0.58, 33)
    } else if (type === 'chase' && this.level === 'ampere') {
      // A split, falling raptor cry and a low thump as the plates give way.
      this.tone(1920, 0.57, 0.066, 'triangle', t, 785)
      this.tone(1990, 0.43, 0.045, 'sine', t + 0.022, 822)
      this.tone(1240, 0.52, 0.045, 'triangle', t + 0.23, 392)
      this.tone(138, 0.62, 0.24, 'sawtooth', t + 0.36, 34)
    } else if (type === 'chase' && this.level === 'maxwell') {
      // Twin saws spinning up, then the jaws slap shut.
      this.tone(88, 1.24, 0.073, 'sawtooth', t, 540)
      this.tone(91, 1.24, 0.053, 'sawtooth', t, 555)
      this.tone(246, 0.2, 0.18, 'triangle', t + 0.65, 36)
    } else if (type === 'chase' && this.level === 'turing') {
      for (let i = 0; i < 8; i++) this.tone(570, 0.12, 0.055, 'square', t + 0.092 * i, 73)
      this.tone(145, 1.1, 0.18, 'sine', t, 875)
    } else if (type === 'chase' && this.level === 'blackwell') {
      this.tone(340, 1.48, 0.13, 'triangle', t, 34)
      this.tone(81, 1.25, 0.25, 'sine', t + 0.15, 29)
    } else if (type === 'chase' && this.level === 'ada') {
      for (let i = 0; i < 3; i++)
        this.tone(1550 + i * 85, 0.84, 0.068, 'sawtooth', t + 0.16 * i, 119 + i * 20)
    } else if (type === 'chase') {
      this.tone(41, 1.5, 0.24, 'sawtooth', t, 82)
      this.tone(62, 1.3, 0.14, 'square', t + 0.1, 44)
      this.tone(520, 0.7, 0.1, 'sawtooth', t + 0.15, 130)
    }
    if (type === 'outrun') {
      ;[523, 659, 784, 1046, 1318].forEach((hz, i) => this.tone(hz, 0.5, 0.11, 'triangle', t + i * 0.06))
      this.tone(120, 0.7, 0.16, 'sawtooth', t, 30)
      if (this.level === 'ampere') {
        this.tone(770, 0.53, 0.055, 'triangle', t + 0.15 * tickLength, 1680)
        return
      }
      if (this.level === 'rubin') {
        this.tone(205, 0.7, 0.14, 'triangle', t + 0.23 * tickLength, 43)
        this.tone(399, 0.56, 0.086, 'sawtooth', t + 0.29 * tickLength, 74)
        return
      }
      if (this.level !== 'tesla') {
        const end = t + 0.22 * tickLength
        if (this.level === 'blackwell') this.tone(990, 0.7, 0.095, 'sine', end, 28)
        else if (this.level === 'ada') this.tone(250, 0.91, 0.085, 'triangle', end, 2400)
        else this.tone(this.level === 'turing' ? 740 : 285, 0.57, 0.093, 'sawtooth', end, 37)
        return
      }
      // The intake hits the runway a beat after 07 clears it.
      const impact = t + 0.34 * tickLength
      this.tone(152, 0.31, 0.24, 'sine', impact, 31)
      this.tone(680, 0.09, 0.045, 'sawtooth', impact, 55)
    }
    if (type === 'panic' || type === 'overdrive') {
      const low = type === 'panic' ? 55 : 73
      this.tone(low, 1.1, 0.24, 'sawtooth', t, low * 2)
      for (const beat of [0, 0.18, 0.36]) this.tone(low * 8, 0.14, 0.11, 'square', t + beat, low * 6)
      this.tone(1760, 0.6, 0.06, 'sawtooth', t + 0.5, 220)
    }
    if (type === 'mineDrop') {
      this.tone(370, 0.29, 0.12, 'square', t, 98)
      this.tone(860, 0.14, 0.08, 'sine', t + 0.51, 1240)
    }
    if (type === 'mineBurst') {
      this.tone(120, 0.44, 0.25, 'sine', t, 29)
      this.tone(465, 0.19, 0.09, 'sawtooth', t, 44)
    }
    if (type === 'sonar') {
      for (let i = 0; i < 3; i++) this.tone(860, 0.27, 0.12 / (1 + i), 'sine', t + i * 0.13, 647)
    }
    if (type === 'sonicBoom') this.tone(301, 0.39, 0.19, 'triangle', t, 48)
    if (type === 'vortex') this.tone(82, 0.84, 0.14, 'triangle', t, 439)
    if (type === 'collapse') this.tone(198, 0.48, 0.21, 'sine', t, 29)
    if (type === 'refract') {
      this.tone(447, 0.38, 0.064, 'sawtooth', t, 1740)
      this.tone(462, 0.38, 0.067, 'triangle', t, 1820)
    }
    if (type === 'laserStrike') this.tone(1620, 0.28, 0.092, 'triangle', t, 125)
    if (type === 'wallBolt') {
      this.tone(245, 0.23, 0.065, 'sawtooth', t, 1220)
      this.tone(810, 0.39, 0.07, 'triangle', t + 0.08, 190)
    }
    if (type === 'wallShock') {
      this.tone(165, 0.24, 0.17, 'sine', t, 42)
      this.tone(1180, 0.12, 0.05, 'square', t, 98)
    }
    if (type === 'spit') {
      this.tone(106, 0.24, 0.18, 'triangle', t, 508)
      this.tone(352, 0.26, 0.098, 'sine', t + 0.06, 1060)
    }
    if (type === 'splat') {
      this.tone(226, 0.32, 0.24, 'sine', t, 48)
      for (let i = 0; i < 6; i++) {
        const hz = 276 + ((i * 371) % 639)
        this.tone(hz, 0.095, 0.077, 'sine', t + i * 0.041, hz * 1.65)
      }
    }
    if (type === 'firefall') {
      this.tone(1620, 0.61, 0.038, 'triangle', t, 305)
      this.tone(1450, 0.56, 0.025, 'sine', t + 0.03, 224)
    }
    if (type === 'firestrike') {
      this.tone(180, 0.37, 0.18, 'sine', t, 34)
      this.tone(341, 0.22, 0.079, 'sawtooth', t, 42)
    }
    if (type === 'smash' || type === 'shield') this.tone(80, 0.29, 0.26, 'triangle', t, 720)
    if (type === 'hit' || type === 'crash' || type === 'snatch' || type === 'shatter') {
      const glass = type === 'shatter'
      const buffer = this.impacts.get(glass ? 'shatter' : 'hit')
      if (buffer && this.effects) {
        const source = new AudioBufferSourceNode(this.ctx, {
          buffer,
          playbackRate: variation * (type === 'crash' ? 0.91 : type === 'snatch' ? 1.24 : 1),
        })
        const gain = this.ctx.createGain()
        gain.gain.value = glass ? 0.83 : type === 'snatch' ? 0.38 : 0.62
        source.connect(gain).connect(this.effects)
        source.start(t)
      } else {
        // Never delay an impact to wait for a download or decode.
        this.tone(152, 0.17, 0.22, 'sine', t, 48)
        this.tone(1870 * variation, 0.07, 0.085, 'triangle', t, 530)
        if (glass)
          for (const [i, hz] of [3320, 4780, 2590, 3840].entries())
            this.tone(hz, 0.16, 0.04, 'sine', t + 0.018 * i * i)
      }
    }
    if (type === 'bridge' || type === 'beam' || type === 'runners') {
      const pitch = type === 'bridge' ? 320 : type === 'beam' ? 210 : 490
      this.tone(pitch, 0.29, 0.12, 'triangle', t, pitch * 3)
    }
    if (type === 'buildBridge')
      for (let j = 0; j < 8; j++) this.tone(195 + j * 48, 0.115, 0.052, 'sine', t + j * 0.058, 860 + j * 90)
    if (type === 'beamCharge') this.tone(95, 0.71, 0.13, 'triangle', t, 1240)
    if (type === 'beamFire') {
      this.tone(1100, 0.35, 0.094, 'sawtooth', t, 76)
      this.tone(226, 0.49, 0.21, 'sine', t, 34)
    }
    if (type === 'mega') {
      const f = 120
      for (let j = 0; j < 3; j++)
        this.tone(f * (1 + j), 0.4, 0.15, 'triangle', t + 0.076 * j, f * (1 + j) * 2)
    }
    if (['cache', 'catapult', 'pulse'].includes(type)) this.tone(80, 0.6, 0.16, 'sawtooth', t, 680)
    if (type === 'dock')
      [196, 294, 392].forEach((hz, i) => this.tone(hz, 0.45, 0.18, 'triangle', t + 0.055 * i, hz * 2))
    if (['heat', 'busy'].includes(type)) this.tone(175, 0.35, 0.15, 'triangle', t, 62)
    if (type === 'kernel') this.tone(60, 0.34, 0.1, 'sine', t, 255)
    if (type === 'grid') {
      this.tone(40, 1.1, 0.14, 'sawtooth', t, 160)
      ;[523, 659, 784, 1046].forEach((hz, i) => this.tone(hz, 0.6, 0.12, 'sine', t + 0.3 + i * 0.085))
    }
    if (type === 'finish')
      [330, 440, 554, 660].forEach((hz, i) => this.tone(hz, 1.45 + 0.22 * i, 0.14, 'triangle', t + i * 0.17))
  }
}
