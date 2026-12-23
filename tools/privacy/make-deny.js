#!/usr/bin/env node
// deny.hmac 만들기: 실제 이름·회사 목록(JSON 배열, 저장소 밖 파일)을 키 해시로 바꿉니다. 목록 원문은 저장하지 않습니다.
//   node tools/privacy/make-deny.js ~/somewhere/terms.json > tools/privacy/deny.hmac
const fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const keyFile = path.join(os.homedir(), ".config", "field-log", "privacy-key");
const KEY = process.env.PRIVACY_KEY || fs.readFileSync(keyFile, "utf8").trim();
const terms = [...new Set(JSON.parse(fs.readFileSync(process.argv[2], "utf8")).map((t) => String(t).trim().toLowerCase()).filter((t) => t.length >= 2))];
const rows = terms.map((t) => [/^[가-힣]+$/.test(t) ? "hangul" : "ascii", t.length, crypto.createHmac("sha256", KEY).update(t).digest("hex")]).filter(([k, , ]) => k);
rows.sort((a, b) => a[2].localeCompare(b[2]));
process.stdout.write("# kind length hmac-sha256 (키: PRIVACY_KEY) — tools/privacy/check.js\n" + rows.map((r) => r.join(" ")).join("\n") + "\n");
