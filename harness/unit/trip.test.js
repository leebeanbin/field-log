// 출장 설정: 새 출장으로 넘어가는 것과 넘어가지 않는 것 — src/trip/rules.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("../calc");
const c = load(new Date(2027, 2, 8, 9, 5));

test("새 출장: 규정과 팀원은 가져오고, 지난 출장의 목표·날짜·고객 정보는 가져오지 않음", () => {
  const last = { name: "지난 출장", people: 2, perPerson: 60, stdHours: 9, breakMin: 30, members: ["가", "나"], currency: "JPY", homeRate: 9.5, limitCats: ["식비"], autoClock: false,
    mailAuto: true, issueKinds: ["설치"], createdAt: "2026-12-15T00:00:00Z", goalHours: 80, goalDate: "2026-12-30", goalWeekends: true, goalPrior: 1391, goalPriorNote: "앱 전 기록",
    goalOff: ["2026-12-25"], goalEndTime: "18:00", mailTrust: ["uber.com", "lyft.com"], report: { name: "지난 보고서", client: "지난 고객", from: "2026-12-15" },
    breakPlans: [{ from: "2026-12-16", list: [{ s: "11:30", e: "12:30" }] }, { from: "2026-12-20", list: [{ s: "12:00", e: "13:00" }] }, { from: "2026-12-22", to: "2026-12-23", list: [] }] };
  const t = JSON.parse(JSON.stringify(c.newTripDoc(last, "도쿄 설치", "2027-03-08T00:05:00Z")));
  for (const k of ["people", "perPerson", "stdHours", "breakMin", "members", "currency", "homeRate", "limitCats", "autoClock", "mailAuto", "issueKinds", "mailTrust"]) assert.deepEqual(t[k], last[k], k);
  assert.equal(t.name, "도쿄 설치"); assert.equal(t.createdAt, "2027-03-08T00:05:00Z");
  assert.deepEqual([t.goalHours, t.goalDate, t.goalPrior, t.goalPriorNote, t.goalOff, t.goalEndTime], [0, "", 0, "", [], ""]);
  assert.deepEqual(t.report, {}, "지난 고객 이름이 새 보고서에 남지 않음");
  assert.deepEqual(t.breakPlans, [{ from: "2026-12-20", list: [{ s: "12:00", e: "13:00" }] }], "계속 쓰는 휴게 예약만, 기간 예약은 빼고");
});
