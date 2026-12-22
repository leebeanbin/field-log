# Field Log

[![test](https://github.com/leebeanbin/field-log/actions/workflows/test.yml/badge.svg)](https://github.com/leebeanbin/field-log/actions/workflows/test.yml) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

해외 출장 현장 팀(3명)을 위한 휴대폰 웹앱입니다(앱 안 이름은 "출장 경비 장부"). 손으로 하던 다섯 가지 일을 자동화했습니다.
- **영수증 정리:** 사진이나 PDF를 올리거나 끌어 놓거나(여러 개 한 번에, 이미 올린 파일은 자동으로 건너뜀) **Gmail의 영수증 메일을 가져오면**(MCP 커넥터) Claude가 날짜·시각·업체·금액·분류를 읽어 장부에 넣고, 팀 하루 한도와 비교합니다. 출퇴근·식사 이동에 탄 Uber는 용도별로 정산하고 한도에서는 뺍니다.
- **출퇴근 기록:** flex처럼 지금 출근 → 휴게 → 지금 퇴근 → 근무 확정의 순서로 기록합니다. 확정할 때 법정 휴게, 연장, 야간, 주 52시간을 확인하고, 퇴근 누락은 다음 날 알려 줍니다. 교통 영수증 시각으로 출퇴근을 채울 수도 있습니다.
- **이슈와 업무 일지:** 현장 이슈를 시각과 함께 남기고, 기간·진행 기록·해결 여부를 관리합니다.
- **수집 효율:** 중간중간 모인 수집 시간을 적으면 그 시각 기준 효율(수집 ÷ 순수 업무)과 시간당 수집(수집 ÷ 근무)을 다시 계산합니다. 휴게와 이슈 시간을 빼고, 기록이 모자라 숫자가 틀릴 수 있으면(휴게 시각 없음, 시각 없는 이슈 등) 알리고 고칠 곳으로 보냅니다.
- **영수증 인프라:** 여러 장을 놓으면 3개씩 동시에 처리하고, 같은 파일은 지문으로 한 번만 처리합니다(팀 안에서도 먼저 잡은 사람이). 읽은 결과는 캐시하고, 팀원 화면에 "처리 중 / 넣었습니다"가 실시간으로 뜹니다. 내 Mac의 `영수증/` 폴더는 `tools/receipts`가 장부와 맞춥니다. 사진 영수증은 흑백 스캔본(원본의 약 2%)으로 보여 주고 원본은 따로 두며, 정산 뒤에는 보관 확인 코드를 거쳐 원본을 Mac으로 옮깁니다. 메일로 받은 Uber 영수증은 메일이 원본이라 앱에 파일을 두지 않습니다. 앱이 열려 있으면 5분마다 메일함을 확인해 중앙 메일 큐로 모으고, 한 곳에서 장부에 반영합니다.
- **보고:** 일일·중간 보고, 용역 보고서(업무 개요~결론 다섯 장, 받은 양식 문서의 구성으로도, Word로 저장)와, 기간을 골라(어제·최근 3일·직접 입력·출장 전체) 그 기간을 정리한 기간 보고서를 기록에서 조립하고, Claude로 초안을 다듬습니다. 목표(예: 마감까지 80시간)까지 날마다 얼마를 모아야 하는지 계산합니다.

claude.ai 아티팩트(HTML 한 장)로 만들었습니다. 실제 출장에서 쓰면서 **50개 버전**(v1~v50)을 거쳤습니다. 만든 과정은 [사례 연구](https://claude.ai/artifact/MhKYqb34jconjoAQnY4d49)에 있습니다.

**GitHub:** https://github.com/leebeanbin/field-log

| 오늘 | 숫자와 알림 | 수집 목표 | 수집과 효율 | 근무 확정 | 기간 보고 |
|---|---|---|---|---|---|
| ![](docs/screenshots/demo-home.png) | ![](docs/screenshots/stats.png) | ![](docs/screenshots/goal.png) | ![](docs/screenshots/checks.png) | ![](docs/screenshots/end-sheet.png) | ![](docs/screenshots/period.png) |

화면은 모두 데모의 지어낸 데이터로 v34에서 찍었습니다(시계 12/19 14:00 고정).

**버전별 첫 화면:** [docs/evolution/all-versions.png](docs/evolution/all-versions.png) — v1~v22를 같은 예시 데이터로 띄운 21장입니다. v20은 단독 파일이 남지 않아 빠졌고, v23은 v22와 화면이 같습니다.

**케이스 스터디:** https://claude.ai/artifact/MhKYqb34jconjoAQnY4d49 — 문제, v34까지의 요청과 판단, 검산, 변이 테스트, 탭 수 같은 측정, 한계를 한 페이지에 정리했습니다(소유자가 공유한 사람만 열 수 있음).

## 데모

- **링크:** https://claude.ai/artifact/5BUwv5jc1Jtmz4zXc7BmDL
- 지어낸 예시 데이터만 들어 있습니다([demo/](demo)). 실제 출장 장부와는 별도의 아티팩트입니다.
- 앱 코드는 실제 장부와 같은 v46입니다. 메일에서 가져오기만 꺼 두었습니다. 지어낸 데이터만 두는 데모에 실제 메일이 섞이지 않게 하기 위해서입니다.
- claude.ai 아티팩트라서 **소유자가 공유(Share)한 사람만** 열 수 있습니다. 보기 전용으로 공유하는 것을 권합니다.

## 문서

| 문서 | 내용 |
|---|---|
| [CHANGELOG](docs/CHANGELOG.md) | 0단계(폴더 정리)부터 v46까지 버전마다 요청 · 바뀐 것 · 판단 · 확인 |
| [DECISIONS](docs/DECISIONS.md) | 설계 결정 21개: 상황, 검토한 안, 결정, 대가 |
| [CALCULATIONS](docs/CALCULATIONS.md) | 경비·근무·출퇴근·이슈 시간·효율·수집 확인·목표 계산 규칙, 손으로 맞춘 예시, 틀릴 수 있을 때의 알림 |
| [ACCESSIBILITY](docs/ACCESSIBILITY.md) | KWCAG 2.2 항목별 구현과 확인 방법, 검사로 찾은 문제 |
| [DESIGN](docs/DESIGN.md) | Uber Base 공개 규칙과 flex 출퇴근 패턴을 어떻게 가져왔는지 |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | 아티팩트 런타임, 데이터 모델, 코드 구성 |
| [TESTING](docs/TESTING.md) | mock 런타임과 실제 Claude CLI를 쓰는 테스트, 찾은 버그 |

## 저장소 구성

```
src/                   앱 소스, 업무 영역별 (고칠 때는 여기)
  shared/              날짜·시간·돈 표시, 공통 화면 조각
  trip/ expense/ attendance/ issues/ scope/ collection/ reporting/ storage/   영역마다 rules.js(계산) + ui.js(화면)
  app/                 화면 조립, 시작
tools/build.js         src/ → app/expense-app.html (--check: CI에서 같은지 확인)
tools/receipts/        내 Mac의 영수증 폴더 관리: sync · inbox --watch · verify · archive-code · status · upkeep · schedule(launchd) · daily (잠금·원자적 쓰기·이벤트 로그·캐시, 모두 크기·기한 상한)
app/expense-app.html   빌드 결과, claude.ai에 게시하는 파일 한 장
harness/               테스트(단위 테스트는 영역별 unit/expense·attendance·breakplan·scope·messaging·notes·security·issues·collection·storage): 계산 단위 테스트 72가지, 변이 테스트, 측정, mock 런타임(가짜 Gmail 포함)과 Playwright 브라우저 테스트 25종
demo/seed.json         데모 아티팩트에 넣은 예시 데이터
docs/                  위 문서, 화면 캡처, 버전별 첫 화면
```

## 버전 이력 보기

```sh
git log --oneline          # 버전 하나당 커밋 하나, 커밋 본문에 요청 · 판단 · 확인
git show v14               # 특정 버전의 코드와 설명
git diff v17 v18 -- app/   # 두 버전 사이에 바뀐 코드
```

v1·v2는 작업 대화 기록에 남아 있던 원본 파일로, v4는 게시 2분 전 원본으로 복원했습니다. v20은 단독 파일이 남아 있지 않아 v21 커밋에 함께 들어 있습니다.

## 테스트

```sh
cd harness && npm install && npm test
```

- **단위 테스트(72가지):** 계산 함수를 게시하는 HTML에서 그대로 꺼내 검사합니다. 1초 안에 끝납니다(`npm run test:unit`).
- **브라우저 테스트(25종):** 결과는 `PASS test7 · test8 · test9 · test10 · test11 · test12 · test13 · test14 · test15 · test16 · test17 · test18 · test19 · test20 · test21 · test22 · test23 · test24 · test25 · test26 · test27 · test28 · test29 · test30 · a11y`입니다.
- **변이 테스트:** 계산 규칙마다 실수를 하나씩 심은 66개를 단위 테스트가 모두 잡는지 봅니다(`npm run test:mutate`).
- push할 때마다 GitHub Actions가 셋 다 돌립니다.
- **교차검증:** `npm run verify`는 손계산 → 변이 → 교차검증 → 사용 흐름 순서로 돕니다. 교차검증에서는 1분 단위 독립 계산과 크롬·iPhone Safari·Mac Safari 화면, VoiceOver 트리를 서로 대조합니다([TESTING](docs/TESTING.md)).
- **측정:** `npm run bench`가 매일 하는 작업의 탭 수와 첫 화면까지 시간을 잽니다. 출근은 1탭, 퇴근은 2탭, 수집 확인은 2탭에 2칸 입력입니다.

test9의 보고서 초안 단계는 실제 Claude CLI를 부르므로, Claude CLI가 없으면 `SKIP_CLAUDE=1 npm test`로 건너뜁니다. 자세한 내용은 [TESTING](docs/TESTING.md)에 있습니다.

## 라이선스

[MIT](LICENSE)

## 개인정보

이 저장소에는 실제 출장의 사람 이름, 연락처, 카드 정보, 원본 영수증이 없습니다. 화면 캡처와 테스트 데이터는 모두 지어낸 값입니다.

보안에서 믿지 않는 입력과 막는 방법은 [docs/SECURITY.md](docs/SECURITY.md)에 있습니다.
