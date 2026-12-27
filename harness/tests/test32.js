// 근무 중 숫자와 동시 저장: 휴게를 안 넣었으면 독과 근무 기록이 기본 휴게를 미리 빼서 보여 주고(퇴근 때 숫자가 줄지 않음),
// 두 휴대폰이 같은 날을 고쳐도 서로 넣은 칸을 지우지 않는다(바뀐 칸만 저장).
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

  // 1. 09:00 출근, 15:00, 휴게 없음 → 근무 중에는 법정 휴게(6시간이면 30분)만 빼서 5시간 30분.
  //    기본 휴게 1시간은 8시간 30분을 넘기거나 퇴근(근무 확정)할 때 다 빠집니다.
  check(/^5시간 30분/.test(await txt("#wTimer")), "독: 법정 휴게 30분을 뺀 5시간 30분 (" + (await txt("#wTimer")) + ")");
  check(/휴게 30분 (미리 )?뺌/.test(await txt("#wSub")), "독: 뺀 휴게를 표시 (30분)");
  check(await p.locator('[title*="퇴근 때 기본 휴게 1시간"]').count(), "독: 퇴근 때 기본 휴게 1시간을 뺀다는 설명");
  await p.click("#endNow"); await sleep(400);
  check(/근무 5시간 09:00–15:00 · 휴게 1시간 \(기본\)/.test((await txt("#endSheet")).replace(/\s+/g, " ")), "근무 확정은 기본 휴게 1시간을 빼서 5시간");
  await p.keyboard.press("Escape"); await sleep(400);

  // 2. 다른 휴대폰이 같은 날에 업무 일지를 저장(이 화면은 아직 모름) → 여기서 휴게 시작 → 일지가 남아 있어야 함
  await p.evaluate(() => window.__store.set("days/2026-12-22", { ...window.__store.get("days/2026-12-22"), log: "다른 폰에서 쓴 일지" }));
  await p.click("#breakNow"); await sleep(400); if (await p.locator("#breakGo").count()) { await p.click("#breakGo"); await sleep(300); }
  const d = await store("days/2026-12-22");
  check(d.log === "다른 폰에서 쓴 일지", "다른 휴대폰이 넣은 칸이 지워지지 않음");
  check(Array.isArray(d.breaks) && d.breaks.length === 1 && d.breaks[0].s === "15:00", "이 휴대폰의 휴게도 저장됨");
  check(d.start === "09:00", "출근 시각 그대로");

  // 3. 근무 확정에서 출근을 고치고 퇴근 → 저장, 되돌리기로 둘 다 원래대로 (critique F2·F7)
  await p.click("#breakEndNow"); await sleep(300);
  await p.click("#endNow"); await sleep(400);
  await p.click("#endStart"); await sleep(300);
  await p.locator("#timeSheet button", { hasText: /^08:30$/ }).first().click(); await p.click("#tOk"); await sleep(300);
  check(/08:30/.test(await txt("#endStart")), "근무 확정: 출근 08:30으로 고침");
  check(/휴게/.test(await txt("#endBrkT")), "근무 확정: 휴게 목록이 보임");
  const foot = await p.evaluate(() => { const f = document.querySelector("#endConfirm").getBoundingClientRect(); return f.width > 200; });
  check(foot, "퇴근하기 버튼이 맨 위 전체 너비");
  await p.click("#endConfirm"); await sleep(500);
  let e = await store("days/2026-12-22");
  check(e.start === "08:30" && e.end === "15:00", "출근 08:30 · 퇴근 15:00 저장");
  check(e.log === "다른 폰에서 쓴 일지", "일지는 그대로");
  await p.click("#toastUndo"); await sleep(400);
  e = await store("days/2026-12-22");
  check(e.start === "09:00" && !e.end, "되돌리기: 출근 09:00, 퇴근 없음");

  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
