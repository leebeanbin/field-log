  // 보안: a cell that starts with = + - @ (or tab / CR) would run as a formula in Excel or Sheets — a vendor read from a
  // mail like "=HYPERLINK(…)" must stay text, so it gets a leading '. Plain numbers (-12.50) stay numbers.
  const csvCell = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[\x22,\n\r]/.test(s) ? `"${s.replace(/\x22/g, '""')}"` : s; // \x22 = " (kept out of regexes for the test loader)
  };
  // The same guard for a copied table (TSV, pasted into Excel or Sheets): tabs and line breaks inside a cell become
  // spaces (so a cell can't split into two, the second starting with =), and a cell that starts — after spaces — with
  // = + - @ or a quote (which would open a quoted cell across tabs) gets a leading '. Plain numbers stay numbers.
  const tsvCell = (v) => {
    const s = String(v ?? "").replace(/[\t\r\n]+/g, " ");
    return /^\s*[=+\-@\x22]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? "'" + s : s;
  };

  const safeName = (s) => String(s || "").replace(/[\\/:*?"<>|\s]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "영수증";

  const EXT = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/heic": "heic" };

  // A delivery order reads "UberEats-가게" so the shop name survives the 40-character cut.
  const vendorName = (v) => { const m = /^(.*?)\s*\((Uber Eats|DoorDash)\)$/.exec(v || ""); return safeName(m ? `${m[2].replace(" ", "")}-${m[1]}` : v); };
  // Same naming as the receipt folders (tools/receipts): 날짜/구분/날짜_시각_업체[_용도]_금액USD.ext — the ZIP export and
  // the folder on disk name every file the same way.
  // Only checked pieces go into the path (date, time, category from fixed lists; names through vendorName), so a
  // crafted record can't point the ZIP or the Mac folder anywhere else.
  function receiptPath(r) {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || "")) ? r.date : "날짜없음", c = CATS.includes(r.category) ? r.category : "기타", t = /^\d{2}:\d{2}$/.test(String(r.time || "")) ? r.time.replace(":", "") : "0000";
    return `${d}/${c}/${d}_${t}_${vendorName(r.vendor)}${purposeOf(r) ? "_" + purposeOf(r).replace(/\s/g, "") : ""}_${amountStr(r.cents)}${CFG.currency}.${EXT[r.origType || r.fileType] || "bin"}`; // named after the original
  }

  // The expense table, one array per line (head first): the CSV file and the copied TSV are made from the same cells.
  function receiptsTable(rows) {
    // id and 파일 지문 let tools/receipts match each row to its file on disk.
    const L = [["날짜", "시각", "구분", "용도", "하루 한도", "업체", `금액(${CFG.currency})`, "결제자", "메모", "첨부", "id", "파일 지문", "인원", "종이 영수증"]];
    for (const { list } of rows) for (const r of list)
      L.push([r.date, r.time, r.category, purposeOf(r), isFree(r) ? "포함" : "한도 밖 경비", r.vendor, amountStr(r.cents), r.payer, r.note, r.fileId || r.origArchived ? receiptPath(r) : "", r.id || "", r.fileHash || "", r.people || "", r.paper ? "있음" : ""]);
    return L;
  }
  const receiptsCsv = (rows) => "\uFEFF" + receiptsTable(rows).map((l) => l.map(csvCell).join(",")).join("\r\n") + "\r\n";
  // 보안: 복사용 표는 칸마다 tsvCell로 (완성된 CSV의 ,를 탭으로 바꾸면 따옴표 안의 , 뒤가 새 칸이 되어 수식 방어가 깨짐).
  const receiptsTsv = (rows) => receiptsTable(rows).map((l) => l.map(tsvCell).join("\t")).join("\n") + "\n";

  // Minimal stored (uncompressed) ZIP writer: receipts are already-compressed JPG/PDF, so deflate would gain little.
  const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();

  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

  function makeZip(files) {
    const enc = new TextEncoder(), parts = [], central = [], n0 = new Date();
    const dt = ((n0.getHours() << 11) | (n0.getMinutes() << 5) | (n0.getSeconds() >> 1)) & 0xffff;
    const dd = (((n0.getFullYear() - 1980) << 9) | ((n0.getMonth() + 1) << 5) | n0.getDate()) & 0xffff;
    let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), n = f.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
      h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, name.length, true);
      parts.push(h, name, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
      c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(c, name);
      off += 30 + name.length + n;
    }
    const size = central.reduce((a, p) => a + p.byteLength, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, e], { type: "application/zip" });
  }
