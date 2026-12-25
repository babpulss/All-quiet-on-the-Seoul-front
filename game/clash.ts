import {fieldContact} from './contact'
import {areas,at,col,row,signal,W,type Agent,type Exchange,type Game,type Zone} from './world'
import {fieldSupport,strength} from './support'
import {move,press} from './routing'

import {activeWave,announce} from './tactics'
export {activeWave,incoming,warningTicks,lineUp} from './tactics'

export const driving=(g:Game,f:Exchange)=>f.rush>g.tick
export const braced=(g:Game,f:Exchange)=>f.brace>g.tick
const occupant=(g:Game,k:number)=>g.people[g.occ[k]] as Agent|undefined

type File={x:number,head:Agent|undefined,shield:Agent|undefined,depth:number}
function contact(g:Game,f:Exchange){
  const files:File[]=[],weights=[0,0,0,0]
  let hits=0
  const mid=areas[f.id].x
  for(let x=mid-9;x<mid+9;x++){
    let head:Agent|undefined,shield:Agent|undefined,depth=0
    for(let y=21;y<=48;y++){
      const p=occupant(g,at(x,y))
      if(!p||p.duty)continue
      if(p.state==='north'){head=p;break}
      if(p.team>=0&&!g.squads[p.team].rest)shield=p
    }
    const touching=shield&&head&&head.cell===shield.cell+W&&shield.due<=g.tick&&head.due<=g.tick
    if(shield&&touching){
      if(g.training)shield.frontAt=head!.frontAt=g.tick
      const s=g.squads[shield.team]
      if(!s.contact||s.site===f.id)s.contactSite=f.id
      s.contact++;hits++
    }
    if(shield){
      for(let k=shield.cell;k>shield.cell-8*W;k-=W){
        const a=occupant(g,k)
        // occ reserves a destination at the beginning of a stride. Only
        // people already planted in an unbroken file transmit the load.
        if(!a||a.duty||a.team<0||a.due>g.tick)break
        const s=g.squads[a.team]
        if(s.rest||s.site!==-1&&s.site!==f.id)break
        if(touching&&a.team!==shield.team){
          if(!s.contact&&(!s.backing||s.site===f.id))s.contactSite=f.id
          if(g.training)a.frontAt=g.tick
          s.backing++
        }
        weights[a.team]++;depth++
      }
    }
    files.push({x,head,shield,depth})
  }
  f.contact=hits
  f.defense=fieldSupport(g,f.id)+weights.reduce((n,num,i)=>n+(g.training?.recorder===i?0:num)*strength(g.squads[i].org),0)/54
  return {files,participants:g.squads.filter(s=>weights[s.id]>0)}
}

