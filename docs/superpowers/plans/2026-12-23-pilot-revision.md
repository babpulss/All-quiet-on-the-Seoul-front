# 세종로 단편 교전 개선 작업

[교전 수정안](../specs/2026-12-23-crossing-design.md)과 [단편 설계안](../specs/2026-12-23-seoul-front-pilot-design.md)의 방어와 수복, 인물 동작, 음성을 다시 다룬다. 플레이어가 밀리는 전선을 직접 되찾는 순간을 첫 교전에서 볼 수 있어야 한다. 직접 구현하고 마지막에 독립 검토한다.

## 유지할 범위와 선택

한 편, 웹 브라우저, Bun과 TypeScript, Canvas 2D, 사거리와 네 소대, 전술 정지, 21시 교대, 노란 옷과 다음 날 기사. 실화 자료와 가상 작전을 구분한다. 활극은 극중 연출과 가상 물리로 만든다.

지휘관은 배치와 교대에 집중한다. 밀고 당기기는 대원들이 수행한다. 네 소대 전체 조감으로 고정한다. 별도 장르나 새 캠페인을 추가하지 않는다.

## 직접 구현할 순서

- [x] `game/world.ts`의 네 소대에 지원 목적지를 두고 `game/sim.ts`에서 `order(g,{kind:'support',squad:3,area:1})`을 받는다. `game/controller.ts`에서 마지막 이동 하나를 대기시킨다. `game/controller.test.ts`에서 `expect(c.pending[3]?.area).toBe(1)`에 해당하는 마지막 목적지, 취소, 이동 중 변경을 확인한다.
- [x] `game/routing.ts`의 `press`를 실제 빈자리까지 따라간 뒤 한 걸음씩 이어 움직이게 한다. `game/clash.test.ts`에서 3열이 함께 움직이고 벽과 귀가자 앞에서는 앞줄도 멈추는지 확인한다.
- [x] `game/clash.ts`의 `clash(g:Game):void`는 움직이는 행렬, 도착한 지원, 방패 열의 압력, 반격과 원위치 복귀를 갱신한다. 속도가 달라도 같은 시점에서 `expect(a.game.people.map(p=>p.cell)).toEqual(b.game.people.map(p=>p.cell))`이어야 한다. 첫 거점 수복 전후의 행렬 위치와 전열을 비교한다.
- [x] 실제로 넘어온 열을 세어 절반 이상이 3초를 지켜야 소유가 바뀌게 한다. `bun test game/sim.test.ts game/clash.test.ts game/run.test.ts`로 고정 배치 실패, 다른 승리 경로, 조기 종료, 방송차와 버스 점유, 귀가와 구호 장면을 검증한다.
- [x] `art/units/motion.ts`, `actors.ts`, `bake.ts`, `sprites.ts`에서 방패를 몸으로 받치는 자세와 밀려나는 자세를 굽는다. 새 동작에서 발과 무릎, 팔과 방패, 모서리 잘림을 검사한다. `cd art/units && bun run bake && bun run build` 후 게임에 연결한다.
- [x] `game/scene.ts`와 `game/hud.ts`에서 각 소대 단추와 노면에 이동, 압박, 연대, 반격을 그린다. `game/sound.ts`에서 충돌 시점으로부터 거꾸로 접근음을 맞춘다. 브라우저에서 음성만 끈 상태도 점검한다.
- [x] `game/main.ts`, `index.html`, `game.css`에 클릭과 숫자 선택, 구역에 지원, 교대와 복귀를 연결한다. `game/projection.ts`의 포인터 좌표가 화면 크기가 바뀌어도 표시된 위치와 맞는지 확인한다. 접근 안내가 사라진 뒤에도 키 없이 플레이할 수 있어야 한다.

## 검증 순서

- [x] `game/release.test.ts`에 한국어 발화와 자막 구간, 두 배속의 무전 간격, 현장음에 관한 검사를 쓴다. 옛 녹음의 불일치를 확인하고 `game/story.ts`, `film.ts`, `sound.ts`, `pack.ts`, `media/audio`에 새 연기와 효과를 연결한다. `bun test game/release.test.ts`로 확인한다.
- [x] `game/clash.test.ts`에서 같은 첫 충돌을 무대응, 늦은 지원, 방어, 반격으로 비교한다. 앞사람의 발이 움직이지 않았는데 뒤에서 뚫고 가는 경우, 후방 공간이 없는 경우, 귀가하는 사람이 섞인 경우도 확인한다. `world.ts`, `routing.ts`, `clash.ts`, `sim.ts`에서 실제 위치만 한 칸씩 이어 움직인다.
- [x] `game/run.test.ts`에서 중앙 고정 후 Q 반복, 예비대 위치를 바꾼 자동 반격, 열고 닫은 귀갓길의 결과를 비교한다. `controller.test.ts`에서 정지와 배속이 결과에 미치는 영향을 확인한다.
- [x] `game/main.ts`, `scene.ts`, `hud.ts`, `projection.ts`, `index.html`, `game.css`에 첫 교전 전체 조감, 방패와 깃발, 충격과 뒤로 쏠리는 앞줄, 위치별 경보와 구령을 연결한다. 화면을 고정하고 동작 줄이기를 존중한다. 배속, 정지, 다시 시작에서 효과와 안내가 남지 않는지 확인한다.
- [x] `bun game/distribute.ts`, `bun test`, 엄격한 타입 검사와 Ego Lite 브라우저 플레이로 검증하고 설명서와 캡처를 갱신한다. 개인 녹음 원본과 제작용 파일이 패키지에 섞이지 않도록 확인한다.
