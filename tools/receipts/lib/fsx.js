// File-system primitives for the receipt folder. Nothing here deletes: a file that has to go is moved aside.
// - writeAtomic: write to a temp file in the same folder, fsync, then rename — a crash leaves the old file or the new
//   one, never half of either.
// - lock: one cleanup at a time per folder (an exclusive lock directory with the holder's pid and time; a lock older than
//   `staleMs` whose process is gone is taken over).
// - sha256 with a cache keyed by size + mtime, so unchanged files are not read again.
const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const crypto = require("crypto");

async function writeAtomic(file, data) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${Date.now()}.tmp`);
  const fh = await fsp.open(tmp, "wx");
  try { await fh.writeFile(data); await fh.sync(); } finally { await fh.close(); }
  await fsp.rename(tmp, file);
}

// Move a file, across disks if needed (copy + verify + unlink when rename can't), creating the target folder.
// An existing target is never overwritten: the name gets " (2)", " (3)"… instead. Returns the path used.
async function moveSafe(from, to) {
  await fsp.mkdir(path.dirname(to), { recursive: true });
  let dest = to;
  for (let k = 2; fs.existsSync(dest); k++) { const e = path.extname(to); dest = to.slice(0, to.length - e.length) + ` (${k})` + e; }
  try { await fsp.rename(from, dest); }
  catch (e) {
    if (e.code !== "EXDEV") throw e;
    await fsp.copyFile(from, dest, fs.constants.COPYFILE_EXCL);
    if ((await sha256File(from)) !== (await sha256File(dest))) throw new Error("copy check failed: " + from);
    await fsp.unlink(from);
  }
  return dest;
}

const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
function sha256File(file) {
  return new Promise((res, rej) => { const h = crypto.createHash("sha256"); fs.createReadStream(file).on("data", (d) => h.update(d)).on("end", () => res(h.digest("hex"))).on("error", rej); });
}
// cache: { [path]: { size, mtimeMs, sha256 } } — reused when size and mtime are unchanged.
async function hashCached(file, cache) {
  const st = await fsp.stat(file), c = cache[file];
  if (c && c.size === st.size && c.mtimeMs === st.mtimeMs) return { sha256: c.sha256, hit: true };
  const h = await sha256File(file);
  cache[file] = { size: st.size, mtimeMs: st.mtimeMs, sha256: h };
  return { sha256: h, hit: false };
}

async function lock(root, { staleMs = 10 * 60 * 1000 } = {}) {
  const dir = path.join(root, ".lock");
  await fsp.mkdir(root, { recursive: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await fsp.mkdir(dir);
      await fsp.writeFile(path.join(dir, "owner.json"), JSON.stringify({ pid: process.pid, at: Date.now() }));
      return async () => { await fsp.rm(dir, { recursive: true, force: true }); };
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      let owner = null; try { owner = JSON.parse(await fsp.readFile(path.join(dir, "owner.json"), "utf8")); } catch {}
      const alive = owner && (() => { try { process.kill(owner.pid, 0); return true; } catch { return false; } })();
      if (owner && (alive && Date.now() - owner.at < staleMs)) {
        const err = new Error(`다른 정리가 진행 중입니다 (pid ${owner.pid}). 끝난 뒤 다시 실행하세요.`); err.code = "LOCKED"; throw err;
      }
      await fsp.rm(dir, { recursive: true, force: true }); // stale: its process is gone or it is too old
    }
  }
  const err = new Error("잠금을 얻지 못했습니다."); err.code = "LOCKED"; throw err;
}

// Run fn over items with at most `limit` at once; results keep the input order.
async function pool(items, limit, fn) {
  const out = new Array(items.length); let next = 0, live = 0, peak = 0;
  async function worker() { while (next < items.length) { const i = next++; live++; peak = Math.max(peak, live); try { out[i] = await fn(items[i], i); } finally { live--; } } }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  out.peak = peak;
  return out;
}

module.exports = { writeAtomic, moveSafe, sha256, sha256File, hashCached, lock, pool };
