import { describe, expect, test } from 'bun:test';
import {
  createDefaultMicroInput,
  createInitialState,
  cycleSectorDoctrine,
  deploySquadToSector,
  extractSquadToBus,
  formatClockTime,
  moveBarricadeBus,
  persuadeHQDeferWaterCannon,
  setSectorDoctrine,
  spawnFlashpoint,
  stepGame,
  triggerRestrainOrRally,
  triggerShieldGateSnatch,
} from './sim';
import type { GameState, MicroInput } from './types';
import { hitTestMacroCanvas } from './render';

const frame = 1 / 30;
function advance(
  state: GameState,
  seconds: number,
  control: Partial<MicroInput> = {},
  scripted = false,
) {
  const input = { ...createDefaultMicroInput(), ...control };
  for (let tick = 0; tick < Math.round(seconds / frame); tick++) {
    if (state.outcome !== 'ongoing') break;
    stepGame(state, input, frame, scripted);
  }
}

function manageCrowd(g: GameState) {
  for (const id of g.sectorOrder) {
    const sec = g.sectors[id];
    if (sec.crushPressure >= 76) setSectorDoctrine(g, id, 'open', g.mode === 'micro');
    else if (sec.doctrine !== 'open' || sec.crushPressure < 37)
      setSectorDoctrine(g, id, 'deflect', g.mode === 'micro');
  }
}

