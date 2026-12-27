// 출퇴근: 근무 시간, 휴게, 자정 넘김, 법정 휴게, 야간, 퇴근 누락 — src/attendance/rules.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, NOW, c, TRIP, D, day, iss, ms } = require("./setup");

test("근무: 자정 넘긴 퇴근과 기본 휴게", () => {
  const w = day({ start: "08:35", end: "01:30" });
  assert.equal(w.overnight, true);
  assert.equal(w.worked, 955); // 08:35 → 다음 날 01:30 = 16:55, 기본 휴게 60분 → 15:55
  assert.equal(w.over, 475); // 15:55 − 8:00
  assert.equal(w.breakDefault, true);
});

test("근무: 기록한 휴게가 있으면 기본 휴게 대신 그 합", () => {
  const w = day({ start: "09:00", end: "18:00", breaks: [{ s: "12:00", e: "12:30" }, { s: "15:00", e: "15:10" }] });
  assert.equal(w.worked, 500); // 9:00 − 0:40
  assert.equal(w.breakDefault, false);
});

test("근무: 같은 분에 출근·퇴근하면 0분 (v12 버그)", () => {
  const w = day({ start: "09:00", end: "09:00" });
  assert.equal(w.worked, 0);
  assert.equal(w.state, "done");
});

test("근무: 휴무와 출근 전", () => {
  assert.equal(day({ type: "휴무" }).state, "휴무");
  assert.equal(day({ type: "휴무" }).worked, null);
  assert.equal(day({}).state, "before");
});

test("근무: 교통 영수증으로 출퇴근 자동, 직접 넣은 값이 우선", () => {
  const rides = [{ category: "교통", time: "08:10" }, { category: "교통", time: "13:00" }, { category: "교통", time: "18:40" }, { category: "식비", time: "07:00" }];
  const w = c.workOf(rides, {}, TRIP);
  assert.equal(w.start, "08:10"); // 12시 전 첫 교통
  assert.equal(w.end, "18:40"); // 15시 이후 마지막 교통
  assert.equal(w.startAuto, true);
  const typed = c.workOf(rides, { start: "08:30" }, TRIP);
  assert.equal(typed.start, "08:30");
  assert.equal(typed.startAuto, false);
  assert.equal(typed.canReset, true);
});

test("근무 중: 지금까지 일한 시간", () => {
  assert.equal(c.liveWork(day({ start: "09:00", breaks: [{ s: "12:00", e: "12:30" }] }), 13 * 60), 210); // 4:00 − 0:30
  assert.equal(c.liveWork(day({ start: "22:00" }), 60), 180); // 22:00 → 01:00
  assert.equal(c.liveWork(day({ start: "09:00", breaks: [{ s: "12:00" }] }), 12 * 60 + 20), 180); // 휴게 중인 20분은 빠짐
});

test("출퇴근: 자정을 넘긴 근무는 시작한 날로 계속 (flex 방식, v26)", () => {
  // 지금 12/18 14:00. 12/17 22:00 출근 → 16시간 지남 → 아직 근무 중
  assert.equal(c.openShift(D, day({ start: "22:00" })), true);
  // 12/17 09:00 출근 → 29시간 → 퇴근 누락
  assert.equal(c.openShift(D, day({ start: "09:00" })), false);
  assert.equal(c.openShift("2026-12-18", day({ start: "09:00" })), true);
  assert.equal(c.openShift(D, day({ start: "22:00", end: "06:00" })), false);
  // 근무 중인 어제 근무는 지금까지 계산: 22:00 → 14:00 = 16:00, 휴게를 안 넣었으니 근무 확정처럼 기본 휴게 1:00을 빼서 15:00
  assert.equal(c.dayStats(D, day({ start: "22:00" }), [], null, []).work, 900);
});

test("출퇴근: 법정 휴게 (근로기준법 54조)", () => {
  assert.equal(c.legalBreak(239), 0);
  assert.equal(c.legalBreak(240), 30); // 4시간 근무
  assert.equal(c.legalBreak(509), 30); // 8:29 − 30분 = 7:59
  assert.equal(c.legalBreak(510), 60); // 8:30 − 30분 = 8:00 → 1시간
  assert.equal(c.legalBreak(840), 60);
});

test("출퇴근: 야간 근무(22:00~06:00), 휴게는 빼고", () => {
  assert.equal(c.nightMin(9 * 60, 23 * 60), 60); // 09:00~23:00 → 22~23시
  assert.equal(c.nightMin(9 * 60, 25 * 60 + 30), 210); // ~다음 날 01:30 → 3:30
  assert.equal(c.nightMin(5 * 60, 18 * 60), 60); // 05:00~ → 05~06시
  assert.equal(c.nightMin(20 * 60, 26 * 60, [{ s: "23:00", e: "23:30" }, { s: "00:30", e: "01:00" }]), 180); // 4:00 − 휴게 1:00
  assert.equal(c.nightMin(9 * 60, 18 * 60), 0);
});

