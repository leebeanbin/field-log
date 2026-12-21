// 메일 스케줄러 + 중앙 메일 큐(v44): 각자의 메일함을 보는 쪽(생산자)은 새 영수증 메일을 읽어 mailq에 메시지로 올리고,
// 앱이 열린 아무 곳의 소비자가 메시지를 장부에 한 번 반영(새 영수증 / PDF 영수증에 원본 연결)한 뒤 done으로 표시.
// 영수증이 아닌 메일은 dead(다시 시도 안 함), 일시 오류는 다음 확인 때 다시, 되돌린 메일은 다시 안 들어옴,
// 다른 사람 메일함에서 올라온 메시지도 여기서 모아 반영, 끝난 메시지는 30일 뒤 저장 공간 정리로.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 1100, height: 900 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 21, 9, 0, 0) });
  await p.addInitScript(() => {
    const mk = (id, subject, date, body) => ({ id, from: "Uber Receipts <noreply@uber.com>", subject, date, body });
    window.__mailbox = [
      mk("m1", "Your Sunday morning trip with Uber", "2026-12-20T16:31:00Z", "RIDE Total $12.45 Dec 20, 2026 8:20 AM"),
      mk("m2", "Your Monday morning trip with Uber", "2026-12-21T16:28:00Z", "RIDE Total $15.37 Dec 21, 2026 8:16 AM"),
      mk("m3", "Uber One: save 20% this week", "2026-12-21T10:00:00Z", "PROMO no receipt here"),
    ];
    const R = { "29.12": ["2026-12-21", "09:13", 29.12, "식비", "Starbucks (Uber Eats)"], "33.84": ["2026-12-21", "09:13", 33.84, "식비", "Starbucks (Uber Eats)"], "12.45": ["2026-12-20", "08:20", 12.45], "15.37": ["2026-12-21", "08:16", 15.37], "17.26": ["2026-12-21", "08:30", 17.26] };
    window.__sampleFake = (prompt) => {
      const k = Object.keys(R).find((x) => prompt.includes("$" + x));
      if (!k) return { is_receipt: false };
      const [date, time, amount, cat, vendor] = R[k];
      return { is_receipt: true, date, time, vendor: vendor || "Uber", category: cat || "교통", amount, currency: "USD", note: "", purpose: "출퇴근" };
    };
  });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    window.__db.seed("receipts/r1", { date: "2026-12-20", time: "08:20", category: "교통", purpose: "출퇴근", vendor: "Uber", cents: 1245, fileId: "pdf1", fileType: "application/pdf", fileHash: "a".repeat(64) });
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, mailAuto: true });
  });
  const q = () => p.evaluate(() => Object.fromEntries([...window.__store.entries()].filter(([k]) => k.startsWith("mailq/")).map(([k, v]) => [k.slice(6), v])));
  const recs = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith("receipts/")).map(([k, v]) => ({ id: k.split("/")[1], ...v })));
  const settle = async () => { await p.evaluate(() => window.__poll && window.__poll()); await sleep(900); };
  await sleep(800); await settle();

  // 1. 앱이 열리면 스케줄러가 메일함을 보고 → 큐에 올리고 → 소비자가 장부에 반영
  let mq = await q(), list = await recs();
  console.log("   큐:", JSON.stringify(Object.fromEntries(Object.entries(mq).map(([k, v]) => [k, v.state + (v.how ? "/" + v.how : "") + (v.why ? "/" + v.why : "")]))));
  check(mq.m1?.state === "done" && mq.m1.how === "원본 연결" && mq.m2?.state === "done" && mq.m2.how === "새 영수증", "메일 2통: 하나는 PDF 영수증에 원본 연결, 하나는 새 영수증 — 큐에서 done");
  check(mq.m3?.state === "dead", "영수증이 아닌 메일은 dead(다시 시도 안 함)");
  check(list.length === 2 && list.find((r) => r.id === "r1").gmailId === "m1" && list.some((r) => r.gmailId === "m2" && r.source === "gmail" && !r.fileId), "장부: 기존 1 + 새 1, 새 것은 파일 없이 메일 원본");
  check(!(await p.evaluate(() => [...window.__store.keys()].some((k) => k.startsWith("intake/")))), "처리 표시(임대 문서)는 남지 않음");

  // 2. 다음 확인 때 같은 메일을 다시 읽지 않음(큐가 기억), 새 메일만
  const calls = await p.evaluate(() => window.__sampleCalls || 0);
  await p.evaluate(() => window.__mailbox.push({ id: "m4", from: "noreply@uber.com", subject: "Your Monday morning trip with Uber", date: "2026-12-21T16:45:00Z", body: "RIDE Total $17.26 Dec 21, 2026 8:30 AM" }));
  await p.evaluate(() => { window.__mcpError = "rate_limited"; window.__mcpErrorTool = "get_message"; });
  await settle();
  check((await q()).m4 === undefined && (await recs()).length === 2, "일시 오류(사용량 한도)면 큐에 아무것도 올리지 않음 → 다음 확인 때 다시");
  await p.evaluate(() => { window.__mcpError = null; window.__mcpErrorTool = null; });
  await settle();
  check((await q()).m4?.state === "done" && (await recs()).length === 3, "다음 확인 때 m4를 읽어 반영");
  check((await p.evaluate(() => window.__sampleCalls || 0)) - calls === 1, "이미 큐에 있는 메일(m1~m3)은 다시 읽지 않음: Claude 호출은 m4 한 번");

  // 3. 다른 사람(팀원)의 메일함에서 올라온 메시지도 여기서 모아 반영
  await p.evaluate(() => window.__db.seed("mailq/x9", { state: "new", r: { date: "2026-12-21", time: "12:05", vendor: "Uber", category: "교통", cents: 1250, note: "", purpose: "식사 이동" }, url: "https://mail.google.com/mail/?authuser=other#all/x9", from: "이수집", at: new Date().toISOString(), subject: "Your trip" }));
  await sleep(900);
  check((await q()).x9?.state === "done" && (await recs()).some((r) => r.gmailId === "x9" && r.cents === 1250), "팀원 메일함에서 올라온 메시지를 중앙에서 반영");

  // 3b. Uber Eats: 주문 메일 뒤에 같은 스레드로 팁 영수증이 오면, 새 영수증이 아니라 금액을 최신 메일로 바꿈
  const n0 = (await recs()).length;
  await p.evaluate(() => window.__mailbox.push({ id: "e1", thread: "t-eats", from: "noreply@uber.com", subject: "Your Monday morning order with Uber Eats", date: "2026-12-21T17:33:55Z", body: "Thanks for ordering Total $29.12 Dec 21, 2026 9:13 AM" }));
  await settle();
  await p.evaluate(() => window.__mailbox.push({ id: "e2", thread: "t-eats", from: "noreply@uber.com", subject: "Your Monday morning order with Uber Eats", date: "2026-12-21T17:34:04Z", body: "Thanks for tipping Total $33.84 Dec 21, 2026 9:13 AM" }));
  await settle();
  const eats = (await recs()).filter((r) => r.vendor.startsWith("Starbucks"));
  check((await recs()).length === n0 + 1 && eats.length === 1 && eats[0].cents === 3384 && eats[0].gmailId === "e2", "같은 주문의 팁 메일 → 영수증 하나, 금액 $33.84로 바뀜");
  check((await q()).e2?.how === "최신 메일로 금액 바꿈", "큐에 '최신 메일로 금액 바꿈'");
  await p.click("#queue button:has-text('닫기')").catch(() => {});
  await p.evaluate(() => [...document.querySelectorAll("#queue button")].filter((b) => /닫기|close/i.test(b.getAttribute("aria-label") || b.textContent)).forEach((b) => b.click()));
  await sleep(300);

  // 4. 자동으로 들어온 영수증을 되돌리면 다시 들어오지 않음
  await p.locator("#queue .q").first().waitFor({ timeout: 5000 }).catch(() => {});
  const undoBtn = p.locator("#queue button", { hasText: "되돌리기" }).first();
  check(await undoBtn.count() > 0, "자동으로 넣은 영수증에 되돌리기");
  const before = (await recs()).length;
  await undoBtn.click(); await sleep(500);
  const gone = before - (await recs()).length;
  const deadUndo = Object.values(await q()).filter((v) => v.why === "되돌림").length;
  await settle();
  check(gone === 1 && deadUndo === 1 && (await recs()).length === before - 1, "되돌린 메일은 큐에서 dead(되돌림) → 다음 확인에도 다시 안 들어옴");

  // 5. 끝난 메시지는 30일 뒤 저장 공간 정리로, 대기 중인 메시지는 남김
  await p.evaluate(() => {
    const old = new Date(Date.now() - 40 * 864e5).toISOString();
    window.__db.seed("mailq/old1", { state: "done", at: old, doneAt: old });
    window.__db.seed("mailq/old2", { state: "dead", at: old });
  });
  await sleep(300);
  await p.click("#settingsBtn"); await p.waitForSelector("#stPlan");
  check(/메일 큐 \(끝난 지 30일 지난 것\)\s*2 \/ \d+/.test(await p.innerText("#stPlan")), "저장 공간: 30일 지난 끝난 메시지 2");
  await p.click("#stRun"); await sleep(700);
  const keys = Object.keys(await q());
  check(!keys.includes("old1") && !keys.includes("old2") && keys.includes("m1"), "30일 지난 done·dead만 지우고 최근 것은 남김");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
