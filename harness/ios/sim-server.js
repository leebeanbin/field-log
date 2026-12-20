// Usage: node ios/sim-server.js, then  xcrun simctl openurl booted "http://localhost:8766/?s=period"
//        and  xcrun simctl io booted screenshot out.png   (scenes: home stats goal end issue collect period bottom)
// Serves the app with the mock runtime for iOS Simulator Safari. ?s=<scene> seeds the demo data, fixes the clock to
// 12/19 14:00, opens one screen and reports layout measurements to /log (printed as JSON lines).
const http = require("http"), fs = require("fs"), path = require("path");
const H = path.join(__dirname, "..", "..");
const PORT = 8766;
const SKELETON = `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>`;
const CLOCK = `<script>(()=>{const R=Date,off=new R(2026,11,19,14,0,0)-R.now();class D extends R{constructor(...a){super(...(a.length?a:[R.now()+off]))}static now(){return R.now()+off}}window.Date=D;})();</script>`;
const DRIVER = `<script>(async()=>{
const q=new URLSearchParams(location.search),s=q.get("s")||"home",sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
try{localStorage.clear()}catch{}
while(!document.querySelector("#tabs")||!window.__db) await sleep(50);
const seed=__SEED__;
for(const w of seed) window.__db.seed(w.collection+"/"+w.doc_id,w.data);
await sleep(900);
const click=async(sel)=>{const el=document.querySelector(sel);if(el){el.click();await sleep(600);}return !!el;};
const byText=async(t)=>{const el=[...document.querySelectorAll("button")].find(b=>b.textContent.includes(t));if(el){el.click();await sleep(600);}};
if(s==="stats"){const el=document.getElementById("statsT")?.closest("section");if(el)window.scrollTo(0,el.getBoundingClientRect().top+scrollY-70);}
if(s==="goal") await click("#goalCard button");
if(s==="end") await click("#endNow");
if(s==="issue") await click("#issueTab");
if(s==="collect") await click("#scCollect");
if(s==="period"){await click('[data-tab="report"]');await click('#rMode button[data-v="기간 보고"]');await click('#rPreset button[data-v="최근 3일"]');}
if(s==="bottom") window.scrollTo(0,document.documentElement.scrollHeight);
document.activeElement?.blur?.();
await sleep(500);
const probe=document.createElement("div");probe.style.cssText="position:fixed;top:0;left:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);visibility:hidden";document.body.appendChild(probe);
const cs=getComputedStyle(probe),inset={top:cs.paddingTop,right:cs.paddingRight,bottom:cs.paddingBottom,left:cs.paddingLeft};probe.remove();
const vis=(el)=>{const r=el.getBoundingClientRect(),st=getComputedStyle(el);return r.width>0&&r.height>0&&st.visibility!=="hidden"&&r.bottom>0&&r.top<innerHeight;};
const ctl=[...document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[role=button],label:has(input[type=file])')].filter(vis);
const hit=(el)=>{const r=el.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)];};
const small=ctl.filter(el=>{if(el.matches('input[type=file]'))return false;const [w,h]=hit(el);const st=getComputedStyle(el,"::after");const pad=el.classList.contains("hit");return !pad&&(w<44||h<44);}).map(el=>(el.id||el.getAttribute("aria-label")||el.textContent.trim().slice(0,12))+" "+hit(el).join("x"));
const tabs=document.querySelector("#tabs")?.getBoundingClientRect(),dock=document.querySelector("#dock")?.getBoundingClientRect(),dlg=document.querySelector('[role=dialog]')?.getBoundingClientRect();
const out={scene:s,ua:navigator.userAgent.match(/OS [\\d_]+/)?.[0],viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,inset,overflowX:document.documentElement.scrollWidth>innerWidth,
 tabsBottom:tabs&&Math.round(tabs.bottom),dockTop:dock&&Math.round(dock.top),dialog:dlg&&[Math.round(dlg.top),Math.round(dlg.bottom)],controls:ctl.length,smallNoHitArea:small,fontPx:getComputedStyle(document.body).fontSize};
fetch("/log",{method:"POST",body:JSON.stringify(out)});document.title="ready "+s;
})();</script>`;
// A copy of real data, if you have one, stays outside the repo: REAL_DATA=/path/to/dir (one folder per collection).
const REAL = process.env.REAL_DATA || "";
const realSeed = () => !REAL ? [] : fs.readdirSync(REAL).filter((c) => fs.statSync(path.join(REAL, c)).isDirectory()).flatMap((c) =>
  fs.readdirSync(path.join(REAL, c)).filter((f) => f.endsWith(".json")).map((f) => ({ collection: c, doc_id: f.slice(0, -5), data: JSON.parse(fs.readFileSync(path.join(REAL, c, f), "utf8")) })));
const MOCK = fs.readFileSync(H + "/harness/mock.js", "utf8");
http.createServer((req, res) => {
  if (req.url === "/log") { let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => { console.log(b); res.end("ok"); }); return; }
  if (req.url.startsWith("/_blob/")) { res.writeHead(200, { "content-type": "image/png" }); res.end(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64")); return; }
  const app = fs.readFileSync(H + "/app/expense-app.html", "utf8");
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  // ?d=real: a local copy of the real ledger (scratchpad only) at the real clock; otherwise the demo seed at 12/19 14:00.
  const real = /[?&]d=real/.test(req.url);
  res.end(SKELETON + (real ? "" : CLOCK) + `<script>${MOCK}</script>` + app + DRIVER.replace("__SEED__", JSON.stringify(real ? realSeed() : require(H + "/demo/seed.json"))) + "</body></html>");
}).listen(PORT, () => console.log("listening " + PORT));
