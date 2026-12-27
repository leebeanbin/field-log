# Field Log

[![test](https://github.com/leebeanbin/field-log/actions/workflows/test.yml/badge.svg)](https://github.com/leebeanbin/field-log/actions/workflows/test.yml) [![demo](https://github.com/leebeanbin/field-log/actions/workflows/pages.yml/badge.svg)](https://leebeanbin.github.io/field-log/) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

해외 현장 팀(3명)이 출장 중에 실제로 쓴 휴대폰 장부입니다. 영수증, 출퇴근, 현장 이슈, 수집 수집률, 보고서를 한 화면에서 처리합니다.
팀원의 요청을 받아 **7일 동안 55번 고쳐 내놓았고**(2026-12-17 ~ 12-23), 버전마다 요청 · 판단 · 확인을 커밋과 문서에 남겼습니다.
계산은 단위 테스트 90개와 변이 테스트 74개, 화면은 브라우저 테스트 29종과 iPhone·Mac Safari·VoiceOver 교차검증으로 확인하고, push마다 CI가 돌립니다.

**▶ 데모: https://leebeanbin.github.io/field-log/** — 로그인 없이 열립니다. 지어낸 데이터만 들어 있습니다.
**▶ 사례 연구: https://leebeanbin.github.io/field-log/case-study/** — 문제, 55개 버전의 요청과 판단, 검증, 한계를 한 페이지로.

| 오늘 | 타임라인 | 경비 | 분석 | 보고 | 어두운 화면 |
|---|---|---|---|---|---|
| ![오늘](docs/screenshots/phone-today.png) | ![타임라인](docs/screenshots/phone-timeline.png) | ![경비](docs/screenshots/phone-money.png) | ![분석](docs/screenshots/phone-analysis.png) | ![보고](docs/screenshots/phone-report.png) | ![어두운 화면](docs/screenshots/phone-today-dark.png) |

![컴퓨터 화면](docs/screenshots/desktop-today.png)

화면은 모두 데모의 지어낸 데이터로 v54.1에서 찍었습니다(시계 12/21 15:00 고정, `node tools/screens.js`로 다시 찍음).

## 이 저장소에서 볼 수 있는 것

- **실사용에서 나온 반복:** 매 버전이 현장의 요청 하나에서 시작합니다. 요청, 바꾼 것, 판단, 확인한 방법은 [CHANGELOG](docs/CHANGELOG.md)에, 검토한 안과 대가는 [설계 결정 37개](docs/DECISIONS.md)에 있습니다.
- **틀리면 안 되는 계산:** 경비 한도, 법정 휴게·연장·야간·주 52시간, 이슈로 멈춘 시간, 수집 수집률. 규칙과 손으로 맞춘 예시는 [CALCULATIONS](docs/CALCULATIONS.md)에 있습니다. 예를 들어 자동 처리는 퇴근 시각을 **늦출 수만 있고 앞당길 수 없습니다**(v54).
- **검증을 여러 겹으로:** 손계산 → 변이(심은 실수를 테스트가 다 잡는지) → 1분 단위 독립 계산과 세 브라우저 화면 대조 → 사용 흐름. [TESTING](docs/TESTING.md)
- **접근성과 보안:** KWCAG 2.2 항목별 구현([ACCESSIBILITY](docs/ACCESSIBILITY.md)), 메일·영수증처럼 믿을 수 없는 입력을 다루는 방법([SECURITY](docs/SECURITY.md)).
- **런타임 위에서의 설계:** claude.ai 아티팩트(HTML 한 장)의 DB, 파일, Claude 호출, Gmail 커넥터, 실시간 방을 씁니다. 각 기능은 그 능력이 없을 때도 동작하도록 만들었습니다(데모가 그 예입니다). [ARCHITECTURE](docs/ARCHITECTURE.md)

## 기능

- **영수증:** 사진·PDF를 올리거나 Gmail의 영수증 메일을 가져오면 Claude가 날짜·시각·업체·금액·분류를 읽어 장부에 넣고 팀 하루 한도와 비교합니다. 같은 파일은 지문으로 한 번만 처리하고, 출퇴근·식사 이동 Uber는 용도별로 정산합니다. Uber는 내린 시각까지 읽습니다.
- **출퇴근:** 지금 출근 → 휴게 → 지금 퇴근 → 근무 확정. 확정할 때 법정 기준을 확인하고, 퇴근 누락은 다음 날 알립니다. 교통 영수증의 도착 시각으로 출퇴근을 제안합니다.
- **이슈와 업무 일지:** 현장 이슈를 시각·기간·진행 기록과 함께 남기고, 작업을 작업 멈춤 이슈는 수집률 계산에서 뺍니다.
- **수집 수집률:** 중간중간 적은 수집 시간으로 수집률(수집 ÷ 실제 일한 시간)과 시간당 수집을 다시 계산합니다. 기록이 모자라 숫자가 틀릴 수 있으면 알리고 고칠 곳으로 보냅니다.
- **보고:** 일일·기간 보고와 용역 보고서(Word)를 기록에서 조립하고, Claude로 초안을 다듬습니다. 마감까지 날마다 얼마를 모아야 하는지 계산합니다.
- **영수증 폴더:** 내 Mac의 `영수증/` 폴더를 장부와 맞추고(`tools/receipts`), 정산 뒤에는 보관 확인 코드를 거쳐 원본을 옮깁니다.

## 데모

- **링크:** https://leebeanbin.github.io/field-log/ ([tools/site.js](tools/site.js)가 만들고 main에 push할 때마다 GitHub Pages에 올라갑니다)
- 실제 장부와 **같은 앱 파일**에 테스트용 런타임과 [지어낸 데이터](demo)를 넣었습니다. 시계는 12/21 15:00에서 흐릅니다.
- 입력한 것은 페이지 안에만 있고 새로 고치면 처음으로 돌아갑니다. 브라우저 밖으로 나가는 것은 없습니다.
- Claude(영수증 자동 읽기·초안 다듬기), Gmail, 팀 실시간 표시는 꺼져 있고, 앱이 그 사실을 화면에 알립니다. 보고서 내려받기(Word·Markdown)는 됩니다.

## 문서

| 문서 | 내용 |
|---|---|
| [사례 연구](https://leebeanbin.github.io/field-log/case-study/) | 한 페이지 요약: 문제 · 버전별 요청과 판단 · 검증 · 측정 · 한계 (원본 [docs/case-study](docs/case-study)) |
| [CHANGELOG](docs/CHANGELOG.md) | 0단계(폴더 정리)부터 v55까지 버전마다 요청 · 바뀐 것 · 판단 · 확인 |
| [DECISIONS](docs/DECISIONS.md) | 설계 결정 37개: 상황, 검토한 안, 결정, 대가 |
| [CALCULATIONS](docs/CALCULATIONS.md) | 경비·근무·출퇴근·이슈 시간·수집률·목표 계산 규칙, 손으로 맞춘 예시, 틀릴 수 있을 때의 알림 |
| [TESTING](docs/TESTING.md) | 교차검증 워크플로, mock 런타임, 실제 기기 확인, 테스트가 찾은 버그 |
| [ACCESSIBILITY](docs/ACCESSIBILITY.md) | KWCAG 2.2 항목별 구현과 확인 방법 |
| [SECURITY](docs/SECURITY.md) | 믿지 않는 입력과 막는 방법 |
| [DESIGN](docs/DESIGN.md) | 디자인 규칙을 어디서 어떻게 가져왔는지 |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | 아티팩트 런타임, 데이터 모델, 코드 구성 |

**버전별 첫 화면:** [docs/evolution/all-versions.png](docs/evolution/all-versions.png)는 v1~v22를 같은 예시 데이터로 띄운 21장입니다(v20은 단독 파일이 남지 않아 빠졌고, v23은 v22와 화면이 같습니다).

## 저장소 구성

```
src/                   앱 소스, 업무 영역별 (고칠 때는 여기)
  shared/              날짜·시간·돈 표시, 공통 화면 조각
  trip/ expense/ attendance/ issues/ scope/ collection/ reporting/ storage/   영역마다 rules.js(계산) + ui.js(화면)
  app/                 화면 조립, 시작
app/expense-app.html   빌드 결과, claude.ai에 게시하는 파일 한 장
tools/build.js         src/ → app/expense-app.html (--check: CI에서 같은지 확인)
tools/site.js          공개 데모 페이지 (앱 + 테스트 런타임 + 데모 데이터) + 사례 연구
tools/screens.js       README 화면 캡처를 데모에서 다시 찍기
tools/receipts/        내 Mac의 영수증 폴더 관리 (sync · inbox --watch · verify · archive-code · upkeep …)
harness/               테스트: 단위(영역별) · 변이 · 교차검증 · mock 런타임 · Playwright 브라우저 테스트
demo/seed.json         데모 데이터 (지어낸 값)
docs/                  위 문서, 사례 연구, 화면 캡처, 버전별 첫 화면
```

## 버전 이력 보기

```sh
git log --oneline          # 기능 단위 커밋, 본문에 요청 · 판단 · 확인
git show v14               # 특정 버전의 코드와 설명
git diff v17 v18 -- app/   # 두 버전 사이에 바뀐 코드
```

v1·v2는 작업 대화 기록에 남아 있던 원본 파일로, v4는 게시 2분 전 원본으로 복원했습니다. v20은 단독 파일이 남아 있지 않아 v21 커밋에 함께 들어 있습니다.

## 테스트

```sh
cd harness && npm ci && npm test
```

| 종류 | 수 | 명령 |
|---|---|---|
| 계산 단위 테스트 (게시하는 HTML에서 함수를 그대로 꺼내 검사, 1초 안) | 90 | `npm run test:unit` |
| 영수증 폴더 도구 (잠금 · 원자적 쓰기 · 동시성) | 13 | `npm run test:tools` |
| 변이 테스트 (계산 규칙마다 심은 실수를 모두 잡는지) | 74/74 | `npm run test:mutate` |
| 브라우저 테스트 (iPhone 15 크기, 공개 데모 포함) | 28 | `npm run test:browser` |
| 교차검증 (1분 단위 독립 계산 ↔ 크롬·iPhone Safari·Mac Safari 화면 ↔ VoiceOver 트리) | — | `npm run crosscheck` |

`npm run verify`가 위를 모두 순서대로 돌립니다. 보고서 초안 단계는 실제 Claude CLI를 부르므로, CLI가 없으면 `SKIP_CLAUDE=1`로 건너뜁니다. Safari와 VoiceOver 대조는 macOS에서만 돕니다.

## English summary

Field Log is a phone-first expense and work log that a three-person field team used on an overseas trip. It reads receipts (photos, PDFs and Gmail) with Claude, tracks clock-in/out against labour rules, logs site issues and collection efficiency, and assembles daily and period reports. It was built as a single-file claude.ai artifact and changed 55 times in 7 days from the team's requests; each version's request, decision and check is in the commit history and [docs](docs). Calculations are covered by 82 unit tests and 73 mutants; screens by 27 browser tests and a cross-check against Safari and VoiceOver. **Live demo (made-up data, no sign-in):** https://leebeanbin.github.io/field-log/ · **Case study (Korean):** https://leebeanbin.github.io/field-log/case-study/

## 개인정보

이 저장소에는 실제 출장의 사람 이름, 연락처, 카드 정보, 원본 영수증이 없습니다. 화면 캡처, 데모, 테스트 데이터는 모두 지어낸 값입니다.

push마다 CI가, 커밋마다 pre-commit 훅이, 커밋 메시지는 commit-msg 훅이, push 전에는 pre-push 훅이 push할 커밋의 파일과 메시지를 `tools/privacy/check.js`로 확인합니다(개인 메일·계정 링크·카드 끝자리·휴대폰 번호, 실제 이름은 키 해시로). 데모 배포는 test가 통과한 커밋만 합니다. 훅 켜기: `git config core.hooksPath .githooks`

## 라이선스

[MIT](LICENSE)
