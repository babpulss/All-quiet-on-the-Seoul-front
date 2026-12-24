import {test,expect} from 'bun:test'
import {createSession,issue,play,pause,update,clearPlan} from './controller'
import {step} from './sim'
import {coverWings} from './playcheck'
const place=(x:number)=>({kind:'place' as const,squad:3,line:{x,y:33,width:18,angle:0}})
test('a paused session stores only the last move without consuming time',()=>{
  const c=createSession()
  issue(c,place(23));issue(c,place(60))
  update(c,900)
  expect(c.game.tick).toBe(0)
  expect(c.pending[3].move).toEqual(place(60))
  clearPlan(c,3);expect(c.pending[3]).toEqual({})
  issue(c,place(60));play(c);update(c,1000);pause(c);update(c,10000)
  expect(c.game.tick).toBe(10)
  expect(c.game.squads[3].line.x).toBe(60)
})
test('speed and wall clock slicing cannot change who arrives',()=>{
  const a=createSession(),b=createSession()
  for(const c of [a,b]){issue(c,place(60));play(c)}
  b.speed=2
  for(let k=0;k<300;k++){update(a,80);update(b,40)}
  expect(a.game.tick).toBe(240);expect(b.game.tick).toBe(240)
  expect(a.game.people.map(p=>p.cell)).toEqual(b.game.people.map(p=>p.cell))
  expect(a.game.zones).toEqual(b.game.zones)
})
test('the first visit automatically pauses at the turn without pre-spawning new people',()=>{
  const c=createSession()
  issue(c,{kind:'support',squad:3,area:2})
  play(c)
  update(c,220000)
  expect(c.notice).toBe('loss')
  const loss=c.game.tick
  play(c)
  update(c,(2200-loss)*100)
  expect(c.game.tick).toBe(2200);expect(c.phase).toBe('pause')
  expect(c.notice).toBe('turn')
  expect(c.game.people.filter(a=>a.state==='return')).toHaveLength(12)
  expect(c.game.shots.turn?.tick).toBe(2200)
  update(c,9000);expect(c.game.tick).toBe(2200)
  play(c);update(c,2000);expect(c.game.tick).toBe(2220)
},15000)
test('full loss and a simultaneous turn resolve in favour of ending',()=>{
  const c=createSession()
  const g=c.game
  g.tick=2199;g.lost=99
  for(const z of g.zones){z.held=false;z.progress=0}
  step(g)
  expect(g.end).toEqual('collapse')
  expect(g.turned).toBe(false)
})
test('resuming a support order sends the unit on foot, one step before arrival',()=>{
  const c=createSession(false),s=c.game.squads[3]
  issue(c,{kind:'support',squad:3,area:0})
  const positions=s.members.map(p=>p.cell)
  play(c)
  expect(s.members.map(p=>p.cell)).toEqual(positions)
  update(c,100)
  expect(s.moving).toBe(true)
  expect(s.arrived).toBe(0)
  expect(s.members.some(p=>p.due>c.game.tick)).toBe(true)
  for(let i=0;i<280&&s.moving;i++)update(c,100)
  expect(s.arrived).toBeGreaterThan(20)
  expect(s.site).toBe(0)
})
test('a cancelled relief order cannot pull soldiers away on resume',()=>{
  const c=createSession(false),s=c.game.squads[0]
  play(c);update(c,1500);pause(c)
  issue(c,{kind:'rest',squad:0})
  clearPlan(c,0)
  play(c);update(c,1000)
  expect(s.site).toBe(0)
  expect(s.rest).toBe(false)
})
test('a paused order can be rerouted, changed to rest or removed without leaving an action behind',()=>{
  const c=createSession(false)
  for(const area of [0,2,1])issue(c,{kind:'support',squad:3,area})
  const recall={kind:'rest' as const,squad:3}
  issue(c,recall)
  expect(c.pending[3]).toEqual({move:recall})
  play(c)
  expect(c.game.squads[3].rest).toBe(true)
  expect(c.pending[3]).toEqual({})
})
test('a bus and a platoon occupy separate planning slots',()=>{
  const c=createSession(false)
  issue(c,{kind:'support',squad:3,area:0})
  issue(c,{kind:'bus',slot:1})
  expect(c.busPlan).toBe(1)
  expect(c.game.bus.slot).toBe(-1)
  issue(c,{kind:'cancelBus'})
  expect(c.busPlan).toBe(-1)
  expect(c.pending[3].move?.kind).toBe('support')
  issue(c,{kind:'bus',slot:0})
  play(c)
  expect(c.game.bus.slot).toBe(0)
  expect(c.game.squads[3].site).toBe(0)
})
test('a redundant redeployment cannot reset the mobile unit while in transit',()=>{
  const c=createSession(false),s=c.game.squads[3]
  const support={kind:'support' as const,squad:3,area:1}
  issue(c,support);play(c);update(c,2000);pause(c)
  const start=s.started
  issue(c,support)
  play(c);update(c,100)
  expect(s.started).toBe(start)
  expect(c.pending[3]).toEqual({})
})

test('pausing before two platoons change front orders preserves input order and the outcome',()=>{
  const live=createSession(false),planned=createSession(false)
  for(const c of [live,planned]){
    play(c)
    for(const [seconds,squad,area] of coverWings){
      update(c,(seconds*10-c.game.tick)*100)
      expect(issue(c,area<0?{kind:'rest',squad}:{kind:'support',squad,area})).toBe('')
    }
    update(c,(3370-c.game.tick)*100)
    expect(c.phase).toBe('run')
    if(c===planned){
      pause(c)
      issue(c,{kind:'rest',squad:1}) // Replaced after the third platoon goes first.
    }
    for(const squad of [2,1])expect(issue(c,{kind:'support',squad,area:1})).toBe('')
    play(c)
    update(c,33000)
  }
  expect(planned.game.squads.map(s=>s.assigned)).toEqual(live.game.squads.map(s=>s.assigned))
  expect(planned.game.zones).toEqual(live.game.zones)
  expect(planned.game.events).toEqual(live.game.events)
  expect(planned.game.people.map(p=>p.cell)).toEqual(live.game.people.map(p=>p.cell))
},20000)
