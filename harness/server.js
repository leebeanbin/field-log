// Local test server: serves the app wrapped with a mock window.claude, and a /sample endpoint
// that answers sample.json() by running real Claude (claude -p) on the uploaded images.
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");

const APP = process.argv[2];
const PORT = Number(process.argv[3] || 8765);
// Uploaded images for real Claude runs: a temp folder that is removed when the server stops.
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), "trip-imgs-"));
const cleanup = () => { try { fs.rmSync(WORK, { recursive: true, force: true }); } catch {} };
process.on("exit", cleanup);
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sig, () => process.exit(0));

const SKELETON = require("./skeleton");

const MOCK = fs.readFileSync(path.join(__dirname, "mock.js"), "utf8");

function runClaude(prompt, files) {
  return new Promise((resolve) => {
    const full = files.length ? `${prompt}\n\nThe receipt image file(s) are: ${files.join(", ")}. Use the Read tool to look at them, then reply with only the JSON object.` : prompt;
    const p = spawn("claude", ["-p", full, "--allowedTools", "Read", "--output-format", "text"], { cwd: WORK, env: process.env });
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => resolve({ code, out, err }));
  });
}

// A minimal one-page PDF with real text, built with correct xref offsets.
const PDF = (() => {
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    null, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  const text = "BT /F1 18 Tf 30 120 Td (Uber Total $15.20) Tj ET";
  objs[3] = `<< /Length ${text.length} >>\nstream\n${text}\nendstream`;
  let out = "%PDF-1.4\n"; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
})();
http.createServer(async (req, res) => {
  if (req.url === "/" || req.url.startsWith("/?")) {
    const app = fs.readFileSync(APP, "utf8");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(SKELETON + `<script>${MOCK}</script>` + app + "</body></html>");
    return;
  }
  // SKIP_CLAUDE: no real Claude (CI, quick local runs). The page then sees what an outage looks like.
  if (req.url === "/sample" && req.method === "POST" && process.env.SKIP_CLAUDE) { req.resume(); res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ error: "skipped" })); return; }
  if (req.url === "/sample" && req.method === "POST") {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", async () => {
      const { prompt, images } = JSON.parse(body);
      const files = images.map((b64, i) => {
        const f = path.join(WORK, `r${Date.now()}_${i}.jpg`);
        fs.writeFileSync(f, Buffer.from(b64, "base64"));
        return f;
      });
      const t0 = Date.now();
      const r = await runClaude(prompt, files);
      console.log(`[sample] ${((Date.now() - t0) / 1000).toFixed(1)}s code=${r.code} -> ${r.out.trim().slice(0, 300).replace(/\n/g, " ")}`);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ text: r.out, code: r.code, err: r.err.slice(0, 500) }));
    });
    return;
  }
  if (req.url.startsWith("/_blob/")) {
    // ids starting with "pdf" are a one-page PDF ("Total $15.20"), so the receipt sheet can draw it (test31)
    if (/^\/_blob\/pdf/.test(req.url)) { res.writeHead(200, { "content-type": "application/pdf" }); res.end(PDF); return; }
    // 1x1 PNG so exports have real bytes to bundle
    res.writeHead(200, { "content-type": "image/png" });
    res.end(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
    return;
  }
  res.writeHead(404); res.end();
}).listen(PORT, () => console.log("listening " + PORT));
