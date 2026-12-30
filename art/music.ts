// Authoring only. The game ships the two encoded loops, never the SDK or credentials.
import { execFileSync } from 'node:child_process'
import { createWriteStream, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { parseArgs } from 'node:util'
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js'

// Keep the pitch sets of score.py so pickups can play over each new arrangement.
export const cues: Record<string, [number, string, string]> = {
  tesla: [
    120,
    'C major',
    'Tesla Grand Prix. A sunny, mischievous kart race across a city of circuit boards. Live Japanese arcade racing jazz fusion, bright pop melody, tight big band horns. Bouncy fingerstyle electric bass with octave pops, acoustic drum kit with a crisp snare on two and four, clean rhythm guitar chopping the offbeats, piano comping with playful passing chords. A racing groove with a relaxed bounce.',
  ],
  hopper: [
    124,
    'C major',
    'Arcade funk with popping bass, muted rhythm guitar and a nimble square-wave solo trading short phrases.',
  ],
  volta: [
    108,
    'Eb major',
    'Springy swung drums, wooden mallets and a soft electric piano skipping between the beats.',
  ],
  ampere: [
    128,
    'D major',
    [
      'Ampere — Phase Shift. Racing across moving platforms between enormous blue turbines. Effortless speed, electric and cool.',
      'Japanese arcade racing fusion meets French electro funk. A punchy four-on-the-floor kick, tight live snare and a rubbery octave bass with little slap accents.',
      'Start immediately with a catchy two-bar hook on a glassy FM synth. Bend upward into a long note, leave a gap, then answer with three clipped pixel-like plucks in stereo.',
      'Choppy clean funk guitar and electric piano ninths lock to the bass. Let the synth and guitar trade phrases like weaving between moving lanes.',
      'In the middle eight bars open the filters into a soaring half-time melody over the same driving kick. Bring back the hook with a bright horn section on the offbeats.',
      'Keep the melody clear and the groove light on its feet. No long build, EDM drop, double-time hats or piercing arcade beeps.',
    ].join(' '),
  ],
  kepler: [
    128,
    'F major',
    'Glacier Run. Bright digital racing jazz with a skipping breakbeat, rounded electric bass and a crystalline mallet synth.',
  ],
  rubin: [
    128,
    'D major',
    'Switchback Skyline. Sunlit rooftop rail race. Digital city pop and punchy jazz funk with playful syncopation, nimble electric bass, crisp live drums and a relaxed bounce.',
  ],
  fermi: [
    119,
    'F major',
    'Playful organ funk. Staggered bell chords bounce against offbeat bass and a dry pocket drum kit.',
  ],
  maxwell: [
    116,
    'Db major',
    'Industrial electro. Clanking tuned percussion locks to a gated bass riff and clipped brass.',
  ],
  pascal: [
    128,
    'Bb major',
    'Skyline Lift. Buoyant sky-high jazz funk with a light disco pulse. Piston lifts carry you up through the clouds. Crisp, warm and optimistic.',
  ],
  turing: [
    128,
    'E major',
    'Pulse Cascade. Melodic electro house meets arcade racing. Carve through neon halfpipes on a smooth four-on-the-floor groove. Playful, fluid, precise.',
  ],
  blackwell: [
    128,
    'B major',
    'Gravity Well. Heavy funk breakbeats, elastic synth bass and gritty electric guitar. Orbit a black hole, then slingshot out. Cool and slightly sinister, G sharp minor colors.',
  ],
  ada: [
    128,
    'Eb Phrygian',
    'Prism Relay. Final level before the fight with Mirage. Mortal danger from the first beat. Dark orchestral cyberpunk racing score, lethal and relentless. Stay unresolved.',
  ],

  'chase-tesla': [
    // At 137 BPM each bar is within 2 ms of the Memory Wall's 1.75 s bolt interval.
    137,
    'A natural minor',
    [
      'Tesla Grand Prix: Crush Zone. A massive steel wall is inches from your heels. One mistake and it crushes the entire crew.',
      'Desperate orchestral racing thriller. Start instantly with a brutal low brass stab and a pounding double heartbeat on bass drum and floor toms.',
      'A snarling electric bass locks to a relentless staccato cello ostinato. Bass trombones and baritone sax bark a short descending warning in unison.',
      'High tremolo strings squeeze upward against the low pedal. One sharp brass accent each bar. Tight live racing drums with space for the player to hear the bolts.',
      'By bar five the warning comes twice as often. Violins climb, drums close in. Stay on a suspended dissonance right into the repeat. No relief until the player escapes.',
      'Dark, urgent and physical. No cheerful swing, victory cadence, sirens, vocals or trailer intro.',
    ].join(' '),
  ],
  'chase-ampere': [
    176,
    'D major',
    'Broad saw chords like beating wings, then a diving lead over racing breaks and a B minor pedal.',
  ],
  'chase-rubin': [
    178,
    'D major',
    'Flickering plucks dart between snare hits over a fast, nervous rolling bass line.',
  ],
  'chase-maxwell': [
    184,
    'Db major',
    'Metallic double kicks and a low syncopated brass riff, like a train bearing down.',
  ],
  'chase-turing': [
    186,
    'E major',
    'Three-note sonar bursts crowd closer together over swung, skittering drums and a relentless bass pulse.',
  ],
  'chase-blackwell': [
    182,
    'B major',
    'A descending distorted bass pulls against a frantic broken beat and high, suspended strings.',
  ],
  'chase-ada': [
    188,
    'Eb Phrygian',
    'Interlocking glass and brass sixteenths split around the octave over racing drums. Stress the flat second.',
  ],

  'boss-tesla': [
    144,
    'Gb major',
    'Short Circuit. Electric big band boss fight. Crackling electro swing with punchy live drums. Charge a socket under fire.',
  ],
  'boss-hopper': [
    128,
    'Gb major',
    'Deadlock. Stomping industrial funk with a lurching half-time feel. A giant armored crab dives and swings its claws.',
  ],
  'boss-volta': [
    150,
    'A major',
    'Arc Flash. A lightning duel. Nervous Latin jazz fusion, sharp syncopation over a steady backbeat, trading electric bolts.',
  ],
  'boss-ampere': [
    144,
    'Ab major',
    'Surge. Cyber boxing match. French electro meets arena rock. Two powered fists and an exposed visor.',
  ],
  'boss-kepler': [
    160,
    'B major',
    'Frostbite. Melodic drum and bass in a frozen arena. Skating momentum, icy precision, threatening sub bass.',
  ],
  'boss-rubin': [
    150,
    'Ab major',
    'Helix. Spiralling synthwave battle in a vortex of spinning hoops. High and low melodies chase each other.',
  ],
  'boss-fermi': [
    128,
    'B major',
    'Discord. Frantic game of keep-away. Dirty organ trio funk with a broken robot groove. Twitchy but always danceable.',
  ],
  'boss-maxwell': [
    160,
    'G major',
    'Overheat. Volcanic speed metal with taiko drums. Leaping through intersecting curtains of fire. Heavy half-time emphasis.',
  ],
  'boss-pascal': [
    120,
    'E major',
    'Stack Overflow. A towering piston engine. Cinematic marching brass with a huge deliberate mechanical stride.',
  ],
  'boss-turing': [
    150,
    'Bb major',
    'Race Condition. Three identical moths swap places. Deceptive stereo counterpoint over tight electronic breaks.',
  ],
  'boss-blackwell': [
    128,
    'F major',
    'Blackout. A precision orbital strike. Dark minimal techno and espionage strings, D minor colors. Three seconds to evade the beam.',
  ],
  'boss-ada': [
    144,
    'A Phrygian',
    'Mirage. Ultimate final boss. Apocalyptic orchestral metal and corrupted electronics. Shatter the prison of mirrors before the eclipse. Desperate, terrifying, relentless.',
  ],
  reunion: [
    120,
    'Eb major',
    'Homecoming dance. Warm disco strings and bright synth plucks above a clear four-on-the-floor kick on every beat.',
  ],
}

// Each guardian has a call, a contrasting answer and a heavier return.
function duel(hook: string, bridge: string, reprise: string) {
  return {
    hook,
    opening:
      'Attack on beat one. State the two-bar signature clearly, then vary its answer. Keep the low end moving and leave room for gameplay cues.',
    bridge,
    contrast:
      'Replace the main hook with this new melody for eight bars. Change the bass pattern and increase the pressure without changing tempo. A short fill cues the return.',
    reprise,
  }
}

const arrangements = {
  'boss-tesla': duel(
    'Stuttering square-wave pickup, two clipped trumpet blasts and a bent electric bass answer over a swinging kit',
    'Baritone sax slides down in long phrases against rising chromatic piano punches and a walking electric bass',
    'Restore the square wave and trumpet hook with the entire horn line.',
  ),
  'boss-hopper': duel(
    'Two huge floor tom stomps and a diving bass trombone glissando answered by snarling acid bass',
    'Staccato pizzicato strings scuttle sideways above a stop-start hydraulic bass groove and rattling snare',
    'Bring back the diving trombone riff doubled by a low distorted guitar.',
  ),
  'boss-volta': duel(
    'A sharp ascending electric piano run flies straight back on muted trumpet over congas and tumbao bass',
    'Long sustained electric violin melody over dark piano montuno, rolling timbales and a descending F sharp minor line',
    'Bring the electric piano volley back with open trumpet in octaves.',
  ),
  'boss-ampere': duel(
    'Two huge alternating left and right power chord punches, pumping kick, compressed octave bass and a taunting synth squeal',
    'Half-time snare and pulsing bass under a soaring harmonized lead guitar line that climbs in steps',
    'Return to the paired guitar punches with a brutal synth bass double.',
  ),
  'boss-kepler': duel(
    'High brittle celesta arpeggio falling in broken thirds over a slicing breakbeat and bending Reese bass',
    'Suspended string melody drifting upward in slow motion above a half-time kick and splintering rimshots',
    'Snap back to the celesta hook and full breaks with a violin counterline.',
  ),
  'boss-rubin': duel(
    'A three-note rotating FM bell riff leaps an octave then ducks below a rubbery galloping bass on crisp gated drums',
    'Low tenor sax winds through long descending chords over uneven groups of three, three and two inside four-four',
    'Reinstate the rotating bell motif in octaves with a synth brass answer.',
  ),
  'boss-fermi': duel(
    'Three offbeat Hammond organ jabs, scratched rhythm guitar, wiry slap bass and an abrupt empty beat',
    'Angular clavinet solo and pinched alto sax trade chromatic two-bar phrases over a straight heavy bass pedal',
    'Return to the three organ jabs with an extra snare pickup and bass slide.',
  ),
  'boss-maxwell': duel(
    'Palm-muted guitar gallop cut by high twin guitar bends, pounding taiko and double kick bursts',
    'A searing sustained violin line climbs above a slow crushing tom pattern and a low E minor guitar pedal',
    'Roar back to the gallop with twin guitars in harmony and double kicks.',
  ),
  'boss-pascal': duel(
    'Piston-like low tuba march, anvil percussion, climbing staccato horn staircase and a plunging synth whistle',
    'Sweeping cello melody drops in long arcs over rising timpani rolls and tight snare triplets',
    'Restart the piston march with the horn staircase doubled in low strings.',
  ),
  'boss-turing': duel(
    'Three fluttering chip synth voices imitate each other one beat apart over skewed breaks and a solid bass pulse',
    'Collapse into one centered eerie oboe melody, reversed piano swells, sub bass steps and spacious syncopated claps',
    'Split the opening fluttering motif back into three overlapping voices.',
  ),
  'boss-blackwell': duel(
    'Three short low piano ticks then an enormous sub drop, muted bass clarinet and dry half-time drums',
    'High tense violin ostinato, long dissonant horn swells and a rising bass pulse over a suddenly busy breakbeat',
    'Bring the three ticks and sub drop back under a shrieking string line.',
  ),
  'boss-ada': duel(
    'Terrifying bass trombones hammer B flat down to A, a distorted guitar mirrors the fall, racing cellos and enormous staggered war drums',
    'Haunted glass harmonica in a dissonant mirror canon, crawling chromatic strings and an accelerating double heartbeat over a fixed A pedal',
    'Crush the glass with the original brass warning and massed guitars. No relief.',
  ),
  kepler: {
    hook: 'Descending two-bar glass mallet hook, clipped chip-synth replies, rubbery bass and syncopated live drums',
    opening:
      'Launch straight into a bright, singable hook. Tumble down a frozen halfpipe. Leave space between the phrases.',
    bridge:
      'Airborne bridge in relative D minor, sweeping string melody, airy electric piano, new moving bass line and half-time snare',
    contrast:
      'Drop the mallet riff completely. Glide above the ice. Hold long rising notes over changing chords. Keep the pulse steady and build back with a brief drum fill.',
    reprise: 'Return to the opening melody, bass and beat. Add short horn answers.',
  },
  rubin: {
    hook: 'Catchy rising octave-slide synth lead answered by tight brass stabs, muted rhythm guitar, skipping slap bass and two-step drums',
    opening:
      'Start on the downbeat with a playful two-bar melody that climbs the rail, hangs for a beat and slides back down. Trade short answers left and right for eight bars.',
    bridge:
      'Eight-bar B minor bridge with a smooth alto sax melody, warm electric piano ninths, sustained synth chords and a walking bass groove',
    contrast:
      'Cut the synth hook and brass for eight bars. Sail over the skyline. Let the sax sing two new four-bar phrases over changing chords. Keep the beat moving. End with a drum pickup.',
    reprise: 'Return to the opening synth hook and skipping bass. Add a harmonized horn answer.',
  },
  pascal: {
    hook: 'Bouncy ascending three-note electric piano figure, bright flugelhorn answer, clean disco guitar, springy octave bass and a firm backbeat',
    opening:
      'Start in motion. Climb in little groups of three, pause in midair, then answer with a sliding horn melody. Vary the last note on the repeat.',
    bridge:
      'Weightless G minor bridge, long gliding flute melody over sweeping string chords, soft congas and a fresh bass line',
    contrast:
      'Leave the climbing hook behind for eight bars. Float above the clouds on two long answering flute phrases. Keep the disco kick underneath. A short fill lands the jump.',
    reprise: 'Bring the piano climb back with the original bass groove and harmonized horns.',
  },
  turing: {
    hook: 'Syncopated gated saw riff with a bright octave leap, short chip synth replies and punchy sidechain bass',
    opening:
      'Open on a sharp synth bounce. Jump up an octave, tumble down in a zigzag, then leave a gap for the bass to answer. Trade phrases across the stereo field.',
    bridge:
      'Lush C sharp minor chord changes, long legato lead synth bends, warm wide pads, half-time claps over a steady kick',
    contrast:
      'Mute the gated riff for eight bars. Ride a single soaring melody down the slide and back up. Let the bass change direction beneath it, then tighten the filter into the return.',
    reprise: 'Restore the opening gated riff and bass. Add a high sparkling counterline.',
  },
  blackwell: {
    hook: 'Bent low synth bass riff doubled by baritone sax, crunchy guitar upstrokes, chunky live breakbeat and sharp snare',
    opening:
      'Drop straight into a heavy syncopated two-bar riff that pulls downward, then snaps back up. Leave pockets for clipped guitar answers. Give the beat room to swing.',
    bridge:
      'Wide open soaring electric guitar melody, ascending strings, spacious half-time drums, sustained sub bass replacing the main riff',
    contrast:
      'Break free from the bass riff for eight bars. Sweep up through two changing four-bar chord phrases with a high sustained guitar melody. Roll the toms back into the groove.',
    reprise: 'Return to the first sax and bass riff. Answer it with a distorted synth growl.',
  },
  ada: {
    hook: 'Menacing two-bar warning in bass trombones and distorted synth, falling semitone over an E flat pedal, stabbing cellos, pounding double heartbeat drums',
    opening:
      'Hit immediately. A low horn warning falls a semitone. Its cracked glass synth reflection answers a beat late. Drive forward on tight strings and a heavy pulse. No safe landing.',
    bridge:
      'Claustrophobic rising violin dissonance, icy detuned glass ostinato, deep heartbeat kick and creeping sub pulse, mounting orchestral suspense',
    contrast:
      'Silence the horns for eight bars. A fragile glass melody splinters into overlapping echoes. Violins climb closer each bar. Keep the heartbeat racing. Cut one beat before impact.',
    reprise: 'Bring the warning back in massive unison. Add screaming strings. No resolution.',
  },
}

// Three eight-bar phrases, with two extra bars on the reprise for trimming.
function sectionPlan(cue: keyof typeof arrangements, style: string) {
  const [bpm, key, direction] = cues[cue]
  const { hook, opening, bridge, contrast, reprise } = arrangements[cue]
  const section = (name: string, bars: number, sound: string, action: string) => ({
    text: `[Instrumental ${name}]\n{${action}}`,
    durationMs: Math.round((bars * 240000) / bpm),
    positiveStyles: [
      'instrumental',
      cue.startsWith('boss-')
        ? 'intense arcade boss battle'
        : cue === 'ada'
          ? 'dark orchestral arcade racing thriller'
          : 'Japanese arcade racing fusion',
      `steady ${bpm} BPM in 4/4`,
      key,
      direction,
      sound,
      style,
    ].filter(Boolean),
    negativeStyles: [
      'vocals',
      'speech',
      'sound effects',
      'fade out',
      'silence',
      'frantic hi-hats',
      ...(cue === 'ada' || cue === 'boss-ada'
        ? ['cheerful', 'triumphant fanfare', 'heroic resolution', 'slow intro']
        : []),
    ],
    contextAdherence: 'high' as const,
  })
  return {
    modelId: 'music_v2_5' as const,
    compositionPlan: {
      chunks: [
        section('A', 8, hook, opening),
        section('B', 8, bridge, contrast),
        section(
          'A reprise',
          10,
          hook,
          `${reprise} After eight bars play the opening two bars once more. Keep moving through the cut without an ending.`,
        ),
      ],
    },
  }
}

function hasArrangement(cue: string): cue is keyof typeof arrangements {
  return Object.hasOwn(arrangements, cue)
}

export function composition(cue: string, style = '') {
  if (!Object.hasOwn(cues, cue)) throw new Error('Unknown cue. Run npm run music for the list.')
  const [bpm, key, direction] = cues[cue]
  const chase = cue.startsWith('chase-')
  const tesla = cue === 'tesla'
  const bars = tesla ? 32 : chase ? 8 : 24
  const seconds = (bars * 240) / bpm
  if (hasArrangement(cue)) return { seconds, request: sectionPlan(cue, style) }
  // Give the racing arrangements room to play through the edit before the take ends.
  const extraBeats = tesla || cue === 'ampere' ? 8 : cue === 'chase-tesla' ? 4 : 1
  const prompt = [
    `Original instrumental loop for BRRRR, a futuristic arcade platform racer. Steady 4/4 at ${bpm} BPM in ${key}.`,
    direction,
    style,
    tesla
      ? [
          'Hit the downbeat with a catchy two-bar trumpet melody, doubled by alto sax. A cheeky slide into a held high note, a breath, then short answering trombone punches. Repeat the hook with a new ending.',
          'In bars 9–16 give the tune to the sax over skipping bass and precise brass kicks.',
          'Bars 17–24 open into a sweeping string melody like sailing off a jump, with the drums still driving.',
          'Bars 25–32 bring back that first trumpet tune in full horn harmony, a tiny drum fill springing into the repeat.',
          'Melody front and center. Leave spaces between phrases. No frantic double time, lounge solos or electronic drops.',
        ].join(' ')
      : chase
        ? 'Immediate danger. Four bars of pursuit, four bars of escalating reply.'
        : 'Give the first eight bars a memorable hook, vary the rhythm for eight, then bring the hook back with a counterline.',
    'Punchy stereo mix with room for bright gameplay chimes. No voices or game sound effects.',
    extraBeats === 8
      ? `Keep the groove steady through bar ${bars} and play the first two bars again. No intro, fade, silence or final hit.`
      : `Start on beat one at full energy. Loop after ${bars} bars and repeat the first ${extraBeats === 4 ? 'bar' : 'beat'}. No intro, fade, silence or final hit.`,
  ]
    .filter(Boolean)
    .join(' ')
  const musicLengthMs = Math.ceil((seconds + (extraBeats * 60) / bpm) * 1000)
  return {
    seconds,
    request: { prompt, musicLengthMs, modelId: 'music_v2_5' as const, forceInstrumental: true },
  }
}

const rate = 48000
export function prepareLoop(samples: Float32Array, frames: number) {
  // Crossfade the extra downbeat into the first one without shortening the bar grid.
  const fade = Math.round(rate * 0.015)
  if (samples.length < 2 * (frames + fade))
    throw new Error('Take too short. Check the start offset and source duration.')
  const loop = samples.subarray(0, frames * 2)
  for (let i = 0; i < fade; i++) {
    const mix = i / (fade - 1)
    for (const index of [2 * i, 2 * i + 1]) {
      loop[index] = loop[index] * mix + samples[loop.length + index] * (1 - mix)
    }
  }

  // Match score.py's RMS target, leaving headroom for lossy encoding.
  let power = 0
  let peak = 0
  for (const sample of loop) {
    power += sample * sample
    peak = Math.max(peak, Math.abs(sample))
  }
  if (!Number.isFinite(power) || power === 0) throw new Error('Empty or invalid audio.')
  const gain = Math.min(0.16 / Math.sqrt(power / loop.length), 0.9 / peak)
  for (let i = 0; i < loop.length; i++) loop[i] *= gain
  return loop
}

async function main() {
  const { positionals, values } = parseArgs({
    options: {
      'dry-run': { type: 'boolean' },
      style: { type: 'string' },
      from: { type: 'string' },
      start: { type: 'string' },
    },
    allowPositionals: true,
  })
  if (!positionals.length) {
    console.log(
      'npm run music -- <cue> [--dry-run] [--style "direction"] or <cue> --from <audio> [--start <seconds>]',
    )
    console.log(Object.keys(cues).join(' '))
    return
  }
  if (positionals.length !== 1) throw new Error('Choose one cue per take.')
  const [cue] = positionals
  const { seconds, request } = composition(cue, values.style)
  const start = Number(values.start ?? 0)
  if (values.from !== undefined && !values.from.trim()) throw new Error('Provide an audio file with --from.')
  if (!Number.isFinite(start) || start < 0 || (values.start !== undefined && !values.from))
    throw new Error('Use --start with --from and a nonnegative offset in seconds.')
  if (values.from && values.style) throw new Error('Style applies only to new generations.')
  if (values['dry-run']) return console.dir(request, { depth: null })

  execFileSync('ffmpeg', ['-version'])
  let source = values.from
  if (!source && !process.env.ELEVENLABS_API_KEY)
    throw new Error('Run npx -y @elevenlabs/cli@latest onboard init first.')
  mkdirSync('output/music', { recursive: true })
  const dir = mkdtempSync(`output/music/${cue}-`)
  if (!source) {
    writeFileSync(`${dir}/request.json`, JSON.stringify(request, null, 2))
    const duration =
      'compositionPlan' in request
        ? request.compositionPlan.chunks.reduce((sum, chunk) => sum + chunk.durationMs, 0)
        : request.musicLengthMs
    console.log(`Requesting ${duration} ms from ElevenLabs for ${cue}…`)
    const client = new ElevenLabsClient()
    const audio = await client.music.compose(request, { maxRetries: 0, timeoutInSeconds: 240 })
    source = `${dir}/take.mp3`
    await pipeline(audio, createWriteStream(source))
    console.log(`Source saved to ${source}`)
  }

  const pcm = ['-ar', String(rate), '-ac', '2', '-f', 'f32le']
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-ss', String(start), '-i', source, '-t', String(seconds + 0.1), ...pcm, 'pipe:1'],
    { maxBuffer: 32 * 1024 * 1024 },
  )
  const input = prepareLoop(
    new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4),
    Math.round(seconds * rate),
  )
  const encode = ['-v', 'error', ...pcm, '-i', 'pipe:0']
  const file = cue === 'chase-tesla' ? 'chase' : cue
  execFileSync(
    'ffmpeg',
    [
      ...encode,
      '-c:a',
      'libvorbis',
      '-q:a',
      '4',
      `${dir}/${file}.ogg`,
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      `${dir}/${file}.m4a`,
    ],
    { input },
  )
  console.log(`Preview both loops in ${dir}/.`)
  if (file.startsWith('chase-')) {
    console.log('This is an alternate arrangement. All pursuits currently play the shared chase loop.')
  } else {
    if (file === 'chase') console.log('Replacing this loop changes all pursuits.')
    console.log(`cp ${dir}/${file}.{ogg,m4a} public/music/`)
  }
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(error.body?.detail?.message ?? error.message)
    process.exitCode = 1
  })
}
