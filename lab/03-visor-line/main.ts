import { VisorAudio } from './audio';
import { actionForKey, Controls } from './input';
import { createSim, startGame, stepSim } from './sim';
import type { EndingSummary, SimInput } from './types';
import { VisorRenderer } from './view';

const byId = (id: string) => document.getElementById(id)!;
const canvas = byId('scene') as HTMLCanvasElement;
const view = new VisorRenderer(canvas);
const audio = new VisorAudio();
const controls = new Controls();
const sim = createSim();
type Screen = 'title' | 'playing' | 'manual' | 'ending';
let screen: Screen = 'title';

function text(el: Element, value: string) {
  if (el.textContent !== value) el.textContent = value;
}

function time(seconds: number): string {
  const n = Math.ceil(Math.max(0, seconds));
  return [Math.floor(n / 60), n % 60].map(part => String(part).padStart(2, '0')).join(':');
}

function metric(id: string, amount: number, alert: boolean) {
  const el = byId(id);
  const value = Math.ceil(amount);
  text(el.querySelector('b')!, String(value));
  el.style.setProperty('--value', String(value / 100));
  el.classList.toggle('alert', alert);
}

function prompt(id: string, active: boolean, action: string, remaining: number, progress: number) {
  const el = byId(id);
  el.hidden = !active;
  if (!active) return;
  text(el.querySelector('span')!, action + ' · ' + remaining.toFixed(1) + '초');
  el.style.setProperty('--value', String(progress));
}

const actions = document.querySelectorAll<HTMLButtonElement>('#actions button');
function updateHud(input: SimInput) {
  const { taejun, minsu, fallen, whistle, feedbackBanner, callout } = sim;
  text(byId('timer'), time(sim.storyDuration - sim.time));
  text(byId('beat'), sim.beat === 4 ? '4막 · 후퇴 ' + whistle.stepsCompleted + '/' + whistle.stepsTarget : sim.beatTitle);
  metric('posture', sim.posture, sim.posture < 38);
  metric('fog', sim.fog, sim.fog >= 55);
  const left = taejun.state === 'winding_up';
  const right = minsu.state === 'buckling';
  prompt('taejun', left, '꾹 눌러 제지', taejun.timer, taejun.restrainProgress);
  prompt('minsu', right, '꾹 눌러 부축', minsu.timer, minsu.braceProgress);
  prompt('rescue', !!fallen, fallen?.label + ' · 1초 꾹', fallen?.crushTimer ?? 0, fallen?.rescueProgress ?? 0);

  const feedback = byId('feedback');
  const fogWarning = sim.fog > 56 && sim.wipeTimer <= 0;
  const danger = sim.threats.some(th => th.z / th.speed < .95);
  let hint = sim.isBracing ? '버티는 중' : '';
  if (sim.isBracing && sim.respiration > 70) hint = '버티기를 떼고 충돌 직전에만 짧게 누르세요';
  else if (fogWarning) hint = danger ? '충돌 후 F로 김을 닦으세요' : 'F로 김을 닦으세요';
  text(feedback, feedbackBanner?.text ?? hint);
  feedback.dataset.tone = feedbackBanner?.tone ?? 'warn';
  const speaker = callout?.speaker;
  text(byId('speaker'), speaker === '박태준' ? '박태준 상경'
    : speaker === '김민수' ? '김민수 이경'
    : speaker === '한지훈' ? '한지훈 일경' : speaker ?? '');
  text(byId('words'), callout?.text ?? '');

  const suggested = {
    gripLeft: left, gripRight: right, wipe: fogWarning && !danger, rescue: !!fallen && !danger,
    backpedal: whistle.phase === 'window',
    brace: sim.threats.some(th => th.kind === 'surge' && th.z / th.speed < 0.35),
  };
  for (const button of actions) {
    const action = button.dataset.action as keyof typeof suggested;
    button.classList.toggle('prompt', suggested[action]);
    button.classList.toggle('active', input[action] || (action === 'wipe' && sim.wipeTimer > 0));
  }
}

function displayEnding(summary: EndingSummary) {
  text(byId('outcome'), summary.outcome === 'survived_bus' ? '버스 복귀' : '대열 붕괴');
  text(byId('headline'), summary.headline);
  text(byId('subhead'), summary.subhead);
  text(byId('last-order'), summary.outcome === 'survived_bus' ? '“방석모 벗어.”' : '');
  const notes = [summary.taejunNote, summary.minsuNote, summary.bootsNote];
  byId('notes').replaceChildren(...notes.map(value => {
    const line = document.createElement('p');
    line.textContent = value;
    return line;
  }));
  const metrics = [
    '대치 ' + time(summary.survivedSeconds), '흘리기 ' + summary.deflectedCount + '회',
    '순간 버티기 ' + summary.justBraceCount + '회', '구조 ' + summary.rescuedCount + '명',
    '후퇴 ' + summary.retreatSteps + '/' + sim.whistle.stepsTarget,
  ];
  byId('record').replaceChildren(...metrics.map(value => {
    const metric = document.createElement('span');
    metric.textContent = value;
    return metric;
  }));
}

const tick = 1 / 60;
let lastFrame = performance.now();
let accumulated = 0;

