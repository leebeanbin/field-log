// 휴게 예약(v45): 예약 시각이 되면 휴게로 세고, 예약이 걸려 있다는 표시가 늘 보이며, 언제든 바꿀 수 있다
// (오늘만 / 오늘부터 계속 / 끄기). 지난 날의 근무 시간은 예약을 바꿔도 그대로.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 22, 11, 50, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60, breakPlans: [{ from: "2026-12-22", list: [{ s: "12:00", e: "13:00" }, { s: "19:00", e: "20:00" }] }] });
    window.__db.seed("days/2026-12-21", { start: "08:00", end: "17:00", breaks: [] });
    window.__db.seed("days/2026-12-22", { start: "08:00", breaks: [] });
  });
  await sleep(700);
  const txt = (sel) => p.locator(sel).first().innerText().catch(() => "");
  const store = (k) => p.evaluate((k) => window.__store.get(k), k);

  // 1. 예약이 걸려 있다는 표시가 늘 보임(독), 다음 예약 시각까지
  check(/휴게 예약 12:00–13:00 · 19:00–20:00 · 다음 12:00/.test(await txt("#planChip")), "독에 휴게 예약 표시: 12:00–13:00 · 19:00–20:00 · 다음 12:00");
  check(/근무/.test(await txt("#wSub")), "11:50은 근무 중");

  // 2. 12:00이 되면 기록 없이도 휴게(예약)로
  await p.clock.runFor(16 * 60 * 1000); await sleep(400);
  check(/휴게/.test(await txt("#wHours")) && /예약/.test(await txt("#wSub")), "12:06 → 휴게 중(예약), 근무 시간 멈춤");
  check(/예약 휴게 중 · 12:00–13:00/.test(await txt("#planChip")), "표시가 '예약 휴게 중'으로 바뀜");
  check(((await store("days/2026-12-22")).breaks || []).length === 0, "예약은 기록을 쓰지 않음(계산으로만)");

  // 3. 언제든 수정(화면에서): 저녁 예약을 지우고 '오늘만' 저장 → 오늘은 점심만, 출장 예약은 그대로
  await p.click("#planChip"); await p.waitForSelector("#planSheet");
  check(await p.locator("#planSheet input[value=keep]").isChecked(), "기본 범위는 '오늘부터 계속'");
  await p.click("#plDel1"); await p.check("#planSheet input[value=today]"); await p.click("#planSave"); await sleep(600);
  check(JSON.stringify((await store("days/2026-12-22")).breakPlan) === JSON.stringify([{ s: "12:00", e: "13:00" }]), "오늘만: 이날 문서에 점심 예약만");
  check((await store("config/trip")).breakPlans[0].list.length === 2, "출장 예약(점심·저녁)은 그대로");
  check(/12:00–13:00/.test(await txt("#planChip")) && !/19:00/.test(await txt("#planChip")), "표시도 오늘 예약(점심만)으로");

  // 4. 예약 휴게를 일찍 끝내면 그 시각까지만 휴게로 기록
  await p.clock.runFor(30 * 60 * 1000); await sleep(400);
  check(/휴게/.test(await txt("#wHours")), "12:36 → 아직 예약 휴게 중");
  await p.click("#breakEndNow"); await sleep(500);
  const d22 = await store("days/2026-12-22");
  check(JSON.stringify(d22.breaks) === JSON.stringify([{ s: "12:00", e: "12:36" }]), "휴게 끝 → 12:00–12:36으로 기록, 남은 예약 창은 쓰지 않음");
  check(/근무/.test(await txt("#wSub")), "다시 근무");

  // 5. 예약 시트로 오늘부터 계속 끄기 → 출장 설정에 오늘부터의 이력이 쌓이고, 어제(예약 전)는 그대로
  await p.click("#planChip"); await p.waitForSelector("#planSheet");
  await p.check("#planSheet input[value=keep]");
  await p.click("#planOff"); await sleep(600);
  const cfg = await store("config/trip");
  check(cfg.breakPlans.length === 1 && cfg.breakPlans[0].from === "2026-12-22" && cfg.breakPlans[0].list.length === 0, "끄기(오늘부터 계속): 오늘부터 빈 예약으로 대체");
  check((await store("days/2026-12-22")).breakPlan === null, "오늘만 예약도 함께 지움");
  check(!(await p.locator("#planChip").count()), "예약이 없으면 독의 표시가 사라짐");

  // 6. 다시 걸기: 근무 기록 시트에서 '휴게 예약 없음 · 예약하기' → 추가 → 저장
  await p.click("#heroMore"); await p.waitForSelector("#planChipCard");
  check(/휴게 예약 없음/.test(await txt("#planChipCard")), "근무 기록에 '휴게 예약 없음 · 예약하기'");
  await p.click("#planChipCard"); await p.waitForSelector("#planSheet");
  await p.click("#planAdd"); await p.click("#planAdd");
  await p.click("#planSave"); await sleep(600);
  const cfg2 = await store("config/trip");
  check(JSON.stringify(cfg2.breakPlans.at(-1).list) === JSON.stringify([{ s: "12:00", e: "13:00" }, { s: "19:00", e: "20:00" }]), "추가 두 번 → 12:00–13:00, 19:00–20:00 저장");
  check(/휴게 예약 12:00–13:00 · 19:00–20:00 · 다음 19:00/.test(await txt("#planChip")), "독에 다시 표시, 다음 19:00");

  // 7. 기간 예약 (v65): 오늘~12/24만 점심 하나, 그 뒤로는 원래 예약(점심·저녁)으로
  await p.click("#planChip"); await p.waitForSelector("#planSheet");
  await p.click("#plDel1"); await p.check("#planSheet input[value=range]");
  check(await p.locator("#planTo").inputValue() === "2026-12-28", "기간 끝 기본값: 일주일 뒤(12/28)");
  await p.fill("#planTo", "2026-12-24"); await p.click("#planSave"); await sleep(600);
  const cfg3 = await store("config/trip"), last = cfg3.breakPlans.at(-1);
  check(last.from === "2026-12-22" && last.to === "2026-12-24" && last.list.length === 1, "기간 예약 저장: 12/22~12/24, 점심 하나");
  check(cfg3.breakPlans.some((x) => !x.to && x.from === "2026-12-22" && x.list.length === 2), "계속 예약(점심·저녁)은 그대로 남음");
  check(/12:00–13:00/.test(await txt("#planChip")) && !/19:00/.test(await txt("#planChip")), "오늘은 기간 예약(점심만)");
  await p.click("#planChip"); await p.waitForSelector("#planSheet");
  check(await p.locator("#planSheet input[value=range]").isChecked() && await p.locator("#planTo").inputValue() === "2026-12-24", "다시 열면 '기간'과 끝나는 날이 그대로");
  check(/12\/22.*~12\/24.*기간/.test(await txt("#planSheet")), "시트 설명에 지금 기간 예약");
  await p.keyboard.press("Escape"); await sleep(300);
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
