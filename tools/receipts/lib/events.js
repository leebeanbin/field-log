// Messaging for the receipt folder: every action is an event. Listeners (the CLI's live output, tests) subscribe;
// every event is also appended to <root>/.events.jsonl, an append-only log of what happened to which file and why.
const fs = require("fs");
const path = require("path");
const { EventEmitter } = require("events");

function createEvents(root, { log = true } = {}) {
  const em = new EventEmitter();
  const file = path.join(root, ".events.jsonl");
  const pending = [];
  em.emitEvent = (type, data = {}) => {
    const ev = { at: new Date().toISOString(), type, ...data };
    if (log) pending.push(JSON.stringify(ev));
    em.emit(type, ev); em.emit("*", ev);
    return ev;
  };
  // One append per run (not per event), so a burst of events is one small write.
  em.flush = async () => { if (!pending.length) return; fs.mkdirSync(root, { recursive: true }); await fs.promises.appendFile(file, pending.splice(0).join("\n") + "\n"); };
  em.read = () => { try { return fs.readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
  return em;
}
module.exports = { createEvents };
