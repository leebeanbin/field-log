// 영수증 받기 인프라(v40): 메시지로 움직이는 처리 흐름, 동시에 3개, 같은 파일 캐시, 일시 오류 재시도, 팀 임대(먼저 잡은 사람),
// 팀원 실시간 알림(room). 두 페이지(같은 브라우저 = 두 "팀원")를 띄워 확인. Claude 읽기는 window.__sampleImage로 흉내.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const ctx = await b.newContext({ viewport: { width: 1100, height: 900 } });
  const errs = [];
  const open = async () => {
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(BASE); await p.waitForSelector("#tabs");
    await p.evaluate(() => {
      window.__db.seed("config/trip", { name: "데모 출장", people: 3, perPerson: 80, stdHours: 8, breakMin: 60 });
      // Fake receipt files: tiny PNGs, each a different colour (so a different SHA-256).
      window.__png = async (i) => { const c = document.createElement("canvas"); c.width = c.height = 8; const x = c.getContext("2d"); x.fillStyle = `rgb(${i * 37 % 255},${i * 91 % 255},77)`; x.fillRect(0, 0, 8, 8);
        return new File([await new Promise((r) => c.toBlob(r, "image/png"))], `r${i}.png`, { type: "image/png" }); };
      window.__drop = async (ns) => { const dt = new DataTransfer(); for (const i of ns) dt.items.add(await window.__png(i)); window.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, cancelable: true })); };
      // Claude reading, slowed down, counting how many run at once; the colour index picks a distinct receipt.
      window.__live = 0; window.__max = 0; window.__n = 0;
      window.__sampleImage = async () => {
        const n = ++window.__n; window.__live++; window.__max = Math.max(window.__max, window.__live);
        await new Promise((r) => setTimeout(r, 300)); window.__live--;
        if (window.__failOnce) { window.__failOnce = false; throw { code: "rate_limited", message: "slow down" }; }
        return { is_receipt: true, date: "2026-12-20", time: `10:${String(n).padStart(2, "0")}`, vendor: "Uber", category: "교통", amount: 10 + n, currency: "USD", note: "" };
      };
    });
    await sleep(500);
    return p;
  };
  const A = await open(), B = await open();
  const receipts = (p) => p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith("receipts/")).map(([k, v]) => ({ k, ...v })));
  const idle = (p, n) => p.waitForFunction((n) => [...window.__store.keys()].filter((k) => k.startsWith("receipts/")).length >= n, n, { timeout: 15000 });

  // 1. 5개를 한 번에 → 동시에 최대 3개, 5건 저장, 요약 한 줄
  await A.evaluate(() => window.__drop([1, 2, 3, 4, 5]));
  await sleep(200);
  console.log("   B가 본 처리 중:", await B.innerText("#teamLive").catch(() => "(없음)"));
  check(/다른 기기에서 처리 중: 박기록 \d+장/.test(await B.innerText("#teamLive").catch(() => "")), "B 화면에 'A가 처리 중' 실시간 표시(room presence, 이름은 보낸 사람 id의 프로필)");
  await idle(A, 5);
  const max = await A.evaluate(() => window.__max);
  console.log("   동시에 읽은 최대:", max);
  check(max === 3, "작업자 3개: 동시에 최대 3개");
  check((await receipts(A)).length === 5, "5건 저장");
  await sleep(400);
  check(/새로 5 · 이미 있음 0/.test(await A.innerText("#queue")), "요약: 새로 5");
  const toast = await B.innerText("#toast").catch(() => "");
  console.log("   B 알림:", toast.replace(/\n/g, " "));
  check(/님이 영수증을 넣었습니다 · Uber \$/.test(toast), "B에 'A가 영수증을 넣었습니다' 알림(room 메시지)");
  check((await B.locator("#teamLive").count()) === 0, "다 끝나면 B의 '처리 중' 표시가 사라짐");

  // 2. 캐시: 읽었지만 저장하지 않은 파일(비슷한 영수증이 있어 '건너뛰기')을 다시 놓으면 Claude 호출 없이 저장해 둔 결과로
  //    (저장된 영수증의 캐시는 바로 지워져 쌓이지 않음)
  check((await A.evaluate(() => [...window.__store.keys()].filter((k) => k.startsWith("cache/")).length)) === 0, "저장된 영수증의 분석 결과 캐시는 바로 지워짐");
  check((await A.evaluate(() => [...window.__store.keys()].filter((k) => k.startsWith("intake/")).length)) === 0, "끝난 파일의 처리 표시는 바로 지워짐");
  await A.evaluate(() => { window.__same = window.__sampleImage; window.__sampleImage = async () => ({ is_receipt: true, date: "2026-12-20", time: "10:01", vendor: "Uber", category: "교통", amount: 11, currency: "USD", note: "" }); });
  await A.evaluate(() => window.__drop([30]));
  await A.waitForFunction(() => /이미 있는 영수증 같습니다/.test(document.getElementById("queue")?.innerText || ""), null, { timeout: 8000 });
  await A.locator("#queue button", { hasText: "건너뛰기" }).first().click(); await sleep(300);
  check((await A.evaluate(() => [...window.__store.keys()].filter((k) => k.startsWith("cache/")).length)) === 1, "저장하지 않은 파일의 분석 결과는 남음");
  const calls0 = await A.evaluate(() => window.__sampleCalls || 0);
  await A.evaluate(() => window.__drop([30]));
  await A.waitForFunction(() => /저장해 둔 분석 결과|이미 있는 영수증 같습니다/.test(document.getElementById("queue")?.innerText || ""), null, { timeout: 8000 });
  await sleep(300);
  check((await A.evaluate(() => window.__sampleCalls || 0)) === calls0, "같은 파일은 캐시에서: Claude 호출 0");
  await A.locator("#queue button", { hasText: "건너뛰기" }).first().click(); await sleep(200);
  await A.evaluate(() => { window.__sampleImage = window.__same; });

  // 3. 일시 오류(사용량 한도)는 다시 시도해서 저장
  const callsR = await A.evaluate(() => { window.__failOnce = true; return window.__sampleCalls || 0; });
  await A.evaluate(() => window.__drop([9]));
  await A.waitForFunction(() => /다시 시도 1/.test(document.getElementById("queue")?.innerText || ""), null, { timeout: 8000 });
  await idle(A, 6);
  check((await A.evaluate(() => window.__sampleCalls || 0)) === callsR + 2, "rate_limited 한 번 → '다시 시도 1' 표시 후 두 번째에 저장");

  // 4. 팀 임대: 다른 사람이 이 파일을 잡고 있으면(임대 중) 건너뜀
  const hash = await A.evaluate(async () => { const f = await window.__png(12); const h = await crypto.subtle.digest("SHA-256", await f.arrayBuffer()); return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join(""); });
  await A.evaluate((h) => localStorage.setItem("__lease:intake/" + h, JSON.stringify({ holder: "someone-else", exp: Date.now() + 60000 })), hash);
  const calls1 = await A.evaluate(() => window.__sampleCalls || 0);
  await A.evaluate(() => window.__drop([12]));
  await A.waitForFunction(() => /다른 기기에서 처리하고 있습니다/.test(document.getElementById("queue")?.innerText || ""), null, { timeout: 8000 });
  check((await A.evaluate(() => window.__sampleCalls || 0)) === calls1, "다른 사람이 잡은 파일은 읽지 않음(임대)");
  check((await receipts(A)).length === 6, "임대 중인 파일은 저장하지 않음");

  // 5. 같은 파일 두 개를 동시에 → 한 번만 처리(진행 중 확인)
  const calls2 = await A.evaluate(() => window.__sampleCalls || 0);
  await A.evaluate(async () => { const f = await window.__png(20); const g = new File([f], "copy.png", { type: "image/png" }); const dt = new DataTransfer(); dt.items.add(f); dt.items.add(g); window.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, cancelable: true })); });
  await idle(A, 7); await sleep(600);
  check((await A.evaluate(() => window.__sampleCalls || 0)) === calls2 + 1, "같은 파일 동시 2개 → Claude 1번");
  check((await receipts(A)).length === 7, "1건만 저장");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
