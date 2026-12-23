import {newGame,signal,tickMs,type Game} from './world'
import {step,order,reason,type Move,type Action,type Command} from './sim'

export type Pending={move?:Move,action?:Action}
export type Session={
  game:Game,phase:'plan'|'run'|'pause'|'finished',pending:Pending[],after: (Action|null)[],
  busPlan:number,speed:1|2,elapsed:number,auto:boolean,notice:string
}
export function createSession(auto=true):Session{
  return {game:newGame(),phase:'plan',pending:[{},{},{},{}],after:[null,null,null,null],busPlan:-1,speed:1,elapsed:0,auto,notice:''}
}
export function clearPlan(c:Session,squad:number){
  c.pending[squad]={};c.after[squad]=null
}
export function issue(c:Session,cmd:Command):string{
  if(c.phase==='finished')return '작전 종료'
  if(cmd.kind==='cancelBus'&&c.busPlan>=0){c.busPlan=-1;return ''}
  const error=reason(c.game,cmd)
  if(error)return error
  if(c.phase==='run'||cmd.kind==='cancelBus'){
    if('squad' in cmd)c.after[cmd.squad]=null
    return order(c.game,cmd)
  }
  if(cmd.kind==='bus'){c.busPlan=cmd.slot;return ''}
  const plan=c.pending[cmd.squad]
  if(cmd.kind==='place'||cmd.kind==='rest')plan.move=cmd
  else plan.action=cmd
  return ''
}
export function play(c:Session){
  if(c.phase==='finished'||c.phase==='run')return
  for(const [i,q] of c.pending.entries()){
    if(!q.move&&!q.action)continue
    const s=c.game.squads[i]
    if(q.move)order(c.game,q.move)
    // Moving and acting are separate slots, even across successive pauses.
    const action=q.action??c.after[i]
    c.pending[i]={}
    if(!action)continue
    if(s.moving||s.ready>c.game.tick){c.after[i]=action;continue}
    c.after[i]=null
    order(c.game,action)
  }
  if(c.busPlan>=0){order(c.game,{kind:'bus',slot:c.busPlan});c.busPlan=-1}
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
    for(let i=0;i<4;i++){
      const command=c.after[i],s=g.squads[i]
      if(!command||s.moving||s.ready>g.tick)continue
      const error=s.blocked?'이동 경로가 막혀 예약 취소':order(g,command)
      if(error)signal(g,'cancel',String(i+1)+'소대  ·  '+error)
      c.after[i]=null
    }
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
