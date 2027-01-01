import * as T from 'three'
import { add, box, black, steel, metal, bright, drum, hoop, halo, shade, tau, batch } from './geometry.ts'
// Bake all fixed components of a rigid part in its own coordinate system.
function rigid(g: T.Group) {
  const parts: T.Mesh[] = []
  g.traverse((o) => {
    if (o instanceof T.Mesh && o.parent !== g) parts.push(o)
  })
  for (const mesh of parts) g.attach(mesh)
  for (const node of [...g.children]) if (node instanceof T.Group) g.remove(node)
  batch(g)
}
const group = (p: T.Object3D, ...v: number[]) => add(p, new T.Group(), ...v)
const cyan = bright(0x55ffee, 1.35),
  porcelain = metal(0xfff8ea, 0.18, 0.27),
  silver = metal(0x98b7cf, 0.63),
  amber = metal(0xff6606, 0.26, 0.23),
  gold = metal(0xffb12e, 0.5),
  led = bright(0xff5132, 1.3),
  ink = metal(0x101634, 0.44, 0.28),
  pcb = metal(0x006050, 0.26, 0.28),
  both = [-1, 1]
function shadow(p: T.Object3D, w: number, d: number, x = 0, z = 0) {
  const s = add(
    p,
    new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: shade,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        color: 0x010315,
      }),
    ),
    x,
    0.014,
    z,
  )
  s.rotation.x = -Math.PI / 2
  return s
}
const bar = (p: T.Group, m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number) =>
  box(p, m, w, h, d, x, y, z, 0.035)
function pins(g: T.Group, n: number, y: number, z: number) {
  for (let j = 0; j < n; j++) bar(g, gold, 0.088, 0.045, 0.18, (j - (n - 1) / 2) * 0.155, y, z)
}
export function thread(p: T.Object3D) {
  const g = group(p),
    shell = group(g)
  box(shell, porcelain, 1.36, 1.12, 1.02, 0, 0, 0, 0.255)
  box(shell, steel, 1.26, 1.02, 0.37, 0, 0, 0.38, 0.175)
  box(shell, metal(0x050c25, 0.29, 0.19), 1.2, 0.95, 0.32, 0, 0, 0.45, 0.148)
  for (const s of both) {
    for (const [r, m, x] of [
      [0.33, amber, 0.655],
      [0.25, steel, 0.727],
      [0.15, cyan, 0.744],
    ] as const) {
      const cap = drum(shell, m, r, 0.12, 0, 32)
      cap.position.x = x * s
      cap.rotation.z = Math.PI / 2
    }
    bar(shell, amber, 0.083, 0.045, 0.58, s * 0.315, 0.552, 0)
  }
  bar(shell, steel, 0.056, 0.23, 0.06, 0, 0.64, -0.1)
  add(shell, new T.Mesh(new T.SphereGeometry(0.09), cyan), 0, 0.76, -0.1)
  batch(shell)
  const eyes = group(g, 0, 0, 0.614)
  for (const s of both) {
    box(eyes, cyan, 0.193, 0.446, 0.09, 0.246 * s, 0, 0, 0.044)
    halo(eyes, 0x04fff9, 0.79, 0.53, 0.246 * s, 0, 0.07)
  }
  return { g, eyes }
}
export function courseLock(p: T.Group, kind: 'snap' | 'memory') {
  const base = group(p),
    staticParts = group(base),
    actions: ((open: number) => void)[] = [],
    leds: T.Mesh[] = []
  const g = staticParts
  shadow(p, 5.6, 4.9)
  const accent = bright(0xc0a1ff, 1.2)
  hoop(g, metal(0x364966), 2.02, 0.046, 0.026)
  const pulse = hoop(base, cyan, 2.02, 0.021, 0.068)
  for (let j = 0; j < 20; j++) {
    const t = group(g)
    t.rotation.y = (tau * j) / 20
    bar(t, j % 5 === 0 ? cyan : silver, 0.048, 0.025, j % 5 === 0 ? 0.23 : 0.09, 0, 0.044, 2.19)
  }
  if (kind === 'snap') {
    box(g, black, 3.16, 0.33, 2.96, 0, 0.2, 0, 0.14)
    box(g, silver, 3.1, 0.16, 2.91, 0, 0.37, 0, 0.077)
    box(g, pcb, 3.01, 0.165, 2.81, 0, 0.486, 0, 0.079)
    box(g, steel, 1.61, 0.12, 1.49, 0, 0.558, 0, 0.06)
    box(g, black, 1.49, 0.16, 1.38, 0, 0.58, 0, 0.08)
    for (const s of both) {
      pins(g, 16, 0.575, s * 1.25)
      for (let j = -1; j < 2; j++) box(g, ink, 0.45, 0.124, 0.485, 1.113 * s, 0.61, j * 0.624, 0.052)
      const latch = group(base, 1.606 * s, 0.416, 0)
      const axle = drum(latch, steel, 0.215, 0.74, 0)
      axle.rotation.x = Math.PI / 2
      box(latch, amber, 0.32, 0.502, 0.59, 0, 0.213, 0, 0.099)
      box(latch, amber, 1.012, 0.21, 0.619, -0.378 * s, 0.42, 0, 0.096)
      bar(latch, silver, 0.157, 0.21, 0.64, -0.86 * s, 0.418, 0)
      box(latch, ink, 0.448, 0.05, 0.22, -0.35 * s, 0.527, 0, 0.024)
      const light = bar(latch, led, 0.32, 0.043, 0.089, -0.35 * s, 0.554, 0)
      leds.push(light)
      actions.push((o) => (latch.rotation.z = -s * o * 1.92))
      for (let j = -1; j < 2; j++) bar(g, gold, 0.032, 0.018, 0.341, j * 0.15, 0.575, 0.929 * s)
    }
    const key = group(base)
    actions.push((o) => (key.position.y = -o * 0.159))
    bar(key, amber, 1.32, 0.219, 0.46, 0, 0.677, 1.078)
    for (const s of both)
      bar(key, porcelain, 0.44, 0.031, 0.088, s * 0.183, 0.797, 1.07).rotation.y = -0.44 * s
  } else {
    box(g, black, 3.33, 0.285, 1.88, 0, 0.223, 0, 0.126)
    box(g, silver, 3.224, 0.146, 1.782, 0, 0.389, 0, 0.07)
    box(g, ink, 2.89, 0.32, 1.18, 0, 0.497, -0.135, 0.083)
    const card = group(base, 0, 0, -0.17)
    box(card, metal(0x3e2598, 0.27), 2.61, 1.771, 0.239, 0, 1.358, 0, 0.095)
    for (const s of both) {
      for (let n = 0; n < 3; n++) bar(card, black, 0.353, 0.321, 0.171, s * 1.012, 0.947 + n * 0.413, 0.168)
      for (let n = 0; n < 4; n++) bar(card, gold, 0.074, 0.194, 0.051, s * (0.727 + n * 0.137), 2.083, 0.123)
      const bank = group(base, s * 1.42, 0.372, 0.03)
      box(bank, porcelain, 0.357, 1.54, 0.718, 0, 0.701, 0, 0.105)
      box(bank, amber, 0.41, 0.59, 0.78, 0, 1.288, 0, 0.115)
      leds.push(bar(bank, led, 0.238, 0.076, 0.068, 0, 1.332, 0.399))
      actions.push((o) => (bank.rotation.z = -s * o * 1.16))
    }
    box(card, black, 1.546, 1.319, 0.246, 0, 1.478, 0.106, 0.121)
    bar(card, accent, 1.236, 0.079, 0.081, 0, 2.171, 0.13)
    pins(g, 15, 0.47, 0.697)
    const eject = group(base, 0, 0.31, 1.205)
    box(eject, amber, 2.496, 0.273, 0.761, 0, 0, 0, 0.1)
    for (let n = -1; n <= 1; n++)
      for (const s of both)
        bar(eject, porcelain, 0.088, 0.029, 0.297, n * 0.524, 0.143, s * 0.102).rotation.y = 0.68 * s
    batch(card)
    batch(eject)
    actions.push((o) => {
      card.position.y = -o * 1.552
      eject.position.y = 0.31 - o * 0.164
    })
  }
  rigid(staticParts)
  return (o: number, t: number) => {
    pulse.scale.setScalar(1 + 0.016 * Math.sin(t * 5))
    pulse.visible = o < 0.98
    for (const fn of actions) fn(o)
    for (const lamp of leds) lamp.material = o > 0.22 ? cyan : led
  }
}

