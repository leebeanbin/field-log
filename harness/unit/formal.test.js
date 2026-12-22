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

test("docxBody: 제목·장·절·표·목록을 Word 문단으로, 글은 이스케이프", () => {
  const x = c.docxBody("용역 중간 보고서\n1. 업무 개요\n| 항목 | 내용 |\n|---|---|\n| 업무명 | <b>수집</b> & 정리 |\n3-1. 실적\n ● 장비 지연");
  assert.match(x, /<w:jc w:val="center"\/>.*용역 중간 보고서/);
  assert.match(x, /<w:sz w:val="28"\/>.*1\. 업무 개요/);
  assert.match(x, /<w:sz w:val="24"\/>.*3-1\. 실적/);
  assert.equal((x.match(/<w:tr>/g) || []).length, 2, "구분선(---)은 행이 아님");
  assert.match(x, /w:fill="EEF2F7"/);
  assert.match(x, /&lt;b&gt;수집&lt;\/b&gt; &amp; 정리/);
  assert.match(x, /<w:ind w:left="300"\/>.*● 장비 지연/);
});

test("docxParts: Word가 여는 최소 구성 네 파일", () => {
  const names = c.docxParts("제목\n본문", "보고서").map(([n]) => n);
  assert.equal(JSON.stringify(names), JSON.stringify(["[Content_Types].xml", "_rels/.rels", "docProps/core.xml", "word/document.xml"]));
});

test("formalGaps: 보고서 정보에서 빈 칸", () => {
  assert.equal(JSON.stringify(c.formalGaps({ name: "용역", owner: " " })), JSON.stringify(["업무내용", "담당자", "업무수행장소", "과제 개요"]));
});
