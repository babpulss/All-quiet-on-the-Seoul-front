// 지휘차 04호 — 무전과 사각지대 (Hidden Simulation Engine)
import type { Cue } from './voices'

export type SectorId = 1 | 2 | 3 | 4 | 5;
export type PlatoonId = 1 | 2 | 3 | 4;
export type PlatoonPosture = 'HOLD' | 'ANGLE' | 'OPEN';
export type HazardKind = 'CRUSH' | 'ISOLATED' | 'INJURY';

export type GameOutcome =
  | 'ONGOING'
  | 'WIN_CLEAN'
  | 'WIN_COSTLY'
  | 'DISMISSED'
  | 'CRUSH_FAILURE';

export type HqCallKind =
  | 'BLOCKADE_SECTOR'
  | 'SEAL_SIDE_STREET'
  | 'MEDIA_PUSH'
  | 'WATER_CANNON';

export type HqResponseChoice =
  | 'OBEY'
  | 'DEFER_WITH_PROOF'
  | 'DELAY_EXCUSE'
  | 'REFUSE';

export interface SectorMeta {
  id: SectorId;
  name: string;
  shortName: string;
  landmark: string;
  hazardStructure: string;
  baseExitRate: number;
  neighbors: SectorId[];
}

export const SECTOR_META: Record<SectorId, SectorMeta> = {
  1: {
    id: 1,
    name: '1구역 육교 아래',
    shortName: '1구역(육교)',
    landmark: '고가 육교 교각 · 상가 셔터',
    hazardStructure: '상가 철제 셔터',
    baseExitRate: 2.7,
    neighbors: [3, 2],
  },
  2: {
    id: 2,
    name: '2구역 지하철 계단',
    shortName: '2구역(지하철)',
    landmark: '4번 출구 유리 캐노피 · 계단',
    hazardStructure: '지하철 유리 캐노피',
    baseExitRate: 4.3,
    neighbors: [1, 3, 4],
  },
  3: {
    id: 3,
    name: '3구역 중앙 차벽 앞',
    shortName: '3구역(차벽)',
    landmark: '세종대로 6차선 차벽선',
    hazardStructure: '중앙 차벽 전면',
    baseExitRate: 4.9,
    neighbors: [1, 2, 4, 5],
  },
  4: {
    id: 4,
    name: '4구역 방송차 광장',
    shortName: '4구역(광장)',
    landmark: '집회 본무대 · 방송차 광장',
    hazardStructure: '방송차 무대 펜스',
    baseExitRate: 0.7,
    neighbors: [2, 3, 5],
  },
  5: {
    id: 5,
    name: '5구역 서측 이면도로',
    shortName: '5구역(서측)',
    landmark: '서측 귀가로 · 구급차 통로',
    hazardStructure: '서측 골목 담장',
    baseExitRate: 3.8,
    neighbors: [3, 4],
  },
};

export const ALL_SECTORS: SectorId[] = [1, 2, 3, 4, 5];
export const ALL_PLATOONS: PlatoonId[] = [1, 2, 3, 4];

export interface SectorState {
  id: SectorId;
  density: number; // 0..130 (% of safe capacity)
  returningRatio: number; // 0..1 (yellow-raincoat returning citizens)
  crushPressure: number; // 0..100
  flowDir: SectorId | 'EXIT' | 'STUCK';
  injuries: number;
  criticalCasualties: number;
  injuryCarry: number;
  criticalCarry: number;
  evacuatedCount: number;
  peakDensity: number;
  peakCrush: number;
  peakOvercrowded: boolean;
  hadIsolation: boolean;
  hadInjury: boolean;
  verifiedHighRiskAt: number | null;
  verifiedSource: 'CCTV' | 'RADIO_3' | 'RADIO_4' | null;
}

export interface PlatoonState {
  id: PlatoonId;
  name: string;
  leaderName: string;
  personalityTag: string;
  sector: SectorId;
  targetSector: SectorId | null;
  transitRemaining: number;
  transitTotal: number;
  posture: PlatoonPosture;
  fatigue: number; // 0..100
  panic: number; // 0..100
  isolatedCount: number;
  isolatedSector: SectorId | null;
  isolationDuration: number;
  rescueProgress: number;
  radioBlackout: boolean;
}

export interface BarricadeState {
  sector: SectorId | null; // null = 철수/개방
  targetSector: SectorId | null;
  moving: boolean;
  transitRemaining: number;
  transitTotal: number;
}

export type CameraId = 0 | 1 | 2;
export interface CctvMonitorState {
  index: CameraId;
  sector: SectorId;
  staticRemaining: number; // 1.5s when switching
  dwellTime: number;
  glitchActive: boolean;
  lastStampText: string | null;
  lastStampAt: number | null;
}

export interface BroadcastTvState {
  sector: SectorId;
  headline: string;
  chyron: string;
  nextCutAt: number;
  flashpointLevel: 'NORMAL' | 'WARNING' | 'BREAKING';
}

export interface RadioMessage {
  id: number;
  time: number;
  clockText: string;
  channel: PlatoonId | 'CMD' | 'HQ' | 'SYS';
  speaker: string;
  text: string;
  urgent: boolean;
  cue?: Cue;
  reportedSector?: SectorId;
}

export interface HqCall {
  id: string;
  kind: HqCallKind;
  targetSector: SectorId;
  callerTitle: string;
  demandText: string;
  triggeredAt: number;
  ringRemaining: number;
  answered: boolean;
  resolved: boolean;
}

export interface WaterCannonState {
  active: boolean;
  targetSector: SectorId;
  remaining: number;
  total: number;
  status:
    | 'STANDBY'
    | 'COUNTDOWN'
    | 'CANCELLED_WITH_PROOF'
    | 'ABORTED_BY_REFUSAL'
    | 'FIRED';
  delayedOnce: boolean;
}

export interface HqMandate {
  sector: SectorId;
  expiresAt: number;
  graceUntil: number;
}

export interface HazardPinPlacement {
  id: string;
  kind: HazardKind;
  label: '과밀' | '고립' | '부상';
  sector: SectorId | null;
  x: number;
  y: number;
}

export interface MagnetBoardState {
  platoons: Record<PlatoonId, { sector: SectorId | null; x: number; y: number }>;
  barricade: { state: SectorId | 'RETRACTED' | null; x: number; y: number };
  hazards: HazardPinPlacement[];
}

export interface ScenarioSchedule {
  isVariant: boolean;
  seed: number;
  seedCode: string;
  act1PrimarySector: SectorId;
  act2FlankSector: SectorId;
  act2SideSector: SectorId;
  act2FalseReportSector: SectorId;
  act3WaterCannonSector: SectorId;
  blackoutStart: number;
  blackoutEnd: number;
  initialPlatoons: Record<PlatoonId, SectorId>;
  initialBarricadeSector: SectorId;
}

export interface AwarenessComparisonItem {
  category: 'PLATOON' | 'BARRICADE' | 'HAZARD';
  id: string;
  label: string;
  placedText: string;
  actualText: string;
  placedSector: SectorId | 'RETRACTED' | null;
  actualSectors: Array<SectorId | 'RETRACTED'>;
  score: number;
  maxScore: number;
  match: 'EXACT' | 'NEAR' | 'MISS';
}

export interface SituationalAwarenessReport {
  totalScore: number; // 0..100
  platoonScore: number; // 0..60
  barricadeScore: number; // 0..15
  hazardScore: number; // 0..25
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  comparisons: AwarenessComparisonItem[];
}

export interface SimState {
  time: number; // 0..240 seconds (20:40 ~ 21:00)
  duration: number; // 240
  act: 1 | 2 | 3;
  paused: boolean;
  speed: 1 | 2;
  outcome: GameOutcome;
  outcomeReason: string;
  schedule: ScenarioSchedule;
  sectors: Record<SectorId, SectorState>;
  platoons: Record<PlatoonId, PlatoonState>;
  barricade: BarricadeState;
  monitors: [CctvMonitorState, CctvMonitorState, CctvMonitorState];
  broadcastTv: BroadcastTvState;
  activeRadioChannel: PlatoonId;
  pendingCalls: Record<PlatoonId, RadioMessage | null>;
  // Only received locations and acknowledged destinations belong on the desk.
  lastReportedSector: Record<PlatoonId, SectorId | null>;
  radioLog: RadioMessage[];
  nextMsgId: number;
  activeHqCall: HqCall | null;
  hqDismissalRisk: number; // 0..100
  hqMandates: HqMandate[];
  waterCannon: WaterCannonState;
  magnets: MagnetBoardState;
  firedEvents: Record<string, boolean>;
  proofValiditySec: number;
}

export const SHIFT_DURATION = 240; // 240s = 20 min compressed
export const PROOF_VALIDITY_SEC = 65;
export const CRITICAL_CASUALTY_LIMIT = 5;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatShiftClock(timeSec: number): string {
  // 20:40:00 + timeSec * 5 in-game seconds (240s -> 1200s = 20m -> 21:00:00)
  const totalGameSec = Math.floor(clamp(timeSec, 0, SHIFT_DURATION) * 5);
  const baseSec = 20 * 3600 + 40 * 60 + totalGameSec;
  const hh = Math.floor(baseSec / 3600) % 24;
  const mm = Math.floor((baseSec % 3600) / 60);
  const ss = baseSec % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function buildSchedule(isVariant: boolean, seedInput = 404): ScenarioSchedule {
  const seed = (seedInput >>> 0) || 404;
  const seedCode = seed.toString(16).toUpperCase().padStart(4, '0').slice(-4);
  if (!isVariant) {
    return {
      isVariant: false,
      seed: 404,
      seedCode: 'STD0',
      act1PrimarySector: 1,
      act2FlankSector: 2,
      act2SideSector: 5,
      act2FalseReportSector: 1,
      act3WaterCannonSector: 3,
      blackoutStart: 106,
      blackoutEnd: 148,
      initialPlatoons: { 1: 1, 2: 2, 3: 3, 4: 4 },
      initialBarricadeSector: 3,
    };
  }

  const rng = mulberry32(seed);
  const pick = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)]!;

  // Shuffle bottleneck sectors so replay requires genuine scouting
  const act1Candidates: SectorId[] = [1, 2, 5];
  const act1PrimarySector = pick(act1Candidates);

  const act2FlankCandidates = ([1, 2, 5] as SectorId[]).filter((s) => s !== act1PrimarySector);
  const act2FlankSector = pick(act2FlankCandidates);
  const act2SideSector =
    act2FlankCandidates.find((s) => s !== act2FlankSector) ?? (3 as SectorId);

  const wrongChoices = ALL_SECTORS.filter(
    (s) => s !== act2FlankSector && s !== act2SideSector
  );
  const act2FalseReportSector = pick(wrongChoices);

  const wcCandidates: SectorId[] = [3, 2, 1];
  const act3WaterCannonSector = pick(wcCandidates);

  // Shuffle starting platoon positions while placing 1소대 at act1PrimarySector & 2소대 at act2FlankSector
  const remainingSectors = ALL_SECTORS.filter(
    (s) => s !== act1PrimarySector && s !== act2FlankSector
  );
  const p3Sector = remainingSectors.includes(act3WaterCannonSector)
    ? act3WaterCannonSector
    : pick(remainingSectors);
  const p4Pool = ALL_SECTORS.filter(
    (s) => s !== act1PrimarySector && s !== act2FlankSector && s !== p3Sector
  );
  const p4Sector = p4Pool.length > 0 ? pick(p4Pool) : (4 as SectorId);

  const blackoutStart = 94 + Math.floor(rng() * 24); // 94..117s
  const blackoutEnd = blackoutStart + 38 + Math.floor(rng() * 12);

  return {
    isVariant: true,
    seed,
    seedCode,
    act1PrimarySector,
    act2FlankSector,
    act2SideSector,
    act2FalseReportSector,
    act3WaterCannonSector,
    blackoutStart,
    blackoutEnd,
    initialPlatoons: {
      1: act1PrimarySector,
      2: act2FlankSector,
      3: p3Sector,
      4: p4Sector,
    },
    initialBarricadeSector: act3WaterCannonSector === 2 ? 3 : act3WaterCannonSector,
  };
}

