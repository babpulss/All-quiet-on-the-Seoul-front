import { HybridAudioEngine } from './audio';
import { VIRTUAL_H, VIRTUAL_W, hitTestMacroCanvas, renderGameCanvas } from './render';
import {
  clamp,
  createDefaultMicroInput,
  createInitialState,
  cycleSectorDoctrine,
  deploySquadToSector,
  extractSquadToBus,
  formatClockTime,
  getAverageSquadStamina,
  incidentSeconds,
  getOperationalSquadCount,
  moveBarricadeBus,
  persuadeHQDeferWaterCannon,
  setSectorDoctrine,
  stepGame,
} from './sim';
import {
  BUS_LABELS,
  BusPosition,
  DOCTRINE_DESC,
  DOCTRINE_LABELS,
  Doctrine,
  GameState,
  SECTOR_ORDER,
  SectorId,
} from './types';

function bootstrap(): void {
  const app = document.getElementById('app');
  if (!app) return;

  const audio = new HybridAudioEngine();
  let state: GameState = createInitialState();
  state.paused = true; // Start paused on tactical briefing overlay until player clicks start or presses Enter/Space
  let briefingOpen = true;
  let lastSeenRadioId = state.radioLog[0]?.id ?? 0;
  let lastJustDeflectCount = 0;

  const keysDown = new Set<string>();
  const pendingInput = createDefaultMicroInput();

  app.innerHTML = `
    <section id="briefing-modal">
      <nav><a class="back-link" href="../index.html">← 실험실</a><b>기동 3중대  /  서울 세종로</b></nav>
      <div class="intro">
        <div class="dateline">2008. 06. 10　20:30 — 21:00</div>
        <h1>지휘차와<br><em>아스팔트</em></h1>
        <p>교대까지 5분. 세 구역의 인파를 분산하고<br>대원 12명과 함께 고립된 사람들을 구하세요.</p>
        <button id="btn-start-op" type="button" class="primary">작전 시작 <kbd>Enter</kbd><span>→</span></button>
      </div>
      <div class="briefing-steps">
        <div><b>01</b><span><strong>지휘차</strong>서측에 사선 유도를 지시하세요.</span></div>
        <div><b>02</b><span><strong>현장 출동</strong>경보가 울리면 구역 번호(1~3)를 누르세요.</span></div>
        <div><b>03</b><span><strong>살수 저지</strong>본부 압박이 100%가 되기 전에 H로 보류를 요청하세요.</span></div>
      </div>
    </section>

    <div id="operation" class="hidden">
      <header class="topbar">
        <a class="back-link" href="../index.html" title="실험실로 돌아가기">← 실험실</a>
        <div class="clock-box"><b id="clock-time">20:30:00</b><span id="act-badge"></span></div>
        <div class="clock-progress"><span id="mode-badge"></span><span>21:00 교대</span>
          <div class="track"><i id="completion"></i></div>
        </div>
        <div class="injury-box"><span>부상 인원</span><b id="injury-readout"></b></div>
        <div id="hq" title="본부 압박이 100%에 도달하면 살수가 시작됩니다.">
          <span>본부 압박</span><b id="hq-pct">18%</b>
          <div class="track"><i id="hq-bar-fill"></i></div>
        </div>
        <button id="btn-hq-defer" type="button" title="보고서 1건으로 압박을 28%p 낮추고 18초간 살수를 보류합니다.">
          <kbd>H</kbd> 살수 보류 <span id="calm-badge"></span>
        </button>
        <div class="tools">
          <button id="btn-speed" type="button" title="지휘차 시간 배속">1×</button>
          <button id="btn-mute" type="button" title="음소거 전환 (M)">소리 켬</button>
          <button id="btn-pause" type="button" title="일시정지와 도움말 (Esc 또는 P)">Ⅱ 일시정지</button>
        </div>
      </header>
      <main class="main-stage">
        <div class="canvas-panel">
          <canvas id="tactical-canvas" aria-label="세종로 작전 지도와 4소대 현장"></canvas>
        </div>
        <aside class="command-sidebar">
          <div id="macro-deck">
            <div class="advice"><strong id="advice-title"></strong><span id="advice"></span></div>
            <div id="sector-cards-container"></div>
            <section class="bus-control-card">
              <div class="sec-head"><strong><kbd>B</kbd> 차벽 301호</strong><span id="bus-status-tag"></span></div>
              <div class="bus-btn-row">
                <button id="bus-btn-wc" type="button" title="서측 인파의 55%를 중앙으로 우회">서측 우회</button>
                <button id="bus-btn-open" type="button" title="차벽을 후방으로 빼 양쪽 퇴로 개방">후방 개방</button>
                <button id="bus-btn-ce" type="button" title="동측 인파의 55%를 중앙으로 우회">동측 우회</button>
              </div>
            </section>
          </div>
          <div id="micro-sidebar-card" class="hidden">
            <div class="sec-head"><strong id="micro-sec-title"></strong><span id="micro-squad-count"></span></div>
            <div class="advice" id="micro-goal"><strong id="micro-fp-title"></strong><span id="micro-fp-box"></span></div>
            <div class="micro-quick-actions">
              <button id="btn-side-snatch" type="button"><kbd>Space</kbd> 구조</button>
              <button id="btn-side-restrain" type="button"><kbd>E</kbd> 제지 · 진정</button>
            </div>
            <div id="earpiece-strip">
              <strong>소대 무전</strong> <span>1~3 / F1~F3 지시 변경</span>
              <button id="ear-west" type="button"></button>
              <button id="ear-center" type="button"></button>
              <button id="ear-east" type="button"></button>
            </div>
            <div class="micro-controls">
              <span><kbd>WASD</kbd> / 방향키</span><b>대열 이동</b>
              <span>마우스 이동</span><b>방패 각도</b>
              <span><kbd>Shift</kbd> / 우클릭</span><b>방패 결속</b>
            </div>
            <button id="btn-side-extract" type="button"></button>
          </div>
        </aside>
      </main>
      <footer><button id="radio-banner" type="button" title="무전 기록과 조작법 보기">
        <span class="signal" aria-hidden="true"></span><strong id="radio-speaker"></strong>
        <span id="radio-text"></span><span id="order-hint"></span><span class="history">무전 기록  ↗</span>
      </button></footer>
    </div>
    <div id="pause-modal" class="overlay-modal hidden" role="dialog" aria-modal="true" aria-label="일시정지">
      <section class="pause-card">
        <h2>일시정지</h2><p>본부 압박이 100%에 도달하면 살수가 시작됩니다. 시민 12명 또는 대원 7명이 다쳐도 작전이 끝납니다.</p>
        <div class="guides">
          <section><h3>지휘차</h3>
            <p><kbd>1~3</kbd> 출동　<kbd>F1~F3</kbd> 소대 지시 변경</p>
            <p>전열 고수로 통제선을 회복하고 사선 유도로 인파를 분산합니다. 압착이 높으면 잠시 통로를 여세요.</p>
            <p><kbd>B</kbd> 차벽으로 인파의 55%를 중앙으로 돌립니다. 귀가가 시작되면 후방을 여세요.</p>
            <p><kbd>H</kbd> 보고서 1건으로 압박 28%p 감소, 살수 18초 보류.</p>
          </section>
          <section><h3>현장</h3>
            <p><kbd>WASD</kbd> 이동</p>
            <p>마우스로 방패를 기울이고 인파와 닿기 직전 <kbd>Shift</kbd>로 결속하세요.</p>
            <p><kbd>Space</kbd> 구조 후 아래쪽 구호소로 이동<br><kbd>E</kbd> 고참 제지 또는 대열 진정</p>
            <p><kbd>1~3 / F1~F3</kbd> 무전　<kbd>Tab</kbd> 복귀</p>
          </section>
        </div>
        <h3>무전 기록</h3><div id="radio-log-list"></div>
        <div class="modal-actions">
          <a class="back-link" href="../index.html">← 실험실</a>
          <button id="btn-reset" type="button">다시 시작</button>
          <button id="btn-resume" class="primary" type="button">계속하기 <kbd>Esc</kbd></button>
        </div>
      </section>
    </div>
            <!-- Debrief Newspaper Modal -->
        <div id="debrief-modal" class="overlay-modal hidden">
          <div class="modal-card newspaper-card">
            <div class="news-header">
              <span id="news-edition">서울조간 · 2008년 6월 11일 호외</span>
              <span id="news-grade" class="news-grade"></span>
            </div>
            <h2 id="news-headline" class="news-headline"></h2>
            <p id="news-subhead" class="news-subhead"></p>
            <div id="news-body" class="news-body"></div>

            <div class="debrief-columns">
              <div class="debrief-box">
                <h4>지휘차</h4>
                <ul id="debrief-macro-list"></ul>
              </div>
              <div class="debrief-box">
                <h4>4소대</h4>
                <ul id="debrief-micro-list"></ul>
              </div>
            </div>

            <div class="roster-section">
              <h4>직할분대 12명</h4>
              <div id="debrief-roster-grid" class="roster-grid"></div>
            </div>

            <div class="modal-actions">
              <a class="back-link" href="../index.html">← 실험실</a><button id="btn-restart-op" class="btn-primary-lg" type="button">다시 시작  ↻</button>
            </div>
          </div>
        </div>
  `;

  // Build stable Sector Command Cards inside #sector-cards-container
  const sectorCardsContainer = document.getElementById('sector-cards-container')!;
  interface SectorCardRefs {
    root: HTMLDivElement;
    crushText: HTMLElement;
    crushFill: HTMLElement;
    metaText: HTMLElement;
    docBtns: Record<Doctrine, HTMLButtonElement>;
    deployBtn: HTMLButtonElement;
  }
  const sectorCardRefs = {} as Record<SectorId, SectorCardRefs>;

  for (const id of SECTOR_ORDER) {
    const sec = state.sectors[id];
    const card = document.createElement('div');
    card.className = 'sector-card';
    card.innerHTML = `
      <div class="sec-head">
        <strong>${sec.name}</strong>
        <span class="crush-num" data-role="crush-txt">압착 0%</span>
        <button type="button" class="btn-deploy" data-role="deploy"></button>
      </div>
      <div class="track"><i data-role="crush-fill"></i></div>
      <div class="sec-meta" data-role="meta-txt"></div>
      <div class="doc-btn-group">
        <button type="button" data-doc="hold" title="${DOCTRINE_DESC.hold}">전열 고수</button>
        <button type="button" data-doc="deflect" title="${DOCTRINE_DESC.deflect}">사선 유도</button>
        <button type="button" data-doc="open" title="${DOCTRINE_DESC.open}">통로 개방</button>
      </div>
    `;
    sectorCardsContainer.appendChild(card);

    const docBtns = {
      hold: card.querySelector('[data-doc="hold"]') as HTMLButtonElement,
      deflect: card.querySelector('[data-doc="deflect"]') as HTMLButtonElement,
      open: card.querySelector('[data-doc="open"]') as HTMLButtonElement,
    };

    for (const d of ['hold', 'deflect', 'open'] as Doctrine[]) {
      docBtns[d].addEventListener('click', () => {
        audio.init();
        if (setSectorDoctrine(state, id, d, state.mode === 'micro')) {
          audio.playMapClick(false);
        }
      });
    }

    const deployBtn = card.querySelector('[data-role="deploy"]') as HTMLButtonElement;
    deployBtn.addEventListener('click', () => {
      audio.init();
      deploy(id);
    });

    sectorCardRefs[id] = {
      root: card,
      crushText: card.querySelector('[data-role="crush-txt"]') as HTMLElement,
      crushFill: card.querySelector('[data-role="crush-fill"]') as HTMLElement,
      metaText: card.querySelector('[data-role="meta-txt"]') as HTMLElement,
      docBtns,
      deployBtn,
    };
  }

  // Grab static DOM references
  const canvas = document.getElementById('tactical-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const clockTimeEl = document.getElementById('clock-time')!;
  const actBadgeEl = document.getElementById('act-badge')!;
  const modeBadgeEl = document.getElementById('mode-badge')!;
  const radioBannerEl = document.getElementById('radio-banner')!;
  const radioSpeakerEl = document.getElementById('radio-speaker')!;
  const orderHintEl = document.getElementById('order-hint')!;
  const radioTextEl = document.getElementById('radio-text')!;
  const hqPctEl = document.getElementById('hq-pct')!;
  const hqBarFillEl = document.getElementById('hq-bar-fill')!;
  const btnHqDefer = document.getElementById('btn-hq-defer') as HTMLButtonElement;
  const calmBadgeEl = document.getElementById('calm-badge')!;
  const injuryReadoutEl = document.getElementById('injury-readout')!;
  const btnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
  const btnMute = document.getElementById('btn-mute') as HTMLButtonElement;

  const earBtns: Record<SectorId, HTMLButtonElement> = {
    west: document.getElementById('ear-west') as HTMLButtonElement,
    center: document.getElementById('ear-center') as HTMLButtonElement,
    east: document.getElementById('ear-east') as HTMLButtonElement,
  };

  const macroDeck = document.getElementById('macro-deck')!;
  const microSidebarCard = document.getElementById('micro-sidebar-card')!;
  const microSecTitle = document.getElementById('micro-sec-title')!;
  const microSquadCount = document.getElementById('micro-squad-count')!;
  const microFpBox = document.getElementById('micro-fp-box')!;
  const btnSideSnatch = document.getElementById('btn-side-snatch') as HTMLButtonElement;
  const btnSideRestrain = document.getElementById('btn-side-restrain') as HTMLButtonElement;
  const btnSideExtract = document.getElementById('btn-side-extract') as HTMLButtonElement;

  const busStatusTag = document.getElementById('bus-status-tag')!;
  const busBtns: Record<BusPosition, HTMLButtonElement> = {
    west_center: document.getElementById('bus-btn-wc') as HTMLButtonElement,
    center_east: document.getElementById('bus-btn-ce') as HTMLButtonElement,
    rear_open: document.getElementById('bus-btn-open') as HTMLButtonElement,
  };

  const radioLogList = document.getElementById('radio-log-list')!;
  const briefingModal = document.getElementById('briefing-modal')!;
  const btnStartOp = document.getElementById('btn-start-op') as HTMLButtonElement;
  const debriefModal = document.getElementById('debrief-modal')!;
  const btnRestartOp = document.getElementById('btn-restart-op') as HTMLButtonElement;

  const pauseModal = document.getElementById('pause-modal')!;
  const btnResume = document.getElementById('btn-resume') as HTMLButtonElement;
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
  const operation = document.getElementById('operation')!;
  const coverScene = document.getElementById('cover-scene')!;
  const goalTitle = document.getElementById('micro-fp-title')!;
  const tipTitle = document.getElementById('advice-title')!;
  const tip = document.getElementById('advice')!;
  const completion = document.getElementById('completion')!;
  const mobile = window.matchMedia('(pointer:coarse)');
  let target: { x: number; y: number } | null = null;
  let rightButton = false;
  let lastTs = performance.now();
  let lastHud = 0;
  let debriefShown = false;
  let radioLogRenderedTopId = -1;

  function clearInput(): void {
    target = null;
    rightButton = false;
    keysDown.clear();
    Object.assign(pendingInput, createDefaultMicroInput());
  }

  function togglePause(): void {
    if (briefingOpen || state.outcome !== 'ongoing') return;
    clearInput();
    state.paused = !state.paused;
    audio.setPaused(state.paused);
    pauseModal.classList.toggle('hidden', !state.paused);
    operation.inert = state.paused;
    if (state.paused) btnResume.focus();
    lastTs = performance.now();
    syncHud();
  }

  function startOperation(): void {
    audio.init();
    audio.setPaused(false);
    audio.playMapClick(true);
    clearInput();
    if (!briefingOpen) state = createInitialState();
    briefingOpen = false;
    state.paused = false;
    lastSeenRadioId = state.radioLog[0]?.id ?? 0;
    lastJustDeflectCount = 0;
    radioLogRenderedTopId = -1;
    debriefShown = false;
    debriefModal.classList.add('hidden');
    briefingModal.classList.add('hidden');
    coverScene.classList.add('hidden');
    pauseModal.classList.add('hidden');
    operation.classList.remove('hidden');
    operation.inert = false;
    lastTs = performance.now();
    resizeCanvas();
    syncHud();
  }

  btnStartOp.addEventListener('click', startOperation);
  btnRestartOp.addEventListener('click', startOperation);
  document.getElementById('btn-reset')!.addEventListener('click', startOperation);
  btnPause.addEventListener('click', togglePause);
  radioBannerEl.addEventListener('click', togglePause);
  btnResume.addEventListener('click', togglePause);
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !state.paused) togglePause();
  });

  btnHqDefer.addEventListener('click', () => {
    audio.init();
    if (persuadeHQDeferWaterCannon(state)) {
      audio.playHotlineRing();
    }
  });

  btnSpeed.addEventListener('click', () => {
    audio.init();
    if (state.mode === 'macro' && !state.paused && state.outcome === 'ongoing') {
      state.timeScale = state.timeScale === 1 ? 2 : 1;
      audio.playMapClick(false);
    }
  });

  btnMute.addEventListener('click', () => {
    audio.init();
    const m = audio.toggleMute();
    btnMute.textContent = m ? '소리 끔' : '소리 켬';
  });

  for (const pos of ['west_center', 'center_east', 'rear_open'] as BusPosition[]) {
    busBtns[pos].addEventListener('click', () => {
      audio.init();
      if (moveBarricadeBus(state, pos)) {
        audio.playMapClick(true);
      }
    });
  }

  for (const id of SECTOR_ORDER) {
    earBtns[id].addEventListener('click', () => {
      audio.init();
      cycleSectorDoctrine(state, id, true);
      audio.playRadioSquelch(false);
    });
  }

  function handleReturnToBus(): void {
    audio.init();
    if (extractSquadToBus(state, true)) {
      clearInput();
      syncHud();
      audio.playMapClick(true);
    }
  }

  btnSideExtract.addEventListener('click', handleReturnToBus);

  btnSideSnatch.addEventListener('click', () => {
    audio.init();
    pendingInput.snatchJustPressed = true;
    audio.playShieldGate();
  });

  btnSideRestrain.addEventListener('click', () => {
    audio.init();
    pendingInput.restrainJustPressed = true;
    audio.playWhistle();
  });

  function resizeCanvas(): void {
    if (briefingOpen) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(480, Math.floor(rect.width * dpr));
    canvas.height = Math.max(300, Math.floor(rect.height * dpr));
    renderGameCanvas(ctx, canvas.width, canvas.height, state);
  }
  new ResizeObserver(resizeCanvas).observe(canvas);

  function toVirtualCoords(e: PointerEvent): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - rect.left) * VIRTUAL_W) / rect.width, 0, VIRTUAL_W),
      y: clamp(((e.clientY - rect.top) * VIRTUAL_H) / rect.height, 0, VIRTUAL_H),
    };
  }

  function brace(): void {
    if (!pendingInput.braceHeld) {
      pendingInput.braceJustPressed = true;
      audio.playShieldClash(false);
    }
    pendingInput.braceHeld = true;
  }

  function deploy(id: SectorId) {
    if (!deploySquadToSector(state, id)) return;
    clearInput();
    audio.playWhistle();
    syncHud();
  }

  canvas.addEventListener('pointermove', (e) => {
    if (state.paused || state.outcome !== 'ongoing') return;
    const v = toVirtualCoords(e);
    if (state.mode === 'macro') {
      canvas.style.cursor = hitTestMacroCanvas(v.x, v.y, state) ? 'pointer' : 'default';
      return;
    }
    if (e.pointerType === 'touch') {
      target = v;
    } else {
      pendingInput.aimX = v.x;
      pendingInput.aimY = v.y;
      pendingInput.hasMouseAim = true;
    }
    canvas.style.cursor = 'crosshair';
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (state.paused || state.outcome !== 'ongoing') return;
    const v = toVirtualCoords(e);
    if (state.mode === 'micro') {
      if (e.button === 2) {
        rightButton = true;
        brace();
      } else if (e.button === 0) {
        target = v;
        pendingInput.hasMouseAim = false;
      }
      return;
    }
    if (e.button !== 0 || state.transitionProgress > 0.08) return;
    const hit = hitTestMacroCanvas(v.x, v.y, state);
    if (hit?.kind === 'bus_slot' && hit.busPos) {
      if (moveBarricadeBus(state, hit.busPos)) audio.playMapClick(true);
    } else if (hit?.kind === 'sector_deploy' && hit.sectorId) deploy(hit.sectorId);
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button === 2) {
      rightButton = false;
      pendingInput.braceHeld = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.repeat) {
      if (/^(Space|Tab|Arrow|F[1-4])/.test(e.code)) e.preventDefault();
      return;
    }
    const code = e.code;
    if (briefingOpen) {
      if (code === 'Enter' || code === 'Space') {
        if (e.target instanceof HTMLAnchorElement) return;
        e.preventDefault();
        startOperation();
      }
      return;
    }
    if (state.outcome !== 'ongoing') return;
    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      togglePause();
      return;
    }
    if (state.paused) return;
    if (code === 'KeyM') return btnMute.click();
    if (code === 'Tab' && state.mode === 'micro') {
      e.preventDefault();
      handleReturnToBus();
      return;
    }

    const match = /^(Digit|Numpad|F)([1-3])$/.exec(code);
    if (match) {
      e.preventDefault();
      const sector = SECTOR_ORDER[Number(match[2]) - 1];
      if (state.mode === 'macro' && match[1] !== 'F') deploy(sector);
      else cycleSectorDoctrine(state, sector, state.mode === 'micro');
      return;
    }
    if (code === 'F4' || code === 'KeyH' || (state.mode === 'micro' && code === 'Digit4')) {
      e.preventDefault();
      btnHqDefer.click();
      return;
    }
    if (state.mode === 'macro') {
      if (code === 'KeyB') {
        const order: BusPosition[] = ['west_center', 'center_east', 'rear_open'];
        busBtns[order[(order.indexOf(state.bus.position) + 1) % order.length]].click();
      }
      return;
    }

    if (code === 'Space') {
      e.preventDefault();
      btnSideSnatch.click();
    } else if (code === 'KeyE') btnSideRestrain.click();
    else if (code === 'ShiftLeft' || code === 'ShiftRight') brace();
    else if (/^(Key[WASD]|Arrow)/.test(code)) {
      e.preventDefault();
      target = null;
    }
    keysDown.add(code);
  });
  window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
    if (e.code.startsWith('Shift')) {
      pendingInput.braceHeld = rightButton || keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
    }
  });

  function updateAdvice(): void {
    let title = '세 구역 압착 관리';
    let detail = '전열 고수로 통제선을 회복하고 사선 유도로 인파를 분산하세요.';
    const sectors = SECTOR_ORDER.map((id) => state.sectors[id]);
    const urgent = sectors
      .filter((s) => s.flashpoint)
      .sort((a, b) => incidentSeconds(a) - incidentSeconds(b))[0];
    const danger = sectors.find((s) => s.crushPressure >= 78);
    const retreat = sectors.find((s) => s.controlLine < 58 && s.doctrine === 'open');
    if (state.hq.escalation >= 75 && state.hq.deferTimer <= 0) {
      title = '본부 살수 임박';
      detail = state.fieldCalmEvidence
        ? 'H로 보고서 1건을 보내면 살수를 18초간 보류합니다.'
        : '현장 사건을 해결해 보고서를 확보하고 H로 살수를 보류하세요.';
    } else if (danger) {
      title = danger.name + ' 압착 위험';
      detail = '잠시 통로를 여세요. 통제선이 55% 미만이면 본부 압박이 오릅니다.';
    } else if (retreat) {
      title = retreat.platoonName + ' 통제선 후퇴';
      detail = '전열 고수로 통제선을 회복하세요. 55% 미만이면 본부 압박이 오릅니다.';
    } else if (urgent) {
      const fp = urgent.flashpoint!;
      title = `[${urgent.index + 1}] ${fp.title} · ${incidentSeconds(urgent)}초`;
      detail = fp.detail;
    } else if (state.elapsed < 12) {
      title = '1소대 · 서측 계단';
      detail =
        state.sectors.west.doctrine === 'hold'
          ? '서측에 사선 유도를 지시하면 인파가 중앙으로 분산됩니다.'
          : '경보가 울리면 지도에서 해당 구역을 눌러 4소대와 출동하세요.';
    } else if (state.act === 3) {
      title = '귀가 행렬 진입';
      detail = '차벽을 후방으로 옮겨 양쪽 퇴로를 열고 본부 압박을 확인하세요.';
    } else if (state.stats.flashpointsResolved) {
      title = `사건 ${state.stats.flashpointsResolved}건 해결 · 보고서 ${state.fieldCalmEvidence}건`;
      detail = '본부 압박이 높아지면 H로 살수를 보류하세요. 통제선은 55% 이상 유지하세요.';
    }
    tipTitle.textContent = title;
    tip.textContent = detail;
  }

  function syncHud(): void {
    clockTimeEl.textContent = formatClockTime(state.elapsed);
    actBadgeEl.textContent = ['초기 유입', '대열 합류', '귀가 행렬'][state.act - 1];
    completion.style.width = `${(state.elapsed / state.duration) * 100}%`;
    const field = state.mode === 'micro';
    modeBadgeEl.textContent = field ? '현장' : '지휘차';
    macroDeck.classList.toggle('hidden', field);
    microSidebarCard.classList.toggle('hidden', !field);
    btnSpeed.disabled = field;
    btnSpeed.textContent = `${state.timeScale}×`;

    // HQ Meter & Defer Button
    const hqVal = Math.round(state.hq.escalation);
    hqPctEl.textContent = `${hqVal}%`;
    hqBarFillEl.style.width = `${hqVal}%`;
    hqBarFillEl.className = hqVal >= 80 ? 'crit' : hqVal >= 55 ? 'warn' : '';
    calmBadgeEl.textContent =
      state.hq.deferTimer > 0
        ? `${Math.ceil(state.hq.deferTimer)}초`
        : `보고서 ${state.fieldCalmEvidence}`;
    btnHqDefer.disabled =
      state.fieldCalmEvidence < 1 || state.outcome !== 'ongoing' || state.hq.deferTimer > 0;
    injuryReadoutEl.textContent = `시민 ${state.citizenInjuries}/12 · 대원 ${state.officerInjuries}/7`;
    // Latest Radio Banner & Audio Squelch trigger
    const topMsg = state.radioLog[0];
    if (topMsg) {
      radioSpeakerEl.textContent = `[${topMsg.speaker}]`;
      radioTextEl.textContent = topMsg.text;
      orderHintEl.textContent = state.elapsed - topMsg.elapsed <= 5 ? topMsg.hint ?? '' : '';
      radioBannerEl.className = `radio-banner ${topMsg.urgent ? 'urgent' : ''}`;

      if (topMsg.id !== lastSeenRadioId) {
        lastSeenRadioId = topMsg.id;
        if (topMsg.voice) audio.speak(topMsg.voice);
        if (topMsg.channel === 'hq' && topMsg.urgent) {
          audio.playHotlineRing();
        } else {
          audio.playRadioSquelch(topMsg.urgent);
        }
      }
    }

    // Just-Deflect chime trigger
    if (state.stats.justDeflects > lastJustDeflectCount) {
      lastJustDeflectCount = state.stats.justDeflects;
      audio.playShieldClash(true);
      audio.speak('brace');
    }

    if (!field) {
      updateAdvice();
      for (const id of SECTOR_ORDER) {
        const sec = state.sectors[id];
        const refs = sectorCardRefs[id];
        const crush = Math.round(sec.crushPressure);
        const trend = sec.pressureRate > 0.05 ? '↑' : sec.pressureRate < -0.05 && crush > 0 ? '↓' : '';
        refs.crushText.textContent = `압착 ${crush}%${trend}`;
        const level = crush >= 78 ? 'crit' : crush >= 58 ? 'warn' : '';
        refs.crushText.className = 'crush-num ' + level;
        refs.crushFill.style.width = `${crush}%`;
        refs.crushFill.className = level;
        refs.metaText.textContent = sec.flashpoint
          ? `${sec.flashpoint.title}  ·  ${incidentSeconds(sec)}초`
          : `통제선 ${Math.round(sec.controlLine)}%   ·   안정 ${Math.round(sec.platoonStability)}%   ·   귀가 대기 ${Math.round(sec.returnFlow)}%`;
        refs.metaText.classList.toggle('crit', Boolean(sec.flashpoint));
        refs.root.classList.toggle('has-crisis', Boolean(sec.flashpoint));
        for (const d of ['hold', 'deflect', 'open'] as Doctrine[]) {
          refs.docBtns[d].classList.toggle('active', sec.doctrine === d);
          refs.docBtns[d].setAttribute('aria-pressed', String(sec.doctrine === d));
        }
        refs.deployBtn.disabled = state.squad.deployCooldown > 0 || getOperationalSquadCount(state) < 4;
        refs.deployBtn.textContent = refs.deployBtn.disabled
          ? `정비 ${Math.ceil(state.squad.deployCooldown)}초`
          : `${sec.index + 1} 출동 ↗`;
      }

      const goal = state.bus.targetPosition ?? state.bus.position;
      busStatusTag.textContent = state.bus.targetPosition
        ? `${BUS_LABELS[goal]} · ${Math.ceil(state.bus.transitTimer)}초`
        : goal === 'rear_open'
          ? '우회 시 55%가 중앙으로'
          : '중앙으로 55% 우회 중';
      for (const pos of ['west_center', 'center_east', 'rear_open'] as BusPosition[]) {
        busBtns[pos].classList.toggle('active', goal === pos);
        busBtns[pos].disabled = Boolean(state.bus.targetPosition);
      }
    }

    if (state.micro) {
      const m = state.micro;
      for (const id of SECTOR_ORDER) {
        const s = state.sectors[id];
        const alert = s.flashpoint ? ` · ${incidentSeconds(s)}초` : '';
        earBtns[id].textContent =
          `${s.index + 1}/F${s.index + 1} ${s.platoonName}　${DOCTRINE_LABELS[s.doctrine]}　압착 ${Math.round(s.crushPressure)}%${alert}`;
        earBtns[id].className =
          `${s.crushPressure >= 78 || s.flashpoint ? 'alert' : ''} ${id === m.sectorId ? 'here' : ''}`;
      }
      const inRear = m.squadY >= m.rearZoneY;
      btnSideExtract.textContent = inRear
        ? 'Tab　지휘차 복귀'
        : m.escortingIds.length
          ? 'Tab　긴급 철수 · 구조 포기'
          : 'Tab　긴급 철수 · 8초 정비';
      btnSideExtract.className = inRear ? 'primary' : 'emergency';
      const sec = state.sectors[m.sectorId];
      const fp = sec.flashpoint;
      microSecTitle.textContent = sec.name;
      microSquadCount.textContent = `${getOperationalSquadCount(state)}명 · 체력 ${Math.round(getAverageSquadStamina(state))}%`;
      goalTitle.textContent = fp ? `${fp.title} · ${incidentSeconds(sec)}초` : '현장 대기';
      const near = m.specials.filter(
        (s) =>
          !s.extracted &&
          !s.escorted &&
          Math.hypot(s.x - m.squadX, s.y - m.squadY) <= (s.kind === 'raging_senior' ? 105 : 94),
      );
      btnSideSnatch.classList.toggle(
        'ready',
        near.some((s) => s.kind !== 'raging_senior'),
      );
      btnSideRestrain.classList.toggle(
        'ready',
        near.some((s) => s.kind === 'raging_senior'),
      );
      const move = mobile.matches ? '도로를 눌러' : 'WASD나 클릭으로';
      if (m.escortingIds.length && !near.length) {
        microFpBox.textContent = `${m.escortingIds.length}명 호송 중. 아래쪽 구호소에 도착하면 구조가 완료됩니다.`;
      } else if (near.length) {
        microFpBox.textContent =
          fp?.type === 'senior_rage'
            ? 'E를 눌러 고참을 제지하세요.'
            : `Space로 ${near.length}명을 구조하고 아래쪽 구호소로 이동하세요.`;
      } else if (fp) {
        microFpBox.textContent =
          fp.type === 'senior_rage'
            ? `${move} 빨간 표시에 접근해 E로 제지하세요.`
            : `${move} 구조 대상에 접근해 Space를 누르세요. 구호소 도착 ${fp.rescuedCount}/${fp.targetCount}명.`;
      } else {
        microFpBox.textContent =
          '아래쪽 구호소에서 Tab으로 복귀하세요. 다른 구역은 무전으로 지휘할 수 있습니다.';
      }
    }

    // Update Radio Log List only when top message changes
    if (topMsg && topMsg.id !== radioLogRenderedTopId) {
      radioLogRenderedTopId = topMsg.id;
      radioLogList.innerHTML = state.radioLog
        .slice(0, 12)
        .map(
          (m) => `
          <div class="radio-item ${m.urgent ? 'urgent' : ''} chan-${m.channel}">
            <div class="radio-meta"><span>${m.timeStr}</span><strong>${m.speaker}</strong></div>
            <div class="radio-body">${m.text}</div>
          </div>
        `,
        )
        .join('');
    }

    // Show Morning Newspaper Debrief on Shift Completion or Failure
    if (state.outcome !== 'ongoing' && state.debrief && !debriefShown) {
      debriefShown = true;
      audio.setPaused(true);
      clearInput();
      operation.inert = true;
      const d = state.debrief;
      document.getElementById('news-edition')!.textContent = d.edition;
      const gradeEl = document.getElementById('news-grade')!;
      gradeEl.textContent = d.gradeLabel;
      gradeEl.className = `news-grade grade-${d.grade}`;
      document.getElementById('news-headline')!.textContent = `「${d.headline}」`;
      document.getElementById('news-subhead')!.textContent = d.subhead;
      document.getElementById('news-body')!.innerHTML = d.bodyParagraphs
        .map((p) => `<p>${p}</p>`)
        .join('');
      document.getElementById('debrief-macro-list')!.innerHTML = d.macroSummary
        .map((s) => `<li>${s}</li>`)
        .join('');
      document.getElementById('debrief-micro-list')!.innerHTML = d.microSummary
        .map((s) => `<li>${s}</li>`)
        .join('');

      document.getElementById('debrief-roster-grid')!.innerHTML = state.squad.roster
        .map((m) => {
          const stLabel =
            m.status === 'active' ? '정상' : m.status === 'exhausted' ? '탈진' : '부상 후송';
          return `
            <div class="roster-chip status-${m.status}">
              <div class="r-top"><strong>${m.rank} ${m.name}</strong><span>${stLabel}</span></div>
              <div class="r-role">${m.role} · 체력 ${Math.round(m.stamina)}%</div>
            </div>
          `;
        })
        .join('');

      debriefModal.classList.remove('hidden');
      btnRestartOp.focus({ preventScroll: true });
    }
  }

  // Main Animation Loop
  function frame(now: number): void {
    const dt = Math.min(0.1, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    requestAnimationFrame(frame);
    if (state.paused || state.outcome !== 'ongoing') return;

    // Build continuous WASD / Arrow movement vector
    let moveX = 0;
    let moveY = 0;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) moveX -= 1;
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) moveX += 1;
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) moveY -= 1;
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) moveY += 1;
    if (target && state.micro) {
      const dx = target.x - state.micro.squadX;
      const dy = target.y - state.micro.squadY;
      const distance = Math.hypot(dx, dy);
      if (distance < 6) target = null;
      else {
        moveX = dx / Math.max(distance, dt * 170);
        moveY = dy / Math.max(distance, dt * 170);
      }
    }
    pendingInput.moveX = moveX;
    pendingInput.moveY = moveY;

    stepGame(state, pendingInput, dt);

    // Clear one-shot triggers
    pendingInput.braceJustPressed = false;
    pendingInput.snatchJustPressed = false;
    pendingInput.restrainJustPressed = false;

    renderGameCanvas(ctx, canvas.width, canvas.height, state);
    if (now - lastHud >= 90 || state.outcome !== 'ongoing') {
      lastHud = now;
      const crush = state.micro?.sectorId
        ? state.sectors[state.micro.sectorId].crushPressure
        : Math.max(...SECTOR_ORDER.map((id) => state.sectors[id].crushPressure));
      audio.updateAmbience(state.mode, crush / 100, state.hq.escalation >= 75);
      syncHud();
    }
  }

  requestAnimationFrame(frame);
}

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', bootstrap);
}
