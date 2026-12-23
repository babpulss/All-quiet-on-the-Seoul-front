import { city } from './city.js'
import { game, order, actions, reason, cd, use, step, wave, count, duration, lanes, xs } from './sim.js'
const $ = (id) => document.getElementById(id)
const view = city($('map'))
let g = game(Date.now()),
  selected = 3,
  running = false,
  speed = 1,
  audio,
  sound = true
let message = '',
  until = 0,
  previous = '',
  noticeTime = 0
const mint = '#65f5d7',
  blue = '#80c9ff',
  red = '#ff9469'
const icons = [
  'M3 10v5h4l11 5V4L7 10H3m4 5 2 6h3l-2-5M21 9v6',
  'M3 12h17m-7-7 7 7-7 7M4 5l7 7-7 7',
  'M3 16V7q0-3 3-3h12q3 0 3 3v9H3m0-5h18M8 4v7m7-7v7M5 16v3h3v-3m8 0v3h3v-3',
  'M3 9h4l5-5v16l-5-5H3Zm13-1q4 4 0 8m3-11q7 7 0 14',
  'M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6',
]
const svg = (i) =>
  '<svg viewBox="0 0 24 24" width="20" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="' +
  icons[i] +
  '"/></svg>'
function beep(f = 520) {
  if (!sound || !window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume()
  const osc = audio.createOscillator(),
    gain = audio.createGain()
  osc.frequency.value = f
  osc.type = 'sine'
  gain.gain.setValueAtTime(0.045, audio.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.21)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(audio.currentTime + 0.23)
}
function tell(t) {
  message = t
  until = performance.now() + 2300
}
function select(i) {
  selected = i
  beep(620)
  if (view.zoom > 1) view.focus(g.units[i].x, g.units[i].z + 1)
}
function deploy(lane) {
  if (order(g, selected, lane)) {
    tell(
      selected +
        1 +
        '소대 · ' +
        (lane < 0 ? '예비대 복귀' : lanes[lane] + ' 투입') +
        (running ? '' : ' 예약'),
    )
    beep(410)
  } else tell('이미 배치된 구역이야')
}
function act(a) {
  const desc = reason(g, selected, a)
  noticeTime = 0
  if (!use(g, selected, a)) {
    tell(cd(g, selected, a) > 0 ? '재사용 대기 중' : desc)
    return
  }
  beep(780)
  tell(selected + 1 + '소대 · ' + actions[a].name + ' · ' + actions[a].desc)
}
function button(parent, name, fn) {
  const b = document.createElement('button')
  b.className = name
  $(parent).append(b)
  b.onclick = () => {
    b.blur()
    fn()
  }
  return b
}
const zones = lanes.map((l, i) => {
  const b = button('markers', 'zone', () => deploy(i))
  b.title = l + '에 선택 소대 배치'
  return b
})
const overview = lanes.map((l, i) => {
  const b = button('overview', '', () => {
    deploy(i)
    view.focus(xs[i], g.fronts[i].z)
  })
  b.title = l + '에 배치하고 이동'
  return b
})
const tags = g.units.map((_, i) => {
  const b = button('markers', 'unit', () => select(i))
  b.innerHTML = '<b>' + (i + 1) + '</b>'
  b.title = i + 1 + '소대 선택'
  return b
})
const squads = g.units.map((_, i) => {
  const b = button('units', '', () => select(i))
  b.innerHTML = i + 1 + '소대<small></small><span class="track"><i></i></span>'
  b.ondblclick = () => view.focus(g.units[i].x, g.units[i].z, 2.6)
  return b
})
const abilities = actions.map((a, i) => {
  const b = button('actions', '', () => act(i))
  b.innerHTML = svg(i) + '<kbd>' + a.key + '</kbd><small></small>'
  b.onmouseenter = () => {
    noticeTime = Infinity
    previous = a.desc
  }
  b.onmouseleave = () => (noticeTime = 0)
  return b
})
function toggle() {
  noticeTime = 0
  running = !running
  beep(running ? 770 : 480)
  until = 0
}
function restart() {
  g = game(Date.now())
  acc = 0
  selected = 3
  speed = 1
  running = false
  until = 0
  noticeTime = 0
  view.focus(0, 0, 1)
}
function modal(type) {
  const was = running
  running = false
  let end = type === 'end',
    help = type === 'help'
  $('content').innerHTML = help
    ? '<h2>세종로 방어전</h2><b>2분 30초 뒤 두 거점 이상을 지켜.</b><br>세 거점을 모두 10초간 잃으면 즉시 패배해.<p>① 소대를 선택하고 A · B · C 거점을 클릭해. 지도에서 우클릭해도 돼.</p><p>② 막대가 중앙선을 넘으면 확보한 구역이야. 밀리는 곳은 전진으로 수복해. 인파가 몰리는 구역은 15초마다 바뀌어.</p><p>③ 조직력이 낮아지면 재정렬하거나 예비대로 복귀해. 차벽은 전체 소대가 공유해.</p><small>1~4 소대 선택 · 소대 더블클릭 근접 보기<br>Q 재정렬 · E 전진 · F 차벽 · R 복귀<br>휠 확대 · 드래그 이동 · Z 전체 보기 · Space 정지<br>2008년 서울을 모티브로 한 가상 시나리오</small>'
    : end
      ? '<h2>' +
        g.over +
        '</h2><b>거점 ' +
        count(g) +
        ' / 3 확보</b> · ' +
        Math.floor(g.time) +
        '초 경과<p>' +
        g.fronts.map((f, i) => lanes[i] + '　' + (f.z >= 0 ? '확보' : '상실')).join('<br>') +
        '</p>' +
        (g.over === '저지선 붕괴'
          ? '모든 거점을 10초간 잃었어.'
          : count(g) < 2
            ? '종료 시 두 곳 이상 확보해야 해.'
            : '세종로 방어 임무를 완수했어.')
      : '<h2>처음부터 다시 시작할까?</h2>현재 작전 진행 상황은 사라져.'
  $('confirm').textContent = help ? '돌아가기' : '다시 시작'
  $('cancel').hidden = end || help
  const close = () => {
    $('modal').close()
    running = was
  }
  $('confirm').onclick = () => {
    close()
    if (!help) restart()
  }
  $('cancel').onclick = close
  $('modal').oncancel = (e) => {
    e.preventDefault()
    if (!end) close()
  }
  $('modal').showModal()
}
$('toggle').onclick = toggle
$('speed').onclick = () => {
  speed = speed === 4 ? 1 : speed * 2
  beep()
}
$('sound').innerHTML = svg(3)
$('sound').onclick = () => {
  sound = !sound
  $('sound').innerHTML = svg(sound ? 3 : 4)
  beep()
}
$('reset').onclick = () => modal('reset')
$('help').onclick = () => modal('help')
$('back').onclick = () => deploy(-1)
$('home').onclick = () => view.focus(0, 0, 1)
$('plus').onclick = () => view.focus(g.units[selected].x, g.units[selected].z, view.zoom + 0.75)
$('minus').onclick = () => view.wheel(innerWidth / 2, innerHeight / 2, 300)
document.addEventListener('keydown', (e) => {
  if ($('modal').open || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  const key = e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase()
  if (key === ' ') {
    e.preventDefault()
    toggle()
  }
  if ('1234'.includes(key)) select(+key - 1)
  if ('qef'.includes(key)) act('qef'.indexOf(key))
  if (key === 'r') deploy(-1)
  if (key === 'z') $('home').click()
  if (key === '?') modal('help')
})
window.addEventListener(
  'wheel',
  (e) => {
    if (!$('modal').open) {
      e.preventDefault()
      view.wheel(e.clientX, e.clientY, e.deltaY)
    }
  },
  { passive: false },
)
window.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  if ($('modal').open) return
  if (zones.includes(e.target)) return deploy(zones.indexOf(e.target))
  if (e.target !== $('map')) return
  const [x] = view.ground(e.clientX, e.clientY)
  deploy(x < -18 ? 0 : x > 18 ? 2 : 1)
})
let drag
$('map').onpointerdown = (e) => {
  if (e.button !== 0) return
  drag = { x: e.clientX, y: e.clientY, total: 0 }
  $('map').setPointerCapture(e.pointerId)
}
$('map').onpointermove = (e) => {
  if (!drag) return
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  drag.total += Math.hypot(dx, dy)
  drag.x = e.clientX
  drag.y = e.clientY
  if (drag.total > 4 && view.zoom > 1) view.pan(dx, dy)
}
$('map').onpointercancel = () => (drag = null)
$('map').onpointerup = (e) => {
  if (!drag || e.button !== 0) return
  if (drag.total < 5) {
    const [x, z] = view.ground(e.clientX, e.clientY)
    let i = g.units.findIndex((u) => Math.abs(u.x - x) < 10 && Math.abs(u.z - 2 - z) < 4)
    if (i >= 0) select(i)
    else if (z > -19) deploy(x < -18 ? 0 : x > 18 ? 2 : 1)
  }
  drag = null
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) running = false
})
function locate(b, x, y, c) {
  b.style.left = x + 'px'
  b.style.top = y + 'px'
  b.style.setProperty('--c', c)
  b.hidden = y < innerHeight * 0.13 || y > innerHeight - 120 || x < 0 || x > innerWidth
}
const set = (b, t) => {
  if (b.textContent !== t) b.textContent = t
}
function hud(now) {
  const remain = Math.ceil(duration - g.time)
  set(
    $('clock'),
    String(Math.floor(remain / 60)).padStart(2, '0') + ':' + String(remain % 60).padStart(2, '0'),
  )
  set($('toggle'), running ? 'Ⅱ 정지' : g.time ? '▶ 재개' : '▶ 시작')
  set($('speed'), speed + '×')
  set($('held'), count(g) + '/3')
  $('held').style.color = count(g) < 2 ? red : mint
  const next = g.waves[Math.floor(g.time / 15) + 1]
  const news = g.loss
    ? '전 구역 상실 · ' + Math.ceil(10 - g.loss - 0.00001) + '초 내 수복'
    : lanes[wave(g)] + ' 인파 집중'
  const line =
    news +
    '<small>' +
    (g.time < 135
      ? '다음　' + lanes[next] + ' · ' + Math.ceil(15 - (g.time % 15)) + '초 후'
      : '마지막 방어') +
    '</small>'
  if ($('news').innerHTML !== line) $('news').innerHTML = line
  $('overview').hidden = view.zoom < 1.35
  const taken = []
  for (let [i, f] of g.fronts.entries()) {
    const b = zones[i],
      c = f.z < 0 ? red : mint
    const trend = f.delta > 0.1 ? '▲' : f.delta < -0.1 ? '▼' : ''
    overview[i].style.color = c
    set(overview[i], 'ABC'[i] + ' ' + lanes[i] + ' ' + (f.z >= 0 ? '확보' : '상실') + ' ' + trend)
    const bar = Math.round(50 + f.z * 3.2)
    b.style.setProperty('--line', bar + '%')
    b.classList.toggle('surge', wave(g) === i)
    const t =
      '<b>' + 'ABC'[i] + '</b>' + lanes[i] + '<em>' + trend + (f.z < 0 ? '상실' : '확보') + '</em>'
    if (b.innerHTML !== t) b.innerHTML = t
    let [x, y] = view.project(xs[i], Math.min(f.z - 9, -2))
    y = Math.max(innerHeight < 720 ? 162 : 202, y)
    locate(b, x, y, c)
    taken.push([x, y])
  }
  for (let [i, u] of g.units.entries()) {
    const b = squads[i],
      sel = i === selected,
      tag = tags[i]
    let [x, y] = view.project(u.x, u.z - 1, 2.2)
    if (taken.some(([a, b]) => Math.abs(a - x) < 78 && y > b - 42 && y < b + 26))
      y = taken[u.lane]?.[1] + 28 || y + 35
    while (taken.slice(3).some(([a, b]) => Math.abs(a - x) < 28 && Math.abs(b - y) < 24)) x += 30
    taken.push([x, y])
    locate(tag, x, y, blue)
    tag.classList.toggle('sel', sel)
    b.classList.toggle('sel', sel)
    const name = lanes[u.lane] || '예비대'
    set(b.querySelector('small'), (u.moving ? '→ ' : '') + name + ' ' + Math.floor(u.org))
    const bar = b.querySelector('i')
    bar.style.width = u.org + '%'
    bar.style.background = u.org < 35 ? red : mint
    b.title = name + ' · 조직력 ' + Math.floor(u.org) + ' / 100'
  }
  set($('orderTitle'), selected + 1 + '소대 명령')
  abilities.forEach((b, i) => {
    const cooldown = Math.ceil(cd(g, selected, i)),
      why = reason(g, selected, i)
    b.disabled = !!(why || cooldown)
    b.title = actions[i].desc + (why ? ' · ' + why : '')
    set(b.querySelector('small'), actions[i].name + (cooldown ? ' ' + cooldown : ''))
  })
  $('back').disabled = g.units[selected].lane < 0
  let guide =
    selected === 3 && g.units[3].lane === -1
      ? '4소대 선택됨　→　B 세종로 클릭으로 지원'
      : '준비 완료　·　Space로 작전 시작'
  set(
    $('notice'),
    now < noticeTime
      ? previous
      : now < until
        ? message
        : !running
          ? g.time
            ? '일시정지　·　Space로 재개'
            : guide
          : '',
  )
}
let last = performance.now(),
  hudTime = 0,
  acc = 0,
  lastKey
function frame(now) {
  const dt = Math.min(0.35, (now - last) * 0.001)
  last = now
  if (running) {
    acc += dt * speed
    while (acc >= 1 / 30 && !g.over) {
      step(g, 1 / 30)
      acc -= 1 / 30
    }
    if (g.over) {
      acc = 0
      hud(now)
      modal('end')
    }
  }
  if (now - hudTime > 45) {
    hud(now)
    hudTime = now
  }
  const key = [g.time, selected, g.bus, ...g.units.map((u) => [u.lane, u.org, u.q, u.e])].join('|')
  if (view.dirty || key !== lastKey) {
    view.paint(g, g.time, selected)
    lastKey = key
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
