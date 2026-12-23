# 서울 전선 이상 없다 · 유닛 외형과 동작 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 첫 임무의 12개 역할을 여덟 방향에서 움직여 보고, 같은 프레임으로 단편 한 편을 완주한다. 오프라인 HTML, 맥 앱, Cloudflare Pages 전용 배포본을 만든다.

**Architecture:** 원본 관절 동작과 장비 형상을 비스듬한 직교 시점으로 투영해 픽셀로 그린다. 게임 판정과 독립된 스프라이트를 로컬 HTML과 PNG 꾸러미에서 함께 쓴다.

**Tech Stack:** Bun, TypeScript, PNG, Canvas 2D. 파일 경로는 따로 표시하지 않으면 `art/units/` 기준.

**Spec:** [유닛 보충안 01](../specs/2026-12-23-seoul-front-units-design.md), [단편 v1.1 8절](../specs/2026-12-23-seoul-front-pilot-design.md)

## Global Constraints

- 1·2·3소대는 방패, 4소대는 기동. 전경버스 공용 1대. 살수차는 지원 후보로 표기한다.
- 비접촉 이동 속도 1.2배, 기동소대 준비 1초, 지휘관 재정렬 3초, 작전 경과 03:40에 노란 옷이 먼저 돌아선다.
- 인물 9종·차량 3종. 첫 임무의 216명·360명은 편성 수치다. 동작을 읽는 데 필요한 인물만 시연한다.
- 원래 게임 파일은 보존한다. 사용자 동의로 로컬 Git을 초기화한 후 pilot/seoul-front에서 단계별로 작업한다.

## Review Focus

1. 뒷모습에서 장비가 몸을 뚫거나 깃발과 차량 양끝이 잘리지 않아야 한다.
2. 정지 동작은 발밑이 고정돼야 한다. 동작 중간이나 끝을 선택해도 프레임이 튀지 않아야 한다.
3. 차량과 인물 사이를 연속으로 바꿀 때 늦게 읽힌 이전 동작이 남지 않아야 한다.
4. 동작 줄이기 설정과 일시정지에서 정지한 채 방향과 프레임을 바꿀 수 있어야 한다.
5. 인터넷이 끊긴 파일 실행과 좁은 화면에서도 선택한 역할과 재생 상태를 알아볼 수 있어야 한다.

---

### Task 1: 12개 역할의 시간과 방향

**Files:** `catalog.ts`, `motion.ts`, `motion.test.ts`, `package.json`, `bun.lock`
**Interfaces:** `units: Unit[]`, `sample(ms: number, duration: number): number`, `pose(id: string, clip: Clip, phase: number): Pose`. Clip은 idle, move, act. 방향은 북쪽부터 시계 방향.

- [x] `motion.test.ts`에 `expect(units).toHaveLength(12)`, `expect(sample(3000,3000)).toBe(0)`과 기동 준비·재정렬·귀가·보행 접지 검사를 넣는다.
- [x] `bun test motion.test.ts`에서 원본 모듈이 없어 실패하는지 확인한다.
- [x] 역할, 문구, 시간, 반복 주기, 관절과 소품의 위치를 정의한다. 걷는 다리와 반대쪽 어깨를 엇갈리게 한다.
- [x] 같은 테스트에서 모두 통과한다.

### Task 2: 투명 스프라이트와 동작별 시트

**Files:** `draw.ts`, `actors.ts`, `vehicles.ts`, `bake.ts`, `sheets.test.ts`, `../../output/units/sprites/`
**Interfaces:** `render(id: string, clip: Clip, direction: number, frame: number): Uint8Array`는 투명 RGBA 한 칸을 돌려준다. `manifest.json`에 셀 크기와 기준점, 파일, 프레임 시간, 방향을 기록한다.

- [x] `sheets.test.ts`에 `expect(sheets).toHaveLength(36)`, 모든 셀의 여백·비어 있는 셀·동작 변화·기준점 검사를 추가한다.
- [x] `bun test sheets.test.ts`가 산출물 부재로 실패하는지 확인한다.
- [x] 인물과 차량의 앞·옆·뒤를 다른 입체 형상으로 그린다. 12열은 시간, 8행은 방향으로 통일하고 역할별 독립 작업은 병렬로 실행한다.
- [x] `bun run bake && bun test` 후 3,456칸을 확인하고 조명·손과 소품·바퀴·대형 차이를 확대해 본다.

### Task 3: 오프라인 동작 도감과 전달본

