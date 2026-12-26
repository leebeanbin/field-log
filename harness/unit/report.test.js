// 일일 보고 글: src/reporting/rules.js dailyText
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("../calc");
const c = load(new Date(2026, 11, 21, 15, 0));
const T = { stdHours: 8, breakMin: 60 };
const head = (d) => c.dailyText("2026-12-21", c.workOf([], d, T, "2026-12-21"), [], [], { name: "출장", people: 3 }, null).split("\n")[1];

test("일일 보고 근무 줄: 보통 근무는 종류를 되풀이하지 않고, 이동·휴무만 이름을 씀 (재점검 F12)", () => {
  assert.equal(head({ start: "08:40" }), "■ 근무: 08:40–진행 중");
  assert.equal(head({ start: "08:40", end: "17:40" }), "■ 근무: 08:40–17:40 · 8시간 (휴게 1시간 기본)");
  assert.equal(head({ type: "이동", start: "08:00", end: "12:00" }), "■ 근무: 이동 08:00–12:00 · 3시간 (휴게 1시간 기본)");
  assert.equal(head({ type: "휴무" }), "■ 근무: 휴무");
});
