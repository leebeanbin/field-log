// Cross-check: the same records at the same clock time, read back from every place that can compute or show them.
//   1. oracle.js — an independent minute-by-minute implementation (Node)
//   2. Chrome (Playwright)          3. iPhone Safari (Xcode simulator, if one is booted)
//   4. Mac Safari, plus the macOS accessibility tree VoiceOver reads (if the terminal has Accessibility permission)
// Each engine opens the app, records layout numbers on the 오늘 screen, opens 수집 목표 and reads the
// "지금까지 날짜별" table. Every engine must match the oracle cell for cell, and pass the layout and screen-reader checks.
// Usage: node crosscheck/run.js                      demo data, clock 2026-12-19 14:00
//        REAL_DATA=/dir NOW=now node crosscheck/run.js   a local copy of real data (one folder per collection), real clock
// Writes crosscheck/out/report.md (gitignored) and exits 1 if anything disagrees.
const http = require("http"), fs = require("fs"), path = require("path");
const { spawnSync, spawn } = require("child_process");
const { oracleTable } = require("./oracle");
const H = path.join(__dirname, "..", "..");
const PORT = 8767, BASE = `http://localhost:${PORT}/`;
const OUT = process.env.OUT || path.join(__dirname, "out");
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- data and clock ----
const seed = process.env.REAL_DATA
  ? fs.readdirSync(process.env.REAL_DATA).filter((c) => fs.statSync(path.join(process.env.REAL_DATA, c)).isDirectory()).flatMap((c) =>
      fs.readdirSync(path.join(process.env.REAL_DATA, c)).filter((f) => f.endsWith(".json")).map((f) => ({ collection: c, doc_id: f.slice(0, -5), data: JSON.parse(fs.readFileSync(path.join(process.env.REAL_DATA, c, f), "utf8")) })))
  : require(path.join(H, "demo", "seed.json"));
const p2 = (n) => String(n).padStart(2, "0");
const local = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const NOW = !process.env.NOW ? (process.env.REAL_DATA ? local(new Date()) : "2026-12-19T14:00") : process.env.NOW === "now" ? local(new Date()) : process.env.NOW;
const [nd, nt] = NOW.split("T");
const nowMin = Date.UTC(...nd.split("-").map((x, i) => +x - (i === 1 ? 1 : 0))) / 60000 + +nt.slice(0, 2) * 60 + +nt.slice(3, 5);
const docs = {}, issues = [], receipts = []; let trip = {};
for (const w of seed) {
  if (w.collection === "days") docs[w.doc_id] = w.data;
  else if (w.collection === "issues") issues.push(w.data);
  else if (w.collection === "receipts") receipts.push(w.data);
  else if (w.collection === "config" && w.doc_id === "trip") trip = w.data;
}
const oracle = oracleTable({ docs, trip, issues, receipts, now: nowMin, today: nd });

