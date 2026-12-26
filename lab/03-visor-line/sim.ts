import { fieldLines, type FieldCue } from '../field-lines';
import type {
  EndingOutcome,
  EndingSummary,
  FallenKind,
  GameMode,
  ImpactResultKind,
  IncomingThreat,
  NewspaperKind,
  SimEvent,
  SimInput,
  SimState,
  SpeakerRole,
  ThreatDirection,
  ThreatKind,
} from './types';

export const STORY_DURATION_SEC = 180;
export const WIPE_DURATION_SEC = 0.75;
export const RESCUE_HOLD_SEC = 1.0;
export const JUST_BRACE_WINDOW_SEC = 0.28;
export const WHISTLE_PREP_SEC = 0.75;
export const WHISTLE_WINDOW_SEC = 1.15;

export function createDefaultInput(): SimInput {
  return {
    aimX: 0,
    aimY: 0,
    brace: false,
    wipe: false,
    gripLeft: false,
    gripRight: false,
    rescue: false,
    backpedal: false,
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function nextRand(state: SimState): number {
  let t = (state.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  state.rngState = t >>> 0;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function formatStoryClock(timeSec: number): string {
  // 20:50 at t=0 -> 22:30 at t=180 (100 in-world minutes over 180s)
  const totalMinutes = 20 * 60 + 50 + Math.floor((clamp(timeSec, 0, 240) / STORY_DURATION_SEC) * 100);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function getBeatInfo(timeSec: number, mode: GameMode): { beat: 1 | 2 | 3 | 4; title: string } {
  if (mode === 'endless') {
    if (timeSec < 40) return { beat: 1, title: '무한 방어선 · 1단계 빗속 대치' };
    if (timeSec < 85) return { beat: 2, title: '무한 방어선 · 2단계 플래시와 투척' };
    if (timeSec < 135) return { beat: 3, title: '무한 방어선 · 3단계 발밑의 사각지대' };
    return { beat: 4, title: '무한 방어선 · 최고조 폭우의 세종로' };
  }
  if (timeSec < 45) return { beat: 1, title: '1막 · 빗속의 첫 파도' };
  if (timeSec < 90) return { beat: 2, title: '2막 · 플래시와 균열' };
  if (timeSec < 135) return { beat: 3, title: '3막 · 발밑의 사람' };
  return { beat: 4, title: '4막 · 호루라기와 뒷걸음질' };
}

export interface CreateSimOptions {
  mode?: GameMode;
  seed?: number;
  autoStart?: boolean;
  directorEnabled?: boolean;
}

export function createSim(options: CreateSimOptions = {}): SimState {
  const mode = options.mode ?? 'story';
  const seed = options.seed ?? 20080610;
  const beatInfo = getBeatInfo(0, mode);

  const state: SimState = {
    mode,
    phase: options.autoStart ? 'playing' : 'title',
    seed,
    rngState: seed >>> 0,
    directorEnabled: options.directorEnabled ?? true,
    time: 0,
    storyDuration: STORY_DURATION_SEC,
    beat: beatInfo.beat,
    beatTitle: beatInfo.title,
    clockText: formatStoryClock(0),

    posture: 100,
    respiration: 18,
    breathPhase: 0,
    fog: 12,

    shieldX: 0,
    shieldY: 0,

    isBracing: false,
    braceJustTimer: 0,
    braceCooldown: 0,

    wipeTimer: 0,
    wipeDuration: WIPE_DURATION_SEC,
    wipeClearGrace: 0,

    isReaching: false,

    gripLeftAnim: 0,
    gripRightAnim: 0,

    flashGlare: 0,
    afterimages: [],

    impactShake: 0,
    impactPushX: 0,
    impactPushY: 0,
    stepBackAnim: 0,
    helmetOffProgress: 0,

    scratches: [
      { x: -0.28, y: 0.14, angle: 0.35, length: 0.22, severity: 0.35 },
      { x: 0.34, y: -0.18, angle: -0.5, length: 0.18, severity: 0.3 },
    ],

    threats: [],
    nextThreatId: 1,
    taejun: {
      state: 'steady',
      rage: 15,
      timer: 0,
      maxTimer: 3.4,
      restrainProgress: 0,
      strikes: 0,
      savedCount: 0,
    },
    minsu: {
      state: 'steady',
      panic: 18,
      timer: 0,
      maxTimer: 3.6,
      braceProgress: 0,
      savedCount: 0,
    },
    fallen: null,
    whistle: {
      phase: 'idle',
      timer: 0,
      maxTimer: 0,
      stepsCompleted: 0,
      stepsTarget: 5,
      missedCount: 0,
    },

    directorNextWaveAt: 2.2,
    directorNextOverheadAt: 47.5,
    directorNextComradeAt: 52.0,
    directorNextFallenAt: 93.0,
    directorNextWhistleAt: 138.0,
    scriptedFlags: {},

    prevInput: {
      brace: false,
      wipe: false,
      gripLeft: false,
      gripRight: false,
      rescue: false,
      backpedal: false,
    },

    callout: options.autoStart
      ? {
          speaker: '소대장',
          text: fieldLines.locked[0],
          voice: 'locked',
          ttl: 5.0,
          urgent: false,
        }
      : null,
    feedbackBanner: options.autoStart
      ? { text: '마우스나 방향키로 방패를 기울이세요', tone: 'warn', ttl: 4 }
      : null,

    stats: {
      deflectedCount: 0,
      justBraceCount: 0,
      flatHitCount: 0,
      wipesCount: 0,
      rescuedCount: 0,
      rescuedCitizens: 0,
      rescuedOfficers: 0,
      yellowRaincoatRescued: false,
      failedRescueCount: 0,
      flashesShaded: 0,
      flashesBlinded: 0,
      bottlesBlocked: 0,
    },
    ending: null,
  };

  if (mode === 'endless') {
    state.directorNextWaveAt = 1.8;
    state.directorNextOverheadAt = 12.0;
    state.directorNextComradeAt = 18.0;
    state.directorNextFallenAt = 28.0;
    state.directorNextWhistleAt = 42.0;
  }

  return state;
}

export function startGame(state: SimState, mode?: GameMode): void {
  const next = createSim({
    mode: mode ?? state.mode,
    seed: state.seed,
    autoStart: true,
    directorEnabled: state.directorEnabled,
  });
  Object.assign(state, next);
}

function setCallout(
  state: SimState,
  speaker: SpeakerRole,
  line: string | { voice: FieldCue },
  ttl = 4.0,
  urgent = false,
): void {
  if (state.callout && state.callout.urgent && state.callout.speaker !== speaker && !urgent && state.callout.ttl > 1.2) {
    return;
  }
  state.callout = typeof line === 'string'
    ? { speaker, text: line, ttl, urgent }
    : { speaker, text: fieldLines[line.voice][0], voice: line.voice, ttl, urgent };
}

function setFeedback(state: SimState, text: string, tone: 'good' | 'warn' | 'bad', ttl = 1.4): void {
  state.feedbackBanner = { text, tone, ttl };
}

export function spawnThreat(
  state: SimState,
  params: {
    kind: ThreatKind;
    direction?: ThreatDirection;
    power?: number;
    speed?: number;
    z?: number;
    laneX?: number;
  },
): IncomingThreat {
  const kind = params.kind;
  const direction: ThreatDirection =
    params.direction ?? (kind === 'surge' ? 'center' : 'high');
  const defaultLane =
    direction === 'left'
      ? -0.62
      : direction === 'right'
        ? 0.62
        : direction === 'center'
          ? (nextRand(state) - 0.5) * 0.24
          : (nextRand(state) - 0.5) * 0.7;

  const threat: IncomingThreat = {
    id: state.nextThreatId++,
    kind,
    direction,
    laneX: params.laneX ?? defaultLane,
    z: params.z ?? 1.0,
    speed:
      params.speed ??
      (kind === 'surge' ? 0.43 : kind === 'bottle' ? 0.62 : 0.85),
    power:
      params.power ??
      (kind === 'surge' ? 24 : kind === 'bottle' ? 18 : 6),
    variant: nextRand(state),
  };
  state.threats.push(threat);
  return threat;
}

export function triggerTaejunWindup(state: SimState, duration = 3.4): boolean {
  if (state.taejun.state !== 'steady') return false;
  state.taejun.state = 'winding_up';
  state.taejun.timer = duration;
  state.taejun.maxTimer = duration;
  state.taejun.restrainProgress = 0;
  state.taejun.rage = 100;
  setCallout(state, '박태준', { voice: 'fury' }, duration, true);
  return true;
}

export function triggerMinsuBuckle(state: SimState, duration = 3.6): boolean {
  if (state.minsu.state !== 'steady') return false;
  state.minsu.state = 'buckling';
  state.minsu.timer = duration;
  state.minsu.maxTimer = duration;
  state.minsu.braceProgress = 0;
  state.minsu.panic = 100;
  setCallout(state, '김민수', { voice: 'caught' }, duration, true);
  return true;
}

export function spawnFallenPerson(
  state: SimState,
  kind: FallenKind = 'yellow_raincoat',
  crushTimer = 10.5,
): boolean {
  if (state.fallen !== null) return false;
  const label =
    kind === 'yellow_raincoat'
      ? '노란 우비 시민'
      : kind === 'officer'
        ? '쓰러진 기동대원'
        : '넘어진 시민';
  state.fallen = {
    id: state.nextThreatId++,
    kind,
    label,
    crushTimer,
    maxCrushTimer: crushTimer,
    rescueProgress: 0,
  };
  setCallout(
    state,
    '구호조',
    `3번, 발밑에 ${label}! 문 열어! 안으로 당겨!`,
    4.5,
    true,
  );
  return true;
}

export function triggerWhistleSequence(state: SimState): boolean {
  if (state.whistle.phase !== 'idle') return false;
  state.whistle.phase = 'prep';
  state.whistle.timer = WHISTLE_PREP_SEC;
  state.whistle.maxTimer = WHISTLE_PREP_SEC;
  setCallout(
    state,
    '소대장',
    '두 번째 호루라기에 한 걸음씩!',
    WHISTLE_PREP_SEC,
    true,
  );
  return true;
}

function addScratch(state: SimState, x: number, y: number, severity: number): void {
  if (state.scratches.length >= 26) {
    state.scratches.shift();
  }
  state.scratches.push({
    x: clamp(x + (nextRand(state) - 0.5) * 0.25, -0.82, 0.82),
    y: clamp(y + (nextRand(state) - 0.5) * 0.25, -0.78, 0.78),
    angle: (nextRand(state) - 0.5) * Math.PI * 0.9,
    length: 0.14 + severity * 0.22,
    severity: clamp(severity, 0.3, 1.0),
  });
}

function resolveThreatImpact(
  state: SimState,
  threat: IncomingThreat,
  events: SimEvent[],
): void {
  const wiping = state.wipeTimer > 0;
  const reaching = state.isReaching;

  if (threat.kind === 'flash') {
    const shaded = !wiping && !reaching && state.shieldY >= 0.35;
    if (shaded) {
      state.flashGlare = Math.max(state.flashGlare, 0.2);
      state.stats.flashesShaded++;
      setFeedback(state, '플래시 차단', 'good', 1.1);
      events.push({
        type: 'impact',
        result: 'shaded_flash',
        direction: 'high',
        postureDelta: 0,
        x: threat.laneX,
        y: 0.55,
      });
    } else {
      const flinch = wiping ? 8 : 4;
      state.posture = clamp(state.posture - flinch, 0, 100);
      state.respiration = clamp(state.respiration + 7, 0, 100);
      state.flashGlare = 1.0;
      state.stats.flashesBlinded++;
      if (state.afterimages.length >= 5) state.afterimages.shift();
      state.afterimages.push({
        x: clamp(threat.laneX * 0.65, -0.65, 0.65),
        y: -0.15 + (nextRand(state) - 0.5) * 0.3,
        radius: 0.24 + nextRand(state) * 0.1,
        life: 3.2,
        maxLife: 3.2,
      });
      // Camera flash also provokes Taejun
      if (state.taejun.state === 'steady') {
        state.taejun.rage = clamp(state.taejun.rage + 16, 0, 100);
      }
      setFeedback(state, '플래시 · 방패를 위로 드세요', 'warn', 1.4);
      events.push({
        type: 'impact',
        result: 'blinded_flash',
        direction: 'high',
        postureDelta: -flinch,
        x: threat.laneX,
        y: 0.5,
      });
    }
    return;
  }

  if (threat.kind === 'bottle') {
    if (wiping || reaching) {
      const mult = wiping ? 2.0 : 1.65;
      const loss = threat.power * mult;
      state.posture = clamp(state.posture - loss, 0, 100);
      state.respiration = clamp(state.respiration + 10, 0, 100);
      state.impactShake = Math.max(state.impactShake, 0.9);
      state.impactPushY = 0.4;
      if (reaching && state.fallen) {
        state.fallen.rescueProgress = Math.max(0, state.fallen.rescueProgress - 0.22);
      }
      addScratch(state, threat.laneX * 0.6, 0.42, 0.85);
      setFeedback(
        state,
        wiping ? '바이저 닦는 중 투척 피격! (충격 2배)' : '구조 중 투척 피격!',
        'bad',
        1.5,
      );
      events.push({
        type: 'impact',
        result: 'vulnerable_hit',
        direction: 'high',
        postureDelta: -loss,
        x: threat.laneX,
        y: 0.48,
      });
      return;
    }

    if (state.shieldY >= 0.35) {
      const loss = state.isBracing && state.braceJustTimer > 0 ? 0 : 2.5;
      if (loss === 0) {
        state.posture = clamp(state.posture + 8, 0, 100);
        state.braceJustTimer = 0;
        state.stats.justBraceCount++;
      } else {
        state.posture = clamp(state.posture - loss, 0, 100);
      }
      state.stats.bottlesBlocked++;
      state.impactShake = Math.max(state.impactShake, 0.32);
      state.impactPushY = 0.16;
      addScratch(state, threat.laneX * 0.55, 0.5, 0.42);
      setFeedback(state, '생수병 방어', 'good', 1.1);
      events.push({
        type: 'impact',
        result: 'blocked_high',
        direction: 'high',
        postureDelta: loss === 0 ? 8 : -loss,
        x: threat.laneX,
        y: 0.52,
      });
    } else {
      const loss = state.isBracing ? threat.power * 0.6 : threat.power;
      state.posture = clamp(state.posture - loss, 0, 100);
      state.respiration = clamp(state.respiration + 8, 0, 100);
      state.impactShake = Math.max(state.impactShake, 0.72);
      state.impactPushY = 0.32;
      if (state.taejun.state === 'steady') {
        state.taejun.rage = clamp(state.taejun.rage + 18, 0, 100);
      }
      addScratch(state, threat.laneX * 0.5, 0.45, 0.75);
      setFeedback(state, '생수병 피격 · 방패를 위로 드세요', 'bad', 1.4);
      events.push({
        type: 'impact',
        result: 'bottle_hit',
        direction: 'high',
        postureDelta: -loss,
        x: threat.laneX,
        y: 0.5,
      });
    }
    return;
  }

  // Surge impact ('left' | 'center' | 'right')
  let flankMult = 1.0;
  if (
    threat.direction === 'left' &&
    (state.taejun.state === 'lunged' || state.taejun.state === 'separated')
  ) {
    flankMult = 1.3;
  } else if (threat.direction === 'right' && state.minsu.state === 'separated') {
    flankMult = 1.3;
  }

  if (wiping) {
    // Double posture knockback when caught wiping visor!
    const loss = threat.power * 2.0 * flankMult;
    state.posture = clamp(state.posture - loss, 0, 100);
    state.respiration = clamp(state.respiration + 14, 0, 100);
    state.impactShake = 1.0;
    state.impactPushX = threat.direction === 'left' ? 0.45 : threat.direction === 'right' ? -0.45 : 0;
    state.impactPushY = 0.42;
    state.stats.flatHitCount++;
    if (state.fallen) {
      state.fallen.crushTimer = Math.max(0, state.fallen.crushTimer - 1.6);
    }
    addScratch(state, threat.laneX * 0.5, 0, 0.95);
    setFeedback(state, '닦는 중에 충돌 · 충격 2배', 'bad', 1.6);
    events.push({
      type: 'impact',
      result: 'vulnerable_hit',
      direction: threat.direction,
      postureDelta: -loss,
      x: threat.laneX,
      y: 0,
    });
    return;
  }

  if (reaching) {
    const loss = threat.power * 1.65 * flankMult;
    state.posture = clamp(state.posture - loss, 0, 100);
    state.respiration = clamp(state.respiration + 11, 0, 100);
    state.impactShake = 0.92;
    state.impactPushY = 0.36;
    if (state.fallen) {
      state.fallen.rescueProgress = Math.max(0, state.fallen.rescueProgress - 0.25);
      state.fallen.crushTimer = Math.max(0, state.fallen.crushTimer - 1.2);
    }
    addScratch(state, threat.laneX * 0.5, -0.3, 0.85);
    setFeedback(state, '구조 중 충돌 · 인파가 빠질 때 구조하세요', 'bad', 1.5);
    events.push({
      type: 'impact',
      result: 'vulnerable_hit',
      direction: threat.direction,
      postureDelta: -loss,
      x: threat.laneX,
      y: -0.25,
    });
    return;
  }

  // Just-Brace check!
  if (state.isBracing && state.braceJustTimer > 0) {
    const restore = 12;
    state.posture = clamp(state.posture + restore, 0, 100);
    state.braceJustTimer = 0;
    state.stats.justBraceCount++;
    state.impactShake = Math.max(state.impactShake, 0.42);
    state.impactPushY = 0.14;
    addScratch(state, threat.laneX * 0.4, -0.05, 0.45);
    setFeedback(state, '순간 버티기 · 균형 +12', 'good', 1.4);
    events.push({
      type: 'impact',
      result: 'just_brace',
      direction: threat.direction,
      postureDelta: restore,
      x: threat.laneX,
      y: 0,
    });
    return;
  }

  const sx = state.shieldX;
  const sy = state.shieldY;
  const tooHigh = sy > 0.68;
  let result: ImpactResultKind = 'flat_hit';
  let lossFactor = 1.0;

  if (threat.direction === 'left') {
    if (!tooHigh && sx <= -0.35) {
      result = 'deflected';
      lossFactor = state.isBracing ? 0.12 : 0.22;
    } else if (!tooHigh && sx <= -0.15) {
      result = state.isBracing ? 'braced' : 'deflected';
      lossFactor = state.isBracing ? 0.28 : 0.52;
    } else if (sx >= 0.25) {
      result = 'exposed_hit';
      lossFactor = state.isBracing ? 0.62 : 1.25;
    } else {
      result = state.isBracing ? 'braced' : 'flat_hit';
      lossFactor = state.isBracing ? 0.42 : 1.0;
    }
  } else if (threat.direction === 'right') {
    if (!tooHigh && sx >= 0.35) {
      result = 'deflected';
      lossFactor = state.isBracing ? 0.12 : 0.22;
    } else if (!tooHigh && sx >= 0.15) {
      result = state.isBracing ? 'braced' : 'deflected';
      lossFactor = state.isBracing ? 0.28 : 0.52;
    } else if (sx <= -0.25) {
      result = 'exposed_hit';
      lossFactor = state.isBracing ? 0.62 : 1.25;
    } else {
      result = state.isBracing ? 'braced' : 'flat_hit';
      lossFactor = state.isBracing ? 0.42 : 1.0;
    }
  } else {
    // 'center' wave
    if (!tooHigh && Math.abs(sx) >= 0.42) {
      result = 'deflected';
      lossFactor = state.isBracing ? 0.2 : 0.42;
    } else if (state.isBracing) {
      result = 'braced';
      lossFactor = 0.36;
    } else {
      result = 'flat_hit';
      lossFactor = 1.0;
    }
  }

  const loss = threat.power * lossFactor * flankMult;
  state.posture = clamp(state.posture - loss, 0, 100);

  if (result === 'deflected') {
    state.stats.deflectedCount++;
    state.respiration = clamp(state.respiration + 3, 0, 100);
    state.impactShake = Math.max(state.impactShake, 0.28);
    state.impactPushX = sx < 0 ? 0.18 : -0.18;
    addScratch(state, clamp(sx * 0.6, -0.7, 0.7), 0, 0.38);
    setFeedback(state, '인파를 흘려보냈습니다', 'good', 1.1);
  } else if (result === 'braced') {
    state.respiration = clamp(state.respiration + 6, 0, 100);
    state.impactShake = Math.max(state.impactShake, 0.48);
    state.impactPushY = 0.22;
    addScratch(state, threat.laneX * 0.45, 0, 0.55);
    setFeedback(state, '버티기 성공', 'good', 1.1);
  } else {
    state.stats.flatHitCount++;
    state.respiration = clamp(state.respiration + 9, 0, 100);
    state.impactShake = Math.max(state.impactShake, 0.85);
    state.impactPushX =
      threat.direction === 'left' ? 0.36 : threat.direction === 'right' ? -0.36 : 0;
    state.impactPushY = 0.34;
    if (state.minsu.state === 'steady') {
      state.minsu.panic = clamp(state.minsu.panic + 16, 0, 100);
    }
    if (state.fallen) {
      state.fallen.crushTimer = Math.max(0, state.fallen.crushTimer - 1.5);
    }
    addScratch(state, threat.laneX * 0.5, -0.05, 0.82);
    setFeedback(
      state,
      result === 'exposed_hit'
        ? '인파가 밀려오는 쪽을 막으세요'
        : '직격 · 방패를 기울이거나 버티세요',
      'bad',
      1.4,
    );
  }

  events.push({
    type: 'impact',
    result,
    direction: threat.direction,
    postureDelta: -loss,
    x: threat.laneX,
    y: 0,
  });
}

export function buildEndingSummary(state: SimState, outcome: EndingOutcome): EndingSummary {
  const s = state.stats;
  const taejunStrikes = state.taejun.strikes;
  const taejunSeparated = state.taejun.state === 'separated';
  const minsuSeparated = state.minsu.state === 'separated';

  let newspaperKind: NewspaperKind;
  let headline: string;
  let subhead: string;

  if (outcome === 'line_collapsed') {
    newspaperKind = 'line_broken';
    headline = '세종로 1열 붕괴… 빗길에 뒤엉킨 방패';
    subhead = '1열 3번 대원이 균형을 잃으며 대열이 무너졌다. 뒤따르던 구호조가 급히 현장에 뛰어들었다.';
  } else if (taejunStrikes > 0) {
    newspaperKind = 'brutality_scandal';
    headline = '시민 향해 휘두른 방패, 카메라에 잡혔다';
    subhead = '세종로에서 대치하던 기동대원이 시민을 방패로 내리친 장면을 취재진이 공개했다.';
  } else if (s.failedRescueCount > 0) {
    newspaperKind = 'crush_tragedy';
    headline = '빗속 횡단보도에서 인파에 깔린 부상자 발생';
    subhead = '거센 인파에 휩쓸린 사람들이 방패 밑으로 넘어졌다. 부러진 안경테만 빗물에 잠겨 있었다.';
  } else if (!minsuSeparated && s.rescuedCount >= 1) {
    newspaperKind = 'heroic_rescue';
    headline = '폭우 속 방패 밑으로 내민 손';
    subhead = s.yellowRaincoatRescued
      ? '세종로 횡단보도에서 기동대원이 노란 우비를 입은 시민의 손을 잡아 대열 뒤로 끌어올렸다.'
      : '세종로 기동대원들이 발밑에 쓰러진 사람들을 구호소로 옮겼다.';
  } else {
    newspaperKind = 'quiet_line';
    headline = '세종로 대치 종료… 기동대 철수';
    subhead = minsuSeparated
      ? '철수 직전 인파에 휩쓸린 대원 한 명이 응급실로 이송됐다.'
      : '기동대가 방패를 내리고 버스에 오르면서 세종로 대치가 끝났다.';
  }

  const taejunNote = taejunSeparated
    ? '박태준은 시민에게 방패를 두 번 휘둘러 현장에서 교대됐다.'
    : taejunStrikes > 0
      ? '박태준은 시민에게 방패를 휘두른 일로 조사를 받는다.'
      : state.taejun.savedCount
        ? `박태준이 뛰쳐나가려 할 때마다 어깨를 잡아 ${state.taejun.savedCount}번 말렸다.`
        : '박태준이 왼쪽을 지켰다.';

  const minsuNote = minsuSeparated
    ? '김민수가 인파에 휩쓸려 응급실로 이송됐다.'
    : state.minsu.savedCount
      ? `김민수의 어깨를 ${state.minsu.savedCount}번 받쳐 대열에서 떨어지지 않게 했다.`
      : '김민수가 오른쪽을 지켰다.';

  const bootsNote = s.failedRescueCount > 0
    ? `${s.rescuedCount}명을 구조했고 ${s.failedRescueCount}명은 인파에 깔려 다쳤다.`
    : s.rescuedCount > 0
      ? `쓰러진 ${s.rescuedCount}명을 구호조에 넘겼다.`
      : state.fallen ? '발밑에 쓰러진 사람에게 손이 닿지 않았다.' : '발밑에 쓰러진 사람은 없었다.';

  return {
    outcome,
    newspaperKind,
    headline,
    subhead,
    taejunNote,
    minsuNote,
    bootsNote,
    survivedSeconds: Math.round(state.time),
    deflectedCount: s.deflectedCount,
    justBraceCount: s.justBraceCount,
    rescuedCount: s.rescuedCount,
    failedRescueCount: s.failedRescueCount,
    yellowRaincoatRescued: s.yellowRaincoatRescued,
    taejunStrikes,
    taejunSaved: state.taejun.savedCount,
    minsuSeparated,
    minsuSaved: state.minsu.savedCount,
    retreatSteps: state.whistle.stepsCompleted,
  };
}

function runDirector(state: SimState, events: SimEvent[]): void {
  const t = state.time;
  const nextBeat = getBeatInfo(t, state.mode);
  if (nextBeat.beat !== state.beat) {
    state.beat = nextBeat.beat;
    state.beatTitle = nextBeat.title;
    events.push({
      type: 'beat_change',
      beat: state.beat,
      title: state.beatTitle,
      clock: state.clockText,
    });

    if (state.mode === 'story') {
      if (state.beat === 2) {
        setCallout(
          state,
          '소대장',
          '위쪽 조심해! 생수병과 플래시는 방패를 들어 막아.',
          5.0,
          true,
        );
      } else if (state.beat === 3) {
        setCallout(
          state,
          '구호조',
          '1열, 발밑 잘 봐! 넘어지는 사람부터 끌어내!',
          5.0,
          true,
        );
      } else if (state.beat === 4) {
        setCallout(
          state,
          '소대장',
          '버스 문 열렸다! 두 번째 호루라기에 한 발씩 물러나!',
          5.2,
          true,
        );
      }
    }
  }

  // Atmospheric Beat 1 tutorial hints
  if (state.mode === 'story') {
    if (t >= 7.5 && !state.scriptedFlags.b1_minsu_talk) {
      state.scriptedFlags.b1_minsu_talk = true;
      setCallout(state, '김민수', { voice: 'fog' }, 4.0, false);
    }
    if (t >= 16.0 && !state.scriptedFlags.b1_taejun_talk) {
      state.scriptedFlags.b1_taejun_talk = true;
      setCallout(state, '박태준', { voice: 'wipe' }, 4.6);
      if (!state.feedbackBanner && state.wipeTimer <= 0) {
        setFeedback(state, '잠잠할 때 F로 김을 닦으세요', 'warn', 2.5);
      }
    }
  }

  // 1. Wave surges
  if (t >= state.directorNextWaveAt && (state.mode !== 'story' || t + 2.5 < state.storyDuration)) {
    const dirs: ThreatDirection[] = ['left', 'center', 'right'];
    let dir: ThreatDirection;
    if (state.mode === 'story' && t < 18) {
      // Introduce left, then right, then center cleanly in opening 18 seconds
      if (!state.scriptedFlags.intro_left) {
        state.scriptedFlags.intro_left = true;
        dir = 'left';
      } else if (!state.scriptedFlags.intro_right) {
        state.scriptedFlags.intro_right = true;
        dir = 'right';
      } else {
        dir = 'center';
      }
    } else {
      dir = dirs[Math.floor(nextRand(state) * dirs.length)]!;
    }

    const endlessScale = state.mode === 'endless' ? 1 + Math.min(0.45, t / 240) : 1;
    const power = (dir === 'center' ? 25 : 23) * endlessScale;
    const speed = (0.4 + (state.beat - 1) * 0.035) * (state.mode === 'endless' ? Math.min(1.3, 1 + t / 300) : 1);

    spawnThreat(state, { kind: 'surge', direction: dir, power, speed });

    const baseGap =
      state.mode === 'story'
        ? state.beat === 1
          ? 5.1
          : state.beat === 2
            ? 4.7
            : state.beat === 3
              ? 5.2 // deliberate gaps in Beat 3 so player can time 1.0s E rescues!
              : 5.0
        : Math.max(2.9, 4.9 - t * 0.012);

    state.directorNextWaveAt = t + baseGap + nextRand(state) * 0.9;
  }

  // 2. Overhead bottles & press camera flashes (Beat 2+ in story, 12s+ in endless)
  if ((state.mode === 'endless' || state.beat >= 2) && t >= state.directorNextOverheadAt &&
      (state.mode !== 'story' || t + 1.7 < state.storyDuration)) {
    const isFlash = nextRand(state) < 0.48;
    spawnThreat(state, {
      kind: isFlash ? 'flash' : 'bottle',
      direction: 'high',
      power: isFlash ? 6 : 18,
      speed: isFlash ? 0.82 : 0.6,
    });
    const gap =
      state.mode === 'story'
        ? 6.4 - (state.beat - 2) * 0.5 + nextRand(state) * 1.8
        : Math.max(3.4, 6.2 - t * 0.012) + nextRand(state) * 1.2;
    state.directorNextOverheadAt = t + gap;
  }

  // 3. Comrade crises: Taejun rage (A) & Minsu buckle (D)
  if ((state.mode === 'endless' || state.beat >= 2) && t >= state.directorNextComradeAt &&
      (state.mode !== 'story' || t + 4 < state.storyDuration)) {
    if (state.mode === 'story' && !state.scriptedFlags.first_taejun) {
      state.scriptedFlags.first_taejun = true;
      if (triggerTaejunWindup(state, 3.6)) {
        events.push({ type: 'taejun_windup' });
      }
      state.directorNextComradeAt = t + 13.5;
    } else if (state.mode === 'story' && !state.scriptedFlags.first_minsu) {
      state.scriptedFlags.first_minsu = true;
      if (triggerMinsuBuckle(state, 3.8)) {
        events.push({ type: 'minsu_buckle' });
      }
      state.directorNextComradeAt = t + 14.5;
    } else {
      const preferTaejun =
        state.minsu.state !== 'steady' ||
        (state.taejun.state === 'steady' &&
          (state.taejun.rage > state.minsu.panic ||
            (state.taejun.rage === state.minsu.panic && state.taejun.savedCount <= state.minsu.savedCount)));
      const windowDur = state.mode === 'endless' ? Math.max(2.5, 3.5 - t * 0.004) : 3.5;
      if (preferTaejun && triggerTaejunWindup(state, windowDur)) {
        events.push({ type: 'taejun_windup' });
      } else if (triggerMinsuBuckle(state, windowDur + 0.15)) {
        events.push({ type: 'minsu_buckle' });
      }
      const gap =
        state.mode === 'story'
          ? 13.5 + nextRand(state) * 3.0
          : Math.max(7.5, 13.5 - t * 0.025) + nextRand(state) * 2.0;
      state.directorNextComradeAt = t + gap;
    }
  }

  // 4. Fallen person at boots (Beat 3+ in story, 28s+ in endless)
  if ((state.mode === 'endless' || state.beat >= 3) && t >= state.directorNextFallenAt) {
    if (state.fallen === null) {
      let kind: FallenKind = 'citizen';
      if (!state.scriptedFlags.yellow_raincoat_spawned) {
        state.scriptedFlags.yellow_raincoat_spawned = true;
        kind = 'yellow_raincoat';
      } else {
        kind = nextRand(state) < 0.45 ? 'officer' : nextRand(state) < 0.35 ? 'yellow_raincoat' : 'citizen';
      }
      const crushDur = state.mode === 'story' ? 11.0 : Math.max(8.0, 11.0 - t * 0.01);
      if (spawnFallenPerson(state, kind, crushDur)) {
        events.push({ type: 'fallen_spawn', kind });
      }
      state.directorNextFallenAt =
        t + (state.mode === 'story' ? 22.0 : Math.max(15.0, 22.0 - t * 0.02));
    } else {
      state.directorNextFallenAt = t + 3.0;
    }
  }

  // 5. Squad Leader Whistle Backpedal (Beat 4 in story, periodic in endless)
  if ((state.mode === 'endless' || state.beat === 4) && t >= state.directorNextWhistleAt) {
    if (
      state.whistle.phase === 'idle' &&
      (state.mode === 'endless' || state.whistle.stepsCompleted < state.whistle.stepsTarget)
    ) {
      if (triggerWhistleSequence(state)) {
        events.push({ type: 'whistle_prep' });
      }
      state.directorNextWhistleAt = t + (state.mode === 'story' ? 7.6 : 16.0);
    } else {
      state.directorNextWhistleAt = t + 2.0;
    }
  }
}

export function stepSim(state: SimState, dtRaw: number, input: SimInput): SimEvent[] {
  const events: SimEvent[] = [];
  const dt = clamp(dtRaw, 0, 0.1);
  if (dt <= 0) return events;

  if (state.phase === 'title') {
    // Gentle idle rain/breathing animation on title screen
    state.breathPhase = (state.breathPhase + dt * 2.4) % (Math.PI * 2);
    return events;
  }

  if (state.phase === 'epilogue') {
    state.helmetOffProgress = clamp(state.helmetOffProgress + dt * 0.75, 0, 1);
    state.fog = Math.max(0, state.fog - dt * 55);
    state.impactShake = Math.max(0, state.impactShake - dt * 2.6);
    state.flashGlare = Math.max(0, state.flashGlare - dt * 1.5);
    state.breathPhase = (state.breathPhase + dt * 2.1) % (Math.PI * 2);
    return events;
  }

  // Playing phase
  state.time += dt;
  if (state.mode === 'story' && state.time + 1e-8 >= state.storyDuration) state.time = state.storyDuration;
  state.clockText = formatStoryClock(state.time);

  // Decay UI timers & camera feedback
  if (state.callout) {
    state.callout.ttl -= dt;
    if (state.callout.ttl <= 0) {
      const reply = state.callout.voice === 'back';
      state.callout = null;
      if (reply) setCallout(state, '한지훈', { voice: 'fix' }, 1.2);
    }
  }
  if (state.feedbackBanner) {
    state.feedbackBanner.ttl -= dt;
    if (state.feedbackBanner.ttl <= 0) state.feedbackBanner = null;
  }

  state.impactShake = Math.max(0, state.impactShake - dt * 2.6);
  state.impactPushX *= Math.pow(0.04, dt);
  state.impactPushY *= Math.pow(0.04, dt);
  state.stepBackAnim = Math.max(0, state.stepBackAnim - dt * 1.8);
  state.flashGlare = Math.max(0, state.flashGlare - dt * 0.85);
  state.braceCooldown = Math.max(0, state.braceCooldown - dt);
  state.braceJustTimer = Math.max(0, state.braceJustTimer - dt);

  for (let i = state.afterimages.length - 1; i >= 0; i--) {
    const spot = state.afterimages[i]!;
    spot.life -= dt;
    if (spot.life <= 0) state.afterimages.splice(i, 1);
  }

  // 1. Visor Wipe (F)
  const wipePressed = input.wipe && !state.prevInput.wipe;
  if (wipePressed && state.wipeTimer <= 0) {
    state.wipeTimer = WIPE_DURATION_SEC;
    state.isBracing = false;
    state.isReaching = false;
    state.stats.wipesCount++;
    events.push({ type: 'wipe_start' });
  }

  if (state.wipeTimer > 0) {
    state.wipeTimer -= dt;
    // Sweep condensation away progressively and catch breath
    state.fog = Math.max(0, state.fog - (135 / WIPE_DURATION_SEC) * dt);
    state.respiration = Math.max(14, state.respiration - (34 / WIPE_DURATION_SEC) * dt);
    if (state.wipeTimer <= 0) {
      state.wipeTimer = 0;
      state.fog = 0;
      state.wipeClearGrace = 0.65;
      setFeedback(state, '시야 확보', 'good', 1.0);
      events.push({ type: 'wipe_complete' });
    }
  } else if (state.wipeClearGrace > 0) {
    state.wipeClearGrace = Math.max(0, state.wipeClearGrace - dt);
  }

  // 2. Reach under shield to rescue fallen person (E)
  if (state.fallen !== null) {
    // A key held before the fall cannot rescue an unseen person.
    const reaching = input.rescue && (!state.prevInput.rescue || state.isReaching);
    if (reaching && state.wipeTimer <= 0) {
      state.isReaching = true;
      state.isBracing = false;
      state.fallen.rescueProgress += dt / RESCUE_HOLD_SEC;
      if (state.fallen.rescueProgress >= 1.0) {
        const rescuedKind = state.fallen.kind;
        const rescuedLabel = state.fallen.label;
        state.stats.rescuedCount++;
        if (rescuedKind === 'officer') {
          state.stats.rescuedOfficers++;
        } else {
          state.stats.rescuedCitizens++;
        }
        if (rescuedKind === 'yellow_raincoat') {
          state.stats.yellowRaincoatRescued = true;
        }
        state.fallen = null;
        state.isReaching = false;
        state.posture = clamp(state.posture + 8, 0, 100);
        setCallout(state, '구호조', { voice: 'allclear' }, 2.3, true);
        setFeedback(state, `${rescuedLabel} 구조 성공! 구호조 인계`, 'good', 1.6);
        events.push({ type: 'fallen_rescued', kind: rescuedKind });
      }
    } else {
      state.isReaching = false;
      state.fallen.rescueProgress = Math.max(0, state.fallen.rescueProgress - 0.35 * dt);
    }

    if (state.fallen !== null) {
      state.fallen.crushTimer -= dt;
      if (state.fallen.crushTimer <= 0) {
        const crushedKind = state.fallen.kind;
        state.stats.failedRescueCount++;
        state.fallen = null;
        state.isReaching = false;
        state.respiration = clamp(state.respiration + 22, 0, 100);
        state.posture = clamp(state.posture - 10, 0, 100);
        setCallout(state, '구호조', '안 돼, 발밑에 사람 깔렸다! 들것! 들것 앞으로!', 4.2, true);
        setFeedback(state, '발밑 압착 사고 발생!', 'bad', 1.8);
        events.push({ type: 'fallen_crushed', kind: crushedKind });
      }
    }
  } else {
    state.isReaching = false;
  }

  // 3. Plant Boots / Brace (Right-Click or Space)
  if (input.brace && state.wipeTimer <= 0 && !state.isReaching) {
    if (!state.prevInput.brace && state.braceCooldown <= 0) {
      state.braceJustTimer = JUST_BRACE_WINDOW_SEC;
      state.braceCooldown = 0.42;
    }
    state.isBracing = true;
    state.respiration = clamp(state.respiration + 28 * dt, 0, 100);
  } else {
    state.isBracing = false;
    if (state.wipeTimer <= 0) {
      state.respiration = Math.max(16, state.respiration - 13 * dt);
    }
  }

  // 4. Breathing cycle & Dynamic Condensation Fog
  const breathHz = 0.38 + (state.respiration / 100) * 0.92;
  state.breathPhase = (state.breathPhase + dt * breathHz * Math.PI * 2) % (Math.PI * 2);
  if (state.wipeTimer <= 0 && state.wipeClearGrace <= 0) {
    const exhalePulse = 0.62 + 0.76 * Math.max(0, Math.sin(state.breathPhase));
    const baseFogRate = 1.35 + Math.pow(state.respiration / 100, 1.55) * 19.5;
    state.fog = clamp(state.fog + baseFogRate * exhalePulse * dt, 0, 100);
  }

  // Passive posture recovery when not wiping/reaching
  if (!state.isReaching && state.wipeTimer <= 0) {
    const recoveryRate = state.respiration > 80 ? 2.2 : 4.8;
    state.posture = clamp(state.posture + recoveryRate * dt, 0, 100);
  }

  // 5. Shield Position Interpolation
  let targetX = clamp(input.aimX, -1, 1);
  let targetY = clamp(input.aimY, -1, 1);
  if (state.wipeTimer > 0) {
    targetX = -0.25;
    targetY = -0.78;
  } else if (state.isReaching) {
    targetY = -0.58;
  } else {
    if (input.gripLeft) targetX = clamp(targetX - 0.22, -1, 1);
    if (input.gripRight) targetX = clamp(targetX + 0.22, -1, 1);
  }

  const shieldFollowRate = state.isBracing ? 11 : 17;
  const alpha = 1 - Math.exp(-shieldFollowRate * dt);
  state.shieldX += (targetX - state.shieldX) * alpha;
  state.shieldY += (targetY - state.shieldY) * alpha;

  // 6. Left Shoulder Grip — Save Park Tae-jun (A)
  const gripLeftEdge = input.gripLeft && !state.prevInput.gripLeft;
  state.gripLeftAnim = input.gripLeft
    ? clamp(state.gripLeftAnim + dt * 6, 0, 1)
    : Math.max(0, state.gripLeftAnim - dt * 5);

  if (state.taejun.state === 'winding_up') {
    if (gripLeftEdge) {
      state.taejun.restrainProgress += 0.55;
    }
    if (input.gripLeft && state.taejun.restrainProgress > 0) {
      state.taejun.restrainProgress += 2.2 * dt;
    }
    if (state.taejun.restrainProgress >= 1.0) {
      state.taejun.state = 'steady';
      state.taejun.rage = 22;
      state.taejun.restrainProgress = 0;
      state.taejun.savedCount++;
      setCallout(state, '소대장', { voice: 'camera' }, 4.1, true);
      setFeedback(state, '박태준 제지', 'good', 1.3);
      events.push({ type: 'taejun_saved' });
    } else {
      state.taejun.timer -= dt;
      if (state.taejun.timer <= 0) {
        state.taejun.strikes++;
        const separated = state.taejun.strikes >= 2;
        state.taejun.state = separated ? 'separated' : 'lunged';
        state.taejun.timer = separated ? 999 : 4.0;
        state.flashGlare = 0.95; // Press immediately snaps photos!
        state.posture = clamp(state.posture - 12, 0, 100);
        setCallout(
          state,
          '소대장',
          separated
            ? '박 상경 교대! 뒤로 빼! 3번, 왼쪽까지 받쳐!'
            : { voice: 'broken' },
          4.5,
          true,
        );
        setFeedback(
          state,
          separated ? '박태준 교대 · 왼쪽이 비었습니다' : '박태준이 시민에게 방패를 휘둘렀습니다',
          'bad',
          1.8,
        );
        events.push({ type: 'taejun_strike', separated });
      }
    }
  } else if (state.taejun.state === 'lunged') {
    state.taejun.timer -= dt;
    if (state.taejun.timer <= 0) {
      state.taejun.state = 'steady';
      state.taejun.rage = 35;
    }
  }

  // 7. Right Shoulder Grip — Save Kim Min-su (D)
  const gripRightEdge = input.gripRight && !state.prevInput.gripRight;
  state.gripRightAnim = input.gripRight
    ? clamp(state.gripRightAnim + dt * 6, 0, 1)
    : Math.max(0, state.gripRightAnim - dt * 5);

  if (state.minsu.state === 'buckling') {
    if (gripRightEdge) {
      state.minsu.braceProgress += 0.55;
    }
    if (input.gripRight && state.minsu.braceProgress > 0) {
      state.minsu.braceProgress += 2.2 * dt;
    }
    if (state.minsu.braceProgress >= 1.0) {
      state.minsu.state = 'steady';
      state.minsu.panic = 22;
      state.minsu.braceProgress = 0;
      state.minsu.savedCount++;
      setCallout(state, '김민수', { voice: 'relief' }, 3.2, true);
      setFeedback(state, '김민수 부축', 'good', 1.3);
      events.push({ type: 'minsu_saved' });
    } else {
      state.minsu.timer -= dt;
      if (state.minsu.timer <= 0) {
        state.minsu.state = 'separated';
        state.posture = clamp(state.posture - 16, 0, 100);
        state.respiration = clamp(state.respiration + 18, 0, 100);
        setCallout(
          state,
          '소대장',
          '1열 4번 김 이경 빨려 들어갔다! 구호조 투입! 3번 우측 뚫리지 않게 버텨!',
          4.6,
          true,
        );
        setFeedback(state, '김민수 이탈 · 오른쪽이 비었습니다', 'bad', 1.9);
        events.push({ type: 'minsu_separated' });
      }
    }
  }

  // 8. Squad Leader Whistle Backpedal (S)
  const backpedalEdge = input.backpedal && !state.prevInput.backpedal;
  if (state.whistle.phase === 'prep') {
    state.whistle.timer -= dt;
    if (backpedalEdge) {
      if (state.whistle.timer <= 0.14) {
        // Slightly anticipated right on the cusp of the blast — count as clean sync!
        state.whistle.phase = 'idle';
        state.whistle.stepsCompleted++;
        state.stepBackAnim = 1.0;
        state.posture = clamp(state.posture + 10, 0, 100);
        setFeedback(state, `한 걸음 뒤로 (${state.whistle.stepsCompleted}보)`, 'good', 1.3);
        events.push({
          type: 'backpedal_success',
          perfect: true,
          steps: state.whistle.stepsCompleted,
        });
      } else {
        state.posture = clamp(state.posture - 6, 0, 100);
        state.impactShake = Math.max(state.impactShake, 0.35);
        setFeedback(state, '너무 빠릅니다 · 두 번째 호루라기에 맞추세요', 'warn', 1.3);
        events.push({ type: 'backpedal_mistimed' });
      }
    } else if (state.whistle.timer <= 0) {
      state.whistle.phase = 'window';
      state.whistle.timer = WHISTLE_WINDOW_SEC;
      state.whistle.maxTimer = WHISTLE_WINDOW_SEC;
      events.push({ type: 'whistle_blast' });
    }
  } else if (state.whistle.phase === 'window') {
    state.whistle.timer -= dt;
    if (backpedalEdge) {
      const elapsed = state.whistle.maxTimer - state.whistle.timer;
      const perfect = elapsed <= 0.55;
      state.whistle.phase = 'idle';
      state.whistle.stepsCompleted++;
      state.stepBackAnim = 1.0;
      state.posture = clamp(state.posture + (perfect ? 10 : 6), 0, 100);
      setFeedback(
        state,
        perfect
          ? `한 걸음 뒤로 · 균형 +10 (${state.whistle.stepsCompleted}/${state.whistle.stepsTarget})`
          : `한 걸음 뒤로 · 균형 +6 (${state.whistle.stepsCompleted}/${state.whistle.stepsTarget})`,
        'good',
        1.4,
      );
      events.push({
        type: 'backpedal_success',
        perfect,
        steps: state.whistle.stepsCompleted,
      });
    } else if (state.whistle.timer <= 0) {
      state.whistle.phase = 'idle';
      state.whistle.missedCount++;
      state.posture = clamp(state.posture - 15, 0, 100);
      state.impactShake = Math.max(state.impactShake, 0.65);
      setCallout(state, '소대장', { voice: 'back' }, fieldLines.back[2] / 1000 + 0.06, true);
      setFeedback(state, '호루라기 박자 놓침 · 대열 흔들림!', 'bad', 1.5);
      events.push({ type: 'backpedal_missed' });
    }
  } else if (backpedalEdge) {
    // Pressed S with no whistle active
    state.posture = clamp(state.posture - 5, 0, 100);
    state.impactShake = Math.max(state.impactShake, 0.25);
    setFeedback(state, '후퇴 신호를 기다리세요', 'warn', 1.2);
    events.push({ type: 'backpedal_mistimed' });
  }

  // 9. Advance & Resolve Incoming Threats
  for (let i = state.threats.length - 1; i >= 0; i--) {
    const th = state.threats[i]!;
    th.z -= th.speed * dt;
    if (th.z <= 0) {
      state.threats.splice(i, 1);
      resolveThreatImpact(state, th, events);
    }
  }

  // 10. Run Director
  if (state.directorEnabled) {
    runDirector(state, events);
  }

  // 11. Check Endings
  if (state.posture <= 0) {
    state.posture = 0;
    state.phase = 'epilogue';
    state.ending = buildEndingSummary(state, 'line_collapsed');
    events.push({ type: 'ending', outcome: 'line_collapsed' });
  } else if (state.mode === 'story' && state.time >= state.storyDuration) {
    state.phase = 'epilogue';
    state.ending = buildEndingSummary(state, 'survived_bus');
    setCallout(state, '소대장', { voice: 'home' }, 6.0, true);
    events.push({ type: 'ending', outcome: 'survived_bus' });
  }

  // Update previous input memory
  state.prevInput.brace = input.brace;
  state.prevInput.wipe = input.wipe;
  state.prevInput.gripLeft = input.gripLeft;
  state.prevInput.gripRight = input.gripRight;
  state.prevInput.rescue = input.rescue;
  state.prevInput.backpedal = input.backpedal;

  return events;
}
