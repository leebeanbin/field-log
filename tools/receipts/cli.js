#!/usr/bin/env node
// 영수증 폴더 관리 (내 Mac). 장부는 claude.ai에 있고, 이 도구는 앱이 내보낸 ZIP(영수증 원본 + 경비내역.csv)을 기준으로
// 폴더를 맞춥니다. 실제 영수증은 저장소 밖(기본 ~/Downloads/uber/영수증)에만 둡니다.
//
//   node tools/receipts/cli.js sync --from <내보낸.zip | 폴더>   장부와 폴더 맞추기 (추가·이름 바꿈·바뀐 파일 교체·장부에 없는 파일은 _검토로)
//   node tools/receipts/cli.js inbox [--watch] [--all]          Downloads의 영수증 정리 (이미 있음 → 휴지통, 새것 → _올릴것)
//   node tools/receipts/cli.js verify [--deep]                  파일 ↔ 기록 ↔ 영수증 내용 대조
//   node tools/receipts/cli.js status                           요약, 크기, 최근 기록
//   node tools/receipts/cli.js archive-code --from <묶음.zip>   원본 보관 확인 코드 (앱 › 보고 › 내보내기 › 원본 보관에 입력)
//   node tools/receipts/cli.js schedule install|uninstall|status  스케줄러(launchd): inbox --watch 상시 + 매일 07:00 daily
//   node tools/receipts/cli.js daily                            upkeep + verify, 문제가 있을 때만 macOS 알림 (스케줄러가 부름)
//   node tools/receipts/cli.js upkeep                           정리만 (다른 명령 끝에도 저절로): 글자 캐시·기록 압축 보관·_검토 30일 → 휴지통
// 공통: --root <폴더> (기본 ~/Downloads/uber/영수증), --from (inbox 기본 ~/Downloads), --trash (기본 ~/.Trash/영수증-inbox)
const os = require("os");
const fs = require("fs");
const path = require("path");
const { sync, verify, inbox, upkeep, archiveCode, status } = require("./lib/folder");
const { createEvents } = require("./lib/events");
const schedule = require("./lib/schedule");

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
const kb = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + "MB" : Math.round(b / 1024) + "KB");
const trashDir = path.resolve(opt("trash", path.join(home, ".Trash", "영수증-inbox")));
const tidy = async () => { const u = await upkeep({ root, trash: path.join(home, ".Trash") }); if (u.textRemoved || u.logRotated || u.asideToTrash) console.log(`정리: 글자 캐시 ${u.textRemoved}개 지움${u.logRotated ? " · 기록 압축 보관" : ""}${u.asideToTrash ? ` · _검토 ${u.asideToTrash}개 휴지통으로` : ""}`); };

