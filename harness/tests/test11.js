const { chromium } = require("playwright-core");
const { EXE, BASE, ORIGIN } = require("../env");
const fs = require("fs"); const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  // 분석 구역은 휴대폰에서 접혀 시작합니다(test33). 여기서는 내용을 보므로 모두 펼쳐 둔 기기로.
  await p.addInitScript(() => { try { localStorage.setItem("anOpen", JSON.stringify({ anGoalT: true, anDaysT: true, anScopeT: true, anIssueT: true })); } catch {} });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  const T = await p.evaluate(() => {
    const t = new Date(); const d = (o) => { const x = new Date(t); x.setDate(x.getDate() + o); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
    window.__db.seed("config/trip", { name: "텍사스 공장 설치", people: 3, perPerson: 80 });
    window.__db.seed("days/" + d(-3), { start: "08:00", end: "18:00", collectLog: [{ t: "17:30", m: 360 }] });
    window.__db.seed("days/" + d(-2), { start: "08:10", end: "18:40", collectLog: [{ t: "18:00", m: 410 }], breaks: [{ s: "12:00", e: "12:40" }] });
    window.__db.seed("days/" + d(-1), { start: "08:00", end: "17:30", collectLog: [{ t: "17:00", m: 300 }] });
    window.__db.seed("days/" + d(0), { start: "07:30", collectLog: [{ t: "09:30", m: 80 }, { t: "11:00", m: 150 }] });
    window.__db.seed("issues/b", { date: d(-1), time: "09:00", endDate: d(-1), endTime: "11:30", kind: "고객 요청", text: "도면 변경", updates: [] });
    window.__db.seed("issues/c", { date: d(0), time: "08:40", endDate: d(0), endTime: "09:10", kind: "일정 변경", text: "크레인 지연", updates: [] });
    window.__db.seed("issues/f", { date: d(-2), time: "13:00", endDate: d(-2), endTime: "14:20", kind: "자재·장비", text: "케이블 교체", updates: [] });
    return { today: d(0) };
  });
  await sleep(600);
  console.log("no goal card:", (await p.innerText("main")).includes("목표 정하기"));
  // set the goal: 80 h by the 30th
  await p.click("#goalSetup"); await sleep(300);
  const deadline = T.today.slice(0, 8) + "30";
  await p.fill("#setGoalH", "80"); await p.fill("#setGoalDate", deadline); await p.click("#setSave"); await sleep(400);
  console.log("goal card:", (await p.innerText("#goalCard")).replace(/\n/g, " | "));
  await p.click("#goalCard button"); await sleep(300);
  console.log("goal sheet:", (await p.innerText("#tab-analysis")).replace(/\n/g, " | ").slice(0, 900));
  await p.screenshot({ path: "shots/T-goal.png" });
  await p.addScriptTag({ content: AXE });
  const axe = async (n) => console.log("axe", n, JSON.stringify(await p.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] } })).violations.map((v) => v.id + ":" + v.nodes.map((x) => x.target.join(" ")).slice(0, 2).join(",")))));
  await axe("goal-sheet");
  for (const id of ["gsTodayT", "gsProjT"]) { const sec = p.locator(`section[aria-labelledby="${id}"]`); await sec.scrollIntoViewIfNeeded(); await sec.screenshot({ path: `shots/T-${id}.png` }); }
  await p.screenshot({ path: "shots/T-goal-full.png", fullPage: true });
  await p.locator('[data-tab="day"]').click(); await sleep(200);
  await p.click("#addBtn"); await sleep(300); await p.click("#interimQuick"); await sleep(400);
  console.log("interim:\n" + (await p.locator('[id$="Preview"]').first().textContent()));
  await p.screenshot({ path: "shots/T-interim-sheet.png" });
  await axe("interim-sheet"); await p.keyboard.press("Escape"); await sleep(200); await axe("home-with-goal");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
