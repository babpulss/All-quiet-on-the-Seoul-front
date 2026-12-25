import { describe, expect, test } from 'bun:test';
import {
  createSim,
  evaluateSituationalAwareness,
  hasOvercrowdingProof,
  inspectCctvFeed,
  orderBarricade,
  orderPlatoonMove,
  orderPlatoonPosture,
  placeBarricadeMagnet,
  placeHazardPin,
  placePlatoonMagnet,
  requestStatusReport,
  respondToHqCall,
  stepSim,
  submitWaterCannonDeferralProof,
  switchCctvMonitor,
  getTotalCasualties,
} from './sim';

describe('지휘차 04호 — 숨겨진 군중·무전·전화 시뮬레이션 (sim.ts)', () => {
  test('1. 구역 유체 역학: 전열 고수(봉쇄) vs 사선 유도 vs 통로 개방 시 배출량·압력·인접 구역 풍선효과 검증', () => {
    const simHold = createSim();
    const simAngle = createSim();
    const simOpen = createSim();

    // Sector 1 starts with 1소대; set neighboring Sector 2 & 3 platoons identical so only Sector 1 posture differs
    orderPlatoonPosture(simHold, 1, 'HOLD');
    orderPlatoonPosture(simAngle, 1, 'ANGLE');
    orderPlatoonPosture(simOpen, 1, 'OPEN');

    stepSim(simHold, 32);
    stepSim(simAngle, 32);
    stepSim(simOpen, 32);

    // Exterior evacuation: OPEN > ANGLE > HOLD
    expect(simOpen.sectors[1].evacuatedCount).toBeGreaterThan(
      simAngle.sectors[1].evacuatedCount
    );
    expect(simAngle.sectors[1].evacuatedCount).toBeGreaterThan(
      simHold.sectors[1].evacuatedCount * 4
    );

    // Crush pressure: HOLD >> ANGLE >= OPEN
    expect(simHold.sectors[1].crushPressure).toBeGreaterThan(50);
    expect(simAngle.sectors[1].crushPressure).toBeLessThan(15);
    expect(simOpen.sectors[1].crushPressure).toBeLessThan(5);

    // Lateral fluid spill into connected neighbor Sector 2: HOLD causes back-pressure spillover into neighbors
    expect(simHold.sectors[2].density).toBeGreaterThan(simOpen.sectors[2].density);
  });

  test('2. 1소대장의 과밀 축소 허위 보고 vs CCTV 1.5초 전환·육안 판독을 통한 본청 보류 증거 해금', () => {
    const sim = createSim();

    // Run 35s into Act 1 so Sector 1 develops dangerous overcrowding AND HQ Call #1 arrives
    stepSim(sim, 35);
    expect(sim.sectors[1].density).toBeGreaterThan(68);
    expect(sim.sectors[1].crushPressure).toBeGreaterThan(48);
    expect(sim.activeHqCall).not.toBeNull();
    expect(sim.activeHqCall?.targetSector).toBe(1);

    // Asking 1소대장 for status report: he downplays the crush ("별거 아닙니다") and unlocks NO proof!
    const report1 = requestStatusReport(sim, 1);
    expect(report1.reportedRisk).toBe('LOW');
    expect(report1.unlockedProof).toBe(false);
    expect(hasOvercrowdingProof(sim, 1)).toBe(false);

    // Switch Monitor 0 to CAM 1 -> incurs 1.5s static delay
    switchCctvMonitor(sim, 0, 1);
    expect(sim.monitors[0].staticRemaining).toBeCloseTo(1.5, 2);

    // Cannot verify while static snow is active
    const duringStatic = inspectCctvFeed(sim, 0);
    expect(duringStatic.verified).toBe(false);
    expect(hasOvercrowdingProof(sim, 1)).toBe(false);

    // Wait out 1.5s static + dwell -> CCTV truth inspection unlocks HQ overcrowding proof!
    stepSim(sim, 2.4);
    expect(sim.monitors[0].staticRemaining).toBe(0);
    expect(hasOvercrowdingProof(sim, 1)).toBe(true);
    expect(sim.sectors[1].verifiedSource).toBe('CCTV');

    // Present verified overcrowding proof to HQ Hotline -> succeeds cleanly!
    const res = respondToHqCall(sim, 'DEFER_WITH_PROOF');
    expect(res.accepted).toBe(true);
    expect(res.proofSucceeded).toBe(true);
  });

  test('3. 3소대 교신 두절 및 2소대 고립 대원 발생 시 4소대(기동예비대) 투입 구출', () => {
    const sim = createSim();

    // Advance past Act 2 flank crisis (82s) into 3소대 blackout window (106s..148s)
    // Answer Act 1 call along the way so HQ suspicion stays low
    stepSim(sim, 36);
    if (sim.activeHqCall) respondToHqCall(sim, 'DELAY_EXCUSE');

    // Keep 1소대 angled so Act 1 doesn't crush-fail while testing Act 2
    orderPlatoonPosture(sim, 1, 'ANGLE');

    stepSim(sim, 50); // t = 86s -> 2소대 flank isolation crisis triggered!
    expect(sim.platoons[2].isolatedCount).toBe(4);
    const isoSector = sim.platoons[2].isolatedSector!;
    expect(isoSector).toBe(2);

    // Dispatch 4소대 (fast reserve, 7s transit) to rescue isolated squad in Sector 2
    orderPlatoonMove(sim, 4, isoSector);
    orderPlatoonPosture(sim, 4, 'OPEN');

    stepSim(sim, 24); // t = 110s -> 4소대 arrives & rescues, and 3소대 enters radio blackout!
    expect(sim.platoons[2].isolatedCount).toBe(0);
    expect(sim.platoons[3].radioBlackout).toBe(true);

    const p3Report = requestStatusReport(sim, 3);
    expect(p3Report.success).toBe(false);
    expect(p3Report.reportedRisk).toBe('NO_SIGNAL');
  });

  test('4. 본청 살수차 직사 카운트다운: 무대응 발사 참사 vs 혼선 35초 지연 후 CCTV 과밀 증거 취소', () => {
    // Branch A: Proof-backed deferral via 35s interference delay + CCTV inspection
    const simDefer = createSim();
    orderPlatoonPosture(simDefer, 1, 'OPEN');
    orderPlatoonPosture(simDefer, 2, 'OPEN');
    orderPlatoonPosture(simDefer, 3, 'ANGLE');

    // Step to water-cannon trigger at t = 167s, resolving earlier calls safely
    while (simDefer.time < 167) {
      stepSim(simDefer, 5);
      if (simDefer.activeHqCall && simDefer.activeHqCall.kind !== 'WATER_CANNON') {
        respondToHqCall(simDefer, 'DELAY_EXCUSE');
      }
    }

    expect(simDefer.waterCannon.active).toBe(true);
    expect(simDefer.waterCannon.status).toBe('COUNTDOWN');
    expect(simDefer.activeHqCall?.kind).toBe('WATER_CANNON');
    const beforeDelay = simDefer.waterCannon.remaining;

    // Ensure no existing proof yet on target sector, buy 35s with radio interference excuse
    const target = simDefer.waterCannon.targetSector;
    simDefer.sectors[target].verifiedHighRiskAt = null;
    respondToHqCall(simDefer, 'DELAY_EXCUSE');
    expect(simDefer.waterCannon.remaining).toBeGreaterThan(beforeDelay + 30);

    // Switch CCTV Monitor 0 to target sector (CAM 3), wait past 1.5s static & any Cam 3 glitch window
    switchCctvMonitor(simDefer, 0, target);
    // Boost density if needed to ensure high crowd is visible on CAM 3 during Act 3 exodus
    simDefer.sectors[target].density = Math.max(simDefer.sectors[target].density, 74);
    stepSim(simDefer, 4.5);

    expect(hasOvercrowdingProof(simDefer, target)).toBe(true);
    const cancelRes = submitWaterCannonDeferralProof(simDefer);
    expect(cancelRes.proofSucceeded).toBe(true);
    expect(simDefer.waterCannon.active).toBe(false);
    expect(simDefer.waterCannon.status).toBe('CANCELLED_WITH_PROOF');

    // Branch B: Obeying HQ water cannon while crowd is trapped at barricade causes CRUSH_FAILURE
    const simDisaster = createSim();
    simDisaster.time = 165;
    simDisaster.sectors[3].density = 82;
    orderPlatoonPosture(simDisaster, 3, 'HOLD');
    stepSim(simDisaster, 2); // triggers water cannon at 166s
    expect(simDisaster.waterCannon.active).toBe(true);
    respondToHqCall(simDisaster, 'OBEY'); // locks countdown to <= 18s & holds crowd
    stepSim(simDisaster, 20);

    expect(simDisaster.waterCannon.status).toBe('FIRED');
    expect(simDisaster.outcome).toBe('CRUSH_FAILURE');
  });

  test('5. 수동 작전도 자석 배치 정확도(상황 인지도) 채점 평가', () => {
    const sim = createSim();
    // Move 4소대 to Sector 2 and retract barricade
    orderPlatoonMove(sim, 4, 2);
    orderBarricade(sim, 'RETRACT');
    stepSim(sim, 14);

    // Mark actual hazard states cleanly for deterministic scoring check
    for (const s of [1, 2, 3, 4, 5] as const) {
      sim.sectors[s].peakOvercrowded = false;
      sim.sectors[s].hadIsolation = false;
      sim.sectors[s].hadInjury = false;
      sim.sectors[s].density = 35;
      sim.sectors[s].crushPressure = 15;
    }
    sim.sectors[1].peakOvercrowded = true;
    sim.sectors[2].hadIsolation = true;

    // Unplaced magnets in tray score low (only empty-injury category matches)
    const unplacedReport = evaluateSituationalAwareness(sim);
    expect(unplacedReport.platoonScore).toBe(0);
    expect(unplacedReport.barricadeScore).toBe(0);
    expect(unplacedReport.totalScore).toBeLessThan(20);

    // Place all magnets & pins accurately matching ground truth
    placePlatoonMagnet(sim, 1, sim.platoons[1].sector);
    placePlatoonMagnet(sim, 2, sim.platoons[2].sector);
    placePlatoonMagnet(sim, 3, sim.platoons[3].sector);
    placePlatoonMagnet(sim, 4, sim.platoons[4].sector); // Sector 2
    placeBarricadeMagnet(sim, 'RETRACTED');
    placeHazardPin(sim, 'crush-1', 1);
    placeHazardPin(sim, 'isolated-1', 2);

    const exactReport = evaluateSituationalAwareness(sim);
    expect(exactReport.platoonScore).toBe(60);
    expect(exactReport.barricadeScore).toBe(15);
    expect(exactReport.hazardScore).toBe(25);
    expect(exactReport.totalScore).toBe(100);
    expect(exactReport.grade).toBe('S');
  });

  test('6. 승패 분기 검증: 독단 거부 누적 직위해제(DISMISSED), 방치 압사 참사(CRUSH_FAILURE), 240초 무사고 완승(WIN_CLEAN)', () => {
    // A) Dismissal via repeated unilateral refusal
    const simDismiss = createSim();
    simDismiss.hqDismissalRisk = 70;
    stepSim(simDismiss, 35); // triggers HQ Call #1
    expect(simDismiss.activeHqCall).not.toBeNull();
    respondToHqCall(simDismiss, 'REFUSE'); // +35 -> 100
    expect(simDismiss.outcome).toBe('DISMISSED');

    // B) Crush failure when blindly obeying hardline blockade across shift
    const simCrush = createSim();
    for (let t = 0; t < 200 && simCrush.outcome === 'ONGOING'; t += 4) {
      stepSim(simCrush, 4);
      if (simCrush.activeHqCall) {
        respondToHqCall(simCrush, 'OBEY');
      }
    }
    expect(simCrush.outcome).toBe('CRUSH_FAILURE');

    // C) Clean 240-second tactical victory when properly venting pressure, rescuing 2소대, and cancelling water cannon with CCTV proof
    const simWin = createSim();
    switchCctvMonitor(simWin, 0, 1);
    switchCctvMonitor(simWin, 1, 3);
    orderPlatoonPosture(simWin, 1, 'ANGLE');
    orderPlatoonPosture(simWin, 2, 'OPEN');
    orderPlatoonPosture(simWin, 3, 'OPEN');
    orderPlatoonMove(simWin, 4, 2); // Pre-position 4소대 to cover subway stairs
    orderPlatoonPosture(simWin, 4, 'OPEN');

    while (simWin.time < simWin.duration && simWin.outcome === 'ONGOING') {
      stepSim(simWin, 2);

      // Retract barricade when Act 3 homeward surge begins
      if (simWin.time >= 154 && simWin.barricade.sector !== null && !simWin.barricade.moving) {
        orderBarricade(simWin, 'RETRACT');
        orderPlatoonPosture(simWin, 1, 'OPEN');
      }

      if (simWin.activeHqCall) {
        const target = simWin.activeHqCall.targetSector;
        if (hasOvercrowdingProof(simWin, target)) {
          respondToHqCall(simWin, 'DEFER_WITH_PROOF');
        } else if (simWin.activeHqCall.kind === 'WATER_CANNON') {
          respondToHqCall(simWin, 'REFUSE'); // Single emergency refusal (+35) if proof wasn't ready
        } else {
          respondToHqCall(simWin, 'DELAY_EXCUSE');
        }
      }
    }

    const totals = getTotalCasualties(simWin);
    expect(totals.critical).toBe(0);
    expect(totals.isolatedRemaining).toBe(0);
    expect(simWin.outcome).toBe('WIN_CLEAN');
  });

  test('7. 변칙 야간 근무(시드 모드) 결정론적 재현성 및 구역 셔플 검증', () => {
    const a = createSim({ isVariant: true, seed: 9182 });
    const b = createSim({ isVariant: true, seed: 9182 });
    const c = createSim({ isVariant: true, seed: 3317 });

    expect(a.schedule).toEqual(b.schedule);
    expect(a.schedule.seedCode).not.toBe(c.schedule.seedCode);
  });
});
