# Field Log

[![test](https://github.com/leebeanbin/field-log/actions/workflows/test.yml/badge.svg)](https://github.com/leebeanbin/field-log/actions/workflows/test.yml) [![demo](https://github.com/leebeanbin/field-log/actions/workflows/pages.yml/badge.svg)](https://leebeanbin.github.io/field-log/) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE) · [English summary](#english-summary)

해외 현장 팀(3명)의 출장을 관리하며 실제로 쓴 휴대폰 장부입니다. 영수증, 출퇴근, 현장 이슈, 보고서를 한 앱에서 처리합니다.

- **쓰면서 고쳤습니다.** 2026-12-17부터 12-27까지 11일 동안 v65까지 냈고, 지금은 v67입니다. 무엇을 왜 바꿨는지 버전마다 적었습니다.
- **영수증은 넣으면 읽습니다.** 사진, PDF, 영수증 메일에서 날짜와 금액을 읽어 팀 하루 한도와 비교합니다.
- **틀릴 수 있는 숫자는 틀릴 수 있다고 알립니다.** 빠진 값을 짐작해서 채우지 않습니다.

**▶ 데모: https://leebeanbin.github.io/field-log/** 로그인 없이 열립니다. 지어낸 데이터만 들어 있습니다.
**▶ 사례 연구: https://leebeanbin.github.io/field-log/case-study/** 문제, 버전별 요청과 판단, 검증, 한계를 한 페이지에 정리했습니다.

| 오늘 | 타임라인 | 경비 | 분석 | 보고 | 어두운 화면 |
|---|---|---|---|---|---|
| ![오늘](docs/screenshots/phone-today.png) | ![타임라인](docs/screenshots/phone-timeline.png) | ![경비](docs/screenshots/phone-money.png) | ![분석](docs/screenshots/phone-analysis.png) | ![보고](docs/screenshots/phone-report.png) | ![어두운 화면](docs/screenshots/phone-today-dark.png) |

![컴퓨터 화면](docs/screenshots/desktop-today.png)

화면은 모두 데모의 지어낸 데이터로 v65에서 찍었습니다(시계 12/21 15:00 고정, `node tools/screens.js`로 다시 찍음).

**용어:** **수집률**은 데이터를 모은 시간을 실제 일한 시간으로 나눈 값입니다. 실제 일한 시간은 근무에서 휴게와 작업이 멈춘 시간을 뺀 것입니다. **이슈**는 장비 고장처럼 작업을 멈추거나 늦춘 일입니다.

**바로 가기:** [기능](#기능) · [현장에서 쓴 결과](#현장에서-쓴-결과) · [다른 출장에 쓰기](#다른-출장에-쓰기) · [의사결정](#의사결정) · [트러블슈팅](#트러블슈팅) · [정량 평가](#정량-평가) · [테스트](#테스트) · [문서](#문서)

## 기능

- **영수증:** 사진·PDF를 올리거나 Gmail의 영수증 메일을 가져오면 Claude가 날짜·시각·업체·금액·분류를 읽어 장부에 넣고, 한도 안 경비를 팀 하루 한도와 비교합니다. 같은 파일은 파일 지문으로 알아보고 한 번만 처리합니다. Uber는 내린 시각까지 읽고, 출퇴근·식사 이동 같은 용도별로 정산합니다.
- **출퇴근:** 지금 출근 → 휴게 → 지금 퇴근 → 근무 확정 순서로 기록합니다. 확정할 때 법정 기준을 확인하고, 퇴근 기록이 빠졌으면 다음 날 알립니다. 교통 영수증의 도착 시각으로 출퇴근을 제안합니다.
- **이슈와 업무 일지:** 현장 이슈를 시각·기간·진행 기록과 함께 남깁니다. 작업 멈춤 이슈의 시간은 실제 일한 시간에서 빼고, 작업 느려짐 이슈는 이슈 전후의 수집률을 비교합니다.
- **수집률:** 중간중간 적은 수집 시간으로 수집률(수집 ÷ 실제 일한 시간)과 시간당 수집을 다시 계산합니다. 기록이 모자라 숫자가 틀릴 수 있으면 알리고 고칠 곳으로 보냅니다.
- **보고:** 일일·기간 보고와 용역 보고서를 기록에서 조립하고, Claude로 초안을 다듬습니다. PDF와 Word로 저장합니다. 마감까지 날마다 얼마를 모아야 하는지 계산합니다.
- **하루 마감(v65):** 팀장이 퇴근하면 그날 일일 보고 초안을 만들고, 다음 날 아침 오늘 화면 맨 위에서 확인합니다. Claude로 고칠 때는 바뀐 줄을 먼저 보여 줍니다.
- **팀장과 팀원(v63):** claude.ai 공유 권한을 그대로 따릅니다. 화면에서 팀원은 자기 기록만 고치고, 보고와 출장 설정은 팀장만 씁니다. 설정과 보고서, 양식은 서버도 막습니다(v66). 남의 기록 고치기는 화면에서만 막습니다.
- **영수증 폴더:** 내 Mac의 `영수증/` 폴더를 장부와 맞추고(`tools/receipts`), 정산 뒤에는 보관 확인 코드를 거쳐 원본을 옮깁니다.

## 현장에서 쓴 결과

- **기록:** 12/15~12/23의 영수증 63건과 이슈 45건을 담았습니다. 앱을 만든 12/17보다 앞선 기록은 나중에 넣었습니다. Uber 영수증 메일 9통은 사람이 넣지 않아도 장부에 반영됐습니다.
- **병목 찾기:** 컨베이어 벨트가 고장 나 셋업 시간이 두 배가 된 날, 하루 수집률이 고장 전의 약 3분의 2로 떨어진 것을 장부에서 확인했습니다. 그 뒤 한 명이 셋업을 맡고 배치표를 만들었습니다.
- **조치 뒤:** 다음 날 오후 구간의 수집률은 고장 전 평균의 약 1.1배였습니다. 하루 전체 수집률은 아직 고장 전에 못 미쳤습니다. 자세한 내용은 [사례 연구](https://leebeanbin.github.io/field-log/case-study/)에 있습니다.

## 의사결정

설계 결정 40개 가운데 앱의 모양을 정한 9개입니다. 나머지는 [DECISIONS](docs/DECISIONS.md)에 있습니다.

| 결정 | 검토한 안 | 이유 | 감수한 것 |
|---|---|---|---|
| **claude.ai 아티팩트 웹앱** (D1) | 엑셀과 스크립트, 공유 스프레드시트 | 휴대폰과 컴퓨터에서 같은 장부를 보고 원본 파일도 함께 보관 | claude.ai 밖에서는 돌지 않음. 그래서 시험용 런타임을 따로 만듦 |
| **한도는 팀 합계로** (D2) | 영수증마다 쓴 사람을 정해 사람별로 | 모든 결제가 한 카드라 영수증만으로는 누가 썼는지 모름 | 결제한 사람은 정산용으로만 기록 |
| **지어낸 값보다 빈 값** (D3) | Claude가 읽은 값을 그대로 (그 전의 방식) | 가게 이름이 없는 영수증에 이름을 지어낸 적이 있음 | 사람이 채울 칸이 생김 |
| **틀릴 수 있는 숫자는 고치지 말고 알리기** (D21) | 빠진 값을 추정해서 채우기 | 추정한 값이 보고서에 사실처럼 올라감 | 알림이 늘어남 |
| **수집률 = 수집 ÷ 실제 일한 시간** (D10) | 수집 ÷ 전체 근무 | 전체 근무로 나누면 이슈로 잃은 시간이 수집률에 묻힘 | 이슈 시간을 적어야 정확함 |
| **메일은 각자의 앱이 읽고, 장부에는 한 곳에서만 쓰기** (D26) | 각자의 앱이 장부에 직접 쓰기 | 같은 메일이 두 사람에게 와도 장부에는 한 번만 반영됨 | 앱이 하나도 열려 있지 않으면 반영이 늦어짐 |
| **하루 기록은 바뀐 칸만 저장** (D39) | 하루 문서를 통째로 저장 (그 전의 방식) | 두 휴대폰이 거의 같이 저장하면 앞사람의 칸이 지워짐 | 같은 칸을 동시에 고치면 나중 것이 이김 |
| **개인정보는 기계로 막기** (D37) | 사람이 규칙을 지키기 (그 전의 방식) | 실제 장부 링크가 공개된 일이 있어, 사람에게만 맡기지 않기로 함 | 이름 목록의 키가 없는 사람은 메일·카드 번호 같은 형식만 검사할 수 있음 |
| **보고 초안은 퇴근할 때, 확인은 아침에** (D40) | 휴대폰 푸시 알림 | 퇴근할 때 바로 채워 두고 다음 날 아침에 보고 고치고 싶다는 요청 | 아티팩트는 기기 알림 권한을 받을 수 없어 앱 안 카드로만 알림 |

**원칙 하나를 테스트로 지킵니다.** 자동 처리는 퇴근 시각을 늦출 수만 있고 앞당길 수 없습니다(v54). v60에서 이 원칙이 깨지던 경로 두 개를 찾아 막았습니다.

## 트러블슈팅

| 증상 | 원인 | 고친 것 | 버전 |
|---|---|---|---|
| 팀원이 넣은 출근 시각이 사라짐 | 내 휴대폰에 있던 하루 문서를 통째로 덮어씀 | 바뀐 칸만 저장. 두 휴대폰이 같은 날을 고치는 테스트 추가 | v56, 남은 경로는 v64 |
| 수집을 확인할 때 100%이던 수집률이 퇴근하면 42%로 떨어짐 | 퇴근하면 계산 구간이 "마지막 수집 확인까지"에서 "하루 전체"로 바뀜 | 퇴근한 뒤에도 마지막 수집 확인 시각까지만 계산. 그 뒤 시간은 "수집 기록 없음"으로 따로 표시 | v65 |
| 근무 확정 창을 15:00에 열고 15:12에 확정하면 퇴근이 15:00으로 저장됨 | 퇴근 시각이 창을 연 시각으로 고정됨 | 퇴근 시각을 직접 고르지 않으면 현재 시각을 따라가게 함 | v60 |
| 자정을 넘긴 근무에서 00:10에 생긴 이슈가 수집률 계산에서 빠짐 | 이슈 날짜가 다음 날이라 걸러짐 | 근무를 시작한 날의 이슈로 계산 | v29 |
| 어제 시작한 이슈가 오늘 근무 전체를 덮어 수집률이 "—" | 진행 중인 이슈를 날마다 하루 종일로 계산 | 이슈 시간을 시작한 날과, 자정을 넘겨 끝났다면 끝난 날에만 계산 | v19 |
| Uber 시각을 내린 시각으로 읽고, 가게 이름이 없는 영수증에 이름을 지어냄 | 분석 지시에 규칙이 모자람 | 실제 영수증으로 규칙을 정하고, Claude의 답을 앱에서 한 번 더 검사. 영수증 9장이 모두 일치 | v3 |
| 게시한 장부가 저장소 코드와 다름 | claude.ai에서 화면을 직접 고침 | 그 수정을 소스로 옮김. 줄 수가 같은 채로 바뀐 곳은 놓쳤을 수 있음 | v57 |
| 변이 테스트 결과가 30/30으로 잘못 나옴 | 테스트가 변이와 상관없이 매번 실패해서, 실수를 모두 잡은 것처럼 보임 | 실수를 심지 않은 사본이 테스트를 통과하는지 먼저 확인 | v34 뒤 |
| 새 출장을 만들면 지난 출장의 누적 수집, 지난 마감일, 고객 이름이 따라옴 | 설정을 통째로 복사함 | 규정과 팀원만 가져오게 하고, 단위 테스트로 지킴 | v67 |
| 교차검증 값이 1~2%p 어긋났는데도 통과한 것으로 판단함 | 사람이 출력의 마지막 줄만 읽음 | 독립 계산을 새 규칙으로 고침. 이제 첫 줄의 판정과 종료 코드로 판단 | v65 |

## 정량 평가

잰 때가 다르므로 버전을 함께 적습니다.

**정확성**

| 무엇을 | 결과 | 잰 때 |
|---|---|---|
| 계산 단위 테스트 · 영수증 폴더 도구 | 111/111 · 13/13 | v67 |
| 일부러 심은 계산 실수를 테스트가 잡은 수 | 처음 27/30 → 78/78 | v34 뒤 → v67 |
| 실제 장부를 따로 계산해 앱의 계산과 비교 (12/17~12/21) | 모든 날 분 단위까지 일치 | v47 |
| 실제 장부를 따로 계산해 분석 화면과 비교 | 일자별 값은 분 단위까지 일치. 다른 곳 4개를 찾아 고침 | v62 |
| 실제 영수증 9장을 Claude가 읽은 결과 | 9장 모두 일치 | v3 |

**편하게**

| 무엇을 | 결과 | 잰 때 |
|---|---|---|
| 출근 · 휴게 끝을 기록할 때 누르는 횟수 | 각 1번 | v34 |
| 퇴근 확정 · 수집 확인에 누르는 횟수 | 각 2번 | v34 |
| 휴게 시작에 누르는 횟수 | 1번 → 2번. 누르면 먼저 물음 | v34 → v65 |
| 이슈 기록에 누르는 횟수 (휴대폰) | 2번 → 3번. 기록 버튼을 ＋ 한 곳에 모음 | v34 → v65 |
| 도움말 글자 수 | 1,047자 → 107자 | v52 |

**가벼움**

| 무엇을 | 결과 | 잰 때 |
|---|---|---|
| 사진 영수증 4장 | 원본 10.6MB → 화면용 스캔본 0.24MB. 원본은 정산할 때까지 따로 보관 | v42 |
| 앱 파일 한 장 | 546KB(압축 약 164KB) → 678KB(압축 약 208KB) | v55 → v65 |
| 첫 화면까지 (5번의 중앙값, 라이브러리도 로컬에서 받음) | 약 0.23초 → 약 0.22초. 차이 없음 | v55 → v65, 12/30에 같은 조건으로 잼 |

앱 파일은 커지고 있지만 첫 화면 시간은 늘지 않았습니다.

**확인하지 못한 것**

- 손으로 정산할 때와 비교한 시간 절약. 이전 기록이 없습니다.
- 다른 팀에도 맞는지. 사용자는 한 팀뿐입니다.
- 실제 iPhone의 VoiceOver와 카메라 바로 촬영. 시뮬레이터와 Mac에서만 확인했습니다.

## 테스트

main에 push하거나 PR을 열 때마다 CI가 돌립니다. 교차검증 가운데 Safari와 VoiceOver 대조만 Mac에서 따로 돌립니다.

```sh
cd harness && npm ci
npx playwright install chromium   # 이미 크롬이 있으면 CHROMIUM_PATH=/path/to/chrome
SKIP_CLAUDE=1 npm test            # Claude CLI가 있으면 SKIP_CLAUDE 없이
```

| 종류 | 수 | 명령 |
|---|---|---|
| 계산 단위 테스트 (게시하는 HTML에서 함수를 그대로 꺼내 검사, 1초 안) | 111 | `npm run test:unit` |
| 영수증 폴더 도구 (잠금 · 원자적 쓰기 · 동시성) | 13 | `npm run test:tools` |
| 변이 테스트 (계산 규칙마다 심은 실수를 모두 잡는지) | 78/78 | `npm run test:mutate` |
| 브라우저 테스트 (대부분 iPhone 15 크기, 일부는 컴퓨터 크기. 공개 데모와 접근성 포함) | 33 | `npm run test:browser` |
| 교차검증 (1분 단위 독립 계산 ↔ 크롬·iPhone Safari·Mac Safari 화면 ↔ VoiceOver 트리) | — | `npm run crosscheck` |

`npm run verify`가 위를 모두 순서대로 돌립니다. 보고서 초안 단계는 실제 Claude CLI를 부르므로, CLI가 없으면 `SKIP_CLAUDE=1`로 건너뜁니다. 테스트를 왜 이렇게 나눴는지는 [TESTING](docs/TESTING.md)에 있습니다.

## 다른 출장에 쓰기

앱 코드를 고치지 않고 설정만으로 새 출장을 시작할 수 있습니다. v67에서 도쿄 출장(엔화, 2명, 현지 시간대)을 새로 만들어 출근, 경비, 보고서까지 확인했습니다.

| 구분 | 내용 |
|---|---|
| 새 출장마다 정함 | 이름, 인원, 1인 한도, 통화와 환율, 한도에 넣을 항목, 기준 근무, 휴게, 이슈 종류, 믿는 메일 보낸 사람, 수집 목표, 보고서 정보 |
| 이전 출장에서 가져옴 | 규정과 팀원, 계속 쓰는 휴게 예약 |
| 가져오지 않음 (v67) | 수집 목표와 누적, 기간 휴게 예약, 고객 이름이 든 보고서 정보 |
| 설정으로 바꿀 수 없음 | 법정 휴게와 주 52시간은 한국 근로기준법 기준. 메일 자동 읽기는 Uber 영수증에 맞춤. 화면은 한국어만. 수집 칸은 데이터를 모으지 않는 출장에도 보임 |

claude.ai 밖에서는 돌지 않습니다. 다른 팀이 쓰려면 아티팩트를 복사하고 DB 규칙([SECURITY](docs/SECURITY.md))을 함께 설정해야 합니다.

## 데모

- **링크:** https://leebeanbin.github.io/field-log/ ([tools/site.js](tools/site.js)가 만들고, main에 push한 뒤 테스트가 통과하면 GitHub Pages에 올라갑니다)
- 실제 장부와 **같은 앱 파일**에 테스트용 런타임과 [지어낸 데이터](demo)를 넣었습니다. 시계는 12/21 15:00에서 흐릅니다.
- 입력한 기록은 페이지 안에만 있고 새로 고치면 처음으로 돌아갑니다. 밝기 같은 화면 설정만 브라우저에 남습니다. 입력한 내용은 밖으로 보내지 않습니다. 글꼴과 라이브러리는 외부에서 받습니다.
- Claude(영수증 자동 읽기·초안 다듬기), Gmail, 팀 실시간 표시는 꺼져 있고, 앱이 그 사실을 화면에 알립니다. 보고서 내려받기(PDF·Word·Markdown)는 됩니다.

## 문서

| 문서 | 내용 |
|---|---|
| [사례 연구](https://leebeanbin.github.io/field-log/case-study/) | 한 페이지 요약: 문제 · 버전별 요청과 판단 · 검증 · 측정 · 한계 (원본 [docs/case-study](docs/case-study)) |
| [CHANGELOG](docs/CHANGELOG.md) | 0단계(폴더 정리)부터 v67까지 바뀐 것. 대부분의 버전에 요청, 판단, 확인한 방법도 있음 |
| [DECISIONS](docs/DECISIONS.md) | 설계 결정 40개: 상황과 결정, 있으면 검토한 안과 대가 |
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
git log --oneline          # 기능 단위 커밋
git show v14               # 특정 버전의 코드와 설명
git diff v17 v18 -- app/   # 두 버전 사이에 바뀐 코드
```

태그는 v55.1까지 있습니다. 그 뒤 버전은 CHANGELOG와 병합된 PR에서 봅니다.

v1·v2는 작업 대화 기록에 남아 있던 원본 파일로, v4는 게시 2분 전 원본으로 복원했습니다. v20은 단독 파일이 남아 있지 않아 v21 커밋에 함께 들어 있습니다.

## 남은 일

- 실제 iPhone에서 VoiceOver와 카메라 촬영 확인
- 탭 수를 재는 `npm run bench`를 v65 화면에 맞추기(휴게 시작이 두 번 누르는 것으로 바뀌어 멈춤)
- 남의 기록 고치기를 서버에서도 막기

## English summary

Field Log is a phone-first expense and work log, used to run a three-person field team's overseas trip. It reads receipts (photos, PDFs and Gmail) with Claude, tracks clock-in/out against labour rules, logs site issues and the collection rate, and assembles daily and period reports. It was built as a single-file claude.ai artifact and went through 65 versions in 11 days in response to user requests; most versions record the request, the decision and the check in the [changelog](docs/CHANGELOG.md). Calculations are covered by 111 unit tests and 78 mutants; screens by 33 browser tests and a cross-check against Safari and VoiceOver. **Live demo (made-up data, no sign-in):** https://leebeanbin.github.io/field-log/ · **Case study (Korean):** https://leebeanbin.github.io/field-log/case-study/

## 개인정보

이 저장소에는 실제 출장의 사람 이름, 연락처, 카드 정보, 원본 영수증이 없습니다. 화면 캡처, 데모, 테스트 데이터는 모두 지어낸 값입니다. 다만 변경 이력과 수집 목표 예시에는 실제 목표 숫자와 시각이 일부 들어 있습니다.

`tools/privacy/check.js`가 개인 메일, 계정 링크, 카드 끝자리, 휴대폰 번호를 찾습니다. 실제 이름은 키를 넣은 해시로 대조합니다. 검사는 네 번 합니다.

- **커밋할 때:** pre-commit 훅이 커밋할 파일을 검사
- **커밋 메시지를 쓸 때:** commit-msg 훅이 메시지를 검사
- **push하기 전:** pre-push 훅이 push할 커밋의 파일과 메시지를 검사
- **push한 뒤:** CI가 저장소를 검사

훅은 `git config core.hooksPath .githooks`로 켭니다. 데모는 test가 통과한 커밋만 배포합니다.

## 라이선스

[MIT](LICENSE)
