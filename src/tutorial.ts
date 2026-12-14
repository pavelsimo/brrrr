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
      case 'rail':
      case 'bounce':
        return {}
      case 'jump':
        return forward && i.jump ? { z: 1, jump: true } : undefined
      case 'air':
        return { z: 1 }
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
        const c = g.boss.center
        g.p = { x: c.x, y: c.y, z: c.z - 11 }
        g.v = { x: 0, y: 0, z: 0 }
        g.ground = 'dome'
        g.boss.spec = { ...g.boss.spec, hp: 1 }
        this.stage = 'approach'
        break
      }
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

  prompt(pad: boolean, jump: string, gather: string): [number, string, string, string] {
    const up = pad ? 'Stick ↑' : 'W'
    const left = pad ? 'Stick ←' : 'A / ←'
    switch (this.stage) {
      case 'rings':
        return [
          1,
          pad ? up : 'W / ↑',
          'Hold forward through the rings',
          'You’re 07. Each ring wakes four more robots. Aim for 32 lanes.',
        ]
      case 'turn':
        return [
          2,
          left,
          'Turn left onto the mint rail',
          'Let go of forward and hold left. The rail will carry you up.',
        ]
      case 'rail':
        return [2, '✓', 'Riding the rail', 'The rail gathers your pack. Dock this way to protect four lanes.']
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
          'Keep holding forward and tap Jump. A wide pack runs faster.',
        ]
      case 'air':
      case 'gather':
        return [
          this.second ? 5 : 4,
          up + ' + ' + gather,
          'Hold Gather until you land',
          'Red robots will miss the landing. Pull them in with Gather.',
        ]
      case 'spread':
        return [
          5,
          up,
          'Release ' + gather + ' and run forward',
          'All 32 landed! Spread out to build speed for the next jump.',
        ]
      case 'dome':
        return [
          6,
          up,
          'Release ' + gather + ' and head to the boss',
          'Two clean jumps! Hold forward to skip ahead to the dome.',
        ]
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
          'Your score is lanes delivered per second. More lanes and less time win.',
        ]
    }
  }
}
