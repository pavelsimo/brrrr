// Pixel-art backdrop behind the finish gate.
export function sunrise() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 88
  const c = canvas.getContext('2d')!
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const sky = c.createLinearGradient(0, 0, 0, 88)
  for (const [i, color] of [
    '#1a2054',
    '#643b81',
    '#ed6381',
    '#ffa261',
    '#ffc068',
    '#e46562',
    '#753c77',
    '#202552',
  ].entries())
    sky.addColorStop(i / 7, color)
  c.fillStyle = sky
  c.fillRect(0, 0, 256, 88)
  for (let i = 0; i < 72; i++) {
    c.fillStyle = i % 3 ? '#ffcfa5' : '#fff4cd'
    c.fillRect(Math.floor(random() * 256), Math.floor(random() * 27), 1, 1)
  }
  for (let y = -22; y <= 22; y++) {
    const r = Math.round(Math.sqrt(22 * 22 - y * y))
    c.fillStyle = y < 4 ? '#fff5b0' : '#ffce70'
    if (y < 5 || y % 4 !== 0) c.fillRect(128 - r, 39 + y, 2 * r, 1)
  }
  for (let i = 0; i < 270; i++) {
    const x = Math.floor(random() * 256),
      y = 55 + Math.floor(random() * 33)
    c.fillStyle = Math.abs(x - 128) < (90 - y) * 0.55 + random() * 9 ? '#ffcd79' : '#321d625e'
    c.fillRect(x, y, Math.ceil(random() * 14), 1)
  }
  const ridge = (points: number[][], color: string) => {
    c.fillStyle = color
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1],
        [x1, y1] = points[i]
      for (let x = x0; x < x1; x++) {
        const y = Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) + random() * 2)
        c.fillRect(x, y, 1, Math.max(1, 55 - y))
      }
    }
  }
  ridge(
    [
      [0, 17],
      [26, 33],
      [51, 23],
      [75, 41],
      [89, 34],
      [125, 55],
      [146, 55],
      [180, 29],
      [192, 38],
      [221, 20],
      [256, 33],
    ],
    '#834272',
  )
  ridge(
    [
      [0, 28],
      [20, 38],
      [38, 31],
      [79, 52],
      [121, 55],
      [154, 55],
      [191, 47],
      [212, 33],
      [222, 39],
      [256, 25],
    ],
    '#402d60',
  )
  for (const side of [0, 1]) {
    for (let i = 0; i < 55; i++) {
      const x = Math.floor(random() * 78),
        y = 12 + Math.floor(x * 0.58 + random() * 18)
      const left = side ? 252 - x : x
      c.fillStyle = '#101935'
      c.fillRect(left, y, 5, 64 - Math.floor(x / 8) - y)
      if (i % 3 === 0) c.fillRect(left + 2, y - 6, 1, 6)
      c.fillStyle = i % 2 ? '#ff9866' : '#75d9e8'
      for (let j = y + 2; j < 55; j += 4) if (random() > 0.55) c.fillRect(left + 1, j, 2, 1)
    }
  }
  return canvas
}
