import type { FieldCue } from '../field-lines';

export type GameMode = 'story' | 'endless';

export type GamePhase = 'title' | 'playing' | 'epilogue';

export type ThreatDirection = 'left' | 'center' | 'right' | 'high';

export type ThreatKind = 'surge' | 'bottle' | 'flash';

export interface IncomingThreat {
  id: number;
  kind: ThreatKind;
  direction: ThreatDirection;
  /** Horizontal lane offset (-1 left .. +1 right) for perspective rendering */
  laneX: number;
  /** Depth from 1.0 (distant crowd) down to 0.0 (shield plane) */
  z: number;
  /** Approach speed in z-units per second */
  speed: number;
  /** Base posture impact power */
  power: number;
  /** Visual seed for silhouette variation */
  variant: number;
}

export type TaejunState = 'steady' | 'winding_up' | 'lunged' | 'separated';
export type MinsuState = 'steady' | 'buckling' | 'separated';

export interface TaejunStatus {
  state: TaejunState;
  rage: number; // 0..100
  timer: number; // countdown for winding_up or recovery for lunged
  maxTimer: number;
  restrainProgress: number; // 0..1 when player holds/taps A
  strikes: number;
  savedCount: number;
}

export interface MinsuStatus {
  state: MinsuState;
  panic: number; // 0..100
  timer: number; // countdown for buckling
  maxTimer: number;
  braceProgress: number; // 0..1 when player holds/taps D
  savedCount: number;
}

export type FallenKind = 'yellow_raincoat' | 'citizen' | 'officer';

export interface FallenPerson {
  id: number;
  kind: FallenKind;
  label: string;
  crushTimer: number;
  maxCrushTimer: number;
  rescueProgress: number; // 0..1 over 1.0s hold of E
}

export type WhistlePhase = 'idle' | 'prep' | 'window';

export interface WhistleStatus {
  phase: WhistlePhase;
  timer: number;
  maxTimer: number;
  stepsCompleted: number;
  stepsTarget: number;
  missedCount: number;
}

export interface ShieldScratch {
  x: number; // -1..1 on shield surface
  y: number; // -1..1 on shield surface
  angle: number;
  length: number;
  severity: number; // 0.3..1.0
}