function createInitialMagnets(): MagnetBoardState {
  // All tokens start neatly arranged in the bottom tray (sector = null)
  return {
    platoons: {
      1: { sector: null, x: 0.10, y: 0.91 },
      2: { sector: null, x: 0.21, y: 0.91 },
      3: { sector: null, x: 0.32, y: 0.91 },
      4: { sector: null, x: 0.43, y: 0.91 },
    },
    barricade: { state: null, x: 0.55, y: 0.91 },
    hazards: [
      { id: 'crush-1', kind: 'CRUSH', label: '과밀', sector: null, x: 0.67, y: 0.89 },
      { id: 'crush-2', kind: 'CRUSH', label: '과밀', sector: null, x: 0.72, y: 0.93 },
      { id: 'isolated-1', kind: 'ISOLATED', label: '고립', sector: null, x: 0.79, y: 0.89 },
      { id: 'isolated-2', kind: 'ISOLATED', label: '고립', sector: null, x: 0.84, y: 0.93 },
      { id: 'injury-1', kind: 'INJURY', label: '부상', sector: null, x: 0.90, y: 0.89 },
      { id: 'injury-2', kind: 'INJURY', label: '부상', sector: null, x: 0.95, y: 0.93 },
    ],
  };
}

export function createSim(options?: { isVariant?: boolean; seed?: number }): SimState {
  const isVariant = options?.isVariant ?? false;
  const seed = options?.seed ?? 404;
  const schedule = buildSchedule(isVariant, seed);

  const sectors = {} as Record<SectorId, SectorState>;
  for (const id of ALL_SECTORS) {
    let initDensity = 30;
    if (id === 4) initDensity = 64;
    else if (id === schedule.act1PrimarySector) initDensity = 54;
    else if (id === 3) initDensity = 42;
    else if (id === schedule.act2FlankSector) initDensity = 34;
    else initDensity = 26;

    sectors[id] = {
      id,
      density: initDensity,
      returningRatio: id === 4 ? 0.15 : 0.22,
      crushPressure: id === schedule.act1PrimarySector ? 26 : 10,
      flowDir: id === 4 ? 3 : 'EXIT',
      injuries: 0,
      criticalCasualties: 0,
      injuryCarry: 0,
      criticalCarry: 0,
      evacuatedCount: 0,
      peakDensity: initDensity,
      peakCrush: id === schedule.act1PrimarySector ? 26 : 10,
      peakOvercrowded: false,
      hadIsolation: false,
      hadInjury: false,
      verifiedHighRiskAt: null,
      verifiedSource: null,
    };
  }

  const platoons: Record<PlatoonId, PlatoonState> = {
    1: {
      id: 1,
      name: '1소대',
      leaderName: '1소대장 박 경감',
      personalityTag: '강경 · 자존심',
      sector: schedule.initialPlatoons[1],
      targetSector: null,
      transitRemaining: 0,
      transitTotal: 12,
      posture: 'HOLD',
      fatigue: 18,
      panic: 8,
      isolatedCount: 0,
      isolatedSector: null,
      isolationDuration: 0,
      rescueProgress: 0,
      radioBlackout: false,
    },
    2: {
      id: 2,
      name: '2소대',
      leaderName: '2소대장 김 경위',
      personalityTag: '초임 · 패닉 주의',
      sector: schedule.initialPlatoons[2],
      targetSector: null,
      transitRemaining: 0,
      transitTotal: 12,
      posture: 'HOLD',
      fatigue: 15,
      panic: 24,
      isolatedCount: 0,
      isolatedSector: null,
      isolationDuration: 0,
      rescueProgress: 0,
      radioBlackout: false,
    },
    3: {
      id: 3,
      name: '3소대',
      leaderName: '3소대장 정 경감',
      personalityTag: '침착 · 정확 보고',
      sector: schedule.initialPlatoons[3],
      targetSector: null,
      transitRemaining: 0,
      transitTotal: 12,
      posture: 'ANGLE',
      fatigue: 14,
      panic: 5,
      isolatedCount: 0,
      isolatedSector: null,
      isolationDuration: 0,
      rescueProgress: 0,
      radioBlackout: false,
    },
    4: {
      id: 4,
      name: '4소대',
      leaderName: '4소대장 최 경위',
      personalityTag: '기동예비 · 구출',
      sector: schedule.initialPlatoons[4],
      targetSector: null,
      transitRemaining: 0,
      transitTotal: 7,
      posture: 'ANGLE',
      fatigue: 8,
      panic: 4,
      isolatedCount: 0,
      isolatedSector: null,
      isolationDuration: 0,
      rescueProgress: 0,
      radioBlackout: false,
    },
  };

  // Start on the barricade, plaza and flank. Radio 1's location needs active tuning.
  const camA: SectorId = schedule.act1PrimarySector === 3 ? 4 : 3;
  const camB: SectorId = schedule.act1PrimarySector === 4 ? 2 : 4;

  const state: SimState = {
    time: 0,
    duration: SHIFT_DURATION,
    act: 1,
    paused: false,
    speed: 1,
    outcome: 'ONGOING',
    outcomeReason: '',
    schedule,
    sectors,
    platoons,
    barricade: {
      sector: schedule.initialBarricadeSector,
      targetSector: null,
      moving: false,
      transitRemaining: 0,
      transitTotal: 12,
    },
    monitors: [
      {
        index: 0,
        sector: camA,
        staticRemaining: 0,
        dwellTime: 0,
        glitchActive: false,
        lastStampText: null,
        lastStampAt: null,
      },
      {
        index: 1,
        sector: camB,
        staticRemaining: 0,
        dwellTime: 0,
        glitchActive: false,
        lastStampText: null,
        lastStampAt: null,
      },
      {
        index: 2,
        sector: schedule.act2FlankSector,
        staticRemaining: 0,
        dwellTime: 0,
        glitchActive: false,
        lastStampText: null,
        lastStampAt: null,
      },
    ],
    broadcastTv: {
      sector: 4,
      headline: '특보 | 도심 야간 우천 집회 막바지 긴장',
      chyron:
        '속보 | 서울 도심 폭우 속 집회 인파 밀집... 지휘차 04호 현장 통제 돌입 · 귀가 시간대 병목 우려',
      nextCutAt: 7,
      flashpointLevel: 'NORMAL',
    },
    activeRadioChannel: 1,
    pendingCalls: { 1: null, 2: null, 3: null, 4: null },
    lastReportedSector: { 1: null, 2: null, 3: null, 4: null },
    radioLog: [],
    nextMsgId: 1,
    activeHqCall: null,
    hqDismissalRisk: 10,
    hqMandates: [],
    waterCannon: {
      active: false,
      targetSector: schedule.act3WaterCannonSector,
      remaining: 52,
      total: 52,
      status: 'STANDBY',
      delayedOnce: false,
    },
    magnets: createInitialMagnets(),
    firedEvents: {},
    proofValiditySec: PROOF_VALIDITY_SEC,
  };

  pushRadioLog(
    state,
    'SYS',
    '지휘차 04호',
    isVariant
      ? `[변칙 야간 근무 #${schedule.seedCode}] 각 소대 위치를 확인하고 지도에 표시하라.`
      : `차벽은 ${SECTOR_META[schedule.initialBarricadeSector].shortName}에 있다. 무전을 듣고 자석을 옮겨라.`,
    false
  );

  // Opening radio check on Channel 1 + pending roll-call pings on CH 3
  pushPlatoonTransmission(
    state,
    1,
    `${SECTOR_META[platoons[1].sector].name} 배치 중입니다. 비가 많이 옵니다. 정면 이상 없습니다.`,
    false, 'roll1', platoons[1].sector
  );
  pushPlatoonTransmission(
    state,
    3,
    `3소대장입니다. 현재 ${SECTOR_META[platoons[3].sector].name} 사선 유도 중, 차벽은 ${SECTOR_META[schedule.initialBarricadeSector].shortName}에 서 있습니다.`,
    false, 'roll3', platoons[3].sector
  );

  return state;
}

function pushRadioLog(
  state: SimState,
  channel: RadioMessage['channel'],
  speaker: string,
  text: string,
  urgent: boolean,
  cue?: Cue
): RadioMessage {
  const msg: RadioMessage = {
    id: state.nextMsgId++,
    time: state.time,
    clockText: formatShiftClock(state.time),
    channel,
    speaker,
    text,
    urgent,
    cue,
  };
  state.radioLog.push(msg);
  if (state.radioLog.length > 90) {
    state.radioLog.splice(0, state.radioLog.length - 90);
  }
  return msg;
}

function pushPlatoonTransmission(
  state: SimState,
  platoonId: PlatoonId,
  text: string,
  urgent: boolean,
  cue?: Cue,
  reportedSector?: SectorId
): void {
  const p = state.platoons[platoonId];
  if (p.radioBlackout) return;
  if (state.activeRadioChannel === platoonId) {
    if (reportedSector !== undefined) state.lastReportedSector[platoonId] = reportedSector;
    pushRadioLog(state, platoonId, p.leaderName, text, urgent, cue);
  } else {
    state.pendingCalls[platoonId] = {
      id: state.nextMsgId++,
      time: state.time,
      clockText: formatShiftClock(state.time),
      channel: platoonId,
      speaker: p.leaderName,
      text,
      urgent,
      cue,
      reportedSector,
    };
  }
}

export function selectRadioChannel(state: SimState, channel: PlatoonId): RadioMessage | null {
  state.activeRadioChannel = channel;
  const pending = state.pendingCalls[channel];
  if (pending) {
    state.pendingCalls[channel] = null;
    if (pending.reportedSector !== undefined) state.lastReportedSector[channel] = pending.reportedSector;
    // Keep the original timestamp of a buffered transmission.
    state.radioLog.push(pending);
    if (state.radioLog.length > 90) state.radioLog.shift();
    return pending;
  }
  return null;
}

