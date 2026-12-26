// 기간 보고: 보고 탭의 기간 보고에서 기간을 고르면 요약·수집·이슈·보고서가 그 기간의 기록만으로 바뀌는지.
// 빠른 선택(어제, 최근 3일)과 날짜 직접 입력, 시작이 끝보다 늦을 때의 보정, 전체로 돌아가기를 확인.
// The clock is fixed at 2026-12-19 (Sat) 14:00 local time.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const fs = require("fs"); const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date(2026, 11, 19, 14, 0, 0) });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60 });
    window.__db.seed("days/2026-12-15", { start: "09:00", end: "18:00", collect: 120, log: "첫날 설치" });
    window.__db.seed("days/2026-12-16", { start: "09:00", end: "18:00", collect: 240, log: "구역 A 수집" });
    window.__db.seed("days/2026-12-17", { start: "09:00", end: "18:00", collect: 300, log: "구역 B 수집" });
    window.__db.seed("days/2026-12-18", { start: "09:00", end: "18:00", collect: 360, log: "구역 C 수집" });
    window.__db.seed("issues/a", { date: "2026-12-15", time: "10:00", endTime: "11:00", kind: "기타", text: "첫날 이슈" });
    window.__db.seed("issues/b", { date: "2026-12-17", time: "12:00", endTime: "12:30", kind: "자재·장비", text: "부품 대기" });
  });
  await sleep(700);
  await p.locator('[data-tab="report"]').click(); await p.locator('#rMode button[data-v="기간 보고"]').click(); await sleep(300);
  const sec = async (v) => { await p.click(`#rSec button[data-v="${v}"]`); await sleep(250); };
  const desc = () => p.innerText("#rRange");
  await sec("보고서");
  const text = () => p.innerText("#tripPreview, [id^='p-'][id$='Preview']");

  // 전체
  check(/출장 전체/.test(await desc()), "처음은 출장 전체");
  let t = await text(); check(/12\/15/.test(t) && /첫날 이슈/.test(t) && /이슈 2건/.test(t), "전체 보고서에 모든 날과 이슈");

  // 어제
  await p.click('#rPreset button[data-v="어제"]'); await sleep(300);
  t = await text(); console.log("   어제:", t.split("\n")[0]);
  check(/^\[기간 보고\] 12\/18\(금\) ·/.test(t) && /구역 C/.test(t) && !/구역 B/.test(t) && /이슈 없음/.test(t), "어제만: 12/18 기록만, 이슈 없음");
  check(/수집 6시간/.test(t), "어제 수집 6:00");

  // 최근 3일 = 12/17~12/19
  await p.click('#rPreset button[data-v="최근 3일"]'); await sleep(300);
  t = await text(); console.log("   최근 3일:", t.split("\n")[0]);
  check(/12\/17\(목\) ~ 12\/19\(토\)/.test(t) && /부품 대기/.test(t) && !/첫날 이슈/.test(t) && !/구역 A/.test(t), "최근 3일: 12/17 이슈만, 12/16 빠짐");
  check(/수집 11시간/.test(t), "최근 3일 수집 5:00 + 6:00");

  // 직접: 시작을 끝보다 늦게 → 하루로 맞춤
  await p.click('#rPreset button[data-v="직접"]'); await sleep(200);
  await p.fill("#rFrom", "2026-12-16"); await sleep(200); await p.fill("#rTo", "2026-12-16"); await sleep(300);
  t = await text(); check(/^\[기간 보고\] 12\/16\(수\) ·/.test(t) && /구역 A/.test(t), "직접 고른 12/16 하루");
  await p.fill("#rTo", "2026-12-17"); await sleep(200); await p.fill("#rFrom", "2026-12-18"); await sleep(300);
  check(await p.inputValue("#rTo") === "2026-12-18", "시작이 끝보다 늦으면 끝을 시작에 맞춤");

  // 요약 카드도 기간 기준
  await sec("요약");
  check(/선택한 기간/.test(await p.innerText("#rTitle")), "요약 제목: 선택한 기간");
  await p.addScriptTag({ content: AXE });
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] } })).violations.map((v) => v.id));
  console.log("axe", JSON.stringify(v)); check(!v.length, "axe 위반 없음");

  // 전체로 돌아가기, 새로 열어도 기간 유지
  await p.click('#rPreset button[data-v="최근 7일"]'); await sleep(300);
  await p.reload(); await p.waitForSelector("#tabs"); await sleep(700);
  await p.locator('[data-tab="report"]').click(); await sleep(300);
  check(/12\/15\(화\) ~ 12\/19\(토\)|12\/13/.test(await desc()), "다시 열어도 고른 기간 유지");
  await p.click('#rPreset button[data-v="전체"]'); await sleep(300);
  check(/출장 전체/.test(await desc()), "전체로 돌아감");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
