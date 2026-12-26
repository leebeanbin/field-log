// 좌우로 넘기기(v47): 본문을 손가락이나 트랙패드 두 손가락으로 옆으로 밀면 오늘 → 기록·타임라인 → 기록·경비 → 분석 → 보고로 넘어가고, 제목·날짜 줄을 밀면
// 날짜가 바뀐다. 끝 탭에서는 더 넘어가지 않고, 옆으로 스크롤되는 표 위에서는 표가 먼저 움직인다.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 21, 15, 0, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    const S = (k, v) => window.__db.seed(k, v);
    S("config/trip", { name: "데모 출장", people: 3, perPerson: 80, goalHours: 80, goalDate: "2026-12-30" });
    for (const d of ["2026-12-20", "2026-12-21"]) S("days/" + d, { start: "08:00", end: d === "2026-12-21" ? "" : "18:00", collect: 300 });
    S("receipts/r1", { date: "2026-12-21", time: "08:16", category: "교통", vendor: "Uber", cents: 1537, purpose: "출퇴근" });
    S("issues/i1", { date: "2026-12-21", time: "10:00", endDate: "2026-12-21", endTime: "10:40", kind: "자재·장비", text: "장비 점검", updates: [] });
  });
  await sleep(600);
  // The page: the bottom tab, and for 기록 which view (act = 타임라인, money = 경비).
  const cur = async () => { const t = await p.getAttribute('[data-tab][aria-current="page"]', "data-tab"); return t === "act" && (await p.getAttribute("#viewMoney", "aria-pressed")) === "true" ? "money" : t; };
  const sel = () => p.getAttribute('.dchip[aria-pressed="true"]', "data-date");
  const touch = (sel, dx, steps = 6) => p.evaluate(([sel, dx, steps]) => {
    const el = document.querySelector(sel);
    const mk = (x) => new Touch({ identifier: 1, target: el, clientX: x, clientY: 420 });
    el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [mk(200)], changedTouches: [mk(200)] }));
    for (let i = 1; i <= steps; i++) el.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, touches: [mk(200 + dx * i / steps)], changedTouches: [mk(200 + dx * i / steps)] }));
    el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [mk(200 + dx)] }));
  }, [sel, dx, steps]);
  // A two-finger trackpad swipe: a run of wheel events with deltaX, then momentum that must not turn a second tab.
  const pad = async (dx, n = 12) => { await p.mouse.move(200, 500); for (let i = 0; i < n; i++) { await p.mouse.wheel(dx, 0); await sleep(16); } await sleep(300); };

  check(await cur() === "day", "처음은 오늘 탭");
  // 손가락: 왼쪽으로 밀면 다음 탭, 따라오는 동안 화면이 움직인다
  await p.evaluate(() => {
    const el = document.querySelector("#tab-day"), mk = (x) => new Touch({ identifier: 1, target: el, clientX: x, clientY: 420 });
    el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [mk(300)], changedTouches: [mk(300)] }));
    el.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, touches: [mk(240)], changedTouches: [mk(240)] }));
    el.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, touches: [mk(200)], changedTouches: [mk(200)] }));
  });
  check(/translateX\(-100px\)/.test(await p.evaluate(() => document.querySelector("#pager").style.transform)), "미는 동안 화면이 손가락을 따라옴");
  await p.evaluate(() => { const el = document.querySelector("#tab-day"), t = new Touch({ identifier: 1, target: el, clientX: 200, clientY: 420 }); el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [t] })); });
  await sleep(400);
  check(await cur() === "act" && await p.locator("#tab-act").count() === 1, "왼쪽으로 밀기 → 기록 탭(타임라인)");
  check(await sel() === "2026-12-21", "본문을 밀어도 날짜는 그대로");
  check(await p.locator("#dayStrip").count() === 1 && /근무 08:00~지금/.test(await p.getAttribute("#dayStrip", "aria-label")), "타임라인 위 하루 막대(근무·휴게·이슈·영수증·지금)");
  // Groups stay by the hour; a group of one shows no "N시" header (its row already starts with the time), so read the labels.
  { const gl = await p.$$eval("#timeline .tl-group", (els) => els.map((e) => e.getAttribute("aria-label")).join(" | "));
    check(/(^|\D)8시/.test(gl) && /10시/.test(gl), "타임라인은 시간대별 묶음 — " + gl); }
  await touch("#tab-act", 160); await sleep(400);
  check(await cur() === "day", "오른쪽으로 밀기 → 오늘 탭");
  await touch("#tab-day", 160); await sleep(400);
  check(await cur() === "report", "오늘에서 더 오른쪽으로 밀면 보고(돌아감)");
  await touch("#tab-report", -160); await sleep(400);
  check(await cur() === "day", "보고에서 왼쪽으로 밀면 다시 오늘");
  check(await p.evaluate(() => document.querySelector("#pager").style.transform === ""), "넘긴 뒤 제자리");
  await touch("#tab-day", 30); await sleep(300);
  check(await cur() === "day", "짧게 밀면 그대로");

  // 트랙패드: 한 번 쓸면 한 탭(관성으로 두 탭 넘어가지 않음)
  await pad(30); check(await cur() === "act", "트랙패드 왼쪽 쓸기 → 기록·타임라인");
  await pad(30); check(await cur() === "money" && await p.locator("#tab-money").count() === 1, "다시 쓸기 → 기록·경비");
  await pad(30); check(await cur() === "analysis", "다시 쓸기 → 분석");
  await pad(-30); check(await cur() === "money", "반대로 쓸기 → 기록·경비");
  await pad(4, 3); check(await cur() === "money", "살짝 쓸면 그대로");
  await pad(30); await pad(30); check(await cur() === "report", "→ 분석 → 보고");
  await pad(30); check(await cur() === "day", "보고 다음은 오늘(끝없이)");
  await pad(-30); check(await cur() === "report", "오늘 앞은 보고");
  check(await p.locator('[data-tab="report"][aria-current="page"] .tab-pill.bg-tonal').count() === 1, "지금 탭의 아이콘 뒤에 알약 표시");
  check(await p.locator("#tabs [data-tab]").count() === 4, "하단 탭 4개: 오늘·기록·분석·보고");
  // 탭을 눌러도 같은 방향으로 미끄러져 들어옴
  await p.click('[data-tab="analysis"]'); await sleep(20);
  check(/transform/.test(await p.evaluate(() => document.querySelector("#pager").style.transition)), "탭을 눌러도 미끄러져 들어옴");
  await sleep(400);
  // 검색 단축키
  await p.keyboard.press("Meta+k"); await sleep(300);
  check(await p.locator("#searchSheet, [role=dialog]").count() > 0, "⌘K → 검색 창");
  await p.keyboard.press("Escape"); await sleep(300);
  await p.keyboard.press("Control+k"); await sleep(300);
  check(await p.locator("[role=dialog]").count() > 0, "Ctrl+K → 검색 창");
  await p.keyboard.press("Escape"); await sleep(300);
  await p.keyboard.press("/"); await sleep(300);
  check(await p.locator("[role=dialog]").count() > 0, "/ → 검색 창");
  await p.keyboard.press("Escape"); await sleep(300);
  await p.click('[data-tab="day"]'); await sleep(300);
  // 세로 스크롤은 그대로
  await p.mouse.move(200, 500); await p.mouse.wheel(0, 400); await sleep(300);
  check(await cur() === "day", "세로 스크롤로는 탭이 안 바뀜");

  // 제목·날짜 줄을 밀면 날짜
  await touch("#dayHead", 160); await sleep(300);
  check(await sel() === "2026-12-20" && await cur() === "day", "제목 줄 오른쪽으로 밀기 → 전날, 탭은 그대로");

  // 대화상자 안에서는 넘기지 않음
  await p.click("#addBtn"); await sleep(250);
  await pad(30); check(await cur() === "day", "대화상자가 열려 있으면 트랙패드로 안 넘어감");
  await p.keyboard.press("Escape"); await sleep(250);

  // 창은 미끄러져 내려가며 닫힘(움직임 줄이기면 바로)
  await p.click("#addBtn"); await sleep(400);
  await p.keyboard.press("Escape"); await sleep(40);
  check(await p.locator("#quickSheet.sheet-out").count() === 1, "닫을 때: 내려가는 동작 중");
  await sleep(300);
  check(await p.locator("#quickSheet").count() === 0, "동작 뒤 닫힘");
  await p.evaluate(() => { document.documentElement.dataset.motion = "reduce"; });
  await p.click("#addBtn"); await sleep(300); await p.keyboard.press("Escape"); await sleep(30);
  check(await p.locator("#quickSheet").count() === 0, "움직임 줄이기: 바로 닫힘");
  await p.evaluate(() => { delete document.documentElement.dataset.motion; });
  // 컴퓨터 화면: 왼쪽 탐색 레일, 아래 가운데 근무 카드, 오늘은 두 칸
  await p.setViewportSize({ width: 1280, height: 860 }); await sleep(300);
  const desk = await p.evaluate(() => { const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const t = r("#tabs"), d = r("#dock"), g = r(".d-goal"), f = r(".d-flow");
    return { rail: t && t.left === 0 && t.width < 120 && t.height > 600, dock: d && d.bottom <= innerHeight && d.width < 600 && Math.abs((d.left + d.right) / 2 - (t.right + innerWidth) / 2) < 4,
      cols: !!(g && f && f.left > g.right - 1), wide: document.documentElement.scrollWidth > innerWidth }; });
  check(desk.rail, "컴퓨터: 왼쪽 탐색 레일"); check(desk.dock, "컴퓨터: 근무 카드는 본문 아래 가운데");
  check(desk.cols, "컴퓨터: 오늘 화면 두 칸"); check(!desk.wide, "컴퓨터: 가로 넘침 없음");
  await p.setViewportSize({ width: 393, height: 852 }); await sleep(300);
  const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(!over, "가로 넘침 없음");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
