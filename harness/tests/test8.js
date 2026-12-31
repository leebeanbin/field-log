const { chromium } = require("playwright-core");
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
    const R = [["2026-12-16","08:35","교통","Uber",1475,""],["2026-12-16","18:33","교통","Uber",1288,""],["2026-12-16","19:37","식비","Chili's",7930,"3명 저녁"],["2026-12-17","08:40","교통","Uber",1460,""],["2026-12-17","09:16","식비","Starbucks",515,""]];
    window.__db.seed("config/trip", { name: "출장 경비 장부", people: 3, perPerson: 80, members: ["홍길동"] });
    window.__db.seed("days/2026-12-16", { log: "A동 배관 점검 완료\nB동 자재 확인" });
    window.__db.seed("issues/a", { date: "2026-12-17", time: "09:10", kind: "자재·장비", text: "작업대 미설치" });
    R.forEach((r, i) => window.__db.seed("receipts/x" + i, { date: r[0], time: r[1], category: r[2], vendor: r[3], cents: r[4], note: r[5], source: i < 4 ? "auto" : "manual" }));
  });
  await sleep(700);
  const txt = async (s) => (await p.locator(s).first().innerText()).replace(/\n/g, " | ");
  log("legacy header:", await txt("header"));
  log("legacy work:", (await txt("#workSum")).slice(0, 120));
  await p.locator('[data-tab="report"]').click(); await p.locator('#rMode button[data-v="기간 보고"]').click(); await p.waitForTimeout(150); await p.evaluate(() => { window.__sec = (v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(); }); await sleep(200);
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "수집"); await sleep(200);
    log("auto card:", await txt("#autoCard"));
  await p.screenshot({ path: "shots/H-report.png", fullPage: true });

  // settings: add 숙박 to limit, check fields
  await p.click("#settingsBtn"); await sleep(200);
  await p.screenshot({ path: "shots/H-settings.png", fullPage: false });
  await p.fill("#setName", "1차 출장"); await p.fill("#setMembers", "홍길동, 김철수");
  await p.click("#setSave"); await sleep(250);
  log("main cfg:", await p.evaluate(() => JSON.stringify(window.__store.get("config/trip"))));

  // new trip
  await p.click("#tripName"); await sleep(200);
  log("trips:", await txt("#tripList"));
  await p.fill("#newTrip", "오사카 설치"); await p.click("#newTripBtn"); await sleep(400);
  log("header now:", await txt("header"), "| toast:", await txt("#toast"));
  const tid = await p.evaluate(() => localStorage.getItem("trip"));
  log("new trip doc:", tid, await p.evaluate((t) => JSON.stringify(window.__store.get("tripcfg/" + t)), tid));
  if (await p.evaluate((t) => { const d = window.__store.get("tripcfg/" + t); return d.goalPrior || d.goalDate || Object.keys(d.report || {}).length; }, tid)) throw new Error("지난 출장의 목표나 보고서 정보가 새 출장에 남음");
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "요약"); await sleep(200);
  log("report after switch:", (await txt("#rTitle")));
  // JPY, rate, no limit, 숙박 in limit
  await p.click("#settingsBtn"); await sleep(200);
  await p.selectOption("#setCur", "JPY"); await p.fill("#setPer", "0"); await p.fill("#setRate", "9.5");
  await p.locator('#setCats button[data-v="숙박"]').click(); await p.uncheck("#setAuto");
  await p.fill("#setKinds", "설치, 고객 요청, 기타");
  await p.click("#setSave"); await sleep(250);
  log("osaka cfg:", await p.evaluate((t) => JSON.stringify(window.__store.get("tripcfg/" + t)), tid));
  // add receipt in yen
  await p.click("#addBtn"); await sleep(150); await p.click("#manualQuick"); await sleep(200);
  log("amount label:", await p.locator('label[for="fAmount"]').innerText(), "| step:", await p.getAttribute("#fAmount", "step"));
  await p.locator('#catSeg button[data-v="숙박"]').click();
  log("sheet desc 숙박:", await txt("#receiptSheet p"));
  await p.fill("#fVendor", "APA Hotel"); await p.fill("#fAmount", "12000"); await p.click("#fSubmit"); await sleep(300);
  log("toast:", await txt("#toast"));
  log("stored under trip:", await p.evaluate((t) => [...window.__store.keys()].filter((k) => k.startsWith("trips/" + t + "/")).join(","), tid));
  await p.locator('[data-tab=\"act\"]').click().then(() => p.evaluate(() => window.__recView("money"))); await sleep(200);
  log("money card:", await txt("#tab-money"));
  await p.click("#addBtn"); await sleep(200); await p.click("#issueBtn"); await sleep(200); log("issue kinds:", await txt("#isKinds")); await p.keyboard.press("Escape"); await sleep(150);
  await p.locator('[data-tab="report"]').click(); await sleep(200);
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "요약"); await sleep(200);
  log("osaka report:", await txt("#tab-report section"));
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "보고서"); await sleep(200);
    await p.click("#copyBtn"); await sleep(250);
  log("---- osaka report text ----\n" + await p.evaluate(() => navigator.clipboard.readText()));
  await p.screenshot({ path: "shots/H-osaka.png", fullPage: true });
  // back to main
  await p.click("#tripName"); await sleep(200); await p.locator('[data-trip="main"]').click(); await sleep(400);
  log("back to main header:", await txt("header"));
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "수집"); await sleep(200);
    log("main receipts count in report:", await txt("#autoCard"));
  for (const tab of ["day", "act", "report"]) {
    await p.locator(`[data-tab="${tab}"]`).click(); await sleep(150);
    await p.setViewportSize({ width: 360, height: 760 });
    log(`overflow 360 ${tab}:`, await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth));
    await p.setViewportSize({ width: 390, height: 844 });
  }
  log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e); process.exit(1); });
