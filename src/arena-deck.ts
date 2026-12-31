import { finishLight } from './frame.ts'
import { battleWear } from './arena-wear.ts'
import { arenaRadius, deckRadius, liftTicks } from './arena.ts'
import { machineDeck, machining } from './arena-floor.ts'
import * as T from 'three'
import { add, batch, black, box, bright, copper, drum, hoop, metal, mint, steel, tau } from './geometry.ts'
import { blastTick, lockTick, socketRadius, towers } from './boss.ts'
import { arrows } from './board.ts'
import type { Game } from './sim.ts'

// Paired lights reflected in brushed metal. Keep the high-contrast machining
// around the lip so targeting rings stay distinct anywhere on the playfield.
const enamel = `
  varying vec2 p;
  varying vec3 profile;
  uniform vec4 press;
  uniform vec4 socket;
  varying vec2 reflection;
  uniform vec3 tint, fill;
  uniform vec2 impact;
  uniform float seconds, strike, victory;
  uniform vec3 dent, guardian;
  varying vec2 reflectionOffset;
  uniform float pressure;
  #ifdef GRAVITY_WELL
    uniform vec3 towers[3];
    uniform vec4 laser, scorch;
  #endif
  float line(float d,float w) {
    return 1.-smoothstep(w,w+max(.012,fwidth(d)*.8),abs(d));
  }
  float pool(vec2 q){
    return 1./(1.+dot(q,q));
  }
  void main(){
    float r=length(p)*${12 / arenaRadius};
    float a=atan(p.y,p.x+.0001)/6.2831853;
    float sector=fract(a*16.+.5);
    float edge=(sector-.5)*r*.3927;
    vec2 side=vec2(abs(p.x),p.y);
    float cut=max(line(r-9.75,.026),line(r-11.45,.026));
    cut=max(cut,line(edge,.018)*smoothstep(8.9,9.78,r));
    float seam=abs(fract((p.x+p.y*.47)*.34+.5)-.5);
    float plate=step(9.8,r)*(.32+.18*cos(floor(a*16.+.5)*7.));
    float light=pool((side-vec2(9.,6.))*vec2(.55,.18));
    float sheen=pool((p-vec2(-7.,-4.))*vec2(.15,.23));
    float grain=sin(r*44.)*.035+sin(p.y*25.+p.x*1.3)*.025;
    vec3 col=vec3(.013,.023,.046)*(1.+plate);
    col+=mix(fill,tint,.28)*.008+vec3(.008,.015,.022)*sheen;
    col+=fill*(.051*light+.024*sheen);
    col+=tint*(.12*pool((side-vec2(11.6,2.))*vec2(.62,.27))+.17*pool((p-vec2(0.,11.))*vec2(.26,.64)));
    vec2 softbox=vec2(abs(reflection.x)-8.8,reflection.y-7.);
    col+=mix(fill,vec3(1.),.29)*.11*pool(softbox*vec2(1.48,.29));
    col*=1.+grain-.21*line(seam,.002)-.63*cut;
    col+=vec3(.021,.033,.047)*(line(r-9.83,.012)+line(r-11.53,.014));
    float bevel=line(r-10.48,.018)+line(r-10.65,.015);
    float connector=line(abs(edge)-.27,.022)*step(10.49,r)*step(r,11.43);
    col+=fill*(bevel*.065+connector*.082);
    col+=vec3(.035,.05,.07)*line(abs(edge)-.25,.04)*line(r-9.98,.058);
    // Hairline seams and broken reflections from the two banks of lights.
    // The center stays matte so the attack contours read through the pack.
    vec2 tile = fract((p+2.)*.25)-.5;
    vec2 distanceToEdge = 2.-abs(tile)*4.;
    float cutout = min(min(distanceToEdge.x,distanceToEdge.y),.707*(distanceToEdge.x+distanceToEdge.y-.27));
    float interior = 1.-smoothstep(8.7,9.76,r);
    float variation = fract(dot(floor((p+2.)*.25),vec2(.587,.819)));
    col *= 1.-interior*(.07*variation+.38*line(cutout,.016)+.12*line(cutout-.05,.021));
    col += interior*vec3(.008,.015,.029)*line(cutout-.085,.012);
    float rail = pool(vec2((softbox.x+.59)*2.1,softbox.y*.168));
    col += fill*rail*(.044+.066*line(fract(reflection.y*.44)-.5,.28));
    col += tint*.067*pool(vec2((softbox.x-.41)*2.7,softbox.y*.25));
    float contacts = line(fract(a*96.)-.5,.28)*line(r-9.45,.113);
    col += contacts * (.018+.09*fill);
    // The guardian casts a soft shadow, with broken bands reflected
    // in the floor under its visor and along the segmented rim.
    vec2 under = p-vec2(guardian.x,-guardian.z);
    float contact = pool(under/(1.84+.4*guardian.y));
    float spread = max(.5,guardian.y*.23);
    vec2 mirror = (reflectionOffset+grain*vec2(1.,3.))/spread;
    float glint = pool(vec2((abs(mirror.x)-1.)*1.35,mirror.y*1.34));
    col *= 1.-contact*.45*(1.-victory);
    col += (.064*fill*glint+.026*tint*pool(mirror*.33))*(1.-victory)*(1.-.84*cut);
    vec2 rails = vec2(abs(reflection.x)-12.6,reflection.y-3.);
    col += mix(fill,tint,.5)*pool(rails*vec2(1.71,.135))*.14;
    float stud = length(distanceToEdge-.25);
    float pin = line(stud-.056,.014);
    col += vec3(.064,.087,.11)*pin*interior;
    float path = abs(distanceToEdge.x-.45-clamp(distanceToEdge.y-.4,0.,.39));
    float tracks = line(path-.095,.016)+line(path-.19,.016);
    float gap = smoothstep(.3,.52,distanceToEdge.y)*(1.-smoothstep(1.35,1.58,distanceToEdge.y));
    col += tracks*gap*fill*.019*smoothstep(4.,8.,r)*interior;
    // Capacitor banks along the rim charge up with each lost boss segment.
    float rimCell=fract(a*64.);
    float charge=step(abs(rimCell-.5),.31)*line(r-11.05,.14);
    float chase=.5+.5*cos(a*25.13274-seconds*2.7);
    col+=mix(fill,tint,pressure)*pressure*(charge*(.17+.54*chase)+.16*light);
    if(dent.z>0.) {
      vec2 q=p-dent.xy;
      float d=length(q);
      float phi=atan(q.y,q.x+.0001);
      float bend=phi*6.+sin(phi*4.)+.36*sin(d*6.+phi*3.)+.15*sin(d*18.);
      float tear=abs(sin(bend))*d;
      float edge=4.4+.68*sin(phi*7.)+.6*sin(phi*13.);
      float crack=(1.-smoothstep(.05,.17,tear))*(1.-smoothstep(edge-.55,edge,d));
      float heat=max(0.,1.-dent.z);
      col*=1.-.73*crack-.36*(1.-smoothstep(1.,3.4,d));
      col+=vec3(1.,.28,.046)*heat*(crack+.29*pool(q*.55));
    }
    #ifdef GRAVITY_WELL
      // Ground the towers in a field of bevelled, interlocking hex plates.
      vec2 h = vec2(1.,1.73205);
      vec2 cell = p*.35;
      vec2 c1 = mod(cell,h)-.5*h;
      vec2 c2 = mod(cell+.5*h,h)-.5*h;
      vec2 c = dot(c1,c1)<dot(c2,c2) ? c1 : c2;
      vec2 normal=abs(c);
      float hex=max(normal.x,dot(normal,vec2(.5,.866025)));
      float facet=fract(dot(cell-c,vec2(.243,.831)));
      float field=1.-smoothstep(8.7,9.78,r);
      col+=vec3(.039,.032,.066)*(.53+facet*.46)*field;
      col*=1.-field*(.57*smoothstep(.472,.497,hex)+.13*smoothstep(.413,.433,hex));
      col+=field*vec3(.032,.026,.057)*line(hex-.464,.001)*smoothstep(-.28,.19,c.y);
      for(int i=0;i<3;i++){
        vec2 q=p-towers[i].xy;
        float on=towers[i].z;
        // Project a tapered cast shadow from each tower away from the backlight.
        vec2 axis=normalize(towers[i].xy-vec2(-3.6+1.6*sin(.93*seconds),10.));
        float projection=clamp(dot(q,axis),0.,3.45);
        float shade=length(q-axis*projection);
        float umbra=1.-smoothstep(.65,1.52,shade);
        float d=length(q);
        col+=on*vec3(.20,.083,.012)*pool(vec2((d-1.6)*2.1,0.));
        col*=1.-on*.83*umbra;
      }
      vec2 ground=p-laser.xy;
      float radius=length(ground);
      vec3 beamColor=mix(vec3(1.,.51,.03),vec3(1.,.01,.036),laser.z);
      col+=beamColor*laser.w*(.14*pool(ground*.63)+.69*pool(ground*3.2));
      vec2 scar=p-scorch.xy;
      float melted=length(scar)+.12*sin(17.*scar.x)*cos(scar.y*9.);
      col*=1.-scorch.z*.89*(1.-smoothstep(1.17,2.28,melted));
      col+=scorch.w*vec3(.78,.106,.017)*exp(-abs(melted-1.6)*6.);
    #endif
    // PLATE_INLAYS
    // The preview is etched directly into the key. Even with one edge
    // climbing, the entire footprint stays visible.
    if(socket.w>0.){
      vec2 q=p-socket.xy;
      float d=length(q)-${socketRadius.toFixed(2)};
      float lip=line(d,.17);
      float recess=1.-smoothstep(-.1,.04,d);
      vec3 signal=mix(vec3(1.,.51,.028),vec3(.09,.84,.59),socket.z);
      col*=1.-socket.w*(.76*lip+.42*recess*(1.-lip));
      col+=socket.w*signal*(.94*line(d,.052)+.21*line(d+.32,.034));
    }
    col+=tint*(.1+.05*cos(a*25.13+seconds*1.2))*exp(-abs(r-12.)*2.7);
    float burst=length(p-impact);
    float echo=1.-smoothstep(0.,1.5,abs(burst-22.*strike));
    col+=vec3(.52,.85,.67)*(1.-strike)*echo*.18;
    float open=1.-smoothstep(.15,2.7,abs(r-17.*victory));
    col+=vec3(.21,.98,.79)*open*.42*step(.01,victory);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`

