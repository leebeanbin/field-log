// 메시지 흐름(v47): 메일 파이프라인(메일함 확인 → 중앙 큐 → 장부 반영 → 장부)을 단계별 상태로 보여 주고, 막힌 곳의
// 조치를 그 자리에서 한다 — 실패 메일 무시·다시 읽기, 되돌린 메일 다시 넣기, 멈춘 메시지 지금 반영, 지금 확인, 수동 대체.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 21, 9, 0, 0) });
  await p.addInitScript(() => {
    const mk = (id, subject, date, body) => ({ id, from: "Uber Receipts <noreply@uber.com>", subject, date, body });
    window.__mailbox = [mk("m1", "Your Monday morning trip with Uber", "2026-12-21T16:28:00Z", "RIDE Total $15.37 Dec 21, 2026 8:16 AM"), mk("m3", "Uber One: save 20% this week", "2026-12-21T10:00:00Z", "PROMO no receipt here")];
    const R = { "15.37": ["2026-12-21", "08:16", 15.37], "17.26": ["2026-12-21", "08:30", 17.26] };
    window.__sampleFake = (prompt) => { const k = Object.keys(R).find((x) => prompt.includes("$" + x)); if (!k) return { is_receipt: false }; const [date, time, amount] = R[k]; return { is_receipt: true, date, time, vendor: "Uber", category: "교통", amount, currency: "USD", note: "", purpose: "출퇴근" }; };
  });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, mailAuto: true }));
  const q = (id) => p.evaluate((id) => window.__store.get("mailq/" + id), id);
  const txt = (s) => p.locator(s).first().textContent().catch(() => "");
  const lvl = (s) => p.getAttribute(s, "data-level");
  await sleep(800); await p.evaluate(() => window.__poll && window.__poll()); await sleep(900);

  // 1. 홈 '오늘 한눈에'에 메일 가져오기 줄: 실패가 있으면 확인 필요
  check(/실패 1건/.test(await txt("#flow-mail")) && /확인 필요/.test(await txt("#flow-mail")), "오늘 한눈에: 메일 가져오기 · 실패 1건 · 확인 필요");
  await p.click("#flow-mail"); await p.waitForSelector("#msgSheet");
  check(await lvl("#msgHead") === "err" && await lvl("#stProducer") === "ok" && await lvl("#stQueue") === "err", "흐름: 메일함 확인 정상, 중앙 큐에 실패");
  check(/5분마다/.test(await txt("#stProducer")) && /방금/.test(await txt("#stProducer")) && /메일 2통 중 새 메일 0통/.test(await txt("#stProducer")), "메일함 확인: 주기와 지난 확인 결과(이미 큐에 있는 메일은 새 메일 아님)");
  check(/반영 1/.test(await txt("#stQueue")) && /실패 1/.test(await txt("#stQueue")), "큐 구성 막대: 반영 1 · 실패 1");
  check(await p.locator("#msgList .mrow").count() === 1 && await p.getAttribute("#msgList .mrow", "data-id") === "m3", "처음엔 '확인 필요'만: 실패한 m3");
  check(/이유:/.test(await txt('#msgList .mrow[data-id="m3"]')), "실패 이유가 보임");
  check(/메일로 들어온 영수증 1건/.test(await txt("#stLedger")), "장부 단계: 메일 영수증 1건");

  // 2. 영수증이 아닌 메일은 무시 → 실패에서 빠짐
  await p.locator('#msgList .mrow[data-id="m3"] button', { hasText: "무시" }).click(); await sleep(500);
  check((await q("m3")).state === "done" && (await q("m3")).how === "무시함", "무시: 큐에서 done/무시함");
  check(await lvl("#msgHead") === "ok", "모두 정상");

  // 3. 멈춘 메시지: 다른 기기가 붙잡고 있어 10분 넘게 반영 안 됨 → 지금 반영
  await p.evaluate(() => {
    localStorage.setItem("__lease:intake/mailq-s1", JSON.stringify({ holder: "other", exp: Date.now() + 3600000 }));
    window.__db.seed("mailq/s1", { state: "new", r: { date: "2026-12-21", time: "08:30", vendor: "Uber", category: "교통", cents: 1726, note: "", purpose: "출퇴근" }, subject: "Your trip (2)", from: "팀원", at: new Date(Date.now() - 20 * 60000).toISOString() });
  });
  await sleep(700);
  check(await lvl("#msgHead") === "warn" && await lvl("#stConsumer") === "warn" && /10분 넘게/.test(await txt("#stConsumer")), "멈춤: 장부 반영 단계가 주의");
  await p.evaluate(() => localStorage.removeItem("__lease:intake/mailq-s1"));
  await p.click("#msgApplyAll"); await sleep(800);
  check((await q("s1")).state === "done" && (await q("s1")).how === "새 영수증", "지금 반영 → 장부에 들어감");
  check(/1건을 이 기기에서 반영/.test(await txt("#msgMsg")), "조치 결과 안내");

  // 4. 되돌린 메일 다시 넣기: 큐에서 지우고 메일함에서 다시 읽음
  await p.evaluate(() => { window.__mailbox.push({ id: "m4", from: "noreply@uber.com", subject: "Your trip with Uber", date: "2026-12-21T16:45:00Z", body: "RIDE Total $17.26 Dec 21, 2026 8:30 AM" }); window.__db.seed("mailq/m4", { state: "dead", why: "되돌림", subject: "Your trip with Uber", at: new Date().toISOString(), doneAt: new Date().toISOString() }); });
  await sleep(400);
  await p.click('#msgFilter button:has-text("전체")'); await sleep(200);
  check(/되돌림/.test(await txt('#msgList .mrow[data-id="m4"]')), "되돌린 메일은 실패가 아니라 '되돌림'");
  await p.locator('#msgList .mrow[data-id="m4"] button', { hasText: "다시 넣기" }).click(); await sleep(1200);
  check((await q("m4")).state === "done", "다시 넣기 → 다시 읽어 반영");
  check((await p.evaluate(() => [...window.__store.keys()].filter((k) => k.startsWith("receipts/")).length)) === 2, "장부 2건: m4는 s1과 같은 영수증이라 늘지 않음");

  // 5. 메일함 확인 실패(재연결 필요) → 생산 단계 오류 + 연결 확인·수동 대체
  await p.evaluate(() => { window.__mcpError = "needs_reauth"; });
  await p.click("#msgPoll"); await sleep(500);
  check(await lvl("#stProducer") === "err" && await p.locator("#msgMsg[role=alert]").count() === 1, "지금 확인 실패: 메일함 확인 단계 오류 + 안내");
  check(await p.locator("#msgManualMail").count() === 1 && await p.locator("#msgFallManual").count() === 1, "대체: 메일에서 직접 고르기 · 영수증 직접 입력");
  await p.evaluate(() => { window.__mcpError = null; });
  await p.click("#msgPoll"); await sleep(600);
  check(await lvl("#stProducer") === "ok" && /새 메일이 없습니다/.test(await txt("#msgMsg")), "다시 확인: 정상, 새 메일 없음");
  check(/큐에 넣음|장부에 새 영수증/.test(await txt("#msgLog")), "이 기기의 최근 처리 기록");
  await p.keyboard.press("Escape"); await sleep(300);

  // 6. 설정에서도 열림
  await p.click("#settingsBtn"); await p.click("#setMsgFlow"); await sleep(300);
  check(await p.locator("#msgSheet").count() === 1, "설정 › 메시지 흐름 보기");
  const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(!over, "가로 넘침 없음");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
