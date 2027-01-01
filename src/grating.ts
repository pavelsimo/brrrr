import type { Surface } from './course.ts'
import type { Level } from './levels.ts'

// A roof has a machine family and one of three access covers. Keep the
// moving and disappearing tiles, launchers and boost strips solid.
const copper = 1,
  coolant = 2,
  signal = 3
const rotating = 0,
  split = 3,
  span = 6
const roofs: Record<Level, [number, RegExp, RegExp]> = {
  // Machine, flywheel lids, split walkways
  tesla: [copper, /^(bus|dispatch)$/, /^(runway|join1|join2)$/],
  hopper: [coolant, /^(sync|join1)$/, /^(sprint|merge)$/],
  volta: [copper, /^(bank|merge)$/, /^(bus|fuse|tunnelExit|dispatch)$/],
  ampere: [coolant, /^(sync|dispatch)$/, /^(bank|bus|join1)$/],
  kepler: [coolant, /^(iceRun|join1)$/, /^(runway|dispatch|iceField)$/],
  rubin: [copper, /^(ridge|valley|join2)$/, /^(runway|west|east|launch|dispatch|hub1)$/],
  fermi: [copper, /^(octave|join0)$/, /^(runway|dispatch|join1)$/],
  maxwell: [coolant, /^(bank|dispatch)$/, /^(west|east|join1)$/],
  pascal: [coolant, /^(ledge5|dispatch)$/, /^(ledge2|ledge8|join1)$/],
  turing: [signal, /^(bank2|bank4|join1)$/, /^(bank1|bank3|dispatch)$/],
  blackwell: [signal, /^(bank|merge|join1)$/, /^(bus|sprint|dispatch)$/],
  ada: [signal, /^(sky|moon|focus|join0)$/, /^(west|east|dawn|sun|flare|dispatch)$/],
}

const longCrossings = new Set([
  'freight',
  'express',
  'flyover',
  'northBus',
  'southBus',
  'ram',
  'runout',
  'foundry',
  'smelter',
  'unloading',
  'eclipse',
  'anvil',
  'cacheBend',
])

export function roofGrate(level: Level, s: Surface) {
  const [machine, flywheel, walkway] = roofs[level]
  const { w, d, id } = s
  if (!w || !d || s.mech) return 0
  // Only Tesla carries the formation traces onto this landing.
  if (level === 'tesla' && id === 'runout') return 0
  if (flywheel.test(id) || (w >= 20 && d >= 20)) return rotating + machine
  if (walkway.test(id) || id === 'hub0' || id === 'hub2') return split + machine
  if (d >= 15 && w >= 6 && (/^k[0-9]+x/.test(id) || longCrossings.has(id))) return span + machine
  return 0
}

// The same low, indirect light is visible through the top and the sides.
export const machineLight = `
  float machineType(float cover) {
    return mod(cover-1.,3.)+1.;
  }
  vec3 machineLight(float machine) {
    if(machine<1.5) return vec3(.96,.205,.076);
    if(machine<2.5) return vec3(.082,.413,.72);
    return vec3(.39,.204,.64);
  }
`

