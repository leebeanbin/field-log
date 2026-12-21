// The receipt folder: <root>/날짜/구분/파일, plus
//   .manifest.json   what sync placed: path → { sha256, size, id, date, time, cents, vendor, category, purpose } + hash cache
//   .events.jsonl    every action (lib/events.js)
//   .cache/text/     PDF text by SHA-256
//   _올릴것/          new receipts the inbox found, waiting to be dropped into the app
//   _검토/            files moved aside (not in the ledger, or replaced) — never deleted
const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const { writeAtomic, moveSafe, sha256, hashCached, lock, pool } = require("./fsx");
const { createEvents } = require("./events");
const { loadExport } = require("./ledger");
const { pdfText, parseReceipt } = require("./text");

const SPECIAL = new Set([".lock", ".cache", ".events", "_검토", "_올릴것"]);
// What the folder keeps of its own bookkeeping, and for how long. Receipts themselves are never removed.
const LIMITS = { logMaxBytes: 256 * 1024, logArchives: 6, asideMaxAgeMs: 30 * 864e5 };
const manifestPath = (root) => path.join(root, ".manifest.json");
function loadManifest(root) {
  try { const m = JSON.parse(fs.readFileSync(manifestPath(root), "utf8")); return { files: m.files || {}, hashCache: m.hashCache || {} }; }
  catch { return { files: {}, hashCache: {} }; }
}
const saveManifest = (root, m) => writeAtomic(manifestPath(root), JSON.stringify({ version: 1, savedAt: new Date().toISOString(), files: m.files, hashCache: m.hashCache }, null, 1));
// Receipt files under root (relative paths), leaving out the folder's own bookkeeping.
function listFiles(root) {
  const out = [];
  const walk = (d, rel) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith(".") || (!rel && SPECIAL.has(e.name))) continue;
    const r = rel ? rel + "/" + e.name : e.name;
    if (e.isDirectory()) walk(path.join(d, e.name), r); else out.push(r);
  } };
  if (fs.existsSync(root)) walk(root, "");
  return out.sort();
}
// 보안: a path from the ledger export must stay inside the folder — no absolute path, no "..", no hidden or special
// top folder. The export is built from shared data, so a crafted date or name must not write anywhere else on the Mac.
function safeRel(rel) {
  const r = String(rel || "");
  if (!r || r.length > 300 || /[\0\\]/.test(r) || path.isAbsolute(r) || /^[a-zA-Z]:/.test(r)) return false;
  const parts = r.split("/");
  if (parts.some((p) => !p || p === "." || p === ".." || p.startsWith("."))) return false;
  return !SPECIAL.has(parts[0]);
}
const stamp = () => new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
const aside = (root, rel, why) => moveSafe(path.join(root, rel), path.join(root, "_검토", `${stamp()}_${why}_${rel.replace(/\//g, "__")}`));
function pruneEmpty(dir, root) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && !e.name.startsWith(".") && !SPECIAL.has(e.name)) pruneEmpty(path.join(dir, e.name), root);
  if (dir !== root && !fs.readdirSync(dir).length) fs.rmdirSync(dir);
}

