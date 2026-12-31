import * as T from 'three'
import { arenaRadius } from './arena.ts'
import { bevel, contour } from './arena-relief.ts'
import type { Boss } from './boss.ts'
import type { Level } from './levels.ts'
import { floorState, hot, liveTicks, warnTicks } from './panic.ts'
import type { Game } from './sim.ts'

// A single indexed skin for the entire machine. The last row of each strip
// folds down into a skirt so a lifted plate never opens a hole at the rim.
function skin() {
  const geo = new T.BufferGeometry()
  const points: number[] = [],
    indices: number[] = []
  const rows: number[][] = []
  function point(x: number, z: number, y = 0) {
    points.push(x, z, y)
    return points.length / 3 - 1
  }
  function quad(a: number, b: number, c: number, d: number) {
    indices.push(a, b, d, b, c, d)
  }
  const n = 32
  // Square to disc. Straight rows at the centre, denser around the rim.
  for (let j = 0; j <= 2 * n; j++) {
    const v = (j - n) / n
    const row: number[] = []
    for (let i = 0; i <= 2 * n; i++) {
      const u = (i - n) / n
      row.push(
        point(arenaRadius * u * Math.sqrt(1 - v * v * 0.5), arenaRadius * v * Math.sqrt(1 - u * u * 0.5)),
      )
      if (i && j) quad(rows[j - 1][i - 1], rows[j - 1][i], row[i], row[i - 1])
    }
    rows.push(row)
  }
  const edge = [
    ...rows[0].slice(0, -1),
    ...rows.slice(0, -1).map((row) => row[2 * n]),
    ...rows[2 * n].slice(1).reverse(),
    ...rows
      .slice(1)
      .reverse()
      .map((row) => row[0]),
  ]
  const skirt = edge.map((i) => point(points[3 * i], points[3 * i + 1], -1))
  edge.forEach((v, i) => {
    const j = (i + 1) % edge.length
    quad(skirt[i], skirt[j], edge[j], v)
  })
  geo.setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  return geo
}

export function machineDeck(level: Level) {
  const geometry = skin()
  const pos = geometry.getAttribute('position')
  const cut = new T.BufferAttribute(new Float32Array(pos.count * 2), 2)
  geometry.setAttribute('machining', cut)
  const press = { value: new T.Vector4() }
  let previous: Boss['plates'] | undefined
  function update(b: Boss, reduced: boolean) {
    // Cut the moving pieces once per attack, including the recorded track
    // of Mirage. All following frames just move one uniform.
    if (previous !== b.plates) {
      previous = b.plates
      for (let i = 0; i < pos.count; i++) {
        const d = contour(level, previous.cycle, pos.getX(i), pos.getY(i), previous.echo, previous.cannons)
        cut.setXY(i, d, bevel(d))
      }
      cut.needsUpdate = true
    }
    const f = floorState(b)
    const age = b.age - b.plates.at
    const cooled = f || age < warnTicks + liveTicks ? 0 : 1 - T.MathUtils.smoothstep(age, 136, 224)
    press.value.set(
      b.lift,
      f ? 0.12 + 0.88 * f.warn : 0,
      f?.live ? 1 - 0.64 * f.burn : 0,
      reduced ? 0 : cooled,
    )
  }
  return { geometry, press, update }
}

