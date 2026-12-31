// Builds the one-file artifact app/expense-app.html from src/. The app is organized by domain (DDD, kept light):
// each folder is one part of the trip — shared · trip · expense · attendance · issues · collection · reporting · app —
// with its rules (pure functions, unit-tested) and its screens. No layers beyond that.
// The files share one scope inside the page's closure, in the order below: shared pieces first, then each domain's
// rules, then the screens, then the app that puts them together.
// Usage: node tools/build.js          write app/expense-app.html
//        node tools/build.js --check  fail if app/expense-app.html is not what src/ builds (CI)
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const ORDER = [
  "shared/core.js", "shared/ui.js",
  "issues/rules.js", "expense/rules.js", "attendance/rules.js", "collection/rules.js", "scope/rules.js", "reporting/rules.js", "reporting/export.js", "reporting/formal.js", "reporting/pdf.js",
  "expense/read.js", "expense/files.js", "expense/intake.js", "expense/mailwatch.js", "messaging/rules.js", "storage/rules.js", "storage/upkeep.js", "trip/rules.js",
  "issues/ui.js", "expense/ui.js", "attendance/ui.js", "collection/ui.js", "scope/ui.js", "collection/analysis.js", "reporting/ui.js", "storage/ui.js", "messaging/ui.js", "trip/ui.js",
  "app/normalize.js", "app/ui.js", "app/main.js",
];
const src = (f) => fs.readFileSync(path.join(ROOT, "src", f), "utf8").replace(/\n+$/, "");
const listed = new Set(ORDER), onDisk = [];
for (const d of fs.readdirSync(path.join(ROOT, "src"), { withFileTypes: true })) if (d.isDirectory())
  for (const f of fs.readdirSync(path.join(ROOT, "src", d.name))) if (f.endsWith(".js")) onDisk.push(`${d.name}/${f}`);
const stray = onDisk.filter((f) => !listed.has(f));
if (stray.length) { console.error("src files not in the build order: " + stray.join(", ")); process.exit(1); }
const body = ORDER.map((f) => `  // ━━━━━━━━━━ src/${f} ━━━━━━━━━━\n${src(f)}`).join("\n\n");
// Safety checks for the one-scope join (a reviewer's point: a second top-level `function fmt` silently replaces the
// first, a second `const` blanks the page, and nothing said so).
// 1. Every top-level name (two-space indent) is declared once across all files.
const seen = new Map(), clash = [];
for (const f of ORDER) for (const m of src(f).matchAll(/^  (?:async )?(?:function\*?|const|let|class) ([A-Za-z_$][\w$]*)/gm)) {
  if (seen.has(m[1]) && seen.get(m[1]) !== f) clash.push(`${m[1]} (${seen.get(m[1])} · ${f})`); else if (seen.has(m[1])) clash.push(`${m[1]} (twice in ${f})`); seen.set(m[1], f);
}
if (clash.length) { console.error("top-level names declared more than once: " + clash.join(", ")); process.exit(1); }
// 2. The joined code parses (a syntax error otherwise shows up only as a blank page in the browser).
try { new (require("vm").Script)(`(function(){\n${body}\n})`, { filename: "app-body.js" }); } catch (e) { console.error("the joined app does not parse: " + e.message); process.exit(1); }
// 3. A fixed id written in two places: two of them on screen at once breaks getElementById, aria references and tests.
//    Listed, not fatal (most pairs never render together); known pairs that do are fixed in the source.
const ids = new Map();
for (const f of ORDER) for (const m of src(f).matchAll(/\bid="([A-Za-z][\w-]*)"/g)) ids.set(m[1], [...(ids.get(m[1]) || []), f]);
const dupIds = [...ids].filter(([, fs]) => fs.length > 1);
if (process.env.IDS) console.log("ids written more than once: " + dupIds.map(([k, fs]) => `${k}×${fs.length}`).join(", "));
// Tailwind: scan exactly what goes into the page (page.html + every src file) and inline the CSS it needs, minified.
// Same version the play CDN served (3.4.17), from harness/node_modules (npm ci there first).
const need = (m) => require(path.join(ROOT, "harness", "node_modules", m));
async function tailwindCss(html) {
  const tailwind = need("tailwindcss"), postcss = need("postcss");
  const config = { ...require("./tailwind.config.js"), content: [{ raw: html, extension: "html" }] };
  const r = await postcss([tailwind(config)]).process("@tailwind base;\n@tailwind components;\n@tailwind utilities;", { from: undefined });
  return r.css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "").replace(/\s*([{};,>])\s*/g, "$1").replace(/;}/g, "}");
}
(async () => {
  const shell = src("page.html").replace("/*@@APP@@*/", () => body);
  const css = await tailwindCss(shell);
  const page = shell.replace("/*@@TAILWIND@@*/", () => css) + "\n";
  const out = path.join(ROOT, "app", "expense-app.html");
  if (process.argv.includes("--check")) {
    const same = fs.readFileSync(out, "utf8") === page;
    console.log(same ? "app/expense-app.html is up to date with src/" : "app/expense-app.html differs from src/ — run: node tools/build.js");
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(out, page);
  console.log(`built app/expense-app.html · ${ORDER.length} files · ${page.split("\n").length} lines · tailwind ${(css.length / 1024).toFixed(0)} KB`);
})().catch((e) => { console.error(e); process.exit(1); });
