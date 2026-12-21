// 메일에서 가져오기 (Gmail connector): search → pick → read → review → save, with a fake mailbox in the mock.
// Checks: forwarded receipts are found by subject, an already-entered receipt is flagged and left unticked,
// a mail that is not a receipt is shown as unreadable, nothing is saved before 넣기, saved rows keep their Gmail id
// (so a second import skips them), 되돌리기 removes them, and a lapsed connector shows how to fix it.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const fs = require("fs"); const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector("#tabs");
  const T = await p.evaluate(() => {
    const t = new Date(); const d = (o) => { const x = new Date(t); x.setDate(x.getDate() + o); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, members: ["김현장", "이수집", "박기록"] });
    window.__db.seed("receipts/old", { date: d(-1), time: "19:05", category: "식비", vendor: "Taco Spot (Uber Eats)", cents: 2340, note: "" });
    const body = (date, time, vendor, total, cat) => `RECEIPT\nDATE: ${date}\nTIME: ${time}\nVENDOR: ${vendor}\nTOTAL: ${total}\nCAT: ${cat}`;
    window.__mailbox = [
      { id: "m1", from: "Uber Receipts <noreply@uber.com>", subject: "Your Tuesday morning trip with Uber", date: d(-1) + "T14:10:00Z", body: body(d(-1), "07:42", "Uber", "18.60", "교통") },
      { id: "m2", from: "Teammate <teammate@example.com>", subject: "Fwd: Your Wednesday evening trip with Uber", date: d(0) + "T02:00:00Z", body: "---------- Forwarded message ---------\n" + body(d(-1), "18:20", "Uber", "21.15", "교통") },
      { id: "m3", from: "Uber Eats <noreply@uber.com>", subject: "Your order from Taco Spot", date: d(-1) + "T19:30:00Z", body: body(d(-1), "19:05", "Taco Spot (Uber Eats)", "23.40", "식비") },
      { id: "m4", from: "Uber <promo@uber.com>", subject: "주말 할인 안내", date: d(0) + "T01:00:00Z", body: "이번 주말 20% 할인" },
      { id: "m5", from: "News <news@example.com>", subject: "Weekly digest", date: d(0) + "T03:00:00Z", body: "nothing" },
    ];
    // Stand-in for Claude reading the mail text: the fields written in the fake body, or "not a receipt".
    window.__sampleFake = (prompt) => {
      const mail = prompt.split("[email]")[1] || "";
      const g = (k) => (mail.match(new RegExp(k + ": (.+)")) || [, ""])[1].trim();
      if (!g("TOTAL")) return { is_receipt: false };
      return { is_receipt: true, date: g("DATE"), time: g("TIME"), vendor: g("VENDOR"), amount: Number(g("TOTAL")), currency: "USD", category: g("CAT"), note: "" };
    };
    return { today: d(0), y: d(-1) };
  });
  await sleep(700);
  const receiptsNow = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith("receipts/")).map(([k, v]) => ({ k, ...v })));

  await p.click("#addBtn"); await sleep(250);
  check(!!(await p.waitForSelector("#mailQuick", { timeout: 5000 }).catch(() => null)), "+ 메뉴에 '메일에서 가져오기'");
  await p.click("#mailQuick"); await p.waitForSelector("#mailList");
  const q = await p.evaluate(() => window.__mcpCalls[0]);
  check(q.server === "Gmail" && q.tool === "search_threads" && /^\{from:uber subject:uber\} after:\d{4}\/\d{2}\/\d{2} before:/.test(q.input.query), "검색어: 보낸 사람 또는 제목 + 출장 기간 · " + q.input.query);
  const listText = await p.innerText("#mailList");
  check((await p.locator("#mailList li").count()) === 4, "uber 메일 4통 (전달받은 메일 포함, 관련 없는 메일 제외)");
  check(listText.includes("Fwd: Your Wednesday evening trip"), "다른 메일함에서 전달된 영수증도 찾음");
  check((await receiptsNow()).length === 1, "찾기만 해서는 아무것도 저장하지 않음");
  await p.addScriptTag({ content: AXE });
  const axe = async (n) => { const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] } })).violations.map((v) => v.id + ":" + v.nodes.map((x) => x.target.join(" ") + " " + (x.any[0]?.message || "")).slice(0, 2).join(","))); console.log("axe", n, JSON.stringify(v)); check(!v.length, "axe 위반 없음 · " + n); };
  await sleep(600); await axe("mail-list");
  await p.screenshot({ path: "shots/T-mail-list.png" });

  await p.click("#mailRead"); await p.waitForSelector("#mailSave");
  await p.waitForFunction(() => /건을 읽었습니다/.test(document.querySelector("#mailMsg")?.textContent || ""));
  const rows = await p.evaluate(() => [...document.querySelectorAll('#mailRead li')].map((li) => ({ on: li.querySelector("input").checked, dis: li.querySelector("input").disabled, t: li.innerText.replace(/\n/g, " | ") })));
  rows.forEach((r) => console.log("  ", r.on ? "[v]" : "[ ]", r.t));
  // v43: 이미 장부에 있는 영수증(메일 없이 넣은 Uber Eats)과 같은 메일은 새로 넣지 않고 그 영수증에 원본으로 연결
  check(rows.filter((r) => r.on).length === 3, "새 영수증 2건 + 원본 연결 1건 선택됨");
  check(rows.some((r) => r.on && /이미 있는 영수증\(19:05 Taco Spot \(Uber Eats\)\)에 이 메일을 원본으로 연결합니다/.test(r.t)), "이미 있는 Uber Eats 영수증엔 '원본으로 연결'");
  check(rows.some((r) => r.dis && /읽지 못함/.test(r.t)), "영수증이 아닌 메일은 '읽지 못함'");
  check(/2건 넣기 · 1건 원본 연결/.test(await p.innerText("#mailSave")), "버튼에 넣기·연결 건수");
  check((await receiptsNow()).length === 1, "확인 전에는 저장하지 않음");
  await axe("mail-review");
  await p.screenshot({ path: "shots/T-mail-review.png" });

  await p.click("#mailSave"); await p.waitForSelector("#mailSheet", { state: "detached" });
  const saved = (await receiptsNow()).filter((r) => r.source === "gmail");
  console.log("saved:", JSON.stringify(saved.map(({ date, time, vendor, cents, category, gmailId, payer }) => ({ date, time, vendor, cents, category, gmailId, payer }))));
  check(saved.length === 2 && saved.every((r) => r.gmailId && r.category === "교통" && r.date === T.y), "2건 저장 · 교통 · 메일 id 보관");
  check(saved.some((r) => r.cents === 1860 && r.time === "07:42") && saved.some((r) => r.cents === 2115), "금액·시각이 메일 본문 그대로");
  check(/메일 영수증 2건을 넣었습니다 · 원본 연결 1건/.test(await p.innerText("#toast")), "알림: 2건 넣음 · 1건 연결");
  check((await receiptsNow()).find((r) => r.k === "receipts/old")?.gmailId, "기존 Uber Eats 영수증에 메일 id가 연결됨(새 영수증 없음)");

  // A second import leaves the saved mails unticked.
  await p.click("#addBtn"); await sleep(250); await p.click("#mailQuick"); await p.waitForSelector("#mailList");
  const again = await p.evaluate(() => [...document.querySelectorAll('#mailList li')].map((li) => ({ on: li.querySelector("input").checked, t: li.innerText })));
  check(again.filter((r) => /이미 넣음/.test(r.t)).length === 3 && again.filter((r) => /이미 넣음/.test(r.t)).every((r) => !r.on), "다시 열면 넣거나 연결한 메일 3통은 '이미 넣음', 선택 안 함");
  await p.keyboard.press("Escape"); await sleep(250);

  // 되돌리기 removes both.
  await p.click("#addBtn"); await sleep(200); await p.keyboard.press("Escape"); await sleep(200);
  await p.evaluate(() => window.__mcpCalls.length = 0);

  // A lapsed connector says how to fix it; nothing else breaks.
  await p.evaluate(() => { window.__mcpError = "needs_reauth"; });
  await p.click("#addBtn"); await sleep(250); await p.click("#mailQuick"); await p.waitForSelector("#mailMsg");
  check(/다시 연결/.test(await p.innerText("#mailMsg")) && (await p.getAttribute("#mailMsg", "role")) === "alert", "연결 만료: 다시 연결하라고 알림(alert)");
  await p.evaluate(() => { window.__mcpError = "server_not_connected"; }); await p.click("#mailSearch"); await sleep(300);
  check(/연결되어 있지 않습니다/.test(await p.innerText("#mailMsg")), "미연결: 커넥터 연결 안내");
  check(await p.isDisabled("#mailRead"), "오류일 때 읽기 버튼 비활성");
  await p.keyboard.press("Escape"); await sleep(250);
  await p.evaluate(() => { window.__mcpError = null; });

  // Undo from a fresh import.
  const before = (await receiptsNow()).length;
  await p.evaluate(() => { window.__mailbox.push({ id: "m6", from: "noreply@uber.com", subject: "Your Thursday trip with Uber", date: new Date().toISOString(), body: "RECEIPT\nDATE: " + new Date().toISOString().slice(0, 10) + "\nTIME: 08:01\nVENDOR: Uber\nTOTAL: 9.99\nCAT: 교통" }); });
  await p.click("#addBtn"); await sleep(250); await p.click("#mailQuick"); await p.waitForSelector("#mailList");
  await p.click("#mailRead"); await p.waitForSelector("#mailSave:not([disabled])"); await p.click("#mailSave"); await p.waitForSelector("#mailSheet", { state: "detached" });
  check((await receiptsNow()).length === before + 1, "새 메일 1통만 추가");
  await p.click("#toastUndo"); await sleep(400);
  check((await receiptsNow()).length === before, "되돌리기로 방금 넣은 영수증 삭제");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