// Make the folder match the ledger export: add new files, rename moved ones (e.g. a ride's 용도 changed), replace changed
// ones (old copy to _검토), and move files the ledger doesn't have to _검토. Safe to run again: unchanged files are left.
async function sync({ root, from, concurrency = 4, events = createEvents(root) }) {
  const release = await lock(root);
  try {
    const { rows, files } = loadExport(from);
    const man = loadManifest(root);
    const byHash = new Map(Object.entries(man.files).map(([rel, f]) => [f.sha256, rel]));
    const next = {}, taken = new Set();
    const counts = { added: 0, renamed: 0, replaced: 0, unchanged: 0, kept: 0, missing: 0, aside: 0 };
    for (const r of rows.filter((r) => r.rel && !safeRel(r.rel))) events.emitEvent("unsafe-path", { id: r.id, rel: String(r.rel).slice(0, 120), why: "폴더 밖을 가리키는 경로라 건너뜀" });
    const items = rows.filter((r) => r.rel && safeRel(r.rel)).map((r) => {
      let rel = r.rel;
      for (let k = 2; taken.has(rel); k++) { const e = path.extname(r.rel); rel = r.rel.slice(0, r.rel.length - e.length) + ` (${k})` + e; }
      taken.add(rel); return { r, rel };
    });
    const res = await pool(items, concurrency, async ({ r, rel }) => {
      const data = files.get(r.file);
      if (!data) {
        // Not in the ZIP but already here with the ledger's fingerprint: an original moved to the Mac (the app keeps
        // only its scan). It stays — never set aside.
        const abs = path.join(root, rel);
        if (r.sha256 && fs.existsSync(abs) && (await hashCached(abs, man.hashCache)).sha256 === r.sha256) {
          counts.kept++; next[rel] = { sha256: r.sha256, size: fs.statSync(abs).size, id: r.id, date: r.date, time: r.time, cents: r.cents, vendor: r.vendor, category: r.category, purpose: r.purpose };
          events.emitEvent("kept", { rel, why: "원본은 Mac에 보관" }); return;
        }
        counts.missing++; events.emitEvent("missing", { rel, id: r.id }); return;
      }
      const h = sha256(data);
      if (r.sha256 && r.sha256 !== h) events.emitEvent("fingerprint-mismatch", { rel, ledger: r.sha256.slice(0, 12), file: h.slice(0, 12) });
      const abs = path.join(root, rel), meta = { sha256: h, size: data.length, id: r.id, date: r.date, time: r.time, cents: r.cents, vendor: r.vendor, category: r.category, purpose: r.purpose };
      if (fs.existsSync(abs)) {
        const cur = await hashCached(abs, man.hashCache);
        if (cur.sha256 === h) { counts.unchanged++; next[rel] = meta; events.emitEvent("unchanged", { rel, cacheHit: cur.hit }); return; }
        await aside(root, rel, "바뀜"); counts.replaced++;
        await writeAtomic(abs, data); next[rel] = meta; events.emitEvent("replaced", { rel }); return;
      }
      const old = byHash.get(h);
      if (old && old !== rel && fs.existsSync(path.join(root, old)) && !taken.has(old)) {
        await moveSafe(path.join(root, old), abs); counts.renamed++; next[rel] = meta; events.emitEvent("renamed", { from: old, rel }); return;
      }
      await writeAtomic(abs, data); counts.added++; next[rel] = meta; events.emitEvent("added", { rel });
    });
    for (const rel of listFiles(root)) if (!next[rel]) { await aside(root, rel, "장부에없음"); counts.aside++; events.emitEvent("aside", { rel, why: "장부에 없음" }); }
    for (const k of Object.keys(man.hashCache)) if (!fs.existsSync(k)) delete man.hashCache[k];
    await saveManifest(root, { files: next, hashCache: man.hashCache });
    pruneEmpty(root, root);
    events.emitEvent("synced", { ...counts, total: items.length, peak: res.peak });
    return counts;
  } finally { await events.flush(); await release(); }
}

// Check every file the manifest knows: present, same bytes, and (PDFs) the date/time/total printed on it match the
// ledger row. Also lists files nobody recorded. Returns the problems (empty = all good).
async function verify({ root, deep = false, events = createEvents(root) }) {
  const man = loadManifest(root), problems = [];
  const report = (kind, rel, detail = "") => { problems.push({ kind, rel, detail }); events.emitEvent("problem", { kind, rel, detail }); };
  const rels = Object.keys(man.files);
  await pool(rels, 4, async (rel) => {
    const f = man.files[rel], abs = path.join(root, rel);
    if (!fs.existsSync(abs)) return report("없음", rel);
    const h = deep ? { sha256: require("./fsx").sha256(fs.readFileSync(abs)) } : await hashCached(abs, man.hashCache);
    if (h.sha256 !== f.sha256) return report("내용 바뀜", rel, `${f.sha256.slice(0, 12)} → ${h.sha256.slice(0, 12)}`);
    const { text } = pdfText(abs, f.sha256, path.join(root, ".cache", "text"));
    if (text) {
      const p = parseReceipt(text), diff = [];
      if (p.date && p.date !== f.date) diff.push(`날짜 ${p.date}≠${f.date}`);
      if (p.time && p.time !== f.time) diff.push(`시각 ${p.time}≠${f.time}`);
      if (p.cents != null && p.cents !== f.cents) diff.push(`금액 ${(p.cents / 100).toFixed(2)}≠${(f.cents / 100).toFixed(2)}`);
      if (diff.length) return report("영수증과 장부가 다름", rel, diff.join(", "));
    }
    events.emitEvent("ok", { rel });
  });
  for (const rel of listFiles(root)) if (!man.files[rel]) report("기록 없음", rel, "sync로 정리되지 않은 파일");
  await saveManifest(root, man);
  events.emitEvent("verified", { files: rels.length, problems: problems.length });
  await events.flush();
  return problems;
}

