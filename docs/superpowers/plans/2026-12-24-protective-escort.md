# 원형 보호와 현장 교전 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 우클릭으로 대원들을 감싸고 구호소까지 보호하며 04에서는 실제 사건에 개입할 수 있게 한다.

**Architecture:** 같은 120×80 거리의 점유 정보를 입력, 이동, 접촉, 구조 판정에 사용한다. 교전과 동행을 별도 모듈에서 계산하고 기존 명령 큐와 100ms 시계로 순서대로 갱신한다. 훈련 전용 변경을 시간제 작전과 분리한다.

**Tech Stack:** TypeScript, Bun, React, Effect, Canvas.

**Spec:** [구조와 교전](../specs/2026-12-24-protective-escort-design.md)

## Global Constraints

- 네 소대와 2.5D 고정 조감, 숫자키, 자동 교전과 우클릭 드래그를 유지한다.
- 기존 소대원 중 최대 16명을 보호에 쓴다. 같은 틱에 두 번 움직이거나 힘을 보탤 수 없다.
- 훈련 01을 시뮬레이션과 브라우저로 먼저 검증한다. 다음에 02~04까지 구현한다.
- 직접 구현하고 마지막에 독립 검토한다. 로컬 작업이며 브리핑 세 파일과 공개판은 그대로 둔다.

## Review Focus

1. 횡단보도 안에서 그은 선의 하단이 군중 뒤여도 좁은 차도 틈으로 새지 않는다.
2. 구조 대상 위에서 선을 그으면 보호 명령이 발동하지 않는다.
3. 인계하는 소대가 도착하기 전에 보호를 중복 집계하지 않는다.
4. 먼저 출구를 지난 사람은 후미의 경로 변경에 영향받지 않는다.
5. 사건 해소·명령 취소 후 남은 확인으로 경질되지 않는다.

---

### Task 1: 전열과 우클릭 배치

**Files:** 새 `game/contact.ts`, `game/deployment.ts`, `game/contact.test.ts`. 변경 `game/world.ts`, `game/training.ts`, `game/routing.ts`, `game/sim.ts`, `game/clash.ts`, `game/controller.ts`, `game/markers.ts`, `game/scene.ts`.

**Interfaces:** `resolveLine(g: Game, line: Line): Line | null`, `fieldContact(g: Game): void`. 훈련의 실제 위치와 방향을 입력으로 쓴다.

- [x] `contact.test.ts`에 초기 후방 인원, 양 끝이 횡단보도인 드래그, 측면·사선 접촉과 점유 검사를 추가한다. `expect(throughGap.size).toBe(0)`, `expect(reactions).toBeGreaterThan(0)`.
- [x] `bun test game/contact.test.ts`의 실패를 재현한다.
- [x] 미리보기와 발령 모두에서 전열 앞에 선을 맞춘다. 통로와 재탐색에 같은 제한을 둔다. 합창 참가자는 훈련에 생성하지 않는다.
- [x] 기존 정면 교전 외 인접을 검사해 몸 방향과 밀림을 반영한다. 양쪽이 막혔을 때 빈자리로 물러나거나 지지한다.
- [x] `bun test game/{contact,clash,camera,selection}.test.ts` 전체 통과를 확인한다.

### Task 2: 훈련 01의 보호와 이동

**Files:** 새 `game/protection.ts`, `game/protection.test.ts`, `game/passage.ts`, `game/shelters.ts`. 변경 `game/{rescue,training,sim,controller,tactics,routing,training-view,battle,pointer,campaign,markers,hud,scene}.ts`, `game/components/{FieldOrders,FieldCommand,Panel,SquadPanel,Training}.tsx`, `game/training.css`, `game/{training,camera}.test.ts`, `game/training-ui.test.tsx`.

**Interfaces:** `Battle.protect(): void`, `protectionStep(g: Game): void`, `{kind:'protect',squad:number}`. 소대와 구조 대상은 기존 ID를 쓴다.

- [x] `protection.test.ts`에 중앙 확보만으로 호송 불가, 한 명 미합류, 보호·인계·이탈과 후미 대기를 넣는다. `expect(g.end).toBe('rescued')`, `expect(t.home).toBe(4)`는 실제 동행 후에만 성립한다.
- [x] `bun test game/protection.test.ts`로 실패를 확인하고, 보호 명령과 실제 동행 대열·결속을 연결한다.
- [x] 우클릭·G·현장 버튼과 예약·취소를 통합한다. `camera.test.ts`에서 드래그는 보호를 시작하지 않고, `training-ui.test.tsx`에서 ‘보호 4/4’ 이전에는 구호소가 꺼져 있는지 검사한다.
- [x] `cd game && bun run typecheck && bun run build`와 루트 `bun test game/{contact,protection,training,camera}.test.ts game/training-ui.test.tsx`가 통과해야 한다.
- [x] Ego Lite에서 01을 실제 우클릭과 서측 구호소 클릭으로 완주하고 원형 진입·동행·도착 화면을 확인한다. 이 관문 다음에만 02~04를 변경한다.

### Task 3: 나머지 과목과 선택적 개입

**Files:** 새 `game/incident.ts`, `game/incident.test.ts`. 변경 `game/{protection,rescue,training,sim,routing,training-view,battle,support,scene,markers,controller}.ts`, `game/components/{FieldOrders,Training,Panel,FieldCommand}.tsx`, `game/training.css`, `game/{training,support-drill}.test.ts`, `game/training-ui.test.tsx`.

**Interfaces:** `incidentStep(g: Game): void`, `Battle.intervene(): void`. 보호와 사건은 담당 대원 ID로 중복 참여를 막는다.

- [x] 02의 분기 복귀, 03의 합류, 04의 공개·개입·취소 재생을 추가한다. `expect(t.home).toBe(8)`, `expect(t.attention).toBe(67)`, `expect(g.end).toBe('dismissed')`를 각각 검증한다.
- [x] `bun test game/{incident,training,support-drill}.test.ts`에서 기존 동행 부재를 확인한다.
- [x] 02~04에 동행을 적용하고 출구를 넘은 인원을 별도로 보호한다. 04에서 개입·인계·복귀·보고, 주목도 확인과 만료를 연결한다.
- [x] `cd game && bun run typecheck && bun run build` 후 루트 `bun test` 전체 통과를 확인한다.
- [x] Ego Lite에서 남은 세 과목, 04의 두 선택과 작은 해상도를 확인한다. `README.md`, `docs/play/training.md`와 훈련 스크린샷에 결과를 남긴다. 독립 검토 결과를 반영하고 마지막으로 전체 검사를 반복한다.
