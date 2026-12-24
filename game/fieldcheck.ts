// Long-run invariants for the full playcheck. Never imported by the browser.
import {areas,col,position,row,tickMs,W} from './world'
import {createSession,issue,pause,play,update,type Session} from './controller'
import type {Command} from './sim'
import {summary} from './outcome'
import type {Send} from './playcheck'

function send(c:Session,[,squad,area]:Send){
  const error=issue(c,area<0?{kind:'rest',squad}:{kind:'support',squad,area})
  if(error)throw Error(error)
}
function finish(orders:Send[],pattern:1|2|'variable'){
  const c=createSession(),g=c.game
  const intervals=[16,11,9,7,13,8,4,24,38]
  let frame=0,n=0
  play(c)
  while(!g.end){
    if(c.phase==='pause')play(c)
    if(orders[n]?.[0]*10===g.tick){
      pause(c)
      while(orders[n]?.[0]*10===g.tick)send(c,orders[n++])
      play(c)
    }
    // Even at 2x each interval is short enough to observe every tick.
    c.speed=pattern==='variable'?(frame%2?1:2):pattern
    update(c,pattern==='variable'?intervals[frame%intervals.length]:tickMs/pattern)
    frame++
  }
  return JSON.stringify([g.people,g.events,g.shots,g.zones,g.fronts,summary(g)])
}
export function checkClocks(orders:Send[]){
  const first=finish(orders,1)
  if(first!==finish(orders,2)||first!==finish(orders,'variable'))throw Error('speed mismatch '+JSON.stringify(orders))
}

// First four runs follow the reference strategies. Remaining runs include
// invalid ground, last-second changes, bus orders and repeated destinations.
export function checkMovement(seed:number,orders?:Send[]){
  let state=seed*11171+41
  const random=(max:number)=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return Math.floor(state/4294967296*max)
  }
  const c=createSession(false),g=c.game
  const due=new Float64Array(g.people.length),feet=new Set<number>()
  let checks=0,next=0
  play(c)
  while(!g.end){
    if(orders){
      for(const order of orders)if(order[0]*10===g.tick)send(c,order)
    }else if(g.tick>=next){
      if(!random(3))pause(c)
      const squad=random(4),area=random(areas.length),kind=random(13)
      const line=kind<3?{x:areas[area].x,y:34,width:18,angle:0}:
        {x:10+random(100),y:14+random(47),width:12+random(13),angle:Math.PI*(random(12)-6)/12}
      const cmd:Command=kind<6?{kind:'place',squad,line}:kind===6?{kind:'rest',squad}:
        kind===7?{kind:'bus',slot:random(2)}:{kind:'support',squad,area:random(3)}
      issue(c,cmd)
      if(c.phase==='pause')play(c)
      next=g.tick+5+random(100)
    }
    update(c,tickMs)
    feet.clear()
    for(const p of g.people){
      if(p.state==='gone')continue
      checks++
      if(g.occ[p.cell]!==p.id||g.blocked[p.cell])throw Error('occupancy '+[seed,g.tick,p.id])
      if(p.moved===g.tick){
        if(Math.abs(col(p.cell)-col(p.from))>1||Math.abs(row(p.cell)-row(p.from))>1||due[p.id]>g.tick){
          throw Error('interrupted stride '+[seed,g.tick,p.id])
        }
        due[p.id]=p.due
      }
      const {x,y}=position(p,g.tick)
      const key=Math.round(x*1e5)+Math.round(y*1e5)*(W*1e5+1)
      if(feet.has(key))throw Error('duplicate feet '+[seed,g.tick,p.id,x,y])
      feet.add(key)
    }
    if(feet.size+g.homes!==g.people.length)throw Error('head count '+[seed,g.tick])
  }
  return {ticks:g.tick,checks}
}
