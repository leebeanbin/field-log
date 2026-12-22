// 용역 보고서 양식(v51): 넣은 문서에서 뽑은 구성은 정해진 모양으로만 남고, Word 변환은 글을 그대로(태그 없이) 옮긴다.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("../calc");
const c = load(new Date(2026, 11, 21, 15, 0));

test("normOutline: 모르는 종류는 text, 칸·길이 제한, 비면 null", () => {
  const o = c.normOutline({ title: "보고서", sections: [{ no: "1", title: " 업무 개요 ", kind: "table", columns: ["항목", "내용", 3], children: [{ no: "1-1", title: "x", kind: "chart", children: [{ title: "깊음", children: [{ title: "너무 깊음" }] }] }] }, { title: "" }, null] });
  assert.equal(o.sections.length, 1);
  assert.equal(o.sections[0].title, "업무 개요");
  assert.equal(JSON.stringify(o.sections[0].columns), JSON.stringify(["항목", "내용", "3"]));
  assert.equal(o.sections[0].children[0].kind, "text", "chart → text");
  assert.equal(o.sections[0].children[0].children[0].children.length, 0, "세 단계까지만");
  assert.equal(c.normOutline({ sections: [] }), null);
  assert.equal(c.normOutline("x"), null);
});

test("outlineText: 번호·제목·종류·열을 한 줄씩", () => {
  const o = c.normOutline({ sections: [{ no: "3", title: "실적", kind: "table", columns: ["월", "목표"], children: [{ no: "3-1", title: "월별", kind: "bullets" }] }] });
  assert.equal(c.outlineText(o), "3. 실적 — table (월 | 목표)\n  3-1. 월별 — bullets");
});

test("formalDocHtml: 장·절 제목과 표, 글은 이스케이프", () => {
  const h = c.formalDocHtml("용역 중간 보고서\n1. 업무 개요\n| 항목 | 내용 |\n|---|---|\n| 업무명 | <b>수집</b> |\n3-1. 실적\n ● 장비 지연", "t");
  assert.match(h, /<h1>용역 중간 보고서<\/h1>/);
  assert.match(h, /<h2>1\. 업무 개요<\/h2>/);
  assert.match(h, /<h3>3-1\. 실적<\/h3>/);
  assert.match(h, /<tr><th>항목<\/th><th>내용<\/th><\/tr><tr><td>업무명<\/td><td>&lt;b&gt;수집&lt;\/b&gt;<\/td><\/tr>/);
  assert.doesNotMatch(h, /---/);
  assert.match(h, /<p class="b">● 장비 지연<\/p>/);
});

test("formalGaps: 보고서 정보에서 빈 칸", () => {
  assert.equal(JSON.stringify(c.formalGaps({ name: "용역", owner: " " })), JSON.stringify(["업무내용", "담당자", "업무수행장소", "과제 개요"]));
});
