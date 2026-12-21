  // 저장 공간 관리: what may stay in the artifact's storage and for how long. Everything here is a pure decision; the
  // reads and deletes live in upkeep.js. Nothing the ledger points at is ever removed.
  //   orphan files   uploaded but no receipt or issue (in any trip) points at them — after a 1-day grace for uploads
  //                  still being saved. Removing is permanent, so only on the viewer's own 정리하기.
  //   read cache     cache/<지문>: kept 14 days, and at most 200 (newest first). A saved receipt drops its own at once.
  //   claim marks    intake/<지문>: the 2-minute lease docs. Removed when a file is done; leftovers after 1 day.
  //   mail queue     mailq/<mail id> (src/expense/intake.js): "new" messages stay until applied; "done" and "dead" ones
  //                  (applied, or set aside) are kept 30 days — long enough that a poll never posts them again — then go.
  const RETENTION = { orphanGraceMs: 864e5, cacheMaxAgeMs: 14 * 864e5, cacheMax: 200, claimMaxAgeMs: 864e5, mailqMaxAgeMs: 30 * 864e5, warnAt: 0.8 };
  // assets: [{ id, sizeBytes, createdAt }], usage: { files, bytes, maxFiles, maxBytes } | null, refs: Set of asset ids
  // in use, cache / claims: [{ id, at }] (at = ISO time it was written). → what to remove and how full storage is.
  function planUpkeep({ assets = [], usage = null, refs = new Set(), cache = [], claims = [], mailq = [], now = Date.now(), rules = RETENTION }) {
    const age = (iso) => now - (Date.parse(iso) || 0);
    const orphans = assets.filter((a) => !refs.has(a.id) && age(a.createdAt) > rules.orphanGraceMs);
    const newest = [...cache].sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
    const staleCache = newest.filter((c, i) => i >= rules.cacheMax || age(c.at) > rules.cacheMaxAgeMs).map((c) => c.id);
    const staleClaims = claims.filter((c) => age(c.at) > rules.claimMaxAgeMs).map((c) => c.id);
    const staleMailq = mailq.filter((q) => q.state !== "new" && age(q.at) > rules.mailqMaxAgeMs).map((q) => q.path);
    const fill = usage && usage.maxBytes ? Math.max(usage.bytes / usage.maxBytes, usage.maxFiles ? usage.files / usage.maxFiles : 0) : null;
    return {
      orphans: orphans.map((a) => a.id), orphanBytes: orphans.reduce((s, a) => s + (a.sizeBytes || 0), 0),
      staleCache, staleClaims, staleMailq, fill, full: fill != null && fill >= rules.warnAt,
      total: orphans.length + staleCache.length + staleClaims.length + staleMailq.length,
    };
  }
  const bytesStr = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)}MB` : b >= 1024 ? `${Math.round(b / 1024)}KB` : `${b}B`);