// A tilted axle keeps the captive facing the gameplay camera even on low pads.
// The shared shell and rotor have independent transforms and no per-frame builds.
export function turboFan(parent: T.Group) {
  const root = group(parent),
    g = group(root)
  const signal = bright(0x54ffda, 1.52)
  const bladePaint = metal(0x008997, 0.45)
  drum(g, black, 1.788, 0.254, 0.178)
  drum(g, silver, 1.726, 0.119, 0.342)
  drum(g, ink, 1.65, 0.21, 0.421)
  hoop(g, signal, 1.598, 0.026, 0.55)
  const fan = group(root, 0, 0.592)
  for (let j = 0; j < 10; j++) {
    const a = group(fan)
    a.rotation.y = (j * tau) / 10
    const blade = group(a, 0, 0, 1.176)
    blade.rotation.y = -0.43
    blade.rotation.z = 0.36
    box(blade, j === 0 ? porcelain : bladePaint, 0.51, 0.112, 0.794, 0, 0, 0, 0.055)
    bar(blade, signal, 0.04, 0.074, 0.613, -0.214, 0.043, 0.015)
  }
  rigid(fan)
  drum(g, steel, 0.854, 0.425, 0.503)
  drum(g, black, 0.79, 0.143, 0.713)
  for (let j = 0; j < 4; j++) {
    const l = group(g)
    l.rotation.y = (j * Math.PI) / 2 + Math.PI / 4
    box(l, porcelain, 0.625, 0.406, 0.57, 0, 0.495, 1.627, 0.131)
    box(l, amber, 0.35, 0.112, 0.33, 0, 0.666, 1.597, 0.052)

    bar(l, signal, 0.231, 0.05, 0.079, 0, 0.725, 1.624)
  }
  hoop(g, porcelain, 0.831, 0.086, 0.81)
  rigid(g)
  const bot = thread(root).g
  bot.position.y = 0.54
  bot.rotation.x = -Math.PI / 2
  bot.scale.setScalar(0.85)
  const glow = halo(root, 0x33ffee, 4, 0.28, 0, 0.9)
  return {
    root,
    update(t: number, color: number, live = true, spent = false, reverse = false) {
      bot.visible = glow.visible = !spent
      signal.color.setHex(color).multiplyScalar(spent ? 0.04 : live ? 1.8 : 0.19)
      glow.material.color.setHex(color)
      glow.material.opacity = live ? 0.38 : 0.05
      fan.rotation.y = spent ? 0 : t * (reverse ? -11 : live ? 4 : 1.1)
    },
  }
}
