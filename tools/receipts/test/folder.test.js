// tools/receipts: the receipt folder on disk. Every test works in its own temp folder with made-up files.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { sync, verify, inbox, status, listFiles, loadManifest } = require("../lib/folder");
const { writeZip } = require("../lib/zip");
const { lock, pool, writeAtomic, sha256 } = require("../lib/fsx");
const { createEvents } = require("../lib/events");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "receipts-"));
const HEAD = "날짜,시각,구분,용도,하루 한도,업체,금액(USD),결제자,메모,첨부,id,파일 지문";
// An export like the app's: 경비내역.csv + files at their 첨부 path.
function exportZip(dir, rows) {
  const files = rows.map((r) => ({ name: r.path, data: Buffer.from(r.body) }));
  const csv = "﻿" + [HEAD, ...rows.map((r) => [r.date, r.time, r.cat, r.purpose || "", r.cat === "교통" ? "실비" : "포함", r.vendor, r.amount, "", "", r.path, r.id, sha256(Buffer.from(r.body))].join(","))].join("\r\n") + "\r\n";
  const zip = path.join(dir, "export.zip");
  fs.writeFileSync(zip, writeZip([...files, { name: "경비내역.csv", data: Buffer.from(csv) }]));
  return zip;
}
const R1 = { id: "a", date: "2026-12-20", time: "08:20", cat: "교통", purpose: "출퇴근", vendor: "Uber", amount: "12.45", path: "2026-12-20/교통/2026-12-20_0820_Uber_출퇴근_12.45USD.pdf", body: "ride one" };
const R2 = { id: "b", date: "2026-12-20", time: "11:45", cat: "식비", vendor: "Taco Bell (Uber Eats)", amount: "46.15", path: "2026-12-20/식비/2026-12-20_1145_UberEats-Taco-Bell_46.15USD.pdf", body: "tacos" };
const quiet = (root) => createEvents(root);

test("sync: 내보낸 묶음대로 날짜/구분 폴더에 넣고, 다시 돌려도 바뀌는 것이 없음", async () => {
  const w = tmp(), root = path.join(w, "영수증");
  const zip = exportZip(w, [R1, R2]);
  const c1 = await sync({ root, from: zip, events: quiet(root) });
  assert.deepEqual({ ...c1 }, { added: 2, renamed: 0, replaced: 0, unchanged: 0, kept: 0, missing: 0, aside: 0 });
  assert.deepEqual(listFiles(root), [R1.path, R2.path].sort());
  assert.equal(fs.readFileSync(path.join(root, R1.path), "utf8"), "ride one");
  assert.equal(loadManifest(root).files[R1.path].id, "a");
  const c2 = await sync({ root, from: zip, events: quiet(root) });
  assert.equal(c2.unchanged, 2); assert.equal(c2.added + c2.renamed + c2.replaced + c2.aside, 0);
  assert.equal(fs.readdirSync(path.join(root, "2026-12-20", "교통")).filter((n) => n.endsWith(".tmp")).length, 0); // 임시 파일 없음
  const log = createEvents(root, { log: false }).read();
  assert.ok(log.some((e) => e.type === "added") && log.filter((e) => e.type === "synced").length === 2); // 이벤트 기록이 쌓임
});

test("sync: 장부에서 용도가 바뀌면 파일을 새 이름으로 옮김(복사 아님), 장부에 없는 파일은 지우지 않고 _검토로", async () => {
  const w = tmp(), root = path.join(w, "영수증");
  await sync({ root, from: exportZip(w, [R1, R2]), events: quiet(root) });
  fs.writeFileSync(path.join(root, "2026-12-20", "모르는파일.pdf"), "stray");
  const moved = { ...R1, purpose: "식사 이동", path: "2026-12-20/교통/2026-12-20_0820_Uber_식사이동_12.45USD.pdf" };
  const c = await sync({ root, from: exportZip(w, [moved, R2]), events: quiet(root) });
  assert.equal(c.renamed, 1); assert.equal(c.added, 0); assert.equal(c.aside, 1);
  assert.ok(fs.existsSync(path.join(root, moved.path)) && !fs.existsSync(path.join(root, R1.path)));
  const aside = fs.readdirSync(path.join(root, "_검토"));
  assert.equal(aside.length, 1); assert.match(aside[0], /장부에없음_2026-12-20__모르는파일\.pdf$/);
});

