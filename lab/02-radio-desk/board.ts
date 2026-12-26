import {
  ALL_PLATOONS,
  ALL_SECTORS,
  mulberry32,
  placeBarricadeMagnet,
  placeHazardPin,
  placePlatoonMagnet,
  type PlatoonId,
  type SectorId,
  type SimState
} from './sim'
import { locations } from './monitor'

type Target = SectorId | 'RETRACTED' | null
type Token = {
  id: string
  label: string
  name: string
  css: string
  set: (to: Target, x: number, y: number) => void
}
const marks = [
  [0, 0],
  [23, 23],
  [76, 21],
  [51, 47],
  [76, 75],
  [23, 70]
]
function paper(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!,
    rng = mulberry32(142)
  c.fillStyle = '#d9cba7'
  c.fillRect(0, 0, 900, 600)
  c.save()
  c.rotate(-0.08)
  for (let y = -50; y < 720; y += 72) {
    for (let x = -100; x < 940; x += 98) {
      c.fillStyle = '#a39376'
      c.fillRect(x, y, 89, 64)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++) {
          c.fillStyle = rng() > 0.4 ? '#c6ba9c' : '#d2c3a0'
          c.fillRect(x + 2 + 29 * i, y + 2 + 31 * j, 26, 29)
          c.fillStyle = rng() < 0.6 ? '#a09270' : '#b4a480'
          c.fillRect(x + 4 + 29 * i, y + 5 + 31 * j, Math.floor(12 + rng() * 11), Math.floor(11 + rng() * 11))
        }
    }
  }
  c.restore()
  function road(path: string, w: number) {
    const line = new Path2D(path)
    c.strokeStyle = '#96876b'
    c.lineWidth = w + 5
    c.stroke(line)
    c.strokeStyle = '#f1e5c4'
    c.lineWidth = w
    c.stroke(line)
    c.strokeStyle = '#aea282'
    c.lineWidth = 2
    c.setLineDash([11, 7])
    c.stroke(line)
    c.setLineDash([])
  }
  road('M -40 120 L 273 161 L 688 460 L 921 495', 37)
  road('M 781 -80 L 654 162 L 250 414 L -25 459', 30)
  road('M 40 610 L 187 443 L 233 -20', 25)
  road('M -20 309 L 903 254', 69)
  road('M 424 -12 L 485 620', 88)
  c.strokeStyle = '#5c695a70'
  c.lineWidth = 1.5
  for (let x = 0; x <= 900; x += 75) c.strokeRect(x, 0, 75, 600)
  for (let y = 0; y <= 600; y += 75) c.strokeRect(0, y, 900, 75)
  for (const [x, y] of marks.slice(1)) {
    c.beginPath()
    c.ellipse(x * 9, y * 6, 113, 69, -0.16, 0, Math.PI * 2)
    c.strokeStyle = '#903e35b0'
    c.lineWidth = 3
    c.stroke()
  }
  c.fillStyle = '#413b30'
  c.font = 'bold 17px serif'
  c.fillText('광화문 ↑', 471, 32)
  c.fillText('시청 방면 ↓', 501, 573)
  c.fillText('세 종 로', 292, 286)
  c.font = 'bold 22px serif'
  c.fillText('N', 847, 38)
  c.beginPath()
  c.moveTo(856, 43)
  c.lineTo(843, 88)
  c.lineTo(856, 75)
  c.lineTo(869, 88)
  c.fill()
  for (let i = 0; i < 45000; i++) {
    c.fillStyle = rng() < 0.5 ? '#67553123' : '#ffffef22'
    c.fillRect(rng() * 900, rng() * 600, 2, 1)
  }
}

