import { onPursuitPath } from './pursuers.ts'
import { Scenery } from './batch.ts'
import * as T from 'three'
import { add, batch, black, box, copper, drum, steel } from './geometry.ts'
import { railEdge, vent } from './course.ts'
import { center, radius } from './tunnel.ts'
import { lightConduit } from './conduit.ts'
import { coolingWorks, intakeAt, updateShaftLights } from './turbines.ts'
import type { Game } from './sim.ts'

// Use course space so a single wave travels through separate pieces of scenery.
const vertex = `
varying vec3 p;
varying vec2 arc;
void main(){
  vec4 world = modelMatrix * vec4(position,1.);
  p = vec3(world.xy, -world.z);
  arc = uv;
  gl_Position = projectionMatrix * viewMatrix * world;
}`
const common = `
varying vec3 p;
uniform float time, flow, load, surge;
uniform vec3 tint;
float wave(){
  return 1. - smoothstep(0., 6., abs(p.z - surge));
}
float hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
`
const traces =
  common +
  `
uniform bool meter;
void main(){
  float lane = step(0., p.x);
  float phase = p.z + p.y*.83 + abs(p.x)*.58;
  float head = mod(flow - phase + 8. * lane, 19.);
  float trail = (1.-smoothstep(.2, 5., head))*smoothstep(0., .18, head);
  float packet = 1.-smoothstep(.1, .9, min(head,19.-head));
  float power = wave();
  vec3 lit;
  if(meter){
    // Offset adjacent rows so a bank fills, holds, and drains in sequence.
    float row = floor(p.y*1.35);
    float column = floor(p.x*1.48 + p.z*.43);
    float seed = hash(column + floor(row*.18)*13.);
    float cycle = sin(time*3.1 + row*.77 + seed*6.28);
    float on = smoothstep(.1, .65, cycle + load*.67 + power);
    lit = tint * (.065 + on*.62 + power*.68);
  } else {
    // Keep platform outlines legible even between pulses.
    lit = tint*(.67 + .16*load + trail*.74 + power*.8);
    lit += vec3(.55,.79,1.)*(packet*.42 + power*.4);
  }
  // Keep the banks visible in low graphics too, but let distant traces
  // settle into the scenery instead of flashing through the next turn.
  float range = distance(p,vec3(cameraPosition.xy,-cameraPosition.z));
  lit *= 1.-.74*smoothstep(22.,66.,range);
  gl_FragColor = vec4(lit,1.);
  #include <colorspace_fragment>
}`

// Two filaments share fixed contacts. Interpolate the bends in time instead
// of drawing unrelated random bolts each frame.
const discharge =
  common +
  `
varying vec2 arc;
float bend(float x, float seed){
  float n = floor(x);
  return mix(sin(n*2.35+seed),sin((n+1.)*2.35+seed),fract(x));
}
void main(){
  float y = arc.y;
  float seed = floor(arc.x / 2.);
  float x = arc.x - seed*2.;
  float t = time*6. + seed*21.;
  float arch = 4.*x*(1.-x);
  float center = arch*(1.12 + .31*bend(x*8.,t) + .14*bend(x*17.,-t*1.31));
  float d = abs(y-center);
  float fork = abs(y-center+arch*(.33+.21*bend(x*13.,t+2.)));
  float level = smoothstep(-.75,.52,sin(time*2.7+seed*3.7));
  float activePower = .22 + level*.56 + load*.25 + wave()*.7;
  float flowHead = 1.-smoothstep(.0,.24,abs(x-fract(flow*.06+seed*.32)));
  float width = max(.046, fwidth(y)*.65);
  float core = 1.-smoothstep(.008,width*1.6,d);
  float glow = exp(-d*5.) + .42*exp(-fork*16.);
  float contact = exp(-length(vec2(min(x,1.-x)*5., y))*3.);
  vec3 light = tint*(glow*.92 + contact*1.25) + vec3(core*(.6 + .67*flowHead));
  float fade = .48*(1.-smoothstep(22.,50.,distance(p, vec3(cameraPosition.xy,-cameraPosition.z))));
  gl_FragColor = vec4(light, activePower*fade);
  #include <colorspace_fragment>
}`

