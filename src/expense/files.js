  // 영수증 파일: 원본과 스캔본. A photo of a receipt is kept twice: the original as taken (원본, `origId`) and a scan —
  // cut to the paper, grey, 1600 px, WebP (JPEG where the browser can't write WebP) — that the app shows and reads
  // (`fileId`). Receipts are printed on thermal paper, so grey loses nothing: a 3 MB photo becomes ~70 KB and stays
  // readable. PDFs and small screenshots are kept as they are (a scan would not be smaller).
  // When a trip is settled, originals can move to the Mac folder (tools/receipts) and leave the app — only after the Mac
  // proves it holds every one of them with the same bytes (보관 확인 코드). Dropping an original back re-links it.
  const SCAN = { max: 1600, webp: 0.6, jpeg: 0.7, keepBelow: 0.5, margin: 0.02 };
  const isPhoto = (type) => /^image\/(jpeg|png|webp|heic|heif)$/i.test(type || "");
  // Keep a scan only when it is clearly smaller than the original (screenshots are often smaller as they are).
  const keepScan = (origBytes, scanBytes) => scanBytes > 0 && scanBytes < origBytes * SCAN.keepBelow;
  // Claude's box around the paper, [x0, y0, x1, y1] as fractions of the photo; anything odd → no crop.
  function validBox(b) {
    if (!Array.isArray(b) || b.length !== 4 || !b.every((v) => typeof v === "number" && v >= 0 && v <= 1)) return null;
    const [x0, y0, x1, y1] = b;
    if (x1 <= x0 || y1 <= y0 || (x1 - x0) * (y1 - y0) < 0.15) return null;
    const m = SCAN.margin;
    return [Math.max(0, x0 - m), Math.max(0, y0 - m), Math.min(1, x1 + m), Math.min(1, y1 + m)];
  }
  // The original's id and type: the one stored at origId, or the file itself when no scan was made.
  const originalOf = (r) => ({ id: r.origId || (r.origArchived ? "" : r.fileId || ""), type: r.origType || r.fileType || "" });

  async function makeScan(file, box) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("decode")); i.src = url; });
      const W = img.naturalWidth, H = img.naturalHeight, b = validBox(box) || [0, 0, 1, 1];
      const sx = Math.round(b[0] * W), sy = Math.round(b[1] * H), sw = Math.round((b[2] - b[0]) * W), sh = Math.round((b[3] - b[1]) * H);
      const k = Math.min(1, SCAN.max / Math.max(sw, sh));
      const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(sw * k)); cv.height = Math.max(1, Math.round(sh * k));
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
      // Grey, with a little contrast (canvas filters are not everywhere, so by hand).
      const d = ctx.getImageData(0, 0, cv.width, cv.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) { const y = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2], v = Math.max(0, Math.min(255, (y - 128) * 1.15 + 140)); p[i] = p[i + 1] = p[i + 2] = v; }
      ctx.putImageData(d, 0, 0);
      const out = (type, q) => new Promise((res) => cv.toBlob(res, type, q));
      let blob = await out("image/webp", SCAN.webp);
      if (!blob || blob.type !== "image/webp") blob = await out("image/jpeg", SCAN.jpeg);
      return blob;
    } catch { return null; }
    finally { URL.revokeObjectURL(url); }
  }
  // Upload a photo as scan + original (or the file alone when no scan is worth keeping).
  // → { fileId, fileType, origId?, origType?, bytes } for the receipt; original upload can be passed in if already started.
  async function storeReceiptFile(assets, file, { box, original } = {}) {
    const up = original || await assets.upload(file, { type: file.type || undefined });
    if (!isPhoto(up.contentType || file.type)) return { fileId: up.id, fileType: up.contentType };
    const scan = await makeScan(file, box);
    if (!scan || !keepScan(file.size, scan.size)) return { fileId: up.id, fileType: up.contentType };
    const s = await assets.upload(new File([scan], "scan." + (scan.type === "image/webp" ? "webp" : "jpg"), { type: scan.type }), { type: scan.type });
    return { fileId: s.id, fileType: s.contentType, origId: up.id, origType: up.contentType };
  }

  // 보관 확인 코드: the same 8 characters on the Mac and in the app when both hold the same originals for the same
  // receipts — SHA-256 over the sorted lines "id:지문", first 8 hex, as XXXX-XXXX. tools/receipts computes it from the
  // files it actually has; the app from the ledger. A match is the only way originals leave the app.
  async function archiveCode(rows) {
    const text = rows.filter((r) => r.id && r.sha256).map((r) => `${r.id}:${r.sha256}`).sort().join("\n");
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((x) => x.toString(16).padStart(2, "0")).join("");
    return (h.slice(0, 4) + "-" + h.slice(4, 8)).toUpperCase();
  }
