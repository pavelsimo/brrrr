import * as T from 'three'
import { add, batch, box, bright, drum, gold, halo, hoop, mint, steel, tau } from './geometry.ts'
import { distance, towers, trap } from './boss.ts'
import { firewall, target } from './boss-signals.ts'
import type { Game } from './sim.ts'

type Draw = (g: Game, time: number) => void

// Only construct guides needed for this course. A scene may be reused across modes.
export function overdriveArt(arena: T.Group, game: Game) {
  const part = add(arena, new T.Group())
  const amber = bright(gold, 1.6)
  const green = bright(mint, 1.4)
  function build(): Draw {
    switch (game.level) {
      case 'rubin': {
        const path = add(part, new T.Group())
        for (let n = 0; n <= 23; n++) {
          const z = 7 - n * 0.75
          const x = 5 * Math.cos(Math.PI * T.MathUtils.clamp((z + 4) / 11, 0, 1))
          box(path, green, 0.27, 0.038, 0.27, x, 0.12, -z).rotation.y = Math.PI / 4
        }
        batch(path)
        const dots = path.children[0] as T.Mesh
        return ({ boss: b }) => {
          path.scale.x = b.hoop.high ? -1 : 1
          dots.material = b.hoop.high ? amber : green
        }
      }
      case 'hopper': {
        // Clip the expanding ring at the lip of the deck.
        const wave = add(
          part,
          new T.Mesh(
            new T.CircleGeometry(13.9, 96),
            new T.ShaderMaterial({
              uniforms: { center: { value: new T.Vector2() }, radius: { value: 0 } },
              vertexShader: `
            varying vec2 p;
            void main() {
              p = position.xy;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }`,
              fragmentShader: `
            varying vec2 p;
            uniform vec2 center;
            uniform float radius;
            void main() {
              float d = length(p-center) - radius;
              float band = 1. - smoothstep(.08,.18,abs(d));
              float trail = smoothstep(-1.3,0.,d) * (1.-smoothstep(.2,.52,d));
              gl_FragColor = vec4(vec3(1.,.04,.08) + vec3(1.,.55,.15)*band, max(band, trail*.84));
              #include <colorspace_fragment>
            }`,
              transparent: true,
              depthWrite: false,
            }),
          ),
          0,
          0.23,
        )
        wave.rotation.x = -Math.PI / 2
        return ({ boss: b }) => {
          wave.visible = b.phase >= b.slamTick && b.shock < 22
          wave.material.uniforms.center.value.set(b.slam.x, b.slam.z)
          wave.material.uniforms.radius.value = b.shock
        }
      }
      case 'volta': {
        const pad = add(part, new T.Group())
        drum(pad, steel, 1.94, 0.08, 0.11, 16)
        const ring = hoop(pad, amber, 1.95, 0.115, 0.24)
        const glow = halo(pad, gold, 6, 0.6, 0, 0.45)
        for (let i = 0; i < 8; i++) {
          const a = (i * tau) / 8
          box(pad, amber, 0.22, 0.1, 0.58, 1.45 * Math.sin(a), 0.19, 1.45 * Math.cos(a)).rotation.y = a
        }
        for (const sign of [-1, 1])
          box(pad, amber, 0.85, 0.09, 0.3, 0.24 * sign, 0.22).rotation.y = sign * 0.85
        return (g, time) => {
          const b = g.boss
          pad.visible = !!b.caught
          if (!pad.visible) return
          pad.position.set(b.relay.x, 0, -b.relay.z)
          ring.material = distance(g.p.x - b.center.x, g.p.z - b.center.z, b.relay) < 2 ? green : amber
          glow.material.opacity = 0.64 + 0.13 * Math.sin(time * 9)
        }
      }
      case 'blackwell': {
        const track = bright(gold, 0.43)
        const orbits = towers.map((q) => add(part, new T.Group(), q.x, 0.1, -q.z))
        for (const orbit of orbits) {
          for (let i = 0; i < 20; i++) {
            const a = (tau * i) / 20
            box(orbit, track, 0.42, 0.04, 0.09, 2.4 * Math.sin(a), 0, 2.4 * Math.cos(a)).rotation.y = a
          }
          batch(orbit)
        }
        return ({ boss: b }) => orbits.forEach((o, i) => (o.visible = !b.broken.has(i)))
      }
      case 'kepler': {
        // Plot a second of the actual future trajectory to show the turn on ice.
        const dots = add(
          part,
          new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 48),
        )
        dots.frustumCulled = false
        const matrix = new T.Matrix4()
        const red = new T.Color(0xff374b),
          blue = new T.Color(0x5aeaff)
        return ({ boss: b }) => {
          let count = 0
          for (let i = 0; i < 6; i++) {
            if (b.broken.has(i)) continue
            for (let n = 1; n <= 8; n++) {
              const q = b.crystal(i, b.age + n * 15)
              const size = 0.19 - 0.014 * n
              matrix.makeScale(size, 0.056, size).setPosition(q.x, 0.135, -q.z)
              dots.setMatrixAt(count, matrix)
              dots.setColorAt(count++, i % 2 ? red : blue)
            }
          }
          dots.count = count
          dots.instanceColor!.needsUpdate = dots.instanceMatrix.needsUpdate = true
        }
      }
      case 'maxwell': {
        const second = firewall(part)
        return ({ boss: b }, time) =>
          second(b.crossFront, b.beamAxis === 'z', !(b.crossed & 2), b.crossDirection, b.phase, time)
      }
      case 'pascal': {
        const guide = add(part, new T.Group())
        for (let i = 1; i < 8; i++) {
          const u = i / 8
          add(
            guide,
            new T.Mesh(new T.OctahedronGeometry(0.13), amber),
            u * 5,
            0.5 + u * (12 - 7 * u),
            -6.65 * u,
          )
        }
        batch(guide)
        return ({ boss: b }) => {
          guide.visible = b.contactAge >= 24
          guide.position.set(b.piston.x, 0, -b.piston.z)
          guide.scale.x = Math.sign(b.highEyeX - b.piston.x)
        }
      }
      case 'ampere':
        return () => {}
      case 'turing': {
        // A crown of teeth closes on the original lock, leaving both
        // shuffles visible above the rim. It damages once, at full charge.
        const danger = target(part, trap.radius, 0xff254f)
        const teeth = add(
          part,
          new T.InstancedMesh(new T.ConeGeometry(0.52, 1, 4), bright(0xff345a, 1.65), 16),
        )
        const matrix = new T.Matrix4()
        teeth.frustumCulled = false
        const flare = halo(part, 0xff284f, 10, 0.83)
        return ({ boss: b }, time) => {
          const { x, z } = b.lock
          const age = b.phase - trap.fire
          const charge = T.MathUtils.clamp((b.phase - trap.start) / (trap.fire - trap.start), 0, 1)
          danger(b.phase >= trap.start && age < 0, x, -z, -time, charge, true, 0.2)
          const burst = age < 0 ? 0 : 1 - T.MathUtils.smoothstep(age, 2, 19)
          flare.visible = time > 0 && burst > 0
          flare.position.set(x, 0.6, -z)
          flare.material.opacity = burst * 0.94
          teeth.visible = charge > 0 && age < 19
          if (!teeth.visible) return
          for (let i = 0; i < teeth.count; i++) {
            const a = (i * tau) / teeth.count + time * 0.42
            const r = trap.radius - 0.46 + (age < 0 ? 0 : 1.1 * (1 - burst))
            const scale = age < 0 ? charge : burst
            const h = (i % 2 ? 0.68 : 1) * scale * (age < 0 ? 0.68 : 2.45)
            matrix
              .makeScale(scale, h, scale)
              .setPosition(x + r * Math.cos(a), 0.14 + h / 2, -z + r * Math.sin(a))
            teeth.setMatrixAt(i, matrix)
          }
          teeth.instanceMatrix.needsUpdate = true
        }
      }
    }
  }
  const draw = build()
  return (g: Game, t: number, reduced: boolean) => {
    part.visible =
      (g.boss.overdrive || g.boss.crossfire || (g.level === 'hopper' && g.boss.shockwave)) &&
      g.boss.active &&
      g.boss.contactAge >= 0 &&
      !g.boss.defeated
    if (part.visible) draw(g, reduced ? 0 : t)
  }
}
