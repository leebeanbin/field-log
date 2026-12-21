// The ledger as the app exports it: a ZIP (or an unzipped folder) with 경비내역.csv and every receipt file at
// 날짜/구분/날짜_시각_업체[_용도]_금액USD.ext. Rows carry id and 파일 지문 (SHA-256) since v40.
const fs = require("fs");
const path = require("path");
const { readZip } = require("./zip");

function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((c) => c !== "")) rows.push(row); row = []; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

// → { rows: [{ id, date, time, category, purpose, vendor, cents, file, sha256 }], files: Map(name → Buffer) }
function loadExport(from) {
  const files = new Map();
  if (fs.statSync(from).isDirectory()) {
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.set(path.relative(from, p).split(path.sep).join("/"), fs.readFileSync(p)); } };
    walk(from);
  } else for (const f of readZip(fs.readFileSync(from))) files.set(f.name, f.data);
  const csvName = [...files.keys()].find((n) => /(^|\/)경비내역\.csv$/.test(n));
  if (!csvName) throw new Error("내보낸 파일에 경비내역.csv가 없습니다. 앱의 보고 → 내보내기 → 영수증 원본 묶음(.zip)을 쓰세요.");
  const prefix = csvName.slice(0, csvName.length - "경비내역.csv".length);
  const rows = parseCsv(files.get(csvName).toString("utf8")).map((r) => {
    const amountKey = Object.keys(r).find((k) => k.startsWith("금액"));
    return { id: r.id || "", date: r["날짜"], time: r["시각"], category: r["구분"], purpose: r["용도"] || "", vendor: r["업체"], cents: Math.round(parseFloat(r[amountKey] || "0") * 100),
      file: r["첨부"] ? prefix + r["첨부"] : "", rel: r["첨부"] || "", sha256: r["파일 지문"] || "" };
  });
  return { rows, files };
}
module.exports = { parseCsv, loadExport };
