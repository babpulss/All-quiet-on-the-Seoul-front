import { ProceduralAudio } from './audio';
import { renderBusCanvas, portrait } from './art';
import { icon } from './icons';
import { renderFieldCanvas } from './render';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  GATE_SNATCH_RANGE,
  JUST_BRACE_WINDOW,
  MISSIONS,
  applyMaintenanceAction,
  autoSwapEndangeredColumn,
  createCampaignState,
  gateDistance,
  getAllOfficers,
  hasAdjacentMalnyeon,
  isAbsent,
  isMedicActiveInRear,
  isRecorderActiveInRear,
  nearestCall,
  proceedAfterMissionResult,
  resolveDisciplinaryChoice,
  startMission,
  stepField,
  swapColumnInField,
  swapFormationSlots,
  triggerRestrainWhistle,
  triggerShieldGate,
} from './sim';
import type { FieldInput, FieldState, MaintenanceActionType, Officer, SlotCoord } from './types';

const audio = new ProceduralAudio();
let state = createCampaignState();
// Separate checkpoints for a field retry and a full return to pre-deployment maintenance.
let boarding = structuredClone(state);
let deployment = structuredClone(state);
let selectedBusSlot: SlotCoord | null = null;
const snapshots: string[] = [];
const keysDown = new Set<string>();
let rightMouseBrace = false;
let mouseAimX = ARENA_WIDTH / 2;
let mouseAimY = 140;
let lockedAngle = 0;
let lastBackTapAt = -Infinity;
let sprintBackActive = false;
let stepBudget = 0;
let lastFrameMs = performance.now();
let lastHudMs = -Infinity;
let lastBusMs = -Infinity;
let dialogOpen = false;
const appRoot = document.querySelector<HTMLDivElement>('#app')!;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const names = ['종로', '세종로', '광화문'];
const locations = ['종로 4번 출구', '세종로 횡단보도', '광화문 차벽'];
const tasks = ['시민 4명 구조', '고립 대원 3명 구조', '시민 2명 구조 · 90초 사수'];
const briefing = [
  '지하철 셔터가 내려오고 있습니다. 인파에 갇힌 시민을 한 명씩 방패 안으로 데려오세요.',
  '1분대 선두가 고립됐습니다. 세 명과 함께 아래쪽 버스 승차선까지 뒷걸음으로 복귀하세요.',
  '교대까지 90초. 두 사람을 구조하고 노란 선 위에서 버티세요. 5초 넘게 밀리면 철수합니다.',
];
const outcomeTips = {
  defeat_cohesion: 'Q로 앞줄의 빈자리를 채우세요. 인파가 몰릴 때는 우클릭으로 버티세요.',
  defeat_crush: '마우스를 분대 위쪽 대각선에 두고 20~55°를 유지하면 인파가 옆으로 빠집니다.',
  defeat_berserk: '대원이 붉게 빛나면 E로 제지하세요. 분노가 차기 전에 Q로 교대할 수도 있습니다.',
  defeat_line: '노란 선 아래로 밀리면 5초 안에 W로 전진하세요.',
};
const logLine = (value: string) => {
  $('bus-note').textContent = value;
};
const status = (o: Officer) => {
  if (o.status === 'injured') return '부상 후송';
  if (o.status === 'disciplined') return '영창';
  if (o.status === 'panic') return '공황';
  if (o.berserkWarning) return '폭주 직전';
  if (o.status === 'berserk') return '이탈';
  if (o.shieldHp < 25) return '방패 위험';
  if (o.rage >= 70) return '분노';
  if (o.fear >= 70) return '불안';
  if (o.stamina < 20) return '탈진';
  return '';
};
const job = (o: Officer) => (o.role === '고참방패' ? '고참' : o.role);
const stats = (o: Officer) =>
  '체력 ' +
  Math.round(o.stamina) +
  '  ·  방패 ' +
  Math.round(o.shieldHp) +
  '  ·  공포 ' +
  Math.round(o.fear) +
  '  ·  분노 ' +
  Math.round(o.rage);
