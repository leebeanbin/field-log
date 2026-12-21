# 구조

## 실행 환경

이 앱은 **claude.ai 아티팩트**입니다. HTML 파일 하나를 게시하면 claude.ai가 페이지로 띄워 줍니다. 페이지는 `window.claude.use(이름)`으로 런타임 기능을 받습니다.

| 기능 | 쓰는 곳 |
|---|---|
| `db` | 출장 설정, 영수증, 날짜 기록(근무·일지·휴게·수집 확인), 이슈, 보고서 초안. 실시간 구독(`onSnapshot`) |
| `assets` | 영수증 원본과 현장 사진 파일 |
| `sample` | Claude 호출: 영수증 분석(`sample.json` + 이미지), 보고서 초안(스트리밍) |
| `dictation` | 업무 일지·이슈 말로 입력 |
| `downloads` | ZIP·CSV·TXT 내보내기 |
| `mcp` | 메일에서 가져오기: 보는 사람의 claude.ai Gmail 커넥터로 `search_threads`·`get_message`만 호출(읽기 전용) |

**부르는 순서:**
- 기능마다 사용할 수 없을 수 있다고 보고 만들었습니다. `use()`가 `null`을 돌려주면 그 버튼을 숨기거나 다른 방법으로 대신합니다. 예를 들어 파일 저장이 안 되면 복사로 대신합니다. `mcp`는 응답이 늦을 수 있어 다른 기능을 기다리게 하지 않고 따로 받습니다.
- 화면은 저장소의 응답을 기다리지 않고 먼저 그립니다. 10초 동안 응답이 없으면 안내를 띄웁니다.

**외부 라이브러리:**
- React 18.3.1과 htm 3.1.1(JSX 없이 템플릿 문자열로 컴포넌트를 씁니다)
- Tailwind CDN 3.4.17
- pdf.js(영수증 PDF를 이미지로 바꿀 때만 불러옴)

ZIP 압축기는 아티팩트에서 쓸 수 있는 외부 스크립트가 제한되어 있어서 직접 짰습니다.

## 데이터 모델

```
config/trip                         첫 출장의 설정 (v1부터 같은 자리, 옮기지 않음)
receipts/{id}                       영수증 { date, time, category, vendor, cents, note, payer, fileId, fileType, source: auto|manual|gmail, gmailId }
days/{YYYY-MM-DD}                   날짜 기록 { type, start, end, breaks[{s,e}], log, plan, collect, collectLog[{t,m}], edits[{at,what,why}] }
issues/{id}                         이슈 { date, time, endDate, endTime, blocking, kind, text, fileId, updates[{date,time,text}] }
reports/{id}                        보고서 초안 { text, notes, source, base, claudeText }   (id: d-날짜 · i-날짜 · trip)

trips/{tripId}                      두 번째 출장부터의 설정
trips/{tripId}/receipts|days|issues|reports/{id}
```

- **출장 설정:** 이름, 인원, 인당 한도, 통화, 원화 환율, 한도 항목, 기준 근무, 휴게, 팀원, 출퇴근 자동 기록, 이슈 종류
  - 수집 목표 항목: 목표 시간, 마감일, 마감 시각, 주말 포함, 수집 못 하는 날, 이전에 모은 시간과 메모
- **금액:** 통화와 상관없이 100배 정수로 저장합니다.
- **예전 데이터:** 읽을 때 정규화합니다(`normTrip`, 각 구독의 매핑). 필드가 없으면 기본값을 씁니다.
  - 이슈의 `endTime`이 **아예 없으면** "해결 · 끝 시각 미기록"입니다(DECISIONS D9).
  - `blocking`이 없으면 작업이 멈춘 것으로 봅니다.

## 코드 구성: 업무 영역별 폴더 (`src/`)

앱은 출장 업무의 영역(도메인)별로 나뉘어 있습니다. DDD에서 가져온 것은 두 가지입니다.
- **영역 경계:** 폴더 하나가 출장 업무의 한 부분입니다.
- **공통 용어:** 아래 용어집의 말을 코드, 화면, 문서에서 똑같이 씁니다.

클린 아키텍처식 계층(유스케이스, 포트, 어댑터, 리포지토리 인터페이스)은 두지 않았습니다. 영역마다 두 파일이면 충분합니다.
- **`rules.js`:** 계산 규칙. 화면과 저장소를 모르는 순수 함수이고, 단위 테스트로 고정합니다.
- **`ui.js`:** 그 영역의 화면.

