# 서울 전선 이상 없다 · Effect 확장 Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Track each step with a checkbox.

**Goal** 실행 환경을 보존하고 중단과 전황 전달을 분리한다. 실제 거리 지도 계산으로 병렬화의 효과를 확인한다.

**Architecture** Scope별 작업은 Lifetime에서 관리한다. 시작은 FiberHandle, 거점별 접근음은 FiberMap, 전황은 작전별 PubSub를 사용한다. 진단과 Worker 실험은 게임 번들에서 제외한다.

**Tech Stack** React, Bun, TypeScript, Effect 4.2.2, Web Audio, Web Worker

**Spec** [실행 환경과 전황 전달](../specs/2026-12-24-effect-runtime.md)

## Global Constraints

- 오프라인 HTML과 Cloudflare Pages ZIP을 모두 지원한다. 설치된 패키지를 사용한다.
- 전장과 교전 순서, 음성 길이, 키와 마우스 입력, 자동 정지와 재도전 동작을 유지한다.
- 기존 로컬 브랜치의 수정 내용을 보존한다. 커밋과 외부 배포는 범위에서 제외한다.

## Review Focus

- 비동기 작업에서 호출자의 가상 시계와 감독자가 끊기지 않는다.
- 먼저 시작한 화면이 나중에 열린 전장을 덮지 않는다. 특정 거점의 변경이 다른 거점의 접근음에 영향을 주지 않는다.
- 한 파일의 모든 대기자가 사라져도 다음 장면이 로딩을 공유한다. 실패는 다시 시도할 수 있다.
- 같은 틱에 들어오는 사건과 음성 우선순위가 달라도 기록이 보존된다. 재시작하면 이전 작업이 남지 않는다.
- Worker 결과는 기존 계산과 모든 칸이 같다. 실험용 브라우저 설정은 배포 설정을 바꾸지 않는다.

### Task 1: 실행 환경 보존

**Files** `game/lifetime.ts`, `game/lifetime.test.ts`, `game/campaign.ts`

- [x] 현재 구현에서 상위 Effect의 시계·서비스를 못 읽는 테스트를 재현한다.
- [x] `Lifetime.runSync`로 현재 또는 생성 시점의 Context와 소유 Scope를 공급한다. DOM 이벤트에는 Scope의 취소 신호를 사용한다.
- [x] `bun test ./game/lifetime.test.ts ./game/ui.test.tsx`로 콜백 진입과 종료를 확인한다.

### Task 2: 시작·음향 작업과 오디오 공유

**Files** `game/campaign.ts`, `game/sound.ts`, `game/audio-bank.ts`, `game/ui.test.tsx`, `game/audio-bank.test.ts`, `game/release.test.ts`

- [x] 준비 중 바로 지휘 재선택, 다른 거점과 독립적인 접근음 중단, 대기자 교체를 테스트한다.
- [x] 시작 대기를 FiberHandle로, 접근음은 거점 번호별 FiberMap으로 교체한다. 동기 화면 갱신 중 요청이 교체되는 경우도 차단한다.
- [x] `Cache.makeWith`의 실패 보존 시간을 0으로 둔다. 다운로드 수명은 컨텍스트에 귀속하고 `Effect.retry`와 `Schedule.spaced`로 재시도한다.
- [x] `bun test ./game/audio-bank.test.ts ./game/ui.test.tsx ./game/release.test.ts`를 통과한다.

### Task 3: 작전별 전황 전달

**Files** `game/field-events.ts`, `game/battle.ts`, `game/outcome.ts`, `game/battle.test.ts`, `game/world.ts`, `game/hud.ts`, `game/film.ts`, `game/campaign.ts`

- [x] 한 틱에 사건이 겹칠 때 무전, 자막, 첫 보고가 누락되지 않는지 검사한다.
- [x] 판단은 한 번만 하고 PubSub의 각 구독에서 같은 틱에 소비한다. 종료 시 구독과 지연 보고를 폐기한다.
- [x] `bun test ./game/battle.test.ts ./game/sim.test.ts ./game/ui.test.tsx`로 자동 정지·예약·재시작을 확인한다.

### Task 4: 가상 시계와 종료 진단

**Files** `game/audio-bank.test.ts`, `game/lifetime.test.ts`, `game/battle.test.ts`

- [x] 기존 5초 대기 테스트를 TestClock으로 바꿔 4,999ms와 5,000ms를 구분한다. 재시도도 149ms와 150ms로 나눠 검증한다.
- [x] FiberDiagnostics로 재시작과 장면 종료에 걸친 대기 수와 처리되지 않은 결함을 검사한다.
- [x] `bun test ./game/audio-bank.test.ts ./game/lifetime.test.ts ./game/battle.test.ts`를 통과한다.

### Task 5: Worker와 공유 메모리 비교

**Files** `game/bench/`, `game/routing.ts`, `game/package.json`, `README.md`, `docs/play/verification.md`

- [x] 실제 이동 경로의 입력을 사용해 거리 지도 검증을 작성한다. 한 칸이라도 다르면 측정에 실패해야 한다.
- [x] 메인 스레드와 Worker에서 같은 함수를 호출한다. 일반 전송과 공유 버퍼를 나누고 단일 요청과 네 소대 묶음을 비교한다. 같은 틱에 여러 소대가 실제로 경로를 다시 찾는 빈도와 입력 의존성도 확인한다.
- [x] `bun test ./game/bench ./game/run.test.ts`와 Ego Lite에서 지원·미지원 환경을 확인하고 채택 근거를 기록한다.

## Release checks

- [x] 타입 검사, 빌드, 전체 테스트, `bun game/playcheck.ts --full`, 전환 전후 재생 기록 비교를 통과한다.
- [x] 오프라인 바로 지휘와 재시작, 로컬 ZIP의 자동 정지·재개·완주 및 작전일지를 확인한다.
- [x] 독립 검토에서 확인한 문제를 회귀 테스트로 검증하고 실측 결과와 산출물을 기록한다.
