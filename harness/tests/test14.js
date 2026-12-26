// 숫자가 정확하지 않을 수 있는 경우를 오늘 화면에서 알리는지: 휴게 시각 없음(끝난 날·근무 중), 시각 없는 이슈,
// 전날부터 진행 중인 이슈. 알림마다 고칠 곳으로 가는 버튼이 있고, 다른 이슈 안에 든 예전 기록은 알리지 않음.
// The clock is fixed at 2026-12-18 (Fri) 14:00 local time.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const fs = require("fs"); const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date(2026, 11, 18, 14, 0, 0) });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60 });
    window.__db.seed("days/2026-12-17", { start: "09:00", end: "18:00", collect: 300 });
    window.__db.seed("issues/a", { date: "2026-12-17", time: "12:00", endDate: "2026-12-17", endTime: "13:00", kind: "기타", text: "장비 점검" });
    window.__db.seed("issues/b", { date: "2026-12-17", time: "12:30", kind: "기타", text: "예전 기록 (점검 중)" }); // 끝 시각 필드 없음, 위 이슈 안
    window.__db.seed("issues/c", { date: "2026-12-17", time: "15:00", kind: "기타", text: "예전 기록" }); // 끝 시각 필드 없음
    window.__db.seed("issues/d", { date: "2026-12-17", time: "16:00", endTime: "", kind: "자재·장비", text: "부품 대기" }); // 진행 중
    window.__db.seed("days/2026-12-18", { start: "09:00" });
  });
  await sleep(700);
  await p.addScriptTag({ content: AXE });
  const axe = async (n) => { const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] } })).violations.map((v) => v.id)); console.log("axe", n, JSON.stringify(v)); check(!v.length, "axe 위반 없음 · " + n); };
  const warn = async () => (await p.locator("#kWarn").count()) ? (await p.innerText("#kWarn")).replace(/\n/g, " | ") : "";

  // 오늘: 5시간째 휴게 기록 없음, 어제부터 진행 중인 이슈
  let w = await warn(); console.log("   오늘:", w);
  check(/휴게 안 넣음 · 지금은 법정 휴게만 빼고, 퇴근 때 기본 휴게를 뺌/.test(w) && await p.locator("#kWarnBreakLive").count(), "근무 4시간 넘게 휴게 기록 없음 → 알림");
  check(/전날부터 진행 중 1건/.test(w), "전날부터 진행 중인 이슈 1건 → 끝나면 반영");
  const small = await p.$$eval("#kWarn button", (bs) => bs.filter((b) => b.getBoundingClientRect().height < 44).map((b) => b.id));
  check(!small.length, "알림 버튼 높이 44pt 이상 " + JSON.stringify(small)); // v35: iPhone 시뮬레이터에서 57×22로 찾음
  await axe("오늘 알림");

  // 어제(끝난 날): 기본 휴게만 + 이슈 → 겹침 모름, 끝 시각 없는 예전 기록 중 다른 이슈 밖에 있는 1건만
  await p.click("#prevDay"); await sleep(500);
  w = await warn(); console.log("   어제:", w);
  check(/휴게 시각 없음 · 이슈와 겹치면 두 번 빠짐/.test(w), "휴게 시각 없이 끝난 날 + 이슈 → 알림");
  check(/시각 없는 이슈 1건 · 효율에서 빠짐/.test(w), "효율에서 빠진 예전 기록 1건 (12:30은 다른 이슈 안이라 제외)");
  check(!/휴게 안 넣음 · 지금은 법정 휴게만 빼고, 퇴근 때 기본 휴게를 뺌/.test(w) && !/전날부터/.test(w), "근무 중·진행 중 알림은 오늘에만");

  // 휴게 넣기 → 근무 창이 열림
  await p.click("#kWarnBreak"); await sleep(500);
  check(await p.locator('[role="dialog"]').count() > 0, "휴게 넣기 → 근무 창");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
