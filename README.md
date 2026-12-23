# 서울 전선 이상 없다

**잠들지 않는 서울**은 2008년 6월의 서울 세종로를 배경으로 한 1인용 실시간 전술 게임이야. 네 소대를 움직여 21시 교대 때 세 곳 중 두 곳을 지켜. 같은 배치라도 대열을 한 줄 물리는 시점에 따라 사거리를 떠날 수 있는 사람이 달라져.

[게임 열기](Seoul-Front-Pilot.html) · [맥 앱 ZIP](output/game/Seoul-Front-Mac.zip) · [Cloudflare Pages용 ZIP](output/game/Seoul-Front-Cloudflare.zip) · [유닛 동작 도감](Seoul-Front-Units.html) · [실행 검증](docs/play/verification.md)

![세종로 사거리의 실제 플레이 화면](docs/play/field.png)

## 첫 플레이

- 브라우저에서 `Seoul-Front-Pilot.html`을 열거나 맥에서 `output/game/Seoul-Front.app`을 실행해. 마우스와 키보드가 있는 가로 화면을 권장해.
- **캠페인 시작**은 [당시 보도를 재구성한 프롤로그](docs/play/prologue.png) 75초와 브리핑 45초를 거쳐 배치로 이어져. **바로 지휘**를 누르면 곧장 종이지도가 열려.
- 처음에는 기동 4소대가 선택돼 있어. 거점 이름을 우클릭해 첫 이동을 예약하거나 도로에 직접 대열을 그려. **작전 개시** 전에는 시간이 흐르지 않아.
- 실시간 지휘는 6분 10초야. 두 곳을 확보한 채로 21시가 되면 임무 완수야. 세 곳을 전부 잃은 채 10초가 지나면 조기에 끝나.
- 신문과 회고 30초 뒤에 작전일지가 열려. 시민 부상, 시설 파손, 소대 조직력은 각각 따로 기록해. [작전일지 예시](docs/play/report.png)에는 결말이 나와.

## 지휘

| 조작 | 효과 |
| --- | --- |
| 1~3 / 4 | 방패소대 / 기동소대 선택. 대원과 소대 번호도 클릭할 수 있어. |
| 우클릭 / 우클릭 드래그 | 기본 폭 18로 배치 / 폭 12~24로 대열의 방향과 깊이 조정 |
| Space | 정지·재개. 소대별로 이동 한 건과 도착 후 행동 한 건을 예약할 수 있어. |
| Q / E | 3초 재정렬 후 조직력 25 회복 / 조직력 20을 써서 6초 전진 |
| F / R | 공용 버스 한 대를 지정한 틈으로 이동 / 북쪽 대기 구역으로 복귀 |
| 휠 / 휠 버튼 드래그 / Z | [1~3배 확대](docs/play/close.png) / 지도 이동 / 전체 보기 |
| Backspace / Esc / M | 선택 소대 예약 취소 / 드래그 취소 또는 메뉴 / 음소거 |

영역 안에서 6명 이상, 상대보다 3명 이상 많은 상태를 3초간 유지해야 거점이 넘어와. 대원이 모두 떠나면 그 즉시 잃어. 세 거점 상태를 누르면 그 장소로 카메라가 이동해. 환경 설정에서 자동 정지와 방향 표시를 바꿀 수 있어.

이동 도중에 멈춰서 Q나 E를 예약해도 마지막 대원이 도착한 뒤에 실행돼. 4소대는 방패를 펴는 데 1초가 더 걸려. 목적지만 바꾸면 예약한 행동은 유지돼. 길이 막혀 배치를 마칠 수 없으면 행동 예약은 취소되고 조직력은 쓰지 않아.

## Cloudflare Pages

[Direct Upload 안내](https://developers.cloudflare.com/pages/get-started/direct-upload/)에 따라 대시보드에서 `output/game/Seoul-Front-Cloudflare.zip`을 업로드할 수 있어. 명령줄에서 업로드할 때는 `output/game/cloudflare/` 폴더를 사용해. 서버 코드, API 키, 데이터베이스가 필요 없어.

ZIP 루트에 `index.html`과 `_headers`가 있어. `assets/`의 PNG와 MP3는 내용이 바뀌면 파일 이름도 바뀌어. 오프라인용 단일 HTML은 파일당 25 MiB 제한을 넘기 때문에 웹용으로 따로 나눴어.

로컬에서 웹 버전을 확인하려면 저장소 루트에서 다음 명령을 실행하고 브라우저로 [로컬 주소](http://127.0.0.1:5173/)를 열어.

```sh
uv run --no-project python -m http.server 5173 --bind 127.0.0.1 --directory output/game/cloudflare
```

## 다시 빌드하기

생성한 HTML, 앱, 배포 ZIP은 로컬에 있어. Git에서 처음 받은 경우 저장소 루트에서 아래 순서대로 만들 수 있어. Bun과 zip, unzip을 사용해. 맥 앱은 macOS 13 이상을 대상으로 Swift와 WebKit을 쓰며, 빌드에 Xcode 명령줄 도구가 필요해. Apple Silicon과 Intel용을 묶은 로컬 임시 서명 빌드라 공증은 포함하지 않아.

```sh
cd art/units
bun install --frozen-lockfile
bun run bake
bun run build
cd ../..
bun game/distribute.ts
bun test
```

- 웹과 단일 HTML만 만들 때는 `bun game/distribute.ts --web`을 사용해. 맥 이외의 환경에서는 기본으로 두 버전만 만들어.
- 단일 HTML만 갱신할 때는 `bun game/pack.ts`를 실행해.
- 앱에 포함한 문서가 실행되는지 확인하려면 `output/game/Seoul-Front.app/Contents/MacOS/SeoulFront --check-launch`를 실행해. 내장 화면이 그림과 유닛을 모두 읽어야 통과해.
- 원본 시험판은 `prototype/`과 `Seoul-Front.html`에 그대로 있어.

## 제작과 출처

- `game/world.ts`, `routing.ts`, `sim.ts`에서 대원 216명과 참가자 360명을 0.1초 단위로 계산해. `controller.ts`가 배속과 예약을, `outcome.ts`가 결말과 사진 선정 규칙을 담당해.
- `game/scene.ts`, `ground.ts`, `projection.ts`에서 같은 도로 좌표를 종이지도와 픽셀 화면에 그려. 인물과 차량은 [유닛 제작 코드](art/units/)에서 12종 × 8방향 × 3동작 × 12프레임으로 생성해. [스프라이트 ZIP](output/units/Seoul-Front-Sprites.zip)에 시트와 기준점이 들어 있어. 살수차는 도감에만 나와.
- `game/story.ts`, `film.ts`, `sound.ts`에 장면, 한국어 자막, 무전과 기사 출처를 정리했어. 당시 보도는 기록 영상의 바탕이야. 게임 안의 사진과 중계 장면은 새로 만든 재구성 이미지이고, 내레이션과 무전은 여섯 가상 목소리로 제작했어. 작전과 등장인물, 작전 결과를 담은 신문은 창작이야.
- [단편 기획과 자료 목록](docs/superpowers/specs/2026-12-23-seoul-front-pilot-design.md) · [두 진영 편성](docs/superpowers/specs/2026-12-23-seoul-front-units-design.md) · [실제 집회 결과를 다룬 6월 11일 MBC 뉴스데스크](https://imnews.imbc.com/replay/2008/nwdesk/article/2176084_30609.html)