describe('지휘차와 아스팔트', () => {
  test('직할분대는 전·의경 계급을 쓰고, 다른 구역의 압착 경보는 조작 안내와 분리한다', () => {
    const g = createInitialState();
    expect(g.squad.roster.map(m => m.rank).every(rank => ['이경', '일경', '상경', '수경'].includes(rank))).toBe(true);
    expect(g.squad.roster).toHaveLength(12);
    expect(g.squad.roster[0]).toMatchObject({ rank: '수경', role: expect.stringContaining('분대장') });
    deploySquadToSector(g, 'east');
    g.sectors.west.crushPressure = 81.999;
    advance(g, 0.2);
    const call = g.radioLog.find(m => m.sectorId === 'west' && m.urgent);
    expect(call?.voice).toBe('west');
    expect(call?.text).toContain('서측 계단');
    expect(call?.text).toContain('앞줄');
    expect(call?.hint).toContain('1 / F1');
    expect(g.radioLog.map(m => m.text).join(' ')).not.toMatch(/%|F[123]|임계치/);
  });

  test('작전판 구역과 차벽을 정확하게 선택하고 출동 중 지도 입력은 차단한다', () => {
    const g = createInitialState();
    for (const [index, id] of g.sectorOrder.entries()) {
      expect(hitTestMacroCanvas(163 + 287 * index, 421, g)).toEqual({
        kind: 'sector_deploy',
        sectorId: id,
      });
    }
    expect(hitTestMacroCanvas(306, 286, g)?.busPos).toBe('west_center');
    expect(hitTestMacroCanvas(594, 286, g)?.busPos).toBe('center_east');
    expect(hitTestMacroCanvas(450, 492, g)?.busPos).toBe('rear_open');
    expect(hitTestMacroCanvas(100, 33, g)).toBeNull();
    deploySquadToSector(g, 'west');
    expect(hitTestMacroCanvas(306, 286, g)).toBeNull();
  });

  test('충돌 직전 결속으로 구역 압착이 감소하고 대열 안정도가 회복된다', () => {
    const g = createInitialState();
    deploySquadToSector(g, 'west');
    advance(g, 40 * frame, { moveX: -1, moveY: -1 });
    const before = g.sectors.west.crushPressure;
    const stability = g.sectors.west.platoonStability;
    stepGame(
      g,
      {
        ...createDefaultMicroInput(),
        moveX: -1,
        moveY: -1,
        braceHeld: true,
        braceJustPressed: true,
      },
      frame,
    );
    advance(g, 0.4, { moveX: -1, moveY: -1, braceHeld: true });
    expect(g.stats.justDeflects).toBe(1);
    expect(g.sectors.west.crushPressure).toBeLessThan(before - 5);
    expect(g.sectors.west.platoonStability).toBeGreaterThan(stability);
  });

  test('지휘차로 교대하지 않고 방패를 반복해서 열면 충격을 버티지 못한다', () => {
    const g = createInitialState();
    deploySquadToSector(g, 'center');
    const input = createDefaultMicroInput();
    for (let tick = 0; tick < 300 * 30 && g.outcome === 'ongoing'; tick++) {
      if (tick % 30 === 0) manageCrowd(g);
      input.moveY = g.micro!.squadY > 312 ? -1 : 0;
      input.moveX = Math.floor(tick / 120) % 2 === 0 ? 1 : -1;
      input.snatchJustPressed = tick % 15 === 0;
      stepGame(g, input, frame);
    }
    expect(g.outcome).toBe('defeat_squad_wiped');
    expect(g.officerInjuries).toBeGreaterThanOrEqual(7);
    expect(g.debrief?.grade).toBe('F');
  });

  test('차벽이 6초 뒤 서측 인파를 중앙으로 돌리고, 이동 중에는 새 지시를 받지 않는다', () => {
    const g = createInitialState();
    const unblocked = createInitialState();
    expect(moveBarricadeBus(g, 'west_center')).toBe(true);
    advance(g, 5);
    expect(g.bus.position).toBe('rear_open');
    expect(moveBarricadeBus(g, 'center_east')).toBe(false);
    advance(g, 10);
    advance(unblocked, 15);
    expect(g.bus.position).toBe('west_center');
    expect(g.sectors.west.crushPressure).toBeLessThan(unblocked.sectors.west.crushPressure);
    expect(g.sectors.center.crushPressure).toBeGreaterThan(unblocked.sectors.center.crushPressure);
  });

  test('일시정지하면 시계와 입력, 출동과 복귀를 전부 멈춘다', () => {
    const g = createInitialState();
    g.paused = true;
    const before = structuredClone(g);
    advance(g, 10, {}, true);
    expect(deploySquadToSector(g, 'west')).toBe(false);
    expect(setSectorDoctrine(g, 'west', 'open')).toBe(false);
    expect(moveBarricadeBus(g, 'west_center')).toBe(false);
    expect(persuadeHQDeferWaterCannon(g)).toBe(false);
    expect(g).toEqual(before);
    g.paused = false;
    g.timeScale = 2;
    advance(g, 1);
    expect(g.elapsed).toBeCloseTo(2);
    deploySquadToSector(g, 'center');
    expect(Number(g.timeScale)).toBe(1);
    g.paused = true;
    advance(g, 1, { moveY: -1 });
    expect(g.micro?.squadY).toBe(478);
    expect(extractSquadToBus(g)).toBe(false);
    expect(triggerShieldGateSnatch(g)).toBe(0);
    expect(triggerRestrainOrRally(g)).toBe('none');
  });

  test('현장에 있어도 타 구역은 진행되고 무전과 긴급 복귀가 가능하다', () => {
    const g = createInitialState();
    expect(deploySquadToSector(g, 'east')).toBe(true);
    advance(g, 1, { moveY: -1 });
    expect(g.transitionProgress).toBe(1);
    expect(g.sectors.west.crushPressure).toBeGreaterThan(42);
    expect(cycleSectorDoctrine(g, 'west', true)).toBe('deflect');
    expect(g.stats.radioCommandsInMicro).toBe(1);
    expect(moveBarricadeBus(g, 'west_center')).toBe(false);
    expect(extractSquadToBus(g)).toBe(false);
    expect(extractSquadToBus(g, true)).toBe(true);
    expect(g.micro).toBeNull();
    expect(g.squad.deployCooldown).toBe(8);
    expect(deploySquadToSector(g, 'west')).toBe(false);
    advance(g, 8.1);
    expect(g.transitionProgress).toBe(0);
    expect(deploySquadToSector(g, 'west')).toBe(true);
  });

  test('통로 개방으로 시민 압착을 해결할 수 있고 보고서는 현장에서만 얻는다', () => {
    const g = createInitialState();
    spawnFlashpoint(g, 'east', 'shutter_crush');
    setSectorDoctrine(g, 'east', 'open');
    advance(g, 5);
    expect(g.sectors.east.flashpoint).toBeNull();
    expect(g.fieldCalmEvidence).toBe(1);
    spawnFlashpoint(g, 'center', 'senior_rage');
    expect(g.radioLog[0].text).toContain('고참 상경');
    deploySquadToSector(g, 'center');
    advance(g, 1, { moveY: -1 });
    expect(triggerRestrainOrRally(g)).toBe('restrained_senior');
    expect(g.radioLog[0].voice).toBe('warning');
    expect(g.radioLog[0].text).toContain('단봉');
    expect(g.fieldCalmEvidence).toBe(2);
    expect(g.stats.flashpointsResolved).toBe(2);
    expect(persuadeHQDeferWaterCannon(g)).toBe(true);
    expect(persuadeHQDeferWaterCannon(g)).toBe(false);
    expect(g.fieldCalmEvidence).toBe(1);
    const held = g.hq.escalation;
    advance(g, 15);
    expect(g.hq.escalation).toBe(held);
    expect(g.radioLog.map(m => m.text).join(' ')).not.toMatch(/경사|경장|%|[0-9]초|[0-9]건/);
  });

  test('시간 초과 후에는 호송과 제지를 중복 처리하지 않는다', () => {
    const g = createInitialState();
    deploySquadToSector(g, 'center');
    const fp = spawnFlashpoint(g, 'center', 'officer_isolated');
    advance(g, 1.55, { moveY: -1 });
    expect(triggerShieldGateSnatch(g)).toBe(2);
    fp.timeRemaining = 0.1;
    advance(g, 2, { moveY: 1 });
    expect(g.officerInjuries).toBe(2);
    expect(g.micro?.specials).toHaveLength(0);
    expect(g.micro?.escortingIds).toHaveLength(0);
    expect(g.stats.officersRescuedMicro).toBe(0);
    expect(g.stats.flashpointsFailed).toBe(1);
    expect(g.fieldCalmEvidence).toBe(1);
  });

  test('방치하면 시민 부상으로 실패하고 결과가 고정된다', () => {
    const g = createInitialState();
    advance(g, 300, {}, true);
    expect(g.outcome).toBe('defeat_crush');
    expect(g.citizenInjuries).toBeGreaterThanOrEqual(12);
    expect(g.debrief?.grade).toBe('F');
    expect(g.debrief?.bodyParagraphs.join('')).not.toContain('밤 9시 교대');
    const over = structuredClone(g);
    advance(g, 10, {}, true);
    expect(setSectorDoctrine(g, 'west', 'open')).toBe(false);
    expect(g).toEqual(over);
  });

  test('전 구역을 계속 열어두면 통제선이 무너져 본부가 살수를 강행한다', () => {
    const g = createInitialState();
    for (const id of g.sectorOrder) setSectorDoctrine(g, id, 'open');
    advance(g, 300, {}, true);
    expect(g.outcome).toBe('defeat_water_cannon');
    expect(g.hq.waterCannonFired).toBeTrue();
    expect(g.debrief?.grade).toBe('F');
  });

  test('실제 이동과 구조, 무전, 복귀를 반복해 21시까지 무사고 완수', () => {
    const g = createInitialState();
    moveBarricadeBus(g, 'west_center');
    for (let tick = 0; tick < 300 * 30 && g.outcome === 'ongoing'; tick++) {
      if (tick % 30 === 0) {
        manageCrowd(g);
        if (g.hq.escalation >= 65) persuadeHQDeferWaterCannon(g);
        if (g.mode === 'macro') {
          if (g.elapsed > 35) moveBarricadeBus(g, 'rear_open');
          const alert = g.sectorOrder.find((id) => g.sectors[id].flashpoint);
          if (alert) {
            deploySquadToSector(g, alert);
            if (g.stats.deploymentsCount === 1) cycleSectorDoctrine(g, 'east', true);
          }
        }
      }
      const input = createDefaultMicroInput();
      const m = g.micro;
      if (m) {
        const targets = m.specials.filter((s) => !s.extracted && !s.escorted);
        if (!targets.length) {
          if (m.squadY >= m.rearZoneY) extractSquadToBus(g);
          else input.moveY = 1;
        } else {
          const dx = targets.reduce((sum, s) => sum + s.x, 0) / targets.length - m.squadX;
          const dy = targets.reduce((sum, s) => sum + s.y, 0) / targets.length - m.squadY;
          if (Math.hypot(dx, dy) < 10) {
            if (targets[0].kind === 'raging_senior') input.restrainJustPressed = true;
            else input.snatchJustPressed = true;
          } else {
            input.moveX = Math.abs(dx) > 5 ? Math.sign(dx) : 0;
            input.moveY = Math.abs(dy) > 5 ? Math.sign(dy) : 0;
          }
        }
      }
      stepGame(g, input, frame);
    }
    expect(g.outcome).toBe('victory');
    expect(g.debrief?.grade).toBe('S');
    expect(formatClockTime(g.elapsed)).toBe('21:00:00');
    expect(g.stats).toMatchObject({
      deploymentsCount: 9,
      flashpointsResolved: 9,
      flashpointsFailed: 0,
      citizensRescuedMicro: 8,
      officersRescuedMicro: 4,
      seniorsRestrained: 3,
      busMoves: 2,
    });
    expect(g.stats.hqDeferralsUsed).toBeGreaterThan(0);
    expect(g.stats.radioCommandsInMicro).toBeGreaterThan(0);
  });
});