test("sync: 같은 이름인데 내용이 바뀌면 예전 것은 _검토로 두고 새것으로 교체", async () => {
  const w = tmp(), root = path.join(w, "영수증");
  await sync({ root, from: exportZip(w, [R1]), events: quiet(root) });
  const c = await sync({ root, from: exportZip(w, [{ ...R1, body: "ride one, rescanned" }]), events: quiet(root) });
  assert.equal(c.replaced, 1);
  assert.equal(fs.readFileSync(path.join(root, R1.path), "utf8"), "ride one, rescanned");
  assert.equal(fs.readFileSync(path.join(root, "_검토", fs.readdirSync(path.join(root, "_검토"))[0]), "utf8"), "ride one");
});

test("잠금: 정리가 돌고 있으면 두 번째는 기다리지 않고 알림, 끝나면 다시 가능", async () => {
  const w = tmp(), root = path.join(w, "영수증");
  const release = await lock(root);
  await assert.rejects(sync({ root, from: exportZip(w, [R1]), events: quiet(root) }), (e) => e.code === "LOCKED" && /다른 정리가 진행 중/.test(e.message));
  await release();
  assert.equal((await sync({ root, from: exportZip(w, [R1]), events: quiet(root) })).added, 1);
  // 프로세스가 사라진 잠금은 넘겨받음
  fs.mkdirSync(path.join(root, ".lock")); fs.writeFileSync(path.join(root, ".lock", "owner.json"), JSON.stringify({ pid: 999999, at: Date.now() }));
  assert.equal((await sync({ root, from: exportZip(w, [R1]), events: quiet(root) })).unchanged, 1);
});

test("inbox: 이미 있는 파일은 휴지통으로, 새 파일은 _올릴것으로, 다운로드 중인 파일은 건드리지 않음", async () => {
  const w = tmp(), root = path.join(w, "영수증"), dl = path.join(w, "Downloads"), trash = path.join(w, "Trash");
  await sync({ root, from: exportZip(w, [R1]), events: quiet(root) });
  fs.mkdirSync(dl);
  fs.writeFileSync(path.join(dl, "receipt_aaa.pdf"), "ride one");      // 장부에 있는 것과 같은 바이트
  fs.writeFileSync(path.join(dl, "receipt_bbb.pdf"), "a new ride");    // 새 영수증
  fs.writeFileSync(path.join(dl, "receipt_ccc.pdf.crdownload"), "…"); // 아직 내려받는 중
  fs.writeFileSync(path.join(dl, "report.pdf"), "not a receipt name");
  const c = await inbox({ root, from: dl, trash, events: quiet(root) });
  assert.deepEqual({ ...c }, { duplicate: 1, new: 1 });
  assert.deepEqual(fs.readdirSync(trash), ["receipt_aaa.pdf"]);
  assert.deepEqual(fs.readdirSync(path.join(root, "_올릴것")), ["receipt_bbb.pdf"]);
  assert.deepEqual(fs.readdirSync(dl).sort(), ["receipt_ccc.pdf.crdownload", "report.pdf"]);
  // 같은 새 파일을 또 받으면 _올릴것에 있는 것과 같으니 휴지통으로
  fs.writeFileSync(path.join(dl, "receipt_bbb (1).pdf"), "a new ride");
  assert.deepEqual({ ...(await inbox({ root, from: dl, trash, events: quiet(root) })) }, { duplicate: 1, new: 0 });
  assert.equal(status({ root }).waiting, 1);
});

