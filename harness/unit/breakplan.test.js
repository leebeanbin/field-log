// 휴게 예약 (v45): the plan in force for a day, the planned breaks a shift takes, and what a clock action saves.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("../calc");
const L = (y, m, d, h, mi) => load(new Date(y, m - 1, d, h, mi));
const eq = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const LUNCH = { s: "12:00", e: "13:00" }, DINNER = { s: "19:00", e: "20:00" };
const trip = { stdHours: 8, breakMin: 60, breakPlans: [{ from: "2026-12-21", list: [LUNCH, DINNER] }] };

test("예약은 바꾼 날부터: 그 전 날은 예약 없음, 이날만 예약이 출장 예약보다 우선", () => {
  const c = L(2026, 12, 21, 9, 0);
  eq(c.planFor("2026-12-20", trip, {}), []);
  eq(c.planFor("2026-12-22", trip, {}), [LUNCH, DINNER]);
  eq(c.planFor("2026-12-22", trip, { breakPlan: [] }), []);
  const t2 = { breakPlans: [...trip.breakPlans, { from: "2026-12-24", list: [LUNCH] }] };
  eq(c.planFor("2026-12-23", t2, {}), [LUNCH, DINNER]);
  eq(c.planFor("2026-12-24", t2, {}), [LUNCH]);
});

test("지난 날: 출근~퇴근 사이 예약은 휴게로 빠지고, 퇴근에서 잘림", () => {
  const c = L(2026, 12, 25, 9, 0);
  const w = c.workOf([], { start: "08:00", end: "19:30" }, trip, "2026-12-22");
  eq(w.planned, [{ s: "12:00", e: "13:00", plan: true }, { s: "19:00", e: "19:30", plan: true }]);
  assert.equal(w.breakUsed, 90); assert.equal(w.worked, 11.5 * 60 - 90); assert.equal(w.breakDefault, false);
});

test("기록한 휴게가 예약과 겹치면 기록이 우선, 출근 전 예약은 적용 안 함", () => {
  const c = L(2026, 12, 25, 9, 0);
  const w = c.workOf([], { start: "08:00", end: "18:00", breaks: [{ s: "12:20", e: "13:00" }] }, trip, "2026-12-22");
  eq(w.planned, []); assert.equal(w.breakUsed, 40);
  const late = c.workOf([], { start: "12:30", end: "21:00" }, trip, "2026-12-22");
  eq(late.planned.map((b) => b.s), ["19:00"]);
});

test("오늘: 예약 시각이 되면 휴게 중(예약), 지나면 끝난 휴게, 아직이면 다음 예약", () => {
  let c = L(2026, 12, 22, 11, 0);
  let w = c.workOf([], { start: "08:00" }, trip, "2026-12-22");
  assert.equal(w.state, "working"); eq(w.planned, []); assert.equal(c.nextPlanned(w, 660).s, "12:00");
  c = L(2026, 12, 22, 12, 15);
  w = c.workOf([], { start: "08:00" }, trip, "2026-12-22");
  assert.equal(w.state, "break"); assert.equal(w.onBreak.plan, true); assert.equal(c.liveWork(w, 735), 240);
  c = L(2026, 12, 22, 14, 0);
  w = c.workOf([], { start: "08:00" }, trip, "2026-12-22");
  assert.equal(w.state, "working"); assert.equal(c.liveWork(w, 840), 300); assert.equal(c.nextPlanned(w, 840).s, "19:00");
});

test("휴무와 날짜 없는 계산에는 예약을 쓰지 않음", () => {
  const c = L(2026, 12, 22, 12, 15);
  assert.equal(c.workOf([], { type: "휴무" }, trip, "2026-12-22").planned.length, 0);
  assert.equal(c.workOf([], { start: "08:00" }, trip).state, "working");
});

test("저장되는 것은 기록한 휴게뿐: 예약 휴게를 일찍 끝내면 시작~지금으로 기록", () => {
  const c = L(2026, 12, 22, 12, 40);
  const w = c.workOf([], { start: "08:00", breaks: [{ s: "10:00", e: "10:10" }] }, trip, "2026-12-22");
  eq(c.breaksAfter(w, "breakEnd", "12:40"), [{ s: "10:00", e: "10:10" }, { s: "12:00", e: "12:40" }]);
  const after = c.workOf([], { start: "08:00", breaks: c.breaksAfter(w, "breakEnd", "12:40") }, trip, "2026-12-22");
  assert.equal(after.state, "working"); eq(after.planned, []);
  eq(c.breaksAfter(w, "breakStart", "12:40"), [{ s: "10:00", e: "10:10" }, { s: "12:40", e: "" }]);
});

test("예약 중 점심에 탄 Uber는 식사 이동", () => {
  const c = L(2026, 12, 25, 9, 0);
  const rides = [{ date: "2026-12-22", time: "08:00", category: "교통" }, { date: "2026-12-22", time: "12:05", category: "교통" }, { date: "2026-12-22", time: "18:00", category: "교통" }];
  const w = c.workOf(rides, {}, trip, "2026-12-22");
  assert.equal(w.start, "08:00"); assert.equal(w.end, "18:00");
});

test("기간 예약 (v65): 그 기간만 쓰고, 다음 날부터 원래 예약으로", () => {
  const c = L(2026, 12, 21, 9, 0);
  const t = { ...trip, breakPlans: c.normPlans([
    { from: "2026-12-21", list: [LUNCH, DINNER] },
    { from: "2026-12-24", to: "2026-12-26", list: [LUNCH] },
  ]) };
  eq(c.planFor("2026-12-23", t, {}), [LUNCH, DINNER]);
  eq(c.planFor("2026-12-24", t, {}), [LUNCH]);
  eq(c.planFor("2026-12-26", t, {}), [LUNCH]);
  eq(c.planFor("2026-12-27", t, {}), [LUNCH, DINNER]); // 기간이 끝나면 원래 예약
  eq(c.planEntry("2026-12-25", t, {}).to, "2026-12-26");
  eq(c.planFor("2026-12-25", t, { breakPlan: [] }), []); // 이날만 예약은 여전히 우선
  // 같은 날 시작하는 계속 예약과 기간 예약: 기간 예약이 이김(저장 순서와 상관없이)
  const same = c.normPlans([{ from: "2026-12-24", to: "2026-12-25", list: [DINNER] }, { from: "2026-12-24", list: [LUNCH] }]);
  eq(c.planFor("2026-12-24", { breakPlans: same }, {}), [DINNER]);
  eq(c.planFor("2026-12-26", { breakPlans: same }, {}), [LUNCH]);
  // 끝이 시작보다 앞이면 기간으로 받지 않음
  eq(c.normPlans([{ from: "2026-12-24", to: "2026-12-20", list: [LUNCH] }])[0].to, undefined);
});
