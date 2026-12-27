  // 영수증 받기(intake): a dropped or picked file passes through fixed stages, and each stage is a message.
  //   received → (duplicate | busy) → claimed → read (from the cache or by Claude) → saved | review | failed
  // Messaging: the screen never drives the work; it only listens to the bus (this device), and the room tells the team
  //   (everyone with the app open right now) who is working on what and what was just saved.
  // Concurrency: `workers` files at a time from one queue. The same file (same SHA-256) is worked on once on this device
  //   (in-flight map) and once across the team (a short lease on intake/<hash>; whoever gets it first does it).
  //   Passing errors (rate limits, network) are retried with growing waits; anything else fails at once.
  // Caching: what Claude read from a file is kept at cache/<hash>, so the same bytes are never read twice, on any device,
  //   until the receipt is saved (then the ledger holds it). Leftovers are bounded by storage upkeep (src/storage).
  function createBus() {
    const subs = new Map();
    return {
      on(type, fn) { const s = subs.get(type) || new Set(); s.add(fn); subs.set(type, s); return () => s.delete(fn); },
      emit(type, msg = {}) { for (const k of [type, "*"]) for (const fn of [...(subs.get(k) || [])]) { try { fn({ type, ...msg }); } catch (e) { console.error(e); } } },
    };
  }
  const RETRY_CODES = new Set(["rate_limited", "unavailable", "server_unavailable", "network", "timeout"]);
  // Run fn, retrying passing errors up to `tries` times with waits of base, 2·base, 4·base ms.
  async function withRetry(fn, { tries = 3, base = 1000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), onRetry } = {}) {
    for (let i = 0; ; i++) {
      try { return await fn(i); }
      catch (e) { if (i + 1 >= tries || !RETRY_CODES.has(e?.code)) throw e; onRetry?.(i + 1, e); await sleep(base * 2 ** i); }
    }
  }
  // env: { bus, workers, ready() → Promise (page connected), db(), assets(), sample(), img(), receipts() (Map), room(),
  //   mcp(), qdoc(id) (this trip's mailq/<id>), linkMail(receiptId, gmailId, url), supersede(receiptId, patch),
  //   me() (lease holder), who() (name shown to the team), save(r, upload) → id, sleep? }. Returns { submit(files) → batch id | null, state() }.
  function createIntake(env) {
    const queue = [], inflight = new Map();
    let running = 0, jobs = 0, batches = 0;
    const tell = () => env.room()?.presence({ intake: running + queue.length || null, who: env.who() || null }).catch(() => {});
    async function run(job) {
      const say = (type, extra = {}) => env.bus.emit(type, { job: job.id, batch: job.batch, name: job.file.name, ...extra });
      say("received");
      // Files dropped while the page is still connecting (storage, Claude) wait for it instead of failing.
      // 보안: 형식(허용 목록)과 크기는 파일을 읽거나 해시하기 전에 봄. 걸리면 올리지 않음.
      const refused = fileRefusal(job.file);
      if (refused) return say("failed", { error: Object.assign(new Error(refused), { code: "bad_file" }) });
      const kind = fileKind(job.file);
      await env.ready?.();
      const hash = await fileHash(job.file);
      const hit = hash && [...env.receipts().entries()].find(([, x]) => x.fileHash === hash);
      if (hit) {
        // The original of a receipt whose original was moved to the Mac: put it back and link it again.
        const [rid, have] = hit;
        if (have.origArchived && !have.origId && env.relink) {
          try { await env.ready?.(); const up = await env.assets().upload(job.file, { type: kind }); await env.relink(rid, up); return say("relinked", { receipt: have }); }
          catch (error) { return say("failed", { error }); }
        }
        return say("duplicate", { receipt: have });
      }
      if (hash && inflight.has(hash)) return say("duplicate", { inflight: true });
      if (hash) inflight.set(hash, job.id);
      const db = env.db();
      let uploading = Promise.resolve(null), upErr = null, held = false, saved = false;
      try {
        if (db && hash) {
          // `at` stamps the mark so storage upkeep can tell a leftover (from a closed page) from a live one.
          const lease = await db.doc(`intake/${hash}`).acquire({ holder: env.me(), ttlMs: 120000, data: { at: new Date().toISOString() } }).catch(() => null);
          if (lease && !lease.acquired) return say("busy", { until: lease.expiresAt });
          held = !!lease?.acquired;
          env.room()?.emit("intake.claim", { file: job.file.name.slice(0, 80), who: env.who() || "" }).catch(() => {});
        }
        say("claimed");
        const isPdf = kind === "application/pdf";
        // An upload that fails is kept as its error: the receipt is still saved, but the screen says it has no file.
        uploading = env.assets() ? env.assets().upload(job.file, { type: kind }).catch((e) => { upErr = e || new Error("upload"); return null; }) : Promise.resolve(null);
        let r = null, cached = false;
        if (db && hash) {
          const c = await db.doc(`cache/${hash}`).get().catch(() => null);
          // 보안: 캐시는 누구나 쓸 수 있는 자리 → 새로 읽은 것과 같은 검사(checkQueued)를 거친 칸만. 맞지 않으면 다시 읽음.
          const hitR = c?.exists ? checkQueued(c.data()?.r) : null;
          if (hitR) { r = hitR; cached = true; }
        }
        if (!r) {
          if (!env.sample() || !env.img()) throw Object.assign(new Error("이 화면에서는 자동 분석을 쓸 수 없습니다."), { code: "no_reader" });
          const images = isPdf ? await pdfToImages(job.file, Math.min(2, env.img().maxCount || 1)) : [await imageToJpeg(job.file)];
          r = normalize(await withRetry(() => env.sample().json(buildPrompt(images.length), { images, modelTier: "default" }),
            { sleep: env.sleep, onRetry: (n, e) => say("retry", { attempt: n, code: e.code }) }));
          if (db && hash) db.doc(`cache/${hash}`).set({ r, at: new Date().toISOString() }).catch(() => {});
        }
        r = { ...r, ...(hash ? { fileHash: hash } : {}) };
        say("read", { cached, receipt: r });
        const upload = await uploading;
        const dup = findDuplicate(env.receipts(), r);
        if (dup) return say("review", { receipt: r, upload, dup, file: job.file, ...(upErr ? { noFile: errText(upErr) } : {}) });
        // A photo is kept as a scan (shown, read) + the original (원본) — src/expense/files.js.
        const stored = upload ? await storeReceiptFile(env.assets(), job.file, { box: r.box, original: upload }).catch(() => ({ fileId: upload.id, fileType: upload.contentType })) : null;
        const id = await env.save(r, stored);
        saved = true;
        say("saved", { id, receipt: r, ...(upErr ? { noFile: errText(upErr) } : {}) });
        env.room()?.emit("intake.saved", { what: `${r.vendor} ${money(r.cents)}`.slice(0, 80), who: env.who() || "" }).catch(() => {});
      } catch (error) {
        say("failed", { error, upload: await uploading });
      } finally {
        if (hash && inflight.get(hash) === job.id) inflight.delete(hash);
        // Nothing is left to pile up: the claim mark goes when the file is done, and a saved receipt no longer needs its
        // cached reading (the ledger has it; the same file is now an exact duplicate). Unsaved ones keep it (14 days).
        if (db && hash && held) db.doc(`intake/${hash}`).delete().catch(() => {});
        if (db && hash && saved) db.doc(`cache/${hash}`).delete().catch(() => {});
      }
    }
    // 영수증 메일 — producers and one consumer around a central queue, mailq/<mail id> (the ledger's own storage):
    //   produce (each viewer, their own Gmail): read the mail and have Claude parse it → post { state: "new", r, url }.
    //     Only the mailbox's owner can read it, so this side runs per mailbox. A mail that can never be a receipt is
    //     posted as "dead" (dead letter) so no one retries it. Passing errors post nothing — the next poll retries.
    //   consume (any open app, one at a time per message by lease): apply it to the ledger — a new receipt, the 원본 of
    //     a receipt that came as a PDF, or nothing (already there) — and mark it "done". The ledger is written in one place.
    async function produceMail(job) {
      const m = job.mail, key = "mail-" + m.id;
      const say = (type, extra = {}) => env.bus.emit(type, { job: job.id, batch: job.batch, name: m.subject || "메일", mail: m.id, ...extra });
      say("received");
      await env.ready?.();
      if (inflight.has(key)) return say("duplicate", { inflight: true });
      inflight.set(key, job.id);
      const db = env.db();
      let held = false;
      try {
        if (!db) throw Object.assign(new Error("저장소에 연결되지 않았습니다."), { code: "no_db" });
        const lease = await db.doc(`intake/${key}`).acquire({ holder: env.me(), ttlMs: 120000, data: { at: new Date().toISOString() } }).catch(() => null);
        if (lease && !lease.acquired) return say("busy", { until: lease.expiresAt });
        held = !!lease?.acquired;
        if ((await env.qdoc(m.id).get()).exists) return say("duplicate", { queued: true });
        if (!env.mcp?.() || !env.sample()) throw Object.assign(new Error("메일을 읽을 수 없는 화면입니다."), { code: "no_reader" });
        const retry = { sleep: env.sleep, onRetry: (n, e) => say("retry", { attempt: n, code: e.code }) };
        let msg;
        try {
          const res = await withRetry(() => env.mcp().callTool(GMAIL, "get_message", { messageId: m.id, messageFormat: "PLAIN_TEXT" }), retry);
          const p = res.payload || {};
          // 자동 가져오기: 믿는 보낸 사람이 아니면 읽지 않고 실패 목록으로 (사람이 메일에서 직접 골라 넣을 수 있음).
          if (!senderOk(p.sender, env.trust?.())) throw Object.assign(new Error(`믿는 보낸 사람이 아님(${mailAddr(p.sender) || "알 수 없음"}) · 메일에서 직접 고르기로 넣을 수 있습니다`), { code: "untrusted" });
          const body = String(p.plaintextBody || p.snippet || "").slice(0, 8000);
          if (!body) throw Object.assign(new Error("본문이 비어 있습니다."), { code: "empty" });
          const r = withArrive(normalize(await withRetry(() => env.sample().json(buildPrompt(0, { subject: String(p.subject || m.subject || ""), date: String(p.date || m.date || ""), body }), { modelTier: "default" }), retry)), body);
          const url = mailLink(p.viewUrl);
          msg = { state: "new", r, url, thread: mailThread(p.threadId), mailAt: mailTime(p.date || m.date) };
        } catch (error) {
          const passing = RETRY_CODES.has(error?.code) || ["needs_reauth", "server_not_connected", "not_granted", "rate_limited", "no_reader"].includes(error?.code);
          if (passing) throw error;
          msg = { state: "dead", why: errText(error).slice(0, 120) };
        }
        await env.qdoc(m.id).set({ ...msg, subject: String(m.subject || "").slice(0, 120), mailDate: String(m.date || ""), at: new Date().toISOString() });
        say("posted", { state: msg.state });
      } catch (error) {
        say("failed", { error, dead: false });
      } finally {
        inflight.delete(key);
        if (held) db.doc(`intake/${key}`).delete().catch(() => {});
      }
    }
    async function consumeMail(job) {
      const q = job.queued, key = "mailq-" + q.id;
      const say = (type, extra = {}) => env.bus.emit(type, { job: job.id, batch: job.batch, name: q.subject || "메일", mail: q.id, ...extra });
      if (inflight.has(key)) return;
      inflight.set(key, job.id);
      const db = env.db();
      let held = false;
      try {
        const lease = await db.doc(`intake/${key}`).acquire({ holder: env.me(), ttlMs: 60000, data: { at: new Date().toISOString() } }).catch(() => null);
        if (lease && !lease.acquired) return; // someone else is applying it
        held = !!lease?.acquired;
        const cur = await env.qdoc(q.id).get();
        if (!cur.exists || cur.data()?.state !== "new") return; // already applied
        say("received");
        const r = checkQueued(cur.data().r), url = mailLink(cur.data().url), ack = (patch) => env.qdoc(q.id).update({ state: "done", doneAt: new Date().toISOString(), ...patch });
        if (!r) { await env.qdoc(q.id).update({ state: "dead", why: "큐 메시지 형식이 올바르지 않음", doneAt: new Date().toISOString() }); return say("failed", { error: new Error("큐 메시지 형식 오류"), dead: true }); }
        const have = [...env.receipts().entries()].find(([, x]) => x.gmailId === q.id);
        if (have) { await ack({ receiptId: have[0], how: "있음" }); return say("duplicate", { receipt: have[1] }); }
        // Uber sends a second mail in the same thread when a tip or a fare change lands (same order, same time):
        // the newer mail replaces the amount of the receipt the first one made, instead of adding another.
        const thread = mailThread(cur.data().thread), at = mailTime(cur.data().mailAt);
        const same = thread && [...env.receipts().entries()].find(([, x]) => x.gmailThread === thread && x.vendor === r.vendor && x.date === r.date && x.time === r.time);
        if (same) {
          const [rid, x] = same;
          if (at && at > mailTime(x.gmailAt)) {
            await env.supersede(rid, { cents: r.cents, note: r.note || x.note || "", gmailId: q.id, ...(url ? { gmailUrl: url } : {}), gmailAt: at });
            await ack({ receiptId: rid, how: "최신 메일로 금액 바꿈", was: x.cents });
            return say("superseded", { receipt: { ...x, cents: r.cents }, was: x.cents });
          }
          await ack({ receiptId: rid, how: "이전 메일(이미 최신)" });
          return say("duplicate", { receipt: x });
        }
        const dup = findDuplicate(env.receipts(), r);
        if (dup && dup.gmailId) { await ack({ receiptId: dup.id, how: "같은 영수증" }); return say("duplicate", { receipt: dup }); }
        if (dup) { await env.linkMail(dup.id, q.id, url); await ack({ receiptId: dup.id, how: "원본 연결" }); return say("linked", { receipt: dup }); }
        const id = await env.save({ ...r, gmailId: q.id, ...(url ? { gmailUrl: url } : {}), ...(thread ? { gmailThread: thread, gmailAt: at } : {}), source: "gmail" }, null);
        await ack({ receiptId: id, how: "새 영수증" });
        say("saved", { id, receipt: { ...r, gmailId: q.id } });
        env.room()?.emit("intake.saved", { what: `${r.vendor} ${money(r.cents)}`.slice(0, 80), who: env.who() || "" }).catch(() => {});
      } catch (error) {
        say("failed", { error, dead: false });
      } finally {
        inflight.delete(key);
        if (held) db.doc(`intake/${key}`).delete().catch(() => {});
      }
    }
    function pump() {
      while (running < (env.workers || 3) && queue.length) {
        const job = queue.shift();
        running++; tell();
        (job.mail ? produceMail(job) : job.queued ? consumeMail(job) : run(job)).catch((e) => console.error(e)).finally(() => { running--; env.bus.emit("done", { job: job.id, batch: job.batch }); tell(); pump(); });
      }
      if (!running && !queue.length) env.bus.emit("idle");
    }
    return {
      submit(all) {
        // 보안: 한 번에 DROP_MAX개까지(저장 공간·Claude 사용량). 넘는 것은 받지 않고 몇 개인지 알림.
        const files = [...all].slice(0, DROP_MAX);
        if (all.length > DROP_MAX) env.bus.emit("too_many", { max: DROP_MAX, left: all.length - DROP_MAX });
        const batch = files.length > 1 ? ++batches : null;
        if (batch) env.bus.emit("batch", { batch, total: files.length });
        for (const file of files) queue.push({ id: ++jobs, batch, file });
        pump();
        return batch;
      },
      // queued: mailq messages in state "new" (any producer's) — the consumer side.
      submitQueued(list) { for (const queued of list) queue.push({ id: ++jobs, batch: null, queued }); pump(); },
      // mails: [{ id, subject, date }] this viewer's scheduler found in their own Gmail — the producer side.
      submitMails(mails) {
        const batch = mails.length > 1 ? ++batches : null;
        if (batch) env.bus.emit("batch", { batch, total: mails.length, mail: true });
        for (const mail of mails) queue.push({ id: ++jobs, batch, mail });
        pump();
        return batch;
      },
      state: () => ({ running, waiting: queue.length, inflight: inflight.size }),
    };
  }
