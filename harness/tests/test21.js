// 메일이 원본(v43): Uber 영수증 메일을 가져오면 파일 없이 장부에 들어가고 "메일 원본 보기"가 남음 · PDF로 이미 올린 영수증과
// 같은 메일은 새 영수증 대신 그 영수증에 원본으로 연결 · 메일이 연결된 PDF는 원본 보관 때 앱에서 비우고, CSV에는 경로가 남음
// (Mac sync가 원본을 _검토로 옮기지 않도록) · 고쳐 저장해도 메일 연결은 남음.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 1100, height: 900 }, acceptDownloads: true })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 21, 9, 0, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80 });
    // PDF로 이미 올린 Uber 영수증 (원본 파일 + 지문)
    window.__assets.set("pdf1", { id: "pdf1", sizeBytes: 160000, createdAt: new Date().toISOString(), contentType: "application/pdf", url: "#" });
    window.__db.seed("receipts/r1", { date: "2026-12-20", time: "08:20", category: "교통", purpose: "출퇴근", vendor: "Uber", cents: 1245, fileId: "pdf1", fileType: "application/pdf", fileHash: "a".repeat(64) });
    window.__mailbox = [
      { id: "m1", from: "Uber Receipts <noreply@uber.com>", subject: "Your Sunday morning trip with Uber", date: "2026-12-20T16:31:00Z", body: "Total $12.45 Dec 20, 2026 8:20 AM" },
      { id: "m2", from: "Uber Receipts <noreply@uber.com>", subject: "Your Monday morning trip with Uber", date: "2026-12-21T16:40:00Z", body: "Total $14.50 Dec 21, 2026 8:31 AM" },
    ];
    window.__sampleFake = (prompt) => /\$12\.45/.test(prompt)
      ? { is_receipt: true, date: "2026-12-20", time: "08:20", vendor: "Uber", category: "교통", amount: 12.45, currency: "USD", note: "", purpose: "출퇴근" }
      : { is_receipt: true, date: "2026-12-21", time: "08:31", vendor: "Uber", category: "교통", amount: 14.5, currency: "USD", note: "", purpose: "출퇴근" };
  });
  await sleep(600);
  const rec = (id) => p.evaluate((id) => window.__store.get("receipts/" + id), id);
  const all = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith("receipts/")).map(([k, v]) => ({ id: k.split("/")[1], ...v })));

  // 1. 메일 두 통: 하나는 이미 있는 PDF 영수증과 같음 → 연결, 하나는 새 영수증(파일 없이)
  await p.click("#addBtn"); await sleep(200); await p.click("#mailQuick"); await p.waitForSelector("#mailList");
  await p.click("#mailRead"); await p.waitForFunction(() => /2건을 읽었습니다/.test(document.getElementById("mailMsg")?.innerText || ""), null, { timeout: 8000 });
  const readTxt = await p.innerText("#mailRead");
  console.log("   ", readTxt.replace(/\n/g, " | ").slice(0, 300));
  check(/이 메일을 원본으로 연결합니다/.test(readTxt), "PDF로 이미 있는 영수증 → '원본으로 연결' 표시");
  check(/1건 넣기 · 1건 원본 연결/.test(await p.innerText("#mailSave")), "버튼: 1건 넣기 · 1건 원본 연결");
  await p.click("#mailSave"); await sleep(600);
  const r1 = await rec("r1"), list = await all();
  check(list.length === 2, "새 영수증은 1건만 생김(같은 메일로 중복이 생기지 않음)");
  check(r1.gmailId === "m1" && /^https:\/\/mail\.google\.com\//.test(r1.gmailUrl) && r1.fileId === "pdf1", "기존 PDF 영수증에 메일 원본이 연결됨");
  const fresh = list.find((r) => r.id !== "r1");
  check(fresh.gmailId === "m2" && !fresh.fileId && fresh.gmailUrl, "메일로 들어온 새 영수증은 파일 없이(메일이 원본)");

  // 2. 영수증 창: 메일 원본 보기, 고쳐 저장해도 메일 연결이 남음
  await p.evaluate(() => window.__store.get("receipts/r1")); // noop
  await p.locator('[data-tab=\"act\"]').click().then(() => p.evaluate(() => window.__recView("money"))); await sleep(300);
  await p.evaluate((d) => { document.querySelector(`#prevDay`)?.click(); }, null); await sleep(300);
  // open r1 through search for reliability
  await p.click("#searchBtn"); await p.fill("#searchQ", "Uber 12.45"); await sleep(300);
  await p.locator("#searchSheet .row, #searchSheet li button, #searchSheet li").first().click(); await p.waitForSelector("#fMail", { timeout: 5000 });
  check((await p.getAttribute("#fMail", "href")).startsWith("https://mail.google.com/"), "영수증 창에 '메일 원본 보기'");
  await p.fill("#fNote", "출근 · 고침"); await p.click("#fSubmit"); await sleep(500);
  const r1b = await rec("r1");
  check(r1b.gmailId === "m1" && r1b.fileHash === "a".repeat(64) && r1b.note === "출근 · 고침", "고쳐 저장해도 메일 연결·지문이 남음");
  await p.keyboard.press("Escape"); await sleep(300);

  // 3. 원본 보관: 메일이 연결된 PDF도 비울 수 있고, CSV에는 경로가 남음
  await p.locator('[data-tab="report"]').click(); await sleep(200);
  await p.click('#rMode button[data-v="기간 보고"]').catch(() => {}); await p.click('#rSec button[data-v="내보내기"]'); await p.waitForSelector("#archiveCard");
  check(/메일이 있는 PDF 1/.test(await p.innerText("#archiveCard")), "보관 대상에 '메일이 있는 PDF 1'");
  const code = await p.evaluate(async () => {
    const rows = [...window.__store.entries()].filter(([k, v]) => k.startsWith("receipts/") && v.fileHash).map(([k, v]) => `${k.split("/")[1]}:${v.fileHash}`).sort().join("\n");
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rows)))].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 8).toUpperCase();
    return h.slice(0, 4) + "-" + h.slice(4);
  });
  await p.fill("#arCode", code); await p.click("#arCheck"); await p.waitForSelector("#arRelease"); await p.click("#arRelease"); await sleep(500);
  const r1c = await rec("r1");
  check(r1c.origArchived === true && !r1c.fileId && r1c.fileType === "application/pdf" && !(await p.evaluate(() => window.__assets.has("pdf1"))), "PDF 원본은 앱에서 비워짐(메일·Mac에 원본)");
  // CSV 내보내기: 비운 영수증도 첨부 경로와 지문이 남아야 Mac sync가 원본을 그대로 둠
  const [dl] = await Promise.all([p.waitForEvent("download").catch(() => null), p.click("#csvBtn")]);
  const csv = await p.evaluate(() => { const d = (window.__downloads || []).find((x) => /경비내역\.csv$/.test(x.filename)); return d ? decodeURIComponent(escape(atob(d.b64))) : ""; });
  const line = csv.split(/\r?\n/).find((l) => l.includes("2026-12-20,08:20"));
  console.log("   CSV:", line);
  check(/2026-12-20\/교통\/2026-12-20_0820_Uber_출퇴근_12\.45USD\.pdf/.test(line) && line.includes("a".repeat(64)), "CSV에 원본 경로와 지문이 남음");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
