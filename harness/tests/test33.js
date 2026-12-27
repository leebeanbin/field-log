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
  await p.click("#breakNow"); await sleep(500); if (await p.locator("#breakGo").count()) { await p.click("#breakGo"); await sleep(300); }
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

  // 자세히 보기: 그래프에 마우스를 올리거나 키보드 ← →로 그 시점의 내용
  check(!(await p.locator("#anVerdict").count()) || /달성|부족|채웠/.test(await p.textContent("#anVerdict")), "요약에 마감 판정");
  if (!(await p.locator("#cumChart").count())) { await p.evaluate(() => { const D = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }; window.__db.seed("days/" + D(1), { start: "09:00", end: "18:00", collect: 240 }); window.__db.seed("days/" + D(2), { start: "09:00", end: "18:00", collect: 200 }); }); await sleep(600); }
  const cum = p.locator("#cumChart").locator("xpath=..");
  await cum.scrollIntoViewIfNeeded(); const cb = await cum.boundingBox();
  await p.mouse.move(cb.x + cb.width * 0.3, cb.y + cb.height / 2); await sleep(250);
  const ct = (await p.locator("#cumTip").textContent().catch(() => "")) || "";
  check(/누적|아직 오지 않은 날/.test(ct) && /\d+월 \d+일/.test(ct), "누적 그래프 위에 날짜별 내용: " + ct.slice(0, 40));
  await p.mouse.move(5, 5); await sleep(150);
  check(!(await p.locator("#cumTip").count()), "마우스가 나가면 닫힘");
  await cum.focus(); await p.keyboard.press("ArrowRight"); await sleep(200);
  check(await p.locator("#cumTip").count() === 1, "키보드 →로도 열림");
  await p.keyboard.press("Escape"); await sleep(150);
  check(!(await p.locator("#cumTip").count()), "Esc로 닫힘");
  await p.click('[data-tab="act"]'); await sleep(600);
  const strip = p.locator("#dayStrip > div").first();
  if (await strip.count()) {
    await strip.scrollIntoViewIfNeeded(); const sb = await strip.boundingBox();
    await p.mouse.move(sb.x + sb.width * 0.5, sb.y + 6); await sleep(250);
    const dt = (await p.locator("#dayTip").textContent().catch(() => "")) || "";
    check(/\d\d:\d\d/.test(dt), "하루 막대 위에 그 시각의 상태: " + dt.slice(0, 40));
  }

  // 현장 문서: 장부에 둔 문서를 보고 › 현장 문서에서 읽고, 관련 이슈 창에서 바로 연다
  await p.evaluate(() => { window.__db.seed("issues/docIss", { date: new Date().toISOString().slice(0, 10), time: "09:00", kind: "자재·장비", text: "벨트 멈춤", blocking: false });
    window.__db.seed("reports/doc-t1", { kind: "doc", title: "트러블슈팅 예시", date: "2026-12-20", text: "## 요약\n- **문제:** 셋업이 오래 걸림\n1. 첫째\n2. 둘째\n<img src=x onerror=alert(1)>", issues: ["docIss"], url: "https://example.com/d" }); });
  await sleep(400);
  await p.click('[data-tab="report"]'); await sleep(300); await p.click('#rMode button[data-v="현장 문서"]'); await sleep(400);
  const dl = p.locator("#docsList");
  check(await dl.locator("h3", { hasText: "요약" }).count() === 1 && await dl.locator("b", { hasText: "문제:" }).count() === 1 && await dl.locator("ol li").count() === 2, "문서 본문을 제목·목록·굵게로 그림");
  check(!(await dl.locator("img").count()) && (await dl.textContent()).includes("<img"), "본문의 태그는 글자로만");
  await dl.locator('button:has-text("벨트 멈춤")').click(); await sleep(400);
  check(await p.locator("#isDocs").count() && (await p.textContent("#isDocs")).includes("트러블슈팅 예시"), "이슈 창 관련 문서에 장부 문서");
  await p.locator('#isDocs button:has-text("트러블슈팅 예시")').click(); await sleep(500);
  check(await p.locator("#doc-doc-t1").isVisible(), "이슈 창에서 누르면 그 문서로");

  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
