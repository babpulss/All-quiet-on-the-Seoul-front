import {test,expect} from 'bun:test'
import {at,col,row,rank,validLine,newGame,position,busCells,walkable} from './world'
import {order,step,ownership} from './sim'
import {press} from './routing'
import {clock,summary,headline,firstReport} from './outcome'

function run(g:ReturnType<typeof newGame>, ticks:number){
  for(let i=0;i<ticks&&!g.end;i++)step(g)
}
test('two groups of twelve already exist on opposite sides of the crossing',()=>{
  const g=newGame()
  expect(g.people.filter(p=>p.team>=0)).toHaveLength(216)
  expect(g.people.filter(p=>p.team<0)).toHaveLength(360)
  expect(g.zones.map(z=>z.held)).toEqual([true,false,true])
  expect(g.squads.map(s=>s.org)).toEqual([100,60,100,100])
  expect(g.people.filter(p=>p.state==='choir'&&row(p.cell)<25)).toHaveLength(12)
  expect(g.people.filter(p=>p.role==='lead'&&p.entered===0&&row(p.cell)>=28&&row(p.cell)<36)).toHaveLength(12)
  expect(new Set(g.people.map(p=>p.cell)).size).toBe(576)
  expect(g.people.filter(p=>!walkable(p.cell)||busCells(g.bus).includes(p.cell))).toHaveLength(0)
  expect(clock(0)).toBe('20:53:50')
  expect(clock(2200)).toBe('20:57:30')
  expect(clock(3700)).toBe('21:00:00')
})
test('orientation, width and depth change 54 positions without stacking',()=>{
  for(const width of [12,18,24])for(const angle of [0,.58,Math.PI/2]){
    const cells=rank({x:50,y:48,width,angle})
    expect(new Set(cells).size).toBe(54)
  }
  expect(rank({x:23,y:35,width:18,angle:0}).filter(k=>row(k)===35)).toHaveLength(18)
  const g=newGame()
  const old=g.squads[0].line
  expect(validLine(g,{x:36,y:33,width:18,angle:0})).toBe(false)
  expect(order(g,{kind:'place',squad:0,line:{x:36,y:33,width:18,angle:0}})).toBeTruthy()
  expect(g.squads[0].line).toEqual(old)
})
test('an interrupted front cannot flip a site before half the crossing is taken for three seconds',()=>{
  const z=newGame().zones[0]
  for(let n=0;n<32;n++)ownership(z,6,8)
  expect(z.held).toBe(true)
  for(let n=0;n<29;n++)ownership(z,7,11)
  expect(z.held).toBe(true)
  ownership(z,7,8)
  expect(z.progress).toBe(0)
  for(let n=0;n<30;n++)ownership(z,8,10)
  expect(z.held).toBe(false)
  for(let n=0;n<32;n++)ownership(z,8,1)
  expect(z.held).toBe(false)
  for(let n=0;n<30;n++)ownership(z,9,3)
  expect(z.held).toBe(true)
  ownership(z,0,0)
  expect(z.held).toBe(false)
})
test('moving to the rear can lose all three. 9.9s is recoverable, 10s ends play',()=>{
  const g=newGame()
  for(const squad of [0,1,2,3])expect(order(g,{kind:'rest',squad})).toBe('')
  for(let i=0;i<800&&g.lost<99;i++)step(g)
  expect(g.lost).toBe(99);expect(g.end).toBeNull()
  step(g);expect(g.end).toBe('collapse')
  const t=g.tick;step(g);expect(g.tick).toBe(t)
  expect(summary(g).away).toBeNull()
  expect(summary(g).shot.tick).toBe(t)
})
test('a tired unit returns to the rear and recovers instead of receiving free stamina',()=>{
  const g=newGame(),s=g.squads[1]
  order(g,{kind:'rest',squad:s.id})
  run(g,220)
  expect(s.rest).toBe(true)
  expect(s.org).toBeGreaterThan(60)
  expect(s.members.filter(p=>row(p.cell)<=20).length).toBeGreaterThan(42)
})
test('bus cancellation and transit leave no magical barrier at the target',()=>{
  const g=newGame()
  expect(order(g,{kind:'bus',slot:1})).toBe('')
  run(g,19);expect(g.bus.used).toBe(false)
  expect(order(g,{kind:'cancelBus'})).toBe('')
  order(g,{kind:'bus',slot:1})
  run(g,21);expect(g.bus.used).toBe(true)
  expect(g.bus.y).toBeLessThan(32)
  expect(order(g,{kind:'bus',slot:0})).toBeTruthy()
  run(g,180)
  expect([g.bus.x,g.bus.y]).toEqual([79,32])
  expect(busCells(g.bus)).toHaveLength(40)
})
test('squad arrival changes the count, not the assignment of a target',()=>{
  const g=newGame()
  order(g,{kind:'support',squad:3,area:1})
  step(g);expect(g.zones[1].held).toBe(false)
  run(g,260)
  expect(g.zones[1].police).toBeGreaterThanOrEqual(9)
  expect(g.zones[1].held).toBe(true)
  for(const p of g.people)expect(g.occ[p.cell]).toBe(p.id)
})
test('the news ranks loss, first damage and actual departures',()=>{
  expect(headline(false,false,0,null)).toContain('세 구역')
  expect(headline(false,true,12,'injury')).toContain('회복 못 해')
  expect(headline(true,true,12,'facility')).toContain('파손')
  expect(headline(true,true,0,'injury')).toContain('구호')
  expect(headline(true,true,12,null)).toContain('귀갓길')
  expect(headline(true,true,11,null)).toContain('남은')
})
test('an exhausted unit under contact yields space by walking out and warns the player',()=>{
  const g=newGame()
  g.squads[0].org=.06
  run(g,500)
  expect(g.events.some(e=>e.code==='retreat'&&e.area===0)).toBe(true)
  expect(g.zones[0].held).toBe(false)
})
test('waiting for 8 seconds in the objective never causes an injury by itself',()=>{
  const g=newGame()
  run(g,80)
  expect(g.injuries).toBe(0)
  expect(g.people.slice(216,228).every(p=>p.pressure===0)).toBe(true)
})
test('no-input play cannot keep two full-strength wings for the whole shift',()=>{
  const g=newGame()
  run(g,3700)
  expect(summary(g).success).toBe(false)
},20000)
test('crowd groups gather at varied intervals and replay from the same places',()=>{
  const g=newGame(),again=newGame()
  const first=g.people.filter(p=>p.team<0&&p.state==='north'&&p.entered<0)
  expect(first).toHaveLength(168)
  expect(new Set(first.map(p=>row(p.cell))).size).toBeGreaterThan(8)
  const waiting=g.people.filter(p=>p.state==='wait')
  expect(new Set(waiting.map(p=>col(p.cell))).size).toBeGreaterThan(52)
  expect(again.people.map(a=>a.cell)).toEqual(g.people.map(a=>a.cell))
  expect(new Set(g.people.map(a=>a.cell)).size).toBe(g.people.length)
})
test('the support bus can turn west without the stationary choir blocking its travel lane',()=>{
  const g=newGame()
  expect(order(g,{kind:'bus',slot:0})).toBe('')
  run(g,210)
  expect(g.bus.stopped).toBe(true)
  expect([g.bus.x,g.bus.y]).toEqual([41,32])
  expect(g.busObstacle).toHaveLength(40)
  for(const p of g.people)expect(g.blocked[p.cell]).toBe(0)
})
test('canceling a blocked bus restores the single available bus before another call',()=>{
  const g=newGame()
  // A real guard on the bus approach blocks its first turn.
  order(g,{kind:'place',squad:2,line:{x:92,y:15,width:18,angle:0}})
  run(g,180)
  expect(order(g,{kind:'bus',slot:1})).toBe('')
  run(g,25)
  expect(g.bus.waiting).toBe(true)
  expect(g.bus.used).toBe(false)
  expect(order(g,{kind:'cancelBus'})).toBe('')
  expect(g.bus.waiting).toBe(false)
  expect(g.bus.slot).toBe(-1)
  expect(order(g,{kind:'bus',slot:0})).toBe('')
  expect(g.bus.waiting).toBe(false)
})
test('the parked sound truck blocks both walkers and new formations',()=>{
  const g=newGame(),s=g.squads[3]
  const invalid={x:14,y:23,width:12,angle:0}
  expect(validLine(g,invalid)).toBe(false)
  expect(order(g,{kind:'place',squad:3,line:invalid})).toBeTruthy()
  expect(s.line.x).toBe(32)
  expect(order(g,{kind:'place',squad:3,line:{...invalid,y:28}})).toBe('')
  const truck:number[]=[]
  for(let y=21;y<23;y++)for(let x=10;x<16;x++)truck.push(at(x,y))
  expect(truck.every(k=>g.blocked[k]===1)).toBe(true)
  for(let i=0;i<230;i++){
    step(g)
    expect(truck.every(k=>g.occ[k]===-1)).toBe(true)
  }
})
test('yielding a column never restarts a stride or stacks two guards inside a tick',()=>{
  const g=newGame()
  order(g,{kind:'place',squad:3,line:{x:60,y:34,width:18,angle:0}})
  const guards=g.people.slice(0,216)
  for(let t=1;t<=450;t++){
    const before=guards.map(p=>position(p,t))
    step(g)
    const after=guards.map(p=>position(p,t))
    const jumps=after.flatMap((v,i)=>Math.hypot(v.x-before[i].x,v.y-before[i].y)>1e-6?[i]:[])
    expect(jumps,'tick '+t).toEqual([])
    expect(new Set(after.map(p=>p.x+','+p.y)).size,'tick '+t).toBe(216)
  }
})
test('a forward step waits for an oncoming walker to finish their stride',()=>{
  const g=newGame()
  const guard=g.squads[0].members[0],walker=g.people[216]
  g.occ[walker.cell]=-1
  walker.from=at(14,37);walker.cell=at(14,36);walker.due=5
  g.occ[walker.cell]=walker.id
  expect(press(g,guard,4)).toBe(false)
  expect(walker.cell).toBe(at(14,36))
  g.tick=5
  expect(press(g,guard,4)).toBe(true)
})

test('the final log retains the first incident and its clock after later changes',()=>{
  const g=newGame()
  expect(firstReport(g)).toBe('')
  expect(order(g,{kind:'support',squad:3,area:1})).toBe('')
  run(g,3700)
  const first=g.events.find(e=>e.code==='secure'||e.code==='loss')!
  expect(first.code).toBe('secure')
  expect(firstReport(g)).toBe(clock(first.tick)+' · 중앙 횡단보도 수복')
})
