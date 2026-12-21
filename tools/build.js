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
  "issues/rules.js", "expense/rules.js", "attendance/rules.js", "collection/rules.js", "scope/rules.js", "reporting/rules.js", "reporting/export.js",
  "expense/read.js", "expense/files.js", "expense/intake.js", "expense/mailwatch.js", "messaging/rules.js", "storage/rules.js", "storage/upkeep.js", "trip/rules.js",
  "issues/ui.js", "expense/ui.js", "attendance/ui.js", "collection/ui.js", "scope/ui.js", "collection/analysis.js", "reporting/ui.js", "storage/ui.js", "messaging/ui.js", "trip/ui.js",
  "app/ui.js", "app/main.js",
];
const src = (f) => fs.readFileSync(path.join(ROOT, "src", f), "utf8").replace(/\n+$/, "");
const listed = new Set(ORDER), onDisk = [];
for (const d of fs.readdirSync(path.join(ROOT, "src"), { withFileTypes: true })) if (d.isDirectory())
  for (const f of fs.readdirSync(path.join(ROOT, "src", d.name))) if (f.endsWith(".js")) onDisk.push(`${d.name}/${f}`);
const stray = onDisk.filter((f) => !listed.has(f));
if (stray.length) { console.error("src files not in the build order: " + stray.join(", ")); process.exit(1); }
const body = ORDER.map((f) => `  // ━━━━━━━━━━ src/${f} ━━━━━━━━━━\n${src(f)}`).join("\n\n");
const page = src("page.html").replace("/*@@APP@@*/", () => body) + "\n";
const out = path.join(ROOT, "app", "expense-app.html");
if (process.argv.includes("--check")) {
  const same = fs.readFileSync(out, "utf8") === page;
  console.log(same ? "app/expense-app.html is up to date with src/" : "app/expense-app.html differs from src/ — run: node tools/build.js");
  process.exit(same ? 0 : 1);
}
fs.writeFileSync(out, page);
console.log(`built app/expense-app.html · ${ORDER.length} files · ${page.split("\n").length} lines`);
