import {
  ALL_PLATOONS,
  ALL_SECTORS,
  createSim,
  evaluateSituationalAwareness,
  formatShiftClock,
  getTotalCasualties,
  hasOvercrowdingProof,
  inspectCctvFeed,
  orderBarricade,
  orderPlatoonMove,
  orderPlatoonPosture,
  pickupHqCall,
  requestStatusReport,
  respondToHqCall,
  selectRadioChannel,
  stepSim,
  submitWaterCannonDeferralProof,
  switchCctvMonitor,
  type CameraId,
  type HqResponseChoice,
  type PlatoonId,
  type PlatoonPosture,
  type SectorId
} from './sim'
import { mountBoard } from './board'
import { feed, locations } from './monitor'
import { Intercom } from './audio'

const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector<T>(q)!
const button = (s: string) => $<HTMLButtonElement>('#' + s)
const manual = $<HTMLDialogElement>('#manual'),
  result = $<HTMLDialogElement>('#ending')
const destination = $<HTMLSelectElement>('#destination')
const log = $('#log'),
  line = $('#voice'),
  phone = $('#phone')
const audio = new Intercom((text) => {
  line.classList.toggle('talking', !!text)
  line.textContent = text || notice()
})
let g = createSim()
let started = false,
  resume = false,
  lastFrame = 0,
  lastDraw = 0,
  debt = 0
let selected: SectorId = 1
let highlight: (s: SectorId) => void
let lastMsg = -1,
  pending = '',
  lastPhone = '',
  feedback = '',
  until = 0
const css = (s: string, on: boolean) => $(s).classList.toggle('alarm', on)
const tag = (id: SectorId) => id + '구역 ' + locations[id]
const notice = () =>
  !started
    ? '무전과 영상을 대조해 고립된 대원을 찾고 시민의 퇴로를 확보하세요.'
    : g.paused
      ? '일시정지  /  Space로 재개'
      : g.time < until
        ? feedback
        : g.time < 24
          ? '1소대가 보고한 구역의 CCTV 화면을 눌러 판독하세요.'
          : g.waterCannon.active
            ? '살수 예정  /  과밀이 확인되면 즉시 본청에 보고하세요.'
            : g.act === 3
              ? '집회 종료  /  귀가 행렬과 차벽 위치를 확인하세요.'
              : '점등된 소대는 수신 대기 중  /  숫자 1~4로 교신 · R로 상황 보고 요청'

function act(f: () => unknown) {
  if (!started || g.paused || g.outcome !== 'ONGOING') return
  audio.tone(690)
  f()
  refresh()
}
function setLocation(id: SectorId) {
  selected = id
  destination.value = String(id)
  highlight(id)
  updateMove()
}
function channel(n: PlatoonId) {
  act(() => selectRadioChannel(g, n))
}
for (const id of ALL_SECTORS) destination.add(new Option(tag(id), String(id)))
destination.onchange = () => setLocation(+destination.value as SectorId)
const channels = ALL_PLATOONS.map((id) => {
  const b = document.createElement('button')
  b.textContent = id + '소대'
  b.onclick = () => channel(id)
  $('#channels').append(b)
  return b
})

