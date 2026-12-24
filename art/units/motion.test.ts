import {test, expect} from 'bun:test'
import {units, directions, frames, clips, lookup, sample} from './catalog'
import {pose, gait} from './motion'

test('the guide has 12 selectable roles, with one distinct name per role', () => {
  expect(units).toHaveLength(12)
  expect(new Set(units.map(r=>r.id)).size).toBe(12)
  expect(units.filter(r=>r.vehicle)).toHaveLength(3)
  expect(directions.join(' ')).toBe('N NE E SE S SW W NW')
  for (const r of units) for (const clip of clips) expect(r.ms[clip]).toBeGreaterThan(0)
})
test('last frame is visible and wraps once, including time before loop zero',()=>{
  expect(sample(2999,3000)).toBe(11)
  expect(sample(3000,3000)).toBe(0)
  expect(sample(-1,3000)).toBe(frames-1)
  expect(sample(500,1000)).toBe(6)
})
test('deployment and command end on the agreed time, before returning to idle',()=>{
  expect(lookup('mobile').ms.act).toBe(1000)
  expect(lookup('chief').ms.act).toBe(3000)
  expect(lookup('shield').ms.move/lookup('mobile').ms.move).toBeCloseTo(1.2,3)
  expect(pose('mobile','act',0).shield).toBe(0)
  expect(pose('mobile','act',1).shield).toBe(1)
  expect(pose('chief','act',.5).signal).toBeGreaterThan(.98)
  expect(pose('chief','act',1).signal).toBeLessThan(.1)
})
test('returner gathers cups, looks over shoulder, then finishes a half-turn',()=>{
  const a=pose('yellow','act',.35),b=pose('yellow','act',1)
  expect(a.collect).toBeGreaterThan(.85)
  expect(a.turn).toBe(0)
  expect(b.turn).toBeCloseTo(Math.PI)
  expect(b.collect).toBe(1)
})
test('stride has a fixed stance foot in world space and forward swing off ground',()=>{
  expect(gait(.1).height).toBe(0)
  expect(gait(.4).height).toBe(0)
  expect(gait(.4).travel-gait(.1).travel).toBeCloseTo(-.3*120)
  expect(gait(.75).height).toBeGreaterThan(9)
  expect(gait(1)).toEqual(gait(0))
  for(let i=0;i<100;i++) expect(Math.min(gait(i/100).height,gait(i/100+.5).height)).toBe(0)
})

test('the brace has a planted split stance, shock absorption, and an extended shove',()=>{
  for(const id of ['shield','mobile','lead','candle']){
    const rest=pose(id,'brace',0),load=pose(id,'brace',4/11)
    const shock=pose(id,'brace',7/11),push=pose(id,'brace',1)
    expect(rest.stance).toBe(0)
    expect(load.stance).toBeGreaterThan(.9)
    expect(shock.drop).toBeGreaterThan(load.drop)
    expect(shock.lean).toBeLessThan(load.lean)
    expect(push.lean).toBeGreaterThan(shock.lean+.21)
    expect(push.reach).toBeGreaterThan(shock.reach+9)
    expect(push.stance).toBeGreaterThan(.8)
  }
})
