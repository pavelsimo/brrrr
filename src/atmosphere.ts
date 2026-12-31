import * as T from 'three'
import type { Level } from './levels.ts'

// Keep the last metres of the frustum clear. The view looks down over the
// road, so a tall tower can be nearer in view space than its base suggests.
export const farPlane = 116
export const arenaRange = farPlane + 36

// Each district has its own source direction, air column and reflector. These
// are shared between the horizon, sun shafts, city glass and key light.
function sky(
  [high, band, air, sun]: [number, number, number, number],
  [azimuth, altitude]: [number, number],
  racks: [number, number, number],
  [activity, aurora, seed, intensity = 1]: [number, number, number, number?],
) {
  return {
    zenith: { value: new T.Color(high) },
    band: { value: new T.Color(band) },
    air: { value: new T.Color(air) },
    radiance: { value: new T.Color(sun) },
    daylight: { value: new T.Vector3(azimuth, altitude, -1).normalize() },
    racks: { value: new T.Vector3(...racks) },
    weather: { value: new T.Vector4(activity, aurora, seed, intensity) },
  }
}

export type Sky = ReturnType<typeof sky>

// Sky colours, sun direction, rack bank position and scale, then atmospheric
// features.
export const skies = {
  tesla: sky(
    [0x040923, 0x432138, 0x191933, 0xff8832],
    [-0.09, 0.083],
    [0.21, 0.125, 0.1],
    [0.53, 0, 0.51, 0.115],
  ),
  hopper: sky(
    [0x04091e, 0x192446, 0x0c1631, 0xff9046],
    [-0.113, 0.078],
    [0.17, 0.143, 0.102],
    [0, 0, 0.86, 0.086],
  ),
  volta: sky(
    [0x010f17, 0x074d47, 0x042631, 0x47ecba],
    [0.14, 0.025],
    [-0.171, 0.147, 0.079],
    [0, 0.61, 0.14, 0.12],
  ),
  ampere: sky([0x1a122c, 0xd95124, 0x70334c, 0xff7322], [0.181, 0.07], [0, 0, 0], [0.7, 0, 0.35, 0.46]),
  kepler: sky(
    [0x030a26, 0x104872, 0x092043, 0x71c8ff],
    [0.16, 0.11],
    [-0.195, 0.221, 0.214],
    [0, 0.29, 0.64, 0.13],
  ),
  rubin: sky(
    [0x080926, 0x472036, 0x1c1031, 0xff6049],
    [-0.052, 0.087],
    [0.165, 0.174, 0.123],
    [0.82, 0, 0.01, 0.117],
  ),
  fermi: sky(
    [0x030a17, 0x134334, 0x08262a, 0xffac35],
    [-0.174, 0.083],
    [0.185, 0.177, 0.14],
    [0.28, 0.27, 0.31, 0.092],
  ),
  maxwell: sky(
    [0x010211, 0x091b49, 0x061631, 0x318cff],
    [-0.17, 0.05],
    [0.17, 0.102, 0.12],
    [0, 0.16, 0.72, 0.058],
  ),
  pascal: sky(
    [0x030812, 0x253e39, 0x0a202b, 0xbdfe5f],
    [0.225, 0.126],
    [-0.106, 0.139, 0.092],
    [0.36, 0.12, 0.26, 0.081],
  ),
  turing: sky(
    [0x0a0524, 0x551649, 0x230d32, 0xff4c95],
    [-0.21, 0.019],
    [0.131, 0.129, 0.097],
    [0, 0.51, 0.45, 0.092],
  ),
  blackwell: sky(
    [0x050317, 0x361974, 0x180e31, 0xad5bff],
    [0.137, 0.085],
    [0.062, 0.167, 0.134],
    [0, 0.06, 0.95, 0.116],
  ),
  ada: sky(
    [0x0c021a, 0x680922, 0x27091e, 0xff163c],
    [-0.133, 0.098],
    [0.137, 0.17, 0.123],
    [0.36, 0.07, 0.58, 0.094],
  ),
} satisfies Record<Level, Sky>
