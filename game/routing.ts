import {platoonRoad} from './deployment'
import {W,size,col,row,deltas,sector,at,areas,gaps,signal,type Game,type Agent,type Squad} from './world'

// A field is shared by people heading for the same opening. Recompute when the
// road changes. A queue packed into a single typed array avoids a heap per cell.
export function distances(g:Game,targets:number[],avoid?:(a:Agent)=>boolean){
  // Keep the callback off the hot path for empty cells.
  const occupants=avoid&&{occ:g.occ,people:g.people,avoid}
  return distanceField(g.blocked,targets,undefined,occupants)
}
type Occupants=Pick<Game,'occ'|'people'>&{avoid:(a:Agent)=>boolean}
export function distanceField(blocked:Uint8Array,targets:number[],field:Int16Array=new Int16Array(size),occupants?:Occupants){
  field.fill(-1)
  const q=new Int16Array(size)
  let head=0,tail=0
  for(const k of targets)if(!blocked[k]&&field[k]===-1){
    q[tail++]=k;field[k]=0
  }
  while(head<tail){
    const k=q[head++]
    for(let i=0;i<8;i+=2){
      const n=k+deltas[i]
      if(field[n]!==-1||blocked[n])continue
      if(occupants&&occupants.occ[n]!==-1&&occupants.avoid(occupants.people[occupants.occ[n]]))continue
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
function reserved(g:Game,p:Agent,to:number){
  if(p.duty||p.state==='rescue'||!g.training)return false
  if(g.training.incident?.passage.has(to))return true
  const guard=g.training.guard
  if(g.training.advance.some(group=>group.passage.has(to)))return true
  if(guard?.passage.has(to))return true
  if(guard?.guards.length&&Math.abs(col(to)-guard.x)<6&&Math.abs(row(to)-guard.y)<5){
    const dist=(k:number)=>Math.hypot((col(k)-guard.x)/5,(row(k)-guard.y)/4)
    if(dist(to)<1.07&&dist(to)<dist(p.cell)&&guard.guards.some(a=>Math.abs(col(a.cell)-col(to))+Math.abs(row(a.cell)-row(to))<4))return true
  }
  return false
}
export function move(g:Game,p:Agent,to:number,delay:number,yielding=false){
  if(p.due>g.tick||!free(g,to))return false
  if(!yielding&&reserved(g,p,to))return false
  const dx=col(to)-col(p.cell),dy=row(to)-row(p.cell)
  g.occ[p.cell]=-1;g.occ[to]=p.id
  p.from=p.cell;p.cell=to;p.face=sector(dx,dy)
  p.moved=g.tick;p.due=Math.max(g.tick-.95,p.due)+delay*(dx&&dy?Math.SQRT2:1)
  p.strides+=dx&&dy?Math.SQRT2:1
  p.wait=0
  return true
}
export function seek(g:Game,a:Agent,f:Int16Array,delay:number,tx:number,ty:number){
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
  if(s.rest)return 10/(s.org<25?3.5:4.7)
  return (s.id===3&&s.moving?10/4.8:10/3.6)*(s.org<40?1.42:1)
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
      if(guard?.team!==s.id||guard.duty||guard.due>g.tick||guard.holdUntil>g.tick||parent.has(k))continue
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
// A returning platoon can be boxed in behind an unbroken friendly line.
// Pass the spare place at the rear down the file. Never move a bystander,
// a shield already in motion or a file with no space to fall back into.
function fallBack(g:Game,p:Agent){
  let k=p.cell-W
  const file=[p]
  while(!free(g,k)){
    const a=g.people[g.occ[k]]
    if(!a||a.duty||a.team<0||a.due>g.tick||a.holdUntil>g.tick||file.length>9)return false
    const other=g.squads[a.team]
    if(other.rally||other.advance||other.rest)return false
    file.push(a);k-=W
  }
  if(file.length===1)return false
  if(g.training&&file.some(a=>reserved(g,a,a.cell-W)))return false
  for(const a of file.reverse()){
    move(g,a,a.cell-W,3)
    a.due=g.tick+3
    if(a!==p)a.holdUntil=a.due+5
    g.squads[a.team].flow=null
  }
  return true
}
export function squadStep(g:Game,s:Squad){
  const facing=sector(-Math.sin(s.line.angle),Math.cos(s.line.angle))
  const line=g.training?s.members.filter(p=>!p.duty):s.members
  if((s.moving||s.site>=0)&&!s.advance&&!s.rally&&s.arrived>0&&s.arrived<line.length){
    for(const slot of s.post)if(free(g,slot)&&closeRanks(g,s,slot))s.flow=null
  }
  let shouldMove=line.filter(a=>!s.target.has(a.cell))
  s.arrived=line.length-shouldMove.length
  if(!shouldMove.length){
    for(const p of line)if(p.due<=g.tick)p.face=facing
    if(s.moving&&line.some(a=>a.due>g.tick))return
    if(s.moving&&s.id===3)s.ready=g.tick+10
    s.moving=false;s.blocked=false
    return
  }
  if(!s.moving&&s.org<20&&s.contact>0)return
  if(s.rally||s.advance){
    const mid=areas[s.site]?.x??s.line.x
    shouldMove=shouldMove.filter(p=>Math.abs(col(p.cell)+.5-mid)>9||row(p.cell)<21)
    if(!shouldMove.length)return
  }
  if(!s.moving&&s.site>=0&&line.every(p=>s.target.has(p.cell)||p.holdUntil>g.tick||p.due>g.tick))return
  if(!s.flow||g.tick%8===s.id){
    const vacancies=s.post.filter(k=>free(g,k))
    const posts=vacancies.length?vacancies:s.post
    const road=platoonRoad(g,s.line.x,line)
    const field=(avoid:(p:Agent)=>boolean)=>distanceField(road,posts,undefined,{occ:g.occ,people:g.people,avoid})
    s.flow=field(p=>p.team!==s.id||s.target.has(p.cell))
    if(vacancies.length&&s.arrived&&shouldMove.some(p=>p.wait>=10&&s.flow![p.cell]<0)){
      // A sealed hole can be passed through our own ranks. Walk to the
      // outside of the file, then closeRanks makes room one step at a time.
      s.flow=field(p=>p.team!==s.id)
    }
  }
  const f=s.flow
  // The front row sets the pace; stragglers fill unclaimed places.
  shouldMove.sort((a,b)=>f[a.cell]-f[b.cell])
  let walking=0
  for(const p of shouldMove){
    if(p.due>g.tick||p.holdUntil>g.tick){walking++;continue}
    if(seek(g,p,f,pace(s),s.line.x,s.line.y))walking++
    else if(s.rest&&p.wait>=20&&row(p.cell)>20&&f[p.cell]<0&&fallBack(g,p))walking++
    else p.wait++
  }
  // Report blocked, hand-drawn lines. Area support keeps reforming as room opens.
  if(s.moving&&s.site===-1&&!s.rest&&walking===0&&(shouldMove.every(p=>p.wait>12)||g.tick-s.started>360)){
    s.blocked=true;s.moving=false
    signal(g,'blocked',String(s.id+1)+'소대  ·  길이 막혀 대기 중')
  }
}
const exits=()=>[at(2,57),at(2,58),at(2,59),at(117,57),at(117,58),at(117,59)]
function returnStep(g:Game,a:Agent){
  if(g.tick<a.turnAt+20||a.due>g.tick)return
  const avoid=(p:Agent)=>p.team>=0||p.state==='watch'&&!p.retired
  let target=path(g,'return',exits,p=>avoid(p)||p.state==='north'&&p.wait>3)
  if(target[a.cell]<0)target=path(g,'crowdedExit',exits,avoid)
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
// Supporters behind the first ranks take shorter, staggered steps in the
// open street. They still occupy their cells when the front backs into them.
function spread(g:Game,p:Agent,x:number,y:number,mid:number){
  const phase=(p.id*.426+g.tick*(.004+.000025*p.offset))
  const tx=mid+(p.id*31%29)-14+Math.round(3*Math.sin(phase))
  const ty=44+p.offset%15+Math.round(Math.sin(phase*1.3)*4)
  const dx=Math.sign(tx-x),dy=Math.sign(ty-y)
  if(!dx&&!dy){p.face=0;p.wait=0;return}
  const k=p.cell,delay=5+p.offset*.018
  if(dx&&dy&&(free(g,k+dx)||free(g,k+W*dy))&&move(g,p,k+W*dy+dx,delay))return
  if(dy&&move(g,p,k+W*dy,delay)||dx&&move(g,p,k+dx,delay))return
  p.face=0;p.wait++
}
// A moving column keeps its direction. At the fringe, people can turn
// around the escort or wait clear of the next rank.
export function reaction(g:Game,p:Agent) {
  if((p.reactionUntil??0)>g.tick&&p.reaction)return p.reaction
  if(p.route>=0)return 'detour'
  const f=g.fronts[p.goal]
  if(f.crest>0&&g.tick>=f.crest-38&&g.tick<f.until&&p.rank<31)return 'push'
  return p.offset%5===0?'push':p.offset%3===0?'detour':'yield'
}
export function crowdStep(g:Game,p:Agent){
  if(p.duty||p.state==='gone'||p.state==='choir'||p.state==='rescue'||p.state==='relief')return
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
  const k=p.cell,x=col(k),y=row(k)
  const f=g.fronts[p.goal],mid=areas[p.goal].x
  if(p.reaction==='detour'&&(p.reactionUntil??0)>g.tick&&g.training?.guard){
    const dx=x<g.training.guard.x?-1:1
    if(move(g,p,k+dx,3))return
  }
  if(f.regroup>g.tick&&p.route<0&&y<47+(p.offset%5)){
    // Yield with the people behind the flag, then reform lower down the street.
    const dx=Math.sign(x+.5-mid)||((p.offset%2)*2-1)
    if(move(g,p,k+W,3.3)||Math.abs(x+.5-mid)<8&&move(g,p,k+W+dx,3.6))p.face=0
    else p.wait++
    return
  }
  if(p.route>=0&&(y<=26||p.routeUntil<g.tick)){
    p.route=-1
    if(y<=26){p.state='watch';p.retired=true;return}
  }
  const closes=f.crest>0&&g.tick>=f.crest-114+(p.offset%22)&&g.tick<f.until
  if(!closes&&p.route<0&&(p.rank>=31||p.launch>20)&&y>=36&&p.entered!==0){
    spread(g,p,x,y,mid)
    return
  }
  // In drill 02 the western march is occupying the crosswalk itself.
  // Leave the actual column there until pressure opens space or the escort turns.
  const destination=g.training?.lesson===1&&p.goal===0?31:26
  if(p.route<0&&y<=destination){
    if(Math.abs(x+.5-mid)>9){p.state='watch';p.retired=true;return}
    p.face=0;p.wait++;return
  }
  const side=p.route>=0
  const dest=side?gaps[p.route]:mid
  const width=side?2:9
  const ty=!side&&y>36&&Math.abs(x+.5-mid)>9?37:26
  const field=path(g,dest+'-'+ty+'-'+width,()=>line(dest,ty,width))
  const active=f.crest&&g.tick>=f.crest-38&&g.tick<f.until
  const speed=active?2.4+p.offset*.012:closes?3.2+p.offset*.01:4.7+p.offset*.014
  if(!side&&Math.abs(x+.5-mid)<9){
    // Stay with the same file at the contact line. Otherwise people
    // oscillate sideways and can never take a step back together.
    if(move(g,p,k-W,speed))return
    if(y<42){p.wait++;return}
  }
  if(seek(g,p,field,speed,dest+((p.rank%7)-3)*1.4,ty))return
  p.wait++
  if(!side&&y>=38&&p.wait>=22&&p.offset%7===1&&g.tick>=p.routeUntil&&active)enterSide(g,p)
}

// Validate the complete train before moving its tail. All members start
// and finish this step together, including the rear of the facing line.
export function press(g:Game,p:Agent,dir:number,delay=3){
  if(p.duty||p.due>g.tick||p.injured||p.team<0&&p.state!=='north')return false
  const shove=p.team>=0,dv=deltas[dir],train=[p]
  let k=p.cell+dv
  while(!free(g,k)){
    const a=g.people[g.occ[k]]
    if(!a||a.duty||a.due>g.tick||a.injured||train.length>18)return false
    if(shove?a.team>=0||a.state!=='north':a.team<0)return false
    train.push(a);k+=dv
  }
  if(g.training&&train.some(a=>reserved(g,a,a.cell+dv)))return false
  for(let j=train.length-1;j>=0;j--){
    const a=train[j]
    move(g,a,a.cell+dv,delay)
    a.due=g.tick+delay
    a.lastAdvance=g.tick
    a.face=j===0?dir:(dir+4)%8
    a.holdUntil=g.tick+delay+(j?4:0)
    if(a.team>=0)g.squads[a.team].flow=null
  }
  return true
}
