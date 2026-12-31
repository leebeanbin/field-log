// Starts the mock server, runs every browser test in order and prints one line per test.
// A test passes when it ends with "errors: none" and never prints "CRASH".
// The 보고서 초안 step in test9 calls the real Claude CLI (`claude -p`) through the server; set SKIP_CLAUDE=1 to skip it.
const { spawn, spawnSync } = require("child_process");
const path = require("path");
const app = path.join(__dirname, "..", "app", "expense-app.html");
const server = spawn(process.execPath, [path.join(__dirname, "server.js"), app, "8765"], { stdio: "ignore" });
const tests = ["test7", "test8", "test9", "test10", "test11", "test12", "test13", "test14", "test15", "test16", "test17", "test18", "test19", "test20", "test21", "test22", "test23", "test24", "test25", "test26", "test27", "test28", "test29", "test30", "test31", "test32", "test33", "test34", "test35", "test36", "test37", "site", "a11y"];
setTimeout(() => {
  let failed = 0;
  for (const t of tests) {
    const r = spawnSync(process.execPath, [path.join(__dirname, "tests", t + ".js")], { cwd: __dirname, encoding: "utf8", timeout: 15 * 60 * 1000, env: process.env });
    const out = (r.stdout || "") + (r.stderr || "");
    const axeViolations = t === "a11y" ? out.split("\n").filter((l) => /^(light|dark):/.test(l) && !/\[\]$/.test(l) && !/validation|first-tab|after-close|focus-after|trap|overflow/.test(l)) : [];
    const ok = !/CRASH/.test(out) && !axeViolations.length && (t === "a11y" ? /light:errors \[\]/.test(out) && /dark:errors \[\]/.test(out) : /errors: (none|\[\])/.test(out));
    if (!ok) failed++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${t}${ok ? "" : "\n" + out.split("\n").slice(-15).join("\n")}`);
  }
  server.kill();
  process.exit(failed ? 1 : 0);
}, 1200);
