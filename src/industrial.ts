import * as T from 'three'
import { moduleBank, visibleInstances, type DistrictKit } from './batch.ts'
import { add, black, box, bright, copper, localLights, metal, steel } from './geometry.ts'
import { channels, pumps, ship, waterHeight } from './cooling.ts'
import type { Game } from './sim.ts'
import { intakeAt } from './turbines.ts'
import type { Point } from './course.ts'
import { pours } from './workstations.ts'
import { grain } from './deck.ts'

function at(x: number, y: number, z: number, yaw = 0, scale = 1) {
  return new T.Matrix4()
    .makeRotationY(yaw)
    .scale(new T.Vector3(scale, scale, scale))
    .setPosition(x, y, -z)
}

export function industrialFinish(hot: boolean, kit: DistrictKit) {
  const skin = metal(0xffffff, hot ? 0.34 : 0.65, hot ? 0.36 : 0.265)
  skin.vertexColors = true
  skin.customProgramCacheKey = () => (hot ? 'kiln' : 'reservoir')
  skin.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    const vars = 'varying vec3 vStation;\n'
    shader.uniforms.flow = kit.flow
    shader.uniforms.tile = { value: grain }
    shader.vertexShader =
      vars +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vStation=(instanceMatrix*vec4(position,1.)).xyz;
    `,
      )
    shader.fragmentShader =
      vars +
      noise +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      vec3 coat=vColor.rgb;
      vec2 uv=vStation.xy+vec2(.73,.19)*vStation.z;
      float wear=noiseAt(uv*8.);
      diffuseColor.rgb*=.92+.19*wear;
      totalEmissiveRadiance+=coat*${hot ? '.10' : '.045'};
      ${
        hot
          ? `// Only the liquid yellow in the Blender palette passes this threshold.
      float core=smoothstep(.72,.89,coat.g-coat.b);
      float heat=noiseSum(uv*1.35+vec2(.12,-.32)*flow);
      totalEmissiveRadiance+=core*mix(vec3(.94,.068,.002),vec3(4.,1.16,.06),smoothstep(.21,.82,heat));
      totalEmissiveRadiance+=vec3(.39,.043,.005)*pow(.5+.5*normal.y,3.)*coat.r;
      totalEmissiveRadiance+=vec3(.27,.044,.008)*max(.0,-normal.y)*coat.r;`
          : coolantGlass
      }
    `,
      )
  }
  return skin
}

const noise = `
  uniform sampler2D tile;
  uniform float flow;
  float noiseAt(vec2 uv){return texture2D(tile,uv/256.).r;}
  float noiseSum(vec2 p){
    return noiseAt(p)*.54+noiseAt(p*2.35)*.27+noiseAt(p*5.63)*.14+noiseAt(p*12.7)*.05;
  }
`

