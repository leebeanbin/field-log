// 이슈에 대한 현장 메모(v47): 원인·조치·영향 종류, 이슈·영수증과의 연관(양방향), 검색용 미리 만든 글.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("../calc");
const c = load(new Date(2026, 11, 21, 15, 0));
const eq = (a, b, msg) => assert.equal(JSON.stringify(a), JSON.stringify(b), msg); // values come from another vm realm

test("normNotes: 종류와 연결 이슈를 지키고, 이상한 값은 정리", () => {
  const [a, b] = c.normNotes([{ t: "09:00", text: " 벨트 끊김 ", kind: "원인", issues: ["i1", "i1", 3], refs: ["r1"] }, { text: "x", kind: "잡담" }, { text: "  " }]);
  eq(a, { t: "09:00", text: "벨트 끊김", kind: "원인", refs: ["r1"], issues: ["i1", "3"] });
  assert.equal(b.kind, "메모", "모르는 종류는 메모");
  eq(b.issues, []);
  assert.equal(c.normNotes([{ text: "a" }, { text: "" }]).length, 1);
});

test("notesIndex: 이슈 → 현장 메모(여러 날, 시간순), 영수증 → 현장 메모, 자리(date#i)", () => {
  const days = new Map([
    ["2026-12-21", { notes: [{ t: "10:00", text: "역방향 셋업 복구 불가", kind: "영향", issues: ["conv"] }, { t: "08:30", text: "지각으로 Uber 한 번 더", refs: ["r2"] }] }],
    ["2026-12-20", { notes: [{ t: "17:00", text: "벨트 모터 과열", kind: "원인", issues: ["conv", "x9"] }] }],
    ["2026-12-19", {}],
  ]);
  const ix = c.notesIndex(days);
  assert.equal(ix.all.length, 3);
  eq(ix.byIssue.get("conv").map((n) => n.key), ["2026-12-20#0", "2026-12-21#0"], "다른 날의 현장 메모도 시간순으로 모임");
  assert.equal(ix.byIssue.get("x9").length, 1);
  assert.equal(ix.byReceipt.get("r2")[0].text, "지각으로 Uber 한 번 더");
  assert.equal(ix.byIssue.get("nothing"), undefined);
  assert.equal(ix.all[0].date, "2026-12-20", "전체도 시간순");
});

test("prepHay + makeMatcher: 미리 만든 글과 그냥 글이 같은 결과(초성 포함)", () => {
  const m = c.makeMatcher("컨베이어 ㅈㅊ");
  const text = "컨베이어 고장 · 조치 · 벨트 교체";
  assert.equal(m(text), true);
  assert.equal(m(c.prepHay(text)), true);
  assert.equal(c.makeMatcher("모터")(c.prepHay(text)), false);
});

test("중요 표시: 켠 것만 star:true로 남고, 끈 것은 필드 없음", () => {
  const [a, b, d] = c.normNotes([{ text: "a", star: true }, { text: "b", star: "yes" }, { text: "d" }]);
  assert.equal(a.star, true);
  assert.equal("star" in b, false, "true가 아니면 표시 안 함");
  assert.equal("star" in d, false);
  const ix = c.notesIndex(new Map([["2026-12-21", { notes: [{ text: "x", star: true, issues: ["i1"] }] }]]));
  assert.equal(ix.byIssue.get("i1")[0].star, true, "색인에도 표시가 따라감");
});


test("makeMatcher: 한글 가게 이름으로 영어 영수증을 찾고, 강조할 말에 영어도 넣음", () => {
  const m = c.makeMatcher("우버");
  assert.equal(m("UBER *TRIP 12/16"), true);
  assert.equal(m(c.prepHay("Uber Eats")), true);
  assert.equal(m("Lyft ride"), false);
  assert.equal(m.terms.join(","), "우버,uber");
  assert.equal(c.makeMatcher("우버 공항")("Uber 공항 가는 길"), true);
});
