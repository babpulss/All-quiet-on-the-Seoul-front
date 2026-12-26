import type { PointerEvent } from 'react'
import { boxTeams } from './selection'
import type { Battle } from './battle'
import { gaps, position, type Point } from './world'
import { screenPoint, worldPoint, groundAt, camera, crossingAt, aim, markers, siteAt } from './projection'

function hit({ session, focus }: Battle, pt: Point) {
  const g = session.game,
    t = g.tick + session.elapsed / 100
  const badge = markers(g, t, focus.band).findIndex(
    mark => Math.abs(pt.x - mark.x) < 29 && Math.abs(pt.y - mark.y) < 26
  )
  if (badge >= 0) return badge
  let selected = -1,
    best = 1
  const project = camera(g)
  for (const s of g.squads)
    for (const person of s.members) {
      const q = position(person, t)
      const pos = project(q.x, q.y)
      const d = ((pt.x - pos.x) / pos.scale / 14) ** 2 + (((pt.y - pos.y) / pos.scale + 15) / 23) ** 2
      if (d > best) continue
      best = d
      selected = s.id
    }
  return selected
}
function rescueHit(battle:Battle,pos:Point){
  const g=battle.session.game
  if(!g.training)return false
  return g.training.people.some(a=>{
    if(a.state==='gone')return false
    const q=position(a,g.tick+battle.session.elapsed/100)
    const foot=camera(g)(q.x,q.y)
    return Math.abs(foot.x-pos.x)<17*foot.scale && pos.y>foot.y-43*foot.scale && pos.y<foot.y+10*foot.scale
  })
}
function slot(point: Point) {
  return gaps.findIndex(x => Math.abs(point.x - x) <= 5 && point.y > 20 && point.y <= 40)
}
export function pointer(battle: Battle, e: PointerEvent<HTMLCanvasElement>) {
  const field = e.currentTarget,
    { session, focus } = battle
  const pos = screenPoint(field.getBoundingClientRect(), e.clientX, e.clientY)
  const training = !!session.game.training
  const unproject = training ? groundAt : worldPoint
  const p = unproject(pos)
  const site = training ? crossingAt(pos) : siteAt(pos)
  if (e.type === 'pointerdown') {
    if (battle.drag || !e.isPrimary || e.button === 1 || e.button > 2) return
    e.preventDefault()
    if (focus.busMode) {
      const gap = slot(p)
      if (gap < 0) battle.toastFor('점선 안이나 정차 위치를 누르세요')
      else battle.send({ kind: 'bus', slot: gap })
      return
    }
    if (!training && site >= 0 && (e.button !== 0 || e.pointerType !== 'mouse')) {
      battle.deploy(site)
      return
    }
    const box = e.button === 0 && e.pointerType === 'mouse'
    if (!box && e.button === 0) {
      const team = hit(battle, pos)
      if (team >= 0) return battle.pick(team)
      if (site >= 0) return battle.deploy(site)
    }
    field.setPointerCapture(e.pointerId)
    battle.drag = { start: pos, id: e.pointerId, field, box, shift: e.shiftKey }
  }
  if (!battle.drag) {
    if (focus.busMode) {
      const gap = slot(p)
      if (gap !== focus.hoverGap) {
        focus.hoverGap = gap
        battle.dirty = true
      }
    } else if (e.type === 'pointermove' && e.pointerType === 'mouse') {
      const cursor = site >= 0 || rescueHit(battle,pos) || hit(battle, pos) >= 0 ? 'pointer' : 'crosshair'
      if (training && focus.hoverArea !== site) {
        focus.hoverArea = site
        battle.dirty = true
      }
      if (field.style.cursor !== cursor) field.style.cursor = cursor
    }
    return
  }
  if (e.pointerId !== battle.drag.id) return
  const { start, shift } = battle.drag
  const moved = Math.hypot(start.x - pos.x, start.y - pos.y) > 7
  if (battle.drag.box) {
    focus.box = moved ? { start, end: pos } : undefined
    battle.dirty = true
    if (e.type !== 'pointerup') return
    const team = moved ? -1 : hit(battle, pos)
    if (!moved && team < 0 && site >= 0 && (training ? crossingAt(start) : siteAt(start)) === site) {
      battle.cancelPointer()
      battle.deploy(site)
      return
    }
    const ids = moved ? boxTeams(session.game, start, pos, session.elapsed / 100) : [team]
    battle.select(
      ids.filter(i => i >= 0),
      shift
    )
    return
  }
  if(training&&!moved&&e.type==='pointerup'&&rescueHit(battle,pos)){
    battle.cancelPointer()
    return battle.protect()
  }
  if (training && !moved && site >= 0 && e.type === 'pointerup') {
    battle.cancelPointer()
    return battle.deploy(site)
  }
  focus.preview = aim(unproject(start), p, session.game.squads[focus.selected].line.angle)
  battle.dirty = true
  if (e.type === 'pointerup') {
    const line = focus.preview
    battle.cancelPointer()
    battle.place(line)
  }
}
