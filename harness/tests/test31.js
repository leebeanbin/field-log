// 영수증 보기(v55): 영수증 창 안에서 영수증 자체를 봄 — PDF는 쪽마다 그려서, 사진은 크게, 메일 영수증은 Gmail에서 본문을
// 다시 읽어 글자로만. 남의 메일함 메일은 안내만, 본문에 섞인 스크립트는 실행되지 않음.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  let dialogs = 0; p.on("dialog", (d) => { dialogs++; d.dismiss().catch(() => {}); });
  await p.clock.install({ time: new Date(2026, 11, 21, 15, 0, 0) });
  await p.addInitScript(() => {
    window.__mailbox = [{ id: "m1", from: "Uber Receipts <noreply@uber.com>", subject: "Your Monday evening trip with Uber", date: "2026-12-22T06:20:00Z",
      body: "Total $21.40\r\n\r\n\r\n\r\nhttps://click.uber.com/track?x=1\r\n[image: Uber]\r\nPickup 22:19   Drop-off 22:31\r\n<script>alert(1)</script>" }];
  });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80 });
    const d = "2026-12-21";
    window.__db.seed("receipts/a", { date: d, time: "08:20", category: "교통", purpose: "출퇴근", vendor: "PdfRide", cents: 1520, fileId: "pdf-ride", fileType: "application/pdf" });
    window.__db.seed("receipts/b", { date: d, time: "12:10", category: "식비", vendor: "PhotoLunch", cents: 3870, fileId: "img-lunch", fileType: "image/png" });
    window.__db.seed("receipts/c", { date: d, time: "22:19", category: "교통", purpose: "출퇴근", vendor: "MailRide", cents: 2140, gmailId: "m1", gmailUrl: "https://mail.google.com/mail/#all/m1" });
    window.__db.seed("receipts/d", { date: d, time: "13:00", category: "식비", vendor: "TeamMail", cents: 900, gmailId: "someone-else", gmailUrl: "https://mail.google.com/mail/#all/x" });
  });
  await sleep(700);
  await p.click('[data-tab="act"]'); await p.evaluate(() => window.__recView("timeline")); await sleep(400);
  const open = async (v) => { await p.locator(`#timeline .ti:has-text("${v}")`).click(); await p.waitForSelector("#receiptSheet"); await sleep(500); };
  const close = async () => { await p.keyboard.press("Escape"); await sleep(400); };

  // 1. PDF → 창 안에 쪽 그림(빈 그림 아님), 위쪽 '영수증' 칸
  await open("PdfRide");
  await p.waitForSelector("#rvPdf img", { timeout: 20000 });
  const pdf = await p.evaluate(() => [...document.querySelectorAll("#rvPdf img")].map((i) => ({ w: i.naturalWidth, h: i.naturalHeight, alt: i.alt })));
  check(pdf.length === 1 && pdf[0].w > 300 && pdf[0].alt === "영수증 PDF 1쪽", `PDF가 창 안에 그려짐 (${pdf.length}쪽, ${pdf[0]?.w}px)`);
  const ink = await p.evaluate(async () => { const i = document.querySelector("#rvPdf img"), c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext("2d"); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 128) n++; return n; });
  check(ink > 200, `PDF 그림에 글자가 있음 (어두운 점 ${ink})`);
  check(await p.evaluate(() => { const r = document.querySelector("#rvPdf").getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight * 0.6; }), "창을 열면 영수증이 바로 보임(아래로 넘어가지 않음)");
  check(await p.evaluate(() => !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)), "입력 칸에 저절로 초점이 가지 않음(키보드 안 뜸)");
  check(await p.evaluate(() => { const v = document.querySelector("#rsView"), c = document.querySelector("#rsCat"); return !!v && !!c && (v.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; }), "영수증이 창 맨 위(분류보다 앞)");
  await p.screenshot({ path: require("path").join(__dirname, "..", "shots", "receipt-view-pdf.png") });
  const srcs = await p.evaluate(() => [...document.querySelectorAll("#rvPdf img")].map((i) => i.src));
  await close();
  check(await p.evaluate((s) => Promise.all(s.map((u) => fetch(u).then(() => true, () => false))).then((r) => r.every((x) => !x)), srcs), "창을 닫으면 그린 그림을 메모리에서 지움");

  // 2. 사진 → 크게
  await open("PhotoLunch");
  check(await p.locator("#rvImg img").count() === 1 && (await p.getAttribute("#rvImg", "href")).includes("img-lunch"), "사진이 창 안에 보이고 누르면 크게");
  await close();

  // 3. 메일 영수증 → 본문을 글자로, 추적 링크·이미지 줄 빼고, 스크립트는 글자
  await open("MailRide");
  await p.waitForSelector("#rvMail pre", { timeout: 5000 });
  const txt = await p.textContent("#rvMail pre");
  check(/Total \$21\.40/.test(txt) && /Drop-off 22:31/.test(txt), "메일 본문이 창 안에 보임");
  check(!/click\.uber\.com|\[image:/.test(txt) && !/\n\n\n/.test(txt), "링크만 있는 줄·이미지 줄·빈 줄 묶음은 뺌");
  check(/<script>alert\(1\)<\/script>/.test(txt) && await p.locator("#rvMail script").count() === 0, "본문의 스크립트는 글자로만");
  await p.screenshot({ path: require("path").join(__dirname, "..", "shots", "receipt-view-mail.png") });
  check(/Your Monday evening trip/.test(await p.textContent("#rvMail")), "메일 제목도 보임");
  await close();

  // 4. 다른 팀원의 메일함 메일 → 안내, 메일 링크는 그대로
  await open("TeamMail");
  await p.waitForSelector("#rvMail p", { timeout: 5000 });
  check(/받은 사람의 앱에서만/.test(await p.textContent("#rvMail")) && await p.locator("#fMail").count() === 1, "남의 메일은 '받은 사람의 앱에서만' + 메일 링크");
  await close();

  check(dialogs === 0, "경고창 안 뜸");
  await b.close();
  console.log("errors: " + (errs.length ? JSON.stringify(errs) : "none"));
})().catch((e) => { console.log("CRASH " + e.message); process.exit(1); });
