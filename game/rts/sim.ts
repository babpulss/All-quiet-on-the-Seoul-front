import { clamp, sector } from '../world'
import { brush } from '../ground'
import { body, stride, type Walker, type Officer } from './body'
import { distance, move, exit } from './nav'
import { line, wrap, type Plan, type Spot } from './orders'
import { inspect, type Front } from './front'
import { crowdAtStart, engage, contacts } from './flow'
import { driveCharge, drivePush } from './push'
import { updateWater, type Water } from './water'
import { detect, intercept, offRoad, standDown, type Rear } from './rear'
import { cancelDetail, checkDetail, guideDetail, shove } from './custody'
export const hz = 20,
  limit = 24
export type Squad = { id: number; members: Officer[] }
export type Game = {
  passed: number
  seed: number
  tick: number
  paused: boolean
  end: null | 'breach' | 'retaken'
  officers: Officer[]
  squads: Squad[]
  crowd: Walker[]
  front: Front
  water: Water
  rear: Rear
}

export function create(seed = 1, populated = true): Game {
  const rand = brush(seed)
  const mirrored = seed !== 1 && rand() < 0.5
  const bend = seed === 1 ? 60 : 56 + rand() * 8
  const officers: Officer[] = []
  const squads = Array.from({ length: 3 }, (_, id) => {
    const reserve = id === 2
    const ids = Array.from({ length: 12 }, (_, i) => id * 12 + i)
    const current = line(
      ids,
      { x: reserve ? 60 : id === 0 ? 52.08 : 67.92, y: reserve ? 18.66 : populated ? 33 : 27 },
      reserve ? 6 : 12
    )
    const members = current.spots.map((s) => {
      const side = mirrored ? 60 - s.x : s.x - 60
      const inset = populated && !reserve ? Math.max(0, side * 0.14) : 0
      const pos =
        populated && !reserve
          ? {
              x: s.x + (mirrored ? inset : -inset),
              y: 24 + Math.min(7.6, Math.abs(s.x - bend) * 0.52) - inset * 0.6
            }
          : s
      const m: Officer = {
        ...body(s.id, id, 'shield', pos),
        target: s,
        path: [],
        current,
        queue: [],
        moving: false,
        angle: 0,
        pushReadyAt: 0,
        chargeReadyAt: 0,
        stamina: 100,
        support: 0,
        load: 0
      }
      officers.push(m)
      return m
    })
    return { id, members }
  })
  const g: Game = {
    passed: 0,
    seed,
    tick: 0,
    paused: false,
    end: null,
    officers,
    squads,
    crowd: [],
    water: { left: 2, readyAt: 0 },
    rear: { intruders: [], handedOver: 0 },
    front: { edges: [], closed: false, danger: 36, breach: false, spans: 0 }
  }
  if (populated) crowdAtStart(g, rand)
  g.front = inspect(g)
  return g
}

function start(m: Officer, p: Plan, s: Spot) {
  standDown(m)
  m.charge = undefined
  m.push = undefined
  m.current = p
  m.target = { x: s.x, y: s.y }
  m.path = s.arc?.slice() ?? []
  m.moving = true
}
export function order(g: Game, p: Plan, append = false) {
  if (g.end || !p.valid || !p.spots.length) return false
  if (p.spots.some(s => g.officers[s.id].duty)) return false
  for (const s of p.spots) {
    const m = g.officers[s.id]
    if (append && (m.charge || m.push || m.moving || m.queue.length)) {
      m.queue.push(p)
      continue
    }
    m.queue = []
    start(m, p, s)
  }
  return true
}
export function halt(g: Game, ids: number[]) {
  if (g.end) return
  if (g.rear.detail?.pair.some(m => ids.includes(m.id))) cancelDetail(g)
  for (const id of ids) {
    const m = g.officers[id]
    if (m.duty) continue
    standDown(m)
    m.charge = undefined
    m.push = undefined
    m.moving = false
    m.queue = []
    m.path = []
    m.target = { x: m.x, y: m.y }
    m.current = { spots: [{ ...m.target, id }], angle: m.angle, cols: 1, valid: true }
  }
}
function drive(m: Officer) {
  if (m.charge) return driveCharge(m)
  const angle = m.block || m.duty ? 0 : m.current.angle
  m.angle = wrap(m.angle + clamp(wrap(angle - m.angle), -0.145, 0.145))
  while (m.path.length && distance(m, m.path[0]) < 0.26) m.path.shift()
  const to = m.duty ?? m.block?.at ?? m.path[0] ?? m.target
  const speed = 5.7 * (0.55 + 0.0045 * m.stamina)
  const f = Math.min(12, speed / Math.max(0.01, distance(m, to)))
  m.vx = (to.x - m.x) * f
  m.vy = (to.y - m.y) * f
}
function arrival(m: Officer) {
  if (m.duty || m.charge || m.push || (!m.moving && !m.queue.length)) return
  if (m.moving) {
    if (m.path.length || distance(m, m.target) > 0.42) return
    if (Math.abs(wrap(m.current.angle - m.angle)) > 0.12) return
  }
  const next = m.queue.shift()
  if (next)
    start(
      m,
      next,
      next.spots.find((s) => s.id === m.id)!
    )
  else m.moving = false
}
export function tick(g: Game) {
  if (g.paused || g.end) return
  g.tick++
  intercept(g)
  guideDetail(g)
  for (const m of g.officers) drive(m)
  engage(g)
  updateWater(g)
  drivePush(g)
  shove(g)
  const all = [...g.officers, ...g.crowd]
  for (const m of all) {
    m.oldX = m.x
    m.oldY = m.y
    move(m, m.vx / hz, m.vy / hz)
  }
  contacts(all)
  for (const m of all) stride(m)
  for (const m of g.officers) {
    if (m.pace < 0.55 || (!m.duty && (m.contact || m.push))) m.dir = sector(-Math.sin(m.angle), Math.cos(m.angle))
    if (m.charge) m.target = { x: m.x, y: m.y }
    // Keep ground actually gained, without moving an outstanding waypoint or the shared formation.
    if (m.push?.speed && !m.guarding && !m.queue.length && m.y > m.target.y) m.target = { x: m.target.x, y: m.y }
    arrival(m)
  }
  checkDetail(g)
  g.front = inspect(g)
  g.passed += g.crowd.filter((m) => m.y <= exit).length
  if (g.front.breach || g.passed >= limit) g.end = 'breach'
  else if (g.front.closed) g.end = 'retaken'
  g.crowd = g.crowd.filter((m) => m.y > exit && !offRoad(g, m))
  detect(g)
}
