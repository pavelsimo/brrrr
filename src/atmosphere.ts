import * as T from 'three'
import type { Level } from './levels.ts'

// Keep the last metres of the frustum clear. The view looks down over the
// road, so a tall tower can be nearer in view space than its base suggests.
export const farPlane = 116
export const arenaRange = farPlane + 36

// Each orbit has its own source direction, air column and reflector. These
// are shared between the horizon, sun shafts, city glass and key light.
function sky(
  [high, band, air, sun]: [number, number, number, number],
  [azimuth, altitude]: [number, number],
  body: [number, number, number],
  [rings, aurora, seed, intensity = 1]: [number, number, number, number?],
) {
  return {
    zenith: { value: new T.Color(high) },
    band: { value: new T.Color(band) },
    air: { value: new T.Color(air) },
    radiance: { value: new T.Color(sun) },
    daylight: { value: new T.Vector3(azimuth, altitude, -1).normalize() },
    orbit: { value: new T.Vector3(...body) },
    weather: { value: new T.Vector4(rings, aurora, seed, intensity) },
  }
}

export type Sky = ReturnType<typeof sky>

// Sky colours, sun direction, planet centre and radius, then atmospheric
// features. Place the sun behind the limb for the two eclipses.
export const skies = {
  tesla: sky([0x261f60, 0xee784a, 0x484578, 0xffb464], [0.105, 0.088], [-0.143, 0.156, 0.109], [1, 0, 0.51]),
  hopper: sky([0x211d58, 0xe94e3d, 0x513463, 0xff9f58], [-0.113, 0.078], [0.17, 0.143, 0.102], [0, 0, 0.86]),
  volta: sky(
    [0x050e2b, 0x168079, 0x114256, 0x72ffd6],
    [0.14, 0.025],
    [-0.171, 0.147, 0.079],
    [0, 1.35, 0.14, 0.24],
  ),
  ampere: sky([0x163680, 0x5ca4dd, 0x285588, 0xffe6ab], [-0.211, 0.13], [0, 0, 0], [0, 0, 0.35, 0.86]),
  kepler: sky(
    [0x132b72, 0x56b6ce, 0x366692, 0xc3eeff],
    [0.16, 0.11],
    [-0.195, 0.221, 0.214],
    [0, 0.68, 0.64, 0.77],
  ),
  rubin: sky([0x221751, 0xe55c62, 0x493568, 0xff9950], [-0.052, 0.087], [0.165, 0.174, 0.123], [1, 0, 0.01]),
  fermi: sky(
    [0x082247, 0x33b5a2, 0x185d69, 0xffcd6f],
    [-0.174, 0.083],
    [0.185, 0.177, 0.14],
    [0.6, 0.73, 0.31, 0.87],
  ),
  maxwell: sky(
    [0x35153e, 0xc84527, 0x602942, 0xff8430],
    [0.11, 0.069],
    [0.054, 0.165, 0.124],
    [0, 0, 0.72, 0.79],
  ),
  pascal: sky(
    [0x102d65, 0x6ab5a8, 0x246072, 0xffda86],
    [0.225, 0.126],
    [-0.106, 0.139, 0.092],
    [0.88, 0.3, 0.26, 0.78],
  ),
  turing: sky(
    [0x12092f, 0x942672, 0x421f59, 0xff899c],
    [-0.21, 0.019],
    [0.131, 0.129, 0.097],
    [0, 1.22, 0.45, 0.36],
  ),
  blackwell: sky(
    [0x0e0930, 0x6431b3, 0x302353, 0xd890ff],
    [0.137, 0.085],
    [0.062, 0.167, 0.134],
    [0, 0.14, 0.95, 0.53],
  ),
  ada: sky(
    [0x160f55, 0x765ec2, 0x45377c, 0xff96c2],
    [-0.133, 0.098],
    [0.137, 0.17, 0.123],
    [1, 0.65, 0.58, 0.88],
  ),
} satisfies Record<Level, Sky>
