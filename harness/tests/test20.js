// 영수증 파일(v42): 사진은 스캔본(흑백 WebP, 종이만 잘라)을 보여 주고 원본은 따로 둠 · 영수증 창 "원본 보기" ·
// 원본 보관(보관 확인 코드가 맞을 때만 앱에서 비움) · 원본을 다시 놓으면 다시 연결 · 예전 사진 스캔본 만들기.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const fs = require("fs"); const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 1100, height: 900 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 20, 14, 0, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80 });
    // A "photo": 1200 px of colour noise (a big PNG), the paper in the middle.
    window.__photo = async (seed) => { const c = document.createElement("canvas"); c.width = c.height = 1200; const x = c.getContext("2d"); const d = x.createImageData(1200, 1200);
      let s = seed; for (let i = 0; i < d.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; d.data[i] = s & 255; d.data[i + 1] = (s >> 8) & 255; d.data[i + 2] = (s >> 16) & 255; d.data[i + 3] = 255; }
      x.putImageData(d, 0, 0); return new File([await new Promise((r) => c.toBlob(r, "image/png"))], `photo${seed}.png`, { type: "image/png" }); };
    window.__drop1 = async (f) => { const dt = new DataTransfer(); dt.items.add(f); window.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, cancelable: true })); };
    window.__sampleImage = async () => ({ is_receipt: true, date: "2026-12-20", time: "12:15", vendor: "Wendy's", category: "식비", amount: 37.24, currency: "USD", note: "", box: [0.25, 0.1, 0.75, 0.9] });
  });
  await sleep(600);
  const rec = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith("receipts/")).map(([k, v]) => ({ k, ...v })));

  // 1. 사진을 놓으면: 스캔본(보여 주기) + 원본
  await p.evaluate(async () => { window.__orig = await window.__photo(7); await window.__drop1(window.__orig); });
  await p.waitForFunction(() => [...window.__store.keys()].some((k) => k.startsWith("receipts/")), null, { timeout: 15000 }); await sleep(400);
  let [r] = await rec();
  const sizes = await p.evaluate((r) => ({ orig: window.__assets.get(r.origId)?.sizeBytes, scan: window.__assets.get(r.fileId)?.sizeBytes, origFile: window.__orig.size }), r);
  console.log("   원본", Math.round(sizes.orig / 1024), "KB → 스캔본", Math.round(sizes.scan / 1024), "KB", r.fileType);
  check(r.origId && r.fileId !== r.origId && r.origType === "image/png" && /image\/(webp|jpeg)/.test(r.fileType), "사진은 스캔본(webp/jpeg)과 원본(png)을 따로 저장");
  check(sizes.orig === sizes.origFile && sizes.scan < sizes.orig / 2, "원본은 그대로, 스캔본은 절반보다 작게");
  check(!("box" in r), "종이 영역 상자는 장부에 남기지 않음");

  // 2. 영수증 창: 스캔본 보기 + 원본 보기
  await p.locator('[data-tab=\"act\"]').click().then(() => p.evaluate(() => window.__recView("money"))); await sleep(300);
  await p.locator("#queue button", { hasText: "수정" }).first().click();
  await p.waitForSelector("#fOrig", { timeout: 5000 }); await sleep(700); // 창이 다 열린 뒤(투명도 애니메이션 끝) 검사
  check((await p.getAttribute("#fOrig", "href")).includes(r.origId), "영수증 창에 '원본 보기' (원본 파일로)");
  await p.addScriptTag({ content: AXE });
  const v = await p.evaluate(async () => (await axe.run(document.querySelector("[role=dialog]"), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })).violations.map((v) => v.id + ": " + v.nodes.map((n) => n.target.join(" ") + " " + (n.any[0]?.message || "")).join(" / ")));
  check(!v.length, "axe 위반 없음 · 영수증 창 " + JSON.stringify(v));
  await p.keyboard.press("Escape"); await sleep(300);

  // 3. 원본 보관: 틀린 코드 → 안 됨, 맞는 코드 → 원본만 비움(스캔본은 남음)
  await p.locator('[data-tab="report"]').click(); await sleep(200);
  await p.click('#rMode button[data-v="기간 보고"]').catch(() => {}); await p.click('#rSec button[data-v="내보내기"]'); await p.waitForSelector("#archiveCard");
  await p.fill("#arCode", "0000-0000"); await p.click("#arCheck"); await sleep(200);
  check(/코드가 다릅니다/.test(await p.innerText("#archiveCard")) && !(await p.locator("#arRelease").count()), "틀린 코드면 비우기 버튼이 나오지 않음");
  const code = await p.evaluate(async () => {
    const rows = [...window.__store.entries()].filter(([k, v]) => k.startsWith("receipts/") && v.fileHash).map(([k, v]) => `${k.split("/")[1]}:${v.fileHash}`).sort().join("\n");
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rows)))].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 8).toUpperCase();
    return h.slice(0, 4) + "-" + h.slice(4);
  });
  await p.fill("#arCode", code.toLowerCase()); await p.click("#arCheck"); await p.waitForSelector("#arRelease");
  await p.click("#arRelease"); await sleep(500);
  [r] = await rec();
  check(r.origArchived === true && !r.origId && r.fileId, "맞는 코드 → 원본은 비우고 스캔본은 남김");
  const has = await p.evaluate((ids) => ids.map((id) => window.__assets.has(id)), [r.fileId]);
  check(has[0] === true, "스캔본 파일은 저장소에 그대로");

  // 4. 원본을 다시 끌어 놓으면 같은 영수증에 다시 연결(새 영수증이 생기지 않음)
  await p.evaluate(() => window.__drop1(window.__orig));
  await p.waitForFunction(() => /원본을 다시 연결했습니다/.test(document.getElementById("queue")?.innerText || ""), null, { timeout: 10000 });
  const all = await rec(); r = all[0];
  check(all.length === 1 && r.origId && r.origArchived === false, "원본을 다시 연결(영수증은 1건 그대로)");

  // 5. 예전 사진(스캔본 없음)은 설정 › 저장 공간에서 스캔본 만들기 대상으로 보임
  await p.evaluate(() => { window.__assets.set("oldphoto", { id: "oldphoto", sizeBytes: 900, createdAt: new Date().toISOString(), contentType: "image/png", url: "#" });
    window.__db.seed("receipts/old", { date: "2026-12-19", time: "12:00", category: "식비", vendor: "Subway", cents: 6156, fileId: "oldphoto", fileType: "image/png" }); });
  await sleep(300);
  await p.click("#settingsBtn"); await p.waitForSelector("#stScan");
  check(/사진 1장 스캔본 만들기/.test(await p.innerText("#stScan")), "스캔본 없는 예전 사진 1장 표시");
  await p.click("#stScan"); await p.waitForFunction(() => /스캔본 \d+장을 만들었습니다/.test(document.getElementById("storageCard")?.innerText || ""), null, { timeout: 8000 });
  console.log("   ", (await p.innerText("#storageCard")).match(/스캔본 \d+장을 만들었습니다[^\n]*/)[0]);
  await sleep(300);
  check(!(await p.locator("#stScan").count()) && /스캔본이 없는 예전 사진\s*0장/.test(await p.innerText("#stPlan")), "이미 작은 그림은 확인 표시 후 다시 권하지 않음(할 일이 쌓이지 않음)");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