export const accents = {
  hopper: 0x509cff,
  volta: 0xffc15d,
  ampere: 0xff650c,
  blackwell: 0x7962ff,
  kepler: 0xa6c7ff,
  maxwell: 0x25ffed,
  pascal: 0x41dae2,
  turing: 0x7d80ff,
  tesla: 0x50fce6,
  fermi: 0xff9a34,
  ada: 0x42caff,
  rubin: 0x66e8f5,
}

export function deck(arena: T.Group, game: Game, guardian: T.Vector3) {
  const color = game.level === 'ada' ? 0xff2444 : finishLight(game)
  const unlocked = new T.Color(mint)
  const trim = bright(color)
  const detail = bright(color, 0.48)
  const floor = add(arena, new T.Group())
  drum(floor, black, 14, 2, -1, 96)
  drum(floor, steel, 13.72, 0.12, -0.05, 96)
  drum(floor, black, 13.43, 0.08, -0.02, 96)
  const boundary = hoop(arena, trim, arenaRadius, 0.067, 0.055)
  hoop(floor, detail, 13.84, 0.07, 0.03)
  hoop(floor, copper, 13.59, 0.08)
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32
    const x = Math.sin(a),
      z = Math.cos(a)
    for (const [mat, w, h, d, r, y] of [
      [steel, 2.42, 0.12, 1.26, 12.84, 0.045],
      [black, 2.15, 0.06, 0.54, 12.88, 0.101],
      [i % 4 ? detail : trim, i % 4 ? 1.13 : 1.88, 0.04, 0.16, 12.9, 0.13],
      [copper, 0.12, 0.08, 0.26, 12.39, 0.119],
    ] as const)
      box(floor, mat, w, h, d, r * x, y, r * z).rotation.y = a
  }
  batch(floor)
  floor.scale.set(deckRadius / 14, 1, deckRadius / 14)
  const plates = machineDeck(game.level)
  const wear = battleWear(game.level)
  const uniforms = {
    ...wear.uniforms,
    press: plates.press,
    socket: { value: new T.Vector4(0, 0, 0, 0) },
    guardian: { value: guardian },
    tint: { value: new T.Color(color) },
    towers: { value: [new T.Vector3(), new T.Vector3(), new T.Vector3()] },
    laser: { value: new T.Vector4() },
    scorch: { value: new T.Vector4() },
    fill: { value: new T.Color(accents[game.level]) },
    impact: { value: new T.Vector2() },
    seconds: { value: 0 },
    strike: { value: 1 },
    pressure: { value: 0 },
    dent: { value: new T.Vector3() },
    victory: { value: 0 },
  }
  const face = new T.Mesh(
    plates.geometry,
    new T.ShaderMaterial({
      uniforms,
      defines: game.level === 'blackwell' ? { GRAVITY_WELL: 1 } : {},
      vertexShader: `
      varying vec2 p;
      varying vec3 profile;
      attribute vec2 machining;
      uniform vec4 press;
      varying vec2 reflection, reflectionOffset;
      uniform vec3 guardian;
      void main(){
        p=position.xy;
        profile=vec3(machining,position.z);
        vec3 surface=position;
        surface.z+=press.x*machining.y*step(-.01,position.z);
        // Intersect the reflected sightline with the overhead light rack.
        vec3 eye=cameraPosition-(modelMatrix*vec4(surface,1.)).xyz;
        reflection=p-vec2(eye.x,-eye.z)*4./max(eye.y,3.);
        reflectionOffset=p-vec2(eye.x,-eye.z)*max(guardian.y,.15)/max(eye.y,.5)-vec2(guardian.x,-guardian.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(surface,1.);
      }`,
      fragmentShader:
        wear.header + enamel.replace('// PLATE_INLAYS', wear.scars + machining(game.level) + wear.lane),
    }),
  )
  face.renderOrder = -2
  add(arena, face, 0, 0.045).rotation.x = -Math.PI / 2
  // Hide the finish machinery until the final sum unlocks the gate.
  const exit = add(arena, new T.Group())
  for (const s of [-1, 1]) arrows(exit, 3 * s, 0.05, arenaRadius - 2, 0, bright(mint, 1.5))
  batch(exit)
  const plate = metal(0x213044, 0.46, 0.56)
  const doors = [-1, 1].map((s) => {
    const door = add(arena, new T.Group(), 0, 0, 0.3 - deckRadius)
    box(door, black, 8.5, 12, 1.1, s * 4.25, 4.4, -0.54)
    box(door, plate, 7.92, 11.7, 0.48, s * 4.3, 4.63)
    for (let i = 0; i < 3; i++) {
      const radius = 4.32 + i * 0.62
      const ring = new T.TorusGeometry(radius, i === 1 ? 0.06 : 0.22, 6, 40, Math.PI)
      add(door, new T.Mesh(ring, i === 1 ? detail : black), 0, 4.64, 0.24).rotation.z = (-s * Math.PI) / 2
    }
    for (let i = 0; i < 7; i++) {
      const a = (s * (i + 0.5) * Math.PI) / 7
      box(door, steel, 0.74, 1.21, 0.34, 5 * Math.sin(a), 4.64 + 5 * Math.cos(a), 0.28).rotation.z = -a
    }
    box(door, steel, 0.64, 11.7, 0.77, s * 8.15, 4.63)
    box(door, detail, 0.11, 11.7, 0.12, s * 7.9, 4.63, 0.43)
    for (let j = 0; j < 4; j++)
      box(door, steel, 0.84, 1.05, 0.51, s * 6.79, 1.45 + j * 2, 0.24).rotation.z = s * 0.48
    batch(door)
    return door
  })
  return (g: Game, t: number, victory: number, reduced: boolean, hit: number) => {
    const b = g.boss
    plates.update(b, reduced)
    wear.update(g, reduced)
    if (g.level === 'fermi' || g.level === 'tesla' || g.level === 'ada') {
      const q = b.socket
      const visible = b.active && b.act !== 2 && !b.charging && !b.switching && !b.defeated
      uniforms.socket.value.set(
        q.x,
        q.z,
        Number(q.gather),
        visible ? (b.sealed ? 0.38 : b.resting ? 0.54 : 1) : 0,
      )
    }
    // The annular deck rises from under the car and meets it at the top.
    const dock = b.entered ? 1 : T.MathUtils.smoothstep(g.liftAge, liftTicks - 96, liftTicks - 18)
    floor.position.y = (g.ascending ? g.p.y - b.center.y : 0) - (1 - dock) * 7
    face.position.y = floor.position.y + 0.045
    boundary.position.y = floor.position.y + 0.055
    boundary.visible = face.visible = floor.visible = b.entered || g.ascending
    const unlock = reduced ? Number(b.clear) : T.MathUtils.smoothstep(victory, 0.37, 1)
    exit.visible = unlock > 0.72
    doors.forEach((door, i) => {
      door.visible = g.level !== 'ada' && !b.clear
      door.position.x = (i ? 1 : -1) * 8.7 * unlock
      door.position.z = 0.3 - deckRadius - 3.8 * unlock
    })
    if (g.level === 'blackwell') {
      const age = b.age - b.lastBlast
      const power = T.MathUtils.smoothstep(b.phase, lockTick, blastTick)
      uniforms.towers.value.forEach((v, i) => {
        const q = towers[i]
        v.set(q.x, q.z, Number(b.active && b.act !== 2 && !b.defeated && !b.broken.has(i)))
      })
      uniforms.laser.value.set(
        b.lock.x,
        b.lock.z,
        Number(b.phase >= lockTick),
        b.active && b.phase > 0 && age > 17 ? 0.42 + power : 0,
      )
      uniforms.scorch.value.set(
        b.blast.x,
        b.blast.z,
        1 - T.MathUtils.smoothstep(age, 93, 260),
        reduced ? 0 : 1 - T.MathUtils.smoothstep(age, 0, 116),
      )
    }
    uniforms.seconds.value = reduced ? 0 : t
    const damage = b.damage - Number(b.contactAge < 0)
    uniforms.pressure.value = b.active ? (damage / b.pips) * (1 - unlock) : 0
    // Preserve the last crater while Deadlock lifts into its next attack.
    const planted = !b.defeated && b.phase >= b.slamTick
    if (g.hopper && b.active && (planted || b.hits)) {
      const q = planted ? b.slam : b.impact
      const age = planted ? b.phase - b.slamTick : b.contactAge + 30
      uniforms.dent.value.set(q.x, q.z, reduced ? 1 : (age + 1) / 82)
    } else uniforms.dent.value.z = 0
    uniforms.strike.value = hit
    if (g.level === 'volta') uniforms.impact.value.set(0, 8)
    else uniforms.impact.value.set(b.impact.x, b.impact.z)
    uniforms.victory.value = reduced ? 0 : victory
    trim.color.setHex(color).lerp(unlocked, unlock).multiplyScalar(1.02)
    detail.color.copy(trim.color).multiplyScalar(0.27 + 0.36 * unlock)
  }
}