export function getStationaryPlatoonsInSector(
  state: SimState,
  sectorId: SectorId
): PlatoonState[] {
  return ALL_PLATOONS.map((id) => state.platoons[id]).filter(
    (p) => p.sector === sectorId && p.transitRemaining <= 0
  );
}

export function getEffectiveSectorPosture(
  state: SimState,
  sectorId: SectorId
): PlatoonPosture | 'NONE' {
  const list = getStationaryPlatoonsInSector(state, sectorId);
  if (list.length === 0) return 'NONE';
  if (list.some((p) => p.posture === 'OPEN')) return 'OPEN';
  if (list.some((p) => p.posture === 'ANGLE')) return 'ANGLE';
  return 'HOLD';
}

export function isBarricadeBlockingSector(state: SimState, sectorId: SectorId): boolean {
  return !state.barricade.moving && state.barricade.sector === sectorId;
}

export function hasOvercrowdingProof(state: SimState, sectorId: SectorId): boolean {
  const checkSingle = (id: SectorId): boolean => {
    const s = state.sectors[id];
    return (
      s.verifiedHighRiskAt !== null &&
      state.time - s.verifiedHighRiskAt <= state.proofValiditySec
    );
  };
  if (checkSingle(sectorId)) return true;

  // If HQ demands sealing a side outlet (e.g. 5구역), verified crush proof on an immediately feeding bottleneck (>=68 density) also proves why sealing that outlet causes crush!
  for (const nb of SECTOR_META[sectorId].neighbors) {
    if (checkSingle(nb) && (state.sectors[nb].density >= 65 || state.sectors[nb].crushPressure >= 48)) {
      return true;
    }
  }
  return false;
}

export interface StatusReportResult {
  platoonId: PlatoonId;
  success: boolean;
  reportedSector: SectorId | null;
  reportedRisk: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' | 'NO_SIGNAL';
  unlockedProof: boolean;
  message: string;
}

export function requestStatusReport(
  state: SimState,
  platoonId: PlatoonId
): StatusReportResult {
  selectRadioChannel(state, platoonId);
  const p = state.platoons[platoonId];
  pushRadioLog(state, 'CMD', '지휘차 04호', `${p.name}, 현재 위치 및 군중 압력 현황 보고하라.`, false);

  if (p.radioBlackout) {
    const msg = '[치직— 치지직— 응답 없음. 3소대 무전기 배터리 방전 또는 전파 음영]';
    pushRadioLog(state, platoonId, '무전 잡음', msg, true);
    return {
      platoonId,
      success: false,
      reportedSector: null,
      reportedRisk: 'NO_SIGNAL',
      unlockedProof: false,
      message: msg,
    };
  }

  state.lastReportedSector[platoonId] = p.targetSector ?? p.sector;
  if (p.transitRemaining > 0 && p.targetSector !== null) {
    const msg = `${SECTOR_META[p.targetSector].name} 방향으로 이동 중! 도착 약 ${Math.ceil(p.transitRemaining)}초 남았습니다.`;
    pushRadioLog(state, platoonId, p.leaderName, msg, false);
    return {
      platoonId,
      success: true,
      reportedSector: p.targetSector,
      reportedRisk: 'MODERATE',
      unlockedProof: false,
      message: msg,
    };
  }

  const s = state.sectors[p.sector];
  const meta = SECTOR_META[p.sector];
  const postureLabel =
    p.posture === 'HOLD' ? '전열 고수' : p.posture === 'ANGLE' ? '사선 유도' : '통로 개방';

  // 1소대장: Hardliner & prideful — systematically under-reports crowd crush risk!
  if (platoonId === 1) {
    if (s.criticalCasualties > 0) {
      const msg = `${meta.name}... 여기 사람이 쓰러졌습니다! 구급차 보내 주십시오!`;
      pushRadioLog(state, 1, p.leaderName, msg, true, 'hurt');
      return {
        platoonId: 1,
        success: true,
        reportedSector: p.sector,
        reportedRisk: 'CRITICAL',
        unlockedProof: false,
        message: msg,
      };
    }
    const msg =
      s.density >= 70 || s.crushPressure >= 50
        ? `${meta.name} ${postureLabel} 중! 조금 밀리긴 하는데, 별거 아닙니다.`
        : `${meta.name} ${postureLabel} 중. 정면 이상 없습니다.`;
    pushRadioLog(state, 1, p.leaderName, msg, false, s.density >= 70 || s.crushPressure >= 50 ? 'deny' : 'roll1');
    // Notice: NEVER unlocks overcrowding proof because 1소대장 claims it's fine!
    return {
      platoonId: 1,
      success: true,
      reportedSector: p.sector,
      reportedRisk: 'LOW',
      unlockedProof: false,
      message: msg,
    };
  }

  // 2소대장: Rookie & panic-prone — exaggerates moderate flow and misreports leaking flank!
  if (platoonId === 2) {
    if (p.isolatedCount > 0) {
      const wrongFlank = state.schedule.act2FalseReportSector;
      const msg = `비상입니다!! ${meta.name}에서 우리 대원 ${p.isolatedCount}명이 군중에 휩쓸려 고립됐습니다!! 지금 인파가 [${SECTOR_META[wrongFlank].shortName}] 쪽에서 무한정 터져 들어옵니다, 살려주십시오!!`;
      pushRadioLog(state, 2, p.leaderName, msg, true, p.isolatedCount ? 'sos' : 'panic');
      return {
        platoonId: 2,
        success: true,
        reportedSector: p.sector,
        reportedRisk: 'CRITICAL',
        unlockedProof: false,
        message: msg,
      };
    }
    if (s.density >= 36 || p.panic >= 35) {
      const wrongFlank =
        meta.neighbors.find((n) => n !== s.flowDir) ?? state.schedule.act2FalseReportSector;
      const msg = `${meta.name} 난리 났습니다!! 수천 명이 한꺼번에 밀고 들어옵니다! 지금 [${SECTOR_META[wrongFlank].shortName}] 측면이 완전히 뚫려서 쏟아지는 것 같습니다!!`;
      pushRadioLog(state, 2, p.leaderName, msg, true, p.isolatedCount ? 'sos' : 'panic');
      return {
        platoonId: 2,
        success: true,
        reportedSector: p.sector,
        reportedRisk: 'CRITICAL',
        unlockedProof: false,
        message: msg,
      };
    }
    const msg = `${meta.name} ${postureLabel} 중입니다... 아직은 버티고 있는데 비가 너무 와서 시야가 안 좋습니다.`;
    pushRadioLog(state, 2, p.leaderName, msg, false, 'rain');
    return {
      platoonId: 2,
      success: true,
      reportedSector: p.sector,
      reportedRisk: 'MODERATE',
      unlockedProof: false,
      message: msg,
    };
  }

  // 3소대장 (침착·신뢰) & 4소대장 (기동예비·정확): Truthful, verified assessment!
  const isHighRisk = s.density >= 64 || s.crushPressure >= 48;
  let unlockedProof = false;
  if (isHighRisk) {
    s.verifiedHighRiskAt = state.time;
    s.verifiedSource = platoonId === 3 ? 'RADIO_3' : 'RADIO_4';
    unlockedProof = true;
  }

  const flowNote =
    s.flowDir === 'EXIT'
      ? '외부 출구 방향 배출 중'
      : s.flowDir === 'STUCK'
        ? '출구 막혀 정체·압착 중'
        : `${SECTOR_META[s.flowDir].shortName} 방향으로 인파 이동 중`;
  const returnNote =
    s.returningRatio >= 0.52 ? ' (노란 우비 귀가 시민 다수 포함)' : '';
  const isoNote = thisSectorHasIsolated(state, p.sector)
    ? ' · [경고: 구역 내 고립 대원 손전등 식별됨!]'
    : '';
  const riskWord =
    s.crushPressure >= 72 || s.density >= 82
      ? '위험(압사 임박)'
      : isHighRisk
        ? '경고(과밀 압박)'
        : s.density >= 45
          ? '주의(혼잡)'
          : '양호';

  const msg = `${meta.name} 정밀 보고 — 밀집도 약 ${Math.round(s.density)}% [${riskWord}]${returnNote}, ${flowNote}, 현재 ${postureLabel}.${isoNote}${unlockedProof ? ' (과밀 검증 수치 기록됨)' : ''}`;
  pushRadioLog(state, platoonId, p.leaderName, msg, isHighRisk, platoonId === 4 ? (isHighRisk ? 'crowded' : 'ack4') : 'ack3');

  return {
    platoonId,
    success: true,
    reportedSector: p.sector,
    reportedRisk:
      s.crushPressure >= 72 || s.density >= 82
        ? 'CRITICAL'
        : isHighRisk
          ? 'HIGH'
          : s.density >= 45
            ? 'MODERATE'
            : 'LOW',
    unlockedProof,
    message: msg,
  };
}

function thisSectorHasIsolated(state: SimState, sectorId: SectorId): boolean {
  return ALL_PLATOONS.some(
    (id) =>
      state.platoons[id].isolatedCount > 0 &&
      state.platoons[id].isolatedSector === sectorId
  );
}

export function orderPlatoonPosture(
  state: SimState,
  platoonId: PlatoonId,
  posture: PlatoonPosture
): boolean {
  selectRadioChannel(state, platoonId);
  const p = state.platoons[platoonId];
  const label =
    posture === 'HOLD'
      ? '전열 고수(밀착)'
      : posture === 'ANGLE'
        ? '사선 유도(압력 배출)'
        : '통로 개방(귀가·구호 허용)';

  pushRadioLog(state, 'CMD', '지휘차 04호', `${p.name}, 즉시 [${label}] 대형으로 전환하라.`, false);

  if (p.radioBlackout) {
    pushRadioLog(
      state,
      platoonId,
      '무전 잡음',
      '[치지직— 수신 불능. 명령이 전달되지 않았습니다!]',
      true
    );
    return false;
  }

  p.posture = posture;
  if (platoonId === 1 && posture !== 'HOLD') {
    pushRadioLog(
      state,
      1,
      p.leaderName,
      `밀리면 끝장인데... 알겠습니다, 지휘차 지시대로 ${label} 전환합니다.`,
      false, 'ack1'
    );
  } else if (platoonId === 2 && posture === 'HOLD' && p.panic >= 45) {
    pushRadioLog(
      state,
      2,
      p.leaderName,
      `여, 여기서 계속 막으라고요?! 알겠습니다, 일단 방패 밀착해 보겠습니다!`,
      false, 'ack2'
    );
  } else {
    pushRadioLog(
      state,
      platoonId,
      p.leaderName,
      `${p.name} 수신 완료. [${label}] 시행합니다.`,
      false, `ack${platoonId}`
    );
  }
  return true;
}