const views = Array.from({ length: 4 }, (_, i) => {
  const m = document.createElement('article'),
    tv = i === 3,
    idx = i as CameraId
  m.className = 'monitor' + (tv ? ' tv' : '')
  const tube = document.createElement(tv ? 'div' : 'button')
  tube.className = 'screen'
  tube.innerHTML = '<canvas width="360" height="190"></canvas><strong></strong><small></small><i></i>'
  const ctx = tube.querySelector('canvas')!.getContext('2d', { alpha: false })!
  const name = tube.querySelector('strong')!,
    status = tube.querySelector('i')!,
    time = tube.querySelector('small')!
  m.append(tube)
  const ctrl = document.createElement('div')
  m.append(ctrl)
  if (tv) {
    ctrl.className = 'ticker'
    ctrl.innerHTML = '<span></span>'
  } else {
    ctrl.className = 'selectors'
    tube.title = '화면 판독'
    tube.onclick = () =>
      act(() => {
        const data = inspectCctvFeed(g, idx)
        feedback = data.note
        until = g.time + 5
        if (data.verified) audio.tone(945, 0.16, 0.12)
      })
    for (const n of ALL_SECTORS) {
      const b = document.createElement('button')
      b.title = '화면 ' + 'ABC'[i] + ' · ' + tag(n)
      b.setAttribute('aria-label', b.title)
      b.textContent = String(n)
      b.onclick = () => {
        switchCctvMonitor(g, idx, n)
        if (!started) for (const m of g.monitors) m.staticRemaining = 0
        audio.tone(450)
        draw(true)
      }
      ctrl.append(b)
    }
  }
  $('.monitors').append(m)
  return (clock: number) => {
    const mon = g.monitors[idx],
      news = g.broadcastTv
    const id = tv ? news.sector : mon.sector,
      s = g.sectors[id]
    const snow = !tv && (mon.glitchActive || mon.staticRemaining > 0)
    feed(ctx, g, id, clock, snow, tv)
    name.textContent = tv ? 'MBS  생중계' : 'ABC'[i] + '  /  ' + tag(id)
    time.textContent = tv ? locations[id] : formatShiftClock(g.time)
    if (tv) {
      status.textContent = news.headline.split('|').pop()!
      if (ctrl.firstChild!.textContent !== news.chyron) ctrl.firstChild!.textContent = news.chyron
      return
    }
    const proof = s.verifiedHighRiskAt !== null && g.time - s.verifiedHighRiskAt <= g.proofValiditySec
    const stamp = mon.lastStampAt !== null && g.time - mon.lastStampAt < 4 ? mon.lastStampText : ''
    const danger = s.crushPressure >= 48 || s.density >= 64
    const sos = ALL_PLATOONS.some((p) => g.platoons[p].isolatedSector === id)
    status.textContent = snow
      ? mon.staticRemaining > 0
        ? '신호 전환 중'
        : '신호 불량'
      : sos
        ? 'SOS · 고립 대원'
        : danger
          ? proof
            ? '● 과밀 근거 확보'
            : '밀집 · 판독 중'
          : stamp || '영상 판독 ↗'
    status.classList.toggle('warn', !snow && (danger || sos))
    for (const n of ALL_SECTORS) ctrl.children[n - 1].setAttribute('aria-pressed', String(n === id))
  }
})
function draw(force = false, now = performance.now()) {
  if (!force && (now - lastDraw < 90 || g.paused || document.hidden)) return
  lastDraw = now
  for (const render of views) render(started ? g.time : now / 1000)
}

function updateMove() {
  const id = g.activeRadioChannel
  const reported = g.lastReportedSector[id]
  const move = button('move')
  const pending = reported !== null && reported !== selected
  move.classList.toggle('primary', pending)
  const hint = pending ? id + '소대 마지막 무전 ' + tag(reported) + ' → ' + tag(selected) + ' 이동 지시' : ''
  move.title = hint
  move.setAttribute('aria-description', hint)
}

