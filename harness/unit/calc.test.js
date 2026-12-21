// Unit tests for the calculation rules in docs/CALCULATIONS.md. Every expected value is worked out by hand in the comment
// next to it. The clock is fixed at 2026-12-18 (Fri) 14:00 local time.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("../calc");

const NOW = new Date(2026, 11, 18, 14, 0);
const c = load(NOW);
const TRIP = { stdHours: 8, breakMin: 60 };
const D = "2026-12-17";
const day = (x) => c.workOf([], x, TRIP);
const iss = (date, time, endTime, more = {}) => ({ date, time, endTime, ...more });
const ms = (d, t) => Date.parse(`${d}T${t}`);

test("경비: 팀 한도와 상태", () => {
  assert.equal(c.limitOf({ people: 3, perPerson: 80 }), 24000); // 3명 × $80 = $240, 100배 정수
  assert.deepEqual([...c.status(10000, 24000)], ["ok", "여유"]);
  assert.deepEqual([...c.status(19200, 24000)], ["warn", "주의"]); // 정확히 80%
  assert.deepEqual([...c.status(24000, 24000)], ["warn", "주의"]); // 한도와 같으면 아직 초과 아님
  assert.deepEqual([...c.status(24001, 24000)], ["over", "초과"]);
  assert.deepEqual([...c.status(5000, 0)], ["ok", "한도 없음"]);
  // 기본 한도 항목은 식비·기타, 교통은 실비
  const s = c.sums([{ category: "식비", cents: 1250 }, { category: "교통", cents: 3000 }, { category: "기타", cents: 50 }]);
  assert.deepEqual({ ...s }, { free: 1300, trans: 3000 });
});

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