export function orderPlatoonMove(
  state: SimState,
  platoonId: PlatoonId,
  targetSector: SectorId
): boolean {
  selectRadioChannel(state, platoonId);
  const p = state.platoons[platoonId];
  pushRadioLog(
    state,
    'CMD',
    '지휘차 04호',
    `${p.name}, [${SECTOR_META[targetSector].name}] 구역으로 기동 배치하라.`,
    false
  );

  if (p.radioBlackout) {
    pushRadioLog(
      state,
      platoonId,
      '무전 잡음',
      '[치직— 교신 두절. 이동 명령 전달 실패!]',
      true
    );
    return false;
  }

  state.lastReportedSector[platoonId] = targetSector;
  if (p.sector === targetSector && p.transitRemaining <= 0) {
    pushRadioLog(
      state,
      platoonId,
      p.leaderName,
      `이미 ${SECTOR_META[targetSector].name} 현장에 위치해 있습니다.`,
      false
    );
    return true;
  }

  const dur = platoonId === 4 ? 7 : 12;
  p.targetSector = targetSector;
  p.transitTotal = dur;
  p.transitRemaining = dur;

  pushRadioLog(
    state,
    platoonId,
    p.leaderName,
    `${p.name} 이동 개시! ${SECTOR_META[targetSector].shortName} 도착까지 약 ${dur}초 소요됩니다.`,
    false, platoonId === 4 ? 'go' : undefined
  );
  return true;
}

export function orderBarricade(
  state: SimState,
  target: SectorId | 'RETRACT',
  viaChannel?: PlatoonId
): boolean {
  const ch = viaChannel ?? state.activeRadioChannel;
  const targetLabel =
    target === 'RETRACT' ? '차벽 버스 전면 철수(통로 개방)' : `${SECTOR_META[target].name} 차벽 전개`;

  pushRadioLog(state, 'CMD', '지휘차 04호', `[차벽 01호] ${targetLabel} 지시.`, false);

  const desiredSector = target === 'RETRACT' ? null : target;
  if (!state.barricade.moving && state.barricade.sector === desiredSector) {
    pushRadioLog(
      state,
      ch,
      '차벽 01호 기관사',
      desiredSector === null
        ? '차벽 버스 이미 외곽 대기선으로 철수 완료 상태입니다.'
        : `차벽 버스 이미 ${SECTOR_META[desiredSector].shortName}에 전개되어 있습니다.`,
      false
    );
    return true;
  }

  state.barricade.targetSector = desiredSector;
  state.barricade.moving = true;
  state.barricade.transitTotal = 11;
  state.barricade.transitRemaining = 11;

  pushRadioLog(
    state,
    'SYS',
    '차벽 01호',
    `유압 폴딩 해제 · ${targetLabel} 기동 중 (소요 11초)...`,
    false
  );
  return true;
}

export function switchCctvMonitor(
  state: SimState,
  monitorIndex: CameraId,
  targetSector: SectorId
): void {
  const mon = state.monitors[monitorIndex];
  if (mon.sector === targetSector) return;
  const other = state.monitors.find(m => m.sector === targetSector);
  const tune = (m: CctvMonitorState, sector: SectorId) => {
    m.sector = sector;
    m.staticRemaining = 1.5;
    m.dwellTime = 0;
    m.glitchActive = false;
    m.lastStampAt = null;
    m.lastStampText = null;
  };
  if (other) tune(other, mon.sector);
  tune(mon, targetSector);
}

export function inspectCctvFeed(
  state: SimState,
  monitorIndex: CameraId
): { verified: boolean; sector: SectorId; note: string } {
  const mon = state.monitors[monitorIndex];
  const s = state.sectors[mon.sector];

  if (mon.staticRemaining > 0) {
    return {
      verified: false,
      sector: mon.sector,
      note: '신호 전환 노이즈 중 — 판독 불가',
    };
  }
  if (mon.glitchActive) {
    return {
      verified: false,
      sector: mon.sector,
      note: '카메라 동기 신호 불량 — 잠시 후 재판독',
    };
  }

  if (s.density >= 64 || s.crushPressure >= 48) {
    s.verifiedHighRiskAt = state.time;
    s.verifiedSource = 'CCTV';
    const note = `CCTV 과밀 위험 판독 완료 (${SECTOR_META[s.id].shortName} 밀도 ${Math.round(s.density)}%)`;
    mon.lastStampText = `● 판독됨: ${SECTOR_META[s.id].hazardStructure} 과밀`;
    mon.lastStampAt = state.time;
    return { verified: true, sector: mon.sector, note };
  }

  if (thisSectorHasIsolated(state, s.id)) {
    const note = `${SECTOR_META[s.id].shortName} 고립 대원 비상 손전등 신호 포착`;
    mon.lastStampText = `● 판독됨: 고립 대원 구조신호`;
    mon.lastStampAt = state.time;
    return { verified: false, sector: mon.sector, note };
  }

  const note = `${SECTOR_META[s.id].shortName} 특이 과밀 없음 (밀도 안정)`;
  mon.lastStampText = `● 판독: 정상 범위`;
  mon.lastStampAt = state.time;
  return { verified: false, sector: mon.sector, note };
}

export function pickupHqCall(state: SimState): boolean {
  if (!state.activeHqCall || state.activeHqCall.answered) return false;
  state.activeHqCall.answered = true;
  state.activeHqCall.ringRemaining = 25;
  pushRadioLog(
    state,
    'HQ',
    state.activeHqCall.callerTitle,
    state.activeHqCall.demandText,
    true, ({BLOCKADE_SECTOR:'block', SEAL_SIDE_STREET:'seal', MEDIA_PUSH:'media', WATER_CANNON:'water'} as const)[state.activeHqCall.kind]
  );
  return true;
}

export interface HqResolutionResult {
  accepted: boolean;
  proofSucceeded: boolean;
  message: string;
}

export function respondToHqCall(
  state: SimState,
  choice: HqResponseChoice
): HqResolutionResult {
  const call = state.activeHqCall;
  if (!call) {
    return { accepted: false, proofSucceeded: false, message: '수신 중인 본부 직통 전화가 없습니다.' };
  }
  if (!call.answered) {
    call.answered = true;
  }

  const targetMeta = SECTOR_META[call.targetSector];

  const available = getStationaryPlatoonsInSector(state, call.targetSector).filter(p => !p.radioBlackout);
  if (choice === 'OBEY') {
    state.hqDismissalRisk = clamp(state.hqDismissalRisk - 10, 0, 100);
    for (const p of available) p.posture = 'HOLD';

    state.hqMandates.push({
      sector: call.targetSector,
      expiresAt: state.time + 42,
      graceUntil: state.time + 4,
    });

    if (call.kind === 'WATER_CANNON') {
      state.waterCannon.active = true;
      state.waterCannon.status = 'COUNTDOWN';
      state.waterCannon.remaining = Math.min(state.waterCannon.remaining, 18);
    }

    const msg = `[지시 수락] ${targetMeta.shortName} · ${available.length ? '대열을 유지하라.' : '교신 가능한 현장 소대 없음.'} (문책 위험 −10)`;
    pushRadioLog(state, 'HQ', '본청 직통선', msg, false);
    state.activeHqCall = null;
    return { accepted: true, proofSucceeded: false, message: msg };
  }

  if (choice === 'DEFER_WITH_PROOF') {
    const verified = hasOvercrowdingProof(state, call.targetSector);
    if (verified) {
      state.hqDismissalRisk = clamp(state.hqDismissalRisk - 6, 0, 100);
      state.hqMandates = state.hqMandates.filter((m) => m.sector !== call.targetSector);
      if (call.kind === 'WATER_CANNON' || state.waterCannon.active) {
        state.waterCannon.active = false;
        state.waterCannon.status = 'CANCELLED_WITH_PROOF';
      }
      const msg = `[보류 승인] 본청 상황실: "지휘차 판독 데이터 확인했다. 압사 위험 인정해 ${targetMeta.shortName} 지시를 보류한다."`;
      pushRadioLog(state, 'HQ', call.callerTitle, msg, false, call.kind === 'WATER_CANNON' ? 'stop' : 'ok');
      state.activeHqCall = null;
      return { accepted: true, proofSucceeded: true, message: msg };
    } else {
      state.hqDismissalRisk = clamp(state.hqDismissalRisk + 20, 0, 100);
      const msg = `[보류 기각 · 질책] 본청 상황실: "최근 CCTV 육안 판독도 없이 어딜 감으로 보류를 건의하나?! 원안대로 집행하라!" (문책도 +20)`;
      pushRadioLog(state, 'HQ', call.callerTitle, msg, true);
      state.hqMandates.push({
        sector: call.targetSector,
        expiresAt: state.time + 32,
        graceUntil: state.time + 6,
      });
      state.activeHqCall = null;
      checkDismissal(state);
      return { accepted: false, proofSucceeded: false, message: msg };
    }
  }

  if (choice === 'DELAY_EXCUSE') {
    state.hqDismissalRisk = clamp(state.hqDismissalRisk + 13, 0, 100);
    if (call.kind === 'WATER_CANNON' || state.waterCannon.active) {
      state.waterCannon.remaining += 35;
      state.waterCannon.total = Math.max(state.waterCannon.total, state.waterCannon.remaining);
      state.waterCannon.delayedOnce = true;
    } else {
      state.hqMandates.push({
        sector: call.targetSector,
        expiresAt: state.time + 50,
        graceUntil: state.time + 35,
      });
    }
    const msg = `[교신 혼선] 35초간 지시 이행을 미룬다. 통로를 열고 과밀 여부를 확인하라. (문책 위험 +13)`;
    pushRadioLog(state, 'HQ', '본청 직통선', msg, false);
    state.activeHqCall = null;
    checkDismissal(state);
    return { accepted: true, proofSucceeded: false, message: msg };
  }

  // REFUSE
  state.hqDismissalRisk = clamp(state.hqDismissalRisk + 35, 0, 100);
  state.hqMandates = state.hqMandates.filter((m) => m.sector !== call.targetSector);
  if (call.kind === 'WATER_CANNON' || state.waterCannon.active) {
    state.waterCannon.active = false;
    state.waterCannon.status = 'ABORTED_BY_REFUSAL';
  }
  for (const p of available) p.posture = 'OPEN';
  const update = available.length ? '대열을 물리고 통로를 열어라.' : '교신 가능한 현장 소대 없음.';
  const msg = `[지시 거부] ${targetMeta.shortName} · ${update} (문책 위험 +35)`;
  pushRadioLog(state, 'HQ', call.callerTitle, msg, true);
  state.activeHqCall = null;
  checkDismissal(state);
  return { accepted: true, proofSucceeded: false, message: msg };
}