const elapsed = (seconds: number) =>
  [seconds / 60, seconds % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');

function buildShell() {
  appRoot.innerHTML = `
    <header>
      <div class="unit"><a href="../index.html">${icon('back', 16)} 실험실</a>
        <span>${icon('badge', 22)} 기동 3중대 2분대</span>
      </div>
      <nav id="route" aria-label="출동 순서"></nav>
      <div class="tools">
        <button id="btn-mute" title="소리 전환 (M)" aria-label="소리 끄기">${icon('sound')}</button>
        <button id="btn-guide">${icon('help', 16)} 조작법</button>
        <button id="btn-pause" hidden>${icon('pause', 16)} 일시정지</button>
      </div>
    </header>
    <main id="stage"></main>
    <dialog id="modal" aria-labelledby="dialog-title"></dialog>
  `;
  $('modal').addEventListener('cancel', (event) => {
    event.preventDefault();
    closeDialog();
  });
  renderPhase();
}

function renderPhase() {
  const idx = state.currentMissionIndex;
  $('route').innerHTML = names
    .map(
      (name, i) => `
    <span class="${i === idx ? 'here' : state.completedMissions[i] ? 'done' : ''}">
      <i>${state.completedMissions[i] ? '✓' : '0' + (i + 1)}</i> ${name}
    </span>`,
    )
    .join('');
  $('btn-pause').hidden = state.phase !== 'field';
  const stage = $('stage');
  stage.className = state.phase;
  if (state.phase === 'bus') renderBus(stage);
  else if (state.phase === 'field') renderField(stage);
  else if (state.phase === 'mission_result') renderResult(stage);
  else renderEnding(stage);
}

function seat(row: 0 | 1, col: number, readonly = false) {
  const o = state.formation[row][col];
  const empty = isAbsent(o);
  readonly ||= !!state.pendingDisciplinary;
  const selected = selectedBusSlot?.row === row && selectedBusSlot.col === col;
  const role = job(o);
  const detail = empty ? status(o) : stats(o) + ' · ' + o.bio;
  const tone =
    o.role === '구호조' ? 'medic' : o.role === '말년' ? 'veteran' : o.role === '채증조' ? 'radio' : '';
  const badge = o.rage >= o.fear ? ['분노', o.rage, 'anger'] : ['공포', o.fear, 'fear'];
  return `
    <button class="seat ${tone} ${empty ? 'empty' : ''}" data-slot="${row},${col}" aria-pressed="${selected}"
      title="${o.name} · ${detail}" aria-label="${row ? '후열' : '전열'} ${col + 1}번 ${o.rank} ${o.name} ${detail}" ${readonly ? 'disabled' : ''}>
      <div class="member">
        <canvas data-face="${row},${col}" aria-hidden="true"></canvas>
        <span><b>${o.name}</b><small>${empty ? status(o) : o.rank}</small></span>
      </div>
      <span class="role">${empty ? '빈자리' : role}</span>
      ${empty || readonly ? '' : `<div class="seat-stats"><span>방패 <b>${Math.round(o.shieldHp)}</b></span><span class="${badge[2]}">${badge[0]} <b>${Math.round(Number(badge[1]))}</b></span></div>`}
    </button>`;
}

function formation(readonly = false) {
  return `<div class="seats">${([0, 1] as const)
    .map(
      (row) =>
        `<div class="row"><span class="row-label">${row ? '후열' : '전열'}</span>${state.formation[row].map((_, i) => seat(row, i, readonly)).join('')}</div>`,
    )
    .join('')}</div>`;
}

function coordinates(value: string): SlotCoord {
  const [row, col] = value.split(',').map(Number);
  return { row: row as 0 | 1, col };
}

function paintFaces(dawn = false) {
  document.querySelectorAll<HTMLCanvasElement>('[data-face]').forEach((canvas) => {
    const { row, col } = coordinates(canvas.dataset.face!);
    portrait(canvas, state.formation[row][col], dawn);
  });
}

function selectedOfficer() {
  if (!selectedBusSlot) return null;
  return state.formation[selectedBusSlot.row][selectedBusSlot.col];
}

function renderBus(stage: HTMLElement) {
  const idx = state.currentMissionIndex;
  const def = MISSIONS[idx];
  const ap = state.maintenanceAp;
  const selected = selectedOfficer();
  const person = selected && !isAbsent(selected) ? selected : null;
  const pending = state.pendingDisciplinary;
  const frontHelp = !isMedicActiveInRear(state.formation)
    ? '구호조를 후열에 배치하면 처치가 빨라집니다.'
    : !isRecorderActiveInRear(state.formation)
      ? '채증조를 후열에 배치하면 인파 경보가 빨라집니다.'
      : '후열 구호조는 응급처치, 채증조는 인파 경보를 앞당깁니다.';
  const actions = [
    ['calm_rookie', 'calm', '호흡 맞추기', '공포 −45'],
    ['warn_senior', 'warn', '개별 면담', '분노 −45'],
    ['spare_shield', 'shield', '방패 교체', '내구도 100'],
    ['water_ration', 'water', '생수 배급', '전원 체력 +35'],
  ] as const;
  let footnote = frontHelp;
  if (selected && selectedBusSlot) {
    const calm = hasAdjacentMalnyeon(state.formation, selectedBusSlot.row, selectedBusSlot.col);
    footnote = isAbsent(selected)
      ? selected.name + ' · ' + status(selected) + ' · 다른 대원으로 빈자리를 채울 수 있습니다.'
      : selected.name + '   /   ' + stats(selected) + (calm ? '   ·   말년 옆에서 공포 감소' : '');
  } else if (state.commandDelaySec) {
    footnote = '감찰 보고로 이번 출동의 지시가 0.26초 늦게 전달됩니다.';
  } else if (state.disciplinaryWarnings) {
    footnote = '감찰 경고 1회 · 다시 묵인하면 지휘권을 잃습니다.';
  }
  stage.innerHTML = `
    <section class="cabin">
      <div class="hero">
        <canvas id="bus-canvas" aria-label="${names[idx]} 빗길에 정차한 전경버스"></canvas>
        <div class="title"><span class="locator"><i></i> ${def.timeLabel} &nbsp; ${names[idx]}</span>
          <h1>닭장차와<br><em>방패벽</em></h1>
        </div>
      </div>
      <div class="manifest">
        <div class="labelled">
          <h2>탑승 대원 <em>${getAllOfficers(state).length}명</em></h2>
          <small>${icon('swap', 15)} 두 명 선택 시 자리 교대</small>
        </div>
        ${formation()}
        <div id="bus-note" role="status">${icon('wave', 17)}${footnote}</div>
      </div>
    </section>
    <aside class="brief">
      <div class="dispatch">
        <div class="eyebrow">${icon('pin', 16)} ${locations[idx]} <small>${def.code}</small></div>
        <h2>${tasks[idx]}</h2>
        <p>${briefing[idx]}</p>
        <div class="first-steps">
          <span><kbd>WASD</kbd> 노란 구조 신호에 접근</span>
          <span><kbd>Space</kbd> 초록색이 되면 구조</span>
          <span><kbd>마우스</kbd> 위쪽 사선으로 압력 흘리기</span>
        </div>
      </div>
      ${
        pending
          ? `
        <section class="prep incident">
          <h2>감찰 무전</h2>
          <p>${pending.officerName} 대원이 방패로 가격한 장면이 촬영됐습니다.</p>
          <button id="btn-dilemma-report">감찰 보고 <small>영창 · 다음 출동 지시 0.26초 지연</small></button>
          <button id="btn-dilemma-cover">묵인 <small>감찰 경고 +1 · 누적 2회 해임</small></button>
        </section>`
          : `
        <section class="prep">
          <div class="labelled"><h2>출동 전 정비</h2>
            <div class="tokens">${Array.from({ length: 3 }, (_, i) => `<i class="${ap > i ? 'live' : ''}"></i>`).join('')} ${ap}회 남음</div>
          </div>
          <p>${person ? person.name + ' 선택 · 다시 누르면 해제' : ap ? '선택하지 않으면 정비가 필요한 대원부터 배정합니다.' : '정비 완료'}</p>
          <div class="supplies">${actions
            .map(
              ([type, sign, label, desc]) => `
            <button data-maint="${type}" ${!ap ? 'disabled' : ''}>
              ${icon(sign, 19)}<b>${label}</b><small>${desc}</small>
            </button>`,
            )
            .join('')}
          </div>
        </section>
        <button id="btn-deploy" class="primary">현장 출동 <span>Enter ${icon('enter', 16)}</span></button>`
      }
    </aside>`;
  paintFaces();
  renderBusCanvas($('bus-canvas'), performance.now() / 1000);
  if (pending && idx === 2 && state.completedMissions[2]) {
    stage.querySelector('.dispatch')!.innerHTML = '<div class="eyebrow">마지막 출동</div><h2>귀대 전 보고</h2>';
    $('btn-dilemma-report').querySelector('small')!.textContent = '영창 회부';
  }
}

function selectSeat(value: string) {
  const clicked = coordinates(value);
  let swapped = false;
  if (!selectedBusSlot) selectedBusSlot = clicked;
  else {
    swapped = swapFormationSlots(state, selectedBusSlot, clicked);
    selectedBusSlot = null;
  }
  audio.playUiClick(swapped ? 640 : 490);
  renderPhase();
  if (swapped) {
    logLine(state.busLogs[0]);
    $('btn-deploy')?.focus({ preventScroll: true });
    return;
  }
  $('stage').querySelector<HTMLButtonElement>(`[data-slot="${value}"]`)?.focus({ preventScroll: true });
}

function renderField(stage: HTMLElement) {
  const idx = state.currentMissionIndex;
  stage.innerHTML = `
    <section class="street">
      <canvas id="field-canvas" width="${ARENA_WIDTH}" height="${ARENA_HEIGHT}" aria-label="방패벽과 인파. 노란 신호에 접근해 초록색으로 변하면 Space로 구조."></canvas>
      <div id="radio"><b>${icon('wave', 17)} 무전</b><span id="hud-radio"></span></div>
    </section>
    <aside class="field-controls">
      <div class="readouts">
        <div class="labelled"><h2>${locations[idx]}</h2><time id="timer"></time></div>
        <div class="gauge"><span>압착 위험</span><div><i id="crush"></i></div><b id="crush-value"></b></div>
        <div class="gauge"><span>대열 결속</span><div><i id="cohesion"></i></div><b id="cohesion-value"></b></div>
        <div class="wall"><b id="angle"></b><span>사선 20~55° · Z / C 고정</span></div>
      </div>
      <div id="cue" role="status"><div class="labelled"><b id="cue-title"></b><small id="count"></small></div><span id="hint"></span></div>
      <div class="live">
        <div class="roster-head"><span>전열</span><span>방패</span><span>상태</span><span>후열</span></div>
        ${Array.from(
          { length: 6 },
          (_, i) => `
          <button data-fswap="${i}" id="pair-${i}" title="${i + 1}번 열 교대">
            <kbd>${i + 1}</kbd><b></b><span></span><span></span><small></small>
          </button>`,
        ).join('')}
      </div>
      <div class="field-actions">
        <button id="act-gate"><kbd>Space</kbd><span>구조</span></button>
        <button id="act-brace"><kbd>Shift</kbd><span>버티기</span></button>
        <button id="act-autoswap"><kbd>Q</kbd><span>교대</span></button>
        <button id="act-restrain"><kbd>E</kbd><span>제지</span></button>
      </div>
    </aside>`;
  const canvas = $<HTMLCanvasElement>('field-canvas');
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointermove', (event) => {
    if (dialogOpen) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    lockedAngle = 0;
    mouseAimX = ((event.clientX - rect.left) / rect.width) * ARENA_WIDTH;
    mouseAimY = ((event.clientY - rect.top) / rect.height) * ARENA_HEIGHT;
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 2) return;
    e.preventDefault();
    rightMouseBrace = true;
  });
  $('act-brace').addEventListener('pointerdown', () => {
    rightMouseBrace = true;
  });
  $('act-brace').addEventListener('contextmenu', (e) => e.preventDefault());
  updateFieldHud(state.field!);
  renderFieldCanvas(canvas, state, mouseAimX, mouseAimY);
}

