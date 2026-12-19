# CLAUDE.md

이 프로젝트에만 해당하는 규칙. 서비스 소개는 `README.md`, 사용법·빌드·데이터 레시피는 `docs/development.md`.

## 프로젝트

"게임 놀이터": 넌센스 546문제·MBTI 112문제를 스테이지로 풀고, 문제마다 링크(넌센스 `/q/<id>/`, MBTI `/m/<id>/`)로 단톡방에 낼 수 있는 무료 웹앱. 고른 방해꾼 동물이 풀이를 훼방 놓는다.

- 스택: React + TypeScript(Vite) + react-router, CSS Modules. 서버·DB 없는 정적 사이트.
- 정식 주소: https://quiz-noriteo.netlify.app (`site.config.json`의 `SITE_ORIGIN`. 바꾸지 않는다)
- 저장소: https://github.com/SeonminKim1/pj-web-app-quiz2 (공개)

## 작업 규칙: 모든 작업은 /request로

1. **모든 작업 요청은 `/request`로 들어온다**(`.claude/skills/request/SKILL.md`). 기능, 기획·수치, 디자인, 버그, 문제 추가, 개발, 문서·운영 모두. 질문·설명처럼 아무것도 바꾸지 않는 일과, 사용자가 직접 입력한 스킬(예: `/ship`, `/qa`)은 예외다. `/request` 없이 바꾸고 싶다는 말이 오면 `/request`로 처리한다.
2. `/request`는 입구다: 요청을 나누고 갈래를 정해 `/spec --no-execute --no-gate`로 이슈를 만들고, 갈래에 맞는 gstack 스킬로 처리하고, 머지 뒤 Notion을 맞춘다.
3. **갈래 표에 없거나 애매하면 정하지 말고 사용자에게 묻는다.**
4. 이슈 = 요청 이력. GitHub Project `SeonminKim1` #4: 등록 Todo → 작업 In Progress → PR 머지 Done. 라벨: `기획` `디자인` `콘텐츠` `개발` `문서` `bug` `idea`.

## 문서는 어디에

| 무엇                                        | 어디                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------ |
| 기획·디자인 (앱이 지금 어떤 모습인가)       | Notion "게임 놀이터" https://app.notion.com/p/429347b9722481039065e54009801f0c |
| 요청과 처리 이력                            | GitHub 이슈                                                                    |
| 사용법·빌드·데이터 레시피                   | `docs/development.md`                                                          |
| 구현 기록 (eng review, 코드 주석의 R·D번호) | `docs/eng/<기능>.md`                                                           |
| 기술 부채                                   | `TODOS.md`                                                                     |
| 빌드 오류 코드 / 안드로이드 출시            | `docs/errors.md` / `android/README.md`                                         |

- Notion: 기획서, 디자인 가이드, 기능 DB(앱의 한 영역 = 페이지 하나). Notion MCP로 읽고 쓴다. 기능을 고치기 전에 해당 기능 페이지를 읽고, 코드와 다르면 사용자에게 묻는다.
- 한 내용은 한 곳에만. 저장소에는 기획·디자인 문장을 두지 않고, Notion에는 이슈·PR 번호, 브랜치, 파일 경로를 쓰지 않는다.
- gstack 스킬이 남기는 기획·디자인 결정(/office-hours, /plan-ceo-review, /plan-design-review, /design-shotgun, /design-consultation)은 Notion으로 옮기고 저장소에 커밋하지 않는다. `DESIGN.md`는 만들지 않는다(디자인 가이드가 대신, 토큰 값은 `src/index.css`).
- 코드 주석의 "설계 Dn"·"Sn"은 Notion 기능 페이지의 같은 번호, "Rn"은 `docs/eng/`. 번호는 바꾸지 않는다.

## 명령

```sh
npm run dev            # 데이터·글꼴 생성 후 Vite
npm run lint           # oxlint --deny-warnings
npm run format:check
npm run typecheck      # tsc -b
npm test               # vitest run
npm run build          # 데이터 → 글꼴 → 앱 → OG 페이지 → 서비스 워커 → dist 검사
```

커밋 전에 lint, format:check, typecheck, test를 모두 통과시킨다.

## 지켜야 할 제약

Notion을 못 읽는 세션에서도 지킨다.

- **정적 서비스**: 진행(푼 문제, 골드, 보상, 설정)은 기기 `localStorage`에만. 저장·통계·공유·광고를 바꾸면 `/privacy`(`src/pages/PrivacyPage.tsx`)와 `android/store/listing.md`의 데이터 보안 답변도 고친다.
- **공개한 문제**: 정답과 주소를 바꾸지 않는다. 등록부 `data/share/*published-ids.json`은 `npm run register-ids`로만 추가한다.
- **모바일 우선**: 360px 세로 기준, 터치 영역 44px 이상. 기기의 움직임 줄이기 설정이면 움직이지 않는다.
- **개인정보**: 원본 데이터의 Slack ID·실명·사내 전용 문제는 넣지 않는다. `data/raw/`, `data/excluded/`는 커밋하지 않는다. 커밋 작성자 이메일은 GitHub noreply.
- **콘텐츠**: 혐오·차별·선정성 문제, 특정 집단을 소재로 한 말장난은 넣지 않는다(광고 정책).
- **저작권**: 출처·이용 허락이 확인되지 않은 이미지·글꼴은 넣지 않는다(글꼴은 OFL).
- **배포**: `main`에 push → Netlify가 `npm run build`(`netlify.toml`). 정식 사이트에 끌어다 놓기·CLI 배포를 쓰지 않는다. PR은 `main`에서 딴 브랜치로(쌓지 않는다).