test('서쪽 셔터와 동쪽 유리문은 퇴로가 아니다. 반대편 열린 골목만 통행을 인정한다', () => {
  for (const sector of ['west', 'east'] as const) {
    const g = createInitialState();
    deploySquadToSector(g, sector);
    const m = g.micro!;
    const [atWall, atExit, belowExit] = m.agents;
    for (const [i, agent] of [atWall, atExit, belowExit].entries()) {
      const left = (sector === 'west') === (i === 0);
      Object.assign(agent, {
        kind: 'returnee',
        x: left ? 57 : 843,
        y: i === 2 ? 410 : 155,
        vx: left ? -30 : 30,
        vy: 0,
      });
    }
    advance(g, frame);
    expect(m.agents.includes(atWall)).toBeTrue();
    expect(m.agents.includes(atExit)).toBeFalse();
    expect(m.agents.includes(belowExit)).toBeTrue();
    expect(Math.min(atWall.x, m.width - atWall.x)).toBeGreaterThanOrEqual(56 + atWall.radius);
  }
});

test('차벽 옆에서도 기동분대 전체 폭과 귀가 인파를 도로 안에 남긴다', () => {
  const g = createInitialState();
  moveBarricadeBus(g, 'west_center');
  advance(g, 7);
  deploySquadToSector(g, 'center');
  const m = g.micro!;
  m.squadX = 180;
  m.squadY = 214;
  const a = m.agents[0];
  Object.assign(a, { x: 58, y: 144, kind: 'returnee', vx: -35, vy: 0 });
  advance(g, 0.75, { moveX: -1 });
  expect(m.agents.includes(a)).toBeTrue();
  expect(a.x).toBeGreaterThanOrEqual(84 + a.radius);
  expect(m.squadX - 64).toBeGreaterThanOrEqual(84);
});

test('한쪽 골목이 닫히면 중앙 사선 대열은 반대쪽으로 귀가 인파를 보낸다', () => {
  const g = createInitialState();
  moveBarricadeBus(g, 'center_east');
  advance(g, 7);
  setSectorDoctrine(g, 'center', 'deflect');
  deploySquadToSector(g, 'center');
  const m = g.micro!;
  const a = m.agents[0];
  m.agents = [a];
  Object.assign(a, { x: 305, y: 330, kind: 'returnee', vx: 0, vy: 25, radius: 7 });
  advance(g, frame);
  expect(a.vx).toBeLessThan(0);
});

test('사선 대열 끝까지 도달한 인파가 실제 골목으로 빠져나간다', () => {
  const g = createInitialState();
  setSectorDoctrine(g, 'west', 'deflect');
  deploySquadToSector(g, 'west');
  const m = g.micro!;
  const a = m.agents[0];
  m.agents = [a];
  Object.assign(a, { x: 839, y: 337, kind: 'returnee', vx: 130, vy: 0 });
  advance(g, frame);
  expect(m.agents.includes(a)).toBeFalse();
});
