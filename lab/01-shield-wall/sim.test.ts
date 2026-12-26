import { describe, expect, test } from 'bun:test';
import {
  BERSERK_WARNING_DURATION,
  GATE_SNATCH_RANGE,
  JUST_BRACE_WINDOW,
  applyMaintenanceAction,
  autoSwapEndangeredColumn,
  createCampaignState,
  gateDistance,
  getAllOfficers,
  getSlotWorldPos,
  SHUTTER_EDGE,
  isColumnShieldActive,
  isMedicActiveInRear,
  isRecorderActiveInRear,
  nearestCall,
  proceedAfterMissionResult,
  resolveDisciplinaryChoice,
  startMission,
  stepField,
  swapColumnInField,
  swapFormationSlots,
  triggerRestrainWhistle,
  triggerShieldGate,
  triggerSurgeWave,
} from './sim';
import type { FieldInput, GameState } from './types';

function step(s: GameState, input: Partial<FieldInput> = {}, angle = 0) {
  const f = s.field!;
  const rad = (angle * Math.PI) / 180;
  stepField(
    s,
    {
      moveX: 0,
      moveY: 0,
      braceHeld: false,
      aimX: f.fx + Math.sin(rad) * 150,
      aimY: f.fy - Math.cos(rad) * 150,
      ...input,
    },
    1 / 60,
  );
}

function deploy(index: 0 | 1 | 2 = 0) {
  const game = createCampaignState();
  const field = startMission(game, index);
  return { game, field };
}

describe('탑승과 정비', () => {
  test('정비 대상의 계급에 맞춰 복창하고 출동과 쇄도 무전은 조작 안내와 분리한다', () => {
    const g = createCampaignState();
    for (const [rank, voice] of [['이경', 'correct'], ['수경', 'weary']] as const) {
      const officer = getAllOfficers(g).find(o => o.rank === rank)!;
      const row = g.formation[0].includes(officer) ? 0 : 1;
      const col = g.formation[row].indexOf(officer);
      const response = applyMaintenanceAction(g, 'warn_senior', { row, col });
      expect(response.voice).toBe(voice);
      expect(g.busLogs[0]).toBe(response.message);
      expect(g.busLogs[0]).toContain(rank === '이경' ? '시정하겠습니다!' : '어, 챙겨라.');
    }
    const field = startMission(g);
    expect(field.radioLog[0]).toContain('방석모 착용! 하차!');
    triggerSurgeWave(g, 0.8);
    expect(field.radioLog[0]).toContain('뒷줄 받쳐');
    expect(field.radioLog.join(' ')).not.toMatch(/Shift|우클릭|\[E\]|%/);
  });

  test('2×6 편성에서 구호조와 채증조는 후열에서만 지원한다', () => {
    const s = createCampaignState();
    expect(s.formation.map((row) => row.length)).toEqual([6, 6]);
    expect(new Set(getAllOfficers(s).map((o) => o.id)).size).toBe(12);
    expect(isMedicActiveInRear(s.formation)).toBe(true);
    expect(isRecorderActiveInRear(s.formation)).toBe(true);
    for (const col of [2, 3]) expect(swapFormationSlots(s, { row: 0, col }, { row: 1, col })).toBe(true);
    expect(isMedicActiveInRear(s.formation)).toBe(false);
    expect(isRecorderActiveInRear(s.formation)).toBe(false);
  });

  test('정비 3회와 대상 선택, 필드 진입 후 추가 정비 금지', () => {
    const s = createCampaignState();
    const o = s.formation[0][1];
    expect(applyMaintenanceAction(s, 'calm_rookie', { row: 0, col: 1 }).ok).toBe(true);
    expect(o.fear).toBe(0);
    applyMaintenanceAction(s, 'water_ration');
    expect(o.stamina).toBe(100);
    applyMaintenanceAction(s, 'warn_senior');
    expect(applyMaintenanceAction(s, 'spare_shield').ok).toBe(false);
    expect(s.maintenanceAp).toBe(0);
    const game = deploy().game;
    expect(applyMaintenanceAction(game, 'water_ration').ok).toBe(false);
  });
});

