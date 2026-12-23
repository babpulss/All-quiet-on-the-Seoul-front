import {areas,at,busCells,col,deltas,endTick,facilities,gaps,rank,restLine,row,sector,signal,snapshot,turnTick,
  validLine,W,zoneFor,type Game,type Line,type Zone,type Squad,type Agent,type Damage} from './world'
import {crowdStep,squadStep,free,move,press} from './routing'

export type Move={kind:'place',squad:number,line:Line}|{kind:'rest',squad:number}
export type Action={kind:'rally'|'advance',squad:number}
export type Command=Move|Action|{kind:'bus',slot:number}|{kind:'cancelBus'}
function place(s:Squad,line:Line,tick:number,rest:boolean) {
  s.line={...line};s.post=rank(line);s.target=new Set(s.post)
  s.rally=0;s.advance=0;s.rest=rest;s.started=tick;s.ready=0;s.blocked=false
  s.flow=null;s.moving=true;s.settled=0
  for(const p of s.members)p.wait=0
}
export function reason(g:Game,c:Command){
  if(g.end)return '작전이 끝났어'
  if(c.kind==='cancelBus')return g.bus.used||g.bus.slot<0?'취소할 차량이 없어':''
  if(c.kind==='bus'){
    if(c.slot!==0&&c.slot!==1)return '정차 위치를 골라 줘'
    if(g.bus.used)return '지원 버스를 이미 사용했어'
    if(g.bus.slot>=0)return '버스 출발 대기 중'
    return ''
  }
  const s=g.squads[c.squad]
  if(!s)return '소대를 선택해 줘'
  if(c.kind==='place'||c.kind==='rest')return validLine(g,c.kind==='rest'?restLine(c.squad):c.line)?'':'도로의 빈 곳에 대열을 그어 줘'
  if(c.kind==='advance'&&s.org<20)return '전진에 조직력 20이 필요해'
  if(s.advance||s.rally)return '현재 명령 수행 중'
  if(c.kind==='advance'&&s.nextE>g.tick||c.kind==='rally'&&s.nextQ>g.tick)return '재사용 대기 중'
  return ''
}
export function order(g:Game,c:Command):string{
  const error=reason(g,c)
  if(error)return error
  if(c.kind==='cancelBus'){g.bus.slot=-1;g.bus.launch=-1;g.bus.waiting=false;return ''}
  if(c.kind==='bus'){
    g.bus.slot=c.slot;g.bus.launch=g.tick+20
    signal(g,'busPlan','지원 버스  ·  2초 뒤 출발')
    return ''
  }
  const s=g.squads[c.squad]
  if(c.kind==='rest'||c.kind==='place'){
    place(s,c.kind==='rest'?restLine(c.squad):c.line,g.tick,c.kind==='rest')
    return ''
  }
  s.rest=false
  if(c.kind==='rally'){
    s.rally=g.tick+30;s.nextQ=g.tick+250
    signal(g,'rally',String(s.id+1)+'소대  ·  대열, 다시!')
  }else{
    s.org-=20;s.advance=g.tick+60;s.nextE=g.tick+240
    signal(g,'advance',String(s.id+1)+'소대  ·  전진')
  }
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
  g.paths.clear();g.pathVersion++
  if(y===32){b.stopped=true;signal(g,'busStop','지원 버스 정차 완료')}
}
function advance(g:Game,s:Squad){
  if(!s.advance)return
  const left=s.advance-g.tick
  const dir=sector(-Math.sin(s.line.angle),Math.cos(s.line.angle))
  const vx=Math.round(-Math.sin(s.line.angle)),vy=Math.round(Math.cos(s.line.angle))
  if(left%10===0){
    const forward=(p:Agent)=>col(p.cell)*vx+row(p.cell)*vy
    const sorted=s.members.slice().sort((a,b)=>forward(b)-forward(a))
    for(const a of sorted){
      if(a.holdUntil>g.tick||a.due>g.tick)continue
      press(g,a,dir)
    }
    s.post=s.members.map(a=>a.cell);s.target=new Set(s.post);s.flow=null
    s.line.x=s.members.reduce((v,a)=>v+col(a.cell)+.5,0)/54+vx
    s.line.y=s.members.reduce((v,a)=>v+row(a.cell),0)/54+vy
    s.moving=false
  }
  if(!left)s.advance=0
}
function get(g:Game,k:number){return g.people[g.occ[k]] as Agent|undefined}
function yieldLine(g:Game,defender:Agent,attacker:Agent){
  const s=g.squads[defender.team]
  if(s.rally||s.advance)return
  const back:Agent[]=[defender]
  let k=defender.cell-W
  while(get(g,k)?.team===s.id&&back.length<6){
    back.push(get(g,k)!);k-=W
  }
  // Validate the whole column before moving its rear. A partial move
  // would open a hole while another guard was still walking into it.
  if(!free(g,k)||back.some(a=>a.due>g.tick||a.holdUntil>g.tick))return
  let count=1
  while(count<7&&get(g,attacker.cell+W*count)?.state==='north')count++
  const depth=back.length*(s.org<40?.5:1)
  if(count<2||count<depth||attacker.wait<24+8*depth)return
  for(let j=back.length-1;j>=0;j--){
    const a=back[j]
    move(g,a,a.cell-W,6);a.face=4;a.holdUntil=g.tick+(s.org<40?35:18)
  }
  move(g,attacker,attacker.cell-W,6)
  s.flow=null
}
function collide(g:Game){
  for(const s of g.squads){
    let hits=0
    for(const a of s.members){
      const p=get(g,a.cell+W)
      if(!p||p.state!=='north'||p.wait<4)continue
      hits++
      if(p.due<=g.tick&&g.tick%5===0)yieldLine(g,a,p)
    }
    s.contact=hits
    if(hits){
      s.quiet=0
      s.org=Math.max(0,s.org-.1*Math.min(1,hits/Math.max(1,s.line.width)))
      if(s.org<40&&g.tick-s.lastLow>=300){signal(g,'fatigue',(s.id+1)+'소대  ·  조직력 소진 전 재정렬 필요',s.id);s.lastLow=g.tick}
      if(s.org===0&&!s.rest&&!s.rally){
        place(s,restLine(s.id),g.tick,true)
        signal(g,'retreat',(s.id+1)+'소대  ·  조직력 소진, 후방 복귀',s.id)
      }
    }else{
      s.quiet++
      if(s.rest&&s.members.every(a=>row(a.cell)<=20))s.org=Math.min(100,s.org+.5)
      else if(s.quiet>50)s.org=Math.min(100,s.org+.035)
    }
    if(s.rally===g.tick){
      s.rally=0;s.org=Math.min(100,s.org+25)
      signal(g,'formed',String(s.id+1)+'소대  ·  재정렬 완료')
    }
  }
}
export function ownership(z:Zone,police:number,north:number){
  z.police=police;z.north=north
  if(!police){z.held=false;z.progress=0;return}
  const threat=z.held?north:police,other=z.held?police:north
  if(threat>=6&&threat-other>=3)z.progress++
  else z.progress=0
  if(z.progress>=30){z.held=!z.held;z.progress=0}
}
function checkZones(g:Game){
  const cops=[0,0,0],march=[0,0,0]
  for(const p of g.people){
    if(p.team<0&&p.state!=='north')continue
    const cell=p.due+p.moved>g.tick*2?p.from:p.cell
    const loc=zoneFor(cell)
    if(loc>=0)(p.team<0?march:cops)[loc]++
  }
  for(let i=0;i<3;i++){
    const z=g.zones[i],held=z.held
    ownership(z,cops[i],march[i])
    if(held!==z.held)signal(g,z.held?'secure':'loss',areas[i].name+(z.held?' 수복':' 상실'),i)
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
    if((p.state!=='north'&&p.state!=='return')||p.wait<3||p.due>g.tick){
      p.pressure=0;continue
    }
    let density=0
    for(const k of radius)if(g.occ[p.cell+k]>=0)density++
    const behind=get(g,p.cell+(p.state==='north'?W:-W))
    const trying=behind?.state===p.state&&behind.wait>0&&!free(g,p.cell+1)&&!free(g,p.cell-1)
      &&(p.entered===-1||p.state==='return')&&!p.injured
    if(density<7||!trying){p.pressure=0;continue}
    p.pressure++
    if(p.pressure>=30){
      g.crowding.push(p.cell)
      if(g.tick>g.warnAt+140){
        signal(g,'crowded','밀집  ·  움직일 공간이 부족합니다.');g.warnAt=g.tick
      }
    }
    if(p.pressure===80&&!p.injured)p.holdUntil=g.tick+14
    if(p.pressure===130&&!p.injured){
      p.injured=true;g.injuries++
      damage(g,'injury','시민 구호 인계  ·  '+g.injuries+'건')
    }
    for(let i=0;i<2;i++){
      const f=facilities[i]
      if(Math.abs(col(p.cell)-f.x)<=1&&Math.abs(row(p.cell)-f.y)<=1)near[i]++
    }
  }
  for(let i=0;i<2;i++){
    if(g.broken[i])continue
    g.wear[i]=near[i]>=3?g.wear[i]+1:0
    if(g.wear[i]===40)signal(g,'warning',facilities[i].name+'  ·  밀집 주의')
    if(g.wear[i]===100){g.broken[i]=true;damage(g,'facility',facilities[i].name+' 파손')}
  }
}
function cue(g:Game){
  switch(g.tick){
    case 1:signal(g,'start','넷, 어디로 갑니까?');break
    case 400:signal(g,'wave','남쪽 선두가 방향을 바꿉니다.');break
    case 1000:signal(g,'wave','남쪽에서 다음 무리가 진입합니다.');break
    case 1600:signal(g,'lull','북쪽에서 노랫소리가 들립니다.');break
    case 2120:signal(g,'music','노래가 마지막 소절에 접어듭니다.');break
    case 2140:signal(g,'call','본부  ·  셋, 수신됩니까?');break
    case 2160:signal(g,'reply','셋  ·  수신 양호. …잠깐만요.');break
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
  if(g.tick%10===0)g.paths.delete('return')
  for(const s of g.squads){
    squadStep(g,s)
    advance(g,s)
  }
  const before=g.homes
  for(let j=216;j<g.people.length;j++)crowdStep(g,g.people[j])
  if(before<12&&g.homes===12)snapshot(g,'last')
  collide(g);pressure(g);checkZones(g)
  g.lost=g.zones.some(z=>z.held)?0:g.lost+1
  if(g.lost>=100||g.tick>=endTick){
    g.end=g.lost>=100?'collapse':'time';snapshot(g,'end')
    return
  }
  cue(g)
}
