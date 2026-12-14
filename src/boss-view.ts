import { arc, firewall, lane, target } from './boss-signals.ts'
import { contactShadow, guardianRig, impact } from './boss-effects.ts'
import { arrows } from './board.ts'
import * as T from 'three'
import {
  add,
  batch,
  black,
  box,
  bright,
  copper,
  drum,
  gold,
  halo,
  hoop,
  mint,
  metal,
  steel,
  tau,
} from './geometry.ts'
import { beamStart, blastTick, clamp, fists, lockTick, returnTicks, reveal, towers } from './boss.ts'
import type { Game } from './sim.ts'

const glow = bright(mint, 1.5),
  scarlet = bright(0xff314c, 2),
  yellow = bright(gold, 1.7),
  blue = bright(0x43caff, 1.7)
const smooth = (t: number) => T.MathUtils.smoothstep(t, 0, 1)
type Update = (g: Game, time: number, back: T.Group, reduced?: boolean) => void

// A gyroscope with two counter-rotating rotors and a suspended lens.
export function helix() {
  const model = new T.Group()
  const shell = metal(0xed5931, 0.42),
    lamp = metal(mint)
  lamp.name = 'Lens'
  lamp.emissive.setHex(mint).multiplyScalar(1.7)
  const head = add(model, new T.Group())
  head.name = 'rubinHead'
  add(head, new T.Mesh(new T.IcosahedronGeometry(1.85, 1), shell))
  box(head, black, 3.55, 1.56, 1.35, 0, 0, 1.1, 0.5)
  for (const s of [-1, 1]) {
    box(head, lamp, 0.88, 0.32, 0.15, s * 0.77, 0, 1.8, 0.07).rotation.z = s * 0.28
    const rotor = add(model, new T.Group())
    rotor.name = s < 0 ? 'rubinLeft' : 'rubinRight'
    const r = s < 0 ? 2.85 : 3.65
    hoop(rotor, copper, r, 0.24, 0, false)
    hoop(rotor, lamp, r - 0.18, 0.073, 0, false)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6
      box(rotor, shell, 1.12, 0.62, 0.8, r * Math.sin(a), r * Math.cos(a), 0, 0.15).rotation.z = -a
    }
  }
  return model
}

