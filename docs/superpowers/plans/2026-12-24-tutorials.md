# 서울 전선 이상 없다 · 지휘 훈련 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 본편에 앞서 지휘·구조, 후미 우회, 증원, 채증을 네 번의 독립 실습으로 익힌다.

**Architecture:** 훈련별 시작 배치와 목표를 데이터로 두고 기존 이동·충돌·점유·명령 처리를 함께 쓴다. 실습 설명은 전장 상태를 읽고 그때 필요한 한 줄만 고른다. 기존 캠페인은 보관 브랜치에 남기고 main 타이틀에서는 훈련을 시작한다.

**Tech Stack:** Bun, TypeScript, React, Canvas 2D, Effect, Ego Lite

**Spec:** [구조 RTS와 훈련 우선순위](../specs/2026-12-24-rescue-rts-design.md)

## Global Constraints

- 전체 조감, 자동 교전, 소대 번호 1~4와 A·B·C, 100ms 작전 단계, 1×·2×와 전술 정지.
- 승패는 훈련 목표와 구조 여부, 결속 또는 경질로 결정한다. 교대 시각 판정은 기존 작전에만 남긴다.
- 명령조 지시, 보고체 무전. 소리를 끄고도 완주한다. PC 브라우저와 오프라인 HTML을 검증한다.
- 시연 범위를 네 실습으로 넓혔다. 신규 본편·공개 배포는 이번 작업에 넣지 않는다.

## Review Focus

1. 숫자패드와 Shift, 드래그 취소, 브라우저 조합 키를 잘못된 명령으로 처리하지 않는다.
2. 복수 배치의 일부만 가능하면 전체를 거절한다. 정지 중 다시 지시하고 취소할 수 있다.
3. 서측을 미리 열거나 뒤늦게 수복해도 마지막 대원이 실제로 도착할 때만 완수한다.
4. 경질 직전 중복 호출, 정지, 채증 도중 이동, 같은 자료 재사용으로 비용이나 보상이 새지 않는다.
5. 훈련 도중 재시작하거나 다른 훈련으로 건너뛰어도 이전 작전의 무전·비용·선택이 돌아오지 않는다.

---

### Task 1: 복수 선택과 지시

**Files:** `game/selection.ts`, `campaign.ts`, `battle.ts`, `pointer.ts`, `controller.ts`, `markers.ts`, `scene.ts`, `hud.ts`, `components/{SquadPanel,CommandBar,Battlefield}.tsx`, `selection.test.ts` (이하 game 기준).

**Interfaces:** `squadKey(code: string): number | undefined`, `Battle.pick(id: number, toggle?: boolean): void`, `Battle.select(ids: number[], toggle?: boolean): void`, `Battle.place(line: Line): void`, `Battle.rest(): void`. 선택 대표 번호는 기존 `focus.selected`를 쓴다.

- [x] `selection.test.ts`에 숫자열·패드와 다중 예약 실패를 먼저 재현한다. `expect(c.battle.focus.selected).toBe(3)`, `expect(squadKey('Digit5')).toBeUndefined()`, `expect(b.session.queue.size).toBe(0)`을 확인한다.
- [x] `bun test game/selection.test.ts`에서 미구현 실패를 확인한다.
- [x] Shift 토글, 좌측 상자, 우측 대열을 구별한다. 54명씩 어긋나지 않는 줄로 나누고 사전 검증 후 같은 명령 큐에서 적용한다. 포인터 취소와 선택 표시를 연결한다.
- [x] `bun test game/{selection,battle,hud,controller}.test.ts`에서 정지·재개와 거절, 한 소대의 기존 행동까지 통과한다.

### Task 2: 구조와 경로

**Files:** `training.ts`, `rescue.ts`, `world.ts`, `routing.ts`, `sim.ts`, `clash.ts`, `controller.ts`, `training.test.ts`.

**Interfaces:** `type Lesson = 0 | 1 | 2 | 3`, `trainingGame(id: Lesson): Game`, `rescueStep(g: Game): void`, `Battle.escort(site: 0 | 2): void`. 명령·이동은 동일한 게임 시간을 따른다.

- [x] `training.test.ts`에 미리 열기, 뒤늦은 수복, 우회, 무대응을 재생한다. `expect(g.end).toBe('rescued')`, `expect(g.training?.home).toBe(4)`, `expect(idle.end).toBe('isolated')`를 확인한다.
- [x] `bun test game/training.test.ts`에서 새 작전 부재로 실패하는지 확인한다.
- [x] 실제 도로의 점유 칸을 쓰는 구조자를 추가한다. 첫 훈련은 중앙 네 명을 서측으로, 두 번째는 먼저 빠진 다섯 명과 후미 세 명을 두 출구로 나눈다. 이미 지난 거점은 역방향 재진입 때만 다시 검사한다.
- [x] 같은 입력을 1×·2×로 재생해 종료 시각, 위치, 인원과 충돌 여부를 대조한다. `bun test game/{training,run,clash}.test.ts`를 통과한다.

### Task 3: 증원과 채증

**Files:** `support.ts`, `training.ts`, `sim.ts`, `clash.ts`, `battle.ts`, `campaign.ts`, `support-drill.test.ts`.

**Interfaces:** `Battle.reinforce(): void`, `Battle.record(): void`, `Battle.publish(): void`. 지원은 소대별 한 분대, 대상은 선택한 한 소대다.

- [x] `support-drill.test.ts`에 `expect(t.attention).toBe(76)`, `expect(t.attention).toBe(67)`, `expect(g.end).toBe('dismissed')`를 각 상황에서 검증한다.
- [x] `bun test game/support-drill.test.ts`에서 미구현 실패를 확인한다.
- [x] +16 호출, 호출 후 60·80·100 경계, 4초·10초 지연, 도착 인원과 철수, 8초 채증과 이동 시 취소, 공개 −25를 구현한다. 훈련 4는 중앙 구조 보도 한 건으로 제한한다.
- [x] 정지·중복·철수와 재호출·취소·재공개·경질 확인을 포함해 `bun test game/{training,support-drill}.test.ts`를 통과한다.

### Task 4: 훈련 진입부터 재도전까지

**Files:** `components/Training.tsx`, `components/{Title,Battlefield,CommandBar,Panel}.tsx`, `campaign.ts`, `App.tsx`, `game.css`, `hud.ts`, `markers.ts`, `battle.ts`, `training-ui.test.tsx`.

**Interfaces:** `Campaign.train(id: Lesson): void`, `Campaign.retry(): void`. 전투 화면의 훈련 목표와 지시, 완료 화면과 다음 훈련 선택을 제공한다.

- [x] 초기·이동·호송·완료·실패 화면 테스트에 `expect(html).toContain('지휘 훈련')`, `expect(html).not.toContain('21시까지')`를 넣는다.
- [x] `bun test game/training-ui.test.tsx`에서 화면 부재를 확인한다.
- [x] 훈련 목록, 목표, 경로·구호소·결속 표시, 즉시 재시도와 다음 실습을 연결한다. 전장과 결과에 이전 작전의 시계·브리핑·무전이 섞이지 않게 한다.
- [x] 전환과 초기화 검증 후 `bun test`, game에서 `bun run typecheck`, `bun run build`가 성공하는지 확인한다. Ego Lite에서 첫 명령, 복수 선택, 실습 완주, 경질과 다시 시작을 점검한다. 기존 작전은 회귀 테스트로 점검한다.
- [x] 전체 변경을 독립 검토하고 발견한 문제를 재현·수정한다. 로컬 결과와 테스트 결과를 기록한다.

[실행 검증과 화면](../../play/training.md)