// Sort receipt files that landed in `from` (Downloads): already in the folder (same SHA-256) → moved to `trash`;
// new → moved to <root>/_올릴것 with a readable name, waiting to be dropped into the app.
async function inbox({ root, from, trash, all = false, events = createEvents(root), files }) {
  const man = loadManifest(root);
  const known = new Set(Object.values(man.files).map((f) => f.sha256));
  const waiting = path.join(root, "_올릴것");
  if (fs.existsSync(waiting)) for (const n of fs.readdirSync(waiting)) if (!n.startsWith(".")) known.add((await hashCached(path.join(waiting, n), man.hashCache)).sha256);
  const pick = (n) => !n.startsWith(".") && !/\.(crdownload|download|part|tmp)$/i.test(n) && (all ? /\.(pdf|jpe?g|png|heic|webp)$/i.test(n) : /^receipt_.*\.pdf$/i.test(n));
  const list = files || fs.readdirSync(from).filter(pick).map((n) => path.join(from, n));
  const counts = { duplicate: 0, new: 0 };
  for (const file of list) {
    const { sha256: h } = await hashCached(file, man.hashCache);
    if (known.has(h)) { const to = await moveSafe(file, path.join(trash, path.basename(file))); counts.duplicate++; events.emitEvent("duplicate", { file: path.basename(file), to }); continue; }
    const p = parseReceipt(pdfText(file, h, path.join(root, ".cache", "text")).text);
    const nice = p.date && p.cents != null ? `${p.date}_${(p.time || "0000").replace(":", "")}_${p.kind === "ride" ? "Uber" : p.kind === "eats" ? "UberEats" : "영수증"}_${(p.cents / 100).toFixed(2)}USD${path.extname(file)}` : path.basename(file);
    const to = await moveSafe(file, path.join(waiting, nice));
    known.add(h); counts.new++; events.emitEvent("new", { file: path.basename(file), to: path.relative(root, to) });
  }
  for (const k of Object.keys(man.hashCache)) if (!fs.existsSync(k)) delete man.hashCache[k];
  await saveManifest(root, man);
  await events.flush();
  return counts;
}

const zlib = require("zlib");
const du = (p) => { if (!fs.existsSync(p)) return { files: 0, bytes: 0 }; const st = fs.statSync(p); if (!st.isDirectory()) return { files: 1, bytes: st.size };
  return fs.readdirSync(p).reduce((a, n) => { const s = du(path.join(p, n)); return { files: a.files + s.files, bytes: a.bytes + s.bytes }; }, { files: 0, bytes: 0 }); };
