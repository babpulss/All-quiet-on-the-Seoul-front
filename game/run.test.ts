import {test,expect} from 'bun:test'
import {at,newGame,endTick,turnTick,row} from './world'
import {aim} from './projection'
import {createSession,issue,pause,play,update} from './controller'
import {order,step} from './sim'
import {summary} from './outcome'

import {wings,coverWings,middle,type Send} from './playcheck'

function run(orders:Send[],mode:'commands'|'legacy'|'seal'|'detour'|'eastLine'='commands'){
  const g=newGame()
  const walkedWest=new Set<number>()
  const block=mode==='seal'||mode==='detour'
  if(block)expect(order(g,{kind:'bus',slot:1})).toBe('')
  while(!g.end){
    if(block&&g.tick===1880){
      expect(g.bus.stopped).toBe(true)
      expect(order(g,{kind:'place',squad:3,line:{x:41,y:29,width:12,angle:0}})).toBe('')
    }
    // Close both gaps and the full western crossing. The withdrawal
    // order determines whether the returners have a way through.
    if(block&&g.tick===1900){
      expect(order(g,{kind:'place',squad:0,line:{x:23,y:29,width:18,angle:0}})).toBe('')
    }
    for(const [time,squad,area] of orders)if(g.tick===time*10){
      expect(order(g,area<0?{kind:'rest',squad}:{kind:'support',squad,area})).toBe('')
    }
    if(mode==='eastLine'&&g.tick===3370){
      const line=aim({x:88,y:39.3},{x:106,y:39.3})
      expect(order(g,{kind:'place',squad:2,line})).toBe('')
    }
    if(mode==='legacy'&&g.tick%100===0){
      for(const s of g.squads)expect(order(g,{kind:'rally',squad:s.id} as never)).not.toBe('')
    }
    step(g)
    if(mode==='detour'&&g.turned)for(const p of g.people){
      if(p.state==='return'&&p.cell>=at(14,32)&&p.cell<at(32,32))walkedWest.add(p.id)
    }
    if(g.tick%25===0){
      const present=g.people.filter(a=>a.state!=='gone')
      expect(present.filter(a=>g.occ[a.cell]!==a.id||g.blocked[a.cell])).toHaveLength(0)
      expect(present.length+g.homes).toBe(576)
    }
  }
  if(mode==='detour')expect(walkedWest.size).toBe(12)
  return g
}
test.concurrent('a fixed split cannot sit out the shift, while rotating the same two wings can',()=>{
  const g=run(coverWings)
  expect(summary(run(wings)).success).toBe(false)
  expect(g.zones.map(z=>z.held)).toEqual([true,false,true])
  expect(g.tick).toBe(endTick)
  expect(g.homes).toBe(12)
  expect(g.injuries).toBe(0)
  expect(summary(g).radio).toBe('clear')
  expect(summary(g).shot.tick).toBeLessThan(endTick)
  expect(g.fronts[0].counters).toBeGreaterThan(2)
  expect(g.fronts[2].counters).toBeGreaterThan(2)
},30000)
test.concurrent('relief can switch both platoons from the west to recapture a lost centre in the final minute',()=>{
  const g=run([...coverWings,[325,0,1],[325,3,1]])
  expect(g.events.some(e=>e.code==='secure'&&e.area===1&&e.tick>3100)).toBe(true)
  expect(summary(g).success).toBe(true)
  expect(g.zones.map(z=>z.held)).toEqual([false,true,true])
  expect(g.homes).toBe(12)
},30000)
test.concurrent('retaking the centre first is a genuinely different route to victory',()=>{
  const g=run(middle)
  expect(summary(g).success).toBe(true)
  expect(g.events.some(e=>e.code==='secure'&&e.area===1&&e.tick<=220)).toBe(true)
  expect(g.zones.map(z=>z.held)).toEqual([false,true,true])
  if(g.damage)expect(summary(g).shot.tick).toBe(g.events.find(e=>e.code==='injury'||e.code==='facility')!.tick)
},30000)
test.concurrent('the old one-dispatch plus repeated Q exploit no longer wins',()=>{
  expect(summary(run([[0,3,1]],'legacy')).success).toBe(false)
},30000)