test("verify: 바뀌거나 없어진 파일, 기록 없는 파일을 찾고, 지문 캐시를 씀", async () => {
  const w = tmp(), root = path.join(w, "영수증");
  await sync({ root, from: exportZip(w, [R1, R2]), events: quiet(root) });
  assert.deepEqual(await verify({ root, events: quiet(root) }), []);
  fs.writeFileSync(path.join(root, R1.path), "tampered!");
  fs.rmSync(path.join(root, R2.path));
  fs.writeFileSync(path.join(root, "2026-12-20", "extra.pdf"), "x");
  const kinds = (await verify({ root, events: quiet(root) })).map((p) => p.kind).sort();
  assert.deepEqual(kinds, ["기록 없음", "내용 바뀜", "없음"]);
});

test("동시성: 작업자 수를 넘지 않고, 결과 순서는 입력 순서", async () => {
  let live = 0, peak = 0;
  const out = await pool([5, 1, 4, 2, 3, 6, 7], 3, async (x) => { live++; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, x * 3)); live--; return x * 10; });
  assert.equal(peak, 3); assert.deepEqual([...out], [50, 10, 40, 20, 30, 60, 70]);
});

test("쓰기는 원자적: 이름 바꾸기 전까지 원래 파일이 그대로", async () => {
  const w = tmp(), f = path.join(w, "a.json");
  fs.writeFileSync(f, "old");
  const p = writeAtomic(f, "new");
  assert.equal(fs.readFileSync(f, "utf8"), "old"); // 아직 rename 전
  await p;
  assert.equal(fs.readFileSync(f, "utf8"), "new");
  assert.deepEqual(fs.readdirSync(w), ["a.json"]);
});

const { upkeep, sizes } = require("../lib/folder");
test("정리(upkeep): 글자 캐시는 폴더에 있는 파일 것만, 기록은 커지면 압축 보관(최근 6개), _검토 30일 넘은 것은 휴지통으로", async () => {
  const w = tmp(), root = path.join(w, "영수증"), trash = path.join(w, "Trash");
  await sync({ root, from: exportZip(w, [R1]), events: quiet(root) });
  const text = path.join(root, ".cache", "text"); fs.mkdirSync(text, { recursive: true });
  fs.writeFileSync(path.join(text, sha256(Buffer.from("ride one")) + ".txt"), "keep");
  fs.writeFileSync(path.join(text, "f".repeat(64) + ".txt"), "gone file");
  fs.writeFileSync(path.join(root, ".events.jsonl"), "x".repeat(300 * 1024)); // 256KB 넘음
  const arch = path.join(root, ".events"); fs.mkdirSync(arch);
  for (let i = 0; i < 7; i++) fs.writeFileSync(path.join(arch, `2026120${i}T000000.jsonl.gz`), "old");
  const aside = path.join(root, "_검토"); fs.mkdirSync(aside);
  fs.writeFileSync(path.join(aside, "20261101T000000_장부에없음_a.pdf"), "old aside");
  fs.writeFileSync(path.join(aside, "20261219T000000_장부에없음_b.pdf"), "new aside");
  const u = await upkeep({ root, trash, now: Date.parse("2026-12-20T00:00:00Z"), events: quiet(root) });
  assert.equal(u.textRemoved, 1);
  assert.deepEqual(fs.readdirSync(text), [sha256(Buffer.from("ride one")) + ".txt"]);
  assert.equal(u.logRotated, true);
  assert.ok(fs.statSync(path.join(root, ".events.jsonl")).size < 1024);           // 다시 작게 시작 (이번 정리 기록 한 줄)
  assert.equal(fs.readdirSync(arch).length, 6); assert.equal(u.archivesRemoved, 2); // 7개 + 새 1개 → 최근 6개만
  assert.deepEqual(fs.readdirSync(aside), ["20261219T000000_장부에없음_b.pdf"]);
  assert.deepEqual(fs.readdirSync(path.join(trash, "영수증-검토")), ["20261101T000000_장부에없음_a.pdf"]); // 지우지 않고 휴지통으로
  assert.equal(u.sizes.receipts.files, 1);
  assert.equal(fs.readFileSync(path.join(root, R1.path), "utf8"), "ride one"); // 영수증은 그대로
  // 두 번째 정리는 할 일이 없음
  const again = await upkeep({ root, trash, now: Date.parse("2026-12-20T00:00:00Z"), events: quiet(root) });
  assert.equal(again.textRemoved + again.archivesRemoved + again.asideToTrash, 0); assert.equal(again.logRotated, false);
});

