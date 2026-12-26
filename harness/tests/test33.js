// 저장 실패와 되돌리기: 저장이 안 되면 화면을 되돌리고 그 자리에서 [다시 저장]을 주며, 근무 확정 창은 고친 내용을 잃지 않는다.
// 되돌리기 알림은 다른 알림에 덮이지 않고, 누르면 결과를 알린다.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 22, 15, 0, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60 });
    window.__db.seed("days/2026-12-22", { start: "09:00" });
  });
  await sleep(700);
  const txt = (sel) => p.locator(sel).first().innerText().catch(() => "");
  const store = (k) => p.evaluate((k) => window.__store.get(k), k);

  // 1. 근무 확정 저장 실패 → 창은 열린 채, 창 안에 이유와 [다시 저장]
  await p.evaluate(() => { window.__deny = "days"; });
  await p.click("#endNow"); await sleep(400);
  await p.click("#endConfirm"); await sleep(500);
  check(await p.locator("#endSheet").isVisible(), "실패해도 근무 확정 창이 닫히지 않음");
  check(/퇴근을 저장하지 못했습니다/.test(await txt("#endFail")), "창 안에 실패 이유");
  check(/다시 저장/.test(await txt("#endConfirm")), "버튼이 [다시 저장]으로");
  check(!(await store("days/2026-12-22")).end, "저장소에는 퇴근이 없음");
  check(!/퇴근 15:00/.test(await txt("#wSub")) && await p.locator("#endNow").count(), "화면도 퇴근 전으로 되돌림");
  await p.evaluate(() => { window.__deny = ""; });
  await p.click("#endConfirm"); await sleep(600);
  check(!(await p.locator("#endSheet").count()), "다시 저장하면 창이 닫힘");
  check((await store("days/2026-12-22")).end === "15:00", "퇴근 15:00 저장");

  // 2. 되돌리기 알림은 팀 알림에 덮이지 않고, 누르면 '되돌렸습니다'
  check(await p.locator("#toastUndo").count(), "퇴근 알림에 되돌리기");
  await p.evaluate(() => new BroadcastChannel("mock-room").postMessage({ t: "emit", topic: "intake.saved", data: { who: "팀원", what: "택시" }, peer: "other" }));
  await sleep(300);
  check(await p.locator("#toastUndo").count() && /퇴근 15:00/.test(await txt("#toast")), "다른 알림이 와도 되돌리기가 남음");
  await p.click("#toastUndo"); await sleep(600);
  check(/되돌렸습니다/.test(await txt("#toast")), "되돌리기 결과를 알림");
  check(!(await store("days/2026-12-22")).end, "퇴근이 지워짐");
  await sleep(4500);
  check(/팀원님이 영수증을 넣었습니다/.test(await txt("#toast")), "기다린 팀 알림은 뒤에 나옴");

  // 3. 휴게 시작 저장 실패 → 화면을 되돌리고 배너에 [다시 저장] → 누르면 저장
  await p.evaluate(() => { window.__deny = "days"; });
  await p.click("#breakNow"); await sleep(500);
  check(/저장되지 않아 화면을 되돌렸습니다/.test(await txt("#banner")) && await p.locator("#bannerRetry").count(), "배너: 이유와 [다시 저장]");
  check(await p.locator("#breakNow").count(), "화면은 휴게 전으로 되돌림");
  await p.evaluate(() => { window.__deny = ""; });
  await p.click("#bannerRetry"); await sleep(500);
  check(((await store("days/2026-12-22")).breaks || []).length === 1, "다시 저장하면 휴게 시작이 저장됨");
  check(!(await p.locator("#banner").count()), "배너가 사라짐");

  // 4. 휴대폰 분석 탭: 긴 구역은 접혀 시작, 목차 칩이 펼치고 이동, 펼친 상태는 기억
  await p.click('[data-tab="analysis"]'); await sleep(500);
  check(await p.locator("#anDayT button[aria-expanded=false]").count() && !(await p.locator("#anDayTB").count()), "하루 흐름은 접힌 채 시작");
  check(await p.locator("#anKpiTB").count() === 1 && await p.locator("#anTotal").count() && await p.locator("#anDaysTB").count(), "요약·일자별은 펼쳐져 있음");
  await p.click('#anToc button:has-text("하루")'); await sleep(600);
  check(await p.locator("#anDayTB").count() && await p.locator('#anToc button[aria-current="location"]').count(), "목차 칩이 펼치고 지금 구역 표시");
  check(JSON.parse(await p.evaluate(() => localStorage.getItem("anOpen"))).anDayT === true, "펼친 상태를 기억");

  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
