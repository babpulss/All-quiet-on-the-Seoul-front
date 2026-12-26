import {resolveLine} from './deployment'
import {areas,busCells,col,endTick,facilities,gaps,rank,restLine,row,signal,snapshot,turnTick,
  validLine,W,type Game,type Line,type Squad,type Agent,type Damage} from './world'
import {cancelRecord,supportStep} from './support'
import {incidentStep} from './incident'
import {assignGuard,releaseGuard,readyToEscort,startEscort,closestTeam,cancelReplacement} from './protection'
import {rescueStep} from './rescue'
import {crowdStep,squadStep,free} from './routing'
import {activeWave,clash,checkZones,lineUp} from './clash'
export {ownership} from './clash'

export type Move={kind:'protect',squad:number}|{kind:'place',squad:number,line:Line}|{kind:'rest',squad:number}|{kind:'support',squad:number,area:number}
export type Command=Move|{kind:'escort',area:0|2}|{kind:'bus',slot:number}|{kind:'cancelBus'}
function place(s:Squad,line:Line,tick:number,rest:boolean) {
  s.line={...line};s.post=rank(line);s.target=new Set(s.post)
  s.rally=0;s.advance=0;s.rest=rest;s.started=tick;s.ready=0;s.blocked=false;s.arrived=0
  s.flow=null;s.moving=true
  for(const p of s.members)p.wait=0
}
export function formation(g:Game,site:number){
  return g.squads.filter(s=>s.site===site).sort((a,b)=>a.assigned-b.assigned)
}
export function supportLine(g:Game,site:number,skip:number):Line{
  const cover=formation(g,site).filter(s=>s.id!==skip)
  const x=areas[site].x
  if(!cover.length)return {x,y:35,angle:0,width:18}
  const y=Math.min(...cover.flatMap(s=>s.post.map(row)))-1
  const l={x,y,angle:0,width:14}
  if(validLine(g,l))return l
  return {...l,width:12,x:site===2?x-2:x}
}
function closeFormation(g:Game,site:number){
  if(site<0)return
  for(const [i,s] of formation(g,site).entries()){
    const y=i?36-i*4:35,width=i?14:18
    if(s.line.y===y&&s.line.width===width)continue
    place(s,{x:areas[site].x,y,width,angle:0},g.tick,false)
  }
}
function direct(g:Game,s:Squad,c:Move){
  const old=s.site
  if(c.kind==='protect'){
    const t=g.training!
    if(t.guard?.team===s.id){cancelReplacement(t.guard);return}
    if(t.guard?.replacement===s.id)return
    if(t.recorder===s.id)cancelRecord(g,s.id)
    if(s.site!==1&&(!t.guard?.guards.length||s.rest))direct(g,s,{kind:'support',squad:s.id,area:1})
    assignGuard(g,s.id)
    return
  }
  if(g.training)releaseGuard(g,s.id)
  if(c.kind==='support'&&c.area===old)return
  if(g.training){
    cancelRecord(g,s.id)
    const support=g.training.support[s.id]
    if(support){
      support.arrived=0
      if(c.kind==='rest')support.returning=true
    }
  }
  const l=c.kind==='support'?supportLine(g,c.area,s.id):c.kind==='rest'?restLine(s.id):resolveLine(g,c.line,s.id)!
  s.site=c.kind==='support'?c.area:-1
  s.assigned=++g.orders
  place(s,l,g.tick,c.kind==='rest')
  closeFormation(g,old)
}
export function reason(g:Game,c:Command,publishing=false){
  if(g.end)return '작전이 끝났습니다'
  if(c.kind==='escort'){
    const t=g.training
    if(!t||t.lesson===0&&c.area!==0)return '서측으로 호송하세요'
    if(t.people.every(p=>p.state==='gone'||p.rescueGate!==undefined))return '전원 출구 통과'
    if(t.lesson===2&&!t.joined)return '지원 분대가 합류할 때까지 기다리세요'
    if(t.lesson===3&&!t.operation&&!publishing&&t.evidence!=='published')return '중앙 구조 기록을 먼저 공개하세요'
    if(t.lesson===0)return readyToEscort(g)?'':'네 명을 먼저 보호하세요'
    if(!t.guard&&closestTeam(g)<0)return '보호할 소대를 배치하세요'
    return ''
  }
  if(c.kind==='cancelBus')return g.bus.used||g.bus.slot<0?'취소할 차량이 없습니다':''
  if(c.kind==='bus'){
    if(c.slot!==0&&c.slot!==1)return '정차 위치를 선택하세요'
    if(g.bus.used)return '지원 버스를 이미 사용했습니다'
    if(g.bus.slot>=0)return '버스 출발 대기 중'
    return ''
  }
  const s=g.squads[c.squad]
  if(!s)return '소대를 선택하세요'
  if(c.kind==='protect'){
    if(!g.training||g.training.people.every(p=>p.state==='gone'||p.rescueGate!==undefined))return '구조 대상 없음'
    if(s.site!==1&&!g.training.guard?.guards.length&&!validLine(g,supportLine(g,1,s.id)))return '진입할 공간이 없습니다'
    return ''
  }
  if(c.kind==='place'||c.kind==='rest')return resolveLine(g,c.kind==='rest'?restLine(c.squad):c.line,c.squad)?'':'빈 도로에 대열을 지정하세요'
  if(c.kind!=='support')return '지원할 곳을 선택하세요'
  if(!Number.isInteger(c.area)||!areas[c.area])return '거점을 선택하세요'
  if(s.site===c.area)return ''
  return validLine(g,supportLine(g,c.area,s.id))?'':'뒤에 설 자리가 없습니다'
}
export function order(g:Game,c:Command):string{
  const error=reason(g,c)
  if(error)return error
  if(g.training)g.training.confirm=null
  if(c.kind==='escort'){startEscort(g,c.area);return ''}
  if(c.kind==='cancelBus'){g.bus.slot=-1;g.bus.launch=-1;g.bus.waiting=false;return ''}
  if(c.kind==='bus'){
    g.bus.slot=c.slot;g.bus.launch=g.tick+20
    signal(g,'busPlan','지원 버스  ·  2초 뒤 출발')
    return ''
  }
  direct(g,g.squads[c.squad],c)
  return ''
}
function moveBus(g:Game){
  const b=g.bus
  if(b.slot===-1||b.stopped||g.tick<b.launch)return
  if((g.tick-b.launch)%2!==0)return
  // The western approach has a dogleg between the standby unit and the stage.
  // Follow the marked road without sweeping the tail through either group.
  const corner=b.slot===0&&b.y<22
  const x=b.x+Math.sign((corner?46:gaps[b.slot])-b.x)
  const y=b.x===x?b.y+1:b.y
  const slots=busCells({x,y,ox:b.x})
  if(slots.some(c=>g.occ[c]!==-1||g.blocked[c]===1)){
    if(!b.waiting)signal(g,'busWait','진입로에 사람이 있어 버스 정차 중')
    b.waiting=true
    return
  }
  if(!b.used)signal(g,'busDrive','지원 버스 출발')
  b.used=true;b.waiting=false;b.ox=b.x;b.oy=b.y;b.moved=g.tick;b.x=x;b.y=y
  for(const k of g.busObstacle)g.blocked[k]=0
  for(const k of slots)g.blocked[k]=2
  g.busObstacle=slots
  g.paths.clear()
  if(y===32){b.stopped=true;signal(g,'busStop','지원 버스 정차 완료')}
}
function get(g:Game,k:number){return g.people[g.occ[k]] as Agent|undefined}
function stamina(g:Game){
  for(const s of g.squads){
    if(s.rest){
      if(s.members.filter(p=>row(p.cell)<=20).length>=40)s.org=Math.min(100,s.org+.5)
      continue
    }
    if(s.contact>0||s.backing>0||s.advance){
      const near=g.fronts[s.contactSite]
      const hot=near&&activeWave(g,near)
      const scale=Math.min(1,s.contact/12)
      const load=(hot?.021:.006)*Math.min(1,s.backing/35)
      const drain=s.advance?.049:s.contact?(hot?.14:.042)*(.4+.6*scale):load
      s.org=Math.max(0,s.org-drain)
      s.quiet=0
      if(s.org<38&&g.tick-s.lastLow>=350){
        signal(g,'fatigue',(s.id+1)+'소대  ·  교대 요청',s.id);s.lastLow=g.tick
      }
      if(s.org===0){
        direct(g,s,{kind:'rest',squad:s.id})
        signal(g,'retreat',(s.id+1)+'소대  ·  조직력 소진, 후방 복귀',s.id)
      }
    }else{
      s.quiet++
      // Rest is earned in the rear. Drawing the same line by hand must
      // not turn a forward formation into a resting platoon.
      if(s.quiet>35&&!s.moving)s.org=Math.min(100,s.org+.035)
    }
  }
}
const radius=[1,-1,-W,W,1+W,1-W,-1-W,W-1,2,-2,2*W,-2*W]
function damage(g:Game,kind:Damage,message:string){
  if(!g.damage){g.damage=kind;snapshot(g,'damage')}
  signal(g,kind,message)
}
function pressure(g:Game){
  const near=[0,0]
  g.crowding.length=0
  for(const p of g.people){
    if(p.duty||(p.state!=='north'&&p.state!=='return')||p.wait<3||p.due>g.tick||p.injured){
      p.pressure=0;continue
    }
    const pushing=p.state==='return'||p.route>=0||g.tick>=100&&activeWave(g,g.fronts[p.goal])
    const x=col(p.cell),y=row(p.cell)
    const fixture=facilities.findIndex(f=>Math.abs(x-f.x)<=1&&Math.abs(y-f.y)<=1)
    if(!pushing&&fixture<0){p.pressure=0;continue}
    let density=0
    for(const k of radius)if(g.occ[p.cell+k]>=0)density++
    const behind=get(g,p.cell+(p.state==='north'?W:-W))
    const trying=behind?.state===p.state&&behind.wait>0&&!free(g,p.cell+1)&&!free(g,p.cell-1)
    if(density<7||!trying){p.pressure=0;continue}
    // A stalled crowd can stay pinned against a shutter between waves.
    if(fixture>=0)near[fixture]++
    if(!pushing){p.pressure=0;continue}
    p.pressure++
    if(p.pressure>=30){
      g.crowding.push(p.cell)
      if(g.tick>g.warnAt+140){
        signal(g,'crowded','밀집  ·  움직일 공간이 부족합니다.');g.warnAt=g.tick
      }
    }
    if(p.pressure===80)p.holdUntil=g.tick+14
    if(p.pressure===130){
      p.injured=true;g.injuries++
      damage(g,'injury','시민 구호 인계  ·  '+g.injuries+'건')
    }
  }
  for(let i=0;i<facilities.length;i++){
    if(g.broken[i])continue
    g.wear[i]=near[i]>=3?g.wear[i]+1:0
    if(g.wear[i]===40)signal(g,'warning',facilities[i].name+'  ·  밀집 주의')
    if(g.wear[i]===100){g.broken[i]=true;damage(g,'facility',facilities[i].name+' 파손')}
  }
}
function cue(g:Game){
  switch(g.tick){
    case 1:signal(g,'start','중앙 지원 요청');break
    case 400:signal(g,'wave','남쪽 선두가 방향을 바꿉니다.');break
    case 1000:signal(g,'wave','남쪽에서 다음 무리가 진입합니다.');break
    case 1600:signal(g,'lull','북쪽에서 노랫소리가 들립니다.');break
    case 2090:signal(g,'music','노래가 마지막 소절에 접어듭니다.');break
    case 2100:signal(g,'call','본부  ·  셋, 수신됩니까?');break
    case 2145:signal(g,'reply','셋  ·  수신 양호. …잠깐만요.');break
    case turnTick:
      g.turned=true
      for(const p of g.people)if(p.state==='choir'){
        p.state='return';p.turnAt=g.tick+p.rank*3
      }
      signal(g,'turn','셋  ·  저 사람들, 나가려는 겁니다.')
      snapshot(g,'turn')
      break
    case 3100:signal(g,'minute','본부  ·  교대 1분 전.');break
    case 3600:signal(g,'final','교대 10초 전.');break
  }
}
export function step(g:Game){
  if(g.end)return
  g.tick++
  moveBus(g)
  if(g.tick%10===0){g.paths.delete('return');g.paths.delete('crowdedExit')}
  lineUp(g)
  for(const s of g.squads){
    squadStep(g,s)
  }
  const before=g.homes
  for(let j=216;j<g.people.length;j++)crowdStep(g,g.people[j])
  if(before<12&&g.homes===12)snapshot(g,'last')
  clash(g);stamina(g);pressure(g);checkZones(g)
  if(g.training){
    const t=g.training
    for(const s of g.squads)t.stats.minOrg=Math.min(t.stats.minOrg,s.org)
    if(g.crowding.length)t.stats.crowded++
    supportStep(g)
    if(!g.end){incidentStep(g);rescueStep(g)}
    if(!t.operation||g.end)return
  }
  g.lost=g.zones.some(z=>z.held)?0:g.lost+1
  if(g.lost===1&&g.training)signal(g,'collapseRisk','전 거점 상실 · 10초 안에 한 곳을 수복하라')
  if(g.lost>=100||g.tick>=endTick){
    g.end=g.lost>=100?'collapse':'time';snapshot(g,'end')
    return
  }
  cue(g)
}