function updateFieldHud(f: FieldState) {
  const hold = MISSIONS[f.missionIndex].holdDurationSec;
  $('timer').textContent = hold ? '교대 ' + elapsed(Math.ceil(Math.max(0, hold - f.elapsed))) : elapsed(f.elapsed);
  for (const [key, pct] of [
    ['crush', f.crushPressure],
    ['cohesion', f.cohesion],
  ] as const) {
    const value = Math.round(pct) + '%';
    $(key).style.width = value;
    $(key + '-value').textContent = value;
    $(key + '-value').classList.toggle('danger', key === 'crush' ? pct > 70 : pct < 30);
  }
  const degrees = Math.round(f.currentWallAngleDeg);
  const angled = degrees >= 20 && degrees <= 55;
  $('angle').textContent = (angled ? '흘리기 ' : degrees < 20 ? '정면 ' : '측면 ') + degrees + '°';
  $('angle').className = angled ? 'good' : 'amber';
  $('hud-radio').textContent = f.radioLog[0];
  $('count').textContent = `구조 ${f.rescuedCount} / ${f.totalTargets}`;
  const nearest = nearestCall(f);
  const ready = nearest && gateDistance(f, nearest) <= GATE_SNATCH_RANGE;
  const next = f.targets.find((t) => t.state === 'waiting');
  const rescueActive = f.targets.some((t) => t.state === 'pulling' || t.state === 'stabilizing');
  const urgent = state.formation[0].find((o) => o.berserkWarning || o.status === 'panic');
  const warning = state.formation[0].find((o) => isAbsent(o) || o.shieldHp < 22 || o.fear > 75 || o.rage > 75);
  const cue = (title: string, desc: string, level = '') => {
    $('cue-title').textContent = title;
    $('hint').textContent = desc;
    $('cue').className = level;
  };
  if (f.outOfBoundsTimer > 0 && f.fy > 548)
    cue('방어선 이탈', 'W로 전진 · ' + (5 - f.outOfBoundsTimer).toFixed(1) + '초 남음', 'urgent');
  else if (urgent?.berserkWarning)
    cue(urgent.name + ' 폭주 직전 · ' + urgent.berserkWarningTimer.toFixed(1) + '초', 'E로 제지', 'urgent');
  else if (urgent) cue(urgent.name + ' ' + status(urgent), 'E로 진정시키거나 Q로 교대', 'urgent');
  else if (f.surgeTelegraphTimer > 0)
    cue(
      '인파 쇄도 · ' + f.surgeTelegraphTimer.toFixed(1) + '초',
      f.isBracing
        ? '충돌할 때까지 유지'
        : f.surgeTelegraphTimer <= JUST_BRACE_WINDOW
          ? '지금 우클릭 또는 Shift!'
          : '푸른빛에 맞춰 우클릭 또는 Shift',
      'urgent',
    );
  else if (ready) cue('구조 가능', 'Space로 방패 열기', 'ready');
  else if (rescueActive) cue('후열 응급처치', '방패를 닫고 대열 유지', 'ready');
  else if (f.missionIndex === 1 && f.rescuedCount === f.totalTargets)
    cue('버스로 복귀', f.cohesion < 20 ? '결속 20%까지 회복' : 'S로 아래쪽 승차선까지 이동', 'ready');
  else if (nearest) cue(nearest.label, 'WASD로 노란 원에 접근 · 초록색에 Space', 'target');
  else if (!angled) cue('인파 흘리기', '마우스를 대각선 위로 · Z / C로 고정', 'target');
  else if (warning) cue('교대 필요', warning.name + ' · Q 또는 열 번호로 교대', 'target');
  else if (next) cue('다음 구조 신호', Math.ceil(next.emergesAt - f.elapsed) + '초 뒤 · 지금은 사선 유지');
  else cue('교대까지 버티기', '노란 선 위에서 대열 유지');
  const updateAction = (id: string, value: string, active = false) => {
    const button = $(id);
    button.lastElementChild!.textContent = value;
    button.classList.toggle('lit', active);
  };
  const cooldown = (sec: number, label: string) => (sec > 0 ? sec.toFixed(1) + '초' : label);
  updateAction(
    'act-brace',
    f.justDeflectFlash ? '분산 성공' : f.isBracing ? '버티는 중' : '버티기',
    f.isBracing || !!f.justDeflectFlash,
  );
  updateAction(
    'act-gate',
    f.gateOpenTimer ? '열림' : cooldown(f.gateCooldown, '구조'),
    !!ready || !!f.gateOpenTimer,
  );
  updateAction('act-autoswap', cooldown(f.swapCooldown, '교대'), !!warning);
  updateAction('act-restrain', cooldown(f.restrainCooldown, '제지'), !!urgent);
  for (let c = 0; c < 6; c++) {
    const [front, rear] = [state.formation[0][c], state.formation[1][c]];
    const pair = $('pair-' + c);
    pair.className = front.berserkWarning || front.status === 'panic' ? 'danger' : status(front) ? 'amber' : '';
    const message =
      status(front) ||
      (front.rage > front.fear ? '분노 ' + Math.round(front.rage) : '공포 ' + Math.round(front.fear));
    const cells = [
      isAbsent(front) ? '빈자리' : front.name,
      isAbsent(front) ? '—' : String(Math.round(front.shieldHp)),
      message,
      isAbsent(rear) ? '빈자리' : rear.name,
    ];
    cells.forEach((text, i) => {
      pair.children[i + 1].textContent = text;
    });
    pair.title = c + 1 + '번 교대 · ' + front.name + ' ' + (isAbsent(front) ? status(front) : stats(front));
  }
}

