import * as T from 'three'
import { windup, giant } from './foes.ts'
import type { Game } from './sim.ts'
import type { Level } from './levels.ts'

// Apply the marks to the machined surface itself. No floating planes:
// the warning follows each rising plate and terminates inside the rim.
export function battleWear(level: Level) {
  const bull = level === 'maxwell',
    coil = level === 'tesla'
  if (!bull && !coil && level !== 'rubin')
    return { header: '', scars: '', lane: '', uniforms: {} as Record<string, T.IUniform>, update: () => {} }
  const track = Array.from({ length: 4 }, () => new T.Vector4())
  const ramPath = new T.Vector4(),
    warning = new T.Vector4()
  const damage = new T.Vector2()
  const header = bull ? 'uniform vec4 track[4], ramPath, warning;\n' : 'uniform vec2 damage;\n'
  const scars = bull
    ? `
    for(int i=0;i<4;i++){
      vec2 axis=track[i].zw;
      float ll=dot(axis,axis);
      if(ll<.01)continue;
      vec2 pt=p-track[i].xy;
      float u=clamp(dot(pt,axis)/ll,0.,1.);
      vec2 d=pt-u*axis;
      float q=length(d);
      float along=dot(pt,axis)*inversesqrt(ll);
      float jag=abs(fract(along*.89)-.5)+.38*abs(fract(along*1.72)-.5);
      float furrow=abs(q-1.42+.2*jag);
      float crack=abs(fract(along*.74+.7*q+.51*jag)-.5);
      float burn=1.-smoothstep(.15,.43,furrow);
      float fissure=(1.-smoothstep(.016,.047,crack))*(1.-smoothstep(.24,1.17,furrow));
      col*=1.-.84*max(burn,fissure);
      col+=vec3(.014,.32,.72)*(.61*line(furrow,.059)+.4*fissure+.14*burn);
      col+=vec3(.029,.24,.31)*line(furrow-.35,.053);
    }
  `
    : `
    for(int i=0;i<2;i++){
      float s=i==0?-1.:1.;
      vec2 q=p-vec2(s*10.4,-1.7);
      float size=damage[i];
      if(size<=0.)continue;
      ${
        coil
          ? `
        float d=abs(q.x+.52*sin(q.y*1.4)+.14*sin(q.y*6.4));
        float wire=line(d,.08)+.44*line(d-.43,.035);
        float heat=size*(1.-smoothstep(3.,10.,abs(q.y)));
        col*=1.-.85*heat*(1.-smoothstep(.41,1.36,d));
        col+=heat*wire*vec3(.045,.65,.78);
      `
          : `
        // Broken skid marks from the claws. An intact gold circle here
        // would look like another playable hoop.
        float angle=atan(q.y,q.x+.001);
        float drag=sin(3.*angle+s)+.35*sin(11.*angle);
        float groove=length(q)-3.4+.12*drag;
        float score=size*smoothstep(-.25,.84,drag);
        float scratch=abs(fract(groove*4.3+.16*sin(angle*31.))-.5);
        col*=1.-score*(1.-smoothstep(.16,.68,abs(groove)))*.76;
        col+=score*vec3(.21,.089,.044)*line(scratch,.074)*line(groove,.38);
      `
      }
    }
  `
  const lane = bull
    ? `
    if(warning.x>0. && profile.z>=-.01){
      vec2 to=p-ramPath.xy;
      float fwd=dot(to,ramPath.zw);
      float across=abs(dot(to,vec2(ramPath.w,-ramPath.z)));
      float alpha=smoothstep(.15,1.12,fwd)*(1.-smoothstep(warning.y-.61,warning.y,fwd));
      alpha*=1.-smoothstep(15.05,15.92,length(p));
      alpha*=1.-smoothstep(2.07,2.38,across);
      float arrow=abs(fract((fwd+.64*across)*.4-warning.z)-.5);
      vec3 hot=mix(vec3(1.,.026,.061),vec3(1.,.42,.022),warning.w);
      vec3 paint=vec3(.126,.012,.043)+hot*(.5*line(arrow,.078)*step(across,1.48)+.18);
      paint+=hot*line(across-1.81,.16)*1.3+vec3(1.,.86,.42)*line(across-1.85,.052);
      col=mix(col,paint,alpha*warning.x);
    }
  `
    : ''
  return {
    header,
    scars,
    lane,
    uniforms: {
      track: { value: track },
      ramPath: { value: ramPath },
      warning: { value: warning },
      damage: { value: damage },
    },
    update(g: Game, still: boolean) {
      const b = g.boss
      const age = b.contactAge
      const loss = (n: number) => (b.damage > n ? 1 : b.damage < n ? 0 : T.MathUtils.smoothstep(age, 16, 68))
      damage.set(loss(1), loss(b.pips - 1))
      if (!bull) return
      const p = b.panic
      for (let i = 0; i < 4; i++) {
        const m = p?.tracks[i]
        if (m) track[i].set(m.x, m.z, m.dx * m.length, m.dz * m.length)
        else track[i].set(0, 0, 0, 0)
      }
      warning.x = 0
      const f = p?.foes.find((f) => !f.dead)
      if (!f || (f.state !== 'windup' && f.state !== 'charge')) return
      const a = g.tick - f.since,
        charging = f.state === 'charge'
      const distance = charging
        ? ((131 - a) * (f.size > giant ? 19 : 21)) / 120
        : 21 * T.MathUtils.smoothstep(a, 0, 29)
      ramPath.set(f.p.x - b.center.x, f.p.z - b.center.z, f.dir.x, f.dir.z)
      warning.set(
        charging ? 1 : T.MathUtils.smoothstep(a, 0, 10),
        distance,
        still ? 0 : g.tick / 46,
        Number(charging || a >= windup - 12),
      )
    },
  }
}
