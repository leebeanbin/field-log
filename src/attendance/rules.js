  const TYPES = ["근무", "이동", "휴무"];

  // Work hours: stored values win; otherwise first morning ride → start, last afternoon ride → end.
  // A day's attendance. Times come from what was typed, else (근무 days, auto on) from the day's transport receipts.
  // Breaks: recorded ones are subtracted; with none recorded, the trip's default break is subtracted from a finished day.
  // state: 휴무 · before (no start) · working · break (an open break) · done (has an end)
  // 휴게 예약 for a day: the day's own (오늘만) or else the trip's plan in force that day. A change to the trip's plan
  // starts on a day and the earlier entries stay, so days before it keep the breaks they had.
  // A plan may also have an end (to, v65: 기간 예약): it holds from..to, and after it the plan that was in force
  // before comes back. Later entries win (a 기간 예약 is kept after an open one that starts the same day).
  function planEntry(date, trip, d) {
    if (Array.isArray(d?.breakPlan)) return { list: d.breakPlan, own: true };
    let e = { list: [] };
    for (const p of trip?.breakPlans || []) if (p.from <= date && (!p.to || date <= p.to)) e = p;
    return e;
  }
  const planFor = (date, trip, d) => planEntry(date, trip, d).list;
  // The planned breaks a shift takes: windows that begin after 출근 and before 퇴근 (today: before now), cut at 퇴근.
  // A recorded break that overlaps a window replaces it (what was recorded wins). Now inside a window → an open break.
  function plannedBreaks(plan, { start, end, recorded = [], live = false, now = 0 }) {
    const s = toMin(start); if (s == null) return [];
    const fix = (m) => (m < s ? m + 1440 : m);
    const E = end ? fix(toMin(end)) : live ? fix(now) : Infinity;
    const rec = recorded.map((b) => [fix(toMin(b.s)), b.e ? fix(toMin(b.e)) : Infinity]);
    const out = [];
    for (const p of plan) {
      const ps = fix(toMin(p.s)); let pe = fix(toMin(p.e)); if (pe <= ps) pe += 1440;
      if (ps >= E || rec.some(([a, b]) => a < pe && b > ps)) continue;
      out.push({ s: p.s, e: pe <= E ? p.e : end ? hhmmOf(E) : "", plan: true });
    }
    return out;
  }

  // 현장 메모: notes on the day that explain something out of the ordinary (an extra ride, a late start), each with the
  // receipts it explains. Kept in the day's doc: days/<date>.notes = [{ t, text, refs: [receipt id] }].
  // 현장 메모 = { t, text, kind, refs: [receipt id], issues: [issue id] } in days/<date>.notes. kind says what the note is
  // to its issue — 원인 · 조치 · 영향 — or just 메모. An issue's notes can sit on any day (the issue may run for days).
  const NOTE_KINDS = ["메모", "원인", "조치", "영향"];
  const ids = (v) => (Array.isArray(v) ? [...new Set(v.map(String).filter(Boolean))].slice(0, 10) : []);
  const normNotes = (a) => (Array.isArray(a) ? a.filter((n) => n && String(n.text || "").trim()).map((n) => ({ t: /^\d{2}:\d{2}$/.test(String(n.t || "")) ? n.t : "", text: String(n.text).trim().slice(0, 300),
    kind: NOTE_KINDS.includes(n.kind) ? n.kind : "메모", refs: ids(n.refs), issues: ids(n.issues), ...(n.star === true ? { star: true } : {}) })).slice(0, 30) : []);
  // receipt id → the 현장 메모 that explains it
  const noteOf = (notes) => new Map(notes.flatMap((n) => n.refs.map((id) => [id, n.text])));
  // Every note of the trip once, with where it lives (date, i) and both directions of its links, so an issue finds its
  // notes and the search finds a note by what it is linked to without scanning the days again on each keystroke.
  function notesIndex(days) {
    const all = [], byIssue = new Map(), byReceipt = new Map();
    for (const [date, d] of days) normNotes(d?.notes).forEach((n, i) => {
      const e = { ...n, date, i, key: `${date}#${i}` };
      all.push(e);
      for (const id of n.issues) (byIssue.get(id) || byIssue.set(id, []).get(id)).push(e);
      for (const id of n.refs) (byReceipt.get(id) || byReceipt.set(id, []).get(id)).push(e);
    });
    const order = (a, b) => (a.date + a.t).localeCompare(b.date + b.t);
    all.sort(order); for (const l of byIssue.values()) l.sort(order);
    return { all, byIssue, byReceipt };
  }

  // The breaks to save for a clock action. Only recorded breaks are stored; ending a planned break early records it
  // from its start to now (which then replaces the plan's window for the day).
  function breaksAfter(w, k, n) {
    const rec = w.recBreaks.map((b) => ({ s: b.s, e: b.e || "" }));
    if (k === "breakStart") return [...rec, { s: n, e: "" }];
    if (w.onBreak?.plan) return [...rec, { s: w.onBreak.s, e: n }];
    return rec.map((b) => (b.e ? b : { ...b, e: n }));
  }
  const planText = (list) => list.map((b) => `${b.s}–${b.e}`).join(" · ");
  // The next planned break still ahead today (for "다음 휴게 12:00"), or null.
  const nextPlanned = (w, nowM) => (w.breakPlan || []).find((b) => toMin(b.s) > nowM && !w.breaks.some((x) => x.s === b.s)) || null;

  // date (optional): with it, the day's 휴게 예약 is applied.
  function workOf(list, d, trip, date) {
    d = d || {};
    const type = d.type || "근무";
    const plan = date ? planFor(date, trip, d) : [];
    // Only commute rides set the clock: a ride marked 출퇴근, or one with no purpose outside any break. While the day is
    // still today, only a ride marked 출퇴근 ends it, so a dinner ride never clocks you out mid-shift.
    const rides = (list || []).filter((r) => r.category === "교통" && r.time && ["", "출퇴근"].includes(ridePurpose(r, [...(d.breaks || []), ...plan])));
    const live = rides[0]?.date === todayStr();
    // A ride's arrival (drop-off) time is when you got to the site or back to lodging; the receipt's own time is
    // only when the car was called. Older records without it fall back to the receipt time.
    // Rule: this may only move a clock-out LATER, never earlier — an arrival that is not 1–180 minutes after the
    // receipt time (a misread) is ignored and the receipt time is used.
    const rideAt = (r) => { const t = toMin(r.time), a = toMin(r.arrive); if (t == null || a == null) return r.time; const d = (a - t + 1440) % 1440; return d >= 1 && d <= 180 ? r.arrive : r.time; };
    const sugStart = rideAt(rides.find((r) => toMin(r.time) < 12 * 60) || {}) || "";
    // 퇴근 candidates ignore the "taken during a break → 식사 이동" guess: adding a break later must never pull an
    // automatic 퇴근 earlier (원칙). Only a purpose the user set (식사 이동 etc.) takes a ride out.
    const endRides = (list || []).filter((r) => r.category === "교통" && r.time && ["", "출퇴근"].includes(purposeOf(r))).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const sugEnd = rideAt([...endRides].reverse().find((r) => toMin(r.time) >= 15 * 60 && (!live || purposeOf(r) === "출퇴근")) || {}) || "";
    const useAuto = type === "근무" && CFG.autoClock;
    const hs = hasStr(d.start), he = hasStr(d.end);
    const start = hs ? d.start : useAuto ? sugStart : "";
    const end = he ? d.end : useAuto ? sugEnd : "";
    const canReset = useAuto && ((hs && d.start !== sugStart) || (he && d.end !== sugEnd));
    const s = toMin(start);
    let e = toMin(end);
    const overnight = s != null && e != null && e < s;
    if (overnight) e += 24 * 60;
    // Break minutes, with times after midnight (before the start) moved to the next day.
    const after = (m) => (s != null && m < s ? m + 1440 : m);
    const recBreaks = d.breaks || [];
    const planned = type === "휴무" ? [] : plannedBreaks(plan, { start, end, recorded: recBreaks, live: date === todayStr(), now: nowMin() });
    const breaks = [...recBreaks, ...planned].sort((a, b) => after(toMin(a.s)) - after(toMin(b.s)));
    const onBreak = breaks.find((b) => !b.e) || null;
    const breakRec = breaks.filter((b) => b.e).reduce((a, b) => a + Math.max(0, after(toMin(b.e)) - after(toMin(b.s))), 0);
    const std = Math.round((Number(trip.stdHours) || 8) * 60);
    let worked = null, over = null, breakUsed = null, breakDefault = false;
    if (type !== "휴무" && s != null && e != null && e >= s) {
      breakDefault = !breaks.length;
      breakUsed = breakDefault ? Math.min(Number(trip.breakMin) || 0, e - s) : breakRec;
      worked = Math.max(0, e - s - breakUsed);
      over = type === "근무" ? Math.max(0, worked - std) : 0;
    }
    const state = type === "휴무" ? "휴무" : s == null ? "before" : e != null ? "done" : onBreak ? "break" : "working";
    return { type, start, end, startAuto: !hs && !!start, endAuto: !he && !!end, canReset, overnight, worked, over, std,
      breaks, recBreaks, breakPlan: plan, planned, onBreak, breakRec, breakUsed, breakDefault, breakMin: Number(trip.breakMin) || 0, state, log: d.log || "", plan: d.plan || "", notes: normNotes(d.notes) };
  }

  // Toast text for an attendance change.
  function clockMsg(p, w) {
    if (p.end) return `퇴근 ${p.end} 기록했습니다`;
    if (p.start) return `출근 ${p.start} 기록했습니다`;
    if (p.end === null || p.start === null) return "기록을 지웠습니다";
    if (p.breaks) {
      const open = p.breaks.find((b) => !b.e);
      if (open && !w.onBreak) return `휴게 시작 ${open.s}`;
      if (!open && w.onBreak) return `휴게 끝 ${nowHM()} · 근무로 돌아갑니다`;
      return "휴게 기록을 저장했습니다";
    }
    return "저장했습니다";
  }

  // Work that runs past midnight belongs to the day it started. A shift clocked in yesterday and not out is still the
  // live shift for up to 18 hours; after that it is a missed clock-out (퇴근 누락) to fill in.
  const SHIFT_MAX = 18 * 60;

  function openShift(d, w, nowMs = Date.now()) {
    if (!(w.state === "working" || w.state === "break") || !w.start) return false;
    const mins = (nowMs - at(d, w.start)) / 60000;
    return d === todayStr() || (d === addDays(todayStr(), -1) && mins >= 0 && mins < SHIFT_MAX);
  }

  // 근로기준법 54조: 4시간 근무에 30분, 8시간 근무에 1시간 이상 휴게. span = 출근~퇴근(휴게 포함) minutes.
  // The smallest break b in {0, 30, 60} with (span − b) needing no more than b.
  const legalBreak = (span) => (span < 240 ? 0 : span < 510 ? 30 : 60);
  // The break the law has made due so far, taken off minute by minute (data review: taking 30 min at once at 4:00
  // made the live hours jump back from 3:59 to 3:30). The hours stand still while the break is due, never go back.
  const breakDue = (m) => (m < 240 ? 0 : m < 510 ? Math.min(30, m - 240) : 30 + Math.min(30, m - 510));

  // Minutes worked between 22:00 and 06:00 (야간), breaks taken out. e may pass midnight (+1440).
  function nightMin(s, e, breaks = []) {
    if (s == null || e == null || !(e > s)) return 0;
    const night = [[-120, 360], [1320, 1800], [2760, 3240]];
    const fix = (m) => (m < s ? m + 1440 : m);
    const brk = breaks.map((b) => [fix(toMin(b.s)), b.e ? fix(toMin(b.e)) : e]);
    let sum = 0;
    for (const [a, b] of night) {
      const lo = Math.max(a, s), hi = Math.min(b, e);
      if (hi <= lo) continue;
      sum += hi - lo;
      for (const [p, q] of brk) sum -= Math.max(0, Math.min(hi, q) - Math.max(lo, p));
    }
    return Math.max(0, sum);
  }

  // The latest thing recorded on a day after 출근 — the best guess for a missed 퇴근: a 수집 확인, an issue's start or
  // end, a receipt, a break's end. Times before 출근 count as after midnight.
  function lastActivity(d, w, issues, receipts, log) {
    const s = toMin(w.start); if (s == null) return null;
    const fix = (m) => (m < s ? m + 1440 : m);
    const c = [];
    for (const x of log || []) if (toMin(x.t) != null) c.push([fix(toMin(x.t)), "수집 확인"]);
    for (const x of issues) {
      if (x.date === d && toMin(x.time) != null) c.push([fix(toMin(x.time)), "이슈"]);
      if ((x.endDate || x.date) === d && toMin(x.endTime) != null) c.push([fix(toMin(x.endTime)), "이슈 끝"]);
    }
    for (const r of receipts || []) if (toMin(r.time) != null) c.push([fix(toMin(r.time)), "영수증"]);
    for (const b of w.breaks || []) if (toMin(b.e) != null) c.push([fix(toMin(b.e)), "휴게 끝"]);
    const best = c.filter(([m]) => m > s && m < s + 1440).sort((a, b) => b[0] - a[0])[0];
    return best ? { t: hhmmOf(best[0]), why: best[1] } : null;
  }

  // Minutes worked so far today (no default break while still working; recorded breaks, including an open one, count).
  function liveWork(w, now = nowMin()) {
    const s = toMin(w.start); if (s == null) return null;
    const n = now < s ? now + 1440 : now;
    const open = w.onBreak ? Math.max(0, n - (toMin(w.onBreak.s) < s ? toMin(w.onBreak.s) + 1440 : toMin(w.onBreak.s))) : 0;
    return Math.max(0, n - s - w.breakRec - open);
  }
  // The same, nearer to what 근무 확정 will count: with no break recorded or planned, the default break (trip.breakMin)
  // comes off as the law makes a break due (근로기준법 54조, legalBreak: 30 min from 4 h on, the whole default from
  // 8 h 30 on), not all at once in the morning, so the running hours and 수집률 are not overstated before anyone has
  // rested, and a full day does not drop by an hour at clock-out. With a 휴게 예약 the planned breaks count as they come.
  function liveDefault(w, now = nowMin()) { const m = liveWork(w, now); return m == null || w.breaks.length || (w.breakPlan || []).length ? 0 : Math.min(w.breakMin || 0, breakDue(m)); }
  function liveNet(w, now = nowMin()) { const m = liveWork(w, now); return m == null ? null : m - liveDefault(w, now); }
