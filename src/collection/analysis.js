  // 분석 탭: one place for the numbers behind the work — 핵심 지표, 누적 추이 (with 수집 범위 변경 markers), 목표 전망,
  // 일자별 수집·효율, 수집 범위, 이슈. Each section is numbered and opens with its one-line takeaway; definitions and
  // the time the numbers are as of close the page.
  // A section folds to its header (title + the one-line lead, which carries its key number). The open/closed state is
  // remembered per section on this device; the 목차 chips open a folded section before scrolling to it.
  const ASection = ({ id, title, lead, action, children, open = true, onToggle }) => html`
    <section aria-labelledby=${id} className="an-sec scroll-mt-14 rounded-2xl bg-card" data-sec=${id}>
      <header className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
        <div className="min-w-0 flex-1">
          <h2 id=${id} className="text-[1.375rem] font-semibold leading-7 tracking-tight">${onToggle
            ? html`<button type="button" className="hit flex w-full items-center justify-between gap-2 text-left" aria-expanded=${open} aria-controls=${id + "B"} onClick=${onToggle}>${title}<${Icon} n="chevron" size=${18} className=${cn("shrink-0 text-muted-foreground transition-transform", open ? "-rotate-90" : "rotate-90")} /></button>`
            : title}</h2>
          ${lead && html`<p className="mt-1 text-sm text-muted-foreground">${lead}</p>`}
        </div>${open && action}
      </header>
      ${open && html`<div id=${id + "B"} className="grid gap-4 border-t px-4 pb-4 pt-4">${children}</div>`}
    </section>`;

  const Kpi = ({ id, k, v, sub, tone, term }) => html`<div className="lift min-w-0 rounded-2xl bg-background px-4 py-3">
    <dt className="text-xs font-medium text-muted-foreground">${term ? html`<${Term} t=${term} label=${k} className="block" />` : k}</dt>
    <dd id=${id} className=${cn("mt-1 text-2xl font-bold leading-none tabular-nums tracking-tight", tone)}><span key=${String(v)} className="num-in">${v}</span></dd>
    ${sub && html`<dd className="mt-2 text-xs text-muted-foreground">${sub}</dd>`}</div>`;

  // Burn-up: 누적 수집 against the straight path to the goal, with each 수집 범위 변경 as a numbered line on its day.
  function CumChart({ series, start, prior, goal, deadline, changes, today }) {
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
    return html`<figure className="grid gap-2">
      <svg id="cumChart" viewBox=${`0 0 ${W} ${H}`} className="w-full max-w-2xl" role="img"
        aria-label=${`누적 수집 ${hm(last.cum)}${goal ? `, 목표 ${hm(goal)}의 ${Math.round((last.cum / goal) * 100)}%` : ""}. 수집 범위 변경 ${list.length}건 표시`}>
        ${ticks.map((m) => html`<g key=${"t" + m}><line x1=${L} x2=${W - R} y1=${y(m)} y2=${y(m)} className="stroke-border" strokeWidth="1" />
          <text x=${L - 6} y=${y(m) + 3.5} textAnchor="end" className="fill-muted-foreground text-[0.6875rem] tabular-nums">${Math.round(m / 60)}h</text></g>`)}
        ${days.map((d, i) => i % every === 0 && html`<text key=${"d" + d} x=${x(d, 0.5)} y=${H - 9} textAnchor="middle" className=${cn("text-[0.6875rem] tabular-nums", d === today ? "fill-foreground font-bold" : "fill-muted-foreground")}>${d === today ? "오늘" : `${+d.slice(5, 7)}/${+d.slice(8)}`}</text>`)}
        ${goal > 0 && deadline && html`<line x1=${x(start, 0)} y1=${y(prior)} x2=${x(deadline)} y2=${y(goal)} className="stroke-muted-foreground" strokeWidth="1.5" strokeDasharray="3 3" />
          <line x1=${L} x2=${W - R} y1=${y(goal)} y2=${y(goal)} className="stroke-muted-foreground" strokeWidth="1" strokeDasharray="1 3" />
          <text x=${W - R} y=${y(goal) - 4} textAnchor="end" className="fill-muted-foreground text-[0.6875rem] font-semibold">목표 ${Math.round(goal / 60)}h</text>`}
        ${list.map((c, i) => c.date >= start && c.date <= end && html`<g key=${c.id} className="cmark">
          <line x1=${x(c.date, 0.5)} x2=${x(c.date, 0.5)} y1=${T - 4} y2=${H - B} className="stroke-[hsl(var(--scope))]" strokeWidth="1.25" strokeDasharray="2 2" />
          <circle cx=${x(c.date, 0.5) + (i % 2 ? 0 : 0)} cy=${T - 10 + 0} r="7" className="fill-[hsl(var(--scope))]" transform=${`translate(${(list.filter((o, j) => j < i && o.date === c.date).length) * 15},0)`} />
          <text x=${x(c.date, 0.5)} y=${T - 7} textAnchor="middle" className="fill-white text-[0.6875rem] font-bold" transform=${`translate(${(list.filter((o, j) => j < i && o.date === c.date).length) * 15},0)`}>${i + 1}</text></g>`)}
        <polyline points=${pts.map(([a, b]) => `${a},${b}`).join(" ")} fill="none" className="stroke-foreground" strokeWidth="2.25" strokeLinejoin="round" />
        ${pts.slice(1).map(([a, b], i) => html`<circle key=${"p" + i} cx=${a} cy=${b} r="3" className="fill-foreground stroke-card" strokeWidth="1.5" />`)}
        <text x=${pts[pts.length - 1][0]} y=${pts[pts.length - 1][1] - 8} textAnchor="end" className="fill-foreground text-[0.6875rem] font-bold tabular-nums">${hmShort(last.cum)}</text>
      </svg>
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
    // 최근 3일 against the whole trip, and the best 수집 확인 interval so far (30 min+ of 순수 업무): the two numbers that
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
    // 목차 (no 01–06 numbers: the order carries nothing): the six sections as chips that scroll to each one (the page is long on a phone).
    const toc = [["anKpiT", "지표"], ["anCumT", "추이"], ["anGoalT", "전망"], ["anDaysT", "일자별"], ["anScopeT", "범위"], ["anIssueT", "이슈"]];
    // Phone: the long sections (전망 · 일자별 · 범위 · 이슈) start folded; wide screens show everything. Remembered per device.
    const wide = typeof matchMedia === "function" && matchMedia("(min-width: 1024px)").matches;
    const [openMap, setOpenMap] = useState(() => { try { const v = JSON.parse(localStorage.getItem("anOpen") || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } });
    const DEF = { anKpiT: true, anCumT: true, anGoalT: wide, anDaysT: wide, anScopeT: wide, anIssueT: wide };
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
      if (!isOpen(id)) setOpen(id, true);
      requestAnimationFrame(() => { const el = document.getElementById(id); if (!el) return; window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: "smooth" }); setCur(id); });
    };
    return html`<div id="tab-analysis" className="grid grid-cols-1 gap-3">
      <nav id="anToc" aria-label="분석 목차" className="no-bar no-swipe fade-x sticky z-20 -mx-4 overflow-x-auto bg-background/95 px-4 pr-6 backdrop-blur" style=${{ top: "env(safe-area-inset-top, 0px)" }}>
        <ol className="flex w-max gap-2 py-2">${toc.map(([id, label]) => html`<li key=${id}><button type="button" onClick=${() => jump(id)} aria-current=${cur === id ? "location" : undefined}
          className=${cn("hit inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs", cur === id ? "bg-tonal font-bold text-tonal-foreground" : "bg-card font-medium hover:bg-accent")}>${label}</button></li>`)}</ol>
      </nav>
      <${ASection} id="anKpiT" title="핵심 지표" lead=${lead1}>
        <dl className="grid grid-cols-2 gap-2">
          <${Kpi} id="anTotal" k="누적 수집" v=${hm(total)} sub=${goal ? `목표 ${hm(goal)} · ${Math.round(Math.min(1, total / goal) * 100)}%` : prior ? `이전 ${hm(prior)} 포함` : ""} />
          <${Kpi} id="anEff" term="효율" k="평균 효율" v=${pctStr(S.eff)} tone=${effTone} sub=${html`<span id="anRecent">${recent.eff == null ? "수집 ÷ 순수 업무" : `최근 3일 ${pctStr(recent.eff)} · ${recentDiff === 0 ? "평균과 같음" : `${Math.abs(recentDiff)}%p ${recentDiff > 0 ? "높음" : "낮음"}`}`}</span>`} />
          <${Kpi} id="anRate" term="시간당 수집" k="시간당 수집" v=${perHr(S.rate)} sub="근무 1시간에 모은 분 · 멈춘 시간 포함" />
          <${Kpi} id="anIssue" term="이슈로 멈춘 시간" k="이슈로 멈춘 시간" v=${hm(S.issue)} tone=${S.issue ? "text-foreground" : "text-muted-foreground"} sub=${S.work ? `근무의 ${Math.round((S.issue / S.work) * 100)}%` : "근무 기록 없음"} />
        </dl>
      <//>
      <${ASection} id="anCumT" title="누적 수집 추이" lead=${changes.length ? `①~ 범위 변경 ${changes.length}건` : "목표 경로와 실제"}>
        <${CumChart} series=${series} start=${start} prior=${prior} goal=${goal} deadline=${g?.deadline || trip.goalDate} changes=${changes} today=${today} />
      <//>
      <${ASection} id="anGoalT" ...${fold("anGoalT")} title="목표 달성 전망" lead=${!g ? "목표를 정하면 나옵니다" : g.remain === 0 ? "목표를 채웠습니다." : g.projected != null ? (g.onTrack ? "지금 속도면 마감 전에 달성" : `지금 속도면 ${hm(g.goal - g.projected)} 부족`) : "수집이 쌓이면 나옵니다."}>
        ${g ? html`<${GoalBody} g=${g} today=${today} todaySt=${todaySt} tw=${tw} cRows=${cRows} onDay=${onDay} onCollect=${onCollect} onSettings=${onSettings} />`
          : html`<${Button} id="goalSetup2" variant="secondary" className="justify-self-start" onClick=${onSettings}>목표 정하기<//>`}
      <//>
      <${ASection} id="anDaysT" ...${fold("anDaysT")} title="일자별 수집·효율" lead=${past.length ? `${past.length}일 · 효율 ${pctStr(S.eff)} · 시간당 ${perHr(S.rate)}` : "기록이 쌓이면 나옵니다"}>
        <${CollectChart} id="collectChart" rows=${cRows} sel=${day} onDay=${onDay} />
        ${bestIv && html`<p id="anBest" className="text-sm"><span className="font-bold">가장 좋았던 구간</span> <span className="tabular-nums">${pctStr(bestIv.ieff)} · ${ivLabel(bestIv)} · 시간당 ${perHr(bestIv.irate)}</span><${Term} t="가장 좋았던 구간" /></p>`}
        ${slow.length > 0 && html`<div id="anSlow" className="grid gap-3 rounded-xl bg-warning-container px-4 py-3 text-warning-on">
          <div><h3 className="text-sm font-bold">효율 저하 요인<${Term} t="효율 저하 요인" /></h3><p className="text-xs">늦춘 이슈(작업은 계속) · 이슈 전 3일 효율과 비교</p></div>
          <ul className="grid gap-3 text-sm">${slow.map((x) => { const m = slowImpact(cRows, x, today), open = issueSpan(x).open; return html`<li key=${x.id} className="anSlowItem grid gap-2 rounded-lg bg-background/70 px-3 py-3 text-foreground">
            <button type="button" onClick=${() => onIssue(x)} className="hit -mx-1 rounded px-1 text-left">
              <span className="font-semibold tabular-nums">${short(x.date)}${open ? "~ 진행 중" : m.end !== x.date ? "~" + short(m.end) : ""}</span> · ${x.text}</button>
            ${m.during ? html`<dl className="grid grid-cols-3 gap-2 text-center">
              <div><dt className="text-xs text-muted-foreground">이슈 전${m.nB ? ` ${m.nB}일` : ""}</dt><dd className="text-base font-bold tabular-nums">${m.before ? pctStr(m.before.eff) : "—"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">${open ? "지금까지" : "이슈 동안"} ${m.nD}일</dt><dd className="text-base font-bold tabular-nums">${pctStr(m.during.eff)}</dd>${m.drop != null && html`<dd className=${cn("whitespace-nowrap text-xs font-medium tabular-nums", m.drop < 0 ? "text-destructive" : "text-success")}>${pp(m.drop)}</dd>`}</div>
              <div><dt className="text-xs text-muted-foreground">${open ? "끝난 뒤" : `끝난 뒤${m.after ? ` ${m.after.days}일` : ""}`}</dt><dd className="text-base font-bold tabular-nums">${m.after ? pctStr(m.after.eff) : "—"}</dd></div>
            </dl>
            <p className="text-xs text-muted-foreground">${[m.lost ? `이슈 전 효율이었다면 약 ${hm(m.lost)} 더 수집` : "", m.best ? `이슈 동안 가장 좋았던 구간 ${ivLabel(m.best)} ${pctStr(m.best.ieff)} · 시간당 ${perHr(m.best.irate)}` : ""].filter(Boolean).join(" · ") || "수집 확인이 쌓이면 구간 수치가 나옵니다"}</p>`
              : html`<p className="text-xs text-muted-foreground">이 이슈 기간에 수집한 날이 아직 없습니다</p>`}
            ${x.updates.length > 0 && html`<p className="text-xs"><span className="font-bold">최근 조치</span> ${x.updates[x.updates.length - 1].date !== x.date ? short(x.updates[x.updates.length - 1].date) + " " : ""}${x.updates[x.updates.length - 1].time} · ${x.updates[x.updates.length - 1].text}</p>`}
          </li>`; })}</ul>
        </div>`}
        <div className="grid gap-2">
          ${/* The day shown here is said and changed here, so nobody has to remember a date picked on another tab. */""}
          <div className="flex items-center justify-between gap-2">
            <h3 id="anFlowT" className="text-sm font-bold">${day === today ? "오늘" : short(day)} 효율 흐름</h3>
            <div className="flex items-center gap-1" role="group" aria-label="효율 흐름 날짜">
              <${Button} id="anFlowPrev" variant="ghost" size="icon" className="h-9 w-9 rounded-full" aria-label="전날" disabled=${!past.length || day <= past[0].d} onClick=${() => onDay(addDays(day, -1))}><${Icon} n="chevron" size=${16} className="rotate-180" /><//>
              ${day !== today && html`<${Button} id="anFlowToday" variant="secondary" size="sm" className="h-9 rounded-full" onClick=${() => onDay(today)}>오늘<//>`}
              <${Button} id="anFlowNext" variant="ghost" size="icon" className="h-9 w-9 rounded-full" aria-label="다음날" disabled=${day >= today} onClick=${() => onDay(addDays(day, 1))}><${Icon} n="chevron" size=${16} /><//>
            </div>
          </div>
          <${Formula} s=${daySt} />
          <${CheckpointPanel} cps=${daySt.cps} onAdd=${onCollect} />
        </div>
      <//>
      <${ASection} id="anScopeT" ...${fold("anScopeT")} title="수집 범위" lead=${changes.length ? `변경 ${changes.length}건 · 지금 수집: ${nowScope.join(", ") || "—"}` : "변경 없음"}>
        <${ScopePanel} changes=${changes} onOpen=${onChange} onAdd=${onAddChange} />
      <//>
      <${ASection} id="anIssueT" ...${fold("anIssueT")} title="이슈" lead=${issues.length ? `${issues.length}건 · 멈춘 시간 ${hm(S.issue)}` : "없음"}
        action=${issues.length > 0 && html`<${Button} variant="ghost" size="sm" className="-mr-2 shrink-0" onClick=${onIssues}>이슈 보기<//>`}>
        ${kinds.length > 0 && html`<ul id="anKinds" className="grid gap-2">${kinds.map(([k, n]) => html`<li key=${k} className="flex items-center gap-3 text-sm">
          <span className="w-20 shrink-0 truncate font-semibold">${k}</span>
          <span aria-hidden="true" className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full" style=${{ width: (n / kinds[0][1]) * 100 + "%", background: kindColor(k) }} /></span>
          <span className="w-8 shrink-0 text-right tabular-nums">${n}건</span></li>`)}</ul>`}
      <//>
      <footer className="grid gap-1 px-1 pb-2 text-xs text-muted-foreground">
        <details className="group"><summary className="flex cursor-pointer list-none items-center gap-1">계산 방식 · <span className="tabular-nums">${asOf}</span> 기준<${Icon} n="chevron" size=${16} className="shrink-0 transition-transform group-open:rotate-90" /></summary><p className="mt-1">효율 = 수집 ÷ 순수 업무(근무 − 이슈로 멈춘 시간, 근무는 휴게를 뺀 시간) · 시간당 = 수집 ÷ 근무 · 범위 변경은 이슈 시간에 넣지 않음</p></details>
      </footer>
    </div>`;
  }
