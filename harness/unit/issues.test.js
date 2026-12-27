// 이슈 시간: 겹침, 여러 날, 휴게와 겹침, 자정 뒤 — src/issues/rules.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, NOW, c, TRIP, D, day, iss, ms } = require("./setup");

test("이슈 시간: 겹치면 한 번만, 작업이 안 작업 멈춤 이슈는 제외", () => {
  const issues = [iss(D, "10:00", "11:00"), iss(D, "10:30", "12:00"), iss(D, "13:00", "14:00", { blocking: false })];
  assert.equal(c.issueMinutesIn(ms(D, "09:00"), ms(D, "18:00"), issues, D), 120); // 10:00~12:00
  // 근무 시간 밖으로 나간 부분은 잘림
  assert.equal(c.issueMinutesIn(ms(D, "10:45"), ms(D, "18:00"), issues, D), 75);
});

test("이슈 시간: 며칠 이어진 이슈는 시작한 날과 끝난 날에만 (v19 버그)", () => {
  const long = [iss("2026-12-15", "10:00", "11:00", { endDate: D })];
  assert.equal(c.issueMinutesIn(ms("2026-12-15", "09:00"), ms("2026-12-15", "18:00"), long, "2026-12-15"), 480); // 10:00~18:00
  assert.equal(c.issueMinutesIn(ms("2026-12-16", "09:00"), ms("2026-12-16", "18:00"), long, "2026-12-16"), 0); // 사이의 날
  assert.equal(c.issueMinutesIn(ms(D, "09:00"), ms(D, "18:00"), long, D), 120); // 09:00~11:00
});

test("이슈 시간: 진행 중이면 지금까지, 끝 시각 없는 예전 이슈는 제외", () => {
  const T = "2026-12-18";
  assert.equal(c.issueMinutesIn(ms(T, "09:00"), Date.now(), [iss(T, "13:00")], T), 60); // 13:00 → 지금 14:00
  assert.equal(c.issueMinutesIn(ms(T, "09:00"), Date.now(), [iss(T, "13:00", undefined, { legacyDone: true })], T), 0);
});

test("이슈 시간: 휴게와 겹친 부분은 빼지 않음 (휴게에서 이미 빠짐, v25)", () => {
  // 09:00~18:00, 휴게 12:00~13:00 → 근무 8:00. 이슈 11:30~13:30 중 휴게와 겹친 1시간은 이슈에서 제외 → 1:00
  const w = day({ start: "09:00", end: "18:00", breaks: [{ s: "12:00", e: "13:00" }] });
  const s = c.dayStats(D, w, [iss(D, "11:30", "13:30")], 240, []);
  assert.equal(s.work, 480);
  assert.equal(s.issue, 60);
  assert.equal(s.pure, 420);
  // 수집 확인 시각 기준 계산도 같게: 14:00 확인 → 근무 4:00, 이슈 1:00, 순수 3:00
  const cp = c.checkpoints(D, w, [iss(D, "11:30", "13:30")], [{ t: "14:00", m: 120 }])[0];
  assert.equal(cp.work, 240);
  assert.equal(cp.issue, 60);
  assert.equal(cp.pure, 180);
});

test("0~1분으로 기록된 이슈를 세어 알려 줌 (v25)", () => {
  const issues = [iss(D, "15:14", "15:14"), iss(D, "11:37", "11:38"), iss(D, "16:50", "17:01"), iss(D, "09:00", "09:00", { blocking: false })];
  assert.equal(c.dayStats(D, day({ start: "08:00", end: "18:00" }), issues, null, []).tiny, 2);
});

test("이슈 시간: 자정을 넘긴 근무에서 자정 뒤 이슈도 그 근무에 (v29)", () => {
  // 12/17 09:00 ~ 12/18 01:00, 휴게 13:00~14:00 → 근무 15:00. 이슈 00:10~00:40 → 30분, 순수 14:30
  const w = day({ start: "09:00", end: "01:00", breaks: [{ s: "13:00", e: "14:00" }] });
  const next = c.dayStats(D, w, [iss("2026-12-18", "00:10", "00:40")], 300, []); // 다음 날 날짜로 남긴 이슈
  assert.equal(next.work, 900);
  assert.equal(next.issue, 30);
  assert.equal(next.pure, 870);
  assert.equal(c.dayStats(D, w, [iss(D, "00:10", "00:40")], 300, []).issue, 30); // 근무 시작한 날짜로 남긴 이슈
  // 다음 날 근무(09:00~)에는 다시 세지 않음
  assert.equal(c.issueMinutesIn(ms("2026-12-18", "09:00"), ms("2026-12-18", "18:00"), [iss("2026-12-18", "00:10", "00:40")], "2026-12-18"), 0);
  // 수집 확인 00:50 → 근무 14:50, 이슈 0:30
  const cp = c.checkpoints(D, w, [iss("2026-12-18", "00:10", "00:40")], [{ t: "00:50", m: 300 }])[0];
  assert.equal(cp.work, 890);
  assert.equal(cp.issue, 30);
});

test("보고 이슈 줄: 이슈에 붙은 관련 문서(트러블슈팅 글)를 제목과 주소로 적음", () => {
  const x = { ...iss(D, "08:30", "11:00", { blocking: false }), text: "컨베이어 고장", kind: "자재·장비", docs: [{ title: "트러블슈팅: 셋업 병목", url: "https://example.com/doc" }] };
  const L = c.issueLines(x, false);
  assert.ok(L.some((l) => l.includes("관련 문서: 트러블슈팅: 셋업 병목 https://example.com/doc")), L.join("\n"));
  assert.equal(c.issueLines({ ...x, docs: [] }, false).some((l) => l.includes("관련 문서")), false);
});
