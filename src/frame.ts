import * as T from 'three'
import { levels, type Level } from './levels.ts'
import type { Game } from './sim.ts'

// Use the colour of the machine at the end of the run. The two industrial
// courses deliberately use a contrasting colour for the playable edge.
export function finishLight(game: Game) {
  switch (game.level) {
    case 'tesla':
      return 0x4effd8
    case 'ampere':
      return 0xff7419
    case 'maxwell':
      return 0x33caff
    case 'ada':
      return 0xff234f
    default:
      return game.course.color
  }
}

// The 32 socket lamps stay amber for 07. The small etched nameplate and
// the two fan bezels carry the colour of the district behind the sockets.
const plates = new Map<Level, T.CanvasTexture>()
export function nameplate(game: Game) {
  const level = game.level
  const cached = plates.get(level)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 256
  const c = canvas.getContext('2d')!
  const tint = '#' + new T.Color(finishLight(game)).getHexString()
  c.fillStyle = '#050b19'
  c.fillRect(0, 0, 768, 256)
  const light = c.createLinearGradient(0, 0, 0, 256)
  light.addColorStop(0, tint + '40')
  light.addColorStop(0.56, tint + '06')
  light.addColorStop(1, tint + '33')
  c.fillStyle = light
  c.fillRect(0, 0, 768, 256)
  c.strokeStyle = tint
  c.lineWidth = 5
  c.beginPath()
  c.moveTo(52, 11)
  c.lineTo(756, 11)
  c.lineTo(756, 204)
  c.lineTo(716, 245)
  c.lineTo(12, 245)
  c.lineTo(12, 52)
  c.closePath()
  c.stroke()
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = 384 + s * 342,
        y = 81 + 22 * i
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x - 25 * s, y)
      c.lineTo(x - 44 * s, y + (i - 2) * 9)
      c.lineTo(x - 57 * s, y + (i - 2) * 9)
      c.stroke()
      c.fillStyle = tint
      c.fillRect(x - 57 * s - 4, y + (i - 2) * 9 - 4, 9, 9)
    }
  }
  c.textAlign = 'center'
  c.fillStyle = tint
  c.font = 'italic 900 48px "Barlow Condensed",sans-serif'
  c.fillText('GPU   /   ' + String(levels.indexOf(level) + 1).padStart(2, '0'), 384, 71)
  c.font = 'italic 900 132px "Barlow Condensed",sans-serif'
  c.shadowBlur = 26
  c.shadowColor = tint
  c.fillStyle = '#edfaff'
  c.fillText(game.course.name.toUpperCase(), 384, 199, 521)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  plates.set(level, map)
  return map
}
