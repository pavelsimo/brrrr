import { crew, flight, takeoff } from './trajectory.ts'

const impact = takeoff + flight

// Each cue sweeps either a resonant band of air or the pad's motor.
type Cue = [
  at: number,
  kind: 'air' | 'motor',
  from: number,
  to: number,
  attack: number,
  length: number,
  gain: number,
]
const cues: Cue[] = [
  [0, 'air', 260, 1830, 0.68, 0.92, 0.37],
  [0.11, 'motor', 66, 234, 0.59, 0.77, 0.086],
  [takeoff - 0.02, 'air', 1820, 125, 0.046, 0.93, 0.77],
  [takeoff, 'motor', 158, 37, 0.007, 0.42, 0.32],
  [takeoff + 0.06, 'motor', 291, 1240, 0.024, 0.36, 0.053],
  [takeoff + 0.39, 'air', 510, 2790, 0.37, 0.79, 0.18],
  [impact - 0.71, 'air', 2340, 245, 0.65, 0.92, 0.5],
  [impact, 'air', 1490, 137, 0.005, 0.43, 0.73],
  [impact, 'motor', 180, 39, 0.003, 0.39, 0.37],
]
for (const { wait, x } of crew.slice(1)) {
  cues.push([impact + wait, 'motor', 520 + x * 83, 86, 0.006, 0.136, 0.11])
  cues.push([impact + wait, 'air', 3900, 620, 0.003, 0.118, 0.24])
}

function play(
  ctx: BaseAudioContext,
  noise: AudioBuffer,
  bus: AudioNode,
  at: number,
  [, kind, from, to, attack, length, volume]: Cue,
) {
  const gain = ctx.createGain()
  const src = kind === 'air' ? new AudioBufferSourceNode(ctx, { buffer: noise }) : ctx.createOscillator()
  const tone = src instanceof OscillatorNode ? src : new BiquadFilterNode(ctx, { type: 'bandpass', Q: 1.2 })
  if (tone !== src) src.connect(tone)
  tone.frequency.setValueAtTime(from, at)
  tone.frequency.exponentialRampToValueAtTime(to, at + length)
  tone.connect(gain).connect(bus)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(volume, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  src.start(at)
  src.stop(at + length)
}

export function launchSounds(ctx: BaseAudioContext, target: AudioNode, noise: AudioBuffer) {
  const bus = ctx.createGain()
  bus.connect(target)
  const pending = new Set(cues)
  return {
    // Limit scheduling to one frame ahead to follow the game clock on slow devices.
    advance(elapsed: number, now = ctx.currentTime, lookahead = 0.035) {
      for (const cue of pending) {
        const delay = cue[0] - elapsed
        if (delay > lookahead) continue
        play(ctx, noise, bus, now + Math.max(0, delay), cue)
        pending.delete(cue)
      }
    },
    stop() {
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.009)
    },
  }
}
