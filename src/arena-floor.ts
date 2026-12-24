import * as T from 'three'
import { arenaRadius } from './arena.ts'
import { cell, floorState, hot, snap } from './panic.ts'
import type { Game } from './sim.ts'

// The dome runs its floor kernels on this grid. The simulation tests the same
// cells, so whatever is lit red here is exactly what burns.
export function arenaFloor(root: T.Object3D) {
  const cells: { x: number; z: number }[] = []
  const reach = arenaRadius + 1
  for (let x = snap(-reach); x <= reach; x += cell)
    for (let z = snap(-reach); z <= reach; z += cell) if (Math.hypot(x, z) < reach + 0.6) cells.push({ x, z })
  const uniforms = { warn: { value: 0 }, live: { value: 0 }, clock: { value: 0 } }
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(cell, cell).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 at; varying vec2 place;
        void main() {
          at = position.xz/${cell.toFixed(2)};
          vec4 p = instanceMatrix*vec4(position,1.);
          place = p.xz;
          gl_Position = projectionMatrix*modelViewMatrix*p;
        }`,
      fragmentShader: `
        uniform float warn, live, clock;
        varying vec2 at, place;
        void main() {
          float d = max(abs(at.x),abs(at.y));
          float grow = mix(.1,.47,min(1.,warn*1.25));
          float fill = 1.-smoothstep(grow-.03,grow,d);
          float rim = smoothstep(.41,.45,d)*(1.-smoothstep(.47,.5,d));
          float scan = .5+.5*sin((place.x+place.y)*3.-clock*16.);
          vec3 c = mix(vec3(1.,.34,.05),vec3(1.,.05,.1),warn);
          float blink = warn > .7 ? .55+.45*step(.5,fract(clock*8.)) : 1.;
          float a = (.13+.4*warn)*fill*blink+rim*(.3+.6*warn);
          if (live > 0.) {
            float heat = scan*live*live;
            c = mix(vec3(.95,.07,.06),vec3(1.25,.5,.12),heat);
            a = (.42+.3*scan)*live*(.55+.45*fill)+.4*rim*live;
          }
          gl_FragColor = vec4(c*1.35,a);
          #include <colorspace_fragment>
        }`,
    }),
    cells.length,
  )
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.position.y = 0.085
  root.add(mesh)
  // Sparks rise from the burning cells during a burst.
  const flames = new T.InstancedMesh(
    new T.BoxGeometry(0.16, 1, 0.16),
    new T.MeshBasicMaterial({ color: new T.Color(0xff7a3a).multiplyScalar(1.6), fog: false }),
    160,
  )
  flames.frustumCulled = false
  flames.visible = false
  root.add(flames)
  let last = '',
    lit: typeof cells = []
  const m = new T.Matrix4()
  return (g: Game, t: number, reduced: boolean) => {
    const b = g.boss
    const f = b.active ? floorState(b) : undefined
    mesh.visible = !!f
    flames.visible = !!f?.live && !reduced
    if (!f) {
      last = ''
      return
    }
    const key = g.level + b.act + ':' + f.cycle
    if (key !== last) {
      last = key
      lit = cells.filter((q) => hot(g.level, f.cycle, q.x, q.z, b.echo))
      lit.forEach((q, i) => mesh.setMatrixAt(i, m.makeTranslation(q.x, 0, -q.z)))
      mesh.count = lit.length
      mesh.instanceMatrix.needsUpdate = true
    }
    uniforms.warn.value = f.warn
    uniforms.live.value = f.live ? 1 - 0.65 * f.burn : 0
    uniforms.clock.value = reduced ? 0 : t
    if (!flames.visible || !lit.length) return
    flames.count = Math.min(160, lit.length)
    const step = lit.length / flames.count
    for (let i = 0; i < flames.count; i++) {
      const q = lit[Math.floor(i * step)]
      const seed = (i * 0.618) % 1
      const u = (f.burn * 1.4 + seed) % 1
      const h = 1.5 * Math.sin(Math.PI * u) * (1 - f.burn * 0.6) + 0.02
      m.makeScale(1, h, 1).setPosition(
        q.x + (seed - 0.5) * 0.7,
        h / 2 + u * 0.7,
        -q.z + (((i * 0.37) % 1) - 0.5) * 0.7,
      )
      flames.setMatrixAt(i, m)
    }
    flames.instanceMatrix.needsUpdate = true
  }
}
