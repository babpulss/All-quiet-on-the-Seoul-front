import {test,expect} from 'bun:test'
import {at,newGame,position,row,W,type Agent,type Game} from './world'
import {press,squadStep} from './routing'
import {clash} from './clash'

function stack(){
  const g=newGame(),p=g.squads[0].members[0],crowd=g.people.slice(216,220)
  for(const k of [p.cell+W,p.cell+2*W,p.cell+3*W,p.cell+4*W,p.cell+5*W]){
    const occupant=g.people[g.occ[k]]
    if(occupant)moveTest(g,occupant,at(45,row(k)))
  }
  for(const [i,a] of crowd.entries())moveTest(g,a,p.cell+(i+1)*W)
  return {g,p,crowd}
}
function moveTest(g:Game,a:Agent,k:number){
  expect(g.occ[k]).toBe(-1)
  g.occ[a.cell]=-1
  a.cell=a.from=k
  a.due=a.holdUntil=0
  g.occ[k]=a.id
}
test('a single step can move four adjacent ranks without skipping a footfall',()=>{
  const {g,p,crowd}=stack(),all=[p,...crowd]
  const before=all.map(a=>a.cell)
  expect(press(g,p,4)).toBe(true)
  expect(all.map(a=>a.cell)).toEqual(before.map(k=>k+W))
  expect(all.map(a=>g.occ[a.cell])).toEqual(all.map(a=>a.id))
  expect(press(g,p,4)).toBe(false)
  const halfway=all.map(a=>position(a,p.due/2))
  expect(halfway.every((v,i)=>Math.abs(v.y-row(before[i])-1)<.001)).toBe(true)
})
for(const stop of ['wall','return','choir','injury','stride','guard'] as const){
  test('a '+stop+' near the back blocks the whole push without partial shuffling',()=>{
    const {g,p,crowd}=stack()
    const last=crowd[3]
    if(stop==='wall')g.blocked[last.cell+W]=1
    if(stop==='return'||stop==='choir')last.state=stop
    if(stop==='injury')last.injured=true
    if(stop==='stride')last.due=2
    if(stop==='guard')last.team=1
    const before=g.people.map(a=>a.cell)
    expect(press(g,p,4)).toBe(false)
    expect(g.people.map(a=>a.cell)).toEqual(before)
    expect(g.people.every(a=>g.occ[a.cell]===a.id)).toBe(true)
  })
}

import {order,step} from './sim'
function initial(relief:number){
  const g=newGame()
  let longest=0,most=0
  const start=g.squads[1].members.map(a=>row(a.cell))
  let firstSupport=-1,allSupport=-1,firstReaction=-1
  for(let i=0;i<260&&!g.end;i++){
    if(g.tick===relief)order(g,{kind:'support',squad:3,area:1})
    step(g)
    if(g.squads[3].members.some(p=>row(p.cell)>=22&&Math.abs(p.cell%120-60)<10)&&firstSupport===-1)firstSupport=g.tick
    if(g.squads[3].arrived===54&&g.tick>relief&&allSupport===-1)allSupport=g.tick
    if(g.events.some(e=>e.code==='brace'&&e.area===1)&&firstReaction<0)firstReaction=g.tick
    const back=g.people.filter(a=>a.state==='north'&&a.due>g.tick&&a.cell-a.from===W)
    most=Math.max(most,back.length)
    longest=Math.max(longest,...g.squads[1].members.map((p,j)=>row(p.cell)-start[j]))
  }
  return {g,longest,most,firstSupport,allSupport,firstReaction}
}
test('relief arrives on foot and turns the opening crosswalk exchange, visibly clearing several ranks',()=>{
  const {g,longest,most,firstSupport,allSupport,firstReaction}=initial(0)
  expect(firstSupport).toBeGreaterThan(8)
  expect(firstReaction).toBeGreaterThanOrEqual(firstSupport)
  expect(allSupport<0||firstReaction<allSupport).toBe(true)
  expect(g.events.some(e=>e.code==='counter'&&e.area===1)).toBe(true)
  expect(longest).toBeGreaterThanOrEqual(6)
  expect(most).toBeGreaterThanOrEqual(20)
  expect(g.zones[1].held).toBe(true)
})
test('without arriving relief the middle gives ground. A late order has no remote effect',()=>{
  const idle=initial(-1),late=initial(254)
  expect(idle.g.squads[1].members.some(p=>row(p.cell)<27)).toBe(true)
  expect(idle.g.zones[1].held).toBe(false)
  expect(late.g.zones[1]).toEqual(idle.g.zones[1])
  expect(late.firstReaction).toBe(-1)
})

test('the original line can get back to rest through the shoulders of its relief',()=>{
  const {g}=initial(0)
  const s=g.squads[1]
  for(let i=0;i<130;i++)step(g)
  order(g,{kind:'rest',squad:1})
  for(let i=0;i<235;i++)step(g)
  expect(s.members.filter(p=>row(p.cell)<=20).length).toBeGreaterThanOrEqual(48)
  expect(s.org).toBeGreaterThan(75)
  expect(g.zones[1].held).toBe(true)
})
test('arrival of a bus on clear pavement cannot be blocked by a stationary phantom lane',()=>{
  const g=newGame()
  order(g,{kind:'bus',slot:0})
  for(let i=0;i<240;i++)step(g)
  expect(g.bus.stopped).toBe(true)
})