describe('현장 조작', () => {
  test('전진·사선 회전과 뒷걸음 달리기의 결속 비용', () => {
    const { game, field } = deploy();
    const start = field.fy;
    for (let i = 0; i < 45; i++) step(game, { moveY: -1 }, 35);
    expect(field.fy).toBeLessThan(start);
    expect(field.currentWallAngleDeg).toBeCloseTo(35);
    for (let i = 0; i < 45; i++) step(game, { moveY: 1, sprintBack: true }, 35);
    expect(field.fy).toBeGreaterThan(start);
    expect(field.cohesion).toBeLessThan(95);
  });

  test('셔터 앞에서 계속 전진하고 방패를 열어도 대원과 첫 구조 대상은 경계 안에 남는다', () => {
    const { game, field } = deploy();
    for (let i = 0; i < 240; i++) step(game, { moveY: -1 }, 35);
    const first = nearestCall(field)!;
    expect(gateDistance(field, first)).toBeLessThan(GATE_SNATCH_RANGE);
    triggerShieldGate(game);
    expect(first.state).toBe('pulling');
    for (let i = 0; i < 60; i++) {
      step(game, { moveY: -1 }, 85);
      for (const row of [0, 1] as const)
        for (let col = 0; col < 6; col++) {
          const pos = getSlotWorldPos(field, game.formation, row, col);
          if (pos.y < SHUTTER_EDGE + 10) throw Error('대열이 셔터와 겹침');
        }
    }
  });

  test('동일한 인파에서 사선이 정면보다 압력을 낮춘다', () => {
    const front = deploy(),
      oblique = deploy();
    for (let i = 0; i < 5 * 60; i++) {
      step(front.game);
      step(oblique.game, {}, 35);
    }
    expect(oblique.field.deflectedAgentTicks).toBeGreaterThan(0);
    expect(oblique.field.crushPressure).toBeLessThan(front.field.crushPressure);
  });

  test('방패문은 범위 안의 요청만 구조하고 재사용 대기를 둔다', () => {
    const { game, field } = deploy();
    const target = nearestCall(field)!;
    expect(field.targets.filter((t) => t.state === 'waiting').length).toBe(3);
    expect(gateDistance(field, target)).toBeGreaterThan(GATE_SNATCH_RANGE);
    expect(triggerShieldGate(game)).toBe(true);
    expect(target.state).toBe('trapped');
    expect(triggerShieldGate(game)).toBe(false);
    for (let i = 0; i < 100; i++) step(game, { moveY: -1 }, 35);
    expect(gateDistance(field, target)).toBeLessThan(GATE_SNATCH_RANGE);
    expect(triggerShieldGate(game)).toBe(true);
    expect(target.state).toBe('pulling');
    expect(game.soundEvents.filter(ev => ev.voice === 'gate')).toHaveLength(1);
    expect(field.radioLog[0]).toContain('안으로 당겨');
    for (let i = 0; i < 96; i++) step(game, {}, 35);
    expect(target.state).toBe('rescued');
    expect(field.rescuedCount).toBe(1);
    expect(nearestCall(field)).toBeUndefined();
  });

  test('충돌 직전 버티기는 체력을 회복하고 일반 버티기는 밀린다', () => {
    const good = deploy(),
      early = deploy(),
      open = deploy();
    for (const fixture of [good, early, open]) {
      triggerSurgeWave(fixture.game, 0.8);
      for (let i = 0; i < 50; i++) {
        step(fixture.game, {
          braceHeld:
            fixture === early ||
            (fixture === good && fixture.field.surgeTelegraphTimer < JUST_BRACE_WINDOW - 0.05),
        });
      }
    }
    expect(good.field.justDeflectCount).toBe(1);
    expect(good.game.soundEvents.filter(ev => ev.voice === 'brace')).toHaveLength(1);
    expect(early.game.soundEvents.some(ev => ev.voice === 'brace')).toBe(false);
    expect(early.field.justDeflectCount).toBe(0);
    expect(good.field.fy).toBeLessThan(early.field.fy);
    expect(early.field.fy).toBeLessThan(open.field.fy);
    expect(good.game.formation[0][0].stamina).toBeGreaterThan(early.game.formation[0][0].stamina);
  });

  test('Q와 번호 교대는 재사용 시간이 있고 E가 공포·폭주를 함께 진정시킨다', () => {
    const { game, field } = deploy();
    const rookie = game.formation[0][1];
    rookie.status = 'panic';
    expect(isColumnShieldActive(game.formation, 1)).toBe(false);
    expect(autoSwapEndangeredColumn(game)).toBe(true);
    expect(game.formation[1][1]).toBe(rookie);
    expect(swapColumnInField(game, 0)).toBe(false);
    for (let i = 0; i < 23; i++) step(game);
    expect(swapColumnInField(game, 5)).toBe(true);
    const senior = game.formation[0][0];
    senior.berserkWarning = true;
    senior.berserkWarningTimer = BERSERK_WARNING_DURATION;
    expect(triggerRestrainWhistle(game)).toBe(true);
    expect(game.formation[1][1].status).toBe('ok');
    expect(senior.berserkWarning).toBe(false);
    expect(field.restrainSaves).toBe(1);
    expect(game.soundEvents.at(-1)?.voice).toBe('camera');
    expect(field.radioLog[0]).toContain('박 상경! 단봉 넣어!');
    expect(triggerRestrainWhistle(game)).toBe(false);
  });

  test('영창과 부상 후송은 다음 출동의 빈자리로 남고 정비로 되살릴 수 없다', () => {
    const { game, field } = deploy();
    const veteran = game.formation[0][0],
      wounded = game.formation[0][1];
    veteran.berserkWarning = true;
    veteran.berserkWarningTimer = 0.01;
    wounded.shieldHp = 4;
    triggerSurgeWave(game, 0.01);
    step(game);
    expect(wounded.status).toBe('injured');
    expect(field.pressFlashes).toBe(1);
    field.rescuedCount = field.totalTargets;
    step(game);
    proceedAfterMissionResult(game);
    resolveDisciplinaryChoice(game, 'report');
    expect(veteran.status).toBe('disciplined');
    expect(game.commandDelaySec).toBeGreaterThan(0);
    expect(applyMaintenanceAction(game, 'spare_shield', { row: 0, col: 1 }).ok).toBe(false);
    applyMaintenanceAction(game, 'water_ration');
    const second = startMission(game);
    expect(second.missionIndex).toBe(1);
    expect(getAllOfficers(game)).toHaveLength(10);
    expect(isColumnShieldActive(game.formation, 0)).toBe(false);
    expect(isColumnShieldActive(game.formation, 1)).toBe(false);
    swapColumnInField(game, 1);
    expect(isColumnShieldActive(game.formation, 1)).toBe(false);
    for (let i = 0; i < 25; i++) step(game);
    expect(isColumnShieldActive(game.formation, 1)).toBe(true);
    expect(getAllOfficers(game)).toHaveLength(10);
  });
});

