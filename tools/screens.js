#!/usr/bin/env node
// README screenshots, taken from the public demo (tools/site.js): made-up data only, clock fixed at 12/21 15:00.
// Retake them after a visible change: node tools/screens.js   (needs harness/ npm ci, and CHROMIUM_PATH or a Playwright Chromium)
const { chromium } = require(require.resolve("playwright-core", { paths: [require("path").join(__dirname, "..", "harness")] }));
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const root = path.join(__dirname, "..");
const out = path.join(root, "docs", "screenshots");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "screens-"));
  execFileSync(process.execPath, [path.join(__dirname, "site.js"), dir], { stdio: "ignore" });
  const url = "file://" + path.join(dir, "index.html");
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const open = async (viewport, scheme = "light") => {
    const p = await (await b.newContext({ viewport, deviceScaleFactor: 2, colorScheme: scheme })).newPage();
    // The real ledger has Claude; the public demo does not and says so in a banner. For pictures of the app as it is
    // used, the page gets an inert sample capability (never called while taking these), so that banner is not shown.
    await p.addInitScript(() => {
      let real;
      const sample = Object.assign(async () => { throw { code: "unavailable" }; }, { json: async () => { throw { code: "unavailable" }; }, limits: async () => ({ images: { maxCount: 5 } }) });
      Object.defineProperty(window, "claude", { configurable: true, get: () => real, set: (v) => { real = { use: async (n) => (n === "sample" ? sample : v.use(n)) }; } });
    });
    await p.goto(url); await p.waitForSelector("#tabs"); await sleep(900);
    return p;
  };
  const tab = async (p, k, view) => {
    await p.click(`[data-tab="${k}"]`); await sleep(500);
    if (view) { await p.click(view); await sleep(500); }
    await p.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
  };
  const shots = [];
  try {
    const phone = { width: 393, height: 852 };
    let p = await open(phone);
    const take = async (name) => { await p.screenshot({ path: path.join(out, name + ".png") }); shots.push(name); };
    await take("phone-today");
    await tab(p, "act"); await take("phone-timeline");
    await tab(p, "act", "#viewMoney"); await take("phone-money"); // v62: 경비는 타임라인 위 카드에서 엽니다
    await tab(p, "analysis"); await take("phone-analysis");
    await tab(p, "report"); await take("phone-report");
    p = await open(phone, "dark"); await take("phone-today-dark");
    p = await open({ width: 1280, height: 800 }); await take("desktop-today");
    await tab(p, "analysis"); await take("desktop-analysis");
  } finally { await b.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  console.log("docs/screenshots: " + shots.join(" · "));
})().catch((e) => { console.error(e); process.exit(1); });