function savePhoto(f: FieldState) {
  if (snapshots[f.missionIndex]) return;
  const street = document.createElement('canvas');
  renderFieldCanvas(street, state, mouseAimX, mouseAimY, true);
  const photo = document.createElement('canvas');
  photo.width = 540;
  photo.height = 300;
  const px = street.width / ARENA_WIDTH;
  const x = Math.min(ARENA_WIDTH - 340, Math.max(0, f.fx - 170));
  const y = Math.min(ARENA_HEIGHT - 190, Math.max(0, f.fy - 125));
  photo.getContext('2d')!.drawImage(street, x * px, y * px, 340 * px, 190 * px, 0, 0, 540, 300);
  snapshots[f.missionIndex] = photo.toDataURL('image/jpeg', 0.86);
}

function photo(idx: number) {
  const data = snapshots[idx];
  if (!data) return '';
  return `<figure><img src="${data}" alt="${locations[idx]}에서 구조하는 순간"><figcaption>${MISSIONS[idx].timeLabel} &nbsp; ${locations[idx]}</figcaption></figure>`;
}

function renderResult(stage: HTMLElement) {
  const f = state.field!;
  const win = f.outcome === 'victory';
  const started = getAllOfficers(deployment);
  const lost = state.formation.flat().filter((o) => isAbsent(o) && started.some((p) => p.id === o.id));
  const image = snapshots[f.missionIndex];
  const tip = win
    ? f.missionIndex === 0
      ? '셔터가 닫히기 전에 마지막 한 사람을 구조했습니다.'
      : '교차로를 건넌 세 사람이 버스에 올랐습니다.'
    : outcomeTips[f.outcome as keyof typeof outcomeTips];
  stage.innerHTML = `<section class="report">
    <div class="report-picture">${image ? photo(f.missionIndex) : '<canvas id="last-frame"></canvas>'}</div>
    <div>
      <div class="eyebrow">${MISSIONS[f.missionIndex].timeLabel} · ${locations[f.missionIndex]}</div>
      <h1>${win ? ['시민 네 명 구조', '1분대와 함께 복귀', '교대 부대 도착'][f.missionIndex] : '출동 중단'}</h1>
      ${win ? '' : `<h3 class="danger">${f.outcomeReason}</h3>`}<p>${f.missionIndex === 2 && win ? '광화문에 교대 부대가 도착했습니다.' : tip}</p>
      ${win && lost.length ? `<p class="amber">${lost.map((o) => o.name).join(', ')} 부상 후송</p>` : ''}
      ${state.pendingDisciplinary && win ? `<p class="amber">${state.pendingDisciplinary.officerName}의 대열 이탈을 보고해야 합니다.</p>` : ''}
      <div class="choices">
        <button id="btn-result-next" class="primary">${win ? '버스 복귀' : '다시 도전'} <span>Enter ${icon('enter')}</span></button>
        ${win ? '' : '<button id="btn-reboard">버스에서 재편성</button>'}
      </div>
    </div>
  </section>`;
  if (!image) renderFieldCanvas($('last-frame'), state, mouseAimX, mouseAimY, true);
}

