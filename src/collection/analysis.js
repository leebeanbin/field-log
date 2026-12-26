  // 분석 탭: one place for the numbers behind the work — 핵심 지표, 누적 추이 (with 수집 범위 변경 markers), 목표 전망,
  // 일자별 수집·효율, 수집 범위, 이슈. Each section is numbered and opens with its one-line takeaway; definitions and
  // the time the numbers are as of close the page.
  const ASection = ({ n, id, title, lead, action, children }) => html`
    <section aria-labelledby=${id} className="rounded-2xl bg-card">
      <header className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-bold tabular-nums tracking-[0.14em] text-muted-foreground">${n}</p>
          <h2 id=${id} className="text-base font-bold leading-snug tracking-tight">${title}</h2>
          ${lead && html`<p className="mt-1 text-sm text-muted-foreground">${lead}</p>`}
        </div>${action}
      </header>
      <div className="grid gap-4 border-t px-4 pb-4 pt-4">${children}</div>
    </section>`;

  const Kpi = ({ id, k, v, sub, tone }) => html`<div className="lift min-w-0 rounded-2xl bg-background px-4 py-3">
    <dt className="text-xs font-semibold text-muted-foreground">${k}</dt>
    <dd id=${id} className=${cn("mt-1 text-[1.375rem] font-bold leading-none tabular-nums tracking-tight", tone)}><span key=${String(v)} className="num-in">${v}</span></dd>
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
    const step = top > 6000 ? 1200 : top > 3000 ? 600 : top > 1200 ? 300 : 120;
    const ticks = []; for (let m = 0; m <= top; m += step) ticks.push(m);
    const days = []; for (let i = 0; i < span; i++) { const d = new Date(Date.parse(start + "T12:00") + i * 864e5); days.push(todayStr(d)); }
    const every = span > 12 ? 3 : span > 7 ? 2 : 1;
    const pts = [[x(start, 0), y(prior)], ...series.map((p) => [x(p.d), y(p.cum)])];
    const list = changeOrder(changes);
    const last = series[series.length - 1];
    return html`<figure className="grid gap-2">
      <svg id="cumChart" viewBox=${`0 0 ${W} ${H}`} className="w-full" role="img"
        aria-label=${`누적 수집 ${hm(last.cum)}${goal ? `, 목표 ${hm(goal)}의 ${Math.round((last.cum / goal) * 100)}%` : ""}. 수집 범위 변경 ${list.length}건 표시`}>
        ${ticks.map((m) => html`<g key=${"t" + m}><line x1=${L} x2=${W - R} y1=${y(m)} y2=${y(m)} className="stroke-border" strokeWidth="1" />
          <text x=${L - 6} y=${y(m) + 3.5} textAnchor="end" className="fill-muted-foreground text-[0.625rem] tabular-nums">${Math.round(m / 60)}h</text></g>`)}
        ${days.map((d, i) => i % every === 0 && html`<text key=${"d" + d} x=${x(d, 0.5)} y=${H - 9} textAnchor="middle" className=${cn("text-[0.625rem] tabular-nums", d === today ? "fill-foreground font-bold" : "fill-muted-foreground")}>${d === today ? "오늘" : `${+d.slice(5, 7)}/${+d.slice(8)}`}</text>`)}
        ${goal > 0 && deadline && html`<line x1=${x(start, 0)} y1=${y(prior)} x2=${x(deadline)} y2=${y(goal)} className="stroke-muted-foreground" strokeWidth="1.5" strokeDasharray="3 3" />
          <line x1=${L} x2=${W - R} y1=${y(goal)} y2=${y(goal)} className="stroke-muted-foreground" strokeWidth="1" strokeDasharray="1 3" />
          <text x=${W - R} y=${y(goal) - 4} textAnchor="end" className="fill-muted-foreground text-[0.625rem] font-semibold">목표 ${Math.round(goal / 60)}h</text>`}
        ${list.map((c, i) => c.date >= start && c.date <= end && html`<g key=${c.id} className="cmark">
          <line x1=${x(c.date, 0.5)} x2=${x(c.date, 0.5)} y1=${T - 4} y2=${H - B} className="stroke-[hsl(var(--scope))]" strokeWidth="1.25" strokeDasharray="2 2" />
          <circle cx=${x(c.date, 0.5) + (i % 2 ? 0 : 0)} cy=${T - 10 + 0} r="7" className="fill-[hsl(var(--scope))]" transform=${`translate(${(list.filter((o, j) => j < i && o.date === c.date).length) * 15},0)`} />
          <text x=${x(c.date, 0.5)} y=${T - 7} textAnchor="middle" className="fill-white text-[0.625rem] font-bold" transform=${`translate(${(list.filter((o, j) => j < i && o.date === c.date).length) * 15},0)`}>${i + 1}</text></g>`)}
        <polyline points=${pts.map(([a, b]) => `${a},${b}`).join(" ")} fill="none" className="stroke-foreground" strokeWidth="2.25" strokeLinejoin="round" />
        ${pts.slice(1).map(([a, b], i) => html`<circle key=${"p" + i} cx=${a} cy=${b} r="3" className="fill-foreground stroke-card" strokeWidth="1.5" />`)}
        <text x=${pts[pts.length - 1][0]} y=${pts[pts.length - 1][1] - 8} textAnchor="end" className="fill-foreground text-[0.6875rem] font-bold tabular-nums">${hmShort(last.cum)}</text>
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2"><span className="h-0.5 w-4 rounded bg-foreground" />누적 수집</span>
        ${goal > 0 && html`<span className="inline-flex items-center gap-2"><span className="w-4 border-t-2 border-dashed border-muted-foreground" />목표 경로</span>`}
        ${list.length > 0 && html`<span className="inline-flex items-center gap-2"><span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-[hsl(var(--scope))] text-[0.5625rem] font-bold text-white">1</span>수집 범위 변경</span>`}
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
    const effTone = S.eff == null ? "text-muted-foreground" : "text-foreground"; // a metric, not a problem
    const kinds = [...issues.reduce((m, x) => m.set(x.kind, (m.get(x.kind) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
    const asOf = `${short(today)} ${nowHM()}`;
    const lead1 = goal ? `목표 ${hm(goal)} 중 ${Math.round(Math.min(1, total / goal) * 100)}% · 수집한 날 ${S.days}일` : `수집한 날 ${S.days}일`;
    const nowScope = scopeNow(changes).filter((s) => !s.out).map((s) => s.scenario);
    // 목차: the six sections as chips that scroll to each one (the page is long on a phone).
    const toc = [["anKpiT", "지표"], ["anCumT", "추이"], ["anGoalT", "전망"], ["anDaysT", "일자별"], ["anScopeT", "범위"], ["anIssueT", "이슈"]];
    const jump = (id) => { const el = document.getElementById(id); if (!el) return; window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 12, behavior: "smooth" }); };
    return html`<div id="tab-analysis" className="grid grid-cols-1 gap-3">
      <nav id="anToc" aria-label="분석 목차" className="no-bar no-swipe -mx-1 overflow-x-auto px-1">
        <ol className="flex w-max gap-2 py-1">${toc.map(([id, label], i) => html`<li key=${id}><button type="button" onClick=${() => jump(id)}
          className="hit inline-flex h-8 items-center gap-1 rounded-full bg-card px-3 text-xs font-semibold hover:bg-accent"><span className="tabular-nums text-muted-foreground">0${i + 1}</span>${label}</button></li>`)}</ol>
      </nav>
      <${ASection} n="01" id="anKpiT" title="핵심 지표" lead=${lead1}>
        <dl className="grid grid-cols-2 gap-2">
          <${Kpi} id="anTotal" k="누적 수집" v=${hmShort(total)} sub=${goal ? `목표 ${hmShort(goal)} · ${Math.round(Math.min(1, total / goal) * 100)}%` : prior ? `이전 ${hmShort(prior)} 포함` : ""} />
          <${Kpi} id="anEff" k="평균 효율" v=${pctStr(S.eff)} tone=${effTone} sub="수집 ÷ 순수 업무" />
          <${Kpi} id="anRate" k="시간당 수집" v=${perHr(S.rate)} sub="수집 ÷ 근무" />
          <${Kpi} id="anIssue" k="이슈로 멈춘 시간" v=${hmShort(S.issue)} tone=${S.issue ? "text-foreground" : "text-muted-foreground"} sub=${S.work ? `근무의 ${Math.round((S.issue / S.work) * 100)}%` : "근무 기록 없음"} />
        </dl>
      <//>
      <${ASection} n="02" id="anCumT" title="누적 수집 추이" lead=${changes.length ? `①~ 범위 변경 ${changes.length}건` : "목표 경로와 실제"}>
        <${CumChart} series=${series} start=${start} prior=${prior} goal=${goal} deadline=${g?.deadline || trip.goalDate} changes=${changes} today=${today} />
      <//>
      <${ASection} n="03" id="anGoalT" title="목표 달성 전망" lead=${!g ? "목표를 정하면 나옵니다" : g.remain === 0 ? "목표를 채웠습니다." : g.projected != null ? (g.onTrack ? "지금 속도면 마감 전에 달성" : `지금 속도면 ${hmShort(g.goal - g.projected)} 부족`) : "수집이 쌓이면 나옵니다이 나옵니다."}>
        ${g ? html`<${GoalBody} g=${g} today=${today} todaySt=${todaySt} tw=${tw} cRows=${cRows} onDay=${onDay} onCollect=${onCollect} onSettings=${onSettings} />`
          : html`<${Button} id="goalSetup2" variant="secondary" className="justify-self-start" onClick=${onSettings}>목표 정하기<//>`}
      <//>
      <${ASection} n="04" id="anDaysT" title="일자별 수집·효율" lead=${past.length ? `${past.length}일 · 효율 ${pctStr(S.eff)} · 시간당 ${perHr(S.rate)}` : "기록이 쌓이면 나옵니다"}>
        <${CollectChart} id="collectChart" rows=${cRows} sel=${day} onDay=${onDay} />
        ${slow.length > 0 && html`<div id="anSlow" className="grid gap-2 rounded-xl bg-warning-container px-4 py-3 text-warning-on">
          <h3 className="text-sm font-bold">효율 저하 요인 <span className="font-normal text-muted-foreground">· 작업은 계속됐지만 속도를 늦춘 이슈</span></h3>
          <ul className="grid gap-2 text-sm">${slow.map((x) => html`<li key=${x.id}><button type="button" onClick=${() => onIssue(x)} className="hit -mx-1 rounded px-1 text-left">
            <span className="font-semibold tabular-nums">${short(x.date)}${issueSpan(x).open ? "~ 진행 중" : ""}</span> · ${x.text}${x.updates.length ? html`<span className="text-muted-foreground"> → ${x.updates[x.updates.length - 1].text}</span>` : ""}</button></li>`)}</ul>
        </div>`}
        <div className="grid gap-2">
          <h3 className="text-sm font-bold">${day === today ? "오늘" : short(day)} 효율 흐름</h3>
          <${Formula} s=${daySt} />
          <${CheckpointPanel} cps=${daySt.cps} onAdd=${onCollect} />
        </div>
      <//>
      <${ASection} n="05" id="anScopeT" title="수집 범위" lead=${changes.length ? `변경 ${changes.length}건 · 지금 수집: ${nowScope.join(", ") || "—"}` : "변경 없음"}>
        <${ScopePanel} changes=${changes} onOpen=${onChange} onAdd=${onAddChange} />
      <//>
      <${ASection} n="06" id="anIssueT" title="이슈" lead=${issues.length ? `${issues.length}건 · 멈춘 시간 ${hmShort(S.issue)}` : "없음"}
        action=${issues.length > 0 && html`<${Button} variant="ghost" size="sm" className="-mr-2 shrink-0" onClick=${onIssues}>이슈 보기<//>`}>
        ${kinds.length > 0 && html`<ul id="anKinds" className="grid gap-2">${kinds.map(([k, n]) => html`<li key=${k} className="flex items-center gap-3 text-sm">
          <span className="w-20 shrink-0 truncate font-semibold">${k}</span>
          <span aria-hidden="true" className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full" style=${{ width: (n / kinds[0][1]) * 100 + "%", background: kindColor(k) }} /></span>
          <span className="w-8 shrink-0 text-right tabular-nums">${n}건</span></li>`)}</ul>`}
      <//>
      <footer className="grid gap-1 px-1 pb-2 text-xs text-muted-foreground">
        <details><summary className="cursor-pointer">계산 방식 · <span className="tabular-nums">${asOf}</span> 기준</summary><p className="mt-1">효율 = 수집 ÷ 순수 업무(근무 − 휴게 − 작업이 멈춘 이슈) · 시간당 = 수집 ÷ 근무 · 범위 변경은 이슈 시간에 넣지 않음</p></details>
      </footer>
    </div>`;
  }