describe('출동의 끝', () => {
  test('조작을 안 하면 압착으로 중단되고 실패 뒤에는 시간이 흐르지 않는다', () => {
    const { game, field } = deploy();
    while (field.elapsed < 40 && field.outcome === 'ongoing') step(game);
    expect(field.outcome).toBe('defeat_crush');
    const stopped = field.elapsed;
    expect(stopped).toBeGreaterThan(10);
    step(game);
    expect(field.elapsed).toBe(stopped);
    expect(triggerShieldGate(game)).toBe(false);
  });

  test('폭주를 두 번 묵인하면 해임된다', () => {
    const game = createCampaignState();
    for (const attempt of [1, 2]) {
      game.pendingDisciplinary = {
        officerId: 'o1',
        officerName: '박태수',
        missionIndex: attempt - 1,
        otherIds: [],
      };
      resolveDisciplinaryChoice(game, 'cover');
      expect(game.disciplinaryWarnings).toBe(attempt);
    }
    expect(game.phase).toBe('campaign_defeat');
  });

  test('광화문에서 5초간 방어선을 넘어가면 실패', () => {
    const { game, field } = deploy(2);
    for (let i = 0; i < 9 * 60; i++) step(game, { moveY: 1 }, 35);
    expect(field.outcome).toBe('defeat_line');
  });

  test('세 출동 모두 실제 입력과 정비만으로 구조·철수·교대를 마칠 수 있다', () => {
    const s = createCampaignState();
    for (const mission of [0, 1, 2] as const) {
      expect(s.currentMissionIndex).toBe(mission);
      applyMaintenanceAction(s, 'spare_shield');
      applyMaintenanceAction(s, 'water_ration');
      applyMaintenanceAction(s, 'calm_rookie');
      const f = startMission(s);
      while (f.elapsed < 110 && f.outcome === 'ongoing') {
        const tgt = nearestCall(f);
        let moveX = 0,
          moveY = 0;
        if (tgt) {
          if (gateDistance(f, tgt) < 75) triggerShieldGate(s);
          else {
            if (Math.abs(tgt.x - f.fx) > 16) moveX = Math.sign(tgt.x - f.fx);
            if (Math.abs(tgt.y - f.fy + 45) > 16) moveY = Math.sign(tgt.y - f.fy + 45);
          }
        } else if (mission === 1 && f.rescuedCount === f.totalTargets) moveY = 1;
        if (s.formation[0].some((o) => o.status === 'panic' || o.berserkWarning)) triggerRestrainWhistle(s);
        if (s.formation[0].some((o) => o.shieldHp < 20 || o.fear > 80 || o.rage > 82)) autoSwapEndangeredColumn(s);
        const braceHeld = f.surgeTelegraphTimer > 0 && f.surgeCount % 3 !== 0;
        step(s, { moveX, moveY, braceHeld }, 35);
      }
      expect(f.outcome).toBe('victory');
      expect(f.rescuedCount).toBe(f.totalTargets);
      if (mission === 1) expect(f.extractedAtBus).toBe(true);
      if (mission === 2) expect(f.elapsed).toBeGreaterThanOrEqual(90);
      if (s.phase === 'mission_result') proceedAfterMissionResult(s);
      if (s.pendingDisciplinary) resolveDisciplinaryChoice(s, 'report');
    }
    expect(s.phase).toBe('campaign_victory');
    expect(s.totalRescued).toBe(9);
  });
});
