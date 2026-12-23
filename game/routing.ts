import {W,size,col,row,deltas,sector,at,areas,gaps,zoneFor,signal,type Game,type Agent,type Squad} from './world'

// A field is shared by people heading for the same opening. Recompute when the
// road changes. A queue packed into a single typed array avoids a heap per cell.
export function distances(g:Game,targets:number[],avoid?:(a:Agent)=>boolean){
  const field=new Int16Array(size).fill(-1),q=new Int16Array(size)
  let head=0,tail=0
  for(const k of targets)if(!g.blocked[k]&&field[k]===-1){
    q[tail++]=k;field[k]=0
  }
  while(head<tail){
    const k=q[head++]
    for(let i=0;i<8;i+=2){
      const n=k+deltas[i]
      if(field[n]!==-1||g.blocked[n])continue
      if(avoid&&g.occ[n]!==-1&&avoid(g.people[g.occ[n]]))continue
      field[n]=field[k]+1;q[tail++]=n
    }
  }
  return field
}
function path(g:Game,key:string,seeds:()=>number[],avoid?:(a:Agent)=>boolean){
  let f=g.paths.get(key)
  if(!f){f=distances(g,seeds(),avoid);g.paths.set(key,f)}
  return f
}
export const free=(g:Game,k:number)=>g.occ[k]===-1&&!g.blocked[k]
export function move(g:Game,p:Agent,to:number,delay:number){
  if(p.due>g.tick||!free(g,to))return false
  const dx=col(to)-col(p.cell),dy=row(to)-row(p.cell)
  g.occ[p.cell]=-1;g.occ[to]=p.id
  p.from=p.cell;p.cell=to;p.face=sector(dx,dy)
  p.moved=g.tick;p.due=Math.max(g.tick-.95,p.due)+delay*(dx&&dy?Math.SQRT2:1)
  p.strides+=dx&&dy?Math.SQRT2:1
  p.wait=0
  return true
}
function seek(g:Game,a:Agent,f:Int16Array,delay:number,tx:number,ty:number){
  const start=a.cell,initial=f[start]
  if(initial<=0)return false
  let score=Infinity,chosen=-1
  for(let d=0;d<8;d++){
    const k=start+deltas[d]
    if(!free(g,k)||f[k]<0||f[k]>initial)continue
    if(d%2&&(!free(g,start+deltas[(d+7)%8])&&!free(g,start+deltas[(d+1)%8])))continue
    if(f[k]===initial&&(a.wait<10||k===a.from))continue
    const dx=tx-col(k),dy=ty-row(k)
    const s=f[k]+(d%2?.51:0)+(Math.abs(dx)+Math.abs(dy))*.012+
      (a.face===d?-.035:0)+(k===a.from?2:0)
    if(s<score){score=s;chosen=k}
  }
  return chosen>=0&&move(g,a,chosen,delay)
}

function pace(s:Squad){
  return (s.id===3&&s.moving&&s.contact===0?10/3.6:10/3)*(s.org<40?1.42:1)
}
// An empty place in the middle of a formation can be surrounded by arriving
// guards. Pass that vacancy down a connected row, one neighbour at a time.
// Every guard takes a real step. Never swap positions or cross another group.
function closeRanks(g:Game,s:Squad,slot:number){
  const queue=[slot],parent=new Map<number,number>()
  for(let head=0;head<queue.length;head++){
    const cell=queue[head]
    for(let d=0;d<8;d+=2){
      let k=cell+deltas[d]
      const guard=g.people[g.occ[k]]
      if(guard?.team!==s.id||guard.due>g.tick||guard.holdUntil>g.tick||parent.has(k))continue
      parent.set(k,cell)
      if(s.target.has(k)){queue.push(k);continue}
      const route=[k]
      while(k!==slot){k=parent.get(k)!;route.push(k)}
      for(let j=route.length-2;j>=0;j--){
        const p=g.people[g.occ[route[j]]]
        move(g,p,route[j+1],pace(s))
      }
      return true
    }
  }
  return false
}
export function squadStep(g:Game,s:Squad){
  const facing=sector(-Math.sin(s.line.angle),Math.cos(s.line.angle))
  if(s.moving&&!s.advance&&!s.rally&&s.arrived>0){
    for(const slot of s.post)if(free(g,slot)&&closeRanks(g,s,slot))s.flow=null
  }
  const shouldMove=s.members.filter(a=>!s.target.has(a.cell))
  s.arrived=54-shouldMove.length
  if(!shouldMove.length){
    for(const p of s.members)if(p.due<=g.tick)p.face=facing
    if(s.moving&&s.members.some(a=>a.due>g.tick))return
    if(s.moving&&s.id===3)s.ready=g.tick+10
    s.moving=false;s.blocked=false
    return
  }
  if(s.rally||s.advance||!s.moving&&s.org<20&&s.contact>0)return
  if(!s.flow||g.tick%10===s.id){
    const vacancies=s.post.filter(k=>free(g,k))
    const posts=vacancies.length?vacancies:s.post
    s.flow=distances(g,posts,p=>p.team>=0&&(p.team!==s.id||s.target.has(p.cell)))
  }
  const f=s.flow
  // The front row sets the pace; stragglers fill unclaimed places.
  shouldMove.sort((a,b)=>f[a.cell]-f[b.cell])
  let walking=0
  for(const p of shouldMove){
    if(p.due>g.tick||p.holdUntil>g.tick){walking++;continue}
    if(seek(g,p,f,pace(s),s.line.x,s.line.y))walking++
    else p.wait++
  }
  // A stalled formation never counts as deployed. Cancel its follow-up
  // order even when a long approach ran out of time between steps.
  if(s.moving&&walking===0&&(shouldMove.every(p=>p.wait>12)||g.tick-s.started>360)){
    s.blocked=true;s.moving=false
    signal(g,'blocked',String(s.id+1)+'소대  ·  길이 막혀 대기 중')
  }
}
const exits=()=>[at(2,57),at(2,58),at(2,59),at(117,57),at(117,58),at(117,59)]
function returnStep(g:Game,a:Agent){
  if(g.tick<a.turnAt+20||a.due>g.tick)return
  const target=path(g,'return',exits,p=>p.team>=0||p.state==='watch'&&!p.retired)
  if(target[a.cell]===0){
    g.occ[a.cell]=-1;a.state='gone';g.homes++
    if(g.homes===1)signal(g,'firstHome','셋  ·  한 분 나갑니다.')
    if(g.homes===12)signal(g,'allHome','열두 명 모두 출구 도착')
    return
  }
  if(!seek(g,a,target,6.6+a.offset*.013,col(a.cell)<60?2:117,58))a.wait++
}

