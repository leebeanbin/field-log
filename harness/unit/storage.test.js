// 저장 공간: 무엇을 얼마나 오래 두는가 — src/storage/rules.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { c } = require("./setup");

const NOW = Date.parse("2026-12-20T12:00:00Z");
const ago = (h) => new Date(NOW - h * 3600e3).toISOString();

test("저장 공간: 장부가 가리키지 않는 하루 지난 파일만, 캐시는 14일·200개, 처리 표시는 하루", () => {
  const assets = [{ id: "a", sizeBytes: 100, createdAt: ago(48) }, { id: "b", sizeBytes: 300, createdAt: ago(48) }, { id: "c", sizeBytes: 50, createdAt: ago(2) }];
  const p = c.planUpkeep({ assets, refs: new Set(["a"]), now: NOW,
    cache: [{ id: "old", at: ago(24 * 15) }, { id: "new", at: ago(1) }], claims: [{ id: "x", at: ago(25) }, { id: "y", at: ago(1) }],
    usage: { files: 3, bytes: 85, maxFiles: 1000, maxBytes: 100 } });
  assert.equal(JSON.stringify(p.orphans), JSON.stringify(["b"])); // a는 장부가 가리킴, c는 하루가 안 됨
  assert.equal(p.orphanBytes, 300);
  assert.equal(JSON.stringify(p.staleCache), JSON.stringify(["old"]));
  assert.equal(JSON.stringify(p.staleClaims), JSON.stringify(["x"]));
  assert.equal(p.fill, 0.85); assert.equal(p.full, true); // 80% 넘으면 경고
  assert.equal(p.total, 3);
});

test("저장 공간: 캐시는 기간 안이어도 200개를 넘으면 오래된 것부터", () => {
  const cache = Array.from({ length: 205 }, (_, i) => ({ id: "k" + i, at: ago(i) })); // k0이 가장 새것
  const p = c.planUpkeep({ cache, now: NOW });
  assert.equal(p.staleCache.length, 5);
  assert.equal(JSON.stringify(p.staleCache), JSON.stringify(["k200", "k201", "k202", "k203", "k204"]));
  assert.equal(c.bytesStr(1536), "2KB"); assert.equal(c.bytesStr(3 * 1048576), "3.0MB");
});
