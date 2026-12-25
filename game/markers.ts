import {posts} from './protection'
import {resolveLine} from './deployment'
import {fill,label,line,type Paint} from './ground'
import {Y,centerOf,markers,markerBand,camera,project} from './projection'
import {shelter} from './rescue'
import {position,clamp,areas,gaps,facilities,point,rank,restLine,validLine,type Game,type Line} from './world'
import {groupLine,selected as selectedIds} from './selection'
import {incoming} from './clash'
import {supportLine,type Move} from './sim'
import type {Session} from './controller'

export type Focus={selected:number,group?:number[],box?:{start:{x:number,y:number},end:{x:number,y:number}},preview:Line|null,busMode:boolean,flow:boolean,hoverGap:number,hoverArea:number,band?:ReturnType<typeof markerBand>}
const amber='#ffda7c',mint='#85f4df',orange='#ff956c'
function token(c:Paint,x:number,y:number,msg:string,color:string){
  const w=msg.length*23+20
  fill(c,x-w/2,y-17,w,35,'#091222eb')
  fill(c,x-w/2,y-17,3,35,color)
  label(c,msg,x,y+1,21,color)
}
function badge(c:Paint,x:number,y:number,id:number,hot:boolean,org:number){
  const accent=org<40?orange:hot?amber:mint
  c.beginPath();c.moveTo(x-21,y-21);c.lineTo(x+21,y-21);c.lineTo(x+21,y+12)
  c.lineTo(x,y+24);c.lineTo(x-21,y+12);c.closePath()
  c.fillStyle=hot?amber:'#101c2af7';c.fill()
  c.lineWidth=hot?3:2;c.strokeStyle=hot?'#422d18':accent;c.stroke()
  fill(c,x-15,y-14,30,3,hot?'#805129':accent)
  label(c,String(id+1),x,y+3,24,hot?'#171924':'#f2f2e4','center',900)
}
function target(c:Paint,g:Game,l:Line){
  const valid=validLine(g,l)
  const occupied=rank(l).some(k=>g.occ[k]>=216)
  const color=!valid?'#f07051':occupied?'#eda64a':amber
  const dx=Math.cos(l.angle)*l.width/2,dy=Math.sin(l.angle)*l.width/2
  const view=camera(g)
  const {x:ax,y:ay}=view(l.x-dx,l.y+.5-dy),{x:bx,y:by}=view(l.x+dx,l.y+.5+dy)
  if(g.training)for(const k of rank(l)){
    if(k<0)continue
    const q=point(k),p=view(q.x,q.y)
    c.beginPath();c.ellipse(p.x,p.y,5*p.scale,3*p.scale,-.2,0,Math.PI*2)
    c.fillStyle=color+'b0';c.fill()
  }
  line(c,ax,ay,bx,by,'#0b0d19',7)
  line(c,ax,ay,bx,by,color,3)
  for(let j=0;j<=l.width;j+=2){
    const r=j/l.width
    const x=ax+(bx-ax)*r,y=ay+(by-ay)*r
    line(c,x,y,x+9*Math.sin(l.angle),y-6*Math.cos(l.angle),color,4)
  }
  const center=view(l.x,l.y)
  if(!valid||occupied){
    const y=g.training&&center.y<318?center.y+46:center.y-41
    token(c,clamp(center.x,80,1840),y,!valid?'배치 불가':'혼잡',color)
  }
}
function route(c:Paint,x:number,y:number,endX:number,endY:number,time:number,color=amber){
  const dx=endX-x,dy=endY-y
  const length=Math.hypot(dx,dy)
  if(length<47)return
  const u=x+dx*.46,v=y+dy*.45-clamp(Math.abs(dx)*.1,5,75)
  c.save()
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,endX,endY)
  c.lineWidth=6;c.strokeStyle='#0b0f18bb';c.stroke()
  c.lineWidth=3;c.strokeStyle=color;c.setLineDash([12,9]);c.lineDashOffset=-time*2;c.stroke()
  const a=Math.atan2(endY-v,endX-u)
  c.setLineDash([])
  for(const sign of [-1,1])line(c,endX,endY,endX-15*Math.cos(a+.52*sign),endY-15*Math.sin(a+.52*sign),color,4)
  c.restore()
}
function destination(g:Game,m:Move){
  if(m.kind==='protect')return {...g.squads[m.squad].line,x:59,y:39}
  if(m.kind==='support')return supportLine(g,m.area,m.squad)
  return m.kind==='rest'?restLine(m.squad):m.line
}
export function routes(c:Paint,session:Session,f:Focus,tick:number,time:number){
  const g=session.game,view=camera(g)
  if(f.flow)for(const front of g.fronts){
    const advance=front.rush>tick
    if(!advance&&!incoming(g,front))continue
    const u=areas[front.id].x+(advance?0:front.edge*5),dir=advance?1:-1
    const shift=(time*.06)%1
    c.save()
    for(let j=0;j<3;j++){
      const d=j+shift
      const {x,y:tip}=view(u,(advance?45:59)+dir*d*2)
      c.globalAlpha=.7*Math.sin(d/4*Math.PI)
      for(const side of [-1,1]){
        const wing=view(u+side*1.56,(advance?45:59)+dir*(d*2-1.35))
        line(c,wing.x,wing.y,x,tip,'#221824',8)
        line(c,wing.x,wing.y,x,tip,advance?'#96fff7':'#ffd192',4)
      }
    }
    c.restore()
  }
  for(const s of g.squads){
    const i=s.id,q=session.pending[i].move,selected=selectedIds(f).includes(i)
    const hover=selected&&f.hoverArea>=0&&f.hoverArea!==s.site
    const pending=selected&&f.preview?groupLine(f.preview,selectedIds(f).indexOf(i)):null
    if(!q&&!hover&&!pending&&(!s.moving||s.arrived>36||s.advance||s.rally))continue
    const requested=pending??(hover?supportLine(g,f.hoverArea,i):q?destination(g,q):s.line)
    const projected=pending||q?.kind==='place'?resolveLine(g,requested,i):requested
    const l=projected??requested
    if(g.training&&pending&&projected&&l.y!==requested.y){
      const p=view(requested.x,requested.y),actual=view(l.x,l.y)
      line(c,p.x,p.y,actual.x,actual.y,'#ff9265bb',2)
      token(c,p.x,p.y+38,'전열에 맞춰 배치',amber)
    }
    const from=centerOf(g,i,tick)
    const a=view(from.x,from.y),b=view(l.x,l.y)
    route(c,a.x,a.y,b.x,b.y,time,selected?amber:'#adf3fbab')
    if(pending||q?.kind==='place'||(g.training&&hover))target(c,g,l)
    else if(q)token(c,b.x,b.y,String(i+1)+' 예약',amber)
  }
}
export function shieldArc(c:Paint,g:Game,tick:number){
  const r=g.training?.guard
  if(!r)return
  const feet=posts(r).map(k=>{
    const a=g.people[g.occ[k]],inPlace=a?.duty==='guard'&&r.guards.includes(a)
    const q=inPlace?position(a,tick):point(k)
    return {...project(q.x,q.y),safe:inPlace&&(r.formed||a.due<=tick)}
  })
  c.save()
  c.beginPath()
  for(const p of feet)c.lineTo(p.x,p.y)
  c.closePath()
  c.fillStyle=r.formed?'#5ee8b927':'#ffca6d10';c.fill()
  c.lineWidth=3;c.strokeStyle='#ffdf91cf';c.setLineDash([5,6]);c.stroke()
  c.setLineDash([])
  feet.forEach((p,i)=>{
    const q=feet[(i+1)%feet.length]
    if(p.safe&&q.safe){
      line(c,p.x,p.y,q.x,q.y,'#102129',7)
      line(c,p.x,p.y,q.x,q.y,mint,4)
    }
  })
  c.restore()
}
function rescueMarkers(c:Paint,g:Game,tick:number,plan:Session['escortPlan']){
  const t=g.training!
  const event=t.incident
  if(event&&['open','mediating','approach','escort','returning'].includes(event.phase)){
    const active=event.phase==='open'
    for(const person of [event.actor,...event.officers]){
      if(person.state==='gone'||person!==event.actor&&!person.duty)continue
      const pos=position(person,tick),p=project(pos.x,pos.y)
      c.beginPath();c.ellipse(p.x,p.y,15,8,0,0,Math.PI*2)
      c.strokeStyle='#15212d';c.lineWidth=7;c.stroke()
      c.strokeStyle=person===event.actor?orange:amber;c.lineWidth=3;c.stroke()
      if(person!==event.actor)continue
      line(c,p.x,p.y-42,p.x,p.y-63,orange,3)
      token(c,p.x,p.y-77,active?'밀침':event.phase==='mediating'?'대화 중':event.phase==='approach'?'분리 중':'인계 중',orange)
    }
  }
  const people=t.people.filter(p=>p.state!=='gone').map(p=>{
    const pos=position(p,tick)
    return {...project(pos.x,pos.y),worldX:pos.x,protected:t.safe.includes(p.id),side:p.rescueGate??plan??t.exit}
  })
  if(!people.length)return
  const first=people[0]
  for(const side of [0,2] as const){
    if(t.lesson===0&&side===2)continue
    const aim=shelter(side),{x,y}=project(aim.x,aim.y)
    const color=plan===side?amber:t.blocked===side?orange:mint
    const lead=people.find(p=>p.side===side)
    if(lead){
      const ux=side===0?1:-1
      route(c,lead.x,lead.y,x+ux*26,y,tick,color)
    }
  }
  const hot=t.blocked!==null
  const tint=hot?orange:mint
  for(const a of people){
    const {x,y}=a,tint=a.protected?mint:orange
    c.beginPath();c.ellipse(x,y,15,7,0,0,Math.PI*2)
    if(a.protected){c.fillStyle='#66e6c58a';c.fill()}
    c.strokeStyle='#121827';c.lineWidth=6;c.stroke()
    c.strokeStyle=tint;c.lineWidth=3;c.stroke()
    for(const sign of [-1,1]){
      line(c,x+sign*8,y-58,x,y-50,'#08121a',7)
      line(c,x+sign*8,y-58,x,y-50,tint,4)
    }
  }
  if(t.exit!==null&&t.guard||t.exit===null){
  const tail=t.exit===null?first:people.reduce((a,b)=>t.exit===0?a.worldX>b.worldX?a:b:a.worldX<b.worldX?a:b)
  const tx=clamp(tail.x,360,1590),ty=clamp(tail.y+63,200,770)
  line(c,tx,ty-16,tail.x,tail.y+10,'#111827',5)
  line(c,tx,ty-16,tail.x,tail.y+10,tint,2)
  token(c,tx,ty,(t.exit===null?(t.guard?.formed?'보호 중':'고립'):hot?'정체':!t.guard?.formed?'보호 중':'호송 중')+' '+people.length+'명',tint)
  }

  for(const s of t.support)if(s&&!s.returning&&s.people.length){
    for(const p of s.people){
      if(p.state==='gone')continue
      const a=position(p,tick),pos=project(a.x,a.y)
      fill(c,pos.x-4,pos.y+3,8,4,'#87c9ff')
    }
  }
}
export function overlay(c:Paint,session:Session,f:Focus,tick:number){
  const g=session.game,view=camera(g)
  if(f.box){
    const {start:a,end:b}=f.box
    c.save()
    c.fillStyle='#85f4df22';c.strokeStyle=mint;c.lineWidth=2
    c.fillRect(a.x,a.y,b.x-a.x,b.y-a.y)
    c.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y)
    c.restore()
  }
  const marks=markers(g,tick,f.band)
  for(const s of g.squads){
    const m=marks[s.id],p=centerOf(g,s.id,tick),active=selectedIds(f).includes(s.id)
    const foot=view(p.x,p.y),tx=foot.x,ty=foot.y-36*foot.scale
    const start=m.y+(m.y<ty?18:-18)
    line(c,m.x,start,tx,ty,'#0a1422bf',4)
    line(c,m.x,start,tx,ty,active?amber:'#b2f4f0a6',2)
    badge(c,m.x,m.y,s.id,active,s.org)
  }
  if(g.training)rescueMarkers(c,g,tick,session.escortPlan)
  for(const [slot,x] of gaps.entries()){
    const selected=g.bus.slot===slot||session.busPlan===slot
    if(!f.busMode&&!selected||g.bus.stopped)continue
    const color=selected||slot===f.hoverGap?amber:'#eef4e8'
    c.beginPath()
    for(const p of [view(x-2,27),view(x+2,27),view(x+2,37),view(x-2,37)])c.lineTo(p.x,p.y)
    c.closePath()
    c.strokeStyle=color;c.lineWidth=3;c.setLineDash([10,5]);c.stroke();c.setLineDash([])
    if(selected||slot===f.hoverGap){c.fillStyle=color+'46';c.fill()}
    const tag=view(x,24.5)
    token(c,tag.x,tag.y,session.busPlan===slot?'예약':g.bus.slot===slot?'진입':'버스 '+(slot+1),color)
  }
  if(g.turned&&g.homes<12){
    token(c,82,Y(58),'◀ 서쪽 출구',amber);token(c,1838,Y(58),'동쪽 출구 ▶',amber)
  }
  for(const [i,a] of facilities.entries()){
    if(g.wear[i]<40&&!g.broken[i])continue
    const p=view(a.x,a.y)
    token(c,p.x,p.y-54,g.broken[i]?'파손':'밀집',orange)
  }
  for(const cell of g.crowding){
    const a=point(cell),p=view(a.x,a.y)
    line(c,p.x-6,p.y+3,p.x+6,p.y-4,orange,3)
  }
  if(f.flow)for(const [i,z] of g.zones.entries()){
    if(!z.progress)continue
    const {x,y}=view(areas[i].x,41)
    fill(c,x-68,y,136,5,'#0a1324cc')
    fill(c,x-68,y,136*z.progress/30,5,z.held?orange:mint)
  }
}
