  // 하루 막대: the day on one time axis — the shift, breaks, issues that stopped work (진한) and slowed it (옅은),
  // receipts, notes and scope changes as marks, and now. A picture of the list below it, so screen readers get the
  // one-line summary and the list.
  function DayStrip({ w, receipts, issues, notes, changes, isToday }) {
    const nowM = nowMin(), S = toMin(w.start);
    const times = [...receipts.map((r) => r.time), ...issues.map((x) => x.time), ...notes.map((n) => n.t), ...changes.map((c) => c.time)].map(toMin).filter((v) => v != null);
    if (S == null && !times.length) return null;
    let E = w.end ? toMin(w.end) : isToday && S != null ? nowM : null;
    if (E != null && S != null && E < S) E += 1440;
    const lo = Math.floor((Math.min(S ?? 1440, ...times) - 30) / 60) * 60, hi = Math.max(lo + 240, Math.ceil((Math.max(E ?? 0, ...times) + 30) / 60) * 60);
    const x = (m) => `${((Math.min(hi, Math.max(lo, m)) - lo) / (hi - lo)) * 100}%`, wd = (a, b) => `${((Math.min(hi, b) - Math.max(lo, a)) / (hi - lo)) * 100}%`;
    const span = (it) => { const a = toMin(it.time); if (a == null) return null; let b = it.endTime ? toMin(it.endTime) : isToday ? nowM : a + 5; if (b < a) b += 1440; return [a, Math.max(b, a + 3)]; };
    // A label every hour while it fits (up to 12 hours on the strip), every 2–3 hours on longer days; a hairline every hour either way.
    const step = hi - lo > 1080 ? 180 : hi - lo > 720 ? 120 : 60, ticks = [], hours = [];
    for (let m = lo; m <= hi; m += 60) hours.push(m);
    for (let m = lo; m <= hi; m += step) ticks.push(m);
    const blk = issues.filter((i) => i.blocking !== false).map(span).filter(Boolean), slow = issues.filter((i) => i.blocking === false).map(span).filter(Boolean);
    const lane = "relative h-3 overflow-hidden rounded-full bg-secondary";
    const label = `${w.start ? `근무 ${w.start}~${w.end || (isToday ? "지금" : "")}` : "근무 기록 없음"}, 휴게 ${(w.breaks || []).length}번, 작업 멈춤 이슈 ${blk.length}건, 작업 느려짐 이슈 ${slow.length}건, 영수증 ${receipts.length}건`;
    // Point at any moment (mouse, finger, ← →) to read what was going on then: work state, breaks, issues, and
    // receipts · 현장 메모 · 범위 변경 within 15 minutes.
    const sc = useScrub(lo, hi, 15);
    const hhmm = (m) => `${pad2(Math.floor(((m % 1440) + 1440) % 1440 / 60))}:${pad2(((m % 60) + 60) % 60)}`;
    const tip = (() => {
      const m = sc.at; if (m == null) return null;
      const near = (t) => { const v = toMin(t); return v != null && Math.abs(v - m) <= 15; };
      const rows = [];
      const brk = (w.breaks || []).find((b) => { const a = toMin(b.s), e = b.e ? toMin(b.e) : isToday ? nowM : null; return a != null && e != null && m >= a && m <= e; });
      if (S == null) rows.push("근무 기록 없음");
      else if (m < S) rows.push(`출근 전 · ${w.start} 출근`);
      else if (E != null && m > E) rows.push(w.end ? `퇴근 후 · ${w.end} 퇴근` : "지금 이후");
      else if (brk) rows.push(["휴게", `${brk.s}–${brk.e || "지금"}${brk.plan ? " (예약)" : ""}`]);
      else rows.push(["근무 중", `${w.start} 출근부터 ${hm(m - S)}`]);
      issues.forEach((it) => { const sp = span(it); if (sp && m >= sp[0] && m <= sp[1]) rows.push([it.blocking === false ? "작업 느려짐 이슈" : "작업 멈춤 이슈", `${it.time}–${it.endTime || "진행 중"} · ${one(it.text || it.kind || "", 60)}`]); });
      receipts.filter((r) => near(r.time)).forEach((r) => rows.push(["영수증", `${r.time} · ${r.vendor || r.category} · ${money(r.cents)}`]));
      notes.filter((n) => near(n.t)).forEach((n) => rows.push(["현장 메모", `${n.t} · ${one(n.text, 60)}`]));
      changes.filter((c) => near(c.time)).forEach((c) => rows.push(["범위", `${c.time} · ${changeTitle(c)} (${c.status})`]));
      return { head: hhmm(m), rows };
    })();
    return html`<div id="dayStrip" role="group" aria-label=${"하루 막대: " + label + ". 좌우 화살표로 시각별 내용 보기"} aria-describedby=${tip ? "dayTip" : undefined} className="grid gap-2 border-t px-4 pb-3 pt-4">
      <div ...${sc.props} className="no-swipe relative grid cursor-crosshair touch-pan-y gap-2 rounded focus-visible:outline-offset-4">
        <${ScrubTip} id="dayTip" pct=${sc.pct} head=${tip?.head} rows=${tip?.rows || []} />
        ${sc.pct != null && html`<span aria-hidden="true" className="pointer-events-none absolute -bottom-1 -top-1 z-10 w-px bg-foreground" style=${{ left: sc.pct + "%" }} />`}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-[5]">${hours.map((m) => html`<span key=${m} className=${cn("absolute inset-y-0 w-px", (m - lo) % step === 0 ? "bg-foreground/25" : "bg-foreground/10")} style=${{ left: x(m) }} />`)}</span>
        <div className=${lane}>
          ${S != null && E != null && html`<span className="tl-bar absolute inset-y-0 rounded-full bg-primary/85" style=${{ left: x(S), width: wd(S, E) }} />`}
          ${(w.breaks || []).map((b, i) => { const a = toMin(b.s), e = b.e ? toMin(b.e) : isToday ? nowM : null; return a != null && e != null && html`<span key=${i} className=${cn("absolute inset-y-0 bg-background/85", b.plan && "opacity-70")} style=${{ left: x(a), width: wd(a, e) }} />`; })}
          ${blk.map(([a, b], i) => html`<span key=${i} className="tl-bar absolute inset-y-0 bg-warning" style=${{ left: x(a), width: wd(a, b) }} />`)}
        </div>
        ${slow.length > 0 && html`<div className=${lane}>${slow.map(([a, b], i) => html`<span key=${i} className="tl-bar absolute inset-y-0 rounded-full bg-warning/40 stripes" style=${{ left: x(a), width: wd(a, b) }} />`)}</div>`}
        <div className="relative h-3">
          ${receipts.map((r) => toMin(r.time) != null && html`<span key=${r.id} className="absolute top-0.5 h-2 w-2 -translate-x-1/2 rounded-full bg-brand ring-2 ring-card" style=${{ left: x(toMin(r.time)) }} />`)}
          ${notes.map((n, i) => toMin(n.t) != null && html`<span key=${"n" + i} className="absolute top-0.5 h-2 w-2 -translate-x-1/2 rotate-45 bg-foreground ring-2 ring-card" style=${{ left: x(toMin(n.t)) }} />`)}
          ${changes.map((c) => toMin(c.time) != null && html`<span key=${c.id} className="absolute top-0.5 h-2 w-2 -translate-x-1/2 rotate-45 bg-scope ring-2 ring-card" style=${{ left: x(toMin(c.time)) }} />`)}
        </div>
        ${isToday && nowM >= lo && nowM <= hi && html`<span className="absolute -bottom-0.5 -top-0.5 w-0.5 rounded-full bg-destructive" style=${{ left: x(nowM) }} />`}
      </div>
      <div className="relative h-4 text-[0.6875rem] tabular-nums text-muted-foreground">${ticks.map((m) => html`<span key=${m} className="absolute -translate-x-1/2" style=${{ left: x(m) }}>${(m / 60) % 24}시</span>`)}</div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-3 rounded-full bg-primary/85" />근무</span>
        ${(w.breaks || []).length > 0 && html`<span className="inline-flex items-center gap-1"><span className="h-2 w-3 rounded-full border bg-background" />휴게</span>`}
        ${blk.length > 0 && html`<span className="inline-flex items-center gap-1"><span className="h-2 w-3 rounded-full bg-warning" />작업 멈춤 이슈</span>`}
        ${slow.length > 0 && html`<span className="inline-flex items-center gap-1"><span className="stripes h-2 w-3 rounded-full bg-warning/40" />작업 느려짐 이슈</span>`}
        ${receipts.length > 0 && html`<span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-brand" />영수증</span>`}
        ${isToday && nowM >= lo && nowM <= hi && html`<span className="inline-flex items-center gap-1"><span className="h-2.5 w-0.5 rounded-full bg-destructive" />지금</span>`}
      </p>
    </div>`;
  }

  // 타임라인: the day's records in time order, grouped by hour under quiet headers (오전 8시 · 3건), with the day strip
  // on top and issues still open from earlier days first.
  function DayTimeline({ w, isToday, receipts, issues, changes = [], notes = [], carried = [], issueMap, onReceipt, onIssue, onChange, onNote, fresh, onAddIssue, onAddMore, moneyPanel }) {
    // Folded = header only (counts); unfolded = the whole day in time order.
    const [open, setOpen] = useOpen("timeline2", true);
    const act = React.useContext(IssueCtx);
    // 수집 범위 변경 without a time lead the day (they are about the whole day's work); the rest go in time order.
    const every = [...receipts.map((r) => ({ k: "r", t: r.time, x: r })), ...issues.map((i) => ({ k: "i", t: i.time, x: i })), ...changes.map((c) => ({ k: "c", t: c.time || "00:00", x: c })), ...notes.map((n, i) => ({ k: "n", t: n.t, x: { ...n, i } }))]
      .sort((a, b) => (a.t || "99").localeCompare(b.t || "99"));
    // 보기 필터: 종류 · 이슈 상태 · 이슈 분류 (상태·분류를 고르면 이슈만 남습니다).
    const flt = useFilter("timeline");
    const TYPE = { r: "영수증", i: "이슈", n: "현장 메모", c: "범위 변경" };
    const stOf = (e) => (e.k === "i" ? (issueSpan(e.x).open ? "진행 중" : "해결") : "");
    const markOf = (e) => (e.x.star ? "중요" : "");
    const fits = (e, skip) => (skip === "type" || flt.pass("type", TYPE[e.k])) && (skip === "st" || flt.pass("st", stOf(e))) && (skip === "kind" || flt.pass("kind", e.k === "i" ? e.x.kind : "")) && (skip === "mark" || flt.pass("mark", markOf(e)));
    const withCarried = [...every, ...carried.map((x) => ({ k: "i", t: "", x, carried: true }))];
    // counts on each chip: what that chip would add given the other groups' choices
    const cnt = (g, pred) => withCarried.filter((e) => fits(e, g) && pred(e)).length;
    // 이슈 상태 · 분류 chips only once 이슈 is picked: one row reads as one question at a time (critique F26).
    const issueOn = (flt.f.type || []).includes("이슈") || (flt.f.st || []).length > 0 || (flt.f.kind || []).length > 0;
    const fgroups = [
      { key: "mark", label: "표시", options: [{ k: "중요", n: cnt("mark", (e) => !!e.x.star), all: withCarried.filter((e) => e.x.star).length }] },
      { key: "type", label: "종류", options: ["영수증", "이슈", "현장 메모", "범위 변경"].map((k) => ({ k, n: cnt("type", (e) => TYPE[e.k] === k), all: withCarried.filter((e) => TYPE[e.k] === k).length })) },
      { key: "st", label: "이슈 상태", options: !issueOn ? [] : ["진행 중", "해결"].map((k) => ({ k, n: cnt("st", (e) => stOf(e) === k), all: withCarried.filter((e) => stOf(e) === k).length })) },
      { key: "kind", label: "이슈 분류", options: !issueOn ? [] : [...new Set(withCarried.filter((e) => e.k === "i").map((e) => e.x.kind))].map((k) => ({ k, n: cnt("kind", (e) => e.k === "i" && e.x.kind === k) })) },
    ];
    // 경비 보기: only 영수증 picked (nothing else) → the receipts grouped with their sums, 분류·결제자 filters, 직접 입력.
    const moneyMode = !!moneyPanel && (flt.f.type || []).length === 1 && flt.f.type[0] === "영수증" && !["st", "kind", "mark"].some((k) => (flt.f[k] || []).length);
    const all = every.filter((e) => fits(e));
    const carriedShown = carried.filter((x) => fits({ k: "i", x }));
    const desc = [changes.length && `범위 변경 ${changes.length}`, notes.length && `현장 메모 ${notes.length}`, receipts.length && `영수증 ${receipts.length}`, issues.length && `이슈 ${issues.length}`, carried.length && `이어지는 이슈 ${carried.length}`].filter(Boolean).join(" · ");
    const hourOf = (e) => (e.k === "c" && !e.x.time ? "day" : e.t ? e.t.slice(0, 2) : "none");
    const groups = []; for (const e of all) { const h = hourOf(e), g = groups[groups.length - 1]; if (g && g.h === h) g.items.push(e); else groups.push({ h, items: [e] }); }
    const head = (h) => h === "day" ? "하루 전체" : h === "none" ? "시각 없음" : (() => { const n = Number(h); return `${n}시`; })();
    const row = ({ k, x }) => k === "n" ? html`<li key=${"n" + x.i} className="tl-in"><${NoteRow} n=${x} receipts=${receipts} issueMap=${issueMap} onOpen=${() => onNote(x.i)} /></li>` : k === "c" ? html`<li key=${"c" + x.id} className="tl-in"><${ChangeRow} c=${x} onOpen=${onChange} time /></li>` : k === "r"
      ? html`<li key=${"r" + x.id} className="tl-in"><${ListRow} className=${cn("ti", fresh.has(x.id) && "flash")} onClick=${() => onReceipt(x)}
          lead=${html`<span className="w-11 shrink-0 text-xs font-medium tabular-nums text-muted-foreground">${x.time || "—"}</span><${CatMark} cat=${x.category} small />`}
          title=${x.vendor} meta=${[isFree(x) ? x.category : x.category + " · 한도 밖", x.arrive && `${x.arrive} 도착`, x.people && x.people + "명", x.paper && "종이", x.note, x.flag && "현장 메모 있음", byOther(act, x), x.ask && "고쳐 달라는 요청 있음"].filter(Boolean).join(" · ")} value=${money(x.cents)} /></li>`
      : html`<li key=${"i" + x.id} className="tl-in"><${IssueRow} x=${x} onOpen=${onIssue} time /></li>`;
    return html`
      <${Fold} id="tlCard" title="타임라인" desc=${desc || "영수증과 이슈가 시간순으로 쌓입니다"} open=${open} onToggle=${setOpen}
        action=${(onAddIssue || onAddMore) && html`<div className="flex items-center gap-1">
          ${onAddIssue && html`<${Button} id="tlAddIssue" variant="secondary" size="sm" aria-haspopup="dialog" onClick=${onAddIssue}><${Icon} n="flag" size=${16} />이슈<//>`}
          ${onAddMore && html`<${Button} id="tlAddMore" variant="ghost" size="icon-sm" className="wide-only" aria-haspopup="dialog" aria-label="이 날 기록 더하기: 현장 메모·범위 변경·영수증" title="현장 메모·범위 변경·영수증" onClick=${onAddMore}><${Icon} n="plus" size=${20} /><//>`}</div>`}>
        <${DayStrip} w=${w} receipts=${receipts} issues=${issues} notes=${notes} changes=${changes} isToday=${isToday} />
        ${(withCarried.length > 1 || moneyMode) && html`<div className="px-4"><${FilterBar} id="tlFilter" label="타임라인 보기 필터" groups=${fgroups} flt=${flt} shown=${all.length + carriedShown.length} total=${withCarried.length} /></div>`}
        ${moneyMode ? moneyPanel : html`${carriedShown.length > 0 && html`<div className="border-t bg-warning-container/50">
          <${Eyebrow} className="px-4 pt-3">전날부터 이어지는 이슈<//>
          <ul>${carriedShown.map((x) => html`<li key=${"c" + x.id}><${IssueRow} x=${x} withDate onOpen=${onIssue} /></li>`)}</ul>
        </div>`}
        ${!all.length
          ? (!carriedShown.length && (flt.on && withCarried.length ? html`<p id="tlNone" className="mx-4 mb-4 flex items-center justify-between gap-2 rounded-xl bg-background px-4 py-3 text-sm text-muted-foreground">고른 조건에 맞는 기록이 없습니다<button type="button" className="min-h-11 font-semibold text-foreground underline underline-offset-4" onClick=${flt.clear}>필터 지우기</button></p>` : html`<${Empty}>기록 없음${onAddIssue ? html`<span className="mt-1 block text-xs">위의 ‘이슈’나 아래 ＋로 이 날 기록을 남길 수 있습니다</span>` : ""}<//>`))
          : html`<div id="timeline" className="border-t">${groups.map((g, gi) => html`<section key=${g.h + gi} aria-label=${`${head(g.h)} · ${g.items.length}건`} className="tl-group">
              ${(g.items.length > 1 || !/^\d/.test(g.h)) && html`<h3 className="flex items-center gap-2 bg-background/60 px-4 py-2 text-xs font-medium text-muted-foreground"><span>${head(g.h)}</span><span className="h-px flex-1 bg-border" /><span className="tabular-nums">${g.items.length}</span></h3>`}
              <ul className="divide-y">${g.items.map(row)}</ul>
            </section>`)}</div>`}`}
      <//>`;
  }

  // Display preferences belong to this viewer and this device, so they live in localStorage, not in the shared trip.
  const readPrefs = () => { try { return JSON.parse(localStorage.getItem("a11y") || "{}") || {}; } catch { return {}; } };

  function applyPrefs(p) {
    const d = document.documentElement.dataset;
    if (p.fs) d.fs = p.fs; else delete d.fs;
    if (p.contrast) d.contrast = "high"; else delete d.contrast;
    if (p.motion) d.motion = "reduce"; else delete d.motion;
  }

  const FS = [["", "보통"], ["lg", "크게"], ["xl", "아주 크게"]];

  // 도움말 · 화면 설정: always the same ? button in the header (KWCAG 2.2 찾기 쉬운 도움 정보).
  // 이 기기 화면: 글자 크기 · 고대비 · 움직임 줄이기. Applies at once and stays on this phone only (localStorage);
  // lives at the top of 설정 (critique F20), not in 도움말.
  function DisplayPrefs() {
    const [p, setP] = useState(readPrefs);
    const upd = (patch) => { const n = { ...p, ...patch }; setP(n); applyPrefs(n); try { localStorage.setItem("a11y", JSON.stringify(n)); } catch {} };
    return html`
        <section id="setSecDisplay" className="col-span-2 grid scroll-mt-4 gap-3" aria-labelledby="hFs">
          <div><h3 id="hFs" className="text-base font-bold">이 기기 화면</h3><p className="text-sm text-muted-foreground">이 휴대폰에만 · 누르면 바로 바뀌고 [저장]과 상관없습니다</p></div>
          <${Segmented} id="fsSeg" className="flex" label="글자 크기" value=${(FS.find(([k]) => k === (p.fs || "")) || FS[0])[1]} options=${FS.map(([, l]) => l)}
            onChange=${(l) => upd({ fs: FS.find(([, x]) => x === l)[0] })} />
          <${SwitchRow} id="prefContrast" on=${p.contrast} onChange=${(v) => upd({ contrast: v })} title="고대비" sub="글자와 테두리를 진하게" />
          <${SwitchRow} id="prefMotion" on=${p.motion} onChange=${(v) => upd({ motion: v })} title="움직임 줄이기" sub="밀려 들어오는 효과 대신 짧게 나타나기" />
        </section>`;
  }

  // 도움말: how to move around, and what the numbers mean.
  // 팀원's first visit: the four things they do here, each named as the control they will press. Shown once.
  // Everyday words people search with, per category: "택시" found nothing while every ride was saved as Uber (a tester).
  const CAT_WORDS = { 교통: "택시 차 차비 교통비 우버 리프트 이동", 식비: "밥 식사 아침 점심 저녁 커피 카페 음식", 숙박: "호텔 숙소 방", 기타: "" };

  // 확인할 것 (PM review: a teammate's fix request showed only on that receipt, so the lead never saw it):
  // every open request, oldest first, each opening its receipt.
  function ToCheck({ asks, nameOf, onOpen }) {
    if (!asks.length) return null;
    return html`<section id="toCheck" aria-labelledby="toCheckT" className="grid gap-2 rounded-2xl bg-warning-container px-4 py-3 text-warning-on">
      <h2 id="toCheckT" className="flex items-center gap-2 text-sm font-semibold"><${Icon} n="flag" size=${16} />확인할 것 ${asks.length}건</h2>
      <ul className="grid">${asks.map((r) => html`<li key=${r.id}><button type="button" id=${"toCheck-" + r.id} onClick=${() => onOpen(r)} aria-haspopup="dialog"
        className="flex min-h-11 w-full items-center gap-3 rounded-lg text-left text-sm hover:bg-[hsl(var(--foreground)/0.05)]">
        <span className="min-w-0 flex-1"><span className="block truncate"><b className="font-semibold">${nameOf(r.ask.by)}</b> · ${short(r.date)} ${r.vendor || "영수증"} ${money(r.cents)}${r.ask.cents && r.ask.cents !== r.cents ? ` → ${money(r.ask.cents)}` : ""}</span>
          ${r.ask.text && html`<span className="block truncate opacity-80">${r.ask.text}</span>`}</span>
        <${Icon} n="chevron" size=${15} className="shrink-0 opacity-60" /></button></li>`)}</ul>
    </section>`;
  }

  // 아침 확인 (v65): the morning after, the lead sees the last unsent daily report — drafted at 퇴근 — and opens it to
  // read, change with Claude, and send. Gone once it is copied or shared (sentAt).
  function MorningReport({ d, rep, onOpen }) {
    return html`<section id="morningReport" aria-labelledby="morningReportT" className="grid gap-2 rounded-2xl border border-[hsl(var(--brand)/0.35)] bg-[hsl(var(--brand)/0.07)] px-4 py-3">
      <h2 id="morningReportT" className="flex items-center gap-2 text-sm font-semibold"><${Icon} n="sparkles" size=${16} />${short(d)} 일일 보고 · 보내기 전 확인</h2>
      <p className="text-sm text-muted-foreground">${rep.source === "claude" ? "퇴근할 때 Claude가 초안을 써 두었습니다." : "퇴근할 때 기록으로 초안을 만들어 두었습니다."} 읽어 보고 고친 뒤 보내세요.</p>
      <${Button} id="morningOpen" className="justify-self-start" onClick=${onOpen}><${Icon} n="pen" size=${17} />확인하고 고치기<//>
    </section>`;
  }

  function TeamWelcome({ name, onDismiss, onHelp }) {
    const steps = [["receipt", "영수증", "＋ › 영수증 촬영 (사진이면 알아서 채움)"],
      ["flag", "막힌 일", "＋ › 이슈 남기기, 풀리면 ‘해결’"],
      ["chart", "수집", "＋ › 수집 확인에 모은 시간"],
      ["clock", "출퇴근·휴게", "아래 막대 (팀이 같이 씀)"]];
    return html`<section id="teamWelcome" aria-labelledby="twT" className="grid gap-3 rounded-2xl bg-tonal px-4 py-4 text-tonal-foreground">
      ${/* The dismiss sits in the title row: on a short phone with big text the card's foot is under the dock. */""}
      <div className="flex items-start justify-between gap-3"><h2 id="twT" className="text-lg font-bold">${name ? name + "님, " : ""}이렇게 쓰면 됩니다</h2>
        <${Button} id="twOk" size="sm" className="shrink-0" onClick=${onDismiss}>알겠어요<//></div>
      <ol className="grid gap-3">${steps.map(([icon, k, v]) => html`<li key=${k} className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-card text-foreground"><${Icon} n=${icon} size=${17} /></span>
        <span className="min-w-0 pt-1 text-sm leading-5"><b className="font-semibold">${k}</b> · ${v}</span></li>`)}</ol>
      <p className="text-xs leading-5 opacity-90">내 기록은 내가 고치고, 남의 기록은 볼 수 있습니다. 설정·보고서는 팀장 몫. <button id="twHelp" type="button" className="hit font-semibold underline underline-offset-4" onClick=${onHelp}>도움말</button></p>
    </section>`;
  }

  function HelpSheet({ onClose, lead = true }) {
    return html`
      <${Sheet} id="helpSheet" onClose=${onClose} title="도움말" desc=${`글자 크기·고대비는 ${lead ? "출장 설정" : "설정"}(톱니바퀴) 맨 아래에 있습니다`}>
        <section className="grid gap-2 text-sm" aria-labelledby="hUse">
          <h3 id="hUse" className="text-base font-bold">빠르게</h3>
          ${/* Plain rows in one list: the gesture on the left, what it does on the right (critique F26: no icons that only half fit). */""}
          <dl className="divide-y overflow-hidden rounded-xl bg-card">
            ${[["＋ (아래 막대)", lead ? "영수증·이슈·현장 메모·수집 확인·중간 보고" : "영수증·이슈·현장 메모·수집 확인"], ["본문 밀기", "다음 화면"], ["날짜 줄 밀기", "다른 날"], ["⌘K · /", "검색 (초성도)"], ["C · I", "수집 확인 · 이슈 (키보드)"], ["칩", "원하는 것만 보기"], ["되돌리기", "지운 기록 살리기"]].map(([k, v]) => html`
              <div key=${k} className="flex min-h-12 items-center gap-3 px-4 py-3"><dt className="w-28 shrink-0 font-semibold">${k}</dt><dd className="min-w-0 text-muted-foreground">${v}</dd></div>`)}
          </dl>
        </section>
        <details className="group rounded-xl bg-card px-4 py-3 text-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold">키보드 · 접근성<${Icon} n="chevron" size=${16} className="shrink-0 transition-transform group-open:rotate-90" /></summary>
          <ul className="mt-2 grid list-disc gap-1 pl-5 text-muted-foreground">
            <li>Tab 이동 · Enter 실행 · Esc 닫기 · 첫 Tab은 '본문 바로가기'</li>
            <li>KWCAG 2.2 기준: 대비 4.5:1, 키보드로 모든 기능, 색만으로 상태를 나타내지 않음</li>
            <li>밀기·끌기는 모두 버튼으로도</li>
          </ul>
        </details>
        <section className="grid gap-2 text-sm" aria-labelledby="hTerms">
          <h3 id="hTerms" className="text-base font-bold">숫자 읽는 법</h3>
          <p className="text-muted-foreground">근무에서 이슈로 멈춘 시간을 빼면 실제 일한 시간, 수집 ÷ 실제 일한 시간이 수집률입니다. 화면의 <span className="font-semibold">뜻</span>을 누르면 그 자리에서 볼 수 있습니다.</p>
          <dl className="divide-y overflow-hidden rounded-xl bg-card">${GLOSSARY.map(([k, v]) => html`<div key=${k} className="grid gap-1 px-4 py-3"><dt className="font-semibold">${k}</dt><dd className="text-muted-foreground">${v}</dd></div>`)}</dl>
        </section>
      <//>`;
  }

  // + in the bottom dock: every way to add a record, as large thumb-sized rows. 출근·휴게·퇴근 are not repeated here;
  // they are the dock's own buttons (critique F15).
  const NoRead = () => html`<p className="noRead flex items-start gap-2 text-sm text-muted-foreground"><${Icon} n="alert" size=${16} className="mt-0.5 shrink-0" />이 화면에서는 영수증 자동 읽기를 쓸 수 없어, 올리면 직접 입력으로 이어집니다.</p>`;
  function QuickSheet({ onClose, onFiles, onIssue, onChange, onNote, onManual, onMail, onCollect, onInterim, noRead }) {
    const pick = (fs) => { onClose(); onFiles(fs); };
    // Titles say what each row does; only a time ("지금 15:00") is worth a second line.
    const body = (icon, tone, title, meta) => html`<${RowBody} lead=${html`<${Mark} icon=${icon} tone=${tone} />`} title=${title} meta=${/\d{1,2}:\d{2}/.test(String(meta || "")) ? meta : null} />`;
    const file = (id, props, row) => html`<li><label className=${cn(ROW, "relative cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:-outline-offset-[3px] focus-within:outline-[hsl(var(--ring))]")}>${row}<input id=${id} type="file" ...${props} className="absolute inset-0 cursor-pointer opacity-0" onChange=${(e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) pick(fs); }} /></label></li>`;
    const act = (id, fn, row) => html`<li><button id=${id} type="button" className=${ROW} onClick=${() => { onClose(); fn(); }}>${row}</button></li>`;
    return html`
      <${Sheet} id="quickSheet" onClose=${onClose} title="기록하기">
        <div className="grid gap-3">
          <h3 className="text-base font-bold">영수증</h3>
          ${noRead && html`<${NoRead} />`}
          <${DropZone} id="dropQuick" className="wide-only" onFiles=${pick} />
          <${Group}><ul className="divide-y">
            ${file("upCam", { accept: "image/*", capture: "environment", "aria-label": "영수증 촬영" }, body("camera", "text-foreground", "영수증 촬영", "카메라로 바로 찍기"))}
            ${file("upFile", { accept: "image/*,application/pdf", multiple: true, "aria-label": "영수증 사진 또는 PDF 올리기" }, body("image", "text-foreground", "사진·PDF에서 고르기", "여러 장 한 번에 · Uber PDF 가능"))}
            ${onMail && act("mailQuick", onMail, body("mail", "text-foreground", "메일에서 가져오기", "Gmail의 Uber 영수증 · 확인 후 넣기"))}
            ${act("manualQuick", onManual, body("pen", "text-foreground", "영수증 직접 입력", "종이 영수증·현금"))}
          </ul><//>
          <h3 className="mt-3 text-base font-bold">현장</h3>
          <${Group}><ul className="divide-y">
            ${act("issueBtn", onIssue, body("flag", "text-foreground", "이슈 남기기", "한 줄 + 사진 · 시작·끝 시각"))}
            ${onNote && act("noteBtn", onNote, body("note", "text-foreground", "현장 메모 남기기", "평소와 다른 일 · 관련 영수증 연결"))}
            ${onCollect && act("collectQuick", onCollect, body("chart", "text-foreground", "수집 확인", "지금까지 모은 양 · 수집률"))}
            ${onChange && act("changeBtn", onChange, body("layers", "text-foreground", "수집 범위 변경", "시나리오 추가·제외 · 길이 변경 · 고객 요청"))}
          </ul><//>
          ${onInterim && html`<h3 className="mt-3 text-base font-bold">보고</h3>
          <${Group}><ul className="divide-y">${act("interimQuick", onInterim, body("share", "text-foreground", "중간 보고 보내기", "지금까지의 수집·이슈"))}</ul><//>`}
        </div>
      <//>`;
  }

  // Four big targets for what people add during the day.
  function Shortcuts({ onFiles, onIssue, onCollect, onInterim }) {
    const tile = "lift relative flex min-h-[3.75rem] flex-col items-center justify-center gap-1 rounded-2xl bg-card px-1 py-3 text-center text-xs font-medium transition-colors hover:bg-accent active:bg-accent";
    const file = (id, label, icon, props) => html`<li><label className=${cn(tile, "cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[hsl(var(--ring))]")}>
      <${Icon} n=${icon} size=${20} sw=${1.9} /><span aria-hidden="true">${label}</span>
      <input id=${id} type="file" ...${props} className="absolute inset-0 cursor-pointer opacity-0" onChange=${(e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) onFiles(fs); }} /></label></li>`;
    return html`
      <section aria-labelledby="scT">
        <h2 id="scT" className="sr-only">바로 기록하기</h2>
        <ul className=${cn("grid gap-2", onInterim ? "grid-cols-4" : "grid-cols-3")}>
          ${file("scCam", "영수증 촬영", "camera", { accept: "image/*", capture: "environment", "aria-label": "영수증 촬영" })}
          <li><button id="issueTab" type="button" aria-haspopup="dialog" onClick=${onIssue} className=${cn(tile, "w-full")}><${Icon} n="flag" size=${20} sw=${1.9} />이슈</button></li>
          <li><button id="scCollect" type="button" aria-haspopup="dialog" onClick=${onCollect} className=${cn(tile, "w-full")}><${Icon} n="chart" size=${20} sw=${1.9} />수집 확인</button></li>
          ${onInterim && html`<li><button id="toInterim" type="button" aria-haspopup="dialog" onClick=${onInterim} className=${cn(tile, "w-full")}><${Icon} n="share" size=${20} sw=${1.9} />중간 보고</button></li>`}
        </ul>
      </section>`;
  }

  // Home → the other tabs: one row per tab with where that part of the day stands, so the next step is one tap.
  // 오늘 한눈에: one card for the day, a row per tab in swipe order (활동 → 경비 → 분석) plus the mail pipeline. Each
  // row carries that tab's key number and opens it, so the home page is the table of contents of the other tabs
  // instead of a second copy of them. Collection is entered from its row (＋) without leaving home.
  function FlowCard({ date, isToday, receipts, issues, carried, changes, notes = [], lim, free, total, s, onTab, mail, onMail, onCollect, onWork }) {
    const open = issues.filter((x) => issueSpan(x).open).length + carried.length;
    // 수집률·이슈 시간은 지표이지 문제가 아니라 중립색(경고색은 한도 초과·누락·실패 같은 실제 문제에만).
    const effTone = s.eff == null ? "text-muted-foreground" : "text-foreground";
    const bar = (v, tone) => html`<span aria-hidden="true" className="mt-2 block h-1 w-full max-w-[12rem] overflow-hidden rounded-full bg-secondary"><span className=${cn("block h-full rounded-full", tone)} style=${{ width: Math.min(100, v * 100) + "%" }} /></span>`;
    const rows = [
      { k: "act", icon: "list", title: "타임라인", meta: [issues.length + carried.length ? `이슈 ${issues.length + carried.length}건${open ? ` · 진행 중 ${open}` : " · 모두 해결"}` : "이슈 없음", notes.length && `현장 메모 ${notes.length}건`, changes.length && `범위 변경 ${changes.length}건`].filter(Boolean).join(" · "),
        value: html`<span id="kIssue" className=${s.issue ? "text-foreground" : "text-muted-foreground"}>${hm(s.issue)}</span>`, sub: "이슈로 멈춤", say: `이슈로 멈춘 시간 ${hm(s.issue)}` },
      { k: "money", icon: "wallet", title: "경비", meta: receipts.length ? `영수증 ${receipts.length}건 · 모두 ${money(total)}` : "영수증 없음",
        value: html`<span id="kMoney" className=${lim && free > lim ? "text-destructive" : ""}>${money(free)}</span>`, sub: lim ? `한도 ${money(lim)}` : "한도 없음",
        extra: lim ? bar(free / lim, free > lim ? "bg-destructive stripes" : free >= lim * 0.8 ? "bg-warning" : "bg-primary") : null, say: `한도 안 경비 ${money(free)}${lim ? ` / ${money(lim)}` : ""}` },
      { k: "analysis", icon: "chart", title: "수집·수집률", meta: s.collect != null ? `수집 ${hm(s.collect)}${s.asOf ? ` · ${s.asOf} 확인` : ""}` : "수집 입력 전",
        value: html`<span id="kEff" className=${effTone}>${pctStr(s.eff)}</span>`, sub: s.asOf ? `${s.asOf}까지 수집률` : isToday ? "오늘 수집률" : "그날 수집률", extra: s.eff != null ? bar(s.eff, "bg-primary") : null,
        say: `수집 ${s.collect != null ? hm(s.collect) : "입력 안 함"}, 수집률 ${pctStr(s.eff)}` },
      ...(mail ? [{ k: "mail", icon: "mail", title: "메일 가져오기", meta: mail.issues ? [mail.counts.dead && `실패 ${mail.counts.dead}건`, mail.counts.stuck && `멈춤 ${mail.counts.stuck}건`, mail.producer.level === "err" && "메일함 확인 실패"].filter(Boolean).join(" · ") : mail.producer.text,
        value: html`<span className=${mail.level === "err" ? "text-destructive" : mail.level === "warn" ? "text-warning" : "text-success"}>${mail.issues ? "확인 필요" : mail.producer.level === "off" ? "꺼짐" : "정상"}</span>`, say: "메일 가져오기 상태" }] : []),
    ];
    return html`
      <section aria-labelledby="flowT" className="grid gap-2">
        <h2 id="flowT" className="text-[1.375rem] font-semibold leading-7 tracking-tight">${isToday ? "오늘 한눈에" : `${short(date)} 한눈에`}</h2>
        <${Group}><ul id="flow" className="divide-y">${rows.map((r) => html`<li key=${r.k} className="flex items-stretch">
          <button id=${"flow-" + r.k} type="button" onClick=${() => (r.k === "mail" ? onMail() : onTab(r.k))} className=${cn(ROW, "min-w-0 flex-1")} aria-haspopup=${r.k === "mail" ? "dialog" : undefined}
            aria-label=${`${r.title}: ${r.meta}. ${r.say}. ${r.k === "mail" ? "메시지 흐름 열기" : r.k === "analysis" ? "분석 탭으로" : `기록 › ${r.title}으로`}`}>
            <${RowBody} lead=${html`<${Mark} icon=${r.icon} tone="text-foreground" />`} title=${r.title} meta=${r.meta} extra=${r.extra}
              value=${html`<span className="flex items-center gap-1"><span className="text-right"><span key=${String(r.say)} className="num-in block text-base font-bold tabular-nums">${r.value}</span>${r.sub && html`<span className="block text-xs font-medium text-muted-foreground">${r.sub}</span>`}</span>${html`<${Icon} n="chevron" size=${16} className="text-muted-foreground" />`}</span>`} />
          </button>
          ${r.k === "analysis" && isToday && onCollect && html`<button id="flowCollect" type="button" onClick=${onCollect} aria-haspopup="dialog" aria-label="수집 확인 넣기" aria-keyshortcuts="C" title="수집 확인 (C)"
            className="flex w-16 shrink-0 flex-col items-center justify-center gap-1 border-l text-xs font-medium text-primary hover:bg-tonal focus-visible:bg-tonal"><${Icon} n="plus" size=${18} />수집</button>`}
        </li>`)}</ul><//>
        <${NumberWarn} s=${s} onWork=${onWork} onIssues=${() => onTab("act")} onCollect=${onCollect} />
      </section>`;
  }

  // 검색. The records are turned into prepared search text once per data change (useMemo), so each keystroke only runs
  // includes() over ready strings. A 현장 메모 is found by its own words and by the issue or receipt it is linked to;
  // an issue is also found by the words of its 현장 메모.
  function SearchSheet({ init, onClose, ctx, receipts, issues, days, notesIdx, issueMap, onDay, onNote }) {
    const [q, setQ] = useState(init.q || "");
    const [scope, setScope] = useState(init.scope || "전체");
    const [st, setSt] = useState("전체");
    const [starOnly, setStarOnly] = useState(false); // 중요 표시한 이슈·현장 메모만
    const [more, setMore] = useState({});
    const [open, setOpen] = useState(null); // a record opened on top of the results
    const m = makeMatcher(q);
    const terms = m?.terms || [];
    const idx = useMemo(() => {
      // 중요 표시가 먼저, 그다음 최근 순
      const byDate = (a, b) => (b.star === true) - (a.star === true) || (b.date + (b.time || b.t || "")).localeCompare(a.date + (a.time || a.t || ""));
      const iss = [...issues].map(([id, x]) => ({ id, ...x })).sort(byDate).map((x) => { const s = issueSpan(x); return { x, open: s.open,
        hay: prepHay([x.text, x.kind, ...x.updates.map((u) => u.text), ...(notesIdx.byIssue.get(x.id) || []).map((n) => `${n.kind} ${n.text}`), dateWords(x.date), x.endDate && dateWords(x.endDate), x.time, x.endTime, s.open ? "진행중 미해결" : "해결 완료", "이슈", x.star && "중요 별표"].join(" ")) }; });
      const rec = [...receipts].map(([id, r]) => ({ id, ...r })).sort(byDate).map((r) => ({ x: r,
        hay: prepHay([r.vendor, r.category, CAT_WORDS[r.category] || "", r.purpose || "", r.note, r.payer, money(r.cents), amountStr(r.cents), dateWords(r.date), r.time, isFree(r) ? "한도" : "한도 밖 경비", "영수증", ...(notesIdx.byReceipt.get(r.id) || []).map((n) => n.text)].join(" ")) }));
      const logs = [...days].flatMap(([d, v]) => [["오늘 한 일", v.log], ["내일 할 일", v.plan]].flatMap(([k, txt]) => lines(txt).map((line, i) => ({ id: d + k + i, d, k, line }))))
        .sort((a, b) => b.d.localeCompare(a.d)).map((x) => ({ x, hay: prepHay([x.line, x.k, dateWords(x.d), "업무일지"].join(" ")) }));
      const notes = notesIdx.all.slice().reverse().sort((a, b) => (b.star === true) - (a.star === true)).map((n) => ({ x: n,
        hay: prepHay([n.text, n.kind, "현장 메모", n.star && "중요 별표", dateWords(n.date), n.t, ...n.issues.map((id) => { const i = issueMap.get(id); return i ? `${i.text} ${i.kind} 이슈` : ""; }),
          ...n.refs.map((id) => { const r = receipts.get(id); return r ? `${r.vendor} ${money(r.cents)} 영수증` : ""; })].join(" ")) }));
      return { iss, rec, logs, notes };
    }, [issues, receipts, days, notesIdx, issueMap]);
    const iss = idx.iss.filter((e) => (st === "전체" || (st === "진행 중") === e.open) && (!starOnly || e.x.star) && (!m || m(e.hay))).map((e) => e.x);
    const rec = !m || starOnly ? [] : idx.rec.filter((e) => m(e.hay)).map((e) => e.x);
    const logs = !m || starOnly ? [] : idx.logs.filter((e) => m(e.hay)).map((e) => e.x);
    const notes = idx.notes.filter((e) => (!starOnly || e.x.star) && (!m || m(e.hay))).map((e) => e.x);
    const show = (k) => scope === "전체" || scope === k;
    const groups = [
      ["이슈", iss, (x) => html`<li key=${x.id}><${IssueRow} x=${{ ...x, plain: x.text, text: html`<${Hi} text=${x.text || "(사진만)"} terms=${terms} />` }} withDate onOpen=${() => setOpen({ type: "issue", x })} /></li>`],
      ["영수증", rec, (r) => html`<li key=${r.id}><${ListRow} onClick=${() => setOpen({ type: "receipt", r })}
        lead=${html`<${CatMark} cat=${r.category} small />`} title=${html`<${Hi} text=${r.vendor} terms=${terms} />`}
        meta=${html`${short(r.date)} ${r.time} · ${r.category}${r.note ? html` · <${Hi} text=${r.note} terms=${terms} />` : ""}${r.payer ? " · 결제: " + r.payer : ""}`} value=${money(r.cents)} /></li>`],
      ["현장 메모", m || scope === "현장 메모" || starOnly ? notes : [], (n) => html`<li key=${n.key}><${NoteRow} n=${{ ...n, plain: n.text, text: html`<${Hi} text=${n.text} terms=${terms} />` }} withDate receipts=${[...(n.refs || [])].map((id) => receipts.get(id) && { id, ...receipts.get(id) }).filter(Boolean)}
        issueMap=${issueMap} onOpen=${() => { onClose(); onNote(n); }} /></li>`],
      ["업무 일지", logs, (x) => html`<li key=${x.id}><${ListRow} onClick=${() => { onDay(x.d); onClose(); }} wrap
        lead=${html`<${Mark} small icon="pen" tone="bg-secondary text-secondary-foreground" />`} title=${html`<${Hi} text=${x.line} terms=${terms} />`} meta=${`${short(x.d)} · ${x.k}`} /></li>`],
    ].filter(([k, list]) => show(k) && (list.length || m));
    const counts = groups.map(([k, list]) => `${k} ${list.length}`).join(" · ");
    return html`
      <${Sheet} id="searchSheet" onClose=${onClose} title="검색" desc="⌘K · 초성 검색">
        <div className="grid gap-3">
          <div className="relative">
            <label htmlFor="searchQ" className="sr-only">검색어</label>
            <${Icon} n="search" size=${19} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <${Input} id="searchQ" type="search" autoFocus enterKeyHint="search" autoComplete="off" value=${q} onChange=${(e) => { setQ(e.target.value); setMore({}); }}
              placeholder="예: 배터리, 12/16, Uber, ㅂㅌㄹ" className="pl-11 pr-12" aria-describedby="searchCount" />
            ${q && html`<button type="button" aria-label="검색어 지우기" onClick=${() => { setQ(""); document.getElementById("searchQ")?.focus(); }}
              className="absolute right-0.5 top-0.5 grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:bg-accent"><${Icon} n="x" size=${17} /></button>`}
          </div>
          <${Chips} id="searchScope" label="찾을 곳" value=${scope} options=${["전체", "이슈", "현장 메모", "영수증", "업무 일지"]} onChange=${(v) => { if (v) { setScope(v); setMore({}); } }} />
          <button id="searchStar" type="button" aria-pressed=${starOnly} onClick=${() => { setStarOnly(!starOnly); setMore({}); }}
            className=${cn("hit inline-flex h-9 items-center gap-2 justify-self-start rounded-full px-4 text-sm font-semibold transition-colors", starOnly ? "bg-warning-container text-warning-on" : "bg-secondary text-secondary-foreground hover:bg-accent")}>
            <${Icon} n="star" size=${15} sw=${2.2} className=${starOnly ? "fill-current" : ""} />중요 표시만</button>
          ${show("이슈") && html`<div className="flex items-center gap-3"><span className="shrink-0 text-sm font-semibold text-muted-foreground">이슈 상태</span><${Chips} id="searchSt" label="이슈 상태" value=${st} options=${["전체", "진행 중", "해결"]} onChange=${(v) => setSt(v || "전체")} /></div>`}
          <p id="searchCount" role="status" className="text-sm font-semibold">${m || starOnly ? (counts || "결과 없음") : `최근 이슈 ${iss.length}건 · 검색어를 넣으면 영수증과 업무 일지도 찾습니다`}</p>
        </div>
        <div className="grid gap-4 pb-2">
          ${groups.map(([k, list, row]) => html`<section key=${k} aria-label=${k + " 결과"} className="grid gap-2">
            ${m && html`<h3 className="text-base font-bold">${k} <span className="font-normal text-muted-foreground">${list.length}건</span></h3>`}
            ${list.length ? html`<${Group}><ul className="divide-y">${list.slice(0, more[k] ? 300 : 30).map(row)}</ul><//>`
              : html`<p className="rounded-xl bg-secondary/60 px-4 py-4 text-sm text-muted-foreground">${k}에서 찾지 못했습니다.</p>`}
            ${list.length > 30 && !more[k] && html`<${Button} variant="secondary" onClick=${() => setMore({ ...more, [k]: true })}>더 보기<//>`}
          </section>`)}
          ${!groups.length && html`<p className="rounded-xl bg-secondary/60 px-4 py-6 text-center text-sm text-muted-foreground">아직 남긴 이슈가 없습니다.</p>`}
        </div>
        ${open?.type === "issue" && ReactDOM.createPortal(html`<${IssueSheet} init=${{ x: open.x, date: open.x.date }} ctx=${ctx} onClose=${() => setOpen(null)} />`, document.body)}
        ${open?.type === "receipt" && ReactDOM.createPortal(html`<${ReceiptSheet} init=${{ r: open.r, date: open.r.date }} ctx=${ctx} onClose=${() => setOpen(null)} />`, document.body)}
      <//>`;
  }

  // Bottom tabs. 기록 holds the day's records in two views — 타임라인 and 경비 — and a swipe walks the pages in this
  // order: 오늘 → 기록·타임라인 → 기록·경비 → 분석 → 보고 → 오늘 … (round and round).
  const TABS = ["day", "act", "analysis", "report"];
  const PAGES = [["day"], ["act"], ["analysis"], ["report"]];
  function App() {
    const [receipts, setReceipts] = useState(() => new Map());
    const [days, setDays] = useState(() => new Map());
    const [issues, setIssues] = useState(() => new Map());
    const [changes, setChanges] = useState(() => new Map()); // 수집 범위 변경
    const [templates, setTemplates] = useState(() => new Map()); // 보고서 양식 (outlines only)
    const changeList = useMemo(() => [...changes.values()], [changes]);
    const [reports, setReports] = useState(() => new Map());
    const [docOpen, setDocOpen] = useState("");
    const [trips, setTrips] = useState(() => new Map());
    const [tripId, setTripIdState] = useState(() => { try { return localStorage.getItem("trip") || "main"; } catch { return "main"; } });
    const setTripId = (id) => { setTripIdState(id); setSel(todayStr()); try { localStorage.setItem("trip", id); } catch {} };
    const [dbReady, setDbReady] = useState(false);
    // 팀장 = the owner or an editor (출장 설정·목표·보고, anyone's records); 팀원 = a contributor (adds records, changes only
    // their own). No user capability here (demo, an older host) = one person running everything, so 팀장.
    // Until the role arrives nobody is 팀장 (a 팀원 never sees 팀장 screens for a moment); screens that would move a
    // 팀원 away from something (the 보고 tab, the welcome) wait for known.
    const [me, setMe] = useState({ id: null, lead: false, name: "", known: false });
    const [names, setNames] = useState(() => new Map());
    useEffect(() => { (async () => {
      const u = await Promise.resolve(window.claude?.use?.("user")).catch(() => null);
      if (!u) { setMe((m) => ({ ...m, lead: true, known: true })); return; }
      R.user = u;
      try { const v = await u.me(); R.me = v.id || null; setMe({ id: v.id || null, lead: !!(v.isOwner || v.canEdit), name: v.name || "", known: true }); }
      catch { setMe((m) => ({ ...m, known: true })); } // role unknown: stays 팀원 here; the server still decides what it takes
    })(); }, []);
    const lead = me.lead;
    const [welcomed, setWelcomed] = useState(() => { try { return localStorage.getItem("welcome:member") === "1"; } catch { return false; } });
    // A record this person may change: 팀장 any; 팀원 only what they added (a record from before names were kept is the 팀장's).
    const mine = (r) => lead || (!!me.id && r?.by === me.id);
    const nameOf = (id) => (id ? (id === me.id ? "나" : names.get(id) || "팀원") : "");
    const trip = trips.get(tripId) || trips.get("main") || DEFAULT_TRIP;
    const payers = me.name && !trip.members.includes(me.name) ? [...trip.members, me.name] : trip.members;
    applyCfg(trip);
    const [loaded, setLoaded] = useState(false);
    const [banner, setBanner] = useState("");
    const [retry, setRetry] = useState(null);
    // No receipt reading in this view: said where receipts are added, not as a banner over every tab (critique F11).
    const [noRead, setNoRead] = useState(false);
    const [team, setTeam] = useState([]);
    const [caps, setCaps] = useState({ assets: false, sample: false, dict: false, downloads: false, mail: false });
    const [toast, setToast] = useState(null);
    const [online, setOnline] = useState(() => navigator.onLine !== false);
    const [lastPayer, setLastPayerState] = useState(() => { try { return localStorage.getItem("payer") || ""; } catch { return ""; } });
    const setLastPayer = (v) => { setLastPayerState(v); try { localStorage.setItem("payer", v); } catch {} };
    const [tab, setTabState] = useState(() => { try { const t = localStorage.getItem("tab"); return t === "money" ? "act" : TABS.includes(t) ? t : "day"; } catch { return "day"; } });
    // 경비 is no longer a page of its own: it is the timeline showing only 영수증 (with 분류·결제자 and the sums).
    const setRecView = (v) => setFilter("timeline", v === "money" ? { type: ["영수증"] } : {});
    useEffect(() => { window.__recView = setRecView; try { if (localStorage.getItem("tab") === "money" || localStorage.getItem("recView") === "money") { localStorage.removeItem("recView"); setRecView("money"); } } catch {} }, []);
    const [sel, setSel] = useState(todayStr);
    const [queue, setQueue] = useState([]);
    const [fresh, setFresh] = useState(() => new Set());
    const [sheet, setSheet] = useState(null);
    const [micOn, setMicOn] = useState(null);
    const [drag, setDrag] = useState(false);
    const [logOpen, setLogOpen] = useOpen("log", false);
    const [chartOpen, setChartOpen] = useOpen("chart", true);
    const [rMode, setRModeState] = useState(() => { try { const v = localStorage.getItem("rMode"); return ["trip", "formal", "docs"].includes(v) ? v : "daily"; } catch { return "daily"; } });
    const setRMode = (m) => { setRModeState(m); try { localStorage.setItem("rMode", m); } catch {} };
    const [range, setRangeState] = useState(() => { try { const v = JSON.parse(localStorage.getItem("rRange") || "null"); return v && /^\d{4}-\d{2}-\d{2}$/.test(v.from) && /^\d{4}-\d{2}-\d{2}$/.test(v.to) ? v : null; } catch { return null; } });
    const setRange = (v) => { setRangeState(v); try { localStorage.setItem("rRange", JSON.stringify(v)); } catch {} };
    const [, setTick] = useState(0);

    // Long-lived handles that async callbacks read without re-subscribing.
    const R = useRef({ db: null, assets: null, sample: null, img: null, dict: null, dictTarget: null, chain: Promise.resolve(), saveChain: Promise.resolve(), qid: 0 }).current;
    R.payers = payers; R.meName = me.name;
    R.receipts = receipts; R.issues = issues; R.changesM = changes; R.days = days; R.trip = trip; R.lastPayer = lastPayer;
    // One toast at a time. A toast with 되돌리기 keeps its 10 seconds: a plain notice that arrives meanwhile (a teammate's
    // receipt) waits for it instead of covering the button. 되돌리기 says how it went (되돌렸습니다 / 다시 시도).
    const undoOf2 = (action) => async () => {
      try { const r = await action(); if (r !== false) say("되돌렸습니다", null, null, true); }
      catch { say("되돌리지 못했습니다. 연결을 확인해 주세요.", action, "다시 시도"); }
    };
    const say = (text, action, label, result) => {
      if (!action && !result && (R.toast?.action || R.toast?.result)) { R.toastNext = text; return; }
      const t = { text, action: action && undoOf2(action), label, result, key: Date.now() };
      R.toast = t; setToast(t); buzz();
    };
    const toastDone = () => {
      R.toast = null; setToast(null);
      const next = R.toastNext; R.toastNext = null;
      if (next) setTimeout(() => say(next), 300);
    };

    // "money" is 기록's 경비 view; "act" with a view picks that view, plain "act" keeps the last one.
    const setTab = (k, view) => { if (k === "money") { k = "act"; view = "money"; } if (view) setRecView(view); setTabState(k); try { localStorage.setItem("tab", k); } catch {} };

    // ---------- data ----------
    // The first trip ("main") lives at the root (config/trip, receipts, days, issues) so its data never had to move;
    // every later trip gets its own branch: trips/{id} holds its settings, trips/{id}/receipts|days|issues its records.
    const base = tripId === "main" ? "" : `trips/${tripId}/`;
    // Who wrote what: a new record gets by = the writer's id, a change gets updBy. Ids only (names resolve on screen).
    // An edit keeps the author it had: set() on a known record carries its by forward.
    const known = (n, id) => (n === "receipts" ? R.receipts : n === "issues" ? R.issues : n === "changes" ? R.changesM : null)?.get?.(id);
    const stamp = (n, id, d) => (!R.me || !d || typeof d !== "object" || d.by ? d : { ...d, by: known(n, id)?.by || R.me });
    const wrapDoc = (n, ref) => ({ id: ref.id, path: ref.path, get: (...a) => ref.get(...a), onSnapshot: (...a) => ref.onSnapshot(...a), delete: () => ref.delete(),
      set: (d, o) => ref.set(stamp(n, ref.id, d), o), update: (p) => ref.update(R.me && p && typeof p === "object" ? { ...p, updBy: R.me } : p) });
    R.col = (n) => { const c = R.db.collection(base + n); return { doc: (id) => wrapDoc(n, id === undefined ? c.doc() : c.doc(id)), add: (d) => c.add(stamp(n, null, d)),
      where: (...a) => c.where(...a), orderBy: (...a) => c.orderBy(...a), limit: (...a) => c.limit(...a), onSnapshot: (...a) => c.onSnapshot(...a), get: (...a) => c.get(...a) }; };
    R.cfgRef = () => R.db.doc(tripId === "main" ? "config/trip" : `trips/${tripId}`);

    useEffect(() => {
      (async () => {
        const db = await window.claude?.use?.("db");
        R.db = db;
        if (!db) { setLoaded(true); setBanner("저장소를 쓸 수 없습니다. claude.ai에 로그인한 상태로 열어 주세요."); R.setReady?.(); return; }
        setDbReady(true);
        db.doc("config/trip").onSnapshot((snap) => setTrips((m) => new Map(m).set("main", normTrip(snap.exists ? snap.data() : {}))));
        db.collection("trips").onSnapshot((qs) => setTrips((m) => {
          const n = new Map([...m].filter(([k]) => k === "main"));
          for (const d of qs.docs) n.set(d.id, normTrip(d.data() || {}));
          return n;
        }));

        // Gmail import needs the connector bridge and Claude; it can take a while to answer, so it does not hold up the rest.
        Promise.resolve(window.claude?.use?.("mcp")).then((m) => { R.mcp = m || null; setCaps((c) => ({ ...c, mail: !!m })); }).catch(() => {});
        // The team, live: who is working on receipts right now (presence) and what someone else just saved (a moment).
        // What arrives is another viewer's data: shown as text only, never trusted for anything else.
        Promise.resolve(window.claude?.use?.("room")).then((room) => {
          R.room = room || null;
          if (!room) return;
          // The name is the runtime's sender id (m.by / p.by) looked up in the profiles, never the free `who` text the
          // sender wrote (anyone viewing could put any name there); no id → "팀원". A guest's message is not shown.
          const nameFor = async (by) => {
            if (!by || !R.user) return "팀원";
            try { const ps = await R.user.profiles([by]); return String(ps?.[by]?.name || "팀원").slice(0, 20); } catch { return "팀원"; }
          };
          room.on("intake.saved", async (m) => { if (m.isMe || m.guest) return; const who = await nameFor(m.by); say(`${who}님이 영수증을 넣었습니다 · ${String(m.data?.what || "").slice(0, 60)}`); });
          let peersN = 0;
          room.onPeers(async ({ peers }) => {
            const n = ++peersN, busy = peers.filter((p) => !p.isMe && !p.guest && Number(p.presence?.intake) > 0);
            const list = await Promise.all(busy.map(async (p) => ({ peer: p.peer, who: await nameFor(p.by), n: Math.min(999, Number(p.presence.intake)) })));
            if (n === peersN) setTeam(list);
          });
        }).catch(() => {});
        R.assets = await window.claude?.use?.("assets");
        R.sample = await window.claude?.use?.("sample");
        const lim = R.sample ? await R.sample.limits().catch(() => null) : null;
        R.img = lim && lim.images ? lim.images : null;
        setNoRead(!R.img);
        R.dict = await window.claude?.use?.("dictation");
        if (R.dict) {
          R.dict.onPartial(({ text }) => R.dictTarget?.partial(text));
          R.dict.onFinal(({ text }) => R.dictTarget?.final(text));
          R.dict.onState(({ state }) => setMicOn(state === "listening" || state === "starting" ? R.dictTarget?.key || null : null));
        }
        R.downloads = await window.claude?.use?.("downloads");
        setCaps((c) => ({ ...c, assets: !!R.assets, sample: !!R.sample, dict: !!R.dict, downloads: !!R.downloads }));
        R.setReady?.();
      })();
    }, []);

    // Records of the selected trip; switching trips drops these listeners and opens the other branch.
    useEffect(() => {
      if (!dbReady) return;
      const db = R.db;
      let done = false;
      setLoaded(false); setReceipts(new Map()); setIssues(new Map()); setReports(new Map()); R.days = new Map(); setDays(R.days);
      const timer = setTimeout(() => { if (!done) { setLoaded(true); setBanner("저장소 응답이 늦습니다. 잠시 후 새로고침해 주세요."); } }, 10000);
      const subs = [
        db.collection(base + "receipts").onSnapshot((qs) => {
          done = true; clearTimeout(timer); setLoaded(true); setBanner((b) => (b.startsWith("저장소") ? "" : b));
          const next = new Map();
          for (const d of qs.docs) {
            const x = d.data() || {};
            next.set(d.id, { by: String(x.by || "").slice(0, 80), date: String(x.date || ""), time: String(x.time || ""), category: CATS.includes(x.category) ? x.category : "기타", purpose: PURPOSES.includes(x.purpose) ? x.purpose : "", arrive: /^\d{2}:\d{2}$/.test(String(x.arrive || "")) ? x.arrive : "", vendor: String(x.vendor || ""), cents: Math.round(Number(x.cents) || 0), note: String(x.note || ""), payer: String(x.payer || ""), fileId: x.fileId ? String(x.fileId) : "", fileType: okType(x.fileType), fileHash: typeof x.fileHash === "string" ? x.fileHash : "",
              origId: x.origId ? String(x.origId) : "", origType: okType(x.origType), origArchived: x.origArchived === true, archivedAt: String(x.archivedAt || ""),
              gmailUrl: mailLink(x.gmailUrl), gmailThread: String(x.gmailThread || ""), gmailAt: String(x.gmailAt || ""), createdAt: x.createdAt || "", source: x.source || "", gmailId: x.gmailId ? String(x.gmailId) : "", ...(x.scanChecked === true ? { scanChecked: true } : {}),
              ...(Number.isInteger(x.people) && x.people > 0 && x.people <= 99 ? { people: x.people } : {}), ...(x.paper === true ? { paper: true } : {}),
              ...(x.ask && (x.ask.text || x.ask.cents) ? { ask: { by: String(x.ask.by || "").slice(0, 80), text: String(x.ask.text || "").slice(0, 200), at: String(x.ask.at || ""),
                ...(Number.isInteger(x.ask.cents) && x.ask.cents > 0 && x.ask.cents <= 1e7 ? { cents: x.ask.cents } : {}) } } : {}) });
          }
          setReceipts(next);
        }, (err) => { done = true; clearTimeout(timer); setLoaded(true); setBanner("영수증을 불러오지 못했습니다: " + (err?.message || "")); }),
        db.collection(base + "days").onSnapshot((qs) => {
          const next = new Map();
          for (const d of qs.docs) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(d.id)) continue;
            const x = d.data() || {};
            const v = { log: String(x.log || ""), plan: String(x.plan || "") };
            if (TYPES.includes(x.type)) v.type = x.type;
            if (/^\d{2}:\d{2}$/.test(x.start || "")) v.start = x.start;
            if (/^\d{2}:\d{2}$/.test(x.end || "")) v.end = x.end;
            for (const k of ["startBy", "endBy"]) if (x[k]) v[k] = String(x[k]).slice(0, 80);
            if (Number.isFinite(Number(x.collect)) && x.collect !== "" && x.collect != null) v.collect = Math.max(0, Math.round(Number(x.collect)));
            if (Array.isArray(x.collectLog)) v.collectLog = x.collectLog.filter((c) => c && /^\d{2}:\d{2}$/.test(c.t) && Number.isFinite(Number(c.m))).map((c) => ({ t: c.t, m: Math.max(0, Math.round(Number(c.m))) }));
            if (Array.isArray(x.breakPlan)) v.breakPlan = normPlan(x.breakPlan);
            if (Array.isArray(x.notes)) v.notes = normNotes(x.notes);
            if (Array.isArray(x.breaks)) v.breaks = x.breaks.filter((b) => b && /^\d{2}:\d{2}$/.test(b.s)).map((b) => ({ s: b.s, e: /^\d{2}:\d{2}$/.test(b.e || "") ? b.e : "" }));
            // 수정 기록: what changed, when, and the reason given for a late entry.
            if (Array.isArray(x.edits)) v.edits = x.edits.filter((e) => e && e.what).slice(-500).map((e) => ({ at: String(e.at || ""), what: String(e.what).slice(0, 120), ...(e.by ? { by: String(e.by).slice(0, 80) } : {}), ...(e.reason ? { reason: String(e.reason).slice(0, 200) } : {}), ...(e.late ? { late: true } : {}) }));
            next.set(d.id, v);
          }
          R.days = next; setDays(next);
        }),
        db.collection(base + "templates").onSnapshot((qs) => {
          const next = new Map();
          for (const d of qs.docs) { const x = d.data() || {}, o = normOutline(x.outline); if (o) next.set(d.id, { id: d.id, name: String(x.name || o.title).slice(0, 40), outline: o, createdAt: String(x.createdAt || "") }); }
          setTemplates(next);
        }, () => {}),
        db.collection(base + "changes").onSnapshot((qs) => {
          const next = new Map();
          for (const d of qs.docs) { const c = normChange(d.id, d.data() || {}); if (c) next.set(d.id, c); }
          setChanges(next);
        }, () => {}),
        db.collection(base + "issues").onSnapshot((qs) => {
          const next = new Map();
          for (const d of qs.docs) {
            const x = d.data() || {};
            const date = String(x.date || "");
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
            const time = String(x.time || "");
            const endTime = /^\d{2}:\d{2}$/.test(String(x.endTime || "")) ? String(x.endTime) : "";
            const endDate = endTime && /^\d{4}-\d{2}-\d{2}$/.test(String(x.endDate || "")) ? String(x.endDate) : endTime ? date : "";
            const legacyDone = x.endTime === undefined;
            const blocking = x.blocking !== false; // 작업 멈춤 이슈만 이슈 시간으로 셉니다 (기본: 멈춤) // made before issues had an end: the team closed these without a time
            next.set(d.id, { by: String(x.by || "").slice(0, 80), date, time: /^\d{2}:\d{2}$/.test(time) ? time : "", endDate, endTime, legacyDone, blocking, star: x.star === true, kind: String(x.kind || "기타").slice(0, 20), text: String(x.text || ""), fileId: x.fileId ? String(x.fileId) : "", fileType: okType(x.fileType), createdAt: String(x.createdAt || ""),
              updates: Array.isArray(x.updates) ? x.updates.filter((u) => u && u.text).map((u) => ({ date: String(u.date || date), time: String(u.time || ""), text: String(u.text), ...(u.by ? { by: String(u.by).slice(0, 80) } : {}) })) : [],
              // 관련 문서 (트러블슈팅 글, 보고서): https links only, kept through edits.
              docs: Array.isArray(x.docs) ? x.docs.filter((d) => d && /^https:\/\//.test(String(d.url || ""))).slice(0, 10).map((d) => ({ title: String(d.title || d.url).slice(0, 80), url: String(d.url) })) : [] });
          }
          setIssues(next);
        }),
        db.collection(base + "reports").onSnapshot((qs) => {
          const next = new Map();
          for (const d of qs.docs) { const x = d.data() || {}; next.set(d.id, { text: String(x.text || ""), notes: String(x.notes || ""), source: String(x.source || "edited"), base: String(x.base || ""), claudeText: String(x.claudeText || ""), ...(/^\d{4}-\d{2}-\d{2}T/.test(String(x.sentAt || "")) ? { sentAt: String(x.sentAt) } : {}),
            ...(x.auto === true ? { auto: true, autoAt: String(x.autoAt || "") } : {}),
            ...(Array.isArray(x.revs) ? { revs: x.revs.filter((r) => r && r.ask).slice(-30).map((r) => ({ at: String(r.at || ""), ask: String(r.ask).slice(0, 200) })) } : {}),
            ...(x.kind === "doc" ? { kind: "doc", id: d.id, title: String(x.title || "문서").slice(0, 80), date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || "")) ? x.date : "", url: /^https:\/\//.test(String(x.url || "")) ? String(x.url) : "", issues: Array.isArray(x.issues) ? x.issues.map(String).slice(0, 20) : [] } : {}) }); }
          setReports(next);
        }),
      ];
      return () => { clearTimeout(timer); subs.forEach((u) => typeof u === "function" && u()); };
    }, [dbReady, tripId]);

    useEffect(() => { const id = setInterval(() => { if (document.visibilityState === "visible") setTick((x) => x + 1); }, 60000); return () => clearInterval(id); }, []);
    useEffect(() => {
      const on = () => { setOnline(true); R.retry?.(); }, off = () => setOnline(false);
      // Coming back to the tab after a while: refresh "now"-based values (live hours, today chip).
      const vis = () => { if (document.visibilityState === "visible") setTick((x) => x + 1); };
      window.addEventListener("online", on); window.addEventListener("offline", off); document.addEventListener("visibilitychange", vis);
      return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); document.removeEventListener("visibilitychange", vis); };
    }, []);

    // ---------- derived ----------
    const t = todayStr();
    const rDays = useMemo(() => groupByDate(receipts), [receipts]);
    const iDays = useMemo(() => groupByDate(issues), [issues]);
    const dates = useMemo(() => [...new Set([...rDays.keys(), ...days.keys(), ...iDays.keys(), t])].filter(Boolean).sort(), [rDays, days, iDays, t]);
    const day = dates.includes(sel) ? sel : t;
    R.day = day;
    // A receipt that a 현장 메모 explains carries its text (flag) wherever it is listed.
    const dayNotes = normNotes(days.get(day)?.notes);
    const list = useMemo(() => { const m = noteOf(dayNotes); return (rDays.get(day) || []).map((r) => (m.has(r.id) ? { ...r, flag: m.get(r.id) } : r)); }, [rDays, day, days]);
    const dayIssues = iDays.get(day) || [];
    const dayChanges = changeList.filter((c) => c.date === day);
    // Monday–Sunday around the selected day; today counts what has been worked so far.
    const week = useMemo(() => {
      const [y, m, dd] = day.split("-").map(Number), base = new Date(y, m - 1, dd);
      base.setDate(base.getDate() - ((base.getDay() + 6) % 7));
      return Array.from({ length: 7 }, (_, i) => {
        const x = new Date(base); x.setDate(base.getDate() + i);
        const d = todayStr(x), dw = workOf(rDays.get(d) || [], days.get(d), trip, d);
        return { d, type: dw.type, m: dw.worked ?? (d === t && (dw.state === "working" || dw.state === "break") ? liveNet(dw) : null), today: d === t, sel: d === day, has: dates.includes(d) };
      });
    }, [day, rDays, days, trip, t, dates, Math.floor(Date.now() / 60000)]);
    // Issues that started on an earlier day and were still open on this one (or ended on it).
    const carried = useMemo(() => [...issues].map(([id, x]) => ({ id, ...x })).filter((x) => {
      if (x.date >= day) return false;
      const s = issueSpan(x);
      return s.open ? day <= t : s.endDate >= day;
    }).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), [issues, day, t]);
    const w = workOf(list, days.get(day), trip, day);
    const lim = limitOf(trip);
    const issueList = useMemo(() => [...issues].map(([id, x]) => ({ id, ...x })), [issues]);
    const issueMap = useMemo(() => new Map(issueList.map((x) => [x.id, x])), [issueList]);
    // 현장 메모 ↔ 이슈·영수증, both ways, rebuilt only when a day changes (src/attendance/rules.js notesIndex).
    const notesIdx = useMemo(() => notesIndex(days), [days]);
    const minuteNow = Math.floor(Date.now() / 60000);
    // Collection stats for every day that has work or a collection total (today keeps counting while at work).
    const cRows = useMemo(() => dates.map((d) => dayStats(d, workOf(rDays.get(d) || [], days.get(d), trip, d), issueList, days.get(d)?.collect, days.get(d)?.collectLog))
      .filter((r) => r.work != null || r.collect != null), [dates, rDays, days, trip, issueList, minuteNow]);
    const daySt = dayStats(day, w, issueList, days.get(day)?.collect, days.get(day)?.collectLog);

    // 일일 보고 자동 초안 (v65, "퇴근 누름과 동시에 일일 보고를 우선 다 채우고"): the report text of any day from what
    // is stored right now (R.days already has the 퇴근 just saved), and a draft written once — never over one the lead
    // has already started. Reports are 팀장-only on the server, so only the lead's app writes it.
    R.reportsNow = reports;
    const dailyFor = (d) => {
      const doc = R.days.get(d), m = noteOf(normNotes(doc?.notes));
      const rl = (rDays.get(d) || []).map((r) => (m.has(r.id) ? { ...r, flag: m.get(r.id) } : r));
      const wd = workOf(rl, doc, R.trip || trip, d);
      return dailyText(d, wd, rl, iDays.get(d) || [], R.trip || trip, dayStats(d, wd, issueList, doc?.collect, doc?.collectLog), changeList.filter((c) => c.date === d), issueList);
    };
    const autoDraft = async (d, quiet) => {
      if (!lead || !R.db || R.drafting?.has(d)) return;
      const id = "d-" + d, have = R.reportsNow.get(id);
      if (have?.text) return;
      (R.drafting ||= new Set()).add(d);
      try {
        const base = dailyFor(d), at = new Date().toISOString();
        let text = base, source = "record", claudeText = "";
        if (R.sample) {
          try {
            const r = await R.sample(`${REPORT_PROMPT.daily}\n${REPORT_RULES}\n\n[기록]\n${base}`, { cache: false });
            if (r?.text?.trim()) { text = claudeText = r.text.trim(); source = "claude"; }
          } catch (e) { console.warn("autoDraft", e); }
        }
        if (R.reportsNow.get(id)?.text) return; // the lead started one meanwhile
        await R.col("reports").doc(id).set({ text, notes: "", source, base, claudeText, auto: true, autoAt: at, updatedAt: at });
        if (!quiet) say(`${dayLabel(d)} 일일 보고 초안을 만들었습니다 · ${source === "claude" ? "Claude 초안" : "기록 그대로"} · 보고 탭에서 확인`);
      } catch (e) { console.warn("autoDraft", e); }
      finally { R.drafting.delete(d); }
    };
    const todaySt = day === t ? daySt : dayStats(t, workOf(rDays.get(t) || [], days.get(t), trip, t), issueList, days.get(t)?.collect, days.get(t)?.collectLog);
    const goal = goalPlan({ trip, cRows, todaySt, w: day === t ? w : workOf(rDays.get(t) || [], days.get(t), trip, t), days, today: t, nowM: new Date().getHours() * 60 + new Date().getMinutes() });
    const st = useMemo(() => ({ ...tripStats(rDays, iDays, days, trip, dates), cRows }), [rDays, iDays, days, trip, dates, cRows]);
    const inRange = (d) => !range || (d >= range.from && d <= range.to);
    const stR = useMemo(() => range ? { ...tripStats(rDays, iDays, days, trip, dates.filter(inRange)), cRows: cRows.filter((r) => inRange(r.d)) } : st, [st, range]);
    // 몇 일차 of the day on screen (it used today's number for every day: 12/20 and 12/21 were both 5일차).
    const dayN = dates[0] && dates[0] <= day ? Math.round((Date.parse(day) - Date.parse(dates[0])) / 864e5) + 1 : 0;

    // ---------- writes ----------
    // 휴게 예약 바꾸기: "today" → this day only; "keep" → from this day on (earlier days keep the plan they had).
    // "keep" writes the trip's settings: 팀장 only (a 팀원 gets "today"); a refused write is said, not swallowed.
    // "range" (기간, v65) → date..to only; afterwards the plan in force before comes back. Days in the range that had
    // their own 오늘만 plan give it up, as with "keep" on its first day.
    const savePlan = async (date, list, scope, to) => {
      if (scope === "today" || !lead) { saveDay(date, { breakPlan: list }); say(list.length ? `${dayLabel(date)}만 휴게 예약: ${planText(list)}` : `${dayLabel(date)}은 휴게 예약 없이`); return; }
      const range = scope === "range" && to && to > date;
      const plans = range ? [...trip.breakPlans.filter((p) => !(p.to && p.from >= date && p.to <= to)), { from: date, to, list }]
        : [...trip.breakPlans.filter((p) => p.from < date), { from: date, list }];
      try { await R.cfgRef().update({ breakPlans: plans }); } catch (e) { setBanner(saveErr(e)); throw e; }
      for (const [d, doc] of days) if (Array.isArray(doc?.breakPlan) && (range ? d >= date && d <= to : d === date)) saveDay(d, { breakPlan: null });
      const when = range ? `${dayLabel(date)}~${dayLabel(to)}` : `${dayLabel(date)}부터 계속`;
      say(list.length ? `휴게 예약 ${planText(list)} · ${when}` : `휴게 예약을 껐습니다 · ${when}`);
    };
    const saveDay = (date, patch) => {
      const db = R.db;
      if (!db) { setBanner("저장소에 연결되지 않았습니다."); return Promise.resolve(false); }
      // Only the fields this change touches go to the server (update), so two phones saving the same day at once
      // keep each other's fields — a whole-doc set() from one phone's cached copy used to erase what the other had
      // just saved (a lost 출근 time). A day nobody has saved yet is created with set().
      if (R.me && Array.isArray(patch?.edits)) patch = { ...patch, edits: patch.edits.map((e) => (e && !e.by && e.at > (R.days.get(date)?.edits?.at(-1)?.at || "") ? { ...e, by: R.me } : e)) };
      if (R.me && patch && ("start" in patch || "end" in patch)) patch = { ...patch, ...("start" in patch ? { startBy: patch.start ? R.me : "" } : {}), ...("end" in patch ? { endBy: patch.end ? R.me : "" } : {}) };
      const at = new Date().toISOString();
      const prevDoc = R.days.get(date);
      const next = { ...(R.days.get(date) || {}), ...patch, updatedAt: at };
      R.days = new Map(R.days).set(date, next);
      setDays(R.days);
      const ref = R.col("days").doc(date);
      // Always merge (update) first, whatever this phone has cached: the day may exist on the server before its
      // snapshot reaches this phone (first open, trip switch), and a set() from here would erase the other phones'
      // fields (backend review: two 출근 presses at once in the morning). update() never creates, so only when the
      // server says the day isn't there is it created — from this change alone, never from the cached copy.
      const body = { ...patch, updatedAt: at };
      const write = () => ref.update(body).catch(async (e) => {
        if (e?.code !== "invalid_argument" && e?.code !== "not_found") throw e;
        const snap = await ref.get().catch(() => null);
        if (snap?.exists) return ref.update(body); // created by someone else meanwhile, or another cause: try once more
        return ref.set(Object.fromEntries(Object.entries(body).filter(([, v]) => v !== null && v !== undefined)));
      });
      R.saveChain = R.saveChain.then(write).then(() => { setRetry(null); R.retry = null; return true; })
        .catch((e) => {
          // The screen must not show what the server does not have: put the day back (unless something newer came in).
          if (R.days.get(date) === next) { const m = new Map(R.days); if (prevDoc) m.set(date, prevDoc); else m.delete(date); R.days = m; setDays(m); }
          console.warn("saveDay", date, e);
          setBanner(isQuota(e) ? `${dayLabel(date)} 기록이 저장되지 않아 화면을 되돌렸습니다. ${QUOTA_MSG}` : `${dayLabel(date)} 기록이 저장되지 않아 화면을 되돌렸습니다. 연결을 확인하고 [다시 저장]을 눌러 주세요.`);
          const again = () => { setBanner(""); setRetry(null); R.retry = null; return saveDay(date, patch); };
          R.retry = again; setRetry(() => again);
          return false;
        });
      return R.saveChain;
    };
    // Save a change to a day and offer 되돌리기 in the toast: the undo puts back exactly the fields the change touched.
    const undoOf = (date, patch) => { const prev = R.days.get(date) || {}; return Object.fromEntries(Object.keys(patch).map((k) => [k, prev[k] ?? null])); };
    const saveUndo = (date, patch, text) => {
      const back = undoOf(date, patch), p = saveDay(date, patch);
      if (text) say(text, () => saveDay(date, back));
      return p;
    };
    const markFresh = (id) => { setFresh((s) => new Set(s).add(id)); setTimeout(() => setFresh((s) => { const n = new Set(s); n.delete(id); return n; }), 2600); };

    // ---------- dictation: one recognizer, pointed at whichever box asked ----------
    const mic = (key, base, apply, joiner = " ") => {
      const d = R.dict; if (!d) return;
      if (d.active()) { d.stop().catch(() => {}); return; }
      let b = (base || "").trim();
      R.dictTarget = { key, partial: (x) => apply((b ? b + joiner : "") + x, false), final: (x) => { b = (b ? b + joiner : "") + x; apply(b, true); } };
      d.start({ language: "ko" }).catch((e) => { if (e?.code === "not_granted") setCaps((c) => ({ ...c, dict: false })); setMicOn(null); });
    };
    const stopMic = (key) => { if (R.dict && R.dictTarget?.key === key && R.dict.active()) R.dict.stop().catch(() => {}); };

    // ---------- upload queue ----------
    const qAdd = (name) => { const id = ++R.qid; setQueue((q) => [{ id, kind: "busy", head: "분석 중…", sub: name }, ...q]); return id; };
    const qSet = (id, patch) => setQueue((q) => q.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const qDel = (id) => setQueue((q) => q.filter((x) => x.id !== id));
    const describe = (r) => `${dayLabel(r.date)}${r.time ? " " + r.time : ""} · ${r.category}${purposeOf(r) ? " · " + purposeOf(r) : ""}${r.note ? " · " + r.note : ""}`;
    const openReceipt = (r, file) => setSheet({ type: "receipt", key: Date.now(), r, file, date: day });
    const openIssue = (x) => setSheet({ type: "issue", key: Date.now(), x, date: day });

    // stored: { fileId, fileType, origId?, origType? } from storeReceiptFile, or a bare upload result.
    async function saveAuto(r, stored) {
      const now = new Date().toISOString();
      const payer = R.payers.includes(R.lastPayer) ? R.lastPayer : R.meName && R.payers.includes(R.meName) ? R.meName : "";
      const { box, ...rest } = r;
      const data = { ...rest, payer, source: rest.source || "auto", createdAt: now, updatedAt: now };
      if (r.category === "교통" && !r.purpose) { const dd = R.days.get(r.date), p = ridePurpose(r, [...(dd?.breaks || []), ...planFor(r.date, R.trip, dd)]); if (p) data.purpose = p; }
      const f = stored?.fileId ? stored : stored ? { fileId: stored.id, fileType: okType(stored.contentType) } : null;
      if (f) Object.assign(data, f);
      const ref = await R.col("receipts").add(data);
      markFresh(ref.id); setSel(r.date);
      return ref.id;
    }
    // noFile: why the file did not go up (the receipt is saved without it) — never a plain "저장됨" then.
    function showSaved(qid, r, id, noFile) {
      const edit = () => { const x = R.receipts.get(id); openReceipt(x ? { id, ...x } : { id, ...r }); };
      const undo = async () => {
        try {
          await R.col("receipts").doc(id).delete(); qDel(qid);
          // A mail receipt taken back must not come back on the next poll: put its mail on the dead-letter list.
          if (r.gmailId) await R.col("mailq").doc(r.gmailId).update({ state: "dead", why: "되돌림", doneAt: new Date().toISOString() }).catch(() => {});
        } catch {}
      };
      if (r.vendor === "업체 미확인") {
        qSet(qid, { kind: "dup", head: `${money(r.cents)} 저장됨 · 업체명을 넣어 주세요`, sub: describe(r) + " · 영수증에 가게 이름이 없습니다",
          actions: [{ label: "되돌리기", variant: "ghost", onClick: undo }, { label: "업체명 입력", onClick: () => { edit(); qDel(qid); } }] });
        return;
      }
      if (noFile) {
        qSet(qid, { kind: "dup", head: `${r.vendor} ${money(r.cents)} 파일 없이 저장됨`, sub: `영수증 파일을 올리지 못했습니다: ${noFile} · ${describe(r)}`, actions: [{ label: "되돌리기", variant: "ghost", onClick: undo }, { label: "닫기", variant: "secondary", onClick: () => qDel(qid) }] });
        return;
      }
      qSet(qid, { kind: "ok", head: `${r.vendor} ${money(r.cents)} 저장됨`, sub: describe(r), actions: [{ label: "되돌리기", variant: "ghost", onClick: undo }, { label: "수정", variant: "secondary", onClick: edit }] });
      setTimeout(() => qDel(qid), 12000);
    }
    // A drop of several files gets one summary row: 새로 n · 이미 있음 m · 읽지 못함 k, and one button to skip every duplicate.
    function batchOf(total) {
      const b = { id: ++R.qid, total, done: 0, saved: 0, dup: 0, err: 0, skips: new Map() };
      b.bump = (k) => {
        if (k) { b[k]++; b.done++; }
        const end = b.done >= b.total, wait = b.skips.size;
        qSet(b.id, { kind: end ? (b.err ? "err" : wait ? "dup" : "ok") : "busy", head: end ? `영수증 ${b.total}개 처리 끝` : `영수증 ${b.done + 1}/${b.total} 처리 중…`,
          sub: `새로 ${b.saved} · 이미 있음 ${b.dup}${b.err ? ` · 읽지 못함 ${b.err}` : ""}${wait ? ` · 확인 필요 ${wait}` : ""}`,
          actions: [...(wait ? [{ label: `중복 ${wait}건 모두 건너뛰기`, variant: "secondary", onClick: () => { for (const f of [...b.skips.values()]) f(); } }] : []),
            ...(end && !wait ? [{ label: "닫기", variant: "ghost", onClick: () => qDel(b.id) }] : [])] });
      };
      setQueue((q) => [{ id: b.id, pin: true, kind: "busy", head: `영수증 ${total}개 받음`, sub: "같은 파일은 분석 전에 건너뜁니다" }, ...q]);
      return b;
    }
    // Receipt intake (src/expense/intake.js): made once per page; the queue rows below only follow its messages.
    R.saveAuto = saveAuto;
    if (!R.intake) {
      R.bus = createBus(); R.batches = new Map(); R.jobQ = new Map();
      R.holder = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      R.ready = new Promise((res) => { R.setReady = res; });
      R.intake = createIntake({ bus: R.bus, workers: 3, ready: () => R.ready, db: () => R.db, assets: () => R.assets, sample: () => R.sample, img: () => R.img,
        receipts: () => R.receipts, room: () => R.room, me: () => R.holder, who: () => R.lastPayer || "", trust: () => R.trip.mailTrust, save: (r, u) => R.saveAuto(r, u), mcp: () => R.mcp, qdoc: (id) => R.col("mailq").doc(id),
        supersede: (id, patch) => R.col("receipts").doc(id).update({ ...patch, updatedAt: new Date().toISOString() }),
        linkMail: (id, gmailId, url) => R.col("receipts").doc(id).update({ gmailId, ...(url ? { gmailUrl: url } : {}), updatedAt: new Date().toISOString() }),
        relink: (id, up) => R.col("receipts").doc(id).update({ origId: up.id, origType: okType(up.contentType), origArchived: false, updatedAt: new Date().toISOString() }) });
      R.bus.on("*", (m) => R.onIntake?.(m));
    }
    // 메일 스케줄러 (src/expense/mailwatch.js): while this trip has 자동 가져오기 on, new receipt mails go to the intake.
    // Producer: this viewer's own Gmail → the central queue. Consumer: the central queue → the ledger (below).
    R.mailSeen = R.mailSeen || new Set();
    const mailQ = mailQuery("uber", dates);
    // mailPoll: this device's last look at its Gmail, for the 메시지 흐름 sheet; mailLog: what the intake did with mail here.
    const [mailPoll, setMailPoll] = useState(null);
    const [mailLog, setMailLog] = useState([]);
    R.onMailRows = (rows) => {
      const ledgerIds = new Set([...R.receipts.values()].map((x) => x.gmailId).filter(Boolean));
      const fresh = newMails(rows, { ledgerIds, queuedIds: new Set((R.mailq || new Map()).keys()), seen: R.mailSeen });
      for (const m of fresh) R.mailSeen.add(m.id);
      setMailPoll({ at: new Date().toISOString(), rows: rows.length, fresh: fresh.length });
      if (fresh.length) R.intake.submitMails(fresh);
      return fresh.length;
    };
    useEffect(() => {
      if (!dbReady || !loaded || !trip.mailAuto || !caps.mail || !caps.sample) return;
      return startMailWatch({ mcp: R.mcp, query: mailQ, onError: (e) => setMailPoll({ at: new Date().toISOString(), err: mailErr(e) }), onRows: (rows) => R.onMailRows(rows) });
    }, [dbReady, loaded, trip.mailAuto, caps.mail, caps.sample, mailQ]);
    // Consumer: every open app listens to the central queue; each new message is applied once (lease) by whoever gets it.
    const [mailq, setMailq] = useState(() => new Map());
    useEffect(() => {
      if (!dbReady || !loaded) return;
      return R.col("mailq").onSnapshot((qs) => {
        const m = new Map(qs.docs.map((d) => [d.id, { id: d.id, ...(d.data() || {}) }]));
        R.mailq = m; setMailq(m);
        const fresh = [...m.values()].filter((x) => x.state === "new");
        if (fresh.length) R.intake.submitQueued(fresh);
      }, () => {});
    }, [dbReady, loaded, tripId]);
    const MAIL_EV = { posted: (m) => m.state === "dead" ? "영수증이 아님 → 실패 목록" : "큐에 넣음", saved: () => "장부에 새 영수증", superseded: () => "같은 주문 금액 바꿈", linked: () => "있는 영수증에 원본 연결",
      duplicate: () => "이미 있음", busy: () => "다른 기기가 처리 중", retry: (m) => `다시 시도 ${m.attempt}`, failed: (m) => "실패 · " + errText(m.error) };
    R.onIntake = (m) => {
      if (m.mail && MAIL_EV[m.type]) { const d = new Date(); setMailLog((l) => [{ t: `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`, text: `${String(m.name).slice(0, 50)} — ${MAIL_EV[m.type](m)}` }, ...l].slice(0, 40)); }
      const b = m.batch ? R.batches.get(m.batch) : null, qid = R.jobQ.get(m.job);
      const close = { label: "닫기", variant: "ghost", onClick: () => qDel(qid) };
      switch (m.type) {
        case "batch": R.batches.set(m.batch, batchOf(m.total)); break;
        case "too_many": { const id = ++R.qid; setQueue((q) => [{ id, kind: "err", head: `한 번에 ${m.max}개까지 받습니다`, sub: `나머지 ${m.left}개는 받지 않았습니다. 나눠서 다시 넣어 주세요.`, actions: [{ label: "닫기", variant: "ghost", onClick: () => qDel(id) }] }, ...q]); break; }
        case "received": R.jobQ.set(m.job, qAdd(m.name)); break;
        case "posted": qDel(qid); b?.bump(m.state === "dead" ? "err" : "saved"); break; // handed to the central queue
        case "duplicate":
          if (b || m.mail) { qDel(qid); b?.bump("dup"); break; }
          qSet(qid, { kind: "dup", head: m.inflight ? "같은 파일을 이미 처리하고 있습니다" : "이미 올린 파일입니다", sub: m.receipt ? `${m.receipt.vendor} ${money(m.receipt.cents)} · ${describe(m.receipt)}` : m.name, actions: [close] });
          break;
        case "busy":
          if (b) { qDel(qid); b.bump("dup"); break; }
          qSet(qid, { kind: "dup", head: "다른 기기에서 처리하고 있습니다", sub: `${m.name} · 끝나면 목록에 들어옵니다`, actions: [close] });
          break;
        case "retry": qSet(qid, { head: `분석 중… 다시 시도 ${m.attempt}` }); break;
        case "read": if (m.cached) qSet(qid, { sub: `${m.name} · 저장해 둔 분석 결과를 씁니다` }); break;
        case "review": {
          const { receipt: r, upload, dup, file, noFile } = m;
          // Skipping removes the file just uploaded, so no orphan is left in storage.
          const done = () => { b?.skips.delete(qid); b?.bump(); };
          const skip = () => { if (upload) R.assets?.delete(upload.id).catch(() => {}); qDel(qid); done(); };
          if (b) { b.skips.set(qid, skip); b.dup++; b.done++; b.bump(); }
          qSet(qid, { kind: "dup", head: "이미 있는 영수증 같습니다", sub: `${r.vendor} ${money(r.cents)} · ${describe(r)} · 있는 것: ${dup.time || "시각 없음"} ${dup.vendor}`, actions: [
            { label: "건너뛰기", variant: "ghost", onClick: skip },
            { label: "그래도 추가", onClick: async () => { try { const st = upload && file ? await storeReceiptFile(R.assets, file, { box: r.box, original: upload }).catch(() => upload) : upload; showSaved(qid, r, await saveAuto(r, st), noFile); if (b) { b.dup--; b.saved++; } done(); } catch (e) { qSet(qid, { kind: "err", head: "저장하지 못했습니다", sub: errText(e), actions: [] }); } } },
          ] });
          break;
        }
        case "saved": showSaved(qid, m.receipt, m.id, m.noFile); b?.bump("saved"); break;
        case "superseded":
          qSet(qid, { kind: "ok", head: "같은 주문의 새 메일로 금액을 바꿨습니다", sub: `${m.receipt.vendor} ${money(m.was)} → ${money(m.receipt.cents)} (팁·요금 변경)`, actions: [close] });
          setTimeout(() => qDel(qid), 15000);
          break;
        case "linked":
          if (b) { qDel(qid); b.bump("saved"); break; }
          qSet(qid, { kind: "ok", head: "메일을 원본으로 연결했습니다", sub: `${m.receipt.vendor} ${money(m.receipt.cents)} · ${describe(m.receipt)}`, actions: [close] });
          setTimeout(() => qDel(qid), 12000);
          break;
        case "relinked":
          if (b) { qDel(qid); b.bump("dup"); break; }
          qSet(qid, { kind: "ok", head: "원본을 다시 연결했습니다", sub: `${m.receipt.vendor} ${money(m.receipt.cents)} · ${describe(m.receipt)}`, actions: [close] });
          setTimeout(() => qDel(qid), 12000);
          break;
        case "failed": {
          // Background mail work stays quiet: a passing error is tried again at the next poll.
          if (m.mail) { qDel(qid); b?.bump("err"); R.mailSeen.delete(m.mail); break; }
          b?.bump("err");
          if (m.error?.code === "bad_file") { qSet(qid, { kind: "err", head: "올리지 않은 파일입니다", sub: errText(m.error) + " · " + m.name, actions: [close] }); break; }
          const upload = m.upload;
          // 닫기 = 이 파일은 쓰지 않음: 방금 올린 파일을 지워 저장 공간에 남지 않게. 직접 입력을 고르면 그 파일을 붙임.
          const drop = { ...close, onClick: () => { if (upload) R.assets?.delete(upload.id).catch(() => {}); qDel(qid); } };
          qSet(qid, { kind: "err", head: isQuota(m.error) ? "저장하지 못했습니다" : "자동으로 읽지 못했습니다", sub: errText(m.error) + " · " + m.name, actions: [
            drop, { label: "직접 입력", onClick: () => openReceipt(null, upload ? { fileId: upload.id, fileType: okType(upload.contentType) } : null) },
          ] });
          break;
        }
      }
    };
    // Rows confirmed in the mail sheet: one batch, then a toast that can take them all back out.
    // links: receipts already in the ledger (their PDF was dropped in) that get this mail as their 원본.
    async function saveMail(list, links = []) {
      if (!R.db) throw new Error("저장소에 연결되지 않았습니다.");
      const now = new Date().toISOString(), ids = [];
      for (const l of links) await R.col("receipts").doc(l.id).update({ gmailId: l.gmailId, ...(l.gmailUrl ? { gmailUrl: l.gmailUrl } : {}), updatedAt: now });
      const payer = R.payers.includes(R.lastPayer) ? R.lastPayer : R.meName && R.payers.includes(R.meName) ? R.meName : "";
      for (const r of list) { const ref = await R.col("receipts").add({ ...r, payer, source: "gmail", createdAt: now, updatedAt: now }); ids.push(ref.id); markFresh(ref.id); }
      if (list[0]) setSel(list[0].date);
      if (!ids.length) { say(`메일 원본 ${links.length}건을 연결했습니다`); return; }
      say(`메일 영수증 ${ids.length}건을 넣었습니다${links.length ? ` · 원본 연결 ${links.length}건` : ""}`, async () => { for (const id of ids) await R.col("receipts").doc(id).delete().catch(() => {}); });
    }
    const enqueue = (files) => R.intake.submit([...files]);
    R.enqueue = enqueue;

    useEffect(() => {
      let depth = 0;
      const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
      const enter = (e) => { if (hasFiles(e)) { depth++; setDrag(e.dataTransfer?.items?.length || true); } };
      const leave = () => { depth = Math.max(0, depth - 1); if (!depth) setDrag(false); };
      const over = (e) => e.preventDefault();
      const drop = (e) => { e.preventDefault(); depth = 0; setDrag(false); const fs = [...(e.dataTransfer?.files || [])]; if (fs.length) R.enqueue(fs); };
      window.addEventListener("dragenter", enter); window.addEventListener("dragleave", leave); window.addEventListener("dragover", over); window.addEventListener("drop", drop);
      return () => { window.removeEventListener("dragenter", enter); window.removeEventListener("dragleave", leave); window.removeEventListener("dragover", over); window.removeEventListener("drop", drop); };
    }, []);

    // keep the selected day chip in view
    const stripRef = useRef(null);
    // --bar-h: the bottom bar's live height (it grows with a 휴게 예약 line or larger text), for things that sit just
    // above it — the report's send row, the snackbar and the page's last row. On wide screens the bar is only the
    // floating work card (#dock, 20px above the edge), so it is that card plus its gap (critique 2 F3).
    useEffect(() => {
      const bar = document.getElementById("bottomBar"), dock = document.getElementById("dock"); if (!bar || !window.ResizeObserver) return;
      // Both can be fixed at once (wide: the bar is a 0-high fixed shell around the floating card), so take the taller.
      const put = () => document.documentElement.style.setProperty("--bar-h", Math.max(getComputedStyle(bar).position === "fixed" ? bar.offsetHeight : 0,
        dock && getComputedStyle(dock).position === "fixed" ? dock.offsetHeight + 28 : 0) + "px");
      const ro = new ResizeObserver(put); ro.observe(bar); if (dock) ro.observe(dock); put(); addEventListener("resize", put);
      return () => { ro.disconnect(); removeEventListener("resize", put); };
    }, []);
    // Keep the chosen date chip whole and centred in the strip (critique F23). Scroll the strip itself, not the page, and
    // again once the web fonts have loaded and the chips have their final widths.
    useEffect(() => {
      const fit = () => { const el = stripRef.current, c = el?.querySelector('[aria-pressed="true"]'); if (!el || !c) return;
        // Measured against the strip itself (offsetLeft counts from whatever ancestor is positioned).
        el.scrollLeft = Math.max(0, el.scrollLeft + c.getBoundingClientRect().left - el.getBoundingClientRect().left - (el.clientWidth - c.offsetWidth) / 2); };
      fit(); document.fonts?.ready?.then(fit);
      // The strip is drawn again on another tab (보고 shows it only for 일일 보고): centre again then (critique 2 F9).
    }, [day, dates.length, tab, rMode]);

    // One tap on 해결: the issue ends now; the toast offers 되돌리기.
    const issueAct = {
      notes: (id) => notesIdx.byIssue.get(id) || [],
      // 현장 문서 kept in the ledger that are about this issue, and opening one in 보고 › 현장 문서.
      docs: (id) => (lead ? [...reports.values()].filter((r) => r.kind === "doc" && r.issues.includes(id)) : []),
      openDoc: (d) => { setRMode("docs"); setDocOpen(d.id); goTab("report"); },
      mine, nameOf, meId: me.id,
      addNote: (x) => openNote(-1, [], { date: todayStr() >= x.date ? todayStr() : x.date, issues: [x.id] }),
      openNoteAt: (e) => openNote(e.i, [], { date: e.date }),
      resolve: async (x) => {
        const ref = R.col("issues").doc(x.id), n = nowHM(), d = todayStr(), endDate = d < x.date ? x.date : d;
        try {
          await ref.update({ endDate, endTime: n, updatedAt: new Date().toISOString() });
          const mins = issueSpan({ ...x, legacyDone: false, endDate, endTime: n }).mins;
          say(`해결로 기록했습니다 · ${n}${mins != null ? ` (${hm(mins)} 걸림)` : ""}`, () => ref.update({ endDate: "", endTime: "" }));
        } catch (e) { setBanner("저장하지 못했습니다: " + (e?.message || "")); }
      },
    };
    const ctx = {
      me: me.id, meName: me.name, lead, mine, nameOf,
      db: () => R.db, col: (n) => R.col(n), cfgRef: () => R.cfgRef(), tripId, trips, setTripId, assets: () => R.assets, receipt: (id) => R.receipts.get(id), issue: (id) => R.issues.get(id),
      hasAssets: caps.assets, hasDict: caps.dict, micOn, mic, stopMic,
      // 영수증 창에서 메일 영수증 본문 보기: the viewer's own mailbox only (another member's mail is a tool_error).
      hasMail: caps.mail, readMail: async (id) => {
        const p = (await R.mcp.callTool(GMAIL, "get_message", { messageId: id, messageFormat: "PLAIN_TEXT" })).payload || {};
        return { subject: String(p.subject || "").slice(0, 200), body: String(p.plaintextBody || p.snippet || "").slice(0, 8000) };
      },
      saved: (id, date) => { markFresh(id); setSel(date); },
      issueSaved: (date) => setSel(date), openMsg: () => setSheet({ type: "msg", key: Date.now() }),
      // 결제한 사람: the trip's names, plus mine when the lead hasn't listed me (every tester looked for their own name first).
      // A new receipt starts on the last payer picked on this device, else on me.
      // 고쳐 달라는 요청: a 팀원 who can't edit a receipt leaves one line on it; whoever can edit it clears it.
      // Same day, same category, within an hour: four testers adding a lunch saw a 3-person lunch already there and
      // wondered whether it was the same meal. Shown, never blocking.
      nearby: (date, time, cat) => { const m = toMin(time); return m == null ? [] : (rDays.get(date) || []).filter((x) => x.category === cat && toMin(x.time) != null && Math.abs(toMin(x.time) - m) <= 60).slice(0, 3); },
      // A fix request may carry the right amount (testers: "let me say what it should be"); the lead applies it in one tap.
      askApply: async (id) => {
        const r = R.receipts.get(id); if (!r?.ask?.cents) return;
        const back = { cents: r.cents, ask: r.ask };
        await R.col("receipts").doc(id).update({ cents: r.ask.cents, ask: null });
        say(`${r.vendor || "영수증"} ${money(back.cents)} → ${money(r.ask.cents)}로 고쳤습니다`, () => R.col("receipts").doc(id).update(back));
      },
      askFix: async (id, text, cents) => { await R.col("receipts").doc(id).update({ ask: text || cents ? { by: R.me || "", text: (text || "").slice(0, 200), at: new Date().toISOString(), ...(cents ? { cents } : {}) } : null }); say(text ? "고쳐 달라는 요청을 남겼습니다. 팀장 화면의 이 영수증에 보입니다." : "요청을 처리함으로 표시했습니다."); },
      toast: say, members: payers, lastPayer: () => (payers.includes(lastPayer) ? lastPayer : me.name && payers.includes(me.name) ? me.name : ""), setLastPayer,
      vendors: [...new Set([...receipts.values()].map((r) => r.vendor).filter((v) => v && v !== "업체 미확인"))].sort(),
    };
    const closeSheet = () => setSheet(null);
    // 메시지 흐름의 조치: each returns the line the sheet shows when it worked.
    async function msgAct(k, m) {
      const q = (id) => R.col("mailq").doc(id);
      if (k === "poll") {
        try { const res = await R.mcp.callTool(GMAIL, "search_threads", { query: mailQ, pageSize: 50, view: "THREAD_VIEW_MINIMAL" }); const n = R.onMailRows(mailRows(res.payload)); return n ? `새 메일 ${n}통을 큐에 넣고 있습니다` : "새 메일이 없습니다"; }
        catch (e) { setMailPoll({ at: new Date().toISOString(), err: mailErr(e) }); throw new Error(mailErr(e)); }
      }
      if (k === "auto") { if (!lead) throw new Error("자동 가져오기는 팀장이 켭니다."); try { await R.cfgRef().update({ mailAuto: true }); } catch (e) { throw new Error(saveErr(e)); } return "자동 가져오기를 켰습니다"; }
      if (k === "apply") { R.intake.submitQueued([m]); return "이 기기에서 반영합니다"; }
      if (k === "applyAll") { R.intake.submitQueued(m.list); return `${m.list.length}건을 이 기기에서 반영합니다`; }
      if (k === "retry") { // back through the producer: the queue row goes, the mail is read again from this mailbox
        if (!caps.mail || !caps.sample) throw new Error("이 화면에선 메일을 읽을 수 없습니다. 메일을 받은 사람의 앱에서 해 주세요.");
        await q(m.id).delete(); R.mailSeen.delete(m.id); R.intake.submitMails([{ id: m.id, subject: m.subject || "", date: m.mailDate || "" }]);
        return "다시 읽고 있습니다";
      }
      if (k === "ignore") { await q(m.id).update({ state: "done", how: "무시함", doneAt: new Date().toISOString() }); return "무시했습니다"; }
      if (k === "manual") { await q(m.id).update({ state: "done", how: "무시함", doneAt: new Date().toISOString() }); openReceipt(null); return ""; }
      if (k === "receipt") { const x = R.receipts.get(m.receiptId); if (!x) throw new Error("영수증이 장부에 없습니다(지워졌을 수 있음)."); openReceipt({ id: m.receiptId, ...x }); return ""; }
    }
    // One-tap attendance from the ＋ sheet: 출근 · 휴게 시작 · 휴게 끝 · 퇴근 (closes an open break on the way out).
    // The shift the dock works on: today, or yesterday's shift still running past midnight (flex: work belongs to the
    // day it started). missedDay: the latest earlier day clocked in and never out (퇴근 누락).
    const yd = addDays(t, -1), ydw = workOf(rDays.get(yd) || [], days.get(yd), trip, yd);
    const shiftDay = workOf(rDays.get(t) || [], days.get(t), trip, t).state === "before" && openShift(yd, ydw) ? yd : t;
    const missedDay = [...dates].reverse().find((d) => d < t && d !== shiftDay && ["working", "break"].includes(workOf(rDays.get(d) || [], days.get(d), trip, d).state) && days.get(d)?.type !== "휴무");
    const suggestEnd = (d) => lastActivity(d, workOf(rDays.get(d) || [], days.get(d), trip, d), issueList, rDays.get(d) || [], days.get(d)?.collectLog);
    // Minutes worked on the other days of d's week (Mon–Sun), for the 52-hour line in 근무 확정.
    const weekOther = (d) => {
      const [y, m, dd] = d.split("-").map(Number), b = new Date(y, m - 1, dd); b.setDate(b.getDate() - ((b.getDay() + 6) % 7));
      let sum = 0;
      for (let i = 0; i < 7; i++) { const x = new Date(b); x.setDate(b.getDate() + i); const k = todayStr(x); if (k !== d) sum += workOf(rDays.get(k) || [], days.get(k), trip, k).worked || 0; }
      return sum;
    };
    const openEnd = (d, suggest) => setSheet({ type: "end", key: Date.now(), date: d, suggest });
    const clock = (k) => {
      const sd = shiftDay, tw = workOf(rDays.get(sd) || [], days.get(sd), trip, sd), n = nowHM();
      // flex: 퇴근 is two steps — [지금 퇴근] opens 근무 확정, [퇴근하기] there records it.
      if (k === "end") { openEnd(sd, null); return; }
      const patch = k === "start" ? { start: n } : { breaks: breaksAfter(tw, k, n) };
      setSel(sd); saveUndo(sd, patch, clockMsg(patch, tw));
    };
    const goDay = (d) => { setSel(d); window.scrollTo({ top: 0, behavior: "smooth" }); };

    // 좌우로 넘기기. On the page body a swipe — a finger, or two fingers on a trackpad — moves between the tabs: the page
    // follows the gesture and the next tab slides in from that side (a little resistance past the first and last tab).
    // On the header (title and date row) a swipe still moves between days. Inputs, dialogs and wide tables that can
    // scroll sideways keep the gesture for themselves.
    const pagerRef = useRef(null), sw = useRef(null), slideIn = useRef(0), pageRef = useRef(null);
    useEffect(() => { if (me.known && !lead && tab === "report") setTab("day"); }, [me.known, lead, tab]);
    // Catch-up for the lead: a closed day of the last 3 with no daily report yet (퇴근 pressed by a teammate, or the
    // app closed before the draft finished) gets its draft when the lead opens the app. Once per day per visit.
    useEffect(() => {
      if (!loaded || !me.known || !lead) return;
      R.autoTried ||= new Set();
      for (const d of dates.filter((x) => x <= t && x >= addDays(t, -3)).reverse()) {
        if (R.autoTried.has(d) || !days.get(d)?.end || reports.get("d-" + d)?.text) continue;
        R.autoTried.add(d); autoDraft(d, true);
      }
    }, [loaded, me.known, lead, days, reports]);
    useEffect(() => {
      if (!R.user) return;
      const ids = new Set();
      for (const m of [receipts, issues, changes]) for (const r of m.values()) { if (r.by) ids.add(r.by); if (r.ask?.by) ids.add(r.ask.by); for (const u of r.updates || []) if (u.by) ids.add(u.by); }
      for (const d of days.values()) { if (d.startBy) ids.add(d.startBy); if (d.endBy) ids.add(d.endBy); for (const e of d.edits || []) if (e.by) ids.add(e.by); }
      ids.delete(me.id);
      if (!ids.size) return;
      R.user.profiles([...ids]).then((ps) => setNames(new Map(Object.values(ps).map((p) => [p.id, p.name])))).catch(() => {});
    }, [receipts, issues, changes, days, me.id]);
    const pages = lead ? PAGES : PAGES.filter(([k]) => k !== "report");
    const pageAt = pages.findIndex(([k]) => k === tab);
    // The pages go round: past 보고 comes 오늘 again, and before 오늘 is 보고.
    const hasNext = () => pages.length > 1;
    const follow = (dx) => {
      const el = pagerRef.current; if (!el) return;
      const d = hasNext(dx < 0 ? 1 : -1) ? dx : dx * 0.25;
      el.style.transition = "none"; el.style.transform = `translateX(${d}px)`; el.style.opacity = String(1 - Math.min(0.35, Math.abs(d) / 900));
    };
    const settle = () => { const el = pagerRef.current; if (!el) return; el.style.transition = "transform .22s ease, opacity .22s"; el.style.transform = ""; el.style.opacity = ""; };
    const pageTo = (dir) => { if (!hasNext(dir)) { settle(); return false; } const [k, v] = pages[(pageAt + dir + pages.length) % pages.length]; slideIn.current = dir; setTab(k, v); window.scrollTo({ top: 0 }); buzz(); return true; };
    pageRef.current = { follow, settle, pageTo };
    useEffect(() => { // the new tab comes in from the side the gesture went to
      const el = pagerRef.current, dir = slideIn.current; slideIn.current = 0; if (!el || !dir) return;
      el.style.transition = "none"; el.style.transform = `translateX(${dir * 28}%)`; el.style.opacity = "0";
      void el.offsetWidth; el.style.transition = "transform .24s cubic-bezier(.2,.8,.2,1), opacity .24s"; el.style.transform = ""; el.style.opacity = "";
    }, [tab]);
    // 검색 단축키: ⌘K / Ctrl+K anywhere, ⌘Space where macOS has not taken it for Spotlight, and / when not typing.
    useEffect(() => {
      const onKey = (e) => {
        const typing = e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable=true]");
        const hit = ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === "k" || e.key === "K" || (e.metaKey && e.code === "Space"))) || (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey);
        // C 수집 확인 · I 이슈 (not while typing or with a sheet open; 출퇴근 has no key, a slip there costs too much).
        const plain = !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing && !document.querySelector("[role=dialog]");
        if (plain && (e.key === "c" || e.key === "C")) { e.preventDefault(); setSheet((cur) => cur || { type: "collect", key: Date.now() }); return; }
        if (plain && (e.key === "i" || e.key === "I")) { e.preventDefault(); setSheet((cur) => cur || { type: "issue", key: Date.now(), x: null, date: R.day }); return; }
        if (!hit || e.isComposing) return;
        e.preventDefault();
        setSheet((cur) => (cur?.type === "search" ? cur : { type: "search", key: Date.now() }));
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, []);
    useEffect(() => { // another day fades in, so the change is seen even when the numbers look alike
      const el = pagerRef.current; if (!el) return; el.classList.remove("day-in"); void el.offsetWidth; el.classList.add("day-in");
    }, [day]);
    const swStart = (e) => {
      if (e.touches.length !== 1 || e.target.closest("input,textarea,select,.no-swipe,[role=dialog]")) { sw.current = null; return; }
      sw.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, days: !!e.target.closest("header"), axis: "" };
    };
    const swMove = (e) => {
      const s0 = sw.current; if (!s0 || s0.days) return;
      const dx = e.touches[0].clientX - s0.x, dy = e.touches[0].clientY - s0.y;
      if (!s0.axis && Math.hypot(dx, dy) > 10) s0.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
      if (s0.axis === "x") follow(dx);
    };
    const swEnd = (e) => {
      const s0 = sw.current; sw.current = null; if (!s0) return;
      const dx = e.changedTouches[0].clientX - s0.x, dy = e.changedTouches[0].clientY - s0.y;
      if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) { settle(); return; }
      if (!s0.days) { pageTo(dx < 0 ? 1 : -1); return; }
      const i = dates.indexOf(day) + (dx < 0 ? 1 : -1);
      if (i >= 0 && i < dates.length) { setSel(dates[i]); buzz(); }
    };
    // Trackpad: horizontal wheel deltas add up while the page follows; past a threshold it turns one tab, then waits for
    // the fingers (and the momentum after them) to stop before another turn. preventDefault also stops the browser's
    // own back/forward swipe here.
    useEffect(() => {
      const g = { x: 0, done: false, timer: 0 };
      const onWheel = (e) => {
        if (e.ctrlKey || (!g.x && !g.done && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return;
        const t = e.target instanceof Element ? e.target : null;
        if (!t || document.querySelector("[role=dialog]")) return;
        const f = t.closest("input,textarea,select"); if (f && f === document.activeElement) return;
        for (let el = t; el && el !== document.body; el = el.parentElement)
          if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return;
        e.preventDefault();
        clearTimeout(g.timer); g.timer = setTimeout(() => { if (!g.done) pageRef.current.settle(); g.x = 0; g.done = false; }, 180);
        if (g.done) return;
        g.x -= e.deltaX; pageRef.current.follow(g.x);
        if (Math.abs(g.x) > 110) { g.done = true; pageRef.current.pageTo(g.x < 0 ? 1 : -1); }
      };
      window.addEventListener("wheel", onWheel, { passive: false });
      return () => { window.removeEventListener("wheel", onWheel); clearTimeout(g.timer); };
    }, []);

    // ---------- render ----------
    const TITLES = { day: day === t ? "오늘" : short(day), act: "기록", analysis: "분석", report: "보고" };
    const openWork = () => setSheet({ type: "work", key: Date.now() });
    const tw = day === shiftDay ? w : workOf(rDays.get(shiftDay) || [], days.get(shiftDay), trip, shiftDay); // the dock is about the running shift
    const goTab = (k) => { setTab(k, k === "act" ? "timeline" : undefined); window.scrollTo({ top: 0 }); };
    const openChange = (c) => setSheet({ type: "change", key: Date.now(), c, date: day });
    const openNote = (i, refs, o = {}) => setSheet({ type: "note", key: Date.now(), i: i ?? -1, date: o.date || day, refs: refs || [], issueIds: o.issues || [] });
    // The issues a note on `date` can be about: that day's, the ones open then, and the ones it already names.
    const noteIssues = (date, keep = []) => issueList.filter((x) => x.date === date || keep.includes(x.id) || (x.date < date && (issueSpan(x).open || (x.endDate || x.date) >= date)))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    return html`<${IssueCtx.Provider} value=${issueAct}>
      <a href="#main" className="skip" onClick=${(e) => { e.preventDefault(); const m = document.getElementById("main"); m?.focus(); m?.scrollIntoView(); }}>본문 바로가기</a>
      <div id="shell" className="mx-auto flex min-h-[70vh] max-w-xl flex-col gap-4 pt-2" onTouchStart=${swStart} onTouchMove=${swMove} onTouchEnd=${swEnd} onTouchCancel=${() => { sw.current = null; settle(); }}>
        <header className="grid grid-cols-1 gap-3">
          <div id="appbar" className="appbar glass sticky z-30 -mt-2 flex items-center justify-between gap-2 py-2 transition-shadow" style=${{ top: "env(safe-area-inset-top, 0px)" }}>
            <button id="tripName" type="button" aria-haspopup="dialog" onClick=${() => setSheet({ type: "trips", key: Date.now() })}
              className="hit inline-flex h-9 min-w-0 max-w-[60%] items-center gap-1 rounded-full bg-card pl-4 pr-3 text-sm font-semibold hover:bg-accent">
              <span className="truncate">${trip.name}</span><${Icon} n="chevron" size=${15} sw=${2.6} className="rotate-90" /><span className="sr-only">(출장 바꾸기)</span>
            </button>
            <div className="-mr-1 flex shrink-0 items-center gap-2">
              <${Button} id="searchBtn" variant="ghost" size="icon" className="rounded-full" aria-label="검색: 이슈·영수증·업무 일지 (⌘K)" aria-keyshortcuts="Meta+K Control+K /" title="검색 (⌘K)" aria-haspopup="dialog" onClick=${() => setSheet({ type: "search", key: Date.now() })}><${Icon} n="search" size=${21} /><//>
              <${Button} id="helpBtn" variant="ghost" size="icon" className="rounded-full" aria-label="도움말" aria-haspopup="dialog" onClick=${() => setSheet({ type: "help", key: Date.now() })}><${Icon} n="help" size=${21} /><//>
              <${Button} id="settingsBtn" variant="ghost" size="icon" className="rounded-full" aria-label=${lead ? "출장 설정" : "설정"} aria-haspopup="dialog" onClick=${() => setSheet({ type: "settings", key: Date.now() })}><${Icon} n="settings" size=${21} /><//>
            </div>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3">
            ${/* The tab's name is already in the bottom bar (and 기록's views in its switch), so the visible headline is
                 the day; the h1 keeps the tab name for screen readers and the document outline. */""}
            <h1 className="sr-only">${TITLES[tab]}</h1>
            <p id="dayHead" className="text-[1.625rem] font-medium leading-tight tracking-tight">${tab === "analysis" ? "출장 전체" : tab === "report" && rMode !== "daily" ? (rMode === "formal" ? "용역 보고서" : rMode === "docs" ? "현장 문서" : "기간 보고") : dayLabel(day)}</p>
            <p id="tripSub" className="text-sm text-muted-foreground">${tab === "report" && rMode === "docs" ? "장부에 함께 둔 트러블슈팅 글과 문서" : tab === "report" && rMode !== "daily" ? "보고 기간은 아래에서 고릅니다" : [tab !== "analysis" && day === t && "오늘", dayN ? `${dayN}일차` : ""].filter(Boolean).join(" · ")}</p>
          </div>
          ${tab !== "analysis" && !(tab === "report" && rMode !== "daily") && html`<div className="flex items-center gap-1">
            <${Button} id="prevDay" variant="ghost" size="icon-sm" className="shrink-0 rounded-full" aria-label="이전 날짜" disabled=${dates.indexOf(day) <= 0} onClick=${() => setSel(dates[dates.indexOf(day) - 1])}><${Icon} n="left" size=${18} sw=${2.4} /><//>
            <div className="no-bar no-swipe fade-xx min-w-0 flex-1 overflow-x-auto" ref=${stripRef}>
              <div id="strip" role="group" aria-label="날짜 선택" className="relative flex w-max gap-2 px-1 py-1">
                ${dates.map((d) => {
                  const dl = rDays.get(d) || [], { free } = sums(dl), [cls] = status(free, lim);
                  const ni = (iDays.get(d) || []).length, p = parts(d), on = d === day;
                  return html`<button key=${d} type="button" data-date=${d} aria-pressed=${on} onClick=${() => setSel(d)}
                    aria-label=${`${dayLabel(d)}${d === t ? " 오늘" : ""}${cls === "over" ? ", 한도 초과" : ""}${ni ? `, 이슈 ${ni}건` : ""}`}
                    className=${cn("dchip hit inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm tabular-nums transition-colors", on ? CHOSEN : "bg-card font-semibold hover:bg-accent")}>
                    ${d === t ? "오늘" : `${p.m}/${p.dd} ${p.wd}`}
                    ${cls === "over" && html`<span aria-hidden="true" className=${cn("h-1.5 w-1.5 rounded-full", on ? "bg-tonal-foreground" : "bg-destructive")} />`}
                    ${ni > 0 && html`<span aria-hidden="true" className=${cn("flag", on ? "text-tonal-foreground" : "text-warning")}><${Icon} n="flag" size=${12} sw=${2.6} /></span>`}
                  </button>`;
                })}
              </div>
            </div>
            <${Button} id="nextDay" variant="ghost" size="icon-sm" className="shrink-0 rounded-full" aria-label="다음 날짜" disabled=${dates.indexOf(day) >= dates.length - 1} onClick=${() => setSel(dates[dates.indexOf(day) + 1])}><${Icon} n="chevron" size=${18} sw=${2.4} /><//>
            ${day !== t && html`<${Button} id="toToday" variant="secondary" size="sm" className="shrink-0 rounded-full" onClick=${() => goDay(t)}>오늘<//>`}
          </div>`}
        </header>
        <main id="main" tabIndex="-1" className="grid grid-cols-1 gap-5 outline-none">
        ${!online && html`<div id="offline" role="status" className="flex items-center gap-3 rounded-2xl bg-card px-4 py-3 text-sm font-medium"><${Icon} n="alert" size=${16} />오프라인입니다. 이 사이 저장하지 못한 기록은 연결되면 저절로 다시 저장합니다.</div>`}
        ${banner && html`<div id="banner" role=${retry ? "alert" : "status"} className="grid gap-2 rounded-2xl bg-warning-container px-4 py-3 text-sm font-medium text-warning-on">
          <p className="flex items-start gap-3"><${Icon} n="alert" size=${16} className="mt-1 shrink-0" /><span className="min-w-0">${banner}</span></p>
          ${retry && html`<div className="flex justify-end gap-2"><${Button} id="bannerClose" variant="ghost" size="sm" onClick=${() => { setBanner(""); setRetry(null); R.retry = null; }}>닫기<//><${Button} id="bannerRetry" size="sm" onClick=${() => retry()}>다시 저장<//></div>`}</div>`}
        ${team.length > 0 && html`<p id="teamLive" role="status" className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm"><${Icon} n="loader" size=${16} className="spin" />다른 기기에서 처리 중: ${team.map((t) => `${t.who} ${t.n}장`).join(" · ")}</p>`}
        <div id="queue" aria-live="polite" className=${queue.length ? "grid gap-2" : "absolute h-0 w-0 overflow-hidden"}>${[...queue.filter((q) => q.pin), ...queue.filter((q) => !q.pin)].map((q) => html`<${QueueItem} key=${q.id} q=${q} />`)}</div>

        <div id="pager" ref=${pagerRef} className="pager grid grid-cols-1 gap-5">
        ${tab === "day" && html`
          <div id="tab-day" className="grid grid-cols-1 gap-5">
            ${me.known && !lead && !welcomed && html`<${TeamWelcome} name=${me.name} onDismiss=${() => { setWelcomed(true); try { localStorage.setItem("welcome:member", "1"); } catch {} }} onHelp=${() => setSheet({ type: "help", key: Date.now() })} />`}
            ${(() => {
              if (!lead || !me.known || day !== t) return null;
              const d = dates.filter((x) => x < t && x >= addDays(t, -3)).reverse().find((x) => reports.get("d-" + x)?.text && !reports.get("d-" + x)?.sentAt);
              return d && html`<${MorningReport} d=${d} rep=${reports.get("d-" + d)} onOpen=${() => { setSel(d); setRMode("daily"); goTab("report"); }} />`;
            })()}
            ${lead && me.known && html`<${ToCheck} asks=${[...receipts.entries()].filter(([, r]) => r.ask).map(([id, r]) => ({ id, ...r })).sort((a, b) => (a.ask.at < b.ask.at ? -1 : 1))} nameOf=${nameOf} onOpen=${(r) => openReceipt(r)} />`}
            ${missedDay && html`<${MissedCard} date=${missedDay} w=${workOf(rDays.get(missedDay) || [], days.get(missedDay), trip, missedDay)} suggest=${suggestEnd(missedDay)} onFill=${() => openEnd(missedDay, suggestEnd(missedDay))} />`}
            ${!(day === shiftDay && openShift(day, w)) && html`<${WorkSummary} w=${w} isToday=${day === t} date=${day} weekTotal=${week.reduce((a, x) => a + (x.m || 0), 0)} onOpen=${openWork} />`}
            <div className="d-left min-w-0">
            <div className="d-goal grid min-w-0"><${GoalCard} g=${goal} onOpen=${() => goTab("analysis")} onSetup=${lead && (() => setSheet({ type: "settings", key: Date.now() }))} /></div>
              ${day === t ? html`<div className="d-short wide-only grid min-w-0"><${Shortcuts} onFiles=${enqueue} onIssue=${() => openIssue(null)} onCollect=${() => setSheet({ type: "collect", key: Date.now() })} onInterim=${lead ? () => setSheet({ type: "interim", key: Date.now() }) : null} /></div>`
                : html`<div className="d-short grid min-w-0"><${Button} id="pastIssue" variant="secondary" size="lg" className="w-full" aria-haspopup="dialog" onClick=${() => openIssue(null)}><${Icon} n="flag" size=${18} />${short(day)} 이슈 남기기<//></div>`}
            </div>
            <div className="d-flow grid min-w-0"><${FlowCard} date=${day} isToday=${day === t} receipts=${list} issues=${dayIssues} carried=${carried} changes=${dayChanges} notes=${dayNotes} lim=${lim} free=${sums(list).free}
              total=${list.reduce((a, r) => a + r.cents, 0)} s=${daySt} onTab=${goTab} onCollect=${() => setSheet({ type: "collect", key: Date.now() })} onWork=${openWork}
              mail=${trip.mailAuto || mailq.size ? mailHealth([...mailq.values()], { auto: trip.mailAuto, can: caps.mail && caps.sample, poll: mailPoll }) : null} onMail=${() => setSheet({ type: "msg", key: Date.now() })} /></div>
          </div>`}

        ${tab === "act" && html`
          <div id="tab-act" className="grid grid-cols-1 gap-3">
            <${MoneyCard} date=${day} list=${list} trip=${trip} compact onOpen=${() => setRecView("money")} />
            ${noRead && html`<${NoRead} />`}
            <${DayTimeline} date=${day} w=${w} isToday=${day === t} receipts=${list} issues=${dayIssues} changes=${dayChanges} onChange=${openChange} notes=${dayNotes} issueMap=${issueMap} onNote=${openNote} carried=${carried} fresh=${fresh} onReceipt=${(r) => openReceipt(r)} onIssue=${openIssue} onAddIssue=${() => openIssue(null)} onAddMore=${() => setSheet({ type: "quick", key: Date.now() })}
              moneyPanel=${html`<div id="tab-money" className="grid min-w-0 [&>*]:min-w-0">
                <${DropZone} id="dropMoney" className="wide-only mx-4 mb-3" onFiles=${enqueue} />
                <${ReceiptList} embedded list=${list} loaded=${loaded} fresh=${fresh} onOpen=${(r) => openReceipt(r)} onManual=${() => openReceipt(null)} />
              </div>`} />
            <${WorkLog} key=${day} w=${w} onSave=${(patch) => saveDay(day, patch)} mic=${caps.dict ? mic : null} micOn=${micOn} open=${logOpen} setOpen=${setLogOpen}
              onReport=${lead ? () => { setRMode("daily"); goTab("report"); } : null} />
          </div>`}

        ${tab === "analysis" && html`<${AnalysisView} g=${goal} trip=${trip} cRows=${cRows} todaySt=${todaySt} daySt=${daySt} tw=${tw} today=${t} day=${day}
          changes=${changeList} issues=${issueList} onDay=${(d) => setSel(d)} onCollect=${() => setSheet({ type: "collect", key: Date.now() })}
          onSettings=${lead ? () => setSheet({ type: "settings", key: Date.now() }) : null} onChange=${openChange} onAddChange=${() => openChange(null)} onIssues=${() => goTab("act")} onIssue=${openIssue} />`}

        ${tab === "report" && lead && html`
          <div id="tab-report" className="grid grid-cols-1 gap-3">
            <${Segmented} id="rMode" className="flex" label="보고 종류" value=${rMode === "trip" ? "기간 보고" : rMode === "formal" ? "용역 보고서" : rMode === "docs" ? "현장 문서" : "일일 보고"} options=${["일일 보고", "기간 보고", "용역 보고서", "현장 문서"]}
              onChange=${(v) => setRMode(v === "기간 보고" ? "trip" : v === "용역 보고서" ? "formal" : v === "현장 문서" ? "docs" : "daily")} />
            ${rMode === "docs" ? html`<${DocsView} docs=${[...reports.values()].filter((r) => r.kind === "doc").sort((a, b) => (b.date || "").localeCompare(a.date || ""))} issues=${issueList} onIssue=${openIssue} openId=${docOpen} />` : rMode === "formal" ? html`<${FormalReport} trip=${trip} rows=${cRows} g=${goal} changes=${changeList} issues=${issueList} notes=${notesIdx.all} dates=${dates} today=${t}
              range=${range} setRange=${setRange} templates=${[...templates.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt))} sampleOk=${caps.sample} sample=${(...a) => R.sample(...a)} sampleJson=${(...a) => R.sample.json(...a)} downloads=${caps.downloads ? R.downloads : null}
              ctx=${ctx} savedOf=${(id) => reports.get(id)} onSettings=${() => setSheet({ type: "settings", key: Date.now() })} />` : rMode !== "trip" ? html`<${DailyReport} date=${day} w=${w} text=${dailyText(day, w, list, dayIssues, trip, daySt, dayChanges, issueList)} sampleOk=${caps.sample} sample=${(...a) => R.sample(...a)} ctx=${ctx} saved=${reports.get("d-" + day)}
              onEdit=${() => { goTab("act"); setTimeout(focusLog, 50); }} />` : html`<${ReportView} st=${stR} range=${range} setRange=${setRange} dates=${dates} today=${t} trip=${trip} sampleOk=${caps.sample} sample=${(...a) => R.sample(...a)}
              downloads=${caps.downloads ? R.downloads : null} onDay=${(d) => { setSel(d); goTab("day"); }} onIssue=${openIssue} onSearch=${() => setSheet({ type: "search", key: Date.now(), scope: "이슈" })} ctx=${ctx} savedTrip=${reports.get(range ? `p-${range.from}~${range.to}` : "trip")} sel=${day} />`}
          </div>`}
        </div>
        </main>
      </div>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">${toast ? toast.text : ""}</div>

      <div id="bottomBar" className="nav glass fixed inset-x-0 bottom-0 z-40">
      <${WorkDock} w=${tw} startedBy=${days.get(shiftDay)?.startBy && days.get(shiftDay).startBy !== me.id ? nameOf(days.get(shiftDay).startBy) : ""} reported=${!!reports.get("d-" + shiftDay)?.sentAt} onReport=${lead && shiftDay === t ? () => { setSel(t); setRMode("daily"); goTab("report"); } : null} busy=${queue.some((q) => q.kind === "busy")} onAdd=${() => setSheet({ type: "quick", key: Date.now() })} prevDay=${shiftDay !== t} onAct=${clock} onBreak=${() => setSheet({ type: "breakAsk", key: Date.now() })} onPlan=${() => setSheet({ type: "plan", key: Date.now(), date: shiftDay })} onOpen=${() => { setSel(shiftDay); setSheet({ type: "work", key: Date.now() }); }} />
      <nav id="tabs" aria-label="주요 메뉴">
        <div className=${cn("relative mx-auto grid h-[4.5rem] max-w-xl items-center px-1", lead ? "grid-cols-4" : "grid-cols-3")}>
          ${[["day", "오늘", "home"], ["act", "기록", "list"], ["analysis", "분석", "chart"], ["report", "보고", "file"]].filter(([k]) => lead || k !== "report").map(([k, label, icon]) => html`
            <button key=${k} type="button" data-tab=${k} aria-current=${tab === k ? "page" : undefined} onClick=${() => { if (k === "day" && sel !== t) setSel(t); /* the tab says 오늘: three of three testers came back from 12/20 in 기록 and read yesterday's money as today's */ if (tab === k) window.scrollTo({ top: 0, behavior: "smooth" }); else slideIn.current = Math.sign(TABS.indexOf(k) - TABS.indexOf(tab)); setTab(k); }}
              className=${cn("group flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors", tab === k ? "font-bold text-foreground" : "font-medium text-muted-foreground")}>
              <span className=${cn("tab-pill grid h-8 w-16 place-items-center rounded-full transition-colors duration-200", tab === k ? "bg-tonal text-tonal-foreground" : "group-hover:bg-accent")}>
                <${Icon} n=${icon} size=${24} sw=${tab === k ? 2.4 : 2} fill=${tab === k} /></span>${label}</button>`)}
        </div>
      </nav>
      </div>

      ${toast && html`<${Toast} t=${toast} onDone=${toastDone} />`}

      ${drag && html`<div id="dropOverlay" className="pointer-events-none fixed inset-0 z-[60] grid place-content-center gap-1 border-2 border-dashed border-brand bg-brand/10 text-center text-base font-semibold text-brand"><span>${typeof drag === "number" && drag > 1 ? `${drag}개를 놓으면` : "놓으면"} 영수증을 분석합니다</span><span className="text-sm font-medium">이미 올린 파일은 건너뜁니다</span></div>`}

      ${sheet?.type === "receipt" && html`<${ReceiptSheet} key=${sheet.key} init=${sheet} ctx=${ctx} onClose=${closeSheet} />`}
      ${sheet?.type === "issue" && html`<${IssueSheet} key=${sheet.key} init=${sheet} ctx=${ctx} onClose=${closeSheet} />`}
      ${sheet?.type === "quick" && html`<${QuickSheet} key=${sheet.key} noRead=${noRead} onClose=${closeSheet} onFiles=${enqueue} onIssue=${() => openIssue(null)} onChange=${() => openChange(null)} onNote=${() => openNote(null)} onManual=${() => openReceipt(null)}
        onCollect=${() => setSheet({ type: "collect", key: Date.now() })} onInterim=${lead && day === t ? () => setSheet({ type: "interim", key: Date.now() }) : null}
        onMail=${caps.mail && caps.sample ? () => setSheet({ type: "mail", key: Date.now() }) : null} />`}
      ${sheet?.type === "msg" && html`<${MessagingSheet} key=${sheet.key} rows=${[...mailq.values()]} poll=${mailPoll} log=${mailLog} auto=${trip.mailAuto} can=${caps.mail && caps.sample} lead=${lead}
        busyN=${R.intake.state().running} me=${lastPayer} ledgerN=${[...receipts.values()].filter((x) => x.gmailId).length} onAct=${msgAct}
        onManualMail=${caps.mail && caps.sample ? () => setSheet({ type: "mail", key: Date.now() }) : null} onManual=${() => openReceipt(null)}
        onPerms=${window.claude?.use ? async () => { try { await (await window.claude.use("permissions"))?.manage(); } catch {} } : null} onClose=${closeSheet} />`}
      ${sheet?.type === "mail" && html`<${GmailSheet} key=${sheet.key} mcp=${R.mcp} sample=${R.sample} dates=${dates} receipts=${receipts} onSave=${saveMail} onClose=${closeSheet} />`}
      ${sheet?.type === "note" && html`<${NoteSheet} key=${sheet.key} date=${sheet.date} i=${sheet.i} refs=${sheet.refs} issueIds=${sheet.issueIds} notes=${normNotes(days.get(sheet.date)?.notes)} receipts=${rDays.get(sheet.date) || []}
        issues=${noteIssues(sheet.date, [...(sheet.issueIds || []), ...((normNotes(days.get(sheet.date)?.notes)[sheet.i] || {}).issues || [])])}
        onSave=${(notes, msg) => { saveDay(sheet.date, { notes }); say(msg); }} onClose=${closeSheet} />`}
      ${sheet?.type === "change" && html`<${ChangeSheet} key=${sheet.key} init=${sheet} scenarios=${[...new Set(changeList.map((c) => c.scenario).filter(Boolean))]} ctx=${ctx} onClose=${closeSheet} />`}
      ${sheet?.type === "plan" && html`<${PlanSheet} key=${sheet.key} date=${sheet.date} w=${workOf(rDays.get(sheet.date) || [], days.get(sheet.date), trip, sheet.date)}
        own=${Array.isArray(days.get(sheet.date)?.breakPlan)} lead=${lead} entry=${planEntry(sheet.date, trip, days.get(sheet.date))} onSave=${(list, scope, to) => savePlan(sheet.date, list, scope, to)} onClose=${() => setSheet(null)} />`}
      ${sheet?.type === "end" && html`<${EndSheet} key=${sheet.key} date=${sheet.date} isToday=${sheet.date === shiftDay} doc=${days.get(sheet.date)} list=${rDays.get(sheet.date) || []} trip=${trip}
        weekOther=${weekOther(sheet.date)} suggest=${sheet.suggest} onClose=${closeSheet}
        onCollect=${() => { setSel(sheet.date); setSheet({ type: "collect", key: Date.now() }); }}
        onSave=${async (patch) => { const d = sheet.date, back = undoOf(d, patch), ok = await saveDay(d, patch); if (ok) { setSel(d); say(`퇴근 ${patch.end} 기록했습니다 · 근무 확정`, () => saveDay(d, back)); if (patch.end) autoDraft(d, true); } return ok; }} />`}
      ${sheet?.type === "trips" && html`<${TripsSheet} key=${sheet.key} trip=${trip} ctx=${ctx} onClose=${closeSheet} />`}
      ${sheet?.type === "settings" && html`<${SettingsSheet} key=${sheet.key} trip=${trip} ctx=${ctx} onClose=${closeSheet} />`}
      ${sheet?.type === "breakAsk" && html`<${BreakAsk} key=${sheet.key} now=${nowHM()} start=${tw.start} end=${tw.end} onClose=${closeSheet}
        onNow=${() => clock("breakStart")}
        onSave=${(b) => saveDay(shiftDay, { breaks: [...(tw.recBreaks || []), b].map((x) => ({ s: x.s, e: x.e || "" })) })} />`}
      ${sheet?.type === "help" && html`<${HelpSheet} key=${sheet.key} lead=${lead} onClose=${closeSheet} />`}
      ${sheet?.type === "interim" && html`<${InterimSheet} key=${sheet.key} date=${t} sampleOk=${caps.sample} sample=${(...a) => R.sample(...a)} ctx=${ctx} saved=${reports.get("i-" + t)} onClose=${closeSheet}
        build=${(at, scope) => interimText({ date: t, at, w: workOf(rDays.get(t) || [], days.get(t), trip, t), cs: todaySt, dayIssues: iDays.get(t) || [], allIssues: issueList, trip, scope, goal })} />`}
      ${sheet?.type === "work" && html`<${Sheet} key=${sheet.key} id="workSheet" title=${day === t ? "오늘 근무 기록" : `${short(day)} 근무 기록`} desc="출근·휴게·퇴근을 눌러 고칩니다" onClose=${closeSheet}>
        <div className="-mx-5 -mt-1"><${WorkCard} inSheet onPlan=${() => setSheet({ type: "plan", key: Date.now(), date: day })} date=${day} isToday=${day === t} w=${w} trip=${trip} week=${week} onDay=${(d) => setSel(d)}
          onType=${(type) => saveDay(day, { type })} onPatch=${(patch) => saveUndo(day, patch, clockMsg(patch, w))}
          onReset=${() => saveUndo(day, { start: null, end: null }, "출퇴근 기록을 지웠습니다")} onFocusLog=${() => { closeSheet(); goTab("act"); setTimeout(focusLog, 80); }} /></div>
        ${w.start && !w.end && day !== shiftDay && html`<${Button} id="wsFillEnd" onClick=${() => openEnd(day, suggestEnd(day))}>퇴근 넣기 (근무 확정)<//>`}
        ${(days.get(day)?.edits || []).length > 0 && html`<${SheetSection} id="editsT" title="수정 기록" hint="늦게 넣은 기록과 이유">
          <ul id="editsList" className="grid gap-2 text-sm">${days.get(day).edits.slice().reverse().map((x, i) => html`<li key=${i} className="rounded-xl bg-card px-4 py-3">
            <span className="font-semibold">${x.what}</span>${x.late && html`<span className="text-muted-foreground"> · 늦게 입력</span>`}
            <span className="block text-xs text-muted-foreground tabular-nums">${mailWhen(x.at)}에 기록${x.reason ? ` · 이유: ${x.reason}` : ""}</span></li>`)}</ul>
        <//>`}
      <//>`}
      ${sheet?.type === "collect" && html`<${CollectSheet} key=${sheet.key} date=${day} w=${w} issues=${issueList} log=${days.get(day)?.collectLog} legacy=${days.get(day)?.collect ?? null} lead=${lead}
        onSave=${(log, text, o) => { if (o?.clear && !lead) { say("수집 기록 전체 지우기는 팀장만 할 수 있습니다"); return; } const cp = checkpoints(day, w, issueList, log); saveUndo(day, { collectLog: log, collect: cp.length ? cp[cp.length - 1].m : null }, text); }} onClose=${closeSheet} />`}
      ${sheet?.type === "search" && html`<${SearchSheet} key=${sheet.key} init=${sheet} ctx=${ctx} receipts=${receipts} issues=${issues} days=${days} notesIdx=${notesIdx} issueMap=${issueMap} onNote=${(n) => openNote(n.i, [], { date: n.date })} onClose=${closeSheet}
        onDay=${(d) => { setSel(d); goTab("act"); }} />`}
    <//>`;
  }
