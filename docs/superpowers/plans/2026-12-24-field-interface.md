# 지휘 훈련 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 첫 훈련에서 화면의 현장 표식만 따라 소대를 지휘하고 네 명을 복귀시킬 수 있다.

**Architecture:** 훈련 선택은 Campaign, 판정은 Battle, 전장 지시는 TrainingView에서 관리한다. React 버튼과 Canvas 표식은 같은 좌표와 명령을 쓴다.

**Tech Stack:** React, TypeScript, Canvas, Effect, Bun

**Spec:** [세종로 지휘 훈련 화면](../specs/2026-12-24-field-interface-design.md)

## Global Constraints

- 전체 조감과 자동 교전, 단축키를 유지한다. 작전 단계는 100ms다.
- 훈련 01·02는 증원을 숨긴다. 채증과 공개는 04에서만 가능하다.
- 오프라인 단일 HTML과 웹 빌드가 같은 동작을 제공해야 한다.

## Review Focus

1. 선택한 과목과 Enter로 시작하는 과목이 일치한다.
2. 이미 선택한 4소대를 다시 선택하라고 지시하지 않는다.
3. 소대 지원과 구호소 호송은 별도의 명령이다. 정지 중 예약을 취소할 수 있다.
4. 증원과 채증은 올바른 소대에서만 가능하다. 92에서 호출할 때 경질을 확인한다.
5. 마지막 대원이 출구를 통과해도 구호소 도착 전에는 결과가 나오지 않는다.
6. 2.5D 조감에서 보이는 소대, 횡단보도, 구호소와 마우스 입력이 일치한다.
7. 훈련별 첫 무전과 현장 음성이 자막과 일치하고 음성을 끄거나 훈련을 바꿔도 이전 대사가 재생되지 않는다.

---

### Task 1: 훈련별 브리핑

**Files:** `game/campaign.ts`, `game/components/Title.tsx`, `game/training.ts`, `game/game.css`, `game/training-ui.test.tsx`

**Interfaces:** `Campaign.selectLesson(lesson: Lesson): void`, `Shell.lesson: Lesson`, `Campaign.train(id: Lesson): void`.

- [x] 선택 후 화면에 해당 목표가 나오며 Enter로 시작한 과목이 일치하는지 `expect(c.battle.session.game.training?.lesson).toBe(2)`로 확인한다.
- [x] `bun test game/training-ui.test.tsx`에서 실패를 확인한다.
- [x] 네 브리핑, 수업 선택과 키보드 시작을 연결하고 목록 복귀 시 현재 과목을 유지한다.
- [x] 같은 테스트와 `game/ui.test.tsx`를 통과한다.

### Task 2: 전장에서 지휘

**Files:** `game/App.tsx`, `game/components/{Training,Battlefield,CommandBar,SquadPanel,Panel}.tsx`, `game/{training-view,markers,support,hud}.ts`, `game/game.css`, `game/training-ui.test.tsx`.

**Interfaces:** `trainingView(c: Session, f: Focus, previous?: TrainingView)`, `Battle.escort(area: ExitSite)`, `Battle.record()`, `Battle.publish()`, `Battle.reinforce()`.

- [x] 01 첫 안내에 대한 `expect(hint).not.toContain('선택')`, 02 우회 예약과 취소, 03 합류, 04 현장 자격과 8초 채증 및 경질 확인을 추가한다.
- [x] `bun test game/training-ui.test.tsx`에서 기존 화면의 실패를 확인한다.
- [x] 하단 판을 제거하고 소대·명령·진행 상태를 분리한다. 구호소를 지도 좌표에 놓고 중앙 현장에서 채증한다. 현장 표식과 지시를 함께 갱신한다.
- [x] `bun test game/{training-ui.test.tsx,selection.test.ts,support-drill.test.ts,training.test.ts}`를 통과한다.

### Task 3: 구조 보고와 실행 검증

**Files:** `game/components/Training.tsx`, `game/game.css`, `game/training-ui.test.tsx`, `README.md`, `docs/play/training.md`.

**Interfaces:** `Debrief({client}: {client: Campaign})`, `Campaign.retry()`, `Campaign.front()`.

- [x] 02에서 다섯 명 복귀로 시작해 세 명이 동쪽으로 빠져나가는 결과를 확인한다. `expect(g.training?.home).toBe(8)`, `expect(report).toContain('동측 3명')`.
- [x] 먼저 테스트 실패를 확인한다. 종료 화면은 실제 경로, 실패 사유, 재시작과 다음 훈련을 표시한다.
- [x] `cd game && bun run typecheck && bun run build`, 루트의 `bun test`에서 실패가 없어야 한다.
- [x] Ego Lite에서 1024×600과 일반 PC 화면, 네 과목, 재시도와 단축키를 확인한다. 실행 안내와 화면을 갱신한다.

### 진행 중 추가된 전장과 음성 요청

- [x] `game/projection.ts`에서 시점과 역변환을 함께 구현한다. `game/city.ts`의 도로, 건물, 버스와 `game/scene.ts`의 대원을 같은 좌표로 그리고, `game/pointer.ts`를 통해 전장에서 직접 지휘한다.
- [x] 한국어 현장 무전을 다시 녹음하고 `game/drill-radio.ts`에서 음성 구간과 자막을 연결한다. 훈련용 녹음을 두 빌드에 함께 포함한다.
- [x] `bun test game/camera.test.ts game/drill-radio.test.ts`로 조감 좌표, 선택과 이동, 훈련별 무전, 음성 설정을 검증한다.
