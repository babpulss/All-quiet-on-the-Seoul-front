import {test,expect} from 'bun:test'
import {newGame,turnTick,endTick,type Game} from './world'
import {order,step} from './sim'
import {summary} from './outcome'
function deploy(g:Game,squad:number,x:number,y:number,width=18){
  expect(order(g,{kind:'place',squad,line:{x,y,width,angle:0}})).toBe('')
}
const finalMinute=endTick-600
const reliefAt=endTick-1000
function playthrough(strategy:string){
  const g=newGame()
  if(strategy!=='wings')deploy(g,3,60,34)
  if(strategy==='seal'||strategy==='gap'||strategy==='offset'){
    order(g,{kind:'bus',slot:1})
    deploy(g,1,41,strategy==='offset'?28:29,12)
  }
  while(!g.end){
    if(strategy==='gap'&&g.tick===2199)deploy(g,1,42,15)
    if(strategy==='late'&&g.tick===finalMinute||strategy==='relief'&&g.tick===reliefAt){
      // Check the situation a player actually sees before giving the same orders.
      expect(g.zones[1].held).toBe(strategy==='relief')
      expect(g.squads[3].rest).toBe(strategy==='late')
      deploy(g,1,60,34);deploy(g,3,97,35)
    }
    if(g.tick%100===0&&strategy!=='late'&&strategy!=='relief'){
      for(const s of g.squads)if(s.org<36&&!s.rest)order(g,{kind:'rally',squad:s.id})
    }
    step(g)
    if(g.tick%50===0){
      const present=g.people.filter(a=>a.state!=='gone')
      expect(present.filter(a=>g.occ[a.cell]!==a.id||g.blocked[a.cell])).toHaveLength(0)
      expect(present.length+g.homes).toBe(576)
    }
  }
  return g
}
test.concurrent('the wings can be held while accepting loss of the middle',()=>{
  const g=playthrough('wings')
  expect(g.zones.map(z=>z.held)).toEqual([true,false,true])
  expect(summary(g).radio).toBe('clear')
  expect(summary(g).shot.tick).toBeLessThan(3700)
  expect(g.tick).toBe(3700)
},30000)
test.concurrent('a second route to winning uses late recovery of the middle',()=>{
  const g=playthrough('late')
  expect(summary(g).success).toBe(true)
  expect(g.zones[1].held).toBe(true)
  expect(g.events.some(e=>e.code==='loss'&&e.area===1&&e.tick>turnTick&&e.tick<finalMinute)).toBe(true)
  expect(g.events.some(e=>e.code==='secure'&&e.area===1&&e.tick>finalMinute)).toBe(true)
  expect(g.homes).toBe(12)
  expect(g.damage).toBeNull()
},30000)
test.concurrent('rotating before the mobile unit retires can avoid losing the middle entirely',()=>{
  const g=playthrough('relief')
  expect(summary(g).success).toBe(true)
  expect(g.events.some(e=>e.code==='loss'&&e.area===1)).toBe(false)
},30000)
test('releasing one squad changes who goes home. Damage uses the actual first damage picture',()=>{
  const closed=playthrough('seal'),open=playthrough('gap')
  expect(closed.turned&&open.turned).toBe(true)
  expect(closed.homes).toBeLessThan(open.homes)
  expect(closed.homes).toBe(0)
  expect(open.homes).toBe(12)
  expect(closed.injuries).toBeGreaterThan(0)
  expect(summary(closed).shot.tick).toBe(closed.events.find(e=>e.code==='injury'||e.code==='facility')!.tick)
},30000)
test('one row of clearance at the west opening already lets people get through',()=>{
  const g=playthrough('offset')
  expect(g.homes).toBe(12)
  expect(g.events.some(e=>e.code==='firstHome')).toBe(true)
},30000)
