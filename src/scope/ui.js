  const STATE_TONE = { 요청: "outline", 수용: "success", 보류: "warning", 거절: "secondary" };
  const circled = (n) => (n >= 1 && n <= 20 ? String.fromCharCode(0x2460 + n - 1) : `(${n})`);

  // A scope change as a list row: set apart from issues by a rule on the left and its own label.
  function ChangeRow({ c, n, onOpen, time, withDate }) {
    return html`<button type="button" onClick=${() => onOpen(c)} aria-label=${`수집 범위 변경${n ? " " + n + "번" : ""}: ${changeTitle(c)}, ${c.status}. 눌러서 고치기`}
      className=${cn(ROW, "crow ti relative !items-start before:absolute before:inset-y-2 before:left-1.5 before:w-1 before:rounded-full before:bg-[hsl(var(--scope))]")}>
      ${time && html`<span className="w-11 shrink-0 pt-1 text-xs font-medium tabular-nums text-muted-foreground">${c.time || "—"}</span>`}
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[hsl(var(--scope)/0.14)] text-[hsl(var(--scope))]">${n ? html`<span className="text-base font-bold">${circled(n)}</span>` : html`<${Icon} n="layers" size=${18} />`}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-[hsl(var(--scope))]">수집 범위 변경 · ${c.from}${withDate ? ` · ${short(c.date)}` : ""}</span>
        <span className="block text-base font-semibold leading-snug [overflow-wrap:anywhere]">${changeTitle(c)}</span>
        ${c.text && html`<span className="block text-sm text-muted-foreground [overflow-wrap:anywhere]">${c.text}</span>`}
      </span>
      <${Badge} variant=${STATE_TONE[c.status]} className="mt-1 shrink-0">${c.status}<//>
    </button>`;
  }

  function ChangeSheet({ init, scenarios, ctx, onClose }) {
    const x = init.c || {};
    const editing = !!x.id;
    const ro = editing && !ctx.mine(x);
    const [f, setF] = useState({ date: x.date || init.date || todayStr(), time: x.time || "", scenario: x.scenario || "", item: x.item || "", change: x.change || "", status: x.status || "요청", from: x.from || "고객", text: x.text || "" });
    const [msg, setMsg] = useState(["", ""]);
    const [busy, setBusy] = useState(false);
    const set = (k) => (v) => setF({ ...f, [k]: v });
    const items = ["시나리오 전체", "영상", "레코딩 길이", "촬영 횟수", "대상 물품"];
    const save = async () => {
      if (!f.scenario.trim()) { setMsg(["어느 시나리오인지 적어 주세요.", "err"]); document.getElementById("chScenario")?.focus(); return; }
      if (!f.change) { setMsg(["어떻게 바뀌었는지(추가·제외·단축…) 골라 주세요.", "err"]); return; }
      setBusy(true);
      const now = new Date().toISOString();
      const data = { date: f.date, time: f.time, scenario: f.scenario.trim(), item: f.item === "시나리오 전체" ? "" : f.item.trim(), change: f.change, status: f.status, from: f.from, text: f.text.trim(), updatedAt: now, createdAt: x.createdAt || now };
      try {
        if (editing) await ctx.col("changes").doc(x.id).set(data); else await ctx.col("changes").add(data);
        onClose(); ctx.toast(`${editing ? "저장했습니다" : "수집 범위 변경을 남겼습니다"} · ${changeTitle(data)}`);
      } catch (e) { setMsg(["저장하지 못했습니다: " + (e?.message || ""), "err"]); setBusy(false); }
    };
    const del = async () => {
      const ref = ctx.col("changes").doc(x.id);
      try { await ref.delete(); onClose(); ctx.toast("수집 범위 변경을 지웠습니다", () => ref.set({ ...x, id: undefined })); } catch (e) { setMsg(["지우지 못했습니다: " + (e?.message || ""), "err"]); }
    };
    return ReactDOM.createPortal(html`
      <${Sheet} id="changeSheet" onClose=${onClose} title=${ro ? "수집 범위 변경" : editing ? "수집 범위 변경 고치기" : "수집 범위 변경"} desc="수집률에는 넣지 않음"
        footer=${html`<${SheetFoot} onCancel=${onClose}
          danger=${editing && !ro && html`<${Button} id="chDelete" variant="destructive-outline" size="lg" onClick=${del}>삭제<//>`}
          primary=${!ro && html`<${Button} id="chSave" size="lg" className="min-w-[6rem]" disabled=${busy} onClick=${save}>${editing ? "저장" : "남기기"}<//>`} />`}>
        ${ro && html`<${OwnerNote} by=${x.by} ctx=${ctx} />`}
        <fieldset disabled=${ro} className="contents">
        <${SheetSection} id="chWhatT" title="어느 시나리오">
          <${Input} id="chScenario" value=${f.scenario} maxLength="30" placeholder="예: 박스, 마카롱" onChange=${(e) => set("scenario")(e.target.value)} aria-labelledby="chWhatT" />
          ${scenarios.length > 0 && html`<${Chips} id="chScenarios" label="지금까지의 시나리오" value=${f.scenario} options=${scenarios} onChange=${set("scenario")} />`}
        <//>
        <${SheetSection} id="chItemT" title="무엇을" hint="(시나리오 자체면 '시나리오 전체')">
          <${Chips} id="chItems" label="바뀐 항목" value=${f.item || (editing && !x.item ? "시나리오 전체" : "")} options=${[...items, ...(f.item && !items.includes(f.item) ? [f.item] : [])]} onChange=${set("item")} />
        <//>
        <${SheetSection} id="chHowT" title="어떻게">
          <${Chips} id="chKinds" label="변경 종류" value=${f.change} options=${CHANGE_KINDS} onChange=${set("change")} />
        <//>
        <${SheetSection} id="chStateT" title="상태와 요청한 곳">
          <${Segmented} id="chStatus" label="상태" value=${f.status} options=${CHANGE_STATES} onChange=${set("status")} />
          <${Segmented} id="chFrom" label="요청한 곳" value=${f.from} options=${CHANGE_FROM} onChange=${set("from")} />
        <//>
        <${SheetSection} id="chWhenT" title="언제">
          <div className="grid grid-cols-2 gap-3">
            <${Field} label="날짜" htmlFor="chDate"><${Input} id="chDate" type="date" value=${f.date} onChange=${(e) => set("date")(e.target.value)} /><//>
            <${Field} label="시각 (선택)" htmlFor="chTime"><${TimeField} id="chTime" label="변경 시각" value=${f.time} onChange=${set("time")} /><//>
          </div>
        <//>
        <${SheetSection} id="chNoteT" title="메모" hint="(선택)">
          <${Textarea} id="chText" rows="2" maxLength="300" value=${f.text} placeholder="예: 박스 레코딩 30초 → 15초" aria-labelledby="chNoteT" onChange=${(e) => set("text")(e.target.value)} />
        <//>
        </fieldset>
        <${Msg} m=${msg} />
      <//>`, document.body);
  }

  // 분석 › 수집 범위: the scope now, scenario by scenario, and the numbered log of every change.
  function ScopePanel({ changes, onOpen, onAdd }) {
    const scope = scopeNow(changes);
    const log = changeOrder(changes);
    return html`<div className="grid gap-4">
      ${!log.length ? html`<p className="text-sm text-muted-foreground">시나리오 추가·제외·길이 변경을 남기면 그래프에 번호로</p>` : html`
        <div className="grid gap-2" id="scopeNow">
          ${scope.map((s) => html`<div key=${s.scenario} className="rounded-xl border px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className=${cn("font-bold", s.out && "text-muted-foreground line-through")}>${s.scenario}</h4>
              <${Badge} variant=${s.out ? "secondary" : s.added ? "brand" : "outline"} icon=${s.added && !s.out ? "plus" : false}>${s.ended ? `${short(s.ended)} 수집 종료` : s.out ? "수집 안 함" : s.added ? "추가됨" : "수집 중"}<//>
            </div>
            <ul className="mt-2 grid gap-1 text-sm">${s.changes.map((c) => html`<li key=${c.id} className=${cn("flex gap-2", (c.status === "보류" || c.status === "거절") && "text-muted-foreground line-through")}>
              <span className="w-5 shrink-0 font-bold text-[hsl(var(--scope))]">${circled(c.n)}</span>
              <span className="min-w-0 flex-1">${c.item ? `${c.item} ${c.change}` : `시나리오 ${c.change}`}<span className="text-muted-foreground"> · ${short(c.date)} · ${c.status}</span></span></li>`)}</ul>
          </div>`)}
        </div>
        <div className="grid gap-1">
          <h4 className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">변경 이력</h4>
          <ul id="scopeLog" className="divide-y rounded-xl border">${log.map((c, i) => html`<li key=${c.id}><${ChangeRow} c=${c} n=${i + 1} onOpen=${onOpen} withDate /></li>`)}</ul>
        </div>`}
      <${Button} id="scopeAdd" variant="secondary" className="justify-self-start" onClick=${onAdd}><${Icon} n="plus" size=${16} />수집 범위 변경 남기기<//>
    </div>`;
  }
