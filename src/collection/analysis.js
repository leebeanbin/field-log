  // 분석 탭: one place for the numbers behind the work — 핵심 지표, 누적 추이 (with 수집 범위 변경 markers), 목표 전망,
  // 일자별 수집·수집률, 수집 범위, 이슈. Each section is numbered and opens with its one-line takeaway; definitions and
  // the time the numbers are as of close the page.
  // A section folds to its header (title + the one-line lead, which carries its key number). The open/closed state is
  // remembered per section on this device; the 목차 chips open a folded section before scrolling to it.
  // Leads never break inside a duration ("4시간 / 10분"): a no-break space between its parts.
  const nb = (t) => (typeof t === "string" ? t.replace(/(\d+시간) (\d+분)/g, "$1\u00a0$2") : t);
  const ASection = ({ id, title, lead, action, children, open = true, onToggle, full }) => html`
    <section aria-labelledby=${id} className=${cn("an-sec scroll-mt-14 rounded-2xl bg-card", full && "an-full")} data-sec=${id}>
      <header className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
        <div className="min-w-0 flex-1">
          <h2 id=${id} className="text-[1.375rem] font-semibold leading-7 tracking-tight">${onToggle
            ? html`<button type="button" className="hit flex w-full items-center justify-between gap-2 text-left" aria-expanded=${open} aria-controls=${id + "B"} onClick=${onToggle}>${title}<${Icon} n="chevron" size=${18} className=${cn("shrink-0 text-muted-foreground transition-transform", open ? "-rotate-90" : "rotate-90")} /></button>`
            : title}</h2>
          ${lead && html`<p className="mt-1 text-sm text-muted-foreground">${nb(lead)}</p>`}
        </div>${open && action}
      </header>
      ${open && html`<div id=${id + "B"} className="grid gap-4 border-t px-4 pb-4 pt-4">${children}</div>`}
    </section>`;


  // 목표 경로: from the first day to the deadline the same amount every working day — days off (설정의 쉬는 날, and
  // weekends when they are off) add nothing, so the path is flat across them. pathAt(d) = where it stands at d's end.
  const goalPathOf = (trip, start, prior, goal, deadline) => {
    if (!(goal > 0) || !deadline || !start) return null;
    const off = (d) => (trip.goalOff || []).includes(d) || (trip.goalWeekends === false && [0, 6].includes(new Date(d + "T12:00").getDay()));
    const work = (a, b) => { let n = 0; for (let d = a; d <= b && n < 400; d = addDays(d, 1)) if (!off(d)) n++; return n; };
    const all = Math.max(1, work(start, deadline));
    return (d) => (d < start ? prior : prior + (goal - prior) * Math.min(1, work(start, d) / all));
  };

  // Burn-up: 누적 수집 against the path to the goal, with each 수집 범위 변경 as a numbered line on its day.
  function CumChart({ series, start, prior, goal, deadline, changes, today, pathAt }) {
    if (!series.length) return html`<p className="text-sm text-muted-foreground">수집이 쌓이면 나옵니다</p>`;
    const end = [deadline, series[series.length - 1].d, today].filter(Boolean).sort().pop();
    const W = 340, H = 196, L = 34, R = 10, T = 22, B = 26;
    const span = Math.max(1, dayGap(start, end) + 1);
    const x = (d, f = 1) => L + ((dayGap(start, d) + f) / span) * (W - L - R);   // f: share of the day passed (1 = its end)
    const top = Math.max(goal || 0, series[series.length - 1].cum) * 1.08 || 60;
    const y = (m) => T + (1 - m / top) * (H - T - B);
    const step = top > 6000 ? 1200 : top > 2400 ? 600 : top > 1200 ? 300 : 120; // about 5–8 ticks, so 11px labels never touch
    const ticks = []; for (let m = 0; m <= top; m += step) ticks.push(m);
    const days = []; for (let i = 0; i < span; i++) { const d = new Date(Date.parse(start + "T12:00") + i * 864e5); days.push(todayStr(d)); }
    const every = span > 12 ? 3 : span > 7 ? 2 : 1;
    const pts = [[x(start, 0), y(prior)], ...series.map((p) => [x(p.d), y(p.cum)])];
    const list = changeOrder(changes);
    const last = series[series.length - 1];
    // Point at a day (mouse, finger, ← →) to read it: 누적, that day's 수집 and 수집률, the goal path, 범위 변경 that day.
    const dw = (W - L - R) / span, sc = useScrub(L, W - R, dw);
    const di = sc.at == null ? null : Math.min(span - 1, Math.max(0, Math.floor((sc.at - L) / dw)));
    const dd = di == null ? null : days[di];
    const tip = (() => {
      if (dd == null) return null;
      const p = series.find((q) => q.d === dd), before = [...series].reverse().find((q) => q.d <= dd);
      const path = pathAt ? pathAt(dd) : null;
      if (dd > today) return { head: dayLabel(dd), rows: ["아직 오지 않은 날", path != null && ["목표 경로", `${hm(Math.round(path))}까지`], ...list.filter((c) => c.date === dd).map((c) => ["범위", `${list.indexOf(c) + 1} ${changeTitle(c)} (${c.status})`])] };
      const rows = [
        ["누적", before ? hm(before.cum) : hm(prior)],
        p ? ["그날 수집", `${hm(p.add ?? 0)}`] : "수집 기록 없음",
        path != null && ["목표 경로", `${hm(Math.round(path))}${before ? ` · ${before.cum >= path ? `${hm(Math.round(before.cum - path))} 앞섬` : `${hm(Math.round(path - before.cum))} 뒤처짐`}` : ""}`],
        ...list.filter((c) => c.date === dd).map((c) => ["범위", `${list.indexOf(c) + 1} ${changeTitle(c)} (${c.status})`]),
      ];
      return { head: dayLabel(dd), rows };
    })();
    return html`<figure className="grid gap-2">
      <div ...${sc.props} className="no-swipe relative max-w-2xl cursor-crosshair touch-pan-y rounded" aria-label="누적 수집 그래프. 좌우 화살표로 날짜별 보기" aria-describedby=${tip ? "cumTip" : undefined}>
      <${ScrubTip} id="cumTip" pct=${di == null ? null : ((x(dd, 0.5) / W) * 100)} head=${tip?.head} rows=${tip?.rows || []} />
      <svg id="cumChart" viewBox=${`0 0 ${W} ${H}`} className="block w-full" role="img"
        aria-label=${`누적 수집 ${hm(last.cum)}${goal ? `, 목표 ${hm(goal)}의 ${Math.round((last.cum / goal) * 100)}%` : ""}. 수집 범위 변경 ${list.length}건 표시`}>
        ${ticks.map((m) => html`<g key=${"t" + m}><line x1=${L} x2=${W - R} y1=${y(m)} y2=${y(m)} className="stroke-border" strokeWidth="1" />
          <text x=${L - 6} y=${y(m) + 3.5} textAnchor="end" className="fill-muted-foreground text-[0.6875rem] tabular-nums">${Math.round(m / 60)}h</text></g>`)}
        ${days.map((d, i) => i % every === 0 && html`<text key=${"d" + d} x=${x(d, 0.5)} y=${H - 9} textAnchor="middle" className=${cn("text-[0.6875rem] tabular-nums", d === today ? "fill-foreground font-bold" : "fill-muted-foreground")}>${d === today ? "오늘" : `${+d.slice(5, 7)}/${+d.slice(8)}`}</text>`)}
        ${pathAt && html`<polyline points=${[`${x(start, 0)},${y(prior)}`, ...days.filter((d) => d <= deadline).map((d) => `${x(d)},${y(pathAt(d))}`)].join(" ")} fill="none" className="stroke-muted-foreground" strokeWidth="1.5" strokeDasharray="3 3" />
          <line x1=${L} x2=${W - R} y1=${y(goal)} y2=${y(goal)} className="stroke-muted-foreground" strokeWidth="1" strokeDasharray="1 3" />
          <text x=${W - R} y=${y(goal) - 4} textAnchor="end" className="fill-muted-foreground text-[0.6875rem] font-semibold">목표 ${Math.round(goal / 60)}h</text>`}
        ${list.map((c, i) => c.date >= start && c.date <= end && html`<g key=${c.id} className="cmark">
          <line x1=${x(c.date, 0.5)} x2=${x(c.date, 0.5)} y1=${T - 4} y2=${H - B} className="stroke-[hsl(var(--scope))]" strokeWidth="1.25" strokeDasharray="2 2" />
          <circle cx=${x(c.date, 0.5) + (i % 2 ? 0 : 0)} cy=${T - 10 + 0} r="7" className="fill-[hsl(var(--scope))]" transform=${`translate(${(list.filter((o, j) => j < i && o.date === c.date).length) * 15},0)`} />
          <text x=${x(c.date, 0.5)} y=${T - 7} textAnchor="middle" className="fill-white text-[0.6875rem] font-bold" transform=${`translate(${(list.filter((o, j) => j < i && o.date === c.date).length) * 15},0)`}>${i + 1}</text></g>`)}
        <polyline points=${pts.map(([a, b]) => `${a},${b}`).join(" ")} fill="none" className="stroke-foreground" strokeWidth="2.25" strokeLinejoin="round" />
        ${pts.slice(1).map(([a, b], i) => html`<circle key=${"p" + i} cx=${a} cy=${b} r="3" className="fill-foreground stroke-card" strokeWidth="1.5" />`)}
        <text x=${pts[pts.length - 1][0]} y=${pts[pts.length - 1][1] - 8} textAnchor="end" className="fill-foreground text-[0.6875rem] font-bold tabular-nums">${hmShort(last.cum)}</text>
        ${dd != null && html`<line x1=${x(dd, 0.5)} x2=${x(dd, 0.5)} y1=${T - 4} y2=${H - B} className="stroke-foreground" strokeWidth="1" pointerEvents="none" />`}
      </svg>
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2"><span className="h-0.5 w-4 rounded bg-foreground" />누적 수집</span>
        ${goal > 0 && html`<span className="inline-flex items-center gap-2"><span className="w-4 border-t-2 border-dashed border-muted-foreground" />목표 경로</span>`}
        ${list.length > 0 && html`<span className="inline-flex items-center gap-2"><span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-[hsl(var(--scope))] text-[0.6875rem] font-bold text-white">1</span>수집 범위 변경</span>`}
      </figcaption>
    </figure>`;
  }

  function AnalysisView({ g, trip, cRows, todaySt, daySt, tw, today, day, changes, issues, onDay, onCollect, onSettings, onChange, onAddChange, onIssues, onIssue }) {
    // Issues marked "작업이 멈추지 않음" that are still open or recent: what slowed the work without stopping it.
    const slow = issues.filter((x) => x.blocking === false && x.date <= today).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 6);
    const past = cRows.filter((r) => r.d <= today);
    const S = sumStats(past);
    const prior = g ? g.prior : trip.goalPrior || 0;
    const series = cumSeries(past, prior, today);
    const total = series.length ? series[series.length - 1].cum : prior;
    const goal = g ? g.goal : 0;
    const start = [series[0]?.d, ...changes.map((c) => c.date)].filter(Boolean).sort()[0] || today;
    // 최근 3일 against the whole trip, and the best 수집 확인 interval so far (30 min+ of 실제 일한 시간): the two numbers that
    // show whether a fix is working before the daily averages catch up.
    const recent = sumStats(past.filter((r) => r.collect != null && (r.rPure ?? r.pure) > 0).slice(-3));
    const recentDiff = recent.eff != null && S.eff != null ? Math.round((recent.eff - S.eff) * 100) : null;
    let bestIv = null; for (const r of past) { let prev = null; for (const cp of r.cps || []) { if (cp.ieff != null && cp.dp >= 30 && (!bestIv || cp.ieff > bestIv.ieff)) bestIv = { d: r.d, from: prev ? prev.t : "", t: cp.t, ieff: cp.ieff, irate: cp.irate }; prev = cp; } }
    const ivLabel = (b) => `${short(b.d)} ${b.from || "출근"}~${b.t}`;
    const pp = (v) => (v == null ? "" : `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(Math.round(v * 100))}%p`);
    const effTone = S.eff == null ? "text-muted-foreground" : "text-foreground"; // a metric, not a problem
    const kinds = [...issues.reduce((m, x) => m.set(x.kind, (m.get(x.kind) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
    const asOf = `${short(today)} ${nowHM()}`;
    const lead1 = goal ? `목표 ${hm(goal)} 중 ${Math.round(Math.min(1, total / goal) * 100)}% · 수집한 날 ${S.days}일` : `수집한 날 ${S.days}일`;
    const nowScope = scopeNow(changes).filter((s) => !s.out).map((s) => s.scenario);
    // Where the goal path says we should be by the end of today (the dashed line in 목표까지): ahead or behind it.
    const deadline = g?.deadline || trip.goalDate;
    // Ahead or behind: judged at the end of the last finished day (yesterday), since today's share is not due yet.
    const pathAt = goalPathOf(trip, start, prior, goal, deadline);
    const yday = addDays(today, -1);
    const expected = pathAt && yday >= start && deadline >= today ? pathAt(yday) : null;
    const doneTotal = total - (cRows.find((r) => r.d === today)?.collect || 0);
    const gap = expected != null ? Math.round(doneTotal - expected) : null;
    const best = past.filter((r) => r.eff != null).reduce((a, r) => (!a || r.eff > a.eff ? r : a), null);
    const verdict = !g ? null : g.remain === 0 ? [true, "목표를 채웠습니다"] : g.projected != null ? (g.onTrack ? [true, `지금 속도면 ${g.finish ? short(g.finish) + "에 " : "마감 전에 "}달성`] : [false, `지금 속도면 ${hm(g.goal - g.projected)} 부족`]) : null;
    const nOpen = issues.filter((x) => issueSpan(x).open).length;
    // 목차: the order is the reading order — are we on track, how is efficiency moving, why, then one day, then scope.
    const toc = [["anKpiT", "요약"], ["anCumT", "목표"], ["anDayT", "하루"], ["anDaysT", "일자별"], ["anIssueT", "이슈"], ["anScopeT", "범위"]];
    // Phone: 하루 흐름 and 수집 범위 start folded (오늘 tab already shows today's pace); wide screens show everything.
    const wide = typeof matchMedia === "function" && matchMedia("(min-width: 1024px)").matches;
    const [openMap, setOpenMap] = useState(() => { try { const v = JSON.parse(localStorage.getItem("anOpen") || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } });
    const DEF = { anCumT: true, anDaysT: true, anIssueT: true, anDayT: wide, anScopeT: wide };
    const isOpen = (id) => openMap[id] ?? DEF[id];
    const setOpen = (id, v) => setOpenMap((m) => { const n = { ...m, [id]: v }; try { localStorage.setItem("anOpen", JSON.stringify(n)); } catch {} return n; });
    const fold = (id) => ({ open: isOpen(id), onToggle: () => setOpen(id, !isOpen(id)) });
    const [cur, setCur] = useState("anKpiT");
    useEffect(() => {
      if (typeof IntersectionObserver !== "function") return;
      const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setCur(v.target.dataset.sec); }, { rootMargin: "-56px 0px -60% 0px" });
      document.querySelectorAll("#tab-analysis .an-sec").forEach((el) => io.observe(el));
      return () => io.disconnect();
    }, []);
    const jump = (id) => {
      if (id !== "anKpiT" && !isOpen(id)) setOpen(id, true);
      requestAnimationFrame(() => { const el = document.getElementById(id); if (!el) return; window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: "smooth" }); setCur(id); });
    };
    // One number per row on a phone (label left, value right), three across from 640px: the same tile vocabulary as 목표까지.
    const Stat = ({ id, k, term, v, sub, tone }) => html`<div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-3 sm:block sm:px-4 sm:py-1">
      <dt className="text-xs font-medium text-muted-foreground">${term ? html`<${Term} t=${term} label=${k} className="block" />` : k}</dt>
      <dd id=${id} className=${cn("col-start-2 row-span-2 row-start-1 whitespace-nowrap text-right text-[1.0625rem] font-bold tabular-nums sm:mt-1 sm:text-left sm:text-2xl", tone)}><span key=${String(v)} className="num-in">${v}</span></dd>
      ${sub && html`<dd className="mt-0.5 text-xs text-muted-foreground">${sub}</dd>`}</div>`;
    const day1 = past[0]?.d;
    return html`<div id="tab-analysis" className="grid grid-cols-1 gap-3">
      <nav id="anToc" aria-label="분석 목차" className="no-bar no-swipe fade-x sticky z-20 -mx-4 overflow-x-auto bg-background/95 px-4 pr-6 backdrop-blur" style=${{ top: "env(safe-area-inset-top, 0px)" }}>
        <ol className="flex w-max gap-2 py-2">${toc.map(([id, label]) => html`<li key=${id}><button type="button" onClick=${() => jump(id)} aria-current=${cur === id ? "location" : undefined}
          className=${cn("hit inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs", cur === id ? "bg-tonal font-bold text-tonal-foreground" : "bg-card font-medium hover:bg-accent")}>${label}</button></li>`)}</ol>
      </nav>

      ${/* 요약: the one answer first (how far, ahead or behind the path, will it make the deadline), then three numbers. */""}
      <section aria-labelledby="anKpiT" className="an-sec an-full scroll-mt-14 rounded-2xl bg-card px-4 pb-2 pt-4" data-sec="anKpiT">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="anKpiT" className="text-[1.375rem] font-semibold leading-7 tracking-tight">출장 요약</h2>
          <span className="text-xs text-muted-foreground tabular-nums">${day1 ? `${dayGap(day1, today) + 1}일차 · ` : ""}수집한 날 ${S.days}일</span>
        </div>
        <div id="anKpiTB" className="mt-3 grid gap-3">
          <p className="flex flex-wrap items-baseline gap-x-2"><span id="anTotal" className="text-[1.625rem] font-bold leading-8 tracking-tight tabular-nums">${hm(total)}</span>
            ${goal > 0 && html`<span className="text-base font-semibold text-muted-foreground tabular-nums">/ ${hm(goal)} · ${Math.round(Math.min(1, total / goal) * 100)}%</span>`}
            ${!goal && prior > 0 && html`<span className="text-sm text-muted-foreground">이전 ${hm(prior)} 포함</span>`}</p>
          ${goal > 0 && html`<div className="grid gap-1.5">
            <div className="relative h-2.5 rounded-full bg-secondary" role="img" aria-label=${`목표의 ${Math.round(Math.min(1, total / goal) * 100)}%${gap != null ? `, 목표 경로보다 ${hm(Math.abs(gap))} ${gap >= 0 ? "앞섬" : "뒤처짐"}` : ""}`}>
              <span className="absolute inset-y-0 left-0 rounded-full bg-brand" style=${{ width: Math.min(100, (total / goal) * 100) + "%" }} />
              ${expected != null && html`<span className="absolute -inset-y-1 w-0.5 rounded bg-foreground" style=${{ left: `calc(${Math.min(100, (expected / goal) * 100)}% - 1px)` }} />`}
            </div>
            ${gap != null && html`<p id="anPath" className="text-xs text-muted-foreground"><span className="inline-block h-2.5 w-0.5 rounded bg-foreground align-middle" /> 어제까지 목표 경로 ${hm(Math.round(expected))} · <b className=${cn("font-bold", gap >= 0 ? "text-success" : "text-warning")}>${gap >= 0 ? `${hm(gap)} 앞섬` : `${hm(-gap)} 뒤처짐`}</b></p>`}
          </div>`}
          ${verdict && html`<p id="anVerdict" className=${cn("flex items-center gap-2 text-base font-bold", verdict[0] ? "text-success" : "text-warning")}><${Icon} n=${verdict[0] ? "check" : "alert"} size=${18} sw=${2.4} />${verdict[1]}</p>`}
          ${!g && onSettings && html`<${Button} id="goalSetup2" variant="secondary" className="justify-self-start" onClick=${onSettings}>목표 정하기<//>`}
          <dl className="grid divide-y border-t sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-3 sm:[&>div:first-child]:pl-0">
            <${Stat} id="anEff" term="수집률" k="평균 수집률" v=${pctStr(S.eff)} tone=${effTone}
              sub=${html`<span id="anRecent">${recent.eff == null ? "수집 ÷ 실제 일한 시간" : html`최근 3일 ${pctStr(recent.eff)} · <span className=${recentDiff > 0 ? "text-success" : recentDiff < 0 ? "text-warning" : ""}>${recentDiff === 0 ? "평균과 같음" : `${Math.abs(recentDiff)}%p ${recentDiff > 0 ? "높음" : "낮음"}`}</span>`}</span>`} />
            <${Stat} id="anRate" term="시간당 수집" k="시간당 수집" v=${perHr(S.rate)} sub="근무 1시간에 모은 분" />
            <${Stat} id="anIssue" term="이슈로 멈춘 시간" k="이슈로 멈춘 시간" v=${hm(S.issue)} tone=${S.issue ? "" : "text-muted-foreground"} sub=${S.work ? `근무의 ${Math.round((S.issue / S.work) * 100)}%` : "근무 기록 없음"} />
          </dl>
        </div>
      </section>

      <div className="an-col">
      <${ASection} id="anCumT" ...${fold("anCumT")} title="목표까지" lead=${g ? `목표 ${hm(g.goal)} · ${short(g.deadline)}${g.endTime ? ` ${g.endTime}` : ""}까지${g.offDays.length ? ` · ${g.offDays.map(short).join(", ")} 제외` : ""}` : changes.length ? `범위 변경 ${changes.length}건` : "누적 수집"}
        action=${g && onSettings && html`<${Button} id="anGoalSet" variant="ghost" size="sm" className="-mr-2 shrink-0" onClick=${onSettings}><${Icon} n="settings" size=${16} />목표<//>`}>
        <${CumChart} series=${series} start=${start} prior=${prior} goal=${goal} deadline=${deadline} changes=${changes} today=${today} pathAt=${pathAt} />
        ${g && html`<${GoalDeadline} g=${g} today=${today} verdict=${false} />`}
      <//>

      <${ASection} id="anDayT" ...${fold("anDayT")} title="하루 흐름" lead=${`${day === today ? "오늘" : short(day)} · ${daySt.eff != null ? `수집률 ${pctStr(daySt.eff)}` : "수집 입력 전"}${daySt.asOf ? ` · ${daySt.asOf} 기준` : ""}`}
        action=${html`<div className="-mr-2 flex shrink-0 items-center" role="group" aria-label="하루 흐름 날짜">
          <${Button} id="anFlowPrev" variant="ghost" size="icon" className="h-10 w-10 rounded-full" aria-label="전날" disabled=${!past.length || day <= past[0].d} onClick=${() => onDay(addDays(day, -1))}><${Icon} n="chevron" size=${16} className="rotate-180" /><//>
          ${day !== today && html`<${Button} id="anFlowToday" variant="secondary" size="sm" className="h-9 rounded-full" onClick=${() => onDay(today)}>오늘<//>`}
          <${Button} id="anFlowNext" variant="ghost" size="icon" className="h-10 w-10 rounded-full" aria-label="다음날" disabled=${day >= today} onClick=${() => onDay(addDays(day, 1))}><${Icon} n="chevron" size=${16} /><//>
        </div>`}>
        ${day === today && g && html`<${GoalToday} g=${g} todaySt=${todaySt} tw=${tw} onCollect=${onCollect} />`}
        <div className="grid gap-2">
          <h3 id="anFlowT" className="text-base font-semibold">${day === today ? "오늘" : short(day)} 수집률 흐름</h3>
          <${Formula} s=${daySt} />
          <${CheckpointPanel} cps=${daySt.cps} onAdd=${onCollect} />
        </div>
      <//>

      </div>
      <div className="an-col">
      <${ASection} id="anDaysT" ...${fold("anDaysT")} title="일자별 수집률" lead=${past.length ? `${S.days}일 · 평균 ${pctStr(S.eff)}${best ? ` · 가장 높은 날 ${short(best.d)} ${pctStr(best.eff)}` : ""}` : "기록이 쌓이면 나옵니다"}>
        <${CollectChart} id="collectChart" rows=${cRows} sel=${day} onDay=${(d) => { onDay(d); jump("anDayT"); }} />
        ${bestIv && html`<div id="anBest" className="grid gap-0.5 rounded-xl bg-background px-3 py-2 text-sm">
          <p className="flex items-center justify-between gap-2"><${Term} t="가장 좋았던 구간" label="가장 좋았던 구간" /><b className="text-base tabular-nums">${pctStr(bestIv.ieff)}</b></p>
          <p className="text-xs text-muted-foreground tabular-nums">${ivLabel(bestIv)} · 시간당 ${perHr(bestIv.irate)}</p></div>`}
        ${g && html`<${PastTable} g=${g} cRows=${cRows} today=${today} onDay=${onDay} />`}
      <//>

      <${ASection} id="anIssueT" ...${fold("anIssueT")} title="이슈와 이슈 전후 수집률" lead=${issues.length ? `${issues.length}건${nOpen ? ` · 진행 중 ${nOpen}` : ""} · 멈춘 시간 ${hm(S.issue)}` : "없음"}
        action=${issues.length > 0 && html`<${Button} variant="ghost" size="sm" className="-mr-2 shrink-0" onClick=${onIssues}>이슈 보기<//>`}>
        ${kinds.length > 0 && html`<ul id="anKinds" className="grid gap-2">${kinds.map(([k, n]) => html`<li key=${k} className="flex items-center gap-3 text-sm">
          <span className="w-20 shrink-0 truncate font-medium">${k}</span>
          <span aria-hidden="true" className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full" style=${{ width: (n / kinds[0][1]) * 100 + "%", background: kindColor(k) }} /></span>
          <span className="w-8 shrink-0 text-right tabular-nums">${n}건</span></li>`)}</ul>`}
        ${slow.length > 0 && html`<div id="anSlow" className="grid gap-1">
          <h3 className="flex items-center text-base font-semibold">이슈 전후 수집률<${Term} t="이슈 전후 수집률" /></h3>
          <p className="text-xs text-muted-foreground">작업 느려짐 이슈(작업은 계속)마다 이슈 전 3일과 이슈 동안의 수집률</p>
          <ul className="mt-1 divide-y">${slow.map((x) => { const m = slowImpact(cRows, x, today), open = issueSpan(x).open; return html`<li key=${x.id} className="anSlowItem grid gap-2 py-3">
            <button type="button" onClick=${() => onIssue(x)} className="hit -mx-1 flex items-start gap-2 rounded px-1 text-left text-sm">
              <span className="min-w-0 flex-1"><span className="font-semibold tabular-nums">${short(x.date)}${!open && m.end !== x.date ? "~" + short(m.end) : ""}</span> · ${x.text}</span>
              ${open && html`<span className="shrink-0 rounded-full bg-warning-container px-2 py-0.5 text-xs font-bold text-warning-on">진행 중</span>`}</button>
            ${m.during ? html`<div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
              <${SlowBars} m=${m} open=${open} />
              <span className=${cn("text-right text-base font-bold tabular-nums", m.drop == null ? "text-muted-foreground" : m.drop < 0 ? "text-destructive" : "text-success")}>${m.drop != null ? pp(m.drop) : "—"}</span>
            </div>
            ${(m.lost || m.best) && html`<p className="text-xs text-muted-foreground">${[m.lost ? `이슈 전 수집률이었다면 약 ${hm(m.lost)} 더 수집` : "", m.best ? `이슈 동안 가장 좋았던 구간 ${ivLabel(m.best)} ${pctStr(m.best.ieff)}` : ""].filter(Boolean).join(" · ")}</p>`}`
              : html`<p className="text-xs text-muted-foreground">이 이슈 기간에 수집한 날이 아직 없습니다</p>`}
            ${x.updates.length > 0 && html`<p className="text-xs"><span className="font-bold">최근 조치</span> ${x.updates[x.updates.length - 1].date !== x.date ? short(x.updates[x.updates.length - 1].date) + " " : ""}${x.updates[x.updates.length - 1].time} · ${x.updates[x.updates.length - 1].text}</p>`}
          </li>`; })}</ul>
        </div>`}
        ${!issues.length && html`<p className="text-sm text-muted-foreground">이슈가 없습니다.</p>`}
      <//>

      <${ASection} id="anScopeT" ...${fold("anScopeT")} title="수집 범위" lead=${changes.length ? `변경 ${changes.length}건 · 지금 수집: ${nowScope.join(", ") || "—"}` : "변경 없음"}>
        <${ScopePanel} changes=${changes} onOpen=${onChange} onAdd=${onAddChange} />
      <//>
      </div>
      <footer className="grid gap-1 px-1 pb-2 text-xs text-muted-foreground">
        <details className="group"><summary className="flex cursor-pointer list-none items-center gap-1">계산 방식 · <span className="tabular-nums">${asOf}</span> 기준<${Icon} n="chevron" size=${16} className="shrink-0 transition-transform group-open:rotate-90" /></summary><p className="mt-1">수집률 = 수집 ÷ 실제 일한 시간(근무 − 이슈로 멈춘 시간, 근무는 휴게를 뺀 시간) · 시간당 = 수집 ÷ 근무 · 범위 변경은 이슈 시간에 넣지 않음 · 목표 경로 = 첫날부터 마감까지 일하는 날마다 같은 양씩(쉬는 날은 평평), 앞섬·뒤처짐은 어제까지 기준</p></details>
      </footer>
    </div>`;
  }

  // 이슈 전후 수집률 at a glance: 이슈 전 / 동안 / 뒤 as three thin bars on one scale, the number at each bar's end.
  function SlowBars({ m, open }) {
    const rows = [["이슈 전" + (m.nB ? ` ${m.nB}일` : ""), m.before?.eff, "bg-muted-foreground/50"], [(open ? "지금까지" : "이슈 동안") + ` ${m.nD}일`, m.during?.eff, "bg-warning"], ...(open ? [] : [[`끝난 뒤${m.after ? ` ${m.after.days}일` : ""}`, m.after?.eff, "bg-brand"]])];
    const top = Math.max(1, ...rows.map((r) => r[1] || 0));
    return html`<dl className="grid gap-1">${rows.map(([k, v, tone]) => html`<div key=${k} className="grid grid-cols-[4.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 text-xs">
      <dt className="truncate text-muted-foreground">${k}</dt>
      <span aria-hidden="true" className="h-2 rounded-full bg-secondary"><span className=${cn("block h-full rounded-full", tone)} style=${{ width: v != null ? (v / top) * 100 + "%" : 0 }} /></span>
      <dd className="text-right font-semibold tabular-nums">${v != null ? pctStr(v) : "—"}</dd></div>`)}</dl>`;
  }
