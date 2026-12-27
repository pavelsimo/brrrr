import * as T from 'three'
import { add, bright, halo, metal, hoop, box, batch } from './geometry.ts'
import { HZ, type Point } from './course.ts'
import type { Game } from './sim.ts'

// A freestanding shield, with a gold rim and a raised plus. A single
// small halo marks its position on the deck even when it turns.
export function shieldArt(root: T.Group, id: string, point: Point) {
  const socket = add(root, new T.Group(), point.x, point.y + 0.055, -point.z)
  const pickup = add(socket, new T.Group())
  const body = new T.Shape()
  body.moveTo(0, 0.83)
  body.lineTo(0.74, 0.54)
  body.bezierCurveTo(0.74, -0.22, 0.57, -0.59, 0, -0.92)
  body.bezierCurveTo(-0.57, -0.59, -0.74, -0.22, -0.74, 0.54)
  body.closePath()
  const shape = new T.ExtrudeGeometry(body, {
    depth: 0.14,
    bevelSize: 0.064,
    bevelThickness: 0.046,
    bevelSegments: 3,
  })
  const gold = metal(0xffb42a, 0.48, 0.24)
  gold.emissive.setHex(0x965100)
  add(pickup, new T.Mesh(shape, gold))
  const face = add(pickup, new T.Mesh(shape, metal(0x075c69, 0.24, 0.3)), 0, 0, 0.097)
  face.scale.set(0.82, 0.82, 1)
  const mark = bright(0x91ffe3, 1.85)
  box(pickup, mark, 0.22, 0.83, 0.093, 0, 0.075, 0.312, 0.038)
  box(pickup, mark, 0.81, 0.22, 0.088, 0, 0.075, 0.312, 0.038)
  batch(pickup)
  const ring = hoop(socket, bright(0xffce4c, 1.6), 0.92, 0.044)
  const light = halo(socket, 0xffc647, 3.6, 0.29, 0, 1.15)
  return (g: Game, _: unknown, t: number) => {
    const tick = g.shieldsTaken.get(id)
    const age = tick === undefined ? 0 : t ? (g.tick - tick) / HZ : 1
    socket.visible = age < 0.28 && Math.abs(g.p.z - point.z) < 60
    if (!socket.visible) return
    const fade = 1 - age / 0.28
    pickup.scale.setScalar(fade)
    pickup.position.y = 1.28 + 0.105 * Math.sin(t * 3) + age * 3
    pickup.rotation.y = 0.28 * Math.sin(t * 2)
    ring.visible = tick === undefined
    light.material.opacity = fade * (tick === undefined ? 0.25 : 0.72)
  }
}
