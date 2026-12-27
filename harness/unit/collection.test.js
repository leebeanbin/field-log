// 수집: 수집률, 수집 확인, 시간당, 목표 계획, 알림 — src/collection/rules.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, NOW, c, TRIP, D, day, iss, ms } = require("./setup");

test("하루 수집률: 수집 ÷ 실제 일한 시간 (CALCULATIONS 예시)", () => {
  const w = day({ start: "09:00", end: "18:30" }); // 9:30 − 기본 휴게 1:00 = 8:30
  const s = c.dayStats(D, w, [iss(D, "10:00", "12:30")], 300, []);
  assert.equal(s.work, 510);
  assert.equal(s.issue, 150);
  assert.equal(s.pure, 360); // 8:30 − 2:30
  assert.equal(c.pctStr(s.eff), "83%"); // 5:00 ÷ 6:00
});

test("수집 확인: 확인 시각 기준 수집률과 직전 이후 수집률 (CALCULATIONS 예시)", () => {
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

test("수집 확인: 끝난 날도 수집률은 마지막 확인 시각 기준, 그 뒤 실제 일한 시간은 '기록 없음'으로 (v65)", () => {
  const w = day({ start: "07:45", end: "17:00" }); // 9:15 − 1:00 = 8:15
  const s = c.dayStats(D, w, [iss(D, "09:15", "12:00")], null, [{ t: "10:00", m: 95 }, { t: "16:30", m: 240 }]);
  assert.equal(s.asOf, "16:30");
  assert.equal(s.pure, 495 - 165); // 하루 전체 실제 일한 시간 8:15 − 2:45 = 5:30
  // 16:30까지: 8:45 − 그때까지 생긴 휴게 45분 = 8:00, − 이슈 2:45 = 5:15
  assert.equal(s.cps[1].pure, 315);
  assert.equal(s.eff, 240 / 315);
  assert.equal(s.unrec, 15); // 16:30 이후 실제 일한 시간 15분은 수집 기록 없음
});

test("퇴근해도 마지막 확인 시각의 수집률은 그대로 (v65, 데이터 검토: 100% → 42%)", () => {
  const issues = [iss(D, "10:00", "10:30")];
  const log = [{ t: "12:00", m: 150 }];
  const open = c.dayStats(D, day({ start: "09:00" }), issues, null, log); // 끝나지 않은 날(퇴근 전)
  const done = c.dayStats(D, day({ start: "09:00", end: "20:00" }), issues, null, log);
  assert.equal(c.pctStr(done.eff), c.pctStr(open.eff));
  assert.ok(done.unrec > 0);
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
  // 지금 23:00, 오늘 목표가 남았는데 평소 수집률이 낮아 자정을 넘김
  const [g, a] = goalArgs({});
  a.nowM = 23 * 60;
  a.w = g.workOf([], { start: "15:00" }, a.trip);
  a.cRows[0].collect = 60; a.cRows[0].pure = 600; // 평소 수집률 10%
  const p = g.goalPlan(a);
  assert.equal(p.eta, null);
  assert.equal(p.etaLate, true);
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

test("목표: 평소 수집률에 오늘의 마지막 수집 확인까지 포함 (v25)", () => {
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

test("정확하지 않을 수 있는 숫자를 알려 줌 (v30)", () => {
  // 휴게 기록 없이 끝난 날 + 이슈 → 기본 휴게 위치를 몰라 겹침을 못 가림
  const noBrk = day({ start: "09:00", end: "18:00", breaks: [] });
  assert.equal(c.dayStats(D, noBrk, [iss(D, "12:00", "13:00")], 300, []).breakGuess, true);
  assert.equal(c.dayStats(D, noBrk, [], 300, []).breakGuess, false); // 이슈 없으면 영향 없음
  const brk = day({ start: "09:00", end: "18:00", breaks: [{ s: "12:00", e: "13:00" }] });
  assert.equal(c.dayStats(D, brk, [iss(D, "12:00", "13:00")], 300, []).breakGuess, false);
  // 시각이 없어 수집률에서 빠진 이슈: 시작 시각 없음, 끝 시각 없는 예전 기록. 작업이 안 작업 멈춤 이슈는 제외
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
  // 하루: 09:00~18:30, 기본 휴게 1:00 → 근무 8:30, 수집 5:00 → 시간당 300 ÷ 510 × 60 = 35분 (수집률 83%와 다름)
  const s = c.dayStats(D, day({ start: "09:00", end: "18:30" }), [iss(D, "10:00", "12:30")], 300, []);
  assert.equal(c.perHr(s.rate), "35분");
  // 확인 사이: 07:45 출근, 10:00에 1:35 → 근무 2:15, 시간당 95 ÷ 135 × 60 = 42분
  //            11:30에 1:40 → 그 사이 근무 1:30에 +5분 → 시간당 3분 (이슈로 멈춰 있었음)
  const cps = c.checkpoints(D, day({ start: "07:45", end: "17:00" }), [iss(D, "09:15", "12:00")], [{ t: "10:00", m: 95 }, { t: "11:30", m: 100 }]);
  assert.equal(c.perHr(cps[0].rate), "42분");
  assert.equal(cps[1].dw, 90);
  assert.equal(c.perHr(cps[1].irate), "3분");
  // 오늘(12/18 14:00): 09:00 출근, 휴게 기록 없음, 14:00 확인 2:00 → 근무 5:00 − 법정 휴게 0:30 = 4:30(아래 막대와 같음),
  // 지금 시간당 27분. 오늘 목표 4:39 → 남은 2:39. 남은 기본 휴게 0:30만 빼서 남은 근무 14:00~18:00 − 0:30 = 3:30
  // → 필요 시간당 159 ÷ 210 × 60 = 45분. 지금 속도면 3:30 × 0.44 = 1:33만 더 모음 → 1:06 부족
  const g = load(new Date(2026, 11, 18, 14, 0));
  const T = { ...TRIP, goalHours: 80, goalDate: "2026-12-30", goalEndTime: "18:00", goalOff: ["2026-12-25"], goalWeekends: true, goalPrior: 1391 };
  const w = g.workOf([], { start: "09:00" }, T);
  const todaySt = g.dayStats("2026-12-18", w, [], null, [{ t: "14:00", m: 120 }]);
  const p = g.goalPlan({ trip: T, cRows: [{ d: D, collect: 60, pure: 300, work: 400, issue: 100 }], todaySt, w, days: new Map(), today: "2026-12-18", nowM: 14 * 60 });
  assert.equal(p.todayTarget, 279);
  assert.equal(c.perHr(p.todayRate), "27분");
  assert.equal(p.workLeft, 210);
  assert.equal(c.perHr(p.needRate), "45분");
  assert.equal(p.paceShort, 66);
  assert.equal(p.paceEta, null);
  // 지금 속도가 충분하면 채우는 시각: 14:00 확인 4:00 → 시간당 53분, 남은 0:39 ÷ 0.89 = 44분 + 남은 휴게 0:30 → 15:14
  const fast = g.dayStats("2026-12-18", w, [], null, [{ t: "14:00", m: 240 }]);
  const q = g.goalPlan({ trip: T, cRows: [{ d: D, collect: 60, pure: 300, work: 400, issue: 100 }], todaySt: fast, w, days: new Map(), today: "2026-12-18", nowM: 14 * 60 });
  assert.equal(q.paceShort, 0);
  assert.equal(g.hhmmOf(Math.round(q.paceEta)), "15:14");
});

test("평균은 오늘도 수집과 근무를 같은 시각(마지막 확인)으로 맞춤 (v33)", () => {
  // 오늘(12/18 14:00): 09:00 출근, 휴게 기록 없음, 11:00 확인 1:30 → 그 시각 근무 2:00(4시간 전이라 휴게 안 뺌)
  // → 수집률 75%, 시간당 45분. 지금(14:00) 근무 5:00으로 나누면 30%로 낮게 나옴 → 쓰지 않음
  const st = c.dayStats("2026-12-18", day({ start: "09:00" }), [], null, [{ t: "11:00", m: 90 }]);
  assert.equal(st.rWork, 120);
  assert.equal(st.rPure, 120);
  const sum = c.sumStats([st, { collect: 60, pure: 120, work: 120 }]); // 어제 1:00 / 2:00
  assert.equal(c.pctStr(sum.eff), "63%"); // 150 ÷ 240
  assert.equal(c.perHr(sum.rate), "38분"); // 150 ÷ 240 × 60 = 37.5 → 38
});

// 변이 테스트(mutate.js)에서 기존 테스트가 잡지 못한 규칙 세 가지.
test("수집 확인: 직전 이후 수집률은 그 사이 늘어난 양끼리, 퇴근 뒤 확인은 퇴근까지, 근무 중 수집률은 확인 시각 기준", () => {
  // 09:00~18:00, 이슈 없음. 10:00 0:30, 12:00 2:30 → 누적 150 ÷ 180 = 83%, 그 사이 120 ÷ 120 = 100%
  const cps = c.checkpoints(D, day({ start: "09:00", end: "18:00" }), [], [{ t: "10:00", m: 30 }, { t: "12:00", m: 150 }]);
  assert.equal(c.pctStr(cps[1].eff), "83%");
  assert.equal(cps[1].ieff, 1);
  // 09:00~12:00(기본 휴게 60분 → 근무 2:00)인데 13:00에 확인 → 근무는 퇴근까지 2:00
  const late = c.checkpoints(D, day({ start: "09:00", end: "12:00" }), [], [{ t: "13:00", m: 60 }])[0];
  assert.equal(late.work, 120);
  // 오늘 09:00 출근, 11:00 확인 1:30, 지금 14:00 → 수집률은 11:00 기준 90 ÷ 120 = 75% (지금 기준 90 ÷ 300 = 30% 아님).
  // 아직 4시간 전이라 휴게를 빼지 않음. 14:00(5시간째) 확인이면 아래 막대처럼 법정 휴게 30분을 빼서 90 ÷ 270 = 33%
  assert.equal(c.pctStr(c.dayStats("2026-12-18", day({ start: "09:00" }), [], null, [{ t: "11:00", m: 90 }]).eff), "75%");
  assert.equal(c.pctStr(c.dayStats("2026-12-18", day({ start: "09:00" }), [], null, [{ t: "14:00", m: 90 }]).eff), "33%");
  // 휴게를 넣으면 그 휴게만 뺌: 10:00~10:30 휴게 → 90 ÷ 90 = 100%
  assert.equal(c.pctStr(c.dayStats("2026-12-18", day({ start: "09:00", breaks: [{ s: "10:00", e: "10:30" }] }), [], null, [{ t: "11:00", m: 90 }]).eff), "100%");
});

test("이슈 전후 수집률: 이슈 전 3일 · 이슈 동안 · 끝난 뒤, 놓친 수집, 가장 좋았던 구간", () => {
  const row = (d, collect, pure, cps = []) => ({ d, collect, pure, rPure: pure, work: pure + 60, rWork: pure + 60, cps });
  const rows = [
    row("2026-12-16", 100, 400), // 이슈 전이지만 3일보다 앞 → 빠짐
    row("2026-12-17", 150, 400), row("2026-12-18", 150, 400), row("2026-12-19", 150, 400), // 37.5%
    row("2026-12-20", 100, 400, [{ t: "12:00", ieff: 0.2, dp: 200, irate: 0.15 }, { t: "13:00", ieff: 0.9, dp: 20, irate: 0.8 }, { t: "18:00", ieff: 0.4, dp: 180, irate: 0.3 }]),
    row("2026-12-21", 100, 400), // 25%
    row("2026-12-22", 160, 400), // 끝난 뒤
  ];
  const x = { date: "2026-12-20", time: "09:00", endDate: "2026-12-21", endTime: "18:00", blocking: false };
  const s = c.slowImpact(rows, x, "2026-12-22");
  assert.equal(s.nB, 3); assert.equal(s.nD, 2);
  assert.equal(c.pctStr(s.before.eff), "38%"); assert.equal(c.pctStr(s.during.eff), "25%"); assert.equal(c.pctStr(s.after.eff), "40%");
  assert.equal(s.lost, 100); // (0.375 − 0.25) × 800분
  assert.deepEqual([s.best.d, s.best.from, s.best.t, s.best.ieff], ["2026-12-20", "13:00", "18:00", 0.4]); // 13:00~18:00 · 20분짜리 90% 구간은 짧아서 뺌
  // 아직 진행 중이면 오늘까지가 '동안', 끝난 뒤는 없음
  const open = c.slowImpact(rows, { ...x, endDate: "", endTime: "" }, "2026-12-22");
  assert.equal(open.nD, 3); assert.equal(open.after, null);
  // 이슈 전 기록이 없으면 비교하지 않음
  assert.equal(c.slowImpact(rows, { ...x, date: "2026-12-16" }, "2026-12-22").lost, null);
});
