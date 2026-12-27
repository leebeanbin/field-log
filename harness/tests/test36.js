// 권한 (v66, 팀장 결정 2026-12-27): "설정 보고서 양식은 전부 팀장만 팀원은 보고서 완료된거 보기만".
// 두 번째 출장부터도 설정·보고서·양식은 팀장만 쓰는 경로(tripcfg, tripreports, triptemplates)에 둔다.
// 팀원 보고 탭에는 보낸 보고만, 읽기만. 아침 확인 카드는 한 번 열면 다시 나오지 않는다.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };

const seed = () => {
  window.__db.seed("config/trip", { name: "첫 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60 });
  window.__db.seed("tripcfg/t2", { name: "둘째 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60, createdAt: "2026-12-20T00:00:00Z" });
  window.__db.seed("trips/t2/days/2026-12-21", { start: "08:00", end: "17:00", log: "로봇 D 수집" });
  window.__db.seed("tripreports/t2__d-2026-12-20", { trip: "t2", text: "■ 근무\n- 보낸 보고 본문", source: "edited", sentAt: "2026-12-20T18:00:00Z" });
  window.__db.seed("tripreports/t2__d-2026-12-19", { trip: "t2", text: "아직 안 보낸 초안", source: "edited" });
  window.__db.seed("tripreports/t9__d-2026-12-20", { trip: "t9", text: "다른 출장 보고", source: "edited", sentAt: "2026-12-20T18:00:00Z" });
};
const open = async (b, as) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((as) => { if (as) localStorage.setItem("mock:as", as); localStorage.setItem("trip", "t2"); }, as);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 22, 8, 30, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs"); await p.evaluate(seed); await sleep(1500);
  return p;
};
const errs = [];

(async () => {
  const b = await chromium.launch({ executablePath: EXE });

  // 1. 팀장: 둘째 출장의 보고는 tripreports/<출장>__<id>로, trips/<출장> 아래에는 기록만
  const p = await open(b, "");
  check(/둘째 출장/.test(await p.innerText("#tripName")), "둘째 출장 설정을 tripcfg에서 읽음");
  const auto = await p.evaluate(() => window.__store.get("tripreports/t2__d-2026-12-21"));
  check(auto && auto.trip === "t2" && auto.auto === true, "자동 초안이 팀장 전용 경로 tripreports에, 출장 표시와 함께");
  check(!(await p.evaluate(() => [...window.__store.keys()].some((k) => /^trips\/t2\/(reports|templates)/.test(k)))), "trips/<출장> 아래에는 보고서·양식이 없음");
  await p.click('[data-tab="report"]'); await sleep(500);
  check(await p.locator("#rMode").count() === 1, "팀장 보고 탭은 그대로 쓰기 화면");

  // 2. 팀원: 보고 탭은 보낸 보고만, 읽기만
  const q = await open(b, "m1");
  check(await q.locator('[data-tab="report"]').count() === 1, "팀원도 아래 탭에 '보고'가 있음");
  await q.click('[data-tab="report"]'); await sleep(500);
  const tabText = await q.innerText("#tab-report");
  check(/보낸 보고 본문/.test(tabText) && !/아직 안 보낸 초안/.test(tabText) && !/다른 출장 보고/.test(tabText), "보낸 보고만, 이 출장 것만 보임");
  check(!(await q.locator("#tab-report textarea, #tab-report input, #rMode").count()), "고칠 칸·보고 종류 고르기 없음 (보기만)");
  check(!(await q.locator("#morningReport").count()), "팀원에게는 아침 확인 카드 없음");

  // 3. 서버 규칙(mock): 팀원은 둘째 출장 설정·보고서·양식을 쓸 수 없음
  const denied = await q.evaluate(async () => {
    const db = await window.claude.use("db"), out = [];
    for (const path of ["tripcfg/t2", "tripreports/t2__d-2026-12-22", "triptemplates/t2__x"]) {
      try { await db.doc(path).set({ trip: "t2", text: "팀원이 씀" }); out.push(path + ":written"); } catch (e) { out.push(path + ":denied"); }
    }
    return out;
  });
  check(denied.every((x) => x.endsWith(":denied")), "팀원 쓰기 거절: " + denied.join(", "));

  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
