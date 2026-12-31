import { wave } from './mirage.ts'
import { volleyParryTicks } from './counterplay.ts'
import { floorState } from './panic.ts'
import type { Audio } from './audio.ts'
import { beamStart, blastTick, clamp, lockTick, reveal, shuffled } from './boss.ts'
import { HZ } from './course.ts'
import { airBuffer } from './race-audio.ts'
import type { Game } from './sim.ts'

// Only short voices, so a restart or a course change never leaves a
// motor running. The effects bus feeds the master for mute, pause and peak limiting.
function instrument(ctx: AudioContext, effects: GainNode) {
  const noise = airBuffer(ctx)
  return function play(
    wave: 'sine' | 'triangle' | 'air',
    from: number,
    to: number,
    duration: number,
    gain: number,
    pan: number,
    { delay = 0, attack = 0.003, endPan = pan } = {},
  ) {
    if (gain <= 0) return
    const at = ctx.currentTime + delay
    const end = at + duration
    const env = ctx.createGain()
    const stereo = ctx.createStereoPanner()
    const source = wave === 'air' ? new AudioBufferSourceNode(ctx, { buffer: noise }) : ctx.createOscillator()
    let pitch: AudioParam
    if (source instanceof OscillatorNode) {
      source.type = wave === 'triangle' ? 'triangle' : 'sine'
      source.connect(env)
      pitch = source.frequency
    } else {
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 0.78
      source.connect(filter).connect(env)
      pitch = filter.frequency
    }
    pitch.setValueAtTime(from, at)
    pitch.exponentialRampToValueAtTime(to, at + Math.max(attack, duration * 0.6))
    stereo.pan.setValueAtTime(pan, at)
    stereo.pan.linearRampToValueAtTime(endPan, end)
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(gain, at + attack)
    env.gain.exponentialRampToValueAtTime(gain * 0.035, end - 0.008)
    env.gain.linearRampToValueAtTime(0, end)
    env.connect(stereo).connect(effects)
    if (source instanceof OscillatorNode) source.start(at)
    else source.start(at, at % 1.5)
    source.stop(end)
  }
}

const instruments = new WeakMap<GainNode, ReturnType<typeof instrument>>()

