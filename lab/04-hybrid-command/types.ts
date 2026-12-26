import type { FieldCue } from '../field-lines';

export type SectorId = 'west' | 'center' | 'east';

export type Doctrine = 'hold' | 'deflect' | 'open';

export type BusPosition = 'west_center' | 'center_east' | 'rear_open';

export type FlashpointType = 'shutter_crush' | 'officer_isolated' | 'senior_rage' | 'return_bottleneck';

export interface Flashpoint {
  id: string;
  sectorId: SectorId;
  type: FlashpointType;
  title: string;
  detail: string;
  timeRemaining: number;
  maxTime: number;
  targetCount: number;
  rescuedCount: number;
  resolved: boolean;
  failed: boolean;
}

export interface SectorState {
  id: SectorId;
  index: number;
  name: string;
  platoonName: string;
  landmark: string;
  doctrine: Doctrine;
  crowdDensity: number; // 0..100
  pressureRate: number; // % per second from inflow and neighboring sectors
  crushPressure: number; // 0..100
  returnFlow: number; // 0..100 (North -> South returning citizens)
  controlLine: number; // 0..100
  platoonFatigue: number; // 0..100
  platoonStability: number; // 0..100
  southInflowRate: number; // base incoming pressure/sec
  northReturnRate: number; // returning citizens rate/sec
  deflectedOutLastTick: number; // visual indicator for sluice/deflect arrow
  deflectedInLastTick: number;
  safeReturneesExited: number;
  flashpoint: Flashpoint | null;
}

export type SquadMemberStatus = 'active' | 'exhausted' | 'injured';

export interface SquadMember {
  id: number;
  name: string;
  rank: '이경' | '일경' | '상경' | '수경';
  role: string;
  row: 0 | 1; // 0 = front shield rank (6), 1 = rear support/snatch rank (6)
  col: number; // 0..5
  stamina: number; // 0..100
  status: SquadMemberStatus;
}

export type MicroEntityKind = 'trapped_civilian' | 'isolated_officer' | 'raging_senior';

export interface MicroSpecialEntity {
  id: string;
  kind: MicroEntityKind;
  flashpointId: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  danger: number; // 0..100 (camera flash / crush meter)
  escorted: boolean;
  extracted: boolean;
}

export interface CrowdAgent {
  id: number;
  kind: 'protester' | 'returnee';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  pressure: number; // 0..1 local compression
  deflectedTimer: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
  ttl: number;
}

export interface MicroWorld {
  sectorId: SectorId;
  width: number; // 900 virtual coords
  height: number; // 560 virtual coords
  rearZoneY: number; // y >= 462 is extraction / command bus staging zone
  lineY: number; // y position of the sector's line platoon
  squadX: number;
  squadY: number;
  squadVx: number;
  squadVy: number;
  facingAngle: number; // radians, -PI/2 is facing North (up)
  bracing: boolean;
  justDeflectWindow: number; // > 0 right after pressing brace
  justDeflectFlash: number;
  gateOpenTimer: number; // > 0 while snatching
  rallyCooldown: number;
  surgeTimer: number; // periodic crowd surge wave in micro street
  surgeActive: number;
  escortingIds: string[];
  specials: MicroSpecialEntity[];
  agents: CrowdAgent[];
  callouts: FloatingCallout[];
  deflectedAccum: number; // accumulated deflected momentum for UI feedback
}

export interface RadioMessage {
  id: number;
  timeStr: string;
  hint?: string;
  voice?: FieldCue;
  elapsed: number;
  speaker: string;
  channel: 'platoon' | 'hq' | 'squad' | 'alert';
  sectorId?: SectorId;
  text: string;
  urgent: boolean;
}

export interface MicroInput {
  moveX: number; // -1..1
  moveY: number; // -1..1
  aimX: number; // virtual canvas coord 0..900
  aimY: number; // virtual canvas coord 0..560
  hasMouseAim: boolean;
  braceHeld: boolean;
  braceJustPressed: boolean;
  snatchJustPressed: boolean;
  restrainJustPressed: boolean;
}

export type ShiftOutcome =
  'ongoing' | 'victory' | 'defeat_water_cannon' | 'defeat_crush' | 'defeat_squad_wiped';

export interface NewspaperDebrief {
  edition: string;
  grade: 'S' | 'A' | 'B' | 'F';
  gradeLabel: string;
  headline: string;
  subhead: string;
  bodyParagraphs: string[];
  macroSummary: string[];
  microSummary: string[];
}

export interface GameStats {
  citizensRescuedMicro: number;
  officersRescuedMicro: number;
  seniorsRestrained: number;
  platoonsRallied: number;
  justDeflects: number;
  particlesDeflected: number;
  flashpointsResolved: number;
  flashpointsFailed: number;
  hqDeferralsUsed: number;
  busMoves: number;
  radioCommandsInMicro: number;
  deploymentsCount: number;
  totalSafeReturnees: number;
}

export interface GameState {
  seed: number;
  rngState: number;
  elapsed: number; // 0..300 seconds (20:30 -> 21:00)
  duration: number; // 300
  act: 1 | 2 | 3;
  mode: 'macro' | 'micro';
  activeMicroSector: SectorId | null;
  lastMicroSector: SectorId;
  transitionProgress: number; // 0 = full macro, 1 = full micro
  paused: boolean;
  timeScale: 1 | 2;

  sectors: Record<SectorId, SectorState>;
  sectorOrder: SectorId[];

  bus: {
    position: BusPosition;
    targetPosition: BusPosition | null;
    transitTimer: number;
    transitDuration: number; // 6.0s
  };

  hq: {
    escalation: number; // 0..100 (100 = Water Cannon Fired!)
    deferTimer: number; // > 0 freezes HQ escalation buildup
    warning75Sent: boolean;
    warning90Sent: boolean;
    waterCannonFired: boolean;
  };

  fieldCalmEvidence: number; // Earned via clean micro resolutions; spent to defer HQ water cannon
  citizenInjuries: number;
  officerInjuries: number;

  squad: {
    roster: SquadMember[];
    deployCooldown: number;
    totalDeployTime: number;
  };

  micro: MicroWorld | null;

  radioLog: RadioMessage[];
  nextRadioId: number;
  nextFlashpointSeq: number;
  scriptedTriggers: Record<string, boolean>;

  outcome: ShiftOutcome;
  debrief: NewspaperDebrief | null;
  stats: GameStats;
}

export const SECTOR_ORDER: SectorId[] = ['west', 'center', 'east'];

export const DOCTRINE_LABELS: Record<Doctrine, string> = {
  hold: '전열 고수',
  deflect: '사선 유도',
  open: '통로 개방',
};

export const DOCTRINE_DESC: Record<Doctrine, string> = {
  hold: '통제선 회복 · 압착 상승',
  deflect: '인접 구역으로 인파 분산 · 차벽이 있으면 효과 감소',
  open: '압착 급감 · 통제선 후퇴 · 55% 미만이면 본부 압박 증가',
};

export const BUS_LABELS: Record<BusPosition, string> = {
  west_center: '서측 우회',
  center_east: '동측 우회',
  rear_open: '후방 개방',
};