// These are material inlays. Only the shared machined contour below
// determines the outline and height of a hot zone.
const inlay: Record<Level, string> = {
  fermi: `
    // Eight long piano keys, with lacquered accidentals at the pipe end.
    float fold = abs(mod(p.x+2.,4.)-2.);
    float key = floor((p.x+2.)/4.);
    float ivory = .61+.22*pool(vec2(p.x*.12,p.y*.1))+.15*grain;
    vec3 pearl = vec3(.23,.25,.26)*ivory;
    pearl+=vec3(.11,.085,.044)*pool(vec2(fold*2.-3.,p.y*.07))+.47*col;
    pearl*=1.-.54*line(fold,.09)-.19*line(fold-.16,.05);
    pearl+=vec3(.18,.16,.12)*line(fold-.19,.022);
    float accidental = max(fold-.91,.94-p.y);
    float ebony = (1.-smoothstep(-.02,.04,accidental))*step(.5,abs(key+1.))*step(.5,abs(key-3.));
    vec3 blackKey = vec3(.006,.011,.021)+.1*col+.019*pool(vec2(5.*fold-3.,0.));
    blackKey+=vec3(.53,.27,.055)*line(accidental+.12,.028);
    blackKey+=vec3(.08,.084,.093)*line(p.y-1.85,.092);
    col=mix(col,mix(pearl,blackKey,ebony),inside);
    pattern = line(fold-.32,.048)+line(fold-1.75,.066)*step(.45,fract(p.y*.82));
    flow = -p.y;
  `,
  hopper: `
    // Interlocking clutch discs with alternating toothed raceways.
    float tooth=fract(48.*a+.06*cos(radius*5.));
    float race=abs(mod(radius+2.,4.)-2.);
    float teeth=step(.24,tooth)*line(race-.37,.19);
    float thread=line(race-.68,.025)+line(race-.81,.024);
    float join = line((fract(a*16.)-.5)*radius,.014);
    col=col*(1.-.61*line(race,.13)-.31*join)
      +vec3(.21,.105,.043)*(.69*teeth+.38*thread+line(race-.16,.025));
    col+=mix(vec3(.085,.051,.035),vec3(.018,.056,.115),step(4.,mod(radius,8.)))*inside;
    pattern = teeth+thread;
    flow = radius;
  `,
  tesla: `
    // Parallel bus bars with tapped copper fingers.
    float pin=abs(mod(p.y,.92)-.46);
    float bus=abs(mod(p.x+2.5,5.)-2.5);
    float finger=abs(pin-.22)-.12;
    pattern = step(bus,.82)*line(finger,.04) + line(bus-1.,.04);
    col+=vec3(.17,.065,.016)*pattern+vec3(.012,.056,.081)*inside;
    col*=1.-.63*line(bus,.08);
    flow=-p.y+3.*floor(p.x/5.);
  `,
  kepler: `
    // The central ice floe fractures into radial facets.
    float spoke = fract(12.*a+.05*cos(radius*1.6));
    float ice = abs(fract(24.*a+.057*radius)-.5);
    float split = line(ice-.22,.004)*smoothstep(4.,10.,radius);
    vec3 frost = mix(vec3(.01,.08,.19),vec3(.13,.25,.36),spoke);
    col+=inside*(frost*.56+vec3(.12,.22,.29)*(split+.56*ice));
    pattern=split+step(.88,spoke)*line(radius-7.5,.25);
    flow=radius;
  `,
  ampere: `
    // Two recessed power rails line up with the live muzzles.
    float ram=abs(abs(p.x)-5.);
    float slot=abs(mod(p.y+ram*.55,2.)-1.);
    pattern = line(ram-2.7,.085)*step(.17,slot)+line(ram-2.91,.042);
    col+=inside*vec3(.051,.016,.009)+vec3(.28,.071,.008)*pattern;
    col*=1.-.63*line(ram-3.2,.09)-.18*line(slot-.82,.042);
    float pour=sin(.96*p.y+seconds*2.7+.71*sin(4.*ram+seconds));
    float crack=line(ram-2.7,.17);
    col+=crack*vec3(.45,.088,.005)*(.65+.35*pour);
    flow=-p.y;
  `,
  maxwell: `
    // Machined flow channels under an acrylic cold plate.
    vec2 grill=abs(mod(p,5.)-2.5);
    float lip=max(grill.x,grill.y);
    float slat=abs(mod(p.y+.25,.5)-.25);
    pattern=line(slat-.16,.031)*(1.-smoothstep(1.7,1.96,lip));
    col=col*(1.-.51*pattern-.64*line(lip-2.4,.11))
      +vec3(.008,.064,.175)*(line(lip-2.15,.048)+.31*inside);
    float current=sin(p.x*3.+1.2*sin(3.*p.y+seconds)+seconds*3.);
    col+=vec3(.0,.13,.23)*(.5+.5*current)*pattern;
    flow=lip;
  `,
  rubin: `
    float coil=fract(6.*a+radius*3./14.);
    pattern=line(coil-.5,.067)*step(.27,fract(1.15*radius));
    col+=vec3(.01,.07,.11)*inside*(coil+.35)+vec3(.04,.087,.11)*pattern;
    col*=1.-.48*line(coil-.13,.014);
    flow=radius-2.*coil;
  `,
  volta: `
    float bolt=abs(fract(a*5.+.032*sin(radius*3.))-.5);
    float spark=line(bolt-.21,.012);
    pattern=spark*step(.18,fract(radius*.64));
    col+=inside*(vec3(.015,.083,.038)*bolt*2.+vec3(.034,.051,.035)*spark);
    flow=radius;
  `,
  pascal: `
    // Oil seals around the cylinder heads.
    float seal=abs(dist-1.26);
    pattern=line(seal-.11,.048)+line(dist-2.07,.23)*step(.38,fract((p.x+p.y)*2.));
    col+=vec3(.021,.071,.085)*inside+vec3(.091,.126,.133)*pattern;
    col*=1.-.53*line(seal,.08);
    flow=dist;
  `,
  turing: `
    vec2 wing = p+vec2(0.,5.);
    float feather=fract(.59*length(wing)+.47*sin(6.*atan(wing.y,wing.x+.0001)));
    pattern=line(feather-.29,.028);
    col+=inside*(vec3(.081,.012,.14)*feather+vec3(.07,.024,.094)*pattern);
    flow=length(wing);
  `,
  blackwell: `
    float link=abs(p.y+5.);
    pattern=line(link-2.,.038)+line(link-1.78,.11)*step(.42,fract(p.x*.81));
    col+=vec3(.07,.037,.14)*pattern;
    flow=abs(p.x);
  `,
  ada: `
    // Black mirror runway with segmented rails and the turbine reflected
    // under the moving armour. Keep the warning contour above the inlay.
    float x=abs(p.x);
    float joint=abs(fract(p.y*.25+.5)-.5);
    float track=line(x-4.8,.048)*smoothstep(.006,.035,joint);
    float stud=line(x-5.13,.14)*line(fract(p.y*1.35+x*.41)-.5,.12);
    vec3 ruby=mix(vec3(1.,.014,.042),vec3(.03,1.,.71),victory);
    vec2 glass=vec2(reflection.x,.62*reflection.y-7.);
    float streak=abs(length(glass)-6.4+grain*3.);
    col*=vec3(.76,.49,.59)*(1.-.52*line(joint,.006));
    col+=ruby*(.09*exp(-streak*1.25)+.12*exp(-abs(x-4.8)*1.6)+.76*track+.19*stud);
    col+=vec3(.085,.07,.092)*(line(x-4.62,.038)+line(x-5.42,.022));
    pattern=line(dist-1.,.035)+stud;
    flow=dist;
  `,
}