// Allows cancelling an active delayed water-cannon countdown once CCTV overcrowding proof is acquired!
export function submitWaterCannonDeferralProof(state: SimState): HqResolutionResult {
  if (!state.waterCannon.active) {
    return { accepted: false, proofSucceeded: false, message: '진행 중인 살수차 카운트다운이 없습니다.' };
  }
  const target = state.waterCannon.targetSector;
  if (!hasOvercrowdingProof(state, target)) {
    return {
      accepted: false,
      proofSucceeded: false,
      message: `${SECTOR_META[target].shortName}의 최근 CCTV 과밀 판독 증거가 아직 확보되지 않았습니다.`,
    };
  }
  state.waterCannon.active = false;
  state.waterCannon.status = 'CANCELLED_WITH_PROOF';
  state.hqDismissalRisk = clamp(state.hqDismissalRisk - 5, 0, 100);
  const msg = `[긴급 재보고 승인] 본청 상황실: "${SECTOR_META[target].shortName} CCTV 과밀 증거 수신 완료. 살수차 발사 명령을 즉시 취소한다!"`;
  pushRadioLog(state, 'HQ', '본청 경비국장', msg, false, 'stop');
  return { accepted: true, proofSucceeded: true, message: msg };
}

function checkDismissal(state: SimState): void {
  if (state.hqDismissalRisk >= 100 && state.outcome === 'ONGOING') {
    state.hqDismissalRisk = 100;
    state.outcome = 'DISMISSED';
    state.outcomeReason =
      '본청 경비국의 반복된 지시 불이행 및 항명 누적으로 지휘차 04호 지휘관이 현장에서 직위해제되었습니다.';
    pushRadioLog(state, 'HQ', '본청 감찰관', '[직위해제 통보] 지휘차 04호 지휘관 직무 정지. 부관에게 지휘권을 인계하라.', true);
  }
}

// Manual Magnet Placement APIs
export function placePlatoonMagnet(
  state: SimState,
  platoonId: PlatoonId,
  sector: SectorId | null,
  x?: number,
  y?: number
): void {
  const slot = state.magnets.platoons[platoonId];
  slot.sector = sector;
  if (typeof x === 'number') slot.x = clamp(x, 0.03, 0.97);
  if (typeof y === 'number') slot.y = clamp(y, 0.03, 0.97);
}

export function placeBarricadeMagnet(
  state: SimState,
  target: SectorId | 'RETRACTED' | null,
  x?: number,
  y?: number
): void {
  state.magnets.barricade.state = target;
  if (typeof x === 'number') state.magnets.barricade.x = clamp(x, 0.03, 0.97);
  if (typeof y === 'number') state.magnets.barricade.y = clamp(y, 0.03, 0.97);
}

export function placeHazardPin(
  state: SimState,
  pinId: string,
  sector: SectorId | null,
  x?: number,
  y?: number
): boolean {
  const pin = state.magnets.hazards.find((h) => h.id === pinId);
  if (!pin) return false;
  pin.sector = sector;
  if (typeof x === 'number') pin.x = clamp(x, 0.03, 0.97);
  if (typeof y === 'number') pin.y = clamp(y, 0.03, 0.97);
  return true;
}

export function stepSim(state: SimState, dt: number): void {
  if (state.outcome !== 'ONGOING' || dt <= 0) return;

  let remaining = dt;
  const MAX_STEP = 0.25;
  while (remaining > 1e-6 && state.outcome === 'ONGOING') {
    const step = Math.min(remaining, MAX_STEP);
    remaining -= step;
    stepSimInternal(state, step);
  }
}

function stepSimInternal(state: SimState, dt: number): void {
  state.time = Math.min(state.duration, state.time + dt);
  state.act = state.time < 75 ? 1 : state.time < 155 ? 2 : 3;

  // 1. Update Platoon Transits & 3소대 Blackout Window
  const sch = state.schedule;
  const p3 = state.platoons[3];
  const p4 = state.platoons[4];
  const p4AssistingP3 =
    p4.transitRemaining <= 0 && p3.transitRemaining <= 0 && p4.sector === p3.sector;

  const shouldBlackout =
    state.time >= sch.blackoutStart &&
    state.time < sch.blackoutEnd &&
    !state.firedEvents['p3_battery_restored_by_p4'];

  if (shouldBlackout && !p3.radioBlackout) {
    p3.radioBlackout = true;
    pushRadioLog(
      state,
      3,
      p3.leaderName,
      '지휘차... 여기는 3소대... 무전기 배터리가 급격히... 치직— 치지직— [CH 3 교신 두절]',
      true, 'black'
    );
  } else if (p3.radioBlackout && (state.time >= sch.blackoutEnd || p4AssistingP3)) {
    p3.radioBlackout = false;
    if (p4AssistingP3 && state.time < sch.blackoutEnd) {
      state.firedEvents['p3_battery_restored_by_p4'] = true;
      pushPlatoonTransmission(
        state,
        3,
        '3소대장 교신 복구! 4소대로부터 예비 배터리 인계받았습니다.',
        false, 'back'
      );
    } else {
      pushPlatoonTransmission(
        state,
        3,
        '3소대장 예비 배터리 교체 완료, 교신 복구됐습니다!',
        false, 'back'
      );
    }
  }

  for (const id of ALL_PLATOONS) {
    const p = state.platoons[id];
    if (p.transitRemaining > 0 && p.targetSector !== null) {
      p.transitRemaining = Math.max(0, p.transitRemaining - dt);
      if (p.transitRemaining <= 0) {
        p.sector = p.targetSector;
        p.targetSector = null;
        pushPlatoonTransmission(
          state,
          id,
          `${p.name}, ${SECTOR_META[p.sector].name} 현장 도착 완료했습니다!`,
          false, undefined, p.sector
        );
      }
    }
  }

  // 2. Update Barricade Bus Transit
  if (state.barricade.moving) {
    state.barricade.transitRemaining = Math.max(0, state.barricade.transitRemaining - dt);
    if (state.barricade.transitRemaining <= 0) {
      state.barricade.moving = false;
      state.barricade.sector = state.barricade.targetSector;
      state.barricade.targetSector = null;
      const doneText =
        state.barricade.sector === null
          ? '차벽 01호 외곽 대기선 철수 완료 — 대로 통로가 완전히 개방되었습니다.'
          : `차벽 01호 ${SECTOR_META[state.barricade.sector].name} 차단 전개 완료.`;
      pushRadioLog(state, 'SYS', '차벽 01호', doneText, false);
    }
  }

  // 3. Scripted & Seeded Crowd Inflows by Act
  applyActInflows(state, dt);

  // 4. Sector Fluid Drainage & Inter-Sector Fluid Transfer
  stepSectorFluidPhysics(state, dt);

  // 5. Platoon Fatigue, Panic, Officer Isolation & 4소대 Rescue
  stepPlatoonConditions(state, dt);

  // 6. CCTV Monitors Static, Camera 3 Surge Glitches, Visual Proof Auto-Inspection & Broadcast TV
  stepMonitorsAndTv(state, dt);

  // 7. Scenario Dramatic Triggers (Radio Calls, HQ Hotline Calls, Water Cannon)
  stepScenarioEvents(state, dt);

  // 8. HQ Hotline Ringing, Mandates & Water Cannon Countdown
  stepHqAndWaterCannon(state, dt);

  // 9. Check Terminal Conditions (Crush Failure / Dismissal / 21:00 Shift Completion)
  evaluateOutcome(state);
}

function applyActInflows(state: SimState, dt: number): void {
  const sch = state.schedule;

  if (state.act === 1) {
    // Act 1: Initial downpour pushes crowd into primary bottleneck & plaza
    addCrowdToSector(state.sectors[sch.act1PrimarySector], 2.25 * dt, 0.25);
    addCrowdToSector(state.sectors[4], 1.45 * dt, 0.18);
    addCrowdToSector(state.sectors[3], 0.9 * dt, 0.22);
  } else if (state.act === 2) {
    // Act 2: Flank surge toward subway stairs & west side street
    addCrowdToSector(state.sectors[sch.act2FlankSector], 2.35 * dt, 0.38);
    addCrowdToSector(state.sectors[sch.act2SideSector], 1.75 * dt, 0.45);
    addCrowdToSector(state.sectors[4], 1.1 * dt, 0.35);
    addCrowdToSector(state.sectors[3], 0.85 * dt, 0.35);
  } else {
    // Act 3: Rally broadcast ends! Massive wave of yellow-raincoat returning citizens pours outward
    const s4 = state.sectors[4];
    s4.returningRatio = clamp(s4.returningRatio + 0.22 * dt, 0, 0.94);

    // Plaza drains rapidly into exit-bound sectors (2, 3, 5) + incoming homeward stream
    const exodus = Math.min(s4.density * 0.11, 5.2) * dt;
    s4.density = Math.max(8, s4.density - exodus * 0.72);
    addCrowdToSector(state.sectors[2], exodus * 0.42 + 1.1 * dt, 0.9);
    addCrowdToSector(state.sectors[3], exodus * 0.45 + 1.35 * dt, 0.88);
    addCrowdToSector(state.sectors[5], exodus * 0.32 + 0.95 * dt, 0.92);
  }
}

function addCrowdToSector(sector: SectorState, amount: number, incomingReturnRatio: number): void {
  if (amount <= 0) return;
  const prev = sector.density;
  const next = clamp(prev + amount, 0, 130);
  const actualAdded = Math.max(0, next - prev);
  if (next > 0.01) {
    sector.returningRatio = clamp(
      (prev * sector.returningRatio + actualAdded * incomingReturnRatio) /
        (prev + actualAdded + 1e-6),
      0,
      1
    );
  }
  sector.density = next;
}

