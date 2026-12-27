// 저장 공간 관리(v41): 설정 › 저장 공간이 사용량과 정리 대상을 보여 주고, 정리하기는 장부가 가리키지 않는 하루 지난 파일,
// 14일 지난 분석 결과, 하루 지난 처리 표시만 지움. 장부(어느 출장이든)가 가리키는 파일과 방금 올린 파일은 남김.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const fs = require("fs"); const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
    const A = (id, kb, h) => window.__assets.set(id, { id, sizeBytes: kb * 1024, createdAt: ago(h), contentType: "application/pdf", url: "#" });
    A("used-main", 150, 72); A("used-other-trip", 150, 72); A("orphan-old", 300, 72); A("orphan-new", 200, 1);
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80 });
    window.__db.seed("receipts/r1", { date: "2026-12-18", time: "08:20", category: "교통", vendor: "Uber", cents: 1245, fileId: "used-main" });
    window.__db.seed("tripcfg/t2", { name: "다른 출장", people: 2, perPerson: 60 });
    window.__db.seed("trips/t2/issues/i1", { date: "2026-12-10", time: "10:00", endTime: "10:30", kind: "기타", text: "사진", fileId: "used-other-trip" });
    window.__db.seed("cache/old", { r: {}, at: ago(24 * 20) }); window.__db.seed("cache/new", { r: {}, at: ago(2) });
    window.__db.seed("intake/old", { at: ago(30) }); window.__db.seed("intake/new", { at: ago(0.01) });
  });
  await sleep(600);
  await p.click("#settingsBtn"); await p.waitForSelector("#storageCard"); await p.waitForSelector("#stPlan", { timeout: 5000 });
  await p.locator("#storageCard").scrollIntoViewIfNeeded();
  const plan = (await p.innerText("#stPlan")).replace(/\n/g, " | ");
  console.log("   사용량:", await p.innerText("#stUsage"), "\n   정리 대상:", plan);
  check(/4개 · 800KB/.test(await p.innerText("#stUsage")), "사용량: 파일 4개 · 800KB");
  check(/장부에 없는 파일 \(하루 지난 것\)\s*\|?\s*1개 · 300KB/.test(plan), "정리할 파일은 하루 지난 고아 파일 1개만 (다른 출장 이슈 사진·방금 올린 것은 제외)");
  check(/1 \/ 2.*1 \/ 2/.test(plan), "오래된 분석 결과 1/2, 남은 처리 표시 1/2");
  await p.addScriptTag({ content: AXE });
  const v = await p.evaluate(async () => (await axe.run(document.getElementById("storageCard"), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })).violations.map((v) => v.id));
  console.log("axe", JSON.stringify(v)); check(!v.length, "axe 위반 없음 · 저장 공간");
  await p.click("#stRun"); await sleep(200);
  check(/되돌릴 수 없음/.test(await p.innerText("#stConfirm")), "파일을 지우기 전에 한 번 더 확인");
  await p.click("#stConfirm"); await sleep(600);
  const left = await p.evaluate(() => ({ files: [...window.__assets.keys()].sort(), docs: [...window.__store.keys()].filter((k) => /^(cache|intake)\//.test(k)).sort() }));
  console.log("   남은 것:", JSON.stringify(left));
  check(JSON.stringify(left.files) === JSON.stringify(["orphan-new", "used-main", "used-other-trip"]), "장부가 가리키는 파일과 방금 올린 파일은 남고, 하루 지난 고아 파일만 지움");
  check(JSON.stringify(left.docs) === JSON.stringify(["cache/new", "intake/new"]), "오래된 분석 결과·처리 표시만 지움");
  check(/정리했습니다 · 파일 1 · 캐시 1 · 처리 표시 1/.test(await p.innerText("#storageCard")), "정리 결과 안내");
  check(/정리할 것 없음/.test(await p.innerText("#stRun")), "다시 읽으면 정리할 것 없음");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
