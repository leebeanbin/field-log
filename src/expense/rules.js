  const CATS = ["식비", "교통", "숙박", "기타"];

  // What a ride was for. Every ride is settled at cost (한도 밖 경비) and never counts toward the daily limit; only 출퇴근 rides
  // (or rides with no purpose set, as before) set the day's clock-in/out automatically.
  const PURPOSES = ["출퇴근", "식사 이동", "업무 이동"];

  const purposeOf = (r) => (r.category !== "교통" ? "" : PURPOSES.includes(r.purpose) ? r.purpose : /출근|퇴근/.test(r.note || "") ? "출퇴근" : "");

  // A ride with no purpose set, taken during a recorded break (from 30 min before it to 15 min after), went to a meal.
  const inBreak = (t, breaks) => { const m = toMin(t); return m != null && (breaks || []).some((b) => toMin(b.s) != null && m >= toMin(b.s) - 30 && m <= (toMin(b.e) ?? toMin(b.s) + 60) + 15); };

  const ridePurpose = (r, breaks) => purposeOf(r) || (r.category === "교통" && inBreak(r.time, breaks) ? "식사 이동" : "");

  // 한도 밖 경비 by ride purpose, for settlement: [["출퇴근", cents], ["식사 이동", cents], ..., ["기타 교통", cents]] (non-zero only).
  function ridesBy(list) {
    const m = new Map();
    for (const r of list) if (r.category === "교통" && !isFree(r)) { const k = purposeOf(r) || "기타 교통"; m.set(k, (m.get(k) || 0) + r.cents); }
    return [...PURPOSES, "기타 교통"].filter((k) => m.get(k)).map((k) => [k, m.get(k)]);
  }

  const CAT_DOT = { 식비: "bg-food", 교통: "bg-ride", 숙박: "bg-brand", 기타: "bg-muted-foreground" };

  // "free" = counts toward the daily limit; everything else is reimbursed at cost (한도 밖 경비).
  const isFree = (r) => CFG.limitCats.includes(r.category);

  const costLabel = () => CATS.filter((c) => !CFG.limitCats.includes(c)).join("·") || "기타";

  const limitLabel = () => CFG.limitCats.join("·") || "한도";

  function status(spent, limit) {
    if (!limit) return ["ok", "한도 없음"];
    if (spent > limit) return ["over", "초과"];
    if (spent >= limit * 0.8) return ["warn", "주의"];
    return ["ok", "여유"];
  }

  function sums(list) {
    let free = 0, trans = 0;
    for (const r of list) (isFree(r) ? (free += r.cents) : (trans += r.cents));
    return { free, trans };
  }

  function groupByDate(map) {
    const m = new Map();
    for (const [id, x] of map) { if (!m.has(x.date)) m.set(x.date, []); m.get(x.date).push({ id, ...x }); }
    for (const list of m.values()) list.sort((a, b) => (a.time || "99").localeCompare(b.time || "99") || (a.createdAt || "").localeCompare(b.createdAt || ""));
    return m;
  }

  const limitOf = (trip) => Math.round(trip.people * trip.perPerson * 100);

  const homeOf = (trip, c) => (trip.currency !== "KRW" && trip.homeRate > 0 ? "₩" + Math.round((c / 100) * trip.homeRate).toLocaleString("ko-KR") : "");

  // SHA-256 of a file's bytes: the same PDF dropped twice is recognized before any upload or Claude call.
  async function fileHash(file) {
    try { const h = await crypto.subtle.digest("SHA-256", await file.arrayBuffer()); return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
    catch { return ""; }
  }

  // Same day and amount, and the same time; when either has no time, the same vendor. Two Uber rides at the same fare on
  // one day (08:20 and 12:50, both $12.45) are two receipts, not one.
  function findDuplicate(receipts, r) {
    for (const [id, x] of receipts) {
      if (x.date === r.date && x.cents === r.cents && (x.time && r.time ? x.time === r.time : x.vendor.toLowerCase() === r.vendor.toLowerCase())) return { id, ...x };
    }
    return null;
  }
