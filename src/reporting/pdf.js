  // PDF and picture exports, drawn on a canvas so Korean shows in any viewer without embedding a font. Reports are laid
  // out on A4 pages (2× for sharpness) — ■/1./3-1. headings, "- " bullets, "| a | b |" tables with a shaded head row
  // repeated on each page — and wrapped as JPEG pages by pdfFromJpegs(), a minimal PDF writer. hoursTableCanvas() draws
  // 근무 시간 총정리 (one row a day + 합계) for a PNG.
  let DL = null; // the downloads capability, set by App once granted
  const PF = (w, px) => `${w} ${px}px "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif`;
  async function canvasFonts() {
    try { await Promise.race([Promise.all([400, 700].map((w) => document.fonts.load(PF(w, 16), "가A1"))), new Promise((r) => setTimeout(r, 2500))]); } catch {}
  }
  function wrapText(cx, t, maxW) {
    const out = [], fit = (s) => cx.measureText(s).width <= maxW;
    let line = "";
    for (const tok of String(t).match(/\S+\s*|\s+/g) || [""]) {
      if (fit((line + tok).trimEnd())) { line += tok; continue; }
      if (line.trim()) out.push(line.trimEnd());
      let w = tok;
      while (w.trimEnd() && !fit(w.trimEnd())) { let k = w.length - 1; while (k > 1 && !fit(w.slice(0, k))) k--; out.push(w.slice(0, k)); w = w.slice(k); }
      line = w;
    }
    if (line.trim() || !out.length) out.push(line.trimEnd());
    return out;
  }
  const utf16Hex = (s) => "FEFF" + [...String(s)].map((c) => { const u = c.codePointAt(0); return u > 0xffff ? [0xd800 + ((u - 0x10000) >> 10), 0xdc00 + ((u - 0x10000) & 1023)].map((x) => x.toString(16).padStart(4, "0")).join("") : u.toString(16).padStart(4, "0"); }).join("").toUpperCase();
  function pdfFromJpegs(pages, title = "") {
    const enc = new TextEncoder(), parts = [], offs = [];
    let len = 0;
    const push = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body, stream) => { offs[n] = len; push(`${n} 0 obj\n${body}\n`); if (stream) { push("stream\n"); push(stream); push("\nendstream\n"); } push("endobj\n"); };
    const n = pages.length, info = 3 + n * 3, W = 595.28, H = 841.89;
    push("%PDF-1.4\n"); push(new Uint8Array([37, 226, 227, 207, 211, 10]));
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] /Count ${n} >>`);
    pages.forEach((p, i) => {
      const pg = 3 + i * 3, c = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /I${i} Do Q`);
      obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /I${i} ${pg + 1} 0 R >> >> /Contents ${pg + 2} 0 R >>`);
      obj(pg + 1, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.data.length} >>`, p.data);
      obj(pg + 2, `<< /Length ${c.length} >>`, c);
    });
    obj(info, `<< /Title <${utf16Hex(title)}> /Producer (trip ledger) >>`);
    const xref = len;
    push(`xref\n0 ${info + 1}\n0000000000 65535 f \n${offs.slice(1).map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${info + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: "application/pdf" });
  }
  const jpegOf = (cv) => new Promise((res, rej) => cv.toBlob((b) => (b ? b.arrayBuffer().then((a) => res({ data: new Uint8Array(a), w: cv.width, h: cv.height }), rej) : rej(new Error("이미지 변환 실패"))), "image/jpeg", 0.92));
  // text → PDF Blob. head: { title, sub }. A first line "[일일 보고] …" becomes the subtitle when none is given.
  async function reportPdf(text, head = {}) {
    await canvasFonts();
    let ls = String(text || "").replace(/\r/g, "").split("\n");
    let { title = "보고서", sub = "" } = head;
    const m0 = /^\[([^\]]+)\]\s*(.*)$/.exec(ls[0] || "");
    if (m0) { if (!sub) sub = m0[2]; ls = ls.slice(1); }
    const S = 2, W = 595, H = 842, M = 54, CW = W - 2 * M, BOT = H - M - 16, INK = "#1b1d21", MUTED = "#6b7280";
    const pages = [];
    let cx, y;
    const newPage = () => {
      const cv = document.createElement("canvas"); cv.width = W * S; cv.height = H * S;
      cx = cv.getContext("2d"); cx.scale(S, S); cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, H); pages.push(cv); y = M;
    };
    const put = (t, { size = 10.5, weight = 400, x = M, w = CW, color = INK, lh = 1.6, after = 3, mark } = {}) => {
      cx.font = PF(weight, size);
      wrapText(cx, t, w).forEach((l, k) => {
        if (y + size * lh > BOT) newPage();
        cx.font = PF(weight, size); cx.fillStyle = color;
        if (k === 0 && mark) cx.fillText(mark, x - 11, y + size);
        cx.fillText(l, x, y + size); y += size * lh;
      });
      y += after;
    };
    const bold = (s) => s.replace(/\*\*([^*]+)\*\*/g, "$1");
    const table = (rowsT) => {
      const data = rowsT.filter((r) => !/^\|(\s*:?-+:?\s*\|)+$/.test(r)).map((r) => r.slice(1, -1).split("|").map((c) => bold(c.trim())));
      if (!data.length) return;
      const nc = Math.max(...data.map((r) => r.length)), fs = 9.5, pad = 5, lh = fs * 1.45;
      cx.font = PF(700, fs);
      const nat = Array.from({ length: nc }, (_, j) => Math.max(34, ...data.map((r) => cx.measureText(r[j] || "").width + 2 * pad + 1)));
      const sum = nat.reduce((a, b) => a + b, 0);
      let ws;
      if (sum <= CW) ws = nat.map((v) => (v * CW) / sum);
      else { const cap = CW / nc, small = nat.filter((v) => v <= cap).reduce((a, b) => a + b, 0), big = nat.filter((v) => v > cap).reduce((a, b) => a + b, 0); ws = nat.map((v) => (v <= cap ? v : (v * (CW - small)) / big)); }
      const row = (r, head) => {
        cx.font = PF(head ? 700 : 400, fs);
        const cells = ws.map((w, j) => wrapText(cx, r[j] || "", w - 2 * pad));
        const h = Math.max(...cells.map((c) => c.length)) * lh + 2 * pad - (lh - fs) * 0.6;
        if (y + h > BOT) { newPage(); if (!head) row(data[0], true); }
        if (head) { cx.fillStyle = "#EEF2F7"; cx.fillRect(M, y, CW, h); }
        let x = M;
        cx.strokeStyle = "#a3abb5"; cx.lineWidth = 0.6;
        ws.forEach((w, j) => { cx.strokeRect(x, y, w, h); cx.font = PF(head ? 700 : 400, fs); cx.fillStyle = INK; cells[j].forEach((l, k) => cx.fillText(l, x + pad, y + pad + fs + k * lh - 1)); x += w; });
        y += h;
      };
      data.forEach((r, i) => row(r, i === 0));
      y += 10;
    };
    newPage();
    put(title, { size: 18, weight: 700, lh: 1.35, after: 2 });
    if (sub) put(sub, { size: 10, color: MUTED, after: 4 });
    cx.fillStyle = INK; cx.fillRect(M, y, CW, 1.2); y += 14;
    for (let i = 0; i < ls.length; i++) {
      const raw = ls[i], l = raw.trim();
      if (/^\|.*\|$/.test(l)) { const rowsT = []; for (; i < ls.length && /^\|.*\|$/.test(ls[i].trim()); i++) rowsT.push(ls[i].trim()); i--; table(rowsT); continue; }
      if (!l) { y += 4; continue; }
      if (/^(■|#{1,3}\s)/.test(l)) { if (y > M + 4) y += 8; if (y + 40 > BOT) newPage(); put(bold(l.replace(/^#{1,3}\s/, "")), { size: 12.5, weight: 700, after: 3 }); continue; }
      if (/^\d+-\d+\.\s/.test(l)) { y += 4; if (y + 40 > BOT) newPage(); put(bold(l), { size: 11.5, weight: 700, after: 2 }); continue; }
      if (/^\d+\.\s/.test(l)) { if (y > M + 4) y += 12; if (y + 60 > BOT) newPage(); put(bold(l), { size: 14, weight: 700, after: 1 }); cx.fillStyle = "#c9ced6"; cx.fillRect(M, y, CW, 0.8); y += 8; continue; }
      const lead = raw.match(/^\s*/)[0].length, deep = Math.min(3, Math.floor(lead / 2));
      if (/^[-●•*]\s/.test(l)) { put(bold(l.replace(/^[-●•*]\s/, "")), { x: M + 14 + deep * 14, w: CW - 14 - deep * 14, mark: deep ? "◦" : "•" }); continue; }
      if (/^(→|└|ㄴ)/.test(l)) { put(bold(l), { x: M + 28 + deep * 14, w: CW - 28 - deep * 14, color: "#374151" }); continue; }
      put(bold(l), { x: M + deep * 14, w: CW - deep * 14 });
    }
    const n = pages.length;
    pages.forEach((cv, i) => {
      const c = cv.getContext("2d");
      c.font = PF(400, 8.5); c.fillStyle = "#9aa1ab";
      c.textAlign = "left"; c.fillText(wrapText(c, title + (sub ? " · " + sub : ""), CW - 60)[0], M, H - M + 14);
      c.textAlign = "right"; c.fillText(`${i + 1} / ${n}`, W - M, H - M + 14); c.textAlign = "left";
    });
    return pdfFromJpegs(await Promise.all(pages.map(jpegOf)), title);
  }
  // 근무 시간 총정리 as a picture: rows = tripStats rows, cRows = the 수집 rows (matched by date).
  async function hoursTableCanvas({ rows, cRows = [], trip, title = "근무 시간 총정리" }) {
    await canvasFonts();
    const cMap = new Map(cRows.map((r) => [r.d, r]));
    const H_ = ["날짜", "구분", "출근", "퇴근", "휴게", "근무", "초과", "수집", "수집률"];
    const body = rows.map(({ d, w }) => {
      const c = cMap.get(d), off = w.type === "휴무";
      return [short(d), w.type || "근무", off ? "—" : w.start || "—", off ? "—" : (w.end || "—") + (w.overnight ? "+1" : ""), off || w.breakUsed == null ? "—" : hmShort(w.breakUsed) + (w.breakDefault ? "*" : ""),
        w.worked != null ? hmShort(w.worked) : "—", w.over ? "+" + hmShort(w.over) : "—", c?.collect != null ? hmShort(c.collect) : "—", c?.collect != null && c.eff != null ? pctStr(c.eff) : "—"];
    });
    const worked = rows.reduce((a, r) => a + (r.w.worked || 0), 0), over = rows.reduce((a, r) => a + (r.w.over || 0), 0), brk = rows.reduce((a, r) => a + (r.w.worked != null ? r.w.breakUsed || 0 : 0), 0);
    const nWork = rows.filter((r) => r.w.worked != null).length, c = sumStats(rows.map((r) => cMap.get(r.d)).filter(Boolean));
    const total = ["합계", `${nWork}일 근무`, "", "", hmShort(brk), hmShort(worked), over ? "+" + hmShort(over) : "—", c.days ? hmShort(c.collect) : "—", c.days ? pctStr(c.eff) : "—"];
    const S = 2, W = 760, M = 28, fs = 13, rh = 30, colW = [92, 58, 62, 70, 66, 74, 70, 74, 70];
    const scale = (W - 2 * M) / colW.reduce((a, b) => a + b, 0), cw = colW.map((x) => x * scale);
    const headH = 92, Hh = headH + rh * (body.length + 2) + 64;
    const cv = document.createElement("canvas"); cv.width = W * S; cv.height = Hh * S;
    const cx = cv.getContext("2d"); cx.scale(S, S);
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, Hh);
    cx.fillStyle = "#1b1d21"; cx.font = PF(700, 20); cx.fillText(title, M, M + 20);
    cx.font = PF(400, 12.5); cx.fillStyle = "#6b7280";
    const span = rows.length ? `${short(rows[0].d)} ~ ${short(rows[rows.length - 1].d)}` : "";
    cx.fillText([trip.name, span, trip.people ? `${trip.people}명` : ""].filter(Boolean).join(" · "), M, M + 44);
    cx.textAlign = "right"; cx.fillText(`${short(todayStr())} ${nowHM()} 기준`, W - M, M + 44); cx.textAlign = "left";
    let y = headH;
    const drawRow = (r, kind) => {
      if (kind === "head") { cx.fillStyle = "#EEF2F7"; cx.fillRect(M, y, W - 2 * M, rh); }
      if (kind === "total") { cx.fillStyle = "#F4F6F9"; cx.fillRect(M, y, W - 2 * M, rh); cx.fillStyle = "#1b1d21"; cx.fillRect(M, y, W - 2 * M, 1.4); }
      if (kind === "off") { cx.fillStyle = "#FAFAFB"; cx.fillRect(M, y, W - 2 * M, rh); }
      let x = M;
      r.forEach((t, j) => {
        cx.font = PF(kind === "head" || kind === "total" ? 700 : 400, kind === "head" ? 12 : fs);
        cx.fillStyle = kind === "off" ? "#9aa1ab" : kind === "head" ? "#374151" : "#1b1d21";
        if (j >= 2) { cx.textAlign = "right"; cx.fillText(t, x + cw[j] - 8, y + rh / 2 + 4.5); cx.textAlign = "left"; }
        else cx.fillText(t, x + 8, y + rh / 2 + 4.5);
        x += cw[j];
      });
      if (kind !== "total") { cx.fillStyle = "#e3e6ea"; cx.fillRect(M, y + rh - 0.6, W - 2 * M, 0.6); }
      y += rh;
    };
    drawRow(H_, "head");
    body.forEach((r, i) => drawRow(r, rows[i].w.type === "휴무" ? "off" : ""));
    drawRow(total, "total");
    cx.font = PF(400, 11); cx.fillStyle = "#6b7280";
    cx.fillText(`근무 = 퇴근 − 출근 − 휴게 · 초과 = 하루 ${trip.stdHours || 8}시간 넘은 시간 · * 휴게 기록이 없어 기본 ${trip.breakMin || 0}분 적용`, M, y + 24);
    cx.fillText("수집률 = 수집 ÷ 실제 일한 시간(근무 − 작업 멈춤 이슈) · 합계 수집률은 수집을 입력한 날 기준", M, y + 42);
    return cv;
  }
