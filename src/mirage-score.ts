import type { Game } from './sim.ts'
import { wave } from './mirage.ts'
import { volleyParryTicks } from './counterplay.ts'

export const beat = 60 / 144
const section = 32 * beat
const band = ['drums', 'bass', 'guitar', 'other', 'reflections'] as const
export const clips = [...band, 'arrival', 'charge', 'answer', 'fracture', 'eclipse', 'release'] as const
type Clip = (typeof clips)[number]
export type Buffers = Record<Clip, AudioBuffer>
type Act = 1 | 2 | 3

// Keep the ring of the preceding note when a phrase changes. Only the score
// waits for the beat. Attacks, impacts and the player's controls stay immediate.
export function nextBeat(origin: number, time: number) {
  return origin + Math.ceil(Math.max(0, (time - origin) / beat - 1e-6)) * beat
}
export function warning(game: Game) {
  const b = game.boss
  if (!b.active || b.resting || b.switching || b.defeated || b.charging) return
  if (b.sealed) {
    if (wave(b, b.crossed).age === -48) return { pan: 0, speed: 1 + 0.05 * b.crossed }
    return
  }
  const shot = b.volley.find((s) => s.land - b.phase === volleyParryTicks)
  if (shot) return { pan: Math.max(-0.8, Math.min(0.8, (shot.fromX || shot.x) / 9)), speed: 1 }
}
// Use the game's normal codec fallback and cancellation signal for every
// part. A partial set cannot play in sync and must never start on its own.
export async function samples(load: (file: string) => Promise<AudioBuffer>): Promise<Buffers> {
  const entries = await Promise.all(clips.map(async (id) => [id, await load('mirage/' + id)] as const))
  return Object.fromEntries(entries) as Buffers
}

type Part = { source: AudioBufferSourceNode; gain: GainNode }
function bus(ctx: BaseAudioContext, to: AudioNode, value = 1) {
  const g = ctx.createGain()
  g.gain.value = value
  g.connect(to)
  return g
}
const gains = {
  1: [1.19, 1.19, 0.67, 0.67, 0],
  2: [0.6, 1.1, 0.07, 0.63, 1.04],
  3: [1.28, 1.18, 1.12, 1, 0.28],
}

export class MirageScore {
  private ctx: BaseAudioContext
  private buffers: Buffers
  private output: GainNode
  private onRelease: () => void
  private bed: GainNode
  private accent: GainNode
  private band: Part[] = []
  private playing = new Set<AudioBufferSourceNode>()
  private firstBeat = 0
  private phase = 0
  private bridge = false
  private entered = false
  private lastHit = -Infinity
  private ending = false
  private actStart = 0
  private accentLevel = 1
  constructor(ctx: BaseAudioContext, to: AudioNode, assets: Buffers, volume: number, onRelease: () => void) {
    this.onRelease = onRelease
    this.ctx = ctx
    this.buffers = assets
    this.output = bus(ctx, to, volume)
    this.bed = bus(ctx, this.output)
    this.accent = bus(ctx, this.bed)
  }
  volume(value: number) {
    this.output.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02)
  }
  private voice(id: Clip, to: AudioNode, level: number, at: number, pan = 0, speed = 1, act?: Act): Part {
    const c = this.ctx
    const source = c.createBufferSource()
    source.buffer = this.buffers[id]
    const gain = bus(c, to, level)
    if (pan) {
      const stereo = c.createStereoPanner()
      stereo.pan.value = pan
      source.connect(stereo).connect(gain)
    } else source.connect(gain)
    source.playbackRate.value = speed
    if (act) {
      source.loop = true
      source.loopStart = id === 'reflections' ? 0 : (act - 1) * section
      source.loopEnd = id === 'reflections' ? 16 * beat : act * section
    }
    this.playing.add(source)
    source.onended = () => {
      this.playing.delete(source)
      gain.disconnect()
      if (id === 'release' && this.ending) this.onRelease()
    }
    source.start(at, source.loopStart)
    return { source, gain }
  }
  private cue(id: Clip, level: number, at: number, pan = 0, speed = 1) {
    this.voice(id, this.output, level, at, pan, speed)
  }
  private fade(part: Part, at: number, release = 0.02) {
    part.gain.gain.setTargetAtTime(0, at, release)
    part.source.stop(at + release * 6)
  }
  private change(act: Act, now: number) {
    if (!this.phase) this.firstBeat = now
    this.phase = act
    this.actStart = nextBeat(this.firstBeat, now)
    this.bridge = false
    const at = this.actStart
    for (const part of this.band) this.fade(part, at)
    const volume = act === 1 ? 0.59 : act === 2 ? 0.62 : 0.61
    this.band = band.map((id, i) => this.voice(id, this.accent, volume * gains[act][i], at, 0, 1, act))
    this.bed.gain.setTargetAtTime(1, at, 0.009)
    this.accent.gain.setTargetAtTime(1, at, 0.009)
    this.accentLevel = 1
  }
  update(game: Game, now = this.ctx.currentTime) {
    const b = game.boss
    if (!b.active || this.ending) return
    if (!this.entered) {
      this.entered = true
      this.cue('arrival', 0.61, now)
    }
    if (b.charging) return
    if (this.phase !== b.act) this.change(b.act, now)
    const hit = game.events.some((e) => e.type === 'strike')
    if (hit) this.lastHit = now
    const impact = now - this.lastHit < 0.15
    const transition = b.switching && b.contactAge >= 0
    const finish = b.defeated && b.contactAge >= 0
    if (finish) {
      this.ending = true
      this.bed.gain.setTargetAtTime(0, now, 0.016)
      for (const p of this.band) this.fade(p, now)
      // The shatter already has a rising charge and a second blast. Leave them space.
      this.cue('release', 0.72, now + 0.74)
      return
    }
    if (transition && !this.bridge) {
      this.bridge = true
      this.bed.gain.setTargetAtTime(b.act === 1 ? 0.22 : 0.001, now, b.act === 1 ? 0.08 : 0.047)
      this.cue(b.act === 1 ? 'fracture' : 'eclipse', 0.65, now)
    }
    if (this.bridge) return
    const cast = warning(game)
    if (cast) this.cue('charge', 0.52, now, cast.pan, cast.speed)
    if (hit || b.lastParry === b.age) this.cue('answer', hit ? 0.65 : 0.41, now, 0, b.act === 3 ? 1.5 : 1)
    if (now < this.actStart) return
    // Keep the groove running beneath exposed attack cues. Pull the guitar
    // back during the shield and let the mirrored response move across the room.
    const target = impact ? 0.38 : b.resting ? 0.84 : b.sealed ? 0.9 : 1
    if (target !== this.accentLevel) {
      this.accentLevel = target
      this.accent.gain.setTargetAtTime(target, now, impact ? 0.012 : 0.085)
      this.band[2].gain.gain.setTargetAtTime(gains[b.act][2] * 0.6 * (b.resting ? 0.24 : 1), now, 0.058)
      this.band[4].gain.gain.setTargetAtTime(gains[b.act][4] * 0.62 * (b.sealed ? 1.75 : 1), now, 0.066)
    }
  }
  stop(fade = 0.025) {
    this.ending = false
    const now = this.ctx.currentTime
    this.output.gain.setTargetAtTime(0, now, fade)
    for (const source of this.playing) source.stop(now + 6 * fade)
    this.playing.clear()
  }
}
