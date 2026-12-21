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

const SPECIAL = new Set([".lock", ".cache", "_검토", "_올릴것"]);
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
    const counts = { added: 0, renamed: 0, replaced: 0, unchanged: 0, missing: 0, aside: 0 };
    const items = rows.filter((r) => r.rel).map((r) => {
      let rel = r.rel;
      for (let k = 2; taken.has(rel); k++) { const e = path.extname(r.rel); rel = r.rel.slice(0, r.rel.length - e.length) + ` (${k})` + e; }
      taken.add(rel); return { r, rel };
    });
    const res = await pool(items, concurrency, async ({ r, rel }) => {
      const data = files.get(r.file);
      if (!data) { counts.missing++; events.emitEvent("missing", { rel, id: r.id }); return; }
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

function status({ root }) {
  const man = loadManifest(root), by = {};
  for (const f of Object.values(man.files)) { const k = `${f.date} ${f.category}${f.purpose ? "·" + f.purpose : ""}`; by[k] = by[k] || { n: 0, cents: 0 }; by[k].n++; by[k].cents += f.cents; }
  const count = (d) => (fs.existsSync(path.join(root, d)) ? fs.readdirSync(path.join(root, d)).filter((n) => !n.startsWith(".")).length : 0);
  return { files: Object.keys(man.files).length, total: Object.values(man.files).reduce((a, f) => a + f.cents, 0), by, waiting: count("_올릴것"), aside: count("_검토"), recent: createEvents(root, { log: false }).read().slice(-8) };
}
module.exports = { sync, verify, inbox, status, loadManifest, listFiles };
