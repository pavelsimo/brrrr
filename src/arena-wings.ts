import { arenaRadius } from './arena.ts'
import { pipeKey } from './arena-relief.ts'
import type { Boss } from './boss.ts'
import * as T from 'three'
import {
  add,
  batch,
  black,
  box,
  bright,
  copper,
  drum,
  halo,
  hoop,
  metal,
  mint,
  steel,
  tau,
} from './geometry.ts'
import { accents } from './arena-deck.ts'
import { liftSupport } from './board.ts'
import type { Game } from './sim.ts'

// A scrim filters the bright shafts in the course beyond the arena.
// It stops before the entry and exit, leaving both routes unobstructed.
function scrim(arena: T.Group, color: number) {
  const material = new T.ShaderMaterial({
    uniforms: { tone: { value: new T.Color(color) } },
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 p;
      void main(){
        p = position;
        p.z -= 10.*smoothstep(1.,11.,-p.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform vec3 tone;
      varying vec3 p;
      void main(){
        float base=exp(-abs(p.y+3.)*.25);
        float vent=sin(p.z*1.8+p.x*.72)*.5+.5;
        float fan=pow(vent,5.)*exp(-abs(p.y-2.)*.17);
        float opacity=smoothstep(6.7,10.,abs(p.x))*(1.-smoothstep(8.,13.,p.z));
        vec3 mist=vec3(.003,.008,.024)+tone*(.004+.028*base+.016*fan);
        // Long, diffused shafts behind the machinery. The shroud never
        // covers the playfield or the opening through the exit gate.
        float x=abs(p.x)+p.y*.28;
        float falloff=exp(-abs(p.y-6.)*.11);
        float beam=exp(-abs(x-14.)*.74)+.35*exp(-abs(x-16.)*3.);
        mist += (tone*.19+vec3(.025,.037,.09))*beam*falloff;
        // This transparent scrim has no depth in the atmospheric pass.
        // Fade it locally on approach so it cannot cut a hole in the sky.
        float distanceToEye = 1./gl_FragCoord.w;
        gl_FragColor=vec4(mist,.88*opacity*(1.-smoothstep(27.,62.,distanceToEye)));
        #include <colorspace_fragment>
      }`,
  })
  const veil = add(
    arena,
    new T.Mesh(new T.CylinderGeometry(arenaRadius + 3.15, arenaRadius + 3.15, 46, 64, 1, true), material),
  )
  veil.renderOrder = 1
}

type Motor = (time: number, kick: number, power: number, boss: Boss, reduced: boolean) => void

// All silhouettes sit behind the playable circle, facing inward.
export function scenery(arena: T.Group, game: Game, relay: T.Mesh) {
  const color = game.course.color
  const accent = accents[game.level]
  const lead = bright(color, 0.37)
  const secondary = bright(accent, 0.24)
  const paint = metal(0x273b57, 0.58, 0.35)
  const motors: Motor[] = []
  const clear = new T.Color(mint)
  scrim(arena, color)
  for (const s of [-1, 1]) {
    const assembly = add(arena, new T.Group(), s * (arenaRadius + 0.98), 3.54, -10.65)
    assembly.rotation.y = -s * 0.69
    const base = add(assembly, new T.Group())
    const motor = add(assembly, new T.Group())
    const rim = (group: T.Group, mat: T.Material, r: number, w: number, z = 0) => {
      const o = hoop(group, mat, r, w, 0, false)
      o.position.z = z
      return o
    }
    const hub = (group: T.Group, mat: T.Material, r: number, h: number, z = 0, n = 24) => {
      const o = drum(group, mat, r, h, 0, n)
      o.rotation.x = Math.PI / 2
      o.position.z = z
      return o
    }
    // Recess the plinth behind the vertical face of each machine.
    box(base, black, 8.4, 15, 3.2, 0, -6, -2.4)
    liftSupport(base, game.course.arena.y, secondary)
    for (let i = 0; i < 5; i++) {
      box(base, paint, 8.7, 0.74, 3.5, 0, -4 - i * 1.6, -2.26)
      box(base, secondary, 6.65, 0.12, 0.1, 0, -4.5 - i * 1.6, -0.62)
    }
    // Light battens on the gantry pick out the silhouette of each motor.
    for (const side of [-1, 1]) {
      const x = side * 4.68
      box(base, steel, 0.51, 15, 0.74, x, 0.48, -2.62)
      box(base, black, 0.33, 13, 0.29, x, 0.61, -2.19)
      for (let j = 0; j < 10; j++)
        box(base, j % 3 ? secondary : lead, 0.165, 0.76, 0.13, x, j * 1.14 - 3.54, -1.98)
    }
    for (let j = 0; j < 3; j++) {
      box(base, steel, 9.52, 0.46, 0.88, 0, 5.51 + j * 0.6, -2.55)
      for (const side of [-1, 1])
        box(base, j === 1 ? lead : secondary, 3.98, 0.079, 0.12, side * 2.35, 5.51 + j * 0.6, -2.06)
    }
    switch (game.level) {
      case 'hopper': {
        hub(base, black, 4.52, 1.15, -0.96)
        rim(base, copper, 4.45, 0.29, -0.34)
        rim(base, secondary, 4.08, 0.061, 0.03)
        hub(motor, steel, 3.52, 0.62, -0.13, 32)
        hub(motor, black, 3.05, 0.74, -0.08)
        rim(motor, lead, 2.95, 0.11, 0.31)
        for (let i = 0; i < 18; i++) {
          const a = (tau * i) / 18
          box(motor, steel, 0.74, 0.88, 0.57, 3.58 * Math.sin(a), 3.58 * Math.cos(a), -0.08).rotation.z = -a
          if (i % 3 === 0) {
            box(motor, copper, 0.78, 1.86, 0.4, 2.1 * Math.sin(a), 2.1 * Math.cos(a), 0.34).rotation.z = -a
            box(motor, lead, 0.13, 1.15, 0.1, 2.11 * Math.sin(a), 2.11 * Math.cos(a), 0.562).rotation.z = -a
          }
        }
        hub(motor, copper, 1.49, 0.72, 0.48, 6)
        hub(motor, black, 1.17, 0.77, 0.53, 6)
        hub(motor, lead, 0.81, 0.82, 0.59, 6)
        hub(motor, steel, 0.5, 0.89, 0.67, 6)
        motors.push((t, k) => {
          motor.rotation.z = s * (t * 0.26 + k * 0.13)
        })
        break
      }
      case 'volta': {
        for (let j = 0; j < 3; j++) {
          const dx = (j - 1) * 2.72
          const y = j === 1 ? 2.16 : -0.51
          const r = j === 1 ? 1.26 : 0.84
          drum(base, black, r, 16, 0, 20).position.set(dx, y - 8, 0)
          for (let i = 0; i < 6; i++)
            drum(base, i === 1 || i === 4 ? lead : copper, r + 0.28, 0.33, 0, 20).position.set(
              dx,
              y - 0.76 - i * 0.74,
              0,
            )
          drum(base, steel, r * 0.72, 1.2, 0, 20).position.set(dx, y + 0.46, 0)
          drum(base, secondary, r * 0.77, 0.14, 0, 20).position.set(dx, y + 0.56, 0)
          add(base, new T.Mesh(new T.SphereGeometry(r * 0.92, 16, 8), copper), dx, y + 1.62, 0)
          hoop(motor, lead, r * 1.29, 0.1).position.set(dx, y + 1.54, 0)
          halo(assembly, color, 6, 0.45, dx, y + 1.62, 0.76)
        }
        motors.push((t, k) => {
          motor.position.y = 0.23 * Math.sin(t * 2) + k * 0.38
        })
        break
      }
      case 'ampere': {
        hub(base, black, 4.73, 1.26, -0.77, 12)
        rim(base, paint, 4.18, 0.39)
        rim(base, secondary, 3.94, 0.13, 0.23)
        hub(base, secondary, 3.86, 0.26, -0.31)
        for (let j = 0; j < 11; j++) {
          const a = (tau * j) / 11
          box(motor, paint, 1.22, 2.63, 0.37, 2.28 * Math.sin(a), 2.28 * Math.cos(a), 0.25).rotation.set(
            0.23,
            0.05,
            -a + 0.38,
          )
          box(motor, black, 0.19, 2.34, 0.3, 2.18 * Math.sin(a), 2.18 * Math.cos(a), 0.36).rotation.z =
            -a + 0.38
        }
        hub(base, steel, 1.57, 0.82, 0.47, 8)
        hub(base, black, 1.22, 1, 0.49, 8)
        hub(base, lead, 0.84, 1.06, 0.5, 8)
        motors.push((t, k) => {
          motor.rotation.z = s * (t * 0.95 + k * 0.18)
        })
        break
      }
      case 'blackwell': {
        const voidMat = bright(0x090518)
        add(base, new T.Mesh(new T.SphereGeometry(2.45, 32, 16), voidMat))
        rim(base, lead, 2.48, 0.085)
        rim(base, secondary, 2.81, 0.18)
        for (let j = 0; j < 5; j++) {
          const m = hoop(motor, j === 1 ? lead : secondary, 3.3 + j * 0.52, j < 2 ? 0.13 : 0.041)
          m.rotation.x += 0.39 - 0.04 * j
        }
        for (let j = 0; j < 18; j++) {
          const a = (tau * j) / 18,
            r = 3.12 + Math.sin(j * 3.1)
          add(
            motor,
            new T.Mesh(new T.OctahedronGeometry(0.2 + 0.12 * Math.cos(j)), steel),
            r * Math.sin(a),
            0.83 * Math.sin(2 * a),
            r * Math.cos(a),
          )
        }
        motor.rotation.z = s * 0.39
        motors.push((t, k) => {
          motor.rotation.z = s * (0.38 + 0.08 * Math.sin(t) + k * 0.12)
        })
        break
      }
      case 'kepler': {
        const crystal = metal(0x2d98c2, 0.24, 0.28)
        crystal.flatShading = true
        crystal.emissive.setHex(0x083b6a)
        for (let j = 0; j < 7; j++) {
          const a = j - 3
          const y = 6.9 - 1.08 * Math.abs(a) + Math.sin(j * 2.7)
          const shard = add(
            motor,
            new T.Mesh(new T.OctahedronGeometry(1), j % 3 === 1 ? steel : crystal),
            a * 1.08,
            -1.7,
            -0.66 + Math.cos(j * 2.9),
          )
          shard.rotation.z = -a * 0.16
          shard.scale.set(1.48, y, 1.62)
          const glint = add(
            motor,
            new T.Mesh(new T.OctahedronGeometry(1), j % 2 ? lead : secondary),
            a * 1.08,
            -1.7,
            -0.11 + Math.cos(j * 2.9),
          )
          glint.rotation.z = -a * 0.16
          glint.scale.set(0.36, y * 0.96, 1.18)
        }
        motors.push((t, k) => {
          motor.position.y = 0.1 * Math.sin(1.2 * t) + 0.21 * k
        })
        break
      }
      case 'maxwell': {
        box(base, black, 8.35, 12.7, 1.71, 0, 0, -0.76)
        for (let j = 0; j < 6; j++) {
          const x = (j - 2.5) * 1.13
          box(base, copper, 0.98, 9, 0.7, x, 0.25, 0.32)
          box(motor, j % 2 ? lead : secondary, 0.72, 8, 0.15, x, 0.25, 0.79)
        }
        for (let j = 0; j < 8; j++)
          box(base, steel, 7.53, 0.39, 0.73, 0, -3.38 + j * 1.07, 1.02).rotation.x = 0.4
        for (const x of [-3.89, 3.89]) {
          box(base, copper, 1.2, 11, 1.8, x, 0.1, 0.4)
          box(base, black, 0.38, 10, 0.42, x, 0.1, 1.2)
        }
        motors.push((t, k, power) => {
          motor.scale.y = 0.74 + 0.08 * Math.sin(t * 1.72) + 0.17 * power + 0.1 * k
        })
        break
      }
      case 'pascal': {
        for (let j = 0; j < 3; j++) {
          const x = 2.86 * (j - 1)
          const part = j === 1 ? motor : base
          const y = j === 1 ? 2.2 : -1.6
          drum(part, steel, 0.91, 18, 0, 12).position.set(x, y - 9, 0)
          for (let i = 0; i < 4; i++)
            drum(part, i === 2 ? lead : paint, 1.46, 0.3, 0, 8).position.set(x, y - i * 0.54, 0)
          drum(part, copper, 1.3, 0.52, 0, 8).position.set(x, y + 0.4, 0)
          drum(part, secondary, 1.27, 0.14, 0, 8).position.set(x, y + 0.72, 0)
          drum(part, black, 1.13, 0.14, 0, 8).position.set(x, y + 0.79, 0)
        }
        motors.push((t, k, power) => {
          motor.position.y = 1.16 * Math.sin(t * 1.25 + s) + power * 0.83 - 0.52 * k
        })
        break
      }
      case 'turing': {
        for (let j = 0; j < 4; j++) {
          const radius = 4.36 - j * 1.02
          for (let n = 0; n < 4; n++) {
            const angle = (tau * (n + 0.5)) / 4
            box(
              motor,
              j % 2 ? secondary : lead,
              0.16,
              radius * 1.42,
              0.34,
              radius * 0.71 * Math.cos(angle),
              radius * 0.71 * Math.sin(angle),
              j * 0.36,
            ).rotation.z = angle
          }
        }
        motors.push((t, k) => {
          motor.rotation.z = s * (t * 0.11 + 0.2 * k)
        })
        break
      }
      case 'fermi': {
        // A second rank of organ pipes behind the action. Each sleeve
        // moves on its own key, even when the guardian's back is turned.
        const brass = metal(0xf6a428, 0.76, 0.26)
        const tubes = add(motor, new T.InstancedMesh(new T.CylinderGeometry(0.78, 0.78, 11, 16), brass, 4))
        const collars = add(
          motor,
          new T.InstancedMesh(new T.CylinderGeometry(0.92, 0.92, 0.25, 16), brass, 12),
        )
        const lamps = add(
          motor,
          new T.InstancedMesh(new T.BoxGeometry(1.05, 0.23, 0.09), bright(0xffffff), 4),
        )
        const reeds = add(motor, new T.InstancedMesh(new T.BoxGeometry(1.17, 0.77, 0.26), black, 4))
        for (const mesh of [tubes, collars, lamps, reeds]) mesh.frustumCulled = false
        const matrix = new T.Matrix4(),
          tint = new T.Color()
        for (let i = 0; i < 4; i++) {
          const x = s * (i - 1.5) * 2.02
          drum(base, paint, 0.97, 9, -5, 18).position.x = x
          drum(base, brass, 1, 0.22, -0.95, 18).position.x = x
          box(base, lead, 0.21, 2.4, 0.09, x, -2.61, 1)
        }
        box(base, copper, 8.52, 0.38, 0.53, 0, -3.49, 1.16)
        motors.push((t, k, _, b, reduced) => {
          for (let i = 0; i < 4; i++) {
            const key = s > 0 ? 4 + i : 3 - i
            const down = pipeKey(key, b.plates.cycle)
            const x = s * (i - 1.5) * 2.02
            const press = down ? b.lift : 0
            const y = 5.1 - i * 0.99 + (reduced ? 0 : 0.32 * Math.sin(t * 3 + i) - 1.96 * press + 1.22 * k)
            tubes.setMatrixAt(i, matrix.makeTranslation(x, y - 5.5, 0))
            for (let j = 0; j < 3; j++)
              collars.setMatrixAt(3 * i + j, matrix.makeTranslation(x, y - 0.07 - [0, 0.44, 1.87][j], 0))
            reeds.setMatrixAt(i, matrix.makeTranslation(x, y - 1.16, 0.65))
            lamps.setMatrixAt(i, matrix.makeTranslation(x, y - 1.31, 0.8))
            lamps.setColorAt(i, tint.setHex(press > 0.05 ? 0xff4116 : 0x9cff69).multiplyScalar(1 + press))
          }
          lamps.instanceColor!.needsUpdate = true
          for (const mesh of [tubes, collars, lamps, reeds]) mesh.instanceMatrix.needsUpdate = true
        })
        break
      }
      case 'ada': {
        // The facets of the two prisms separate as Mirage extrudes a
        // recording of the player's footsteps out of the tiled surface.
        const glass = metal(0xbd1966, 0.63, 0.18)
        const cut = metal(0x672b97, 0.46, 0.24)
        for (const direction of [-1, 1]) {
          for (let j = 0; j < 3; j++) {
            const angle = direction * (j + 0.55) * 0.76
            const shard = add(
              motor,
              new T.Mesh(new T.OctahedronGeometry(1), j === 1 ? glass : cut),
              Math.sin(angle) * 3.2,
              Math.cos(angle) * 3.2,
              0.02,
            )
            shard.scale.set(0.97, 2.23, 1.38)
            shard.rotation.z = -angle
            const glow = add(
              motor,
              new T.Mesh(new T.OctahedronGeometry(1), j === 1 ? lead : secondary),
              Math.sin(angle) * 2.88,
              Math.cos(angle) * 2.88,
              0.97,
            )
            glow.scale.set(0.23, 1.01, 0.71)
            glow.rotation.z = -angle
          }
        }
        const heart = add(base, new T.Mesh(new T.OctahedronGeometry(1.31), glass), 0, 0.28, 0.32)
        heart.scale.y = 1.56
        motors.push((t, k, _, b, reduced) => {
          const rise = reduced ? 0 : b.lift
          motor.rotation.z = s * (0.25 * rise + 0.16 * Math.sin(0.63 * t))
          motor.scale.set(1 + 0.12 * rise, 1 + 0.31 * rise - 0.16 * k, 1)
          motor.position.y = 0.12 + rise * 0.66
        })
        break
      }
      case 'tesla': {
        const n = game.boss.spec.sides
        rim(base, copper, 4.2, 0.22)
        hub(base, black, 4, 0.64, -0.5, n)
        rim(base, secondary, 3.93, 0.052, 0.08)
        rim(base, steel, 4.48, 0.18)
        for (let i = 0; i < 32; i++) {
          const a = (tau * i) / 32
          box(
            base,
            i % 4 ? steel : lead,
            0.28,
            0.45,
            0.28,
            4.24 * Math.sin(a),
            4.24 * Math.cos(a),
            0.16,
          ).rotation.z = -a
        }
        for (let i = 0; i < n; i++) {
          const a = (i * tau) / n
          // Swept copper vanes catch the backlight as the rotor accelerates.
          const blade = new T.PlaneGeometry(1, 1, 4, 8)
          const vertices = blade.attributes.position
          for (let j = 0; j < vertices.count; j++) {
            const t = vertices.getY(j) + 0.5
            const u = vertices.getX(j)
            const theta = a + s * t * t * 0.59 + (u * (0.86 - 0.31 * t) * tau) / n
            const radius = 1.05 + 2.76 * t
            vertices.setXYZ(j, Math.sin(theta) * radius, Math.cos(theta) * radius, 0.14 + s * u * 0.49)
          }
          blade.computeVertexNormals()
          add(motor, new T.Mesh(blade, i % 2 ? copper : paint))
          const angle = a + s * 0.45
          box(
            motor,
            i % 2 ? lead : secondary,
            0.72,
            0.127,
            0.097,
            3.54 * Math.sin(angle),
            3.54 * Math.cos(angle),
            0.43,
          ).rotation.z = -angle
        }
        hub(motor, steel, 1.35, 0.85, 0.2, n)
        rim(motor, lead, 1, 0.08, 0.7)
        hub(motor, black, 0.92, 0.19, 0.64, n)
        hub(motor, copper, 0.67, 0.2, 0.77, n)
        hub(motor, secondary, 0.36, 0.15, 0.93, n)
        motors.push((t, k) => {
          motor.rotation.z = s * (t * 0.32 + k * 0.4)
        })
        break
      }
      case 'rubin': {
        for (let i = 0; i < 3; i++) {
          const o = rim(
            motor,
            i === 0 ? lead : i === 1 ? secondary : copper,
            3.92 - i * 0.51,
            i === 2 ? 0.22 : 0.11,
          )
          o.rotation.y = -0.91 + i * 0.91
        }
        rim(base, steel, 4.33, 0.24, -0.34)
        motors.push((t, k) => {
          motor.rotation.set(0.49, t * 0.42, s * (t * 0.24 + k * 0.16))
        })
      }
    }
    batch(base)
    batch(motor)
    // Keep the vertex-painted insets out of the flat-colour metal batches.
    if (game.level === 'rubin' || game.level === 'turing') {
      const jewel = add(assembly, relay.clone(), 0, 0, game.level === 'rubin' ? 0 : 1.13)
      jewel.scale.setScalar(game.level === 'rubin' ? 1.68 : 1.35)
      motors.push((t) => {
        jewel.rotation.y = s * t * 0.51
      })
    }
    halo(assembly, color, 12, 0.3, 0, 0, 0.68)
  }
  return (t: number, u: number, hit: number, warning: boolean, b: Boss, reduced: boolean) => {
    const kick = 1 - T.MathUtils.smoothstep(hit, 0, 1)
    for (const move of motors) move(reduced ? 0 : t, kick, Number(warning), b, reduced)
    lead.color
      .setHex(color)
      .lerp(clear, u)
      .multiplyScalar(0.29 + 0.29 * kick + 0.16 * u)
    secondary.color
      .setHex(accent)
      .lerp(clear, u)
      .multiplyScalar(0.18 + 0.21 * kick + 0.18 * u)
  }
}
