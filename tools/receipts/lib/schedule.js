// 내 Mac의 스케줄러 (launchd). Two jobs, both reversible with `schedule uninstall`:
//   ….receipts.inbox  keeps `inbox --watch` running (started at login, restarted if it stops): receipt PDFs that land
//                     in Downloads are sorted at once.
//   ….receipts.daily  every morning at 07:00: `daily` = upkeep + verify, and a macOS notification only when something
//                     needs a look. Its own logs are trimmed (newest 256 KB kept), like everything else here.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const LABEL = "com.trip-ledger.receipts";
const AGENTS = path.join(os.homedir(), "Library", "LaunchAgents");
const LOGS = path.join(os.homedir(), "Library", "Logs", "trip-ledger");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function plist({ label, args, keepAlive, at }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key><array>${args.map((a) => `<string>${esc(a)}</string>`).join("")}</array>
  ${keepAlive ? "<key>RunAtLoad</key><true/><key>KeepAlive</key><true/>" : ""}
  ${at ? `<key>StartCalendarInterval</key><dict><key>Hour</key><integer>${at.h}</integer><key>Minute</key><integer>${at.m}</integer></dict>` : ""}
  <key>StandardOutPath</key><string>${esc(path.join(LOGS, label.split(".").pop() + ".log"))}</string>
  <key>StandardErrorPath</key><string>${esc(path.join(LOGS, label.split(".").pop() + ".log"))}</string>
  <key>ProcessType</key><string>Background</string>
</dict></plist>
`;
}
function jobs(root) {
  const cli = path.join(__dirname, "..", "cli.js"), node = process.execPath;
  return [
    { label: `${LABEL}.inbox`, args: [node, cli, "inbox", "--watch", "--root", root], keepAlive: true },
    { label: `${LABEL}.daily`, args: [node, cli, "daily", "--root", root], at: { h: 7, m: 0 } },
  ];
}
const uid = () => process.getuid();
const launchctl = (...a) => { try { return execFileSync("launchctl", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return e.stdout || ""; } };
function install(root) {
  fs.mkdirSync(AGENTS, { recursive: true }); fs.mkdirSync(LOGS, { recursive: true });
  for (const j of jobs(root)) {
    const file = path.join(AGENTS, j.label + ".plist");
    launchctl("bootout", `gui/${uid()}`, file);
    fs.writeFileSync(file, plist(j));
    launchctl("bootstrap", `gui/${uid()}`, file);
  }
  return status();
}
function uninstall() {
  for (const j of jobs("")) { const file = path.join(AGENTS, j.label + ".plist"); launchctl("bootout", `gui/${uid()}`, file); fs.rmSync(file, { force: true }); }
  return status();
}
function status() {
  return jobs("").map((j) => {
    const out = launchctl("print", `gui/${uid()}/${j.label}`);
    return { label: j.label, installed: fs.existsSync(path.join(AGENTS, j.label + ".plist")), state: (/state = ([\w ]+)/.exec(out) || [])[1] || (out ? "loaded" : "not loaded"), log: path.join(LOGS, j.label.split(".").pop() + ".log") };
  });
}
// Keep each log to its newest `keep` bytes.
function trimLogs(keep = 256 * 1024) {
  if (!fs.existsSync(LOGS)) return 0;
  let n = 0;
  for (const f of fs.readdirSync(LOGS)) { const p = path.join(LOGS, f), st = fs.statSync(p); if (st.size > keep) { const b = fs.readFileSync(p); fs.writeFileSync(p, b.subarray(b.length - keep)); n++; } }
  return n;
}
// A macOS notification (only when something needs a look).
// The text goes to AppleScript as arguments, never pasted into the script, so nothing in it can run as script.
function notify(title, text) { try { execFileSync("osascript", ["-e", "on run argv", "-e", "display notification (item 1 of argv) with title (item 2 of argv)", "-e", "end run", String(text).slice(0, 200), String(title).slice(0, 80)], { stdio: "ignore" }); } catch {} }
module.exports = { install, uninstall, status, trimLogs, notify, plist, jobs, LOGS };