function giveGround(g:Game,f:Exchange,files:File[]){
  const age=g.tick-f.crest
  const center=areas[f.id].x+4*f.edge
  for(const {x,head,shield,depth} of files){
    if(!head||!shield||head.cell!==shield.cell+W||row(shield.cell)<=25)continue
    const distance=Math.abs(x+.5-center)
    const delay=Math.floor(distance*1.3)
    const beat=depth>=5?16:depth>=3?10:7
    if(age<delay||(age-delay)%beat!==0)continue
    const advantage=f.force-f.defense
    const steps=Math.max(1,Math.round(3+advantage*8-distance*.32+(depth<3?1:0)))
    if(age-delay>=steps*beat)continue
    if(!press(g,head,0,3))continue
    const s=g.squads[shield.team]
    const y=row(head.cell)
    for(let j=1;j<10;j++){
      const a=occupant(g,at(x,y+j))
      if(a?.state!=='north'||a.duty||!move(g,a,a.cell-W,3))break
      a.due=g.tick+3;a.lastAdvance=g.tick
    }
    if(f.yieldAt<f.crest){
      f.yieldAt=g.tick
      signal(g,'yield',areas[f.id].name+'  ·  '+(s.id+1)+'소대가 밀립니다',f.id)
    }
  }
}
const rushTicks=43
function heave(g:Game,f:Exchange,files:File[]){
  const age=g.tick+rushTicks-f.rush
  for(const {x,shield} of files){
    if(!shield||row(shield.cell)>=41)continue
    const lag=Math.floor(Math.abs(x+.5-areas[f.id].x)*.7)
    if(age<lag||(age-lag)%3!==0)continue
    const start=shield.cell
    if(!press(g,shield,4))continue
    for(let j=1;j<=9;j++){
      const a=occupant(g,start-W*j)
      if(!a||a.duty||a.team<0||g.squads[a.team].rest||!move(g,a,a.cell+W,3))break
      a.due=g.tick+3;a.face=4;a.lastAdvance=g.tick
      a.holdUntil=a.due
    }
  }
}
function resolve(g:Game,f:Exchange,{files,participants}:ReturnType<typeof contact>){
  const t=g.tick,i=f.id
  if(f.rush===t){
    f.regroup=t+90
    signal(g,'relief',areas[i].name+'  ·  행렬 후퇴',i)
  }
  if(f.rush>t){heave(g,f,files);return}
  if(t===f.crest&&f.contact){
    f.hit=t
    signal(g,'impact',areas[i].name+'  ·  충돌',i)
  }
  const hot=activeWave(g,f)
  const fighting=f.contact>=4
  const needed=g.training&&!g.training.operation&&i!==1?.68:hot?f.force:1.04
  if(f.brace===t){
    if(f.defense<needed*.83||!fighting)return
    f.hit=t;f.rush=t+rushTicks;f.counters++
    f.until=t
    for(const s of participants){
      s.rally=0;s.advance=f.rush
    }
    signal(g,'counter',areas[i].name+'  ·  일제 반격',i)
    heave(g,f,files)
    return
  }
  if(f.brace>t||!fighting||f.regroup>t)return
  if(f.defense>=needed&&(hot||!g.zones[i].held||f.yieldAt>f.rush)){
    f.brace=t+13
    for(const s of participants)s.rally=f.brace
    signal(g,'brace',areas[i].name+'  ·  방패 결속',i)
    return
  }
  if(hot)giveGround(g,f,files)
}
export function clash(g:Game){
  for(const s of g.squads){
    s.contact=0;s.backing=0;s.contactSite=-1
    if(s.rally<=g.tick)s.rally=0
    if(s.advance<=g.tick)s.advance=0
  }
  announce(g)
  for(const f of g.fronts)resolve(g,f,contact(g,f))
  if(g.training)fieldContact(g)
}

export function ownership(z:Zone,police:number,north:number,near=police){
  z.police=police;z.north=north
  if(!near){z.held=false;z.progress=0;return}
  const threat=z.held?north:police,other=z.held?police:north
  if(threat>=9&&threat>other)z.progress++
  else z.progress=0
  if(z.progress>=30){z.held=!z.held;z.progress=0}
}
export function checkZones(g:Game){
  const blue=[0,0,0],red=[0,0,0],near=[0,0,0]
  for(const p of g.people){
    if(p.duty||p.team<0&&p.state!=='north')continue
    const k=p.due+p.moved>g.tick*2?p.from:p.cell
    const y=row(k),x=col(k)
    if(y<22||y>45)continue
    const i=x<41?0:x<79?1:2
    const j=x-areas[i].x+9
    if(j<0||j>=18)continue
    if(p.team>=0){
      near[i]++
      if(y>=32)blue[i]|=1<<j
    }else if(y<=32)red[i]|=1<<j
  }
  for(let i=0;i<3;i++){
    const z=g.zones[i],held=z.held
    let guards=0,north=0
    for(let j=0;j<18;j++){
      if(red[i]&(1<<j))north++
      else if(blue[i]&(1<<j))guards++
    }
    ownership(z,guards,north,near[i])
    if(held!==z.held)signal(g,z.held?'secure':'loss',areas[i].name+(z.held?' 수복':' 상실'),i)
  }
}
