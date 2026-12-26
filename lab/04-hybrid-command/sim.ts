import { fieldLines, type FieldCue } from '../field-lines';
import {
  BUS_LABELS,
  BusPosition,
  DOCTRINE_LABELS,
  Doctrine,
  Flashpoint,
  FlashpointType,
  GameState,
  MicroEntityKind,
  MicroInput,
  MicroWorld,
  NewspaperDebrief,
  SECTOR_ORDER,
  SectorId,
  SectorState,
  SquadMember,
} from './types';

import {
  barrierDepth,
  exitBottom,
  exitTop,
  lineDirection,
  lineHeight,
  separatePeople,
  streetEdges,
} from './street';

const SQUAD_PRESETS: Array<Pick<SquadMember, 'name' | 'rank' | 'role'>> = [
  { name: '박태준', rank: '수경', role: '분대장 · 중앙방패' },
  { name: '김민수', rank: '이경', role: '좌익 1번방패' },
  { name: '이정호', rank: '상경', role: '좌익 2번방패' },
  { name: '최동현', rank: '일경', role: '중앙 개폐방패' },
  { name: '정우성', rank: '상경', role: '우익 2번방패' },
  { name: '강현우', rank: '수경', role: '우익 1번방패' },
  { name: '윤성민', rank: '수경', role: '부분대장 · 구호조' },
  { name: '장재영', rank: '일경', role: '좌측 지지대' },
  { name: '임도윤', rank: '이경', role: '개폐 견인조' },
  { name: '한지훈', rank: '일경', role: '채증조 · 무전수' },
  { name: '오승환', rank: '상경', role: '응급구호조' },
  { name: '서진우', rank: '일경', role: '우측 지지대' },
];

