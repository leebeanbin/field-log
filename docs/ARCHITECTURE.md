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

## 화면 코드 구성 (`app/expense-app.html`)

파일 하나 안에서 위에서부터 다음 순서로 놓여 있습니다.

1. **머리말:** `<title>`, 글꼴, 화면 설정(글자 크기·고대비·움직임)을 첫 그리기 전에 적용하는 스크립트, Tailwind 설정(색·글자 크기 토큰)
2. **CSS 토큰:**
   - 밝은 화면, 어두운 화면, 고대비 세 벌을 같은 토큰 이름으로 정의합니다.
   - 터치 영역(`.hit`), 초점 테두리, 본문 바로가기, 움직임 줄이기 규칙
3. **도메인 계산:** `workOf`, `liveWork`, `issueSpan`, `mergeIv`, `breakIv`, `issueMinutesIn`, `pureAt`, `checkpoints`, `dayStats`(알림 조건 포함), `tripStats`, `goalPlan`
   - 출퇴근 규칙: `openShift`, `legalBreak`, `nightMin`, `lastActivity`
   - 화면과 분리된 순수 함수입니다([CALCULATIONS.md](CALCULATIONS.md)).
4. **보고서 글:** `dailyText`, `interimText`, `reportText`, CSV와 ZIP
5. **영수증 분석:** 프롬프트(`buildPrompt`), 응답 검증(`normalize`), 중복 찾기, PDF·이미지 변환
6. **기본 부품:**
   - `Button`, `Card`, `Chips`, `Segmented`, `ListRow`, `Sheet`(겹침 관리·초점 가두기·`inert`), `SheetFoot`, `SheetSection`
   - `TimeSheet`(직접 만든 시간 선택), `Badge`, `Msg`
7. **기능 부품:**
   - 근무: `WorkDock`, `WorkSummary`, `WorkCard`, `DayAxis`, `EndSheet`(근무 확정), `MissedCard`(퇴근 누락)
   - 활동: `DayTimeline`, `IssueRow`, `WorkLog`
   - 경비: `MoneyCard`, `ReceiptList`
   - 수집과 목표: `CollectSheet`, `CheckpointPanel`, `CollectChart`, `GoalCard`, `GoalSheet`, `TodayChart`
   - 보고: `ReportEditor`, `InterimSheet`, `ReportView`, `RangePicker`(기간 보고의 기간 고르기)
   - 오늘 숫자: `StatCards`(효율 계산식과 정확하지 않을 수 있는 숫자 알림)
   - 메일: `GmailSheet`(찾기 → 고르기 → 읽기 → 확인 → 저장)
   - 검색과 설정: `SearchSheet`, `SettingsSheet`, `HelpSheet`
8. **`App`:**
   - 저장소 구독(출장별), 파생 값(`useMemo`), 쓰기
   - 화면 탭: 오늘·활동·경비·보고
   - 창 상태: 한 번에 하나

## 왜 한 파일인가

- 아티팩트는 HTML 한 장을 게시하는 방식입니다. 따로 빌드하는 단계가 없습니다.
- 그래서 부품을 나누되 한 파일 안에 두고, **맨 위에 디자인 규칙 주석**을 두어 새 화면도 같은 부품만 쓰게 했습니다.
- 계산은 화면 코드와 섞지 않고 순수 함수로 따로 모았습니다.
