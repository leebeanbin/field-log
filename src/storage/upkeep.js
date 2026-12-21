  // Reads what is stored (files, cache, claim marks, and every trip's receipts and issues for the files they point at),
  // and removes what planUpkeep says may go — one document at a time, each delete awaited.
  async function scanStorage({ db, assets, tripIds = ["main"] }) {
    const refs = new Set();
    for (const id of tripIds) {
      const base = id === "main" ? "" : `trips/${id}/`;
      for (const col of ["receipts", "issues"]) {
        const qs = await db.collection(base + col).get();
        for (const d of qs.docs) { const f = d.data()?.fileId; if (f) refs.add(String(f)); }
      }
    }
    const list = assets ? await assets.list().catch(() => null) : null;
    const rows = async (col) => (await db.collection(col).get()).docs.map((d) => ({ id: d.id, at: String(d.data()?.at || "") }));
    const [cache, claims] = await Promise.all([rows("cache"), rows("intake")]);
    const plan = planUpkeep({ assets: list?.assets || [], usage: list?.usage || null, refs, cache, claims });
    return { ...plan, usage: list?.usage || null, files: list?.assets.length ?? null, refs: refs.size, cacheCount: cache.length, claimCount: claims.length };
  }
  async function runUpkeep(plan, { db, assets, files = true }) {
    const done = { cache: 0, claims: 0, files: 0, failed: 0 };
    for (const id of plan.staleClaims) { try { await db.doc(`intake/${id}`).delete(); done.claims++; } catch { done.failed++; } }
    for (const id of plan.staleCache) { try { await db.doc(`cache/${id}`).delete(); done.cache++; } catch { done.failed++; } }
    if (files && assets) for (const id of plan.orphans) { try { const r = await assets.delete(id); if (r?.deleted !== false) done.files++; } catch { done.failed++; } }
    return done;
  }