function renderEnding(stage: HTMLElement) {
  const absent = state.formation.flat().filter(isAbsent);
  const dismissed = state.phase === 'campaign_defeat';
  if (!dismissed) audio.speak('home');
  const story = absent.length
    ? `전역하고 한참 지난 뒤에도, 버스를 타면 먼저 빈자리를 세곤 했다. 새벽에 돌아오는 차 안에서 ${absent.map((o) => o.name).join(', ')}의 자리가 비어 있었다.`
    : '제대한 지 한참 지난 어느 장마철, 버스에서 잠든 청년을 봤다. 그날 아침 서로의 어깨에 기대 잠들었던 얼굴들이 떠올랐다.';
  stage.innerHTML = `<section class="ending">
    <div class="ending-top">
      <div class="hero"><canvas id="bus-canvas" aria-label="귀대하는 전경버스"></canvas>
        <div class="title"><span class="locator">${dismissed ? '지휘권 회수' : '05:30 · 귀대'}</span><h1>${dismissed ? '마지막<br>보고' : '아침의<br>버스'}</h1></div>
      </div>
      <div class="memory"><div class="eyebrow">${dismissed ? '전역 후' : '“방석모 벗어.”'}</div><p>${dismissed ? '보고서에서 두 번 이름을 지웠다. 다음 날 명단에서 지워진 건 내 이름이었다.' : story}</p>
        <button id="btn-restart-campaign">${icon('retry')} 처음부터</button>
      </div>
    </div>
    <div class="album"><div><h2>그날의 보도사진</h2><div class="prints">${snapshots.map((_, i) => photo(i)).join('')}</div></div>
      <div><h2>귀대 버스</h2>${formation(true)}</div></div>
  </section>`;
  paintFaces(true);
  renderBusCanvas($('bus-canvas'), 0, true);
}

