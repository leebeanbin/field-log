const { chromium } = require("playwright-core");
const fs = require("fs");
const { EXE, BASE, ORIGIN } = require("../env");
const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && errs.push("console: " + m.text()));
  await p.goto(BASE); await p.waitForSelector("#tabs", { timeout: 20000 });
  await p.evaluate(() => {
    const R = [["2026-12-15","16:29","교통","Uber",5310,"공항 → 숙소"],["2026-12-16","08:35","교통","Uber",1475,"출근"],["2026-12-16","18:33","교통","Uber",1288,"퇴근"],["2026-12-16","19:37","식비","Chili's",7930,"3명 저녁"],["2026-12-17","08:40","교통","Uber",1460,"출근"],["2026-12-17","09:16","식비","Starbucks (Uber Eats)",515,""]];
    window.__db.seed("config/trip", { name: "출장 경비 장부", people: 3, perPerson: 80 });
    window.__db.seed("days/2026-12-16", { log: "A동 배관 점검 완료" });
    window.__db.seed("issues/a", { date: "2026-12-17", time: "09:10", kind: "자재·장비", text: "작업대 미설치", updates: [{ date: "2026-12-17", time: "14:00", text: "조립 중" }] });
    R.forEach((r, i) => window.__db.seed("receipts/x" + i, { date: r[0], time: r[1], category: r[2], vendor: r[3], cents: r[4], note: r[5], fileId: "f" + i, fileType: i === 3 ? "image/png" : "application/pdf" }));
  });
  await sleep(700);
  const txt = async (s) => (await p.locator(s).first().innerText()).replace(/\n/g, " | ");
  await p.screenshot({ path: "shots/G-today.png" });
  log("nav:", await txt("#tabs"));

  // settings → members
  await p.click("#settingsBtn"); await p.fill("#setMembers", "홍길동, 김철수"); await p.click("#setSave"); await sleep(250);
  log("toast:", await txt("#toast"), "| members:", await p.evaluate(() => JSON.stringify(window.__store.get("config/trip").members)));

  // quick sheet
  await p.click("#addBtn"); await sleep(250);
  log("quick sheet rows:", await txt("#quickSheet"));
  log("camera input capture:", await p.getAttribute("#upCam", "capture"), "| multi:", await p.getAttribute("#upFile", "multiple"));
  await p.screenshot({ path: "shots/G-quick.png" });
  await p.click("#manualQuick"); await sleep(250);
  log("payer chips:", await txt("#payerSeg"));
  await p.locator('#payerSeg button[data-v="김철수"]').click();
  await p.fill("#fVendor", "CVS"); await p.fill("#fAmount", "12.5"); await p.screenshot({ path: "shots/G-receipt.png" });
  await p.click("#fSubmit"); await sleep(300);
  const cvs = await p.evaluate(() => [...window.__store.entries()].find(([, v]) => v.vendor === "CVS"));
  log("saved:", JSON.stringify(cvs[1]), "| toast:", await txt("#toast"), "| lastPayer:", await p.evaluate(() => localStorage.getItem("payer")));

  // delete + undo
  await p.locator('[data-tab=\"act\"]').click().then(() => p.evaluate(() => window.__recView("money"))); await sleep(200);
  await p.locator(".row", { hasText: "CVS" }).click(); await sleep(200);
  log("vendor datalist:", await p.evaluate(() => [...document.querySelectorAll("#vendorList option")].map((o) => o.value).join(",")));
  await p.click("#fDelete"); await sleep(250);
  log("after delete exists:", await p.evaluate((id) => window.__store.has(id), cvs[0]), "| toast:", await txt("#toast"));
  await p.click("#toastUndo"); await sleep(250);
  log("after undo exists:", await p.evaluate((id) => window.__store.has(id) && window.__store.get(id).payer, cvs[0]), "| row back:", await p.locator(".row", { hasText: "CVS" }).count());

  // swipe right on the header → previous day (on the body it turns tabs; test25)
  const swipe = async (dx) => p.evaluate((dx) => {
    const el = document.querySelector("#dayHead");
    const mk = (x) => new Touch({ identifier: 1, target: el, clientX: x, clientY: 400 });
    el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [mk(200)], changedTouches: [mk(200)] }));
    el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [mk(200 + dx)] }));
  }, dx);
  await swipe(150); await sleep(200);
  log("after swipe right selected:", await p.getAttribute('.dchip[aria-pressed="true"]', "data-date"), "| 오늘로 visible:", await p.isVisible("#toToday"));
  await p.click("#toToday"); await sleep(200);
  log("after 오늘로:", await p.getAttribute('.dchip[aria-pressed="true"]', "data-date"));

  // quick clock from the dock (출근 / 휴게 live there; the + sheet no longer repeats them)
  const qc = p.locator("#startNow, #breakNow").first();
  log("clock row:", await qc.innerText());
  await qc.click(); await sleep(250); if (await p.locator("#breakGo").count()) { await p.click("#breakGo"); await sleep(300); }
  log("toast:", await txt("#toast"), "| day doc:", await p.evaluate(() => JSON.stringify(window.__store.get("days/2026-12-17"))));

  // sheet drag-to-close
  await p.click("#addBtn"); await sleep(200);
  await p.evaluate(() => {
    const el = document.querySelector("#quickSheet > div"); const mk = (y) => new Touch({ identifier: 2, target: el, clientX: 200, clientY: y });
    el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [mk(300)] }));
    el.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, touches: [mk(450)] }));
    el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [] }));
  }); await sleep(250);
  log("quick sheet closed by drag:", !(await p.isVisible("#quickSheet")));

  // issue tab
  await p.click("#addBtn"); await sleep(200); await p.click("#issueBtn"); await sleep(200); log("issue sheet open:", await p.isVisible("#issueSheet")); await p.keyboard.press("Escape"); await sleep(150);

  // report + export
  await p.locator('[data-tab="report"]').click(); await sleep(200);
  await p.locator('#rMode button[data-v="기간 보고"]').click(); await p.waitForTimeout(150); await p.evaluate(() => { window.__sec = (v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(); }); await sleep(250);
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "요약"); await sleep(200);
    log("payers:", await txt("#rPayers"));
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "내보내기"); await sleep(200);
    log("export:", await txt("#exportCard"));
  await p.click("#csvBtn"); await sleep(400);
  await p.click("#zipBtn"); await p.waitForFunction(() => (window.__downloads || []).length >= 2, null, { timeout: 15000 }); await sleep(200);
  await p.click("#txtBtn"); await sleep(300);
  const dl = await p.evaluate(() => window.__downloads.map((d) => ({ f: d.filename, b64: d.b64, size: d.size })));
  for (const d of dl) { fs.writeFileSync("shots/" + d.f, Buffer.from(d.b64, "base64")); log("download:", d.f, d.size + "B"); }
  log("export msg:", await txt("#exportCard"));
  await p.copy?.();
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "보고서"); await sleep(200);
    await p.click("#copyBtn"); await sleep(250);
  const rep = await p.evaluate(() => navigator.clipboard.readText());
  log("report payer line:", rep.split("\n").find((l) => l.includes("결제자")));
  await p.screenshot({ path: "shots/G-report.png", fullPage: true });

  // widths / dark
  for (const tab of ["day", "act", "report"]) {
    await p.locator(`[data-tab="${tab}"]`).click(); await sleep(150);
    await p.setViewportSize({ width: 360, height: 760 });
    log(`overflow 360 ${tab}:`, await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth));
    await p.setViewportSize({ width: 390, height: 844 });
  }
  await p.locator('[data-tab="day"]').click();
  await p.emulateMedia({ colorScheme: "dark" }); await sleep(150); await p.screenshot({ path: "shots/G-dark.png" });
  await p.click("#addBtn"); await sleep(250); await p.screenshot({ path: "shots/G-quick-dark.png" });
  log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e); process.exit(1); });