export function nextRand(state: GameState): number {
  let t = (state.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function formatClockTime(elapsed: number): string {
  // 0..300s -> 20:30:00 .. 21:00:00 (1 real sec = 6 clock secs)
  const totalClockSeconds = Math.floor(20 * 3600 + 30 * 60 + clamp(elapsed, 0, 300) * 6 + 1e-8);
  const hh = Math.floor(totalClockSeconds / 3600);
  const mm = Math.floor((totalClockSeconds % 3600) / 60);
  const ss = totalClockSeconds % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function pushRadio(
  state: GameState,
  speaker: string,
  channel: 'platoon' | 'hq' | 'squad' | 'alert',
  text: string,
  urgent = false,
  sectorId?: SectorId,
  hint?: string,
  voice?: FieldCue,
): void {
  state.radioLog.unshift({
    id: state.nextRadioId++,
    timeStr: formatClockTime(state.elapsed),
    elapsed: state.elapsed,
    speaker,
    channel,
    sectorId,
    text,
    urgent,
    hint,
    voice,
  });
  if (state.radioLog.length > 28) {
    state.radioLog.length = 28;
  }
}

function makeSector(
  id: SectorId,
  index: number,
  name: string,
  platoonName: string,
  landmark: string,
  crowdDensity: number,
  crushPressure: number,
  southInflowRate: number,
): SectorState {
  return {
    id,
    index,
    name,
    platoonName,
    landmark,
    doctrine: 'hold',
    crowdDensity,
    crushPressure,
    pressureRate: 0,
    returnFlow: 8,
    controlLine: 82,
    platoonFatigue: 18,
    platoonStability: 84,
    southInflowRate,
    northReturnRate: 0.4,
    deflectedOutLastTick: 0,
    deflectedInLastTick: 0,
    safeReturneesExited: 0,
    flashpoint: null,
  };
}

export function createInitialState(seed = 20080610): GameState {
  const roster: SquadMember[] = SQUAD_PRESETS.map((p, idx) => ({
    id: idx + 1,
    name: p.name,
    rank: p.rank,
    role: p.role,
    row: idx < 6 ? 0 : 1,
    col: idx % 6,
    stamina: 100,
    status: 'active',
  }));

  const state: GameState = {
    seed,
    rngState: seed >>> 0,
    elapsed: 0,
    duration: 300,
    act: 1,
    mode: 'macro',
    activeMicroSector: null,
    lastMicroSector: 'center',
    transitionProgress: 0,
    paused: false,
    timeScale: 1,
    sectors: {
      west: makeSector(
        'west',
        0,
        '1구역 · 서측 계단',
        '1소대',
        '상가 철제 셔터 · 지하철 계단',
        56,
        42,
        2.7,
      ),
      center: makeSector(
        'center',
        1,
        '2구역 · 중앙 사거리',
        '2소대',
        '세종로 8차선 횡단보도 · 취재석',
        48,
        28,
        1.9,
      ),
      east: makeSector(
        'east',
        2,
        '3구역 · 동측 지하도',
        '3소대',
        '동측 지하보도 유리 캐노피',
        44,
        30,
        2.0,
      ),
    },
    sectorOrder: [...SECTOR_ORDER],
    bus: {
      position: 'rear_open',
      targetPosition: null,
      transitTimer: 0,
      transitDuration: 6.0,
    },
    hq: {
      escalation: 18,
      deferTimer: 0,
      warning75Sent: false,
      warning90Sent: false,
      waterCannonFired: false,
    },
    fieldCalmEvidence: 1,
    citizenInjuries: 0,
    officerInjuries: 0,
    squad: {
      roster,
      deployCooldown: 0,
      totalDeployTime: 0,
    },
    micro: null,
    radioLog: [],
    nextRadioId: 1,
    nextFlashpointSeq: 1,
    scriptedTriggers: {},
    outcome: 'ongoing',
    debrief: null,
    stats: {
      citizensRescuedMicro: 0,
      officersRescuedMicro: 0,
      seniorsRestrained: 0,
      platoonsRallied: 0,
      justDeflects: 0,
      particlesDeflected: 0,
      flashpointsResolved: 0,
      flashpointsFailed: 0,
      hqDeferralsUsed: 0,
      busMoves: 0,
      radioCommandsInMicro: 0,
      deploymentsCount: 0,
      totalSafeReturnees: 0,
    },
  };

  pushRadio(
    state,
    '기동 3중대 무전망',
    'platoon',
    '교대는 밤 아홉 시. 사람 깔리지 않게 살수 없이 귀갓길을 확보하라.',
    false,
  );
  pushRadio(
    state,
    '1소대장 (서측)',
    'platoon',
    '서측 계단에 인파가 몰립니다. 옆으로 길을 틀까요?',
    true,
    'west',
  );

  return state;
}

export function createDefaultMicroInput(): MicroInput {
  return {
    moveX: 0,
    moveY: 0,
    aimX: 450,
    aimY: 180,
    hasMouseAim: false,
    braceHeld: false,
    braceJustPressed: false,
    snatchJustPressed: false,
    restrainJustPressed: false,
  };
}

export function getOperationalSquadCount(state: GameState): number {
  return state.squad.roster.filter((m) => m.status !== 'injured').length;
}

export function getActiveSquadCount(state: GameState): number {
  return state.squad.roster.filter((m) => m.status === 'active').length;
}

export function getAverageSquadStamina(state: GameState): number {
  const op = state.squad.roster.filter((m) => m.status !== 'injured');
  if (op.length === 0) return 0;
  return op.reduce((acc, m) => acc + m.stamina, 0) / op.length;
}

export function setSectorDoctrine(
  state: GameState,
  sectorId: SectorId,
  doctrine: Doctrine,
  viaRadio = false,
): boolean {
  if (state.paused || state.outcome !== 'ongoing') return false;
  const sec = state.sectors[sectorId];
  if (sec.doctrine === doctrine) return false;
  sec.doctrine = doctrine;
  if (viaRadio && state.mode === 'micro') {
    state.stats.radioCommandsInMicro += 1;
  }
  pushRadio(
    state,
    viaRadio ? `중대장 현장무전 → ${sec.platoonName}` : `지휘차 → ${sec.platoonName}`,
    'platoon',
    `${sec.name} ${DOCTRINE_LABELS[doctrine]} 실시.`,
    false,
    sectorId,
  );
  return true;
}

export function cycleSectorDoctrine(
  state: GameState,
  sectorId: SectorId,
  viaRadio = false,
): Doctrine {
  const order: Doctrine[] = ['hold', 'deflect', 'open'];
  const current = state.sectors[sectorId].doctrine;
  const next = order[(order.indexOf(current) + 1) % order.length];
  return setSectorDoctrine(state, sectorId, next, viaRadio) ? next : current;
}

export function moveBarricadeBus(state: GameState, target: BusPosition): boolean {
  if (state.paused || state.outcome !== 'ongoing') return false;
  if (state.mode !== 'macro' || state.bus.targetPosition || state.bus.position === target)
    return false;
  state.bus.targetPosition = target;
  state.bus.transitTimer = state.bus.transitDuration;
  state.stats.busMoves += 1;
  pushRadio(
    state,
    '차벽 버스 301호',
    'platoon',
    `${BUS_LABELS[target]} 지점으로 이동합니다.`,
    false,
    undefined,
    `차벽 이동 · ${state.bus.transitDuration}초`,
  );
  return true;
}

export function persuadeHQDeferWaterCannon(state: GameState): boolean {
  if (state.paused || state.outcome !== 'ongoing') return false;
  if (state.fieldCalmEvidence < 1 || state.hq.deferTimer > 0) return false;

  state.fieldCalmEvidence -= 1;
  state.hq.escalation = Math.max(0, state.hq.escalation - 28);
  state.hq.deferTimer = 18.0;
  if (state.hq.escalation < 90) state.hq.warning90Sent = false;
  if (state.hq.escalation < 75) state.hq.warning75Sent = false;
  state.stats.hqDeferralsUsed += 1;

  pushRadio(
    state,
    '경비본부 → 기동 3중대장',
    'hq',
    '현장 보고 확인했다. 살수는 일단 보류한다.',
    true,
    undefined,
    '살수 보류 18초 · 본부 압박 −28%p',
  );
  return true;
}

export function spawnFlashpoint(
  state: GameState,
  sectorId: SectorId,
  type: FlashpointType,
  customTitle?: string,
  customDetail?: string,
): Flashpoint {
  const sec = state.sectors[sectorId];
  let title = '';
  let detail = '';
  let maxTime = 46;
  let targetCount = 2;

  switch (type) {
    case 'shutter_crush':
      title = sectorId === 'east' ? '지하도 유리문 압착' : '상가 셔터 압착';
      detail = '시민 두 명이 끼었습니다. 직접 구조하거나 통로를 열어 압착을 28%까지 낮추세요.';
      maxTime = 48;
      targetCount = 2;
      sec.crushPressure = Math.max(sec.crushPressure, 68);
      break;
    case 'officer_isolated':
      title = `${sec.platoonName} 선임대원 2명 고립`;
      detail = '인파 속에 고립된 대원을 구호소까지 호송하세요.';
      maxTime = 52;
      targetCount = 2;
      sec.platoonStability = Math.max(15, sec.platoonStability - 12);
      break;
    case 'senior_rage':
      title = `${sec.platoonName} 고참 폭주`;
      detail = '고참 상경이 단봉을 뽑았습니다. 가까이 가서 제지하세요.';
      maxTime = 42;
      targetCount = 1;
      break;
    case 'return_bottleneck':
      title = '귀가 행렬 병목';
      detail = '넘어진 시민 두 명을 구조하거나 통로를 열어 압착을 28%까지 낮추세요.';
      maxTime = 50;
      targetCount = 2;
      sec.returnFlow = Math.max(sec.returnFlow, 65);
      sec.crushPressure = Math.max(sec.crushPressure, 64);
      break;
  }

  const fp: Flashpoint = {
    id: `fp_${state.nextFlashpointSeq++}`,
    sectorId,
    type,
    title: customTitle ?? title,
    detail: customDetail ?? detail,
    timeRemaining: maxTime,
    maxTime,
    targetCount,
    rescuedCount: 0,
    resolved: false,
    failed: false,
  };

  sec.flashpoint = fp;
  const call = {
    shutter_crush: sectorId === 'east' ? '유리문에 두 사람 끼었습니다! 구호조 보내 주십시오!' : '셔터에 두 사람 끼었습니다! 구호조 보내 주십시오!',
    officer_isolated: '대원 둘이 인파에 빨려 들어갔습니다! 지원 바랍니다!',
    senior_rage: '고참 상경이 단봉을 뽑았습니다! 바로 앞에 취재진 있습니다!',
    return_bottleneck: '귀가하던 시민 둘이 넘어졌습니다! 뒤에서 계속 밀고 들어옵니다!',
  };
  pushRadio(
    state,
    `${sec.platoonName} 긴급무전`,
    'alert',
    call[type],
    true,
    sectorId,
    `${sec.name} · 대응 ${fp.maxTime}초`,
  );

  // If player is ALREADY in micro mode in this exact sector, materialize entities dynamically!
  if (state.mode === 'micro' && state.activeMicroSector === sectorId && state.micro) {
    seedSpecialsForFlashpoint(state, state.micro, fp);
  }

  return fp;
}

function seedSpecialsForFlashpoint(state: GameState, micro: MicroWorld, fp: Flashpoint): void {
  // Remove stale specials of previous flashpoints if any remain unextracted
  const existingForFp = micro.specials.filter((s) => s.flashpointId === fp.id);
  if (existingForFp.length > 0) return;

  const remaining = Math.max(1, fp.targetCount - fp.rescuedCount);
  for (let i = 0; i < remaining; i++) {
    let kind: MicroEntityKind = 'trapped_civilian';
    let label = '압착 위기 시민';
    let x = 450;
    let y = 215;

    if (fp.type === 'shutter_crush') {
      kind = 'trapped_civilian';
      label = fp.sectorId === 'east' ? '유리문 압착 시민' : '셔터 압착 시민';
      x = fp.sectorId === 'east' ? 792 - i * 26 : 108 + i * 26;
      y = 195 + i * 38;
    } else if (fp.type === 'officer_isolated') {
      kind = 'isolated_officer';
      label = `고립 ${state.sectors[fp.sectorId].platoonName}원`;
      x = 390 + i * 110 + (nextRand(state) - 0.5) * 30;
      y = 185 + (i % 2) * 32;
    } else if (fp.type === 'senior_rage') {
      kind = 'raging_senior';
      label = '단봉을 든 고참 상경 (취재진 앞)';
      x = 465;
      y = micro.lineY - 42;
    } else if (fp.type === 'return_bottleneck') {
      kind = 'trapped_civilian';
      label = '병목 전도 귀가시민';
      x = 370 + i * 150;
      y = 210 + i * 25;
    }

    micro.specials.push({
      id: `${fp.id}_ent_${i}`,
      kind,
      flashpointId: fp.id,
      label,
      x,
      y,
      vx: 0,
      vy: 0,
      danger: 30,
      escorted: false,
      extracted: false,
    });
  }
}

function buildMicroWorld(state: GameState, sectorId: SectorId): MicroWorld {
  const sec = state.sectors[sectorId];
  const width = 900;
  const height = 560;
  const rearZoneY = 462;
  const lineY = 338;

  const micro: MicroWorld = {
    sectorId,
    width,
    height,
    rearZoneY,
    lineY,
    squadX: 450,
    squadY: 478,
    squadVx: 0,
    squadVy: 0,
    facingAngle: -Math.PI / 2,
    bracing: false,
    justDeflectWindow: 0,
    justDeflectFlash: 0,
    gateOpenTimer: 0,
    rallyCooldown: 0,
    surgeTimer: 4.2,
    surgeActive: 0,
    escortingIds: [],
    specials: [],
    agents: [],
    callouts: [],
    deflectedAccum: 0,
  };

  // Seed crowd particles directly proportional to live macro crowdDensity, crushPressure & returnFlow
  const protesterCount = Math.round(28 + sec.crowdDensity * 0.48 + sec.crushPressure * 0.22);
  const returneeCount = Math.round(6 + sec.returnFlow * 0.34);

  let nextAgentId = 1;
  for (let i = 0; i < protesterCount; i++) {
    let x = 85 + nextRand(state) * (width - 170);
    // Bias crowd toward sector choke point when crush is high
    if (sectorId === 'west' && nextRand(state) < 0.45) {
      x = 80 + nextRand(state) * 260;
    } else if (sectorId === 'east' && nextRand(state) < 0.45) {
      x = width - 340 + nextRand(state) * 260;
    }
    const y = 35 + nextRand(state) * (lineY - 62);
    micro.agents.push({
      id: nextAgentId++,
      kind: 'protester',
      x,
      y,
      vx: (nextRand(state) - 0.5) * 18,
      vy: 14 + nextRand(state) * 22,
      radius: 7.5 + nextRand(state) * 2,
      pressure: clamp(sec.crushPressure / 100, 0.1, 1),
      deflectedTimer: 0,
    });
  }

  for (let i = 0; i < returneeCount; i++) {
    const x = 120 + nextRand(state) * (width - 240);
    const y = 20 + nextRand(state) * 190;
    micro.agents.push({
      id: nextAgentId++,
      kind: 'returnee',
      x,
      y,
      vx: (nextRand(state) - 0.5) * 20,
      vy: 22 + nextRand(state) * 20,
      radius: 7,
      pressure: 0.25,
      deflectedTimer: 0,
    });
  }

  if (sec.flashpoint && !sec.flashpoint.resolved && !sec.flashpoint.failed) {
    seedSpecialsForFlashpoint(state, micro, sec.flashpoint);
  }

  return micro;
}

export function deploySquadToSector(state: GameState, sectorId: SectorId): boolean {
  if (state.paused || state.outcome !== 'ongoing') return false;
  if (state.mode !== 'macro') return false;
  if (state.squad.deployCooldown > 0) return false;
  if (getOperationalSquadCount(state) < 4) return false;

  state.mode = 'micro';
  state.activeMicroSector = sectorId;
  state.lastMicroSector = sectorId;
  state.timeScale = 1; // Always real-time 1x on the asphalt
  state.micro = buildMicroWorld(state, sectorId);
  state.stats.deploymentsCount += 1;

  const sec = state.sectors[sectorId];
  pushRadio(
    state,
    '4소대 직할분대 (박태준 수경)',
    'squad',
    `${sec.name} 도착. 4소대 ${getOperationalSquadCount(state)}명 현장에 진입합니다.`,
    false,
    sectorId,
  );
  return true;
}

export function extractSquadToBus(state: GameState, forceEmergency = false): boolean {
  if (state.paused || state.outcome !== 'ongoing' || state.mode !== 'micro' || !state.micro)
    return false;

  const micro = state.micro;
  const inRearZone = micro.squadY >= micro.rearZoneY;

  if (!inRearZone && !forceEmergency) {
    return false;
  }

  if (inRearZone) {
    completeRearDropoff(state, micro);
    pushRadio(
      state,
      '기동 3중대장',
      'squad',
      `${state.sectors[micro.sectorId].name}에서 복귀. 4소대는 지휘차에서 재정비합니다.`,
      false,
      micro.sectorId,
    );
  } else {
    // Emergency pullout mid-street: unextracted escorted people slip back to their positions, squad takes stamina hit & 8s redeploy cooldown
    for (const id of micro.escortingIds) {
      const ent = micro.specials.find((s) => s.id === id);
      if (ent) ent.escorted = false;
    }
    micro.escortingIds = [];
    damageSquadStamina(state, 10, false);
    state.squad.deployCooldown = 8.0;
    pushRadio(
      state,
      '4소대 긴급철수',
      'alert',
      `${state.sectors[micro.sectorId].name}에서 긴급 철수합니다! 버스에서 대열 다시 맞추겠습니다.`,
      true,
      micro.sectorId,
      `재정비 ${state.squad.deployCooldown}초`,
    );
  }

  state.mode = 'macro';
  state.activeMicroSector = null;
  state.micro = null;
  return true;
}

function addCallout(
  micro: MicroWorld,
  text: string,
  x: number,
  y: number,
  color = '#fde047',
): void {
  micro.callouts.push({
    id: (micro.callouts.at(-1)?.id ?? 0) + 1,
    text,
    x,
    y,
    color,
    ttl: 1.45,
  });
}

function damageSquadStamina(state: GameState, amount: number, canCauseInjury: boolean): void {
  const operational = state.squad.roster.filter((m) => m.status !== 'injured');
  if (operational.length === 0) return;

  // Front row absorbs 70% of shock, rear row 30%
  for (const member of operational) {
    const share = member.row === 0 ? 1.25 : 0.65;
    const prevStatus = member.status;
    member.stamina = clamp(member.stamina - amount * share, 0, 100);

    if (member.stamina <= 0) {
      if (prevStatus === 'active') {
        member.status = 'exhausted';
      } else if (prevStatus === 'exhausted' && canCauseInjury && nextRand(state) < 0.24) {
        member.status = 'injured';
        state.officerInjuries += 1;
        pushRadio(
          state,
          '4소대 부상보고',
          'alert',
          `4소대 ${member.rank} ${member.name}(${member.role}) 방패 충격으로 부상 후송!`,
          true,
          state.activeMicroSector ?? undefined,
        );
      }
    }
  }
}

function completeRearDropoff(state: GameState, micro: MicroWorld): void {
  if (micro.escortingIds.length === 0) return;
  const sec = state.sectors[micro.sectorId];

  for (const entId of micro.escortingIds) {
    const ent = micro.specials.find((s) => s.id === entId);
    if (!ent || ent.extracted) continue;
    ent.extracted = true;
    ent.escorted = false;

    if (ent.kind === 'isolated_officer') {
      state.stats.officersRescuedMicro += 1;
      sec.platoonStability = clamp(sec.platoonStability + 10, 0, 100);
    } else {
      state.stats.citizensRescuedMicro += 1;
    }

    sec.crushPressure = clamp(sec.crushPressure - 8, 0, 100);

    if (sec.flashpoint && sec.flashpoint.id === ent.flashpointId && !sec.flashpoint.resolved) {
      sec.flashpoint.rescuedCount += 1;
      if (sec.flashpoint.rescuedCount >= sec.flashpoint.targetCount) {
        resolveFlashpointCleanly(state, sec, sec.flashpoint, true);
      }
    }
  }

  addCallout(
    micro,
    `${micro.escortingIds.length}명 구호소 도착${sec.flashpoint ? '' : ' · 보고서 +1'}`,
    micro.squadX,
    micro.squadY - 40,
    '#77ffd6',
  );
  micro.escortingIds = [];
}

function resolveFlashpointCleanly(
  state: GameState,
  sec: SectorState,
  fp: Flashpoint,
  fromMicro: boolean,
): void {
  if (fp.resolved || fp.failed) return;
  fp.resolved = true;
  sec.flashpoint = null;
  state.stats.flashpointsResolved += 1;

  if (fromMicro) {
    state.fieldCalmEvidence += 1;
    sec.platoonStability = clamp(sec.platoonStability + 25, 0, 100);
    sec.crushPressure = clamp(sec.crushPressure - 12, 0, 100);
    pushRadio(
      state,
      fp.type === 'senior_rage' ? '기동 3중대장' : '4소대 현장보고',
      'squad',
      fp.type === 'senior_rage' ? fieldLines.warning[0] : `${sec.name} 수습했습니다. 현장 보고 올리겠습니다.`,
      false,
      sec.id,
      '보고서 +1 · 대열 안정도 +25%p',
      fp.type === 'senior_rage' ? 'warning' : undefined,
    );
  } else {
    sec.crushPressure = clamp(sec.crushPressure - 8, 0, 100);
    pushRadio(
      state,
      `${sec.platoonName} 보고`,
      'platoon',
      `${sec.name} 길이 열렸습니다. 통제선 다시 잡겠습니다.`,
      false,
      sec.id,
    );
  }
}

export function triggerShieldGateSnatch(state: GameState): number {
  if (state.paused || state.mode !== 'micro' || !state.micro || state.outcome !== 'ongoing')
    return 0;
  const micro = state.micro;
  micro.gateOpenTimer = 0.55;

  let snatched = 0;
  for (const ent of micro.specials) {
    if (ent.extracted || ent.escorted) continue;
    if (ent.kind !== 'trapped_civilian' && ent.kind !== 'isolated_officer') continue;
    if (micro.escortingIds.length >= 3) break;

    const dx = ent.x - micro.squadX;
    const dy = ent.y - micro.squadY;
    const dist = Math.hypot(dx, dy);
    if (dist <= 94) {
      ent.escorted = true;
      micro.escortingIds.push(ent.id);
      snatched += 1;
    }
  }

  if (snatched > 0) {
    addCallout(
      micro,
      `${snatched}명 구조 · 아래 구호소로 이동`,
      micro.squadX,
      micro.squadY - 28,
      '#fbbf24',
    );
  } else {
    addCallout(micro, '구조 대상에게 더 가까이', micro.squadX, micro.squadY - 22, '#94a3b8');
  }

  return snatched;
}

export function triggerRestrainOrRally(
  state: GameState,
): 'restrained_senior' | 'rallied_platoon' | 'none' {
  if (state.paused || state.mode !== 'micro' || !state.micro || state.outcome !== 'ongoing')
    return 'none';
  const micro = state.micro;
  const sec = state.sectors[micro.sectorId];

  // 1. Check nearby raging senior officer first
  for (const ent of micro.specials) {
    if (ent.extracted || ent.kind !== 'raging_senior') continue;
    const dist = Math.hypot(ent.x - micro.squadX, ent.y - micro.squadY);
    if (dist <= 105) {
      ent.extracted = true;
      state.stats.seniorsRestrained += 1;
      state.hq.escalation = clamp(state.hq.escalation - 8, 0, 100);
      addCallout(micro, '제지 완료 · 보고서 +1', ent.x, ent.y - 22, '#34d399');
      if (sec.flashpoint && sec.flashpoint.id === ent.flashpointId) {
        sec.flashpoint.rescuedCount = sec.flashpoint.targetCount;
        resolveFlashpointCleanly(state, sec, sec.flashpoint, true);
      } else {
        state.fieldCalmEvidence += 1;
        sec.platoonStability = clamp(sec.platoonStability + 25, 0, 100);
      }
      return 'restrained_senior';
    }
  }

  // 2. Otherwise rally the sector's line platoon if close to lineY
  if (Math.abs(micro.squadY - micro.lineY) <= 95 && micro.rallyCooldown <= 0) {
    micro.rallyCooldown = 12.0;
    sec.platoonStability = clamp(sec.platoonStability + 25, 0, 100);
    sec.platoonFatigue = clamp(sec.platoonFatigue - 14, 0, 100);
    sec.controlLine = clamp(sec.controlLine + 7, 0, 100);
    state.stats.platoonsRallied += 1;
    addCallout(
      micro,
      `${sec.platoonName} 진정 · 통제선 +7`,
      micro.squadX,
      micro.lineY - 18,
      '#60a5fa',
    );
    pushRadio(
      state,
      '기동 3중대장 현장지휘',
      'squad',
      fieldLines.locked[0],
      false,
      sec.id,
      `${sec.platoonName} · 대열 안정도 +25%p`,
      'locked',
    );
    return 'rallied_platoon';
  }

  addCallout(
    micro,
    '제지 대상 또는 소대 전열에 접근 후 [E]',
    micro.squadX,
    micro.squadY - 22,
    '#94a3b8',
  );
  return 'none';
}

function updateActAndScriptedEvents(state: GameState): void {
  const t = state.elapsed + 1e-8;
  const prevAct = state.act;
  if (t < 95) {
    state.act = 1;
  } else if (t < 200) {
    state.act = 2;
  } else {
    state.act = 3;
  }

  if (state.act !== prevAct) {
    if (state.act === 2) {
      state.sectors.west.southInflowRate = 2.9;
      state.sectors.center.southInflowRate = 2.8;
      state.sectors.east.southInflowRate = 3.0;
      pushRadio(
        state,
        '경비본부 상황실',
        'hq',
        '후속 대열이 합류한다. 두 구역에서 동시 지원 요청이 올 수 있다.',
        true,
      );
    } else if (state.act === 3) {
      state.sectors.west.northReturnRate = 2.9;
      state.sectors.center.northReturnRate = 3.5;
      state.sectors.east.northReturnRate = 4.2;
      state.sectors.west.southInflowRate = 2.2;
      state.sectors.center.southInflowRate = 2.5;
      state.sectors.east.southInflowRate = 2.4;
      pushRadio(
        state,
        '경비본부 · 귀가경보',
        'hq',
        '북측 시민들 귀가 시작. 차벽을 후방으로 빼고 통로를 확보하라.',
        true,
      );
    }
  }

  // Scripted 3-Act Crisis Beats (only trigger if sector doesn't already have an active flashpoint)
  if (t >= 12 && !state.scriptedTriggers['act1_west_crush']) {
    state.scriptedTriggers['act1_west_crush'] = true;
    if (!state.sectors.west.flashpoint) {
      spawnFlashpoint(state, 'west', 'shutter_crush');
    }
  }

  if (t >= 52 && !state.scriptedTriggers['act1_center_rage']) {
    state.scriptedTriggers['act1_center_rage'] = true;
    if (!state.sectors.center.flashpoint) {
      spawnFlashpoint(state, 'center', 'senior_rage');
    }
  }

  // Act 2 simultaneous dual flashpoints!
  if (t >= 102 && !state.scriptedTriggers['act2_dual_crisis']) {
    state.scriptedTriggers['act2_dual_crisis'] = true;
    if (!state.sectors.center.flashpoint) {
      spawnFlashpoint(state, 'center', 'officer_isolated');
    }
    if (!state.sectors.east.flashpoint) {
      spawnFlashpoint(state, 'east', 'shutter_crush');
    }
  }

  if (t >= 156 && !state.scriptedTriggers['act2_late_wave']) {
    state.scriptedTriggers['act2_late_wave'] = true;
    if (!state.sectors.west.flashpoint) {
      spawnFlashpoint(state, 'west', 'officer_isolated');
    }
    if (!state.sectors.center.flashpoint) {
      spawnFlashpoint(state, 'center', 'senior_rage');
    }
  }

  // Act 3 return flow bottleneck + final test!
  if (t >= 205 && !state.scriptedTriggers['act3_return_bottleneck']) {
    state.scriptedTriggers['act3_return_bottleneck'] = true;
    if (!state.sectors.east.flashpoint) {
      spawnFlashpoint(state, 'east', 'return_bottleneck');
    }
    if (!state.sectors.center.flashpoint) {
      spawnFlashpoint(state, 'center', 'return_bottleneck');
    }
  }

  if (t >= 254 && !state.scriptedTriggers['act3_final_surge']) {
    state.scriptedTriggers['act3_final_surge'] = true;
    const targetSec: SectorId = !state.sectors.west.flashpoint
      ? 'west'
      : !state.sectors.center.flashpoint
        ? 'center'
        : 'east';
    if (!state.sectors[targetSec].flashpoint) {
      spawnFlashpoint(state, targetSec, 'senior_rage');
    }
  }
}

function incidentRate(sector: SectorState, fp: Flashpoint): number {
  if (sector.doctrine !== 'open') return 1;
  if (fp.type === 'shutter_crush' || fp.type === 'return_bottleneck') return 0.45;
  if (fp.type === 'officer_isolated') return 0.75;
  return 1;
}

export function incidentSeconds(sector: SectorState): number {
  const fp = sector.flashpoint;
  if (!fp) return 0;
  return Math.ceil(fp.timeRemaining / incidentRate(sector, fp));
}

export function stepMacroSimulation(state: GameState, dt: number): void {
  // 1. Barricade Bus transit
  if (state.bus.targetPosition !== null) {
    state.bus.transitTimer -= dt;
    if (state.bus.transitTimer <= 1e-8) {
      state.bus.position = state.bus.targetPosition;
      state.bus.targetPosition = null;
      state.bus.transitTimer = 0;
      pushRadio(
        state,
        '차벽 버스 301호',
        'platoon',
        `${BUS_LABELS[state.bus.position]} 지점에 도착했습니다.`,
        false,
      );
    }
  }

  const activeBusPos: BusPosition | 'in_transit' =
    state.bus.targetPosition !== null ? 'in_transit' : state.bus.position;

  // Reset per-tick visual deflection trackers
  for (const id of SECTOR_ORDER) {
    state.sectors[id].deflectedOutLastTick = 0;
    state.sectors[id].deflectedInLastTick = 0;
  }

  // 2. Compute effective inflows after Barricade Bus sluice-gate redirection
  const inflows: Record<SectorId, number> = {
    west: state.sectors.west.southInflowRate,
    center: state.sectors.center.southInflowRate,
    east: state.sectors.east.southInflowRate,
  };

  if (activeBusPos === 'west_center') {
    const diverted = inflows.west * 0.55;
    inflows.west -= diverted;
    inflows.center += diverted * 0.95;
  } else if (activeBusPos === 'center_east') {
    const diverted = inflows.east * 0.55;
    inflows.east -= diverted;
    inflows.center += diverted * 0.95;
  }

  // 3. Accumulate returnFlow & compute doctrine pressure transfers (45% transfer on 'deflect'!)
  const incomingDeflected: Record<SectorId, number> = {
    west: 0,
    center: 0,
    east: 0,
  };
  const selfPressureGain: Record<SectorId, number> = {
    west: 0,
    center: 0,
    east: 0,
  };

  for (const id of SECTOR_ORDER) {
    const sec = state.sectors[id];
    sec.returnFlow = clamp(sec.returnFlow + sec.northReturnRate * dt, 0, 100);

    // Crowd density gently tracks inflow + returnFlow
    const targetDensity = clamp(
      26 + inflows[id] * 14 + sec.returnFlow * 0.36 - (sec.doctrine === 'open' ? 18 : 0),
      15,
      100,
    );
    sec.crowdDensity += (targetDensity - sec.crowdDensity) * Math.min(1, dt * 0.7);

    const returnCollision =
      sec.doctrine === 'hold'
        ? (sec.returnFlow / 100) * (activeBusPos !== 'rear_open' ? 2.6 : 1.7)
        : sec.doctrine === 'deflect'
          ? (sec.returnFlow / 100) * 0.65
          : 0;

    const rawBuild = inflows[id] + returnCollision;

    if (sec.doctrine === 'hold') {
      selfPressureGain[id] += rawBuild * 1.05 - 1.15;
      sec.controlLine = clamp(sec.controlLine + (sec.platoonFatigue > 80 ? 1.1 : 2.6) * dt, 0, 100);
      sec.platoonFatigue = clamp(
        sec.platoonFatigue + (sec.crushPressure > 70 ? 1.8 : 1.1) * dt,
        0,
        100,
      );
      const drained = Math.min(sec.returnFlow, 0.7 * dt);
      sec.returnFlow -= drained;
    } else if (sec.doctrine === 'deflect') {
      // Deflects 45% of rawBuild to neighbor(s), respecting Bus Sluice-Gate blockage!
      const totalToDeflect = rawBuild * 0.45;
      let actuallyDeflected = 0;

      if (id === 'west') {
        if (activeBusPos === 'west_center') {
          // Bus blocks West->Center avenue gap, only 15% slips around
          actuallyDeflected = rawBuild * 0.15;
          incomingDeflected.center += actuallyDeflected;
        } else {
          actuallyDeflected = totalToDeflect;
          incomingDeflected.center += actuallyDeflected;
        }
      } else if (id === 'east') {
        if (activeBusPos === 'center_east') {
          actuallyDeflected = rawBuild * 0.15;
          incomingDeflected.center += actuallyDeflected;
        } else {
          actuallyDeflected = totalToDeflect;
          incomingDeflected.center += actuallyDeflected;
        }
      } else {
        // Center deflects to West & East unless one side is blocked by Bus
        const westBlocked = activeBusPos === 'west_center';
        const eastBlocked = activeBusPos === 'center_east';
        actuallyDeflected = totalToDeflect;
        if (westBlocked && !eastBlocked) {
          incomingDeflected.east += totalToDeflect;
        } else if (eastBlocked && !westBlocked) {
          incomingDeflected.west += totalToDeflect;
        } else {
          incomingDeflected.west += totalToDeflect * 0.5;
          incomingDeflected.east += totalToDeflect * 0.5;
        }
      }

      sec.deflectedOutLastTick = actuallyDeflected;
      selfPressureGain[id] += rawBuild - actuallyDeflected - 2.35;

      // Control line holds near 68
      if (sec.controlLine > 70) {
        sec.controlLine = clamp(sec.controlLine - 0.5 * dt, 0, 100);
      } else {
        sec.controlLine = clamp(sec.controlLine + 0.9 * dt, 0, 100);
      }
      sec.platoonFatigue = clamp(sec.platoonFatigue + 0.55 * dt, 0, 100);

      const returnDrainRate = activeBusPos === 'rear_open' ? 5.2 : 3.8;
      const drained = Math.min(sec.returnFlow, returnDrainRate * dt);
      sec.returnFlow -= drained;
      sec.safeReturneesExited += drained * 2.2;
      state.stats.totalSafeReturnees += drained * 2.2;
    } else {
      // 'open' (통로 개방): Rapidly drains crush & evacuates returnees, but loses controlLine!
      const openBonus = activeBusPos === 'rear_open' ? -10.8 : -8.6;
      selfPressureGain[id] += openBonus;
      sec.controlLine = clamp(sec.controlLine - 4.4 * dt, 0, 100);
      sec.platoonFatigue = clamp(sec.platoonFatigue - 1.7 * dt, 0, 100);

      const returnDrainRate = activeBusPos === 'rear_open' ? 13.5 : 9.8;
      const drained = Math.min(sec.returnFlow, returnDrainRate * dt);
      sec.returnFlow -= drained;
      sec.safeReturneesExited += drained * 3.0;
      state.stats.totalSafeReturnees += drained * 3.0;
    }
  }

  // Rear open bus provides mild lateral equalization & breathing room
  const rearOpenRelief = activeBusPos === 'rear_open' ? 0.55 : 0.25;

  // 4. Apply crush pressure updates, crisis checks & flashpoint timers
  for (const id of SECTOR_ORDER) {
    const sec = state.sectors[id];
    const prevCrush = sec.crushPressure;
    sec.deflectedInLastTick = incomingDeflected[id];

    const fatigueCost = Math.max(0, sec.platoonFatigue - 75) * 0.012;
    const disorderCost = Math.max(0, 55 - sec.platoonStability) * 0.036;
    sec.pressureRate =
      selfPressureGain[id] + incomingDeflected[id] - rearOpenRelief + fatigueCost + disorderCost;
    sec.crushPressure = clamp(sec.crushPressure + sec.pressureRate * dt, 0, 100);

    // High crush erodes platoon stability
    if (sec.crushPressure > 78) {
      sec.platoonStability = clamp(sec.platoonStability - 1.3 * dt, 0, 100);
    } else if (sec.doctrine !== 'hold' && sec.crushPressure < 50) {
      sec.platoonStability = clamp(sec.platoonStability + 0.45 * dt, 0, 100);
    }

    // Earpiece radio warning when another sector crosses 82% crush while player is elsewhere!
    if (prevCrush < 82 && sec.crushPressure >= 82) {
      const isOffscreenInMicro = state.mode === 'micro' && state.activeMicroSector !== sec.id;
      const key = sec.index + 1;
      const shortcut = state.mode === 'micro' ? `${key} / F${key}` : `F${key}`;
      pushRadio(
        state,
        `${sec.platoonName} 긴급무전`,
        'alert',
        fieldLines[sec.id][0],
        true,
        sec.id,
        `압착 ${Math.round(sec.crushPressure)}% · ${shortcut} 지시 변경${isOffscreenInMicro ? ' / Tab 복귀' : ''}`,
        sec.id,
      );
    }

    // Continuous crush injury overflow at 100%
    if (sec.crushPressure >= 99.5) {
      state.citizenInjuries += 1;
      sec.crushPressure = 90;
      sec.platoonStability = clamp(sec.platoonStability - 8, 0, 100);
      state.hq.escalation = clamp(state.hq.escalation + 4.5, 0, 100);
      pushRadio(
        state,
        `${sec.platoonName} 비상보고`,
        'alert',
        `${sec.name}에 사람이 깔렸습니다! 구호조, 들것 가져와!`,
        true,
        sec.id,
        `시민 부상 누적 ${state.citizenInjuries}명`,
      );
    }

    // Tick active flashpoint
    if (sec.flashpoint && !sec.flashpoint.resolved && !sec.flashpoint.failed) {
      const fp = sec.flashpoint;
      fp.timeRemaining -= dt * incidentRate(sec, fp);

      // Emergency remote relief for pure crush/bottleneck if player opens lane completely and drops crush < 28%
      if (
        (fp.type === 'shutter_crush' || fp.type === 'return_bottleneck') &&
        sec.doctrine === 'open' &&
        sec.crushPressure <= 28 &&
        state.activeMicroSector !== sec.id
      ) {
        resolveFlashpointCleanly(state, sec, fp, false);
      } else if (fp.timeRemaining <= 1e-8) {
        fp.failed = true;
        sec.flashpoint = null;
        state.stats.flashpointsFailed += 1;
        if (state.micro?.sectorId === sec.id) {
          state.micro.specials = state.micro.specials.filter((s) => s.flashpointId !== fp.id);
          state.micro.escortingIds = [];
          addCallout(
            state.micro,
            '구조 시간 초과',
            state.micro.squadX,
            state.micro.squadY - 36,
            '#ff897f',
          );
        }
        const left = fp.targetCount - fp.rescuedCount;

        if (fp.type === 'shutter_crush' || fp.type === 'return_bottleneck') {
          state.citizenInjuries += left;
          state.hq.escalation = clamp(state.hq.escalation + 10, 0, 100);
          sec.platoonStability = clamp(sec.platoonStability - 16, 0, 100);
          pushRadio(
            state,
            `${sec.platoonName} 참사보고`,
            'alert',
            `${sec.name}에서 시민 ${left}명이 다쳤습니다. 구호조 지원 바랍니다!`,
            true,
            sec.id,
          );
        } else if (fp.type === 'officer_isolated') {
          state.officerInjuries += left;
          sec.platoonStability = clamp(sec.platoonStability - 26, 0, 100);
          state.hq.escalation = clamp(state.hq.escalation + 13, 0, 100);
          pushRadio(
            state,
            `${sec.platoonName} 비상`,
            'alert',
            `[${sec.name}] 고립 대원 ${left}명 부상 후송.`,
            true,
            sec.id,
          );
        } else if (fp.type === 'senior_rage') {
          state.citizenInjuries += 1;
          state.hq.escalation = clamp(state.hq.escalation + 20, 0, 100);
          sec.platoonStability = clamp(sec.platoonStability - 18, 0, 100);
          pushRadio(
            state,
            '경비본부 감찰경고',
            'hq',
            `${sec.name} 충돌 장면이 생방송에 나갔다. 해당 대원 교대시키고 경위 보고하라!`,
            true,
            sec.id,
            '본부 압박 +20%p',
          );
        }
      }
    }
  }

  // 5. HQ Water Cannon Escalation
  if (state.hq.deferTimer > 0) {
    state.hq.deferTimer = Math.max(0, state.hq.deferTimer - dt);
  } else {
    let hqRate = state.act === 1 ? 0.24 : state.act === 2 ? 0.68 : 1.24;
    let allControlled = true;

    for (const id of SECTOR_ORDER) {
      const sec = state.sectors[id];
      if (sec.controlLine < 55) {
        hqRate += (55 - sec.controlLine) * 0.044;
        allControlled = false;
      }
      if (sec.crushPressure >= 75) {
        allControlled = false;
      }
    }

    if (allControlled) {
      hqRate -= 0.4;
    }

    state.hq.escalation = clamp(state.hq.escalation + hqRate * dt, 0, 100);
  }

  if (state.hq.escalation >= 75 && !state.hq.warning75Sent) {
    state.hq.warning75Sent = true;
    pushRadio(
      state,
      '경비본부 직통망',
      'hq',
      '살수차 전진 배치. 현장 보고서를 보내 살수 보류를 요청하라.',
      true,
    );
  }
  if (state.hq.escalation >= 90 && !state.hq.warning90Sent) {
    state.hq.warning90Sent = true;
    pushRadio(
      state,
      '경비본부 최종통보',
      'hq',
      '살수 개시 직전이다. 현장 보고 있으면 지금 올려라!',
      true,
      undefined,
      '본부 압박 90% · H 살수 보류',
    );
  }

  // 6. Squad cooldown & stamina recovery while resting at the Command Bus
  if (state.squad.deployCooldown > 0) {
    state.squad.deployCooldown = Math.max(0, state.squad.deployCooldown - dt);
  }

  if (state.mode === 'macro') {
    for (const member of state.squad.roster) {
      if (member.status === 'injured') continue;
      member.stamina = clamp(member.stamina + 3.6 * dt, 0, 100);
      if (member.status === 'exhausted' && member.stamina >= 38) {
        member.status = 'active';
      }
    }
  } else {
    state.squad.totalDeployTime += dt;
  }
}

function stepMicroWorld(state: GameState, input: MicroInput, dt: number): void {
  const micro = state.micro;
  if (!micro || !state.activeMicroSector) return;
  const sec = state.sectors[state.activeMicroSector];

  // Timers
  if (micro.justDeflectWindow > 0)
    micro.justDeflectWindow = Math.max(0, micro.justDeflectWindow - dt);
  if (micro.justDeflectFlash > 0) micro.justDeflectFlash = Math.max(0, micro.justDeflectFlash - dt);
  if (micro.gateOpenTimer > 0) micro.gateOpenTimer = Math.max(0, micro.gateOpenTimer - dt);
  if (micro.rallyCooldown > 0) micro.rallyCooldown = Math.max(0, micro.rallyCooldown - dt);

  for (let i = micro.callouts.length - 1; i >= 0; i--) {
    micro.callouts[i].ttl -= dt;
    micro.callouts[i].y -= 16 * dt;
    if (micro.callouts[i].ttl <= 0) {
      micro.callouts.splice(i, 1);
    }
  }

  // Discrete micro triggers from input
  if (input.braceJustPressed) {
    micro.justDeflectWindow = 0.38;
  }
  micro.bracing = input.braceHeld;

  if (input.snatchJustPressed) {
    triggerShieldGateSnatch(state);
  }
  if (input.restrainJustPressed) {
    triggerRestrainOrRally(state);
  }

  // Facing angle toward mouse cursor
  if (input.hasMouseAim) {
    const dx = input.aimX - micro.squadX;
    const dy = input.aimY - micro.squadY;
    if (dx * dx + dy * dy > 25) {
      const targetAngle = Math.atan2(dy, dx);
      // Smooth angular tracking
      let diff = targetAngle - micro.facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      micro.facingAngle += diff * Math.min(1, dt * 14);
    }
  }

  // Squad movement speed scales with stamina, bracing, and escorted count
  const avgStamina = getAverageSquadStamina(state);
  const staminaFactor = 0.65 + 0.35 * (avgStamina / 100);
  const braceFactor = micro.bracing ? 0.52 : 1.0;
  const escortFactor = 1.0 - micro.escortingIds.length * 0.08;
  const baseSpeed = 168 * staminaFactor * braceFactor * escortFactor;

  let mx = input.moveX;
  let my = input.moveY;
  const mLen = Math.hypot(mx, my);
  if (mLen > 1) {
    mx /= mLen;
    my /= mLen;
  }

  micro.squadVx = mx * baseSpeed;
  micro.squadVy = my * baseSpeed;
  const { left, right } = streetEdges(state.bus, micro.sectorId);
  const forwardX = Math.abs(Math.cos(micro.facingAngle));
  const forwardY = Math.abs(Math.sin(micro.facingAngle));
  const halfX = 64 * forwardY + 24 * forwardX;
  const halfY = 64 * forwardX + 24 * forwardY;
  function moveSquad(m: MicroWorld, dx: number, dy: number) {
    m.squadY = clamp(m.squadY + dy, 85, m.height - Math.max(34, halfY));
    const low = barrierDepth(left, m.squadY, halfY) + halfX;
    const high = m.width - barrierDepth(right, m.squadY, halfY) - halfX;
    m.squadX = clamp(m.squadX + dx, low, high);
  }
  moveSquad(micro, micro.squadVx * dt, micro.squadVy * dt);

  // Holding brace costs light steady stamina
  if (micro.bracing) {
    damageSquadStamina(state, 1.35 * dt, false);
  } else if (micro.squadY >= micro.rearZoneY) {
    // Catching breath in rear zone even before boarding bus
    for (const m of state.squad.roster) {
      if (m.status !== 'injured') {
        m.stamina = clamp(m.stamina + 1.8 * dt, 0, 100);
        if (m.status === 'exhausted' && m.stamina >= 38) m.status = 'active';
      }
    }
  }

  // Drop off escorted individuals automatically upon reaching Rear Safe Zone
  if (micro.squadY >= micro.rearZoneY && micro.escortingIds.length > 0) {
    completeRearDropoff(state, micro);
  }

  // Periodic crowd surge wave
  micro.surgeTimer -= dt;
  if (micro.surgeTimer <= 0) {
    micro.surgeTimer = clamp(6.2 - sec.crushPressure * 0.025, 3.4, 6.2);
    micro.surgeActive = 1.1;
  }
  if (micro.surgeActive > 0) {
    micro.surgeActive = Math.max(0, micro.surgeActive - dt);
  }

  // Line platoon dynamic Y reflects controlLine
  micro.lineY = clamp(370 - sec.controlLine * 0.42, 316, 365);

  // Shield wall geometry: 6 front shields span ~118px wide perpendicular to facingAngle
  const nx = Math.cos(micro.facingAngle);
  const ny = Math.sin(micro.facingAngle);
  // Tangent vector along the 6-man shield front
  const tx = -ny;
  const ty = nx;
  const opCount = getOperationalSquadCount(state);
  const halfWidth = 24 + opCount * 3.4; // ~64px half-width at 12 men
  const wallDepth = 18;

  // Choose preferred tangent direction so diagonal shield guides particles toward open side lanes!
  // If nx & ny tilt left or right, particles slide downhill along the angled shield face.
  let impactsThisStep = 0;
  let justDeflectTriggered = false;

  // Spawn replacement crowd/returnee agents so street density mirrors live macro state
  const desiredTotal = Math.round(30 + sec.crowdDensity * 0.45 + sec.returnFlow * 0.3);
  if (micro.agents.length < desiredTotal && nextRand(state) < dt * 8) {
    const isReturnee =
      nextRand(state) < clamp(sec.returnFlow / (sec.crowdDensity + 20), 0.12, 0.55);
    micro.agents.push({
      id: Math.floor(nextRand(state) * 1e9),
      kind: isReturnee ? 'returnee' : 'protester',
      x: 90 + nextRand(state) * (micro.width - 180),
      y: 12 + nextRand(state) * 30,
      vx: (nextRand(state) - 0.5) * 24,
      vy: 24 + nextRand(state) * 24,
      radius: isReturnee ? 7 : 8,
      pressure: clamp(sec.crushPressure / 100, 0.15, 1),
      deflectedTimer: 0,
    });
  }

  const direction = lineDirection(sec, left, right);
  separatePeople(micro.agents);

  for (let i = micro.agents.length - 1; i >= 0; i--) {
    const ag = micro.agents[i];
    if (ag.deflectedTimer > 0) ag.deflectedTimer = Math.max(0, ag.deflectedTimer - dt);

    // Base driving force
    const surgeBoost = micro.surgeActive > 0 ? 48 : 0;
    if (ag.kind === 'protester') {
      // Push toward line platoon & choke landmark
      let targetVx = 0;
      if (micro.sectorId === 'west' && ag.deflectedTimer <= 0) targetVx = -14;
      if (micro.sectorId === 'east' && ag.deflectedTimer <= 0) targetVx = 14;
      ag.vx += (targetVx - ag.vx) * dt * 1.4;
      ag.vy += (38 + surgeBoost - ag.vy) * dt * 2.0;
    } else {
      // Returnee trying to find an exit corridor (side drainage lanes or open line gap)
      const preferRight = right === 'exit' && (left !== 'exit' || ag.x > micro.width * 0.5);
      const sideTargetVx =
        sec.doctrine === 'open' || (left !== 'exit' && right !== 'exit')
          ? (450 - ag.x) * 0.25
          : preferRight
            ? 42
            : -42;
      ag.vx += (sideTargetVx - ag.vx) * dt * 1.5;
      ag.vy += (44 - ag.vy) * dt * 2.0;
    }

    ag.x += ag.vx * dt;
    ag.y += ag.vy * dt;

    // Collision with 12-man 2x6 shield wall (oriented bounding box in N, T coordinates)
    const relX = ag.x - micro.squadX;
    const relY = ag.y - micro.squadY;
    const projN = relX * nx + relY * ny; // positive = in front of shield face
    const projT = relX * tx + relY * ty; // lateral offset along 6-man front

    if (
      projN > -wallDepth &&
      projN < wallDepth + ag.radius &&
      Math.abs(projT) < halfWidth + ag.radius
    ) {
      // Agent hit the 12-man shield wall!
      const pushOut = wallDepth + ag.radius - projN;
      ag.x += nx * pushOut;
      ag.y += ny * pushOut;

      // Compute physical diagonal deflection along shield tangent T!
      // Determine slide direction: project incoming velocity or gravity vector onto T
      const vDotN = ag.vx * nx + ag.vy * ny;
      const vDotT = ag.vx * tx + ag.vy * ty;

      // Diagonal efficiency: maximum when shield is angled 18°..72° relative to incoming flow!
      const angleCos = Math.abs(ny); // 1 when facing straight up (-PI/2), < 1 when angled diagonally
      const diagonalSlideSign =
        Math.abs(tx * 0 + ty * 1) > 0.12
          ? Math.sign(ty) // downhill tangent component!
          : vDotT >= 0
            ? 1
            : -1;
      // Remove the normal component so the crowd slides along the shield face.
      const slideX = ag.vx - vDotN * nx;
      const slideY = ag.vy - vDotN * ny;
      const slideMag = Math.hypot(slideX, slideY);
      const obliqueness = clamp(1.0 - angleCos, 0.08, 0.85); // higher when angled diagonally!

      if (micro.justDeflectWindow > 0 && ag.deflectedTimer === 0) {
        justDeflectTriggered = true;
      }

      const boost = micro.justDeflectWindow > 0 ? 185 : micro.bracing ? 128 : 96;
      if (slideMag > 1) {
        ag.vx = (slideX / slideMag) * (boost * (0.65 + obliqueness)) + nx * 22;
        ag.vy = (slideY / slideMag) * (boost * 0.45) + ny * 18;
      } else {
        const dir = diagonalSlideSign || 1;
        ag.vx = tx * dir * boost * 0.8 + nx * 25;
        ag.vy = ty * dir * boost * 0.4 + ny * 25;
      }

      if (ag.deflectedTimer === 0) {
        impactsThisStep += 1;
        const relief = (0.14 + obliqueness * 0.45) * (micro.bracing ? 1.25 : 1.0);
        sec.crushPressure = clamp(sec.crushPressure - relief, 0, 100);
        micro.deflectedAccum += relief;
        state.stats.particlesDeflected += 1;
      }
      ag.deflectedTimer = 1.6;
    }

    const alongsideExit = ag.y >= exitTop && ag.y <= exitBottom;
    const exitedLeft = alongsideExit && ag.x <= 58 && left === 'exit';
    const exitedRight = alongsideExit && ag.x >= micro.width - 58 && right === 'exit';
    if (exitedLeft || exitedRight) {
      if (ag.kind === 'returnee') {
        sec.returnFlow = clamp(sec.returnFlow - 1.1, 0, 100);
        sec.safeReturneesExited += 1;
        state.stats.totalSafeReturnees += 1;
      } else {
        sec.crushPressure = clamp(sec.crushPressure - 0.28, 0, 100);
      }
      micro.agents.splice(i, 1);
      continue;
    }

    // Flank walls (shutters / glass / parked barricade bus)
    const minX =
      alongsideExit && left === 'exit' ? 58 : barrierDepth(left, ag.y, ag.radius) + ag.radius;
    const maxX =
      micro.width -
      (alongsideExit && right === 'exit' ? 58 : barrierDepth(right, ag.y, ag.radius) + ag.radius);
    if (ag.x < minX) {
      ag.x = minX;
      ag.vx = Math.abs(ag.vx) * 0.5;
    } else if (ag.x > maxX) {
      ag.x = maxX;
      ag.vx = -Math.abs(ag.vx) * 0.5;
    }

    // Sector Line Platoon barrier at micro.lineY
    const openCorridor = sec.doctrine === 'open' && Math.abs(ag.x - micro.width * 0.5) < 95;
    const lineY = lineHeight(micro, direction, ag.x);
    if (openCorridor || ag.y >= lineY + 26) {
      // Anyone who crossed before the gate closed can still reach the exit.
      if (ag.y > micro.height - 15) {
        if (ag.kind === 'returnee') {
          sec.returnFlow = clamp(sec.returnFlow - 1.0, 0, 100);
          sec.safeReturneesExited += 1;
          state.stats.totalSafeReturnees += 1;
        }
        micro.agents.splice(i, 1);
        continue;
      }
    } else if (ag.y + ag.radius > lineY) {
      ag.y = lineY - ag.radius;
      if (sec.doctrine === 'deflect') {
        // Line platoon also nudges sideways
        ag.vx += direction * 450 * dt;
        ag.vy = -12;
      } else {
        ag.vy = -Math.abs(ag.vy) * 0.35;
      }
    }
  }

  // Resolve Just-Deflect vs Impact Stamina/Knockback
  if (justDeflectTriggered && impactsThisStep > 0) {
    micro.justDeflectWindow = 0;
    micro.justDeflectFlash = 0.5;
    sec.crushPressure = clamp(sec.crushPressure - 6.0, 0, 100);
    sec.platoonStability = clamp(sec.platoonStability + 4, 0, 100);
    state.stats.justDeflects += 1;
    addCallout(micro, '결속 성공 · 압착 −6%p', micro.squadX, micro.squadY - 30, '#38bdf8');
  } else if (impactsThisStep > 0) {
    const surgeMult = micro.surgeActive > 0 ? 1.75 : 1.0;
    const gatePenalty = micro.gateOpenTimer > 0 ? 1.85 : 1.0;
    if (micro.bracing) {
      damageSquadStamina(state, impactsThisStep * 0.14 * surgeMult, false);
    } else {
      // Unbraced impacts knock squad back slightly and drain stamina (can injure exhausted shieldmen during heavy surges!)
      const knock = Math.min(24, impactsThisStep * 2.2 * surgeMult) * dt * 12;
      moveSquad(micro, -nx * knock, -ny * knock);
      damageSquadStamina(
        state,
        impactsThisStep * 0.48 * surgeMult * gatePenalty,
        micro.surgeActive > 0 || micro.gateOpenTimer > 0 || sec.crushPressure > 85,
      );
    }
  }

  // Update special entities (escorted follow inside 2x6 hollow pocket; unescorted pulse danger)
  micro.escortingIds = micro.escortingIds.filter((id) => {
    const ent = micro.specials.find((s) => s.id === id);
    return Boolean(ent && !ent.extracted);
  });

  micro.specials.forEach((ent, idx) => {
    if (ent.extracted) return;
    if (ent.escorted) {
      const pocketOffset =
        (micro.escortingIds.indexOf(ent.id) - (micro.escortingIds.length - 1) / 2) * 18;
      const targetX = micro.squadX - nx * 1.5 + tx * pocketOffset;
      const targetY = micro.squadY - ny * 1.5 + ty * pocketOffset;
      ent.x += (targetX - ent.x) * Math.min(1, dt * 14);
      ent.y += (targetY - ent.y) * Math.min(1, dt * 14);
    } else {
      ent.danger = clamp(ent.danger + dt * 3.2, 0, 100);
      // Slight jostle from crowd
      ent.x += Math.sin(state.elapsed * 5 + idx) * 4 * dt;
    }
  });
}

export function generateNewspaperDebrief(state: GameState): NewspaperDebrief {
  const opCount = getOperationalSquadCount(state);
  const injuredSquad = 12 - opCount;
  const totalSafe = Math.round(state.stats.totalSafeReturnees);

  let grade: 'S' | 'A' | 'B' | 'F' = 'F';
  let gradeLabel = '작전 실패';
  let headline = '';
  let subhead = '';

  if (state.outcome === 'defeat_water_cannon') {
    grade = 'F';
    gradeLabel = '작전 실패 · 본부 살수 강행';
    headline = '세종로 심야 물대포 강행… 귀가 인파 뒤엉켜 아수라장';
    subhead =
      '본부 압박이 100%에 도달했습니다. 통제선을 55% 이상 유지하고 현장 보고서로 살수 보류를 요청하세요.';
  } else if (state.outcome === 'defeat_crush') {
    grade = 'F';
    gradeLabel = '작전 실패 · 압착 참사 발생';
    headline = '셔터·지하도 압착 참사… 무리한 전열 고수가 부른 인명 피해';
    subhead = `시민 ${state.citizenInjuries}명 부상. 압착이 높은 구역은 잠시 통로를 열고 인접 소대의 사선 유도를 확인하세요.`;
  } else if (state.outcome === 'defeat_squad_wiped') {
    grade = 'F';
    gradeLabel = '작전 실패 · 기동대 전열 붕괴';
    headline = '고립된 기동대, 무너진 지휘선… 세종로 야간 방어선 와해';
    subhead = `대원 ${state.officerInjuries}명 부상 후송. 방패 결속으로 충격을 줄이고 지휘차에서 체력을 회복하세요.`;
  } else {
    // Victory at 21:00!
    const totalInjuries = state.citizenInjuries + state.officerInjuries;
    const unresolved = SECTOR_ORDER.some((id) => state.sectors[id].flashpoint !== null);
    if (totalInjuries === 0 && state.stats.flashpointsFailed === 0 && !unresolved) {
      grade = 'S';
      gradeLabel = '무사고 교대';
      headline = '밤 9시 세종로, 부상자 없이 귀갓길 열렸다';
      subhead = `세종로 일대 시민 약 ${totalSafe}명 귀가… 살수차도 물러났다`;
    } else if (totalInjuries <= 4) {
      grade = 'A';
      gradeLabel = '살수 보류';
      headline = '일촉즉발 세종로, 현장 중대장의 방패 유도로 살수 충돌 막아';
      subhead = `본부 압박 ${Math.round(state.hq.escalation)}%에서 교대… 부상자는 시민과 대원 합쳐 ${totalInjuries}명`;
    } else {
      grade = 'B';
      gradeLabel = '부상자 발생';
      headline = '밤 9시 교대… 세종로 곳곳에서 부상자 발생';
      subhead = `시민 ${state.citizenInjuries}명·대원 ${state.officerInjuries}명 부상 속 21시 교대 완료, 지휘차·현장 병행 운용에 과제 남겨`;
    }
  }

  const bodyParagraphs = [
    `세종로에서 밤 8시 30분 시작된 작전은 ${formatClockTime(state.elapsed).slice(0, 5)}에 끝났다. 현장 지휘관은 ${state.stats.deploymentsCount}번 출동했고, 시민 ${state.stats.citizensRescuedMicro}명과 대원 ${state.stats.officersRescuedMicro}명을 구호소까지 호송했다.`,
  ];

  const macroSummary = [
    `귀가 인원 약 ${totalSafe}명 · 사건 해결 ${state.stats.flashpointsResolved}건`,
    `본부 압박 ${Math.round(state.hq.escalation)}% · 살수 보류 ${state.stats.hqDeferralsUsed}회`,
    `차벽 이동 ${state.stats.busMoves}회 · 현장 무전 ${state.stats.radioCommandsInMicro}회`,
  ];
  const microSummary = [
    `시민 ${state.citizenInjuries}명 · 대원 ${state.officerInjuries}명 부상`,
    `고참 제지 ${state.stats.seniorsRestrained}회 · 대열 진정 ${state.stats.platoonsRallied}회`,
    `방패 결속 성공 ${state.stats.justDeflects}회 · 직할분대 부상 ${injuredSquad}명`,
  ];

  return {
    edition: '서울조간 · 2008년 6월 11일 수요일 제1면 사회',
    grade,
    gradeLabel,
    headline,
    subhead,
    bodyParagraphs,
    macroSummary,
    microSummary,
  };
}

function evaluateOutcome(state: GameState): void {
  if (state.outcome !== 'ongoing') return;

  if (state.hq.escalation >= 100) {
    state.hq.waterCannonFired = true;
    state.outcome = 'defeat_water_cannon';
    state.debrief = generateNewspaperDebrief(state);
    return;
  }

  if (state.citizenInjuries >= 12) {
    state.outcome = 'defeat_crush';
    state.debrief = generateNewspaperDebrief(state);
    return;
  }

  if (getOperationalSquadCount(state) < 4 || state.officerInjuries >= 7) {
    state.outcome = 'defeat_squad_wiped';
    state.debrief = generateNewspaperDebrief(state);
    return;
  }

  if (state.elapsed >= state.duration - 1e-8) {
    state.elapsed = state.duration;
    state.outcome = 'victory';
    state.debrief = generateNewspaperDebrief(state);
  }
}

export function stepGame(
  state: GameState,
  input: MicroInput,
  rawDt: number,
  runDirector = true,
): void {
  if (state.outcome !== 'ongoing' || state.paused || !Number.isFinite(rawDt) || rawDt <= 0) return;

  const dt = Math.min(
    state.duration - state.elapsed,
    clamp(rawDt, 0, 0.1) * (state.mode === 'macro' ? state.timeScale : 1),
  );

  // Smooth zoom transition progress (0 = macro command bus, 1 = micro street asphalt)
  const targetTrans = state.mode === 'micro' ? 1 : 0;
  if (state.transitionProgress !== targetTrans) {
    const step = rawDt * 2.6;
    if (state.transitionProgress < targetTrans) {
      state.transitionProgress = Math.min(targetTrans, state.transitionProgress + step);
    } else {
      state.transitionProgress = Math.max(targetTrans, state.transitionProgress - step);
    }
  }

  state.elapsed = Math.min(state.duration, state.elapsed + dt);

  if (runDirector) {
    updateActAndScriptedEvents(state);
  }

  // Layer 1 Macro ALWAYS ticks in real time (even while player is fighting on the street in Layer 2!)
  stepMacroSimulation(state, dt);

  // Layer 2 Micro ticks when deployed on the street
  if (state.mode === 'micro' && state.micro) {
    stepMicroWorld(state, input, dt);
  }

  evaluateOutcome(state);
}