// Sizes of each part of the folder: receipts, waiting, set aside, text cache, event log (+ archives).
function sizes(root) {
  const receipts = listFiles(root).reduce((a, rel) => ({ files: a.files + 1, bytes: a.bytes + fs.statSync(path.join(root, rel)).size }), { files: 0, bytes: 0 });
  return { receipts, waiting: du(path.join(root, "_올릴것")), aside: du(path.join(root, "_검토")), textCache: du(path.join(root, ".cache", "text")),
    log: du(path.join(root, ".events.jsonl")), logArchives: du(path.join(root, ".events")) };
}
// Keep the folder's bookkeeping bounded: the text cache only for files still here, the event log rotated into gzip
// archives (newest `logArchives` kept), and _검토 entries older than 30 days moved to the trash. Runs after every command.
async function upkeep({ root, trash, now = Date.now(), limits = LIMITS, events = createEvents(root) }) {
  await events.flush();
  const done = { textRemoved: 0, logRotated: false, archivesRemoved: 0, asideToTrash: 0 };
  const man = loadManifest(root), keep = new Set(Object.values(man.files).map((f) => f.sha256));
  const waiting = path.join(root, "_올릴것");
  if (fs.existsSync(waiting)) for (const n of fs.readdirSync(waiting)) if (!n.startsWith(".")) keep.add((await hashCached(path.join(waiting, n), man.hashCache)).sha256);
  const textDir = path.join(root, ".cache", "text");
  if (fs.existsSync(textDir)) for (const n of fs.readdirSync(textDir)) if (!keep.has(n.replace(/\.txt$/, ""))) { fs.rmSync(path.join(textDir, n)); done.textRemoved++; }
  const log = path.join(root, ".events.jsonl");
  if (fs.existsSync(log) && fs.statSync(log).size > limits.logMaxBytes) {
    const dir = path.join(root, ".events"); fs.mkdirSync(dir, { recursive: true });
    await writeAtomic(path.join(dir, `${stamp()}.jsonl.gz`), zlib.gzipSync(fs.readFileSync(log)));
    fs.writeFileSync(log, ""); done.logRotated = true;
    const arch = fs.readdirSync(dir).filter((n) => n.endsWith(".jsonl.gz")).sort();
    for (const n of arch.slice(0, Math.max(0, arch.length - limits.logArchives))) { fs.rmSync(path.join(dir, n)); done.archivesRemoved++; }
  }
  const aside = path.join(root, "_검토");
  if (trash && fs.existsSync(aside)) for (const n of fs.readdirSync(aside)) {
    const m = /^(\d{8})T(\d{6})_/.exec(n);
    const at = m ? Date.parse(`${m[1].slice(0, 4)}-${m[1].slice(4, 6)}-${m[1].slice(6)}T${m[2].slice(0, 2)}:${m[2].slice(2, 4)}:${m[2].slice(4)}Z`) : fs.statSync(path.join(aside, n)).ctimeMs;
    if (now - at > limits.asideMaxAgeMs) { await moveSafe(path.join(aside, n), path.join(trash, "영수증-검토", n)); done.asideToTrash++; }
  }
  for (const k of Object.keys(man.hashCache)) if (!fs.existsSync(k)) delete man.hashCache[k];
  await saveManifest(root, man);
  if (done.textRemoved || done.logRotated || done.asideToTrash) events.emitEvent("upkeep", done);
  await events.flush();
  return { ...done, sizes: sizes(root) };
}

// 보관 확인 코드 for one exported period: every file the export lists must be in the folder with the ledger's
// fingerprint. Then SHA-256 over the sorted "id:지문" lines → XXXX-XXXX, the same code the app computes from the ledger.
async function archiveCode({ root, from }) {
  const { rows } = loadExport(from), man = loadManifest(root), problems = [], lines = [];
  for (const r of rows.filter((x) => x.rel && x.sha256)) {
    const abs = path.join(root, r.rel);
    if (!fs.existsSync(abs)) { problems.push({ rel: r.rel, kind: "없음" }); continue; }
    const h = (await hashCached(abs, man.hashCache)).sha256;
    if (h !== r.sha256) { problems.push({ rel: r.rel, kind: "내용 다름" }); continue; }
    if (r.id) lines.push(`${r.id}:${r.sha256}`);
  }
  await saveManifest(root, man);
  if (problems.length) return { ok: false, problems };
  const h = sha256(Buffer.from(lines.sort().join("\n"))).slice(0, 8).toUpperCase();
  return { ok: true, files: lines.length, code: h.slice(0, 4) + "-" + h.slice(4) };
}

function status({ root }) {
  const man = loadManifest(root), by = {};
  for (const f of Object.values(man.files)) { const k = `${f.date} ${f.category}${f.purpose ? "·" + f.purpose : ""}`; by[k] = by[k] || { n: 0, cents: 0 }; by[k].n++; by[k].cents += f.cents; }
  const count = (d) => (fs.existsSync(path.join(root, d)) ? fs.readdirSync(path.join(root, d)).filter((n) => !n.startsWith(".")).length : 0);
  return { files: Object.keys(man.files).length, total: Object.values(man.files).reduce((a, f) => a + f.cents, 0), by, waiting: count("_올릴것"), aside: count("_검토"), recent: createEvents(root, { log: false }).read().slice(-8), sizes: sizes(root), limits: LIMITS };
}
module.exports = { safeRel, sync, verify, inbox, upkeep, archiveCode, status, sizes, loadManifest, listFiles, LIMITS };