(async () => {
  if (cmd === "sync") {
    const from = opt("from"); if (!from || from === true) throw new Error("--from <앱에서 내보낸 영수증 묶음 .zip 또는 폴더>가 필요합니다.");
    const c = await sync({ root, from: path.resolve(from), events: live(createEvents(root)) });
    await tidy();
    console.log(`\n정리 끝 · 추가 ${c.added} · 이름 바꿈 ${c.renamed} · 교체 ${c.replaced} · 그대로 ${c.unchanged}${c.kept ? ` · Mac 보관 ${c.kept}` : ""} · _검토 ${c.aside}${c.missing ? ` · 없음 ${c.missing}` : ""}`);
  } else if (cmd === "inbox") {
    const from = path.resolve(opt("from", path.join(home, "Downloads"))), trash = trashDir;
    const all = opt("all", false) === true;
    const once = async (files) => { const c = await inbox({ root, from, trash, all, files, events: live(createEvents(root)) }); if (c.duplicate + c.new) console.log(`이미 있음 ${c.duplicate} · 새 영수증 ${c.new}${c.new ? ` → ${path.join(root, "_올릴것")} (앱에 끌어 놓으세요)` : ""}`); };
    await once(); await tidy();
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
    await tidy();
    console.log(problems.length ? `\n문제 ${problems.length}건` : "모든 파일이 기록·영수증 내용과 맞습니다");
    process.exitCode = problems.length ? 1 : 0;
  } else if (cmd === "status") {
    const s = status({ root });
    console.log(`${root}\n영수증 ${s.files}건 · ${money(s.total)} · 올릴 것 ${s.waiting} · 검토 ${s.aside}`);
    for (const [k, v] of Object.entries(s.by).sort()) console.log(`  ${k.padEnd(22)} ${String(v.n).padStart(2)}건 ${money(v.cents).padStart(9)}`);
    const z = s.sizes;
    console.log(`크기: 영수증 ${z.receipts.files}개 ${kb(z.receipts.bytes)} · 올릴 것 ${kb(z.waiting.bytes)} · 검토 ${z.aside.files}개 ${kb(z.aside.bytes)} · 글자 캐시 ${z.textCache.files}개 ${kb(z.textCache.bytes)} · 기록 ${kb(z.log.bytes)} (+보관 ${z.logArchives.files}개 ${kb(z.logArchives.bytes)}, 최대 ${s.limits.logArchives}개)`);
    if (s.recent.length) { console.log("최근:"); for (const e of s.recent) console.log(`  ${e.at.slice(0, 16)} ${e.type} ${e.rel || e.file || ""}`); }
  } else if (cmd === "archive-code") {
    const from = opt("from"); if (!from || from === true) throw new Error("--from <앱에서 내보낸 영수증 묶음 .zip>이 필요합니다.");
    const a = await archiveCode({ root, from: path.resolve(from) });
    if (!a.ok) { for (const p of a.problems) console.log(`✗ ${p.kind}  ${p.rel}`); console.log(`\n원본 ${a.problems.length}개가 폴더에 없거나 다릅니다. 먼저 sync하세요. 코드는 만들지 않았습니다.`); process.exitCode = 1; }
    else console.log(`원본 ${a.files}개가 모두 폴더에 같은 내용으로 있습니다.\n보관 확인 코드:  ${a.code}`);
  } else if (cmd === "schedule") {
    const sub = argv[1];
    const st = sub === "install" ? schedule.install(root) : sub === "uninstall" ? schedule.uninstall() : schedule.status();
    for (const j of st) console.log(`${j.installed ? "●" : "○"} ${j.label}  ${j.state}${j.installed ? `  · 기록 ${j.log}` : ""}`);
    if (sub === "install") console.log("\n설치했습니다. 지우려면: npm run receipts -- schedule uninstall");
  } else if (cmd === "daily") {
    const u = await upkeep({ root, trash: path.join(home, ".Trash") });
    const problems = await verify({ root, events: createEvents(root) });
    const s = status({ root }), trimmed = schedule.trimLogs();
    console.log(`${new Date().toISOString()} daily · 영수증 ${s.files} · 문제 ${problems.length} · 올릴 것 ${s.waiting} · 검토 ${s.aside} · 글자 캐시 ${u.textRemoved}개 정리${u.logRotated ? " · 기록 보관" : ""}${trimmed ? ` · 로그 ${trimmed}개 줄임` : ""}`);
    if (problems.length) schedule.notify("영수증 폴더", `확인할 것 ${problems.length}건 — npm run receipts -- verify`);
    else if (s.waiting) schedule.notify("영수증 폴더", `앱에 올릴 영수증 ${s.waiting}개가 _올릴것에 있습니다`);
  } else if (cmd === "upkeep") {
    const u = await upkeep({ root, trash: path.join(home, ".Trash") });
    console.log(`글자 캐시 ${u.textRemoved}개 지움 · 기록 ${u.logRotated ? "압축 보관함" : "그대로"}${u.archivesRemoved ? ` (오래된 보관 ${u.archivesRemoved}개 지움)` : ""} · _검토 ${u.asideToTrash}개 휴지통으로`);
  } else {
    console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 13).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
    process.exitCode = cmd ? 1 : 0;
  }
})().catch((e) => { console.error(e.code === "LOCKED" ? e.message : e.stack || e.message); process.exitCode = 1; });
