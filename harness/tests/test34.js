// 처음 쓰는 팀원 두 명: 팀장이 기여자로 초대한 두 사람이 장부를 처음 열어, 팀원이 하는 일만 해 본다(보고·설정처럼 팀장만
// 쓰는 기능은 빼고). 테스터 이름·글자 크기·화면은 매번 무작위(SEED로 다시 재현). docs/SCENARIOS.md의 시나리오와 같은 순서.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };

// 무작위 테스터 (가상의 이름만)
const SEED = Number(process.env.SEED) || (Date.now() % 100000);
let st = SEED; const rnd = () => ((st = (st * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const FAM = ["최", "한", "오", "윤", "서", "강", "조", "임"], GIV = ["도윤", "서진", "하람", "지우", "태오", "나래", "은솔", "다온"];
const SIZES = [[390, 844], [375, 667], [430, 932]], FONTS = ["", "1.15", "1.3"];
const tester = (k) => ({ k, name: pick(FAM) + pick(GIV), size: pick(SIZES), fs: pick(FONTS) });
const A = tester("m1"); let B = tester("m2"); while (B.name === A.name) B = tester("m2");
console.log(`SEED=${SEED} · 테스터 A ${A.name} ${A.size.join("x")} 글자 ${A.fs || "보통"} · 테스터 B ${B.name} ${B.size.join("x")} 글자 ${B.fs || "보통"}`);

// 팀장이 미리 넣어 둔 것 (by = u_lead) — 테스터 쪽에서 보면 '다른 사람 기록'
const seedLead = () => {
  window.__db.seed("config/trip", { name: "테스트 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60, goalHours: 40, goalDate: "2026-12-26" });
  window.__db.seed("receipts/rLead", { by: "u_lead", date: "2026-12-21", time: "08:10", category: "교통", purpose: "업무 이동", vendor: "Uber", cents: 1520, payer: "" });
  window.__db.seed("issues/iLead", { by: "u_lead", date: "2026-12-21", time: "09:00", endDate: "", endTime: "", blocking: true, kind: "자재·장비", text: "그리퍼 교체 대기", updates: [{ date: "2026-12-21", time: "09:30", text: "팀장: 업체 연락함", by: "u_lead" }] });
};
const open = async (b, t, extra) => {
  const ctx = await b.newContext({ viewport: { width: t.size[0], height: t.size[1] } });
  await ctx.addInitScript(([k, names, fs, extra]) => { try { localStorage.setItem("mock:as", k); localStorage.setItem("mock:names", JSON.stringify(names)); if (fs) localStorage.setItem("a11y", JSON.stringify({ fs })); if (extra) for (const [a, v] of Object.entries(extra)) localStorage.setItem(a, v); } catch {} },
    [t.k, { m1: A.name, m2: B.name }, t.fs, extra || null]);
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 21, 15, 0, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs"); await p.evaluate(seedLead); await sleep(900);
  return { p, errs };
};
const store = (p, k) => p.evaluate((k) => window.__store.get(k), k);
const keys = (p, pre) => p.evaluate((pre) => [...window.__store.keys()].filter((k) => k.startsWith(pre)), pre);
const esc = (p) => p.keyboard.press("Escape").then(() => sleep(400));

(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const all = [];

  // ── 테스터 A: 처음 연다 → 무엇을 하면 되는지 → 영수증 → 남의 영수증 → 이슈 → 남의 이슈에 진행 기록
  { const { p, errs } = await open(b, A); all.push(errs);
    // S1 처음 열기
    check(await p.locator("#teamWelcome").isVisible() && (await p.innerText("#twT")).includes(A.name), "S1 처음 연 팀원에게 이름과 할 일 네 가지");
    // v66: 팀원도 보고 탭이 있지만 보낸 보고를 보기만 (팀장 결정 "팀원은 보고서 완료된거 보기만")
    check(await p.locator("#tabs [data-tab]").count() === 4 && await p.locator('[data-tab="report"]').count() === 1, "S1 하단 탭은 오늘·기록·분석·보고");
    await p.click("#twOk"); await sleep(300);
    check(!(await p.locator("#teamWelcome").count()), "S1 [알겠어요]면 안내는 다시 안 나옴");
    await p.click("#settingsBtn"); await sleep(500);
    check(/팀원/.test(await p.innerText("#myRole")) && !(await p.locator("#setName").count()), "S1 설정은 '나와 팀'(팀원) · 출장 설정 칸 없음");
    await esc(p);
    // S2 영수증 직접 넣기
    await p.click("#addBtn"); await sleep(500);
    check(!(await p.locator("#interimQuick").count()), "S2 ＋ 창에 중간 보고 없음");
    await p.click("#manualQuick"); await sleep(500);
    await p.fill("#fVendor", "Salad Stop"); await p.fill("#fAmount", "21.40");
    await p.click("#fSubmit"); await sleep(700);
    const mineId = (await keys(p, "receipts/")).find((k) => k !== "receipts/rLead");
    check(mineId && (await store(p, mineId)).by === "u_m1", "S2 넣은 영수증에 넣은 사람(u_m1)이 남음");
    // S3 내 영수증은 고칠 수 있고, 팀장 영수증은 볼 수만
    await p.click('[data-tab="act"]'); await sleep(500);
    await p.locator("#timeline button", { hasText: "Salad Stop" }).first().click(); await sleep(600);
    check(await p.locator("#fSubmit").count() && await p.locator("#fDelete").count() && !(await p.locator("#roNote").count()), "S3 내 영수증: 저장·삭제 있음");
    await esc(p);
    await p.locator("#timeline button", { hasText: "Uber" }).first().click(); await sleep(600);
    check(/박기록이 넣은 기록/.test(await p.innerText("#roNote")), "S3 팀장 영수증: 누가 넣었는지 알림");
    check(!(await p.locator("#fSubmit").count()) && !(await p.locator("#fDelete").count()) && await p.locator("#fVendor").isDisabled(), "S3 팀장 영수증: 저장·삭제 없고 칸은 잠김");
    check(/닫기/.test(await p.innerText("#receiptSheet")), "S3 [취소] 대신 [닫기]");
    // S3b 틀린 곳은 넣은 사람에게 고쳐 달라고 남김
    await p.fill("#askAmt", "17.2x"); check(await p.locator("#askSend").isDisabled(), "S3b 맞는 금액이 숫자가 아니면 보낼 수 없음");
    await p.fill("#askAmt", "17.20");
    await p.fill("#askText", "금액이 $17.20입니다"); await p.click("#askSend"); await sleep(700);
    const ask = (await store(p, "receipts/rLead")).ask;
    check(ask?.text === "금액이 $17.20입니다" && ask.by === "u_m1" && ask.cents === 1720 && (await store(p, "receipts/rLead")).cents === 1520, "S3b 고쳐 달라는 요청(맞는 금액 포함)이 남고 금액은 그대로");
    check(!(await p.locator("#receiptSheet").count()), "S3b 남기면 창이 닫힘");
    // S4 이슈 남기기 → 내 이슈는 바로 해결 가능
    await p.click("#addBtn"); await sleep(400); await p.click("#issueBtn"); await sleep(500);
    await p.fill("#isText", "센서 케이블 불량"); await p.click("#isSave"); await sleep(700);
    const myIssue = (await keys(p, "issues/")).find((k) => k !== "issues/iLead");
    check(myIssue && (await store(p, myIssue)).by === "u_m1", "S4 이슈에 넣은 사람이 남음");
    const rows = p.locator("#timeline .resolve");
    check(await rows.count() === 1, "S4 '해결' 버튼은 내 이슈에만 (팀장 이슈엔 없음)");
    // S5 팀장 이슈에 진행 기록만
    await p.locator("#timeline button", { hasText: "그리퍼 교체 대기" }).first().click(); await sleep(600);
    check(/박기록이 넣은 기록/.test(await p.innerText("#roNote")) && await p.locator("#isText").isDisabled() && !(await p.locator("#isDelete").count()), "S5 팀장 이슈: 내용 잠김 · 삭제 없음");
    check(await p.locator("#isUpdates li").count() === 1 && !(await p.locator("#isUpdates button").count()), "S5 남의 이슈: 진행 기록에 [지우기] 없음");
    // 창을 연 사이에 팀장이 메모를 하나 더 남김 → 팀원 저장이 그것을 지우면 안 됨
    await p.evaluate(() => { const d = window.__store.get("issues/iLead"); window.__db.seed("issues/iLead", { ...d, updates: [...d.updates, { date: "2026-12-21", time: "14:50", text: "팀장: 부품 출발", by: "u_lead" }] }); });
    await p.fill("#isFollow", "업체 오후 도착 예정"); await p.click("#isSave"); await sleep(700);
    const li = await store(p, "issues/iLead");
    check(li.text === "그리퍼 교체 대기" && li.by === "u_lead" && li.updates.at(-1)?.text === "업체 오후 도착 예정" && li.updates.at(-1)?.by === "u_m1", "S5 진행 기록만 더해짐(내용·넣은 사람 그대로, 메모엔 u_m1)");
    check(li.updates.length === 3 && li.updates[0].text === "팀장: 업체 연락함" && li.updates[1].text === "팀장: 부품 출발", "S5 서버의 지금 목록에 한 줄만 덧붙임(팀장 메모 둘 다 남음)");
    // S5b 팀장만: 휴게 예약 '계속'·자동 가져오기 켜기·수집 전체 지우기 / 서버 거절은 배너로
    await p.evaluate(() => { window.__db.seed("config/trip", { ...window.__store.get("config/trip"), breakPlans: [{ from: "2026-12-21", list: [{ s: "17:00", e: "17:30" }] }] }); window.__db.seed("days/2026-12-21", { start: "08:30", breaks: [], collectLog: [{ t: "11:00", m: 60 }] }); }); await sleep(600);
    await p.click("#planChip"); await p.waitForSelector("#planSheet");
    check(!(await p.locator('#planSheet input[value="keep"]').count()) && await p.locator('#planSheet input[value="today"]').isChecked() && await p.locator("#planLeadNote").count(), "S5b 휴게 예약: 팀원은 '오늘만'(계속 없음)");
    await p.click("#planSave"); await sleep(600);
    check(Array.isArray((await store(p, "days/2026-12-21")).breakPlan) && (await store(p, "config/trip")).breakPlans[0].list[0].s === "17:00", "S5b 팀원의 휴게 예약은 그날 문서에만(출장 설정 그대로)");
    const refused = await p.evaluate(async () => { try { await (await window.claude.use("db")).doc("config/trip").update({ mailAuto: true }); return false; } catch (e) { return e.code; } });
    check(refused === "invalid_argument", "S5b mock 규칙: 팀원의 config 쓰기는 거절(invalid_argument)");
    await p.click("#addBtn"); await sleep(400); await p.click("#collectQuick"); await sleep(500);
    check(await p.locator("#collectSheet").count() && !(await p.locator("#cClear").count()), "S5b 수집 확인: 팀원에게 [전체 지우기] 없음");
    await esc(p);
    await p.close();
  }

  // ── 테스터 B: 출근을 누르고 → 수집 확인 → 분석은 보기만 → 보고는 보낸 것만 보기
  { const { p, errs } = await open(b, B, { tab: "report", "welcome:member": "1" }); all.push(errs);
    check(await p.getAttribute('[data-tab][aria-current="page"]', "data-tab") === "report" && await p.locator("#sentReports").count() === 1 && !(await p.locator("#rMode").count()),
      "S9 지난번 탭이 보고면 팀원은 '보낸 보고'(보기만)로");
    await p.click('[data-tab="day"]'); await new Promise((r) => setTimeout(r, 300));
    if (await p.locator("#startNow").count()) { await p.click("#startNow"); await sleep(700); }
    const d = await store(p, "days/2026-12-21");
    check(d?.start && d.startBy === "u_m2", "S6 출근을 누르면 누른 사람(u_m2)이 남음");
    await p.click('[data-tab="analysis"]'); await sleep(700);
    check(await p.locator("#anCumT").count() && !(await p.locator("#anGoalSet").count()) && !(await p.locator("#goalSetup2").count()), "S8 분석: 목표 바꾸는 버튼 없음(보기만)");
    // S10 기록에서 지난날을 본 뒤 [오늘] 탭은 오늘로 (2차 테스터 3명이 어제 값을 오늘 것으로 읽음)
    await p.evaluate(() => window.__db.seed("days/2026-12-20", { start: "09:00", end: "18:00" })); await sleep(500);
    await p.click('[data-tab="act"]'); await sleep(400); await p.locator("button", { hasText: "12/20" }).first().click(); await sleep(400);
    await p.click('[data-tab="day"]'); await sleep(500);
    check(/12월 21일/.test(await p.evaluate(() => document.body.innerText)), "S10 [오늘] 탭은 기록에서 고른 날과 상관없이 오늘");
    await p.close();
  }

  // ── 팀원 A가 다시 열었을 때 B가 누른 출근, 팀장이 볼 때 팀원이 넣은 기록
  { const ctxA = await open(b, A, { "welcome:member": "1" }); all.push(ctxA.errs);
    await ctxA.p.evaluate(() => window.__db.seed("days/2026-12-21", { start: "08:40", startBy: "u_m2" })); await sleep(600);
    check(new RegExp(B.name + " 출근").test(await ctxA.p.innerText("#dock")), "S7 다른 팀원이 누른 출근은 막대에 그 사람 이름");
    await ctxA.p.close();
    const L = await open(b, { k: "lead", size: [390, 844], fs: "" }, { tab: "report" }); all.push(L.errs);
    check(await L.p.getAttribute('[data-tab][aria-current="page"]', "data-tab") === "report" && await L.p.locator("#tabs [data-tab]").count() === 4, "팀장: 역할이 오기 전 팀원 상태로 시작해도 지난번 보고 탭이 그대로");
    // 같이 보는 사람의 알림: 이름은 보낸 사람 id(by)로 찾은 프로필 이름, 보낸 쪽이 적은 who는 쓰지 않음
    await L.p.evaluate(() => new BroadcastChannel("mock-room").postMessage({ t: "emit", topic: "intake.saved", data: { who: "가짜팀장", what: "택시 $9.00" }, peer: "other", by: "u_m1" })); await sleep(500);
    const tt = await L.p.locator("#toast").innerText().catch(() => "");
    check(new RegExp(A.name + "님이 영수증을 넣었습니다").test(tt) && !/가짜팀장/.test(tt), "팀장: room 알림 이름은 by의 프로필 이름(who 글자 무시)");
    await L.p.evaluate(() => window.__db.seed("receipts/rM1", { by: "u_m1", date: "2026-12-21", time: "12:15", category: "식비", vendor: "Taco Bar", cents: 2140, payer: "" })); await sleep(600);
    check(await L.p.locator("#tabs [data-tab]").count() === 4, "팀장: 탭 넷(보고 있음)");
    await L.p.click('[data-tab="analysis"]'); await sleep(600);
    check(await L.p.locator("#anGoalSet").count() === 1, "팀장: 분석에 목표 바꾸기 있음");
    await L.p.click('[data-tab="act"]'); await sleep(500);
    check(new RegExp(A.name + " 넣음").test(await L.p.innerText("#timeline")), "팀장: 팀원이 넣은 줄에 '이름 넣음'");
    await L.p.evaluate(() => window.__db.seed("receipts/rAsk", { by: "u_lead", date: "2026-12-21", time: "08:10", category: "교통", purpose: "업무 이동", vendor: "Lyft", cents: 1520, payer: "", ask: { by: "u_m1", text: "금액이 $17.20입니다", at: "" } })); await sleep(600)
    await L.p.click('[data-tab="day"]'); await sleep(500);
    check(/확인할 것/.test(await L.p.innerText("#toCheck")) && /Lyft \$15\.20/.test(await L.p.innerText("#toCheck")), "팀장: 오늘에 '확인할 것' — 요청 온 영수증");
    await L.p.click('[data-tab="act"]'); await sleep(500);;
    check(/고쳐 달라는 요청 있음/.test(await L.p.innerText("#timeline")), "팀장: 요청 있는 영수증 줄에 표시");
    await L.p.locator("#timeline button", { hasText: "Lyft" }).first().click(); await sleep(600);
    check(new RegExp(A.name + "의 요청 · 금액이 \\$17.20").test(await L.p.innerText("#askNote")), "팀장: 영수증 창 위에 누가 무엇을 요청했는지");
    await L.p.click("#askDone"); await sleep(600);
    check(!(await L.p.evaluate(() => window.__store.get("receipts/rAsk"))).ask, "팀장: [처리함]이면 요청이 지워짐");
    await esc(L.p);
    // 맞는 금액이 있는 요청: 팀장이 한 번에 고침
    await L.p.evaluate(() => window.__db.seed("receipts/rAsk2", { by: "u_lead", date: "2026-12-21", time: "08:40", category: "교통", purpose: "업무 이동", vendor: "Waymo", cents: 1100, payer: "", ask: { by: "u_m1", text: "", cents: 1250, at: "2026-12-21T09:00:00Z" } })); await sleep(600);
    await L.p.click('[data-tab="day"]'); await sleep(500);
    await L.p.locator("#toCheck button", { hasText: "Waymo" }).click(); await sleep(600);
    check(/\$11\.00 → \$12\.50/.test(await L.p.innerText("#askAmtNote")), "팀장: 요청 금액 $11.00 → $12.50");
    await L.p.click("#askApply"); await sleep(700);
    const a2 = await L.p.evaluate(() => window.__store.get("receipts/rAsk2"));
    check(a2.cents === 1250 && !a2.ask, "팀장: [이 금액으로 고치기] → 금액이 바뀌고 요청은 지워짐");
    check(!(await L.p.locator("#toCheck").count()), "팀장: 확인할 것이 다 끝나면 카드가 사라짐");
    await L.p.click('[data-tab="act"]'); await sleep(500);
    await L.p.locator("#timeline button", { hasText: "Taco Bar" }).first().click(); await sleep(600);
    check(await L.p.locator("#fSubmit").count() && await L.p.locator("#fDelete").count(), "팀장: 팀원 영수증도 고치고 지움");
    await esc(L.p);
    await L.p.evaluate(() => window.__db.seed("days/2026-12-21", { start: "08:30", collectLog: [{ t: "11:00", m: 60 }] }));
    await L.p.click('[data-tab="day"]'); await sleep(500);
    await L.p.click("#addBtn"); await sleep(400); await L.p.click("#collectQuick"); await sleep(500);
    check(await L.p.locator("#cClear").count() === 1, "팀장: 수집 확인에 [전체 지우기] 있음");
    await esc(L.p);
    await L.p.click("#settingsBtn"); await sleep(500);
    check(/팀장/.test(await L.p.innerText("#myRole")) && /기여자/.test(await L.p.innerText("#teamRoles")) && await L.p.locator("#setName").count(), "팀장: 설정에 '팀과 권한'과 출장 설정");
    await L.p.close();
  }
  const errs = all.flat();
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.log("CRASH", e.message); process.exit(1); });