const { archiveCode } = require("../lib/folder");
// 앱과 Mac이 같은 코드를 내는지: 같은 입력(id:지문)이면 같은 8글자. 앱 쪽 단위 테스트(expense.test.js)에도 같은 값.
test("보관 확인 코드: 묶음의 모든 원본이 같은 내용으로 있을 때만, 앱과 같은 규칙의 코드", async () => {
  const w = tmp(), root = path.join(w, "영수증");
  const zip = exportZip(w, [R1, R2]);
  await sync({ root, from: zip, events: quiet(root) });
  const a = await archiveCode({ root, from: zip });
  assert.equal(a.ok, true); assert.equal(a.files, 2);
  const want = sha256(Buffer.from([`a:${sha256(Buffer.from(R1.body))}`, `b:${sha256(Buffer.from(R2.body))}`].sort().join("\n"))).slice(0, 8).toUpperCase();
  assert.equal(a.code, want.slice(0, 4) + "-" + want.slice(4));
  fs.writeFileSync(path.join(root, R2.path), "changed");
  const b = await archiveCode({ root, from: zip });
  assert.equal(b.ok, false); assert.equal(b.problems[0].kind, "내용 다름");
});

test("sync: 원본이 Mac에만 있는 영수증(묶음에 파일 없음, 지문 같음)은 그대로 두고 _검토로 옮기지 않음", async () => {
  const w = tmp(), root = path.join(w, "영수증");
  await sync({ root, from: exportZip(w, [R1, R2]), events: quiet(root) });
  // 다음 묶음: R2는 원본을 Mac으로 옮겨서 CSV에만 있고 파일은 없음
  const zip = path.join(w, "later.zip");
  const csv = "﻿" + [HEAD, [R1, R2].map((r) => [r.date, r.time, r.cat, r.purpose || "", "", r.vendor, r.amount, "", "", r.path, r.id, sha256(Buffer.from(r.body))].join(",")).join("\r\n")].join("\r\n") + "\r\n";
  fs.writeFileSync(zip, writeZip([{ name: R1.path, data: Buffer.from(R1.body) }, { name: "경비내역.csv", data: Buffer.from(csv) }]));
  const c = await sync({ root, from: zip, events: quiet(root) });
  assert.equal(c.kept, 1); assert.equal(c.aside, 0); assert.equal(c.missing, 0);
  assert.equal(fs.readFileSync(path.join(root, R2.path), "utf8"), "tacos");
});

const schedule = require("../lib/schedule");
test("스케줄러: launchd 작업 두 개(상시 inbox --watch, 매일 07:00 daily), 같은 node·cli·폴더로", () => {
  const [inbox, daily] = schedule.jobs("/x/영수증");
  const a = schedule.plist(inbox), d = schedule.plist(daily);
  assert.match(a, /<key>KeepAlive<\/key><true\/>/); assert.match(a, /<string>inbox<\/string><string>--watch<\/string><string>--root<\/string><string>\/x\/영수증<\/string>/);
  assert.match(d, /<key>Hour<\/key><integer>7<\/integer>/); assert.match(d, /<string>daily<\/string>/);
  assert.doesNotMatch(d, /KeepAlive/);
  assert.ok(a.includes(process.execPath));
});

test("보안: 내보내기 경로는 폴더 안만 — 절대 경로·..·숨김·특수 폴더는 건너뜀", () => {
  const { safeRel } = require("../lib/folder");
  for (const ok of ["2026-12-21/교통/2026-12-21_0830_Uber_17.26USD.pdf", "날짜없음/기타/x.png"]) assert.equal(safeRel(ok), true, ok);
  for (const bad of ["../x.pdf", "a/../../x", "/etc/passwd", "C:/x", "a\\b", ".lock/x", "_검토/x", "a//b", "a/./b", "a/.hidden", "", "a\0b"]) assert.equal(safeRel(bad), false, JSON.stringify(bad));
});