test('reinforcements arriving together can reach an entirely lost crossing',()=>{
  const g=newGame()
  order(g,{kind:'support',squad:3,area:0})
  order(g,{kind:'support',squad:1,area:2})
  for(let i=0;i<560;i++)step(g)
  expect(g.zones[1].held).toBe(false)
  for(const squad of [0,3])order(g,{kind:'support',squad,area:1})
  for(let i=0;i<350;i++)step(g)
  expect(g.zones[1].held).toBe(true)
  expect(g.fronts[1].counters).toBeGreaterThan(0)
})

test('the bent opening front follows the actual leading rank, with the shoulders further forward',()=>{
  const g=newGame(),front=g.squads[1].members.slice(0,18)
  expect(row(front[0].cell)-row(front[8].cell)).toBeGreaterThanOrEqual(2)
  for(const a of front.slice(3,15))expect(g.people[g.occ[a.cell+W]]?.state).toBe('north')
})

test('the second rank gathers in actual street space and closes in behind the west warning',()=>{
  const g=newGame()
  while(g.tick<100)step(g)
  const rear=()=>g.people.filter(p=>p.state==='north'&&p.goal===0&&row(p.cell)>=42)
  const before=rear().length
  expect(before).toBeGreaterThanOrEqual(14)
  while(g.tick<160)step(g)
  expect(g.people.filter(p=>p.state==='north'&&p.due>g.tick).length).toBeGreaterThan(10)
  while(g.tick<245)step(g)
  expect(rear().length).toBeLessThan(before-6)
})

test('a distant third team stays in motion while the arriving support heaves',()=>{
  const g=newGame()
  order(g,{kind:'support',squad:3,area:1})
  while(g.tick<104)step(g)
  expect(order(g,{kind:'support',squad:2,area:1})).toBe('')
  const far=g.squads[2]
  while(!g.fronts[1].counters&&g.tick<150)step(g)
  expect(g.fronts[1].counters).toBe(1)
  expect(far.advance).toBe(0)
  const before=far.members.map(p=>p.cell)
  for(let i=0;i<10;i++)step(g)
  expect(far.members.filter((p,i)=>p.cell!==before[i]).length).toBeGreaterThan(30)
})
test('a new approach cannot erase a wave still pressing a lost shoulder',()=>{
  const g=newGame()
  g.tick=784
  const a=g.fronts[0]
  a.crest=770;a.until=860;a.force=1.26
  step(g)
  expect(a.crest).toBe(770)
  expect(a.until).toBe(860)
  while(g.tick<865&&!g.end)step(g)
  expect(a.crest).toBe(920)
})

test('the rear line also bears weight only after its shields actually back the front',()=>{
  const g=newGame()
  const rear=g.squads[3]
  order(g,{kind:'support',squad:3,area:2})
  for(let i=0;i<43;i++)step(g)
  expect(rear.org).toBe(100)
  while(g.tick<360)step(g)
  expect(rear.contact).toBe(0)
  expect(rear.org).toBeLessThan(100)
})

test('a gap or an unfinished stride breaks the physical chain behind a shield',()=>{
  const {g,p}=stack()
  g.tick=4
  clash(g)
  const rear=g.squads[3],last=rear.members[0],f=g.fronts[0],base=f.defense
  moveTest(g,last,p.cell-4*W)
  clash(g)
  expect(rear.backing).toBe(0)
  expect(f.defense).toBeCloseTo(base)
  const previous=last.cell
  moveTest(g,last,p.cell-3*W)
  last.from=previous;last.moved=g.tick;last.due=g.tick+3
  clash(g)
  expect(rear.backing).toBe(0)
  expect(f.defense).toBeCloseTo(base)
  g.tick+=3
  clash(g)
  expect(rear.backing).toBe(1)
  expect(f.defense).toBeGreaterThan(base)
})
test('the first five travelling reinforcements cannot brace from across the gap',()=>{
  const g=newGame()
  order(g,{kind:'support',squad:3,area:1})
  while(g.tick<35)step(g)
  expect(g.squads[3].backing).toBe(0)
  expect(g.squads[3].org).toBe(100)
})
test('orders to another site do not move the pressure on the outgoing line',()=>{
  const {g,crowd}=stack(),s=g.squads[0]
  g.tick=100
  for(const p of [...s.members,...crowd])p.holdUntil=120
  const a=g.fronts[0]
  a.crest=100;a.until=190;a.force=1.21
  order(g,{kind:'support',squad:0,area:2})
  step(g)
  expect(s.site).toBe(2)
  expect(s.arrived).toBe(0)
  expect(s.contact).toBeGreaterThan(0)
  expect(s.contactSite).toBe(0)
  expect(100-s.org).toBeCloseTo(.14*(.4+.6*Math.min(1,s.contact/12)))
})

test('a returning guard can help close a vacancy surrounded by his own rank',()=>{
  const g=newGame(),s=g.squads[0],slot=at(23,34)
  const guard=g.people[g.occ[slot]]
  moveTest(g,guard,at(23,28))
  for(g.tick=1;g.tick<=60;g.tick++){
    squadStep(g,s)
    expect(new Set(s.members.map(p=>p.cell)).size).toBe(54)
  }
  expect(s.arrived).toBe(54)
  expect(s.members.every(p=>s.target.has(p.cell))).toBe(true)
})
