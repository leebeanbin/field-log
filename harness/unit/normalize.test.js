// 저장소 문서 → 앱 모양 (v65에서 App 밖으로 꺼냄). 팀원 누구나 저장소에 쓸 수 있으니, 아는 필드·맞는 형식·잘린 길이만 받는지 본다.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("../calc");
const c = load(new Date(2026, 11, 22, 9, 0));
const J = (v) => JSON.parse(JSON.stringify(v)); // the app runs in its own vm realm

test("영수증: 모르는 분류·용도·파일 형식은 버리고, 인원·확인 요청 금액은 범위 안만", () => {
  const r = c.normReceipt({ by: "x".repeat(200), date: "2026-12-21", category: "술", purpose: "관광", cents: "12.7", vendor: "Taco Bar",
    fileType: "text/html", gmailUrl: "javascript:alert(1)", people: 3, paper: true, evil: "<b>", ask: { text: "금액 확인", cents: 2e7 } });
  assert.equal(r.by.length, 80);
  assert.equal(r.category, "기타");
  assert.equal(r.purpose, "");
  assert.equal(r.cents, 13);
  assert.equal(r.fileType, "");
  assert.equal(r.gmailUrl, "");
  assert.equal(r.people, 3);
  assert.equal(r.paper, true);
  assert.equal(r.evil, undefined);
  assert.deepEqual(J({ ...r.ask, at: "" }), { by: "", text: "금액 확인", at: "" }); // 1e7 넘는 금액은 버림
  assert.equal(c.normReceipt({ people: 0 }).people, undefined);
  assert.equal(c.normReceipt({ people: 2.5 }).people, undefined);
  assert.equal(c.normReceipt({ ask: { cents: 2140 } }).ask.cents, 2140); // 금액만 있는 요청도 남김
});

test("그날: 시각은 HH:MM만, 수집은 0 이상 정수, 수정 기록은 마지막 500개", () => {
  const d = c.normDay({ start: "8:00", end: "17:00", type: "출장", collect: "-5", collectLog: [{ t: "10:00", m: "95.6" }, { t: "x", m: 1 }],
    breaks: [{ s: "12:00", e: "nope" }], edits: Array.from({ length: 600 }, (_, i) => ({ what: "e" + i })) });
  assert.equal(d.start, undefined);
  assert.equal(d.end, "17:00");
  assert.equal(d.type, undefined);
  assert.equal(d.collect, 0);
  assert.deepEqual(J(d.collectLog), [{ t: "10:00", m: 96 }]);
  assert.deepEqual(J(d.breaks), [{ s: "12:00", e: "" }]);
  assert.equal(d.edits.length, 500);
  assert.equal(d.edits[0].what, "e100");
  assert.equal(c.normDay({ collect: "" }).collect, undefined); // 빈 칸은 '입력 안 함'이지 0이 아님
});

test("이슈: 날짜 없으면 버림, 끝 시각만 있으면 같은 날, 문서 링크는 https만", () => {
  assert.equal(c.normIssue({ text: "x" }), null);
  const i = c.normIssue({ date: "2026-12-21", time: "10:00", endTime: "11:00", text: "크레인 대기", blocking: false,
    docs: [{ url: "http://a" }, { url: "https://b", title: "글" }], updates: [{ text: "재점검", by: "u_m1" }, { nope: 1 }] });
  assert.equal(i.endDate, "2026-12-21");
  assert.equal(i.blocking, false);
  assert.equal(i.legacyDone, false);
  assert.deepEqual(J(i.docs), [{ title: "글", url: "https://b" }]);
  assert.deepEqual(J(i.updates), [{ date: "2026-12-21", time: "", text: "재점검", by: "u_m1" }]);
  assert.equal(c.normIssue({ date: "2026-12-21" }).legacyDone, true); // 끝 칸이 생기기 전 이슈
});

test("보고서: 자동 초안 표시, 고친 요청은 30개, 보낸 시각은 ISO만", () => {
  const r = c.normReportDoc("d-2026-12-21", { text: "보고", auto: true, autoAt: "2026-12-21T17:00:00Z", sentAt: "어제",
    revs: Array.from({ length: 40 }, (_, i) => ({ ask: "요청" + i, at: "" })).concat([{ at: "x" }]) });
  assert.equal(r.auto, true);
  assert.equal(r.sentAt, undefined);
  assert.equal(r.revs.length, 30);
  assert.equal(r.revs[0].ask, "요청10");
  assert.equal(r.source, "edited");
  const doc = c.normReportDoc("doc1", { kind: "doc", url: "javascript:x", title: "글" });
  assert.equal(doc.id, "doc1");
  assert.equal(doc.url, "");
  assert.equal(c.normReportDoc("d", { auto: "yes" }).auto, undefined);
});
