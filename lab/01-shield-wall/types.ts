import type { FieldCue } from '../field-lines';

export type Rank = '이경' | '일경' | '상경' | '수경';

export type Role = '방패수' | '고참방패' | '말년' | '구호조' | '채증조';

export type OfficerStatus = 'ok' | 'panic' | 'berserk' | 'injured' | 'disciplined';

export interface Officer {
  id: string;
  name: string;
  rank: Rank;
  role: Role;
  bio: string;
  stamina: number; // 0..100
  fear: number; // 0..100
  rage: number; // 0..100
  shieldHp: number; // 0..100
  status: OfficerStatus;
  /** 1.6s red telegraph surging forward when rage hits 100 */
  berserkWarning: boolean;
  berserkWarningTimer: number;
  /** Active lunge duration after berserk erupts */
  berserkActionTimer: number;
  /** Panic duration or recovery tracker */
  panicTimer: number;
  /** Visual hit flash 0..1 */
  hitFlash: number;
  /** Visual lunge / shiver forward offset in px */
  lungeOffset: number;
}

export interface SlotCoord {
  row: 0 | 1; // 0 = 전열 (Front Row 1..6), 1 = 후열 (Rear Row 1..6)
  col: number; // 0..5
}

export type MaintenanceActionType =
  | 'calm_rookie' // 신병 진정 (공포 -45)
  | 'warn_senior' // 고참 경고 (분노 -45)
  | 'spare_shield' // 예비 방패 지급 (방패 내구 회복)
  | 'water_ration'; // 생수 배급 (전원 스태미나 회복)

export type DisciplinaryChoice = 'report' | 'cover';

export interface PendingDisciplinary {
  officerId: string;
  officerName: string;
  otherIds: string[];
  missionIndex: number;
}

export interface CrowdAgent {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  /** Local compression heat 0..1 */
  heat: number;
  /** Tangential slide visual timer */
  slidingTimer: number;
  breachTimer: number;
  slideDirX: number;
  slideDirY: number;
  /** Visual raincoat/jacket tint variant */
  variant: number;
}

export type RescueKind = 'civilian' | 'officer';

export type RescueState = 'waiting' | 'trapped' | 'pulling' | 'stabilizing' | 'rescued';

export interface RescueTarget {
  id: string;
  label: string;
  kind: RescueKind;
  x: number;
  y: number;
  state: RescueState;
  emergesAt: number;
  pullProgress: number; // 0..1
  stabilizeTimer: number; // seconds left behind 2nd row
  stabilizeTotal: number;
  callPhase: number;
  localCrush: number; // 0..1
}

export interface ThrownProjectile {
  id: number;
  kind: 'bottle' | 'placard';
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  progress: number; // 0..1
  duration: number;
}

export interface PressPhotographer {
  id: string;
  x: number;
  y: number;
  aimAngle: number;
  flashTimer: number;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface SoundEvent {
  type:
    | 'shield_hit'
    | 'just_deflect'
    | 'shield_crack'
    | 'whistle'
    | 'surge_warn'
    | 'camera_flash'
    | 'gate_open'
    | 'rescue_snatch'
    | 'rescue_done'
    | 'berserk_warn'
    | 'berserk_lunge'
    | 'swap';
  intensity?: number;
  voice?: FieldCue;
}

export interface CommandQueueItem {
  executeAt: number;
  kind: 'brace_on' | 'brace_off' | 'gate' | 'swap_col' | 'auto_swap' | 'restrain';
  col?: number;
}

export interface FieldInput {
  moveX: number; // -1..1
  moveY: number; // -1..1
  aimX: number;
  aimY: number;
  braceHeld: boolean;
  sprintBack?: boolean;
}

export interface MissionDef {
  index: 0 | 1 | 2;
  code: string;
  title: string;
  subtitle: string;
  timeLabel: string;
  locationLabel: string;
  briefing: string;
  objectiveSummary: string;
  crowdCount: number;
  targetCount: number;
  requiresBusExtraction: boolean;
  holdDurationSec: number; // >0 for Mission 3 (90s)
  surgeIntervalSec: number;
  projectileIntervalSec: number;
  rainIntensity: number; // 0..1
}

export type FieldOutcome =
  'ongoing' | 'victory' | 'defeat_crush' | 'defeat_cohesion' | 'defeat_berserk' | 'defeat_line';

export interface FieldState {
  missionIndex: 0 | 1 | 2;
  width: number;
  height: number;
  elapsed: number;