// A closed plenum seen through thousands of holes. Intersect the eye ray
// with successive layers inside it, in metres below the walking surface.
// Resolving both faces of the punched sheet here lets distant holes converge
// to their mean coverage instead of sparkling or requiring alpha sorting.
export const grating = `
  ${machineLight}
  vec3 plenum(vec2 p, vec2 ray, float radius, bool wheel, float machine, vec3 lamp, float aa) {
    vec3 shadow = vec3(.004,.009,.019);
    vec3 glow;
    #ifdef USE_SHADOWMAP
      if (wheel) {
        // The rotor and the bank of stationary copper shoes above it
        // subtend different angles as you run over the inspection cover.
        vec2 motor = p - 1.48*ray;
        float r = length(motor)/radius;
        float a = atan(motor.y,motor.x+.0001)/6.2831853;
        float spin = current*.004;
        float phase = a + spin;
        float ring = band(r-.42,.037,.026)+band(r-.89,.036,.035);
        float spill = band(r-.66,.20,.095);
        float core = band(r,.37,.11);
        glow = shadow+vec3(.014,.028,.052)*core;
        if(machine<1.5){
          float coil = band(fract(phase*9.)-.5,.334,.059);
          float conductor = band(fract(r*11.)-.5,.22,.11);
          glow += lamp*(.29*ring+.031*core+spill*(.037+.30*coil));
          glow += vec3(.131,.072,.036)*coil*conductor*spill;
        }else if(machine<2.5){
          // Swept channels carrying coolant into the central bearing.
          float channel=fract(phase*7.+r*1.27)-.5;
          float rib=band(channel,.29,.12);
          glow+=lamp*(.31*ring+(.08+.27*rib)*spill);
          glow+=vec3(.08,.14,.23)*band(channel-.138,.052,.044)*spill;
        }else{
          // Three concentric data buses running in opposite directions.
          float track=floor(r*5.);
          float arc=fract(4.*a+track*.366+sign(2.5-track)*spin*6.)-.5;
          float bus=band(fract(r*5.)-.5,.31,.16);
          glow+=lamp*(.058*ring+.13*spill+bus*spill*(.15+.46*band(arc,.3,.04)));
          glow+=vec3(.145,.195,.21)*bus*spill*band(arc-.24,.038,.03);
        }
        vec2 stator = p - .66*ray;
        float v = length(stator)/radius;
        float az = atan(stator.y,stator.x+.0001)*3.81972;
        float shoe = band(v-.93,.132,.045)*band(fract(az)-.5,.39,.066);
        glow = mix(glow,shadow+lamp*(.033+.21*band(v-.82,.028,.03)),shoe);
        glow *= 1.-.81*smoothstep(.92,1.14,v);
      } else {
        // Alternate supply and return by pipe, keeping each moving
        // band continuous across its cylinder and behind the clamps.
        vec2 pipe = p - ray*1.72;
        float x = abs(pipe.x)-radius;
        float index = floor(x*.47+.5);
        float direction = mod(index,2.)*2.-1.;
        float lane = x*.47-index;
        float tube = band(lane,.34,.055);
        float front = fract(pipe.y*.064+direction*current*.023+index*.51);
        float travel = band(front-.5,.135,.11);
        float highlight = band(lane+.16,.047,.056);
        float fins = band(fract(pipe.y*.62)-.5,.083,.054+aa);
        float arc = clamp(1.-6.9*lane*lane,0.,1.);
        glow = shadow+lamp*(.017+arc*(.105+.32*travel)+.12*highlight);
        glow += vec3(.032,.065,.114)*tube*highlight;
        glow *= 1.-.72*fins;
        // A slim polished return line is in front of the thicker tube.
        float line=abs(fract((abs(p.x-ray.x*.91)-radius)*.47)-.5);
        glow=mix(glow,shadow+vec3(.10,.125,.17)*band(line-.043,.019,.02),band(line,.078,.025));
        vec2 brace = p-ray*.52;
        float bar = abs(fract((brace.y+.4*abs(brace.x))*.18)-.5);
        glow = mix(glow,shadow+lamp*.03*band(bar-.043,.012,.01),band(bar,.058,.012));
      }
    #else
      // A single, static layer on low graphics.
      vec2 uv=p-ray*1.14;
      float source=wheel ? band(length(uv)/max(radius,.01)-.67,.18,.13)
                         : band(fract((abs(uv.x)-radius)*.47)-.5,.25,.16);
      glow=shadow+lamp*(.028+.144*source);
    #endif
    return glow;
  }

  void grating(vec2 p, vec2 size, float type, vec2 ray, float aa, float wear,
               inout vec3 body, inout float joint, inout float chamfer, inout vec2 bevelDir,
               inout float satin, out vec4 well, out float grateMask) {
    bool wheel = type<3.5;
    bool twin = type<6.5;
    float machine = machineType(type);
    vec3 lamp = machineLight(machine);
    well = vec4(0.);
    grateMask = 0.;
    vec2 bay = size - vec2(1.86,1.36);
    float radius;
    float dist;
    vec2 dir;
    vec2 q = p;
    float stud;
    float seatLine;
    if(wheel){
      float rows = max(1.,floor(size.y/size.x+.5));
      float stepZ = 2.*size.y/rows;
      q.y -= (floor((p.y+size.y)/stepZ)+.5)*stepZ-size.y;
      radius = min(bay.x,stepZ*.5-1.32);
      float r = length(q);
      dist = radius-r;
      dir = q/max(.001,r);
      // Motor lids follow the circular bearing. Coolant hatches have
      // chamfered corners, the data links fit a hexagonal metal bezel.
      float angle = atan(q.y,q.x+.0001);
      float repeats = 12.;
      if(machine>1.5){
        float sides = machine>2.5 ? 6. : 8.;
        float side = 6.2831853/sides;
        float axis = round(angle/side)*side;
        dir=vec2(cos(axis),sin(axis));
        dist=radius*cos(.5*side)-dot(q,dir);
        repeats = sides*2.;
      }
      float arc = angle*repeats/6.2831853;
      stud = abs(fract(arc)-.5)*radius*6.2831853/repeats;
      seatLine=(fract(arc+.5)-.5)*radius*6.2831853/repeats;
    }else{
      float spine = min(1.94,size.x*.31);
      radius = twin ? .5*(bay.x+spine) : 0.;
      float rows = max(1.,round((2.*size.y-1.42)/8.5));
      float stepZ = (2.*size.y-1.42)/rows;
      vec2 uv=vec2(abs(p.x)-radius,mod(p.y+size.y-.71,stepZ)-.5*stepZ);
      vec2 rim=vec2(bay.x-radius,.5*stepZ-.64)-abs(uv);
      float corner=.7071*(rim.x+rim.y-min(.71,(bay.x-radius)*.49));
      dist=min(min(rim.x,rim.y),corner);
      dir=(dist==corner ? vec2(.7071) : step(rim,rim.yx))*sign(uv)*vec2(sign(p.x),1.);
      stud = max(rim.x,rim.y)-.79;
      seatLine = uv.y;
    }
    if(dist<-.63-aa) return;

    // The bright-cut mounting ring sits proud of the black gasket. Its
    // worn outer shoulder is wide enough to catch the grazing sunlight.
    float field=smoothstep(-aa,aa,dist);
    float frame=smoothstep(-.61-aa,-.53+aa,dist);
    float seal = max(band(dist+.54,.054,aa),band(dist+.066,.067,aa));
    float lip = band(dist+.166,.048,aa)+band(dist+.446,.048,aa);
    float screw=length(vec2(dist+.312,stud));
    float seat=band(screw,.106,aa);
    float head=band(screw,.06,aa);
    // Dark oxide stays near the seam. The shine is broken on the lip
    // and around the locking dogs where the face has been handled.
    float dog = band(seatLine,.35,aa)*band(dist+.32,.275,aa);
    float nick = smoothstep(.074,.21,wear);
    float bruise = smoothstep(.10,.26,-wear);
    vec3 steel = mix(vec3(.113,.17,.23),vec3(.31,.36,.405),.54+wear);
    vec3 flange = steel*(.94+.9*wear)+vec3(.144,.18,.219)*lip;
    float latch = band(seatLine,.196,aa)*band(dist+.316,.153,aa);
    flange = mix(flange,vec3(.037,.053,.085),dog);
    flange += vec3(.42,.212,.079)*latch*(1.-nick*.75);
    flange += lamp*.20*band(dist+.233,.022,aa)*(1.-dog);
    flange *= 1.-.95*max(seat,seal);
    flange += vec3(.27,.34,.41)*head;
    flange += vec3(.35,.34,.34)*nick*(lip+.5*seal);
    flange *= 1.-.47*bruise;
    vec3 sheet = vec3(.066,.115,.163)*(1.+wear*1.18);
    sheet *= .37+.63*smoothstep(.02,.48,dist);
    body=mix(body,mix(flange,sheet,field),frame);
    joint=mix(joint,max(seal,seat),frame);
    grateMask=field;
    bevelDir=mix(bevelDir,dir*sign(-dist-.31),frame);
    chamfer=mix(chamfer,lip,frame);
    satin=mix(satin,.39+field*.43,frame);
    if(dist< -aa) return;

    // Stagger the round punches. The long spans use radiused slots.
    bool hex = machine>2.5;
    vec2 pitch=wheel ? vec2(.319,.278) : vec2(.537,.308);
    if(hex) pitch=vec2(.373,.323);
    vec2 cell=p/pitch;
    cell.x+=.5*mod(floor(cell.y),2.);
    vec2 slot=(fract(cell)-.5)*pitch;
    float stretch=wheel || hex ? 0. : .109;
    float bore=hex ? .14 : (wheel ? .123 : .11);
    vec2 upper=slot;
    upper.x-=clamp(upper.x,-stretch,stretch);
    vec2 lower=slot-.028*ray;
    lower.x-=clamp(lower.x,-stretch,stretch);
    float top=length(upper);
    float bottom=length(lower);
    if(hex){
      top=max(abs(upper.x),dot(abs(upper),vec2(.50,.866)));
      bottom=max(abs(lower.x),dot(abs(lower),vec2(.50,.866)));
    }
    float a=1.-smoothstep(bore-aa,bore+aa,top);
    float b=1.-smoothstep(bore-aa,bore+aa,bottom);
    float resolution=1.-smoothstep(.028,.103,aa);
    float hole=mix(.53,a,resolution);
    float open=mix(.78*(1.-smoothstep(3.,9.,length(ray))),b,resolution);
    vec3 inside=plenum(q,ray,radius,wheel,machine,lamp,aa);
    inside *= .46+.54*smoothstep(.0,.48,dist);
    vec3 lipWall=vec3(.008,.015,.029)+inside*.16;
    well=vec4(mix(lipWall,inside,open),hole*field);
    float bevel=band(top-bore-.013,.012,aa)*resolution;
    body += (.059+.046*upper.y/bore+nick*.076)*bevel;
    body += inside*.044*field;
    bevelDir=-upper/max(top,.001);
    chamfer=bevel*.46;
  }
`
