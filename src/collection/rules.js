  // Work, issue time and pure work from 출근 up to clock time t (capped at 퇴근). Recorded breaks inside the window are
  // subtracted. With none recorded, the default break comes off: on a finished day only once the whole day is inside
  // the window; on a day still running (and no 휴게 예약) as the law makes it due, as on the bottom bar (liveDefault),
  // so 오늘's 수집률 and the bar's hours use the same 근무.
  function pureAt(d, w, issues, t) {
    if (!w.start || !t) return null;
    const S = at(d, w.start), fix = (x) => { const v = at(d, x); return v < S ? v + 864e5 : v; };
    const endAbs = w.end ? at(d, w.end) + (w.overnight ? 864e5 : 0) : null;
    const E = endAbs != null ? Math.min(fix(t), endAbs) : fix(t);
    if (!(E > S)) return { work: 0, issue: 0, pure: 0 };
    let brk = 0;
    for (const b of w.breaks) { const p = fix(b.s), q = b.e ? fix(b.e) : E; brk += Math.max(0, Math.min(q, E) - Math.max(p, S)); }
    brk /= 60000;
    if (!w.breaks.length && endAbs != null && E >= endAbs) brk = w.breakUsed || 0;
    // A closed day measured at a 수집 확인 before 퇴근: the default break as it was due at that time, the same figure
    // the screen showed while the day ran (so the 수집률 at a check does not change when the day is closed).
    else if (!w.breaks.length && endAbs != null && w.breakDefault) brk = Math.min(w.breakUsed || 0, breakDue((E - S) / 60000));
    else if (!w.breaks.length && endAbs == null && !(w.breakPlan || []).length) brk = Math.min(Number(w.breakMin) || 0, breakDue((E - S) / 60000));
    const work = Math.max(0, Math.round((E - S) / 60000 - brk));
    const issue = Math.min(work, issueMinutesIn(S, E, issues, d, breakIv(d, w, E)));
    return { work, issue, pure: Math.max(0, work - issue) };
  }

  // 수집 확인 기록 (t = clock time, m = minutes collected so far): cumulative efficiency at each check, and the
  // efficiency of each interval since the previous check (new collection ÷ new pure work).
  function checkpoints(d, w, issues, log) {
    const S = toMin(w.start), key = (t) => { const m = toMin(t); return S != null && m < S ? m + 1440 : m; };
    let prev = { m: 0, pure: 0, work: 0 };
    return (log || []).slice().sort((p, q) => key(p.t) - key(q.t)).map((c) => {
      const p = pureAt(d, w, issues, c.t);
      const dm = c.m - prev.m, dp = p ? p.pure - prev.pure : null, dw = p ? p.work - prev.work : null;
      // rate / irate: minutes collected per minute of 근무 (issues included) — ×60 reads as "시간당 N분".
      const row = { t: c.t, m: c.m, work: p?.work ?? null, issue: p?.issue ?? null, pure: p?.pure ?? null,
        eff: p && p.pure ? c.m / p.pure : null, dm, dp, ieff: dp > 0 ? dm / dp : null,
        rate: p && p.work ? c.m / p.work : null, dw, irate: dw > 0 ? dm / dw : null };
      prev = { m: c.m, pure: p ? p.pure : prev.pure, work: p ? p.work : prev.work };
      return row;
    });
  }

  // One day's numbers: 근무 (after breaks; live today), 이슈, 실제 일한 시간 = 근무 − 이슈, 수집, 수집률 = 수집 ÷ 실제 일한 시간.
  // With 수집 확인 records, 수집 is the latest check; until the day is closed, 수집률 is measured at that check's time.
  // A past day left without 퇴근 (noEnd) stops at its last 수집 확인, the last time it was known to be running, so it
  // still counts in the averages and the goal plan. tiny: work-stopping issues recorded as 0–1 min (start = end),
  // which barely move the numbers and usually mean the start time was not filled in.
  function dayStats(d, w, issues, collect, log) {
    const live = openShift(d, w);
    const cps = log && log.length ? checkpoints(d, w, issues, log) : [];
    const last = cps[cps.length - 1];
    const closed = !!w.end && w.worked != null;
    const noEnd = !!w.start && !w.end && !live && w.type !== "휴무";
    const fromLast = noEnd && last && last.work != null;
    const work = fromLast ? last.work : w.worked ?? (live ? liveNet(w) : null);
    const issue = fromLast ? last.issue : work != null ? Math.min(work, issueMinutes(d, w, issues)) : 0;
    const pure = work != null ? Math.max(0, work - issue) : null;
    const c = last ? last.m : Number.isFinite(collect) ? collect : null;
    // 수집률 is always measured at the last 수집 확인, closed day or not (data review: it used to switch to the whole day
    // at 퇴근, so 100% at the last check read 42% after 퇴근 with nothing new entered). The 실제 일한 시간 after the last
    // check is not left out silently: unrec says how much of the closed day has no 수집 recorded.
    const at_ = last && last.pure != null;
    const eff = at_ ? last.eff : c != null && pure ? c / pure : null;
    // 시간당 수집 = 수집 ÷ 근무, measured at the same moment as 수집률.
    const rWork = at_ ? last.work : work, rPure = at_ ? last.pure : pure;
    const unrec = closed && at_ && pure != null ? Math.max(0, pure - last.pure) : 0;
    const rate = c != null && rWork ? c / rWork : null;
    const tiny = issues.filter((x) => x.date === d && x.blocking !== false && x.time && x.endTime && (issueSpan(x).mins ?? 9) <= 1).length;
    // Numbers that may be off, so the screen can say so. untimed: work-stopping issues left out for lack of a start or
    // end time. carried: issues open since an earlier day, which count today only once they are closed (D11).
    // breakGuess: a closed day with only the default break and some issue time — where the break fell is unknown, so
    // an issue over lunch may be taken out twice. breakLive: 4 h+ worked today with no break recorded yet (the default
    // break is already taken off, so the screen says so and offers to record the real one).
    const blk = issues.filter((x) => x.blocking !== false);
    // An old record without an end time that falls inside another issue's span adds nothing, so it is not flagged.
    const spans = blk.filter((x) => x.time && x.endTime).map((x) => [at(x.date, x.time), at(x.endDate || x.date, x.endTime)]);
    const covered = (x) => spans.some(([a, b]) => at(x.date, x.time) >= a && at(x.date, x.time) <= b);
    const untimed = blk.filter((x) => x.date === d && (!x.time || (!x.endTime && x.legacyDone && !covered(x)))).length;
    const carried = d === todayStr() ? blk.filter((x) => x.date < d && x.time && issueSpan(x).open).length : 0;
    const breakGuess = closed && w.breakDefault && w.breakUsed > 0 && issue > 0;
    const breakLive = live && !w.breaks.length && (work || 0) >= 240;
    return { d, work, issue, pure, collect: c, eff, rate, rWork, rPure, live, cps, asOf: at_ ? last.t : null, unrec, noEnd, tiny, untimed, carried, breakGuess, breakLive };
  }

  const sumStats = (rows) => {
    const t = rows.reduce((a, r) => ({ work: a.work + (r.work || 0), issue: a.issue + (r.issue || 0), pure: a.pure + (r.pure || 0),
      collect: a.collect + (r.collect || 0), cPure: a.cPure + (r.collect != null ? r.rPure ?? r.pure ?? 0 : 0), cWork: a.cWork + (r.collect != null ? r.rWork ?? r.work ?? 0 : 0), days: a.days + (r.collect != null ? 1 : 0) }),
      { work: 0, issue: 0, pure: 0, collect: 0, cPure: 0, cWork: 0, days: 0 });
    return { ...t, eff: t.cPure ? t.collect / t.cPure : null, rate: t.cWork ? t.collect / t.cWork : null };
  };

  // 이슈 전후 수집률 (an issue that slowed the work without stopping it): how far it pulled 수집률 down, in numbers.
  // before = the last 3 collecting days before it began, during = its days (to its end, or today while open), after = the
  // days since it ended. lost = what 'during' would have collected at the 'before' 수집률 (minutes), never below 0.
  // best = the strongest 수집 확인 interval inside it (30 min or more of 실제 일한 시간, so a short burst does not read as a trend).
  function slowImpact(rows, x, today) {
    const end = issueSpan(x).endDate || today;
    const ok = rows.filter((r) => r.d <= today && r.collect != null && (r.rPure ?? r.pure) > 0);
    const pick = (f) => ok.filter(f);
    const bRows = pick((r) => r.d < x.date).slice(-3), dRows = pick((r) => r.d >= x.date && r.d <= end), aRows = pick((r) => r.d > end);
    const B = sumStats(bRows), D = sumStats(dRows), A = aRows.length ? sumStats(aRows) : null;
    const lost = B.eff != null && D.eff != null && D.cPure ? Math.max(0, Math.round((B.eff - D.eff) * D.cPure)) : null;
    let best = null;
    for (const r of dRows) { let prev = null;
      for (const c of r.cps || []) { if (c.ieff != null && c.dp >= 30 && (!best || c.ieff > best.ieff)) best = { d: r.d, from: prev ? prev.t : "", t: c.t, ieff: c.ieff, irate: c.irate }; prev = c; } }
    return { end, before: bRows.length ? B : null, during: dRows.length ? D : null, after: A, nB: bRows.length, nD: dRows.length, lost, best,
      drop: B.eff != null && D.eff != null ? D.eff - B.eff : null };
  }

  function goalPlan({ trip, cRows, todaySt, w, days, today, nowM }) {
    const goal = Math.round((trip.goalHours || 0) * 60);
    if (!goal || !trip.goalDate) return null;
    const prior = trip.goalPrior || 0;
    const before = prior + cRows.filter((r) => r.d < today).reduce((a, r) => a + (r.collect || 0), 0);
    const soFar = todaySt.collect || 0, total = before + soFar, remain = Math.max(0, goal - total);
    const brk = Number(trip.breakMin) || 0, std = w.std;
    // A day can't be used when it is marked 휴무, listed as a no-collection day, or a weekend with weekends off.
    const offWhy = (d) => {
      if ((trip.goalOff || []).includes(d)) return "수집 못 하는 날";
      if (days.get(d)?.type === "휴무") return "휴무";
      const wd = new Date(d + "T12:00").getDay();
      if (!trip.goalWeekends && (wd === 0 || wd === 6)) return "주말";
      return "";
    };
    // Each day's share follows the hours it can collect: a normal day is the standard day; the last day ends at the
    // deadline time (from the usual start, minus the break when the day is long enough for one).
    const starts = cRows.map((r) => toMin(workOf([], days.get(r.d), trip, r.d).start)).filter((x) => x != null).sort((a, b) => a - b);
    const usualStart = starts.length ? starts[Math.floor(starts.length / 2)] : 9 * 60;
    const endT = toMin(trip.goalEndTime) ?? null;
    const capOf = (d) => {
      if (d !== trip.goalDate || endT == null) return std;
      const st = d === today && toMin(w.start) != null ? toMin(w.start) : usualStart;
      const span = Math.max(0, endT - st);
      return Math.max(0, Math.min(std, span - (span > 5 * 60 ? brk : 0)));
    };
    const cal = [];
    for (let d = today; d <= trip.goalDate && cal.length < 400; d = addDays(d, 1)) { const why = offWhy(d); cal.push({ d, off: why, cap: why ? 0 : capOf(d) }); }
    const usable = cal.filter((c) => !c.off && c.cap > 0);
    const n = usable.length, todayCounts = usable[0]?.d === today, capSum = usable.reduce((a, c) => a + c.cap, 0);
    const needAll = Math.max(0, goal - before);
    // Rounded shares; the last usable day takes the remainder so the plan lands exactly on the goal.
    let acc = before, given = 0;
    const lastUsable = usable[usable.length - 1]?.d;
    const plan = cal.map((c) => {
      const need = c.off || !capSum ? 0 : c.d === lastUsable ? needAll - given : Math.round((needAll * c.cap) / capSum);
      given += need; acc += need;
      return { ...c, need, by: acc, last: c.d === trip.goalDate };
    });
    const hist = cRows.filter((r) => r.d < today && r.collect != null && r.pure).slice(-5);
    // Efficiency and issue share also take today up to its last 수집 확인 (collection and pure work measured at the
    // same moment), so one bad early day does not decide "usual" on its own. Pace (per full day) stays past days only.
    const lastCp = (todaySt.cps || [])[(todaySt.cps || []).length - 1];
    const todayRow = lastCp && lastCp.pure ? [{ collect: lastCp.m, pure: lastCp.pure, work: lastCp.work, rWork: lastCp.work, issue: lastCp.issue }] : [];
    const hs = sumStats([...hist, ...todayRow]);
    const eff = hs.eff ?? todaySt.eff ?? null;
    const rate = hs.rate ?? todaySt.rate ?? null, todayRate = todaySt.rate ?? null; // 수집 ÷ 근무 (×60 = 시간당 분)
    const issueShare = hs.work ? hs.issue / hs.work : todaySt.work ? todaySt.issue / todaySt.work : 0;
    const pace = hist.length ? sumStats(hist).collect / hist.length : null; // per standard day
    const perDay = n ? needAll / n : null;
    const todayTarget = todayCounts ? plan[0].need : 0;
    const todayLeft = Math.max(0, todayTarget - soFar);
    const needPure = perDay != null && eff ? perDay / eff : null;
    const needWork = needPure != null ? needPure / Math.max(0.05, 1 - issueShare) : null;
    // Rest of today: from now (or 출근) to the planned end (출근 + 기준 근무 + 휴게, the recorded 퇴근, or the deadline time).
    const s = toMin(w.start);
    const from = s != null ? Math.max(nowM, s) : nowM;
    let end = w.end ? toMin(w.end) + (w.overnight ? 1440 : 0) : (s != null ? s : from) + std + brk;
    if (today === trip.goalDate && endT != null) end = Math.min(end, endT);
    const span = Math.max(0, end - from);
    // The default break not yet taken off: what the bottom bar has already taken (liveDefault) is not counted again.
    const breakLeft = !w.breaks.length && !w.end ? Math.min(Math.max(0, brk - (s != null ? liveDefault(w, nowM) : 0)), span) : 0;
    const pureLeft = Math.max(0, (span - breakLeft) * (1 - issueShare));
    const needEff = pureLeft > 0 && todayLeft > 0 ? todayLeft / pureLeft : null;
    const workLeft = Math.max(0, span - breakLeft), needRate = workLeft > 0 && todayLeft > 0 ? todayLeft / workLeft : null;
    // At the current pace (today's 시간당 수집, else the usual one): when today's target is reached, or how much is short.
    const cur = todayRate ?? rate;
    const paceShort = todayLeft > 0 && cur != null ? Math.max(0, Math.round(todayLeft - cur * workLeft)) : null;
    const paceEta = todayLeft > 0 && cur && paceShort === 0 ? from + todayLeft / cur + breakLeft : null;
    const eta = todayLeft > 0 && eff ? from + todayLeft / eff / Math.max(0.05, 1 - issueShare) + breakLeft : null;
    const slots = [];
    if (todayLeft > 0 && span > 0 && todayCounts) {
      let a = from, sum = soFar;
      while (a < end && slots.length < 12) {
        const b = Math.min(end, (Math.floor(a / 120) + 1) * 120);
        const need = (todayLeft * (b - a)) / span;
        sum += need;
        slots.push({ from: hhmmOf(a), to: hhmmOf(b), need: Math.round(need), by: Math.round(sum) });
        a = b;
      }
    }
    // At the recent pace (scaled by each day's hours), where the deadline lands and when the goal would be reached.
    let projected = null, finish = null;
    if (pace != null) {
      let p = before, d = today;
      for (const c of usable) { p += c.d === today ? Math.max(soFar, (pace * c.cap) / std) : (pace * c.cap) / std; if (finish == null && p >= goal) finish = c.d; }
      projected = Math.round(p);
      if (finish == null && pace > 0) { let q = p; d = addDays(trip.goalDate, 1); for (let i = 0; i < 400 && q < goal; i++, d = addDays(d, 1)) { if (!offWhy(d)) { q += pace; if (q >= goal) { finish = d; break; } } } }
    }
    return { goal, before, soFar, total, remain, n, plan, todayCounts, perDay, todayTarget, todayLeft, eff, rate, todayRate, cur, workLeft, needRate, paceShort, paceEta, issueShare, pace, paceDays: hist.length, needPure, needWork,
      dayDone: !!w.end, from, end, needEff, eta: eta != null && eta < 24 * 60 ? eta : null, etaLate: eta != null && eta >= 24 * 60, slots, projected, finish,
      deadline: trip.goalDate, endTime: trip.goalEndTime || "", offDays: trip.goalOff || [], prior, priorNote: trip.goalPriorNote, histDays: hist.length, withToday: todayRow.length > 0,
      onTrack: projected != null ? projected >= goal : null };
  }

  // 누적 수집 by day, for 분석: [{ d, add, cum }] starting from the hours collected before the app (prior), days with a
  // 수집 value up to today.
  function cumSeries(cRows, prior = 0, today = todayStr()) {
    let cum = prior;
    return cRows.filter((r) => r.d <= today && r.collect != null).map((r) => ({ d: r.d, add: r.collect, cum: (cum += r.collect) }));
  }
  const dayGap = (a, b) => Math.round((Date.parse(b + "T12:00") - Date.parse(a + "T12:00")) / 864e5);