export class Circuitry {
  private low = { value: false }
  readonly uniforms = {
    time: { value: 0 },
    flow: { value: 0 },
    load: { value: 0 },
    surge: { value: -100 },
  }
  // The renderer runs while the player is idle. Menus stop it, and reduced
  // motion keeps the environment still without changing the race clock.
  surge(z: number) {
    this.uniforms.surge.value = z
  }
  update(g: Game, dt: number, reduced: boolean, low: boolean) {
    this.low.value = low
    const u = this.uniforms
    if (reduced || !g.tick) u.surge.value = -100
    if (!reduced) {
      u.load.value = g.lanes / 32
      u.time.value += dt
      u.flow.value += dt * (g.tick ? 17 + 9 * u.load.value : 9)
      if (u.surge.value >= -30) u.surge.value += dt * 35
    }
    if (!low) updateShaftLights(g.level, g.p.z, u.time.value)
    return u.flow.value
  }
  material(tint: T.Color, meter = false) {
    return new T.ShaderMaterial({
      uniforms: { ...this.uniforms, tint: { value: tint }, meter: { value: meter } },
      vertexShader: vertex,
      fragmentShader: traces,
    })
  }
  // Only process the static, batched scenery. Keep pickups, hints and
  // hazard colors independent of the ambient lighting.
  wire(group: T.Group) {
    for (const mesh of group.children) {
      if (!(mesh instanceof T.Mesh) || !(mesh.material instanceof T.MeshBasicMaterial)) continue
      const { color, map } = mesh.material
      if (map) continue
      const dim = Math.max(color.r, color.g, color.b) < 0.73
      mesh.material = this.material(dim ? color.clone().multiplyScalar(1.7) : color, dim)
    }
  }

