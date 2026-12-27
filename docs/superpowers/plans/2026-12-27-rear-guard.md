# 끊어진 선 · 후방 경계 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 방패선 뒤에 들어온 사람을 곧바로 발견하고 경계, 밀기 또는 밀침 당사자 인계를 선택합니다.

**Architecture:** 게임 틱에서 방패선과 보행자 좌표를 비교합니다. 경계와 인계는 같은 대원의 이동을 잠시 대신하고 원래 목표를 보존합니다. React와 캔버스는 같은 상태를 표시합니다.

**Tech Stack:** Bun · TypeScript · React · Canvas 2D

**Spec:** [후방 경계와 현장 대응](../specs/2026-12-27-rear-guard-design.md)

## Global Constraints

- 20Hz, 36명, 기존 승리 및 연속 붕괴·누적 24명 패배를 유지합니다.
- 분리에는 실제 밀침, 직접 우클릭, 대원 두 명의 도착이 필요합니다. 외모·구호·단순 돌파는 무관합니다.
- 로컬 변경만 진행합니다. 기존 음성과 나머지 게임은 유지합니다.

## Review Focus

1. 틈이 다시 닫혀도 이미 통과한 사람의 표시를 유지합니다.
2. 경계를 해제하거나 명령을 바꾸면 자동 추격이 남지 않습니다.
3. 예약 취소·우드래그 시 오인 체포가 없어야 합니다.
4. 인계 중인 인원은 전체 명령이나 뒷줄 지지에 끌려가지 않습니다.
5. 양 연석에서 인계가 멈추거나 통과로 중복 집계되지 않습니다.

---

### Task 1. 돌파 감지와 경계

**Files:** `game/rts/{rear.ts,body.ts,sim.ts,flow.ts,push.ts,rear.test.ts}`

- [x] seed 1에서 `후방 경고가 이탈보다 이르고 틈이 닫혀도 유지됨`, `R 두 명만 접근하고 F 접촉 후 보행 이탈`, `명령 변경 시 해제`를 작성합니다.
- [x] `bun test game/rts/rear.test.ts`로 미구현 실패를 확인합니다.
- [x] `guard(g: Game, ids: number[]): number[]`로 경계를 전환하고 매 틱 방패선과 실제 위치에서 돌파자와 담당자를 갱신합니다. F가 닿았을 때에만 물러납니다.
- [x] 경계 미지정 시 기존 8.3초 통과와 24명 패배, 경계 시 담당자와 나머지 대원의 독립 동작을 확인합니다.

### Task 2. 밀침과 분리

**Files:** `game/rts/{custody.ts,rear.ts,body.ts,front.ts,flow.ts,sim.ts,push.ts,water.ts,custody.test.ts}`

- [x] `단순 통과 또는 한 명으로 체포 불가`, `두 명이 접근하고 걸어서 인계한 뒤 복귀`, `양 연석에서 통과 0명`, `인계 중 명령·지지 제외`를 작성합니다.
- [x] `bun test game/rts/custody.test.ts`에서 실패를 확인합니다.
- [x] `detain(g: Game, ids: number[], actor: Walker): string`은 거부 이유 또는 빈 문자열을 반환합니다. 밀침 동작을 한 사람만 대상으로 합니다. 접근 실패와 중단 시 실제 대원을 돌려보냅니다.
- [x] `bun test game/rts`로 체포 없이도 수복 가능한지 확인합니다.

### Task 3. 조작·화면·실행 검증

**Files:** `game/rts/{session.ts,controls.ts,session.test.ts,main.tsx,field.ts,style.css,build.ts,radio.ts,radio.test.ts,sound.ts,README.md}`

- [x] `Session.guard()`, 확대 후 대상 클릭, 드래그 및 정지 중 취소를 검증하는 테스트를 먼저 실행합니다. 아직 입력이 없어야 합니다.
- [x] R, 위험 행동 표식 우클릭, 경계·인계 표시, 조작법과 도움말을 연결합니다. 마우스 버튼을 누를 때의 대상과 놓을 때의 드래그 거리를 구분합니다. 실제 분리와 인계 때 기존 현장 무전을 한 번씩 재생합니다.
- [x] `cd game && bun run typecheck`, `game/node_modules/.bin/tsc -p lab/tsconfig.json`, `cd game && bun run build`, 이후 `bun test`가 모두 통과해야 합니다.
- [x] Ego Lite로 첫 배치에서 경계 → 분리 → 인계 → 복귀, 정지, 재시작과 밀기 대안을 확인합니다. 여러 배치에서 자동 재생을 비교합니다.
