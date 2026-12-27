// Uber 용도(v37): 교통 영수증에 출퇴근·식사 이동·업무 이동을 고르면 저장되고, 모든 교통은 한도 밖 경비(정산, 한도 미차감)로
// 경비 카드에 용도별로 나뉘며, 저녁 먹으러 탄 Uber는 퇴근 시각으로 잡히지 않는지.
// The clock is fixed at 2026-12-18 (Fri) 21:00 local time.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const fs = require("fs"); const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  await p.clock.install({ time: new Date(2026, 11, 18, 21, 0, 0) });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60 });
    window.__db.seed("receipts/a", { date: "2026-12-18", time: "08:35", category: "교통", vendor: "Uber", cents: 1475, note: "출근" });
    window.__db.seed("receipts/b", { date: "2026-12-18", time: "18:30", category: "교통", vendor: "Uber", cents: 1288, note: "퇴근" });
    window.__db.seed("receipts/c", { date: "2026-12-18", time: "19:55", category: "식비", vendor: "Chili's", cents: 7930 });
  });
  await sleep(600);
  const store = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith("receipts/")).map(([, v]) => v));

  // 저녁 먹으러 탄 Uber를 직접 입력: 교통 → 용도 식사 이동
  await p.click("#addBtn"); await sleep(250); await p.click("#manualQuick"); await sleep(300);
  check(!(await p.isVisible("#purposeSeg")), "식비일 때는 용도 칸 없음");
  await p.click('#catSeg button[data-v="교통"]'); await sleep(150);
  check(await p.isVisible("#purposeSeg"), "교통을 고르면 용도 칸이 나옴");
  await p.click('#purposeSeg button[data-v="식사 이동"]');
  await p.click("#fTime"); await sleep(150); await p.fill("#tHour", "19"); await p.fill("#tMin", "40"); await p.locator("#tMin").blur(); await p.click("#tOk"); await sleep(150);
  await p.fill("#fVendor", "Uber"); await p.fill("#fAmount", "11");
  await p.addScriptTag({ content: AXE });
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] } })).violations.map((v) => v.id));
  console.log("axe", JSON.stringify(v)); check(!v.length, "axe 위반 없음 · 용도 칸");
  await p.click("#fSubmit"); await sleep(400);
  const saved = (await store()).find((r) => r.time === "19:40");
  check(saved && saved.category === "교통" && saved.purpose === "식사 이동", "용도 식사 이동으로 저장 " + JSON.stringify(saved));

  // 퇴근은 18:30(출퇴근) 그대로, 19:40 식사 이동이 아님
  await p.click('[data-tab="day"]'); await sleep(300);
  const sub = await p.innerText("#dock").catch(() => "");
  console.log("   dock:", sub.replace(/\n/g, " | "));
  check(/18:30/.test(await p.innerText("body")) && !/19:40 퇴근/.test(await p.innerText("body")), "퇴근은 18:30 출퇴근 Uber 기준");

  // 경비: 한도 안 경비는 식비만, 교통은 한도 밖 경비로 용도별
  await p.click('[data-tab="act"]').then(() => p.evaluate(() => window.__recView("money"))); await sleep(300);
  const trans = await p.innerText("#dTrans"), rides = await p.innerText("#dRides");
  console.log("   한도 밖 경비:", trans, "|", rides);
  check(trans === "$38.63", "교통 한도 밖 경비 14.75 + 12.88 + 11.00 = $38.63");
  check(/출퇴근 \$27\.63/.test(rides) && /식사 이동 \$11\.00/.test(rides), "용도별: 출퇴근 $27.63 · 식사 이동 $11.00");
  check(/사용 \$79\.30/.test(await p.innerText("body")), "한도 안 경비는 식비 $79.30만 (교통 미차감)");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
