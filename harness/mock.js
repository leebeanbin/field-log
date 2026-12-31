// Minimal in-memory stand-ins for the artifact runtime's db / assets / sample capabilities.
(() => {
  const store = new Map(); // path -> data
  const listeners = new Set();
  let idn = 0;
  const notify = () => setTimeout(() => listeners.forEach((fn) => fn()), 0);
  const snap = (p) => ({ id: p.split("/").pop(), exists: store.has(p), data: () => (store.has(p) ? JSON.parse(JSON.stringify(store.get(p))) : undefined), metadata: { fromCache: false, hasPendingWrites: false } });
  // Write refusals, like the runtime's db rules (invalid_argument):
  // - window.__deny = "config" refuses every write (set, update, add, delete) at or under that path;
  // - the role rules (docs/SECURITY.md): config, reports and templates take writes from the 팀장 (owner/editor) only,
  //   so a 기여자 (mock:as m1 / m2) is refused there. Later trips (trips/<id>/…) are not locked, as in the real rules.
  const LEAD_ONLY = ["config", "reports", "templates", "tripcfg", "tripreports", "triptemplates"];
  const refuse = (p) => {
    if (window.__deny && (p + "/").startsWith(window.__deny + "/")) throw { code: "invalid_argument", message: "denied" };
    if (!who().canEdit && !who().isOwner && LEAD_ONLY.includes(p.split("/")[0])) throw { code: "invalid_argument", message: "denied by rule: " + p.split("/")[0] + " needs admin" };
  };
  const docRef = (p) => ({
    id: p.split("/").pop(), path: p,
    get: async () => snap(p),
    set: async (d) => { refuse(p); store.set(p, JSON.parse(JSON.stringify(d))); notify(); },
    update: async (d) => { refuse(p); if (!store.has(p)) throw { code: "invalid_argument", message: "update needs an existing document" }; store.set(p, { ...store.get(p), ...d }); notify(); }, // like the runtime: update never creates
    delete: async () => { refuse(p); store.delete(p); notify(); },
    onSnapshot(next) { const fn = () => next(snap(p)); listeners.add(fn); fn(); return () => listeners.delete(fn); },
    // Cooperative lease, like the runtime's: set-if-not-busy, renewable by the same holder, expires on its own.
    // Leases are shared between pages of one browser through localStorage so two "viewers" can contend.
    async acquire({ holder, ttlMs = 30000, data }) {
      const k = "__lease:" + p, now = Date.now();
      let cur = null; try { cur = JSON.parse(localStorage.getItem(k) || "null"); } catch {}
      if (cur && cur.exp > now && cur.holder !== holder) return { acquired: false, expiresAt: new Date(cur.exp).toISOString() };
      const exp = now + Math.min(600000, Math.max(1000, ttlMs));
      localStorage.setItem(k, JSON.stringify({ holder, exp }));
      if (data) { store.set(p, { ...(store.get(p) || {}), ...JSON.parse(JSON.stringify(data)) }); notify(); }
      (window.__leases = window.__leases || []).push(p);
      return { acquired: true, version: 1, expiresAt: new Date(exp).toISOString(), holder };
    },
  });
  const colRef = (c) => ({
    path: c,
    doc: (id) => docRef(c + "/" + (id || "auto" + ++idn)),
    get: async () => { const docs = [...store.keys()].filter((k) => k.startsWith(c + "/") && k.split("/").length === c.split("/").length + 1).map(snap); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; },
    add: async (d) => { const id = "auto" + ++idn; refuse(c + "/" + id); store.set(c + "/" + id, JSON.parse(JSON.stringify(d))); notify(); return docRef(c + "/" + id); },
    onSnapshot(next) {
      const fn = () => {
        const docs = [...store.keys()].filter((k) => k.startsWith(c + "/") && k.split("/").length === c.split("/").length + 1).map(snap);
        next({ docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } });
      };
      listeners.add(fn); fn(); return () => listeners.delete(fn);
    },
  });
  const db = { doc: docRef, collection: colRef };

  // Uploaded files are remembered (window.__assets) so list()/usage/delete behave like the runtime's; a test can seed
  // old ones with window.__assets.set(id, { id, sizeBytes, createdAt, contentType }).
  const files = new Map(); window.__assets = files;
  const assets = {
    upload: async (blob, o = {}) => { const a = { id: Math.random().toString(16).slice(2).padEnd(32, "0"), url: "#", sizeBytes: blob.size, contentType: o.type || blob.type || "application/octet-stream", createdAt: new Date().toISOString() }; files.set(a.id, a); return a; },
    list: async () => { const all = [...files.values()]; return { assets: all, usage: { files: all.length, bytes: all.reduce((s, a) => s + a.sizeBytes, 0), maxFiles: 1000, maxBytes: 100 * 1048576 } }; },
    delete: async (id) => ({ deleted: files.delete(id) }),
  };

  const b64 = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(blob); });
  const sample = async (prompt, opts = {}) => {
    window.__sampleCalls = (window.__sampleCalls || 0) + 1;
    // window.__sampleText(prompt) → text answers a text prompt in the page (no Claude CLI); prompts are kept in __textPrompts.
    if (window.__sampleText) { (window.__textPrompts = window.__textPrompts || []).push(String(prompt)); const text = window.__sampleText(prompt); opts.onText && opts.onText({ text, delta: text }); return { text, truncated: false }; }
    const r = await fetch("/sample", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt, images: [] }) }).then((x) => x.json());
    if (r.error || typeof r.text !== "string") throw { code: "unavailable", message: String(r.error || "no answer") };
    opts.onText && opts.onText({ text: r.text, delta: r.text });
    return { text: r.text.trim(), truncated: false };
  };
  sample.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 5, maxInputBytes: 20e6, mediaTypes: ["image/jpeg", "image/png", "image/gif", "image/webp"] } });
  sample.json = async (prompt, opts = {}) => {
    // A test can answer text-only prompts itself (no Claude CLI needed): window.__sampleFake(prompt) → object.
    if (window.__sampleFake && !opts.images) { window.__sampleCalls = (window.__sampleCalls || 0) + 1; (window.__samplePrompts = window.__samplePrompts || []).push(String(prompt)); return window.__sampleFake(prompt); }
    // …and image prompts: window.__sampleImage(prompt, opts) → object (receipt reading without the CLI).
    if (window.__sampleImage && opts.images) { window.__sampleCalls = (window.__sampleCalls || 0) + 1; return window.__sampleImage(prompt, opts); }
    const imgs = await Promise.all([].concat(opts.images || []).map(b64));
    window.__sampleCalls = (window.__sampleCalls || 0) + 1;
    window.__lastImages = imgs.map((s) => s.length);
    const r = await fetch("/sample", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt, images: imgs }) }).then((x) => x.json());
    const t = r.text.trim();
    const m = t.match(/```(?:json)?\s*([\s\S]*?)```/);
    const s = m ? m[1] : t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1);
    try { return JSON.parse(s); } catch { throw { code: "invalid_json", message: "bad json", text: t }; }
  };

  window.__db = { store, seed(path, data) { store.set(path, data); notify(); } };
  // Like the runtime: only these extensions may be saved (a .doc was refused in the real app, v51).
  const DL_EXT = "gif png jpg jpeg webp mp4 webm mov txt json md docx pptx epub csv ttf html svg pdf xlsx zip fig ics mp3 m4a tif tiff otf woff2 psd ai sketch step stp stl 3mf".split(" ");
  const downloads = { save: async ({ filename, data }) => {
    const ext = String(filename).split(".").pop().toLowerCase();
    if (!DL_EXT.includes(ext)) throw { code: "invalid_argument", message: `extension .${ext} is not allowed for a download` };
    const blob = data instanceof Blob ? data : new Blob([data]);
    const b = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(blob); });
    (window.__downloads = window.__downloads || []).push({ filename, b64: b, size: blob.size });
    return { status: "saved" };
  } };
  const dictation = null;
  // The viewer's Gmail connector: a fake mailbox in window.__mailbox ([{id, from, subject, date, body}]).
  // window.__mcpError = "needs_reauth" (etc.) makes every call reject with that code. Calls are logged in __mcpCalls.
  const mcp = {
    async callTool(server, tool, input = {}) {
      (window.__mcpCalls = window.__mcpCalls || []).push({ server, tool, input });
      if (window.__mcpError && (!window.__mcpErrorTool || window.__mcpErrorTool === tool)) throw { code: window.__mcpError, message: "mock " + window.__mcpError, server };
      if (server !== "Gmail") throw { code: "server_not_connected", message: "no " + server, server };
      const box = window.__mailbox || [];
      if (tool === "search_threads") {
        const w = (String(input.query).match(/from:(\S+)/) || [, ""])[1].toLowerCase();
        const hits = box.filter((m) => m.from.toLowerCase().includes(w) || m.subject.toLowerCase().includes(w));
        return { content: [], payload: hits.length ? { threads: hits.map((m) => ({ id: "t" + m.id, messages: [{ id: m.id, subject: m.subject, snippet: m.body.slice(0, 60), sender: m.from, date: m.date }] })) } : {} };
      }
      if (tool === "get_message") {
        const m = box.find((x) => x.id === input.messageId);
        if (!m) throw { code: "tool_error", message: "not found", server };
        return { content: [], payload: { id: m.id, threadId: m.thread || m.id, subject: m.subject, date: m.date, sender: m.from, plaintextBody: m.body, viewUrl: "https://mail.google.com/mail/?authuser=me#all/" + m.id } };
      }
      throw { code: "not_in_manifest", message: tool, server };
    },
    // Scheduled reads: runs now, then every refetchInterval (not below window.__minPoll, default 30 s, like the runtime);
    // a test can run every watch at once with window.__poll().
    watchTool(server, tool, input, handler, opts = {}) {
      let alive = true;
      const run = () => mcp.callTool(server, tool, input).then((result) => alive && handler({ type: "data", result }), (error) => alive && handler({ type: "error", error }));
      (window.__watchers = window.__watchers || new Set()).add(run);
      window.__poll = () => Promise.all([...window.__watchers].map((f) => f()));
      setTimeout(run, 0);
      const t = opts.refetchInterval ? setInterval(run, Math.max(opts.refetchInterval, window.__minPoll || 30000)) : null;
      return () => { alive = false; clearInterval(t); window.__watchers.delete(run); };
    },
  };
  // Everyone viewing right now: pages of one browser talk over a BroadcastChannel. emit/on are moments (echoed to the
  // sender too), presence is each page's own object, onPeers reports the others. window.__noRoom = true → null.
  const room = (() => {
    const peer = Math.random().toString(36).slice(2, 10), bc = new BroadcastChannel("mock-room");
    const ons = new Map(), peerFns = new Set(), peers = new Map();
    let mine = {};
    // by = the sender's user id, as the runtime gives it (who() is defined below, so it is read late).
    const myId = () => { try { return who().id; } catch { return null; } };
    const me = (sameTab) => ({ peer, by: myId(), isMe: true, sameTab, kind: "viewer", guest: false });
    const tellPeers = (joined = [], left = [], updated = []) => { const all = [...peers.values()]; peerFns.forEach((f) => f({ peers: all, joined, left, updated })); };
    bc.onmessage = ({ data: m }) => {
      if (m.t === "emit") for (const f of ons.get(m.topic) || []) f({ topic: m.topic, data: m.data, peer: m.peer, by: m.by || null, isMe: false, sameTab: false, kind: "viewer", guest: false });
      if (m.t === "presence" || m.t === "hello") {
        const was = peers.has(m.peer), p = { peer: m.peer, by: m.by || null, isMe: false, sameTab: false, kind: "viewer", guest: false, presence: m.presence, updatedAt: Date.now() };
        peers.set(m.peer, p); tellPeers(was ? [] : [p], [], was ? [p] : []);
        if (m.t === "hello") bc.postMessage({ t: "presence", peer, by: myId(), presence: mine });
      }
    };
    bc.postMessage({ t: "hello", peer, presence: mine });
    return {
      async emit(topic, data) { (window.__roomSent = window.__roomSent || []).push({ topic, data }); bc.postMessage({ t: "emit", topic, data, peer, by: myId() }); for (const f of ons.get(topic) || []) f({ topic, data, ...me(true) }); },
      on(topic, fn) { const s = ons.get(topic) || new Set(); s.add(fn); ons.set(topic, s); return () => s.delete(fn); },
      async presence(patch) { mine = { ...mine, ...patch }; for (const k in mine) if (mine[k] === null) delete mine[k]; bc.postMessage({ t: "presence", peer, by: myId(), presence: mine }); },
      peers: () => [...peers.values()],
      onPeers(fn) { peerFns.add(fn); return () => peerFns.delete(fn); },
      connected: () => true,
    };
  })();
  // user: who is looking. localStorage "mock:as" (or window.__as) picks a test person: lead (주인, default) or m1 / m2 (기여자).
  // Fictional names only (repo rule: no real people).
  const PEOPLE = { lead: { id: "u_lead", name: "박기록", isOwner: true, canEdit: true }, m1: { id: "u_m1", name: "김현장", isOwner: false, canEdit: false }, m2: { id: "u_m2", name: "이수집", isOwner: false, canEdit: false } };
  // A test can give the people other (random) names: localStorage "mock:names" = {"m1":"…","m2":"…"}.
  try { const n = JSON.parse(localStorage.getItem("mock:names") || "{}"); for (const k of Object.keys(n)) if (PEOPLE[k]) PEOPLE[k].name = String(n[k]).slice(0, 20); } catch {}
  const who = () => { let k = window.__as; try { k = k || localStorage.getItem("mock:as"); } catch {} return PEOPLE[k] || PEOPLE.lead; };
  const user = { me: async () => { const p = who(); return { id: p.id, name: p.name, email: null, isOwner: p.isOwner, canEdit: p.canEdit, avatarUrl: "", color: "#888" }; },
    id: async () => who().id, isOwner: async () => who().isOwner, canEdit: async () => who().canEdit, can: async (n) => (n === "data.write" ? true : null),
    profiles: async (ids) => Object.fromEntries([].concat(ids).map((id) => { const p = Object.values(PEOPLE).find((x) => x.id === id); return [id, { id, name: p ? p.name : "", isMe: id === who().id, guest: false, roles: null, avatarUrl: "", color: "#888", email: null }]; })) };
  window.claude = { use: async (name) => (name === "room" && window.__noRoom ? null : name === "user" && window.__noUser ? null : ({ db, assets, sample, downloads, mcp, room, user })[name] ?? null) };
  window.__store = store;
})();