export function mountBoard(
  root: HTMLElement,
  g: SimState,
  pick: (sector: SectorId) => void,
  click: () => void
) {
  const field = root.querySelector<HTMLElement>('.paper')!
  const tray = root.querySelector<HTMLElement>('.tray')!
  const msg = root.querySelector<HTMLElement>('.map-note')!
  paper(field.querySelector('canvas')!)
  field.querySelectorAll('button').forEach((b) => b.remove())
  tray.replaceChildren()
  const tokens: Token[] = [
    ...ALL_PLATOONS.map((n: PlatoonId) => ({
      id: 'p' + n,
      label: n + '',
      name: n + '소대',
      css: 'unit',
      set: (to: Target, x: number, y: number) =>
        placePlatoonMagnet(g, n, to === 'RETRACTED' ? null : to, x, y)
    })),
    {
      id: 'bus',
      label: '차벽',
      name: '차벽',
      css: 'wall',
      set: (to, x, y) => placeBarricadeMagnet(g, to, x, y)
    },
    ...g.magnets.hazards.map((h) => ({
      id: h.id,
      label: h.label,
      name: h.label,
      css: h.kind,
      set: (to: Target, x: number, y: number) => placeHazardPin(g, h.id, to === 'RETRACTED' ? null : to, x, y)
    }))
  ]
  const pins = new Map<Token, HTMLButtonElement>()
  const assignments = new Map<Token, Target>()
  let active: Token | undefined
  const buttons: HTMLButtonElement[] = []
  const prompt = '자석을 끌어 위치 기록 · 구역을 누르면 이동지 선택'
  msg.textContent = prompt
  function select(t?: Token) {
    active = t
    for (const [key, b] of pins) b.classList.toggle('lifted', t === key)
    msg.textContent = t ? t.name + ' 위치를 눌러 표시 · 자석함으로 돌려놓으면 삭제' : prompt
  }

  function arrange() {
    // Assignments are notes. Moving a marker never moves the underlying unit.
    for (const [t, b] of pins) {
      const zone = assignments.get(t) ?? null
      const slot = tray.children[tokens.indexOf(t)]
      if (zone === null) {
        slot.append(b)
        b.style.cssText = ''
        t.set(null, 0.05 + tokens.indexOf(t) * 0.09, 0.91)
        b.setAttribute('aria-label', t.name + ' 자석 · 미배치')
        continue
      }
      const peers = tokens.filter((p) => assignments.get(p) === zone)
      const idx = peers.indexOf(t)
      const row = Math.floor(idx / 4),
        col = idx % 4
      const [x0, y0] = zone === 'RETRACTED' ? [11, 91] : marks[zone]
      const x = x0 + (col - (Math.min(4, peers.length - row * 4) - 1) / 2) * 7.6
      const y = y0 + (zone === 'RETRACTED' ? 0 : row === 0 ? 10 : row === 1 ? -10 : 20)
      field.append(b)
      b.style.left = x + '%'
      b.style.top = y + '%'
      t.set(zone, x / 100, y / 100)
      b.setAttribute('aria-label', t.name + ' 자석 · ' + (zone === 'RETRACTED' ? '철수' : locations[zone]))
    }
  }
  function place(zone: Target) {
    if (!active) return
    if (zone === 'RETRACTED' && active.id !== 'bus') {
      msg.textContent = '철수 위치에는 차벽 자석만 놓을 수 있습니다'
      return
    }
    assignments.set(active, zone)
    if (active.id === 'p' + g.activeRadioChannel && typeof zone === 'number') pick(zone)
    select()
    arrange()
    click()
  }
  function zoneButton(id: SectorId | 'RETRACTED') {
    const b = document.createElement('button')
    const [x, y] = id === 'RETRACTED' ? [14, 91] : marks[id]
    b.style.left = x + '%'
    b.style.top = y + '%'
    b.className = 'place'
    b.innerHTML = id === 'RETRACTED' ? '차벽 철수선' : '<i>' + id + '</i>' + locations[id]
    if (id === 'RETRACTED') b.classList.add('depot')
    else buttons.push(b)
    b.onclick = () => {
      if (active) return place(id)
      if (id === 'RETRACTED') {
        msg.textContent = '차벽을 회수했다면 여기에 차벽 자석을 놓으세요'
        return
      }
      pick(id)
    }
    field.append(b)
  }
  for (const id of ALL_SECTORS) zoneButton(id)
  zoneButton('RETRACTED')
  for (const t of tokens) {
    const b = document.createElement('button')
    b.className = 'pin ' + t.css
    b.textContent = t.label
    b.title = t.name + ' · 지도에 표시'
    const slot = document.createElement('div')
    slot.textContent = t.label
    slot.onclick = (e) => {
      if (e.target === slot) place(null)
    }
    tray.append(slot)
    pins.set(t, b)
    b.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        select(t === active ? undefined : t)
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        select(t)
        place(null)
      }
    }
    b.oncontextmenu = (e) => {
      e.preventDefault()
      select(t)
      place(null)
    }
    b.onpointerdown = (e) => {
      if (e.button !== 0) return
      e.preventDefault()
      const prev = active
      select(t)
      const r = field.getBoundingClientRect()
      b.setPointerCapture(e.pointerId)
      let moved = false
      const dx = b.getBoundingClientRect().left + b.offsetWidth / 2
      const dy = b.getBoundingClientRect().top + b.offsetHeight / 2
      b.onpointermove = (ev) => {
        if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return
        moved = true
        b.style.translate = ev.clientX - dx + 'px ' + (ev.clientY - dy) + 'px'
      }
      const release = () => {
        b.onpointermove = b.onpointerup = b.onpointercancel = null
        b.style.translate = ''
        if (b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId)
      }
      b.onpointercancel = () => {
        release()
        select()
      }
      b.onpointerup = (ev) => {
        release()
        if (!moved) {
          select(prev === t ? undefined : t)
          return
        }
        if (ev.clientY >= tray.getBoundingClientRect().top) return place(null)
        const x = ((ev.clientX - r.left) * 100) / r.width,
          y = ((ev.clientY - r.top) * 100) / r.height
        if (x < 0 || x > 100 || y < 0 || y > 100) return select()
        if (t.id === 'bus' && x < 28 && y > 83) return place('RETRACTED')
        const dist = (s: SectorId) => Math.hypot((marks[s][0] - x) * r.width, (marks[s][1] - y) * r.height)
        place([...ALL_SECTORS].sort((a, b) => dist(a) - dist(b))[0])
      }
    }
  }
  arrange()
  return (s: SectorId) => buttons.forEach((b, i) => b.classList.toggle('destination', i === s - 1))
}
