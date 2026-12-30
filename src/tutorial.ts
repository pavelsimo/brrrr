import { eyeClose } from './boss.ts'
import { highway, path } from './course.ts'
import type { Game, Input } from './sim.ts'

const [bus, link, link2] = highway
const practiceDecks = [bus, link, link2]

// Ease off over the last few metres so the player can read the next cue at the lip.
function approachEdge(distance: number) {
  // Map the last five metres to the active range above the stick dead zone.
  return Math.min(1, Math.max(0, 0.2 + 0.8 * (distance / 5)))
}

export class Tutorial {
  stage: 'rings' | 'turn' | 'rail' | 'launch' | 'gather' | 'pop' | 'dome' | 'lift' | 'stomp' | 'finish' =
    'rings'
  popped = false
  private game?: Game
  private queuedJump = false
  private target?: number
  private startedGather = false
  private pendingStomp = false

  prepare(g: Game) {
    // Keep the practice lane clear. Replace the arrays on this run only,
    // since items initially points at the shared Hopper course definition.
    this.game = g
    g.breakers.targets = []
    g.encounters.items = []
    g.encounters.bots = []
    for (const lock of g.encounters.hazards.locks) lock.broken = true
  }

  // Use the nearest live pad for both the movement cue and the world marker.
  // Like the boss's slam target, it is relative to the centre of the arena.
  get spring() {
    const g = this.game
    if (!g || this.stage !== 'stomp' || g.flight) return
    const { center, trampolines } = g.boss
    const distance = (pad: { x: number; z: number }) =>
      Math.hypot(center.x + pad.x - g.p.x, center.z + pad.z - g.p.z)
    return trampolines.sort((a, b) => distance(a) - distance(b))[0]
  }

  input(i: Input): Input {
    const g = this.game
    // Accept a jump anticipated on the last quarter of the power-up.
    // The animation still runs to completion before the wind-up starts.
    if (g?.boss.charging) {
      if (i.jump && g.boss.charge >= 0.75) this.pendingStomp = true
      return {}
    }
    // A partial push on the touch stick also applies Brake. Give deliberate
    // forward pushes enough speed to reach the deck from the first spring.
    // Letting go still stops 07 and diagonal steering stays in the player's hands.
    const { x = 0, z = 0 } = i
    if (this.stage !== 'stomp' && z > 0.3 && Math.abs(x) <= z * 0.5)
      i = { ...i, x: 0, z: 1, brake: z >= 0.55 && i.brake }
    if (this.stage === 'turn' && x < -0.3 && Math.abs(z) <= -x * 0.5) i = { ...i, x: -1, z: 0 }
    if (g && this.stage === 'turn' && (g.ground === 'deck' || g.ground === 'spindle')) {
      // The deck keeps rotating while a player reads. Aim a left turn at
      // the rail mouth even if the deck has carried 07 past it.
      if ((i.x ?? 0) < -0.2 && (i.z ?? 0) >= 0)
        return { ...i, z: Math.max(-1, Math.min(1, (path[0].z - g.p.z) / 3)) }
      return { ...i, z: Math.min(i.z ?? 0, approachEdge(15 - g.p.z)) }
    }
    if (g && this.stage === 'launch' && ['02', '06'].includes(g.ground)) {
      // A held lean from the rail can carry 07 off this tiny roof. Accept
      // anything in the forward half of the stick for the catapult.
      return { ...i, x: 0, z: (i.z ?? 0) > 0.2 ? 1 : 0 }
    }
    if (g && (this.stage === 'gather' || this.stage === 'pop')) {
      const deck = practiceDecks.find((s) => s.id === g.ground)
      if (deck) {
        const edge = deck.z + deck.d! / 2
        // A single Jump also supplies the run-up. Keep steering and Gather live.
        if (i.jump && deck !== link2) this.queuedJump = true
        if ((i.z ?? 0) < 0 || i.brake) this.queuedJump = false
        if (this.queuedJump) {
          const jump = g.p.z >= edge - 3.5
          if (jump) {
            this.queuedJump = false
            this.target = deck === bus ? link.z : link2.z
          }
          return { ...i, z: 1, jump, jumpHeld: true }
        }
        return { ...i, z: Math.min(i.z ?? 0, approachEdge(edge - 0.5 - g.p.z)) }
      }
      if (this.target !== undefined && (i.z ?? 0) >= 0)
        return { ...i, jumpHeld: true, z: approachEdge(this.target - g.p.z) }
    }
    if (this.stage === 'lift') return { z: 1 }
    if (this.stage === 'rail') return { x: i.x ?? 0, z: i.z ?? 0 }
    if (g && this.stage === 'stomp' && !g.boss.defeated) {
      // Buffer a tap during the wind-up so even a short jump comes down
      // after the eye opens. Steering and the actual hit test stay live.
      if (g.boss.phase < 24 && i.jump && g.ground) this.pendingStomp = true
      if (this.pendingStomp) {
        this.pendingStomp = g.boss.phase < 24
        return { ...i, jump: !this.pendingStomp }
      }
      // The recovery spring retracts quickly. Let a partial touch drag
      // reach it without the stick's automatic brake slowing the run.
      const strength = Math.hypot(x, z)
      if (g.ground && i.brake && strength > 0.3 && strength < 0.55 && this.spring)
        return { ...i, x: x / strength, z: z / strength, brake: false }
    }
    return i
  }