function line(x:number,y:number,half:number){
  const cells=[]
  for(let i=-half;i<half;i++)cells.push(at(x+i,y))
  return cells
}
function enterSide(g:Game,p:Agent){
  const gap=p.goal===0?0:p.goal===2?1:col(p.cell)<60?0:1
  const x=gaps[gap]
  if(g.bus.used&&g.bus.slot===gap&&g.bus.stopped)return
  if(Math.abs(col(p.cell)-x)>27)return
  p.route=gap;p.routeUntil=g.tick+390
}
function unoccupiedNorth(g:Game,p:Agent){
  const x=areas[p.goal].x
  const berthX=x+(p.offset%27)-13,berthY=10+(p.id*7%12)
  if(row(p.cell)<=berthY||p.wait>22){
    p.retired=false;p.face=p.offset%3+3
    return
  }
  const dx=Math.sign(berthX-col(p.cell))
  const opts=[p.cell-W+dx,p.cell-W,p.cell-W-dx]
  if(!opts.some(k=>move(g,p,k,7)))p.wait++
}
export function crowdStep(g:Game,p:Agent){
  if(p.state==='gone'||p.state==='choir')return
  if(p.state==='wait'){
    if(g.tick<p.launch)return
    p.state='north'
  }
  if(p.state==='return'){returnStep(g,p);return}
  if(p.state==='watch'){
    if(p.retired&&p.due<=g.tick)unoccupiedNorth(g,p)
    return
  }
  if(p.launch>g.tick||p.due>g.tick||p.holdUntil>g.tick)return
  const k=p.cell,x=col(k),y=row(k),zone=zoneFor(k)
  const target=areas[p.goal].x
  if(zone>=0&&p.entered<0){p.entered=g.tick;p.goal=zone;p.route=-1}
  if(p.entered>=0&&g.tick-p.entered<80){
    p.face=0;return
  }
  const leaving=p.entered>=0
  if(leaving&&y<28){
    p.state='watch';p.retired=true;p.wait=0;return
  }
  if(p.route>=0&&(y<=26||p.routeUntil<g.tick))p.route=-1
  const onSide=p.route>=0
  const dest=onSide?gaps[p.route]:target
  const ty=onSide?26:leaving?26:32
  const width=onSide?2:leaving?9:7
  const f=path(g,dest+'-'+ty+'-'+width,()=>line(dest,ty,width))
  const speed=leaving?6.5:8.2+(p.offset%21)*.18
  if(seek(g,p,f,speed,dest+((p.rank%7)-3)*1.4,ty))return
  p.wait++
  // A minority look sideways when their own approach has been blocked for two seconds.
  if(!leaving&&!onSide&&y>=36&&p.wait>=20&&p.offset%5<2&&g.tick>=p.routeUntil)enterSide(g,p)
  if(!leaving&&!onSide&&y>36&&p.wait>=35&&p.offset%5===2&&Math.abs(x-target)>4&&g.tick>=p.routeUntil){
    const other=p.goal+(x<target?-1:1)
    if(other>=0&&other<3){
      p.goal=other;p.routeUntil=g.tick+200;p.wait=0
    }
  }
}

// Only step into an actual vacancy. Contacts never tunnel through people.
export function press(g:Game,p:Agent,dir:number){
  const dv=deltas[dir],to=p.cell+dv
  if(g.blocked[to])return false
  if(g.occ[to]>=0){
    const before=g.people[g.occ[to]]
    if(before.team>=0||before.state==='return'||before.state==='choir'||before.injured)return false
    const retreat=[to+dv,to+deltas[(dir+2)%8],to+deltas[(dir+6)%8]]
    if(!retreat.some(c=>move(g,before,c,6)))return false
    before.holdUntil=g.tick+9
  }
  if(!move(g,p,to,8))return false
  p.face=dir;p.lastAdvance=g.tick
  return true
}
