import { describe, expect, test } from 'bun:test';
import {
  createDefaultInput,
  createSim,
  RESCUE_HOLD_SEC,
  spawnFallenPerson,
  spawnThreat,
  stepSim,
  STORY_DURATION_SEC,
  triggerMinsuBuckle,
  triggerTaejunWindup,
  triggerWhistleSequence,
  WHISTLE_PREP_SEC,
  WIPE_DURATION_SEC,
} from './sim';
import type { SimInput, SimState } from './types';

function advance(state: SimState, totalSec: number, input: Partial<SimInput> = {}, step = 0.05) {
  const full: SimInput = { ...createDefaultInput(), ...input };
  const events = [];
  let remaining = totalSec;
  while (remaining > 1e-6) {
    const dt = Math.min(step, remaining);
    events.push(...stepSim(state, dt, full));
    remaining -= dt;
  }
  return events;
}

describe('03-visor-line simulation mechanics', () => {
  test('angled shield deflection takes far less posture loss than flat hit', () => {
    const flatSim = createSim({ autoStart: true, directorEnabled: false });
    const angledSim = createSim({ autoStart: true, directorEnabled: false });

    // Pre-position angledSim shield to left oblique angle (-0.75)
    advance(angledSim, 0.35, { aimX: -0.8, aimY: 0 });
    advance(flatSim, 0.35, { aimX: 0, aimY: 0 });

    spawnThreat(flatSim, { kind: 'surge', direction: 'left', power: 26, z: 0.2, speed: 1.0 });
    spawnThreat(angledSim, { kind: 'surge', direction: 'left', power: 26, z: 0.2, speed: 1.0 });

    const flatEvents = advance(flatSim, 0.25, { aimX: 0, aimY: 0 });
    const angledEvents = advance(angledSim, 0.25, { aimX: -0.8, aimY: 0 });

    expect(flatEvents.some((e) => e.type === 'impact' && e.result === 'flat_hit')).toBe(true);
    expect(angledEvents.some((e) => e.type === 'impact' && e.result === 'deflected')).toBe(true);
    expect(angledSim.posture).toBeGreaterThan(flatSim.posture + 15);
    expect(angledSim.stats.deflectedCount).toBe(1);
  });

  test('overhead shield lift blocks thrown bottles and shades press camera flashes', () => {
    const raisedSim = createSim({ autoStart: true, directorEnabled: false });
    const loweredSim = createSim({ autoStart: true, directorEnabled: false });

    advance(raisedSim, 0.35, { aimY: 0.8 });
    advance(loweredSim, 0.35, { aimY: -0.2 });

    spawnThreat(raisedSim, { kind: 'bottle', direction: 'high', power: 18, z: 0.2, speed: 1.0 });
    spawnThreat(loweredSim, { kind: 'bottle', direction: 'high', power: 18, z: 0.2, speed: 1.0 });

    advance(raisedSim, 0.25, { aimY: 0.8 });
    advance(loweredSim, 0.25, { aimY: -0.2 });

    expect(raisedSim.stats.bottlesBlocked).toBe(1);
    expect(raisedSim.posture).toBeGreaterThan(loweredSim.posture + 12);

    // Camera flash check
    spawnThreat(raisedSim, { kind: 'flash', direction: 'high', z: 0.2, speed: 1.0 });
    spawnThreat(loweredSim, { kind: 'flash', direction: 'high', z: 0.2, speed: 1.0 });

    advance(raisedSim, 0.25, { aimY: 0.8 });
    advance(loweredSim, 0.25, { aimY: -0.2 });

    expect(raisedSim.stats.flashesShaded).toBe(1);
    expect(raisedSim.afterimages.length).toBe(0);
    expect(loweredSim.stats.flashesBlinded).toBe(1);
    expect(loweredSim.afterimages.length).toBe(1);
  });

  test('holding brace spikes respiration & visor condensation fog, and Just-Brace restores balance', () => {
    const calmSim = createSim({ autoStart: true, directorEnabled: false });
    const braceSim = createSim({ autoStart: true, directorEnabled: false });

    advance(calmSim, 3.0, { brace: false });
    advance(braceSim, 3.0, { brace: true });

    expect(braceSim.respiration).toBeGreaterThan(calmSim.respiration + 50);
    expect(braceSim.fog).toBeGreaterThan(calmSim.fog + 18);

    // Just-Brace timing check
    const justSim = createSim({ autoStart: true, directorEnabled: false });
    justSim.posture = 65;
    spawnThreat(justSim, { kind: 'surge', direction: 'center', power: 28, z: 0.12, speed: 1.0 });

    const events = advance(justSim, 0.18, { brace: true });
    expect(events.some((e) => e.type === 'impact' && e.result === 'just_brace')).toBe(true);
    expect(justSim.posture).toBeGreaterThan(74);
    expect(justSim.stats.justBraceCount).toBe(1);
  });

  test('F wipe clears visor fog and drops respiration, but takes double posture knockback if hit mid-wipe', () => {
    const sim = createSim({ autoStart: true, directorEnabled: false });
    sim.fog = 88;
    sim.respiration = 78;

    // Trigger wipe on first frame, then let it finish 0.75s
    stepSim(sim, 0.05, { ...createDefaultInput(), wipe: true });
    expect(sim.wipeTimer).toBeGreaterThan(0.65);

    const events = advance(sim, WIPE_DURATION_SEC + 0.05, { wipe: false });
    expect(events.some((e) => e.type === 'wipe_complete')).toBe(true);
    expect(sim.fog).toBe(0);
    expect(sim.respiration).toBeLessThan(50);

    // Compare flat hit vs mid-wipe double knockback hit
    const normalHitSim = createSim({ autoStart: true, directorEnabled: false });
    const wipeHitSim = createSim({ autoStart: true, directorEnabled: false });
    normalHitSim.posture = 90;
    wipeHitSim.posture = 90;

    spawnThreat(normalHitSim, { kind: 'surge', direction: 'center', power: 20, z: 0.05, speed: 1.0 });
    spawnThreat(wipeHitSim, { kind: 'surge', direction: 'center', power: 20, z: 0.05, speed: 1.0 });

    stepSim(normalHitSim, 0.06, createDefaultInput());
    const wipeHitEvents = stepSim(wipeHitSim, 0.06, { ...createDefaultInput(), wipe: true });

    const normalImpact = 90 - normalHitSim.posture;
    const wipeImpact = 90 - wipeHitSim.posture;
    expect(wipeHitEvents.some((e) => e.type === 'impact' && e.result === 'vulnerable_hit')).toBe(true);
    // Accounting for tiny passive recovery on normalHitSim (~0.28), wipeImpact is ~40 vs ~19.7
    expect(wipeImpact).toBeCloseTo(40, 0);
    expect(normalImpact).toBeCloseTo(20, 0);
  });

  test('A shoulder grip stops Park Tae-jun berserk strike; ignoring it causes press scandal strike', () => {
    const savedSim = createSim({ autoStart: true, directorEnabled: false });
    triggerTaejunWindup(savedSim, 2.0);
    expect(savedSim.taejun.state).toBe('winding_up');
    expect(savedSim.callout?.text).toContain('막내');

    const saveEvents = advance(savedSim, 0.4, { gripLeft: true });
    expect(saveEvents.some((e) => e.type === 'taejun_saved')).toBe(true);
    expect(savedSim.taejun.state).toBe('steady');
    expect(savedSim.taejun.strikes).toBe(0);
    expect(savedSim.taejun.savedCount).toBe(1);
    expect(savedSim.callout).toMatchObject({ speaker: '소대장', voice: 'camera' });
    expect(savedSim.callout?.text).toMatch(/박 상경.*단봉.*카메라.*복귀/);

    const strikeSim = createSim({ autoStart: true, directorEnabled: false });
    triggerTaejunWindup(strikeSim, 1.0);
    const strikeEvents = advance(strikeSim, 1.15, { gripLeft: false });
    expect(strikeEvents.some((e) => e.type === 'taejun_strike')).toBe(true);
    expect(strikeSim.taejun.strikes).toBe(1);
  });

  test('D shoulder brace saves Kim Min-su from line separation; ignoring it loses him to crowd', () => {
    const savedSim = createSim({ autoStart: true, directorEnabled: false });
    triggerMinsuBuckle(savedSim, 2.0);
    expect(savedSim.minsu.state).toBe('buckling');
    expect(savedSim.callout?.text).toContain('한 일경님');
    expect(savedSim.callout?.text).toContain('빨려 들어갑니다');

    const saveEvents = advance(savedSim, 0.4, { gripRight: true });
    expect(saveEvents.some((e) => e.type === 'minsu_saved')).toBe(true);
    expect(savedSim.minsu.state).toBe('steady');
    expect(savedSim.minsu.savedCount).toBe(1);
    expect(savedSim.callout?.text).toContain('시정하겠습니다! 줄 안 놓치겠습니다!');

    const lostSim = createSim({ autoStart: true, directorEnabled: false });
    triggerMinsuBuckle(lostSim, 1.0);
    const lostEvents = advance(lostSim, 1.15, { gripRight: false });
    expect(lostEvents.some((e) => e.type === 'minsu_separated')).toBe(true);
    expect(lostSim.minsu.state).toBe('separated');
  });

  test('E reach under shield for 1.0s rescues fallen person at boots before crush timer expires', () => {
    const rescueSim = createSim({ autoStart: true, directorEnabled: false });
    spawnFallenPerson(rescueSim, 'yellow_raincoat', 5.0);
    expect(rescueSim.fallen).not.toBeNull();

    const events = advance(rescueSim, RESCUE_HOLD_SEC + 0.05, { rescue: true });
    expect(events.some((e) => e.type === 'fallen_rescued' && e.kind === 'yellow_raincoat')).toBe(true);
    expect(rescueSim.fallen).toBeNull();
    expect(rescueSim.stats.rescuedCount).toBe(1);
    expect(rescueSim.stats.yellowRaincoatRescued).toBe(true);

    // Crush failure if ignored
    const crushSim = createSim({ autoStart: true, directorEnabled: false });
    spawnFallenPerson(crushSim, 'citizen', 1.2);
    const crushEvents = advance(crushSim, 1.35, { rescue: false });
    expect(crushEvents.some((e) => e.type === 'fallen_crushed')).toBe(true);
    expect(crushSim.stats.failedRescueCount).toBe(1);
  });

  test('whistle-synced S backpedal advances retreat steps cleanly while missed whistle penalizes posture', () => {
    const syncSim = createSim({ autoStart: true, directorEnabled: false });
    syncSim.posture = 80;
    triggerWhistleSequence(syncSim);

    // Advance past prep phase into active whistle blast window
    const blastEvents = advance(syncSim, WHISTLE_PREP_SEC + 0.05, { backpedal: false });
    expect(blastEvents.some((e) => e.type === 'whistle_blast')).toBe(true);
    expect(syncSim.whistle.phase).toBe('window');

    const stepEvents = stepSim(syncSim, 0.05, { ...createDefaultInput(), backpedal: true });
    expect(stepEvents.some((e) => e.type === 'backpedal_success')).toBe(true);
    expect(syncSim.whistle.stepsCompleted).toBe(1);
    expect(syncSim.posture).toBeGreaterThan(85);

    // Missed whistle check
    const missSim = createSim({ autoStart: true, directorEnabled: false });
    triggerWhistleSequence(missSim);
    const missEvents = advance(missSim, 2.2, { backpedal: false });
    expect(missEvents.some((e) => e.type === 'backpedal_missed')).toBe(true);
    expect(missSim.whistle.missedCount).toBe(1);
    expect(missSim.callout?.text).toContain('뒷발부터 빼');
    advance(missSim, missSim.callout!.ttl + .1);
    expect(missSim.callout).toMatchObject({ speaker: '한지훈', voice: 'fix', text: '시정하겠습니다!' });
  });

  test('ending states reflect survival, newspaper photo outcomes, and line collapse', () => {
    // 1. Heroic rescue ending at end of Beat 4
    const heroSim = createSim({ mode: 'story', autoStart: true, directorEnabled: false });
    heroSim.time = STORY_DURATION_SEC - 0.1;
    heroSim.stats.rescuedCount = 2;
    heroSim.stats.yellowRaincoatRescued = true;
    heroSim.taejun.savedCount = 2;
    heroSim.minsu.savedCount = 2;
    heroSim.whistle.stepsCompleted = 5;

    const heroEvents = advance(heroSim, 0.2);
    expect(heroEvents.some((e) => e.type === 'ending' && e.outcome === 'survived_bus')).toBe(true);
    expect(heroSim.phase).toBe('epilogue');
    expect(heroSim.ending?.newspaperKind).toBe('heroic_rescue');

    // 2. Press brutality scandal ending when Taejun struck a citizen
    const scandalSim = createSim({ mode: 'story', autoStart: true, directorEnabled: false });
    scandalSim.time = STORY_DURATION_SEC - 0.1;
    scandalSim.taejun.strikes = 1;
    advance(scandalSim, 0.2);
    expect(scandalSim.ending?.newspaperKind).toBe('brutality_scandal');

    // 3. Line collapsed ending when posture hits 0
    const collapseSim = createSim({ mode: 'story', autoStart: true, directorEnabled: false });
    collapseSim.posture = 10;
    spawnThreat(collapseSim, { kind: 'surge', direction: 'center', power: 30, z: 0.05, speed: 1.0 });
    const collapseEvents = advance(collapseSim, 0.15);
    expect(collapseEvents.some((e) => e.type === 'ending' && e.outcome === 'line_collapsed')).toBe(true);
    expect(collapseSim.callout?.voice).not.toBe('home');
    expect(collapseSim.phase).toBe('epilogue');
    expect(collapseSim.ending?.outcome).toBe('line_collapsed');
  });

  test('full 4-beat story director progresses across all 4 acts smoothly', () => {
    const story = createSim({ mode: 'story', autoStart: true, directorEnabled: true, seed: 42 });
    const beatsSeen = new Set<number>([story.beat]);

    // Simulate an attentive player bot through the 180s 4-beat arc
    for (let i = 0; i < 1800 && story.phase === 'playing'; i++) {
      const input = createDefaultInput();
      const nearest = story.threats.reduce(
        (best, th) => (!best || th.z < best.z ? th : best),
        null as (typeof story.threats)[number] | null,
      );

      if (story.whistle.phase === 'window') {
        input.backpedal = !story.prevInput.backpedal;
      }
      if (story.taejun.state === 'winding_up') {
        input.gripLeft = true;
      }
      if (story.minsu.state === 'buckling') {
        input.gripRight = true;
      }

      if (nearest && nearest.z < 0.45) {
        if (nearest.kind === 'bottle' || nearest.kind === 'flash') {
          input.aimY = 0.85;
        } else if (nearest.direction === 'left') {
          input.aimX = -0.8;
        } else if (nearest.direction === 'right') {
          input.aimX = 0.8;
        } else {
          input.aimX = 0.65;
          if (nearest.z < 0.12) input.brace = true;
        }
      } else if (story.fallen) {
        input.rescue = true;
      } else if (story.fog > 68 && story.wipeTimer <= 0) {
        input.wipe = !story.prevInput.wipe;
      }

      stepSim(story, 0.1, input);
      beatsSeen.add(story.beat);
    }

    expect(beatsSeen.has(1)).toBe(true);
    expect(beatsSeen.has(2)).toBe(true);
    expect(beatsSeen.has(3)).toBe(true);
    expect(beatsSeen.has(4)).toBe(true);
    expect(story.phase).toBe('epilogue');
    expect(story.ending?.outcome).toBe('survived_bus');
    expect(story.stats.rescuedCount).toBeGreaterThanOrEqual(1);
  });
});