## 고유 모듈

- 주제 설정 `src/lib/quizTopics.ts`(풀이 방식, 힌트, 한 판 단위, 칭호, 보상 표, 공유). 화면은 주제 id가 아니라 이 설정으로 분기한다.
- 문제 데이터 `data/nonsense.json`·`data/mbti.json` → `scripts/quiz-data/`가 검사하고 `public/data/quiz/`(생성물) 생성. MBTI 풀이 `src/lib/mbti.ts`·`MbtiAxesPicker`.
- 공유 카드 `scripts/og/`·`scripts/og-pages.ts`(satori + resvg, Jua TTF 동봉).
- 보상 `src/lib/rewards.ts`(보상 id는 진행에 남으니 이름을 바꾸거나 지우지 않는다), 칸 계산 `src/lib/album.ts`, 받기 기록 `src/hooks/useClaimRewards.ts`, 목록 칸 `StickerAlbum`, 그림 `RewardArt`(픽셀 격자 `src/lib/pixel/`: 엔진 `raster`, 네 색 `palette`, 보상 `rewardShapes`, 동물 `pets`).
- 동물 그림: 앱 화면은 픽셀 `PixelPet`(움직이면 `PixelPetFrames`), 앱 아이콘·공유 카드는 SVG `IconPet`(앱 화면에서 쓰지 않는다, 테스트가 막음). 크기는 그림 칸의 정수배만.
- 모자 `hatOf`·`equipHat`(`src/lib/progress.ts`), `HatRow`, `PixelPet`의 `hat`(내 동물 그림에만. 앱 아이콘·공유 카드에는 넘기지 않는다).
- 놀이터 `/playground`(`YardPage`, 풀이 화면 위쪽 띠 `Playground.tsx`와 다름). 규칙 `buyItem`·`placeItem`(`progress.ts`), 마당 기하 `src/lib/yardLayout.ts`(칸·놀이기구·다니는 바닥·서 있는 자리를 한 곳에서), 배경 그림 `pixel/yardArt.ts`(`npm run build:yard`가 PNG로 굽는다), 마당 움직임 `useYardMotion`(동물 자리는 CSS가 아니라 이 hook이 정한다)과 프레임 규칙 `src/lib/yardMotion.ts`(`stepYard`, 순수 함수: 비켜 가기·쫓기·제자리 동작·좌우 0.4초 유지).
- 방해꾼 `src/lib/pest.ts`·`pestAnimals.ts`·`pestMotion.ts`(순수 함수), `usePest`·`usePestMotion`, `PestLayer`. 움직임 줄이기 확인은 `prefersReducedMotion`·`useReducedMotion` 한 곳.
- PWA `public/manifest.webmanifest`, `scripts/sw/worker.js` → `dist/sw.js`. 안드로이드 TWA `android/`(패키지 `com.quiznoriteo.app`).

## Skill routing

gstack은 `proactive: all`. 맞는 스킬은 Skill tool로 부른다. 아래는 대신할 수 없는 필수 단계다(건너뛰면 보고에 적는다).

| 언제                              | 스킬                                                          |
| --------------------------------- | ------------------------------------------------------------- |
| 모든 작업 요청                    | /request                                                      |
| 새 기능(`feat/` 브랜치) 만들기 전 | /plan-eng-review (큰 일은 /autoplan)                          |
| 코드를 바꾼 커밋 전               | /build-check                                                  |
| UI를 바꾼 PR 전                   | /design-review                                                |
| 브라우저 동작 확인·버그 찾기      | /qa (보고만: /qa-only)                                        |
| PR 열기 전                        | /code-review high → Claude가 PR을 연다(절차는 /request 3단계) |
| PR 지켜보기(선택)                 | /ship (사용자가 입력. Claude는 시작 못 함). 머지는 사용자만   |
| `main` 머지 뒤                    | /canary https://quiz-noriteo.netlify.app                      |

쓰지 않는 스킬: iOS 스킬(/ios-*), /devex-review, /plan-devex-review, /benchmark-models, /ubicloud, /setup-gbrain, /sync-gbrain, /gstack-ship·/land-and-deploy(PR은 /request 3단계로 연다).

**Old repo:** `~/Vscode/web-app-quiz`(비공개)는 자료가 없을 때만 참고한다. 필요한 것은 이 저장소로 옮기고, 옛 저장소를 가리키거나 의존하지 않는다.

**Hooks (`.claude/settings.json`):** `log-skill.sh`는 스킬 사용을 `.gstack/skill-log.jsonl`에 한 줄씩 적는다(`by`: claude·read·user). `skill-nudge.sh`는 `gh pr merge`나 `main`에서 `git pull` 뒤 /canary, UI 파일 커밋 뒤 /design-review, 새 `feat/` 브랜치에서 /plan-eng-review를 알린다. "어떤 스킬이 돌았나"는 이 로그와 `~/.gstack/projects/web-app-quiz2/timeline.jsonl`을 같이 본다.

## Health Stack

- typecheck: npm run typecheck
- lint: npm run lint
- test: npm test
- deadcode: npx --yes knip