  update(g: Game) {
    this.game = g
    if (g.ground) this.target = undefined
    else this.queuedJump = false
    // Keep tutorial forgiving: if the player falls, restore full awake warp at the lip.
    if (g.events.some((e) => e.type === 'recover')) {
      g.lanes = Math.max(g.lanes, g.awake)
      // An early turn can fall before the deck. Back on the runway, run again.
      if (g.anchor.id === 'runway') this.stage = 'rings'
    }
    // Recognize the landing itself, including early turns and alternate routes.
    // The guard rails only act on solid ground. Air control stays live.
    if (['rings', 'turn', 'rail', 'launch'].includes(this.stage)) {
      if (g.rail >= 0) this.stage = 'rail'
      else if (['02', '06', '04'].includes(g.ground) || g.ride) this.stage = 'launch'
      // The tunnel exit can cross the highway lip mid-jump. Wait until
      // landing so the first prompted tap can actually start the run-up.
      else if (g.ground && g.p.z > 40 && g.p.y >= 13) this.stage = 'gather'
      else if (g.p.z >= 9.5 && g.p.y > 1.5 && !g.railExit && g.p.z < 25) this.stage = 'turn'
    }
    g.practicingFormation = this.stage === 'gather' || this.stage === 'pop'
    switch (this.stage) {
      case 'gather':
      case 'pop': {
        // Accept either order. A player who jumped first can still Gather and
        // fire the Pop where they landed, without being sent back mid-jump.
        if (g.events.some((e) => e.type === 'warpPop')) this.popped = true
        if (g.gathering) this.startedGather = true
        if (!g.ground) break
        const deck = practiceDecks.find((s) => s.id === g.ground)
        if (deck && g.anchor.id !== deck.id) g.anchor = { ...deck }
        if (g.p.z >= link.z - link.d! / 2 && (this.popped || g.gathering)) this.stage = 'pop'
        if (this.popped && g.p.z >= link2.z - link2.d! / 2) this.stage = 'dome'
        break
      }
      case 'dome': {
        // Warp cleanly to the boss lift with a full 32-thread warp for a one-hit showdown.
        g.lanes = g.awake = 32
        const c = g.course.elevator
        // Leave room behind 07 for a reachable spring after a missed dive.
        g.p = { x: c.x, y: c.y, z: c.z - 1 }
        g.v = { x: 0, y: 0, z: 0 }
        g.land(c)
        g.boss.spec = { ...g.boss.spec, hp: 1 }
        this.stage = 'lift'
        break
      }
      case 'lift':
        if (g.boss.age > 0) this.stage = 'stomp'
        break
      case 'stomp':
        if (g.boss.clear) this.stage = 'finish'
        break
    }
  }

