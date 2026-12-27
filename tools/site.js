#!/usr/bin/env node
// The public demo: one static page anyone can open without a claude.ai account (GitHub Pages, .github/workflows/pages.yml).
// It is the published app (app/expense-app.html) on the test runtime (harness/mock.js) with demo/seed.json loaded,
// so it is the same code as the real ledger, with made-up data only.
//
// What differs from the real artifact:
// - The clock is fixed to the seed's last day (12/21 15:00) and runs on from there, so "today" always has data.
// - Data lives in the page's memory: anything typed is gone on reload, and nothing leaves the browser.
// - Claude (receipt reading, report drafts), Gmail and the live team room are off; the app shows them as unavailable.
// - Downloads (Word report, ZIP, CSV) save through the browser.
// - This device's settings (tab, 글자 크기, 결제자 …) are kept under "fieldlog:"-prefixed localStorage keys: the Pages
//   origin is shared with the owner's other Pages sites, whose plain keys ("tab", "trip") must not mix with these.
//
// Usage: node tools/site.js [outDir]   (default: site/)
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const out = path.resolve(process.argv[2] || path.join(root, "site"));
const app = fs.readFileSync(path.join(root, "app", "expense-app.html"), "utf8");
const mock = fs.readFileSync(path.join(root, "harness", "mock.js"), "utf8");
const skeleton = require(path.join(root, "harness", "skeleton.js"));
const seed = JSON.parse(fs.readFileSync(path.join(root, "demo", "seed.json"), "utf8"));

// Only what the page shows: collection/doc → data. "<" is escaped so the JSON can't end the script.
const docs = seed.filter((x) => x.op === "set").map((x) => [`${x.collection}/${x.doc_id}`, x.data]);
const json = JSON.stringify(docs).replace(/</g, "\\u003c");

const clock = `(() => {
  const Real = Date, off = new Real(2026, 11, 21, 15, 0, 0).getTime() - Real.now();
  class DemoDate extends Real {
    constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); }
    static now() { return Real.now() + off; }
  }
  window.Date = DemoDate;
  // Prefixed localStorage (see the top of tools/site.js); reads and writes go to the real storage under "fieldlog:".
  try {
    const ls = window.localStorage, P = "fieldlog:";
    const store = { getItem: (k) => ls.getItem(P + k), setItem: (k, v) => ls.setItem(P + k, v), removeItem: (k) => ls.removeItem(P + k),
      key: (i) => Object.keys(ls).filter((k) => k.startsWith(P)).map((k) => k.slice(P.length))[i] ?? null,
      clear: () => Object.keys(ls).filter((k) => k.startsWith(P)).forEach((k) => ls.removeItem(k)),
      get length() { return Object.keys(ls).filter((k) => k.startsWith(P)).length; } };
    Object.defineProperty(window, "localStorage", { configurable: true, get: () => store });
  } catch {}
})();`;

const demo = `(() => {
  for (const [p, d] of ${json}) window.__db.seed(p, d);
  const downloads = { async save({ filename, data }) {
    const blob = data instanceof Blob ? data : new Blob([data]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    return { status: "saved" };
  } };
  const base = window.claude.use;
  const off = new Set(["sample", "mcp", "dictation", "room"]);
  window.claude = { use: async (name) => (name === "downloads" ? downloads : off.has(name) ? null : base(name)) };
})();`;

const page = skeleton + `<script>${clock}</script><script>${mock}</script><script>${demo}</script>` + app + "</body></html>";
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "index.html"), page);
const thumb = path.join(root, "app", "thumb.jpg");
if (fs.existsSync(thumb)) fs.copyFileSync(thumb, path.join(out, "thumb.jpg"));
fs.writeFileSync(path.join(out, ".nojekyll"), "");
// The case study (docs/case-study) rides along at /case-study/, so the portfolio link needs no claude.ai sign-in.
fs.cpSync(path.join(root, "docs", "case-study"), path.join(out, "case-study"), { recursive: true });
console.log(`built ${path.relative(root, path.join(out, "index.html"))} · ${docs.length} demo documents · ${Math.round(page.length / 1024)} KB`);
