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
  // 분석 구역은 휴대폰에서 접혀 시작합니다(test33). 여기서는 내용을 보므로 모두 펼쳐 둔 기기로.
  await p.addInitScript(() => { try { localStorage.setItem("anOpen", JSON.stringify({ anDayT: true, anScopeT: true })); } catch {} });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  const D = await p.evaluate(() => { const t = new Date(); const d = (o) => { const x = new Date(t); x.setDate(x.getDate() + o); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; }; return [d(-2), d(-1), d(0)]; });
  await p.evaluate((D) => {
    window.__db.seed("config/trip", { name: "텍사스 공장 설치", people: 3, perPerson: 80, members: ["홍길동", "김철수"] });
    window.__db.seed("receipts/r1", { date: D[2], time: "08:20", category: "교통", vendor: "Uber", cents: 1490, source: "auto" });
    window.__db.seed("receipts/r2", { date: D[2], time: "12:30", category: "식비", vendor: "Panera", cents: 4120, note: "팀 점심", source: "auto" });
    window.__db.seed("issues/old", { date: D[0], time: "10:00", endTime: "", kind: "자재·장비", text: "밸브 누락", updates: [] });
    window.__db.seed("issues/done", { date: D[1], time: "09:00", endDate: D[1], endTime: "11:30", kind: "고객 요청", text: "도면 변경 요청", updates: [] });
  }, D);
  await sleep(600);
  const store = (k) => p.evaluate((k) => JSON.stringify(window.__store.get(k)), k);

  // 1) 출근 tile opens our picker; type 07 / 45; save
  await p.click("#heroMore"); await sleep(250);
  await p.click("#inStart"); await sleep(250);
  log("picker open:", await p.isVisible("#timeSheet"), "| title:", await p.textContent("#timeSheet-t"), "| init:", await p.inputValue("#tHour"), await p.inputValue("#tMin"));
  await p.fill("#tHour", "07"); await p.fill("#tMin", "45"); await p.locator("#tMin").blur();
  log("ok label:", await p.textContent("#tOk"));
  await p.screenshot({ path: "shots/T-picker.png" });
  await p.click("#tOk"); await sleep(300);
  log("start saved:", await store("days/" + D[2]), "| tile:", (await p.innerText("#inStart")).replace(/\n/g, " | "));
  // 2) 퇴근: step buttons + nudge + preset
  await p.click("#inEnd"); await sleep(200);
  await p.click('button:has-text("18:00")'); await p.click('[aria-label="15분 뒤로"]'); await p.click('[aria-label="분 올리기"]');
  log("after preset 18:00 +15 +1:", await p.inputValue("#tHour") + ":" + await p.inputValue("#tMin"));
  await p.keyboard.press("Escape"); await sleep(200);
  log("escape closed picker:", !(await p.isVisible("#timeSheet")), "| end unchanged:", await store("days/" + D[2]));
  // hold to repeat on hour ▲
  await p.click("#inEnd"); await sleep(200);
  const h0 = Number(await p.inputValue("#tHour"));
  const up = p.locator('[aria-label="시 올리기"]'); const bb = await up.boundingBox();
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await sleep(900); await p.mouse.up();
  log("hold ▲ hour moved by:", (Number(await p.inputValue("#tHour")) - h0 + 24) % 24, "(>2 means repeat works)");
  await p.fill("#tHour", "19"); await p.fill("#tMin", "05"); await p.locator("#tMin").blur(); await p.click("#tOk"); await sleep(300);
  log("end saved:", await store("days/" + D[2]), "| hours:", await p.textContent("#wHours"));

  await p.keyboard.press("Escape"); await sleep(200);
  // 3) receipt sheet: time field opens nested picker; Escape closes only the picker
  await p.locator('[data-tab=\"act\"]').click().then(() => p.evaluate(() => window.__recView("money"))); await sleep(150);
  await p.click("#manualBtn"); await sleep(250);
  await p.click("#fTime"); await sleep(250);
  log("nested picker:", await p.isVisible("#timeSheet"), "| receipt sheet still:", await p.isVisible("#receiptSheet"));
  await p.fill("#tHour", "13"); await p.fill("#tMin", "10"); await p.locator("#tMin").blur(); await p.click("#tOk"); await sleep(200);
  log("fTime now:", await p.textContent("#fTime"), "| focus back on:", await p.evaluate(() => document.activeElement.id));
  await p.click("#fTime"); await sleep(200); await p.keyboard.press("Escape"); await sleep(200);
  log("escape → picker closed:", !(await p.isVisible("#timeSheet")), "| receipt sheet open:", await p.isVisible("#receiptSheet"));
  await p.fill("#fVendor", "CVS"); await p.fill("#fAmount", "9.5"); await p.click("#fSubmit"); await sleep(300);
  log("receipt saved time:", await p.evaluate(() => [...window.__store.values()].find((v) => v.vendor === "CVS")?.time));

  // 4) issue with a range
  await p.click("#addBtn"); await sleep(200); await p.click("#issueBtn"); await sleep(250);
  await p.fill("#isText", "크레인 대기"); await p.click('#isKinds button[data-v="일정 변경"]');
  await p.click("#isTime"); await sleep(150); await p.fill("#tHour", "09"); await p.fill("#tMin", "15"); await p.locator("#tMin").blur(); await p.click("#tOk"); await sleep(150);
  await p.click('#isResolve'); await sleep(100);
  await p.click("#isEndTime"); await sleep(150); await p.fill("#tHour", "08"); await p.fill("#tMin", "00"); await p.locator("#tMin").blur(); await p.click("#tOk"); await sleep(150);
  await p.click("#isSave"); await sleep(200);
  log("end-before-start error:", await p.textContent("#isMsg"), "| focus:", await p.evaluate(() => document.activeElement.id));
  await p.click("#isEndTime"); await sleep(150); await p.fill("#tHour", "11"); await p.fill("#tMin", "40"); await p.locator("#tMin").blur(); await p.click("#tOk"); await sleep(150);
  log("span line:", await p.textContent("#isSpan"));
  await p.screenshot({ path: "shots/T-issue.png" });
  await p.click("#isSave"); await sleep(300);
  log("toast:", await p.textContent("#toast"));
  log("issue saved:", await p.evaluate(() => JSON.stringify([...window.__store.entries()].find(([k, v]) => v.text === "크레인 대기")?.[1], ["date", "time", "endDate", "endTime", "kind"])));

  // 5) timeline: today's issue resolved + carried open issue from 2 days ago
  await p.locator('[data-tab=\"act\"]').click().then(() => p.evaluate(() => window.__recView("timeline"))); await sleep(200);
  if ((await p.getAttribute("#tlCard h2 button", "aria-expanded")) === "false") await p.click("#tlCard h2 button");
  await sleep(150);
  log("timeline:", (await p.innerText("#tlCard")).replace(/\n/g, " | "));
  await p.screenshot({ path: "shots/T-timeline.png", fullPage: true });
  // 6) report
  await p.locator('[data-tab="report"]').click(); await p.locator('#rMode button[data-v="기간 보고"]').click(); await p.waitForTimeout(150); await p.evaluate(() => { window.__sec = (v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(); }); await sleep(200);
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "요약"); await sleep(200);
    log("issue stat:", (await p.innerText("#rIssues")) , "|", (await p.locator("#rIssues + p").innerText().catch(() => "")));
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "보고서"); await sleep(200);
    const txt = await p.evaluate(async () => { document.querySelector("#copyBtn").click(); await new Promise((r) => setTimeout(r, 300)); return navigator.clipboard.readText(); });
  log("report issue lines:\n" + txt.split("\n").filter((l) => /이슈|~/.test(l)).join("\n"));
  await p.locator('[data-tab=\"act\"]').click().then(() => p.evaluate(() => window.__recView("timeline"))); await sleep(100);
  await p.click("#nextDay").catch(() => {}); await p.click("#prevDay"); await sleep(150);
  log("yesterday timeline carried:", (await p.innerText("#tlCard")).replace(/\n/g, " | ").slice(0, 220));
  // one-tap 해결 on the carried issue, then undo
  await p.locator("#tlCard .resolve").first().click(); await sleep(300);
  log("resolve toast:", await p.textContent("#toast"), "| stored end:", await p.evaluate(() => window.__store.get("issues/old").endTime));
  await p.click("#toastUndo"); await sleep(300);
  log("after undo end:", JSON.stringify(await p.evaluate(() => window.__store.get("issues/old").endTime)), "| carried rows:", await p.locator("#tlCard .resolve").count());
  // timeline folds completely
  await p.click("#tlCard h2 button"); await sleep(150);
  log("timeline folded → rows visible:", await p.locator("#tlCard li").count(), "| header:", (await p.innerText("#tlCard")).replace(/\n/g, " | "));
  await p.click("#tlCard h2 button"); await sleep(150);
  log("timeline unfolded → rows:", await p.locator("#tlCard li").count());

  // flex-style attendance on a fresh today: 출근하기 → 휴게 시작 → 휴게 끝 → 퇴근하기
  await p.evaluate((D) => { window.__store.delete("days/" + D[2]); window.__db.seed("days/" + D[2], { log: "x" }); window.__store.delete("receipts/r1"); window.__db.seed("receipts/zz", { date: "2000-01-01", category: "기타", vendor: "x", cents: 1 }); }, D);
  await p.click("#nextDay").catch(() => {}); await p.click("#toToday").catch(() => {}); await sleep(300);
  await p.locator('[data-tab="day"]').click(); await sleep(200);
  log("state before:", await p.textContent("#wState"), "| big:", await p.textContent("#wHours"));
  await p.click("#startNow"); await sleep(1300);
  log("after 출근하기:", await p.textContent("#wState"), "| timer:", await p.textContent("#wTimer"), "| sub:", await p.textContent("#wSub"));
  await p.click("#breakNow"); await sleep(300); if (await p.locator("#breakGo").count()) { await p.click("#breakGo"); await sleep(300); }
  await p.click("#heroMore"); await sleep(200);
  log("after 휴게 시작:", await p.textContent("#wState"), "| records:", (await p.innerText("#records")).replace(/\n/g, " | "));
  await p.keyboard.press("Escape"); await sleep(200);
  await p.click("#breakEndNow"); await sleep(300);
  log("after 휴게 끝:", await p.textContent("#wState"), "| toast:", await p.textContent("#toast"));
  await p.screenshot({ path: "shots/T-work-live.png", fullPage: true });
  await p.click("#endNow"); await p.waitForSelector("#endSheet"); log("근무 확정:", (await p.innerText("#endSheet")).replace(/\n/g, " | ").slice(0, 300));
  await p.click("#endConfirm"); await sleep(400);
  log("after 퇴근하기:", await p.textContent("#wState"), "| big:", await p.textContent("#wHours"), "| doc:", await store("days/" + D[2]));
  // add a break by hand on the finished day
  await p.click("#heroMore"); await sleep(200);
  await p.click("#addBreak"); await sleep(200);
  await p.click("#bkS"); await sleep(150); await p.click('#timeSheet button:has-text("12:00")'); await p.click("#tOk"); await sleep(150);
  await p.click("#bkE"); await sleep(150); await p.click('#timeSheet button:has-text("13:00")'); await p.click("#tOk"); await sleep(150);
  await p.click("#bkSave"); await sleep(200); log("break outside shift →", await p.textContent("#breakSheet [role=alert]").catch(() => "no error")); await p.keyboard.press("Escape"); await sleep(200);
  log("breaks:", JSON.stringify(JSON.parse(await store("days/" + D[2])).breaks), "| week:", await p.textContent("#weekTotal"));
  await p.screenshot({ path: "shots/T-work-done.png" });
  await p.keyboard.press("Escape"); await sleep(200);

  // search
  await p.click("#searchBtn"); await sleep(250);
  log("search empty:", await p.textContent("#searchCount"));
  await p.fill("#searchQ", "ㅂㅂ ㄴㄹ"); await sleep(150);
  log("초성 ㅂㅂ ㄴㄹ:", await p.textContent("#searchCount"), "|", (await p.innerText("#searchSheet ul")).replace(/\n/g, " | ").slice(0, 120));
  await p.fill("#searchQ", "12/18 panera"); await sleep(150);
  log("12/18 panera:", await p.textContent("#searchCount"));
  await p.fill("#searchQ", "배관"); await sleep(150);
  log("배관:", await p.textContent("#searchCount"));
  await p.fill("#searchQ", ""); await p.click('#searchSt button[data-v="진행 중"]'); await sleep(150);
  log("진행 중 only:", await p.textContent("#searchCount"));
  await p.fill("#searchQ", "밸브"); await sleep(150);
  await p.screenshot({ path: "shots/T-search.png" });
  await p.locator("#searchSheet .irow").first().click(); await sleep(250);
  log("issue opened over search:", await p.isVisible("#issueSheet"), await p.isVisible("#searchSheet"));
  await p.keyboard.press("Escape"); await sleep(200);
  log("back to search:", await p.isVisible("#searchSheet"), "| query kept:", await p.inputValue("#searchQ"));
  await p.keyboard.press("Escape"); await sleep(200);

  // collection: KPI tiles, duration sheet, efficiency
  await p.locator('[data-tab="day"]').click(); await sleep(150);
  await p.click("#toToday").catch(() => {}); await sleep(150);
  await p.evaluate((D) => { window.__db.seed("days/" + D[2], { start: "07:45", end: "19:05", collect: 0, log: "x" }); window.__db.seed("issues/old", { ...window.__store.get("issues/old"), blocking: false }); }, D);
  await sleep(300);
  log("kpi before: eff", await p.textContent("#kEff"), "| issue tile:", await p.textContent("#kIssue"));
  await p.click("#addBtn"); await sleep(250); await p.click("#collectQuick"); await sleep(200);
  await p.fill("#cHour", "05"); await p.fill("#cMin", "20"); await p.locator("#cMin").blur();
  await p.screenshot({ path: "shots/T-collect-sheet.png" });
  await p.click("#cOk"); await sleep(300);
  log("toast:", await p.textContent("#toast"), "| eff tile:", await p.textContent("#kEff"), "| stored:", await p.evaluate((k) => window.__store.get(k).collect, "days/" + D[2]));
  await p.evaluate((D) => { window.__db.seed("days/" + D[1], { start: "08:00", end: "17:30", collect: 300 }); window.__db.seed("days/" + D[0], { start: "08:10", end: "18:40", collect: 410, breaks: [{ s: "12:00", e: "12:40" }] }); }, D);
  await sleep(300);
  // two more checks during the day: efficiency per check and since the previous one
  await p.evaluate((D) => { const v = window.__store.get("days/" + D[2]); window.__db.seed("days/" + D[2], { ...v, end: "", collectLog: [{ t: "10:00", m: 95 }, { t: "11:30", m: 140 }] }); }, D);
  await sleep(400);
  log("checks →", await p.textContent("#kEff"), "|", await p.evaluate(() => document.querySelector("#flow-analysis").innerText.replace(/\n/g, " ")));
  await p.click("#flow-analysis"); await sleep(300);
  log("check table:", (await p.innerText("#cpBody")).replace(/\n/g, " | ").replace(/\t/g, " "));
  await p.screenshot({ path: "shots/T-checks.png" });
  await p.locator('[data-tab="day"]').click(); await sleep(200);
  await p.click("#addBtn"); await sleep(250); await p.click("#collectQuick"); await sleep(250);
  await p.fill("#cHour", "00"); await p.fill("#cMin", "30"); await p.locator("#cMin").blur(); await p.click("#cOk"); await sleep(200);
  log("decreasing total →", await p.textContent("#collectSheet [role=alert]").catch(() => "no error"));
  await p.keyboard.press("Escape"); await sleep(200);
  await p.screenshot({ path: "shots/T-dashboard.png", fullPage: true });
  await p.click("#flow-analysis"); await sleep(250);
  log("chart bars:", await p.locator("#collectChart li").count(), "| first bar label:", await p.getAttribute("#collectChart li button", "aria-label"));
  await p.screenshot({ path: "shots/T-chart-sheet.png" });
  await p.keyboard.press("Escape"); await sleep(200);
  // report: notes → start from records → edit → saved as 직접 고침; then a real Claude draft with the notes
  await p.locator('[data-tab="report"]').click(); await p.locator('#rMode button[data-v="일일 보고"]').click(); await sleep(200);
  const did = "d-" + D[2];
  await p.fill("#" + did + "Notes", "크레인 대기는 현장 사정, 내일 오전 재점검 예정이라고 강조"); await p.locator("#" + did + "Notes").blur(); await sleep(300);
  // v65: a closed day is drafted on its own (퇴근 or the lead's next visit); only an empty report shows [기록으로 시작].
  if (await p.isVisible("#" + did + "Plain")) { await p.click("#" + did + "Plain"); await sleep(300); }
  else log("auto draft:", await p.evaluate((k) => { const v = window.__store.get(k); return v && `${v.source} · auto ${v.auto}`; }, "reports/" + did));
  log("draft from records:", (await p.inputValue("#" + did + "Text")).split("\n")[0], "| badge:", (await p.innerText("#" + did + "Card")).split("\n").slice(0, 3).join(" / "));
  await p.fill("#" + did + "Text", (await p.inputValue("#" + did + "Text")) + "\n- 추가: 안전 교육 30분"); await p.locator("#" + did + "Text").blur(); await sleep(400);
  log("saved doc:", await p.evaluate((k) => { const v = window.__store.get(k); return v && JSON.stringify({ source: v.source, notes: v.notes, tail: v.text.slice(-14) }); }, "reports/" + did));
  await p.screenshot({ path: "shots/T-report-edit.png", fullPage: true });
  if (process.env.SKIP_CLAUDE) console.log("claude draft: skipped (SKIP_CLAUDE)");
  else if (await p.isVisible("#" + did + "Draft")) {
    await p.click("#" + did + "Draft");
    await p.waitForFunction((id) => !document.querySelector("#" + id + "Draft .spin"), did, { timeout: 240000 });
    await sleep(400);
    const v = await p.evaluate((k) => window.__store.get(k), "reports/" + did);
    log("claude draft source:", v.source, "| mentions 재점검:", /재점검/.test(v.text), "\n" + v.text.split("\n").slice(0, 14).join("\n"));
    await p.screenshot({ path: "shots/T-report-claude.png", fullPage: true });
  }
  await p.locator('[data-tab="report"]').click(); await p.locator('#rMode button[data-v="기간 보고"]').click(); await p.waitForTimeout(150); await p.evaluate(() => { window.__sec = (v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(); }); await sleep(250);
  await p.evaluate((v) => document.querySelector(`#rSec button[data-v="${v}"]`)?.click(), "수집"); await sleep(200);
    log("collect card:", (await p.innerText("#collectCard")).replace(/\n/g, " | ").slice(0, 400));
  await p.screenshot({ path: "shots/T-report-collect.png", fullPage: true });
  await p.setViewportSize({ width: 360, height: 760 }); await sleep(150);
  log("overflow 360:", await p.evaluate(() => document.documentElement.scrollWidth > innerWidth));
  log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.split("\n").slice(0, 6).join("\n")); process.exit(1); });
