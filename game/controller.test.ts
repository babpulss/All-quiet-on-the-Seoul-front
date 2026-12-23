import {test,expect} from 'bun:test'
import {createSession,issue,play,pause,update,clearPlan} from './controller'
import {step} from './sim'
const place=(x:number)=>({kind:'place' as const,squad:3,line:{x,y:33,width:18,angle:0}})
test('a paused session stores only the last move and action without consuming time',()=>{
  const c=createSession()
  issue(c,place(23));issue(c,place(60));issue(c,{kind:'advance',squad:3});issue(c,{kind:'rally',squad:3})
  update(c,900)
  expect(c.game.tick).toBe(0)
  expect(c.pending[3].move).toEqual(place(60))
  expect(c.pending[3].action?.kind).toBe('rally')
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
  play(c)
  update(c,220000)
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
test('a mobile unit finishes walking and unfolds before a queued command starts',()=>{
  const c=createSession(false)
  const s=c.game.squads[3]
  issue(c,{kind:'place',squad:3,line:{x:32,y:22,width:18,angle:0}})
  issue(c,{kind:'advance',squad:3})
  play(c)
  let lastArrival=0
  for(let k=0;k<150&&!s.advance;k++){
    update(c,100)
    lastArrival=Math.max(lastArrival,...s.members.map(a=>a.due))
  }
  expect(s.advance).toBeGreaterThan(0)
  expect(c.game.tick).toBeGreaterThanOrEqual(Math.ceil(lastArrival)+10)
})
for(const kind of ['advance','rally'] as const){
  test('a paused '+kind+' joins an ongoing deployment and waits for the last shield',()=>{
    const c=createSession(false),s=c.game.squads[3]
    issue(c,{kind:'place',squad:3,line:{x:60,y:34,width:18,angle:0}})
    play(c);update(c,1000);pause(c)
    expect(s.moving).toBe(true)
    expect(issue(c,{kind,squad:3})).toBe('')
    play(c)
    expect(s[kind]).toBe(0)
    expect(s.org).toBe(100)
    expect(c.after[3]?.kind).toBe(kind)
    while(s.moving&&c.game.tick<200)update(c,100)
    expect(s.arrived).toBe(54)
    expect(s.ready).toBe(c.game.tick+10)
    update(c,900);pause(c);play(c)
    expect(s[kind]).toBe(0)
    update(c,100)
    expect(s[kind]).toBeGreaterThan(0)
    expect(c.game.zones[1].police).toBe(54)
    expect(c.after[3]).toBeNull()
  })
}
test('replacing only the destination keeps the action that the squad card shows',()=>{
  const c=createSession(false)
  issue(c,place(60));issue(c,{kind:'advance',squad:3})
  play(c);update(c,1000);pause(c)
  issue(c,{kind:'place',squad:3,line:{x:32,y:22,width:18,angle:0}})
  play(c)
  expect(c.after[3]?.kind).toBe('advance')
  for(let i=0;i<150&&!c.game.squads[3].advance;i++)update(c,100)
  expect(c.game.squads[3].advance).toBeGreaterThan(0)
  expect(c.game.squads[3].arrived).toBe(54)
})
test('a player can replace and then cancel an action while deployment continues',()=>{
  const c=createSession(false)
  issue(c,place(60));issue(c,{kind:'advance',squad:3})
  play(c);update(c,1000);pause(c)
  issue(c,{kind:'rally',squad:3})
  play(c);update(c,200);pause(c)
  expect(c.after[3]?.kind).toBe('rally')
  clearPlan(c,3);play(c);update(c,20000)
  expect(c.game.events.some(e=>e.code==='advance'||e.code==='rally')).toBe(false)
  expect(c.game.zones[1].held).toBe(true)
})
for(const [squad,x,y] of [[3,23,35],[1,97,34]]){
  test('an occupied destination after 36s cannot fire squad '+(squad+1)+' advance',()=>{
    const c=createSession(false),s=c.game.squads[squad]
    expect(issue(c,{kind:'place',squad,line:{x,y,width:18,angle:0}})).toBe('')
    issue(c,{kind:'advance',squad})
    play(c);update(c,36000)
    expect(s.arrived).toBeLessThan(54)
    update(c,2000)
    expect(c.game.events.some(e=>e.code==='advance')).toBe(false)
    expect(s.nextE).toBe(0)
    expect(s.blocked).toBe(true)
    expect(c.game.events.some(e=>e.code==='cancel'&&e.message.includes('막혀'))).toBe(true)
    expect(c.after[squad]).toBeNull()
  })
}
