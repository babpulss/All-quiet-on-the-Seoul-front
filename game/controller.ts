import {newGame,signal,tickMs,type Game} from './world'
import {step,order,reason,type Move,type Command} from './sim'

export type Pending={move?:Move}
export type Session={
  game:Game,phase:'plan'|'run'|'pause'|'finished',pending:Pending[],queue:Set<number>,
  busPlan:number,speed:1|2,elapsed:number,auto:boolean,notice:string
}
export function createSession(auto=true):Session{
  return {game:newGame(),phase:'plan',pending:[{},{},{},{}],queue:new Set(),busPlan:-1,speed:1,elapsed:0,auto,notice:''}
}
export function clearPlan(c:Session,squad:number){
  c.queue.delete(squad)
  c.pending[squad]={}
}
export function issue(c:Session,cmd:Command):string{
  if(c.phase==='finished')return '작전 종료'
  if(cmd.kind==='cancelBus'&&c.busPlan>=0){c.busPlan=-1;return ''}
  const error=reason(c.game,cmd)
  if(error)return error
  if(c.phase==='run'||cmd.kind==='cancelBus')return order(c.game,cmd)
  if(cmd.kind==='bus'){c.busPlan=cmd.slot;return ''}
  // The first order claims the front rank. A replacement goes to the back.
  c.queue.delete(cmd.squad)
  c.queue.add(cmd.squad)
  c.pending[cmd.squad].move=cmd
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