// ---- the page every engine opens ----
const SKELETON = `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>`;
const [Y, M, D] = nd.split("-").map(Number);
const CLOCK = `<script>(()=>{const R=Date,off=new R(${Y},${M - 1},${D},${+nt.slice(0, 2)},${+nt.slice(3, 5)},0)-R.now();class X extends R{constructor(...a){super(...(a.length?a:[R.now()+off]))}static now(){return R.now()+off}}window.Date=X;})();</script>`;
const DRIVER = `<script>(async()=>{
const e=new URLSearchParams(location.search).get("e")||"?",sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
try{localStorage.clear();localStorage.setItem("anOpen",JSON.stringify({anGoalT:true,anDaysT:true,anScopeT:true,anIssueT:true}))}catch{} // 분석 구역을 펼친 기기로 (휴대폰은 접혀 시작)
while(!document.querySelector("#tabs")||!window.__db) await sleep(50);
for(const w of ${JSON.stringify(seed).replace(/</g, "\\u003c")}) window.__db.seed(w.collection+"/"+w.doc_id,w.data);
await sleep(1200);
const vis=(el)=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(el).visibility!=="hidden"&&getComputedStyle(el).opacity!=="0";};
const layout=()=>({viewport:[innerWidth,innerHeight],overflowX:document.documentElement.scrollWidth>innerWidth,
  small:[...document.querySelectorAll("button,a[href],input:not([type=file]),select,textarea")].filter(vis).filter(el=>!el.closest(".sr-only")&&!el.classList.contains("skip")&&!(el.type==="checkbox"&&el.closest("label"))).filter(el=>{const r=el.getBoundingClientRect(),h=el.classList.contains("hit")?44:0;return Math.max(r.height,h)<43.5||Math.max(r.width,h)<43.5;}).map(el=>(el.id||el.textContent.trim().slice(0,12))+" "+Math.round(el.getBoundingClientRect().width)+"x"+Math.round(el.getBoundingClientRect().height)),
  clipped:[...(document.querySelector("[role=dialog]")||document).querySelectorAll("input:not([type=file]):not([type=checkbox]),select,textarea")].filter(vis).filter(el=>{const p=el.parentElement.closest("section,[role=dialog]");if(!p)return false;const a=el.getBoundingClientRect(),b=p.getBoundingClientRect();return a.right>b.right+1||a.left<b.left-1;}).map(el=>el.id||el.type)});
const esc=async()=>{document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));await sleep(700);};
const click=async(sel)=>{document.querySelector(sel)?.click();await sleep(700);};
const home=layout();
await click("#issueTab");const issue=layout();await esc();
await click('[data-tab="report"]');await click('#rMode button[data-v="기간 보고"]');await click('#rPreset button[data-v="최근 3일"]');const period=layout();
await click('[data-tab="day"]');window.scrollTo(0,0);await sleep(300);
document.querySelector("#goalCard button")?.click();
for(let i=0;i<40&&!document.querySelector("#gsPast");i++) await sleep(100);
// The daily table is folded (details) by default; open it so the screen reader can reach its caption.
document.querySelector("#gsPastT")?.setAttribute("open","");
await sleep(400);
const cell=(td)=>(td.querySelector("b")||td).textContent.trim();
const rows=[...document.querySelectorAll("#gsPast tr")].map(tr=>{const c=[...tr.children];return {label:c[0].querySelector("button")?.textContent.trim()||c[0].firstChild?.textContent?.trim()||c[0].textContent.trim(),collect:cell(c[1]),rate:cell(c[2]),eff:cell(c[3])};});
const sheet=layout();
await fetch("/report?e="+e,{method:"POST",body:JSON.stringify({engine:e,ua:navigator.userAgent,home,issue,period,sheet,rows})});
document.title="crosscheck done "+e;
// Safari: after the first accessibility dump (analysis tab), open a dialog for the second one.
if(e==="safari"){for(let i=0;i<300;i++){const g=await fetch("/go").then(r=>r.text()).catch(()=>"");if(g==="1")break;await sleep(200);}
await click("#addBtn");await fetch("/report2?e="+e,{method:"POST",body:"{}"});}
})();</script>`;
const MOCK = fs.readFileSync(path.join(H, "harness", "mock.js"), "utf8");
const reports = {};
let go = false, opened = false;
const server = http.createServer((req, res) => {
  if (req.url.startsWith("/go")) { res.end(go ? "1" : "0"); return; }
  if (req.url.startsWith("/report2")) { req.resume(); req.on("end", () => { opened = true; res.end("ok"); }); return; }
  if (req.url.startsWith("/report")) { let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => { const r = JSON.parse(b); reports[r.engine] = r; res.end("ok"); }); return; }
  if (req.url.startsWith("/_blob/")) { res.writeHead(200, { "content-type": "image/png" }); res.end(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64")); return; }
  const app = fs.readFileSync(process.env.APP || path.join(H, "app", "expense-app.html"), "utf8");
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  res.end(SKELETON + CLOCK + `<script>${MOCK}</script>` + app + DRIVER + "</body></html>");
}).listen(PORT);
const waitFor = async (e, s) => { for (let i = 0; i < s * 10 && !reports[e]; i++) await sleep(100); return reports[e]; };
const have = (cmd, args) => { try { return spawnSync(cmd, args, { encoding: "utf8" }); } catch { return null; } };

(async () => {
  const engines = [];
  // Chrome
  try {
    const { chromium } = require("playwright-core");
    const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
    const p = await (await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
    await p.goto(BASE + "?e=chrome"); await waitFor("chrome", 30); await b.close();
    engines.push("chrome");
  } catch (e) { console.log("chrome: " + e.message.slice(0, 120)); }
  // iPhone simulator Safari
  const booted = have("xcrun", ["simctl", "list", "devices", "booted"]);
  if (booted && /iPhone/.test(booted.stdout || "")) {
    have("xcrun", ["simctl", "openurl", "booted", BASE + "?e=ios&t=" + Date.now()]);
    if (await waitFor("ios", 40)) engines.push("ios"); else console.log("ios: no report within 40 s");
  } else console.log("ios: no booted iPhone simulator (xcrun simctl boot \"iPhone 17\"; open -a Simulator) — skipped");
  // Mac Safari + accessibility tree
  let ax = null, axDialog = null;
  if (process.platform === "darwin" && !process.env.SKIP_SAFARI) {
    have("open", ["-a", "Safari", BASE + "?e=safari&t=" + Date.now()]);
    if (await waitFor("safari", 40)) {
      engines.push("safari");
      const bin = path.join(OUT, "axdump");
      if (!fs.existsSync(bin)) have("swiftc", ["-O", path.join(H, "harness", "ios", "axdump.swift"), "-o", bin]);
      const r = fs.existsSync(bin) ? have(bin, []) : null;
      ax = r && r.status === 0 ? r.stdout : null;
      go = true;
      for (let i = 0; i < 100 && !opened; i++) await sleep(100);
      await sleep(800);
      const r2 = opened && fs.existsSync(bin) ? have(bin, []) : null;
      axDialog = r2 && r2.status === 0 ? r2.stdout : null;
      if (!ax) console.log("voiceover tree: unavailable (give the terminal Accessibility permission) — skipped");
    } else console.log("safari: no report within 40 s");
    // Close the test tab(s) it opened so they don't pile up in the user's Safari.
    have("osascript", ["-e", `tell application "Safari" to repeat with w in (every window)
      repeat with i from (count of tabs of w) to 1 by -1
        if URL of tab i of w starts with "${BASE}" then close tab i of w
      end repeat
    end repeat`]);
  }
  server.close();

  // ---- compare ----
  const checks = [];
  const add = (area, what, ok, detail = "") => checks.push({ area, what, ok, detail });
  const want = [...(oracle.prior ? [{ label: "이전", collect: oracle.prior, rate: "—", eff: "—" }] : []),
    ...oracle.rows.map((r) => ({ label: r.d === nd ? "오늘" : `${+r.d.slice(5, 7)}/${+r.d.slice(8)}`, ...r })), { label: "합계", ...oracle.total }];
  for (const e of engines) {
    const got = reports[e].rows;
    const diffs = [];
    if (got.length !== want.length) diffs.push(`행 수 ${got.length} ≠ 기대 ${want.length}`);
    want.forEach((w, i) => { const g = got[i] || {}; for (const k of ["collect", "rate", "eff"]) if (g[k] !== w[k]) diffs.push(`${w.label} ${k}: 화면 ${g[k] ?? "없음"} / 독립 계산 ${w[k]}`); if (g.label && !g.label.startsWith(w.label)) diffs.push(`${i + 1}행 날짜: 화면 ${g.label} / 기대 ${w.label}`); });
    add(e, "날짜별 수집·시간당·효율과 합계가 독립 계산과 같음", !diffs.length, diffs.join("; "));
    for (const [where, L] of [["오늘", reports[e].home], ["이슈 창", reports[e].issue], ["기간 보고", reports[e].period], ["분석 탭", reports[e].sheet]]) {
      add(e, `${where}: 가로 넘침 없음`, !L.overflowX);
      add(e, `${where}: 입력 칸이 구역 밖으로 안 나감`, !L.clipped.length, L.clipped.join(", "));
      add(e, `${where}: 44pt보다 작은 터치 영역 없음`, !L.small.length, L.small.join(", "));
    }
  }
  if (engines.length > 1) {
    const base = JSON.stringify(reports[engines[0]].rows);
    for (const e of engines.slice(1)) add(e, `${engines[0]}과 표가 글자 하나까지 같음`, JSON.stringify(reports[e].rows) === base);
  }
  if (ax) {
    const lines = ax.split("\n").filter(Boolean);
    const dl = (axDialog || "").split("\n").filter(Boolean);
    const dlg = dl.findIndex((l) => /web dialog/.test(l));
    const outside = dl.filter((l, i) => i > 0 && (dlg < 0 || i < dlg) && !/^\S/.test(l) && /, (button|link|pop up button|text field)/.test(l));
    add("voiceover", "기록하기 창이 대화상자로 읽힘", dlg >= 0);
    add("voiceover", "창이 열려 있을 때 창 밖 컨트롤이 읽히지 않음", dlg >= 0 && !outside.length, outside.map((l) => l.trim()).join(" | "));
    const unnamed = lines.filter((l) => /^\s*(button|link|pop up button|toggle button|checkbox|text field)(,|$)/.test(l));
    add("voiceover", "이름 없는 컨트롤 없음", !unnamed.length, unnamed.map((l) => l.trim()).join(" | "));
    const dup = lines.filter((l, i) => i && l.trim() && l.trim() === lines[i - 1].trim() && /, (button|link)/.test(l));
    add("voiceover", "같은 컨트롤을 연달아 두 번 읽지 않음", !dup.length, dup.map((l) => l.trim()).join(" | "));
    add("voiceover", "표 제목(caption)이 읽힘", /날짜별로 모은 수집 시간/.test(ax));
    fs.writeFileSync(path.join(OUT, "voiceover-tree.txt"), ax);
  }

  // ---- report ----
  const pass = checks.every((c) => c.ok);
  const md = [`# 교차검증 ${pass ? "통과" : "불일치 있음"}`, "", `- 데이터: ${process.env.REAL_DATA ? "실제 장부 사본" : "데모"} · 시각 ${NOW} · 엔진 ${engines.join(", ") || "없음"}`,
    `- 독립 계산: ${want.map((w) => `${w.label} ${w.collect}/${w.rate}/${w.eff}`).join(" · ")}`, "", "| 어디서 | 확인 | 결과 |", "|---|---|---|",
    ...checks.map((c) => `| ${c.area} | ${c.what} | ${c.ok ? "통과" : "**불일치** " + c.detail} |`)].join("\n");
  fs.writeFileSync(path.join(OUT, "report.md"), md + "\n");
  console.log(md);
  process.exit(pass && engines.length ? 0 : 1);
})();