function clearInputs() {
  keysDown.clear();
  rightMouseBrace = sprintBackActive = false;
  lastBackTapAt = -Infinity;
  stepBudget = 0;
}

function deploy(retry = false) {
  if (retry) state = structuredClone(deployment);
  if (state.phase !== 'bus' || state.pendingDisciplinary) return;
  deployment = structuredClone(state);
  snapshots.length = state.currentMissionIndex;
  selectedBusSlot = null;
  clearInputs();
  lockedAngle = 0;
  mouseAimX = ARENA_WIDTH / 2;
  mouseAimY = 140;
  audio.playUiClick(660);
  audio.speak('depart');
  startMission(state);
  lastFrameMs = performance.now();
  renderPhase();
}

function proceed() {
  if (state.phase !== 'mission_result') return;
  if (state.field?.outcome !== 'victory') return deploy(true);
  proceedAfterMissionResult(state);
  state.field = null;
  boarding = structuredClone(state);
  renderPhase();
}

function reboard() {
  audio.silenceVoices();
  clearInputs();
  state = structuredClone(boarding);
  snapshots.length = state.currentMissionIndex;
  selectedBusSlot = null;
  renderPhase();
}

function openDialog(help: boolean) {
  if (dialogOpen) return;
  clearInputs();
  dialogOpen = true;
  audio.pause();
  const dialog = $<HTMLDialogElement>('modal');
  const playing = state.phase === 'field';
  dialog.innerHTML = `
    <div class="labelled"><h2 id="dialog-title">${help ? '방패벽 조작법' : '일시정지'}</h2>
      <button id="close" aria-label="닫기">${icon('close')}</button></div>
    ${
      help
        ? `<dl>
      <dt>W A S D</dt><dd>이동 · S를 두 번 누르면 급히 후퇴하며 결속이 떨어집니다.</dd>
      <dt>마우스</dt><dd>커서 쪽으로 방패를 돌립니다. 위쪽으로 20~55° 기울이면 인파가 옆으로 빠집니다. Z / C로 좌우 35°에 고정합니다.</dd>
      <dt>Space</dt><dd>노란 원에 다가가 초록색으로 바뀔 때 누르세요. 방패가 1.1초 동안 열립니다.</dd>
      <dt>우클릭 · Shift</dt><dd>누르는 동안 체력을 소모합니다. 충돌 0.35초 전 푸른빛에 맞추면 체력을 회복합니다.</dd>
      <dt>Q · 1~6</dt><dd>가장 위험한 대원이나 지정한 열을 교대합니다. 방패가 깨진 채 큰 충격을 받으면 후송됩니다.</dd>
      <dt>E</dt><dd>호루라기로 공황에 빠진 대원을 진정시키고 폭주 직전의 고참을 제지합니다.</dd>
      <dt>Esc · M</dt><dd>일시정지 · 소리 전환</dd>
    </dl><p>압착 위험 100%, 결속 0%, 대원 폭주 3회 중 하나에 해당하면 출동이 중단됩니다.</p>`
        : `<p>${locations[state.currentMissionIndex]} · ${tasks[state.currentMissionIndex]}</p>`
    }
    <div class="choices"><button class="primary" id="resume">${playing ? '이어하기' : '닫기'}<span>Esc</span></button>
      ${playing ? '<button id="retry">이번 출동 다시</button><button id="btn-reboard">버스에서 재편성</button>' : ''}</div>`;
  dialog.showModal();
}

