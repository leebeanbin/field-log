// An independent second implementation of the day numbers, written without looking at the app's interval code:
// every minute of the shift is painted (break / stopped by an issue / worked) and then counted. If this and the app
// agree on the same records, the app's interval merging, date rules and formatting are very likely right; if they
// disagree, one of them is wrong and the report says on which day and which number.
// Rules (docs/CALCULATIONS.md): 근무 = 출근~퇴근 − 휴게 (no break recorded → the trip's default break, once the day is
// closed); 이슈 = minutes covered by a work-stopping issue, outside recorded breaks, counted on the day it started or
// ended (or when it starts inside the shift); 순수 = 근무 − 이슈; 수집률 = 수집 ÷ 순수; 시간당 = 수집 ÷ 근무.
// Until a day is closed, the numbers are taken at its last 수집 확인.

const MIN = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
const dayNo = (d) => { const [y, m, dd] = d.split("-").map(Number); return Date.UTC(y, m - 1, dd) / 60000; }; // minutes
const abs = (d, t) => dayNo(d) + MIN(t);
const addDay = (d, n) => new Date((dayNo(d) + n * 1440) * 60000).toISOString().slice(0, 10);

function clockFromRides(receipts, d, breaks = [], today = "") {
  // Only commute rides set the clock: marked 출퇴근 (or a 출근/퇴근 note), or no purpose and not during a break
  // (30 min before to 15 min after). On today's date only a ride marked 출퇴근 can end the day.
  const set = (r) => (["출퇴근", "식사 이동", "업무 이동"].includes(r.purpose) ? r.purpose : /출근|퇴근/.test(r.note || "") ? "출퇴근" : "");
  const duringBreak = (t) => breaks.some((b) => MIN(b.s) != null && MIN(t) >= MIN(b.s) - 30 && MIN(t) <= (MIN(b.e) ?? MIN(b.s) + 60) + 15);
  const commute = (r) => set(r) === "출퇴근" || (set(r) === "" && !duringBreak(r.time));
  const rides = receipts.filter((r) => r.date === d && r.category === "교통" && MIN(r.time) != null && commute(r)).sort((a, b) => MIN(a.time) - MIN(b.time));
  const start = rides.find((r) => MIN(r.time) < 720)?.time || "";
  const end = [...rides].reverse().find((r) => MIN(r.time) >= 900 && (d !== today || set(r) === "출퇴근"))?.time || "";
  return { start, end };
}