function show(next: Screen) {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  byId(screen).hidden = true;
  screen = next;
  byId(screen).hidden = false;
  document.body.dataset.screen = screen;
  byId('pause').hidden = screen !== 'playing';
  controls.reset();
  accumulated = 0;
  if (screen === 'manual') {
    const paused = sim.phase === 'playing';
    text(byId('menu-title'), paused ? '일시정지' : '조작법');
    text(byId('resume-label'), paused ? '계속하기' : '돌아가기');
    byId('restart').hidden = !paused;
    audio.suspend();
  } else if (screen === 'playing') {
    updateHud(controls.sample());
    if (!audio.isMuted()) audio.unlock();
  } else if (screen === 'title') {
    audio.stopVoices();
    audio.suspend();
  }
  lastFrame = performance.now();
  view.render(sim, 0);
}

function begin() {
  audio.stopVoices();
  startGame(sim);
  show('playing');
  if (sim.callout?.voice) audio.speak(sim.callout.voice);
}

function closeManual() {
  show(sim.phase === 'playing' ? 'playing' : 'title');
}

function toggleMute() {
  const muted = audio.toggleMute();
  const mute = byId('mute');
  mute.classList.toggle('muted', muted);
  mute.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
  if (!muted && (screen === 'playing' || screen === 'ending')) audio.unlock();
  mute.blur();
}

byId('start').onclick = byId('retry').onclick = byId('restart').onclick = begin;
byId('pause').onclick = byId('help').onclick = () => show('manual');
byId('resume').onclick = closeManual;
byId('mute').onclick = toggleMute;
byId('to-title').onclick = () => {
  Object.assign(sim, createSim());
  show('title');
};

window.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return;
  const code = event.code;
  if (code === 'Tab') return;
  if ((code === 'Enter' || code === 'Space') && event.target instanceof HTMLElement &&
      event.target.matches('button:focus-visible,a:focus-visible')) return;
  const action = actionForKey(code);
  if (screen === 'playing' && action) {
    event.preventDefault();
    if (!event.repeat) controls.press(code, action);
    return;
  }
  if (event.repeat) return;
  if (code === 'KeyM') toggleMute();
  else if (code === 'Escape' || code === 'KeyP') {
    if (screen === 'manual') closeManual();
    else if (screen === 'playing') show('manual');
  } else if (code === 'KeyR' && (screen === 'ending' || (screen === 'manual' && sim.phase === 'playing'))) {
    begin();
  } else if (code === 'Enter' || code === 'NumpadEnter') {
    if (screen === 'title' || screen === 'ending') begin();
    else if (screen === 'manual') closeManual();
  } else return;
  event.preventDefault();
});
window.addEventListener('keyup', event => controls.release(event.code));

function aim(event: PointerEvent) {
  if (screen !== 'playing') return;
  controls.aim(event.clientX / window.innerWidth, event.clientY / window.innerHeight);
}
canvas.addEventListener('pointermove', aim);
canvas.addEventListener('pointerdown', event => {
  if (screen !== 'playing') return;
  canvas.setPointerCapture(event.pointerId);
  if (event.button === 2) {
    controls.press('p' + event.pointerId, 'brace');
  } else {
    aim(event);
  }
});
for (const button of actions) {
  button.addEventListener('pointerdown', event => {
    if (screen !== 'playing') return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    controls.press('p' + event.pointerId, button.dataset.action as keyof Omit<SimInput, 'aimX' | 'aimY'>);
  });
}
function release(event: PointerEvent) {
  controls.release('p' + event.pointerId);
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
window.addEventListener('lostpointercapture', release);
window.addEventListener('contextmenu', event => {
  if (screen === 'playing') event.preventDefault();
});

function pauseIfPlaying() {
  if (screen === 'playing') show('manual');
  else audio.suspend();
}
window.addEventListener('blur', () => {
  if (screen === 'playing') show('manual');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseIfPlaying();
  else if (screen === 'ending' && !audio.isMuted()) audio.unlock();
});
window.addEventListener('resize', () => {
  view.resize();
  view.render(sim, 0);
});

function frame(now: number) {
  requestAnimationFrame(frame);
  if (screen === 'manual' || document.hidden) return;
  const elapsed = Math.min(0.25, (now - lastFrame) / 1000);
  if (elapsed < (screen === 'playing' ? tick : tick * 2) - 0.001) return;
  lastFrame = now;
  accumulated += elapsed;
  while (accumulated + 1e-9 >= tick) {
    accumulated -= tick;
    const input = controls.sample();
    const previous = sim.callout;
    const events = stepSim(sim, tick, input);
    if (sim.callout !== previous && sim.callout?.voice) audio.speak(sim.callout.voice);
    if (events.length) {
      view.pushEvents(events);
      audio.handleEvents(events);
    }
    if (screen !== 'playing') continue;
    if (sim.ending) {
      if (sim.ending.outcome === 'line_collapsed') audio.stopVoices();
      displayEnding(sim.ending);
      show('ending');
      break;
    }
    if (accumulated < tick) updateHud(input);
  }
  audio.update(sim, elapsed);
  view.render(sim, elapsed);
}

view.render(sim, 0);
requestAnimationFrame(frame);
