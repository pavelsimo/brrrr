import { passTime } from './city-passes.ts'
import { carPitch, MetroTraffic } from './metro.ts'
import type { Game } from './sim.ts'
import { gateFor, openings } from './tunnel.ts'

const pursuitNoise = {
  Railjaw: [615, 38, 172],
  Pulseclaw: [474, 31.4, 144],
  Nullkraken: [128, 3.58, 56],
  Prismfang: [325, 4.73, 145],
} as const

// A single, repeatable bed of air. All the movement sounds below share it,
// with separate resonances for wind, the drive motor and passing carriages.
export function airBuffer(ctx: BaseAudioContext) {
  const noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 2.7), ctx.sampleRate)
  const data = noise.getChannelData(0)
  let seed = 7757
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    data[i] = seed / 2147483648
  }
  return noise
}

export function raceAudio(ctx: BaseAudioContext, master: GainNode, buffer: AudioBuffer) {
  const noise = new AudioBufferSourceNode(ctx, { buffer, loop: true })
  const motor = ctx.createOscillator()
  motor.type = 'triangle'
  const turbine = ctx.createOscillator()
  const mix = ctx.createGain()
  mix.connect(master)

  function band(q: number) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    noise.connect(filter)
    return filter
  }

  // Smooth changes on the audio thread, including at low frame rates.
  function voice(source: BiquadFilterNode | OscillatorNode) {
    const gain = ctx.createGain()
    gain.gain.value = 0
    const stereo = ctx.createStereoPanner()
    source.connect(gain).connect(stereo).connect(mix)
    let pitch = 0,
      level = 0,
      position = 0
    return (hz = 0, volume = 0, pan = 0) => {
      const t = ctx.currentTime
      if (volume && hz !== pitch) source.frequency.setTargetAtTime((pitch = hz), t, 0.026)
      if (volume && pan !== position) stereo.pan.setTargetAtTime((position = pan), t, 0.032)
      if (volume !== level) gain.gain.setTargetAtTime((level = volume), t, 0.021)
    }
  }

  const nearby = voice(band(3))
  const cooling = voice(band(1.5))
  const intake = voice(band(1.6))
  const air = voice(band(0.82))
  const coil = voice(band(4.5))
  const whir = voice(motor)
  const surge = voice(band(0.65))
  const flyby = voice(turbine)
  noise.start()
  motor.start()
  turbine.start()

  let metro: MetroTraffic | undefined
  function update(g: Game, reduced: boolean) {
    const { rail, v, tunnel, tight } = g
    if (g.level === 'rubin') {
      metro ??= new MetroTraffic(g.course.rails)
      metro.update(g, reduced)
    } else metro = undefined
    const bank = Math.tanh(v.x / 14)
    const speed = Math.min(1, Math.hypot(v.x, v.z) / 18)
    const lift = Math.min(1, Math.abs(v.y) / 17)
    const fold = 4 * tight * (1 - tight)
    // Let jumps breathe at the apex. Gathering the formation zips the
    // filter up as the wings fold and back down as they fan out.
    const rush = rail >= 0 ? 0.075 : tunnel ? 0.082 : 0.036 * speed * speed + 0.078 * lift
    const danger = g.chase.active ? Math.max(0, 1 - g.chase.gap(g) / 32) : 0
    let nearest = 144,
      side = 0
    for (const enemy of g.encounters.foes.list) {
      if (enemy.dead) continue
      const dx = enemy.p.x - g.p.x
      const distance = dx * dx + (enemy.p.z - g.p.z) ** 2 + (enemy.p.y - g.p.y) ** 2
      if (distance < nearest) {
        side = Math.tanh(dx / 4)
        nearest = distance
      }
    }
    const proximity = 1 - Math.sqrt(nearest) / 12
    nearby(540 + proximity * 890, proximity * 0.11, side)
    cooling(310 + 45 * Math.sin(g.tick / 100), 0.036 + 0.012 * Math.sin(g.tick / 77))
    if (g.chase.active?.pursuer === 'Firehawk') {
      // Air displaced by the downstroke, with an irregular roar at the flame front.
      const travel = g.p.z - g.chase.entryZ
      const beat = (travel / g.chase.active.speed) * 6.3
      const rush = (0.5 + 0.5 * Math.sin(beat + 1.75)) ** 3
      const flicker = Math.sin(beat * 4) + Math.sin(beat * 7.43) * 0.63
      intake(215 + 77 * rush + 36 * flicker, danger * (0.54 + 0.67 * rush), Math.sin(beat * 0.43) * 0.26)
    } else if (g.chase.active?.pursuer === 'Stingwing') {
      const t = (g.p.z - g.chase.entryZ) / g.chase.active.speed
      const beat = 0.5 + 0.5 * Math.cos(t * 27)
      intake(420 + beat * 160 + 55 * Math.sin(t * 4), danger * (0.29 + 0.24 * beat))
    } else if (g.chase.active && g.chase.active.pursuer !== 'Memory Wall') {
      const t = (g.p.z - g.chase.entryZ) / g.chase.active.speed
      const [hz, rate, depth] = pursuitNoise[g.chase.active.pursuer]
      intake(hz + depth * Math.sin(t * rate), danger * 0.37)
    } else intake(160 + danger * 590, danger * 0.33)
    air(
      250 + 400 * speed + 280 * lift + 590 * fold * tight,
      g.boss.active ? 0 : rush * 0.6 + 0.04 * fold,
      bank * 0.34,
    )

    if (g.split) {
      // Separate the two jets as the packs fan out, then pull them back
      // together for the mint pair. Each clean pass raises the motor pitch.
      const pan = reduced ? 0 : (g.split.right - g.p.x) * 0.06
      const kick = Math.max(0, 1 - (g.tick - g.split.jetTick) / 30)
      whir(70 + v.z * 4.5, 0.03)
      coil(450 + v.z * 21, 0.07 + kick * 0.09, -pan)
      surge(330 + v.z * 13 + kick * 880, 0.07 + kick * 0.12, pan)
      flyby()
      return
    }
    if (g.overclock) {
      const run = g.overclock
      const kick = Math.max(0, 1 - (g.tick - run.boostTick) / 58)
      whir(75 + run.pace * 4.5, run.flight ? 0.008 : 0.033, bank * 0.48)
      coil(480 + run.pace * 17, run.flight ? 0 : 0.075, bank * 0.6)
      surge(400 + kick * 1510, 0.08 + kick * 0.12, -bank * 0.44)
      flyby()
      return
    }
    if (rail >= 0) {
      // The pitch loads up on bends. Each cross tie gives the contact
      // noise a short pulse, timed in track distance rather than frames.
      const bend = Math.abs(bank)
      const rate = g.railSpeed
      const tie = (0.5 + 0.5 * Math.cos(rail * Math.PI)) ** 4
      whir(78 + 3.2 * rate + 49 * bend, 0.017 + tie * 0.008, bank * 0.4)
      coil(860 + rate * 30 + 510 * bend, 0.084 + tie * 0.115, bank * 0.5)
    } else if (tunnel) {
      const wall = gateFor(tunnel)
      const near = wall ? Math.max(0, 1 - (wall.z - g.p.z) / 11) ** 2 : 0
      const side = wall ? openings[wall.opening].x : 0
      // Sweep into the packet on its own side, then pitch the motor up
      // at the gate. The rising interval confirms the boost is armed.
      const packet = wall && tunnel.packet === tunnel.next ? wall.packet : undefined
      const approach = packet ? Math.max(0, 1 - (packet.z - g.p.z) / 14) ** 2 : 0
      const pan = packet ? Math.sign(packet.x) : side
      const charge = tunnel.armed ? 1 : tunnel.loaded ? 0.5 : 0
      const burst = tunnel.boost
      whir(108 + lift * 48 + near * 36 + burst * 94, 0.016 + burst * 0.028, bank * 0.35)
      coil(670 + lift * 480 + near * 1900, 0.065 + 0.16 * near, side * 0.66)
      flyby(392 + 196 * approach + 392 * charge, 0.026 * approach + charge * 0.017, pan * 0.7)
      surge(360 + 1260 * burst, 0.15 * burst, -bank * 0.57)
      return
    } else {
      whir()
      coil()
    }

    // The flyby and surge voices are idle between motors. Pan the Doppler
    // sweeps across the rider, except for the tug in the left channel.
    const passage = passTime(g, reduced)
    if (passage !== undefined) {
      const t = passage
      const x = t * 2 - 1
      const pan = Math.tanh(2.4 * x - g.p.x / 12)
      const peak = Math.sin(Math.PI * t) ** 2
      switch (g.level) {
        case 'tesla': {
          const release = Math.exp(-(((t - 0.82) * 18) ** 2))
          surge(1030 - 480 * pan, peak * 0.29 + 0.34 * release, pan)
          flyby(405 - 133 * pan, 0.036 * peak, pan)
          return
        }
        case 'ampere': {
          const clank = (0.5 + 0.5 * Math.cos(t * 102)) ** 6
          surge(242 + 380 * clank, peak * (0.23 + 0.46 * clank), pan)
          flyby(87 - 17 * pan, peak * 0.043, pan)
          return
        }
        case 'kepler': {
          const splash = Math.exp(-(((Math.abs(x) - 0.54) * 5.4) ** 2))
          surge(363 + 498 * splash, peak * 0.09 + splash * 0.48, pan)
          flyby(128 + 53 * peak - 21 * pan + 3 * Math.sin(t * 35), peak * 0.048, pan)
          return
        }
        case 'maxwell': {
          const beat = Math.cos(309 * t)
          const strength = peak / (1 + ((107 - t * 59 - g.p.z) / 34) ** 2)
          flyby(87 - 19 * pan + beat * 2, strength * (0.048 + 0.012 * beat), -0.62)
          surge(211 + 53 * beat, strength * 0.46, -0.62)
          return
        }
        case 'turing': {
          const close = peak ** 3
          flyby(678 - 209 * pan, close * 0.031, pan)
          surge(485 - 251 * pan, 0.63 * close, pan)
          return
        }
      }
    }
    if (!metro) {
      surge()
      flyby()
      return
    }
    // Project the rider onto the beam for the wheel beat and Doppler shift.
    // Pan in world X even when the beam approaches at an angle.
    let loudest = 0
    let pan = 0
    let radial = 0
    for (const line of metro.lines) {
      if (!line.active) continue
      const along = line.x * line.scale
      const cos = Math.cos(line.angle)
      const sin = Math.sin(line.angle)
      const dx = along * cos - g.p.x
      const dz = line.z + along * sin - g.p.z
      const offset = dx * cos + dz * sin
      const distance = Math.hypot(dx, line.y - g.p.y, dz)
      const beat = 0.85 + 0.15 * Math.cos((2 * Math.PI * offset) / (carPitch * line.scale))
      const level = beat / (1 + (distance / 21) ** 4)
      if (level <= loudest) continue
      loudest = level
      pan = dx / Math.hypot(dx, 10)
      radial = (line.direction * offset) / Math.max(distance, 1)
    }
    surge(480 - radial * 230, loudest * 0.215, pan)
    flyby(296 / (1 + 0.26 * radial), loudest * 0.027, pan)
  }

  function stop() {
    const now = ctx.currentTime
    mix.gain.setTargetAtTime(0, now, 0.009)
    noise.stop(now + 0.06)
    motor.stop(now + 0.06)
    turbine.stop(now + 0.06)
  }
  return { update, stop }
}