function stepSectorFluidPhysics(state: SimState, dt: number): void {
  // First: Exterior safe exit drainage per sector
  for (const id of ALL_SECTORS) {
    const s = state.sectors[id];
    const meta = SECTOR_META[id];
    const posture = getEffectiveSectorPosture(state, id);
    const stationed = getStationaryPlatoonsInSector(state, id);
    const hasBarricade = isBarricadeBlockingSector(state, id);

    let exitMult = 0.62;
    if (posture === 'HOLD') {
      exitMult = 0.03;
    } else if (posture === 'ANGLE') {
      exitMult = 0.72;
    } else if (posture === 'OPEN') {
      exitMult = s.returningRatio >= 0.5 ? 1.35 : 1.18;
    } else {
      // Unguided sector: flows decently when light, tangles badly when overcrowded
      exitMult = s.density >= 70 ? 0.3 : 0.6;
    }

    if (stationed.length >= 2 && (posture === 'ANGLE' || posture === 'OPEN')) {
      exitMult *= 1.25;
    }
    if (hasBarricade) {
      exitMult *= 0.16;
    }

    const densityFactor = clamp(s.density / 60, 0.2, 1.55);
    const drained = Math.min(s.density, meta.baseExitRate * exitMult * densityFactor * dt);
    s.density = Math.max(0, s.density - drained);
    s.evacuatedCount += drained * 12;
  }

  // Second: Inter-sector fluid transfer along street edges
  const edges: Array<[SectorId, SectorId]> = [
    [1, 3],
    [1, 2],
    [2, 3],
    [2, 4],
    [3, 4],
    [3, 5],
    [4, 5],
  ];

  const netDelta: Record<SectorId, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const biggestOutflow: Record<SectorId, { dir: SectorId | null; mag: number }> = {
    1: { dir: null, mag: 0 },
    2: { dir: null, mag: 0 },
    3: { dir: null, mag: 0 },
    4: { dir: null, mag: 0 },
    5: { dir: null, mag: 0 },
  };

  const potentialOf = (id: SectorId): number => {
    const s = state.sectors[id];
    const posture = getEffectiveSectorPosture(state, id);
    const blocked = posture === 'HOLD' || isBarricadeBlockingSector(state, id);
    let pot = s.density;
    // Blocked high-density sectors generate strong lateral back-pressure spill into neighbors!
    if (blocked && s.density > 42) {
      pot += (s.density - 42) * 0.65;
    }
    if (state.act === 3 && id === 4) {
      pot += 24;
    }
    return pot;
  };

  for (const [u, v] of edges) {
    const potU = potentialOf(u);
    const potV = potentialOf(v);
    const diff = potU - potV;
    if (Math.abs(diff) < 2) continue;

    const src = diff > 0 ? u : v;
    const dst = diff > 0 ? v : u;
    const srcPosture = getEffectiveSectorPosture(state, src);
    const dstPosture = getEffectiveSectorPosture(state, dst);

    let rate = 0.052;
    if (srcPosture === 'ANGLE') rate *= 1.28; // Angled line actively channels excess flow away
    if (dstPosture === 'HOLD' && state.sectors[src].density < 78) {
      rate *= 0.55; // Hold line resists moderate spill until overwhelmed
    }

    const amount = clamp(Math.abs(diff) * rate, 0, 4.6) * dt;
    const transferable = Math.min(amount, state.sectors[src].density * 0.25);

    netDelta[src] -= transferable;
    netDelta[dst] += transferable;

    // Blend returning citizen ratio into destination
    const dstS = state.sectors[dst];
    const srcS = state.sectors[src];
    if (dstS.density + transferable > 0.1) {
      dstS.returningRatio = clamp(
        (dstS.density * dstS.returningRatio + transferable * srcS.returningRatio) /
          (dstS.density + transferable),
        0,
        1
      );
    }

    if (transferable > biggestOutflow[src].mag) {
      biggestOutflow[src] = { dir: dst, mag: transferable };
    }
  }

  for (const id of ALL_SECTORS) {
    const s = state.sectors[id];
    s.density = clamp(s.density + netDelta[id], 0, 130);

    const posture = getEffectiveSectorPosture(state, id);
    const hasBarricade = isBarricadeBlockingSector(state, id);
    const blocked = posture === 'HOLD' || hasBarricade;

    // Update dominant flow direction
    if (blocked && s.density >= 62 && biggestOutflow[id].mag < 0.08 * dt) {
      s.flowDir = 'STUCK';
    } else if (!blocked && (posture === 'OPEN' || posture === 'ANGLE')) {
      s.flowDir = 'EXIT';
    } else if (biggestOutflow[id].dir !== null) {
      s.flowDir = biggestOutflow[id].dir!;
    } else {
      s.flowDir = blocked ? 'STUCK' : 'EXIT';
    }

    // Update Crush Pressure & Casualties
    let crushRate = -12;
    if (posture === 'HOLD' || (hasBarricade && posture !== 'OPEN')) {
      if (s.density > 56) {
        crushRate = (s.density - 56) * 0.62 * (hasBarricade ? 1.28 : 1.0);
        if (s.returningRatio > 0.55) crushRate *= 1.15; // Cross-flow compression
      } else {
        crushRate = -9;
      }
    } else if (posture === 'ANGLE') {
      crushRate = s.density > 88 ? (s.density - 88) * 0.24 : -15;
    } else if (posture === 'OPEN') {
      crushRate = hasBarricade ? -14 : -28;
    } else {
      // No platoon guiding stairs/pillars
      crushRate = s.density > 74 ? (s.density - 74) * 0.45 : -10;
    }

    s.crushPressure = clamp(s.crushPressure + crushRate * dt, 0, 100);
    if (s.density > s.peakDensity) s.peakDensity = s.density;
    if (s.crushPressure > s.peakCrush) s.peakCrush = s.crushPressure;
    if (s.density >= 70 || s.crushPressure >= 60) s.peakOvercrowded = true;

    // At sustained peak, responders have ~8 s to prevent an injury and ~17 s before a critical case.
    if (s.crushPressure >= 72) {
      s.injuryCarry += (s.crushPressure - 68) * 0.004 * dt;
      while (s.injuryCarry >= 1) {
        s.injuryCarry -= 1;
        s.injuries += 1;
        s.hadInjury = true;
      }
    }
    if (s.crushPressure >= 90) {
      const triageMitigation = posture === 'OPEN' ? 0.35 : 1.0;
      s.criticalCarry += (s.crushPressure - 87) * 0.0045 * triageMitigation * dt;
      while (s.criticalCarry >= 1) {
        s.criticalCarry -= 1;
        s.criticalCasualties += 1;
        s.hadInjury = true;
      }
    }
  }
}

function stepPlatoonConditions(state: SimState, dt: number): void {
  const p4 = state.platoons[4];
  const p4ReadySector = p4.transitRemaining <= 0 ? p4.sector : null;

  for (const id of ALL_PLATOONS) {
    const p = state.platoons[id];
    const s = state.sectors[p.sector];

    if (p.transitRemaining <= 0) {
      const load = s.density / 65;
      const fatDelta =
        p.posture === 'HOLD'
          ? (load - 0.55) * 1.4
          : p.posture === 'ANGLE'
            ? (load - 0.75) * 0.8
            : -1.8;
      p.fatigue = clamp(p.fatigue + fatDelta * dt, 0, 100);

      const panicSens = id === 2 ? 2.2 : id === 1 ? 0.7 : 0.65;
      const panicDelta =
        s.density >= 55 && p.posture === 'HOLD'
          ? (s.density - 50) * 0.065 * panicSens
          : -2.2;
      p.panic = clamp(p.panic + panicDelta * dt, 0, 100);

      // Systemic isolation if a panicked/exhausted platoon holds alone in dense surge
      if (
        p.isolatedCount === 0 &&
        id !== 4 &&
        p.posture === 'HOLD' &&
        s.density >= 78 &&
        (p.panic >= 68 || p.fatigue >= 82) &&
        p4ReadySector !== p.sector
      ) {
        triggerPlatoonIsolation(state, id, p.sector);
      }
    }

    // Progress isolation or rescue
    if (p.isolatedCount > 0 && p.isolatedSector !== null) {
      const isoSec = state.sectors[p.isolatedSector];
      const postureInIso = getEffectiveSectorPosture(state, p.isolatedSector);
      p.isolationDuration += dt;

      let rescueRate = 0;
      if (p4ReadySector === p.isolatedSector) {
        rescueRate += 18; // 4소대 rapid extraction (~5.5s)
      }
      if (postureInIso === 'OPEN') {
        rescueRate += 10;
      } else if (postureInIso === 'ANGLE' && isoSec.density < 62) {
        rescueRate += 7;
      }

      if (rescueRate > 0) {
        p.rescueProgress += rescueRate * dt;
        if (p.rescueProgress >= 100) {
          const rescuedFrom = p.isolatedSector;
          const count = p.isolatedCount;
          p.isolatedCount = 0;
          p.isolatedSector = null;
          p.isolationDuration = 0;
          p.rescueProgress = 0;
          p.panic = Math.max(15, p.panic - 30);

          if (p4ReadySector === rescuedFrom) {
            pushPlatoonTransmission(
              state,
              4,
              `${SECTOR_META[rescuedFrom].shortName} 고립 대원 ${count}명 전원 복귀합니다.`,
              false, 'saved'
            );
          } else {
            pushPlatoonTransmission(
              state,
              id,
              `${SECTOR_META[rescuedFrom].shortName} 압력 해소로 고립됐던 분대원 ${count}명 본대 복귀 완료!`,
              false
            );
          }
        }
      } else if (p.isolationDuration >= 54 && isoSec.density >= 65) {
        // Unrescued squad overwhelmed after 54s
        isoSec.injuries += 2;
        isoSec.criticalCasualties += 2;
        isoSec.hadInjury = true;
        p.isolationDuration = 20; // prevent instant repeat in next frame, still critical
        pushRadioLog(
          state,
          'SYS',
          '119 구급망',
          `[긴급] ${SECTOR_META[p.isolatedSector].name} 고립 경력 및 인파 압착으로 중상자 발생!`,
          true
        );
      }
    }
  }
}

function triggerPlatoonIsolation(
  state: SimState,
  platoonId: PlatoonId,
  sectorId: SectorId
): void {
  const p = state.platoons[platoonId];
  if (p.isolatedCount > 0) return;
  p.isolatedCount = 4;
  p.isolatedSector = sectorId;
  p.isolationDuration = 0;
  p.rescueProgress = 0;
  state.sectors[sectorId].hadIsolation = true;

  if (platoonId === 2) {
    const wrong = state.schedule.act2FalseReportSector;
    pushPlatoonTransmission(
      state,
      2,
      `긴급!! ${SECTOR_META[sectorId].name} 선두 분대 4명이 인파에 끊겨 고립됐습니다!! [${SECTOR_META[wrong].shortName}] 쪽에서 인파가 덮칩니다, 4소대 보내주십시오!`,
      true, 'sos', sectorId
    );
  } else {
    pushPlatoonTransmission(
      state,
      platoonId,
      `긴급 상황! ${SECTOR_META[sectorId].name}에서 대원 4명이 군중 사이에 고립됐습니다! 통로 개방이나 4소대 구출 지원 바랍니다!`,
      true, undefined, sectorId
    );
  }
}

