// 공개 데모(tools/site.js): 서버 없이 파일 하나로 열리고, 데모 데이터가 '오늘'(12/21)에 보이며, Claude·메일 없이도 오류가 없다.
// 휴대폰과 컴퓨터 화면 둘 다 확인한다.
const { chromium } = require("playwright-core");
const { execFileSync } = require("child_process");
const path = require("path");
const os = require("os");
const fs = require("fs");
const { EXE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "site-"));
  execFileSync(process.execPath, [path.join(__dirname, "..", "..", "tools", "site.js"), dir], { stdio: "ignore" });
  const url = "file://" + path.join(dir, "index.html");
  const b = await chromium.launch({ executablePath: EXE });
  const errs = [];
  try {
    for (const vp of [{ width: 393, height: 852 }, { width: 1280, height: 800 }]) {
      const p = await (await b.newContext({ viewport: vp })).newPage();
      p.on("pageerror", (e) => errs.push(e.message));
      await p.goto(url); await p.waitForSelector("#tabs"); await sleep(800);
      const text = await p.evaluate(() => document.body.innerText);
      check(/데모/.test(text), `${vp.width}px: 데모 출장 이름이 보임`);
      check(await p.evaluate(() => new Date().getFullYear() === 2026 && new Date().getMonth() === 11 && new Date().getDate() === 21), `${vp.width}px: 시계가 12/21`);
      check(await p.evaluate(() => [...window.__store.keys()].filter((k) => k.startsWith("receipts/")).length) === 15, `${vp.width}px: 영수증 15건이 들어 있음`);
      check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${vp.width}px: 가로로 넘치지 않음`);
      await p.screenshot({ path: path.join(__dirname, "..", "shots", `site-${vp.width}.png`) });
      // the case study rides along at case-study/: every picture loads, nothing spills sideways
      await p.goto("file://" + path.join(dir, "case-study", "index.html")); await p.waitForLoadState("load");
      const cs = await p.evaluate(() => ({ title: document.title, imgs: document.images.length, broken: [...document.images].filter((i) => !i.complete || !i.naturalWidth).map((i) => i.getAttribute("src")), wide: document.documentElement.scrollWidth > innerWidth + 1 }));
      check(cs.title === "Field Log 사례 연구" && cs.imgs > 0, `${vp.width}px: 사례 연구가 열림 (사진 ${cs.imgs}장)`);
      check(!cs.broken.length, `${vp.width}px: 사례 연구 사진이 모두 열림${cs.broken.length ? " · 깨짐 " + cs.broken.join(", ") : ""}`);
      check(!cs.wide, `${vp.width}px: 사례 연구가 가로로 넘치지 않음`);
    }
  } finally { await b.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  console.log("errors: " + (errs.length ? JSON.stringify(errs) : "none"));
})().catch((e) => { console.log("CRASH " + e.message); process.exit(1); });