export function battleSound(audio: Audio, game: Game) {
  const { ctx, effects } = audio
  const { boss: b, level } = game
  if (!ctx || !effects || audio.muted || !game.tick || !b.active) return
  let play = instruments.get(effects)
  if (!play) {
    play = instrument(ctx, effects)
    instruments.set(effects, play)
  }
  if (b.charging) {
    // Short, rising pulses converge from the two banks of hardware.
    const tick = b.introAge - 1
    if (tick % (HZ / 2) === 0) {
      const pitch = 98 * 2 ** (2 * b.charge)
      for (const side of [-1, 1]) {
        const sweep = { attack: 0.26, endPan: 0 }
        play('sine', pitch, pitch * 1.5, 0.46, 0.055, side, sweep)
        play('air', pitch * 2, pitch * 6, 0.44, 0.05, side, sweep)
      }
    }
    return
  }
  if (b.age === 1) play('triangle', 784, 392, 0.22, 0.09, 0)
  // Floor kernels tick up through the warning, then discharge.
  const floor = floorState(b)
  if (floor) {
    if (!floor.live && b.age % (floor.warn > 0.6 ? 12 : 24) === 0)
      play('sine', 440 + 500 * floor.warn, 520 + 600 * floor.warn, 0.08, 0.05, 0)
    if (floor.live && floor.burn === 0) {
      play('sine', 130, 38, 0.46, 0.18, 0)
      play('air', 2600, 160, 0.44, 0.3, 0)
    }
  }
  const t = b.phase
  const x = game.p.x - b.center.x
  const z = game.p.z - b.center.z
  const pan = (worldX: number) => Math.tanh((worldX - x * 0.4) / 7)
  const contact = b.replyTicks ? 0 : pan(b.impact.x)
  // Warn from the side that will be hit. Keep simultaneous impacts quieter
  // than the pitched reply of a successful parry.
  for (const shot of b.volley) {
    const ticks = shot.land - t
    const side = pan(shot.x)
    if (ticks === volleyParryTicks) {
      play('air', 330, 2110, 0.48, 0.074, pan(shot.fromX), { attack: 0.4, endPan: side })
    }
    if (ticks === 0 && !shot.parried) {
      play('triangle', 117, 41, 0.18, 0.057, side)
      play('air', 1900, 320, 0.24, 0.091, side)
    }
  }
  if (b.lastParry === b.age) {
    play('air', 5400, 240, 0.14, 0.3, pan(x))
    for (const [i, hz] of [784, 1175, 1568].entries())
      play('sine', hz * 0.92, hz, 0.43, 0.115, pan(x), { delay: i * 0.04, endPan: 0 })
  } else if (b.lastEvade === b.age) {
    play('air', 810, 4100, 0.18, 0.15, pan(x - game.v.x), { attack: 0.042, endPan: pan(x + game.v.x) })
  }

  // Pan the reply from the target to the visor.
  if (b.contactAge < 0) {
    if (b.age === b.lastHit) {
      const flight = b.replyTicks / HZ
      const sweep = { attack: flight * 0.65, endPan: 0 }
      play('triangle', 254, 1175, flight, 0.086, pan(b.impact.x), sweep)
      play('air', 620, 4800, flight, 0.22, pan(b.impact.x), sweep)
    }
    return
  }

  for (const { type } of game.events) {
    if (type === 'crash') play('air', 4400, 340, 0.26, 0.26, pan(x))
    if (type !== 'strike') continue
    // Keep the existing pitched hit confirmation above a short, dry crack
    // and the slower resonances of the material that broke.
    play('air', 2200, 410, 0.14, 0.16, contact)
    if (level === 'ampere' || level === 'hopper' || level === 'pascal') {
      const steel = level === 'ampere' ? 225 : level === 'hopper' ? 330 : 494
      play('sine', 116, 41, 0.36, 0.16, contact)
      play('triangle', steel, steel * 0.91, 0.32, 0.077, contact, { delay: 0.012 })
      play('sine', steel * 3.17, steel * 3.1, 0.47, 0.055, contact, { delay: 0.035 })
      if (level === 'ampere' && !b.defeated) {
        // Follow the detached fist along the player's actual ram vector.
        const speed = Math.hypot(b.ram.x, b.ram.z)
        const endPan = pan(b.impact.x + (7.7 * b.ram.x) / Math.max(1, speed))
        play('air', 1760, 350, 0.42, 0.17, contact, { attack: 0.073, endPan })
      }
    } else if (level === 'kepler' || level === 'turing' || level === 'rubin') {
      const pitch = level === 'kepler' ? 659 : level === 'turing' ? 784 : 587
      for (const [i, ratio] of [1, 1.5, 2.03, 2.5].entries()) {
        const hz = pitch * ratio
        play('sine', hz, hz * 0.99, 0.47 - i * 0.06, 0.068 / (1 + i * 0.45), contact, {
          delay: 0.018 + i * i * 0.014,
          endPan: i % 2 ? 0.94 : -0.94,
        })
      }
    } else if (level === 'volta') {
      for (let i = 0; i < 3; i++)
        play('triangle', 1730 - 312 * i, 114, 0.085, 0.072, (i - 1) * 0.6, { delay: i * 0.043 })
    } else if (level === 'maxwell') {
      play('air', 630, 2600, 0.36, 0.27, contact, { attack: 0.052 })
    }
  }

  if (b.lastBlast === b.age) {
    const side = pan(b.blast.x)
    play('sine', 142, 36, 0.53, 0.17, side)
    play('air', 1360, 110, 0.58, 0.38, side, { delay: 0.025 })
  }

  if (b.defeated) {
    // Match the lift and second flash in guardianRig, including Volta's
    // shorter collapse. Leave the existing clear arpeggio room to enter.
    const burst = Math.round(b.collapseTicks * 0.55)
    if (b.contactAge === 0) {
      const attack = burst / HZ
      play('air', 170, 3350, attack + 0.042, 0.19, contact, { attack, endPan: 0 })
      play('sine', 98, 784, attack + 0.042, 0.059, contact, { attack, endPan: 0 })
    }
    if (b.contactAge === burst) {
      play('sine', 122, 34, 0.64, 0.21, 0)
      for (const side of [-1, 1]) {
        play('air', 2450, 190, 0.52, 0.26, 0, { delay: side < 0 ? 0 : 0.019, endPan: side })
        play('triangle', 392, 98 + side, 0.39, 0.059, side * 0.43)
      }
    }
    return
  }

  // During Panic the normal attack clock can be parked on a cue for many ticks.
  if (b.act === 2 || b.switching || b.resting) return
  if (b.sealed) {
    const { age } = wave(b, b.crossed)
    if (age === -60) play('triangle', 110, 880, 0.54, 0.09, 0, { attack: 0.46 })
    if (age === 0) {
      play('sine', 175, 36, 0.72, 0.21, 0)
      for (const side of [-1, 1]) play('air', 3800, 180, 0.87, 0.21, 0, { endPan: side })
    }
  }
  switch (level) {
    case 'tesla':
      if (b.chargeTicks === 1) play('sine', 220, 880, 0.35, 0.08, pan(b.socket.x))
      break
    case 'fermi':
    case 'ada': {
      const hz = level === 'fermi' ? [349, 440, 523, 698][b.hits] : b.socket.high ? 1047 : 523
      if (t === 1 || t === 30 || t === 180) play('sine', hz, hz, 0.38, 0.08, pan(b.socket.x))
      break
    }
    case 'rubin': {
      const ring = b.hoop
      const hz = ring.high ? 784 : 392
      if (t === 39) play('sine', hz / 3, hz, 0.52, 0.046, pan(ring.x), { attack: 0.42 })
      if (t >= 90 && (t - 90) % 23 === 0) {
        const near = clamp(1 - Math.abs(ring.z - z) / 13)
        play('air', hz, hz * 2, 0.26, 0.08 + near * 0.17, pan(ring.x), { attack: 0.08 })
      }
      break
    }
    case 'hopper': {
      if (b.wheel) {
        const { age, x: wx, returned } = b.wheel
        const side = pan(wx)
        if (age === 36) play('triangle', 57, 341, 0.53, 0.103, side, { attack: 0.4 })
        if (age === 96) play('air', 2600, 360, 0.46, 0.24, side, { endPan: pan(x) })
        if (b.lastParry === b.age) play('triangle', 155, 1400, 0.38, 0.13, side, { endPan: 0 })
        if (!returned && (age === 145 || age === 192)) {
          play('sine', 133, 34, 0.35, 0.19, side)
          play('air', 3000, 270, 0.22, 0.24, side)
          play('triangle', 393, 347, 0.36, 0.095, side)
        }
        break
      }
      const side = pan(b.slam.x)
      if (b.hits === 1 && t === 58) {
        play('air', 950, 2700, 0.53, 0.34, -side, { attack: 0.17, endPan: side })
        play('triangle', 172, 65, 0.52, 0.093, -side, { attack: 0.12, endPan: side })
      }
      if (b.hits === 2 && t === 19) play('sine', 96, 698, 0.56, 0.091, 0, { attack: 0.46, endPan: side })
      if (t === b.slamTick - 60) play('air', 2240, 480, 0.55, 0.39, 0, { attack: 0.48, endPan: side })
      if (t === b.slamTick) {
        play('sine', 148, 32, 0.47, 0.22, side)
        play('air', 2200, 130, 0.39, 0.44, side)
        play('triangle', 184, 70, 0.32, 0.12, side, { delay: 0.058 })
      }
      if (t === b.slamTick + 34 || t === b.slamTick + 124) play('sine', 660, 988, 0.23, 0.058, pan(b.slam.x))
      break
    }
    case 'volta': {
      if (b.caught) {
        const age = b.age - b.caught
        if (age % (age > 125 ? 12 : 24) === 0) {
          const hz = 196 * 2 ** (age / 100)
          play('triangle', hz, hz * 1.45, 0.17, 0.063, pan(x))
        }
      } else if (t === 72) {
        play('triangle', 1175, 185, 0.31, 0.081, pan(b.bolt.x))
        play('air', 4100, 680, 0.42, 0.24, pan(b.bolt.x))
      }
      break
    }
    case 'ampere': {
      if (game.mega && t % 18 === 0) {
        const speed = clamp(Math.hypot(game.v.x, game.v.z) / 14)
        play('triangle', 76 + 42 * speed, 59, 0.21, 0.065 * speed, pan(x), { attack: 0.035 })
      }
      break
    }
    case 'blackwell': {
      const left = blastTick - t
      const side = pan(b.lock.x)
      if (t > 0 && t < lockTick && (lockTick - t) % 45 === 0) {
        const aligned = b.targetedTower >= 0
        play('sine', 740, 988, 0.093, 0.052, side)
        if (aligned) play('sine', 1480, 1480, 0.12, 0.046, side, { delay: 0.055 })
      }
      if (t >= lockTick && left % (left > 48 ? 24 : 12) === 0) play('triangle', 988, 1480, 0.09, 0.073, side)
      if (left === 42) play('air', 430, 4600, 0.38, 0.23, side, { attack: 0.34 })
      break
    }
    case 'maxwell':
    case 'pascal': {
      if (b.launched === b.age) {
        play('triangle', 240, 56, 0.18, 0.12, pan(x))
        play('air', 620, 3300, 0.33, 0.26, pan(x), { attack: 0.066, endPan: pan(b.piston.x) })
      }
      if (t >= beamStart && (t - beamStart) % 18 === 0) {
        const pair = b.crossfire
        for (let i = 0; i < (pair ? 2 : 1); i++) {
          if (b.crossed & (1 << i)) continue
          const sideways = (b.beamAxis === 'x') !== !!i
          const front = i ? b.crossFront : b.front
          const near = clamp(1 - Math.abs(front - (sideways ? x : z)) / 13)
          play('air', 290 + 970 * near, 180, 0.32, 0.12 + 0.21 * near, sideways ? pan(front) : 0, {
            attack: 0.083,
          })
        }
      }
      break
    }
    case 'turing': {
      if (t === shuffled - 42) play('air', 570, 3600, 0.35, 0.19, 0, { attack: 0.31 })
      if (t === shuffled) {
        play('sine', 155, 44, 0.21, 0.12, 0)
        for (const side of [-0.78, 0.78]) play('air', 2700, 350, 0.24, 0.13, side)
      }
      if (t === 36 || t === 81) play('sine', 988, 1319, 0.29, 0.056, pan(b.moth(b.real).x))
      if (t >= reveal && t < shuffled && (t - reveal) % 21 === 0) {
        const side = pan(b.moth(b.real).x)
        play('air', 2160, 660, 0.19, 0.16, side, { attack: 0.047 })
        play('sine', 660, 494, 0.14, 0.034, side)
      }
      break
    }
  }
}