  install(game: Game, root: T.Group, tunnelShell?: T.Group) {
    if (tunnelShell && game.course.tunnel) lightConduit(tunnelShell, game.course.tunnel, game.level, this.low)
    const g = add(root, new Scenery())
    const { course: c } = game
    coolingWorks(root, game.level, this.uniforms.time, this.low)
    const color = new T.Color(c.color).lerp(new T.Color(0x48a2c2), 0.78).multiplyScalar(0.65)
    const meters = this.material(color, true)
    const trim = this.material(color)
    const positions: number[] = [],
      uv: number[] = [],
      indices: number[] = []
    function bridge(a: T.Vector3, b: T.Vector3) {
      const k = positions.length / 3,
        seed = k / 2
      for (const [i, p] of [a, b].entries()) {
        for (const y of [-0.85, 2.4]) {
          positions.push(p.x, p.y + y, p.z)
          uv.push(seed + i, y)
        }
      }
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
    function terminal(x: number, y: number, z: number, existing = false) {
      if (!existing) {
        const h = y + 16
        drum(g, black, 0.87, h, 0, 24).position.set(x, y - h / 2, -z)
        drum(g, copper, 0.94, 0.62, 0, 24).position.set(x, y - 0.8, -z)
        // Ribbed insulator and a flanged foot for the exposed capacitor.
        for (let i = 0; i < 3; i++)
          drum(g, i === 1 ? copper : steel, 1.02, 0.16, 0, 24).position.set(x, y - 5.15 - i * 0.32, -z)
        drum(g, steel, 1.15, h - 6.3, 0, 24).position.set(x, (y - 22.3) * 0.5, -z)
        for (const side of [-1, 1]) {
          box(g, steel, 0.115, 3.8, 0.18, x + side * 0.54, y - 3.1, -z + 0.7)
          box(g, copper, 0.12, h - 6.47, 0.24, x + side * 0.91, (y - 22.47) * 0.5, -z + 0.66)
        }
        for (let i = 0; i < 8; i++) {
          box(g, meters, 0.74, 0.19, 0.1, x, y - 1.6 - i * 0.43, -z + 0.85)
        }
      }
      drum(g, steel, 0.76, 0.19, 0, 24).position.set(x, y + 0.12, -z)
      drum(g, trim, 0.61, 0.09, 0, 24).position.set(x, y + 0.26, -z)
      drum(g, copper, 0.37, 0.31, 0, 24).position.set(x, y + 0.45, -z)
      drum(g, trim, 0.27, 0.15, 0, 24).position.set(x, y + 0.65, -z)
      return new T.Vector3(x, y + 0.73, -z)
    }
    if (game.hopper) {
      // Reinforced bus bars in the bypass. Keep the amber lanes and the
      // center of the belt clear, with cooler strips guiding the eye below.
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const z = -11.2 - i * 2.85
          box(g, black, 0.29, 3.78, 0.42, side * 5.96, -1.7, z, 0.055)
          box(g, steel, 0.17, 3.68, 0.25, side * 5.79, -1.7, z, 0.04)
          box(g, meters, 0.06, 1.27, 0.104, side * 5.68, -2.36, z)
          if (i === 4) continue
          for (let n = 0; n < 3; n++) {
            box(g, black, 0.15, 0.35, 0.74, side * 5.89, -1.96, z - 0.62 - n * 0.8)
            box(g, meters, 0.05, 0.092, 0.52, side * 5.8, -1.96, z - 0.62 - n * 0.8)
          }
          box(g, trim, 0.04, 0.055, 2.38, side * 5.85, -0.95, z - 1.42)
        }
        box(g, steel, 0.36, 0.15, 9.78, side * 2.88, 0.053, -16)
        box(g, trim, 0.064, 0.03, 9.72, side * 2.87, -0.031, -16)
        for (let i = 0; i < 6; i++) {
          const z = -12 - i * 1.6
          drum(g, black, 0.61, 0.09, 0, 24).position.set(side * 4, -0.63, z)
          drum(g, steel, 0.45, 0.05, 0, 16).position.set(side * 4, -0.69, z)
          box(g, meters, 0.45, 0.026, 0.08, side * 4, -0.72, z)
        }
        for (const end of [-1, 1]) {
          box(g, black, 0.8, 0.034, 0.42, vent.x + side * 1.67, vent.y + 0.018, -vent.z + end * 1.64)
          for (let k = -1; k <= 1; k++)
            box(
              g,
              trim,
              0.094,
              0.035,
              0.28,
              vent.x + side * 1.67 + k * 0.2,
              vent.y + 0.036,
              -vent.z + end * 1.64,
            ).rotation.y = -0.55
        }
      }
      // Contact points on the existing capacitor tops in Hopper's entrance.
      bridge(terminal(-15.26, -0.58, 6.8, true), terminal(-15.39, -1.89, 14.9, true))
      bridge(terminal(15.92, 2.74, 9.5, true), terminal(16.84, 1.19, 17.6, true))
    }
    const crossings = c.lifts(0).filter((s) => s.id.startsWith('metro'))
    const port = c.terrain.find((s) => s.id === 'dispatch')!
    for (const side of [-1, 1]) {
      // Stagger the pairs so the discharges never frame the road like a
      // gate. Keep the start and the approach to the arena unobstructed.
      for (let z = (game.hopper ? 53 : 36) + (side > 0 ? 23 : 0); z < c.arena.z - 29; z += 46) {
        // An intake replaces a bank of discharge pylons. Leave the opposite
        // side open as well when the two would overlap in the chase camera.
        if (intakeAt(game.level, side, z, 17) || intakeAt(game.level, -side, z, 6)) continue
        if (crossings.some((s) => Math.abs(s.z - z) < 12)) continue
        // Keep the monster and its projectiles clear of the capacitor bank.
        if (c.chases.some((run) => onPursuitPath(run, side, z))) continue
        const start = game.hopper ? 48 : game.level === 'pascal' ? 25 : 0
        const height = T.MathUtils.lerp(
          game.hopper ? 14 : c.terrain[0].y,
          port.y,
          T.MathUtils.clamp((z - start) / (port.z - start), 0, 1),
        )
        // The moving decks reach 14 units off center at full travel.
        // Clear their whole sweep, including Turing's expanded pads.
        let edge = game.lifts.some((s) => Math.abs(s.z - z) < 11) ? 16.5 : 12.4
        if (c.slides?.some((s) => s.z < z + 6 && s.end > z - 2)) edge = Math.max(edge, 14)
        // Keep both posts outside the copper sleeve, including its
        // widened mouths and the round seats around the switch gates.
        if (c.tunnel && z + 4 >= c.tunnel.entry.z && z <= c.tunnel.end) {
          const tube = c.tunnel
          const clearance = (at: number) => {
            const bell = at < tube.entry.z + 18 || at > tube.end - 12
            // Include the flared shoulders, outer conductor and post
            // flange. The two posts sample different points on a bend.
            const wide = game.level === 'maxwell' || game.level === 'turing'
            return side * center(tube, at).x + radius + (bell || wide ? 8.5 : 5)
          }
          edge = Math.max(edge, clearance(z + 3.5), clearance(z) - 3.2)
        }
        for (const s of c.terrain) {
          if (Math.abs(s.z - z) < 12) edge = Math.max(edge, side * s.x + (s.w ? s.w / 2 : s.r) + 2.4)
        }
        // The two capacitor posts are 3.5 m apart. Leave clearance for
        // their flanges, the rider, and the camera as it banks into a turn.
        edge = Math.max(edge, railEdge(c.rails, side, z + 1.75, 6) + 4.8)
        const y = height + 1.35 + 1.6 * Math.sin(z * 0.71)
        bridge(terminal(side * edge, y, z + 3.5), terminal(side * (edge + 3.2), y + 0.85, z))
      }
    }
    batch(g, 'course')
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(indices)
    const arcs = new T.ShaderMaterial({
      uniforms: { ...this.uniforms, tint: { value: color } },
      vertexShader: vertex,
      fragmentShader: discharge,
      side: T.DoubleSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
    arcs.forceSinglePass = true
    add(root, new T.Mesh(geo, arcs))
  }
}
