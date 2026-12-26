# 서울 전선 이상 없다

**[본편 바로 플레이](https://all-quiet-on-the-seoul-front.pages.dev/)** · **[끊어진 선 · 분대 RTS](https://all-quiet-on-the-seoul-front.pages.dev/rts/)** · **[세종로 실험실 네 편](https://all-quiet-on-the-seoul-front.pages.dev/lab/)** · PC 브라우저

고립된 대원을 감싸고 구호소까지 호송하세요. 남은 소대로 거점을 지키면서 교대 시각까지 귀갓길을 열어 두세요.

**통합 작전 → 바로 지휘**를 누르면 세종로에서 작전이 시작됩니다. [플레이 검증](docs/play/operation.md) · [작전 결과](docs/play/operation-result.png)

| 첫 화면 | 임무 |
| --- | --- |
| 기초 훈련 | 01~04 중 한 과목을 골라 연습하세요. **단계 안내**를 끄면 상황 경고만 표시됩니다. |
| 통합 작전 · 교대 전야 | 6분 10초 안에 4명을 구조하고 중앙 기록을 공개하세요. 밤 아홉 시에 거점 두 곳을 확보해야 합니다. |
| 기록 작전 · 세종로 방어선 | 기존 방어 작전입니다. 교대 시 거점 두 곳을 확보하세요. |

두 작전 모두 **바로 지휘** 또는 **도입·브리핑부터**를 선택할 수 있습니다. 훈련 04를 마치면 구조 보고에서 통합 작전으로 이어집니다.

![통합 작전에서 동측으로 네 명을 호송하는 모습](docs/play/operation-field.png)

[기획서](docs/superpowers/specs/2026-12-24-protective-escort-design.md) · [제작 순서](docs/superpowers/plans/2026-12-24-protective-escort.md) · [실행 검증](docs/play/training.md)

## 첫 플레이

기초 훈련에서 과목을 클릭하거나 `←` · `→`로 선택하세요. [현장 브리핑](docs/play/training-briefing.png)을 읽고 **Enter**나 **바로 지휘**를 누르세요. 첫 명령을 내릴 때까지 전장은 정지 상태입니다.

2.5D 조감 화면에서 대원이나 소대 번호를 누르고 횡단보도를 우클릭하세요. 거점에 도착한 대원부터 자동으로 교전합니다. 왼쪽 소대 목록에서 이동 상태를 확인하고 길이 열리면 구호소를 눌러 호송하세요.

| 훈련 | 시작 상황 | 배울 조작 |
| --- | --- | --- |
| 01 끊긴 무전 | 중앙에 4명 고립 | 4소대를 선택하고 고립 대원을 우클릭하거나 `G`를 누르세요. **보호 4/4명**이 되면 서측 구호소를 누르거나 `Z`로 출발하세요. `1 → A`로 서쪽 길을 열 수 있습니다. |
| 02 뒤처진 세 명 | 5명 복귀, 서측 통로 단절 | 서측 통로를 열거나 `X`를 눌러 동측으로 우회하세요. 이미 출구를 지난 대원은 호송 인원과 함께 원래 경로로 이동합니다. |
| 03 증원 요청 | 주목도 60 | `2 → Q`로 지원을 요청하세요. 6명이 합류한 뒤 구호소를 선택하면 가까운 소대가 보호를 맡습니다. |
| 04 현장의 기록 | 주목도 92 | 중앙을 되찾고 현장 소대를 선택한 뒤 `E`로 8초간 채증하세요. `P`로 공개하면 주목도가 67로 내려갑니다. 호송 중 밀침이 발생하면 개입 여부를 결정하세요. |

기초 훈련은 마지막 대원이 구호소에 도착하면 끝납니다. 미복귀자가 포위되면 결속이 떨어지고, 결속이 0이면 구조에 실패합니다. [구조 보고](docs/play/drill-comparison.png)에서 직전 기록, 귀환 경로와 노출 시간을 확인하고 재시도하거나 다음 브리핑을 열 수 있습니다.

## 지휘

| 조작 | 효과 |
| --- | --- |
| 숫자열·숫자패드 `1~4` | 소대를 선택합니다. 화면의 대원이나 소대 카드를 클릭해도 됩니다. |
| `Shift` + 번호 또는 클릭, 왼쪽 드래그 | 선택한 소대에 다른 소대를 추가하거나 선택을 해제합니다. 드래그하면 여러 소대를 한꺼번에 선택합니다. |
| `A` · `B` · `C` | 서측 계단 · 중앙 횡단보도 · 동측 출구를 지원합니다. |
| 우클릭 · 오른쪽 드래그 | 횡단보도를 우클릭하면 거점을 지원하고 빈 도로를 우클릭하면 이동합니다. 오른쪽 버튼을 누른 채 끌어 대열의 폭과 방향을 정하세요. |
| `G` · 고립 대원 우클릭 | 선택한 소대에서 최대 16명이 고립 대원을 감쌉니다. 다른 소대에 같은 명령을 내리면 현장에서 인계합니다. 보호 소대를 먼저 빼면 보호가 재개될 때까지 호송이 멈춥니다. |
| `Z` · `X` | 서측 · 동측으로 호송합니다. 첫 훈련에서는 서측만 이용할 수 있습니다. |
| `Q` | 선택한 소대에 12명을 증원하면 주목도가 16 오릅니다. 요청 후 주목도가 60 이상이면 4초, 80 이상이면 10초 뒤에 출발합니다. 100에 도달하면 경질됩니다. |
| `E` · `P` | 오른쪽 아래 속보 창에서 중앙 채증과 기록 공개를 지시합니다. 채증 중 자리를 옮기면 촬영이 중단됩니다. |
| [밀침 대응](docs/play/drill-decision.png) | 훈련 04와 통합 작전에서 발생합니다. 관망 중 과밀이 계속되면 호송이 지연됩니다. 대화에는 대원 1명과 4초가 필요합니다. 분리·체포에는 2명이 투입되고 주목도가 18 오릅니다. |
| `R` · `F` | 후방으로 복귀하거나 공용 버스의 정차 위치를 정합니다. 버스가 막은 통로는 귀가 행렬도 이용할 수 없습니다. |
| `Space` · `Backspace` | 작전을 정지·재개하거나 선택한 소대의 예약과 공용 예약을 취소합니다. 증원·채증·공개와 사건 대응도 예약할 수 있습니다. |
| `Esc` · `M` | 조작 취소 또는 메뉴 · 소리 전환 |

## 자유 편성 RTS · 끊어진 선

[바로 플레이](https://all-quiet-on-the-seoul-front.pages.dev/rts/) · [조작법과 로컬 실행](game/rts/README.md)

본편 첫 화면에서 **끊어진 선**을 누르세요. 한 블록에 있는 36명 중 원하는 대원을 골라 마우스 오른쪽 버튼으로 대열을 그리세요. 빈자리는 다른 대원이 도착해야 막힙니다. 인파가 후방을 돌파하기 전에 횡단보도 양 끝을 방패로 이으면 승리합니다.

## 세종로 실험실

[런처](https://all-quiet-on-the-seoul-front.pages.dev/lab/)에서 숫자 키 `1`~`4`로 바로 시작하세요. `?`로 네 편의 조작법을 비교할 수 있습니다. [상세 조작법과 로컬 실행](lab/README.md)

| 게임 | 플레이 | 한 판 |
| --- | --- | --- |
| [01 닭장차와 방패벽](https://all-quiet-on-the-seoul-front.pages.dev/lab/01-shield-wall/) | 버스에서 12명을 편성하고 세 번 출동합니다. 후송된 대원의 자리는 빈자리로 남습니다. | 약 3분 |
| [02 지휘차 04호](https://all-quiet-on-the-seoul-front.pages.dev/lab/02-radio-desk/) | 무전과 CCTV를 대조해 종이지도에 상황을 기록하고 본청 전화에 응답합니다. | 4분 |
| [03 1열 3번](https://all-quiet-on-the-seoul-front.pages.dev/lab/03-visor-line/) | 김 서린 바이저 너머로 밀려오는 인파를 보고 양옆의 동료를 지킵니다. | 3분 |
| [04 지휘차와 아스팔트](https://all-quiet-on-the-seoul-front.pages.dev/lab/04-hybrid-command/) | 세 구역 중 한 곳에 직접 출동하고 다른 두 곳은 무전으로 지휘합니다. | 5분 |

## 버전 구분

- [공개판](https://all-quiet-on-the-seoul-front.pages.dev/)은 `main`에서 빌드한 작전 두 편과 기초 훈련 네 편을 담고 있습니다. [네 가지 훈련 검증 내역](docs/play/training.md)과 [GitHub 배포 기록(JSON)](https://api.github.com/repos/babpulss/All-quiet-on-the-Seoul-front/deployments?environment=production)에서 진행 상황을 확인할 수 있습니다.
- 이전 시간제 방어 작전 ‘잠들지 않는 서울’은 [`769b059`](https://github.com/babpulss/All-quiet-on-the-Seoul-front/tree/769b059)에 보관했습니다. [이전 작전 검증 내역](docs/play/verification.md#cloudflare-pages-공개-검증)

## Cloudflare Pages

`main`에 푸시한 뒤에는 아래 [빌드 순서](#다시-빌드하기)로 새 배포 파일을 만드세요. Cloudflare Pages의 `all-quiet-on-the-seoul-front` 프로젝트에서 프로덕션 배포를 생성하면 웹 버전이 갱신됩니다.

[Direct Upload 안내](https://developers.cloudflare.com/pages/get-started/direct-upload/)에 따라 대시보드에서 `output/game/Seoul-Front-Cloudflare.zip`을 업로드할 수 있습니다. 명령줄에서 업로드할 때는 `output/game/cloudflare/` 폴더를 사용하세요. 서버 코드, API 키, 데이터베이스는 필요하지 않습니다.

ZIP 루트에는 본편 `index.html`, `_headers`, `_redirects`가 있습니다. `rts/`에는 끊어진 선, `lab/`에는 실험실 런처와 게임 네 편이 들어 있습니다. `assets/`의 PNG와 MP3는 내용이 바뀌면 파일 이름도 바뀝니다. 본편 오프라인용 단일 HTML은 파일당 25 MiB 제한을 넘기 때문에 웹용 파일은 따로 나눴습니다.

로컬에서 웹 버전을 확인하려면 저장소 루트에서 다음 명령을 실행하고 브라우저로 [로컬 주소](http://127.0.0.1:5173/)를 여세요.

```sh
uv run --no-project python -m http.server 5173 --bind 127.0.0.1 --directory output/game/cloudflare
```

## 다시 빌드하기

저장소를 처음 받았다면 Bun과 zip, unzip을 설치하고 저장소 루트에서 다음 명령을 순서대로 실행하세요. 오프라인에서 플레이하려면 빌드 후 저장소 루트의 `Seoul-Front-Pilot.html`을 PC 브라우저로 여세요.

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

- `game/`에서 `bun run build`를 실행하면 React, Effect와 게임 코드를 오프라인 HTML과 Cloudflare Pages용 폴더 및 ZIP으로 묶습니다. 루트에서 `bun game/distribute.ts`를 실행해도 같은 결과를 얻습니다.
- 이전 작전의 `bun game/playcheck.ts`는 거점 고정 256판, 직접 배치 96판, 교대 지휘 96판을 비교합니다. `--full`을 붙이면 직접 배치를 1,152판으로 넓히고 버스 배치 1,024판과 화면 신호에 반응하는 192판도 실행합니다.
- 단일 HTML만 갱신할 때는 `bun game/pack.ts`를 실행하세요.
- 원본 시험판은 `prototype/`과 `Seoul-Front.html`에 보관되어 있습니다.

## 화면과 게임 진행

- [App.tsx](game/App.tsx)와 [components/](game/components/)에서 React로 훈련 목록, 거점, 소대 카드, 명령판, 설정, 훈련 결과를 표시합니다. 전술 화면에서 버튼과 단축키는 같은 [Battle](game/battle.ts) 명령을 사용합니다.
- [Lifetime](game/lifetime.ts)이 실행 중인 Effect의 시계와 진단 환경을 유지합니다. [캠페인](game/campaign.ts)은 `FiberHandle`로 가장 최근의 시작 요청만 처리합니다. 훈련을 바꿀 때 이전 작전의 예약과 무전을 정리합니다.
- [오디오 캐시](game/audio-bank.ts)에서 다운로드와 디코딩을 공유합니다. 성공한 파일만 보관하고, 외부 파일은 실패하면 150ms 뒤 한 번 더 시도합니다. [거점별 접근음](game/sound.ts)은 `FiberMap`으로 관리합니다. 배속과 정지 상태가 바뀌면 남은 시간에 맞춰 재생합니다.
- [전황 전달](game/field-events.ts)은 한 작전마다 `PubSub`를 열어 무전·자막·작전일지에 같은 사건을 전달합니다. 다른 무전에 가린 첫 수복도 일지에 남습니다. [접근 무전](game/reports.ts)은 작전 시간으로 26틱 뒤에 전달합니다.
- [tactics.ts](game/tactics.ts)는 4틱마다 필요한 소대의 대열을 계산하고 행렬이 접근할 때 거점을 선택합니다. 각 판단을 짧은 Effect Fiber로 실행하고 [commands.ts](game/commands.ts)의 큐가 입력과 판단 결과를 순서대로 반영합니다. 이동과 충돌은 같은 격자를 쓰기 때문에 한 스레드에서 순서대로 처리합니다.
- [hud.ts](game/hud.ts)에서 표시할 값만 추립니다. [useView](game/components/useView.ts)는 `useSyncExternalStore`로 변경을 구독합니다. 대원 좌표와 드래그 미리보기는 [Canvas](game/scene.ts)에 바로 그립니다.
- [Effect 도입 계획](docs/superpowers/plans/2026-12-24-effect.md) · [적용 범위와 규칙](docs/superpowers/specs/2026-12-24-effect.md) · [전환 전후 측정값](docs/play/verification.md#effect-도입-전후)

### 거리 지도 성능 비교

`game/`에서 `bun run bench`를 실행하고 출력된 로컬 주소를 여세요. 1개·4개 소대의 거리 지도를 메인 스레드와 Worker에서 계산하고 9,600칸씩 검증합니다. **일반 환경**을 누르면 공유 메모리를 쓸 수 없는 경우도 비교할 수 있습니다. 끝나면 터미널에서 Ctrl+C로 서버를 종료하세요.

[Effect 확장 계획](docs/superpowers/plans/2026-12-24-effect-runtime.md) · [실행 환경과 전황 전달](docs/superpowers/specs/2026-12-24-effect-runtime.md) · [브라우저 실측](docs/play/verification.md#거리-지도-계산)

## 제작과 출처

- [훈련 설정](game/training.ts)에서 시작 위치와 목표를 설정합니다. [접촉](game/contact.ts), [원형 보호와 호송](game/protection.ts), [개별 사건](game/incident.ts), [증원·채증](game/support.ts)은 `world.ts`, `routing.ts`, `clash.ts`, `sim.ts`와 같은 격자에서 0.1초마다 계산합니다. `controller.ts`가 정지와 배속을 담당합니다.
- `game/scene.ts`, `street.ts`, `backdrop.ts`, `markers.ts`에서 픽셀 전장과 명령을 그립니다. [유닛 제작 코드](art/units/)에서 12종의 기본 3동작과 4종의 충돌 자세를 8방향, 12프레임으로 생성합니다. 빌드하면 `Seoul-Front-Units.html` 도감과 시트 40장 및 기준점을 담은 `output/units/Seoul-Front-Sprites.zip`이 생성됩니다. 살수차는 도감에만 등장합니다.
- `game/story.ts`, `film.ts`, `sound.ts`에 장면, 한국어 자막, 무전과 기사 출처를 정리했습니다. 도입부는 당시 보도를 참고해 사진과 중계 화면을 재구성했습니다. ‘끊긴 무전’과 도입부의 흑백 회고 장면은 AI로 생성한 가상 인물의 뒷모습을 담았습니다. 작전과 인물, 다음 날 신문은 창작입니다.
- 한국어 대사 62개에는 Qwen3-TTS로 제작한 일곱 배역의 목소리를 사용했습니다. [현장 무전](game/drill-radio.ts)과 [도입·브리핑·작전 대사](game/story.ts)는 녹음에 맞춰 자막이 바뀝니다. 기존 구령은 유지했습니다. [음성 검증 내역](docs/play/operation.md#한국어-음성)
- [교전 설계](docs/superpowers/specs/2026-12-23-crossing-design.md) · [단편 기획과 자료 목록](docs/superpowers/specs/2026-12-23-seoul-front-pilot-design.md) · [두 진영 편성](docs/superpowers/specs/2026-12-23-seoul-front-units-design.md) · [실제 집회 결과를 다룬 6월 11일 MBC 뉴스데스크](https://imnews.imbc.com/replay/2008/nwdesk/article/2176084_30609.html)
