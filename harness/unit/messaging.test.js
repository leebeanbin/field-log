// 메시지 흐름(v47): 큐의 각 메시지가 어디에 있는지, 생산·큐·소비 단계가 각각 어떤 상태인지.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("../calc");
const NOW = new Date(2026, 11, 21, 9, 0);
const c = load(NOW);
const ago = (min) => new Date(NOW.getTime() - min * 60000).toISOString();
const poll = (min, x = {}) => ({ at: ago(min), rows: 3, fresh: 0, ...x });

test("msgStage: 대기 → 10분 넘으면 멈춤, 반영 · 무시함 · 되돌림 · 실패", () => {
  const now = NOW.getTime();
  assert.equal(c.msgStage({ state: "new", at: ago(9) }, now).k, "wait");
  assert.equal(c.msgStage({ state: "new", at: ago(10) }, now).k, "wait", "정확히 10분은 아직 대기");
  assert.equal(c.msgStage({ state: "new", at: ago(11) }, now).k, "stuck");
  assert.equal(c.msgStage({ state: "new" }, now).k, "stuck", "올린 시각이 없으면 멈춘 것으로");
  assert.equal(c.msgStage({ state: "done", how: "새 영수증" }, now).label, "반영");
  assert.equal(c.msgStage({ state: "done", how: "무시함" }, now).label, "무시함");
  assert.equal(c.msgStage({ state: "dead", why: "되돌림" }, now).k, "undone");
  assert.equal(c.msgStage({ state: "dead", why: "영수증이 아닙니다" }, now).k, "dead");
});

test("mailHealth: 단계별 상태와 확인 필요 건수", () => {
  const now = NOW.getTime();
  const rows = [
    { state: "done", how: "새 영수증", at: ago(30), doneAt: new Date(Date.parse(ago(30)) + 3000).toISOString() },
    { state: "done", how: "원본 연결", at: ago(20), doneAt: new Date(Date.parse(ago(20)) + 5000).toISOString() },
    { state: "dead", why: "되돌림" },
  ];
  let h = c.mailHealth(rows, { now, auto: true, can: true, poll: poll(2) });
  assert.equal(h.level, "ok"); assert.equal(h.issues, 0, "되돌림은 실패가 아님");
  assert.equal(h.p50, 3000); assert.match(h.consumer.text, /보통 3초/);
  assert.match(h.producer.text, /2분 전/);
  h = c.mailHealth([...rows, { state: "dead", why: "x" }, { state: "new", at: ago(15) }], { now, auto: true, can: true, poll: poll(0.2) });
  assert.equal(h.level, "err"); assert.equal(h.issues, 2);
  assert.equal(h.queue.level, "err"); assert.equal(h.consumer.level, "warn");
  assert.match(h.producer.text, /방금/);
  assert.equal(c.mailHealth([{ state: "new", at: ago(15) }], { now, auto: true, can: true, poll: poll(1) }).level, "warn");
});

test("mailHealth: 메일함 확인(생산) — 꺼짐 · 읽을 수 없음 · 실패 · 늦어짐 · 첫 확인 전", () => {
  const now = NOW.getTime(), P = (o) => c.mailHealth([], { now, ...o }).producer.level;
  assert.equal(P({ auto: false, can: true, poll: poll(1) }), "off");
  assert.equal(P({ auto: true, can: false, poll: poll(1) }), "warn");
  assert.equal(P({ auto: true, can: true, poll: poll(1, { err: "다시 연결" }) }), "err");
  assert.equal(P({ auto: true, can: true, poll: null }), "wait");
  assert.equal(P({ auto: true, can: true, poll: poll(12) }), "ok", "12분까지는 정상");
  assert.equal(P({ auto: true, can: true, poll: poll(13) }), "warn", "5분 주기를 두 번 넘게 놓치면 늦어짐");
  const h = c.mailHealth([], { now, auto: true, can: true, poll: poll(1, { err: "x" }) });
  assert.equal(h.issues, 1); assert.equal(h.level, "err");
  assert.equal(c.mailHealth([], { now, auto: false }).level, "ok", "꺼져 있는 건 오류가 아님");
});