// Build only the moving parts required by this course. Each cached model
// goes back to its neutral pose on a retry or when shown in the flythrough.
export function encounterArt(arena: T.Group, game: Game, core: T.Object3D, wings: T.Object3D[]): Update {
  const parts = add(arena, new T.Group())
  const perform = guardianRig(arena, core, wings, game)
  const level = game.level
  const marker = (parent: T.Group, material: T.Material, r: number) => {
    const g = add(parent, new T.Group())
    hoop(g, material, r, 0.072)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4
      box(g, material, 0.15, 0.09, 0.7, r * Math.sin(a), 0, r * Math.cos(a)).rotation.y = a
    }
    batch(g)
    return g
  }
  function build(): Update {
    switch (level) {
      case 'rubin': {
        const high = hoop(parts, yellow, 1.8, 0.16, 0, false)
        const low = hoop(parts, glow, 1.8, 0.16, 0, false)
        const shadow = marker(parts, glow, 1.8)
        return ({ boss: b }, time) => {
          const { x, z, high: jump } = b.hoop
          high.visible = jump
          low.visible = !jump
          const ring = jump ? high : low
          ring.position.set(x, jump ? 2.95 : 0.96, -z)
          shadow.position.set(x, 0.09, -z)
          wings.forEach((wing, i) => {
            wing.rotation.x = (i ? -1 : 1) * 0.63
            wing.rotation.z += (i ? -1 : 1) * time
          })
        }
      }
      case 'hopper': {
        const danger = target(parts,3.2,0xff2647)
        const eye = target(parts,1.85,mint)
        const slam = impact(parts,0xff832e)
        const lens=halo(parts,mint,4.7,.58)
        const point=new T.Vector3()
        return ({ boss: b }, time, back, reduced) => {
          const t = b.phase
          const returning = 1 - smooth((b.age - b.lastHit) / 40)
          const flight = clamp((t-42)/63)
          const landing = 1-smooth((t-324)/36)
          const dive = returning + smooth(flight)*landing
          const settle=t-105
          const shock=reduced||settle<0 ? 0 : (1-smooth(settle/34))*Math.cos(settle*.26)
          const {x,z}=b.eye
          danger(t<105,x,-z,time*1.72,clamp(t/105),true)
          slam(b.slam.x,.64,-b.slam.z,reduced ? 1 : settle/44, b.overdrive ? 3.2 : 5.2)
          back.visible = dive < .3
          const q = returning ? b.impact : b.eye
          const crouch = reduced ? 0 : smooth((t-14)/27)*(1-smooth((t-42)/17))
          const vault = reduced ? 0 : Math.sin(flight*Math.PI)*landing
          core.position.lerp(point.set(q.x,.26,-q.z),dive)
          core.position.y += (2.96*flight+1.16)*vault - .69*crouch
          core.rotation.x += (-Math.PI/2 - core.rotation.x)*dive + .36*vault
          core.rotation.y *= 1-dive
          core.rotation.z *= 1-dive
          const span = 1.15+.09*shock + .08*crouch - .08*vault
          core.scale.set(span,span-.13*crouch,1.12-.46*dive-.10*shock)
          wings.forEach((wing,i)=>{
            const s=i?1:-1
            wing.rotation.set(-.27*vault,0,s*(.42*crouch+.64*vault+.18*shock+.055*Math.sin(time*5)))
            wing.position.z = -.37+.63*crouch-.86*vault
          })
          const exposed=t>=105 && t<=324
          eye(exposed,x,-z,-time*2.6,clamp((324-t)/219),false,1.86)
          lens.visible=exposed
          lens.position.set(x,1.9,-z)
          lens.material.opacity=.41+.13*Math.sin(time*11)
        }
      }
      case 'volta': {
        const orb = add(parts, new T.Group())
        const plasma = bright(0x43caff,1.9)
        const brightCore = bright(0xfaffff,1.6)
        const spark = new T.MeshBasicMaterial({color:0x43caff,transparent:true,opacity:.37,blending:T.AdditiveBlending,depthWrite:false})
        add(orb, new T.Mesh(new T.IcosahedronGeometry(.63,1),brightCore))
        add(orb, new T.Mesh(new T.IcosahedronGeometry(.86,1),spark))
        for (let i=0;i<3;i++) {
          const orbit=hoop(orb,plasma,1.03+.08*i,.06,0,false)
          orbit.rotation.set(i*.85,i*1.12,i*.45)
        }
        const light=halo(orb,0x24cdff,6.6,.95)
        const path=lane(parts,0x43caff,1.9)
        const ring=target(parts,1.9,0x43caff)
        const bolts=wings.map(()=>arc(parts,0x42ebff))
        const source=new T.Vector3()
        const trail=add(parts,new T.InstancedMesh(new T.IcosahedronGeometry(.66,0),spark,9))
        trail.frustumCulled=false
        const matrix=new T.Matrix4()
        const pos=new T.Vector3()
        return (g, time, _, reduced) => {
          const b=g.boss, q=b.bolt
          const held=!!b.caught
          const age=b.age-b.lastHit
          const returning=age<returnTicks
          const u=clamp(age/returnTicks)
          const draw=smooth((b.phase-15)/57)
          const overload=held ? clamp((b.age-b.caught)/185) : 0
          const aligned=Math.abs(g.p.x-b.center.x-q.x)<1.9
          const tint=returning||held ? overload>.68 ? 0xff1d45 : gold : 0x43caff
          const incoming=!held && !returning
          path(incoming,q.x,-q.z,time,aligned,aligned&&g.tight>.55 ? mint:0x43caff)
          ring(incoming || held, held ? g.p.x-b.center.x:q.x,held ? b.center.z-g.p.z:-q.z,time*2,held?1-overload:clamp(b.phase/72),overload>.68,.16,tint)
          const flight=(p:T.Vector3,f:number) => {
            const v=clamp(f)
            p.set(b.impact.x*(1-v),2.55 + 2.12*v + .82*Math.sin(v*Math.PI),-b.impact.z*(1-v)-6.4*v)
          }
          if(returning) flight(orb.position,u)
          else if(held) orb.position.set(g.p.x-b.center.x,g.p.y-b.center.y+2.55,b.center.z-g.p.z)
          else orb.position.set(q.x,1.12 + 3.48*(1-draw),-q.z)
          const charge=returning||held ? 1 : smooth((age-returnTicks)/18)*(.62+.38*smooth(b.phase/52))
          orb.scale.setScalar(charge*(1+overload*.26+.045*Math.sin(time*17)))
          orb.rotation.set(time*4,time*2,time*3)
          light.material.color.setHex(tint)
          plasma.color.setHex(tint).multiplyScalar(1.7)
          spark.color.setHex(tint)
          trail.visible = !reduced && (returning || (incoming && b.phase>72))
          if(trail.visible){
            for(let i=0;i<trail.count;i++){
              const d=(i+1)/trail.count
              if(returning) flight(pos,u-d*.34)
              else pos.set(q.x,1.12,-q.z-Math.min(d*3.1,(b.phase-72)*.09))
              const s=1-d*.86
              matrix.makeScale(s,s,s).setPosition(pos)
              trail.setMatrixAt(i,matrix)
            }
            trail.instanceMatrix.needsUpdate=true
          }
          bolts.forEach((bolt,i)=>{
            const side=i?1:-1
            source.set(3.9*side,4.35,-7.2)
            if(held) source.set(orb.position.x+side*.54,orb.position.y-1.42,orb.position.z)
            bolt(!reduced && !returning && (held || (b.phase<72 && charge>.2)),source,orb.position,time+i*.27,.062,held?.24:.48)
          })
        }
      }
      case 'ampere': {
        const pink=bright(0xf961ff,1.75)
        const pickup=add(parts,new T.Group())
        box(pickup,pink,1.6,1.6,.57,0,0,0,.12).rotation.z=Math.PI/4
        box(pickup,black,1.1,.72,.28,0,0,.28,.13)
        for(const s of [-1,1]) box(pickup,pink,.15,.33,.13,s*.23,0,.43)
        halo(pickup,0xff38ff,6,.78)
        batch(pickup)
        const marks=fists.map(()=>target(parts,2.1,mint))
        const head=core.getObjectByName('ampereHead')!
        const shadow=wings.map(()=>contactShadow(parts,4.3,4.8))
        const coils=wings.map(()=>arc(parts,0xb064ff))
        const socket=new T.Vector3(),elbow=new T.Vector3()
        const power=target(parts,1.65,0xff67f5)
        return (g,time,back,reduced)=>{
          const b=g.boss
          const pickupPos=b.reactor
          pickup.visible=!g.mega
          pickup.position.set(pickupPos.x,1.4+.22*Math.sin(time*5),-pickupPos.z)
          pickup.rotation.y=.33*Math.sin(time*3)
          power(!g.mega,pickupPos.x,-pickupPos.z,time*2)
          const age=b.age-b.lastHit
          const open=b.hits<2?0:reduced?1:smooth((age-5)/27)
          const scan=Math.atan2(g.p.x-b.center.x,13)
          core.position.set(0,0,0)
          core.rotation.set(0,0,0)
          core.scale.setScalar(1)
          head.position.set(0,4.16+.2*Math.sin(time*3)-2.01*open,-8.7+3.46*open)
          head.rotation.set(-.29,scan*(.74-.54*open),.058*Math.sin(time*4))
          head.scale.setScalar(1.27-.18*open)
          back.visible=b.hits<2
          wings.forEach((wing,i)=>{
            const s=i?1:-1
            const broken=b.broken.has(i)
            const flying=broken && !reduced && b.impact.x===fists[i].x && age<65
            const t=flying ? clamp(age/65):0
            const ram=b.ram
            const speed=Math.max(1,Math.hypot(ram.x,ram.z))
            const approach=clamp(1-Math.hypot(g.p.x-b.center.x-fists[i].x,g.p.z-b.center.z)/7)
            const brace=g.mega ? approach : 0
            const float=.28*Math.sin(time*4+i)
            wing.visible=!broken||flying
            wing.position.set(s*3.17 + t*ram.x/speed*7.7, 2.06+float+17*t*(1-t),-1.74-.27*brace-t*ram.z/speed*7.7)
            wing.rotation.set(-.26+.2*brace+4*t, -.12*s*brace+s*t*4.2, .14*Math.cos(time*3+i)-s*(.22*brace+t*1.4))
            wing.scale.setScalar((1.11+.072*brace)*(1-smooth((t-.58)/.42)))
            wing.scale.z *= 1-.34*Math.sin(Math.PI*clamp(t*3))
            shadow[i](fists[i].x,0,broken?100:1.75)
            socket.set(s*2.15,head.position.y,-7.76)
            elbow.set(s*4.1,2.45+float,-2.36)
            coils[i](!reduced && !broken && b.age>95,socket,elbow,time+i,.068,.25)
          })
          marks.forEach((m,i)=>{
            const active=!b.broken.has(i)&&(i<2||b.hits===2)
            const q=fists[i]
            const imminent=Math.hypot(g.p.x-b.center.x-q.x,g.p.z-b.center.z-q.z)
            m(active,q.x,-q.z,time*1.5,g.mega ? clamp(1-imminent/8):0,!g.mega,.14,g.mega?mint:0xff4353)
          })
        }
      }
      case 'blackwell': {
        const nodes = towers.map((q) => {
          const g = add(parts, new T.Group(), q.x, 0, -q.z)
          drum(g, black, 1.26, 0.42, 0.2, 8)
          drum(g, copper, 0.86, 1.9, 1, 8)
          for (const y of [0.5, 1.1, 1.7]) hoop(g, yellow, 0.92, 0.09, y)
          add(g, new T.Mesh(new T.OctahedronGeometry(0.8), yellow), 0, 2.7)
          halo(g, gold, 5, 0.65, 0, 2.6)
          batch(g)
          return g
        })
        const track = marker(parts, yellow, 3.2),
          locked = marker(parts, scarlet, 3.2)
        const laser = drum(parts, scarlet, 0.05, 12, 6)
        const blast = drum(parts, bright(0xffbd63, 1.8), 3.2, 12, 6)
        return ({ boss: b }, time) => {
          nodes.forEach((o, i) => {const q=b.tower(i); o.position.set(q.x,0,-q.z);o.visible = !b.broken.has(i)})
          const { x, z } = b.lock
          track.visible = b.phase < lockTick
          locked.visible = !track.visible
          for (const m of [track, locked]) {
            m.position.set(x, 0.18, -z)
            m.rotation.y = time * 2
          }
          laser.position.set(x, 6, -z)
          const r = 0.06 + clamp((b.phase - lockTick) / (blastTick - lockTick)) ** 3 * 0.36
          laser.scale.set(r / 0.05, 1, r / 0.05)
          const age = b.age - b.lastBlast
          blast.position.set(b.blast.x, 6, -b.blast.z)
          blast.visible = age < 22
          blast.scale.setScalar(1 - clamp(age / 22))
        }
      }
      case 'kepler': {
        const ice = add(
          parts,
          new T.Mesh(
            new T.CircleGeometry(12, 80),
            new T.MeshBasicMaterial({ transparent: true, opacity: 0.23, color: 0x78dcff, depthWrite: false }),
          ),
          0,
          0.07,
        )
        ice.rotation.x = -Math.PI / 2
        const track=hoop(parts, blue, 6, 0.045, 0.11)
        track.position.z=2
        const shards = Array.from({ length: 6 }, (_, i) => {
          const g = add(parts, new T.Group()),
            mat = i % 2 ? scarlet : blue
          if (i % 2) {
            for (const sign of [-1, 1])
              box(g, mat, 0.34, 2.25, 0.45, 0, 1.1, 0, 0.07).rotation.z = sign * 0.76
          } else {
            add(g, new T.Mesh(new T.OctahedronGeometry(1), mat), 0, 1.25).scale.y = 1.32
            hoop(g, glow, 1.31, 0.064, 1.2)
          }
          hoop(g, mat, 1.45, 0.055, 0.15)
          halo(g, i % 2 ? 0xff3049 : 0x00ddff, 5, 0.65, 0, 1.1)
          batch(g)
          return g
        })
        return ({ boss: b }, time) => {
          track.visible=!b.overdrive
          shards.forEach((s, i) => {
            const q = b.crystal(i)
            s.visible = !b.broken.has(i)
            s.position.set(q.x, 0, -q.z)
            if (!(i % 2)) s.rotation.y = time * 2
          })
        }
      }
      case 'maxwell':
      case 'pascal': {
        const wall=firewall(parts)
        const piston=add(parts,new T.Group())
        const crown=add(piston,new T.Group())
        drum(piston,black,1.94,.27,.12,12)
        drum(crown,steel,1.83,.5,0,12)
        drum(crown,black,1.5,.04,.26,12)
        hoop(crown,glow,1.71,.105,.29)
        arrows(crown,0,.29,.45,0,glow)
        for(let i=0;i<8;i++){
          const a=i*tau/8
          box(crown,i%2?steel:glow,.26,1.53,.32,1.24*Math.sin(a),-.81,1.24*Math.cos(a)).rotation.y=a
        }
        batch(crown)
        const eye=marker(parts,yellow,1.32)
        const jet=impact(parts,mint)
        const focus=halo(parts,gold,6,.45)
        const coils=wings.map(()=>arc(parts,0xff842e))
        const hand=new T.Vector3(), edge=new T.Vector3()
        const landing=target(parts,1.8,mint)
        return (g,time,back,reduced)=>{
          const b=g.boss
          const d=b.front, side=b.beamAxis==='x'
          const age=b.phase-beamStart
          wall(d,side,!(b.crossed&1),b.beamDirection,b.phase,time)
          const jumping=level==='pascal'
          piston.visible=eye.visible=focus.visible=jumping
          const firing=reduced?0:smooth((age+10)/12)*(1-smooth((age-2)/34))
          if(jumping){
            const pad=b.piston
            const exposed=b.launched && b.launchAge<130 && !g.ground
            const lift=b.launched && !reduced ? smooth(b.launchAge/7)*(1-smooth((b.launchAge-7)/31)):0
            piston.position.set(pad.x,0,-pad.z)
            crown.position.y=.12+lift*1.52
            landing(true,pad.x,-pad.z,time,exposed?0:1,false,.435+lift*1.52)
            jet(pad.x,.54,-pad.z,b.launched&&!reduced?b.launchAge/44:1,3.8)
            const slide=reduced ? 1:smooth((b.age-b.lastHit)/32)
            const x=T.MathUtils.lerp(b.impact.x,b.highEyeX,slide)
            const y=4.4+.12*Math.sin(time*4)
            core.position.set(x,y,-6.2)
            core.scale.setScalar(1.09)
            back.position.x=x
            core.rotation.set(-.21,0,(1-slide)*.2)
            eye.position.set(x,y+.55,-3.67)
            eye.rotation.set(Math.PI/2-.21,time*1.65,0)
            eye.scale.setScalar(exposed?1.23:1)
            focus.position.copy(eye.position)
            focus.material.opacity=exposed?.84:.25
          }
          else{
            core.position.y-=firing*.62
            core.rotation.z+=side?-.13*b.beamDirection*firing:0
          }
          wings.forEach((wing,i)=>{
            const s=i?1:-1
            const cast=!side || s===-b.beamDirection ? firing : .35*firing
            wing.position.z+=cast*1.58
            wing.position.y-=cast*.89
            wing.rotation.x+=cast*.46
            wing.rotation.z-=s*cast*.28
            const zap=cast>.03 && !jumping
            if(zap){
              wing.updateMatrix()
              core.updateMatrix()
              hand.set(1.7*s,-.58,2.59).applyMatrix4(wing.matrix).applyMatrix4(core.matrix)
              const front=Math.abs(d)>13?-b.beamDirection*13:d
              const tip=Math.sqrt(196-front*front)*s
              edge.set(side?front:tip,.73,side?tip:-front)
            }
            coils[i](zap,hand,edge,time+.3*i,.105*cast,.32)
          })
        }
      }
      case 'turing': {
        const copies = [core.clone(), core.clone(), core.clone()]
        const crown = add(parts, new T.Group())
        for (const s of [-1, 0, 1])
          box(crown, yellow, 0.4, s ? 0.81 : 1.15, 0.42, s * 0.54, 0, 0, 0.06).rotation.z = -s * 0.32
        box(crown, yellow, 1.6, 0.27, 0.54, 0, -0.43, 0)
        halo(crown, gold, 5, 0.7)
        for (const o of copies) parts.add(o)
        const rings = copies.map(() => marker(parts, glow, 1.93))
        return ({ boss: b }, time, back) => {
          core.visible = back.visible = false
          crown.visible = b.phase < reveal
          copies.forEach((o, i) => {
            const q = b.moth(i)
            o.position.set(q.x, 2.25 + 0.16 * Math.sin(time * 4), -q.z)
            o.rotation.set(-0.39, 0, 0)
            o.scale.setScalar(0.52)
            rings[i].visible = b.phase >= b.shuffled
            rings[i].position.set(q.x, 0.09, -q.z)
            if (i === b.real) crown.position.set(q.x, 5, -q.z)
            for (const sign of [-1, 1])
              o.getObjectByName(sign < 0 ? 'turingLeft' : 'turingRight')!.rotation.y =
                sign * 0.43 * Math.sin(time * 7)
          })
        }
      }
    }
  }
  const update = build()
  return (g, time, back, reduced = false) => {
    parts.visible = g.boss.active && (!g.boss.defeated || (level === 'volta' && g.boss.age - g.boss.lastHit < returnTicks))
    perform(g, time, back, reduced, () => update(g, time, back, reduced))
  }
}