| 폴더 | 영역 | rules (계산·판정) | 화면 |
|---|---|---|---|
| `shared/` | 공통 | 날짜·시간·돈 표시(`hm`, `money`, `short`), React 바인딩 | 버튼·카드·시트·시간 선택기·칩(`ui.js`) |
| `trip/` | 출장 | 출장 설정 정리(`normTrip`), 기본값 | 설정, 여러 출장 |
| `expense/` | 경비 | 팀 한도(`limitOf`, `status`), 한도 경비·실비(`sums`), 교통 용도(`purposeOf`, `ridePurpose`, `ridesBy`), 중복(`findDuplicate`, `fileHash`) | 경비 카드, 영수증 목록·입력, 메일에서 가져오기, 끌어 놓기 |
| `expense/read.js` | 영수증 읽기 | PDF·사진 → 이미지, Claude 프롬프트, 응답 검증(`normalize`), Gmail 검색 | |
| `attendance/` | 출퇴근 | 근무(`workOf`, `liveWork`), 근무 중(`openShift`), 법정 휴게, 야간, 퇴근 누락 | 근무 위젯, 근무 확정, 휴게, 주간 막대 |
| `issues/` | 이슈 | 이슈 기간(`issueSpan`), 이슈 시간(`issueMinutesIn`, 겹침·여러 날·자정 뒤) | 이슈 입력·목록 |
| `collection/` | 수집 | 수집 확인(`pureAt`, `checkpoints`), 하루 숫자와 알림(`dayStats`), 평균(`sumStats`), 목표 계획(`goalPlan`) | 수집 확인, 숫자 카드, 그래프, 목표 분석 |
| `reporting/` | 보고 | 일일·중간·기간 보고 글(`dailyText`, `interimText`, `reportText`), 기간 집계(`tripStats`) / `export.js`: CSV, ZIP, 파일 이름 | 보고서 편집, 기간 보고, 중간 보고 |
| `app/` | 조립 | — | `App`(저장소 구독, 탭, 창), 오늘 화면, 검색, + 메뉴, 도움말 |

**의존 방향.** 화면은 규칙을 부르고, 규칙은 화면을 부르지 않습니다. 영역 사이에서는 아래처럼 필요한 규칙만 씁니다.
- 수집은 출퇴근(근무 시간)과 이슈(이슈 시간)를 씁니다.
- 보고는 모든 영역의 규칙을 씁니다.
- 출퇴근은 경비의 교통 용도를 씁니다. 출퇴근 Uber 시각을 출퇴근 기록에 쓰기 때문입니다.

**빌드.** 아티팩트는 HTML 한 장으로 게시되므로, `node tools/build.js`가 `src/page.html`에 영역 파일들을 정해진 순서로 넣어 `app/expense-app.html`을 만듭니다.
- 순서는 공통 → 각 영역 규칙 → 화면 → 조립입니다. 모든 파일이 페이지의 한 클로저 안에서 같은 범위를 씁니다.
- 테스트는 빌드된 파일을 그대로 검사합니다. 게시하는 코드와 테스트하는 코드가 같습니다.
- CI가 `--check`로 커밋된 HTML이 `src/`와 같은지 확인합니다.
- **고칠 때는 `src/`를 고치고 빌드합니다.** `app/expense-app.html`을 직접 고치면 CI가 실패합니다.

## 용어집 (공통 용어)

| 용어 | 뜻 | 코드 |
|---|---|---|
| 한도 경비 | 팀 하루 한도($80 × 인원)와 비교하는 지출. 기본은 식비·기타 | `isFree`, `limitOf` |
| 실비 | 정산은 하지만 한도에서 빠지는 지출. 기본은 교통·숙박 | `sums().trans` |
| 용도 | 교통의 목적: 출퇴근 · 식사 이동 · 업무 이동 | `purposeOf`, `ridePurpose` |
| 근무 | 출근~퇴근 − 휴게 | `workOf().worked` |
| 휴게 | 기록한 휴게, 없으면 끝난 날에만 기본 휴게 | `breakUsed` |
| 이슈 시간 | 작업이 멈춘 이슈가 덮은 시간. 겹침은 한 번, 휴게 안은 제외 | `issueMinutesIn` |
| 순수 업무 | 근무 − 이슈 시간 | `dayStats().pure` |
| 수집 확인 | 그 시각까지 모인 누적 수집 시간 기록 | `collectLog`, `checkpoints` |
| 효율 | 수집 ÷ 순수 업무 | `eff` |
| 시간당 | 수집 ÷ 근무, 시간당 분으로 표시 | `rate`, `perHr` |
| 지금 속도 | 오늘의 시간당(없으면 평소)으로 본 예상 | `goalPlan().cur` |
| 파일 지문 | 영수증 파일의 SHA-256. 같은 파일 판정 | `fileHash` |

## 왜 게시 파일은 한 장인가

- 아티팩트는 HTML 한 장을 게시하는 방식입니다. 그래서 v39까지는 그 한 장을 직접 고쳤습니다.
- 3,800줄이 넘자 영역별로 나눴습니다. 게시물은 여전히 한 장이고, 빌드는 파일을 순서대로 이어 붙이기만 합니다. 번들러나 트랜스파일러는 쓰지 않습니다.
- `shared/ui.js` 맨 위의 **디자인 규칙 주석**은 그대로 두어, 새 화면도 같은 부품만 쓰게 했습니다.
- 계산은 화면 코드와 섞지 않고 순수 함수로 따로 모았습니다.
