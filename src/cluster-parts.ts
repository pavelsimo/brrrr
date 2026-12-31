import { Matrix4, Vector3, type Object3D } from 'three'
import type { Level } from './levels.ts'
import { machines, onSilicon } from './workstations.ts'

// Offsets from the landing pad in Blender order: east, north, up, scale, yaw.
// The machinery stays in the course libraries. Blender uses these same mounts
// for the editable map and Three uses the already decoded meshes in play.
export type Mount = [number, number, number, number, number]
export const stations: Record<keyof typeof machines, Mount[]> = {
  hopper: [[0, 8.26, 2.59, 0.323, -0.3]],
  volta: [
    [-3.85, 7.7, 1.37, 0.278, 0.17],
    [2.4, 8.5, 1.88, 0.314, -0.48],
  ],
  kepler: [
    [-3.95, 7.8, 1.88, 0.272, 0.44],
    [4.08, 8.99, 2.49, 0.29, -0.51],
  ],
  rubin: [
    [-4.9, 8.38, 1.2, 0.19, 0.07],
    [0.35, 9.47, 1.5, 0.207, -0.3],
    [4.95, 7.4, 1.03, 0.175, -0.69],
  ],
  fermi: [
    [-3.69, 8.06, 1.17, 0.216, 0.18],
    [0.12, 8.82, 1.34, 0.237, -0.29],
    [4.14, 8.14, 1.16, 0.211, -0.69],
  ],
  pascal: [
    [-3.4, 8.34, 1, 0.251, 0.12],
    [3.7, 8.16, 1.07, 0.238, -0.68],
  ],
  turing: [
    [-4.56, 6.5, 1.55, 0.165, 0.16],
    [1.32, 8.69, 1.88, 0.323, -0.31],
  ],
  blackwell: [[0.35, 8.14, 2.07, 0.348, -0.3]],
  ada: [
    [-4.47, 8, 1.23, 0.222, 0.24],
    [4.42, 8.19, 1.36, 0.232, -0.58],
  ],
}
export const copperWorks: Record<'Relay' | 'HeatSink' | 'Capacitor', Mount[]> = {
  Relay: [
    [-4.92, 8.69, -0.2, 0.158, -0.14],
    [5.26, 8.5, -0.2, 0.147, -0.47],
  ],
  HeatSink: [
    [-4.97, 5.84, -0.21, 0.155, 0.23],
    [2.68, 9.1, -0.21, 0.188, -0.2],
  ],
  Capacitor: [
    [-5, 3.09, -0.27, 0.154, 0],
    [4.9, 4.26, -0.27, 0.202, 0],
    [3.49, 4.25, -0.27, 0.15, 0],
  ],
}
export const foundry: Record<'Caster' | 'Kiln', Mount[]> = {
  Caster: [[-0.18, 6.7, 1.55, 0.357, -0.13]],
  Kiln: [
    [-4.88, 8.49, 0.84, 0.331, 0],
    [-2.46, 9.96, 0.72, 0.219, 0],
    [-5.62, 4.56, 0.33, 0.205, 0],
    [4.6, 9.7, 0.5, 0.249, 0],
  ],
}
export const cooling: Record<'Loop' | 'Radiator' | 'FlightDeck', Mount[]> = {
  Loop: [
    [-3.62, 7.69, 0.59, 0.264, -0.02],
    [3.54, 7.84, 0.82, 0.265, -0.5],
  ],
  Radiator: [[0.17, 10.49, 0.94, 0.206, -0.26]],
  FlightDeck: [[-3.05, 4.07, -0.164, 0.118, -1.73]],
}

export function districtColor(id: Level) {
  if (onSilicon(id)) return machines[id].main
  return { tesla: 0xffae51, ampere: 0xff8024, maxwell: 0x2addff }[id]
}

export const districtAccent = (id: Level) => '#' + districtColor(id).toString(16).padStart(6, '0')

export function districtParts(id: Level): Record<string, Mount[]> {
  if (onSilicon(id)) return { [machines[id].part]: stations[id] }
  return { tesla: copperWorks, ampere: foundry, maxwell: cooling }[id]
}

export function mountAt(p: { x: number; y: number; z: number }) {
  return ([x, north, h, size, yaw]: Mount) =>
    new Matrix4()
      .makeRotationY(yaw)
      .scale(new Vector3(size, size, size))
      .setPosition(p.x + x, p.y + h, p.z - north)
}

// Meshopt recentres each mesh. Move relative to the exported local transform.
export function mapMotion(node: Object3D) {
  const match = /^(Key|Lift|Slide_ampere|Slide_maxwell)_(\d+)$/.exec(node.name)
  if (!match) return
  const i = Number(match[2])
  const { x, y } = node.position
  switch (match[1]) {
    case 'Key':
      return (t: number) => {
        node.position.y = y - 0.18 * Math.max(0, Math.cos(t * 4.4 - i * 1.35)) ** 6
      }
    case 'Lift':
      return (t: number) => {
        node.position.y = y + 0.33 * Math.sin(t * 1.7 + i * 1.45)
      }
    case 'Slide_ampere':
      return (t: number) => {
        node.position.x = x + 1.12 * Math.sin(1.48 * t + i * 2.7)
      }
    case 'Slide_maxwell':
      return (t: number) => {
        node.position.x = x + 0.69 * Math.sin(t * 1.19 + i * 2.7)
      }
  }
}
