// flex-style attendance: work past midnight stays on its start day, 퇴근 is two steps (지금 퇴근 → 근무 확정 → 퇴근하기)
// with 법정 휴게·연장·야간·주 52시간, a missed 퇴근 on an earlier day is flagged with the day's last record as the
// suggestion and asks why it is late, every late entry is kept as 수정 기록, and 출근 can be taken back.
// The clock is fixed at 2026-12-19 (Sat) 01:00 local time.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const fs = require("fs"); const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date(2026, 11, 19, 1, 0, 0) });
  const errs = (globalThis.__errs = []); p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60 });
    window.__db.seed("days/2026-12-16", { start: "08:00", collectLog: [{ t: "19:05", m: 60 }] });
    window.__db.seed("issues/a", { date: "2026-12-16", time: "17:30", endDate: "2026-12-16", endTime: "18:10", kind: "기타", text: "장비 점검" });
    window.__db.seed("days/2026-12-18", { start: "09:00", breaks: [{ s: "13:00", e: "13:20" }] });
  });
  await sleep(700);
  const doc = (d) => p.evaluate((d) => window.__store.get("days/" + d), d);
  await p.addScriptTag({ content: AXE });
  const axe = async (n) => { const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] } })).violations.map((v) => v.id + ":" + v.nodes.map((x) => x.target.join(" ")).slice(0, 2).join(","))); console.log("axe", n, JSON.stringify(v)); check(!v.length, "axe 위반 없음 · " + n); };

  // 1. 12/18 09:00 출근, 지금 12/19 01:00 → 아직 12/18 근무 중
  check(/어제 09:00 출근/.test(await p.innerText("#wSub")), "자정 넘은 근무는 어제 근무로 계속 · " + await p.innerText("#wSub"));
  check((await p.innerText("#wTimer")) === "15시간 40분", "근무 시간: 16:00 − 휴게 20분 = 15시간 40분");
  check((await p.locator("#missed").innerText()).includes("12/16(수) 퇴근 기록이 없습니다"), "12/16은 퇴근 누락으로 표시 (12/18은 아님)");
  check(/19:05\(수집 확인\)/.test(await p.innerText("#missed")), "누락 날의 마지막 기록 19:05(수집 확인) 안내");

  // 2. 지금 퇴근 → 근무 확정 (저장 전)
  await p.click("#endNow"); await p.waitForSelector("#endSheet"); await sleep(500);
  const es = (await p.innerText("#endSheet")).replace(/\n/g, " | ");
  console.log("  ", es.slice(0, 500));
  check(!(await doc("2026-12-18")).end, "지금 퇴근만 눌러서는 저장하지 않음 (2단계)");
  check(/휴게가 40분 부족합니다/.test(es) && await p.isChecked("#endFill"), "16시간 근무 → 법정 휴게 60분, 20분만 기록 → 40분 부족, 채우기 켜짐");
  check(/근무 \| 15시간/.test(es), "채우면 근무 15시간");
  check(/연장 \| 7시간/.test(es), "연장 15 − 8 = 7시간");
  check(/야간 \(22:00~06:00\) \| 2시간 20분/.test(es), "야간 22:00~01:00 = 3시간 − 채운 휴게 40분 = 2시간 20분");
  check(!(await p.isVisible("#endNote")), "지금 바로 퇴근이면 이유 칸 없음");
  await axe("end-sheet");
  await p.screenshot({ path: "shots/T-end-sheet.png" });
  await p.click("#endConfirm"); await p.waitForSelector("#endSheet", { state: "detached" }); await sleep(300);
  const d18 = await doc("2026-12-18");
  console.log("  12/18:", JSON.stringify(d18));
  check(d18.end === "01:00" && d18.breaks.some((x) => x.s === "00:20" && x.e === "01:00"), "퇴근 01:00, 퇴근 직전 00:20–01:00 휴게 추가");
  check(d18.edits?.[0]?.what === "퇴근 01:00 · 휴게 40분 추가", "수정 기록에 남음");
  check(/퇴근 01:00 기록했습니다/.test(await p.innerText("#toast")), "알림: 퇴근 기록");

  // 3. 오늘(12/19) 출근 → 되돌리기
  await p.waitForSelector("#startNow"); await p.click("#startNow"); await sleep(300);
  check((await doc("2026-12-19")).start === "01:00", "오늘 출근 01:00");
  await p.click("#toastUndo"); await sleep(400);
  check(!(await doc("2026-12-19")).start, "출근 되돌리기");

  // 4. 12/16 퇴근 누락 넣기: 마지막 기록을 넣어 두고, 이유를 묻고, 수정 기록에 남김
  await p.click("#missedFill"); await p.waitForSelector("#endSheet"); await sleep(300);
  check(/12\/16\(수\) 퇴근을 넣습니다/.test(await p.innerText("#endSheet")), "누락 날 근무 확정");
  check(/19:05/.test(await p.innerText("#endTime")), "퇴근 칸에 마지막 기록 19:05");
  check(await p.isVisible("#endNote"), "늦게 넣으므로 이유 칸");
  await p.fill("#endNote", "퇴근 버튼을 깜빡함");
  await p.click("#endConfirm"); await p.waitForSelector("#endSheet", { state: "detached" }); await sleep(300);
  const d16 = await doc("2026-12-16");
  console.log("  12/16:", JSON.stringify(d16));
  check(d16.end === "19:05" && d16.edits?.[0]?.reason === "퇴근 버튼을 깜빡함" && d16.edits[0].late, "퇴근 19:05 · 이유와 늦게 입력 표시 저장");
  check(!(await p.isVisible("#missed")), "누락 안내 사라짐");
  // 11:05 근무 = 08:00–19:05 − 휴게 60(기본 휴게가 법정과 같음, 추가 없음)
  check(!d16.breaks || !d16.breaks.length, "기본 휴게 60분이 법정 휴게를 채워서 휴게를 추가하지 않음");

  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); console.error("page errors:", JSON.stringify(globalThis.__errs || [])); process.exit(1); });