function updateRadio() {
  updateMove()
  const p = g.platoons[g.activeRadioChannel]
  $('#signal').textContent = p.radioBlackout ? '교신 두절' : p.leaderName
  css('#signal', p.radioBlackout)
  channels.forEach((b, i) => {
    const n = ALL_PLATOONS[i],
      m = g.pendingCalls[n]
    b.classList.toggle('pending', !!m)
    b.classList.toggle('alert', !!m?.urgent)
    b.setAttribute('aria-pressed', String(n === g.activeRadioChannel))
    b.title = m ? '수신 대기 중' : '채널 ' + n
  })
  const last = g.radioLog.at(-1)?.id
  if (lastMsg !== last) {
    const delta = g.radioLog.findLastIndex((m) => m.id === lastMsg)
    const incoming = g.radioLog.slice(delta + 1)
    const nearEnd = log.scrollHeight - log.clientHeight - log.scrollTop < 32
    for (const m of incoming) {
      const div = document.createElement('div')
      if (m.urgent) div.className = 'urgent'
      const b = document.createElement('b'),
        t = document.createElement('small')
      t.textContent = m.clockText + ' '
      b.textContent = m.speaker
      div.append(t, b, m.text)
      log.append(div)
      if (started && g.time - m.time < 15) audio.transmit(m)
    }
    while (log.childElementCount > 90) log.firstChild?.remove()
    if (nearEnd) log.scrollTop = log.scrollHeight
    lastMsg = last ?? -1
  }
  const waiting = ALL_PLATOONS.filter((n) => g.pendingCalls[n]?.urgent).join()
  if (waiting && waiting !== pending) {
    audio.tone(890, 0.11)
    audio.tone(890, 0.1, 0.2)
  }
  pending = waiting
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
    b.setAttribute('aria-pressed', String(b.dataset.mode === p.posture))
  }
}

const ready =
  '<h3>무전과 사각지대</h3><p>비가 내리는 세종로. 교대까지 4분 남았습니다. 소대장의 보고가 현장과 다를 수 있습니다.</p>' +
  '<p>화면 아래 번호로 구역을 바꾸세요. 3·4소대 보고나 CCTV로 과밀을 입증하면 본청을 설득할 수 있습니다.</p>' +
  '<button class="primary" id="begin">근무 시작 <kbd>Enter</kbd></button><button id="shuffle">배치 바꿔 시작</button>'
function updatePhone() {
  const call = g.activeHqCall,
    w = g.waterCannon
  const proof = hasOvercrowdingProof(g, call?.targetSector ?? w.targetSector)
  const key = [started, call?.id, call?.answered, proof, w.active, w.status, g.paused].join('/')
  const risk = Math.floor(g.hqDismissalRisk)
  $('.risk strong').textContent = String(risk)
  $<HTMLMeterElement>('meter').value = risk
  $('#phoneState').textContent = call
    ? (call.answered ? '회신 ' : '수신 ') + Math.ceil(call.ringRemaining) + '초'
    : w.active
      ? '살수 ' + Math.ceil(w.remaining) + '초'
      : '대기'
  css('#phoneState', !!call || w.active)
  if (call && !call.answered && !g.paused) audio.ring()
  $('#watch').textContent = [
    w.active ? tag(w.targetSector) + ' · 살수까지 ' + Math.ceil(w.remaining) + '초' : '',
    ...g.hqMandates.map(
      (m) =>
        m.sector +
        '구역 · ' +
        (g.time < m.graceUntil
          ? '유예 ' + Math.ceil(m.graceUntil - g.time)
          : '개방 시 문책 ' + Math.ceil(m.expiresAt - g.time)) +
        '초'
    )
  ]
    .filter(Boolean)
    .join(' / ')
  if (key === lastPhone) return
  lastPhone = key
  if (!started) {
    phone.innerHTML = ready
    return
  }
  if (call && !call.answered) {
    phone.innerHTML =
      '<h3>' +
      call.callerTitle +
      '</h3><button id="pickup">☎　전화 받기 <kbd>H</kbd></button><p>전화를 놓치면 문책 위험이 오릅니다.</p>'
  } else if (call) {
    const label = call.kind === 'WATER_CANNON' ? '살수 보류' : '지시 보류'
    phone.innerHTML =
      '<h3>' +
      call.callerTitle +
      '</h3><p>' +
      call.demandText +
      '</p>' +
      '<button data-choice="DEFER_WITH_PROOF" ' +
      (proof ? 'class="primary">근거 제시 · ' + label : 'disabled>과밀 근거 필요') +
      '</button>' +
      '<button data-choice="DELAY_EXCUSE">35초 지연 <span>+13</span></button>' +
      '<div class="pair"><button data-choice="OBEY">복종 <span>−10</span></button><button data-choice="REFUSE">거부·후퇴 <span>+35</span></button></div>'
  } else if (w.active) {
    phone.innerHTML =
      '<h3>살수 대기 중</h3><p>' +
      tag(w.targetSector) +
      '의 과밀을 확인하고 본청에 다시 보고하세요.</p><button id="deferral" ' +
      (proof ? 'class="primary">근거 제출 · 살수 취소' : 'disabled>과밀 근거 필요') +
      '</button>'
  } else {
    const label =
      w.status === 'CANCELLED_WITH_PROOF'
        ? '살수 취소'
        : w.status === 'ABORTED_BY_REFUSAL'
          ? '살수 거부'
          : w.status === 'FIRED'
            ? '살수 종료'
            : '수신 대기'
    phone.innerHTML =
      '<div class="handset">☎　' +
      label +
      '</div><p>본청 전화는 20초 안에 받으세요. 문책 위험이 100에 도달하면 해임됩니다.</p>' +
      '<p>과밀 근거는 65초간 유효합니다. 카메라가 가려지면 3·4소대에 보고를 요청하세요.</p>'
  }
  if (g.paused) phone.querySelectorAll('button').forEach((b) => (b.disabled = true))
}
phone.onclick = (e) => {
  const b = (e.target as HTMLElement).closest('button')
  if (!b) return
  if (b.id === 'begin' || b.id === 'shuffle') return begin(b.id === 'shuffle')
  act(() => {
    if (b.id === 'pickup') pickupHqCall(g)
    else if (b.id === 'deferral') submitWaterCannonDeferralProof(g)
    else if (b.dataset.choice) respondToHqCall(g, b.dataset.choice as HqResponseChoice)
  })
}

