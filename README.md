# 서울 전선 이상 없다

**[본편 바로 플레이](https://all-quiet-on-the-seoul-front.pages.dev/)** · **[끊어진 선 · 분대 RTS](https://all-quiet-on-the-seoul-front.pages.dev/rts/)** · **[세종로 실험실 네 편](https://all-quiet-on-the-seoul-front.pages.dev/lab/)** · PC 브라우저

고립된 대원을 직접 감싸고 구호소까지 호송해. 현장에 남은 소대로 거점을 지키고 교대 때까지 귀갓길을 열어 둬.

**통합 작전 → 바로 지휘**를 누르면 세종로에서 시작해. [플레이 검증](docs/play/operation.md) · [작전 결과](docs/play/operation-result.png)

| 첫 화면 | 임무 |
| --- | --- |
| 기초 훈련 | 01~04를 골라 연습해. **단계 안내**를 끄면 상황 경고만 남아. |
| 통합 작전 · 교대 전야 | 6분 10초 안에 4명 구조와 중앙 기록 공개를 마치고, 밤 아홉 시에 거점 두 곳을 확보해. |
| 기록 작전 · 세종로 방어선 | 기존 방어 작전이야. 교대 시 거점 두 곳을 확보해. |

두 작전은 **바로 지휘**와 **도입·브리핑부터** 중 고를 수 있어. 04를 끝내면 구조 보고에서 통합 작전으로 이어져.

![통합 작전에서 동측으로 네 명을 호송하는 모습](docs/play/operation-field.png)

[기획서](docs/superpowers/specs/2026-12-24-protective-escort-design.md) · [제작 순서](docs/superpowers/plans/2026-12-24-protective-escort.md) · [실행 검증](docs/play/training.md)

## 첫 플레이

기초 훈련에서 과목을 클릭하거나 `←` · `→`로 골라. [현장 브리핑](docs/play/training-briefing.png)을 읽고 **Enter**나 **바로 지휘**로 시작해. 첫 명령을 내릴 때까지 전장은 멈춰 있어.

2.5D 조감에서 대원이나 소대 번호를 누르고 횡단보도를 우클릭해. 해당 거점에 도착한 대원부터 자동으로 교전해. 왼쪽 소대 목록으로 이동 상태를 확인하고, 길이 열리면 현장의 구호소를 눌러 호송해.

| 훈련 | 시작 상황 | 배울 조작 |
| --- | --- | --- |
| 01 끊긴 무전 | 중앙에 4명 고립 | 4소대를 선택하고 고립 대원을 우클릭하거나 `G`를 눌러. **보호 4/4명**이 되면 서측 구호소를 누르거나 `Z`로 출발해. `1 → A`로 서쪽 길을 열어. |
| 02 뒤처진 세 명 | 5명 복귀, 서측 통로 단절 | 서측을 열거나 `X`로 동측으로 우회해. 출구를 지난 사람은 동행 인원과 함께 그쪽으로 계속 가. |
| 03 증원 요청 | 주목도 60 | `2 → Q`로 지원을 요청해. 6명이 합류하면 구호소를 선택해. 가까운 소대가 보호를 맡아. |
| 04 현장의 기록 | 주목도 92 | 중앙을 되찾고 현장 소대로 `E`를 눌러 8초간 채증해. `P`로 공개하면 주목도가 67로 내려가. 호송 중 밀침이 발생하면 개입 여부를 결정해. |

기초 훈련은 마지막 대원이 구호소에 도착하면 끝나. 미복귀자가 포위되면 결속이 떨어지고, 결속이 0이면 구조에 실패해. [구조 보고](docs/play/drill-comparison.png)에서 직전 기록, 귀환 경로와 노출 시간을 확인하고 재시도하거나 다음 브리핑을 열 수 있어.

## 지휘

| 조작 | 효과 |
| --- | --- |
| 숫자열·숫자패드 `1~4` | 소대 선택. 화면의 대원이나 소대 카드도 클릭할 수 있어. |
| `Shift` + 번호 또는 클릭, 왼쪽 드래그 | 선택을 더하거나 빼고 여러 소대를 한꺼번에 선택해. |
| `A` · `B` · `C` | 서측 계단 · 중앙 횡단보도 · 동측 출구로 지원해. |
| 우클릭 · 오른쪽 드래그 | 횡단보도에서 우클릭하면 거점 지원, 빈 도로에서 우클릭하면 이동해. 오른쪽 버튼을 누른 채 끌어 대열의 폭과 방향을 정해. |
| `G` · 고립 대원 우클릭 | 선택 소대에서 최대 16명이 대원을 감싸. 다른 소대에 같은 명령을 내리면 현장에서 인계해. 보호 소대를 먼저 빼면 다시 감쌀 때까지 멈춰. |
| `Z` · `X` | 서측 · 동측 호송. 첫 훈련에서는 서측만 쓸 수 있어. |
| `Q` | 선택한 소대에 12명 증원. 주목도 +16. 호출 후 60부터 출발 대기 4초, 80부터 10초, 100이면 경질돼. |
| `E` · `P` | 우측 하단 속보에서 중앙 채증 · 기록 공개. 채증 중 자리를 옮기면 중단돼. |
| [밀침 대응](docs/play/drill-decision.png) | 04와 통합 작전에서 발생해. 관망 중에 과밀이 계속되면 호송이 지연돼. 대화는 대원 1명과 4초, 분리·체포는 대원 2명과 주목도 18을 써. |
| `R` · `F` | 후방 복귀 · 공용 버스 정차 위치 선택. 버스가 막은 통로로는 귀가할 수도 없어. |
| `Space` · `Backspace` | 정지·재개 · 선택한 소대 및 공용 예약 취소. 증원·채증·공개와 사건 대응도 예약할 수 있어. |
| `Esc` · `M` | 조작 취소 또는 메뉴 · 소리 전환 |

## 자유 편성 RTS · 끊어진 선

[바로 플레이](https://all-quiet-on-the-seoul-front.pages.dev/rts/) · [조작법과 로컬 실행](game/rts/README.md)

본편 첫 화면에서 **끊어진 선**을 눌러. 한 블록에서 36명 중 원하는 대원만 골라 우클릭 드래그로 대열을 그려. 비운 자리는 다른 대원이 닿아야 막혀. 인파가 후방으로 돌파하기 전에 횡단보도 양 끝을 방패로 이으면 승리해.

## 세종로 실험실

[런처](https://all-quiet-on-the-seoul-front.pages.dev/lab/)에서 숫자키 `1`~`4`로 바로 시작해. `?`로 네 편의 조작을 비교할 수 있어. [상세 조작법과 로컬 실행](lab/README.md)

| 게임 | 플레이 | 한 판 |
| --- | --- | --- |
| [01 닭장차와 방패벽](https://all-quiet-on-the-seoul-front.pages.dev/lab/01-shield-wall/) | 버스에서 12명을 편성하고 세 번 출동해. 후송된 대원의 자리는 비어 있어. | 약 3분 |
| [02 지휘차 04호](https://all-quiet-on-the-seoul-front.pages.dev/lab/02-radio-desk/) | 무전과 CCTV를 대조해 종이지도에 상황을 기록하고 본청 전화에 응답해. | 4분 |
| [03 1열 3번](https://all-quiet-on-the-seoul-front.pages.dev/lab/03-visor-line/) | 김 서린 바이저 너머로 밀려오는 인파를 보고 양옆 동료를 지켜. | 3분 |
| [04 지휘차와 아스팔트](https://all-quiet-on-the-seoul-front.pages.dev/lab/04-hybrid-command/) | 세 구역을 지휘하다 한 곳으로 출동해. 다른 두 곳은 무전으로 지휘해. | 5분 |

## 버전 구분

- [공개판](https://all-quiet-on-the-seoul-front.pages.dev/)은 `main`에서 빌드한 작전 두 편과 기초 훈련 네 편을 담고 있어. [네 가지 훈련 검증 내역](docs/play/training.md)과 [GitHub 배포 기록(JSON)](https://api.github.com/repos/babpulss/All-quiet-on-the-Seoul-front/deployments?environment=production)에서 진행 상황을 확인할 수 있어.
- 이전 시간제 방어 작전 ‘잠들지 않는 서울’은 [`769b059`](https://github.com/babpulss/All-quiet-on-the-Seoul-front/tree/769b059)에 보관했어. [이전 작전 검증 내역](docs/play/verification.md#cloudflare-pages-공개-검증)

## Cloudflare Pages

`main`에 푸시한 뒤에는 아래 [빌드 순서](#다시-빌드하기)로 새 배포 파일을 만들어. Cloudflare Pages의 `all-quiet-on-the-seoul-front` 프로젝트에서 프로덕션 배포를 생성하면 웹 버전이 바뀌어.

[Direct Upload 안내](https://developers.cloudflare.com/pages/get-started/direct-upload/)에 따라 대시보드에서 `output/game/Seoul-Front-Cloudflare.zip`을 업로드할 수 있어. 명령줄에서 업로드할 때는 `output/game/cloudflare/` 폴더를 사용해. 서버 코드, API 키, 데이터베이스가 필요 없어.

ZIP 루트에 본편 `index.html`과 `_headers`가 있고 `rts/`에 끊어진 선, `lab/`에 실험실 런처와 게임 네 편이 있어. `assets/`의 PNG와 MP3는 내용이 바뀌면 파일 이름도 바뀌어. 본편 오프라인용 단일 HTML은 파일당 25 MiB 제한을 넘기 때문에 웹용으로 따로 나눴어.

로컬에서 웹 버전을 확인하려면 저장소 루트에서 다음 명령을 실행하고 브라우저로 [로컬 주소](http://127.0.0.1:5173/)를 열어.

```sh
uv run --no-project python -m http.server 5173 --bind 127.0.0.1 --directory output/game/cloudflare
```

## 다시 빌드하기

Git에서 처음 받은 경우 저장소 루트에서 아래 순서대로 실행해. Bun과 zip, unzip을 사용해. 오프라인에서 플레이하려면 빌드 후 저장소 루트의 `Seoul-Front-Pilot.html`을 PC 브라우저로 열어.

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
game/node_modules/.bin/tsc -p lab/tsconfig.json
bun test
bun test game/{selection,training,support-drill,camera,drill-radio}.test.ts game/training-ui.test.tsx
```

- `game/`에서 `bun run build`를 실행하면 React, Effect와 게임 코드를 오프라인 HTML과 Cloudflare Pages용 폴더 및 ZIP으로 묶어. 루트에서 `bun game/distribute.ts`를 실행해도 같아.
- 이전 작전의 `bun game/playcheck.ts`는 거점 고정 256판, 직접 배치 96판, 교대 지휘 96판을 비교해. `--full`을 붙이면 직접 배치를 1,152판으로 넓히고 버스 배치 1,024판과 화면 신호에 반응하는 192판도 실행해.
- 단일 HTML만 갱신할 때는 `bun game/pack.ts`를 실행해.
- 원본 시험판은 `prototype/`과 `Seoul-Front.html`에 그대로 있어.

## 화면과 게임 진행

- [App.tsx](game/App.tsx)와 [components/](game/components/)에서 React로 훈련 목록, 거점, 소대 카드, 명령판, 설정, 훈련 결과를 표시해. 전술 화면에서 버튼과 단축키는 같은 [Battle](game/battle.ts) 명령을 사용해.
- [Lifetime](game/lifetime.ts)이 실행 중인 Effect의 시계와 진단 환경을 유지해. [캠페인](game/campaign.ts)은 `FiberHandle`로 최신 시작 요청만 살려 둬. 훈련을 바꿀 때 이전 작전의 예약과 무전을 정리해.
- [오디오 캐시](game/audio-bank.ts)에서 다운로드와 디코딩을 공유해. 성공한 파일만 보관하고, 외부 파일은 실패하면 150ms 뒤 한 번 더 시도해. [거점별 접근음](game/sound.ts)은 `FiberMap`으로 관리해. 배속과 정지 상태가 바뀌면 남은 시간에 맞춰 재생해.
- [전황 전달](game/field-events.ts)은 한 작전마다 `PubSub`를 열어 무전·자막·작전일지에 같은 사건을 전달해. 다른 무전에 가린 첫 수복도 일지에 남아. [접근 무전](game/reports.ts)은 작전 시간으로 26틱 뒤에 전달해.
- [tactics.ts](game/tactics.ts)는 4틱마다 필요한 소대의 대열을 계산하고 행렬이 접근할 땐 거점을 선택해. 각 판단을 짧은 Effect Fiber로 실행하고 [commands.ts](game/commands.ts)의 큐가 입력과 판단 결과를 순서대로 반영해. 이동과 충돌은 같은 격자를 쓰기 때문에 한 스레드에서 순서대로 처리해.
- [hud.ts](game/hud.ts)에서 표시할 값만 추려. [useView](game/components/useView.ts)는 `useSyncExternalStore`로 변경을 구독해. 대원 좌표와 드래그 미리보기는 [Canvas](game/scene.ts)에 바로 그려.
- [Effect 도입 계획](docs/superpowers/plans/2026-12-24-effect.md) · [적용 범위와 규칙](docs/superpowers/specs/2026-12-24-effect.md) · [전환 전후 측정값](docs/play/verification.md#effect-도입-전후)

### 거리 지도 성능 비교

`game/`에서 `bun run bench`를 실행하고 출력된 로컬 주소를 열어. 1개·4개 소대의 거리 지도를 메인 스레드와 Worker에서 계산하고 9,600칸씩 검증해. **일반 환경**을 누르면 공유 메모리를 쓸 수 없는 경우도 비교할 수 있어. 끝나면 터미널에서 Ctrl+C로 서버를 종료해.

[Effect 확장 계획](docs/superpowers/plans/2026-12-24-effect-runtime.md) · [실행 환경과 전황 전달](docs/superpowers/specs/2026-12-24-effect-runtime.md) · [브라우저 실측](docs/play/verification.md#거리-지도-계산)

## 제작과 출처

- [훈련 설정](game/training.ts)에서 시작 위치와 목표를 골라. [접촉](game/contact.ts), [원형 보호와 호송](game/protection.ts), [개별 사건](game/incident.ts), [증원·채증](game/support.ts)은 `world.ts`, `routing.ts`, `clash.ts`, `sim.ts`와 같은 격자에서 0.1초마다 계산해. `controller.ts`가 정지와 배속을 담당해.
- `game/scene.ts`, `street.ts`, `backdrop.ts`, `markers.ts`에서 픽셀 전장과 명령을 그려. [유닛 제작 코드](art/units/)에서 12종의 기본 3동작과 4종의 충돌 자세를 8방향, 12프레임으로 생성해. 빌드하면 `Seoul-Front-Units.html` 도감과 시트 40장 및 기준점을 담은 `output/units/Seoul-Front-Sprites.zip`이 생겨. 살수차는 도감에만 나와.
- `game/story.ts`, `film.ts`, `sound.ts`에 장면, 한국어 자막, 무전과 기사 출처를 정리했어. 도입부는 당시 보도를 참고해 사진과 중계 화면을 재구성했어. ‘끊긴 무전’과 도입부의 흑백 회고 장면은 가상 인물의 뒷모습을 AI로 만들었어. 작전과 인물, 다음 날 신문은 창작이야.
- 한국어 대사 62개는 Qwen3-TTS로 만든 일곱 배역의 목소리를 사용해. [현장 무전](game/drill-radio.ts)과 [도입·브리핑·작전 대사](game/story.ts)는 녹음에 맞춰 자막이 바뀌어. 기존 구령은 유지했어. [음성 검증 내역](docs/play/operation.md#한국어-음성)
- [교전 설계](docs/superpowers/specs/2026-12-23-crossing-design.md) · [단편 기획과 자료 목록](docs/superpowers/specs/2026-12-23-seoul-front-pilot-design.md) · [두 진영 편성](docs/superpowers/specs/2026-12-23-seoul-front-units-design.md) · [실제 집회 결과를 다룬 6월 11일 MBC 뉴스데스크](https://imnews.imbc.com/replay/2008/nwdesk/article/2176084_30609.html)
