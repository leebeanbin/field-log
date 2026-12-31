// Loads the app's pure calculation functions straight out of app/expense-app.html, so the unit tests check the exact
// code that is published (the app stays one HTML file). The clock is fixed: `now` is the local time the functions see
// through Date.now(), new Date(), todayStr() and nowMin().
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = fs.readFileSync(process.env.CALC_APP || path.join(__dirname, "..", "app", "expense-app.html"), "utf8");
const NAMES = ["CFG", "REPORT_FIELDS", "normReport", "tripDoc", "newTripDoc", "pad2", "toMin", "hasStr", "isFree", "status", "sums", "limitOf", "workOf", "at", "mailQuery", "gmailDate", "mailView", "mailLink", "hhmm", "rideArrive", "withArrive", "issueSpan",
  "mergeIv", "breakIv", "issueSpan", "issueRange", "issueLines", "issueMinutesIn", "issueMinutes", "pureAt", "checkpoints", "dayStats", "pctStr", "SHIFT_MAX", "openShift", "legalBreak", "breakDue", "planEntry", "HM", "revisePrompt", "applyRevision", "normReceipt", "normDay", "normIssue", "normReportDoc", "TYPES", "changedLines", "REVISE_QUICK", "normPlan", "normPlans", "nightMin", "lastActivity", "liveWork", "liveNet", "liveDefault", "sumStats", "slowImpact", "todayStr", "nowMin",
  "addDays", "hhmmOf", "normNotes", "noteOf", "NOTE_KINDS", "ids", "notesIndex", "prepHay", "squash", "chosung", "CHO", "ALIAS", "makeMatcher", "cumSeries", "dayGap", "normChange", "changeTitle", "changeOrder", "scopeNow", "CHANGE_KINDS", "CHANGE_STATES", "CHANGE_FROM", "planFor", "plannedBreaks", "breaksAfter", "nextPlanned", "planText", "msgStage", "mailHealth", "MSG_STUCK_MIN", "MSG_POLL_LATE_MIN", "ageMin", "isUndone", "goalPlan", "perHr", "PURPOSES", "purposeOf", "ridesBy", "findDuplicate", "inBreak", "ridePurpose", "createBus", "withRetry", "RETRY_CODES", "receiptPath", "vendorName", "safeName", "EXT", "amountStr", "RETENTION", "planUpkeep", "bytesStr", "SCAN", "isPhoto", "keepScan", "validBox", "FILE_OK", "FILE_EXT_TYPE", "FILE_MAX_BYTES", "DROP_MAX", "okType", "fileKind", "fileRefusal", "isQuota", "QUOTA_MSG", "saveErr", "errText", "originalOf", "archiveCode", "receiptsCsv", "receiptsTable", "receiptsTsv", "tsvCell", "csvCell", "normOutline", "dailyText", "dayLabel", "lines", "parts", "short", "WD", "limitLabel", "money", "costLabel", "homeOf", "hm", "OUTLINE_KINDS", "outlineText", "docxBody", "docxParts", "xmlEsc", "formalGaps", "CATS", "senderOk", "senderShapeOk", "mailAddr", "MAIL_TRUST_DEFAULT", "checkQueued", "MAX_CENTS", "mailThread", "mailTime", "normTrust", "realDate", "normalize", "buildPrompt", "REPORT_RULES"];

// Index just past the bracket that closes the one at `i` (skips strings and comments).
function close(s, i) {
  const open = s[i], shut = { "(": ")", "{": "}", "[": "]" }[open];
  let depth = 0;
  for (; i < s.length; i++) {
    const ch = s[i];
    if (ch === '"' || ch === "'" || ch === "`") { const q = ch; for (i++; s[i] !== q; i++) if (s[i] === "\\") i++; continue; }
    if (ch === "/" && s[i + 1] === "/") { i = s.indexOf("\n", i); continue; }
    if (ch === open) depth++;
    else if (ch === shut && --depth === 0) return i + 1;
  }
  throw new Error("unbalanced " + open);
}
function extract(name) {
  const af = SRC.indexOf(`  async function ${name}(`), fn = af >= 0 ? af : SRC.indexOf(`  function ${name}(`);
  if (fn >= 0) { const p = close(SRC, SRC.indexOf("(", fn)); return SRC.slice(fn, close(SRC, SRC.indexOf("{", p))); }
  const c = SRC.indexOf(`  const ${name} = `);
  if (c < 0) throw new Error(`${name} not found in the app`);
  // A one-line const (most are) is that whole line: regexes with quotes or brackets inside can't mislead the scan below.
  const eol = SRC.indexOf("\n", c), line = SRC.slice(c, eol);
  if (line.trimEnd().endsWith(";")) return line;
  // A const runs to the first ";" outside brackets and strings.
  let i = c + 9 + name.length;
  while (SRC[i] !== ";") { if ("({[".includes(SRC[i])) i = close(SRC, i); else if ("\"'`".includes(SRC[i])) i = close2(i); else i++; }
  return SRC.slice(c, i + 1);
}
function close2(i) { const q = SRC[i]; for (i++; SRC[i] !== q; i++) if (SRC[i] === "\\") i++; return i + 1; }

function load(now) {
  const T = now.getTime();
  class FixedDate extends Date {
    constructor(...a) { super(...(a.length ? a : [T])); }
    static now() { return T; }
  }
  const ctx = vm.createContext({ Date: FixedDate, Math, Number, String, JSON, Map, Set, Array, Object, Intl, isNaN, Infinity, NaN, crypto: globalThis.crypto, TextEncoder, Uint8Array });
  vm.runInContext(NAMES.map(extract).join("\n") + `\n;({ ${NAMES.join(", ")} })`, ctx);
  return vm.runInContext(`({ ${NAMES.join(", ")} })`, ctx);
}
module.exports = { load };