test("이슈 시간: 겹치면 한 번만, 작업이 안 멈춘 이슈는 제외", () => {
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

test("하루 효율: 수집 ÷ 순수 업무 (CALCULATIONS 예시)", () => {
  const w = day({ start: "09:00", end: "18:30" }); // 9:30 − 기본 휴게 1:00 = 8:30
  const s = c.dayStats(D, w, [iss(D, "10:00", "12:30")], 300, []);
  assert.equal(s.work, 510);
  assert.equal(s.issue, 150);
  assert.equal(s.pure, 360); // 8:30 − 2:30
  assert.equal(c.pctStr(s.eff), "83%"); // 5:00 ÷ 6:00
});

test("수집 확인: 확인 시각 기준 효율과 직전 이후 효율 (CALCULATIONS 예시)", () => {
  const w = day({ start: "07:45", end: "17:00" });
  const issues = [iss(D, "09:15", "12:00")];
  const cps = c.checkpoints(D, w, issues, [{ t: "11:30", m: 100 }, { t: "10:00", m: 95 }]); // 순서가 섞여도 시각순
  assert.deepEqual(cps.map((x) => x.t), ["10:00", "11:30"]);
  assert.equal(cps[0].work, 135); // 07:45~10:00
  assert.equal(cps[0].issue, 45); // 09:15~10:00
  assert.equal(cps[0].pure, 90);
  assert.equal(c.pctStr(cps[0].eff), "106%"); // 1:35 ÷ 1:30
  assert.equal(cps[1].pure, 90); // 그 사이는 전부 이슈 시간
  assert.equal(cps[1].dp, 0);
  assert.equal(cps[1].ieff, null); // 화면에는 "—"
  // 하루가 끝나기 전에는 마지막 확인 시각 기준
  const open = c.dayStats(D, day({ start: "07:45" }), issues, null, [{ t: "10:00", m: 95 }]);
  assert.equal(open.asOf, "10:00");
});

test("수집 확인: 끝난 날은 하루 전체로 다시 계산", () => {
  const w = day({ start: "07:45", end: "17:00" }); // 9:15 − 1:00 = 8:15
  const s = c.dayStats(D, w, [iss(D, "09:15", "12:00")], null, [{ t: "10:00", m: 95 }, { t: "16:30", m: 240 }]);
  assert.equal(s.asOf, null);
  assert.equal(s.pure, 495 - 165); // 8:15 − 2:45
  assert.equal(s.eff, 240 / 330);
});

// 목표: 12/30 18:00까지 80시간, 12/25 제외, 이전 수집 23:11 + 12/17 수집 1:00. 오늘은 12/18(금).
const goalArgs = (trip, today = "2026-12-18") => {
  const g = load(new Date(today + "T09:00"));
  const t = { ...TRIP, goalHours: 80, goalDate: "2026-12-30", goalEndTime: "18:00", goalOff: ["2026-12-25"], goalWeekends: true, goalPrior: 1391, ...trip };
  return [g, { trip: t, cRows: [{ d: D, collect: 60, pure: 300, work: 400, issue: 100 }], todaySt: { collect: 0 },
    w: g.workOf([], {}, t), days: new Map(), today, nowM: 9 * 60 }];
};

test("목표: 남은 날에 나누고 마지막 날이 나머지를 가져가 정확히 80:00 (v22 버그)", () => {
  const [g, a] = goalArgs({});
  const p = g.goalPlan(a);
  assert.equal(p.before, 1451); // 23:11 + 1:00 = 24:11
  assert.equal(p.n, 12); // 12/18~12/30 13일 중 12/25 제외
  assert.equal(Math.floor(p.perDay / 60) + ":" + String(Math.floor(p.perDay % 60)).padStart(2, "0"), "4:39"); // (80:00 − 24:11) ÷ 12
  const xmas = p.plan.find((x) => x.d === "2026-12-25");
  assert.equal(xmas.off, "수집 못 하는 날");
  assert.equal(xmas.need, 0);
  assert.equal(p.plan[0].need, 279); // round(3349 ÷ 12)
  const last = p.plan[p.plan.length - 1];
  assert.equal(last.need, 280); // 3349 − 279 × 11
  assert.equal(last.by, 4800);
  assert.equal(p.plan.reduce((s, x) => s + x.need, 0), 3349);
});

test("목표: 마감 시각이 이르면 마지막 날 몫이 줄어듦", () => {
  const [g, a] = goalArgs({ goalEndTime: "15:00" });
  const p = g.goalPlan(a);
  const last = p.plan[p.plan.length - 1];
  assert.equal(last.cap, 300); // 09:00~15:00 = 6:00 − 휴게 1:00
  assert.ok(last.need < p.plan[0].need);
  assert.equal(last.by, 4800);
});

test("목표: 주말 제외를 켜면 토·일은 빠짐", () => {
  const [g, a] = goalArgs({ goalWeekends: false });
  const p = g.goalPlan(a);
  assert.equal(p.plan[1].off, "주말"); // 12/19는 토요일
  assert.equal(p.n, 8); // 12/18, 12/21~24, 12/28~30 (12/25 제외)
  assert.equal(p.plan[p.plan.length - 1].by, 4800);
});

test("목표: 오늘 안에 못 채우는 예상 시각은 시각 대신 표시 (v21 버그)", () => {
  // 지금 23:00, 오늘 몫이 남았는데 평소 효율이 낮아 자정을 넘김
  const [g, a] = goalArgs({});
  a.nowM = 23 * 60;
  a.w = g.workOf([], { start: "15:00" }, a.trip);
  a.cRows[0].collect = 60; a.cRows[0].pure = 600; // 평소 효율 10%
  const p = g.goalPlan(a);
  assert.equal(p.eta, null);
  assert.equal(p.etaLate, true);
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

test("퇴근 없이 지난 날은 마지막 수집 확인까지로 계산 (v25)", () => {
  // 오늘은 12/18. 12/17에 퇴근을 안 찍음: 09:00 출근, 휴게 13:00~15:00, 이슈 10:00~10:30, 확인 18:00 = 2:00
  const w = day({ start: "09:00", breaks: [{ s: "13:00", e: "15:00" }] });
  const s = c.dayStats(D, w, [iss(D, "10:00", "10:30")], null, [{ t: "18:00", m: 120 }]);
  assert.equal(s.noEnd, true);
  assert.equal(s.work, 420); // 9:00 − 휴게 2:00
  assert.equal(s.issue, 30);
  assert.equal(s.pure, 390);
  assert.equal(s.asOf, "18:00");
  assert.equal(c.pctStr(s.eff), "31%"); // 2:00 ÷ 6:30
  // 수집 확인도 없으면 계산하지 않음(평균에서 빠짐)
  assert.equal(c.dayStats(D, w, [], null, []).work, null);
});

test("0~1분으로 기록된 이슈를 세어 알려 줌 (v25)", () => {
  const issues = [iss(D, "15:14", "15:14"), iss(D, "11:37", "11:38"), iss(D, "16:50", "17:01"), iss(D, "09:00", "09:00", { blocking: false })];
  assert.equal(c.dayStats(D, day({ start: "08:00", end: "18:00" }), issues, null, []).tiny, 2);
});

test("목표: 평소 효율에 오늘의 마지막 수집 확인까지 포함 (v25)", () => {
  const [g, a] = goalArgs({});
  const before = g.goalPlan(a);
  assert.equal(before.eff, 60 / 300); // 지난날(12/17)만: 20%
  a.todaySt = { collect: 190, cps: [{ t: "22:43", m: 190, pure: 474, work: 703, issue: 229 }] };
  const p = g.goalPlan(a);
  assert.equal(p.eff, (60 + 190) / (300 + 474)); // 32%
  assert.equal(p.issueShare, (100 + 229) / (400 + 703));
  assert.equal(p.pace, 60); // 하루 평균 수집량은 끝난 날만
  assert.equal(p.withToday, true);
});

test("출퇴근: 자정을 넘긴 근무는 시작한 날로 계속 (flex 방식, v26)", () => {
  // 지금 12/18 14:00. 12/17 22:00 출근 → 16시간 지남 → 아직 근무 중
  assert.equal(c.openShift(D, day({ start: "22:00" })), true);
  // 12/17 09:00 출근 → 29시간 → 퇴근 누락
  assert.equal(c.openShift(D, day({ start: "09:00" })), false);
  assert.equal(c.openShift("2026-12-18", day({ start: "09:00" })), true);
  assert.equal(c.openShift(D, day({ start: "22:00", end: "06:00" })), false);
  // 근무 중인 어제 근무는 지금까지 계산: 22:00 → 14:00 = 16:00
  assert.equal(c.dayStats(D, day({ start: "22:00" }), [], null, []).work, 960);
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

test("정확하지 않을 수 있는 숫자를 알려 줌 (v30)", () => {
  // 휴게 기록 없이 끝난 날 + 이슈 → 기본 휴게 위치를 몰라 겹침을 못 가림
  const noBrk = day({ start: "09:00", end: "18:00", breaks: [] });
  assert.equal(c.dayStats(D, noBrk, [iss(D, "12:00", "13:00")], 300, []).breakGuess, true);
  assert.equal(c.dayStats(D, noBrk, [], 300, []).breakGuess, false); // 이슈 없으면 영향 없음
  const brk = day({ start: "09:00", end: "18:00", breaks: [{ s: "12:00", e: "13:00" }] });
  assert.equal(c.dayStats(D, brk, [iss(D, "12:00", "13:00")], 300, []).breakGuess, false);
  // 시각이 없어 효율에서 빠진 이슈: 시작 시각 없음, 끝 시각 없는 예전 기록. 작업이 안 멈춘 이슈는 제외
  const un = [iss(D, "", ""), iss(D, "10:00", "", { legacyDone: true }), iss(D, "", "", { blocking: false })];
  assert.equal(c.dayStats(D, brk, un, 300, []).untimed, 2);
  // 다른 이슈 시간(09:30~11:00) 안에 든 예전 기록은 더할 게 없으니 알리지 않음
  assert.equal(c.dayStats(D, brk, [...un, iss(D, "09:30", "11:00")], 300, []).untimed, 1);
  // 오늘(12/18 14:00) 근무 중: 4시간 넘게 휴게 기록 없음, 전날부터 진행 중인 이슈
  const T = "2026-12-18";
  const live = day({ start: "09:00", breaks: [] });
  const st = c.dayStats(T, live, [iss(D, "16:00", "")], null, []);
  assert.equal(st.breakLive, true); // 5시간째
  assert.equal(st.carried, 1);
  assert.equal(c.dayStats(T, day({ start: "11:00", breaks: [] }), [], null, []).breakLive, false); // 3시간째
});

test("시간당 수집 = 수집 ÷ 근무, 확인 사이 시간당과 오늘 필요한 시간당 (v31)", () => {
  // 하루: 09:00~18:30, 기본 휴게 1:00 → 근무 8:30, 수집 5:00 → 시간당 300 ÷ 510 × 60 = 35분 (효율 83%와 다름)
  const s = c.dayStats(D, day({ start: "09:00", end: "18:30" }), [iss(D, "10:00", "12:30")], 300, []);
  assert.equal(c.perHr(s.rate), "35분");
  // 확인 사이: 07:45 출근, 10:00에 1:35 → 근무 2:15, 시간당 95 ÷ 135 × 60 = 42분
  //            11:30에 1:40 → 그 사이 근무 1:30에 +5분 → 시간당 3분 (이슈로 멈춰 있었음)
  const cps = c.checkpoints(D, day({ start: "07:45", end: "17:00" }), [iss(D, "09:15", "12:00")], [{ t: "10:00", m: 95 }, { t: "11:30", m: 100 }]);
  assert.equal(c.perHr(cps[0].rate), "42분");
  assert.equal(cps[1].dw, 90);
  assert.equal(c.perHr(cps[1].irate), "3분");
  // 오늘(12/18 14:00): 09:00 출근, 휴게 기록 없음, 14:00 확인 2:00 → 근무 5:00, 지금 시간당 24분
  // 오늘 목표 4:39 → 남은 2:39. 남은 근무 14:00~18:00 − 휴게 1:00 = 3:00 → 필요 시간당 159 ÷ 180 × 60 = 53분
  // 지금 속도면 3:00 × 0.4 = 1:12만 더 모음 → 1:27 부족
  const g = load(new Date(2026, 11, 18, 14, 0));
  const T = { ...TRIP, goalHours: 80, goalDate: "2026-12-30", goalEndTime: "18:00", goalOff: ["2026-12-25"], goalWeekends: true, goalPrior: 1391 };
  const w = g.workOf([], { start: "09:00" }, T);
  const todaySt = g.dayStats("2026-12-18", w, [], null, [{ t: "14:00", m: 120 }]);
  const p = g.goalPlan({ trip: T, cRows: [{ d: D, collect: 60, pure: 300, work: 400, issue: 100 }], todaySt, w, days: new Map(), today: "2026-12-18", nowM: 14 * 60 });
  assert.equal(p.todayTarget, 279);
  assert.equal(c.perHr(p.todayRate), "24분");
  assert.equal(p.workLeft, 180);
  assert.equal(c.perHr(p.needRate), "53분");
  assert.equal(p.paceShort, 87);
  assert.equal(p.paceEta, null);
  // 지금 속도가 충분하면 채우는 시각: 14:00 확인 4:00 → 시간당 48분, 남은 0:39 ÷ 0.8 = 49분 + 휴게 1:00 → 15:49
  const fast = g.dayStats("2026-12-18", w, [], null, [{ t: "14:00", m: 240 }]);
  const q = g.goalPlan({ trip: T, cRows: [{ d: D, collect: 60, pure: 300, work: 400, issue: 100 }], todaySt: fast, w, days: new Map(), today: "2026-12-18", nowM: 14 * 60 });
  assert.equal(q.paceShort, 0);
  assert.equal(g.hhmmOf(Math.round(q.paceEta)), "15:49");
});

test("평균은 오늘도 수집과 근무를 같은 시각(마지막 확인)으로 맞춤 (v33)", () => {
  // 오늘(12/18 14:00): 09:00 출근, 휴게 기록 없음, 11:00 확인 1:30 → 그 시각 근무 2:00 → 효율 75%, 시간당 45분
  // 지금(14:00) 근무 5:00으로 나누면 30%로 낮게 나옴 → 쓰지 않음
  const st = c.dayStats("2026-12-18", day({ start: "09:00" }), [], null, [{ t: "11:00", m: 90 }]);
  assert.equal(st.rWork, 120);
  assert.equal(st.rPure, 120);
  const sum = c.sumStats([st, { collect: 60, pure: 120, work: 120 }]); // 어제 1:00 / 2:00
  assert.equal(c.pctStr(sum.eff), "63%"); // 150 ÷ 240
  assert.equal(c.perHr(sum.rate), "38분"); // 150 ÷ 240 × 60 = 37.5 → 38
});

// 변이 테스트(mutate.js)에서 기존 테스트가 잡지 못한 규칙 세 가지.
test("수집 확인: 직전 이후 효율은 그 사이 늘어난 양끼리, 퇴근 뒤 확인은 퇴근까지, 근무 중 효율은 확인 시각 기준", () => {
  // 09:00~18:00, 이슈 없음. 10:00 0:30, 12:00 2:30 → 누적 150 ÷ 180 = 83%, 그 사이 120 ÷ 120 = 100%
  const cps = c.checkpoints(D, day({ start: "09:00", end: "18:00" }), [], [{ t: "10:00", m: 30 }, { t: "12:00", m: 150 }]);
  assert.equal(c.pctStr(cps[1].eff), "83%");
  assert.equal(cps[1].ieff, 1);
  // 09:00~12:00(기본 휴게 60분 → 근무 2:00)인데 13:00에 확인 → 근무는 퇴근까지 2:00
  const late = c.checkpoints(D, day({ start: "09:00", end: "12:00" }), [], [{ t: "13:00", m: 60 }])[0];
  assert.equal(late.work, 120);
  // 오늘 09:00 출근, 11:00 확인 1:30, 지금 14:00 → 효율은 11:00 기준 90 ÷ 120 = 75% (지금 기준 90 ÷ 300 = 30% 아님)
  assert.equal(c.pctStr(c.dayStats("2026-12-18", day({ start: "09:00" }), [], null, [{ t: "11:00", m: 90 }]).eff), "75%");
});

// v37: Uber 용도. 모든 교통은 실비(정산, 한도 미차감)이고, 출퇴근 자동 기록에는 출퇴근(또는 용도 없음)만 쓴다.
test("교통 용도: 식사 이동은 퇴근으로 잡지 않고, 정산에는 용도별로 나뉨", () => {
  const ride = (time, cents, more = {}) => ({ date: D, time, category: "교통", vendor: "Uber", cents, ...more });
  const list = [ride("08:35", 1475, { note: "출근" }), ride("12:10", 1200, { purpose: "식사 이동" }), ride("18:30", 1288, { purpose: "출퇴근" }),
    ride("19:40", 1100, { purpose: "식사 이동" }), { date: D, time: "19:55", category: "식비", vendor: "Chili's", cents: 7930 }];
  const w = c.workOf(list, {}, TRIP);
  assert.equal(w.start, "08:35"); // 메모 "출근" → 출퇴근
  assert.equal(w.end, "18:30"); // 19:40 식사 이동은 퇴근이 아님
  assert.deepEqual({ ...c.sums(list) }, { free: 7930, trans: 1475 + 1200 + 1288 + 1100 }); // 교통은 모두 실비
  assert.equal(JSON.stringify(c.ridesBy(list)), JSON.stringify([["출퇴근", 1475 + 1288], ["식사 이동", 1200 + 1100]]));
  assert.equal(c.purposeOf({ category: "식비", purpose: "출퇴근" }), ""); // 교통이 아니면 용도 없음
  assert.equal(JSON.stringify(c.ridesBy([ride("10:00", 500)])), JSON.stringify([["기타 교통", 500]]));
});

// v38: 같은 날 같은 요금의 Uber 두 번(08:20, 12:50 모두 $12.45)은 중복이 아니다. 시각이 같아야 중복, 시각이 없을 때만 업체로 본다.
test("중복 판정: 같은 날 같은 금액이라도 시각이 다르면 다른 영수증", () => {
  const have = new Map([["a", { date: "2026-12-20", time: "08:20", vendor: "Uber", cents: 1245 }]]);
  assert.equal(c.findDuplicate(have, { date: "2026-12-20", time: "12:50", vendor: "Uber", cents: 1245 }), null);
  assert.equal(c.findDuplicate(have, { date: "2026-12-20", time: "08:20", vendor: "Uber", cents: 1245 }).id, "a"); // 같은 영수증 다시
  assert.equal(c.findDuplicate(have, { date: "2026-12-20", time: "", vendor: "uber", cents: 1245 }).id, "a"); // 시각을 못 읽으면 업체로
  assert.equal(c.findDuplicate(have, { date: "2026-12-20", time: "", vendor: "Lyft", cents: 1245 }), null);
});

// v39: 휴게 중에 탄 Uber는 식사 이동, 아직 근무 중인 날(오늘)은 출퇴근으로 표시된 Uber만 퇴근으로 쓴다.
test("교통 용도 추정: 휴게 시간의 Uber는 퇴근이 아님", () => {
  const ride = (date, time, more = {}) => ({ date, time, category: "교통", vendor: "Uber", cents: 1500, ...more });
  const breaks = [{ s: "12:00", e: "13:00" }, { s: "17:00", e: "18:00" }];
  // 지난 날: 08:20 출근(용도 없음), 16:45·17:50 저녁(용도 없음, 휴게 17~18시 안), 22:50 퇴근(용도 없음) → 22:50
  const past = c.workOf([ride(D, "08:20"), ride(D, "16:45"), ride(D, "17:50"), ride(D, "22:50")], { breaks }, TRIP);
  assert.equal(past.start, "08:20");
  assert.equal(past.end, "22:50");
  assert.equal(c.ridePurpose(ride(D, "16:45"), breaks), "식사 이동"); // 17:00 − 30분 안
  assert.equal(c.ridePurpose(ride(D, "18:10"), breaks), "식사 이동"); // 18:00 + 15분 안
  assert.equal(c.ridePurpose(ride(D, "18:20"), breaks), "");
  assert.equal(c.ridePurpose(ride(D, "17:30", { purpose: "업무 이동" }), breaks), "업무 이동"); // 정한 용도가 우선
  // 오늘(12/18): 휴게 기록이 없어도 용도 없는 19:40 Uber로 퇴근 처리하지 않음, 출퇴근으로 표시된 것만
  const T = "2026-12-18";
  assert.equal(c.workOf([ride(T, "08:20"), ride(T, "19:40")], {}, TRIP).end, "");
  assert.equal(c.workOf([ride(T, "08:20"), ride(T, "19:40", { purpose: "출퇴근" })], {}, TRIP).end, "19:40");
});
