import type { Game, Input } from './sim.ts'

// Real-time safe playground tutorial: zero frozen-time midair QTEs.
// Players feel real momentum, Gather, Warp Pop release boost, and a live stomp.
export class Tutorial {
  stage: 'rings' | 'turn' | 'rail' | 'launch' | 'gather' | 'pop' | 'dome' | 'lift' | 'stomp' | 'finish' =
    'rings'
  second = false
  popped = false

  input(i: Input): Input {
    // Always run in real time — never freeze the player in midair!
    if (this.stage === 'gather' || this.stage === 'pop') return { ...i, jumpHeld: true }
    if (this.stage === 'lift') return { z: 1 }
    if (this.stage === 'rail') return { x: i.x ?? 0, z: i.z ?? 0 }
    return i
  }

  update(g: Game) {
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
    const stop = (z: number) => {
      if (g.p.z > z) {
        g.p.z = z
        g.v.z = Math.min(0, g.v.z)
      }
    }
    switch (this.stage) {
      case 'turn':
        if (g.ground === 'deck' || g.ground === 'spindle') stop(15)
        break
      case 'gather':
      case 'pop': {
        if (this.stage === 'pop' && g.events.some((e) => e.type === 'warpPop')) this.popped = true
        if (this.stage === 'gather' && g.ground === 'link' && g.gathering && g.tight >= 0.8) {
          this.second = true
          this.stage = 'pop'
        }
        if (this.stage === 'pop' && this.popped && (g.ground === 'link2' || g.p.z >= 73)) {
          this.stage = 'dome'
          break
        }
        // Repeat a missed exercise from a safe run-up, even if an alternate
        // route or a long jump skipped its landing.
        if (
          g.events.some((e) => e.type === 'recover') ||
          (g.p.z >= 69 && !this.popped) ||
          (g.ground === 'link' && this.stage === 'gather')
        ) {
          const deck = g.course.terrain.find((s) => s.id === (this.second ? 'link' : 'bus'))!
          g.anchor = { ...deck }
          g.recover()
          this.popped = false
        }
        if (g.ground === 'bus') stop(52.5)
        if (g.ground === 'link') stop(64)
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
        return [
          4,
          gathered ? jump : pull,
          gathered ? 'Jump onto the narrow deck!' : 'Pull everyone in before you jump',
          'Gather to fit on narrow decks. Watch the ring around 07 fill up.',
        ]
      case 'pop':
        return [
          5,
          this.popped ? jump : gathered ? spread : pull,
          this.popped
            ? 'Warp Pop! Clear the next gap'
            : gathered
              ? 'Fire when the ring turns gold'
              : 'Gather to charge the ring',
          'Warp Pop blasts nearby bots and boosts your speed.',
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
          'The spring launches you onto the cyan eye. Avoid the shell!',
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
