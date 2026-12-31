// 보고서 PDF와 근무 시간표 이미지 (v67). 장부에서 직접 만든 기능을 소스로 옮기면서 더한 테스트.
// PDF는 쪽마다 그림 한 장인 파일이라, 파일 구조(쪽 수, 그림 수, 목차 위치)가 맞고 긴 보고서는 여러 쪽으로 나뉘는지 본다.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
const errs = [];

// 마지막 startxref가 가리키는 곳에 xref가 있고, 각 객체가 표에 적힌 자리에 있는지
const pdf = (b64) => {
  const buf = Buffer.from(b64, "base64"), s = buf.toString("latin1");
  const at = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(s)?.[1]);
  const offs = [...s.slice(at).matchAll(/^(\d{10}) 00000 n /gm)].map((m) => Number(m[1]));
  return { head: s.startsWith("%PDF-1.4"), xref: s.slice(at, at + 4) === "xref", objs: offs.length > 0 && offs.every((o, i) => s.startsWith(`${i + 1} 0 obj`, o)),
    pages: Number(/\/Count (\d+)/.exec(s)?.[1]), images: (s.match(/\/Subtype \/Image/g) || []).length, buf };
};

(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 21, 15, 0, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    const S = (k, v) => window.__db.seed(k, v);
    S("config/trip", { name: "데모 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60, goalHours: 80, goalDate: "2026-12-30", goalEndTime: "18:00" });
    S("days/2026-12-18", { type: "휴무" });
    S("days/2026-12-19", { start: "08:00", end: "19:00", collect: 380, log: "작업" });
    S("days/2026-12-20", { start: "08:00", end: "18:00", collect: 300, log: Array.from({ length: 70 }, (_, i) => `로봇 셋업과 데이터 수집을 이어서 진행한 기록 ${i + 1}번째 줄`).join("\n") });
    S("days/2026-12-21", { start: "08:00", end: "", collect: 210, log: "작업" });
    S("issues/a", { date: "2026-12-20", time: "10:00", endDate: "2026-12-20", endTime: "11:30", kind: "자재·장비", text: "벨트 모터 교체", updates: [] });
  });
  await sleep(800);
  const files = () => p.evaluate(() => window.__downloads || []);
  const wait = async (n) => { for (let i = 0; i < 60; i++) { if ((await files()).length >= n) return; await sleep(150); } };

  // 1. 일일 보고 → PDF
  await p.click('[data-tab="report"]'); await sleep(500);
  await p.locator(".pdf-btn").first().click(); await wait(1);
  let f = (await files())[0], d = f && pdf(f.b64);
  check(f?.filename === "일일보고_2026-12-21.pdf", "일일 보고 PDF 이름: " + f?.filename);
  check(d.head && d.xref && d.objs && d.pages === 1 && d.images === 1, "한 쪽짜리 PDF 구조가 맞음");
  require("fs").writeFileSync(require("os").tmpdir() + "/test37-daily.pdf", d.buf);

  // 2. 긴 기간 보고는 여러 쪽
  await p.click('#rMode button:has-text("기간 보고")'); await sleep(500);
  await p.click('#rSec button:has-text("보고서")'); await sleep(400);
  await p.locator(".pdf-btn").first().click(); await wait(2);
  f = (await files())[1]; d = f && pdf(f.b64);
  check(/보고서\.pdf$/.test(f?.filename || ""), "기간 보고 PDF 이름: " + f?.filename);
  check(d.head && d.xref && d.objs && d.pages >= 2 && d.images === d.pages, `긴 보고서는 여러 쪽으로 나뉨 (${d.pages}쪽)`);
  require("fs").writeFileSync(require("os").tmpdir() + "/test37-period.pdf", d.buf);

  // 3. 근무 시간표 이미지
  await p.click('#rSec button:has-text("내보내기")'); await sleep(400);
  await p.click("#pngBtn"); await wait(3);
  f = (await files())[2];
  const png = f && Buffer.from(f.b64, "base64");
  check(/근무시간표\.png$/.test(f?.filename || "") && png.readUInt32BE(0) === 0x89504e47, "근무 시간표 PNG 이름과 형식: " + f?.filename);
  check(png.readUInt32BE(16) === 1520, "표 이미지 너비 1520px(두 배 해상도)");
  check(await p.locator("#hoursImg").count() === 1, "저장한 표를 화면에서도 보여 줌 (저장이 안 되는 앱에서는 길게 눌러 저장)");
  require("fs").writeFileSync(require("os").tmpdir() + "/test37-hours.png", png);
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "가로 넘침 없음");

  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.log("CRASH", e.message); process.exit(1); });
