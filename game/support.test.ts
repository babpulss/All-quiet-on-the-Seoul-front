import {test,expect} from 'bun:test'
import {createSession,issue,play,update,pause,clearPlan} from './controller'
import {newGame,position,at,row} from './world'
import {order,step} from './sim'

const send=(area:number,squad=3)=>({kind:'support' as const,squad,area})

test('a halt stores only the final requested sector and never moves a guard',()=>{
  const c=createSession(false)
  for(const a of [0,2,1])expect(issue(c,send(a))).toBe('')
  expect(c.pending[3]?.move).toEqual(send(1))
  update(c,1200)
  expect(c.game.tick).toBe(0)
  clearPlan(c,3)
  expect(c.pending[3]?.move).toBeUndefined()
  issue(c,send(1))
  play(c)
  expect(c.game.squads[3].site).toBe(1)
  update(c,1000)
  pause(c)
  issue(c,send(2))
  expect(c.game.squads[3].site).toBe(1)
  play(c)
  expect(c.game.squads[3].site).toBe(2)
})
test('multiple support orders form separate ranks. Duplicate dispatch preserves travel',()=>{
  const g=newGame(),s=g.squads[3]
  expect(order(g,send(0))).toBe('')
  expect(s.site).toBe(0)
  expect(s.line.x).toBe(23)
  expect(s.line.y).toBeLessThan(g.squads[0].line.y)
  expect(s.post.some(k=>g.squads[0].target.has(k))).toBe(false)
  for(let i=0;i<10;i++)step(g)
  const before=s.started
  expect(order(g,send(0))).toBe('')
  expect(s.started).toBe(before)
  expect(order(g,send(0,1))).toBe('')
  expect(new Set([0,1,3].flatMap(i=>g.squads[i].post)).size).toBe(162)
  expect(order(g,send(-1))).not.toBe('')
  expect(order(g,send(3))).not.toBe('')
  expect(order(g,send(.5))).not.toBe('')
})
test('a new destination cannot interrupt a stride. A relief unit takes the vacated front',()=>{
  const g=newGame(),s=g.squads[3]
  expect(order(g,send(0))).toBe('')
  step(g)
  const p=s.members.find(p=>p.due>2)!
  expect(p).toBeDefined()
  const a={...p}
  order(g,send(2))
  step(g)
  expect(position(p,2)).toEqual(position(a,2))
  expect(s.site).toBe(2)
  order(g,{kind:'rest',squad:2})
  expect(s.line.y).toBe(35)
  expect(g.squads[2].site).toBe(-1)
  expect(s.target.has(at(97,35))).toBe(true)
  expect(s.post.every(k=>row(k)>=33)).toBe(true)
})
test('retired timing inputs cannot replenish or shove a platoon',()=>{
  const g=newGame(),before=g.squads[1].org
  for(const kind of ['rally','advance'])expect(order(g,{kind,squad:1} as never)).not.toBe('')
  expect(g.squads[1].org).toBe(before)
})

test('dispatched relief uses the shoulders between the booth and a pushed back line',()=>{
  const g=newGame()
  order(g,send(0));order(g,send(2,1))
  for(let i=0;i<1150;i++){
    if(i===900)order(g,{kind:'rest',squad:0})
    if(i===1100)order(g,{kind:'rest',squad:2})
    step(g)
  }
  expect(order(g,send(0,0))).toBe('')
  expect(g.squads[0].post.every(k=>!g.blocked[k])).toBe(true)
})
