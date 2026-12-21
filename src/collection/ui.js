  // 수집 확인: at any moment, note the collection time gathered so far. Each check gets its own efficiency
  // (so far, and since the previous check); the latest check is the day's 수집.
  function CollectSheet({ date, w, issues, log, legacy, onSave, onClose }) {
    const isToday = date === todayStr();
    // A day total saved before checks existed is only the starting value; the first check replaces it.
    const items = log || [];
    const cps = checkpoints(date, w, issues, items);
    const last = cps[cps.length - 1];
    const [t, setT] = useState(isToday ? nowHM() : w.end || "18:00");
    const [m, setM] = useState(last ? last.m : legacy ?? 0);
    const [msg, setMsg] = useState(["", ""]);
    const max = 23 * 60 + 59, clamp = (x) => Math.max(0, Math.min(max, x));
    const hh = pad2(Math.floor(m / 60)), mm = pad2(m % 60);
    const others = items.filter((c) => c.t !== t);
    const preview = checkpoints(date, w, issues, [...others, { t, m }]).find((c) => c.t === t);
    const S = toMin(w.start), key = (x) => { const v = toMin(x); return S != null && v < S ? v + 1440 : v; };
    const before = others.filter((c) => key(c.t) < key(t)).sort((p, q) => key(q.t) - key(p.t))[0];
    const after = others.filter((c) => key(c.t) > key(t)).sort((p, q) => key(p.t) - key(q.t))[0];
    const save = () => {
      if (before && m < before.m) { setMsg([`${before.t}에 이미 ${hm(before.m)} 모였습니다. 누적 시간은 그보다 적을 수 없습니다.`, "err"]); document.getElementById("cHour")?.focus(); return; }
      if (after && m > after.m) { setMsg([`${after.t} 확인(${hm(after.m)})보다 많습니다. 시각이나 시간을 확인해 주세요.`, "err"]); document.getElementById("cHour")?.focus(); return; }
      onSave([...others, { t, m }], `수집 ${hm(m)} 기록 (${t} 기준)${preview?.eff != null ? ` · 효율 ${pctStr(preview.eff)}` : ""}`);
      onClose();
    };
    const chip = (label, v, aria) => html`<button key=${aria || label} type="button" aria-label=${aria} aria-pressed=${m === v} onClick=${() => setM(v)}
      className=${cn("hit inline-flex h-9 items-center rounded-full px-3.5 text-sm transition-colors", m === v ? CHOSEN : "bg-secondary font-medium text-secondary-foreground hover:bg-accent")}>${label}</button>`;
    return ReactDOM.createPortal(html`
      <${Sheet} id="collectSheet" onClose=${onClose} title="수집 확인" desc=${`${dayLabel(date)} · 지금까지 모인 수집 시간을 적으면 그 시각 기준으로 효율을 계산합니다`}
        footer=${html`<${SheetFoot} onCancel=${onClose}
          danger=${items.length > 0 && html`<${Button} id="cClear" variant="destructive-outline" size="lg" onClick=${() => { onSave([], "수집 기록을 모두 지웠습니다"); onClose(); }}>전체 지우기<//>`}
          primary=${html`<${Button} id="cOk" size="lg" onClick=${save}>저장<//>`} />`}>
        <${SheetSection} id="cAtT" title="확인한 시각">
          <${TimeField} id="cAt" label="수집 확인 시각" value=${t} onChange=${(v) => v && setT(v)} />
        <//>
        <${SheetSection} id="cAmtT" title="지금까지 모인 수집 시간" hint="(누적)">
          <div className="flex items-end justify-center gap-2" role="group" aria-label=${"수집 시간 " + hm(m)}>
            <${TimeUnit} id="cHour" label="시간" value=${hh} max=${23} onType=${(v) => setM((x) => clamp(v * 60 + (x % 60)))} onStep=${(d) => setM((x) => clamp(x + d * 60))} />
            <span aria-hidden="true" className="pb-[4.6rem] text-sm font-semibold text-muted-foreground">시간</span>
            <${TimeUnit} id="cMin" label="분" value=${mm} max=${59} onType=${(v) => setM((x) => clamp(Math.floor(x / 60) * 60 + v))} onStep=${(d) => setM((x) => clamp(x + d))} />
            <span aria-hidden="true" className="pb-[4.6rem] text-sm font-semibold text-muted-foreground">분</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            ${[-30, -10, 10, 30].map((d) => html`<button key=${d} type="button" aria-label=${`${Math.abs(d)}분 ${d < 0 ? "빼기" : "더하기"}`} onClick=${() => setM((x) => clamp(x + d))}
              className="hit h-10 rounded-lg bg-secondary text-sm font-semibold tabular-nums text-secondary-foreground hover:bg-accent">${d > 0 ? "+" : "−"}${Math.abs(d)}분</button>`)}
          </div>
          <div className="flex flex-wrap gap-2">
            ${preview?.pure > 0 && chip(html`순수 업무만큼 <span className="ml-1 tabular-nums">${hmShort(preview.pure)}</span>`, preview.pure, "순수 업무 시간만큼 " + hm(preview.pure))}
            ${before && chip(html`직전 확인 <span className="ml-1 tabular-nums">${hmShort(before.m)}</span>`, before.m, "직전 확인 값 " + hm(before.m))}
          </div>
        <//>
        <${SheetSection} id="cPrevT" title="이 시각 기준">
          ${preview && preview.pure != null ? html`<dl id="cPreview" className="grid grid-cols-3 gap-2">
            ${[["순수 업무", hmShort(preview.pure)], ["누적 효율", pctStr(preview.eff)], ["직전 이후", preview.ieff != null ? pctStr(preview.ieff) : "—"]].map(([k, v]) => html`
              <div key=${k} className="rounded-xl bg-card px-3 py-2.5"><dt className="text-xs font-semibold text-muted-foreground">${k}</dt><dd className="text-lg font-bold tabular-nums">${v}</dd></div>`)}
          </dl>
          <p className="text-xs text-muted-foreground">순수 업무 = 출근부터 이 시각까지 − 휴게 − 작업이 멈춘 이슈. ‘직전 이후’는 직전 확인부터 새로 모인 수집 ÷ 새로 늘어난 순수 업무.</p>`
            : html`<p className="text-sm text-muted-foreground">출근 시간이 있어야 효율을 계산할 수 있습니다.</p>`}
        <//>
        ${cps.length > 0 && html`<${SheetSection} id="cListT" title="이날 확인 기록" hint=${`${cps.length}번`}>
          <ol id="cList" className="divide-y border-y">
            ${cps.map((c) => html`<li key=${c.t} className="flex min-h-11 items-center gap-3 text-sm">
              <span className="w-12 shrink-0 font-semibold tabular-nums">${c.t}</span>
              <span className="min-w-0 flex-1 tabular-nums">${hmShort(c.m)} <span className="text-muted-foreground">· 효율 ${pctStr(c.eff)}</span></span>
              <button type="button" aria-label=${`${c.t} 확인 기록 지우기`} onClick=${() => onSave(items.filter((x) => x.t !== c.t), `${c.t} 확인 기록을 지웠습니다`)}
                className="hit grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-destructive"><${Icon} n="x" size=${15} /></button>
            </li>`)}
          </ol>
        <//>`}
        <${Msg} m=${msg} />
      <//>`, document.body);
  }

  // The day's checks: cumulative efficiency as a line, each interval's efficiency as a bar, and the numbers in a table.
  // One line per 수집 확인: cumulative efficiency, and how fast collection went since the previous check (시간당).
  function CheckpointPanel({ cps, onAdd }) {
    if (!cps.length) return html`<div className="grid gap-3">
      ${onAdd && html`<${Button} variant="secondary" className="justify-self-start" onClick=${onAdd}><${Icon} n="plus" size=${16} />수집 확인<//>`}</div>`;
    const W = 320, H = 110, P = 30;
    const top = Math.max(1, Math.ceil(Math.max(...cps.map((c) => c.eff || 0), 0.5) * 4) / 4);
    const x = (i) => (cps.length === 1 ? W / 2 : P + (i * (W - P * 2)) / (cps.length - 1));
    const y = (v) => H - 18 - (v / top) * (H - 34);
    const line = cps.map((c, i) => (c.eff != null ? `${x(i)},${y(Math.min(c.eff, top))}` : null)).filter(Boolean).join(" ");
    return html`
      <div className="grid gap-3">
        <svg viewBox=${`0 0 ${W} ${H}`} className="w-full" role="img" aria-label=${`수집 확인 ${cps.length}번의 누적 효율: ` + cps.map((c) => `${c.t} ${pctStr(c.eff)}`).join(", ")}>
          ${[0, 1].map((g) => html`<g key=${g}><line x1="0" x2=${W} y1=${y(g)} y2=${y(g)} className="stroke-border" strokeDasharray=${g ? "3 3" : ""} />
            <text x="2" y=${y(g) - 3} className="fill-muted-foreground text-[9px]">${g * 100}%</text></g>`)}
          ${line && html`<polyline points=${line} fill="none" className="stroke-foreground" strokeWidth="2.5" strokeLinejoin="round" />`}
          ${cps.map((c, i) => c.eff != null && html`<g key=${"p" + i}><circle cx=${x(i)} cy=${y(Math.min(c.eff, top))} r="4" className="fill-foreground stroke-background" strokeWidth="2" />
            <text x=${x(i)} y=${y(Math.min(c.eff, top)) - 8} textAnchor="middle" className="fill-foreground text-[10px] font-bold">${pctStr(c.eff)}</text></g>`)}
          ${cps.map((c, i) => html`<text key=${"t" + i} x=${x(i)} y=${H - 3} textAnchor="middle" className="fill-muted-foreground text-[10px] font-semibold">${c.t}</text>`)}
        </svg>
        <div className="no-swipe overflow-x-auto" tabIndex="0" aria-label="수집 확인 표">
          <table className="w-full text-sm">
            <caption className="sr-only">수집 확인 시각별 누적 수집, 직전 확인 이후 시간당 수집, 누적 효율</caption>
            <thead><tr className="border-b text-xs text-muted-foreground">
              ${["시각", "누적 수집", "그 사이 시간당", "효율"].map((h, i) => html`<th key=${h} scope="col" className=${cn("py-2 font-semibold", i ? "px-1.5 text-right" : "pr-2 text-left")}>${h}</th>`)}
            </tr></thead>
            <tbody id="cpBody">${cps.map((c) => html`<tr key=${c.t} className="border-b last:border-0">
              <th scope="row" className="py-2.5 pr-2 text-left font-semibold tabular-nums">${c.t}</th>
              <td className="px-1.5 text-right tabular-nums">${hmShort(c.m)}${c.dm > 0 ? html`<span className="block text-xs text-muted-foreground">+${hmShort(c.dm)}</span>` : ""}</td>
              <td className="px-1.5 text-right tabular-nums">${perHr(c.irate)}</td>
              <td className="pl-1.5 text-right font-bold tabular-nums">${pctStr(c.eff)}</td>
            </tr>`)}</tbody>
          </table>
        </div>
      </div>`;
  }

  // Today at a glance: 수집 · 효율 · 이슈, with the arithmetic spelled out underneath.
  function TodayStats({ s, onCollect }) {
    const tile = "flex min-w-0 flex-col items-start rounded-2xl border bg-card px-3.5 py-3 text-left";
    const effTone = s.eff == null ? "" : s.eff >= 0.7 ? "text-success" : s.eff >= 0.4 ? "text-warning" : "text-destructive";
    return html`
      <section aria-labelledby="kpiT" className="grid gap-2">
        <h2 id="kpiT" className="sr-only">오늘 지표</h2>
        <div className="grid grid-cols-3 gap-2">
          <button id="kCollect" type="button" aria-haspopup="dialog" onClick=${onCollect}
            aria-label=${`수집 ${s.collect != null ? hm(s.collect) : "아직 입력 안 함"}. 눌러서 입력`} className=${cn(tile, "transition-colors hover:bg-accent/60")}>
            <span className="flex w-full items-center justify-between"><${Eyebrow}>수집<//><${Icon} n="pen" size=${13} className="text-muted-foreground" /></span>
            <span className=${cn("mt-1 text-2xl font-bold leading-none tabular-nums", s.collect == null && "text-muted-foreground")}>${s.collect != null ? hmShort(s.collect) : "–:––"}</span>
            <span className="mt-1.5 text-xs text-muted-foreground">${s.collect != null ? "하루 합계" : "눌러서 입력"}</span>
          </button>
          <div className=${tile} aria-label=${`효율 ${pctStr(s.eff)}`}>
            <${Eyebrow}>효율<//>
            <span id="kEff" className=${cn("mt-1 text-2xl font-bold leading-none tabular-nums", effTone || "text-muted-foreground")}>${pctStr(s.eff)}</span>
            <span aria-hidden="true" className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary"><span className=${cn("block h-full rounded-full", s.eff >= 0.7 ? "bg-success" : s.eff >= 0.4 ? "bg-warning" : "bg-destructive")} style=${{ width: Math.min(100, (s.eff || 0) * 100) + "%" }} /></span>
          </div>
          <div className=${tile} aria-label=${`이슈로 멈춘 시간 ${hm(s.issue)}`}>
            <${Eyebrow}>이슈<//>
            <span id="kIssue" className=${cn("mt-1 text-2xl font-bold leading-none tabular-nums", s.issue ? "text-warning" : "text-muted-foreground")}>${hmShort(s.issue)}</span>
            <span className="mt-1.5 text-xs text-muted-foreground">${s.work ? `근무의 ${Math.round((s.issue / s.work) * 100)}%` : "근무 기록 없음"}</span>
          </div>
        </div>
        <p id="kFormula" className="px-1 text-xs text-muted-foreground">
          ${s.work != null ? html`근무 <b className="font-semibold text-foreground tabular-nums">${hmShort(s.work)}</b> − 이슈 <b className="font-semibold text-foreground tabular-nums">${hmShort(s.issue)}</b> = 순수 업무 <b className="font-semibold text-foreground tabular-nums">${hmShort(s.pure)}</b>${s.live ? " (진행 중)" : ""} · 효율 = 수집 ÷ 순수 업무` : "출근을 기록하면 순수 업무 시간과 효율이 계산됩니다."}
        </p>
      </section>`;
  }

  // Day-by-day bars: each bar is the day's work — 수집 (solid), the rest of 순수 업무 (light), 이슈 (hatched amber) —
  // with the day's efficiency on top. Drawn to one scale; the axis marks every 2 or 4 hours.
  function CollectChart({ rows, sel, onDay, id = "collectChart" }) {
    if (!rows.length) return html`<${Empty}>근무나 수집 시간을 기록하면 일자별 그래프가 나옵니다.<//>`;
    const top = Math.max(8 * 60, ...rows.map((r) => Math.max(r.work || 0, r.collect || 0)));
    const step = top > 12 * 60 ? 240 : 120, max = Math.ceil((top * 1.15) / step) * step;
    const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
    const H = 160, y = (m) => (m / max) * 100;
    return html`
      <div className="grid gap-3">
        <div className="no-swipe flex overflow-x-auto pb-1" id=${id}>
          <div className="relative w-9 shrink-0" style=${{ height: H + "px" }} aria-hidden="true">
            ${ticks.map((t) => html`<span key=${t} className="absolute right-1.5 -translate-y-1/2 text-[0.6875rem] tabular-nums text-muted-foreground" style=${{ bottom: `calc(${y(t)}% - 0.5em)` }}>${t / 60}h</span>`)}
          </div>
          <ol className="relative flex min-w-0 flex-1 gap-1.5" aria-label="일자별 수집 시간과 효율">
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0" style=${{ height: H + "px" }}>
              ${ticks.map((t) => html`<span key=${t} className=${cn("absolute inset-x-0 border-t", t ? "border-dashed border-border" : "border-input")} style=${{ bottom: y(t) + "%" }} />`)}
            </span>
            ${rows.map((r) => {
              const c = Math.min(r.collect || 0, r.pure ?? r.collect ?? 0), rest = Math.max(0, (r.pure || 0) - c), extra = Math.max(0, (r.collect || 0) - (r.pure || 0));
              const p = parts(r.d), on = r.d === sel;
              return html`<li key=${r.d} className="flex min-w-[2.75rem] flex-1 flex-col items-center">
                <button type="button" onClick=${() => onDay?.(r.d)} aria-pressed=${on}
                  aria-label=${`${dayLabel(r.d)}: 근무 ${hm(r.work)}, 이슈 ${hm(r.issue)}, 순수 업무 ${hm(r.pure)}, 수집 ${r.collect != null ? hm(r.collect) : "입력 안 함"}, 효율 ${pctStr(r.eff)}`}
                  className=${cn("group flex w-full flex-col items-center rounded-lg pt-0.5 transition-colors", on ? "bg-secondary" : "hover:bg-accent/60")}>
                  <span className="relative flex w-full justify-center" style=${{ height: H + "px" }}>
                    <span className="absolute bottom-0 flex w-5 flex-col-reverse overflow-hidden rounded-t-md" style=${{ height: y((r.work || 0) + extra) + "%" }}>
                      <span className="w-full bg-brand" style=${{ height: (((c + extra) / ((r.work || 0) + extra || 1)) * 100) + "%" }} />
                      <span className="w-full bg-brand/20" style=${{ height: ((rest / ((r.work || 0) + extra || 1)) * 100) + "%" }} />
                      <span className="stripes w-full bg-warning" style=${{ height: (((r.issue || 0) / ((r.work || 0) + extra || 1)) * 100) + "%" }} />
                    </span>
                    <span className="absolute w-full text-center text-[0.6875rem] font-bold tabular-nums" style=${{ bottom: `calc(${y((r.work || 0) + extra)}% + 4px)` }}>${r.eff != null ? pctStr(r.eff) : ""}</span>
                  </span>
                  <span className=${cn("mt-1.5 text-xs tabular-nums", on ? "font-bold" : "font-medium text-muted-foreground")}>${p.m}/${p.dd}</span>
                  <span className="text-[0.6875rem] text-muted-foreground">${r.d === todayStr() ? "오늘" : p.wd}</span>
                </button>
              </li>`; })}
          </ol>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 pl-9 text-xs text-muted-foreground" aria-hidden="true">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand" />수집</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand/20" />나머지 순수</span>
          <span className="inline-flex items-center gap-1.5"><span className="stripes h-2.5 w-2.5 rounded-sm bg-warning" />이슈</span>
          <span>% 효율</span>
        </div>
      </div>`;
  }

  // Trip-wide collection numbers for the report tab.
  function CollectCard({ rows, sel, onDay }) {
    const t = sumStats(rows);
    const Big = ({ label, value, sub, tone, id }) => html`<div className="min-w-0 rounded-xl bg-secondary/60 px-3.5 py-3"><${Eyebrow}>${label}<//>
      <p id=${id} className=${cn("mt-1 text-xl font-bold tabular-nums", tone)}>${value}</p>${sub && html`<p className="text-xs text-muted-foreground">${sub}</p>`}</div>`;
    return html`
      <${Card} aria-labelledby="ccT" id="collectCard">
        <${CardHeader} id="ccT" title="수집 통계" desc=${rows.length ? `${rows.length}일 · 수집 입력 ${t.days}일` : "아직 기록이 없습니다"} />
        <div className="grid gap-4 px-4 pb-4">
          <div className="grid grid-cols-2 gap-2">
            <${Big} id="ccCollect" label="총 수집" value=${hmShort(t.collect)} sub=${t.days ? `하루 평균 ${hm(Math.round(t.collect / t.days))}` : "입력한 날 없음"} />
            <${Big} id="ccEff" label="평균 효율" value=${pctStr(t.eff)} sub="수집 합 ÷ 순수 업무 합" tone=${t.eff == null ? "text-muted-foreground" : t.eff >= 0.7 ? "text-success" : "text-warning"} />
            <${Big} id="ccPure" label="순수 업무" value=${hmShort(t.pure)} sub=${`근무 ${hmShort(t.work)} 중`} />
            <${Big} id="ccIssue" label="이슈로 멈춘 시간" value=${hmShort(t.issue)} sub=${t.work ? `근무의 ${Math.round((t.issue / t.work) * 100)}%` : ""} tone=${t.issue ? "text-warning" : ""} />
          </div>
          <${CollectChart} id="ccChart" rows=${rows} sel=${sel} onDay=${onDay} />
          <div className="no-swipe overflow-x-auto" tabIndex="0" aria-label="일자별 수집 표">
            <table className="w-full text-sm">
              <caption className="sr-only">일자별 이슈, 순수 업무(근무 − 이슈), 수집 시간과 효율</caption>
              <thead><tr className="border-b text-xs text-muted-foreground">
                ${["날짜", "이슈", "순수 업무", "수집", "효율"].map((h, i) => html`<th key=${h} scope="col" className=${cn("py-2 font-semibold", i ? "px-1.5 text-right" : "pr-2 text-left")}>${h}</th>`)}
              </tr></thead>
              <tbody id="ccBody">
                ${rows.map((r) => html`<tr key=${r.d} className="border-b last:border-0">
                  <th scope="row" className="py-2.5 pr-2 text-left font-semibold">${short(r.d)}</th>
                  <td className=${cn("px-1.5 text-right tabular-nums", r.issue && "text-warning")}>${r.issue ? hmShort(r.issue) : "–"}</td>
                  <td className="px-1.5 text-right tabular-nums">${hmShort(r.pure)}</td>
                  <td className="px-1.5 text-right tabular-nums">${r.collect != null ? hmShort(r.collect) : "–"}</td>
                  <td className="pl-1.5 text-right font-bold tabular-nums">${pctStr(r.eff)}</td>
                </tr>`)}
              </tbody>
            </table>
          </div>
        </div>
      <//>`;
  }

  // The arithmetic behind 효율, at the moment it was measured (the last 수집 확인 until the day is closed).
  function Formula({ s }) {
    return html`<p id="kFormula" className="text-sm text-muted-foreground">
          ${(() => {
            // With a 수집 확인 before the day is closed, show the numbers the efficiency was measured on (at that check).
            const cp = s.asOf ? s.cps[s.cps.length - 1] : null, f = cp && cp.work != null ? cp : s;
            if (f.work == null) return "출근을 기록하면 순수 업무 시간과 효율이 계산됩니다.";
            return html`${cp ? `${cp.t} 기준 ` : ""}근무 <b className="font-semibold text-foreground tabular-nums">${hmShort(f.work)}</b> − 이슈 <b className="font-semibold text-foreground tabular-nums">${hmShort(f.issue)}</b> = 순수 업무 <b className="font-semibold text-foreground tabular-nums">${hmShort(f.pure)}</b>${cp ? html` · 수집 <b className="font-semibold text-foreground tabular-nums">${hmShort(cp.m)}</b> → ${pctStr(cp.eff)}` : ""}`;
          })()}
        </p>`;
  }

  // Swipeable stat cards; each opens where that number comes from.
  function StatCards({ s, free, lim, weekTotal, std, onCollect, onChart, onIssues, onMoney, onWork, onInterim }) {
    const card = "flex h-full w-full flex-col items-start rounded-2xl bg-card p-3.5 text-left transition-colors hover:bg-accent";
    const effTone = s.eff == null ? "text-muted-foreground" : s.eff >= 0.7 ? "text-success" : s.eff >= 0.4 ? "text-warning" : "text-destructive";
    const Item = ({ id, label, value, valueId, tone, sub, onClick, aria, bar }) => html`<li className="w-[9.25rem] shrink-0 snap-start">
      <button id=${id} type="button" onClick=${onClick} aria-label=${aria} className=${card}>
        <span className="text-xs font-semibold text-muted-foreground">${label}</span>
        <span id=${valueId} className=${cn("mt-1.5 text-2xl font-bold leading-none tabular-nums", tone)}>${value}</span>
        ${bar != null && html`<span aria-hidden="true" className="mt-2 h-1 w-full overflow-hidden rounded-full bg-secondary"><span className=${cn("block h-full rounded-full", bar.tone)} style=${{ width: Math.min(100, bar.v * 100) + "%" }} /></span>`}
        <span className="mt-1.5 text-xs text-muted-foreground">${sub}</span>
      </button></li>`;
    return html`
      <section aria-labelledby="statsT" className="grid gap-2">
        <h2 id="statsT" className="sr-only">오늘 숫자</h2>
        <ul className="no-swipe no-bar -mx-[16px] flex snap-x gap-2 overflow-x-auto scroll-px-[16px] px-[16px] pb-1">
          <${Item} id="kCollect" label="수집" valueId="kCollectV" value=${s.collect != null ? hmShort(s.collect) : "–:––"} tone=${s.collect == null && "text-muted-foreground"}
            sub=${s.rate != null ? `시간당 ${perHr(s.rate)}` : s.asOf ? `${s.asOf} 확인` : ""} onClick=${onCollect} aria=${`수집 ${s.collect != null ? hm(s.collect) : "입력 안 함"}. 눌러서 입력`} />
          <${Item} id="kEffCard" label="효율" valueId="kEff" value=${pctStr(s.eff)} tone=${effTone} bar=${{ v: s.eff || 0, tone: s.eff >= 0.7 ? "bg-success" : s.eff >= 0.4 ? "bg-warning" : "bg-destructive" }}
            sub=${s.asOf ? `${s.asOf} 기준` : ""} onClick=${onChart} aria=${`효율 ${pctStr(s.eff)}. 일자별 그래프 보기`} />
          <${Item} id="kIssueCard" label="이슈 시간" valueId="kIssue" value=${hmShort(s.issue)} tone=${s.issue ? "text-warning" : "text-muted-foreground"}
            sub=${s.work ? `근무의 ${Math.round((s.issue / s.work) * 100)}%` : "근무 기록 없음"} onClick=${onIssues} aria=${`이슈로 멈춘 시간 ${hm(s.issue)}. 활동 보기`} />
          <${Item} id="kMoney" label="한도 경비" value=${money(free)} tone=${lim && free > lim ? "text-destructive" : ""} bar=${lim ? { v: free / lim, tone: free > lim ? "bg-destructive stripes" : free >= lim * 0.8 ? "bg-warning" : "bg-success" } : null}
            sub=${lim ? `/ ${money(lim)}` : "한도 없음"} onClick=${onMoney} aria=${`한도 경비 ${money(free)}${lim ? `, 팀 한도 ${money(lim)}` : ""}. 경비 보기`} />
        </ul>
        ${(() => {
          // Everything that makes today's numbers less than exact, each with the place to fix it.
          const W = [
            s.noEnd && ["kWarnEnd", `퇴근 기록 없음${s.asOf ? ` · ${s.asOf}까지로 계산` : ""}`, "퇴근 넣기", onWork],
            s.breakGuess && ["kWarnBreak", "휴게 시각 없음 · 이슈와 겹치면 두 번 빠짐", "휴게 넣기", onWork],
            s.breakLive && ["kWarnBreakLive", "휴게 기록 없음 · 효율에 미반영", "휴게 넣기", onWork],
            s.tiny > 0 && ["kWarnIssues", `1분 이하 이슈 ${s.tiny}건`, "이슈 보기", onIssues],
            s.untimed > 0 && ["kWarnUntimed", `시각 없는 이슈 ${s.untimed}건 · 효율에서 빠짐`, "이슈 보기", onIssues],
            s.carried > 0 && ["kWarnCarried", `전날부터 진행 중 ${s.carried}건 · 끝나면 반영`, "이슈 보기", onIssues],
          ].filter(Boolean);
          return W.length > 0 && html`<div id="kWarn" role="note" className="grid rounded-xl bg-warning/15 px-3.5 py-1 text-sm">
            ${W.map(([id, text, act, fn]) => html`<p key=${id} className="flex items-center justify-between gap-2"><span>${text}</span><button id=${id} type="button" className="min-h-11 shrink-0 font-semibold underline underline-offset-4" onClick=${fn}>${act}</button></p>`)}
          </div>`;
        })()}
      </section>`;
  }

  // Today: collection checks (solid) against the even path to today's target by the planned end (dotted),
  // and where the current pace takes it from the last check (dashed).
  function TodayChart({ g, cps, w }) {
    const s = toMin(w.start);
    if (s == null || !g.todayTarget) return html`<p className="text-sm text-muted-foreground">출근 기록과 오늘 목표가 있으면 오늘 진행 그래프가 나옵니다.</p>`;
    const W = 320, H = 150, L = 34, R = 10, T = 12, B = 22;
    const fix = (m) => (m < s ? m + 1440 : m);
    const end = Math.max(g.end, ...(cps.map((c) => fix(toMin(c.t)))), g.paceEta ? Math.round(g.paceEta) : 0);
    // Where the current pace takes the line from the last check to the planned end.
    const paceTo = g.cur != null && g.todayLeft > 0 ? (g.paceEta ? [Math.round(g.paceEta), g.todayTarget] : [g.end, g.todayTarget - g.paceShort]) : null;
    const top = Math.max(g.todayTarget, ...cps.map((c) => c.m)) * 1.12;
    const x = (m) => L + ((m - s) / Math.max(1, end - s)) * (W - L - R), y = (v) => T + (1 - v / top) * (H - T - B);
    const pts = [[s, 0], ...cps.map((c) => [fix(toMin(c.t)), c.m])];
    const last = pts[pts.length - 1];
    const nowM = new Date().getHours() * 60 + new Date().getMinutes();
    const ticks = []; for (let h = Math.ceil(s / 120) * 2; h * 60 <= end; h += 2) ticks.push(h * 60);
    return html`<svg viewBox=${`0 0 ${W} ${H}`} className="w-full" role="img"
        aria-label=${`오늘 목표 ${hm(g.todayTarget)} 중 ${hm(g.soFar)}. ${g.paceEta ? `지금 속도면 ${hhmmOf(Math.round(g.paceEta))}쯤 채움.` : g.paceShort ? `지금 속도면 ${hm(g.paceShort)} 부족.` : ""}`}>
      ${[0, g.todayTarget].map((v) => html`<g key=${v}><line x1=${L} x2=${W - R} y1=${y(v)} y2=${y(v)} className=${v ? "stroke-foreground" : "stroke-border"} strokeDasharray=${v ? "4 3" : ""} />
        <text x=${L - 4} y=${y(v) + 3} textAnchor="end" className="fill-muted-foreground text-[9px] font-semibold">${hmShort(v)}</text></g>`)}
      ${ticks.map((t) => html`<text key=${t} x=${x(t)} y=${H - 6} textAnchor="middle" className="fill-muted-foreground text-[9px] font-semibold">${(t / 60) % 24}시</text>`)}
      <line x1=${x(s)} y1=${y(0)} x2=${x(g.end)} y2=${y(g.todayTarget)} className="stroke-muted-foreground" strokeWidth="1.5" strokeDasharray="2 3" />
      ${paceTo && html`<line x1=${x(last[0])} y1=${y(last[1])} x2=${x(paceTo[0])} y2=${y(paceTo[1])} className=${g.paceEta ? "stroke-success" : "stroke-warning"} strokeWidth="2" strokeDasharray="6 4" />`}
      <polyline points=${pts.map(([a, b]) => `${x(a)},${y(b)}`).join(" ")} fill="none" className="stroke-foreground" strokeWidth="2.5" strokeLinejoin="round" />
      ${pts.slice(1).map(([a, b], i) => html`<circle key=${i} cx=${x(a)} cy=${y(b)} r="3.5" className="fill-foreground stroke-background" strokeWidth="1.5" />`)}
      ${fix(nowM) <= end && html`<line x1=${x(fix(nowM))} x2=${x(fix(nowM))} y1=${T} y2=${H - B} className="stroke-destructive" strokeWidth="1.5" />`}
    </svg>
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
      <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-foreground" />수집 확인</span>
      <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dotted border-muted-foreground" />목표 경로</span>
      <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-success" />지금 속도</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-0.5 bg-destructive" />지금</span>
    </div>`;
  }

  // Home: one card with the goal, today's share of it and the next thing to know.
  function GoalCard({ g, onOpen, onSetup }) {
    if (!g) return html`<section aria-labelledby="goalT" className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3.5">
      <div><h2 id="goalT" className="text-sm font-bold">수집 목표</h2><p className="text-xs text-muted-foreground">목표 시간과 마감일을 정하면 하루·시간대별로 모을 양을 계산합니다.</p></div>
      <${Button} id="goalSetup" variant="secondary" size="sm" className="shrink-0" onClick=${onSetup}>목표 정하기<//></section>`;
    const pct = Math.min(1, g.total / g.goal);
    return html`
      <${Card} id="goalCard" aria-labelledby="goalT">
        <button type="button" onClick=${onOpen} aria-haspopup="dialog" className="block w-full px-4 pb-4 pt-4 text-left">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="goalT" className="text-sm font-semibold text-muted-foreground">수집 목표 · ${short(g.deadline)}까지</h2>
            <span className="shrink-0 text-sm font-semibold">분석<${Icon} n="chevron" size=${14} sw=${2.6} className="ml-0.5 inline" /></span>
          </div>
          <p className="mt-0.5 text-2xl font-bold tabular-nums"><span id="goalTotal">${hm(g.total)}</span><span className="text-base font-semibold text-muted-foreground"> / ${hm(g.goal)} · ${Math.round(pct * 100)}%</span></p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true"><div className="h-full rounded-full bg-foreground" style=${{ width: pct * 100 + "%" }} /></div>
          ${g.todayCounts && g.todayTarget > 0 && html`<p id="goalToday" className="mt-3 flex items-baseline justify-between gap-2 rounded-xl bg-background px-3 py-2.5 text-sm">
            <span>오늘 <b className="tabular-nums">${hmShort(g.soFar)}</b><span className="text-muted-foreground"> / ${hmShort(g.todayTarget)}</span></span>
            ${g.todayLeft > 0
              ? g.paceEta != null ? html`<span className="text-muted-foreground">${hhmmOf(Math.round(g.paceEta))}쯤 채움</span>` : g.paceShort ? html`<b className="text-warning">${hmShort(g.paceShort)} 부족</b>` : ""
              : html`<b className="text-success">달성</b>`}</p>`}
          ${g.remain === 0 && html`<p className="mt-3 text-sm font-bold text-success">목표를 채웠습니다.</p>`}
        </button>
      <//>`;
  }

  // The goal analysis answers two questions, each with one verdict line and three numbers: will today's target be
  // reached at the current pace (시간당 수집 now vs. what the rest of today needs), and will the deadline be met.
  // The day-by-day plan stays one tap away.
  function GoalSheet({ g, today, todaySt, tw, cRows, onDay, onCollect, onSettings, onClose }) {
    const Tile = ({ k, v, sub, id }) => html`<div className="min-w-0 rounded-xl bg-card px-3 py-2.5"><dt className="text-xs font-semibold text-muted-foreground">${k}</dt><dd id=${id} className="text-lg font-bold tabular-nums">${v}</dd>${sub && html`<dd className="text-xs text-muted-foreground">${sub}</dd>`}</div>`;
    const Verdict = ({ ok, id, children }) => html`<p id=${id} className=${cn("flex items-center gap-2 text-base font-bold", ok ? "text-success" : "text-warning")}><${Icon} n=${ok ? "check" : "alert"} size=${18} sw=${2.4} />${children}</p>`;
    const rules = [`${short(g.deadline)}${g.endTime ? ` ${g.endTime}` : ""}까지`, g.offDays.length && `${g.offDays.map(short).join(", ")} 제외`].filter(Boolean).join(" · ");
    // Today at the current pace: today's own 시간당 수집, else the usual one.
    const cur = g.cur;
    let today_ = null;
    if (g.todayCounts && g.todayTarget > 0) {
      if (!g.todayLeft) today_ = [true, "오늘 목표 달성"];
      else if (!g.workLeft) today_ = [false, `오늘 근무 끝 · ${hmShort(g.todayLeft)} 남음`];
      else if (cur == null) today_ = [false, `남은 근무에 ${hmShort(g.todayLeft)} 더 모아야 함`];
      else if (g.paceShort === 0) today_ = [true, `지금 속도면 ${hhmmOf(Math.round(g.paceEta))}쯤 채움`];
      else today_ = [false, `지금 속도면 ${hmShort(g.paceShort)} 부족`];
    }
    return html`
      <${Sheet} id="goalSheet" onClose=${onClose} title="수집 목표" desc=${`${hm(g.goal)} · ${rules}`}>
        ${today_ && html`<${SheetSection} id="gsTodayT" title="오늘">
          <${Verdict} id="gsTodayV" ok=${today_[0]}>${today_[1]}<//>
          <dl className="grid grid-cols-3 gap-2">
            <${Tile} id="gsTodayTarget" k="남은 양" v=${g.todayLeft ? hmShort(g.todayLeft) : "0:00"} sub=${`목표 ${hmShort(g.todayTarget)}`} />
            <${Tile} id="gsRate" k="지금 시간당" v=${perHr(cur)} sub=${g.todayRate != null && g.rate != null ? `평소 ${perHr(g.rate)}` : g.todayRate == null ? "평소 값" : ""} />
            <${Tile} id="gsNeedRate" k="필요 시간당" v=${g.todayLeft ? perHr(g.needRate) : "—"} sub=${g.todayLeft && g.workLeft ? `${hhmmOf(g.end)}까지` : ""} />
          </dl>
          <${TodayChart} g=${g} cps=${todaySt.cps || []} w=${tw} />
          <${Button} variant="secondary" className="justify-self-start" onClick=${onCollect}><${Icon} n="plus" size=${16} />수집 확인<//>
        <//>`}

        <${SheetSection} id="gsProjT" title="마감까지">
          ${g.remain === 0 ? html`<${Verdict} id="gsProj" ok=${true}>목표를 채웠습니다<//>`
            : g.projected != null ? html`<${Verdict} id="gsProj" ok=${g.onTrack}>${g.onTrack ? `지금 속도면 ${g.finish ? short(g.finish) + "에 " : ""}달성` : `지금 속도면 ${hmShort(g.goal - g.projected)} 부족`}<//>`
            : html`<p id="gsProj" className="text-sm text-muted-foreground">지난 날 수집이 쌓이면 전망이 나옵니다.</p>`}
          <dl className="grid grid-cols-3 gap-2">
            <${Tile} k="누적" v=${hmShort(g.total)} sub=${`${Math.round(Math.min(1, g.total / g.goal) * 100)}%`} />
            <${Tile} k="남은 양" v=${hmShort(g.remain)} sub=${`${g.n}일`} />
            <${Tile} k="하루 필요" v=${g.perDay != null ? hmShort(Math.round(g.perDay)) : "—"} sub=${g.pace != null ? `최근 ${hmShort(Math.round(g.pace))}` : ""} />
          </dl>
          <details className="group rounded-xl bg-card px-3">
            <summary className="hit flex cursor-pointer list-none items-center justify-between py-3 text-sm font-semibold">날짜별 계획<${Icon} n="chevron" size=${16} className="transition-transform group-open:rotate-90" /></summary>
            <div className="no-swipe overflow-x-auto pb-2" tabIndex="0" aria-label="남은 날 수집 계획">
              <table className="w-full text-sm">
                <caption className="sr-only">마감일까지 날짜별로 모아야 할 수집 시간과 그날까지의 누적</caption>
                <thead><tr className="border-b text-xs text-muted-foreground"><th scope="col" className="py-2 pr-2 text-left font-semibold">날짜</th><th scope="col" className="px-1.5 text-right font-semibold">모을 시간</th><th scope="col" className="pl-1.5 text-right font-semibold">누적</th></tr></thead>
                <tbody id="gsPlan">${g.plan.map((p) => html`<tr key=${p.d} className=${cn("border-b last:border-0", p.off && "text-muted-foreground")}>
                  <th scope="row" className="py-2 pr-2 text-left font-semibold tabular-nums">${p.d === today ? "오늘" : short(p.d)}${p.last && g.endTime ? html`<span className="block text-xs font-normal text-muted-foreground">${g.endTime}까지</span>` : ""}</th>
                  <td className="px-1.5 text-right tabular-nums">${p.off ? p.off : html`<b>${hmShort(p.need)}</b>`}</td>
                  <td className="pl-1.5 text-right tabular-nums">${p.off ? "" : hmShort(p.by)}</td></tr>`)}</tbody>
              </table>
            </div>
          </details>
        <//>
        ${(() => {
          // What each day so far collected, with its speed: the prior hours, every worked day up to today, and the total.
          const rows = (cRows || []).filter((x) => x.d <= today && (x.collect != null || x.work != null));
          if (!rows.length && !g.prior) return "";
          const top = Math.max(1, ...rows.map((x) => x.collect || 0));
          return html`<${SheetSection} id="gsPastT" title="지금까지 날짜별">
            <div className="no-swipe overflow-x-auto" tabIndex="0" aria-label="날짜별 수집 기록">
              <table className="w-full text-sm">
                <caption className="sr-only">날짜별로 모은 수집 시간, 시간당 수집, 효율과 합계</caption>
                <thead><tr className="border-b text-xs text-muted-foreground"><th scope="col" className="py-2 pr-2 text-left font-semibold">날짜</th><th scope="col" className="px-1.5 text-left font-semibold">수집</th><th scope="col" className="px-1.5 text-right font-semibold">시간당</th><th scope="col" className="pl-1.5 text-right font-semibold">효율</th></tr></thead>
                <tbody id="gsPast">
                  ${g.prior > 0 && html`<tr className="border-b text-muted-foreground"><th scope="row" className="py-2 pr-2 text-left font-semibold">이전${g.priorNote ? html`<span className="block text-xs font-normal">${g.priorNote}</span>` : ""}</th><td className="px-1.5 tabular-nums">${hmShort(g.prior)}</td><td className="px-1.5 text-right">—</td><td className="pl-1.5 text-right">—</td></tr>`}
                  ${rows.map((x) => html`<tr key=${x.d} className="border-b">
                    <th scope="row" className="py-1 pr-2 text-left font-semibold tabular-nums"><button type="button" className="hit -mx-1 rounded px-1 py-1.5 underline-offset-4 hover:underline" onClick=${() => onDay(x.d)}>${x.d === today ? "오늘" : short(x.d)}</button></th>
                    <td className="w-1/2 px-1.5"><span className="flex items-center gap-2"><b className="w-11 shrink-0 tabular-nums">${x.collect != null ? hmShort(x.collect) : "—"}</b><span aria-hidden="true" className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full bg-brand" style=${{ width: ((x.collect || 0) / top) * 100 + "%" }} /></span></span></td>
                    <td className="px-1.5 text-right tabular-nums">${perHr(x.rate)}</td>
                    <td className="pl-1.5 text-right tabular-nums">${pctStr(x.eff)}</td></tr>`)}
                  <tr className="font-bold"><th scope="row" className="py-2.5 pr-2 text-left">합계</th><td className="px-1.5 tabular-nums">${hmShort(g.total)}</td><td className="px-1.5 text-right tabular-nums">${perHr(sumStats(rows).rate)}</td><td className="pl-1.5 text-right tabular-nums">${pctStr(sumStats(rows).eff)}</td></tr>
                </tbody>
              </table>
            </div>
          <//>`;
        })()}
        <p className="pb-1 text-xs text-muted-foreground">시간당 = 수집 ÷ 근무(이슈 포함). 효율(수집 ÷ 순수 업무)과는 다릅니다.</p>
        <div className="pb-2"><${Button} variant="ghost" className="-ml-2" onClick=${onSettings}><${Icon} n="settings" size=${16} />목표 바꾸기<//></div>
      <//>`;
  }
