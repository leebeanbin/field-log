// 분석 탭·수집 범위 변경·현장 메모·오늘 한눈에(v46): 오늘 → 활동 → 경비 → 분석으로 한 번에 넘어가고,
// 범위 변경은 이슈와 다르게 보이며 분석에 모이고, 현장 메모는 관련 영수증과 일일 보고에 붙는다.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 21, 15, 0, 0) });
  // 분석 구역은 휴대폰에서 접혀 시작합니다(test33). 여기서는 내용을 보므로 모두 펼쳐 둔 기기로.
  await p.addInitScript(() => { try { localStorage.setItem("anOpen", JSON.stringify({ anDayT: true, anScopeT: true })); } catch {} });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    const S = (k, v) => window.__db.seed(k, v);
    S("config/trip", { name: "데모 출장", people: 3, perPerson: 80, goalHours: 80, goalDate: "2026-12-30", goalPrior: 600 });
    for (const [d, c] of [["2026-12-19", 380], ["2026-12-20", 300], ["2026-12-21", 210]]) S("days/" + d, { start: "08:00", end: d === "2026-12-21" ? "" : "18:00", collect: c, log: "작업" });
    S("receipts/r1", { date: "2026-12-21", time: "08:16", category: "교통", vendor: "Uber", cents: 1537, purpose: "출퇴근" });
    S("receipts/r2", { date: "2026-12-21", time: "08:30", category: "교통", vendor: "Uber", cents: 1726, purpose: "출퇴근" });
    S("issues/i1", { date: "2026-12-21", time: "10:00", endDate: "2026-12-21", endTime: "10:40", kind: "자재·장비", text: "장비 점검", updates: [] });
  });
  await sleep(800);
  const store = (k) => p.evaluate((k) => window.__store.get(k), k);
  const txt = (s) => p.locator(s).first().innerText().catch(() => "");

  // 1. 오늘 한눈에: 활동·경비·분석이 한 줄씩, 누르면 그 탭으로
  check(/이슈 1건 · 모두 해결/.test(await txt("#flow-act")) && /영수증 2건 · 모두 \$32\.63/.test(await txt("#flow-money")) && /수집 3시간 30분/.test(await txt("#flow-analysis")) && /40분/.test(await txt("#flow-act")), "오늘 한눈에: 타임라인·경비·수집 줄마다 대표 숫자");
  await p.click("#flow-money"); await sleep(300);
  check(await p.locator("#tab-money").count() === 1 && await p.getAttribute('[data-tab="act"]', "aria-current") === "page", "경비 줄 → 기록 탭의 경비 보기");
  await p.click('[data-tab="day"]'); await sleep(200);

  // 2. 현장 메모: 두 번째 출근 Uber의 이유를 남기고 영수증에 연결
  await p.click("#addBtn"); await p.click("#noteBtn"); await p.waitForSelector("#noteSheet");
  await p.fill("#ntText", "동료 지각으로 출근 Uber를 한 번 더 부름");
  await p.locator("#noteSheet label", { hasText: "08:30" }).locator("input").check();
  await p.click("#ntSave"); await sleep(500);
  const notes = (await store("days/2026-12-21")).notes;
  check(notes.length === 1 && JSON.stringify(notes[0].refs) === '["r2"]' && notes[0].t === "15:00", "현장 메모 저장: 시각 15:00, 관련 영수증 r2");
  check(/현장 메모 1건/.test(await txt("#flow-act")), "오늘 한눈에 활동 줄에 현장 메모 1건");
  await p.click('[data-tab="act"]').then(() => p.evaluate(() => window.__recView("money"))); await sleep(300);
  check(/현장 메모 1/.test(await txt("#rideToggle")), "접힌 한도 밖 경비 묶음 제목에 '현장 메모 1'");
  await p.click("#rideToggle"); await sleep(200);
  check(/현장 메모: 동료 지각/.test(await txt("#tab-money")), "펼치면 08:30 Uber에 현장 메모 내용");
  await p.click('[data-tab="report"]'); await sleep(300);
  const daily = await txt("#tab-report");
  check(/■ 현장 메모\n- 15:00 동료 지각으로 출근 Uber를 한 번 더 부름 \(관련: 08:30 Uber \$17\.26\)/.test(daily), "일일 보고에 현장 메모와 관련 영수증");

  // 3. 수집 범위 변경: 이슈와 다른 모양, 이슈 시간에 안 들어감
  await p.click("#addBtn"); await p.click("#changeBtn"); await p.waitForSelector("#changeSheet");
  await p.fill("#chScenario", "박스");
  await p.click('#chItems button[data-v="영상"]'); await p.click('#chKinds button[data-v="제외"]');
  await p.click("#chSave"); await sleep(500);
  const ch = await p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith("changes/")).map(([, v]) => v));
  check(ch.length === 1 && ch[0].scenario === "박스" && ch[0].item === "영상" && ch[0].change === "제외" && ch[0].status === "요청" && ch[0].from === "고객", "범위 변경 저장: 박스 · 영상 제외 · 고객 요청");
  await p.click('[data-tab="act"]').then(() => p.evaluate(() => window.__recView("timeline"))); await sleep(300);
  check(/수집 범위 변경 · 고객/.test(await txt("#timeline .crow")) && /박스 · 영상 제외/.test(await txt("#timeline .crow")), "활동 타임라인에 범위 변경(별도 모양)");
  check(await p.locator("#timeline .nrow").count() === 1, "활동 타임라인에 현장 메모");
  await p.click('[data-tab="report"]'); await sleep(300);
  check(/■ 수집 범위 변경\n- 박스 · 영상 제외 · 고객 요청/.test(await txt("#tab-report")), "일일 보고에 범위 변경");

  // 4. 분석 탭: 번호 붙은 섹션, 누적 그래프에 변경 표시, 지금 범위, 이슈 시간은 그대로
  await p.click('[data-tab="analysis"]'); await sleep(400);
  check(await p.locator("#tab-analysis section").count() >= 6, "분석: 01~06 섹션");
  check(await p.locator("#cumChart .cmark").count() === 1, "누적 그래프에 범위 변경 표시 ①");
  check(/박스/.test(await txt("#scopeNow")) && /영상 제외/.test(await txt("#scopeNow")), "지금 수집 범위: 박스 · 영상 제외");
  check(/40분/.test(await txt("#anIssue")), "이슈 시간 0:40 (범위 변경은 안 들어감)");
  await p.evaluate(() => window.__db.seed("issues/slow", { date: "2026-12-21", time: "09:00", endTime: "", blocking: false, kind: "자재·장비", text: "컨베이어 고장으로 셋업 시간 2배", updates: [] }));
  await sleep(400);
  check(/이슈 전후 수집률/.test(await txt("#anSlow")) && /컨베이어 고장/.test(await txt("#anSlow")) && /40분/.test(await txt("#anIssue")), "멈추지 않은 이슈는 '이슈 전후 수집률'으로, 이슈 시간은 그대로");
  await p.locator("#scopeLog .crow").first().click(); await p.waitForSelector("#changeSheet");
  await p.click('#chStatus button[data-v="수용"]'); await p.click("#chSave"); await sleep(500);
  check(/수용/.test(await txt("#scopeLog")), "이력에서 눌러 상태를 수용으로");

  // 5. 홈의 목표 카드 → 분석 탭
  await p.click('[data-tab="day"]'); await sleep(200);
  await p.click("#goalCard button"); await sleep(400);
  check(await p.locator("#tab-analysis #gsPast").count() === 1, "목표 카드 → 분석 탭(날짜별 표)");
  const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(!over, "가로 넘침 없음");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