export function machining(level: Level) {
  return `{
    float radius=length(p);
    float inside=1.-smoothstep(13.45,15.92,radius);
    float dist=profile.x;
    float pattern=0., flow=0.;
    ${inlay[level]}
    float stroke=press.x, warn=press.y, live=press.z;
    float driven=smoothstep(-.032,.032,dist);
    float heat=max(warn,live);
    float edge=abs(dist);
    // The sloped faces expose dark ribbed metal and a polished upper lip.
    float depth=clamp(1.39*stroke,0.,1.);
    float side=depth*(1.-smoothstep(.59,.87,edge));
    float ribs = .5+.5*cos(profile.y*31.);
    vec3 wall=vec3(.012,.022,.037)+vec3(.054,.066,.087)*ribs;
    wall+=fill*(.19*line(dist-.54,.036)+.085*line(dist+.56,.06));
    col=mix(col,wall,side);
    col*=1.-.49*depth*line(dist+1.,.26);
    col+=depth*vec3(.23,.26,.31)*line(dist-.78,.041);
    float pulse = 1.-smoothstep(.0,1.1,abs((flow+17.)-warn*39.));
    // Keep an unbroken rim on the tested contour. The inner rail lights
    // progressively, then the whole plate turns hot on the live stroke.
    float brightEdge = line(dist-.063,.047)+.47*line(dist-.54,.021);
    float stripe = abs(fract((p.x+p.y)*.53+.5)-.5);
    float hatch = 1.-smoothstep(.102,.15,stripe);
    float edgeTicks = hatch*line(dist-.31,.14);
    float charge = .35+.65*warn;
    vec3 heatColor=mix(vec3(1.,.255,.021),vec3(1.,.024,.065),smoothstep(.21,.82,warn));
    vec3 ember=vec3(1.,.21,.025);
    float lit=driven*min(1.,heat*8.4);
    float field=smoothstep(.57,.74,dist);
    float wash=.12+.22*warn+.13*pattern+.13*pulse+.19*hatch*field;
    col=mix(col,col*.36+heatColor*wash*(.42+.58*field),lit);
    col+=lit*heatColor*(brightEdge*1.45+edgeTicks*charge+.23*exp(-edge*3.1));
    col+=lit*vec3(1.,.78,.44)*(.47*brightEdge+.62*edgeTicks+.16*pulse*hatch);
    col+=driven*live*(ember*(.46+.76*pattern)+vec3(.39,.17,.041)*ribs);
    // A cold return stroke marks the route left behind by a hit.
    col+=press.w*driven*fill*(.088+.38*brightEdge+.15*pattern);
    col+=vec3(.13,.25,.32)*depth*line(dist+.73,.039);
    if(profile.z<-.01) col=vec3(.018,.031,.047)+fill*.34*line(profile.z+.16,.038);
  }`
}

// Flecks leave the actual surface. Keep their height below the pilot's visor.
export function arenaFloor(root: T.Object3D) {
  const count = 96
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: new T.Color(0xff9b47).multiplyScalar(1.8), fog: false }),
    count,
  )
  mesh.frustumCulled = mesh.visible = false
  root.add(mesh)
  const mat = new T.Matrix4()
  return (g: Game, _t: number, reduced: boolean) => {
    const b = g.boss
    const f = b.active && !reduced ? floorState(b) : undefined
    mesh.visible = !!f?.live
    if (!f?.live) return
    let n = 0
    for (let i = 0; i < 256 && n < count; i++) {
      const r = 15.8 * Math.sqrt(((i * 97) % 257) / 257)
      const x = r * Math.cos(i * 2.4),
        z = r * Math.sin(i * 2.4)
      if (!hot(b.level, f.cycle, x, z, b.plates.echo, b.plates.cannons)) continue
      const u = (f.burn * 1.26 + i * 0.618) % 1
      const h = Math.sin(Math.PI * u) * (1 - 0.55 * f.burn)
      const w = 0.08 * h
      mat.makeScale(w, h * 0.71, w).setPosition(x, b.elevation(x, z) + 0.12 + h * 0.61, -z)
      mesh.setMatrixAt(n++, mat)
    }
    mesh.count = n
    mesh.instanceMatrix.needsUpdate = true
  }
}