test.concurrent('the bus and a closed shoulder trap the returners. Withdrawing one platoon lets all twelve pass',()=>{
  const orders=coverWings.filter(([time,id])=>time<188||id===1)
  const closed=run(orders,'seal'),open=run([...orders,[turnTick/10,3,-1]],'seal')
  expect(closed.turned&&open.turned).toBe(true)
  expect(closed.homes).toBe(0)
  expect(closed.injuries).toBeGreaterThan(0)
  expect(closed.shots.damage?.tick).toBe(closed.events.find(e=>e.code==='injury')!.tick)
  expect(open.injuries).toBe(0)
  expect(open.homes).toBe(12)
  expect(open.events.some(e=>e.code==='allHome')).toBe(true)
},30000)

test.concurrent('a later opening on the western crossing is a real detour around the same bus and platoon',()=>{
  const g=run([...coverWings.filter(([time,id])=>time<188||id===1),[264,0,-1]],'detour')
  expect(g.homes).toBe(12)
  expect(g.events.find(e=>e.code==='firstHome')!.tick).toBeGreaterThan(3000)
  expect(g.injuries).toBe(0)
},30000)

test.concurrent('pulling the mobile platoon away before the central wave can cost all three sectors',()=>{
  const early=run([...middle.slice(0,-2),[220,3,-1],[252,3,1]])
  expect(early.end).toBe('collapse')
  expect(early.events.some(e=>e.code==='loss'&&e.area===1&&e.tick>turnTick)).toBe(true)
  expect(early.lost).toBe(100)
},30000)

test.concurrent('switching the two reserves cannot make a permanent handoff self-sustaining',()=>{
  const g=run([[0,1,0],[0,3,2]])
  expect(g.events.some(e=>e.code==='fatigue')).toBe(true)
  expect(summary(g).success).toBe(false)
},30000)

test.concurrent('a hand-drawn eastern line buys time to take the centre and complete every goal',()=>{
  const g=run([...coverWings,[337,1,1],[350,3,1]],'eastLine')
  const result=summary(g)
  expect(g.tick).toBe(endTick)
  expect(result.success).toBe(true)
  expect(result.count).toBe(3)
  expect(result.goals).toEqual([true,true,true])
  expect(result.away).toBe(12)
},30000)

test.concurrent('persistent crowding at a shutter outlasts a surge and breaks it only after a warning',()=>{
  const g=run([[12,1,0]])
  const warning=g.events.find(e=>e.code==='warning'&&e.message.includes('매점'))
  const damage=g.events.filter(e=>e.code==='facility'&&e.message.includes('매점'))
  expect(warning).toBeDefined()
  expect(damage).toHaveLength(1)
  expect(damage[0].tick-warning!.tick).toBeGreaterThanOrEqual(60)
  expect(g.broken).toEqual([true,false])
  expect(summary(g).goals[1]).toBe(false)
},30000)

test.concurrent('a single hand-drawn deployment on both wings still requires relief',()=>{
  for(const [delay,rear,width] of [[10,30,14],[0,31,18]]){
    const c=createSession(false)
    play(c);update(c,delay*100);pause(c)
    for(const [squad,[x,y,w]] of [[23,34,18],[97,rear,width],[97,34,18],[23,rear,width]].entries()){
      expect(issue(c,{kind:'place',squad,line:{x,y,width:w,angle:0}})).toBe('')
    }
    play(c);update(c,endTick*100)
    expect(summary(c.game).success).toBe(false)
  }
},30000)

test.concurrent('a full-width second line cannot pin an exhausted platoon in place as a permanent barrier',()=>{
  const g=newGame()
  for(const [squad,x] of [[1,97],[3,23]]){
    expect(order(g,{kind:'place',squad,line:{x,y:30,width:18,angle:0}})).toBe('')
  }
  while(!g.end)step(g)
  expect(g.events.some(e=>e.code==='retreat'&&e.area===2)).toBe(true)
  expect(g.squads[2].members.filter(a=>row(a.cell)<=20).length).toBeGreaterThanOrEqual(40)
  expect(summary(g).success).toBe(false)
},30000)