function closeDialog() {
  if (!dialogOpen) return;
  $('modal').innerHTML = '';
  $<HTMLDialogElement>('modal').close();
  dialogOpen = false;
  lastFrameMs = performance.now();
  audio.init();
}

function toggleMute() {
  if (!dialogOpen) audio.init();
  const muted = audio.toggleMute();
  $('btn-mute').innerHTML = icon(muted ? 'mute' : 'sound');
  $('btn-mute').setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
}

appRoot.addEventListener('click', (event) => {
  const button = (event.target as Element).closest('button');
  if (!button || button.disabled) return;
  const id = button.id;
  const { slot, maint, fswap } = button.dataset;
  if (dialogOpen) {
    closeDialog();
    if (id === 'retry') deploy(true);
    if (id === 'btn-reboard') reboard();
    return;
  }
  if (id === 'btn-mute') return toggleMute();
  if (id === 'btn-guide' || id === 'btn-pause') return openDialog(id === 'btn-guide');
  audio.init();
  if (id === 'btn-deploy') return deploy();
  if (id === 'btn-result-next') return proceed();
  if (id === 'btn-reboard') return reboard();
  if (id === 'btn-restart-campaign') {
    boarding = createCampaignState();
    reboard();
    return;
  }
  if (state.phase === 'bus') {
    if (state.pendingDisciplinary && !id.startsWith('btn-dilemma-')) return;
    if (id.startsWith('btn-dilemma-')) {
      resolveDisciplinaryChoice(state, id === 'btn-dilemma-report' ? 'report' : 'cover');
      boarding = structuredClone(state);
      renderPhase();
    }
    if (slot) return selectSeat(slot);
    if (maint) {
      const person = selectedOfficer();
      const result = applyMaintenanceAction(
        state,
        maint as MaintenanceActionType,
        person && isAbsent(person) ? null : selectedBusSlot,
      );
      if (!result.ok) return;
      audio.playSupply();
      if (result.voice) audio.speak(result.voice);
      selectedBusSlot = null;
      renderPhase();
      logLine(result.message);
    }
    return;
  }
  if (state.phase !== 'field') return;
  if (fswap) swapColumnInField(state, Number(fswap));
  if (id === 'act-gate') triggerShieldGate(state);
  if (id === 'act-autoswap') autoSwapEndangeredColumn(state);
  if (id === 'act-restrain') triggerRestrainWhistle(state);
  button.blur();
});