**Files:** `viewer.html`, `viewer.ts`, `viewer.css`, `build.ts`, `viewer.test.ts`, `README.md`, `../../Seoul-Front-Units.html`, `../../output/units/Seoul-Front-Sprites.zip`
**Interfaces:** 시트와 명세를 한 HTML에 넣고 도감에서 선택한 칸을 실제 PNG와 같은 방식으로 그린다. ZIP에는 PNG와 명세, 사용법을 담는다.

- [x] `viewer.test.ts`에 `expect(embeddedSheetCount).toBe(36)`과 외부 요청 부재·파일 무결성 검사를 추가한다.
- [x] `bun test viewer.test.ts`가 빌드 결과 부재로 실패하는지 확인한다.
- [x] 양쪽 여섯 역할, 세 동작, 여덟 방향, 재생·정지·프레임 탐색을 연결한다. 동작의 맥락을 읽을 짧은 비교 장면을 담는다.
- [x] `bun run build && bun test`와 `unzip -t ../../output/units/Seoul-Front-Sprites.zip`을 통과한다.
- [x] Ego Lite에서 로컬 파일, 역할 연속 전환, 멈춘 채 방향 전환과 마지막 프레임, 동작 줄이기, 좁은 폭, 키보드 조작을 검사한다.

### Task 4: 단편 전체의 실제 판정과 재생

**Files:** 저장소 루트 `game/{world,sim,outcome,controller}.ts`, `game/{sim,controller}.test.ts`
**Interfaces:** `newGame(): Game`, `step(game: Game)`는 1회당 0.1초의 고정 판정, `order(game: Game, command: Command)`, `summary(game: Game)`. 120×80 사거리와 실제 인물 좌표를 화면과 공유한다.

- [x] 216명과 360명, 개별 이동, 소대의 명령 교체와 취소, 혼잡·조직력·교대와 소유권 전환, 03:40 귀가, 버스, 결과 우선순위와 시간 경계를 고정하는 테스트를 쓴다.
- [x] `bun test game`에서 아직 없는 동작을 확인한다.
- [x] 구역 판정은 6명 이상·3명 차이·3초, 전원 이탈은 즉시 상실, 10초 연속 전부 상실 또는 370초에 종료한다. 시나리오·입력·일시정지·배속은 판정과 구분한다.
- [x] 9.9초와 10초, 예약 중 정지, 동일 입력 재현, 수복, 두 가지 승리 배치와 패배, 실제 출구 도착 수, 사건 사진 시각을 `bun test game`에서 비교한다.

### Task 5: 프롤로그부터 결과 신문까지

**Files:** 루트 `game/{index.html,game.css,main.ts,scene.ts,story.ts,sound.ts,pack.ts,release.test.ts,media/}`, `Seoul-Front-Pilot.html`
**Interfaces:** 사용자 입력 → 단편 진행 상태 → 이벤트별 프레임·음향. 75초 프롤로그와 45초 브리핑, 실시간 지휘, 30초 엔딩과 작전일지를 연결한다.

- [x] 빌드 전 이야기의 시각, 음성과 자막 대응, 조작, 일시정지와 재시작, HTML의 독립 실행 검사를 작성하고 실패를 확인한다.
- [x] 재구성 장면, 날짜별 자료, 지도와 대열, 귀갓길과 현장 무전, 촬영 순간의 실제 화면, 마지막 기록 출처를 구현한다. 화면 너비가 달라져도 바닥 좌표와 명령이 일치해야 한다.
- [x] `bun game/pack.ts && bun test`와 Ego Lite로 시작부터 첫 명령, 승패와 다음 날 신문, 일지, 재도전까지 확인한다. 무음과 창 전환도 검증한다.

### Task 6: 실행본과 배포 묶음

**Files:** 루트 `game/mac/`, `game/distribute.ts`, `game/distribute.test.ts`, `README.md`, `output/game/`
**Interfaces:** 동일한 본편을 실행하는 맥 앱과 정적 파일. Cloudflare Pages용 ZIP의 루트에 index.html을 둔다.

- [x] ZIP 생성 전 검사에서 루트 문서·크기·개수·참조 파일·누락 오류를 검출한다.
- [x] 로컬 번들을 읽는 Swift 앱과 분리된 정적 파일을 만든다. 비공개 원본이나 개발용 파일을 포함하지 않는다. 외부 배포는 하지 않는다.
- [x] `bun game/distribute.ts && bun test`, 서명·번들 확인, 압축 무결성, 로컬 HTTP에서 브라우저 완주, 성능과 독립 검토를 수행한다. [결과와 재현 조건](../../play/verification.md)