  // Squad formation kinematics
  fx: number;
  fy: number;
  vx: number;
  vy: number;
  facing: number; // radians
  cohesion: number; // 0..100
  crushPressure: number; // 0..100

  // Tactical states
  isBracing: boolean;
  braceHeldDuration: number;
  justDeflectFlash: number;
  justDeflectCount: number;

  gateOpenTimer: number; // >0 means center col 2 & 3 are parted (1.1s)
  gateCooldown: number;
  gateBreaches: number;

  restrainCooldown: number;
  restrainRingTimer: number;
  restrainSaves: number;

  swapCooldown: number;
  lastSwappedCol: number;
  swapAnimTimer: number;

  // Deflection telemetry
  currentWallAngleDeg: number; // 0..180 angle off head-on flow
  isDiagonalDeflecting: boolean;
  deflectedAgentTicks: number;
  pressureDrainedTotal: number;

  // Surge waves
  nextSurgeIn: number;
  surgeTelegraphTimer: number; // >0 means wave is incoming
  surgeTelegraphTotal: number;
  surgeActiveWaveY: number;
  surgeCount: number;

  // Projectiles & press
  nextProjectileIn: number;
  projectiles: ThrownProjectile[];
  photographers: PressPhotographer[];
  pressFlashTimer: number;
  pressFlashes: number;

  // Crowd & Frenzy
  crowd: CrowdAgent[];
  crowdFlowAngle: number; // main flow direction in radians (default PI/2 = South)
  crowdFrenzyTimer: number;
  gapPenetrations: number;

  // Rescue targets
  targets: RescueTarget[];
  rescuedCount: number;
  totalTargets: number;
  busZoneY: number;
  extractedAtBus: boolean;
  outOfBoundsTimer: number;

  // Field incidents
  disciplinaryStrikes: number;
  commandQueue: CommandQueueItem[];

  // Feedback
  callouts: FloatingCallout[];
  radioLog: string[];
  screenShake: number;
  outcome: FieldOutcome;
  outcomeReason: string;
}

export type GamePhase = 'bus' | 'field' | 'mission_result' | 'campaign_victory' | 'campaign_defeat';

export interface GameState {
  seed: number;
  phase: GamePhase;
  currentMissionIndex: 0 | 1 | 2;
  completedMissions: boolean[];

  /** 12 officers stored in 2 rows × 6 cols: formation[row][col] */
  formation: [Officer[], Officer[]];

  // Bus maintenance phase
  maintenanceAp: number; // starts at 3 before each deployment
  maxMaintenanceAp: number;
  busLogs: string[];

  // Disciplinary & HQ trust state
  disciplinaryWarnings: number; // 감찰 경고 누적 (2회 누적 시 해임 패배)
  maxDisciplinaryWarnings: number;
  pendingDisciplinary: PendingDisciplinary | null;
  commandDelaySec: number; // >0 next mission if reported senior to IA (감찰 보고)
  hqTrust: number; // 0..100
  squadTrust: number; // 0..100

  // Campaign cumulative stats
  totalRescued: number;
  totalJustDeflects: number;
  totalRestrains: number;
  totalPressFlashes: number;

  // Active field simulation (non-null during field / mission_result)
  field: FieldState | null;

  // Queued sound events consumed by audio layer
  soundEvents: SoundEvent[];
  nextEntityId: number;
  campaignEndReason: string;
}