// Only the acrylic, hardlines and LEDs use saturated blue paint. The red
// channel carries height in a reservoir and arclength in a bent hardline.
const coolantGlass = `
      float t=flow*.051;
      vec3 N=normalize(normal*mat3(viewMatrix));
      vec3 V=normalize(cameraPosition-vStation);
      float facing=clamp(dot(N,V),0.,1.);
      float rim=1.-facing;
      float grazing=pow(rim,2.);
      float bevel=pow(max(0.,dot(N,normalize(vec3(.4,.83,.21)))),8.);
      totalEmissiveRadiance+=vec3(.015,.083,.18)*(grazing+.32*bevel);
      if(coat.b>.94 && coat.g<.42){
        float side=smoothstep(-1.,1.,-vStation.x);
        vec3 ice=mix(vec3(.005,.78,.93),vec3(.159,.212,1.38),side);
        vec3 dye=vec3(.001,.012,.057);
        float glint=pow(max(0.,1.-abs(facing-.39)),26.);
        vec3 ref=reflect(-V,N);
        float bright=pow(abs(dot(ref,normalize(vec3(.65,.68,-.34)))),28.);
        vec3 streaks=vec3(.40,.69,1.)*(glint*.44+bright*.59+.10*grazing);
        diffuseColor.rgb=vec3(.004,.027,.063);
        if(coat.g<.14){
          float h=coat.r;
          float angle=atan(N.x,N.z);
          float spiral=angle*3.+h*31.-t*1.8;
          float level=.723+.013*sin(spiral)+.014*cos(2.*angle+t*2.);
          float edge=h-level;
          float churn=noiseSum(vStation.xz*.78+vec2(.55*t,0.)+sin(spiral)*.61);
          float vortex=pow(max(0.,cos(spiral+4.*churn)),4.)*churn;
          float lit=exp(-abs(edge)*7.)+.64*exp(-abs(h-.09)*6.);
          float foam=pow(max(0.,1.-abs(edge)*25.),3.);
          vec2 bubble=vec2(angle*14.,h*22.-t*3.);
          float id=floor(bubble.x);
          bubble.y+=17.4*sin(id*77.)+sin(id)*t;
          float bead=1.-smoothstep(.064,.12,length(fract(bubble)-.5));
          float fleck=bead*step(.61,noiseAt(floor(bubble)*2.12));
          vec3 fluid=dye*.62+ice*(.052+.33*lit+.39*vortex+.14*churn+.72*fleck);
          vec3 glass=vec3(.005,.023,.067)+ice*.052*cos(angle*8.);
          totalEmissiveRadiance=streaks+mix(fluid,glass,smoothstep(-.008,.008,edge))
                                +vec3(.27,1.68,1.97)*foam;
        }else{
          float s=coat.r*100.-t*3.4;
          float n=noiseSum(vec2(s*.86,(N.x+N.y+N.z)*3.1));
          float pulse=pow(.5+.5*cos(s*.94+1.6*n),5.);
          float flowLine=smoothstep(.57,.7,facing)*(.03+.62*pulse+.15*n)*(.46+.54*facing);
          float seam=1.-smoothstep(.0,.045,abs(facing-.62));
          float glimmer=pow(.5+.5*cos(N.x*22.+N.y*14.+N.z*24.+n*5.),12.);
          flowLine+=.36*seam+.35*glimmer*pulse;
          totalEmissiveRadiance=streaks+dye+ice*(flowLine+.018*n)
              +vec3(.14,.37,.62)*smoothstep(.64,.77,n);
        }
      } else if(coat.b>.94 && coat.g>.7){
        totalEmissiveRadiance=coat*2.35;
      } else if(coat.r>.96 && coat.g<.32){
        totalEmissiveRadiance=vec3(2.6,.33,.017);
      }
`

const metalFlow = `
  // Two layers of cooler oxide drift apart and expose hot metal at the folds.
  vec2 q=pos.xz*.38+vec2(.24,-.56)*t;
  vec2 curl = vec2(noiseSum(q*.82+vec2(.16*t,0.)),noiseSum(17.+q*.63))-.5;
  float n=noiseSum(q+curl*2.7);
  float heat=smoothstep(.23,.71,n);
  float vein=1.-smoothstep(.0,.072,abs(n-.52));
  vec3 color=mix(vec3(.095,.009,.023),vec3(1.58,.207,.007),heat);
  color+=vec3(1.59,.66,.081)*vein*vein;
  color+=vec3(.59,.13,.0)*smoothstep(.71,.86,noiseAt(q*12.));
  color*=.56+.44*smoothstep(0.,8.,abs(pos.x));
  color=mix(color,vec3(.33,.073,.102),smoothstep(27.,86.,range));
`

const waves = `
  // Project the banks and their vertical lights onto the moving water.
  vec2 q=pos.xz*vec2(.32,1.35);
  float swell=noiseSum(q*.36+vec2(.14,t*.58));
  float n=noiseSum(q+vec2(.36,-.94)*t+swell*2.5);
  float fine=noiseSum(q*2.6+vec2(-.61,.64)*t);
  float wave=(n-.5)*.8+(fine-.5)*.34;
  vec3 ray=normalize(world-cameraPosition);
  ray.y=abs(ray.y)+wave*.32;
  ray.x+=.26*wave;
  float reach=(21.-min(20.,abs(pos.x)))/max(.06,abs(ray.x));
  vec2 hit=pos.zy+reach*ray.zy;
  float stripe=abs(fract((hit.x+wave*8.)/14.)-.5);
  float reflected=(.24+1.4*exp(-stripe*26.)+.4*exp(-stripe*5.))
    *smoothstep(-6.,2.,hit.y)*(1.-smoothstep(8.,26.,hit.y));
  float outer=smoothstep(.03,.31,abs(ray.x));
  vec3 color=vec3(.001,.008,.031)+vec3(.0,.028,.093)*n;
  color+=mix(vec3(.005,.209,.31),vec3(.038,.086,.36),step(ray.x,0.))*reflected*(.32+n)*outer;
  float foam=1.-smoothstep(.0,.05,abs(n-.53));
  color+=vec3(.028,.22,.33)*foam*smoothstep(.51,.81,fine);
  color+=vec3(.23,.74,1.)*smoothstep(.67,.81,fine)*smoothstep(.43,.62,n);
  color*=.48+.52*smoothstep(1.,11.,abs(pos.x));
  color=mix(color,vec3(.006,.026,.067),smoothstep(28.,94.,range));
`

