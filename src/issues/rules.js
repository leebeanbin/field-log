  const ISSUES_DEFAULT = ["일정 변경", "고객 요청", "자재·장비", "안전", "기타"];

  // Google chart colors without red: red on this app means "something is wrong" (over limit, failed save), and an issue
  // category is a label, not an alarm (critique F25).
  const PALETTE = ["#4285F4", "#A142F4", "#FA7B17", "#12B5CB", "#34A853", "#FBBC04", "#80868B"];

  const KIND_FIXED = { "일정 변경": "#4285F4", "고객 요청": "#A142F4", "자재·장비": "#FA7B17", "안전": "#12B5CB", "기타": "#80868B" };

  const kindColor = (k) => KIND_FIXED[k] || PALETTE[Math.abs([...String(k)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 7)) % PALETTE.length];

  // Minutes of [S, E] (epoch ms) covered by at least one work-stopping issue; overlaps count once.
  // An issue counts on the day it started and, if it ran past midnight and was closed, on the day it ended —
  // never on the days in between, so a long-running "waiting" issue does not swallow whole working days.
  // [start, end] intervals (ms) merged where they touch or overlap.
  function mergeIv(iv) {
    const out = [];
    for (const [p, q] of iv.slice().sort((a, b) => a[0] - b[0])) { const l = out[out.length - 1]; if (l && p <= l[1]) l[1] = Math.max(l[1], q); else out.push([p, q]); }
    return out;
  }

  // Recorded breaks of a day as ms intervals (times after midnight move to the next day; an open break runs to E).
  function breakIv(d, w, E) {
    if (!w.start) return [];
    const S = at(d, w.start), fix = (x) => { const v = at(d, x); return v < S ? v + 864e5 : v; };
    return (w.breaks || []).map((b) => [fix(b.s), b.e ? fix(b.e) : E]);
  }

  // gaps: break intervals. Issue time inside a break is not counted, because the break is already taken out of 근무.
  function issueMinutesIn(S, E, issues, d, gaps = []) {
    if (!(E > S)) return 0;
    const iv = [];
    for (const x of issues) {
      if (!x.time || x.blocking === false) continue;
      let a = at(x.date, x.time), b = x.endTime ? at(x.endDate || x.date, x.endTime) : issueSpan(x).open ? Date.now() : NaN;
      // A shift past midnight: an issue written on the start date with an after-midnight time is the next morning.
      if (x.date === d && a < S && a + 864e5 < E) { a += 864e5; if (x.endTime && !x.endDate) b += 864e5; }
      // An issue that starts inside this shift (e.g. dated the next day, after midnight) always belongs to it.
      if (d && x.date !== d && !(x.endTime && (x.endDate || x.date) === d) && !(a >= S && a < E)) continue;
      const lo = Math.max(a, S), hi = Math.min(b, E);
      if (hi > lo) iv.push([lo, hi]);
    }
    const g = mergeIv(gaps.map(([p, q]) => [Math.max(p, S), Math.min(q, E)]).filter(([p, q]) => q > p));
    let sum = 0;
    for (const [p, q] of mergeIv(iv)) { sum += q - p; for (const [a, b] of g) sum -= Math.max(0, Math.min(q, b) - Math.max(p, a)); }
    return Math.round(sum / 60000);
  }

  function issueMinutes(d, w, issues) {
    if (!w.start) return 0;
    const S = at(d, w.start);
    const E = w.end ? at(d, w.end) + (w.overnight ? 864e5 : 0) : openShift(d, w) ? Date.now() : NaN;
    return issueMinutesIn(S, E, issues, d, breakIv(d, w, E));
  }

  // An issue runs from date+time to endDate+endTime. No end time = still open.
  function issueSpan(x) {
    const endDate = x.endTime ? x.endDate || x.date : "";
    const a = x.time ? Date.parse(`${x.date}T${x.time}`) : NaN, b = endDate ? Date.parse(`${endDate}T${x.endTime}`) : NaN;
    return { open: !x.endTime && !x.legacyDone, endDate, mins: b >= a ? Math.round((b - a) / 60000) : null };
  }

  // "10:10~14:30 · 4시간 20분", "10:10~12/19(토) 09:00 · 22시간 50분", "10:10~ 진행 중"
  function issueRange(x, withDate) {
    const s = issueSpan(x);
    const from = (withDate ? short(x.date) + " " : "") + (x.time || "");
    if (s.open) return `${from}~ 진행 중`;
    if (!x.endTime) return `${from} · 끝 시각 미기록`;
    const to = (s.endDate !== x.date ? short(s.endDate) + " " : "") + x.endTime;
    return `${from}~${to}${s.mins != null ? " · " + hm(s.mins) : ""}`;
  }

  const issueLines = (x, withDate) => {
    const L = [`- ${x.star ? "★ " : ""}${issueRange(x, withDate)} [${x.kind}] ${x.text || "(사진)"}${x.fileId ? " [사진]" : ""}`];
    for (const u of x.updates || []) L.push(`  → ${u.date !== x.date ? short(u.date) + " " : ""}${u.time} ${u.text}`);
    for (const d of x.docs || []) L.push(`  · 관련 문서: ${d.title} ${d.url}`);
    return L;
  };
