// 끌어 놓기(v38): 데스크톱에 보이는 놓기 영역, 여러 파일을 놓으면 요약 한 줄, 이미 올린 파일(같은 SHA-256)은 업로드·Claude 호출 없이
// 건너뛰기. 휴대폰 화면에서는 놓기 영역을 숨김. The clock is fixed at 2026-12-20 (Sun) 14:00 local time.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const fs = require("fs"); const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const errs = [];
  // 데스크톱(마우스)
  const p = await (await b.newContext({ viewport: { width: 1100, height: 900 } })).newPage();
  await p.clock.install({ time: new Date(2026, 11, 20, 14, 0, 0) });
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector("#tabs");
  // 이미 올린 PDF 한 장: 같은 바이트의 SHA-256을 장부에 넣어 둔다
  const hash = await p.evaluate(async () => {
    window.__bytes = new TextEncoder().encode("%PDF-1.4 fake uber receipt 12/20 08:20 $12.45");
    const h = await crypto.subtle.digest("SHA-256", window.__bytes);
    return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join("");
  });
  await p.evaluate((hash) => {
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60 });
    window.__db.seed("receipts/a", { date: "2026-12-20", time: "08:20", category: "교통", purpose: "출퇴근", vendor: "Uber", cents: 1245, fileId: "f1", fileType: "application/pdf", fileHash: hash });
  }, hash);
  await sleep(600);
  await p.locator('[data-tab=\"act\"]').click().then(() => p.evaluate(() => window.__recView("money"))); await sleep(300);
  check(await p.isVisible("#dropMoney"), "경비 탭에 놓기 영역이 보임(데스크톱)");
  await p.addScriptTag({ content: AXE });
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] } })).violations.map((v) => v.id));
  console.log("axe", JSON.stringify(v)); check(!v.length, "axe 위반 없음 · 놓기 영역");

  // 같은 파일 두 개를 끌어 놓기 → 요약 한 줄, 둘 다 이미 있음, Claude 호출 0
  await p.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File([window.__bytes], "receipt_a.pdf", { type: "application/pdf" }));
    dt.items.add(new File([window.__bytes], "receipt_a (1).pdf", { type: "application/pdf" }));
    window.__dt = dt;
    window.dispatchEvent(new DragEvent("dragenter", { dataTransfer: dt }));
  });
  await sleep(200);
  await p.evaluate(() => { window.__overlay = document.getElementById("dropOverlay")?.innerText || ""; window.dispatchEvent(new DragEvent("drop", { dataTransfer: window.__dt, cancelable: true })); });
  console.log("   overlay:", await p.evaluate(() => window.__overlay.replace(/\n/g, " | ")));
  check(/2개를 놓으면/.test(await p.evaluate(() => window.__overlay)), "끌고 오는 중 '2개를 놓으면 …' 안내");
  await p.waitForFunction(() => /처리 끝/.test(document.getElementById("queue")?.innerText || ""), null, { timeout: 8000 });
  const q = await p.innerText("#queue");
  console.log("   queue:", q.replace(/\n/g, " | "));
  check(/영수증 2개 처리 끝/.test(q) && /새로 0 · 이미 있음 2/.test(q), "요약: 새로 0 · 이미 있음 2");
  check((await p.evaluate(() => window.__sampleCalls || 0)) === 0, "같은 파일은 Claude를 부르지 않음");
  check((await p.locator("#queue .q").count()) === 1, "중복 파일마다 줄이 생기지 않고 요약 한 줄만");

  // 휴대폰 화면에서는 숨김
  const m = await (await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true })).newPage();
  m.on("pageerror", (e) => errs.push(e.message));
  await m.goto(BASE); await m.waitForSelector("#tabs"); await m.evaluate(() => window.__db.seed("config/trip", { name: "x", people: 3, perPerson: 80 })); await sleep(400);
  await m.locator('[data-tab=\"act\"]').click().then(() => m.evaluate(() => window.__recView("money"))); await sleep(300);
  check(!(await m.isVisible("#dropMoney")), "휴대폰에서는 놓기 영역 숨김");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