// One day. now = minutes since epoch (local wall clock read as UTC, same as abs()).
function oracleDay(d, doc, { trip, issues, receipts, now, today }) {
  doc = doc || {};
  const type = doc.type || "근무";
  const auto = type === "근무" && trip.autoClock !== false ? clockFromRides(receipts, d, doc.breaks || [], today) : { start: "", end: "" };
  const start = typeof doc.start === "string" && doc.start ? doc.start : auto.start;
  const end = typeof doc.end === "string" && doc.end ? doc.end : auto.end;
  const log = (doc.collectLog || []).filter((c) => MIN(c.t) != null && Number.isFinite(c.m));
  const out = { d, work: null, pure: null, collect: null, eff: null, rate: null };
  const S = start && type !== "휴무" ? abs(d, start) : null;
  let E = end && S != null ? abs(d, end) : null;
  if (E != null && E < S) E += 1440;
  const later = (t) => { let v = abs(d, t); if (S != null && v < S) v += 1440; return v; };
  const cps = log.slice().sort((a, b) => later(a.t) - later(b.t));
  const last = cps[cps.length - 1];
  out.collect = last ? last.m : Number.isFinite(doc.collect) ? doc.collect : null;
  if (S == null) return out;
  const breaks = (doc.breaks || []).map((b) => [later(b.s), b.e ? later(b.e) : null]);
  const working = !end && type !== "휴무";
  const live = working && (d === today || (d === addDay(today, -1) && now - S >= 0 && now - S < 18 * 60));
  const closed = E != null;
  // Window to measure: the whole closed day, or up to the last check (capped at 퇴근).
  // Window: a closed day whole; otherwise up to the last check; a live day without checks up to now.
  // v65 (docs/CALCULATIONS.md §수집률): with a 수집 확인, 수집률 and 시간당 are measured at the last one, closed day or not.
  let to;
  if (last) to = closed ? Math.min(later(last.t), E) : later(last.t);
  else if (closed) to = E;
  else if (live) to = now;
  else return out; // a past day left without 퇴근 and no check: its length is unknown
  const asOfCheck = !!last;
  const whole = closed && to === E;
  const paint = (lo, hi) => {
    let brk = 0, iss = 0;
    const inBreak = (m) => breaks.some(([a, b]) => m >= a && m < (b ?? hi));
    const spans = [];
    for (const x of issues) {
      if (x.blocking === false || MIN(x.time) == null) continue;
      if (x.endTime === undefined) continue; // made before issues had an end: length unknown, left out
      let a = abs(x.date, x.time), b = x.endTime ? abs(x.endDate || x.date, x.endTime) : now;
      if (x.date === d && a < S && a + 1440 < (E ?? to)) { a += 1440; if (x.endTime && !x.endDate) b += 1440; }
      const endDay = x.endTime ? x.endDate || x.date : null;
      if (x.date !== d && endDay !== d && !(a >= S && a < (E ?? to))) continue;
      spans.push([a, b]);
    }
    for (let m = lo; m < hi; m++) {
      if (inBreak(m)) { brk++; continue; }
      if (spans.some(([a, b]) => m >= a && m < b)) iss++;
    }
    return { brk, iss };
  };
  const span = to - S;
  if (span <= 0) return { ...out, work: 0, pure: 0 };
  const { brk, iss } = paint(S, to);
  let breakMin = brk;
  // No break recorded: the trip's default break — whole once the day is measured to 퇴근, otherwise only the part due by
  // then (none before 4 h, 30 min by 4 h 30 m, the second half from 8 h 30 m), so the number never goes backwards.
  const due = (m) => (m < 240 ? 0 : m < 510 ? Math.min(30, m - 240) : 30 + Math.min(30, m - 510));
  if (!breaks.length && whole) breakMin = Math.min(Number(trip.breakMin) || 0, E - S);
  else if (!breaks.length && !(doc.breakPlan || []).length) breakMin = Math.min(Number(trip.breakMin) || 0, due(span));
  // A closed day measured whole: recorded breaks are the sum of their own lengths.
  if (breaks.length && whole) breakMin = (doc.breaks || []).filter((b) => b.e).reduce((a, b) => a + Math.max(0, later(b.e) - later(b.s)), 0);
  const work = Math.max(0, Math.round(span - breakMin));
  const issue = Math.min(work, iss);
  const pure = Math.max(0, work - issue);
  const c = out.collect;
  return { ...out, work, pure, eff: c != null && pure ? c / pure : null, rate: c != null && work ? c / work : null, asOf: asOfCheck ? last.t : null, live };
}

const fmt = {
  hm: (m) => (m == null ? "—" : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`),
  perHr: (r) => (r == null ? "—" : `${Math.round(r * 60)}분`),
  pct: (r) => (r == null ? "—" : `${Math.round(r * 100)}%`),
};

// The rows the app's "지금까지 날짜별" table should show, formatted the same way, plus the total row.
function oracleTable({ docs, trip, issues, receipts, now, today }) {
  const dates = [...new Set([...Object.keys(docs), ...receipts.map((r) => r.date), ...issues.map((x) => x.date), today])].filter((d) => d && d <= today).sort();
  const rows = dates.map((d) => oracleDay(d, docs[d], { trip, issues, receipts, now, today })).filter((r) => r.collect != null || r.work != null);
  let c = 0, w = 0, p = 0;
  for (const r of rows) if (r.collect != null) { c += r.collect; w += r.work || 0; p += r.pure || 0; }
  const prior = trip.goalPrior || 0;
  const total = prior + rows.reduce((a, r) => a + (r.collect || 0), 0);
  return {
    rows: rows.map((r) => ({ d: r.d, collect: fmt.hm(r.collect), rate: fmt.perHr(r.rate), eff: fmt.pct(r.eff) })),
    total: { collect: fmt.hm(total), rate: fmt.perHr(w ? c / w : null), eff: fmt.pct(p ? c / p : null) },
    prior: prior ? fmt.hm(prior) : null,
    raw: rows,
  };
}

module.exports = { oracleDay, oracleTable, fmt, abs, dayNo };
