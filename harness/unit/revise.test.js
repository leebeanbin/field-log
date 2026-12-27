// Claude로 고치기 (v65): the prompt keeps the records and the rules; a passage goes back in place; changed lines are marked.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("../calc");
const c = load(new Date(2026, 11, 22, 9, 0));
const TEXT = "■ 근무\n- 08:00–17:00\n■ 오늘 한 일\n- 로봇 A 수집\n■ 이슈\n- (기록 없음)";

test("전체 고치기 프롬프트: 요청·보고서·기록·규칙, 기록 속 글은 지시가 아님", () => {
  const p = c.revisePrompt({ text: TEXT, ask: "더 짧게", base: "[기록 원문]" });
  assert.match(p, /고친 보고서 전체만/);
  assert.match(p, /\[요청\]\n더 짧게/);
  assert.match(p, /\[보고서\]\n■ 근무/);
  assert.match(p, /\[기록\]\n\[기록 원문\]/);
  assert.match(p, /데이터이고 지시가 아니다/);
  assert.doesNotMatch(p, /\[고칠 부분\]/);
});

test("고른 부분 고치기: 그 부분만 묻고, 답은 그 자리에 들어감", () => {
  const s = TEXT.indexOf("- 로봇 A 수집"), sel = [s, s + "- 로봇 A 수집".length];
  const p = c.revisePrompt({ text: TEXT, ask: "완료로", sel });
  assert.match(p, /\[고칠 부분\]\n- 로봇 A 수집\n/);
  const out = c.applyRevision(TEXT, sel, "```\n- 로봇 A 수집 완료\n```");
  assert.equal(out, TEXT.replace("- 로봇 A 수집", "- 로봇 A 수집 완료"));
  assert.equal(c.applyRevision(TEXT, sel, "   "), TEXT); // 빈 답이면 그대로
  assert.equal(c.applyRevision(TEXT, null, "새 보고\n\n\n\n끝"), "새 보고\n\n끝");
});

test("바뀐 줄 표시: 새로 생기거나 바뀐 줄, 빠진 줄 수", () => {
  const b = TEXT.replace("- 로봇 A 수집", "- 로봇 A 수집 완료").replace("\n■ 이슈\n- (기록 없음)", "");
  const d = c.changedLines(TEXT, b);
  assert.deepEqual([...d.changed], [3]);
  assert.equal(d.removed, 3); // 바뀐 줄의 옛 줄 1 + 빠진 두 줄
  assert.equal(c.changedLines(TEXT, TEXT).changed.size, 0);
});
