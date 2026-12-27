// 수집 범위 변경, 현장 메모, 누적 수집 (v46).
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("../calc");
const c = load(new Date(2026, 11, 21, 15, 0));
const eq = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const mk = (id, x) => c.normChange(id, { createdAt: id, ...x });
const LOG = [
  mk("c3", { date: "2026-12-20", scenario: "박스", item: "영상", change: "제외", status: "요청" }),
  mk("c1", { date: "2026-12-19", scenario: "박스", item: "레코딩 길이", change: "단축", status: "요청" }),
  mk("c4", { date: "2026-12-21", scenario: "마카롱", item: "영상 길이", change: "단축", status: "수용" }),
  mk("c2", { date: "2026-12-19", scenario: "마카롱", item: "", change: "추가", status: "요청" }),
];

test("범위 변경 정리: 날짜가 없으면 버리고, 모르는 값은 기본값", () => {
  assert.equal(c.normChange("x", { scenario: "a" }), null);
  const n = c.normChange("x", { date: "2026-12-21", scenario: " 박스 ", change: "??", status: "??", from: "??" });
  eq([n.scenario, n.change, n.status, n.from], ["박스", "변경", "요청", "고객"]);
});

test("제목: 항목이 있으면 '시나리오 · 항목 변경', 없으면 '시나리오 시나리오 변경'", () => {
  assert.equal(c.changeTitle(LOG[0]), "박스 · 영상 제외");
  assert.equal(c.changeTitle(LOG[3]), "마카롱 시나리오 추가");
  assert.equal(c.changeTitle({ scenario: "시나리오 E", change: "추가" }), "시나리오 E 추가");
});

test("번호는 날짜·시각·기록 순 (①②③④가 그래프와 이력에서 같음)", () => {
  eq(c.changeOrder(LOG).map((x) => x.id), ["c1", "c2", "c3", "c4"]);
});

test("지금 범위: 시나리오별 변경, 시나리오 전체 제외/추가, 보류·거절은 범위를 바꾸지 않음", () => {
  const s = c.scopeNow(LOG);
  eq(s.map((x) => [x.scenario, x.changes.map((y) => y.n), x.out, x.added]), [["박스", [1, 3], false, false], ["마카롱", [2, 4], false, true]]);
  const out = c.scopeNow([...LOG, mk("c5", { date: "2026-12-22", scenario: "박스", change: "제외", status: "수용" })]);
  assert.equal(out[0].out, true);
  const held = c.scopeNow([...LOG, mk("c5", { date: "2026-12-22", scenario: "박스", change: "제외", status: "보류" })]);
  assert.equal(held[0].out, false);
});

test("누적 수집: 이전 시간부터 날짜순 누적, 오늘 이후·수집 없는 날 제외", () => {
  const rows = [{ d: "2026-12-19", collect: 100 }, { d: "2026-12-20", collect: null }, { d: "2026-12-21", collect: 50 }, { d: "2026-12-22", collect: 70 }];
  eq(c.cumSeries(rows, 600, "2026-12-21"), [{ d: "2026-12-19", add: 100, cum: 700 }, { d: "2026-12-21", add: 50, cum: 750 }]);
  assert.equal(c.dayGap("2026-12-19", "2026-12-21"), 2);
});

test("현장 메모: 빈 줄은 버리고, 관련 영수증 → 현장 메모 내용", () => {
  const n = c.normNotes([{ t: "08:30", text: " 동료 지각으로 한 번 더 호출 ", refs: ["r2"] }, { text: "  " }, null]);
  eq(n, [{ t: "08:30", text: "동료 지각으로 한 번 더 호출", kind: "메모", refs: ["r2"], issues: [] }]);
  assert.equal(c.noteOf(n).get("r2"), "동료 지각으로 한 번 더 호출");
});

test("수집 종료: 그 날짜부터 시나리오 전체가 범위 밖, 종료일을 기억", () => {
  const s = c.scopeNow([mk("a", { date: "2026-12-19", scenario: "박스", item: "레코딩 길이", change: "단축", status: "요청" }), mk("b", { date: "2026-12-20", scenario: "박스", item: "", change: "종료", status: "수용" })]);
  assert.equal(s[0].out, true); assert.equal(s[0].ended, "2026-12-20");
  assert.equal(c.changeTitle(s[0].changes[1]), "박스 시나리오 종료");
});
