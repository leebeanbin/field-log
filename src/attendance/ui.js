  const START_PRESETS = ["07:00", "07:30", "08:00", "08:30", "09:00", "09:30"];

  const END_PRESETS = ["17:00", "17:30", "18:00", "18:30", "19:00", "20:00"];

  const BREAK_PRESETS = ["11:30", "12:00", "12:30", "13:00", "13:30", "15:00"];

  const hms = (m, sec = 0) => `${Math.floor(m / 60)}:${pad2(m % 60)}:${pad2(sec)}`;

  const STATE = {
    휴무: ["휴무", "secondary", "dots"], before: ["근무 전", "secondary", "clock"], working: ["근무 중", "brand", "clock"],
    break: ["휴게 중", "warning", "pause"], done: ["퇴근", "success", "check"],
  };

  // The day as one horizontal bar: work in blue, breaks hatched, time past the standard hours in amber.
  function DayBar({ w, nowM }) {
    const s = toMin(w.start); if (s == null) return null;
    const fix = (m) => (m < s ? m + 1440 : m);
    const E = w.end ? fix(toMin(w.end)) : Math.max(s + 1, fix(nowM));
    const brk = w.breaks.map((b) => [fix(toMin(b.s)), b.e ? fix(toMin(b.e)) : E]).filter(([a, b]) => b > a).map(([a, b]) => [Math.max(s, a), Math.min(E, b)]);
    // Breaks are subtracted only when recorded; a finished day without any uses the default break, which has no place on the bar.
    const segs = []; let cur = s, acc = 0;
    const pushWork = (a, b) => {
      if (b <= a) return;
      const left = w.type === "근무" ? Math.max(0, w.std + (w.breakDefault && w.end ? w.breakUsed : 0) - acc) : Infinity;
      if (b - a <= left) segs.push(["work", a, b]); else { if (left > 0) segs.push(["work", a, a + left]); segs.push(["over", a + left, b]); }
      acc += b - a;
    };
    for (const [a, b] of brk) { pushWork(cur, a); segs.push(["break", a, b]); cur = Math.max(cur, b); }
    pushWork(cur, E);
    const span = E - s, at = (m) => ((m - s) / span) * 100;
    const fmt = (m) => pad2(Math.floor((m % 1440) / 60)) + ":" + pad2(m % 60);
    const tone = { work: "bg-brand", break: "stripes bg-muted-foreground/40", over: "stripes bg-warning" };
    return html`
      <div className="grid gap-2" aria-hidden="true">
        <div className="relative h-3.5 overflow-hidden rounded-full bg-secondary">
          ${segs.map(([k, a, b], i) => html`<span key=${i} className=${cn("absolute inset-y-0", tone[k])} style=${{ left: at(a) + "%", width: Math.max(0.6, at(b) - at(a)) + "%" }} />`)}
        </div>
        <div className="flex justify-between text-xs font-medium tabular-nums text-muted-foreground"><span>${w.start}</span><span>${w.end || "지금 " + fmt(E)}</span></div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-brand" />근무</span>
          ${brk.length > 0 && html`<span className="inline-flex items-center gap-2"><span className="stripes h-2.5 w-2.5 rounded-sm bg-muted-foreground/40" />휴게</span>`}
          ${segs.some((x) => x[0] === "over") && html`<span className="inline-flex items-center gap-2"><span className="stripes h-2.5 w-2.5 rounded-sm bg-warning" />연장</span>`}
        </div>
      </div>`;
  }

  // Monday–Sunday of the selected day, against the weekly standard and the 52-hour cap.
  function WeekStrip({ week, std, onDay }) {
    const total = week.reduce((a, x) => a + (x.m || 0), 0);
    const target = std * 5, cap = 52 * 60;
    const top = Math.max(std * 1.5, ...week.map((x) => x.m || 0));
    return html`
      <div className="grid gap-3 border-t px-4 py-4" role="group" aria-labelledby="weekT">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 id="weekT" className="text-base font-bold">이번 주 <span id="weekTotal" className="font-sans tabular-nums">${hm(total)}</span>
            <span className="font-normal text-muted-foreground"> / 기준 ${hm(target)}</span></h3>
          <span className=${cn("text-xs font-medium", total > cap ? "text-destructive" : total > cap - 8 * 60 ? "text-warning" : "text-muted-foreground")}>
            ${total > cap ? `주 52시간 ${hm(total - cap)} 초과` : `52시간까지 ${hm(cap - total)}`}</span>
        </div>
        <ol className="grid grid-cols-7 gap-2">
          ${week.map((x) => {
            const h = x.m ? Math.max(6, (x.m / top) * 100) : 0, over = x.m && x.type === "근무" ? Math.max(0, x.m - std) : 0;
            return html`<li key=${x.d}><button type="button" disabled=${!x.has} onClick=${() => onDay(x.d)} aria-pressed=${x.sel}
              aria-label=${`${dayLabel(x.d)} ${x.m ? hm(x.m) : x.type !== "근무" ? x.type : "기록 없음"}${over ? `, 연장 ${hm(over)}` : ""}`}
              className=${cn("flex w-full flex-col items-center gap-1 rounded-lg py-2 transition-colors disabled:opacity-100", x.has && "hover:bg-accent", x.sel && "bg-secondary")}>
              <span className="relative flex h-16 w-3.5 items-end overflow-hidden rounded-full bg-secondary">
                <span className="w-full bg-brand" style=${{ height: h + "%" }}>${over > 0 && html`<span className="stripes block w-full bg-warning" style=${{ height: (over / x.m) * 100 + "%" }} />`}</span>
              </span>
              <span className=${cn("text-xs", x.today ? "font-bold text-primary" : "font-medium text-muted-foreground")}>${x.today ? "오늘" : parts(x.d).wd}</span>
              <span className="font-sans text-[0.6875rem] tabular-nums text-muted-foreground">${x.m ? hmShort(x.m) : x.type !== "근무" ? x.type : "–"}</span>
            </button></li>`; })}
        </ol>
      </div>`;
  }

  // One break: start and (optional while it lasts) end.
  // The dock's 휴게 asks first: every first-time tester who had already taken a break pressed it and got a break
  // starting now. Starting now stays one tap at the top; a break already taken opens the usual start–end sheet.
  function BreakAsk({ now, start, end, onNow, onSave, onClose }) {
    const [past, setPast] = useState(false);
    // Guess the last half hour, never before 출근.
    const from = (() => { const m = Math.max(toMin(start) ?? 0, toMin(now) - 30); return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`; })();
    if (past) return html`<${BreakSheet} init=${{ i: -1, s: from, e: now }} start=${start} end=${end} onSave=${onSave} onClose=${onClose} />`;
    return ReactDOM.createPortal(html`
      <${Sheet} id="breakAsk" onClose=${onClose} title="휴게" footer=${html`<${SheetFoot} onCancel=${onClose} />`}>
        <div className="grid gap-3">
          <${Button} id="breakGo" size="lg" className="h-14 justify-start gap-3 text-base" onClick=${() => { onNow(); onClose(); }}><${Icon} n="pause" size=${20} />지금부터 쉬기 <span className="font-normal opacity-80">${now}~</span><//>
          ${/* 테스터 3/3: 이미 쉰 시간을 넣으려면 시각 창을 두 번 열고 세 번 저장했음 → 방금 끝난 휴게는 한 번에. */""}
          <div id="breakJust" role="group" aria-labelledby="breakJustT" className="grid gap-2 rounded-xl border border-input p-3">
            <p id="breakJustT" className="text-sm font-medium">방금 쉬고 왔어요 · ${now}에 끝남</p>
            <div className="grid grid-cols-3 gap-2">${[15, 30, 60].map((d) => {
              const m = Math.max(toMin(start) ?? 0, toMin(now) - d), s0 = `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`, ok = toMin(now) - m >= 5;
              return html`<${Button} key=${d} id=${"breakJust" + d} variant="secondary" size="lg" className="h-12 flex-col gap-0 leading-tight" disabled=${!ok} aria-label=${`${s0}부터 ${now}까지 휴게 넣기`}
                onClick=${() => { onSave({ s: s0, e: now }); onClose(); }}><span className="font-semibold">${d < 60 ? d + "분" : "1시간"}</span><span className="text-xs font-normal opacity-80 tabular-nums">${s0}~</span><//>`;
            })}</div>
          </div>
          <${Button} id="breakPast" variant="ghost" size="lg" className="h-12 justify-start gap-3 text-base" onClick=${() => setPast(true)}><${Icon} n="clock" size=${20} />다른 시간 넣기<//>
          <p className="text-sm text-muted-foreground">쉬는 동안은 근무 시간에서 빠집니다.</p>
        </div>
      <//>`, document.body);
  }

  function BreakSheet({ init, start, end, onSave, onDelete, onClose }) {
    const [s, setS] = useState(init.s || nowHM());
    const [e, setE] = useState(init.e || "");
    const [msg, setMsg] = useState(["", ""]);
    const save = () => {
      if (!s) { setMsg(["휴게 시작 시각을 넣어 주세요.", "err"]); document.getElementById("bkS")?.focus(); return; }
      // Same-day shifts only: a break has to sit between 출근 and 퇴근.
      const S = toMin(start), E = toMin(end), overnight = S != null && E != null && E < S;
      if (!overnight && S != null && toMin(s) < S) { setMsg([`휴게는 출근(${start}) 뒤여야 합니다.`, "err"]); document.getElementById("bkS")?.focus(); return; }
      if (!overnight && E != null && toMin(e || s) > E) { setMsg([`휴게는 퇴근(${end}) 전에 끝나야 합니다.`, "err"]); document.getElementById(e ? "bkE" : "bkS")?.focus(); return; }
      if (e && !overnight && toMin(e) < toMin(s)) { setMsg(["끝 시각이 시작보다 빠릅니다.", "err"]); document.getElementById("bkE")?.focus(); return; }
      onSave({ s, e }); onClose();
    };
    return ReactDOM.createPortal(html`
      <${Sheet} id="breakSheet" onClose=${onClose} title=${init.i >= 0 ? "휴게 고치기" : "휴게 추가"} desc="쉬는 중이면 끝 시각은 비워 두기"
        footer=${html`<${SheetFoot} onCancel=${onClose}
          danger=${init.i >= 0 && html`<${Button} id="bkDel" variant="destructive-outline" size="lg" onClick=${() => { onDelete(); onClose(); }}>삭제<//>`}
          primary=${html`<${Button} id="bkSave" size="lg" className="min-w-[6rem]" onClick=${save}>저장<//>`} />`}>
        <${SheetSection} id="bkT" title="휴게 시간">
          <div className="grid grid-cols-2 gap-3">
          <${Field} label="시작" htmlFor="bkS"><${TimeField} id="bkS" label="휴게 시작" value=${s} onChange=${setS} presets=${BREAK_PRESETS} /><//>
          <${Field} label="끝" htmlFor="bkE"><${TimeField} id="bkE" label="휴게 끝" value=${e} onChange=${setE} presets=${BREAK_PRESETS} /><//>
        </div>
        ${s && e && html`<p className="text-sm font-medium text-muted-foreground">${hm(((toMin(e) - toMin(s)) + 1440) % 1440)} 쉼</p>`}
        <//>
        <${Msg} m=${msg} />
      <//>`, document.body);
  }

  // Full attendance detail. In the 근무 기록 sheet (inSheet) the headline and clock buttons live on the home panel instead.
  // 휴게 예약 표시: always on screen while a plan is set, and the way to change it.
  function PlanChip({ w, onPlan, nowM, id = "planChip" }) {
    const list = w.breakPlan || [];
    if (w.state === "휴무" || !onPlan) return null;
    const nx = nextPlanned(w, nowM);
    const label = !list.length ? "휴게 예약 없음 · 예약하기" : w.onBreak?.plan ? `예약 휴게 중 · ${w.onBreak.s}–${list.find((b) => b.s === w.onBreak.s)?.e || ""}` : `휴게 예약 ${planText(list)}${nx ? ` · 다음 ${nx.s}` : ""}`;
    return html`<button id=${id} type="button" aria-haspopup="dialog" onClick=${onPlan} aria-label=${`${label}. 눌러서 바꾸기`}
      className=${cn("inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border px-3 text-left text-sm", list.length ? "border-[hsl(var(--primary)/0.4)] bg-[hsl(var(--primary)/0.08)] font-medium" : "border-dashed text-muted-foreground")}>
      <${Icon} n="clock" size=${15} className="shrink-0" /><span className="truncate">${label}</span><${Icon} n="chevron" size=${14} className="shrink-0 opacity-60" /></button>`;
  }

  // 휴게 예약 바꾸기: windows, and whether the change is for this day only or from this day on.
  function PlanSheet({ date, w, own, lead = true, entry, onSave, onClose }) {
    const [list, setList] = useState(() => (w.breakPlan || []).map((b) => ({ ...b })));
    // "계속" changes the trip's settings (팀장 only); a 팀원 changes this one day.
    const [scope, setScope] = useState(own || !lead ? "today" : entry?.to ? "range" : "keep");
    // 기간 예약's last day: the one in force here if it is a 기간 예약, else a week from this day.
    const [to, setTo] = useState(entry?.to && entry.to > date ? entry.to : addDays(date, 6));
    const [msg, setMsg] = useState(["", ""]);
    const [busy, setBusy] = useState(false);
    const put = (i, k, v) => setList(list.map((b, j) => (j === i ? { ...b, [k]: v } : b)));
    const go = async (l) => {
      const sorted = l.slice().sort((a, b) => (a.s < b.s ? -1 : 1));
      const bad = sorted.findIndex((b) => !b.s || !b.e || b.s === b.e);
      if (bad >= 0) { setMsg(["예약마다 시작과 끝 시각을 넣어 주세요.", "err"]); return; }
      if (sorted.some((b, i) => i && toMin(b.s) < toMin(sorted[i - 1].e))) { setMsg(["예약끼리 겹칩니다.", "err"]); return; }
      if (scope === "range" && !(to > date)) { setMsg([`끝나는 날은 ${dayLabel(date)} 다음 날부터 고를 수 있습니다.`, "err"]); return; }
      setBusy(true);
      try { await onSave(sorted, scope, to); onClose(); } catch (e) { setMsg([saveErr(e), "err"]); setBusy(false); }
    };
    const radio = (v, title, meta, more) => html`<div className="grid gap-3 rounded-xl border border-input p-4 has-[:checked]:border-[hsl(var(--primary))]">
      <label className="flex cursor-pointer items-start gap-3">
        <input type="radio" name="planScope" value=${v} checked=${scope === v} onChange=${() => setScope(v)} className="mt-1 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
        <span className="text-sm"><span className="block font-medium">${title}</span><span className="text-muted-foreground">${meta}</span></span></label>
      ${more}</div>`;
    return ReactDOM.createPortal(html`
      <${Sheet} id="planSheet" onClose=${onClose} title="휴게 예약" desc=${entry?.to ? `지금 예약: ${short(entry.from)}~${short(entry.to)} 기간 · 직접 기록이 우선` : "시각이 되면 휴게로 · 직접 기록이 우선"}
        footer=${html`<${SheetFoot} onCancel=${onClose}
          danger=${(w.breakPlan || []).length > 0 && html`<${Button} id="planOff" variant="destructive-outline" size="lg" disabled=${busy} onClick=${() => go([])}>예약 끄기<//>`}
          primary=${html`<${Button} id="planSave" size="lg" className="min-w-[6rem]" disabled=${busy} onClick=${() => go(list)}>저장<//>`} />`}>
        <${SheetSection} id="planT" title="예약한 휴게">
          ${list.length === 0 && html`<p className="text-sm text-muted-foreground">예약이 없습니다. 아래에서 추가하세요.</p>`}
          ${list.map((b, i) => html`<div key=${i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <${Field} label=${`${i + 1}. 시작`} htmlFor=${"plS" + i}><${TimeField} id=${"plS" + i} label=${`예약 ${i + 1} 시작`} value=${b.s} onChange=${(v) => put(i, "s", v)} presets=${BREAK_PRESETS} /><//>
            <${Field} label="끝" htmlFor=${"plE" + i}><${TimeField} id=${"plE" + i} label=${`예약 ${i + 1} 끝`} value=${b.e} onChange=${(v) => put(i, "e", v)} presets=${BREAK_PRESETS} /><//>
            <${Button} id=${"plDel" + i} variant="ghost" size="icon" className="h-11 w-11" aria-label=${`예약 ${i + 1} 지우기`} onClick=${() => setList(list.filter((_, j) => j !== i))}><${Icon} n="x" size=${18} /><//>
          </div>`)}
          <${Button} id="planAdd" variant="ghost" className="-ml-2 justify-self-start" disabled=${list.length >= 6}
            onClick=${() => setList([...list, list.length ? { s: "19:00", e: "20:00" } : { s: "12:00", e: "13:00" }])}><${Icon} n="plus" size=${17} />휴게 예약 추가<//>
        <//>
        <${SheetSection} id="planScopeT" title="적용할 날">
          <div role="radiogroup" aria-labelledby="planScopeT" className="grid gap-2">
            ${lead && radio("keep", `${dayLabel(date)}부터 계속`, "앞으로 매일 이 예약을 씁니다. 지난 날의 근무 시간은 바뀌지 않습니다.")}
            ${lead && radio("range", "기간 정하기", "고른 날까지만 이 예약을 쓰고, 그다음 날부터는 원래 예약으로 돌아갑니다.",
              scope === "range" && html`<div className="grid gap-1.5 pl-8">
                <label htmlFor="planTo" className="text-sm font-medium">${short(date)}부터 끝나는 날까지</label>
                <${Input} id="planTo" type="date" lang="ko" min=${addDays(date, 1)} value=${to} onChange=${(e) => setTo(e.target.value)} />
                <p className="text-sm text-muted-foreground tabular-nums">${to > date ? `${Math.round((Date.parse(to) - Date.parse(date)) / 864e5) + 1}일 · ${short(to)}까지` : ""}</p>
              </div>`)}
            ${radio("today", `${dayLabel(date)}만`, "이날만 바꾸고, 다음 날부터는 원래 예약으로 돌아갑니다.")}
          </div>
          ${!lead && html`<p id="planLeadNote" className="text-sm text-muted-foreground">앞으로 계속 쓰는 예약은 팀장이 바꿉니다.</p>`}
        <//>
        <${Msg} m=${msg} />
      <//>`, document.body);
  }

  function WorkCard({ date, isToday, w, trip, week, onType, onPatch, onReset, onFocusLog, onDay, inSheet, onPlan }) {
    const [open, setOpen] = useOpen("work", false);
    const [pick, setPick] = useState(null);   // "start" | "end" while the time picker is open
    const [brk, setBrk] = useState(null);     // { i, s, e } while the break sheet is open (i = -1 for a new one)
    const live = isToday && (w.state === "working" || w.state === "break");
    const [, tick] = useState(0);
    useEffect(() => {
      if (!live) return;
      const id = setInterval(() => { if (document.visibilityState === "visible") tick((x) => x + 1); }, 1000);
      return () => clearInterval(id);
    }, [live]);
    const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes(), nowS = now.getSeconds();
    const t = todayStr();
    const sofar = live ? liveNet(w, nowM) : null, sofarDef = live ? liveDefault(w, nowM) : 0;
    const [stLabel, stTone, stIcon] = STATE[w.state];
    const hhmm = nowHM();

    const setBreaks = (list) => onPatch({ breaks: list.map((b) => ({ s: b.s, e: b.e || "" })) });
    const act = {
      start: () => onPatch({ start: hhmm }),
      breakStart: () => onPatch({ breaks: breaksAfter(w, "breakStart", hhmm) }),
      breakEnd: () => onPatch({ breaks: breaksAfter(w, "breakEnd", hhmm) }),
      end: () => onPatch({ end: hhmm, ...(w.onBreak ? { breaks: w.breaks.map((b) => (b === w.onBreak ? { s: b.s, e: hhmm } : { s: b.s, e: b.e })) } : {}) }),
    };

    const miss = [];
    if (date <= t && w.type === "근무") {
      if (!w.start && !isToday) miss.push(["출근 시간", () => setPick("start")]);
      if (!w.end && !isToday) miss.push(["퇴근 시간", () => setPick("end")]);
    }
    if (date <= t && w.type !== "휴무" && !w.log) miss.push(["오늘 한 일", onFocusLog]);

    // Headline: a running clock while working, the total once the day is closed.
    let big, sub;
    if (w.state === "휴무") { big = "휴무"; sub = "근무 시간과 초과근무에 넣지 않습니다."; }
    else if (live) {
      big = html`<span id="wsTimer">${hms(sofar, w.state === "break" ? 0 : nowS)}</span>`;
      const left = w.std - sofar;
      sub = w.state === "break" && w.onBreak.plan ? `예약 휴게 ${w.onBreak.s}부터 ${hm(Math.max(0, (nowM - toMin(w.onBreak.s) + 1440) % 1440))}째 · 예약 끝에 근무로 돌아갑니다`
        : w.state === "break" ? `${w.onBreak.s}부터 휴게 ${hm(Math.max(0, (nowM - toMin(w.onBreak.s) + 1440) % 1440))}째 · 근무 시간은 멈춰 있습니다`
        : w.type !== "근무" ? `${w.start} 출근 · ${w.type}일`
        : (left > 0 ? `${w.start} 출근 · 기준 ${hm(w.std)}까지 ${hm(left)} 남음` : `${w.start} 출근 · 연장 ${hm(-left)}째`) + (sofarDef ? ` · 휴게 ${hm(sofarDef)} 미리 뺌${sofarDef < (w.breakMin || 0) ? ` · 퇴근 때 ${hm(w.breakMin)}` : ""}` : "");
    } else if (w.worked != null) {
      big = hm(w.worked);
      sub = `${w.start}–${w.end}${w.overnight ? "(다음날)" : ""} · 휴게 ${hm(w.breakUsed)}${w.breakDefault && w.breakUsed ? " (기본)" : ""} 제외`;
    } else if (isToday && w.state === "before") { big = hhmm; sub = "아직 출근 기록이 없습니다"; }
    else { big = null; sub = w.start ? "퇴근 시간이 없습니다" : "출근·퇴근 기록이 없습니다"; }

    const srcOf = (k) => (w[k + "Auto"] ? "교통 영수증 기준" : w[k] ? "직접 입력" : "");
    const recRow = (id, icon, tone, title, meta, value, onClick, label) => html`<li><${ListRow} id=${id} onClick=${onClick} label=${label}
      lead=${html`<${Mark} small icon=${icon} tone=${tone} />`} title=${title} meta=${meta} value=${value} /></li>`;

    return html`
      <${Card} id="workCard" aria-labelledby="workT" className=${inSheet ? "rounded-none bg-transparent" : ""}>
        ${inSheet ? html`<h3 id="workT" className="sr-only">근무 기록</h3>
          <div className="grid gap-3 px-5 pb-4">
            <p className="text-sm"><span className="font-semibold">${STATE[w.state][0]}</span><span className="text-muted-foreground"> · ${big != null && typeof big === "string" ? big : sofar != null ? hm(sofar) : ""} ${sub ? "· " + sub : ""}</span></p>
            ${w.state !== "휴무" && w.start && html`<${DayBar} w=${w} nowM=${nowM} />`}
            <div><${PlanChip} w=${w} onPlan=${onPlan} nowM=${nowM} id="planChipCard" /></div>
          </div>` : html`
        <div className="flex items-start justify-between gap-3 px-4 pb-1 pt-4">
          <div className="min-w-0">
            <h2 id="workT" className="text-base font-bold leading-snug">${isToday ? "오늘 근무" : "근무"}</h2>
            <p className="mt-1 text-sm text-muted-foreground">${dayLabel(date)}${w.type !== "근무" ? " · " + w.type + "일" : ""}</p>
          </div>
          <${Badge} variant=${stTone} icon=${stIcon} className=${cn("mt-1", live && w.state === "working" && "[&>svg]:animate-pulse")}><span id="wsState">${stLabel}</span><//>
        </div>

        <div className="grid gap-4 px-4 pb-4 pt-2">
          <div>
            ${big != null && html`<p id="wsHours" className=${cn("text-[2.5rem] font-bold leading-tight tracking-tight tabular-nums", typeof big === "string" && HANGUL.test(big) && "font-sans", w.state === "break" && "text-muted-foreground")}>${big}</p>`}
            <p id="wsSub" className="text-sm text-muted-foreground">${sub}</p>
            ${w.state === "done" && w.type === "근무" && html`<div className="mt-2">${w.over ? html`<${Badge} variant="warning">연장 ${hm(w.over)}<//>` : html`<${Badge} variant="success">기준 ${hm(w.std)} 안에서 마침<//>`}</div>`}
          </div>

          ${w.state !== "휴무" && w.start && html`<${DayBar} w=${w} nowM=${nowM} />`}

          ${isToday && w.state === "before" && html`<${Button} id="wsStart" size="lg" className="h-12 w-full text-base" onClick=${act.start}><${Icon} n="clock" size=${20} />출근하기<//>`}
          ${isToday && w.state === "working" && html`<div className="grid grid-cols-[2fr_3fr] gap-2">
            <${Button} id="wsBreak" variant="secondary" size="lg" className="h-12" onClick=${act.breakStart}><${Icon} n="pause" size=${18} />휴게 시작<//>
            <${Button} id="wsEnd" size="lg" className="h-12 text-base" onClick=${act.end}><${Icon} n="home" size=${20} />퇴근하기<//>
          </div>`}
          ${isToday && w.state === "break" && html`<div className="grid grid-cols-[3fr_2fr] gap-2">
            <${Button} id="wsBreakEnd" size="lg" className="h-12 text-base" onClick=${act.breakEnd}><${Icon} n="clock" size=${20} />휴게 끝내기<//>
            <${Button} id="wsEnd" variant="secondary" size="lg" className="h-12" onClick=${act.end}><${Icon} n="home" size=${18} />퇴근하기<//>
          </div>`}
        </div>

`}
        ${w.state !== "휴무" && html`
          <div className="flex items-baseline justify-between gap-2 border-t px-4 pb-1 pt-4"><h3 id="recT" className="text-base font-bold">기록</h3><span className="text-xs text-muted-foreground">눌러서 고치기</span></div>
          <ul id="records" aria-labelledby="recT" className="divide-y">
            ${recRow("inStart", "clock", "bg-secondary text-foreground", "출근", srcOf("start") || "눌러서 입력", w.start || "--:--", () => setPick("start"), `출근 ${w.start || "없음"}, ${srcOf("start") || "기록 없음"}. 눌러서 바꾸기`)}
            ${w.breaks.map((b, i) => recRow("brk" + i, "pause", "bg-secondary text-foreground", b.plan ? "휴게 · 예약" : "휴게",
              b.e ? `${b.s}–${b.e} · ${hm(((toMin(b.e) - toMin(b.s)) + 1440) % 1440)}` : `${b.s}부터 쉬는 중`, b.e ? hm(((toMin(b.e) - toMin(b.s)) + 1440) % 1440) : "진행 중",
              b.plan && onPlan ? onPlan : () => setBrk({ i: w.recBreaks.indexOf(b), s: b.s, e: b.e }),
              b.plan ? `예약 휴게 ${b.s}부터 ${b.e || "진행 중"}. 눌러서 예약 바꾸기` : `휴게 ${b.s}부터 ${b.e || "진행 중"}. 눌러서 고치기`))}
            ${recRow("inEnd", "home", "bg-secondary text-foreground", "퇴근", (srcOf("end") || (w.start ? "눌러서 입력" : "")) + (w.overnight ? " · 다음날" : ""), w.end || "--:--", () => setPick("end"), `퇴근 ${w.end || "없음"}. 눌러서 바꾸기`)}
          </ul>
          <div className="flex flex-wrap items-center gap-2 border-t px-4 py-3">
            <${Button} id="addBreak" variant="ghost" className="-ml-2" onClick=${() => setBrk({ i: -1 })}><${Icon} n="plus" size=${17} />휴게 추가<//>
            ${!w.breaks.length && Number(trip.breakMin) > 0 && html`<span className="text-xs text-muted-foreground">휴게를 안 적으면 기본 ${hm(Number(trip.breakMin))}을 뺍니다</span>`}
          </div>`}

        ${miss.length > 0 && html`
          <div id="todo" className="flex flex-wrap items-center gap-2 border-t px-4 py-3">
            <${Eyebrow} className="mr-1">남은 기록<//>
            ${miss.map(([label, fn]) => html`<${Button} key=${label} variant="warning" size="xs" className="rounded-full" onClick=${fn}><${Icon} n="alert" size=${15} />${label}<//>`)}
          </div>`}

        ${week && html`<${WeekStrip} week=${week} std=${w.std} onDay=${onDay} />`}

        <div className="border-t">
          <button type="button" aria-expanded=${open} aria-controls="workMore" onClick=${() => setOpen(!open)}
            className="flex min-h-12 w-full items-center justify-between px-4 text-sm font-semibold text-muted-foreground hover:bg-accent/60">
            날짜 종류 · 기준 시간
            <span className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-secondary-foreground"><${Icon} n="chevron" size=${16} sw=${2.4} className=${open ? "-rotate-90" : "rotate-90"} /></span>
          </button>
          ${open && html`<div id="workMore" className="grid gap-3 px-4 pb-4">
            <${Segmented} id="typeSeg" className="flex" label="날짜 종류" value=${w.type} options=${TYPES} onChange=${onType} />
            <p className="text-xs text-muted-foreground">기준 하루 ${hm(w.std)} · 기본 휴게 ${hm(Number(trip.breakMin) || 0)}. 이동일은 연장에서 빼고, 휴무일은 근무 시간에서 뺍니다. 기준은 ⚙ 출장 설정에서 바꿉니다.</p>
            ${w.canReset && html`<${Button} id="resetTimes" variant="secondary" className="justify-self-start" onClick=${onReset}><${Icon} n="undo" size=${16} />교통 영수증 시각으로 되돌리기<//>`}
          </div>`}
        </div>
      <//>
      ${pick && html`<${TimeSheet} title=${pick === "start" ? "출근 시간" : "퇴근 시간"}
        desc=${dayLabel(date)}
        value=${w[pick]} presets=${pick === "start" ? START_PRESETS : END_PRESETS} allowClear=${!!w[pick] && !w[pick + "Auto"]}
        onSave=${(v) => onPatch({ [pick]: v })} onClose=${() => setPick(null)} />`}
      ${brk && html`<${BreakSheet} init=${brk} start=${w.start} end=${w.end} onClose=${() => setBrk(null)}
        onSave=${(b) => setBreaks(brk.i < 0 ? [...w.recBreaks, b] : w.recBreaks.map((x, j) => (j === brk.i ? b : x)))}
        onDelete=${() => setBreaks(w.recBreaks.filter((_, j) => j !== brk.i))} />`}`;
  }

  function WorkLog({ w, onSave, mic, micOn, onReport, open, setOpen }) {
    // Dictated phrases go on their own line so each becomes one report bullet.
    const lineMic = (key) => mic && ((base, apply) => mic(key, base, apply, "\n"));
    const done = lines(w.log), plan = lines(w.plan);
    // An empty log opens itself, and stays open while it is being filled in until the viewer folds it.
    const [autoOpen, setAutoOpen] = useState(!done.length && !plan.length);
    const isOpen = open || autoOpen;
    const toggle = (v) => { setOpen(v); if (!v) setAutoOpen(false); };
    return html`
      <${Fold} id="logCard" title="업무 일지" desc=${isOpen ? "" : `오늘 한 일 ${done.length}개${plan.length ? ` · 내일 ${plan.length}개` : ""}`}
        open=${isOpen} onToggle=${toggle}
        summary=${!isOpen && html`<${CardContent}>
          <ul id="logPreview" className="grid gap-1 text-sm">
            ${done.slice(0, 4).map((x, i) => html`<li key=${i} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" /><span className="min-w-0 [overflow-wrap:anywhere]">${x}</span></li>`)}
            ${done.length > 4 && html`<li className="pl-3 text-xs text-muted-foreground">외 ${done.length - 4}개</li>`}
            ${plan.length > 0 && html`<li className="mt-1 text-xs text-muted-foreground">내일: ${plan.join(" · ")}</li>`}
          </ul>
        <//>`}>
        <${CardContent} className="grid gap-4">
          <${AutoText} id="logText" label="오늘 한 일" initial=${w.log} onSave=${(v) => onSave({ log: v })} mic=${lineMic("log")} micOn=${micOn === "log"}
            placeholder=${"A동 배관 점검 완료\nB동 자재 수량 확인"} />
          <${AutoText} id="planText" label="내일 할 일" hint="(선택)" rows=${2} initial=${w.plan} onSave=${(v) => onSave({ plan: v })} mic=${lineMic("plan")} micOn=${micOn === "plan"}
            placeholder="B동 배관 연결" />
          ${onReport && html`<${Button} id="toDaily" variant="secondary" className="justify-self-start" onClick=${onReport}><${Icon} n="file" size=${16} />일일 보고 보기<//>`}
        <//>
      <//>`;
  }


  function WorkDock({ w, onAct, onOpen, prevDay, onPlan, onAdd, busy, onReport, reported, startedBy, onBreak }) {
    const live = w.state === "working" || w.state === "break";
    useSecondTick(live);
    const now = new Date(), n = nowHM(), nowM = now.getHours() * 60 + now.getMinutes();
    const worked = live ? liveNet(w, nowM) : w.worked;
    const breakFor = w.onBreak ? Math.max(0, (nowM - toMin(w.onBreak.s) + 1440) % 1440) : 0;
    let big, small, tip = "";
    if (w.state === "휴무") { big = "휴무"; small = "오늘은 쉬는 날"; }
    else if (w.state === "before") { big = "출근 전"; small = `기준 ${hm(w.std)}`; }
    else if (w.state === "break") { big = `휴게 ${hm(breakFor)}`; small = `${w.onBreak.plan ? "예약 · " : ""}${w.onBreak.s}부터 · 근무 ${hm(worked)}에서 멈춤`; }
    else if (w.state === "working") {
      // No break recorded or planned yet: count the net figure with the break the law has made due so far (liveDefault),
      // and say how much came off, so a full day does not drop by an hour at clock-out (critique F1, 재점검 F1).
      const def = liveDefault(w, nowM);
      if (def && def < (w.breakMin || 0)) tip = `휴게 ${hm(def)}을 미리 뺐고, 퇴근 때 기본 휴게 ${hm(w.breakMin)}을 뺍니다`;
      big = html`<span id="wTimer">${hm(worked)}</span>`;
      // Say up front what clock-out will take off (testers saw 5h52 here, then 5h22 in the 퇴근 sheet, and felt cheated).
      small = def ? `${prevDay ? "어제 " : ""}${w.start}~ · 휴게 ${hm(def)} 뺌${def < (w.breakMin || 0) ? ` · 퇴근 땐 ${hm(w.breakMin)}` : ""}` : `근무 · ${prevDay ? "어제 " : ""}${w.start} 출근`;
    }
    else { big = hm(worked); small = `근무 완료 · ${w.start}–${w.end}`; }
    // One team day: when someone else pressed 출근, say who (the day is the team's, so anyone may press it).
    if (startedBy && (w.state === "working" || w.state === "break" || w.state === "done")) small = `${startedBy} 출근 · ${small.replace(/^근무 · /, "")}`;
    const two = (label, time) => html`<span className="flex flex-col items-center leading-tight"><span className="text-xs font-medium opacity-80">${label}</span><span className="text-[0.9375rem] font-bold tabular-nums">${time}</span></span>`;
    const primary = cn(BTN_BASE, "h-12 rounded-xl bg-primary px-4 text-primary-foreground hover:bg-primary/90");
    const secondary = cn(BTN_BASE, "h-12 rounded-xl bg-secondary px-4 text-secondary-foreground hover:bg-accent");
    // Designer review: [지금 퇴근] was the strongest button all day, next to ＋ (what people press most) and [휴게].
    // It takes the filled style only from 30 min before the day's 기준 근무; until then ＋ is the filled one.
    const nearEnd = w.state === "working" && worked != null && worked >= (w.std || 480) - 30;
    const addMain = w.state === "working" && !nearEnd;
    return html`
      <section id="dock" aria-label="출퇴근 기록하기" className="border-b">
        <div className="mx-auto flex max-w-xl items-center gap-2 px-4 py-2">
          <button id="heroMore" type="button" aria-haspopup="dialog" onClick=${onOpen} className="flex min-w-0 flex-1 flex-col items-start rounded-lg py-1 text-left">
            <span className="flex items-center gap-2">
              <span id="wHours" className="truncate text-base font-bold leading-tight tabular-nums">${big}</span>
              ${w.state === "working" && html`<${Icon} n="clock" size=${16} sw=${2.4} className="text-[hsl(var(--success))]" />`}
              ${w.state === "break" && html`<${Icon} n="pause" size=${16} sw=${2.4} className="text-primary" />`}
            </span>
            <span id="wSub" className="line-clamp-2 text-xs leading-4 text-muted-foreground" title=${tip || undefined}>${small}</span>
            <span id="wState" className="sr-only">${STATE[w.state][0]}</span>
          </button>
          ${w.state === "before" && html`<button id="startNow" type="button" onClick=${() => onAct("start")} className=${primary}>${two("지금 출근", n)}</button>`}
          ${w.state === "working" && html`
            <button id="breakNow" type="button" aria-haspopup=${onBreak ? "dialog" : undefined} onClick=${() => (onBreak ? onBreak() : onAct("breakStart"))} className=${secondary}><${Icon} n="pause" size=${17} />휴게</button>
            <button id="endNow" type="button" onClick=${() => onAct("end")} className=${nearEnd ? primary : secondary}>${two("지금 퇴근", n)}</button>`}
          ${w.state === "break" && html`
            <button id="endNow" type="button" onClick=${() => onAct("end")} className=${secondary}>퇴근</button>
            <button id="breakEndNow" type="button" onClick=${() => onAct("breakEnd")} className=${primary}>${two("휴게 끝", n)}</button>`}
          ${/* After 퇴근 the day's last job is the daily report; once it has been copied or shared, back to 기록 보기. */""}
          ${w.state === "done" && (onReport && !reported ? html`<button id="dockReport" type="button" onClick=${onReport} className=${primary}><${Icon} n="share" size=${17} />일일 보고 보내기</button>`
            : html`<button type="button" onClick=${onOpen} className=${secondary}>${reported ? html`<${Icon} n="check" size=${17} />보고 보냄` : "기록 보기"}</button>`)}
          ${onAdd && html`<button id="addBtn" type="button" aria-label="기록하기: 영수증·이슈·메모" aria-haspopup="dialog" onClick=${onAdd}
            className=${cn("relative grid h-12 w-12 shrink-0 place-items-center rounded-xl active:scale-95", addMain ? "bg-primary text-primary-foreground shadow-md hover:bg-primary/90" : "fab")}>
            <${Icon} n="plus" size=${24} sw=${2.6} />
            ${busy && html`<span aria-hidden="true" className="absolute inset-0 animate-ping rounded-xl bg-brand/30" />`}
          </button>`}
        </div>
        ${(w.breakPlan || []).length > 0 && w.state !== "휴무" && w.state !== "done" && html`<div className="mx-auto max-w-xl px-4 pb-2"><${PlanChip} w=${w} onPlan=${onPlan} nowM=${nowM} id="planChip" /></div>`}
      </section>`;
  }

  // 근무 확정 (flex: [지금 퇴근] → this sheet → [퇴근하기]). Shows what the day will be with this 퇴근 time — 근무, 휴게,
  // 연장, 야간, this week against 52 h — offers to fill a break that is short of the legal minimum, and asks why when
  // the time is entered late. Also used for a missed 퇴근 on a past day, with the day's last record as the suggestion.
  function EndSheet({ date, isToday, doc, list, trip, weekOther, suggest, onSave, onClose, onCollect }) {
    // Until a time is picked, 퇴근 follows the clock while the sheet is open, so [퇴근하기] saves the moment it is
    // pressed, never the earlier moment the sheet was opened (원칙: 퇴근은 자동으로 앞당겨지지 않음).
    const [, setTick] = useState(0);
    const n = nowHM();
    const [picked, setEnd] = useState(null);
    const follows = picked == null && !suggest?.t && isToday;
    const end = picked ?? (suggest?.t || n);
    useEffect(() => { if (!follows) return; const id = setInterval(() => setTick((x) => x + 1), 5000); return () => clearInterval(id); }, [follows]);
    const [fill, setFill] = useState(true);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const [saveFail, setSaveFail] = useState(false);
    // 출근 and the breaks can be corrected here too (critique F2): null means "as recorded".
    const [startEd, setStartEd] = useState(null), [brkEd, setBrkEd] = useState(null);
    const [pick, setPick] = useState(false), [pickEnd, setPickEnd] = useState(false), [brk, setBrk] = useState(null);
    const base0 = workOf(list, doc, trip, date);
    const base = startEd || brkEd ? workOf(list, { ...doc, ...(startEd ? { start: startEd } : {}), ...(brkEd ? { breaks: brkEd, breakPlan: [] } : {}) }, trip, date) : base0;
    const s = toMin(base.start);
    // An open break ends at 퇴근.
    const closed = (brkEd || base.breaks).map((b) => ({ s: b.s, e: b.e || end }));
    const w0 = workOf(list, { ...doc, ...(startEd ? { start: startEd } : {}), end, breaks: closed }, trip);
    const span = w0.start && end ? toMin(end) + (toMin(end) < s ? 1440 : 0) - s : 0;
    const need = legalBreak(span), used = w0.breakUsed || 0, lack = Math.max(0, need - used);
    // The missing minutes go right before 퇴근, as a break block that can be moved later.
    const e1 = s + span, block = lack ? { s: hhmmOf(e1 - lack), e: hhmmOf(e1) } : null, fillBlock = fill ? block : null;
    // 근무 with and without the filled break, so the choice shows what it changes (critique F28).
    const wFill = block ? workOf(list, { ...doc, ...(startEd ? { start: startEd } : {}), end, breaks: [...closed, block] }, trip) : null;
    const breaks = fillBlock ? [...closed, fillBlock] : closed;
    const w1 = workOf(list, { ...doc, ...(startEd ? { start: startEd } : {}), end, breaks }, trip);
    const night = nightMin(s, e1, w1.breaks);
    const week = (weekOther || 0) + (w1.worked || 0);
    const late = !isToday || Math.abs((toMin(end) - toMin(n) + 2160) % 1440 - 720) > 10;
    const bad = !w0.start ? "출근 기록이 없습니다." : "";
    const warn = !bad && span <= 0 ? "출근과 같은 시각입니다. 맞는지 확인해 주세요." : "";
    async function save() {
      if (bad) return;
      setBusy(true); setSaveFail(false);
      const endAt = follows && (toMin(nowHM()) - toMin(end) + 1440) % 1440 > 0 && (toMin(nowHM()) - toMin(end) + 1440) % 1440 < 60 ? nowHM() : end; // the minute may have turned since the last tick: only ever later
      const what = [startEd && `출근 ${startEd}로 고침`, `퇴근 ${endAt}`, brkEd && "휴게 고침", fillBlock && `휴게 ${lack}분 추가`].filter(Boolean).join(" · ");
      const edits = [...(doc?.edits || []), { at: new Date().toISOString(), what, ...(note.trim() ? { reason: note.trim().slice(0, 200) } : {}), late }];
      // Breaks corrected by hand are the day's breaks; the 휴게 예약 no longer adds to them (breakPlan [] for this day).
      const ok = await onSave({ ...(startEd ? { start: startEd } : {}), end: endAt, breaks, ...(brkEd ? { breakPlan: [] } : {}), ...(late || fillBlock || startEd || brkEd ? { edits } : {}) });
      if (ok !== false) onClose(); else { setBusy(false); setSaveFail(true); }
    }
    const row = (k, v, sub, tone) => html`<div className="flex items-baseline justify-between gap-3 py-3"><span className="text-sm text-muted-foreground">${k}</span>
      <span className="text-right"><span className=${cn("font-semibold tabular-nums", tone)}>${v}</span>${sub && html`<span className="block text-xs text-muted-foreground">${sub}</span>`}</span></div>`;
    return html`
      <${Sheet} id="endSheet" onClose=${onClose} title="근무 확정" desc=${isToday ? "퇴근하기 전에 오늘 근무를 확인하세요" : `${short(date)} 퇴근을 넣습니다`}
        footer=${html`${saveFail && html`<div className="pb-2"><${Msg} id="endFail" m=${["퇴근을 저장하지 못했습니다. 연결을 확인하고 [다시 저장]을 눌러 주세요. 고친 출근·휴게·퇴근은 그대로 있습니다.", "err"]} /></div>`}<${SheetFoot} onCancel=${onClose} primary=${html`<${Button} id="endConfirm" size="lg" disabled=${!!bad || busy} onClick=${save}>${busy ? "저장 중…" : saveFail ? "다시 저장" : "퇴근하기"}<//>`} />`}>
        <div className="grid grid-cols-2 gap-3">
          <${TimeTile} id="endStart" label="출근" time=${base.start} auto=${!startEd && base.startAuto} sub=${startEd ? "고침 · 퇴근하기 때 저장" : base.startAuto ? "자동 (Uber 도착)" : short(date)} onOpen=${() => setPick(true)} />
          <${TimeTile} id="endTime" label="퇴근" time=${end} sub=${toMin(end) < s ? "다음 날 (자정 넘김)" : suggest?.t === end ? `마지막 기록(${suggest.why})` : follows ? "누르는 시각으로" : end === n ? "지금" : "고침"} onOpen=${() => setPickEnd(true)} />
        </div>
        <${Msg} id="endMsg" m=${bad ? [bad, "err"] : warn ? [warn, "info"] : null} />
        ${!bad && html`<section aria-labelledby="endBrkT" className="grid gap-2">
          <div className="flex items-center justify-between gap-3"><h3 id="endBrkT" className="text-base font-bold">휴게</h3>
            <${Button} id="endBrkAdd" variant="ghost" size="sm" className="-mr-2" onClick=${() => setBrk({ i: -1 })}><${Icon} n="plus" size=${16} />휴게 추가<//></div>
          ${closed.length ? html`<ul className="divide-y overflow-hidden rounded-xl bg-card">${closed.map((b, i) => html`<li key=${i}>
            <button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-accent" aria-haspopup="dialog" onClick=${() => setBrk({ ...b, i })}>
              <span className="font-semibold tabular-nums">${b.s}–${b.e}</span><span className="flex items-center gap-2 text-muted-foreground">${hm(((toMin(b.e) - toMin(b.s)) + 1440) % 1440)}<${Icon} n="pen" size=${14} /></span></button></li>`)}</ul>`
            : html`<p className="text-sm text-muted-foreground">${w0.breakDefault && w0.breakUsed ? `넣은 휴게가 없어 기본 휴게 ${hm(w0.breakUsed)}을 뺍니다.` : "넣은 휴게가 없습니다."}${w0.breakDefault && w0.breakUsed ? html`<${Term} t="기본 휴게" />` : ""}</p>`}
        </section>`}
        ${!bad && lack > 0 && html`<label className="flex items-start gap-3 rounded-xl bg-warning-container px-4 py-3 text-sm text-warning-on">
          <input id="endFill" type="checkbox" checked=${fill} onChange=${(e) => setFill(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
          <span><b className="font-semibold">휴게가 ${lack}분 부족합니다.</b> ${hm(span)} 일하면 휴게 ${need}분 이상이 필요합니다(근로기준법 54조). 켜 두면 퇴근 직전 ${lack}분(${block.s}–${block.e})을 휴게로 넣습니다. 나중에 시각을 고칠 수 있습니다.
            <span id="endFillDiff" className="mt-1 block font-semibold tabular-nums">근무 ${hm(w0.worked)} → 채우면 ${hm(wFill?.worked)}</span></span>
        </label>`}
        ${!bad && html`<section aria-labelledby="endSumT" className="grid gap-1">
          <h3 id="endSumT" className="text-base font-bold">오늘 근무</h3>
          <div className="divide-y rounded-xl bg-card px-4">
            ${/* Say why the number is lower than the dock showed: while working only the legal break came off. */""}
            ${(() => { const pre = isToday && w1.breakDefault ? liveDefault(base, toMin(end)) : 0, more = (w1.breakUsed || 0) - pre;
              return row("근무", hm(w1.worked), `${base.start}–${end} · 휴게 ${hm(w1.breakUsed || 0)}${w1.breakDefault ? " (기본)" : ""}${pre && more > 0 ? ` · 근무 중 뺀 ${hm(pre)}에 ${hm(more)} 더` : ""}`); })()}
            ${row("연장", w1.over ? hm(w1.over) : "없음", `기준 ${hm(w1.std)}`, "")}
            ${row("야간 (22:00~06:00)", night ? hm(night) : "없음", "", "")}
            ${row("이번 주", hm(week), week > 52 * 60 ? "주 52시간을 넘습니다" : `52시간까지 ${hm(Math.max(0, 52 * 60 - week))}`, week > 52 * 60 ? "text-destructive" : "")}
          </div>
        </section>`}
        ${/* The day's 수집률 is measured at the last 수집 확인; one from hours ago makes it look low (critique F6). */""}
        ${(() => {
          // PM review: the day was closed and the report sent with a stale 수집 (or none). Ask once more here.
          const log = doc?.collectLog || []; if (!onCollect || bad || base.type === "휴무") return null;
          const S = toMin(base.start), key = (t) => { const m = toMin(t); return m < S ? m + 1440 : m; };
          const last = log.map((c) => c.t).sort((a, b) => key(a) - key(b)).pop(), gap = last ? key(end) - key(last) : null;
          if (last && !(gap > 30)) return null;
          return html`<div id="endCollect" role="note" className="flex flex-wrap items-center gap-3 rounded-xl bg-warning-container px-4 py-3 text-sm text-warning-on">
            <span className="min-w-0 flex-1 text-pretty">${last
              ? html`마지막 수집 확인이 <b className="tabular-nums">${last}</b>입니다. 그 뒤 <b className="tabular-nums">${hm(gap)}</b>은 수집 기록 없이 남고, 수집률은 ${last}까지로 셉니다.`
              : "오늘 수집을 아직 넣지 않았습니다. 이대로면 보고서에 '입력 안 함'으로 나갑니다."}</span>
            <${Button} id="endCollectBtn" variant="secondary" size="sm" onClick=${onCollect}>${last ? "지금 수집 넣기" : "수집 넣기"}<//></div>`;
        })()}
        ${late && !bad && html`<${Field} label="늦게 넣는 이유 (선택)" htmlFor="endNote">
          <${Textarea} id="endNote" rows="2" value=${note} placeholder="예: 퇴근 버튼을 깜빡함" onInput=${(e) => setNote(e.target.value)} />
        <//>`}
        ${pick && html`<${TimeSheet} title="출근 시간" desc=${dayLabel(date)} value=${base.start} presets=${[base0.start, ...START_PRESETS]} onSave=${(v) => v && setStartEd(v === base0.start ? null : v)} onClose=${() => setPick(false)} />`}
        ${pickEnd && html`<${TimeSheet} title="퇴근 시간" desc=${dayLabel(date)} value=${end} presets=${[suggest?.t].filter(Boolean)} onSave=${(v) => v && setEnd(v)} onClose=${() => setPickEnd(false)} />`}
        ${brk && html`<${BreakSheet} init=${brk} start=${base.start} end=${end} onClose=${() => setBrk(null)}
          onSave=${(b) => setBrkEd(brk.i < 0 ? [...closed, b] : closed.map((x, j) => (j === brk.i ? b : x)))}
          onDelete=${() => setBrkEd(closed.filter((_, j) => j !== brk.i))} />`}
      <//>`;
  }

  // A past day clocked in but never out (flex: 퇴근 누락). Shown on 오늘 until it is filled in.
  function MissedCard({ date, w, suggest, onFill }) {
    return html`<section id="missed" aria-labelledby="missedT" className="grid gap-2 rounded-2xl bg-warning-container p-4 text-warning-on">
      <h2 id="missedT" className="flex items-center gap-2 text-base font-bold"><${Icon} n="alert" size=${18} />${short(date)} 퇴근 기록이 없습니다</h2>
      <p className="text-sm">${w.start} 출근만 있습니다. 퇴근을 넣어야 그날 근무 시간과 수집률이 맞습니다.${suggest ? ` 마지막 기록은 ${suggest.t}(${suggest.why})입니다.` : ""}</p>
      <${Button} id="missedFill" className="justify-self-start" onClick=${onFill}>퇴근 넣기<//>
    </section>`;
  }

  // The selected day on an hour axis: a thick bar for work, gaps for breaks, amber past the standard day, a line at "now".
  function DayAxis({ w, isToday }) {
    const s = toMin(w.start);
    const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
    const live = isToday && (w.state === "working" || w.state === "break");
    const fix = (m) => (s != null && m < s ? m + 1440 : m);
    const E = w.end ? fix(toMin(w.end)) : live ? fix(nowM) : null;
    const lo = Math.min(6 * 60, s != null ? Math.floor((s - 60) / 60) * 60 : 6 * 60);
    const hi = Math.max(22 * 60, E != null ? Math.ceil((E + 60) / 60) * 60 : 22 * 60);
    const x = (m) => ((m - lo) / (hi - lo)) * 100;
    const ticks = []; for (let h = Math.ceil(lo / 360) * 6; h * 60 <= hi; h += 6) ticks.push(h * 60);
    const segs = [];
    if (s != null && E != null && E > s) {
      const brk = w.breaks.map((b) => [fix(toMin(b.s)), b.e ? fix(toMin(b.e)) : E]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
      let cur = s, acc = 0;
      const allow = w.type === "근무" ? w.std + (w.breakDefault && w.end ? w.breakUsed : 0) : Infinity;
      const work = (a, b) => { if (b <= a) return; const left = Math.max(0, allow - acc); if (b - a <= left) segs.push(["work", a, b]); else { if (left) segs.push(["work", a, a + left]); segs.push(["over", a + left, b]); } acc += b - a; };
      for (const [a, b] of brk) { work(cur, Math.max(cur, a)); segs.push(["break", Math.max(s, a), Math.min(E, b)]); cur = Math.max(cur, b); }
      work(cur, E);
    }
    const tone = { work: "bg-primary", over: "stripes bg-warning", break: "bg-transparent" };
    return html`
      <div aria-hidden="true">
        <div className="relative h-9">
          ${ticks.map((t) => html`<span key=${t} className="absolute inset-y-0 border-l border-dashed border-border" style=${{ left: x(t) + "%" }} />`)}
          <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
          ${segs.map(([k, a, b], i) => html`<span key=${i} className=${cn("absolute top-1/2 h-4 -translate-y-1/2", tone[k], k === "break" && "border-y-2 border-dashed border-muted-foreground/60")} style=${{ left: x(a) + "%", width: Math.max(0.8, x(b) - x(a)) + "%" }} />`)}
          ${segs.length > 0 && html`<span className="absolute top-1/2 h-4 w-1 -translate-y-1/2 rounded-l-sm bg-primary" style=${{ left: `calc(${x(s)}% - 2px)` }} />`}
          ${live && html`<span className="absolute -inset-y-0.5 w-0.5 rounded bg-destructive" style=${{ left: x(fix(nowM)) + "%" }} />`}
        </div>
        <div className="relative mt-1 h-4 text-[0.6875rem] font-semibold tabular-nums text-muted-foreground">
          ${ticks.map((t) => html`<span key=${t} className="absolute -translate-x-1/2" style=${{ left: x(t) + "%" }}>${(t / 60) % 24}시</span>`)}
        </div>
      </div>`;
  }

  // 오늘 tab: the day's work on the hour axis plus the week against the standard and the 52-hour cap.
  function WorkSummary({ w, isToday, date, weekTotal, onOpen }) {
    const live = isToday && (w.state === "working" || w.state === "break");
    useSecondTick(false);
    const worked = live ? liveNet(w) : w.worked;
    const cap = 52 * 60, target = w.std * 5;
    const facts = [
      w.start && `출근 ${w.start}`,
      w.end && `퇴근 ${w.end}`,
      worked != null && w.breakUsed != null && `휴게 ${hm(w.breakUsed)}${w.breakDefault ? "(기본)" : ""}`,
      worked != null && w.type === "근무" && worked > w.std && `연장 ${hm(worked - w.std)}`,
    ].filter(Boolean);
    return html`
      <${Card} id="workSum" aria-labelledby="workSumT">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div className="min-w-0">
            <h2 id="workSumT" className="text-sm font-semibold text-muted-foreground">${isToday ? "오늘 근무" : `${short(date)} 근무`}</h2>
            ${live ? html`<p className="sr-only">${hm(worked)} 근무 중</p>` : html`<p className="mt-1 text-2xl font-bold tabular-nums">${worked != null ? hm(worked) : w.type === "휴무" ? "휴무" : "기록 없음"}
              <span className="text-base font-semibold text-muted-foreground"> / ${hm(w.std)}</span></p>`}
          </div>
          <${Button} id="workSumMore" variant="ghost" size="sm" className="-mr-2 shrink-0" onClick=${onOpen}>근무 기록<//>
        </div>
        <div className="px-4 pt-2"><${DayAxis} w=${w} isToday=${isToday} /></div>
        <div className="mx-4 mb-4 mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
          ${facts.length > 0 && html`<span className="text-muted-foreground">${facts.join(" · ")}</span>`}
          <span className="ml-auto font-semibold">이번 주 <span id="kWeekV" className="tabular-nums">${hm(weekTotal)}</span><span className="font-normal text-muted-foreground"> / 52시간</span></span>
          ${weekTotal > target && html`<span className="text-xs font-medium text-warning">초과 ${hm(weekTotal - target)}</span>`}
          ${weekTotal > cap && html`<span className="text-xs font-medium text-destructive">52시간 넘음</span>`}
        </div>
      <//>`;
  }

  // 현장 메모 as a timeline row: what was out of the ordinary that day, and which receipts it explains.
  // A 현장 메모 as a row in the same grammar as an issue: time · note icon · (kind) title · linked issues and receipts.
  function NoteRow({ n, receipts, issueMap, onOpen, withDate }) {
    const rel = n.refs.map((id) => receipts.find((r) => r.id === id)).filter(Boolean);
    const iss = (n.issues || []).map((id) => issueMap?.get(id)).filter(Boolean);
    const plain = typeof n.text === "string" ? n.text : n.plain; // search passes highlighted text plus the plain words
    const chip = "inline-flex max-w-full items-center gap-1 rounded-full bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground";
    return html`<button type="button" onClick=${onOpen} aria-label=${`현장 메모${n.kind && n.kind !== "메모" ? " · " + n.kind : ""}: ${plain}${iss.length ? `. 관련 이슈: ${iss.map((x) => x.text || x.kind).join(", ")}` : ""}. 눌러서 고치기`}
      className=${cn(ROW, "nrow ti !items-start !py-3")}>
      <span className="w-11 shrink-0 pt-2 text-xs font-medium tabular-nums text-muted-foreground">${withDate ? html`<span className="block">${short(n.date)}</span>` : ""}${n.t || "—"}</span>
      <span aria-hidden="true" className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-tonal text-tonal-foreground"><${Icon} n="note" size=${18} fill=${true} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-muted-foreground">현장 메모${n.kind && n.kind !== "메모" ? ` · ${n.kind}` : ""}</span>
        <span className="block text-base font-semibold leading-snug [overflow-wrap:anywhere]">${n.star && html`<${Star} />`}${n.text}</span>
        ${(iss.length > 0 || rel.length > 0) && html`<span className="mt-2 flex flex-wrap gap-2">
          ${iss.map((x) => html`<span key=${x.id} className=${chip}><${Icon} n="flag" size=${13} fill=${true} className=${issueSpan(x).open ? "text-warning" : "text-success"} /><span className="truncate">${x.text || x.kind}</span></span>`)}
          ${rel.map((r) => html`<span key=${r.id} className=${chip}><${Icon} n="receipt" size=${13} /><span className="truncate">${r.time ? r.time + " " : ""}${r.vendor} ${money(r.cents)}</span></span>`)}
        </span>`}
      </span>
    </button>`;
  }

  // 현장 메모 남기기·고치기: a line of text, the time, and the receipts of that day it explains.
  // issues: the ones a note of this day can be about (that day's, the ones still open then, and any it already names).
  function NoteSheet({ date, i, refs, issueIds, notes, receipts, issues = [], onSave, onClose }) {
    const cur = i >= 0 ? notes[i] : null;
    const [kind, setKind] = useState(cur?.kind || (issueIds?.length ? "조치" : "메모"));
    const [star, setStar] = useState(!!cur?.star);
    const [iss, setIss] = useState(() => new Set(cur?.issues || issueIds || []));
    const toggleIss = (id) => { const s2 = new Set(iss); s2.has(id) ? s2.delete(id) : s2.add(id); setIss(s2); };
    const [text, setText] = useState(cur?.text || "");
    const [t, setT] = useState(cur?.t || (date === todayStr() ? nowHM() : ""));
    const [sel, setSel] = useState(() => new Set(cur?.refs || refs || []));
    const [msg, setMsg] = useState(["", ""]);
    const toggle = (id) => { const s = new Set(sel); s.has(id) ? s.delete(id) : s.add(id); setSel(s); };
    const save = () => {
      if (!text.trim()) { setMsg(["무슨 일이 있었는지 한 줄 적어 주세요.", "err"]); document.getElementById("ntText")?.focus(); return; }
      const n = { t, text: text.trim(), kind, refs: [...sel], issues: [...iss], ...(star ? { star: true } : {}) };
      onSave(i >= 0 ? notes.map((x, j) => (j === i ? n : x)) : [...notes, n], i >= 0 ? "현장 메모를 고쳤습니다" : "현장 메모를 남겼습니다");
      onClose();
    };
    const del = () => { onSave(notes.filter((_, j) => j !== i), "현장 메모를 지웠습니다"); onClose(); };
    const list = receipts.slice().sort((a, b) => (a.time || "").localeCompare(b.time || ""));
    return ReactDOM.createPortal(html`
      <${Sheet} id="noteSheet" onClose=${onClose} tools=${html`<${StarToggle} id="ntStar" on=${star} onChange=${setStar} />`} title=${cur ? "현장 메모 고치기" : "현장 메모"} desc=${dayLabel(date)}
        footer=${html`<${SheetFoot} onCancel=${onClose}
          danger=${cur && html`<${Button} id="ntDelete" variant="destructive-outline" size="lg" onClick=${del}>삭제<//>`}
          primary=${html`<${Button} id="ntSave" size="lg" className="min-w-[6rem]" onClick=${save}>${cur ? "저장" : "남기기"}<//>`} />`}>
        <${SheetSection} id="ntWhatT" title="무슨 일인가요">
          <${Textarea} id="ntText" autoFocus=${!cur} rows="2" maxLength="300" value=${text} aria-labelledby="ntWhatT" placeholder="예: 동료 지각으로 출근 Uber를 한 번 더 부름" onChange=${(e) => setText(e.target.value)} />
        <//>
        <${SheetSection} id="ntKindT" title="종류" hint=${iss.size ? "(이슈에 대해)" : "(선택)"}>
          <${Chips} id="ntKind" label="현장 메모 종류" value=${kind} options=${NOTE_KINDS} onChange=${(v) => v && setKind(v)} />
        <//>
        ${issues.length > 0 && html`<${SheetSection} id="ntIssT" title="관련 이슈" hint="(이 일이 어느 이슈에 대한 것인지)">
          <ul id="ntIssues" className="grid gap-2">${issues.map((x) => html`<li key=${x.id}><label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-input px-4 py-3">
            <input type="checkbox" className="ntIss h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" data-id=${x.id} checked=${iss.has(x.id)} onChange=${() => toggleIss(x.id)} />
            <${Icon} n="flag" size=${16} className=${issueSpan(x).open ? "text-warning" : "text-success"} />
            <span className="min-w-0 flex-1 text-sm"><span className="font-semibold [overflow-wrap:anywhere]">${x.text || "(사진 이슈)"}</span><span className="text-muted-foreground"> · ${x.date !== date ? short(x.date) + " " : ""}${x.time || ""} · ${issueSpan(x).open ? "진행 중" : "해결"}</span></span></label></li>`)}</ul>
        <//>`}
        <${SheetSection} id="ntWhenT" title="시각" hint="(선택)">
          <div className="max-w-[12rem]"><${TimeField} id="ntTime" label="현장 메모 시각" value=${t} onChange=${setT} /></div>
        <//>
        ${list.length > 0 && html`<${SheetSection} id="ntRefT" title="관련 영수증" hint="(이 일로 생긴 경비)">
          <ul className="grid gap-2">${list.map((r) => html`<li key=${r.id}><label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-input px-4 py-3">
            <input type="checkbox" className="ntRef h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" checked=${sel.has(r.id)} onChange=${() => toggle(r.id)} />
            <span className="min-w-0 flex-1 text-sm"><span className="font-semibold">${r.vendor}</span><span className="text-muted-foreground"> · ${r.time || "시각 없음"} · ${purposeOf(r) || r.category}</span></span>
            <span className="text-sm font-semibold tabular-nums">${money(r.cents)}</span></label></li>`)}</ul>
        <//>`}
        <${Msg} m=${msg} />
      <//>`, document.body);
  }
