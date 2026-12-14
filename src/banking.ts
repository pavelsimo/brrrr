import { path, railAt, type Rail } from './course.ts'

// Mark the two outer bends on a switchback. Short connectors have room
// for just one cue. Hopper's hand-shaped pipe has a third turn.
export function banks(link?: Rail) {
  const samples = link?.path ?? path
  const length = samples.at(-1)!.s
  if (!link)
    return [
      { at: 9, side: -1 },
      { at: 16.5, side: 1 },
      { at: 26.5, side: -1 },
    ]
  const side = Math.sign(railAt(length * 0.25, samples).x - samples[0].x) || 1
  if (length / link.speed < 2) return [{ at: length * 0.45, side }]
  return [
    { at: length * 0.27, side },
    { at: length * 0.72, side: -side },
  ]
}
