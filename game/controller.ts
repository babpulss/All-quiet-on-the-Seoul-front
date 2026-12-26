import {applyFieldOrders,type Reservation} from './field-plan'
import {resolveLine} from './deployment'
import {overlapping} from './selection'
import {trainingGame,type Mission,type ExitSite} from './training'
import {newGame,signal,tickMs,type Game} from './world'
import {step,order,reason,type Move,type Command} from './sim'

export type Pending={move?:Move}
export type Session={
  game:Game,phase:'plan'|'run'|'pause'|'finished',pending:Pending[],queue:Set<number>,
  actions:Reservation[],guidance:boolean,escortPlan:ExitSite|null,busPlan:number,speed:1|2,elapsed:number,auto:boolean,notice:string
}
export function createSession(auto=true,lesson?:Mission):Session{
  const game=lesson===undefined?newGame():trainingGame(lesson)
  return {
    game,phase:'plan',pending:[{},{},{},{}],queue:new Set(),actions:[],escortPlan:null,busPlan:-1,
    guidance:true,speed:1,elapsed:0,auto,notice:''
  }
}
export function clearPlan(c:Session,squad:number){
  c.actions=c.actions.filter(q=>q.squad!==null&&q.squad!==squad)
  c.queue.delete(squad)
  c.pending[squad]={}
}
export function issue(c:Session,cmd:Command):string{
  if(c.phase==='finished')return '작전 종료'
  if(cmd.kind==='cancelBus'&&c.busPlan>=0){c.busPlan=-1;return ''}
  const publishing=cmd.kind==='escort'&&c.actions.some(q=>q.action==='publish')
  const error=reason(c.game,cmd,publishing)
  if(error)return error
  if(c.phase==='run'||cmd.kind==='cancelBus')return order(c.game,cmd)
  if(cmd.kind==='escort'){c.escortPlan=cmd.area;return ''}
  if(cmd.kind==='bus'){c.busPlan=cmd.slot;return ''}
  // The first order claims the front rank. A replacement goes to the back.
  c.queue.delete(cmd.squad)
  c.queue.add(cmd.squad)
  c.pending[cmd.squad].move=cmd
  return ''
}
export function issueGroup(c:Session,moves:Move[]){
  if(c.phase==='finished')return '작전 종료'
  if(c.game.training){
    const corrected:Move[]=[]
    for(const m of moves){
      if(m.kind!=='place'){corrected.push(m);continue}
      const line=resolveLine(c.game,m.line,m.squad)
      if(!line)return '빈 도로에 대열을 지정하세요'
      corrected.push({...m,line})
    }
    moves=corrected
  }
  if(overlapping(moves))return '대열이 겹칩니다'
  // A preceding support order changes the next free rank. Dry-run the same
  // changes without moving anyone or publishing a partially accepted group.
  const draft={...c.game,training:undefined,squads:c.game.squads.map(s=>({...s,members:[]}))}
  for(const m of moves){
    const error=order(draft,m)
    if(error)return error
  }
  for(const m of moves)issue(c,m)
  return ''
}
export function play(c:Session){
  if(c.phase==='finished'||c.phase==='run')return
  for(const i of c.queue){
    const q=c.pending[i]
    if(!q.move)continue
    const error=order(c.game,q.move)
    if(error)signal(c.game,'cancel',(i+1)+'소대  ·  '+error)
    c.pending[i]={}
  }
  c.queue.clear()
  if(c.busPlan>=0){order(c.game,{kind:'bus',slot:c.busPlan});c.busPlan=-1}
  applyFieldOrders(c)
  if(c.game.end){c.phase='finished';return}
  if(c.escortPlan!==null){
    const error=order(c.game,{kind:'escort',area:c.escortPlan})
    if(error)signal(c.game,'cancel','호송 예약 취소 · '+error)
    c.escortPlan=null
  }
  c.phase='run';c.notice=''
}
export function pause(c:Session){
  if(c.phase==='run')c.phase='pause'
}
export function update(c:Session,dt:number){
  if(c.phase!=='run')return
  c.elapsed+=Math.max(0,dt)*c.speed
  const g=c.game
  while(c.elapsed+1e-7>=tickMs){
    c.elapsed-=tickMs
    const start=g.events.length
    step(g)
    if(g.end){c.phase='finished';c.elapsed=0;break}
    if(g.training&&!g.training.operation)continue
    for(let i=start;i<g.events.length;i++){
      const e=g.events[i]
      const first=e.code==='loss'&&!g.firstLoss
      if(first)g.firstLoss=true
      if(c.auto&&(first||e.code==='turn')){
        c.phase='pause';c.notice=e.code;c.elapsed=0
        if(e.code==='turn')break
      }
    }
    if(c.phase!=='run')break
  }
}
