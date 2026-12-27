// 보기 필터(v47.1): 타임라인은 종류·이슈 상태·이슈 분류로, 경비 목록은 분류·결제자·표시로 원하는 것만 본다.
// 그룹 안은 '또는', 그룹끼리는 '그리고', 칩마다 건수, 이 기기에 기억, 맞는 것이 없으면 필터 지우기.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 21, 15, 0, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    const S = (k, v) => window.__db.seed(k, v);
    S("config/trip", { name: "데모 출장", people: 3, perPerson: 80, members: ["가", "나"] });
    S("days/2026-12-21", { start: "08:00", notes: [{ t: "08:40", text: "지각으로 한 번 더", refs: ["r2"] }] });
    S("receipts/r1", { date: "2026-12-21", time: "08:16", category: "교통", vendor: "Uber", cents: 1537, purpose: "출퇴근", payer: "가" });
    S("receipts/r2", { date: "2026-12-21", time: "08:30", category: "교통", vendor: "Uber", cents: 1726, purpose: "출퇴근", payer: "나", gmailId: "g1" });
    S("receipts/r3", { date: "2026-12-21", time: "12:30", category: "식비", vendor: "Panera", cents: 4120, payer: "가" });
    S("issues/i1", { date: "2026-12-21", time: "10:00", endDate: "2026-12-21", endTime: "10:40", kind: "자재·장비", text: "장비 점검", updates: [] });
    S("issues/i2", { date: "2026-12-21", time: "11:00", endTime: "", kind: "안전", text: "안전 교육 대기", updates: [] });
    S("issues/i3", { date: "2026-12-20", time: "16:00", endTime: "", kind: "자재·장비", text: "컨베이어 고장", blocking: false, updates: [] });
  });
  await sleep(800);
  const rows = () => p.evaluate(() => [...document.querySelectorAll("#tlCard .irow, #tlCard .ti, #tlCard .nrow, #tlCard .crow")].map((e) => e.textContent.trim().slice(0, 14)));
  const n = (s) => p.locator(s).count();
  await p.click('[data-tab="act"]'); await p.evaluate(() => window.__recView("timeline")); await sleep(300);
  check(await n("#tlFilter") === 1, "타임라인 필터 막대");
  check(/영수증3/.test(await p.locator('#tlFilter [data-f="type:영수증"]').textContent()) && /이슈3/.test(await p.locator('#tlFilter [data-f="type:이슈"]').textContent()), "칩마다 건수(이어지는 이슈 포함)");
  await p.click('#tlFilter [data-f="type:이슈"]'); await sleep(200);
  check(await n("#timeline .ti:not(.irow)") === 0 && await n("#timeline .nrow") === 0 && await n("#tlCard .irow") === 3, "이슈만: 오늘 2건 + 이어지는 1건");
  await p.click('#tlFilter [data-f="st:진행 중"]'); await sleep(200);
  check(await n("#tlCard .irow") === 2 && !/장비 점검/.test(await p.locator("#tlCard").textContent()), "그리고 진행 중: 2건");
  await p.click('#tlFilter [data-f="kind:안전"]'); await sleep(200);
  check(await n("#tlCard .irow") === 1 && /안전 교육 대기/.test(await p.locator("#tlCard").textContent()), "그리고 분류 안전: 1건");
  check(/전체 · 1\/7/.test(await p.locator("#tlFilter button").first().textContent()), "'전체' 칩에 1/7");
  await p.click('#tlFilter [data-f="type:현장 메모"]'); await sleep(200);
  check(await n("#tlCard .irow") === 1 && await n("#timeline .nrow") === 0, "현장 메모는 상태·분류 조건에 걸려 안 나옴(그룹끼리 그리고)");
  await p.click('#tlFilter [data-f="st:진행 중"]'); await p.click('#tlFilter [data-f="kind:안전"]'); await sleep(200);
  check(await n("#timeline .nrow") === 1 && await n("#tlCard .irow") === 3, "종류 이슈+현장 메모(또는)");
  // 다시 열어도 기억
  await p.click('[data-tab="day"]'); await sleep(200); await p.click('[data-tab="act"]'); await sleep(300);
  check(await p.getAttribute('#tlFilter [data-f="type:이슈"]', "aria-pressed") === "true" && JSON.parse(await p.evaluate(() => localStorage.getItem("f:timeline"))).type.length === 2, "다른 탭에 갔다 와도 필터 기억(이 기기에 저장)");
  await p.click("#tlFilter button >> nth=0"); await sleep(200);
  check(await n("#timeline .nrow") === 1 && await n("#timeline .ti") >= 3, "'전체'로 되돌림");
  // 경비 목록
  await p.evaluate(() => window.__recView("money")); await sleep(300);
  check(await n("#rcFilter") === 1 && /교통2/.test(await p.locator('#rcFilter [data-f="cat:교통"]').textContent()), "경비 필터: 분류 칩과 건수");
  await p.click('#rcFilter [data-f="payer:나"]'); await sleep(200);
  check(await n("#tab-money .row") === 1 && /1 \/ 3건/.test(await p.locator("#listTitle").locator("..").textContent()), "결제자 나: 1건(접힌 한도 밖 경비도 펼쳐 보임)");
  await p.click('#rcFilter [data-f="payer:나"]'); await p.click('#rcFilter [data-f="mark:메일"]'); await sleep(200);
  check(await n("#tab-money .row") === 1, "표시 메일: 1건");
  await p.click('#rcFilter [data-f="cat:식비"]'); await sleep(200);
  check(await n("#rcNone") === 1, "맞는 것 없음 → 안내");
  await p.click("#rcNone button"); await sleep(200);
  check(await n("#rcNone") === 0 && await p.getAttribute("#rcFilter button >> nth=0", "aria-pressed") === "true", "필터 지우기");
  const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(!over, "가로 넘침 없음");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
