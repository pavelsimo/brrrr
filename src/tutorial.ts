import type { Game, Input } from './sim.ts'

// Only advance the simulation while the player is doing the requested action.
// Waiting at a lip or in midair preserves momentum, right down to the tick.
export class Tutorial {
  stage:
    | 'rings'
    | 'turn'
    | 'rail'
    | 'launch'
    | 'jump'
    | 'air'
    | 'gather'
    | 'spread'
    | 'dome'
    | 'lift'
    | 'approach'
    | 'stomp'
    | 'bounce'
    | 'finish' = 'rings'
  second = false

  input(i: Input): Input | undefined {
    const forward = (i.z ?? 0) > 0.4
    switch (this.stage) {
      case 'rings':
      case 'launch':
      case 'approach':
      case 'finish':
        return forward ? { z: 1 } : undefined
      case 'turn':
        return (i.x ?? 0) < -0.4 ? { x: -1 } : undefined
      case 'lift':
        return { z: 1 }
      case 'rail':
      case 'bounce':
        return {}
      case 'jump':
        return forward && i.jump ? { z: 1, jump: true, gather: i.gather } : undefined
      case 'air':
        return { z: 1, gather: i.gather }
      case 'gather':
        return forward && i.gather ? { z: 1, gather: true } : undefined
      case 'spread':
      case 'dome':
        return forward && !i.gather ? { z: 1 } : undefined
      case 'stomp':
        return !forward && i.jump ? { jump: true } : undefined
    }
  }

  update(g: Game) {
    switch (this.stage) {
      case 'rings':
        if (g.ground === 'deck' && g.p.z >= 13.3) this.stage = 'turn'
        break
      case 'turn':
        if (g.rail >= 0) this.stage = 'rail'
        break
      case 'rail':
        if (g.ground === '02') this.stage = 'launch'
        break
      case 'launch':
      case 'spread':
        if (g.p.z >= (this.second ? 66 : 54)) this.stage = 'jump'
        break
      case 'jump':
        this.stage = 'air'
        break
      case 'air':
        if (g.v.y <= 0) this.stage = 'gather'
        break
      case 'gather':
        if (g.ground === 'link') {
          this.second = true
          this.stage = 'spread'
        } else if (g.ground === 'link2') this.stage = 'dome'
        break
      case 'dome': {
        // Skip the rest of the course and play one real dive, stomp and exit.
        const c = g.course.elevator
        g.p = { x: c.x, y: c.y, z: c.z - 6 }
        g.v = { x: 0, y: 0, z: 0 }
        g.land(c)
        g.boss.spec = { ...g.boss.spec, hp: 1 }
        this.stage = 'lift'
        break
      }
      case 'lift':
        if (g.boss.active) this.stage = 'approach'
        break
      case 'approach':
        if (g.boss.phase >= 72) this.stage = 'stomp'
        break
      case 'stomp':
        this.stage = 'bounce'
        break
      case 'bounce':
        if (g.boss.clear) this.stage = 'finish'
        break
    }
  }

  prompt(pad: boolean, jump: string, gather: string, gathered = false): [number, string, string, string] {
    const spread = gather === 'Gather' ? 'Spread' : gather
    const up = pad ? 'Stick ↑' : 'W'
    const left = pad ? 'Stick ←' : 'A / ←'
    switch (this.stage) {
      case 'rings':
        return [
          1,
          pad ? up : 'W / ↑',
          'Hold forward through the rings',
          'You’re Thread 07. Each ring wakes four friends. 32 threads make a warp.',
        ]
      case 'turn':
        return [
          2,
          left,
          'Turn left onto the mint rail',
          'Let go of forward and hold left. The rail will carry you up.',
        ]
      case 'rail':
        return [
          2,
          '✓',
          'Riding the rail',
          'The rail gathers your pack. Dock this way to protect four threads.',
        ]
      case 'launch':
        return [
          3,
          up,
          'Hold forward to launch',
          'Keep going for the last ring. If you fall, you return to a checkpoint.',
        ]
      case 'jump':
        return [
          this.second ? 5 : 4,
          up + ' + ' + jump,
          this.second ? 'Jump the second gap' : 'Jump at the edge',
          'Keep moving forward. You can toggle Gather before jumping or in the air.',
        ]
      case 'air':
      case 'gather':
        return [
          this.second ? 5 : 4,
          gathered ? up : up + ' + ' + gather,
          gathered ? 'Stay gathered until you land' : 'Tap ' + gather + ' to pull everyone in',
          'One tap keeps Gather on. At seven seconds you start losing threads.',
        ]
      case 'spread':
        return [
          5,
          up,
          gathered ? 'Tap ' + spread + ' and run forward' : 'Run forward',
          'All 32 landed! Spread out to recharge coherence twice as fast.',
        ]
      case 'dome':
        return [
          6,
          up,
          gathered ? 'Tap ' + spread + ' and head to the boss' : 'Head to the boss',
          'Two clean jumps! Hold forward to skip ahead to the dome.',
        ]
      case 'lift':
        return [6, '↑', 'Riding the arena lift', 'Deadlock will aim at you when the lift docks.']
      case 'approach':
        return [6, up, 'Run toward Deadlock', 'Watch for the red circle on the floor.']
      case 'stomp':
        return [
          6,
          jump,
          'Let go of forward and jump',
          'Land on the open eye. One stomp here, three in a full run.',
        ]
      case 'bounce':
        return [6, '✓', 'Feet first on the eye', 'Defeat the boss to open the gold gate.']
      case 'finish':
        return [
          7,
          up,
          'Run through the gold gate',
          'Your score is threads delivered per second. Bring everyone home.',
        ]
    }
  }
}