// In the map model the channel is a small tank. Sample the course's flow
// in local metres but keep reflections and haze in camera space.
export function channelSurface(
  flow: DistrictKit['flow'],
  hot: boolean,
  tank = new T.Vector4(0, 0, 0, 1),
  impact?: T.IUniform<number>,
) {
  return new T.ShaderMaterial({
    uniforms: { flow, tile: { value: grain }, tank: { value: tank }, ...(impact && { impact }) },
    vertexShader: `
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader: `
      varying vec3 world;
      uniform vec4 tank;
      uniform float impact;
      ${noise}
      void main(){
        vec3 pos=(world-tank.xyz)*tank.w;
        float t=flow*.051;
        float range=length(cameraPosition-world);
        ${
          impact
            ? `
        float distanceFromHit=length(world.xz);
        float age=max(0.,impact);
        float r=distanceFromHit+.18*(noiseSum(world.xz*3.+t)-.5);
        float lead=r-.56-age*${hot ? '3.7' : '5.1'};
        float echo=r-.36-max(0.,age-.43)*3.9;
        float force=smoothstep(.0,.06,age)*(1.-smoothstep(.42,.94,age));
        float sink=smoothstep(.43,.58,age);
        float ring=exp(-abs(lead)*3.5)*sin(lead*15.)*force+exp(-abs(echo)*5.)*sin(echo*21.)*sink;
        pos.xz+=world.xz/max(.01,distanceFromHit)*ring*.41;
        `
            : ''
        }
        ${hot ? metalFlow : waves}
        ${
          impact
            ? `
        float wall=exp(-abs(lead)*14.)*force+.56*exp(-abs(echo)*19.)*sink;
        float pool=exp(-r*r*1.35);
        color*=1.-.7*pool*(1.-sink);
        vec3 rim=${hot ? 'vec3(2.6,.72,.027)' : 'vec3(.16,.94,1.66)'};
        color+=rim*(wall+max(0.,ring)*.64+pool*(.16+.56*force+.25*sink));
        `
            : ''
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  })
}

// Carry the coolant underneath the enclosed tunnel so it also reads from above.
function channel(root: T.Group, kit: DistrictKit, end: number, hot: boolean) {
  const { start, width, y } = hot ? channels.ampere : channels.maxwell
  const material = channelSurface(kit.flow, hot)
  add(
    root,
    new T.Mesh(new T.PlaneGeometry(width, end - start).rotateX(-Math.PI / 2), material),
    0,
    y,
    -(start + end) / 2,
  )
}

export function pour(root: T.Group, kit: DistrictKit, x: number, y: number, z: number) {
  const flow = new T.ShaderMaterial({
    uniforms: { flow: kit.flow, tile: { value: grain } },
    vertexShader: `
      varying vec2 v;
      uniform float flow;
      void main(){
        v=uv;
        vec3 p=position;
        p.xz*=1.+.082*sin(p.y*4.+flow*.47);
        p.x-=.37*sin(uv.y*3.14159);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: `
      ${noise}
      varying vec2 v;
      void main(){
        float hot=smoothstep(.32,.69,noiseSum(vec2(38.*v.x,2.4*v.y+flow*.29)));
        vec3 glow=mix(vec3(1.32,.104,.004),vec3(5.,2.38,.35),hot);
        gl_FragColor=vec4(glow,1.);
        #include <colorspace_fragment>
      }
    `,
  })
  add(root, new T.Mesh(new T.CylinderGeometry(0.56, 0.78, 6.42, 16, 14), flow), x, y + 3.18, -z)
  // Tangential sparks scatter from the surface of the die and fall back under gravity.
  const sparks = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: { flow: kit.flow },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
      uniform float flow;
      varying float heat;
      void main(){
        float i=float(gl_InstanceID);
        float a=i*2.4;
        float u=fract(flow*.063+i*.3178);
        float speed=1.6+2.7*fract(i*.412);
        float vy=5.+9.*fract(i*.176);
        vec3 vel=vec3(speed*cos(a),vy*(1.-2.*u),speed*sin(a));
        vec3 p=u*vec3(vel.x,vy*(1.-u),vel.z);
        p+=vel*position.y*.042;
        p+=.087*vec3(position.x,0.,.42*position.x);
        heat=1.-u;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
      fragmentShader: `varying float heat;
    void main(){gl_FragColor=vec4(3.,.46,.014,heat);}`,
    }),
    104,
  )
  sparks.material.forceSinglePass = true
  sparks.boundingSphere = new T.Sphere(new T.Vector3(0, 1.8, 0), 5.6)
  add(root, sparks, x, y + 0.14, -z)
}

export function foundry(g: T.Group, root: T.Group, kit: DistrictKit, game: Game) {
  const end = game.course.arena.z - channels.ampere.setback
  const skin = industrialFinish(true, kit)
  const casters = pours.map(([x, y, z]) => at(x, y, z, x < 0 ? Math.PI : 0))
  for (const pose of casters) {
    const p = new T.Vector3().setFromMatrixPosition(pose)
    pour(root, kit, p.x, p.y, -p.z)
  }
  const kilns: T.Matrix4[] = []
  const windows = bright(0xff8627, 0.86)
  for (const side of [-1, 1]) {
    for (let i = 0; 4 + i * 17 < end; i++) {
      const z = 4 + i * 17
      const outer =
        (z > 345 && intakeAt('ampere', side, z, 7)) ||
        casters.some((m) => side * m.elements[12] > 0 && Math.abs(-m.elements[14] - z) < 13)
      const x = side * (outer ? 33 : 26)
      kilns.push(at(x, Math.min(11, z * 0.046) - 6 + 3 * Math.sin(i * 3.54), z, 0, 0.91))
      if (outer || z > game.course.chases[0].z - 16) continue
      box(g, steel, 1.75, 52, 1.66, side * 21, 8, -z - 7)
      for (let j = 0; j < 4; j++) box(g, copper, 2, 0.56, 1.91, side * 21, 6 + j * 5, -z - 7)
      if (i % 2 !== 0) continue
      if (side === 1) {
        box(g, black, 46, 2.2, 2.4, 0, 31, -z - 7)
        box(g, windows, 39, 0.2, 0.3, 0, 29.88, -z - 6.2)
      }
      box(g, steel, 1.35, 15, 1.4, side * 17, 25, -z - 7).rotation.z = side * 0.65
    }
  }
  // The press behind the checkered line mirrors the first pour.
  for (const s of [-1, 1]) {
    kilns.push(at(s * 25, game.course.arena.y - 9, game.course.arena.z + 6, -s * 0.75))
    const x = s * 14,
      y = game.course.arena.y - 1,
      z = game.course.finish + 5
    casters.push(at(x, y, z, s < 0 ? Math.PI : 0))
    pour(root, kit, x, y, z)
  }
  moduleBank(g, kit.source, 'Caster', skin, casters)
  moduleBank(g, kit.source, 'Kiln', skin, kilns)
  channel(root, kit, end, true)
  bulkhead(g, end, windows)
}

export function port(g: T.Group, root: T.Group, kit: DistrictKit, arena: Point) {
  const end = arena.z - channels.maxwell.setback
  const skin = industrialFinish(false, kit)
  const loops = pumps.map(([x, y, z, yaw]) => at(x, y, z, yaw))
  const carrier = at(ship.x, waterHeight - 0.08, ship.z, ship.yaw)
  moduleBank(g, kit.source, 'FlightDeck', skin, [carrier])
  const outlets = [-1, 1].map((s) => at(arena.x + s * 22, arena.y - 6, arena.z + 27, -s * 0.84, 0.86))
  const all = [...loops, ...outlets]
  moduleBank(g, kit.source, 'Loop', skin, all)
  impellers(g, kit, all)
  const radiators: T.Matrix4[] = []
  for (const side of [-1, 1]) {
    for (let z = 4; z < end; z += 26) {
      radiators.push(at(side * (z > 370 ? 37 : 35), 2 + Math.min(11, z * 0.046), z, (-side * Math.PI) / 2))
    }
  }
  moduleBank(g, kit.source, 'Radiator', skin, radiators)
  channel(root, kit, end, false)
  bulkhead(g, end, bright(0x5de9f5))
  return waterline(root, kit, loops, carrier)
}

// Rotate in the local XY plane around the exported shaft. The meshopt
// position offset must be removed before turning a quantised vertex.
export function impellers(root: T.Group, kit: DistrictKit, loops: T.Matrix4[]) {
  const mesh = kit.source.getObjectByName('Impeller')?.getObjectByProperty('isMesh', true)
  if (!(mesh instanceof T.Mesh)) return
  const pivot = mesh.worldToLocal(new T.Vector3())
  const alloy = metal(0x709aab, 0.72, 0.24)
  alloy.onBeforeCompile = (shader, renderer) => {
    localLights(shader, renderer)
    shader.uniforms.flow = kit.flow
    shader.uniforms.pivot = { value: pivot }
    shader.vertexShader =
      'uniform float flow; uniform vec3 pivot;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
        #include <beginnormal_vertex>
        float a=flow*.086*sign(instanceMatrix[3].x);
        mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
        objectNormal.xy=spin*objectNormal.xy;
      `,
        )
        .replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        transformed.xy=spin*(transformed.xy-pivot.xy)+pivot.xy;
      `,
        )
  }
  const motor = new T.Matrix4().makeTranslation(5.76, 5.55, 5.04)
  moduleBank(
    root,
    kit.source,
    'Impeller',
    alloy,
    loops.map((pose) => pose.clone().multiply(motor)),
  )
}

function bulkhead(g: T.Group, z: number, lamp: T.Material) {
  box(g, steel, 106, 11, 1.2, 0, -10, -z)
  box(g, black, 106, 0.62, 1.54, 0, -4.52, -z)
  for (let i = -9; i <= 9; i++) {
    box(g, copper, 4.59, 0.44, 1.58, i * 5.7, -4.45, -z)
    box(g, lamp, 3.8, 0.12, 1.62, i * 5.7, -4.45, -z)
  }
}

// One sheet of disturbed water at every submerged fitting. Use the same
// shader under each moving block so its reflection follows the slide.
function waterline(root: T.Group, kit: DistrictKit, loops: T.Matrix4[], carrier: T.Matrix4) {
  const foam = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { flow: kit.flow, tile: { value: grain } },
    vertexShader: `
      varying vec3 water;
      varying float radius;
      varying vec2 p;
      void main(){
        p = position.xz;
        vec4 here=vec4(position,1.);
        #ifdef USE_INSTANCING
        here=instanceMatrix*here;
        float halfWidth=instanceMatrix[0].x;
        p*=halfWidth;
        radius=halfWidth-3.7;
        #else
        radius=1.97;
        #endif
        water=(modelMatrix*here).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(water,1.);
      }
    `,
    fragmentShader: `
      varying vec2 p;
      varying vec3 water;
      varying float radius;
      ${noise}
      void main(){
        float t=flow*.074;
        float n=noiseSum(water.xz*1.72+vec2(.31,-.92)*t);
        float r=length(p);
        #ifdef FLIGHT_DECK
          float dist=max(abs(p.x)-3.72,max(-p.y-16.,p.y-17.8));
          dist=max(dist,.93*abs(p.x)+p.y*.36-7.9);
        #else
          float dist=r-radius;
        #endif
        float delta=dist+(n-.5)*.81;
        float fade=1.-smoothstep(.05,3.6,dist);
        float crests=pow(.5+.5*cos(delta*7.7-t*3.4),7.);
        float spray=smoothstep(.35,.76,n)*(.68*crests+exp(-abs(delta)*2.1));
        vec3 glow=mix(vec3(.073,.22,.89),vec3(.012,.69,.97),step(.0,water.x));
        vec3 light=glow*(.63*exp(-abs(delta)*1.6)+.21*crests)+vec3(.34,.7,.9)*spray;
        gl_FragColor=vec4(light,fade*(.53+.47*crests));
        #include <colorspace_fragment>
      }
    `,
  })
  // Local coordinates of the three feed pipes and the main reservoir.
  const feet = [
    [-6.54, 7.26, 0.86],
    [1.33, 7.26, 0.75],
    [10.2, 7.26, 0.75],
    [-6.55, 0, 3.8],
  ]
  const quad = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  quad.computeBoundingBox()
  const units = loops.flatMap((loop) =>
    feet.map(([x, z, r]) => {
      const p = new T.Vector3(x, 0, z).applyMatrix4(loop)
      const pose = new T.Matrix4().makeScale(r + 3.7, 1, r + 3.7).setPosition(p.x, waterHeight + 0.04, p.z)
      return { pose, bounds: quad.boundingBox!.clone().applyMatrix4(pose) }
    }),
  )
  root.add(visibleInstances(quad, foam, units))
  const trail = foam.clone()
  trail.defines = { FLIGHT_DECK: 1 }
  trail.uniforms = foam.uniforms
  const mesh = new T.Mesh(new T.PlaneGeometry(17, 48).rotateX(-Math.PI / 2), trail)
  mesh.applyMatrix4(carrier)
  mesh.position.y = waterHeight + 0.05
  root.add(mesh)
  return foam
}