  prompt(
    pad: boolean,
    jump: string,
    gather: string,
    gathered = false,
    holdGather = false,
    overheated = false,
  ): [number, string, string, string] {
    const g = this.game
    const up = pad ? 'Stick ↑' : 'W / ↑'
    const left = pad ? 'Stick ←' : 'A / ←'
    const right = pad ? 'Stick →' : 'D / →'
    const move = pad ? 'Stick' : 'WASD'
    const pull = (holdGather ? 'Hold ' : 'Tap ') + gather
    const spread = holdGather ? 'Release ' + gather : 'Tap ' + (gather === 'Gather' ? 'Blast' : gather)
    const step = this.stage === 'gather' ? 4 : 5
    if (this.queuedJump || this.target !== undefined) {
      const dx = g ? link.x - g.p.x : 0
      if (Math.abs(dx) > 1)
        return [step, dx < 0 ? left : right, 'Line up with the deck', 'Steer toward the middle as you land.']
      return [
        step,
        '✓',
        this.queuedJump ? 'Running up to the edge' : 'On course',
        gathered ? 'Stay gathered until you land.' : 'You can steer in the air.',
      ]
    }
    if (overheated && (this.stage === 'gather' || this.stage === 'pop'))
      return [step, spread, 'Too hot!', 'Spread to fire Warp Pop and save your threads.']
    switch (this.stage) {
      case 'rings':
        return [
          1,
          up,
          'Run through the gold rings',
          g?.recoveries
            ? 'Run straight ahead. The spring launches you.'
            : 'You’re 07. Each ring wakes four more threads.',
        ]
      case 'turn':
        return [2, left, 'Turn left onto the mint rail', 'Follow the mint arrows. The rail catches you.']
      case 'rail': {
        const bank = g?.nextBank
        if (bank)
          return [
            2,
            bank.side < 0 ? left : right,
            'Lean with the arrows',
            'Left, right, left. Each lean adds speed.',
          ]
        return [3, up, 'Hold forward to launch', 'Stay forward as you land on the launch pad.']
      }
      case 'launch':
        if (g?.ride || g?.ground === '04')
          return [3, up, 'Keep running forward', 'Head for the gold ring on the highway.']
        return [3, up, 'Hold forward to launch', 'The pad flings you across the rooftops.']
      case 'gather':
        if (this.popped)
          return [4, jump, 'Jump to the narrow deck', 'Warp Pop complete! Tap once for a practice jump.']
        if (gathered)
          return [4, jump, 'Jump to the narrow deck', 'In practice, one tap also gives you a run-up.']
        if (this.startedGather)
          return [4, pull, 'Gather again', 'Stay together until the ring around 07 turns gold.']
        if (g?.ground && g.p.z >= link.z - link.d! / 2)
          return [4, pull, 'Gather on this deck', 'Pull everyone in to charge a Warp Pop.']
        return [4, pull, 'Gather before you jump', 'Pull your crew close, then press ' + jump + ' to cross.']
      case 'pop':
        if (this.popped)
          return [5, jump, 'Warp Pop! Jump again', 'Use the burst of speed to clear the second gap.']
        if (!gathered) return [5, pull, 'Gather again', 'Wait for the ring around 07 to turn gold.']
        if (g?.practicingFormation && !g.coherence.popReady)
          return [5, holdGather ? pull : '…', 'Keep charging', 'Wait for the ring around 07 to turn gold.']
        return [
          5,
          spread,
          'Spread for a Warp Pop',
          'Gold means ready. Spread, then press ' + jump + ' to cross.',
        ]
      case 'dome':
      case 'lift':
        return [6, '✓', 'Next up, Deadlock', 'Jump straight up as he dives. One stomp wins.']
      case 'stomp': {
        const boss = g?.boss
        if (!g || !boss?.active)
          return [6, move, 'Run onto a gold spring', 'It bounces you onto the open eye.']
        if (boss.defeated) return [6, up, 'Deadlock down!', 'Run straight through the gate as it opens.']
        if (g.flight) return [6, '✓', 'Spring caught!', 'The spring sends you straight onto the eye.']
        if (g.eyeLanding?.hit) return [6, '✓', 'Right on target!', 'Hold steady to stomp the cyan eye.']
        if (this.pendingStomp || (!g.ground && boss.phase < boss.slamTick))
          return [6, move, 'Aim for the eye', 'Stay over the centre of the circle.']
        if (boss.phase > eyeClose)
          return [6, '…', 'Get ready for the dive', 'Stand still. Jump straight up when he dives.']
        if (boss.phase < boss.slamTick)
          return [6, jump, 'Jump straight up now!', 'Land on the cyan eye to beat Deadlock.']
        const spring = this.spring
        if (spring) {
          const dx = boss.center.x + spring.x - g.p.x
          const dz = boss.center.z + spring.z - g.p.z
          const key =
            Math.abs(dx) > 2 * Math.abs(dz)
              ? dx < 0
                ? left
                : right
              : Math.abs(dz) > 2 * Math.abs(dx)
                ? dz > 0
                  ? up
                  : pad
                    ? 'Stick ↓'
                    : 'S / ↓'
                : move
          return [6, key, 'Run onto a gold spring', 'It bounces you onto the open eye.']
        }
        return [6, jump, 'Jump onto the cyan eye', 'Missed it? Stand still for the next dive.']
      }
      case 'finish':
        return [7, up, 'Cross the finish line!', 'Run through the gold gate to finish.']
    }
  }
}
