# 개발 가이드

게임 놀이터를 고치고 빌드하고 배포하는 방법입니다. 서비스 소개는 [README](../README.md)에 있습니다.

## 작업 방식과 문서

모든 작업 요청은 Claude Code에서 `/request <하고 싶은 것>`으로 합니다. 요청은 GitHub 이슈로 남고, 갈래에 맞는 스킬로 처리된 뒤, 반영된 기획·디자인은 Notion에 정리됩니다. 규칙은 [CLAUDE.md](../CLAUDE.md)에 있습니다.

| 문서                                                                                      | 내용                                     |
| ----------------------------------------------------------------------------------------- | ---------------------------------------- |
| [Notion "게임 놀이터"](https://app.notion.com/p/429347b9722481039065e54009801f0c)(비공개) | 기획서, 디자인 가이드, 기능별 페이지     |
| [GitHub 이슈](https://github.com/SeonminKim1/pj-web-app-quiz2/issues)                     | 요청과 처리 이력                         |
| 이 문서                                                                                   | 시작하기, 빌드, 문제 데이터 레시피, 배포 |
| [docs/eng/](eng/)                                                                         | 구현 기록(코드 주석의 결정 번호 R·D)     |
| [TODOS.md](../TODOS.md)                                                                   | 기술 부채                                |
| [docs/errors.md](errors.md), [android/README.md](../android/README.md)                    | 빌드 오류 코드, 안드로이드 출시          |

## 시작하기

Node 22가 필요합니다(`.nvmrc`).

```sh
npm ci
npm run dev          # http://localhost:5173 (문제 데이터·글꼴을 먼저 만든다. OG는 만들지 않음)
```

`npm run dev`로 `/q/<id>/`(`/m/<id>/`)를 열면 인라인 문제 자료가 없어서 주제 파일(`nonsense.json`, `mbti.json`)을 받아서 그립니다. 그래도 화면은 똑같습니다.

`npm run dev`에서는 진행을 불러올 때 골드를 10,000까지 채웁니다(`.env.development`의 `VITE_DEV_GOLD`, 빌드·테스트에는 들어가지 않음). 골드 모자람을 보려면 `.env.development.local`에 `VITE_DEV_GOLD=0`을 적고, 이미 저장된 골드가 남지 않게 브라우저의 사이트 저장소(`quiz-progress`)도 지웁니다. 새로 시작해도 300골드가 있으니 상점 물건(100골드)을 세 개 산 뒤에 모자람이 보입니다.

## 검사

```sh
npm test
npm run typecheck
npm run lint
npm run format:check
```

## 빌드

```sh
SITE_ORIGIN=http://localhost:4173 npm run build
npm run preview      # http://localhost:4173/q/<id>/
```

`build`는 아래 단계를 차례로 돌립니다. 단계 하나만 다시 돌릴 수도 있습니다.

| 단계          | 하는 일                                                                         |
| ------------- | ------------------------------------------------------------------------------- |
| `build:data`  | 주제 파일(`data/*.json`) 검사, 공유 카드·등록부 검사, `public/data/quiz/` 생성  |
| `build:fonts` | Pretendard 글꼴을 `public/fonts/`로 복사                                        |
| `build:yard`  | 놀이터 마당 배경·풀밭 타일을 `src/assets/yard/*.png`로 굽기(생성물, 커밋 안 함) |
| `build:app`   | `tsc -b && vite build` → `dist/`                                                |
| `build:og`    | 주제별 등록부의 id마다 `dist/<q·m>/<id>/index.html`과 카드 PNG                  |
| `build:sw`    | `dist/sw.js`(오프라인용 서비스 워커) 생성                                       |
| `check:dist`  | 빌드 결과 검사(파일, OG 주소, `#q-data`, 서비스 워커·manifest 아이콘)           |

`build:yard`는 `npm run dev`·`npm test` 앞에도 돈다(`predev`·`pretest`). 배경 그림을 고치면 `src/lib/pixel/yardArt.ts`를 바꾸고 `npm run build:yard`로 다시 굽는다.

`SITE_ORIGIN`은 환경 변수가 먼저이고, 없으면 `site.config.json`을 읽습니다. 둘 다 비었으면 `build:og`가 `OG_NO_ORIGIN`으로 실패합니다. 실패 메시지의 코드는 [docs/errors.md](errors.md)에서 찾으세요.

## 설치와 오프라인(PWA)

홈 화면에 설치할 수 있고, 한 번 연 뒤에는 인터넷이 없어도 문제를 풉니다. 서비스 워커는 정식 빌드(`npm run build` → `npm run preview`)에서만 켜지고 `npm run dev`에서는 쓰지 않습니다.

- `public/manifest.webmanifest`: 앱 이름·색·아이콘
- `public/icons/`: `npx tsx scripts/app-icon.ts`로 `AppIcon` 그림에서 만듭니다(파비콘 `public/icon.svg`도 같이). 결과는 커밋합니다.
- `scripts/sw/worker.js`: 서비스 워커 본문(요청별 캐시 전략은 파일 머리말). `build:sw`가 미리 받을 목록과 버전을 앞에 붙여 `dist/sw.js`로 씁니다.

진행 상황(`localStorage`)은 서비스 워커와 상관없이 그 기기 브라우저에 남습니다.

## 문제 데이터

주제마다 `data/<주제 id>.json` 한 파일입니다(`nonsense.json`, `mbti.json`). MBTI 문제는 `category`가 있고, 카테고리마다 16유형이 한 번씩 정답입니다(`answer`는 `ISTJ`처럼 4글자).

넌센스 한 문제는 이렇게 생겼습니다.

```json
{
  "id": "23",
  "question": "지구가 제일 힘들었던 시기는?",
  "answer": "고생대",
  "hints": ["시대 이름이에요"],
  "shareable": true,
  "ogText": "카드에만 보일 짧은 문구(선택)",
  "allowAnswerInCard": false
}
```

공유 관련 필드는 셋입니다.

- `shareable`: 링크로 낼 수 있는 문제인지. 기본은 `false`. 지금은 넌센스 546문제, MBTI 112문제 모두 켜 두었습니다(새 문제도 `true`로 넣고 `npm run register-ids`).
- `ogText`: 카드에 보일 문구. 없으면 `question`. 56px 10자×3줄, 또는 48px 12자×4줄에 들어가야 합니다.
- `allowAnswerInCard`: 카드 문구에 정답이 들어가도 되는 문제만 `true`.

`ogText`와 `allowAnswerInCard`는 빌드에만 쓰고 앱에 보내는 데이터에서는 뺍니다.

공개한 id의 등록부는 주제마다 하나입니다: 넌센스 `data/share/published-ids.json`, MBTI `data/share/mbti-published-ids.json`. `npm run register-ids`가 모든 주제를 한 번에 등록합니다. 추가만 하고 손으로 고치지 않습니다. 각 id의 정답 해시가 들어 있어서, 공개한 문제의 정답이 바뀌면 빌드가 막힙니다.

## 작업 레시피

### 새 카드 공개하기

1. 문제에 `"shareable": true`를 넣습니다.
2. 카드를 미리 봅니다.
   ```sh
   npm run og:preview -- 23
   # .tmp/og/23.png
   ```
3. 등록하고 커밋합니다.
   ```sh
   npm run register-ids -- --dry-run
   # added: 23 (1) / unchanged: 21
   npm run register-ids
   git add data/nonsense.json data/share/published-ids.json
   git commit -m "Share question 23"
   ```

다시 돌려도 아무것도 바뀌지 않습니다(`added: (0)`).

### 카드 공유 멈추기

`"shareable": false`로 바꾸고 커밋합니다. 등록부에서는 지우지 않습니다. 예전 링크는 "쉬는 중" 화면이 되고 공통 카드가 뜹니다.

### 문구 오타 고치기

`question`, `hints`, `ogText`는 언제든 고쳐도 됩니다. 카드 이미지 내용이 바뀌면 파일 이름의 해시도 바뀌어서 메신저가 새 이미지를 가져옵니다(이미 붙여 넣은 미리보기는 그대로).

### 정답 고치기

공개한 문제의 정답은 바꿀 수 없습니다(`QD_ANSWER_CHANGED`). 새 id로 문제를 추가해 공개하고, 예전 id는 `"shareable": false`로 둡니다. 공백, 대소문자, 한글 조합 방식 차이는 같은 정답으로 봅니다.

### 카드에 글자가 안 들어갈 때

`QD_TEXT_FIT`이 나면 짧은 `ogText`를 넣고 `npm run og:preview -- <id>`로 확인합니다. MBTI처럼 공통 카드를 쓰는 주제(`share.card: 'topic'`)는 이 검사를 하지 않습니다.

`og:preview`와 `build:og --only`의 문제 키는 넌센스는 id(`23`), MBTI는 `m` + id(`m12`)입니다.

### 몇 문제만 OG 다시 만들기

```sh
SITE_ORIGIN=http://localhost:4173 npm run build:og -- --only 23,41,m12
```

### MBTI 문제 추가·공유하기

1. `data/mbti.json`에 문제를 넣습니다. `answer`는 `ISTJ`처럼 4글자, `category`는 필수입니다. 카테고리마다 16문제이고 16유형이 한 번씩 정답이어야 해서, 문제는 16개 한 카테고리 단위로 늘립니다(`quiz_data_invalid`가 검사).
2. 공유하려면 `"shareable": true`를 넣고 등록합니다. MBTI는 카드에 문제 문장을 그리지 않고 공통 카드를 쓰므로 글자 배치 검사(`QD_TEXT_FIT`)가 없습니다.
   ```sh
   npm run register-ids -- --dry-run
   # MBTI: added: 113 … (16)
   npm run register-ids
   git add data/mbti.json data/share/mbti-published-ids.json
   ```
3. 공유 주소는 `/m/<id>/`, 카드 미리보기는 `npm run og:preview -- m113`입니다.

카테고리 순서는 데이터에 처음 나온 순서이고, 주소의 카테고리 번호(`/topics/mbti/categories/<번호>`)가 됩니다. 새 카테고리는 끝에 붙여 기존 번호가 바뀌지 않게 합니다.

### 새 주제 추가하기

1. `src/types/quiz.ts`의 `QuizTopicId`에 id를 더하고, `src/lib/quizTopics.ts`의 `QUIZ_TOPICS`에 설정 한 덩어리를 넣습니다: 풀이 방식(`play`), 힌트 단계(`hints`), 한 판 단위(`round`: 스테이지 크기 또는 카테고리), 칭호 표(`titles`: 칭호 이름과 필요한 맞힌 수, 다 맞힌 칭호), 보상 표(`rewards`: 스테이지 번호 순서 또는 카테고리 이름 → `src/lib/rewards.ts`의 보상 id), 공유(`share`: 주소 앞부분과 카드 종류). 화면은 주제 id가 아니라 이 설정으로 갈라집니다.
2. `data/<id>.json`을 만듭니다. 형식은 위 "문제 데이터"와 같고, 카테고리 단위 주제는 `category`가 필수입니다.
3. 공유하려면 겹치지 않는 주소 앞부분(`q`, `m` 말고)을 정하고 위 레시피대로 `register-ids`를 돌립니다. 등록부는 `data/share/<id>-published-ids.json`에 생깁니다.
4. 새 풀이 방식이 필요하면 `PlayMode`에 더하고, `quizTopics.ts`의 `IMPLEMENTED_PLAY_MODES`, 데이터 검사(`scripts/quiz-data/check.ts`의 정답 규칙), 풀이 부품(예: `MbtiAxesPicker`)을 함께 만듭니다.

### 새 모자·물건 그림 추가하기

그림은 모두 코드가 칸 격자로 그립니다(직접 그림, 외부 이미지·에셋 없음). 엔진은 `src/lib/pixel/raster.ts`, 보상 그림은 `src/lib/pixel/rewardShapes.ts`, 동물은 `src/lib/pixel/pets.ts`입니다.

1. `src/lib/rewards.ts`의 `SHAPE_NAMES`에 모양 이름을 더하고, 주제 보상 표(또는 `MBTI_REWARDS`)에 id를 넣습니다(`hat-<모양>-<색>`, `item-<모양>-<색>`, `big-<모양>`). 이미 있는 id는 바꾸거나 지우지 않습니다.
2. `rewardShapes.ts`의 `HATS`·`ITEMS`·`BIGS` 표에 같은 이름으로 그림 함수를 더합니다.
   - 모자·작은 물건은 24×24칸이고, 색 대신 4칸 자리 표시 `SLOT`(`S[0]` 밝음, `S[1]` 기본, `S[2]` 그늘, `S[3]` 진한 그늘)으로 칠합니다. 분홍·민트·노랑·하늘 네 색은 `palette.ts`가 채워 주니 그림은 하나만 그립니다. 윤곽선(잉크)·흰 빛 점·나뭇잎처럼 색이 바뀌지 않는 부분은 실제 색으로 칠합니다.
   - 모자는 아래 끝을 y≈19.5, 가운데를 x=12에 맞춥니다. 같은 함수가 동물에게 씌우는 16×12칸 "쓴 모양"도 만들고, 머리 점(`headPoint`)에 얹습니다.
   - 큰 물건은 48×48칸, 실제 색으로 칠합니다.
   - 끈·밧줄처럼 가는 선은 `after`에 둡니다(테두리 뒤에 그려 두꺼워지지 않게).
3. 그림을 화면에 놓을 때 크기는 칸 수의 정수배만 씁니다(작은 것 24·48·96px, 큰 것 48·96px, 동물 40·80px, 머리만 24px). 정수배가 아니면 `PixelSvg`가 오류를 냅니다.
4. `npm test`를 돌립니다. `src/lib/pixel/pixel.test.ts`가 모든 보상에 그림이 있는지, 네 색이 같은 모양인지, 모자가 모든 동물·자세의 그림 안에 들어오는지 확인합니다.
5. 눈으로 확인: `npm run dev`로 스티커첩·놀이터·모자 고르기를 열어 봅니다.

## 통계 (GoatCounter)

`site.config.json`의 `GOATCOUNTER_CODE`가 비어 있으면 통계를 보내지 않습니다. 스크립트는 고정 사본 `public/count.js`를 씁니다.

주소 끝에 붙이는 플래그:

- `?dev=1`: 이 브라우저를 집계에서 뺍니다(저장됨). 본인 폰에서 한 번 여세요.
- `?dev=0`: 다시 집계합니다.
- `?debug=analytics`: 보내지 않고 콘솔에 이벤트만 찍습니다.

핵심 지표(재공유율)는 이벤트로 `reshare_from_share / landing_from_share`를 계산합니다. 광고 차단기는 분자와 분모를 함께 줄입니다.

## 배포

배포는 git push → Netlify CI(`npm run build`)로만 합니다. 정식 사이트에는 끌어다 놓기나 CLI 배포를 쓰지 않습니다. 설정은 `netlify.toml`에 있습니다(Node 22, 캐시 헤더, SPA 재작성).

첫 배포 순서:

1. 공유할 문제를 골라 등록하고 커밋합니다(위 레시피).
2. GitHub 저장소를 만들고 push합니다.
3. Netlify에서 그 저장소로 사이트를 만듭니다. 사이트 이름이 정식 주소가 됩니다.
4. `site.config.json`의 `SITE_ORIGIN`에 정식 주소를 적고 커밋합니다. 첫 링크를 보낸 뒤에는 바꾸지 않습니다.
5. 배포가 끝나면 카드 이미지가 진짜 PNG인지 확인합니다. 없는 파일도 SPA 재작성 때문에 200 HTML이 오기 때문입니다.
   ```sh
   curl -sI https://<정식 주소>/og/<파일 이름>.png | grep -i content-type
   # content-type: image/png
   ```
6. 링크 하나를 카톡에 붙여 넣어 미리보기를 확인합니다.

deploy preview도 정식 `SITE_ORIGIN`을 쓰므로, 새로 추가한 id의 카드는 정식 배포 전까지 메신저에서 깨져 보입니다. preview 링크로는 카톡 미리보기를 시험하지 마세요.
