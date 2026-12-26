const { chromium } = require("playwright-core");
const fs = require("fs");
const { EXE, BASE, ORIGIN } = require("../env");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const results = {};
  for (const scheme of ["light", "dark"]) {
    const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: scheme });
    const p = await ctx.newPage();
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(BASE); await p.waitForSelector("#tabs", { timeout: 20000 });
    await p.evaluate(() => {
      const t = new Date(); const d = (o) => { const x = new Date(t); x.setDate(x.getDate() + o); return x.toISOString().slice(0, 10); };
      const R = [[d(-2),"08:35","교통","Uber",1475,""],[d(-2),"18:33","교통","Uber",1288,""],[d(-2),"19:37","식비","Chili's",28460,"3명 저녁"],[d(-1),"08:40","교통","Uber",1460,""],[d(-1),"09:16","식비","Starbucks",515,""],[d(0),"08:20","교통","Uber",1490,""],[d(0),"12:30","식비","Panera",4120,"팀 점심"]];
      window.__db.seed("config/trip", { name: "텍사스 공장 설치", people: 3, perPerson: 80, members: ["홍길동", "김철수", "이영희"] });
      window.__db.seed("days/" + d(-2), { log: "A동 배관 점검 완료\nB동 자재 확인", plan: "B동 배관 연결" });
      window.__db.seed("days/" + d(0), { log: "B동 배관 연결 70%" });
      window.__db.seed("issues/a", { date: d(0), time: "10:10", kind: "자재·장비", text: "밸브 2개 누락, 내일 수령", updates: [{ date: d(0), time: "15:00", text: "공급사 확인 완료" }] });
      R.forEach((r, i) => window.__db.seed("receipts/x" + i, { date: r[0], time: r[1], category: r[2], vendor: r[3], cents: r[4], note: r[5], payer: "홍길동", source: "auto" }));
    });
    await sleep(800);
    await p.addScriptTag({ content: AXE });
    const run = async (name) => {
      const r = await p.evaluate(async () => {
        const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
        return res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, t: v.nodes.slice(0, 3).map((x) => x.target.join(" ") + " :: " + (x.failureSummary || "").split("\n").slice(1, 2).join("")) }));
      });
      results[scheme + ":" + name] = r;
    };
    const shot = (n) => p.screenshot({ path: `shots/A-${scheme}-${n}.png`, fullPage: true });
    await run("day"); await shot("day");
    for (const [sel, name] of [["#heroMore", "work-sheet"], ["#addBtn #collectQuick", "collect-sheet"]]) { for (const s of sel.split(" ")) { await p.click(s); await sleep(300); } await run(name); await p.screenshot({ path: `shots/A-${scheme}-${name}.png` }); await p.keyboard.press("Escape"); await sleep(200); }
    await p.evaluate(() => document.querySelector('[data-tab=\"act\"]').click()).then(() => p.evaluate(() => document.querySelector('#viewTimeline').click())); await sleep(200); await run("act"); await shot("act");
    await p.evaluate(() => document.querySelector('[data-tab=\"analysis\"]').click()); await sleep(300); await run("analysis"); await shot("analysis");
    await p.evaluate(() => document.querySelector('[data-tab=\"day\"]').click()); await sleep(200);
    await p.evaluate(() => document.querySelector('[data-tab=\"day\"]').click()); await sleep(200);
    // open every fold on the day tab
    for (let k = 0; k < 8 && await p.locator("h2 > button[aria-expanded='false']").count(); k++) { await p.locator("h2 > button[aria-expanded='false']").first().click(); await sleep(80); }
    await sleep(200); await run("day-open"); if (scheme === "light") await shot("day-open");
    await p.evaluate(() => document.querySelector('[data-tab=\"act\"]').click()).then(() => p.evaluate(() => document.querySelector('#viewMoney').click())); await sleep(200); await run("money"); await shot("money");
    await p.evaluate(() => document.querySelector('[data-tab=\"report\"]').click()); await sleep(200); await run("report-daily");
    await p.locator('#rMode button[data-v="기간 보고"]').click(); await p.waitForTimeout(150); await p.evaluate(() => { window.__sec = (v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(); }); await sleep(200);
    for (let k = 0; k < 8 && await p.locator("h2 > button[aria-expanded='false']").count(); k++) { await p.locator("h2 > button[aria-expanded='false']").first().click(); await sleep(80); }
    await sleep(200); await run("report-trip"); await shot("report");
    for (const [sel, name] of [["#addBtn", "quick"], ["#settingsBtn", "settings"], ["#helpBtn", "help"], ["#tripName", "trips"]]) {
      await p.click(sel); await sleep(300); await run(name);
      if (scheme === "light" || name === "help") await p.screenshot({ path: `shots/A-${scheme}-${name}.png` });
      await p.keyboard.press("Escape"); await sleep(200);
    }
    // receipt sheet + validation
    await p.evaluate(() => document.querySelector('[data-tab=\"act\"]').click()).then(() => p.evaluate(() => document.querySelector('#viewMoney').click())); await sleep(100);
    await p.click("#manualBtn"); await sleep(300); await p.click("#fSubmit"); await sleep(200);
    results[scheme + ":validation"] = await p.evaluate(() => ({ focus: document.activeElement.id, invalid: [...document.querySelectorAll("[aria-invalid=true]")].map((e) => e.id), msg: document.querySelector("#fMsg")?.innerText, role: document.querySelector("#fMsg")?.getAttribute("role") }));
    await run("receipt-invalid"); if (scheme === "light") await p.screenshot({ path: `shots/A-${scheme}-receipt.png` });
    // focus trap: tab 40 times, focus must stay inside the dialog
    let out = 0; for (let i = 0; i < 40; i++) { await p.keyboard.press("Tab"); if (!(await p.evaluate(() => !!document.activeElement.closest("[role=dialog]")))) out++; }
    results[scheme + ":trap-escapes"] = out;
    await p.keyboard.press("Escape"); await sleep(200);
    results[scheme + ":focus-after-close"] = await p.evaluate(() => document.activeElement.id || document.activeElement.tagName);
    results[scheme + ":after-close"] = await p.evaluate(() => ({ dialog: !!document.querySelector("[role=dialog]"), inert: document.getElementById("tabs").inert, toast: document.getElementById("toast")?.innerText }));
    // targets smaller than 44px (visible, interactive, outside running text)
    results[scheme + ":small-targets"] = await p.evaluate(() => [...document.querySelectorAll("button, a[href], input, select, textarea, label:has(input[type=file])")].filter((e) => {
      const r = e.getBoundingClientRect(); if (!r.width || e.type === "file" || e.closest(".sr-only") || e.classList.contains("skip")) return false;
      if (getComputedStyle(e).opacity === "0") return false; const hit = e.classList.contains("hit") ? 44 : 0; return Math.max(r.height, hit) < 44 || Math.max(r.width, hit) < 44; }).map((e) => (e.id || e.tagName) + " " + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height) + " " + (e.innerText || e.getAttribute("aria-label") || "").slice(0, 20)));
    // skip link
    await p.evaluate(() => window.scrollTo(0, 0)); await p.evaluate(() => document.activeElement.blur());
    await p.keyboard.press("Tab"); results[scheme + ":first-tab"] = await p.evaluate(() => document.activeElement.innerText);
    await p.setViewportSize({ width: 360, height: 760 });
    await p.evaluate(() => { document.documentElement.dataset.fs = "xl"; });
    for (const tb of ["day", "act", "report"]) { await p.evaluate((tb) => document.querySelector(`[data-tab="${tb}"]`).click(), tb); await sleep(150); results[scheme + ":xl-overflow-" + tb] = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth); }
    if (scheme === "light") { await p.evaluate(() => document.querySelector('[data-tab="day"]').click()); await sleep(150); await p.screenshot({ path: `shots/A-light-xl.png` }); }
    results[scheme + ":errors"] = errs;
    await ctx.close();
  }
  for (const [k, v] of Object.entries(results)) console.log(k, JSON.stringify(v, null, Array.isArray(v) && v.length && typeof v[0] === "object" ? 1 : 0));
  await b.close();
})().catch((e) => { console.error("CRASH", e); process.exit(1); });