function stepMonitorsAndTv(state: SimState, dt: number): void {
  // Camera 3 intermittently glitches during peak surges!
  const s3 = state.sectors[3];
  const cam3PeakSurge = s3.density >= 68 || s3.crushPressure >= 55 || state.act === 3;
  const cycle = state.time % 5.6;
  const cam3GlitchNow = cam3PeakSurge && cycle > 3.9 && cycle < 5.3;

  for (const mon of state.monitors) {
    if (mon.staticRemaining > 0) {
      mon.staticRemaining = Math.max(0, mon.staticRemaining - dt);
    }
    mon.glitchActive = mon.sector === 3 && cam3GlitchNow;

    if (mon.staticRemaining <= 0 && !mon.glitchActive) {
      mon.dwellTime += dt;
      const s = state.sectors[mon.sector];
      if (mon.dwellTime >= 0.75 && (s.density >= 64 || s.crushPressure >= 48)) {
        const wasVerified =
          s.verifiedHighRiskAt !== null && state.time - s.verifiedHighRiskAt < 6;
        s.verifiedHighRiskAt = state.time;
        s.verifiedSource = 'CCTV';
        if (!wasVerified) {
          mon.lastStampText = `● 판독됨: ${SECTOR_META[s.id].hazardStructure} 과밀`;
          mon.lastStampAt = state.time;
        }
      }
    }
  }

  // MBS Live Broadcast TV auto-director cuts to top flashpoint sector
  if (state.time >= state.broadcastTv.nextCutAt) {
    state.broadcastTv.nextCutAt = state.time + 6.5;
    let bestSector: SectorId = 4;
    let bestScore = -1;
    for (const id of ALL_SECTORS) {
      const s = state.sectors[id];
      const wcBonus =
        state.waterCannon.active && state.waterCannon.targetSector === id ? 55 : 0;
      const isoBonus = thisSectorHasIsolated(state, id) ? 32 : 0;
      const score = s.crushPressure * 1.25 + s.density * 0.85 + wcBonus + isoBonus;
      if (score > bestScore) {
        bestScore = score;
        bestSector = id;
      }
    }
    state.broadcastTv.sector = bestSector;
    updateBroadcastChyron(state, bestSector);
  }
}

function updateBroadcastChyron(state: SimState, focusId: SectorId): void {
  const s = state.sectors[focusId];
  const meta = SECTOR_META[focusId];
  const posture = getEffectiveSectorPosture(state, focusId);

  if (state.waterCannon.active) {
    const wcMeta = SECTOR_META[state.waterCannon.targetSector];
    state.broadcastTv.flashpointLevel = 'BREAKING';
    state.broadcastTv.headline = `긴급특보 | ${wcMeta.shortName} 살수차 직사 임박`;
    state.broadcastTv.chyron = `속보 | 경찰 살수차 ${wcMeta.name} 조준 대기... 귀가 시민·집회 참가자 뒤엉켜 대형 안전사고 우려`;
    return;
  }

  if (s.crushPressure >= 65 || s.density >= 78) {
    state.broadcastTv.flashpointLevel = 'BREAKING';
    state.broadcastTv.headline = `현장연결 | ${meta.shortName} 인파 병목 심각`;
    state.broadcastTv.chyron = `속보 | ${meta.name} ${meta.hazardStructure} 앞 시민들 밀착 위험 수위... 통로 확보 시급`;
    return;
  }

  if (thisSectorHasIsolated(state, focusId)) {
    state.broadcastTv.flashpointLevel = 'WARNING';
    state.broadcastTv.headline = `생중계 | ${meta.shortName} 경력·인파 뒤엉켜 혼선`;
    state.broadcastTv.chyron = `현장 | ${meta.name} 일대 경찰 선두 대열 일부 고립 포착... 우천 속 시야 확보 난항`;
    return;
  }

  if (state.act === 3) {
    state.broadcastTv.flashpointLevel = 'WARNING';
    state.broadcastTv.headline = `특보 | 집회 종료 · 대규모 귀가 행렬 이동`;
    state.broadcastTv.chyron =
      posture === 'OPEN' || posture === 'ANGLE'
        ? `현장 | 경찰, ${meta.name} 유도 통로 확보... 노란 우비 귀가 시민들 지하철·이면도로로 분산 이동 중`
        : `속보 | 집회 종료 후 귀가 인파 수천 명 ${meta.name} 방향 몰려... 차벽·방패선에 막혀 역류 현상`;
    return;
  }

  state.broadcastTv.flashpointLevel = 'NORMAL';
  state.broadcastTv.headline = `MBS 뉴스특보 | 서울 도심 우천 집회 현장`;
  state.broadcastTv.chyron = `현장 | 폭우 속 ${meta.name} 일대 군중 유입 지속... 경찰 지휘차 04호 현장 통제 중`;
}

function triggerHqCall(state: SimState, call: Omit<HqCall, 'triggeredAt' | 'ringRemaining' | 'answered' | 'resolved'>): void {
  if (state.activeHqCall) return; // Don't overwrite active call
  state.activeHqCall = {
    ...call,
    triggeredAt: state.time,
    ringRemaining: 20,
    answered: false,
    resolved: false,
  };
}

function stepScenarioEvents(state: SimState, _dt: number): void {
  const sch = state.schedule;

  // t = 16s: 1소대장 false-calm radio call while Act 1 sector builds crush!
  if (state.time >= 16 && state.time < 34 && !state.firedEvents['act1_p1_false_calm']) {
    state.firedEvents['act1_p1_false_calm'] = true;
    const p1Sec = state.platoons[1].sector;
    const front = state.sectors[p1Sec];
    if (front.crushPressure >= 20 || front.density >= 60) {
      pushPlatoonTransmission(
        state,
        1,
        `${SECTOR_META[p1Sec].name}, 조금 밀리긴 하는데, 별거 아닙니다. 충분히 버팁니다!`,
        true, 'deny', p1Sec
      );
    }
  }

  // t = 34s: HQ Call #1 — blind hardline containment order on Act 1 primary bottleneck
  if (state.time >= 34 && state.time < 62 && !state.firedEvents['hq_call_1'] && !state.activeHqCall) {
    state.firedEvents['hq_call_1'] = true;
    const target = sch.act1PrimarySector;
    triggerHqCall(state, {
      id: 'hq-act1-block',
      kind: 'BLOCKADE_SECTOR',
      targetSector: target,
      callerTitle: '본청 경비국장',
      demandText: `${SECTOR_META[target].name}. 그 자리에서 대열을 유지하라.`,
    });
  }

  // t = 62s: 3소대장 early warning about yellow-raincoat families & lateral build-up
  if (state.time >= 62 && state.time < 82 && !state.firedEvents['act1_p3_warning']) {
    state.firedEvents['act1_p3_warning'] = true;
    pushPlatoonTransmission(
      state,
      3,
      `3소대장 보고. 우비 입은 일반 귀가 시민들이 점점 섞이고 있습니다. 곧 [${SECTOR_META[sch.act2FlankSector].shortName}] 및 [${SECTOR_META[sch.act2SideSector].shortName}] 쪽으로 측면 압력이 쏠릴 겁니다.`,
      true, 'flow'
    );
  }

  // t = 82s: Act 2 Flank Surge & 2소대 isolation crisis (if 2소대 is holding without 4소대 relief)
  if (state.time >= 82 && state.time < 96 && !state.firedEvents['act2_flank_crisis']) {
    state.firedEvents['act2_flank_crisis'] = true;
    const p2 = state.platoons[2];
    const p4 = state.platoons[4];
    addCrowdToSector(state.sectors[p2.sector], 14, 0.4);
    p2.panic = clamp(p2.panic + 32, 0, 100);
    const p4Covering = p4.transitRemaining <= 0 && p4.sector === p2.sector;
    if (p2.posture !== 'OPEN' && !p4Covering) {
      triggerPlatoonIsolation(state, 2, p2.sector);
    } else {
      pushPlatoonTransmission(
        state,
        2,
        `헉, ${SECTOR_META[p2.sector].shortName} 측면으로 인파가 급격히 쏟아집니다!! 다들 무사합니다.`,
        true, p2.posture === 'OPEN' ? 'safe' : undefined, p2.sector
      );
    }
  }

  // t = 96s: HQ Call #2 — blind demand to seal West Side Street (or act2SideSector)
  if (state.time >= 96 && state.time < 130 && !state.firedEvents['hq_call_2'] && !state.activeHqCall) {
    state.firedEvents['hq_call_2'] = true;
    const target = sch.act2SideSector;
    triggerHqCall(state, {
      id: 'hq-act2-side',
      kind: 'SEAL_SIDE_STREET',
      targetSector: target,
      callerTitle: '기동본부 상황실장',
      demandText: `${SECTOR_META[target].name}에 인파가 몰린다. 즉시 통제하라.`,
    });
  }

  // t = 130s: HQ Call #3 — Media TV flashpoint call if MBS sees an open lane or high crowd
  if (state.time >= 130 && state.time < 155 && !state.firedEvents['hq_call_3'] && !state.activeHqCall) {
    state.firedEvents['hq_call_3'] = true;
    const tvSector = state.broadcastTv.sector;
    triggerHqCall(state, {
      id: 'hq-act2-media',
      kind: 'MEDIA_PUSH',
      targetSector: tvSector,
      callerTitle: '본청 경비국장',
      demandText: `지금 생방송 보고 있나? ${SECTOR_META[tvSector].name} 대열을 유지하고 보고하라.`,
    });
  }

  // t = 155s: Act 3 Broadcast Ends — Mass Homeward Cross-Flow!
  if (state.time >= 155 && state.time < 166 && !state.firedEvents['act3_exodus']) {
    state.firedEvents['act3_exodus'] = true;
    pushRadioLog(
      state,
      'SYS',
      'MBS 현장음',
      '[4구역 방송차] "오늘 집회를 모두 마칩니다! 참가자 여러분은 가까운 지하철역과 서측 도로로 안전하게 귀가해 주십시오!"',
      true
    );
    updateBroadcastChyron(state, 3);
    if (!state.platoons[3].radioBlackout) {
      pushPlatoonTransmission(
        state,
        3,
        `집회 종료 선언! 4구역 광장에서 노란 우비 귀가 인파 수천 명이 지하철 계단과 차벽 쪽으로 한꺼번에 쏟아져 나옵니다! 막으면 안 됩니다!`,
        true, 'leave'
      );
    }
  }

  // t = 166s: Act 3 Climax — HQ Water-Cannon Direct Strike Countdown!
  if (state.time >= 166 && !state.firedEvents['hq_water_cannon']) {
    state.firedEvents['hq_water_cannon'] = true;
    const wcTarget = sch.act3WaterCannonSector;
    // Clear any stale call so the climax water-cannon call always comes through cleanly
    state.activeHqCall = null;
    state.waterCannon = {
      active: true,
      targetSector: wcTarget,
      remaining: 50,
      total: 50,
      status: 'COUNTDOWN',
      delayedOnce: false,
    };
    triggerHqCall(state, {
      id: 'hq-act3-watercannon',
      kind: 'WATER_CANNON',
      targetSector: wcTarget,
      callerTitle: '본청 경비국장',
      demandText: `${SECTOR_META[wcTarget].name}에 살수를 승인한다. 현장 상황 보고하라.`,
    });
    updateBroadcastChyron(state, wcTarget);
  }
}

