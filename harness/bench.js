// Numbers for the case study, measured the same way every time:
// 1) taps and typed fields per everyday task on the mock runtime (iPhone 15 size, clock fixed 12/19 09:00),
//    each task checked against what was stored, and 2) file size and time to first screen (median of 5 loads).
// Usage: node bench.js   (starts the mock server itself)
const { chromium } = require("playwright-core");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const zlib = require("zlib");
const { EXE, BASE } = require("./env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const APP = path.join(__dirname, "..", "app", "expense-app.html");

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, "server.js"), APP, "8765"], { stdio: "ignore" });
  await sleep(1200);
  const b = await chromium.launch({ executablePath: EXE });
  const out = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    await p.clock.install({ time: new Date(2026, 11, 19, 9, 0, 0) });
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(BASE); await p.waitForSelector("#tabs");
    await p.evaluate(() => window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60 }));
    await sleep(500);
    const doc = (k) => p.evaluate((k) => window.__store.get(k) || null, k);
    let taps = 0, typed = 0;
    const tap = async (sel) => { taps++; await p.click(sel); await sleep(250); };
    const type = async (sel, v) => { typed++; await p.fill(sel, v); await p.locator(sel).blur(); };
    const task = async (name, fn, ok) => {
      taps = 0; typed = 0;
      await fn();
      const pass = await ok();
      out.push({ name, taps, typed, pass });
      console.log(`${pass ? "ok  " : "FAIL"} ${name}: 탭 ${taps}${typed ? ` + 입력 ${typed}칸` : ""}`);
    };
    const D = "days/2026-12-19";
    await task("출근", () => tap("#startNow"), async () => (await doc(D))?.start === "09:00");
    await p.clock.fastForward("03:00:00");
    await task("휴게 시작", () => tap("#breakNow"), async () => (await doc(D))?.breaks?.length === 1);
    await p.clock.fastForward("01:00:00");
    await task("휴게 끝", () => tap("#breakEndNow"), async () => !!(await doc(D))?.breaks?.[0]?.e);
    await task("수집 확인", async () => { await tap("#addBtn"); await tap("#collectQuick"); await type("#cHour", "02"); await type("#cMin", "30"); await tap("#cOk"); },
      async () => (await doc(D))?.collectLog?.some((c) => c.m === 150));
    await task("이슈 기록 (지금 시작)", async () => { await tap("#addBtn"); await tap("#issueBtn"); await type("#isText", "장비 점검"); await tap("#isSave"); },
      async () => p.evaluate(() => [...window.__store.entries()].some(([k, v]) => k.startsWith("issues/") && v.text === "장비 점검")));
    await task("중간 보고 복사", async () => { await ctx.grantPermissions(["clipboard-read", "clipboard-write"]); await tap("#addBtn"); await tap("#interimQuick"); await tap("#imCopy"); },
      async () => /\[중간 보고\]/.test(await p.evaluate(() => navigator.clipboard.readText())));
    await p.keyboard.press("Escape"); await sleep(250);
    await p.clock.fastForward("05:00:00");
    await task("퇴근 (근무 확정)", async () => { await tap("#endNow"); await tap("#endConfirm"); }, async () => !!(await doc(D))?.end);
    await task("일일 보고 복사", async () => { await tap('[data-tab="report"]'); await tap('#rMode button[data-v="일일 보고"]'); await tap("#dailyCopy"); },
      async () => /\[일일 보고\]/.test(await p.evaluate(() => navigator.clipboard.readText())));
    await task("기간 보고 복사 (최근 3일)", async () => { await tap('#rMode button[data-v="기간 보고"]'); await tap('#rPreset button[data-v="최근 3일"]'); await tap('#rSec button[data-v="보고서"]'); await tap("#copyBtn"); },
      async () => /\[기간 보고\]/.test(await p.evaluate(() => navigator.clipboard.readText())));
    console.log("errors:", errs.length ? errs : "none");

    // load time: navigation start → first screen (#tabs) and → numbers drawn (#kEff), median of 5 fresh loads
    const html = fs.readFileSync(APP);
    const loads = [];
    for (let i = 0; i < 5; i++) {
      const c2 = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
      const q = await c2.newPage();
      const t0 = Date.now(); await q.goto(BASE); await q.waitForSelector("#tabs"); const t1 = Date.now() - t0;
      const nav = await q.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; return Math.round(n.domContentLoadedEventEnd); });
      loads.push([t1, nav]); await c2.close();
    }
    const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
    console.log(`\n파일 ${Math.round(html.length / 1024)}KB (gzip ${Math.round(zlib.gzipSync(html).length / 1024)}KB), ${html.toString().split("\n").length}줄`);
    console.log(`첫 화면까지 중앙값 ${med(loads.map((x) => x[0]))}ms (DOMContentLoaded ${med(loads.map((x) => x[1]))}ms) · 5회: ${loads.map((x) => x[0]).join(", ")}ms · CDN 라이브러리 내려받기 포함, 로컬 mock 서버`);
  } finally { await b.close(); server.kill(); }
  process.exit(out.every((x) => x.pass) ? 0 : 1);
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