test("출퇴근: 퇴근 누락 때 넣어 둘 마지막 기록 시각", () => {
  const w = day({ start: "09:00", breaks: [{ s: "13:00", e: "15:00" }] });
  const issues = [iss(D, "19:30", "22:15"), iss("2026-12-16", "23:00", "23:30")];
  assert.deepEqual({ ...c.lastActivity(D, w, issues, [{ time: "18:00" }], [{ t: "22:43", m: 190 }]) }, { t: "22:43", why: "수집 확인" });
  // 자정 넘은 기록(00:20)이 더 늦음
  assert.deepEqual({ ...c.lastActivity(D, w, issues, [{ time: "00:20" }], []) }, { t: "00:20", why: "영수증" });
  assert.equal(c.lastActivity(D, day({}), [], [], []), null);
});

test("근무 중 근무 시간은 뒤로 가지 않음: 법정 휴게는 1분씩 빠짐 (v65)", () => {
  const w = c.workOf([], { start: "06:00" }, { stdHours: 8, breakMin: 60 }, "2026-12-01");
  let prev = -1;
  for (let m = 6 * 60; m <= 20 * 60; m++) { const n = c.liveNet(w, m); assert.ok(n >= prev, `${m}분에 ${prev} → ${n}`); prev = n; }
  assert.equal(c.breakDue(239), 0);
  assert.equal(c.breakDue(255), 15);
  assert.equal(c.breakDue(300), 30);
  assert.equal(c.breakDue(540), 60);
});

test("근무 중 표시: 휴게를 안 넣었으면 법정 휴게가 생기는 만큼 기본 휴게를 빼고, 하루를 채우면 퇴근 때 숫자가 줄지 않음 (재점검 F1)", () => {
  const trip = { stdHours: 8, breakMin: 60 };
  const w = c.workOf([], { start: "09:00" }, trip, "2026-12-01");
  assert.equal(c.liveDefault(w, 11 * 60 + 30), 0); // 2시간 30분째: 아직 쉴 때가 아님 → 빼지 않음
  assert.equal(c.liveNet(w, 11 * 60 + 30), 150);
  assert.equal(c.liveWork(w, 15 * 60), 360);
  assert.equal(c.liveDefault(w, 15 * 60), 30); // 4시간 넘음 → 30분
  assert.equal(c.liveNet(w, 15 * 60), 330);
  assert.equal(c.liveDefault(w, 17 * 60 + 30), 30); // 8시간 30분: 나머지 30분은 이제부터 1분씩
  assert.equal(c.liveDefault(w, 18 * 60), 60); // 9시간 → 기본 휴게 전부
  assert.equal(c.liveNet(w, 18 * 60), 480);
  assert.equal(c.workOf([], { start: "09:00", end: "18:00" }, trip, "2026-12-01").worked, 480); // 근무 확정과 같은 값
  assert.equal(c.liveDefault({ ...w, breakMin: 30 }, 18 * 60), 30); // 기본 휴게보다 많이 빼지 않음
  const wb = c.workOf([], { start: "09:00", breaks: [{ s: "12:00", e: "12:30" }] }, trip, "2026-12-01");
  assert.equal(c.liveNet(wb, 15 * 60), 330); // 휴게를 넣었으면 그것만 뺌
});

test("근무 중 표시: 휴게 예약이 있으면 기본 휴게를 미리 빼지 않음 (예약 휴게가 그때그때 빠짐)", () => {
  const trip = { stdHours: 8, breakMin: 60, breakPlans: [{ from: "2026-12-01", list: [{ s: "12:00", e: "13:00" }] }] };
  const w = c.workOf([], { start: "09:00" }, trip, "2026-12-01");
  assert.equal(c.liveDefault(w, 11 * 60), 0);
});

test("출퇴근 자동: 나중에 넣은 휴게가 마지막 교통을 '식사 이동'으로 바꿔도 퇴근은 앞당겨지지 않음 (원칙)", () => {
  const rides = [{ date: "2026-12-10", category: "교통", time: "08:10" }, { date: "2026-12-10", category: "교통", time: "17:00" }, { date: "2026-12-10", category: "교통", time: "18:30" }];
  const before = c.workOf(rides, {}, TRIP);
  assert.equal(before.end, "18:30");
  // 18:00–19:00 휴게를 넣으면 18:30 승차는 식사 이동으로 짐작되지만, 퇴근 후보에서는 빠지지 않음
  const after = c.workOf(rides, { breaks: [{ s: "18:00", e: "19:00" }] }, TRIP);
  assert.equal(after.end, "18:30");
  // 사용자가 직접 '식사 이동'이라고 정하면 그때는 빠짐 (사용자가 바꾼 것)
  const marked = c.workOf([rides[0], rides[1], { ...rides[2], purpose: "식사 이동" }], {}, TRIP);
  assert.equal(marked.end, "17:00");
});

test("출퇴근 자동: 식사 이동으로 정한 아침 승차는 출근이 아님", () => {
  const rides = [{ date: "2026-12-10", category: "교통", time: "07:30", purpose: "식사 이동" }, { date: "2026-12-10", category: "교통", time: "08:10" }, { date: "2026-12-10", category: "교통", time: "18:00" }];
  assert.equal(c.workOf(rides, {}, TRIP).start, "08:10");
});
