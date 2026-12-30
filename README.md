# Field Log

[![test](https://github.com/leebeanbin/field-log/actions/workflows/test.yml/badge.svg)](https://github.com/leebeanbin/field-log/actions/workflows/test.yml) [![demo](https://github.com/leebeanbin/field-log/actions/workflows/pages.yml/badge.svg)](https://leebeanbin.github.io/field-log/) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

해외 현장 팀(3명)이 출장 중에 실제로 쓴 휴대폰 장부입니다. 영수증, 출퇴근, 현장 이슈, 수집률, 보고서를 한 앱에서 처리합니다.
팀의 요청을 받아 **11일 동안 v65까지 고쳐 내놓았고**(2026-12-17 ~ 12-27), 버전마다 요청 · 판단 · 확인을 커밋과 문서에 남겼습니다.
계산은 단위 테스트 110개와 변이 테스트 76개로, 화면은 브라우저 테스트 31종으로 확인하고 push마다 CI가 돌립니다. iPhone·Mac Safari·VoiceOver 대조는 Mac에서 따로 돌립니다.

**▶ 데모: https://leebeanbin.github.io/field-log/** — 로그인 없이 열립니다. 지어낸 데이터만 들어 있습니다.
**▶ 사례 연구: https://leebeanbin.github.io/field-log/case-study/** — 문제, 버전별 요청과 판단, 검증, 한계를 한 페이지로(v55까지).

| 오늘 | 타임라인 | 경비 | 분석 | 보고 | 어두운 화면 |
|---|---|---|---|---|---|
| ![오늘](docs/screenshots/phone-today.png) | ![타임라인](docs/screenshots/phone-timeline.png) | ![경비](docs/screenshots/phone-money.png) | ![분석](docs/screenshots/phone-analysis.png) | ![보고](docs/screenshots/phone-report.png) | ![어두운 화면](docs/screenshots/phone-today-dark.png) |

![컴퓨터 화면](docs/screenshots/desktop-today.png)

화면은 모두 데모의 지어낸 데이터로 v58에서 찍었습니다(시계 12/21 15:00 고정, `node tools/screens.js`로 다시 찍음). v59부터 분석 탭과 이름이 바뀌어 지금 데모와 조금 다릅니다.

**바로 가기:** [의사결정](#의사결정) · [트러블슈팅](#트러블슈팅) · [정량 평가](#정량-평가) · [기능](#기능) · [문서](#문서) · [테스트](#테스트)

## 이 저장소에서 볼 수 있는 것

- **실사용에서 나온 반복:** 매 버전이 현장의 요청 하나에서 시작합니다. 요청, 바꾼 것, 판단, 확인한 방법은 [CHANGELOG](docs/CHANGELOG.md)에, 검토한 안과 대가는 [설계 결정 40개](docs/DECISIONS.md)에 있습니다.
- **틀리면 안 되는 계산:** 경비 한도, 법정 휴게·연장·야간·주 52시간, 이슈로 멈춘 시간, 수집률. 규칙과 손으로 맞춘 예시는 [CALCULATIONS](docs/CALCULATIONS.md)에 있습니다. 예를 들어 자동 처리는 퇴근 시각을 **늦출 수만 있고 앞당길 수 없습니다**(v54).
- **검증을 여러 겹으로:** 손계산 → 변이(심은 실수를 테스트가 다 잡는지) → 1분 단위 독립 계산과 세 브라우저 화면 대조 → 사용 흐름. [TESTING](docs/TESTING.md)
- **접근성과 보안:** KWCAG 2.2 항목별 구현([ACCESSIBILITY](docs/ACCESSIBILITY.md)), 메일·영수증처럼 믿을 수 없는 입력을 다루는 방법([SECURITY](docs/SECURITY.md)).
- **런타임 위에서의 설계:** claude.ai 아티팩트(HTML 한 장)의 DB, 파일, Claude 호출, Gmail 커넥터, 실시간 방을 씁니다. 각 기능은 그 능력이 없을 때도 동작하도록 만들었습니다(데모가 그 예입니다). [ARCHITECTURE](docs/ARCHITECTURE.md)

## 의사결정

40개 가운데 앱의 모양을 정한 것들입니다. 상황과 검토한 안 전체는 [DECISIONS](docs/DECISIONS.md)에 있습니다.

| 결정 | 검토한 안 | 이유 | 감수한 것 |
|---|---|---|---|
| **claude.ai 아티팩트 웹앱** (D1) | 엑셀과 스크립트, 공유 스프레드시트 | 휴대폰과 컴퓨터에서 같은 장부를 보고 원본 파일도 함께 보관 | claude.ai 밖에서는 돌지 않음. 그래서 시험용 런타임을 따로 만듦 |
| **한도는 팀 합계로** (D2) | 영수증마다 쓴 사람을 정해 사람별로 | 모든 결제가 한 카드라 영수증만으로는 누가 썼는지 모름 | 결제한 사람은 정산용으로만 기록 |
| **지어낸 값보다 빈 값** (D3) | Claude가 읽은 값을 그대로 | 가게 이름이 없는 영수증에 이름을 지어낸 적이 있음 | 사람이 채울 칸이 생김 |
| **틀릴 수 있는 숫자는 고치지 말고 알리기** (D21) | 빠진 값을 추정해서 채우기 | 추정한 값이 보고서에 사실처럼 올라감 | 알림이 늘어남 |
| **수집률 = 수집 ÷ 실제 일한 시간** (D10) | 수집 ÷ 전체 근무 | 전체 근무로 나누면 이슈로 잃은 시간이 수집률에 묻힘 | 이슈 시간을 적어야 정확함 |
| **메일함마다 읽는 쪽, 장부에는 쓰는 쪽 하나** (D26) | 앱마다 직접 장부에 쓰기 | 같은 메일이 두 사람에게 와도 한 번만 반영 | 앱이 하나도 열려 있지 않으면 반영이 늦어짐 |
| **하루 기록은 바뀐 칸만 저장** (D39) | 하루 문서를 통째로 저장 | 두 휴대폰이 거의 같이 저장하면 앞사람의 칸이 지워짐 | 같은 칸을 동시에 고치면 나중 것이 이김 |
| **개인정보는 기계로 막기** (D37) | 사람이 규칙을 지키기 (그 전의 방식) | 실제 장부 링크가 공개된 일이 있어, 사람에게만 맡기지 않기로 함 | 이름 목록의 키가 없는 사람은 모양 검사만 됨 |
| **보고 초안은 퇴근할 때, 확인은 아침에** (D40) | 휴대폰 푸시 알림 | 퇴근할 때 바로 채워 두고 다음 날 아침에 보고 고치고 싶다는 요청 | 아티팩트는 기기 알림 권한을 받을 수 없어 앱 안 카드로만 알림 |

원칙 하나는 예외가 없습니다. **자동 처리는 퇴근 시각을 늦출 수만 있고 앞당길 수 없습니다.**

## 트러블슈팅

| 증상 | 원인 | 고친 것 | 버전 |
|---|---|---|---|
| 팀원이 넣은 출근 시각이 사라짐 | 내 휴대폰에 있던 하루 문서를 통째로 덮어씀 | 바뀐 칸만 저장. 두 휴대폰이 같은 날을 고치는 테스트 추가 | v56 |
| 확인할 때 100%이던 수집률이 퇴근하면 42% | 퇴근하면 기준이 마지막 확인에서 하루 전체로 바뀜 | 늘 마지막 확인 시각까지로 셈. 그 뒤는 "수집 기록 없음"으로 따로 적음 | v65 |
| 근무 확정 창을 15:00에 열고 15:12에 누르면 퇴근이 15:00 | 창을 연 시각에 퇴근을 고정 | 직접 고르지 않으면 시계를 따라감 | v60 |
| 자정을 넘긴 근무에서 00:10 이슈가 빠짐 | 이슈 날짜가 다음 날이라 걸러짐 | 근무를 시작한 날에 넣음 | v29 |
| 어제 시작한 이슈가 오늘 근무 전체를 덮어 수집률이 "—" | 진행 중인 이슈를 날마다 하루 종일로 셈 | 이슈 시간을 세는 날을 정함 | v19 |
| Uber 시각과 가게 이름을 잘못 읽음 | 분석 지시에 규칙이 모자람 | 실제 영수증으로 규칙을 정하고 답을 한 번 더 검사. 9장 중 9장 일치 | v3 |
| 게시한 장부가 저장소 코드와 다름 | claude.ai에서 화면을 직접 고침 | 그 수정을 소스로 옮김. CI가 소스와 빌드 결과가 같은지 확인 | v57 |
| 변이 테스트가 30/30으로 잘못 나옴 | 변이와 상관없이 매번 실패하고 있었음 | 고치지 않은 사본이 통과하는지 먼저 확인 | v34 뒤 |
| 교차검증이 1~2%p 어긋났는데 통과로 여김 | 사람이 출력의 마지막 줄만 읽음 | 첫 줄의 판정과 종료 코드로 판단 | v65 |

**현장에서:** 컨베이어 벨트가 고장 나 셋업 시간이 두 배가 된 날, 하루 수집률이 이전의 약 3분의 2로 떨어진 것을 장부로 찾았습니다. 한 명이 셋업을 맡고 배치표를 만든 다음 날 오후 구간은 이전 평균의 약 1.1배였습니다. 하루 전체로는 아직 이전에 못 미쳤습니다. ([사례 연구](https://leebeanbin.github.io/field-log/case-study/))

## 정량 평가

잰 때가 다르므로 버전을 함께 적습니다. `npm run bench`와 테스트로 다시 잴 수 있습니다.

| 무엇을 | 결과 | 잰 때 |
|---|---|---|
| 계산 단위 테스트 · 영수증 폴더 도구 | 110/110 · 13/13 | v65 |
| 일부러 심은 계산 실수를 테스트가 잡은 수 | 처음 27/30 → 76/76 | v34 뒤 → v65 |
| 실제 장부를 따로 계산해 화면과 비교 (12/17~12/21) | 모든 날 분 단위까지 일치 | v55 |
| 실제 사용 (12/15~12/23) | 영수증 63건, 이슈 45건, 메일 자동 반영 9통 | v55 |
| 출근 · 휴게 시작 · 휴게 끝 | 각 1번 누름 | v34 |
| 퇴근 확정 · 수집 확인 · 이슈 기록 | 각 2번 누름 | v34 |
| 도움말 글자 수 | 1,047자 → 107자 | v52 |
| 사진 영수증 4장의 크기 | 10.6MB → 0.24MB | v42 |
| 디자인 점검 점수 (40점 만점, AI 검토자가 매김) | 24 → 27 → 30 → 39 | v55 → v60 |
| 앱 파일 한 장 | 545KB(압축 163KB) → 677KB(압축 207KB) | v55 → v65 |
| 첫 화면까지 | 0.27초 (5번의 중앙값, 로컬) | v55 |

**앱 파일은 커지고 있습니다.** 첫 화면 시간은 v55 뒤로 다시 재지 않았습니다. 손으로 정산할 때와 비교한 시간 절약도 이전 기록이 없어 재지 않았습니다. 사용자는 한 팀뿐이라 다른 팀에도 맞는지는 모릅니다.

## 기능

- **영수증:** 사진·PDF를 올리거나 Gmail의 영수증 메일을 가져오면 Claude가 날짜·시각·업체·금액·분류를 읽어 장부에 넣고 팀 하루 한도와 비교합니다. 같은 파일은 지문으로 한 번만 처리하고, 출퇴근·식사 이동 Uber는 용도별로 정산합니다. Uber는 내린 시각까지 읽습니다.
- **출퇴근:** 지금 출근 → 휴게 → 지금 퇴근 → 근무 확정. 확정할 때 법정 기준을 확인하고, 퇴근 누락은 다음 날 알립니다. 교통 영수증의 도착 시각으로 출퇴근을 제안합니다.
- **이슈와 업무 일지:** 현장 이슈를 시각·기간·진행 기록과 함께 남깁니다. 작업이 멈춘 이슈의 시간은 수집률 계산에서 빼고, 작업이 느려진 이슈는 전후 수집률로 비교합니다.
- **수집률:** 중간중간 적은 수집 시간으로 수집률(수집 ÷ 실제 일한 시간)과 시간당 수집을 다시 계산합니다. 기록이 모자라 숫자가 틀릴 수 있으면 알리고 고칠 곳으로 보냅니다.
- **보고:** 일일·기간 보고와 용역 보고서(Word)를 기록에서 조립하고, Claude로 초안을 다듬습니다. 마감까지 날마다 얼마를 모아야 하는지 계산합니다.
- **하루 마감(v65):** 팀장이 퇴근하면 그날 일일 보고 초안을 만들고, 다음 날 아침 오늘 화면 맨 위에서 확인합니다. Claude로 고칠 때는 바뀐 줄을 먼저 보여 줍니다.
- **팀장과 팀원(v63):** claude.ai 공유 권한을 그대로 따릅니다. 팀원은 자기 기록만 고치고, 보고와 출장 설정은 팀장만 씁니다.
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
| [CHANGELOG](docs/CHANGELOG.md) | 0단계(폴더 정리)부터 v65까지 버전마다 요청 · 바뀐 것 · 판단 · 확인 |
| [DECISIONS](docs/DECISIONS.md) | 설계 결정 40개: 상황, 검토한 안, 결정, 대가 |
| [CALCULATIONS](docs/CALCULATIONS.md) | 경비·근무·출퇴근·이슈 시간·수집률·목표 계산 규칙, 손으로 맞춘 예시, 틀릴 수 있을 때의 알림 |
| [TESTING](docs/TESTING.md) | 교차검증 워크플로, mock 런타임, 실제 기기 확인, 테스트가 찾은 버그 |
| [SCENARIOS](docs/SCENARIOS.md) | 팀장·팀원 역할, 처음 쓰는 테스터가 따라 한 순서와 찾은 것 |
| [ACCESSIBILITY](docs/ACCESSIBILITY.md) | KWCAG 2.2 항목별 구현과 확인 방법 |
| [SECURITY](docs/SECURITY.md) | 믿지 않는 입력과 막는 방법 |
| [DESIGN](docs/DESIGN.md) | 디자인 규칙을 어디서 어떻게 가져왔는지 |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | 아티팩트 런타임, 데이터 모델, 코드 구성 |

**버전별 첫 화면:** [docs/evolution/all-versions.png](docs/evolution/all-versions.png)는 v1~v22를 같은 예시 데이터로 띄운 21장입니다(v20은 단독 파일이 남지 않아 빠졌고, v23은 v22와 화면이 같습니다).

## 저장소 구성

```
src/                   앱 소스, 업무 영역별 (고칠 때는 여기)
  shared/              날짜·시간·돈 표시, 공통 화면 조각
  trip/ expense/ attendance/ issues/ scope/ collection/ reporting/ messaging/ storage/   영역마다 rules.js(계산) + ui.js(화면)
  app/                 화면 조립, 문서 정리(normalize), 시작
app/expense-app.html   빌드 결과, claude.ai에 게시하는 파일 한 장
tools/build.js         src/ → app/expense-app.html (--check: CI에서 같은지 확인)
tools/site.js          공개 데모 페이지 (앱 + 테스트 런타임 + 데모 데이터) + 사례 연구
tools/screens.js       README 화면 캡처를 데모에서 다시 찍기
tools/privacy/         공개하면 안 되는 이름·메일·카드 검사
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
| 계산 단위 테스트 (게시하는 HTML에서 함수를 그대로 꺼내 검사, 1초 안) | 110 | `npm run test:unit` |
| 영수증 폴더 도구 (잠금 · 원자적 쓰기 · 동시성) | 13 | `npm run test:tools` |
| 변이 테스트 (계산 규칙마다 심은 실수를 모두 잡는지) | 76/76 | `npm run test:mutate` |
| 브라우저 테스트 (iPhone 15 크기, 공개 데모와 접근성 포함) | 31 | `npm run test:browser` |
| 교차검증 (1분 단위 독립 계산 ↔ 크롬·iPhone Safari·Mac Safari 화면 ↔ VoiceOver 트리) | — | `npm run crosscheck` |

`npm run verify`가 위를 모두 순서대로 돌립니다. 보고서 초안 단계는 실제 Claude CLI를 부르므로, CLI가 없으면 `SKIP_CLAUDE=1`로 건너뜁니다. Safari와 VoiceOver 대조는 macOS에서만 돕니다.

## English summary

Field Log is a phone-first expense and work log that a three-person field team used on an overseas trip. It reads receipts (photos, PDFs and Gmail) with Claude, tracks clock-in/out against labour rules, logs site issues and the collection rate, and assembles daily and period reports. It was built as a single-file claude.ai artifact and went through 65 versions in 11 days from the team's requests; each version's request, decision and check is in the commit history and [docs](docs). Calculations are covered by 110 unit tests and 76 mutants; screens by 31 browser tests and a cross-check against Safari and VoiceOver. **Live demo (made-up data, no sign-in):** https://leebeanbin.github.io/field-log/ · **Case study (Korean, up to v55):** https://leebeanbin.github.io/field-log/case-study/

## 개인정보

이 저장소에는 실제 출장의 사람 이름, 연락처, 카드 정보, 원본 영수증이 없습니다. 화면 캡처, 데모, 테스트 데이터는 모두 지어낸 값입니다.

push마다 CI가, 커밋마다 pre-commit 훅이, 커밋 메시지는 commit-msg 훅이, push 전에는 pre-push 훅이 push할 커밋의 파일과 메시지를 `tools/privacy/check.js`로 확인합니다(개인 메일·계정 링크·카드 끝자리·휴대폰 번호, 실제 이름은 키 해시로). 데모 배포는 test가 통과한 커밋만 합니다. 훅 켜기: `git config core.hooksPath .githooks`

## 라이선스

[MIT](LICENSE)
