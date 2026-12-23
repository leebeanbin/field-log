#!/usr/bin/env node
// 공개물 개인정보 검사: 저장소에 실제 사람·계정·카드·연락처가 들어가지 않게, push(CI)와 커밋(pre-commit) 때 막습니다.
//   node tools/privacy/check.js            추적 중인 모든 글 파일
//   node tools/privacy/check.js --staged   커밋하려고 올린 파일만 (pre-commit)
// 1) 모양으로 찾는 것: 개인 메일 주소, Gmail 계정 링크(authuser=), 카드 끝자리(••••1234), 휴대폰 번호.
// 2) 이름으로 찾는 것: 실제 이름·회사 이름은 목록 자체도 공개하면 안 되므로, 키를 넣은 해시(HMAC-SHA256)만
//    deny.hmac에 둡니다. 키(PRIVACY_KEY)는 소유자의 Mac(~/.config/field-log/privacy-key)과 GitHub Actions 비밀에만
//    있습니다. 이름은 짧아서 그냥 해시면 전부 대입해 되찾을 수 있기 때문입니다. 키가 없으면 2)는 건너뛰고 알립니다.
// 그림·PDF 같은 바이너리는 보지 않습니다(우연히 같은 바이트가 나옴). 걸리면 파일:줄과 종류만 보여 줍니다. 값은 가리고, 이름은 한 글자도 보이지 않게 길이만(CI 기록은 공개).
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto"), { execFileSync } = require("child_process");
const root = path.join(__dirname, "..", "..");
const staged = process.argv.includes("--staged");
const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
const files = (staged ? git("diff", "--cached", "--name-only", "--diff-filter=ACMR") : git("ls-files")).split("\n").filter(Boolean);

const SHAPES = [
  ["개인 메일 주소", /[\w.+-]+@(?:gmail|googlemail|naver|daum|hanmail|kakao|nate|outlook|hotmail|live|yahoo|icloud|me|proton(?:mail)?)\.[a-z.]+/gi],
  ["Gmail 계정 링크", /authuser=[^&#\s"'`)]*(?:@|%40)[^&#\s"'`)]+/gi], // whole address, so example.com stays allowed
  ["카드 끝자리", /(?:•{2,}|\*{4}|x{4})\s?\d{4}\b/gi],
  ["휴대폰 번호", /(?<!\d)01[016789][-. ]?\d{3,4}[-. ]?\d{4}(?!\d)/g],
];
const keyFile = path.join(os.homedir(), ".config", "field-log", "privacy-key");
const KEY = process.env.PRIVACY_KEY || (fs.existsSync(keyFile) ? fs.readFileSync(keyFile, "utf8").trim() : "");
const DENY = fs.readFileSync(path.join(__dirname, "deny.hmac"), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
const want = new Map(DENY.map((l) => { const [kind, len, h] = l.split(" "); return [h, { kind, len: +len }]; }));
const lens = { ascii: new Set(), hangul: new Set() };
for (const { kind, len } of want.values()) lens[kind].add(len);
const mac = (s) => crypto.createHmac("sha256", KEY).update(s).digest("hex");
const mask = (s) => s.length <= 2 ? "**" : s[0] + "*".repeat(Math.min(8, s.length - 2)) + s[s.length - 1];

const hits = [];
for (const f of files) {
  if (f.startsWith("tools/privacy/")) continue; // the patterns themselves
  let buf; try { buf = staged ? execFileSync("git", ["show", ":" + f], { cwd: root, maxBuffer: 1 << 28 }) : fs.readFileSync(path.join(root, f)); } catch { continue; }
  if (buf.subarray(0, 8000).includes(0)) continue; // binary
  const lines = buf.toString("utf8").split("\n");
  lines.forEach((line, i) => {
    for (const [what, re] of SHAPES) for (const m of line.matchAll(re)) {
      if (/noreply|example|users\.noreply\.github\.com/i.test(m[0])) continue;
      hits.push(`${f}:${i + 1}  ${what}  ${mask(m[0])}`);
    }
    if (!KEY || !want.size) return;
    for (const w of line.toLowerCase().match(/[a-z0-9][a-z0-9&.\-]*[a-z0-9]/g) || []) if (lens.ascii.has(w.length) && want.get(mac(w))?.kind === "ascii") hits.push(`${f}:${i + 1}  실제 이름·회사  (${w.length}자, 가림)`);
    for (const run of line.match(/[가-힣]+/g) || []) for (const L of lens.hangul) for (let k = 0; k + L <= run.length; k++) {
      const w = run.slice(k, k + L);
      if (want.get(mac(w))?.kind === "hangul") hits.push(`${f}:${i + 1}  실제 이름·회사  (${w.length}자, 가림)`);
    }
  });
}
if (!KEY) console.log("· 이름 검사 건너뜀: PRIVACY_KEY가 없습니다 (모양 검사만 했습니다)");
if (hits.length) { console.log(`개인정보로 보이는 것 ${hits.length}곳 — 지우거나 지어낸 값으로 바꿔 주세요:\n` + [...new Set(hits)].join("\n")); process.exit(1); }
console.log(`개인정보 검사 통과 · 파일 ${files.length}개${KEY ? ` · 이름 ${want.size}개` : ""}`);
