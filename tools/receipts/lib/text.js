// What a receipt PDF says (date, time, total), read with pdftotext when it is installed. The text of each file is cached
// by its SHA-256 under <root>/.cache/text, so a file is read once however often it is checked.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

let has = null;
const hasPdftotext = () => { if (has === null) { try { execFileSync("pdftotext", ["-v"], { stdio: "ignore" }); has = true; } catch { has = false; } } return has; };

function pdfText(file, sha, cacheDir) {
  const c = cacheDir && sha ? path.join(cacheDir, sha + ".txt") : null;
  if (c && fs.existsSync(c)) return { text: fs.readFileSync(c, "utf8"), cached: true };
  if (!/\.pdf$/i.test(file) || !hasPdftotext()) return { text: "", cached: false };
  let text = "";
  try { text = execFileSync("pdftotext", ["-layout", file, "-"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch {}
  if (c) { fs.mkdirSync(cacheDir, { recursive: true }); fs.writeFileSync(c, text); }
  return { text, cached: false };
}

const MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
// Uber / Uber Eats receipt text → { date: "YYYY-MM-DD", time: "HH:MM", cents, kind: "ride" | "eats" | "" } (fields may be null).
function parseReceipt(text) {
  const d = /([A-Z][a-z]{2}) (\d{1,2}), (\d{4})/.exec(text), t = /(\d{1,2}):(\d{2}) ?([AP]M)/.exec(text), tot = /Total\s+\$?([\d,]+\.\d{2})/.exec(text);
  const p2 = (n) => String(n).padStart(2, "0");
  return {
    date: d && MON[d[1]] ? `${d[3]}-${p2(MON[d[1]])}-${p2(d[2])}` : null,
    time: t ? `${p2((+t[1] % 12) + (t[3] === "PM" ? 12 : 0))}:${t[2]}` : null,
    cents: tot ? Math.round(parseFloat(tot[1].replace(/,/g, "")) * 100) : null,
    kind: /Thanks for riding/.test(text) ? "ride" : /Uber Eats|ordered from|Thanks for ordering/i.test(text) ? "eats" : "",
  };
}
module.exports = { pdfText, parseReceipt, hasPdftotext };