function end() {
  started = false
  audio.stop()
  const report = evaluateSituationalAwareness(g)
  const totals = getTotalCasualties(g)
  const title =
    g.outcome === 'WIN_CLEAN'
      ? '무사히 맞은 교대'
      : g.outcome === 'WIN_COSTLY'
        ? '다음 근무자에게 남은 일'
        : g.outcome === 'DISMISSED'
          ? '지휘권 인계 명령'
          : '압착 사고로 작전 중단'
  result.innerHTML =
    '<small>세종로　/　지휘차 04호　/　' +
    formatShiftClock(g.time) +
    '</small><h3>' +
    title +
    '</h3><p>' +
    g.outcomeReason +
    '</p>' +
    '<p>부상 ' +
    totals.injuries +
    '명　·　중상 ' +
    totals.critical +
    '명　·　미복귀 ' +
    totals.isolatedRemaining +
    '명</p>' +
    '<table><thead><tr><th>인계 항목</th><th>내 작전도</th><th>현장 확인</th></tr></thead><tbody>' +
    report.comparisons
      .map(
        (r) =>
          '<tr class="' +
          (r.match === 'EXACT' ? 'ok' : 'miss') +
          '"><td>' +
          r.label +
          '</td><td>' +
          r.placedText +
          '</td><td>' +
          r.actualText +
          '</td></tr>'
      )
      .join('') +
    '</tbody></table><footer><a href="../index.html">‹ 실험실</a><button id="newNight">다른 배치</button><button id="retry" class="primary">같은 밤 다시</button></footer>'
  result.oncancel = (e) => e.preventDefault()
  button('retry').onclick = () => begin(g.schedule.isVariant, g.schedule.seed)
  button('newNight').onclick = () => begin(true)
  result.showModal()
}
function refresh() {
  $('time').textContent = formatShiftClock(g.time)
  $('#act').textContent = !started
    ? '세종로 · 야간 근무'
    : g.paused
      ? '일시정지'
      : ['', '1막 · 빗속의 보고', '2막 · 교신 두절', '3막 · 귀가 행렬'][g.act]
  if (!line.classList.contains('talking')) line.textContent = notice()
  button('pause').disabled = !started
  button('pause').textContent = g.paused ? '재개' : '정지'
  button('speed').textContent = g.speed + '×'
  for (const b of document.querySelectorAll<HTMLButtonElement>('#radio button'))
    b.disabled = !started || g.paused
  updateRadio()
  updatePhone()
  if (started && g.outcome !== 'ONGOING') end()
}
function begin(random: boolean, seed = Math.floor(Math.random() * 65535) + 1) {
  const prepared = !random && !result.open && g.time === 0
  result.close()
  audio.stop()
  audio.start()
  started = true
  if (prepared) {
    lastFrame = performance.now()
    for (const m of g.radioLog) audio.transmit(m)
    refresh()
    return
  }
  const speed = g.speed
  g = createSim({ isVariant: random, seed })
  g.speed = speed
  init()
}
function init() {
  lastMsg = -1
  lastPhone = ''
  pending = ''
  debt = 0
  until = 0
  lastFrame = performance.now()
  log.replaceChildren()
  highlight = mountBoard($('#board'), g, setLocation, () => audio.tone(290))
  setLocation(1)
  refresh()
  draw(true)
}
function pause() {
  if (!started) return
  g.paused = !g.paused
  lastFrame = performance.now()
  audio.pause(g.paused)
  refresh()
}
button('guide').onclick = () => {
  resume = started && !g.paused
  if (resume) pause()
  manual.showModal()
}
button('close').onclick = () => manual.close()
manual.onclose = () => {
  if (resume && !document.hidden) pause()
}
button('restart').onclick = () => {
  resume = false
  manual.close()
  audio.stop()
  started = false
  g = createSim()
  init()
}
button('pause').onclick = pause
button('speed').onclick = () => {
  g.speed = g.speed === 1 ? 2 : 1
  refresh()
}
button('mute').onclick = () => {
  button('mute').textContent = audio.mute() ? '소리 꺼짐' : '소리 켬'
}
button('report').onclick = () => act(() => requestStatusReport(g, g.activeRadioChannel))
button('move').onclick = () => act(() => orderPlatoonMove(g, g.activeRadioChannel, selected))
button('pull').onclick = () => act(() => orderBarricade(g, 'RETRACT'))
button('deploy').onclick = () => act(() => orderBarricade(g, selected))
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
  b.onclick = () => act(() => orderPlatoonPosture(g, g.activeRadioChannel, b.dataset.mode as PlatoonPosture))
}
document.addEventListener('keydown', (e) => {
  if (manual.open || result.open || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.repeat)
    return
  if (e.target instanceof HTMLSelectElement) return
  const code = e.code
  if (
    code === 'Enter' &&
    !started &&
    (!(e.target instanceof HTMLButtonElement) || e.target.closest('.selectors, #board'))
  )
    begin(false)
  else if (code === 'KeyM') button('mute').click()
  else if (code === 'KeyH') document.getElementById('pickup')?.click()
  else if (code === 'KeyR') button('report').click()
  else if (code === 'Escape' || code === 'KeyP' || code === 'Space') pause()
  else if (/^(Digit|Numpad)[1-4]$/.test(code)) channel(+code.slice(-1) as PlatoonId)
  else return
  e.preventDefault()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && started && !g.paused) pause()
})
function frame(now: number) {
  if (started && !g.paused) {
    debt += Math.min(0.25, (now - lastFrame) / 1000) * g.speed
    if (debt >= 0.1) {
      while (debt >= 0.1) {
        stepSim(g, 0.1)
        debt -= 0.1
      }
      refresh()
    }
  }
  lastFrame = now
  if (!result.open) draw(false, now)
  requestAnimationFrame(frame)
}
init()
requestAnimationFrame(frame)
