import { highway } from './course.ts'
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

  input(i: Input): Input {
    const g = this.game
    if (g && this.stage === 'turn' && (g.ground === 'deck' || g.ground === 'spindle'))
      return { ...i, z: Math.min(i.z ?? 0, approachEdge(15 - g.p.z)) }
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
      else if (g.ground === 'bus' || (g.p.z > 40 && g.p.y >= 13)) this.stage = 'gather'
      else if (g.p.z >= 9.5 && g.p.y > 1.5 && !g.railExit && g.p.z < 25) this.stage = 'turn'
    }
    g.practicingFormation = this.stage === 'gather' || this.stage === 'pop'
    switch (this.stage) {
      case 'gather':
      case 'pop': {
        // Accept either order. A player who jumped first can still Gather and
        // fire the Pop where they landed, without being sent back mid-jump.
        if (g.events.some((e) => e.type === 'warpPop')) this.popped = true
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
        g.p = { x: c.x, y: c.y, z: c.z - 5 }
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
    const up = pad ? 'Stick ↑' : 'W'
    const left = pad ? 'Stick ←' : 'A / ←'
    const pull = (holdGather ? 'Hold ' : 'Tap ') + gather
    const spread = holdGather ? 'Release ' + gather : 'Tap ' + (gather === 'Gather' ? 'Blast' : gather)
    if (this.queuedJump || this.target !== undefined)
      return [
        this.stage === 'gather' ? 4 : 5,
        '↑',
        'Crossing the gap',
        'Steer left or right to line up your landing.',
      ]
    if (overheated && (this.stage === 'gather' || this.stage === 'pop'))
      return [
        this.stage === 'gather' ? 4 : 5,
        spread,
        'Too hot!',
        'Spread to fire Warp Pop and stop losing threads.',
      ]
    switch (this.stage) {
      case 'rings':
        return [
          1,
          pad ? up : 'W / ↑',
          'Run forward through the rings',
          'You’re Thread 07. Each gold ring wakes four teammates. 32 threads make a full warp.',
        ]
      case 'turn':
        return [
          2,
          left,
          'Turn left onto the mint rail',
          'Steer left from the spinning deck to catch the PCIe Rail up to SM 02.',
        ]
      case 'rail':
        return [
          2,
          '✓',
          'Riding the rail',
          'Lean into gold arrows to build Flow speed. Rails gather your pack automatically.',
        ]
      case 'launch':
        return [
          3,
          up,
          'Launch forward to the highway',
          'Hold forward off SM 02 to catapult ahead and wake the rest of your warp.',
        ]
      case 'gather':
        if (this.game?.ground && this.game.p.z >= link.z - link.d! / 2)
          return [4, pull, 'Gather on this deck', 'Pull everyone in and keep the ring charging.']
        if (this.popped) return [4, jump, 'Jump onto the narrow deck', 'Your Warp Pop already counts.']
        return [
          4,
          gathered ? jump : pull,
          gathered ? 'Jump onto the narrow deck' : 'Gather before you jump',
          gathered
            ? 'One jump starts the run-up and clears the gap.'
            : 'Your crew slows at the edge. Gather to fit on the narrow deck.',
        ]
      case 'pop':
        if (this.game?.practicingFormation && !this.popped && gathered && !this.game.coherence.popReady)
          return [5, '…', 'Keep charging', 'Wait for the ring around 07 to turn gold.']
        return [
          5,
          this.popped ? jump : gathered ? spread : pull,
          this.popped
            ? 'Warp Pop! Clear the next gap'
            : gathered
              ? 'Fire when the ring turns gold'
              : 'Gather to charge the ring',
          this.popped
            ? 'One jump clears the gap. Your crew is safe here.'
            : 'Spread when the ring turns gold for a burst of speed.',
        ]
      case 'dome':
      case 'lift':
        return [
          6,
          '↑',
          'Launching into the Boss Dome',
          'One clean stomp defeats Deadlock here. Keep your momentum!',
        ]
      case 'stomp':
        return [
          6,
          pad ? 'Stick' : 'WASD',
          'Dodge the slam, then run onto a gold spring',
          'The spring launches you onto the cyan eye. You can also jump straight up as Deadlock dives.',
        ]
      case 'finish':
        return [
          7,
          up,
          'Sprint through the gold gate!',
          'Earn TFLOPS from speed, threads, and clean chains. Ready to race!',
        ]
    }
  }
}
