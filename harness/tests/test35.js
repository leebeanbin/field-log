// 일일 보고 자동 초안과 아침 확인 (v65): "퇴근 누름과 동시에 일일 보고를 우선 다 채우고 보고 양식을 완성 … 다음날 아침에
// 알람 같은 것으로 보게 하고 수정 및 피드백 할 수 있게". Claude는 페이지 안의 가짜 답(__sampleText)으로 대신한다.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };

const seed = () => {
  window.__db.seed("config/trip", { name: "테스트 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60 });
  window.__db.seed("days/2026-12-21", { start: "08:00", end: "17:00", log: "로봇 A 수집\n그리퍼 점검", collectLog: [{ t: "16:30", m: 300 }] });
  window.__db.seed("days/2026-12-20", { start: "08:00", end: "17:00", log: "로봇 B 수집" });
  window.__db.seed("reports/d-2026-12-20", { text: "내가 먼저 쓴 보고", source: "edited", base: "" });
  window.__db.seed("receipts/r1", { by: "u_lead", date: "2026-12-21", time: "12:10", category: "식비", vendor: "Taco Bar", cents: 2140, payer: "" });
  window.__db.seed("days/2026-12-22", { start: "08:00", log: "로봇 C 수집" });
};
// 가짜 Claude: 초안 / 전체 고치기 / 고른 부분 고치기를 프롬프트로 가림
const fake = () => {
  window.__sampleText = (p) => {
    if (p.includes("[고칠 부분]")) return "- 로봇 A 수집 완료 (교정)";
    if (p.includes("[요청]")) return "■ 근무\n- 08:00–17:00\n■ 오늘 한 일\n- 로봇 A 수집 완료\n■ 이슈\n- (기록 없음)";
    const day = /2026-12-22|12월 22일|12\/22/.test(p) ? "C" : "A";
    return `■ 근무\n- 08:00–17:00 근무\n■ 오늘 한 일\n- 로봇 ${day} 수집\n- 그리퍼 점검\n■ 이슈\n- (기록 없음)`;
  };
};

(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(fake);
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 22, 8, 30, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs"); await p.evaluate(seed); await sleep(1500);
  const store = (k) => p.evaluate((k) => window.__store.get(k), k);

  // 1. 아침에 앱을 열면, 퇴근한 어제(12/21)의 보고 초안이 없으면 만들어 둠 (Claude 초안)
  const r21 = await store("reports/d-2026-12-21");
  check(r21 && r21.auto === true && r21.source === "claude" && /로봇 A 수집/.test(r21.text) && r21.base, "어제 보고 초안을 자동으로 (Claude 초안, 기록도 함께)");
  check((await store("reports/d-2026-12-20")).text === "내가 먼저 쓴 보고", "이미 쓴 보고는 덮어쓰지 않음");
  check(!(await store("reports/d-2026-12-22")), "아직 퇴근 안 한 오늘은 만들지 않음");

  // 2. 오늘 화면 위에 '보내기 전 확인' 카드 → 열면 보고 탭의 그날 보고
  check(/12\/21.*일일 보고 · 보내기 전 확인/.test(await p.innerText("#morningReport")) && /Claude가 초안/.test(await p.innerText("#morningReport")), "아침: '12/21 일일 보고 · 보내기 전 확인' 카드");
  await p.click("#morningOpen"); await sleep(700);
  check(/로봇 A 수집/.test(await p.inputValue("#d-2026-12-21Text")), "카드 → 보고 탭에서 그날 초안을 바로 고칠 수 있음");

  // 3. Claude로 고치기: 전체
  await p.fill("#d-2026-12-21Ask", "더 짧게, 완료로"); await p.click("#d-2026-12-21AskGo"); await sleep(600);
  const diff = await p.innerText("#d-2026-12-21Diff");
  check(/전체 · \d+줄 바뀜/.test(diff) && /로봇 A 수집 완료/.test(diff), "고친 결과와 바뀐 줄 수를 먼저 보여 줌");
  check(/로봇 A 수집$/m.test(await p.inputValue("#d-2026-12-21Text")), "[이대로 바꾸기] 전에는 보고서가 그대로");
  await p.click("#d-2026-12-21Keep"); await sleep(700);
  let rep = await store("reports/d-2026-12-21");
  check(/로봇 A 수집 완료/.test(rep.text) && rep.revs?.length === 1 && rep.revs[0].ask === "더 짧게, 완료로", "바꾸면 저장되고 요청이 '고친 요청'에 남음");

  // 4. 고른 부분만 고치기
  await p.evaluate(() => { const el = document.getElementById("d-2026-12-21Text"); const s = el.value.indexOf("- 로봇 A 수집 완료"); el.focus(); el.setSelectionRange(s, s + "- 로봇 A 수집 완료".length); });
  await p.fill("#d-2026-12-21Ask", "괄호로 교정 표시");
  await p.evaluate(() => { const el = document.getElementById("d-2026-12-21Text"); const s = el.value.indexOf("- 로봇 A 수집 완료"); el.setSelectionRange(s, s + "- 로봇 A 수집 완료".length); });
  await p.click("#d-2026-12-21AskGo"); await sleep(600);
  check(/고른 부분/.test(await p.innerText("#d-2026-12-21Diff")), "고른 부분만 고침");
  await p.click("#d-2026-12-21Keep"); await sleep(700);
  rep = await store("reports/d-2026-12-21");
  check(/- 로봇 A 수집 완료 \(교정\)/.test(rep.text) && /■ 근무/.test(rep.text) && rep.revs.length === 2, "고른 줄만 바뀌고 나머지는 그대로");
  await p.click("#d-2026-12-21Drop").catch(() => {});

  // 5. 보내면(sentAt) 아침 카드가 사라짐
  await p.evaluate(() => window.__db.seed("reports/d-2026-12-21", { ...window.__store.get("reports/d-2026-12-21"), sentAt: "2026-12-22T09:00:00Z" })); await sleep(500);
  await p.click('[data-tab="day"]'); await sleep(600);
  check(!/12\/21/.test(await p.innerText("#morningReport").catch(() => "")) && /12\/20/.test(await p.innerText("#morningReport")), "보낸 12/21은 사라지고, 아직 안 보낸 12/20이 나옴");
  await p.evaluate(() => window.__db.seed("reports/d-2026-12-20", { ...window.__store.get("reports/d-2026-12-20"), sentAt: "2026-12-22T09:01:00Z" })); await sleep(500);
  check(!(await p.locator("#morningReport").count()), "다 보내면 아침 카드가 없음");

  // 6. 오늘 퇴근하면 그 자리에서 초안을 만듦
  await p.clock.runFor(9 * 3600 * 1000); await sleep(600); // 17:30
  await p.click("#endNow"); await p.waitForSelector("#endSheet"); await sleep(300);
  await p.click("#endConfirm"); await sleep(1500);
  const r22 = await store("reports/d-2026-12-22");
  check(r22 && r22.auto === true && /로봇 C 수집/.test(r22.text), "퇴근을 누르면 오늘 보고 초안이 바로 만들어짐");
  check(/퇴근 \d{2}:\d{2} 기록했습니다/.test(await p.innerText("body")), "퇴근 알림(되돌리기 있는)은 초안 알림에 밀리지 않음");

  // 7. 팀원은 보고를 쓰지 않음 (서버 규칙도 팀장만)
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx2.addInitScript(() => localStorage.setItem("mock:as", "m1")); await ctx2.addInitScript(fake);
  const q = await ctx2.newPage(); q.on("pageerror", (e) => errs.push(e.message));
  await q.clock.install({ time: new Date(2026, 11, 22, 8, 30, 0) });
  await q.goto(BASE); await q.waitForSelector("#tabs"); await q.evaluate(seed); await sleep(1500);
  check(!(await q.evaluate(() => window.__store.get("reports/d-2026-12-21"))) && !(await q.locator("#morningReport").count()), "팀원 앱은 초안을 만들지 않고 아침 카드도 없음");

  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
