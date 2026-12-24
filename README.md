# 서울 전선 이상 없다

**제1화 · 잠들지 않는 서울**

20시 53분 50초, 중앙 횡단보도가 뚫렸다. 4소대를 중앙에 붙일까, 다가오는 다음 행렬에 대비해 양쪽 출구부터 지킬까?

**[브라우저에서 바로 플레이](https://all-quiet-on-the-seoul-front.pages.dev/)** · [조작법](#지휘) · [배포 상태](docs/play/verification.md#cloudflare-pages-공개-검증) · [실행 검증](docs/play/verification.md)

![공개 버전에서 4소대가 2소대와 함께 중앙 횡단보도를 수복한 모습](docs/play/cloudflare-live.png)

## 배포 현황

| 항목 | 내용 |
| --- | --- |
| 웹 버전 | [all-quiet-on-the-seoul-front.pages.dev](https://all-quiet-on-the-seoul-front.pages.dev/) |
| 배포 상태 | **공개 완료** · 2026년 12월 24일 · [배포 커밋 `4633834`](https://github.com/babpulss/All-quiet-on-the-Seoul-front/commit/4633834d93bd4bc2f91a0bd1f81c3a503c3082eb) |
| 공개 범위 | 제1화 전체 · 한국어 음성 및 자막 · PC 브라우저 |
| 검증 | [테스트 158개 통과 · 타입 검사 통과 · 작전일지까지 완주](docs/play/verification.md#effect-실행-환경-확장) |
| 배포 방식 | `main` 소스를 빌드해 Cloudflare Pages에 직접 업로드 · [공개본 검증 결과](docs/play/verification.md#cloudflare-pages-공개-검증) |

## 첫 플레이

1. PC에서 [게임 열기](https://all-quiet-on-the-seoul-front.pages.dev/)를 눌러. 오프라인에서는 [빌드](#다시-빌드하기)로 만든 `Seoul-Front-Pilot.html`을 브라우저로 열면 돼.
2. **캠페인 시작**은 [당시 보도를 재구성한 도입부](docs/play/prologue.png) 52초와 상황 브리핑 29초를 거쳐 현장으로 이어져. **바로 지휘**로 시작하면 사거리에서 첫 명령을 기다려.
3. 처음엔 기동 4소대가 선택돼 있어. **B 중앙 횡단보도**를 눌러 봐. 먼저 도착한 대원이 방패를 붙이고, 힘이 모이면 두 소대가 함께 전진해. 구령과 반격은 자동이야.
4. 화면 위쪽의 **접근 시간**과 아래쪽의 **조직력**을 함께 봐. 다음 행렬이 도착하기 전에 지원을 보내고, 지친 소대는 후방으로 불러들여. 노란 옷 일행이 귀가할 땐 양옆 출구로 이어지는 길을 확인해.
5. **21시에 세 곳 중 두 곳 이상**을 지키면 임무 완수야. 모두 잃은 채 10초가 지나면 조기 종료돼. 기본 속도에서 작전은 최대 6분 10초야. 30초간 이어지는 신문과 회고 뒤에 [작전일지](docs/play/report.png)가 열려.

<details>
<summary>첫 판이 어렵다면</summary>

4소대를 B로 보내고, 중앙에 **일제 반격**이 뜰 때 3소대를 A로 보내 봐. C를 내주는 대신 A와 B에 두 소대씩 남겨 두는 방법이야.

조직력이 40 아래로 내려가면 숫자가 빨개져. [이 장면](docs/play/relief.png)에선 4소대가 중앙을 받치고 있고 2소대는 39까지 떨어졌어. `2` → `R`로 2소대를 복귀시켜. **재투입 가능**이 뜨면 `2` → `B`로 중앙에 다시 붙여. 마지막 45초에는 새로 교대하기 전에 남은 시간과 거점을 확인해.

</details>

## 지휘

네 소대와 세 거점을 계속 한 화면에서 봐. 소대를 선택하고 원하는 거점을 누르면 바로 출발해. 첫 명령을 내리면 작전 시간이 흐르기 시작해.

| 조작 | 효과 |
| --- | --- |
| `1` ~ `4` | 방패 1~3소대 또는 기동 4소대 선택. 대원, 부대 번호, 하단 카드도 클릭할 수 있어. |
| `A` · `B` · `C` | 서측 계단 · 중앙 횡단보도 · 동측 출구 지원. 이동 중에 목적지를 바꿀 수 있어. |
| `R` | 후방 복귀. 54명 중 40명이 돌아오면 조직력이 초당 5씩 회복돼. 0까지 떨어지면 강제로 복귀해. |
| `Space` · `Backspace` | 정지·재개 / 선택한 소대의 예약 취소. 정지 중에는 소대별 마지막 명령 하나와 공용 버스 지시 하나를 예약할 수 있어. |
| 우클릭 · 우클릭 드래그 | 도로에 직접 배치 / 폭 12~24로 대열 방향과 깊이 조절. 짧게 그을수록 뒤가 두꺼워져. |
| `F` | 공용 버스 한 대를 부르고 정차할 통로 선택. 출발 전까지 다시 눌러 취소할 수 있어. |
| `1×` · `2×` | 배속 전환. 내레이션과 무전은 원래 말하는 속도를 유지해. |
| `Esc` · `M` | 드래그나 정차 위치 선택 취소, 작전 메뉴 / 전체 음소거 |

횡단보도 폭 18열 가운데 9열 이상을 차지하고 상대보다 우세한 상태를 3초간 유지해야 거점이 넘어와. 전열이 선을 지나 더 멀리 밀고 가도 확보 상태는 유지돼. 대원이 모두 떠나면 즉시 잃어.

첫 거점 상실과 노란 옷 일행의 귀가 시작 때 자동으로 멈춰. **환경 설정**에서 자동 정지, 행렬 방향, 조명과 움직임, 음성만 끄기를 조절할 수 있어.

## Cloudflare Pages

`main`에 푸시한 뒤에는 아래 [빌드 순서](#다시-빌드하기)로 새 배포 파일을 만들어. Cloudflare Pages의 `all-quiet-on-the-seoul-front` 프로젝트에서 프로덕션 배포를 생성하면 웹 버전이 바뀌어.

[Direct Upload 안내](https://developers.cloudflare.com/pages/get-started/direct-upload/)에 따라 대시보드에서 `output/game/Seoul-Front-Cloudflare.zip`을 업로드할 수 있어. 명령줄에서 업로드할 때는 `output/game/cloudflare/` 폴더를 사용해. 서버 코드, API 키, 데이터베이스가 필요 없어.

ZIP 루트에 `index.html`과 `_headers`가 있어. `assets/`의 PNG와 MP3는 내용이 바뀌면 파일 이름도 바뀌어. 오프라인용 단일 HTML은 파일당 25 MiB 제한을 넘기 때문에 웹용으로 따로 나눴어.

로컬에서 웹 버전을 확인하려면 저장소 루트에서 다음 명령을 실행하고 브라우저로 [로컬 주소](http://127.0.0.1:5173/)를 열어.

```sh
uv run --no-project python -m http.server 5173 --bind 127.0.0.1 --directory output/game/cloudflare
```

## 다시 빌드하기

Git에서 처음 받은 경우 저장소 루트에서 아래 순서대로 실행해. Bun과 zip, unzip을 사용해. 생성한 HTML과 배포 ZIP은 로컬에 있어.

```sh
cd art/units
bun install --frozen-lockfile
bun run bake
bun run build
cd ../../game
bun install --frozen-lockfile
bun run typecheck
bun run build
cd ..
bun test
bun game/playcheck.ts
```

- `game/`에서 `bun run build`를 실행하면 React, Effect와 게임 코드를 오프라인 HTML과 Cloudflare Pages용 폴더 및 ZIP으로 묶어. 루트에서 `bun game/distribute.ts`를 실행해도 같아.
- `bun game/playcheck.ts`는 거점 고정 256판, 직접 배치 96판, 교대 지휘 96판을 비교해. `--full`을 붙이면 직접 배치를 1,152판으로 넓히고 버스 배치 1,024판과 화면 신호에 반응하는 192판도 실행해.
- 단일 HTML만 갱신할 때는 `bun game/pack.ts`를 실행해.
- 원본 시험판은 `prototype/`과 `Seoul-Front.html`에 그대로 있어.

## 화면과 게임 진행

- [App.tsx](game/App.tsx)와 [components/](game/components/)에서 React로 타이틀, 브리핑, 거점, 소대 카드, 명령판, 설정, 작전일지를 표시해. 전술 화면에서 버튼과 단축키는 같은 [Battle](game/battle.ts) 명령을 사용해.
- [Lifetime](game/lifetime.ts)이 실행 중인 Effect의 시계와 진단 환경을 유지해. [캠페인](game/campaign.ts)은 `FiberHandle`로 최신 시작 요청만 살려 둬. 도입부 로딩 중에 바로 지휘를 누르면 전장으로 넘어가.
- [오디오 캐시](game/audio-bank.ts)에서 다운로드와 디코딩을 공유해. 성공한 파일만 보관하고, 외부 파일은 실패하면 150ms 뒤 한 번 더 시도해. [거점별 접근음](game/sound.ts)은 `FiberMap`으로 관리해. 배속과 정지 상태가 바뀌면 남은 시간에 맞춰 재생해.
- [전황 전달](game/field-events.ts)은 한 작전마다 `PubSub`를 열어 무전·자막·작전일지에 같은 사건을 전달해. 다른 무전에 가린 첫 수복도 일지에 남아. [접근 무전](game/reports.ts)은 작전 시간으로 26틱 뒤에 전달해.
- [tactics.ts](game/tactics.ts)는 4틱마다 필요한 소대의 대열을 계산하고 행렬이 접근할 땐 거점을 선택해. 각 판단을 짧은 Effect Fiber로 실행하고 [commands.ts](game/commands.ts)의 큐가 입력과 판단 결과를 순서대로 반영해. 576명의 이동과 충돌은 같은 격자를 쓰기 때문에 한 스레드에서 순서대로 처리해.
- [hud.ts](game/hud.ts)에서 표시할 값만 추려. [useView](game/components/useView.ts)는 `useSyncExternalStore`로 변경을 구독해. 대원 좌표와 드래그 미리보기는 [Canvas](game/scene.ts)에 바로 그려.
- [Effect 도입 계획](docs/superpowers/plans/2026-12-24-effect.md) · [적용 범위와 규칙](docs/superpowers/specs/2026-12-24-effect.md) · [전환 전후 측정값](docs/play/verification.md#effect-도입-전후)

### 거리 지도 성능 비교

`game/`에서 `bun run bench`를 실행하고 출력된 로컬 주소를 열어. 1개·4개 소대의 거리 지도를 메인 스레드와 Worker에서 계산하고 9,600칸씩 검증해. **일반 환경**을 누르면 공유 메모리를 쓸 수 없는 경우도 비교할 수 있어. 끝나면 터미널에서 Ctrl+C로 서버를 종료해.

[Effect 확장 계획](docs/superpowers/plans/2026-12-24-effect-runtime.md) · [실행 환경과 전황 전달](docs/superpowers/specs/2026-12-24-effect-runtime.md) · [브라우저 실측](docs/play/verification.md#거리-지도-계산)

## 제작과 출처

- `game/world.ts`, `routing.ts`, `clash.ts`, `sim.ts`가 대원 216명과 참가자 360명의 이동과 교전을 0.1초마다 계산해. `controller.ts`가 정지와 배속을, `outcome.ts`가 결말과 사진 선정을 담당해.
- `game/scene.ts`, `street.ts`, `backdrop.ts`, `markers.ts`에서 픽셀 전장과 명령을 그려. [유닛 제작 코드](art/units/)에서 12종의 기본 3동작과 4종의 충돌 자세를 8방향, 12프레임으로 생성해. 빌드하면 `Seoul-Front-Units.html` 도감과 시트 40장 및 기준점을 담은 `output/units/Seoul-Front-Sprites.zip`이 생겨. 살수차는 도감에만 나와.
- `game/story.ts`, `film.ts`, `sound.ts`에 장면, 한국어 자막, 무전과 기사 출처를 정리했어. 도입부는 당시 보도를 참고해 사진과 중계 화면을 재구성했어. 여섯 배역의 목소리는 합성 음성이고 작전, 인물, 다음 날 신문은 창작이야.
- [교전 설계](docs/superpowers/specs/2026-12-23-crossing-design.md) · [단편 기획과 자료 목록](docs/superpowers/specs/2026-12-23-seoul-front-pilot-design.md) · [두 진영 편성](docs/superpowers/specs/2026-12-23-seoul-front-units-design.md) · [실제 집회 결과를 다룬 6월 11일 MBC 뉴스데스크](https://imnews.imbc.com/replay/2008/nwdesk/article/2176084_30609.html)