export interface AfterimageSpot {
  x: number; // -1..1 normalized view space
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export type SpeakerRole = '소대장' | '박태준' | '김민수' | '구호조' | '한지훈';

export interface RadioCallout {
  voice?: FieldCue;
  speaker: SpeakerRole;
  text: string;
  ttl: number;
  urgent: boolean;
}

export type ImpactResultKind =
  | 'just_brace'
  | 'deflected'
  | 'braced'
  | 'flat_hit'
  | 'exposed_hit'
  | 'vulnerable_hit'
  | 'blocked_high'
  | 'bottle_hit'
  | 'shaded_flash'
  | 'blinded_flash';

export type SimEvent =
  | { type: 'impact'; result: ImpactResultKind; direction: ThreatDirection; postureDelta: number; x: number; y: number }
  | { type: 'wipe_start' }
  | { type: 'wipe_complete' }
  | { type: 'taejun_windup' }
  | { type: 'taejun_saved' }
  | { type: 'taejun_strike'; separated: boolean }
  | { type: 'minsu_buckle' }
  | { type: 'minsu_saved' }
  | { type: 'minsu_separated' }
  | { type: 'fallen_spawn'; kind: FallenKind }
  | { type: 'fallen_rescued'; kind: FallenKind }
  | { type: 'fallen_crushed'; kind: FallenKind }
  | { type: 'whistle_prep' }
  | { type: 'whistle_blast' }
  | { type: 'backpedal_success'; perfect: boolean; steps: number }
  | { type: 'backpedal_missed' }
  | { type: 'backpedal_mistimed' }
  | { type: 'beat_change'; beat: 1 | 2 | 3 | 4; title: string; clock: string }
  | { type: 'ending'; outcome: EndingOutcome };

export type EndingOutcome = 'survived_bus' | 'line_collapsed';

export type NewspaperKind = 'heroic_rescue' | 'quiet_line' | 'brutality_scandal' | 'crush_tragedy' | 'line_broken';

export interface EndingSummary {
  outcome: EndingOutcome;
  newspaperKind: NewspaperKind;
  headline: string;
  subhead: string;
  taejunNote: string;
  minsuNote: string;
  bootsNote: string;
  survivedSeconds: number;
  deflectedCount: number;
  justBraceCount: number;
  rescuedCount: number;
  failedRescueCount: number;
  yellowRaincoatRescued: boolean;
  taejunStrikes: number;
  taejunSaved: number;
  minsuSeparated: boolean;
  minsuSaved: number;
  retreatSteps: number;
}

export interface SimInput {
  /** Desired shield horizontal tilt: -1 (left) .. 0 (center) .. +1 (right) */
  aimX: number;
  /** Desired shield vertical lift: -1 (low) .. 0 (neutral) .. +1 (high overhead) */
  aimY: number;
  /** Right-Click or Space hold */
  brace: boolean;
  /** F key press trigger (or held) */
  wipe: boolean;
  /** A key hold/press: restrain Park Tae-jun on left */
  gripLeft: boolean;
  /** D key hold/press: support Kim Min-su on right */
  gripRight: boolean;
  /** E key hold: reach under shield to rescue fallen person */
  rescue: boolean;
  /** S key press: step backward on squad leader's whistle */
  backpedal: boolean;
}

export interface SimStats {
  deflectedCount: number;
  justBraceCount: number;
  flatHitCount: number;
  wipesCount: number;
  rescuedCount: number;
  rescuedCitizens: number;
  rescuedOfficers: number;
  yellowRaincoatRescued: boolean;
  failedRescueCount: number;
  flashesShaded: number;
  flashesBlinded: number;
  bottlesBlocked: number;
}

export interface SimState {
  mode: GameMode;
  phase: GamePhase;
  seed: number;
  rngState: number;
  directorEnabled: boolean;
  time: number;
  storyDuration: number;
  beat: 1 | 2 | 3 | 4;
  beatTitle: string;
  clockText: string;

  /** Player balance / posture: 0..100 */
  posture: number;
  /** Breathing intensity: 0..100 */
  respiration: number;
  /** Breathing oscillation phase in radians */
  breathPhase: number;
  /** Condensation fog across visor: 0..100 */
  fog: number;

  /** Current interpolated shield tilt (-1..1) */
  shieldX: number;
  shieldY: number;

  /** Brace state */
  isBracing: boolean;
  braceJustTimer: number;
  braceCooldown: number;

  /** F Visor wipe state (0.75s duration when > 0) */
  wipeTimer: number;
  wipeDuration: number;
  wipeClearGrace: number;

  /** E Reach under shield state */
  isReaching: boolean;

  /** Active shoulder grip animations (0..1) */
  gripLeftAnim: number;
  gripRightAnim: number;

  /** Flashbang glare & retinal afterimages */
  flashGlare: number;
  afterimages: AfterimageSpot[];

  /** Camera / shield impact feedback */
  impactShake: number;
  impactPushX: number;
  impactPushY: number;
  stepBackAnim: number;
  helmetOffProgress: number;

  /** Persistent shield wear */
  scratches: ShieldScratch[];

  /** Active entities */
  threats: IncomingThreat[];
  nextThreatId: number;
  taejun: TaejunStatus;
  minsu: MinsuStatus;
  fallen: FallenPerson | null;
  whistle: WhistleStatus;

  /** Director scheduling */
  directorNextWaveAt: number;
  directorNextOverheadAt: number;
  directorNextComradeAt: number;
  directorNextFallenAt: number;
  directorNextWhistleAt: number;
  scriptedFlags: Record<string, boolean>;

  /** Edge-detection memory for previous frame inputs */
  prevInput: {
    brace: boolean;
    wipe: boolean;
    gripLeft: boolean;
    gripRight: boolean;
    rescue: boolean;
    backpedal: boolean;
  };

  /** UI callouts & banners */
  callout: RadioCallout | null;
  feedbackBanner: { text: string; tone: 'good' | 'warn' | 'bad'; ttl: number } | null;

  stats: SimStats;
  ending: EndingSummary | null;
}
