#!/usr/bin/env node
// 공개물 개인정보 검사: 저장소에 실제 사람·계정·카드·연락처가 들어가지 않게, push(CI)와 커밋(pre-commit) 때 막습니다.
//   node tools/privacy/check.js            추적 중인 모든 글 파일
//   node tools/privacy/check.js --staged   커밋하려고 올린 파일만 (pre-commit)
//   node tools/privacy/check.js --msg F    커밋 메시지 파일 F (commit-msg)
//   node tools/privacy/check.js --push     push할 커밋마다 바뀐 파일과 커밋 메시지 (pre-push, 표준 입력으로 범위를 받음)
// 1) 모양으로 찾는 것: 개인 메일 주소, Gmail 계정 링크(authuser=), 카드 끝자리(••••1234), 휴대폰 번호.
// 2) 이름으로 찾는 것: 실제 이름·회사 이름은 목록 자체도 공개하면 안 되므로, 키를 넣은 해시(HMAC-SHA256)만
//    deny.hmac에 둡니다. 키(PRIVACY_KEY)는 소유자의 Mac(~/.config/field-log/privacy-key)과 GitHub Actions 비밀에만
//    있습니다. 이름은 짧아서 그냥 해시면 전부 대입해 되찾을 수 있기 때문입니다. 키가 없으면 2)는 건너뛰고 알립니다.
// 그림·PDF 같은 바이너리는 보지 않습니다(우연히 같은 바이트가 나옴). 걸리면 파일:줄과 종류만 보여 줍니다. 걸린 값은 한 글자도
// 찍지 않습니다(CI 기록은 공개라, 메일 앞뒤 글자와 길이만으로도 사람을 짐작할 수 있음). 이름은 길이만.
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto"), { execFileSync } = require("child_process");
const root = path.join(__dirname, "..", "..");
const argv = process.argv.slice(2);
const staged = argv.includes("--staged"), push = argv.includes("--push"), msgFile = argv.includes("--msg") ? argv[argv.indexOf("--msg") + 1] : null;
const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
const gitBuf = (...a) => execFileSync("git", a, { cwd: root, maxBuffer: 1 << 28 });
const ZERO = /^0+$/;
// What to read: [label, () => Buffer]. Labels are file paths (or "커밋 <sha> 메시지"), never the content.
const items = [];
if (msgFile) items.push(["커밋 메시지", () => fs.readFileSync(path.resolve(msgFile))]);
else if (push) {
  // pre-push gives "<local ref> <local sha> <remote ref> <remote sha>" per line; a new branch has remote sha 0…0,
  // then every commit not on any remote branch yet is checked. A branch delete (local sha 0…0) has nothing to send.
  const shas = new Set();
  for (const line of fs.readFileSync(0, "utf8").split("\n").filter(Boolean)) {
    const [, local, , remote] = line.split(" ");
    if (!local || ZERO.test(local)) continue;
    const range = remote && !ZERO.test(remote) ? [`${remote}..${local}`] : [local, "--not", "--remotes"];
    for (const c of git("rev-list", ...range).split("\n").filter(Boolean)) shas.add(c);
  }
  for (const c of shas) {
    items.push([`커밋 ${c.slice(0, 8)} 메시지`, () => gitBuf("log", "-1", "--format=%B", c)]);
    for (const f of git("diff-tree", "--root", "--no-commit-id", "-r", "--name-only", "--diff-filter=ACMR", c).split("\n").filter(Boolean))
      items.push([`${f} (커밋 ${c.slice(0, 8)})`, () => gitBuf("show", `${c}:${f}`), f]);
  }
} else {
  for (const f of (staged ? git("diff", "--cached", "--name-only", "--diff-filter=ACMR") : git("ls-files")).split("\n").filter(Boolean))
    items.push([f, () => (staged ? gitBuf("show", ":" + f) : fs.readFileSync(path.join(root, f))), f]);
}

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

const hits = [];
for (const [f, read, file] of items) {
  if (file && file.startsWith("tools/privacy/")) continue; // the patterns themselves
  let buf; try { buf = read(); } catch { continue; }
  if (buf.subarray(0, 8000).includes(0)) continue; // binary
  const lines = buf.toString("utf8").split("\n");
  lines.forEach((line, i) => {
    for (const [what, re] of SHAPES) for (const m of line.matchAll(re)) {
      if (/noreply|example|users\.noreply\.github\.com/i.test(m[0])) continue;
      hits.push(`${f}:${i + 1}  ${what}`);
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
console.log(`개인정보 검사 통과 · ${msgFile ? "커밋 메시지" : push ? `push할 파일·메시지 ${items.length}개` : `파일 ${items.length}개`}${KEY ? ` · 이름 ${want.size}개` : ""}`);
