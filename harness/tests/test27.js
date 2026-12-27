// 이슈에 대한 현장 메모(v47): 이슈 창에서 원인·조치·영향을 남기고, 이슈↔현장 메모가 양쪽에서 보이고(여러 날 포함),
// 검색은 현장 메모를 그 글과 연결된 이슈로 찾고, 이슈를 그 현장 메모의 글로도 찾는다. 일일 보고에 종류와 관련 이슈.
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
    S("config/trip", { name: "데모 출장", people: 3, perPerson: 80 });
    S("days/2026-12-20", { start: "08:00", end: "18:00", collect: 300, notes: [{ t: "17:00", text: "벨트 모터 과열 흔적", kind: "원인", issues: ["conv"] }] });
    S("days/2026-12-21", { start: "08:00" });
    S("issues/conv", { date: "2026-12-20", time: "16:00", kind: "자재·장비", text: "컨베이어 고장", endTime: "", blocking: false, updates: [] });
    S("issues/i2", { date: "2026-12-21", time: "10:00", endDate: "2026-12-21", endTime: "10:20", kind: "기타", text: "전원 점검", updates: [] });
  });
  await sleep(800);
  const txt = (s) => p.locator(s).first().textContent().catch(() => "");
  await p.click('[data-tab="act"]'); await p.evaluate(() => window.__recView("timeline")); await sleep(300);

  // 1. 전날부터 이어진 이슈에 전날 현장 메모 1건이 붙어 보임
  check(/현장 메모 1/.test(await txt('#tlCard .irow:has-text("컨베이어 고장")')), "이어지는 이슈에 '현장 메모 1'");
  // 2. 이슈 창 → 현장 메모 목록과 추가 버튼
  await p.locator('#tlCard .irow:has-text("컨베이어 고장")').click(); await p.waitForSelector("#isNotes");
  check(/원인/.test(await txt("#isNotes")) && /벨트 모터 과열/.test(await txt("#isNotes")) && /12\/20/.test(await txt("#isNotes")), "이슈 창: 다른 날 현장 메모(원인)까지");
  await p.click("#isNoteAdd"); await p.waitForSelector("#noteSheet");
  check(await p.locator('#ntIssues input[data-id="conv"]').isChecked() && /조치/.test(await txt('#ntKind [aria-pressed="true"], #ntKind [aria-checked="true"]')), "이 이슈로 남기기: 이슈가 골라져 있고 종류는 조치");
  await p.fill("#ntText", "벨트 교체 요청, 역방향 셋업 유지");
  await p.click("#ntSave"); await sleep(500);
  const notes = await p.evaluate(() => window.__store.get("days/2026-12-21").notes);
  check(notes.length === 1 && notes[0].kind === "조치" && JSON.stringify(notes[0].issues) === '["conv"]', "오늘 날짜에 저장: 종류 조치, 이슈 conv");
  // 3. 타임라인의 현장 메모에 이슈 표시, 이슈에는 2건
  check(/컨베이어 고장/.test(await txt("#timeline .nrow")) && /조치/.test(await txt("#timeline .nrow")), "타임라인 현장 메모: 종류와 관련 이슈");
  check(/현장 메모 2/.test(await txt('#tlCard .irow:has-text("컨베이어 고장")')), "이슈에 현장 메모 2건");
  // 4. 검색: 현장 메모를 그 글로, 이슈 이름으로; 이슈를 현장 메모 글로
  await p.keyboard.press("Meta+k"); await p.waitForSelector("#searchSheet");
  await p.fill("#searchQ", "모터");
  await sleep(200);
  check(/현장 메모 1/.test(await txt("#searchCount")) && /이슈 1/.test(await txt("#searchCount")), "'모터' → 현장 메모 1건 + 그 현장 메모가 붙은 이슈 1건");
  await p.fill("#searchQ", "컨베이어"); await sleep(200);
  check(/현장 메모 2/.test(await txt("#searchCount")), "이슈 이름 '컨베이어' → 연결된 현장 메모 2건");
  await p.fill("#searchQ", "ㅂㅌ ㄱㅊ"); await sleep(200);
  check(/현장 메모 1/.test(await txt("#searchCount")), "초성 'ㅂㅌ ㄱㅊ'(벨트 교체)도 찾음");
  await p.locator('#searchSheet .nrow').first().click(); await p.waitForSelector("#noteSheet");
  check((await p.inputValue("#ntText")) === "벨트 교체 요청, 역방향 셋업 유지", "검색 결과 → 그 현장 메모 열림");
  await p.keyboard.press("Escape"); await sleep(300);
  // 5. 일일 보고
  await p.click('[data-tab="report"]'); await sleep(300);
  const rep = await p.evaluate(() => document.querySelector("#tab-report").innerText);
  check(/\[조치\] 벨트 교체 요청, 역방향 셋업 유지 \(관련: 이슈 컨베이어 고장\)/.test(rep), "일일 보고: [조치] … (관련: 이슈 컨베이어 고장)");
  // 6. 중요 표시: 이슈는 창에서 바로 저장, 현장 메모는 저장과 함께. 타임라인 '중요' 필터, 검색 '중요 표시만'(먼저 보임), 보고 ★
  await p.click('[data-tab="act"]'); await p.evaluate(() => window.__recView("timeline")); await sleep(300);
  await p.locator('#tlCard .irow:has-text("전원 점검")').click(); await p.waitForSelector("#isStar");
  await p.click("#isStar"); await sleep(400);
  check((await p.evaluate(() => window.__store.get("issues/i2"))).star === true && await p.getAttribute("#isStar", "aria-pressed") === "true", "이슈 중요 표시: 저장 누르지 않아도 바로 저장");
  await p.keyboard.press("Escape"); await sleep(300);
  check(await p.locator('#tlCard .irow:has-text("전원 점검") .star').count() === 1, "이슈 줄 제목 앞에 별");
  await p.locator("#timeline .nrow").first().click(); await p.waitForSelector("#ntStar");
  await p.click("#ntStar"); await p.click("#ntSave"); await sleep(500);
  check((await p.evaluate(() => window.__store.get("days/2026-12-21").notes[0])).star === true, "현장 메모 중요 표시 저장");
  await p.click('#tlFilter [data-f="mark:중요"]'); await sleep(200);
  check(await p.locator("#tlCard .irow").count() === 1 && await p.locator("#timeline .nrow").count() === 1 && await p.locator("#timeline .ti:not(.irow):not(.nrow)").count() === 0, "타임라인 '중요' 필터: 표시한 이슈 1 + 현장 메모 1만");
  await p.click('#tlFilter [data-f="mark:중요"]'); await sleep(200);
  await p.keyboard.press("Meta+k"); await p.waitForSelector("#searchStar");
  await p.click("#searchStar"); await sleep(200);
  check(/이슈 1/.test(await txt("#searchCount")) && /현장 메모 1/.test(await txt("#searchCount")), "검색 '중요 표시만': 이슈 1 · 현장 메모 1");
  await p.click("#searchStar"); await p.fill("#searchQ", "점검"); await sleep(200);
  check(/전원 점검/.test(await p.locator("#searchSheet .irow").first().textContent()), "중요 표시한 것이 결과 맨 위");
  await p.keyboard.press("Escape"); await sleep(300);
  await p.click('[data-tab="report"]'); await sleep(300);
  check(/- ★ 10:00~10:20/.test(await p.evaluate(() => document.querySelector("#tab-report").innerText)), "일일 보고에 ★");

  // 6. 키 입력마다 다시 만들지 않음: 200건 기록에서도 한 글자 반응이 빠름
  await p.evaluate(() => { for (let i = 0; i < 200; i++) window.__db.seed("issues/b" + i, { date: "2026-12-19", time: "09:00", endTime: "09:10", kind: "기타", text: "부하 " + i, updates: [] }); });
  await sleep(500);
  await p.keyboard.press("Meta+k"); await p.waitForSelector("#searchQ");
  const ms = await p.evaluate(async () => { const el = document.querySelector("#searchQ"), set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; const t0 = performance.now(); for (const v of ["부", "부하", "부하 1", "부하 19"]) { set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); await new Promise((r) => requestAnimationFrame(r)); } return performance.now() - t0; });
  console.log("   4글자 입력:", Math.round(ms), "ms");
  check(ms < 800, "200건+에서 4번 입력이 0.8초 안에");
  const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(!over, "가로 넘침 없음");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
