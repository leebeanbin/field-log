  // 수집 범위 변경 (scope): changes to what the team collects — a scenario added or dropped, a recording made shorter,
  // video taken out — usually asked by the client. They are not issues: nothing stops, nothing gets "resolved", and
  // they do not count as issue time. They are kept as a log (changes/<id>) and read in 분석 as the current scope per
  // scenario, with markers on the cumulative chart.
  // 종료 = the whole scenario's collection ended from that date (like 제외, but the scenario was done, not dropped).
  const CHANGE_KINDS = ["추가", "제외", "종료", "단축", "연장", "변경"];
  const CHANGE_STATES = ["요청", "수용", "보류", "거절"];
  const CHANGE_FROM = ["고객", "내부"];
  function normChange(id, x) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(x?.date || "")) ? x.date : "";
    if (!date) return null;
    return {
      id, by: String(x.by || "").slice(0, 80), date, time: /^\d{2}:\d{2}$/.test(String(x.time || "")) ? x.time : "",
      scenario: String(x.scenario || "").trim().slice(0, 30), item: String(x.item || "").trim().slice(0, 30),
      change: CHANGE_KINDS.includes(x.change) ? x.change : "변경", status: CHANGE_STATES.includes(x.status) ? x.status : "요청",
      from: CHANGE_FROM.includes(x.from) ? x.from : "고객", text: String(x.text || "").slice(0, 300),
      createdAt: String(x.createdAt || ""), updatedAt: String(x.updatedAt || ""),
    };
  }
  // "박스 · 레코딩 길이 단축", "마카롱 시나리오 추가"
  // A whole-scenario change reads "마카롱 시나리오 추가"; a name that already says 시나리오 ("시나리오 E") is not doubled.
  const changeTitle = (c) => `${c.scenario || "전체"}${c.item ? ` · ${c.item} ${c.change}` : `${/시나리오/.test(c.scenario || "") ? "" : " 시나리오"} ${c.change}`}`;
  // Oldest first (date, then time, then when written): the order the numbers ① ② ③ follow everywhere.
  const changeOrder = (list) => list.slice().sort((a, b) => (a.date + (a.time || "99:99") + a.createdAt).localeCompare(b.date + (b.time || "99:99") + b.createdAt));
  // Current scope per scenario: every change in force (요청 and 수용; 보류·거절 do not change the scope), in order,
  // and whether the scenario as a whole is out (its last whole-scenario change is 제외).
  function scopeNow(list) {
    const by = new Map();
    changeOrder(list).forEach((c, i) => {
      const k = c.scenario || "전체";
      if (!by.has(k)) by.set(k, { scenario: k, changes: [], out: false, added: false, ended: "" });
      const s = by.get(k), n = i + 1;
      s.changes.push({ ...c, n });
      if (c.status === "요청" || c.status === "수용") {
        if (!c.item && c.change === "제외") { s.out = true; s.ended = ""; }
        if (!c.item && c.change === "종료") { s.out = true; s.ended = c.date; }
        if (!c.item && c.change === "추가") { s.out = false; s.added = true; s.ended = ""; }
      }
    });
    return [...by.values()];
  }
