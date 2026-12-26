import { fieldLines, type FieldCue } from '../field-lines';
import type {
  CrowdAgent,
  DisciplinaryChoice,
  FieldInput,
  FieldState,
  GameState,
  MaintenanceActionType,
  MissionDef,
  Officer,
  PressPhotographer,
  RescueTarget,
  SlotCoord,
  SoundEvent,
} from './types';

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 620;
export const SHUTTER_EDGE = 79;
export const SLOT_SPACING = 26;
export const SHIELD_PLANE_FWD = 20;
export const GATE_OPEN_DURATION = 1.1;
export const GATE_SNATCH_RANGE = 84;
export const JUST_BRACE_WINDOW = 0.35;
export const BERSERK_WARNING_DURATION = 1.6;
export const BERSERK_LUNGE_DURATION = 1.4;
export const RESTRAIN_COOLDOWN = 2.0;

export const MISSIONS: MissionDef[] = [
  {
    index: 0,
    code: '출동 01',
    title: '지하철 4번 출구 셔터 압착',
    subtitle: '끼인 시민 4명 구출',
    timeLabel: '22:40',
    locationLabel: '종로 지하철 4번 출구 앞',
    briefing:
      '지하철 4번 출구 셔터 앞에 시민 4명이 갇혔습니다. 방패벽을 20~50°로 기울여 인파를 옆 차선으로 유도하고, 틈이 나면 Space로 방패를 열어 시민을 구조하세요.',
    objectiveSummary: '셔터 앞 끼인 시민 4명 구출 (압착 위험 100% 도달 전)',
    crowdCount: 78,
    targetCount: 4,
    requiresBusExtraction: false,
    holdDurationSec: 0,
    surgeIntervalSec: 10.5,
    projectileIntervalSec: 6.5,
    rainIntensity: 0.45,
  },
  {
    index: 1,
    code: '출동 02',
    title: '끊어진 선두',
    subtitle: '인파 속 고립 타 분대원 3명 회수 후 버스까지 뒷걸음 철수',
    timeLabel: '00:15',
    locationLabel: '세종로 이면도로 횡단보도',
    briefing:
      '1분대 대원 3명이 고립됐습니다. 세 명을 모두 방패 안으로 데려온 뒤 마우스로 방패를 정면에 유지하고 S로 버스 승차선까지 물러서세요.',
    objectiveSummary: '고립 대원 3명 회수 → 후방 닭장차 승차선까지 철수',
    crowdCount: 92,
    targetCount: 3,
    requiresBusExtraction: true,
    holdDurationSec: 0,
    surgeIntervalSec: 9.2,
    projectileIntervalSec: 5.2,
    rainIntensity: 0.7,
  },
  {
    index: 2,
    code: '출동 03',
    title: '새벽 2시 빗속의 마지막 교대',
    subtitle: '90초 극한 버티기 & 무사고 귀대',
    timeLabel: '02:00',
    locationLabel: '광화문 외곽 차벽 방어선',
    briefing:
      '폭우가 쏟아지는 새벽 2시, 교대까지 90초 남았습니다. 낙오자 두 명을 구조하고 신병의 공황과 고참의 폭주를 막아 마지막 교대를 마치세요.',
    objectiveSummary: '90초 방어선 사수 + 현장 낙오 시민 2명 구출 & 무사고 귀대',
    crowdCount: 104,
    targetCount: 2,
    requiresBusExtraction: false,
    holdDurationSec: 90,
    surgeIntervalSec: 8.0,
    projectileIntervalSec: 4.3,
    rainIntensity: 1.0,
  },
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Deterministic PRNG attached to GameState */
export function nextRand(state: GameState): number {
  let t = (state.seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function makeOfficer(
  id: string,
  name: string,
  rank: Officer['rank'],
  role: Officer['role'],
  bio: string,
  stats: { stamina: number; fear: number; rage: number; shieldHp: number },
): Officer {
  return {
    id,
    name,
    rank,
    role,
    bio,
    stamina: stats.stamina,
    fear: stats.fear,
    rage: stats.rage,
    shieldHp: stats.shieldHp,
    status: 'ok',
    berserkWarning: false,
    berserkWarningTimer: 0,
    berserkActionTimer: 0,
    panicTimer: 0,
    hitFlash: 0,
    lungeOffset: 0,
  };
}

export function createInitialFormation(): [Officer[], Officer[]] {
  const front: Officer[] = [
    makeOfficer('o1', '박태수', '상경', '고참방패', '전입 신병이 다치면 눈이 돌아가는 다혈질 좌익 고참.', {
      stamina: 92,
      fear: 8,
      rage: 34,
      shieldHp: 94,
    }),
    makeOfficer(
      'o2',
      '김민재',
      '이경',
      '방패수',
      '자대 배치 2주차 막내. 방패 손잡이를 꽉 쥐어 손이 하얗게 질렸습니다.',
      {
        stamina: 86,
        fear: 32,
        rage: 4,
        shieldHp: 100,
      },
    ),
    makeOfficer('o3', '정우성', '일경', '방패수', '중앙 좌측 개폐조. 말없이 제 자리를 지키는 중견 방패수.', {
      stamina: 90,
      fear: 14,
      rage: 12,
      shieldHp: 92,
    }),
    makeOfficer('o4', '최동혁', '상경', '고참방패', '중앙 우측 군기반장. 투척물에 맞으면 금세 흥분합니다.', {
      stamina: 94,
      fear: 6,
      rage: 30,
      shieldHp: 86,
    }),
    makeOfficer('o5', '이준호', '이경', '방패수', '안경에 빗방울이 맺힌 신병. 인파의 함성에 호흡이 가빠집니다.', {
      stamina: 84,
      fear: 36,
      rage: 5,
      shieldHp: 100,
    }),
    makeOfficer('o6', '한승우', '일경', '방패수', '우익 담당 방패수. 측면 압력을 흘려내는 감각이 좋습니다.', {
      stamina: 88,
      fear: 16,
      rage: 10,
      shieldHp: 94,
    }),
  ];

  const rear: Officer[] = [
    makeOfficer('o7', '강석현', '수경', '말년', '전역 19일 남은 말년. 옆에 선 대원의 공포가 천천히 오릅니다.', {
      stamina: 88,
      fear: 2,
      rage: 8,
      shieldHp: 90,
    }),
    makeOfficer('o8', '윤지훈', '일경', '방패수', '체력이 넉넉한 후열 예비 방패수. 언제든 전열 교대 가능.', {
      stamina: 96,
      fear: 12,
      rage: 8,
      shieldHp: 100,
    }),
    makeOfficer('o9', '오세훈', '상경', '구호조', '응급낭 휴대. 후열 배치 시 구출 인원 안정화 2배 및 체력 회복.', {
      stamina: 92,
      fear: 10,
      rage: 10,
      shieldHp: 86,
    }),
    makeOfficer(
      'o10',
      '서영민',
      '일경',
      '채증조',
      '후열 배치 시 언론·본부 압박 경감 및 파도 충격 조기 경보.',
      {
        stamina: 90,
        fear: 12,
        rage: 6,
        shieldHp: 84,
      },
    ),
    makeOfficer('o11', '조현우', '수경', '말년', '분대 실세 최고참. 옆에 서 있기만 해도 이경들이 숨을 고릅니다.', {
      stamina: 90,
      fear: 3,
      rage: 10,
      shieldHp: 92,
    }),
    makeOfficer('o12', '배성민', '이경', '방패수', '어제 전입한 막내 예비수입니다. 아직 방패를 다루는 데 서툽니다.', {
      stamina: 88,
      fear: 26,
      rage: 2,
      shieldHp: 100,
    }),
  ];

  return [front, rear];
}

export function createCampaignState(seed = 20080610): GameState {
  return {
    seed,
    phase: 'bus',
    currentMissionIndex: 0,
    completedMissions: [false, false, false],
    formation: createInitialFormation(),
    maintenanceAp: 3,
    maxMaintenanceAp: 3,
    busLogs: [
      '기동 3중대 2분대, 전경버스(닭장차) 내부 대기 중. 출동 전 정비 3회를 배분하고 2×6 대열을 점검하세요.',
    ],
    disciplinaryWarnings: 0,
    maxDisciplinaryWarnings: 2,
    pendingDisciplinary: null,
    commandDelaySec: 0,
    hqTrust: 80,
    squadTrust: 85,
    totalRescued: 0,
    totalJustDeflects: 0,
    totalRestrains: 0,
    totalPressFlashes: 0,
    field: null,
    soundEvents: [],
    nextEntityId: 1,
    campaignEndReason: '',
  };
}

export function getAllOfficers(state: GameState): Officer[] {
  return [...state.formation[0], ...state.formation[1]].filter((o) => !isAbsent(o));
}

// Keep the officer in the seat map for the return trip, but never revive or draw them on duty.
export function isAbsent(officer: Officer): boolean {
  return officer.status === 'injured' || officer.status === 'disciplined';
}

/** Checks if slot (row, col) has an orthogonal adjacent active 수경 (말년) */
export function hasAdjacentMalnyeon(formation: [Officer[], Officer[]], row: 0 | 1, col: number): boolean {
  const neighbors: [number, number][] = [
    [row === 0 ? 1 : 0, col],
    [row, col - 1],
    [row, col + 1],
  ];
  for (const [nr, nc] of neighbors) {
    if (nc < 0 || nc > 5) continue;
    const neighbor = formation[nr as 0 | 1][nc];
    if (
      (neighbor.rank === '수경' || neighbor.role === '말년') &&
      neighbor.status !== 'panic' &&
      !isAbsent(neighbor)
    ) {
      return true;
    }
  }
  return false;
}

export function isMedicActiveInRear(formation: [Officer[], Officer[]]): boolean {
  return formation[1].some((o) => o.role === '구호조' && o.status !== 'panic' && !isAbsent(o));
}

export function isRecorderActiveInRear(formation: [Officer[], Officer[]]): boolean {
  return formation[1].some((o) => o.role === '채증조' && o.status !== 'panic' && !isAbsent(o));
}

/** Phase A: Swap any two slots in the 2×6 formation grid */
export function swapFormationSlots(state: GameState, a: SlotCoord, b: SlotCoord): boolean {
  if (a.col < 0 || a.col > 5 || b.col < 0 || b.col > 5) return false;
  if (state.phase !== 'bus' || (a.row === b.row && a.col === b.col)) return false;
  if (isAbsent(state.formation[a.row][a.col]) && isAbsent(state.formation[b.row][b.col])) return false;

  const temp = state.formation[a.row][a.col];
  state.formation[a.row][a.col] = state.formation[b.row][b.col];
  state.formation[b.row][b.col] = temp;

  const rowLabel = (r: 0 | 1) => (r === 0 ? '전열' : '후열');
  state.busLogs.unshift(
    `대열 변경: ${rowLabel(a.row)} ${a.col + 1}번(${state.formation[a.row][a.col].name}) ↔ ${rowLabel(b.row)} ${b.col + 1}번(${state.formation[b.row][b.col].name})`,
  );
  if (state.busLogs.length > 8) state.busLogs.length = 8;
  return true;
}

function pickHighestStatOfficer(state: GameState, key: 'fear' | 'rage' | 'shieldDeficit'): Officer {
  const all = getAllOfficers(state);
  let best = all[0];
  let bestScore = -1;
  for (const o of all) {
    const score =
      key === 'fear'
        ? o.fear + (o.rank === '이경' ? 5 : 0)
        : key === 'rage'
          ? o.rage + (o.rank === '상경' ? 5 : 0)
          : 100 - o.shieldHp;
    if (score > bestScore) {
      bestScore = score;
      best = o;
    }
  }
  return best;
}

/** Phase A: Spend 1 of 3 Maintenance Action Points */
export function applyMaintenanceAction(
  state: GameState,
  action: MaintenanceActionType,
  targetSlot?: SlotCoord | null,
): { ok: boolean; message: string; voice?: FieldCue } {
  if (state.phase !== 'bus' || state.maintenanceAp <= 0 || state.pendingDisciplinary) {
    return { ok: false, message: '정비 횟수를 모두 사용했습니다.' };
  }

  const targetOfficer =
    targetSlot && targetSlot.col >= 0 && targetSlot.col <= 5
      ? state.formation[targetSlot.row][targetSlot.col]
      : null;

  if ((targetOfficer && isAbsent(targetOfficer)) || !getAllOfficers(state).length) {
    return { ok: false, message: '빈자리는 정비할 수 없습니다.' };
  }
  let msg = '';
  let speaker: Officer | undefined;
  switch (action) {
    case 'calm_rookie': {
      const target = targetOfficer ?? pickHighestStatOfficer(state, 'fear');
      speaker = target;
      const before = Math.round(target.fear);
      target.fear = clamp(target.fear - 45, 0, 100);
      if (target.status === 'panic') target.status = 'ok';
      // Mild ambient calm to other rookies nearby in bus
      for (const o of getAllOfficers(state)) {
        if (o.id !== target.id && o.rank === '이경') {
          o.fear = clamp(o.fear - 10, 0, 100);
        }
      }
      msg = `${target.name} 공포 ${before} → ${Math.round(target.fear)} · 다른 이경 공포 −10`;
      break;
    }
    case 'warn_senior': {
      const target = targetOfficer ?? pickHighestStatOfficer(state, 'rage');
      speaker = target;
      const before = Math.round(target.rage);
      target.rage = clamp(target.rage - 45, 0, 100);
      target.berserkWarning = false;
      target.berserkWarningTimer = 0;
      msg = `${target.rank} ${target.name} 분노 ${before} → ${Math.round(target.rage)}`;
      break;
    }
    case 'spare_shield': {
      const primary = targetOfficer ?? pickHighestStatOfficer(state, 'shieldDeficit');
      primary.shieldHp = 100;
      const others = getAllOfficers(state)
        .filter((o) => o.id !== primary.id)
        .sort((a, b) => a.shieldHp - b.shieldHp)
        .slice(0, 2);
      for (const o of others) {
        o.shieldHp = clamp(o.shieldHp + 45, 0, 100);
      }
      msg = `${primary.name} 방패 교체 · 손상 방패 두 개 보강`;
      break;
    }
    case 'water_ration': {
      for (const o of getAllOfficers(state)) {
        o.stamina = clamp(o.stamina + 35, 0, 100);
        o.fear = clamp(o.fear - 6, 0, 100);
        o.rage = clamp(o.rage - 6, 0, 100);
      }
      msg = '생수 배급 · 전원 체력 +35, 공포와 분노 −6';
      break;
    }
  }

  state.maintenanceAp -= 1;
  const response = { 이경: 'correct', 일경: 'roger', 상경: 'crew', 수경: 'weary' } as const;
  const voice = speaker && response[speaker.rank];
  const message = voice ? `“${fieldLines[voice][0]}” · ${msg}` : msg;
  state.busLogs.unshift(message);
  if (state.busLogs.length > 8) state.busLogs.length = 8;
  return { ok: true, message, voice };
}

/** Phase A: Resolve post-mission berserk disciplinary dilemma */
export function resolveDisciplinaryChoice(state: GameState, choice: DisciplinaryChoice): string {
  const pending = state.pendingDisciplinary;
  if (!pending) return '';

  const all = getAllOfficers(state);
  const offenders = new Set([pending.officerId, ...pending.otherIds]);

  let msg = '';
  if (choice === 'report') {
    for (const offender of all.filter((o) => offenders.has(o.id))) {
      offender.status = 'disciplined';
      offender.rage = clamp(offender.rage - 30, 0, 100);
    }
    // Resentment among seniors + command hesitation next deployment
    for (const o of all) {
      if (o.rank === '상경' && !offenders.has(o.id)) {
        o.rage = clamp(o.rage + 15, 0, 100);
      }
    }
    state.commandDelaySec = 0.26;
    state.hqTrust = clamp(state.hqTrust + 8, 0, 100);
    state.squadTrust = clamp(state.squadTrust - 28, 0, 100);
    state.pendingDisciplinary = null;
    msg = `감찰 보고 완료: ${pending.officerName} 징계 회부. 본부 신임 유지, 단 분대 불신으로 다음 출동에서 명령에 0.26초 늦게 반응합니다.`;
  } else {
    // Cover up ('묵인')
    state.disciplinaryWarnings += 1;
    state.commandDelaySec = 0;
    state.hqTrust = clamp(state.hqTrust - 35, 0, 100);
    state.squadTrust = clamp(state.squadTrust + 15, 0, 100);
    for (const o of all) {
      o.fear = clamp(o.fear - 15, 0, 100);
      o.stamina = clamp(o.stamina + 15, 0, 100);
    }
    state.pendingDisciplinary = null;

    if (state.disciplinaryWarnings >= state.maxDisciplinaryWarnings) {
      state.phase = 'campaign_defeat';
      state.campaignEndReason = `감찰 경고 2회 누적으로 기동 3중대 2분대장 보직해임 (${pending.officerName} 과잉진압 채증 보도 후폭풍)`;
      msg = state.campaignEndReason;
    } else {
      msg = `묵인 선택: ${pending.officerName} 감싸기. 분대 결속 유지(전원 공포 -15·체력 +15), 감찰 경고 ${state.disciplinaryWarnings}/2 누적!`;
    }
  }

  if (state.phase !== 'campaign_defeat' && state.completedMissions[2] && pending.missionIndex === 2) {
    state.phase = 'campaign_victory';
    state.campaignEndReason = '감찰 보고를 마치고 기동 3중대 2분대가 돌아왔다.';
  }

  state.busLogs.unshift(msg);
  if (state.busLogs.length > 8) state.busLogs.length = 8;
  return msg;
}

/** Select / jump directly to a mission in the bus phase (for sequential or quick test play) */
export function selectBusMission(state: GameState, missionIndex: 0 | 1 | 2): void {
  state.currentMissionIndex = missionIndex;
  state.phase = 'bus';
  if (state.maintenanceAp <= 0) {
    state.maintenanceAp = state.maxMaintenanceAp;
  }
  state.busLogs.unshift(`${MISSIONS[missionIndex].code} [${MISSIONS[missionIndex].title}] 출동 준비 단계로 전환.`);
}

// Stagger calls so each rescue competes with a different surge.
function createMissionTargets(mission: 0 | 1 | 2): RescueTarget[] {
  const calls: [number, number, number, string][][] = [
    [
      [0, 466, 215, '셔터 앞 직장인'],
      [11, 290, 268, '넘어진 대학생'],
      [22, 685, 215, '계단 옆 상인'],
      [34, 440, 187, '난간 옆 행인'],
    ],
    [
      [0, 330, 255, '박 이경'],
      [16, 670, 195, '김 일경'],
      [37, 480, 255, '최 상경'],
    ],
    [
      [12, 298, 255, '탈진한 시민'],
      [57, 667, 265, '넘어진 시민'],
    ],
  ];
  return calls[mission].map(([emergesAt, x, y, label], index) => ({
    id: 't' + index,
    label,
    x,
    y,
    emergesAt,
    kind: mission === 1 ? 'officer' : 'civilian',
    state: emergesAt ? 'waiting' : 'trapped',
    pullProgress: 0,
    stabilizeTimer: 0,
    stabilizeTotal: 2.4,
    callPhase: index,
    localCrush: 0.35,
  }));
}

export function gateDistance(field: FieldState, target: RescueTarget): number {
  const gateX = field.fx + Math.cos(field.facing) * 18;
  const gateY = field.fy + Math.sin(field.facing) * 18;
  return Math.hypot(target.x - gateX, target.y - gateY);
}

export function nearestCall(field: FieldState): RescueTarget | undefined {
  return field.targets
    .filter((t) => t.state === 'trapped')
    .sort((a, b) => gateDistance(field, a) - gateDistance(field, b))[0];
}

function createInitialCrowd(state: GameState, count: number, squadY: number): CrowdAgent[] {
  const agents: CrowdAgent[] = [];
  for (let i = 0; i < count; i++) {
    const x = 135 + nextRand(state) * (ARENA_WIDTH - 270);
    const y = 35 + nextRand(state) * (squadY - 125);
    agents.push({
      id: state.nextEntityId++,
      x,
      y,
      vx: (nextRand(state) - 0.5) * 16,
      vy: 28 + nextRand(state) * 22,
      radius: 9 + (i % 3) * 0.8,
      heat: 0.2,
      slidingTimer: 0,
      breachTimer: 0,
      slideDirX: 0,
      slideDirY: 0,
      variant: i % 5,
    });
  }
  return agents;
}

function createPhotographers(): PressPhotographer[] {
  return [
    { id: 'press-left', x: 58, y: 270, aimAngle: 0.22, flashTimer: 0 },
    { id: 'press-right', x: ARENA_WIDTH - 58, y: 300, aimAngle: Math.PI - 0.25, flashTimer: 0 },
  ];
}

/** Deploy from Phase A (Bus) into Phase B (Street Tactics) */
export function startMission(state: GameState, missionIndex?: 0 | 1 | 2): FieldState {
  if (missionIndex !== undefined) {
    state.currentMissionIndex = missionIndex;
  }
  const def = MISSIONS[state.currentMissionIndex];

  // Reset transient combat flags on officers while preserving persistent stats
  for (const row of state.formation) {
    for (const o of row) {
      o.berserkWarning = false;
      o.berserkWarningTimer = 0;
      o.berserkActionTimer = 0;
      o.panicTimer = 0;
      o.hitFlash = 0;
      o.lungeOffset = 0;
      if (o.status === 'panic' || o.status === 'berserk') {
        o.status = 'ok';
        o.fear = Math.min(o.fear, 72);
        o.rage = Math.min(o.rage, 72);
      }
    }
  }

  const startY = def.index === 1 ? 430 : 415;
  const targets = createMissionTargets(def.index);
  const recorderBonus = isRecorderActiveInRear(state.formation) ? 0.35 : 0;

  const field: FieldState = {
    missionIndex: def.index,
    width: ARENA_WIDTH,
    height: ARENA_HEIGHT,
    elapsed: 0,
    fx: ARENA_WIDTH / 2,
    fy: startY,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2, // Facing North into incoming crowd
    cohesion: 100,
    crushPressure: 22,
    isBracing: false,
    braceHeldDuration: 0,
    justDeflectFlash: 0,
    justDeflectCount: 0,
    gateOpenTimer: 0,
    gateCooldown: 0,
    gateBreaches: 0,
    restrainCooldown: 0,
    restrainRingTimer: 0,
    restrainSaves: 0,
    swapCooldown: 0,
    lastSwappedCol: -1,
    swapAnimTimer: 0,
    currentWallAngleDeg: 0,
    isDiagonalDeflecting: false,
    deflectedAgentTicks: 0,
    pressureDrainedTotal: 0,
    nextSurgeIn: 5.5 + recorderBonus,
    surgeTelegraphTimer: 0,
    surgeTelegraphTotal: 1.25 + recorderBonus,
    surgeActiveWaveY: -40,
    surgeCount: 0,
    nextProjectileIn: def.projectileIntervalSec * 0.75,
    projectiles: [],
    photographers: createPhotographers(),
    pressFlashTimer: 0,
    pressFlashes: 0,
    crowd: createInitialCrowd(state, def.crowdCount, startY),
    crowdFlowAngle: Math.PI / 2, // Flowing South (+Y)
    crowdFrenzyTimer: 0,
    gapPenetrations: 0,
    targets,
    rescuedCount: 0,
    totalTargets: targets.length,
    busZoneY: 515,
    extractedAtBus: false,
    outOfBoundsTimer: 0,
    disciplinaryStrikes: 0,
    commandQueue: [],
    callouts: [],
    radioLog: [
      fieldLines.depart[0],
      isRecorderActiveInRear(state.formation)
        ? '채증조 서영민입니다. 후열에서 보고하겠습니다.'
        : '후열에 채증조가 없다. 앞줄이 직접 보고해라.',
    ],
    screenShake: 0,
    outcome: 'ongoing',
    outcomeReason: '',
  };

  state.field = field;
  state.phase = 'field';
  return field;
}

export function pushRadio(field: FieldState, text: string): void {
  if (field.radioLog[0] === text) return;
  field.radioLog.unshift(text);
  if (field.radioLog.length > 6) field.radioLog.length = 6;
}

export function addCallout(
  state: GameState,
  field: FieldState,
  x: number,
  y: number,
  text: string,
  color: string,
): void {
  field.callouts.push({
    id: state.nextEntityId++,
    x,
    y,
    text,
    color,
    life: 1.35,
    maxLife: 1.35,
  });
  if (field.callouts.length > 14) {
    field.callouts.shift();
  }
}

function emitSound(state: GameState, ev: SoundEvent): void {
  state.soundEvents.push(ev);
}

/** Compute lateral offset along shield line for column 0..5 */
export function getColumnLateralOffset(col: number, gateOpen: boolean): number {
  const base = (col - 2.5) * SLOT_SPACING;
  if (!gateOpen) return base;
  return col <= 2 ? base - 19 : base + 19;
}

/** Compute world position of an officer slot in the 2×6 formation */
export function getSlotWorldPos(
  field: FieldState,
  formation: [Officer[], Officer[]],
  row: 0 | 1,
  col: number,
): { x: number; y: number } {
  const officer = formation[row][col];
  const fwdX = Math.cos(field.facing);
  const fwdY = Math.sin(field.facing);
  const rightX = -Math.sin(field.facing);
  const rightY = Math.cos(field.facing);

  const gateOpen = field.gateOpenTimer > 0 && row === 0;
  const lat = getColumnLateralOffset(col, gateOpen);
  const baseFwd = row === 0 ? 14 + officer.lungeOffset : field.isBracing ? -4 : -20;

  return {
    x: field.fx + fwdX * baseFwd + rightX * lat,
    y: field.fy + fwdY * baseFwd + rightY * lat,
  };
}

export function isColumnShieldActive(formation: [Officer[], Officer[]], col: number): boolean {
  const front = formation[0][col];
  return front.status !== 'panic' && !isAbsent(front);
}

function enqueueOrRunCommand(
  state: GameState,
  kind: 'brace_on' | 'brace_off' | 'gate' | 'swap_col' | 'auto_swap' | 'restrain',
  col?: number,
): boolean {
  const field = state.field;
  if (!field || field.outcome !== 'ongoing') return false;

  if (state.commandDelaySec > 0.01) {
    field.commandQueue.push({
      executeAt: field.elapsed + state.commandDelaySec,
      kind,
      col,
    });
    return true;
  }
  return executeFieldCommandImmediate(state, kind, col);
}

function executeFieldCommandImmediate(
  state: GameState,
  kind: 'brace_on' | 'brace_off' | 'gate' | 'swap_col' | 'auto_swap' | 'restrain',
  col?: number,
): boolean {
  const field = state.field;
  if (!field || field.outcome !== 'ongoing') return false;

  switch (kind) {
    case 'brace_on': {
      if (!field.isBracing) {
        // Check if squad has minimum stamina to brace
        const front = state.formation[0].filter((o) => !isAbsent(o));
        const avgStamina = front.reduce((sum, o) => sum + o.stamina, 0) / Math.max(1, front.length);
        if (avgStamina < 6) return false;
        field.isBracing = true;
        field.braceHeldDuration = 0.001;
        // If surge wave is right within JUST_BRACE_WINDOW of hitting, check on impact (or instant if telegraph <= 0.06)
      }
      return true;
    }
    case 'brace_off': {
      field.isBracing = false;
      field.braceHeldDuration = 0;
      return true;
    }
    case 'gate': {
      return executeShieldGateImmediate(state);
    }
    case 'swap_col': {
      if (col === undefined) return false;
      return executeSwapColumnImmediate(state, col);
    }
    case 'auto_swap': {
      return executeAutoSwapImmediate(state);
    }
    case 'restrain': {
      return executeRestrainWhistleImmediate(state);
    }
  }
}

export function setBraceInput(state: GameState, braceHeld: boolean): void {
  const field = state.field;
  if (!field) return;
  const alreadyQueuedOn = field.commandQueue.some((c) => c.kind === 'brace_on');
  const alreadyQueuedOff = field.commandQueue.some((c) => c.kind === 'brace_off');
  if (braceHeld && !field.isBracing && !alreadyQueuedOn) {
    enqueueOrRunCommand(state, 'brace_on');
  } else if (!braceHeld && (field.isBracing || alreadyQueuedOn) && !alreadyQueuedOff) {
    enqueueOrRunCommand(state, 'brace_off');
  }
}

/** Space: Open Shield Gate for 1.1s and snatch nearby rescue targets */
export function triggerShieldGate(state: GameState): boolean {
  return enqueueOrRunCommand(state, 'gate');
}

function executeShieldGateImmediate(state: GameState): boolean {
  const field = state.field;
  if (!field || field.gateOpenTimer > 0 || field.gateCooldown > 0) return false;

  field.gateOpenTimer = GATE_OPEN_DURATION;
  field.gateCooldown = 1.6;
  emitSound(state, { type: 'gate_open' });

  // Attempt immediate snatch of nearby trapped targets
  trySnatchNearbyTargets(state, field);
  return true;
}

function trySnatchNearbyTargets(state: GameState, field: FieldState): number {
  let snatched = 0;
  for (const t of field.targets) {
    if (t.state !== 'trapped') continue;
    if (gateDistance(field, t) <= GATE_SNATCH_RANGE) {
      t.state = 'pulling';
      t.pullProgress = 0;
      snatched++;
      emitSound(state, { type: 'rescue_snatch', voice: 'gate' });
      addCallout(state, field, t.x, t.y - 14, `${t.label} 구조 중`, '#4ade80');
      pushRadio(field, fieldLines.gate[0]);
    }
  }
  return snatched;
}

/** 1..6: Swap front-row officer and rear-row partner in column 0..5 */
export function swapColumnInField(state: GameState, col: number): boolean {
  return enqueueOrRunCommand(state, 'swap_col', col);
}

function executeSwapColumnImmediate(state: GameState, col: number): boolean {
  const field = state.field;
  if (!field || col < 0 || col > 5 || field.swapCooldown > 0) return false;

  const front = state.formation[0][col];
  const rear = state.formation[1][col];

  if (isAbsent(rear)) return false;

  // Clear berserk lunge or front panic exposure when pulled back
  if (front.berserkWarning) {
    front.berserkWarning = false;
    front.berserkWarningTimer = 0;
    front.rage = Math.min(front.rage, 65);
  }
  front.lungeOffset = 0;
  rear.lungeOffset = 0;

  state.formation[0][col] = rear;
  state.formation[1][col] = front;

  field.swapCooldown = 0.35;
  field.lastSwappedCol = col;
  field.swapAnimTimer = 0.35;
  emitSound(state, { type: 'swap' });
  const pos = getSlotWorldPos(field, state.formation, 0, col);
  addCallout(state, field, pos.x, pos.y - 16, `${col + 1}열 교대 (${rear.name}↑)`, '#93c5fd');
  return true;
}

/** Q: Auto-swap the most endangered front-row column with its rear-row partner */
export function autoSwapEndangeredColumn(state: GameState): boolean {
  return enqueueOrRunCommand(state, 'auto_swap');
}

function executeAutoSwapImmediate(state: GameState): boolean {
  const field = state.field;
  if (!field || field.swapCooldown > 0) return false;

  let bestCol = -1;
  let bestDanger = -1;

  for (let c = 0; c < 6; c++) {
    const f = state.formation[0][c];
    const r = state.formation[1][c];
    if (r.status === 'panic' || isAbsent(r)) continue;

    let danger = 0;
    if (f.status === 'panic' || isAbsent(f)) danger += 200;
    if (f.berserkWarning) danger += 170;
    danger += f.fear * 1.15;
    danger += f.rage * 1.05;
    danger += (100 - f.shieldHp) * 1.1;
    danger += (100 - f.stamina) * 0.85;

    // Slight preference against pushing medic/recorder to front unless truly critical
    if ((r.role === '구호조' || r.role === '채증조') && danger < 140) {
      danger -= 55;
    }
    // Prefer rear officer who actually has higher stamina/shield & lower fear/rage
    const rearReadiness = r.stamina * 0.5 + r.shieldHp * 0.5 - r.fear * 0.4 - r.rage * 0.4;
    const frontReadiness = f.stamina * 0.5 + f.shieldHp * 0.5 - f.fear * 0.4 - f.rage * 0.4;
    if (rearReadiness <= frontReadiness && f.status === 'ok' && !f.berserkWarning) continue;

    if (danger > bestDanger) {
      bestDanger = danger;
      bestCol = c;
    }
  }

  if (bestCol === -1) return false;
  return executeSwapColumnImmediate(state, bestCol);
}

/** E: Squad leader whistle & restrain grab */
export function triggerRestrainWhistle(state: GameState): boolean {
  return enqueueOrRunCommand(state, 'restrain');
}

function cameraOrder(officer: Officer) {
  return officer.rank === '상경' && officer.name.startsWith('박') ? 'camera' : 'warning';
}

function executeRestrainWhistleImmediate(state: GameState): boolean {
  const field = state.field;
  if (!field || field.restrainCooldown > 0) return false;

  field.restrainCooldown = RESTRAIN_COOLDOWN;
  field.restrainRingTimer = 0.55;
  let order: FieldCue | undefined;

  let acted = false;
  for (let r = 0 as 0 | 1; r <= 1; r = (r + 1) as 0 | 1) {
    for (let c = 0; c < 6; c++) {
      const o = state.formation[r][c];
      if (isAbsent(o)) continue;
      const pos = getSlotWorldPos(field, state.formation, r, c);

      if (o.berserkWarning) {
        o.berserkWarning = false;
        o.berserkWarningTimer = 0;
        o.rage = Math.min(o.rage, 40);
        o.lungeOffset = 0;
        field.restrainSaves += 1;
        state.totalRestrains += 1;
        acted = true;
        addCallout(state, field, pos.x, pos.y - 18, `${o.name} 폭주 제지!`, '#fbbf24');
        order ??= cameraOrder(o);
      } else if (o.status === 'panic') {
        o.status = 'ok';
        o.panicTimer = 0;
        o.fear = 50;
        o.lungeOffset = 0;
        acted = true;
        addCallout(state, field, pos.x, pos.y - 18, `${o.name} 정신 차려!`, '#38bdf8');
        pushRadio(field, `${o.name}, 어깨 붙여! 옆 사람 놓치지 마!`);
      } else {
        // Minor composure steady effect across formation
        o.fear = clamp(o.fear - 4, 0, 100);
        o.rage = clamp(o.rage - 4, 0, 100);
      }
    }
  }

  emitSound(state, { type: 'whistle', voice: order });
  if (order) pushRadio(field, fieldLines[order][0]);
  if (!acted) {
    addCallout(state, field, field.fx, field.fy - 28, '대열 정비', '#e2e8f0');
  }
  return true;
}

/** Trigger an incoming major crowd Surge Wave (파도 충격) */
export function triggerSurgeWave(state: GameState, customTelegraphSec?: number): void {
  const field = state.field;
  if (!field) return;
  const recorderBonus = isRecorderActiveInRear(state.formation) ? 0.3 : 0;
  const duration = customTelegraphSec ?? 1.15 + recorderBonus;
  field.surgeTelegraphTimer = duration;
  field.surgeTelegraphTotal = duration;
  field.surgeActiveWaveY = Math.max(20, field.fy - 185);
  field.surgeCount += 1;
  emitSound(state, { type: 'surge_warn', voice: 'join' });
  pushRadio(field, fieldLines.join[0]);
}

function checkOfficerRageThreshold(
  state: GameState,
  field: FieldState,
  officer: Officer,
  pos: { x: number; y: number },
): void {
  if (officer.rage >= 100 && officer.status === 'ok' && !officer.berserkWarning) {
    officer.rage = 100;
    officer.berserkWarning = true;
    officer.berserkWarningTimer = BERSERK_WARNING_DURATION;
    const voice = officer.rank === '상경' || officer.rank === '수경' ? 'fury' : 'warning';
    emitSound(state, { type: 'berserk_warn', voice });
    addCallout(state, field, pos.x, pos.y - 22, `${officer.name} 튀어나간다! [E] 제지!`, '#ef4444');
    pushRadio(field, fieldLines[voice][0]);
  }
}

function eruptOfficerBerserk(
  state: GameState,
  field: FieldState,
  officer: Officer,
  row: 0 | 1,
  col: number,
): void {
  officer.berserkWarning = false;
  officer.berserkWarningTimer = 0;
  officer.status = 'berserk';
  officer.berserkActionTimer = BERSERK_LUNGE_DURATION;
  officer.lungeOffset = 38;

  const pos = getSlotWorldPos(field, state.formation, row, col);
  emitSound(state, { type: 'berserk_lunge', voice: cameraOrder(officer) });
  emitSound(state, { type: 'camera_flash' });

  // Knock nearby crowd back violently -> triggers press flash & crowd frenzy!
  for (const agent of field.crowd) {
    const dx = agent.x - pos.x;
    const dy = agent.y - pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 75 && dist > 0.1) {
      agent.vx += (dx / dist) * 145;
      agent.vy += (dy / dist) * 145;
      agent.heat = 1.0;
    }
  }

  // Trigger nearest press photographer camera flash
  let nearestPress = field.photographers[0];
  let bestD = Infinity;
  for (const p of field.photographers) {
    const d = Math.hypot(pos.x - p.x, pos.y - p.y);
    if (d < bestD) {
      bestD = d;
      nearestPress = p;
    }
  }
  if (nearestPress) {
    nearestPress.flashTimer = 1.1;
    nearestPress.aimAngle = Math.atan2(pos.y - nearestPress.y, pos.x - nearestPress.x);
  }

  const hasRecorder = isRecorderActiveInRear(state.formation);
  field.pressFlashTimer = 1.0;
  field.pressFlashes += 1;
  state.totalPressFlashes += 1;
  field.crowdFrenzyTimer = hasRecorder ? 4.8 : 7.5;
  field.disciplinaryStrikes += 1;
  field.cohesion = clamp(field.cohesion - (hasRecorder ? 10 : 16), 0, 100);
  field.screenShake = 10;

  if (state.pendingDisciplinary) {
    const pending = state.pendingDisciplinary;
    if (pending.officerId !== officer.id && !pending.otherIds.includes(officer.id)) {
      pending.otherIds.push(officer.id);
      pending.officerName += ', ' + officer.name;
    }
  } else
    state.pendingDisciplinary = {
      officerId: officer.id,
      otherIds: [],
      officerName: `${officer.rank} ${officer.name}`,
      missionIndex: field.missionIndex,
    };

  addCallout(state, field, pos.x, pos.y - 24, '대열 이탈 · 기자 촬영', '#f87171');
  pushRadio(field, fieldLines[cameraOrder(officer)][0]);
}

// A shattered shield can no longer absorb a direct, unbraced hit.
function evacuate(state: GameState, field: FieldState, col: number) {
  const o = state.formation[0][col];
  if (isAbsent(o)) return;
  o.status = 'injured';
  o.berserkWarning = false;
  o.berserkWarningTimer = 0;
  o.lungeOffset = 0;
  const pos = getSlotWorldPos(field, state.formation, 0, col);
  emitSound(state, { type: 'shield_crack' });
  addCallout(state, field, pos.x, pos.y - 22, o.name + ' 후송', '#ff967e');
  pushRadio(field, `구호조! ${o.name} 다쳤다! ${col + 1}번 뒷줄, 앞으로!`);
}

function resolveSurgeWaveImpact(state: GameState, field: FieldState): void {
  const fwdX = Math.cos(field.facing);
  const fwdY = Math.sin(field.facing);
  const rightX = -Math.sin(field.facing);
  const rightY = Math.cos(field.facing);

  const isJustDeflect =
    field.isBracing && field.braceHeldDuration > 0 && field.braceHeldDuration <= JUST_BRACE_WINDOW;

  if (isJustDeflect) {
    // 저스트 흘리기 (Just Deflect): cyan spark, zero knockback, stamina bonus, pressure dispersal!
    field.justDeflectFlash = 0.75;
    field.justDeflectCount += 1;
    state.totalJustDeflects += 1;
    field.crushPressure = clamp(field.crushPressure - 22, 0, 100);
    field.cohesion = clamp(field.cohesion + 8, 0, 100);

    for (const o of getAllOfficers(state)) {
      o.stamina = clamp(o.stamina + 16, 0, 100);
      o.fear = clamp(o.fear - 9, 0, 100);
    }

    // Disperse nearby crowd sideways cleanly along shield tangent
    for (const agent of field.crowd) {
      const relX = agent.x - field.fx;
      const relY = agent.y - field.fy;
      const localFwd = relX * fwdX + relY * fwdY;
      const localLat = relX * rightX + relY * rightY;
      if (localFwd > -10 && localFwd < 88 && Math.abs(localLat) < 120) {
        const dir = localLat >= 0 ? 1 : -1;
        agent.vx = rightX * dir * 135 + fwdX * 45;
        agent.vy = rightY * dir * 135 + fwdY * 45;
        agent.slidingTimer = 0.55;
        agent.heat = Math.max(0, agent.heat - 0.5);
      }
    }

    emitSound(state, { type: 'just_deflect', voice: 'brace' });
    addCallout(state, field, field.fx, field.fy - 34, '충격 분산 · 체력 회복', '#22d3ee');
    pushRadio(field, fieldLines.brace[0]);
    return;
  }

  if (field.isBracing) {
    // Held brace absorbs most knockback, moderate shield/stamina toll
    field.fy = clamp(field.fy + 7, 90, ARENA_HEIGHT - 48);
    field.crushPressure = clamp(field.crushPressure + 5, 0, 100);
    field.screenShake = 4;
    for (let c = 0; c < 6; c++) {
      const f = state.formation[0][c];
      const r = state.formation[1][c];
      if (!isAbsent(r)) r.stamina = clamp(r.stamina - 5, 0, 100);
      if (isAbsent(f)) continue;
      f.shieldHp = clamp(f.shieldHp - 5, 0, 100);
      f.stamina = clamp(f.stamina - 7, 0, 100);
    }
    emitSound(state, { type: 'shield_hit', intensity: 0.9 });
    addCallout(state, field, field.fx, field.fy - 30, '버티기 성공 · 체력 소모', '#93c5fd');
  } else {
    // Unbraced surge hit: heavy knockback, cohesion loss, rookie fear & senior rage spikes!
    field.fx = clamp(field.fx - fwdX * 26, 120, ARENA_WIDTH - 120);
    field.fy = clamp(field.fy - fwdY * 26, 90, ARENA_HEIGHT - 48);
    field.cohesion = clamp(field.cohesion - 17, 0, 100);
    field.crushPressure = clamp(field.crushPressure + 14, 0, 100);
    field.screenShake = 11;

    for (let c = 0; c < 6; c++) {
      const f = state.formation[0][c];
      const pos = getSlotWorldPos(field, state.formation, 0, c);
      if (isAbsent(f)) continue;
      const oldShield = f.shieldHp;
      f.shieldHp = clamp(f.shieldHp - 11, 0, 100);
      if (!f.shieldHp) {
        evacuate(state, field, c);
        continue;
      }
      if (oldShield >= 40 && f.shieldHp < 40) {
        emitSound(state, { type: 'shield_crack' });
      }
      f.hitFlash = 1.0;

      const malnyeonMult = hasAdjacentMalnyeon(state.formation, 0, c) ? 0.42 : 1.0;
      const fearMult = f.rank === '이경' ? 2.1 : f.rank === '일경' ? 1.0 : 0.45;
      f.fear = clamp(f.fear + 16 * fearMult * malnyeonMult, 0, 100);
      if (f.fear >= 100 && f.status === 'ok') {
        f.status = 'panic';
        f.panicTimer = 8.0;
        addCallout(state, field, pos.x, pos.y - 18, `${f.name} 공황! 방패 놓침!`, '#60a5fa');
      }

      if (f.rank === '상경') {
        f.rage = clamp(f.rage + 18, 0, 100);
        checkOfficerRageThreshold(state, field, f, pos);
      }
    }

    emitSound(state, { type: 'shield_hit', intensity: 1.0 });
    addCallout(state, field, field.fx, field.fy - 32, '대열 밀림 · 압착 위험 증가', '#f87171');
    pushRadio(field, '앞줄 밀린다! 어깨 붙여!');
  }
}

/** Step Phase B (Field Tactics) by dt seconds */
export function stepField(state: GameState, input: FieldInput, dtRaw: number): void {
  const field = state.field;
  if (state.phase !== 'field' || !field || field.outcome !== 'ongoing' || dtRaw <= 0) return;

  const dt = clamp(dtRaw, 0.001, 0.05);
  field.elapsed += dt;

  // Sync brace state with command delay support
  setBraceInput(state, input.braceHeld);

  // Process delayed commands (when commandDelaySec > 0 after 감찰 보고)
  if (field.commandQueue.length > 0) {
    const remaining = [];
    for (const cmd of field.commandQueue) {
      if (field.elapsed >= cmd.executeAt) {
        executeFieldCommandImmediate(state, cmd.kind, cmd.col);
      } else {
        remaining.push(cmd);
      }
    }
    field.commandQueue = remaining;
  }

  // Cooldowns & visual timers
  field.gateCooldown = Math.max(0, field.gateCooldown - dt);
  field.restrainCooldown = Math.max(0, field.restrainCooldown - dt);
  field.restrainRingTimer = Math.max(0, field.restrainRingTimer - dt);
  field.swapCooldown = Math.max(0, field.swapCooldown - dt);
  field.swapAnimTimer = Math.max(0, field.swapAnimTimer - dt);
  field.justDeflectFlash = Math.max(0, field.justDeflectFlash - dt);
  field.pressFlashTimer = Math.max(0, field.pressFlashTimer - dt);
  field.crowdFrenzyTimer = Math.max(0, field.crowdFrenzyTimer - dt);
  field.screenShake = Math.max(0, field.screenShake - dt * 24);
  for (const p of field.photographers) {
    p.flashTimer = Math.max(0, p.flashTimer - dt);
  }
  for (let i = field.callouts.length - 1; i >= 0; i--) {
    field.callouts[i].life -= dt;
    field.callouts[i].y -= 16 * dt;
    if (field.callouts[i].life <= 0) {
      field.callouts.splice(i, 1);
    }
  }

  if (field.gateOpenTimer > 0) {
    field.gateOpenTimer = Math.max(0, field.gateOpenTimer - dt);
    trySnatchNearbyTargets(state, field);
  }

  // Smoothly rotate formation facing toward mouse cursor (aimX, aimY)
  const aimDx = input.aimX - field.fx;
  const aimDy = input.aimY - field.fy;
  if (aimDx * aimDx + aimDy * aimDy > 16) {
    const desiredFacing = Math.atan2(aimDy, aimDx);
    const diff = normalizeAngle(desiredFacing - field.facing);
    const turnRate = (field.isBracing ? 1.65 : 3.6) * dt;
    field.facing = normalizeAngle(field.facing + clamp(diff, -turnRate, turnRate));
  }

  const fwdX = Math.cos(field.facing);
  const fwdY = Math.sin(field.facing);
  const rightX = -Math.sin(field.facing);
  const rightY = Math.cos(field.facing);

  // Formation movement & controlled backpedal physics
  let mx = input.moveX;
  let my = input.moveY;
  const mLen = Math.hypot(mx, my);
  if (mLen > 1) {
    mx /= mLen;
    my /= mLen;
  }

  const moveFwdDot = mx * fwdX + my * fwdY;
  let speed = 78;
  if (field.isBracing) {
    speed = 34;
  } else if (moveFwdDot < -0.25) {
    // Controlled backpedal keeps shields facing cursor; sprinting backward too fast drops cohesion!
    if (input.sprintBack) {
      speed = 112;
      field.cohesion = clamp(field.cohesion - 19 * dt, 0, 100);
    } else {
      speed = 62;
    }
  }

  field.vx = mx * speed;
  field.vy = my * speed;
  field.fx = clamp(field.fx + field.vx * dt, 118, ARENA_WIDTH - 118);
  // The open gate extends 84 px to each side. Reserve room to turn by the shutter.
  const northLimit = field.missionIndex === 0 ? SHUTTER_EDGE + 100 : 100;
  field.fy = clamp(field.fy + field.vy * dt, northLimit, ARENA_HEIGHT - 46);

  // Brace continuous stamina drain!
  if (field.isBracing) {
    field.braceHeldDuration += dt;
    let exhaustedCount = 0;
    for (let c = 0; c < 6; c++) {
      const f = state.formation[0][c];
      const r = state.formation[1][c];
      if (!isAbsent(r)) r.stamina = clamp(r.stamina - 11.5 * dt, 0, 100);
      if (isAbsent(f)) continue;
      f.stamina = clamp(f.stamina - 15.5 * dt, 0, 100);
      if (f.stamina <= 1) exhaustedCount++;
    }
    if (exhaustedCount >= 3) {
      field.isBracing = false;
      field.braceHeldDuration = 0;
      addCallout(state, field, field.fx, field.fy - 26, '탈진으로 결속 해제!', '#fb923c');
    }
  }

  // Officer recovery, panic, and berserk warning timers
  const hasMedic = isMedicActiveInRear(state.formation);
  for (let r = 0 as 0 | 1; r <= 1; r = (r + 1) as 0 | 1) {
    for (let c = 0; c < 6; c++) {
      const o = state.formation[r][c];
      if (isAbsent(o)) continue;
      o.hitFlash = Math.max(0, o.hitFlash - dt * 3.2);
      const nearMalnyeon = hasAdjacentMalnyeon(state.formation, r, c);

      if (r === 1 && !field.isBracing) {
        // Rear row recovers stamina, fear, and rage!
        o.stamina = clamp(o.stamina + (hasMedic ? 13.5 : 8.5) * dt, 0, 100);
        o.fear = clamp(o.fear - (nearMalnyeon ? 11 : 6.5) * dt, 0, 100);
        o.rage = clamp(o.rage - 8.5 * dt, 0, 100);
        if (o.status === 'panic' && o.fear < 45) {
          o.status = 'ok';
        }
      } else if (r === 0 && !field.isBracing) {
        // Front row mild stamina breathing when not bracing
        o.stamina = clamp(o.stamina + (hasMedic ? 4.2 : 2.2) * dt, 0, 100);
        if (nearMalnyeon) {
          o.fear = clamp(o.fear - 2.6 * dt, 0, 100);
        }
      }

      if (o.berserkWarning) {
        o.berserkWarningTimer -= dt;
        o.lungeOffset = 14 + Math.sin(field.elapsed * 28) * 2.5;
        if (o.berserkWarningTimer <= 0) {
          eruptOfficerBerserk(state, field, o, r, c);
        }
      } else if (o.status === 'berserk') {
        o.berserkActionTimer -= dt;
        o.lungeOffset = Math.max(0, 38 * (o.berserkActionTimer / BERSERK_LUNGE_DURATION));
        if (o.berserkActionTimer <= 0) {
          o.status = 'ok';
          o.rage = 32;
          o.stamina = clamp(o.stamina - 22, 5, 100);
          o.lungeOffset = 0;
        }
      } else if (o.status === 'panic') {
        o.lungeOffset = -10;
        o.panicTimer -= dt;
        if (o.panicTimer <= 0 && r === 1) {
          o.status = 'ok';
          o.fear = 55;
          o.lungeOffset = 0;
        }
      } else {
        o.lungeOffset = 0;
      }
    }
  }

  // Surge wave director
  const def = MISSIONS[field.missionIndex];
  if (field.surgeTelegraphTimer > 0) {
    field.surgeTelegraphTimer -= dt;
    const progress = 1 - clamp(field.surgeTelegraphTimer / Math.max(0.1, field.surgeTelegraphTotal), 0, 1);
    field.surgeActiveWaveY = field.fy - 180 + progress * 165;
    if (field.surgeTelegraphTimer <= 0) {
      field.surgeTelegraphTimer = 0;
      resolveSurgeWaveImpact(state, field);
    }
  } else {
    field.nextSurgeIn -= dt;
    if (field.nextSurgeIn <= 0) {
      field.nextSurgeIn = def.surgeIntervalSec * (field.crowdFrenzyTimer > 0 ? 0.72 : 1.0);
      triggerSurgeWave(state);
    }
  }

  field.fy = Math.max(northLimit, field.fy);

  // Thrown projectiles director
  field.nextProjectileIn -= dt * (field.crowdFrenzyTimer > 0 ? 1.55 : 1.0);
  if (field.nextProjectileIn <= 0 && field.crowd.length > 0) {
    field.nextProjectileIn = def.projectileIntervalSec;
    const targetCol = Math.floor(nextRand(state) * 6);
    const slotPos = getSlotWorldPos(field, state.formation, 0, targetCol);
    const originX = clamp(slotPos.x + (nextRand(state) - 0.5) * 200, 120, ARENA_WIDTH - 120);
    const originY = Math.max(30, field.fy - 230 - nextRand(state) * 70);
    field.projectiles.push({
      id: state.nextEntityId++,
      kind: nextRand(state) < 0.65 ? 'bottle' : 'placard',
      startX: originX,
      startY: originY,
      targetX: slotPos.x,
      targetY: slotPos.y,
      x: originX,
      y: originY,
      progress: 0,
      duration: 1.15,
    });
  }

  // Update flying projectiles
  for (let i = field.projectiles.length - 1; i >= 0; i--) {
    const p = field.projectiles[i];
    p.progress += dt / p.duration;
    p.x = p.startX + (p.targetX - p.startX) * p.progress;
    p.y = p.startY + (p.targetY - p.startY) * p.progress;

    if (p.progress >= 1) {
      field.projectiles.splice(i, 1);
      // Check if it hits a front-row officer near (targetX, targetY)
      let hitCol = -1;
      let hitDist = 34;
      for (let c = 0; c < 6; c++) {
        if (isAbsent(state.formation[0][c])) continue;
        const sp = getSlotWorldPos(field, state.formation, 0, c);
        const d = Math.hypot(sp.x - p.x, sp.y - p.y);
        if (d < hitDist) {
          hitDist = d;
          hitCol = c;
        }
      }
      if (hitCol !== -1) {
        const officer = state.formation[0][hitCol];
        const pos = getSlotWorldPos(field, state.formation, 0, hitCol);
        officer.hitFlash = 1.0;
        const oldShield = officer.shieldHp;
        officer.shieldHp = clamp(officer.shieldHp - (field.isBracing ? 3.5 : 7.5), 0, 100);
        if (!officer.shieldHp && !field.isBracing) {
          evacuate(state, field, hitCol);
          continue;
        }
        if (oldShield >= 35 && officer.shieldHp < 35) {
          emitSound(state, { type: 'shield_crack' });
        } else {
          emitSound(state, { type: 'shield_hit', intensity: 0.75 });
        }

        const rageGain = officer.rank === '상경' || officer.role === '고참방패' ? (field.isBracing ? 16 : 27) : 8;
        officer.rage = clamp(officer.rage + rageGain, 0, 100);
        if (officer.rank === '이경') {
          const malnyeonMult = hasAdjacentMalnyeon(state.formation, 0, hitCol) ? 0.42 : 1.0;
          officer.fear = clamp(officer.fear + 11 * malnyeonMult, 0, 100);
        }
        checkOfficerRageThreshold(state, field, officer, pos);
      }
    }
  }

  // Diagonal Deflection angle calculation relative to incoming crowd flow
  const flowX = Math.cos(field.crowdFlowAngle);
  const flowY = Math.sin(field.crowdFlowAngle);
  const headOnDot = -(flowX * fwdX + flowY * fwdY);
  const tanDot = flowX * rightX + flowY * rightY;
  const wallTiltDeg = (Math.acos(clamp(headOnDot, -1, 1)) * 180) / Math.PI;
  field.currentWallAngleDeg = wallTiltDeg;

  // Sweet spot: 20°..65° diagonal tilt (covers both 20°–50° tilt off head-on AND 20°–50° wall-to-flow angle!)
  let deflectFactor = 0;
  if (wallTiltDeg >= 16 && wallTiltDeg <= 72) {
    if (wallTiltDeg < 22) {
      deflectFactor = 0.55 + ((wallTiltDeg - 16) / 6) * 0.45;
    } else if (wallTiltDeg <= 56) {
      deflectFactor = 1.0;
    } else {
      deflectFactor = 1.0 - ((wallTiltDeg - 56) / 16) * 0.65;
    }
  }
  field.isDiagonalDeflecting = false;

  // Crowd physics & Shield Wall interaction
  const gateOpen = field.gateOpenTimer > 0;
  const halfWallWidth = gateOpen ? 97 : 79;
  const frenzyMult = field.crowdFrenzyTimer > 0 ? 1.45 : 1.0;
  const baseFlowSpeed = (52 + field.missionIndex * 5) * frenzyMult;

  let activeFrontContacts = 0;
  let flankContacts = 0;

  for (let i = 0; i < field.crowd.length; i++) {
    const a = field.crowd[i];
    a.slidingTimer = Math.max(0, a.slidingTimer - dt);
    a.breachTimer = Math.max(0, a.breachTimer - dt);

    // Crowd flow force toward main street flow + mild funneling toward center/shutter
    const centerPullX = (ARENA_WIDTH * 0.5 - a.x) * 0.035;
    const targetVx = flowX * baseFlowSpeed + centerPullX;
    const targetVy = flowY * baseFlowSpeed;

    if (a.slidingTimer <= 0) {
      a.vx += (targetVx - a.vx) * 2.4 * dt;
      a.vy += (targetVy - a.vy) * 2.4 * dt;
    } else {
      // Preserve tangential glide momentum while sliding off angled shield wall
      a.vx += (targetVx - a.vx) * 0.55 * dt;
      a.vy += (targetVy - a.vy) * 0.55 * dt;
    }

    a.x += a.vx * dt;
    a.y += a.vy * dt;

    // Pairwise light crowd separation (check stride neighborhood for 60fps speed & real pile-up pressure!)
    let localNeighbors = 0;
    for (let j = i + 1; j < field.crowd.length; j++) {
      const b = field.crowd[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius + 2;
      if (Math.abs(dx) < minDist && Math.abs(dy) < minDist) {
        const dSq = dx * dx + dy * dy;
        if (dSq < minDist * minDist && dSq > 0.001) {
          const d = Math.sqrt(dSq);
          const overlap = (minDist - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
          a.vx -= nx * overlap * 8;
          a.vy -= ny * overlap * 8;
          b.vx += nx * overlap * 8;
          b.vy += ny * overlap * 8;
          localNeighbors++;
          b.heat = clamp(b.heat + 0.35 * dt, 0, 1);
        }
      }
    }
    a.heat = clamp(a.heat + (localNeighbors >= 2 ? 0.45 : -0.35) * dt, 0, 1);

    // Shield Wall local coordinates
    const relX = a.x - field.fx;
    const relY = a.y - field.fy;
    const localFwd = relX * fwdX + relY * fwdY;
    const localLat = relX * rightX + relY * rightY;
    const shieldContactFwd = SHIELD_PLANE_FWD + a.radius;

    if (Math.abs(localLat) <= halfWallWidth) {
      // Find which column 0..5 covers localLat (if any)
      let hitCol = -1;
      for (let c = 0; c < 6; c++) {
        const cLat = getColumnLateralOffset(c, gateOpen);
        if (Math.abs(localLat - cLat) <= SLOT_SPACING * 0.54) {
          hitCol = c;
          break;
        }
      }

      const shieldUp = hitCol !== -1 && isColumnShieldActive(state.formation, hitCol);

      if (shieldUp && localFwd <= shieldContactFwd && localFwd >= -6) {
        activeFrontContacts++;
        // Push agent out to front shield plane
        const pushOut = shieldContactFwd - localFwd;
        a.x += fwdX * pushOut;
        a.y += fwdY * pushOut;

        const incomingVn = Math.max(12, -(a.vx * fwdX + a.vy * fwdY));

        if (deflectFactor > 0.15) {
          // DIAGONAL DEFLECTION: slide tangentially along the shield line toward open side lanes!
          field.isDiagonalDeflecting = true;
          const slideSign = Math.abs(tanDot) > 0.08 ? Math.sign(tanDot) : localLat >= 0 ? 1 : -1;
          const slideSpeed = (68 + incomingVn * 0.78) * (0.62 + 0.52 * deflectFactor) * slideSign;

          a.vx = rightX * slideSpeed + fwdX * 14;
          a.vy = rightY * slideSpeed + fwdY * 14;
          a.slidingTimer = 0.36;
          a.slideDirX = rightX * slideSign;
          a.slideDirY = rightY * slideSign;
          a.heat = clamp(a.heat - 0.3, 0, 1);

          field.deflectedAgentTicks += 1;
          const drained = 5.5 * deflectFactor * dt;
          field.crushPressure = clamp(field.crushPressure - drained, 0, 100);
          field.pressureDrainedTotal += drained;
        } else {
          // 90° DEAD-ON FLAT BLOCK: agents jam & pile up, causing pressure & crush risk to rise!
          const vTan = a.vx * rightX + a.vy * rightY;
          a.vx = rightX * vTan * 0.25 + fwdX * 4;
          a.vy = rightY * vTan * 0.25 + fwdY * 4;
          a.heat = clamp(a.heat + 0.28, 0, 1);
          field.crushPressure = clamp(field.crushPressure + 0.78 * frenzyMult * dt, 0, 100);
        }

        // Apply physical stress to front-row officer at hitCol
        const officer = state.formation[0][hitCol];
        const backed = !isAbsent(state.formation[1][hitCol]);
        const impactScale = (1 - 0.58 * deflectFactor) * frenzyMult * (backed ? 1 : 1.65);
        officer.shieldHp = clamp(officer.shieldHp - 2.2 * impactScale * (field.isBracing ? 0.45 : 1) * dt, 0, 100);
        if (!field.isBracing) {
          officer.stamina = clamp(officer.stamina - 5 * impactScale * dt, 0, 100);
        }

        // Fear gain on front-row impact (fast on 이경 rookies; slowed by adjacent 수경)
        const rankFearMult =
          officer.rank === '이경' ? 2.6 : officer.rank === '일경' ? 0.95 : officer.rank === '상경' ? 0.38 : 0.16;
        const malnyeonMult = hasAdjacentMalnyeon(state.formation, 0, hitCol) ? 0.42 : 1.0;
        const crackedMult = officer.shieldHp < 25 ? 1.65 : 1.0;
        const braceFearMult = field.isBracing ? 0.55 : 1.0;
        const fearDelta = 3.9 * dt * impactScale * rankFearMult * malnyeonMult * crackedMult * braceFearMult;

        officer.fear = clamp(officer.fear + fearDelta, 0, 100);
        if (officer.fear >= 100 && officer.status === 'ok') {
          officer.fear = 100;
          officer.status = 'panic';
          officer.panicTimer = 8.5;
          const pos = getSlotWorldPos(field, state.formation, 0, hitCol);
          addCallout(state, field, pos.x, pos.y - 18, `${officer.name} 공황! 전열 뚫림!`, '#60a5fa');
          pushRadio(
            field,
            `${hitCol + 1}번 ${officer.name} 빨려 들어간다! 뒷줄 잡아!`,
          );

          // Adjacent 상경 seniors surge in rage when seeing a rookie break!
          for (const adjCol of [hitCol - 1, hitCol + 1]) {
            if (adjCol >= 0 && adjCol <= 5) {
              const adj = state.formation[0][adjCol];
              if (!isAbsent(adj) && (adj.rank === '상경' || adj.role === '고참방패')) {
                adj.rage = clamp(adj.rage + 26, 0, 100);
                const adjPos = getSlotWorldPos(field, state.formation, 0, adjCol);
                checkOfficerRageThreshold(state, field, adj, adjPos);
              }
            }
          }
        }

        // Senior rage gain when adjacent rookie is under heavy stress or taking hits
        if (officer.rank === '이경' && officer.fear > 55) {
          for (const adjCol of [hitCol - 1, hitCol + 1]) {
            if (adjCol >= 0 && adjCol <= 5) {
              const adj = state.formation[0][adjCol];
              if (!isAbsent(adj) && (adj.rank === '상경' || adj.role === '고참방패')) {
                adj.rage = clamp(adj.rage + 3.2 * dt * impactScale, 0, 100);
                const adjPos = getSlotWorldPos(field, state.formation, 0, adjCol);
                checkOfficerRageThreshold(state, field, adj, adjPos);
              }
            }
          }
        }
        if (officer.rank === '상경' || officer.role === '고참방패') {
          officer.rage = clamp(officer.rage + 2.2 * dt * impactScale, 0, 100);
          const pos = getSlotWorldPos(field, state.formation, 0, hitCol);
          checkOfficerRageThreshold(state, field, officer, pos);
        }
      } else if (!shieldUp && localFwd <= shieldContactFwd - 4 && localFwd >= -18) {
        // A person entering a gap is one breach, not one per frame.
        if (!a.breachTimer) {
          a.breachTimer = 0.8;
          const throughGate = gateOpen && Math.abs(localLat) < 20;
          if (throughGate) field.gateBreaches++;
          else field.gapPenetrations++;
          field.cohesion = clamp(field.cohesion - (throughGate ? 3.4 : 2.6), 0, 100);
          field.crushPressure = clamp(field.crushPressure + (throughGate ? 1.5 : 1.2), 0, 100);
        }
        // Rear row shoves intruder back out to prevent permanent inside stuck state
        const pushRear = -12 - localFwd;
        if (localFwd < -12) {
          a.x += fwdX * (pushRear + 16);
          a.y += fwdY * (pushRear + 16);
        }
        a.vx = fwdX * 32 + rightX * (localLat >= 0 ? 45 : -45);
        a.vy = fwdY * 32 + rightY * (localLat >= 0 ? 45 : -45);
      } else if (localFwd < -18 && localFwd > -44) {
        // Rear / flank collision drops cohesion
        flankContacts++;
        a.x -= fwdX * 8 * dt * 10;
        a.y -= fwdY * 8 * dt * 10;
      }
    } else if (Math.abs(localLat) <= halfWallWidth + 22 && localFwd < 12 && localFwd > -32) {
      flankContacts++;
    }

    // Recycle crowd agents that exit bottom or side lanes back to upper avenue stream
    if (a.y > ARENA_HEIGHT - 16 || a.x < 72 || a.x > ARENA_WIDTH - 72) {
      a.x = 145 + nextRand(state) * (ARENA_WIDTH - 290);
      a.y = 18 + nextRand(state) * 55;
      a.vx = (nextRand(state) - 0.5) * 18;
      a.vy = 32 + nextRand(state) * 20;
      a.heat = 0.15;
      a.slidingTimer = 0;
    }
  }

  // Cohesion & ambient crush pressure dynamics
  if (flankContacts > 0) {
    field.cohesion = clamp(field.cohesion - flankContacts * 1.55 * dt, 0, 100);
  } else if (!input.sprintBack && field.gateOpenTimer <= 0) {
    const panicFrontCount = state.formation[0].filter((o) => o.status === 'panic').length;
    if (panicFrontCount === 0) {
      field.cohesion = clamp(field.cohesion + 5.5 * dt, 0, 100);
    }
  }

  // Unrescued trapped targets slowly accumulate crush pressure when dense crowd surrounds them
  let trappedRemaining = 0;
  for (const t of field.targets) {
    if (t.state === 'waiting') {
      if (field.elapsed < t.emergesAt) continue;
      t.state = 'trapped';
      pushRadio(field, `앞에 ${t.label} 보입니다! 방패 밑 조심하십시오!`);
      emitSound(state, { type: 'whistle' });
    }
    t.callPhase += dt * 3.2;
    if (t.state === 'trapped') {
      trappedRemaining++;
      let nearbyDense = 0;
      for (const a of field.crowd) {
        if (Math.abs(a.x - t.x) < 42 && Math.abs(a.y - t.y) < 42) {
          nearbyDense++;
        }
      }
      t.localCrush = clamp(nearbyDense / 8, 0.15, 1);
      if (nearbyDense >= 4) {
        const recorderMitigation = isRecorderActiveInRear(state.formation) ? 0.85 : 1.0;
        field.crushPressure = clamp(
          field.crushPressure + (nearbyDense - 3) * 0.42 * recorderMitigation * dt,
          0,
          100,
        );
      }
    } else if (t.state === 'pulling') {
      t.pullProgress += dt / 0.42;
      const rearCenterX = field.fx - fwdX * 32;
      const rearCenterY = field.fy - fwdY * 32;
      t.x += (rearCenterX - t.x) * clamp(dt * 10, 0, 1);
      t.y += (rearCenterY - t.y) * clamp(dt * 10, 0, 1);
      if (t.pullProgress >= 1) {
        t.state = 'stabilizing';
        const medicFast = hasMedic ? 0.45 : 1.0; // Rear 구호조 heals/stabilizes pulled-in casualties >2x faster!
        t.stabilizeTotal = 2.4 * medicFast;
        t.stabilizeTimer = t.stabilizeTotal;
      }
    } else if (t.state === 'stabilizing') {
      const rearCenterX = field.fx - fwdX * 34;
      const rearCenterY = field.fy - fwdY * 34;
      t.x = rearCenterX;
      t.y = rearCenterY;
      t.stabilizeTimer -= dt;
      if (t.stabilizeTimer <= 0) {
        t.state = 'rescued';
        field.rescuedCount += 1;
        state.totalRescued += 1;
        field.crushPressure = clamp(field.crushPressure - 10, 0, 100);
        emitSound(state, { type: 'rescue_done', voice: hasMedic ? 'allclear' : undefined });
        addCallout(state, field, field.fx, field.fy - 28, `${t.label} 구조 완료`, '#4ade80');
        pushRadio(
          field,
          hasMedic
            ? fieldLines.allclear[0]
            : `${t.label} 뒤로 넘겼습니다! 문 닫아!`,
        );
      }
    }
  }

  // Natural pressure relief when few contacts and targets rescued
  if (activeFrontContacts === 0 && trappedRemaining === 0 && deflectFactor > 0) {
    field.crushPressure = clamp(field.crushPressure - 4.0 * dt, 0, 100);
  }

  // Mission 3 defense line check (don't abandon the barricade at bottom)
  if (def.holdDurationSec > 0 && field.fy > 548) {
    field.outOfBoundsTimer += dt;
  } else {
    field.outOfBoundsTimer = Math.max(0, field.outOfBoundsTimer - dt);
  }

  // Evaluate Field Loss Conditions
  if (field.crushPressure >= 100) {
    finishFieldMission(state, 'defeat_crush', '인파 압착 위험도 100% 도달 — 현장 압착 사고 발생');
    return;
  }
  if (field.cohesion <= 0) {
    finishFieldMission(state, 'defeat_cohesion', '진형 결속도 0% — 2분대 방패벽 붕괴');
    return;
  }
  if (field.disciplinaryStrikes >= 3) {
    finishFieldMission(state, 'defeat_berserk', '대열 이탈 세 차례 · 본부 지휘권 회수');
    return;
  }
  if (field.outOfBoundsTimer >= 5.0) {
    finishFieldMission(state, 'defeat_line', '최후 차벽 방어선 이탈 — 방어 구역 상실');
    return;
  }

  // Evaluate Field Win Conditions
  if (def.index === 0) {
    if (field.rescuedCount >= field.totalTargets) {
      finishFieldMission(state, 'victory', '지하철 4번 출구 끼인 시민 4명 전원 무사 구출!');
    }
  } else if (def.index === 1) {
    if (field.rescuedCount >= field.totalTargets && field.fy >= field.busZoneY && field.cohesion >= 20) {
      field.extractedAtBus = true;
      finishFieldMission(state, 'victory', '1분대 고립 대원 3명 전원 회수 후 전경버스 뒷걸음 철수 성공!');
    }
  } else if (def.index === 2) {
    if (field.elapsed >= def.holdDurationSec && field.rescuedCount >= field.totalTargets) {
      finishFieldMission(state, 'victory', '새벽 2시 교대 부대 도착! 90초 방어 및 낙오자 전원 구출 완수!');
    }
  }
}

function finishFieldMission(state: GameState, outcome: FieldState['outcome'], reason: string): void {
  const field = state.field;
  if (!field) return;
  field.outcome = outcome;
  field.outcomeReason = reason;

  if (outcome === 'victory') {
    state.completedMissions[field.missionIndex] = true;
    state.commandDelaySec = 0; // Reset one-mission command delay after completing deployment
    if (field.missionIndex === 2 && !state.pendingDisciplinary) {
      state.phase = 'campaign_victory';
      state.campaignEndReason = '세 차례의 출동을 마치고 귀대했다.';
    } else {
      state.phase = 'mission_result';
    }
  } else {
    state.phase = 'mission_result';
  }
}

/** Proceed from post-mission result screen back to the police bus (or campaign victory) */
export function proceedAfterMissionResult(state: GameState): void {
  const field = state.field;
  if (!field) return;

  if (field.outcome === 'victory') {
    if (field.missionIndex === 2 && !state.pendingDisciplinary) {
      state.phase = 'campaign_victory';
      state.campaignEndReason = '마지막 교대를 마친 기동 3중대 2분대가 귀대했다.';
      return;
    }

    // Return to bus for maintenance (and disciplinary dilemma if a senior went berserk!)
    if (field.missionIndex < 2) {
      state.currentMissionIndex = (field.missionIndex + 1) as 0 | 1 | 2;
    }
    state.maintenanceAp = state.maxMaintenanceAp;
    state.phase = 'bus';

    // Mild post-deployment breath recovery inside bus
    for (const o of getAllOfficers(state)) {
      o.stamina = clamp(o.stamina + 12, 0, 100);
      if (o.status === 'berserk') o.status = 'ok';
    }

    state.busLogs.unshift(
      state.pendingDisciplinary
        ? `[감찰 무전 수신] ${state.pendingDisciplinary.officerName} 방패 가격 건을 보고할지 결정하세요.`
        : `${MISSIONS[field.missionIndex].code} 완료 후 버스 복귀. 다음 출동 전 3회 정비할 수 있습니다.`,
    );
  } else {
    // Retry current mission from bus with 3 AP
    state.maintenanceAp = state.maxMaintenanceAp;
    state.pendingDisciplinary = null;
    state.phase = 'bus';
    state.busLogs.unshift(`대열과 대원 상태를 점검한 뒤 다시 출동하세요.`);
  }
}
