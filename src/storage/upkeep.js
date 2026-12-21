  // Reads what is stored (files, cache, claim marks, and every trip's receipts and issues for the files they point at),
  // and removes what planUpkeep says may go — one document at a time, each delete awaited.
  async function scanStorage({ db, assets, tripIds = ["main"] }) {
    const refs = new Set(), toScan = [], mailq = [];
    for (const id of tripIds) {
      const base = id === "main" ? "" : `trips/${id}/`;
      // The central mail queue: messages applied (done) or set aside (dead) are kept 30 days, then cleared.
      for (const d of (await db.collection(base + "mailq").get()).docs) { const x = d.data() || {}; mailq.push({ id: d.id, path: base + "mailq/" + d.id, at: String(x.doneAt || x.at || ""), state: String(x.state || "") }); }
      for (const col of ["receipts", "issues"]) {
        const qs = await db.collection(base + col).get();
        for (const d of qs.docs) {
          const x = d.data() || {};
          for (const f of [x.fileId, x.origId]) if (f) refs.add(String(f));
          // Receipt photos uploaded before scans existed (v42): they can get a scan, the photo becoming the 원본.
          if (col === "receipts" && x.fileId && isPhoto(x.fileType) && !x.origId && !x.origArchived && !x.scanChecked) toScan.push({ path: base + col + "/" + d.id, fileId: String(x.fileId), fileType: String(x.fileType) });
        }
      }
    }
    const list = assets ? await assets.list().catch(() => null) : null;
    const rows = async (col) => (await db.collection(col).get()).docs.map((d) => ({ id: d.id, at: String(d.data()?.at || "") }));
    const [cache, claims] = await Promise.all([rows("cache"), rows("intake")]);
    const plan = planUpkeep({ assets: list?.assets || [], usage: list?.usage || null, refs, cache, claims, mailq });
    return { ...plan, toScan, mailqCount: mailq.length, mailqNew: mailq.filter((x) => x.state === "new").length, usage: list?.usage || null, files: list?.assets.length ?? null, refs: refs.size, cacheCount: cache.length, claimCount: claims.length };
  }
  async function runUpkeep(plan, { db, assets, files = true }) {
    const done = { cache: 0, claims: 0, files: 0, failed: 0 };
    for (const id of plan.staleClaims) { try { await db.doc(`intake/${id}`).delete(); done.claims++; } catch { done.failed++; } }
    for (const id of plan.staleCache) { try { await db.doc(`cache/${id}`).delete(); done.cache++; } catch { done.failed++; } }
    for (const p of plan.staleMailq || []) { try { await db.doc(p).delete(); done.mail = (done.mail || 0) + 1; } catch { done.failed++; } }
    if (files && assets) for (const id of plan.orphans) { try { const r = await assets.delete(id); if (r?.deleted !== false) done.files++; } catch { done.failed++; } }
    return done;
  }

  // Make scans for older receipt photos: the photo stays (as 원본), the scan becomes what the app shows. One at a time.
  async function scanExisting(items, { db, assets, onStep }) {
    const done = { made: 0, kept: 0, failed: 0 };
    for (const [i, it] of items.entries()) {
      onStep?.(i + 1, items.length);
      try {
        const res = await fetch(blobUrl(it.fileId)); if (!res.ok) throw new Error("fetch");
        const blob = await res.blob(), file = new File([blob], "photo", { type: it.fileType || blob.type });
        const scan = await makeScan(file, null);
        // Already small (e.g. a screenshot): mark it checked so it is not offered again.
        if (!scan || !keepScan(file.size, scan.size)) { await db.doc(it.path).update({ scanChecked: true }); done.kept++; continue; }
        const s = await assets.upload(new File([scan], "scan", { type: scan.type }), { type: scan.type });
        await db.doc(it.path).update({ fileId: s.id, fileType: s.contentType, origId: it.fileId, origType: it.fileType, updatedAt: new Date().toISOString() });
        done.made++;
      } catch { done.failed++; }
    }
    return done;
  }