// Physical key codes work in both English and Korean keyboard layouts.
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.code;
  if (key === 'KeyM' && !e.repeat) return toggleMute();
  if (dialogOpen) {
    if (key === 'KeyP' && !e.repeat) closeDialog();
    return;
  }
  if ((key === 'Escape' || key === 'KeyP') && state.phase === 'field' && !e.repeat) {
    e.preventDefault();
    openDialog(false);
    return;
  }
  if (key === 'Slash' && !e.repeat) {
    e.preventDefault();
    openDialog(true);
    return;
  }
  if (key === 'Enter' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) {
    e.preventDefault();
    if (e.repeat) return;
    audio.init();
    if (state.phase === 'bus') deploy();
    else if (state.phase === 'mission_result') proceed();
    return;
  }
  if (state.phase !== 'field') return;
  if (key === 'Space' || key.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  if (key === 'KeyS' || key === 'ArrowDown') {
    const now = performance.now();
    sprintBackActive = now - lastBackTapAt < 260;
    lastBackTapAt = now;
  }
  keysDown.add(key);
  if (key === 'Space') triggerShieldGate(state);
  else if (key === 'KeyQ') autoSwapEndangeredColumn(state);
  else if (key === 'KeyE') triggerRestrainWhistle(state);
  else if (key === 'KeyZ' || key === 'KeyC') lockedAngle = key === 'KeyZ' ? -35 : 35;
  else if (/^Digit[1-6]$/.test(key)) swapColumnInField(state, Number(key.slice(-1)) - 1);
});
window.addEventListener('keyup', (event) => {
  keysDown.delete(event.code);
  if (event.code === 'KeyS' || event.code === 'ArrowDown') sprintBackActive = false;
});
window.addEventListener('pointerup', () => {
  rightMouseBrace = false;
});
window.addEventListener('pointercancel', () => {
  rightMouseBrace = false;
});
window.addEventListener('blur', () => {
  clearInputs();
  if (state.phase === 'field') openDialog(false);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.phase === 'field') openDialog(false);
});

function readFieldInput(field: FieldState): FieldInput {
  if (lockedAngle) {
    const a = (lockedAngle * Math.PI) / 180;
    mouseAimX = field.fx + Math.sin(a) * 150;
    mouseAimY = field.fy - Math.cos(a) * 150;
  }
  const held = (a: string, b: string) => Number(keysDown.has(a) || keysDown.has(b));
  const moveX = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
  const moveY = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
  return {
    moveX,
    moveY,
    aimX: mouseAimX,
    aimY: mouseAimY,
    braceHeld: rightMouseBrace || !!held('ShiftLeft', 'ShiftRight'),
    sprintBack: sprintBackActive && moveY > 0,
  };
}

// Fixed 60 Hz contacts and commands at any display refresh rate.
function tick(now: number) {
  const delta = Math.max(0, Math.min(0.15, (now - lastFrameMs) / 1000));
  lastFrameMs = now;
  if (!dialogOpen && state.phase === 'field' && state.field) {
    const field = state.field;
    stepBudget += delta;
    while (stepBudget >= 1 / 60 && field.outcome === 'ongoing') {
      stepField(state, readFieldInput(field), 1 / 60);
      stepBudget -= 1 / 60;
    }
    if (
      !snapshots[field.missionIndex] &&
      (field.rescuedCount > 0 || field.targets.some((t) => t.state === 'pulling' && t.pullProgress > 0.25))
    )
      savePhoto(field);
    audio.consumeEvents(state.soundEvents);
    if (field.outcome !== 'ongoing') {
      clearInputs();
      audio.setAmbience('bus');
      audio.silenceVoices();
      renderPhase();
    } else {
      renderFieldCanvas($('field-canvas'), state, mouseAimX, mouseAimY);
      if (now - lastHudMs >= 65) {
        lastHudMs = now;
        audio.setAmbience(
          'field',
          field.crushPressure,
          field.crowdFrenzyTimer > 0,
          MISSIONS[field.missionIndex].rainIntensity,
        );
        updateFieldHud(field);
      }
    }
  } else if (!dialogOpen && state.phase === 'bus' && now - lastBusMs > 40) {
    lastBusMs = now;
    renderBusCanvas($('bus-canvas'), now / 1000);
    audio.setAmbience('bus');
  }
  requestAnimationFrame(tick);
}

buildShell();
requestAnimationFrame(tick);
