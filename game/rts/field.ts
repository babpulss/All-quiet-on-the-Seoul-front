import { Sprites } from '../../art/units/sprites'
import { floor, nightStreet } from '../city'
import { fill, label, line, surface, type Paint } from '../ground'
import { StreetLight } from '../night'
import { project } from '../projection'
import { Street } from '../street'
import { clamp, sector, type Point } from '../world'
import { distance, east, west, rear } from './nav'
import { facing, type Plan } from './orders'
import { Session } from './session'
import { roster } from './radio'
import { plantTicks, stepTicks } from './push'
import { sprayJet, sprayMark, truck } from './water-view'

const mint = '#68f5cf',
  lilac = '#cabaff',
  orange = '#ff994c',
  blue = '#88caff',
  cream = '#f8efd4',
  ink = '#09141f',
  red = '#ff695b'

function ring(c: Paint, p: Point, r: number, color: string, w = 2) {
  c.beginPath()
  c.ellipse(p.x, p.y, r, r * 0.51, -0.2, 0, Math.PI * 2)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
function arrow(c: Paint, a: Point, b: Point, color: string) {
  const angle = Math.atan2(b.y - a.y, b.x - a.x)
  c.save()
  c.translate(b.x, b.y)
  c.rotate(angle)
  for (const [width, paint] of [
    [5, ink],
    [2.3, color]
  ] as const) {
    line(c, -distance(a, b), 0, 0, 0, paint, width)
    for (const k of [-1, 1]) line(c, -7, k * 5, 0, 0, paint, width)
  }
  c.restore()
}
function tag(c: Paint, p: Point, text: string, color = cream) {
  const w = text.length * 11 + 18
  fill(c, p.x - w / 2, p.y - 11, w, 22, '#07111bf2')
  fill(c, p.x - w / 2, p.y - 11, 2, 22, color)
  label(c, text, p.x, p.y + 1, 12, color)
}

export class Field {
  private lights = new StreetLight()
  private street = new Street()
  private tile = nightStreet(true)
  private c: Paint
  private ratio = 1
  constructor(
    private canvas: HTMLCanvasElement,
    private ui: Session,
    private sprites: Sprites
  ) {
    this.c = canvas.getContext('2d', { alpha: false })!
    this.resize()
  }
  resize() {
    const w = Math.max(1, this.canvas.clientWidth),
      h = Math.max(1, this.canvas.clientHeight)
    this.ratio = clamp(window.devicePixelRatio || 1, 1, 2)
    this.canvas.width = Math.round(w * this.ratio)
    this.canvas.height = Math.round(h * this.ratio)
    this.ui.camera.resize(w, h)
  }
  portrait(id: number) {
    const tile = surface(106, 134)
    const c = tile.getContext('2d')!
    c.imageSmoothingEnabled = false
    this.sprites.draw(c, 'shield', 'brace', id % 2 ? 4 : 3, 0, 51, 164, 3.1, {
      shadow: false,
      frame: [4, 8, 2][id]
    })
    return tile.toDataURL()
  }
  private ground(t: number) {
    const c = this.c,
      g = this.ui.game
    c.drawImage(this.tile, 0, 0)
    c.save()
    c.globalCompositeOperation = 'screen'
    for (const [i, x] of [42, 78].entries()) {
      const p = project(x, 37, 4)
      this.lights.beacon(c, p.x, p.y, t, i ? 'red' : 'blue', i * 2.5)
      const q = project(x, 33)
      this.lights.point(c, q.x, q.y, 190, 155, 0.24 + 0.11 * Math.sin(t * 5 + i * 3), i ? 'red' : 'blue')
    }
    for (const x of [49, 68]) {
      const p = project(x, 41)
      this.lights.point(c, p.x, p.y, 280, 170, 0.15, 'gold')
    }
    c.restore()
    const danger = g.front.danger <= 22 || g.rear.intruders.length > 0
    const alarm = danger ? red : '#eb997d'
    for (let i = west; i < east; i += 1.25) floor(c, i, rear, 0.85, 0.15, alarm)
    floor(c, west, 30, east - west, 6, '#f4b24213')
    for (const x of [west, east - 0.26]) {
      floor(c, x, 30, 0.26, 6, '#ffdb73')
      for (const y of [30, 35.75]) floor(c, x === west ? x : x - 1.65, y, 1.9, 0.25, '#ffdb73')
    }
    for (let x = west; x < east; x += 1) floor(c, x, 33, 0.56, 0.08, '#ffeb9d96')
  }
  private people(t: number, blend: number, selected: Set<number>) {
    const c = this.c,
      g = this.ui.game
    const actors = [...g.crowd, ...g.officers].map((m) => {
      const p = project(m.oldX + (m.x - m.oldX) * blend, m.oldY + (m.y - m.oldY) * blend)
      const behind = 'give' in m && (m.inCustody || g.rear.intruders.includes(m))
      return { m, ...p, depth: p.y + (m.team >= 0 || behind ? 18 : 0) }
    })
    // Keep the shields in front of the nearest row's feet, not buried under its heads.
    actors.sort((a, b) => a.depth - b.depth)
    for (const { m, x, y, scale } of actors) {
      const police = m.team >= 0,
        on = selected.has(m.id)
      const push = 'push' in m ? m.push : undefined
      const charging = 'charge' in m && m.charge
      const age = push ? g.tick - push.hit : 0
      const recoil = 'give' in m && m.give > 0 && m.y > m.oldY
      const escort = ('duty' in m && m.duty) || ('inCustody' in m && m.inCustody)
      const brace = push || (!escort && m.contact > 0 && m.role !== 'march' && !recoil)
      const moving = m.pace > 0.48
      const size = scale * (police ? 0.92 : 0.72 + 0.01 * (m.id % 7))
      const ms = m.steps * 420 + m.id * 97
      // Frames 4–7 plant the rear foot and compress, 8–11 extend the shield.
      const frame = push
        ? Math.round(age < 0 ? 7 + (3 * age) / plantTicks : 7 + Math.min(4, age * 1.5, stepTicks - age))
        : brace ? Math.round(5 + 2 * Math.sin(t * 9 + m.id * 0.31)) : undefined
      if (police) {
        if (charging) {
          const n = facing(m.angle)
          const tail = project(m.x - n.x * 2.6, m.y - n.y * 2.6)
          line(c, tail.x, tail.y, x, y, '#ffaf4877', 4)
          line(c, tail.x, tail.y, x, y, '#ffe3a1', 1)
        }
        if (on) ring(c, { x, y }, 10 * scale, charging ? orange : mint, 1.8)
        if (push) this.lights.point(c, x, y - 10, 42, 38, age >= 0 && age < 4 ? 0.95 : 0.46, 'gold')
        else if (m.contact) this.lights.point(c, x, y - 10, 40, 40, 0.3, 'amber')
      }
      this.sprites.draw(
        c,
        m.role,
        brace ? 'brace' : moving ? 'move' : 'idle',
        recoil ? 7 : (m.dir + 7) % 8,
        ms,
        x,
        y,
        size,
        { variant: m.id % 6, frame }
      )
      if (!escort && m.role === 'candle' && m.id % 3 !== 0)
        this.street.candle(c, x + 5, y - 26 * (size - 1), t * 10, m.id)
      if (!escort && m.role === 'march' && !m.contact) {
        c.save()
        c.translate(x, y)
        c.scale(0.55, 0.55)
        this.street.flag(c, { id: m.id, rank: Math.floor(m.id / 10) }, 0, 0, t * 10)
        c.restore()
      }
    }
    for (const { m, x, y, scale } of actors) {
      if (!('stamina' in m)) continue
      const on = selected.has(m.id)
      if (m.block || m.duty) ring(c, { x, y }, 12 * scale, m.duty ? mint : lilac, 2.5)
      if (on) {
        ring(c, { x, y: y - 1 }, 9 * scale, mint + 'bf', 1.3)
        const h = y - 44 * scale
        fill(c, x - 4, h - 1, 8, 4, ink)
        fill(c, x - 3, h, 6, 2, m.charge ? orange : m.guarding && !m.duty ? lilac : mint)
      }
      if (m.push?.front) {
        const age = g.tick - m.push.hit
        const offset = age < 0 ? -0.7 : age * 0.16
        const tip = project(m.x, m.y + 1.1 + offset)
        c.save()
        c.globalAlpha = age < 0 ? 0.72 : 1 - age / stepTicks
        for (const k of [-1, 1]) {
          const tail = project(m.x + k * 0.45, m.y + 0.4 + offset)
          line(c, tail.x, tail.y, tip.x, tip.y, ink, 4)
          line(c, tail.x, tail.y, tip.x, tip.y, age < 0 ? mint : '#ffdf94', 2)
        }
        c.restore()
      }
    }
  }
  private front() {
    const c = this.c,
      cam = this.ui.camera,
      g = this.ui.game
    const rearPoint = cam.screen({ x: west - 2.4, y: rear })
    tag(c, rearPoint, '후방선', g.front.danger <= 22 || g.rear.intruders.length ? red : '#f1ab96')
    const goal = cam.screen({ x: east + 3.55, y: 33 })
    tag(c, goal, '수복선', '#ffdc81')
    for (const e of g.front.edges) {
      const a = cam.screen(e.a),
        b = cam.screen(e.b)
      const color = e.open ? orange : e.linked ? mint : cream
      if (e.open) {
        for (const p of [a, b]) {
          ring(c, p, 11, ink, 5)
          ring(c, p, 11, color, 2.5)
        }
        if (distance(a, b) > 24) {
          const x = (a.x + b.x) / 2,
            y = (a.y + b.y) / 2
          arrow(c, { x: x + 6, y: y + 13 }, { x: x - 4, y: y - 5 }, orange)
        }
        continue
      }
      const ay = a.y - 49 * a.scale,
        by = b.y - 49 * b.scale
      c.setLineDash(e.linked ? [] : [3, 4])
      line(c, a.x, ay, b.x, by, '#081526bf', 4)
      line(c, a.x, ay, b.x, by, color, e.linked ? 2 : 1.4)
      c.setLineDash([])
    }
  }
  private rear(t: number) {
    const ui = this.ui, c = this.c, cam = ui.camera
    const { intruders, shove, detail } = ui.game.rear
    const pulse = 0.5 + 0.5 * Math.sin(t * 7)
    for (const m of ui.game.officers) {
      if (!m.block || m.duty || distance(m.block.at, m) < 1) continue
      const here = cam.screen(m), at = cam.screen(m.block.at)
      c.setLineDash([4, 5])
      line(c, here.x, here.y, at.x, at.y, lilac, 1.5)
      c.setLineDash([])
      ring(c, at, 7, lilac)
    }
    for (const p of intruders) {
      const at = cam.screen(p)
      const urgent = shove?.actor === p
      const color = urgent ? red : orange
      const r = Math.max(10, 10 * at.scale)
      ring(c, at, r, ink, 4)
      ring(c, at, r, color)
      if (urgent || detail?.actor === p) continue
      const h = at.y - 36 * at.scale - pulse * 3
      for (const dx of [-7, 7]) {
        line(c, at.x + dx, h - 5, at.x, h, ink, 5)
        line(c, at.x + dx, h - 5, at.x, h, color, 2.5)
      }
    }
    if (detail && detail.phase !== 'return') {
      const p = cam.screen(detail.actor)
      const to = cam.screen({ x: detail.actor.x, y: rear - 1.2 })
      c.setLineDash([3, 5])
      line(c, p.x, p.y, to.x, to.y, mint, 2)
      c.setLineDash([])
      ring(c, to, 10, mint, 2)
      tag(c, { x: to.x, y: Math.max(15, to.y - 48 * to.scale - 13) }, '인계', mint)
      return
    }
    if (!shove) return
    const top = ui.shoveMarker()
    if (!top) return
    const p = cam.screen(shove.actor)
    const hot = ui.incidentAt(ui.cursor)
    const color = hot ? cream : '#ff866a'
    const h = p.y - 35 * p.scale
    line(c, p.x, h, top.x, top.y, ink, 4)
    line(c, p.x, h, top.x, top.y, color, 1.5)
    fill(c, p.x - 3, h - 3, 6, 6, color)
    fill(c, top.x - 55, top.y - 14, 110, 28, color)
    fill(c, top.x - 31, top.y - 13, 85, 26, '#25191b')
    label(c, '!', top.x - 43, top.y + 1, 17, ink)
    label(c, '우클릭 체포', top.x + 11, top.y + 1, 13, cream)
  }
  private flow() {
    if (!this.ui.showFlow) return
    const c = this.c,
      cam = this.ui.camera
    const bins = new Map<number, { x: number; y: number; dx: number; dy: number; n: number }>()
    for (const m of this.ui.game.crowd) {
      const key = Math.floor(m.x / 4) * 100 + Math.floor(m.y / 5)
      const p = bins.get(key) ?? { x: 0, y: 0, dx: 0, dy: 0, n: 0 }
      p.x += m.x
      p.y += m.y
      p.dx += m.x - m.oldX
      p.dy += m.y - m.oldY
      p.n++
      bins.set(key, p)
    }
    for (const bin of bins.values()) {
      const { dx, dy, n } = bin,
        x = bin.x / n,
        y = bin.y / n,
        p = cam.screen({ x, y })
      const color = n >= 9 ? red : n >= 5 ? orange : blue
      const norm = Math.hypot(dx, dy)
      if (norm < n * 0.012) {
        ring(c, p, 11, color)
        continue
      }
      arrow(c, p, cam.screen({ x: x + (dx / norm) * 1.8, y: y + (dy / norm) * 1.8 }), color)
    }
  }
  private preview(p: Plan) {
    const c = this.c,
      ui = this.ui,
      cam = ui.camera
    const color = p.valid ? mint : red,
      n = facing(p.angle)
    for (const s of p.spots) {
      const a = cam.screen(ui.game.officers[s.id]),
        b = cam.screen(s)
      c.setLineDash([4, 5])
      if (s.arc) {
        c.beginPath()
        c.moveTo(a.x, a.y)
        for (const q of s.arc) {
          const v = cam.screen(q)
          c.lineTo(v.x, v.y)
        }
        c.lineWidth = 1.5
        c.strokeStyle = color + 'cb'
        c.stroke()
      } else line(c, a.x, a.y, b.x, b.y, color + '89', 1.3)
      c.setLineDash([])
      this.sprites.draw(c, 'shield', 'brace', (sector(n.x, n.y) + 7) % 8, 0, b.x, b.y, 0.86 * b.scale, {
        frame: 5,
        shadow: false,
        opacity: 0.64
      })
      ring(c, b, 9 * b.scale, color)
    }
    const first = p.spots[0],
      last = p.spots[p.cols - 1]
    const mid = { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 }
    arrow(c, cam.screen(mid), cam.screen({ x: mid.x + n.x * 2.9, y: mid.y + n.y * 2.9 }), color)
    const d = ui.drag!
    const desc = p.valid
      ? d.turn
        ? '대열 회전'
        : p.spots.length + '명 · ' + p.cols + '명 폭 · ' + Math.ceil(p.spots.length / p.cols) + '줄'
      : '배치 불가'
    tag(c, { x: clamp(d.to.x, 100, cam.w - 100), y: clamp(d.to.y - 48, 18, cam.h - 18) }, desc, color)
  }
  private orders(now: number) {
    const ui = this.ui,
      c = this.c,
      cam = ui.camera,
      d = ui.drag
    const preview = ui.preview()
    if (preview) {
      this.preview(preview)
      return
    }
    if (d?.button === 0) {
      const { from: a, to: b } = d
      if (distance(a, b) > 6) {
        fill(c, a.x, a.y, b.x - a.x, b.y - a.y, '#4cfdc92a')
        c.strokeStyle = mint
        c.lineWidth = 1.5
        c.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y)
        tag(
          c,
          { x: clamp(b.x, 45, cam.w - 45), y: clamp(b.y - 20, 14, cam.h - 14) },
          ui.selected().length + '명',
          mint
        )
      }
      return
    }
    for (const id of ui.ids) {
      const m = ui.game.officers[id]
      if (m.block || m.duty) continue
      let from = cam.screen(m)
      for (const p of [m.current, ...m.queue]) {
        const goal = p.spots.find((s) => s.id === id)!
        const to = cam.screen(p === m.current ? m.target : goal)
        if (distance(from, to) > 5) {
          const color = p === m.current ? mint : orange
          c.setLineDash([3, 5])
          line(c, from.x, from.y, to.x, to.y, color + 'a8', 1.3)
          c.setLineDash([])
          ring(c, to, 5 * to.scale, color + 'b0', 1.3)
        }
        from = to
      }
    }
    const handles = ui.handles()
    const hot = ui.handleAt(ui.cursor, handles)
    for (const handle of handles) {
      const p = handle.at, hover = handle === hot
      c.save()
      c.translate(p.x, p.y)
      c.rotate(Math.PI / 4)
      fill(c, -7, -7, 14, 14, ink)
      c.strokeStyle = hover ? cream : mint
      c.lineWidth = 2
      c.strokeRect(-7, -7, 14, 14)
      fill(c, -2, -2, 4, 4, hover ? cream : mint)
      c.restore()
    }
    if (ui.flash) {
      const age = (now - ui.flash.ms) / 480
      if (age >= 1) ui.flash = null
      else {
        c.globalAlpha = 1 - age
        ring(c, cam.screen(ui.flash.at), 10 + age * 25, mint, 3)
        c.globalAlpha = 1
      }
    }
  }
  draw(now: number, t: number, blend: number) {
    const c = this.c,
      ui = this.ui,
      cam = ui.camera
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
    fill(c, 0, 0, cam.w, cam.h, '#08101b')
    c.imageSmoothingEnabled = false
    c.save()
    c.translate(cam.x, cam.y)
    c.scale(cam.scale, cam.scale)
    this.ground(t)
    const shot = ui.game.water.shot
    const aim = ui.aiming && ui.cursor.x >= 0 ? cam.ground(ui.cursor) : undefined
    const nozzle = truck(c, this.sprites, shot?.at ?? aim)
    this.people(t, blend, new Set(ui.selected()))
    if (shot) {
      const age = ui.game.tick - shot.start
      sprayMark(c, shot.at, age < 0)
      if (age >= 0) sprayJet(c, nozzle, shot.at, age + blend)
    } else if (aim) sprayMark(c, aim, true)
    c.restore()
    this.front()
    this.flow()
    if (!ui.game.end && !ui.aiming) this.orders(now)
    if (!ui.game.end) this.rear(t)
    const hover = ui.pick(ui.cursor)
    if (!ui.drag && !ui.game.end && !ui.aiming) {
      // A single label helps locate the speaker without marking the entire line.
      const reply = ui.radio.active
      const id = reply?.id ?? (ui.game.paused ? hover : -1)
      if (id >= 0 && !ui.incidentAt(ui.cursor)) {
        const p = cam.screen(ui.game.officers[id])
        const {rank, name} = roster[id]
        const at = { x: p.x, y: p.y - p.scale * 46 - 14 }
        tag(c, at, rank + ' ' + name, reply?.urgent ? orange : reply ? mint : cream)
      }
    }
    this.canvas.style.cursor =
      ui.drag?.button === 1
        ? 'grabbing'
        : ui.aiming ? 'crosshair' : ui.incidentAt(ui.cursor) ? 'pointer' : ui.handleAt(ui.cursor)
          ? 'grab'
          : hover !== -1
            ? 'pointer'
            : 'crosshair'
  }
}
