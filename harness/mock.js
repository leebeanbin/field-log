// Minimal in-memory stand-ins for the artifact runtime's db / assets / sample capabilities.
(() => {
  const store = new Map(); // path -> data
  const listeners = new Set();
  let idn = 0;
  const notify = () => setTimeout(() => listeners.forEach((fn) => fn()), 0);
  const snap = (p) => ({ id: p.split("/").pop(), exists: store.has(p), data: () => (store.has(p) ? JSON.parse(JSON.stringify(store.get(p))) : undefined), metadata: { fromCache: false, hasPendingWrites: false } });
  const docRef = (p) => ({
    id: p.split("/").pop(), path: p,
    get: async () => snap(p),
    set: async (d) => { store.set(p, JSON.parse(JSON.stringify(d))); notify(); },
    update: async (d) => { store.set(p, { ...(store.get(p) || {}), ...d }); notify(); },
    delete: async () => { store.delete(p); notify(); },
    onSnapshot(next) { const fn = () => next(snap(p)); listeners.add(fn); fn(); return () => listeners.delete(fn); },
  });
  const colRef = (c) => ({
    path: c,
    doc: (id) => docRef(c + "/" + (id || "auto" + ++idn)),
    add: async (d) => { const id = "auto" + ++idn; store.set(c + "/" + id, JSON.parse(JSON.stringify(d))); notify(); return docRef(c + "/" + id); },
    onSnapshot(next) {
      const fn = () => {
        const docs = [...store.keys()].filter((k) => k.startsWith(c + "/") && k.split("/").length === c.split("/").length + 1).map(snap);
        next({ docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } });
      };
      listeners.add(fn); fn(); return () => listeners.delete(fn);
    },
  });
  const db = { doc: docRef, collection: colRef };

  const assets = {
    upload: async (blob) => ({ id: Math.random().toString(16).slice(2).padEnd(32, "0"), url: "#", sizeBytes: blob.size, contentType: blob.type || "application/octet-stream" }),
    list: async () => ({ assets: [], usage: {} }), delete: async () => ({ deleted: true }),
  };

  const b64 = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(blob); });
  const sample = async (prompt, opts = {}) => {
    window.__sampleCalls = (window.__sampleCalls || 0) + 1;
    const r = await fetch("/sample", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt, images: [] }) }).then((x) => x.json());
    opts.onText && opts.onText({ text: r.text, delta: r.text });
    return { text: r.text.trim(), truncated: false };
  };
  sample.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 5, maxInputBytes: 20e6, mediaTypes: ["image/jpeg", "image/png", "image/gif", "image/webp"] } });
  sample.json = async (prompt, opts = {}) => {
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
  const downloads = { save: async ({ filename, data }) => {
    const blob = data instanceof Blob ? data : new Blob([data]);
    const b = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(blob); });
    (window.__downloads = window.__downloads || []).push({ filename, b64: b, size: blob.size });
    return { status: "saved" };
  } };
  const dictation = null;
  window.claude = { use: async (name) => ({ db, assets, sample, downloads })[name] ?? null };
  window.__store = store;
})();
