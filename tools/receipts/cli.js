#!/usr/bin/env node
// 영수증 폴더 관리 (내 Mac). 장부는 claude.ai에 있고, 이 도구는 앱이 내보낸 ZIP(영수증 원본 + 경비내역.csv)을 기준으로
// 폴더를 맞춥니다. 실제 영수증은 저장소 밖(기본 ~/Downloads/uber/영수증)에만 둡니다.
//
//   node tools/receipts/cli.js sync --from <내보낸.zip | 폴더>   장부와 폴더 맞추기 (추가·이름 바꿈·바뀐 파일 교체·장부에 없는 파일은 _검토로)
//   node tools/receipts/cli.js inbox [--watch] [--all]          Downloads의 영수증 정리 (이미 있음 → 휴지통, 새것 → _올릴것)
//   node tools/receipts/cli.js verify [--deep]                  파일 ↔ 기록 ↔ 영수증 내용 대조
//   node tools/receipts/cli.js status                           요약과 최근 기록
// 공통: --root <폴더> (기본 ~/Downloads/uber/영수증), --from (inbox 기본 ~/Downloads), --trash (기본 ~/.Trash/영수증-inbox)
const os = require("os");
const fs = require("fs");
const path = require("path");
const { sync, verify, inbox, status } = require("./lib/folder");
const { createEvents } = require("./lib/events");

const argv = process.argv.slice(2), cmd = argv[0];
const opt = (k, d) => { const i = argv.indexOf("--" + k); return i < 0 ? d : argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true; };
const home = os.homedir();
const root = path.resolve(opt("root", path.join(home, "Downloads", "uber", "영수증")));
const SAY = {
  added: (e) => `+ 추가   ${e.rel}`, renamed: (e) => `→ 이름   ${e.from}\n         → ${e.rel}`, replaced: (e) => `↻ 교체   ${e.rel} (예전 것은 _검토)`,
  aside: (e) => `⇢ _검토  ${e.rel} · ${e.why}`, missing: (e) => `! 없음   내보낸 파일에 ${e.rel}이 없습니다`, "fingerprint-mismatch": (e) => `! 지문   ${e.rel} 장부 ${e.ledger}… ≠ 파일 ${e.file}…`,
  duplicate: (e) => `= 이미 있음  ${e.file} → 휴지통`, new: (e) => `+ 새 영수증  ${e.file} → ${e.to}`,
  problem: (e) => `✗ ${e.kind}  ${e.rel}${e.detail ? " · " + e.detail : ""}`,
};
const live = (events) => { events.on("*", (e) => { if (SAY[e.type]) console.log(SAY[e.type](e)); }); return events; };
const money = (c) => "$" + (c / 100).toFixed(2);

(async () => {
  if (cmd === "sync") {
    const from = opt("from"); if (!from || from === true) throw new Error("--from <앱에서 내보낸 영수증 묶음 .zip 또는 폴더>가 필요합니다.");
    const c = await sync({ root, from: path.resolve(from), events: live(createEvents(root)) });
    console.log(`\n정리 끝 · 추가 ${c.added} · 이름 바꿈 ${c.renamed} · 교체 ${c.replaced} · 그대로 ${c.unchanged} · _검토 ${c.aside}${c.missing ? ` · 없음 ${c.missing}` : ""}`);
  } else if (cmd === "inbox") {
    const from = path.resolve(opt("from", path.join(home, "Downloads"))), trash = path.resolve(opt("trash", path.join(home, ".Trash", "영수증-inbox")));
    const all = opt("all", false) === true;
    const once = async (files) => { const c = await inbox({ root, from, trash, all, files, events: live(createEvents(root)) }); if (c.duplicate + c.new) console.log(`이미 있음 ${c.duplicate} · 새 영수증 ${c.new}${c.new ? ` → ${path.join(root, "_올릴것")} (앱에 끌어 놓으세요)` : ""}`); };
    await once();
    if (opt("watch", false) === true) {
      // Watch Downloads: a file is taken once its size stops changing (downloads arrive in pieces); one batch at a time.
      console.log(`지켜보는 중: ${from} (그만하려면 Ctrl+C)`);
      const seen = new Map(); let busy = Promise.resolve();
      fs.watch(from, (ev, name) => {
        if (!name || name.startsWith(".")) return;
        clearTimeout(seen.get(name));
        seen.set(name, setTimeout(async () => {
          const p = path.join(from, name);
          try { const a = fs.statSync(p).size; await new Promise((r) => setTimeout(r, 400)); if (fs.statSync(p).size !== a) return; } catch { return; }
          busy = busy.then(() => once([p].filter((x) => all ? /\.(pdf|jpe?g|png|heic|webp)$/i.test(x) : /receipt_.*\.pdf$/i.test(path.basename(x))))).catch((e) => console.error(e.message));
        }, 500));
      });
      await new Promise(() => {});
    }
  } else if (cmd === "verify") {
    const problems = await verify({ root, deep: opt("deep", false) === true, events: live(createEvents(root)) });
    console.log(problems.length ? `\n문제 ${problems.length}건` : "모든 파일이 기록·영수증 내용과 맞습니다");
    process.exitCode = problems.length ? 1 : 0;
  } else if (cmd === "status") {
    const s = status({ root });
    console.log(`${root}\n영수증 ${s.files}건 · ${money(s.total)} · 올릴 것 ${s.waiting} · 검토 ${s.aside}`);
    for (const [k, v] of Object.entries(s.by).sort()) console.log(`  ${k.padEnd(22)} ${String(v.n).padStart(2)}건 ${money(v.cents).padStart(9)}`);
    if (s.recent.length) { console.log("최근:"); for (const e of s.recent) console.log(`  ${e.at.slice(0, 16)} ${e.type} ${e.rel || e.file || ""}`); }
  } else {
    console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 9).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
    process.exitCode = cmd ? 1 : 0;
  }
})().catch((e) => { console.error(e.code === "LOCKED" ? e.message : e.stack || e.message); process.exitCode = 1; });