function stepHqAndWaterCannon(state: SimState, dt: number): void {
  // Answering the receiver gives a fresh decision window, never unlimited immunity.
  if (state.activeHqCall) {
    state.activeHqCall.ringRemaining -= dt;
    if (!state.activeHqCall.answered) state.hqDismissalRisk = clamp(state.hqDismissalRisk + 0.45 * dt, 0, 100);
    if (state.activeHqCall.ringRemaining <= 0) {
      const missed = state.activeHqCall;
      state.activeHqCall = null;
      state.hqDismissalRisk = clamp(state.hqDismissalRisk + 22, 0, 100);
      pushRadioLog(
        state,
        'HQ',
        missed.callerTitle,
        missed.answered ? '회신 시간 초과 · 문책 위험 +22' : '직통 전화 미수신 · 문책 위험 +22',
        true
      );
      checkDismissal(state);
    }
  }

  // Active HQ Mandates check (if player promised OBEY, opening that sector while watched ticks up suspicion)
  state.hqMandates = state.hqMandates.filter((m) => m.expiresAt > state.time);
  for (const m of state.hqMandates) {
    if (state.time < m.graceUntil) continue;
    const posture = getEffectiveSectorPosture(state, m.sector);
    if (posture === 'OPEN') {
      state.hqDismissalRisk = clamp(state.hqDismissalRisk + 1.15 * dt, 0, 100);
    }
  }
  checkDismissal(state);

  // Water-Cannon Countdown
  if (state.waterCannon.active && state.outcome === 'ONGOING') {
    state.waterCannon.remaining = Math.max(0, state.waterCannon.remaining - dt);
    if (state.waterCannon.remaining <= 0) {
      state.waterCannon.active = false;
      state.waterCannon.status = 'FIRED';
      const targetS = state.sectors[state.waterCannon.targetSector];
      const meta = SECTOR_META[targetS.id];

      if (targetS.density >= 42) {
        // Catastrophic direct hit into dense returning crowd
        targetS.injuries += 12;
        targetS.criticalCasualties += 6;
        targetS.crushPressure = 100;
        targetS.hadInjury = true;
        pushRadioLog(
          state,
          'SYS',
          '비상 경보',
          `[참사 발생] ${meta.name} 밀집 귀가 인파 한복판에 살수차 직사 발사! 도미노 전도 및 대규모 중상·압사 발생!`,
          true
        );
      } else {
        // Player managed to evacuate the sector below 42 density before impact!
        targetS.injuries += 1;
        targetS.hadInjury = true;
        pushRadioLog(
          state,
          'SYS',
          '현장 보고',
          `${meta.name} 살수차 발사됐으나 사전에 인파를 대피시켜 대형 인명 참사는 피했습니다!`,
          true
        );
      }
    }
  }
}

export function getTotalCasualties(state: SimState): {
  injuries: number;
  critical: number;
  isolatedRemaining: number;
  evacuated: number;
} {
  let injuries = 0;
  let critical = 0;
  let evacuated = 0;
  for (const id of ALL_SECTORS) {
    injuries += state.sectors[id].injuries;
    critical += state.sectors[id].criticalCasualties;
    evacuated += Math.round(state.sectors[id].evacuatedCount);
  }
  let isolatedRemaining = 0;
  for (const id of ALL_PLATOONS) {
    isolatedRemaining += state.platoons[id].isolatedCount;
  }
  return { injuries, critical, isolatedRemaining, evacuated };
}

function evaluateOutcome(state: SimState): void {
  if (state.outcome !== 'ONGOING') return;

  const totals = getTotalCasualties(state);
  if (totals.critical >= CRITICAL_CASUALTY_LIMIT) {
    state.outcome = 'CRUSH_FAILURE';
    state.outcomeReason =
      state.waterCannon.status === 'FIRED'
        ? `${SECTOR_META[state.waterCannon.targetSector].name} 밀집 귀가 인파에 살수차가 직사되어 대규모 압사·중상 참사가 발생했습니다.`
        : `병목 구역의 압력을 제때 배출하지 못해 다수의 압사·중상자(${totals.critical}명)가 발생했습니다.`;
    return;
  }

  if (state.hqDismissalRisk >= 100) {
    checkDismissal(state);
    return;
  }

  if (state.time >= state.duration) {
    if (state.waterCannon.active) {
      state.outcome = 'WIN_COSTLY';
      state.outcomeReason = '살수 지시가 취소되지 않은 채 다음 지휘관에게 현장을 넘겼습니다.';
      return;
    }
    if (totals.critical === 0 && totals.isolatedRemaining === 0 && totals.injuries <= 3) {
      state.outcome = 'WIN_CLEAN';
      state.outcomeReason =
        '교대 시각까지 중상자는 없었습니다. 고립된 대원도 모두 복귀했습니다.';
    } else {
      state.outcome = 'WIN_COSTLY';
      state.outcomeReason = `21:00 교대 시각까지 지휘권을 유지했으나 현장에서 중상 ${totals.critical}명·부상 ${totals.injuries}명${totals.isolatedRemaining > 0 ? `·미구출 고립 대원 ${totals.isolatedRemaining}명` : ''}의 피해가 남았습니다.`;
    }
  }
}

// End-of-Shift Fog-Lift: Actual Positions vs Player's Manual Magnet Positions!
export function evaluateSituationalAwareness(state: SimState): SituationalAwarenessReport {
  const comparisons: AwarenessComparisonItem[] = [];
  let platoonScore = 0;

  for (const id of ALL_PLATOONS) {
    const p = state.platoons[id];
    const placed = state.magnets.platoons[id].sector;
    const actualPrimary = p.sector;
    const actualValid: SectorId[] =
      p.transitRemaining > 0 && p.targetSector !== null
        ? [p.sector, p.targetSector]
        : [p.sector];

    let score = 0;
    let match: AwarenessComparisonItem['match'] = 'MISS';
    if (placed !== null && actualValid.includes(placed)) {
      score = 15;
      match = 'EXACT';
    } else if (
      placed !== null &&
      SECTOR_META[actualPrimary].neighbors.includes(placed)
    ) {
      score = 5;
      match = 'NEAR';
    }

    platoonScore += score;
    comparisons.push({
      category: 'PLATOON',
      id: `platoon-${id}`,
      label: `${p.name} 위치`,
      placedText: placed ? SECTOR_META[placed].shortName : '미배치(트레이)',
      actualText:
        p.transitRemaining > 0 && p.targetSector
          ? `${SECTOR_META[p.sector].shortName}→${SECTOR_META[p.targetSector].shortName}`
          : SECTOR_META[p.sector].shortName,
      placedSector: placed,
      actualSectors: actualValid,
      score,
      maxScore: 15,
      match,
    });
  }

  // Barricade Token (15 pts)
  const actualBarricade: SectorId | 'RETRACTED' =
    state.barricade.sector === null ? 'RETRACTED' : state.barricade.sector;
  const placedBarricade = state.magnets.barricade.state;
  let barricadeScore = 0;
  let barricadeMatch: AwarenessComparisonItem['match'] = 'MISS';
  if (placedBarricade !== null && placedBarricade === actualBarricade) {
    barricadeScore = 15;
    barricadeMatch = 'EXACT';
  } else if (
    typeof placedBarricade === 'number' &&
    typeof actualBarricade === 'number' &&
    SECTOR_META[actualBarricade].neighbors.includes(placedBarricade)
  ) {
    barricadeScore = 5;
    barricadeMatch = 'NEAR';
  }
  comparisons.push({
    category: 'BARRICADE',
    id: 'barricade',
    label: '차벽 버스',
    placedText:
      placedBarricade === null
        ? '미배치(트레이)'
        : placedBarricade === 'RETRACTED'
          ? '철수/개방'
          : SECTOR_META[placedBarricade].shortName,
    actualText:
      actualBarricade === 'RETRACTED'
        ? '철수/개방'
        : SECTOR_META[actualBarricade].shortName,
    placedSector: placedBarricade,
    actualSectors: [actualBarricade],
    score: barricadeScore,
    maxScore: 15,
    match: barricadeMatch,
  });

  // Amber Hazard Pins (25 pts split: 과밀 9, 고립 8, 부상 8)
  const hazardDefs: Array<{
    kind: HazardKind;
    label: '과밀' | '고립' | '부상';
    maxScore: number;
    actualFn: (s: SectorState) => boolean;
  }> = [
    {
      kind: 'CRUSH',
      label: '과밀',
      maxScore: 9,
      actualFn: (s) => s.density >= 65 || s.crushPressure >= 50 || s.peakOvercrowded,
    },
    {
      kind: 'ISOLATED',
      label: '고립',
      maxScore: 8,
      actualFn: (s) => thisSectorHasIsolated(state, s.id) || s.hadIsolation,
    },
    {
      kind: 'INJURY',
      label: '부상',
      maxScore: 8,
      actualFn: (s) => s.injuries > 0 || s.criticalCasualties > 0 || s.hadInjury,
    },
  ];

  let hazardScore = 0;
  for (const def of hazardDefs) {
    const actualSectors = ALL_SECTORS.filter((id) => def.actualFn(state.sectors[id]));
    const placedSectors = state.magnets.hazards
      .filter((h) => h.kind === def.kind && h.sector !== null)
      .map((h) => h.sector!);

    let score = 0;
    let match: AwarenessComparisonItem['match'] = 'MISS';

    if (actualSectors.length === 0) {
      if (placedSectors.length === 0) {
        score = def.maxScore;
        match = 'EXACT';
      } else {
        score = Math.max(2, def.maxScore - placedSectors.length * 3);
        match = 'NEAR';
      }
    } else {
      const hits = placedSectors.filter((s) => actualSectors.includes(s));
      const falsePositives = placedSectors.filter((s) => !actualSectors.includes(s));
      if (hits.length > 0) {
        score = Math.max(3, def.maxScore - falsePositives.length * 2);
        match = falsePositives.length === 0 ? 'EXACT' : 'NEAR';
      } else if (
        placedSectors.some((ps) =>
          actualSectors.some((as) => SECTOR_META[as].neighbors.includes(ps))
        )
      ) {
        score = Math.round(def.maxScore * 0.4);
        match = 'NEAR';
      }
    }

    hazardScore += score;
    comparisons.push({
      category: 'HAZARD',
      id: `hazard-${def.kind}`,
      label: `위험 핀 [${def.label}]`,
      placedText:
        placedSectors.length > 0
          ? Array.from(new Set(placedSectors))
              .map((s) => SECTOR_META[s].shortName)
              .join(', ')
          : '표시 없음',
      actualText:
        actualSectors.length > 0
          ? actualSectors.map((s) => SECTOR_META[s].shortName).join(', ')
          : '발생 없음',
      placedSector: placedSectors[0] ?? null,
      actualSectors,
      score,
      maxScore: def.maxScore,
      match,
    });
  }

  const totalScore = clamp(platoonScore + barricadeScore + hazardScore, 0, 100);
  const grade: SituationalAwarenessReport['grade'] =
    totalScore >= 90
      ? 'S'
      : totalScore >= 75
        ? 'A'
        : totalScore >= 58
          ? 'B'
          : totalScore >= 40
            ? 'C'
            : 'D';

  return {
    totalScore,
    platoonScore,
    barricadeScore,
    hazardScore,
    grade,
    comparisons,
  };
}
