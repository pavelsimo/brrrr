import type { Level } from './levels.ts'
import type { Audio } from './audio.ts'

// Two or three short, inharmonic transients, mixed *under* the existing
// warning / hit confirmations. No continuous sources or sample downloads.
type Grain = [wave: OscillatorType, onset: number, from: number, to: number, duration: number, gain: number]
const calls: Record<Level, Grain[]> = {
  // A spring releases, then the contact bounces against its stop.
  tesla: [
    ['triangle', 0, 287, 1450, 0.097, 0.077],
    ['square', 0.056, 1678, 316, 0.077, 0.034],
    ['sine', 0.102, 732, 258, 0.12, 0.064],
  ],
  hopper: [
    ['triangle', 0, 348, 74, 0.089, 0.092],
    ['triangle', 0.07, 251, 63, 0.077, 0.083],
    ['sine', 0.083, 770, 683, 0.218, 0.048],
  ],
  volta: [
    ['sine', 0, 389, 183, 0.12, 0.09],
    ['triangle', 0.083, 188, 659, 0.122, 0.077],
    ['sine', 0.14, 962, 465, 0.062, 0.047],
  ],
  ampere: [
    ['triangle', 0, 162, 32, 0.245, 0.12],
    ['sawtooth', 0.012, 720, 94, 0.12, 0.049],
    ['sine', 0.036, 353, 320, 0.31, 0.053],
  ],
  kepler: [
    ['sine', 0, 2152, 1280, 0.184, 0.062],
    ['sine', 0.026, 1590, 1472, 0.227, 0.046],
    ['triangle', 0.053, 882, 783, 0.251, 0.056],
  ],
  rubin: [
    ['square', 0, 1255, 1210, 0.047, 0.044],
    ['triangle', 0.05, 1924, 456, 0.104, 0.074],
  ],
  fermi: [
    ['sawtooth', 0, 314, 178, 0.157, 0.046],
    ['triangle', 0.019, 628, 359, 0.185, 0.075],
    ['sine', 0.036, 927, 535, 0.159, 0.05],
  ],
  maxwell: [
    ['sine', 0, 89, 338, 0.169, 0.103],
    ['sine', 0.075, 173, 528, 0.105, 0.08],
    ['triangle', 0.103, 394, 73, 0.14, 0.06],
  ],
  pascal: [
    ['triangle', 0, 419, 52, 0.096, 0.092],
    ['triangle', 0.058, 268, 57, 0.091, 0.092],
    ['triangle', 0.105, 171, 39, 0.154, 0.09],
  ],
  turing: [
    ['triangle', 0, 348, 1005, 0.152, 0.064],
    ['triangle', 0.037, 1005, 348, 0.152, 0.064],
  ],
  blackwell: [
    ['sine', 0, 185, 31, 0.362, 0.125],
    ['triangle', 0.019, 372, 45, 0.24, 0.055],
  ],
  ada: [
    ['sine', 0, 1325, 1267, 0.313, 0.061],
    ['sine', 0.026, 1348, 1254, 0.32, 0.052],
    ['sine', 0.064, 2320, 1047, 0.21, 0.048],
  ],
}

export function castSound(audio: Pick<Audio, 'tone'>, level: Level, cue: string, t: number) {
  const boss = cue === 'dome' || cue === 'defeat'
  const broken = cue === 'defeat' || cue === 'smash'
  const rate = boss ? 0.48 : cue === 'packet' ? 1.31 : cue === 'snatch' ? 0.82 : 1
  const length = boss ? 2.45 : cue === 'warning' ? 1.21 : 0.86
  for (const [wave, delay, from, to, duration, volume] of calls[level]) {
    const gain = volume * (boss ? 1.06 : broken ? 0.63 : 0.71)
    const onset = t + length * delay
    audio.tone(
      from * rate,
      duration * length,
      gain,
      wave,
      onset,
      (broken ? Math.min(from, to) * 0.56 : to) * rate,
    )
  }
}
