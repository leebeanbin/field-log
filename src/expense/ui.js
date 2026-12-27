  function MoneyCard({ date, list, trip, compact, onOpen }) {
    const { free, trans } = sums(list);
    const lim = limitOf(trip);
    const [cls, txt] = status(free, lim);
    const tone = cls === "over" ? "bg-destructive" : cls === "warn" ? "bg-warning" : "bg-primary";
    // 기록 탭 맨 위: 한도와 한도 밖 경비를 한 장에 짧게, 누르면 타임라인이 영수증만(경비 보기)으로.
    if (compact) return html`
      <${Card} aria-labelledby="moneyTitle" id="moneyCard">
        <button type="button" id="viewMoney" onClick=${onOpen} className="grid w-full gap-2 px-4 py-3 text-left hover:bg-accent/40">
          <span className="flex items-baseline justify-between gap-3">
            <span id="moneyTitle" className="text-sm font-semibold">한도 안 경비 <span className="font-medium text-muted-foreground">· ${limitLabel()}</span></span>
            <${Badge} variant=${cls === "over" ? "destructive" : cls === "warn" ? "warning" : "success"}>${txt}<//>
          </span>
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-xs text-muted-foreground">${!lim ? "사용" : free > lim ? "초과" : "남음"}</span>
            <span id="dLeft" className=${cn("text-[1.375rem] font-bold leading-7 tabular-nums tracking-tight", lim && free > lim && "text-destructive")}>${money(lim ? Math.abs(lim - free) : free)}</span>
            <span className="text-sm text-muted-foreground tabular-nums">사용 ${money(free)}${lim ? ` / ${money(lim)}` : ""}</span>
          </span>
          ${lim > 0 && html`<${Progress} label="팀 하루 한도 사용률" value=${pct(free, lim)} tone=${tone} striped=${cls === "over"} />`}
          <span className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
            <span>${costLabel()} 한도 밖 경비 <b id="dTrans" className="font-medium tabular-nums text-foreground">${money(trans)}</b>${ridesBy(list).length > 0 ? html` <span id="dRides" className=${ridesBy(list).length > 1 ? "text-xs" : "sr-only"}>(${ridesBy(list).map(([k, c]) => `${k} ${money(c)}`).join(" · ")})</span>` : ""}</span>
            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-foreground">영수증 ${list.length}건<${Icon} n="chevron" size=${14} sw=${2.4} /></span>
          </span>
        </button>
      <//>`;
    return html`
      <${Card} aria-labelledby="moneyTitle">
        <${CardHeader} id="moneyTitle" title="한도 안 경비" desc=${dayLabel(date) + " · " + limitLabel()}
          action=${html`<${Badge} variant=${cls === "over" ? "destructive" : cls === "warn" ? "warning" : "success"}>${txt}<//>`} />
        <${CardContent} className="grid gap-3">
          <div>
            <p className="text-sm text-muted-foreground">${!lim ? "사용한 금액" : free > lim ? "한도 초과" : "남은 금액"}</p>
            <p id="dLeft" className=${cn("text-2xl font-bold tabular-nums tracking-tight", lim && free > lim && "text-destructive")}>${money(lim ? Math.abs(lim - free) : free)}</p>
          </div>
          ${lim > 0 && html`<${Progress} label="팀 하루 한도 사용률" value=${pct(free, lim)} tone=${tone} striped=${cls === "over"} />`}
          <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
            <span>사용 <b className="font-medium tabular-nums text-foreground">${money(free)}</b>${lim ? html` / 팀 한도 <span className="tabular-nums">${money(lim)}</span>` : ""}</span>
            <span>인당 <span className="tabular-nums">${money(Math.round(free / Math.max(1, trip.people)))}</span></span>
          </div>
          <${Separator} />
          <div className="grid gap-1">
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">${costLabel()} 한도 밖 경비 <span className="text-xs">(정산 · 한도 미차감)</span></span><span id="dTrans" className="font-medium tabular-nums">${money(trans)}</span></div>
            ${ridesBy(list).length > 0 && html`<p id="dRides" className="text-xs text-muted-foreground">${ridesBy(list).map(([k, c]) => `${k} ${money(c)}`).join(" · ")}</p>`}
          </div>
        <//>
      <//>`;
  }

  function ReceiptList({ list: every, loaded, onOpen, onManual, fresh, embedded }) {
    const act = React.useContext(IssueCtx); // who added each row (names), from the app
    const [rideOpen, setRideOpen] = useOpen("rides", false);
    // 보기 필터: 분류 · 결제자 · 표시(현장 메모 · 첨부 · 메일). Picking any opens the folded 한도 밖 경비 group.
    const flt = useFilter("receipts");
    const marks = (r) => [r.flag && "현장 메모", (r.fileId || r.origId) && "첨부", r.gmailId && "메일"].filter(Boolean);
    const fits = (r, skip) => (skip === "cat" || flt.pass("cat", r.category)) && (skip === "payer" || flt.pass("payer", r.payer || "미지정")) && (skip === "mark" || flt.pass("mark", marks(r)));
    const cnt = (g, pred) => every.filter((r) => fits(r, g) && pred(r)).length;
    const fgroups = [
      { key: "cat", label: "분류", options: CATS.map((k) => ({ k, n: cnt("cat", (r) => r.category === k), all: every.filter((r) => r.category === k).length })) },
      { key: "payer", label: "결제자", options: [...new Set(every.map((r) => r.payer || "미지정"))].sort().map((k) => ({ k, n: cnt("payer", (r) => (r.payer || "미지정") === k) })) },
      { key: "mark", label: "표시", options: ["현장 메모", "첨부", "메일"].map((k) => ({ k, n: cnt("mark", (r) => marks(r).includes(k)), all: every.filter((r) => marks(r).includes(k)).length })) },
    ];
    const list = every.filter((r) => fits(r));
    const groups = [[`한도 안 경비 · ${limitLabel()}`, list.filter(isFree)], [`한도 밖 경비 · ${costLabel()}`, list.filter((r) => !isFree(r))]].filter(([, rows]) => rows.length);
    const total = (rows) => money(rows.reduce((a, r) => a + r.cents, 0));
    const Wrap = embedded ? "section" : Card;
    return html`
      <${Wrap} aria-labelledby="listTitle">
        ${embedded ? html`<div className="flex items-center justify-between gap-3 border-t px-4 py-3">
            <h3 id="listTitle" className="text-base font-semibold">영수증 <span className="text-sm font-medium text-muted-foreground tabular-nums">${every.length ? `${flt.on ? `${list.length} / ` : ""}${every.length}건 · ${total(list)}` : "없음"}</span></h3>
            <${Button} id="manualBtn" variant="secondary" size="sm" onClick=${onManual}><${Icon} n="plus" size=${16} />직접 입력<//></div>`
          : html`<${CardHeader} id="listTitle" title="영수증" desc=${every.length ? (flt.on ? `${list.length} / ${every.length}건` : `${every.length}건`) : "없음"}
          action=${html`<${Button} id="manualBtn" variant="secondary" onClick=${onManual}><${Icon} n="plus" size=${17} />직접 입력<//>`} />`}
        ${every.length > 1 && html`<div className="px-4"><${FilterBar} id="rcFilter" label="영수증 보기 필터" groups=${fgroups} flt=${flt} shown=${list.length} total=${every.length} /></div>`}
        ${!list.length
          ? (every.length ? html`<p id="rcNone" className="mx-4 mb-4 flex items-center justify-between gap-2 rounded-xl bg-background px-4 py-3 text-sm text-muted-foreground">고른 조건에 맞는 영수증이 없습니다<button type="button" className="min-h-11 font-semibold text-foreground underline underline-offset-4" onClick=${flt.clear}>필터 지우기</button></p>`
            : loaded ? html`<${Empty}>＋로 찍거나 올리면 Claude가 읽어 저장합니다<//>`
              : html`<div aria-busy="true" aria-label="불러오는 중" className="grid gap-2 px-4 pb-4">${[0, 1, 2].map((i) => html`<div key=${i} className="flex items-center gap-3"><span className="skel h-10 w-10 !rounded-full" /><span className="grid flex-1 gap-2"><span className="skel h-3.5 w-2/3" /><span className="skel h-3 w-1/3" /></span></div>`)}</div>`)
          : groups.map(([title, rows]) => {
            const ride = title.startsWith("한도 밖 경비");
            const shut = ride && !rideOpen && !flt.on && !rows.some((r) => fresh.has(r.id));
            const head = html`<span className="inline-flex items-center gap-2">${ride && html`<${Icon} n="chevron" size=${15} sw=${2.4} className=${cn("transition-transform", shut ? "" : "rotate-90")} />`}${title} · ${rows.length}건${rows.some((r) => r.flag) ? html`<span className="font-bold text-warning"> · 현장 메모 ${rows.filter((r) => r.flag).length}</span>` : ""}</span><span className="tabular-nums">${total(rows)}</span>`;
            return html`
            <div key=${title} className="border-t">
              ${ride
                ? html`<button type="button" id="rideToggle" aria-expanded=${!shut} onClick=${() => setRideOpen(shut)} className="flex min-h-11 w-full items-center justify-between bg-secondary/50 px-4 text-xs font-medium text-muted-foreground hover:bg-accent">${head}</button>`
                : html`<div className="flex min-h-11 items-center justify-between bg-secondary/50 px-4 text-xs font-medium text-muted-foreground">${head}</div>`}
              ${!shut && html`<${List}>${rows.map((r) => html`<li key=${r.id}><${ListRow} className=${cn("row", fresh.has(r.id) && "flash")} onClick=${() => onOpen(r)}
                lead=${html`<${CatMark} cat=${r.category} />`} title=${r.vendor}
                meta=${[purposeOf(r) || r.category, r.time, r.payer && "결제: " + r.payer, r.people && r.people + "명", r.paper && "종이 영수증", r.note, r.flag && "현장 메모: " + r.flag, byOther(act, r), r.ask && "고쳐 달라는 요청 있음"].filter(Boolean).join(" · ") + (r.fileId ? " · 첨부" : "")} value=${money(r.cents)} /></li>`)}<//>`}
            </div>`; })}
      <//>`;
  }

  // 영수증 보기 (v55): the receipt itself inside the sheet, not only behind a link that leaves the app — a photo whole,
  // a PDF drawn page by page with pdf.js (first 3 pages), a mail receipt's text read again from Gmail. Mail is untrusted:
  // it is shown only as text (never markup), and only the mailbox's owner can read it (others keep the Gmail link).
  const canView = (attached, r, ctx) => attached ? !!okType(attached.fileType) : !!(r.gmailId && ctx.hasMail);
  function ReceiptView({ r, attached, ctx }) {
    const type = okType(attached?.fileType), id = attached?.fileId || "", mailId = !attached && r.gmailId ? r.gmailId : "";
    const [pdf, setPdf] = useState({ pages: null, err: "" });
    const [mail, setMail] = useState({ m: null, err: "" });
    useEffect(() => {
      if (!id || type !== "application/pdf") return;
      let gone = false, urls = [];
      (async () => {
        try {
          const res = await fetch(blobUrl(id));
          if (!res.ok) throw new Error(String(res.status));
          urls = (await pdfToImages(await res.blob(), 3)).map((b) => URL.createObjectURL(b));
          if (gone) urls.forEach((u) => URL.revokeObjectURL(u)); else setPdf({ pages: urls, err: "" });
        } catch { if (!gone) setPdf({ pages: null, err: "PDF를 화면에 그리지 못했습니다. 아래 '보기'로 열어 주세요." }); }
      })();
      return () => { gone = true; urls.forEach((u) => URL.revokeObjectURL(u)); };
    }, [id, type]);
    useEffect(() => {
      if (!mailId || !ctx.hasMail) return;
      let gone = false;
      ctx.readMail(mailId).then((m) => !gone && setMail({ m, err: "" }), (e) => !gone && setMail({ m: null, err: e?.code === "tool_error" ? "이 메일은 받은 사람의 앱에서만 열립니다." : "메일을 읽지 못했습니다." }));
      return () => { gone = true; };
    }, [mailId, ctx.hasMail]);
    if (isPhoto(type)) return html`<a id="rvImg" href=${blobUrl(id)} target="_blank" rel="noopener" className="block"><img src=${blobUrl(id)} alt="영수증 사진" className="mx-auto max-h-[70vh] w-full rounded-xl border bg-white object-contain" /></a>`;
    if (type === "application/pdf") return html`<div id="rvPdf" className="grid gap-2" aria-busy=${!pdf.pages && !pdf.err}>
      ${pdf.pages ? pdf.pages.map((u, i) => html`<img key=${u} src=${u} alt=${`영수증 PDF ${i + 1}쪽`} className="w-full rounded-xl border bg-white" />`)
        : pdf.err ? html`<p className="text-sm text-muted-foreground">${pdf.err}</p>` : html`<div className="skel h-64 rounded-xl" />`}</div>`;
    if (mailId) return html`<div id="rvMail" className="grid gap-2 rounded-xl border bg-card p-3" aria-busy=${!mail.m && !mail.err}>
      ${mail.m ? html`<p className="text-sm font-semibold">${mail.m.subject}</p><pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap break-words font-sans text-sm text-muted-foreground">${mailView(mail.m.body)}</pre>`
        : mail.err ? html`<p className="text-sm text-muted-foreground">${mail.err}</p>` : html`<div className="skel h-40 rounded-xl" />`}</div>`;
    return null;
  }

  // A 팀원 can't edit someone else's receipt; instead of only [닫기], one line for whoever can (four of four
  // first-time testers looked for this and ended up messaging the lead instead).
  function AskFix({ r, ctx, onDone }) {
    const mineAsk = r.ask && r.ask.by === ctx.me;
    const [text, setText] = useState(mineAsk ? r.ask.text : "");
    const [amt, setAmt] = useState(mineAsk && r.ask.cents ? amountStr(r.ask.cents) : "");
    const [busy, setBusy] = useState(false);
    const cents = /^\d+(\.\d{1,2})?$/.test(amt.trim()) ? Math.round(parseFloat(amt) * 100) : null;
    const amtBad = amt.trim() !== "" && !(cents > 0 && cents <= 1e7);
    const ok = (text.trim() || (cents && !amtBad)) && !amtBad;
    const send = async () => { if (!ok || busy) return; setBusy(true); try { await ctx.askFix(r.id, text.trim(), cents && cents !== r.cents ? cents : null); onDone(); } catch { ctx.toast?.("요청을 남기지 못했습니다. 다시 눌러 주세요."); setBusy(false); } };
    return html`<${SheetSection} id="rsAsk" title="틀린 곳이 있으면">
      <${Field} label="넣은 사람에게 남길 말" htmlFor="askText"><${Input} id="askText" maxLength="200" autoComplete="off" placeholder="예: 금액이 $17.20입니다" value=${text} onChange=${(e) => setText(e.target.value)} onKeyDown=${(e) => { if (e.key === "Enter") { e.preventDefault(); send(); } }} /><//>
      <${Field} label=${`맞는 금액 (${CFG.currency}, 선택)`} htmlFor="askAmt">
        <${Input} id="askAmt" inputMode="decimal" autoComplete="off" placeholder=${amountStr(r.cents)} value=${amt} aria-invalid=${amtBad ? "true" : undefined} aria-describedby="askAmtHint" onChange=${(e) => setAmt(e.target.value)} />
        <p id="askAmtHint" className=${cn("text-sm", amtBad ? "text-destructive" : "text-muted-foreground")}>${amtBad ? "금액을 숫자로 넣어 주세요 (예: 17.20)" : `지금 ${money(r.cents)} · 넣으면 팀장이 한 번에 고칠 수 있습니다`}</p><//>
      <${Button} id="askSend" type="button" variant="secondary" disabled=${!ok || busy} onClick=${send}><${Icon} n="pen" size=${17} />${mineAsk ? "요청 고치기" : "고쳐 달라고 남기기"}<//>
    <//>`;
  }

  function ReceiptSheet({ init, onClose, ctx }) {
    const r = init.r || {};
    const editing = !!r.id;
    const ro = editing && !ctx.mine(r); // a 팀원 looking at someone else's receipt
    const [cat, setCat] = useState(CATS.includes(r.category) ? r.category : "식비");
    const [purpose, setPurpose] = useState(purposeOf(r));
    const [date, setDate] = useState(r.date || init.date);
    const [time, setTime] = useState(editing ? r.time || "" : (r.date || init.date) === todayStr() ? nowHM() : "");
    const [vendor, setVendor] = useState(r.vendor && r.vendor !== "업체 미확인" ? r.vendor : "");
    const [amount, setAmount] = useState(r.cents != null ? amountStr(r.cents) : "");
    const [note, setNote] = useState(r.note || "");
    // 인원 (식비) and 종이 영수증 (테스터 3/3: "몇 명이 먹었는지, 종이 영수증이 있는지 적을 곳이 없음") — settlement needs both.
    const [people, setPeople] = useState(r.people ? String(r.people) : "");
    const [paper, setPaper] = useState(r.paper === true);
    const [payer, setPayer] = useState(editing ? r.payer || "" : ctx.lastPayer());
    const [file, setFile] = useState(null);
    // 보안: 저장된 형식은 허용 목록으로만 읽음. 목록 밖이면 보기 링크도 그림도 만들지 않음.
    const attached0 = init.file || (r.fileId ? { fileId: r.fileId, fileType: r.fileType } : null);
    const attached = attached0 && { ...attached0, fileType: okType(attached0.fileType) };
    const [msg, setMsg] = useState(["", ""]);
    const [busy, setBusy] = useState(false);
    const [bad, setBad] = useState([]);
    const inv = (k) => bad.includes(k) ? { "aria-invalid": "true", "aria-describedby": "fMsg" } : {};
    const pickFile = (fs) => { const f = fs[0], no = f ? fileRefusal(f) : ""; if (no) { setFile(null); setMsg([no, "err"]); return; } setFile(f || null); if (f) setMsg(["", ""]); };
    const save = async () => {
      const amt = parseFloat(amount);
      const miss = [!date && ["fDate", "날짜"], !vendor.trim() && ["fVendor", "가게·업체"], !(amt >= 0) && ["fAmount", "금액"]].filter(Boolean);
      setBad(miss.map((m) => m[0]));
      if (miss.length) { setMsg([`${miss.map((m) => m[1]).join(", ")} 칸을 채워 주세요.${!(amt >= 0) && amount ? " 금액은 숫자로만 적습니다." : ""}`, "err"]); document.getElementById(miss[0][0])?.focus(); return; }
      const db = ctx.db();
      if (!db) { setMsg(["저장소에 연결되지 않았습니다. claude.ai에 로그인한 상태로 열어 주세요.", "err"]); return; }
      setBusy(true);
      try {
        const now = new Date().toISOString();
        const data = { date, time: time || "", category: cat, purpose: cat === "교통" ? purpose : "", vendor: vendor.trim(), cents: Math.round(amt * 100), note: note.trim(), payer, updatedAt: now,
          ...(cat === "식비" && /^\d{1,2}$/.test(people.trim()) && +people > 0 ? { people: +people } : {}), ...(paper ? { paper: true } : {}) };
        if (payer) ctx.setLastPayer(payer);
        if (file) {
          setMsg(["파일 올리는 중…", ""]);
          Object.assign(data, await storeReceiptFile(ctx.assets(), file)); // a photo: scan + original
          const h = await fileHash(file); if (h) data.fileHash = h;
        } else if (attached) {
          // Keep everything about the file that is already there — set() replaces the whole record.
          const prev = (editing && ctx.receipt(r.id)) || {};
          Object.assign(data, { fileId: attached.fileId, fileType: attached.fileType || "" });
          for (const k of ["fileHash", "origId", "origType", "origArchived", "archivedAt"]) if (prev[k]) data[k] = prev[k];
        }
        let id = r.id;
        if (editing) {
          const prev = ctx.receipt(r.id) || {};
          // The mail this receipt came from (or was linked to) stays with it — set() replaces the whole record.
          for (const k of ["gmailId", "gmailUrl", "gmailThread", "gmailAt"]) if (prev[k]) data[k] = prev[k];
          // The ride's drop-off time comes from the receipt; it stays while this is still that day's ride.
          if (prev.arrive && cat === "교통" && date === prev.date) data.arrive = prev.arrive;
          if (!attached && !file && prev.origArchived) for (const k of ["fileHash", "fileType", "origType", "origArchived", "archivedAt"]) if (prev[k]) data[k] = prev[k];
          data.createdAt = prev.createdAt || now;
          if (prev.source) data.source = prev.source;
          // A teammate's fix request stays until the lead taps [처리함]; saving the receipt is not the answer to it.
          if (prev.ask) data.ask = prev.ask;
          // 스캔 확인 holds while the photo is the same one.
          if (prev.scanChecked && !file && data.fileId === prev.fileId) data.scanChecked = true;
          await ctx.col("receipts").doc(r.id).set(data);
        } else {
          data.createdAt = now; data.source = "manual";
          id = (await ctx.col("receipts").add(data)).id;
        }
        ctx.saved(id, date); onClose();
        ctx.toast(editing ? "저장했습니다" : `${vendor.trim()} ${money(Math.round(amt * 100))} 추가했습니다`);
      } catch (e) { setMsg([isQuota(e) ? QUOTA_MSG : "저장하지 못했습니다: " + (e?.message || "알 수 없는 오류"), "err"]); }
      finally { setBusy(false); }
    };
    // One tap deletes; the toast offers 되돌리기 for a few seconds instead of a confirm step.
    const del = async () => {
      const ref = ctx.col("receipts").doc(r.id), prev = ctx.receipt(r.id);
      try { await ref.delete(); onClose(); ctx.toast(`${r.vendor} ${money(r.cents)} 삭제했습니다`, prev && (() => ref.set(prev))); }
      catch (e) { setMsg(["삭제하지 못했습니다: " + (e?.message || ""), "err"]); }
    };
    const isImg = attached && isPhoto(attached.fileType);
    // With the receipt to look at, open on it: no field takes focus (that scrolled the sheet past it and raised the keyboard).
    const viewable = canView(attached, r, ctx);
    return html`
      <${Sheet} id="receiptSheet" onClose=${onClose} title=${ro ? "영수증" : editing ? "영수증 수정" : "영수증 직접 입력"}
        desc=${CFG.limitCats.includes(cat) ? `${limitLabel()}는 팀 하루 한도에 들어갑니다.` : `${cat}는 한도 밖 경비라서 하루 한도에 넣지 않습니다.`}
        footer=${html`<${SheetFoot} onCancel=${onClose}
          danger=${editing && !ro && html`<${Button} id="fDelete" variant="destructive-outline" size="lg" onClick=${del}>삭제<//>`}
          primary=${!ro && html`<${Button} id="fSubmit" size="lg" className="min-w-[6rem]" disabled=${busy} onClick=${save}>${busy && html`<${Icon} n="loader" className="spin" />`}${editing ? "저장" : "추가"}<//>`} />`}>
        <form className="grid gap-6" onSubmit=${(e) => { e.preventDefault(); save(); }}>
          ${ro && html`<${OwnerNote} by=${r.by} ctx=${ctx} />`}
          ${ro && ctx.askFix && html`<${AskFix} r=${r} ctx=${ctx} onDone=${onClose} />`}
          ${!ro && editing && r.ask && html`<div id="askNote" role="status" className="flex items-start gap-3 rounded-xl bg-warning-container px-4 py-3 text-sm text-warning-container-foreground">
            <${Icon} n="flag" size=${17} className="mt-0.5 shrink-0" />
            <div className="grid min-w-0 flex-1 gap-2">
              <p className="leading-5"><b className="font-semibold">${ctx.nameOf ? ctx.nameOf(r.ask.by) : "팀원"}의 요청</b>${r.ask.text ? ` · ${r.ask.text}` : ""}</p>
              ${r.ask.cents && r.ask.cents !== r.cents && html`<p id="askAmtNote" className="tabular-nums">금액 ${money(r.cents)} → <b className="font-semibold">${money(r.ask.cents)}</b></p>`}
              <div className="flex flex-wrap gap-2">
                ${r.ask.cents && r.ask.cents !== r.cents && ctx.askApply && html`<${Button} id="askApply" type="button" size="sm" onClick=${async () => { await ctx.askApply(r.id); onClose(); }}>이 금액으로 고치기<//>`}
                <${Button} id="askDone" type="button" size="sm" variant="outline" onClick=${() => ctx.askFix(r.id, "")}>처리함<//>
              </div>
            </div>
          </div>`}
          ${viewable && html`<${SheetSection} id="rsView" title="영수증"><${ReceiptView} r=${r} attached=${attached} ctx=${ctx} /><//>`}
          <fieldset disabled=${ro} className="contents">
          <${SheetSection} id="rsCat" title="분류"><${Chips} id="catSeg" label="분류" value=${cat} options=${CATS} onChange=${(v) => v && setCat(v)} /><//>
          ${cat === "교통" && html`<${SheetSection} id="rsPurpose" title="용도" hint="(정산은 되고 한도에서는 빠짐)">
            <${Chips} id="purposeSeg" label="용도" value=${purpose} options=${PURPOSES} onChange=${setPurpose} />
            <p className="text-xs text-muted-foreground">출퇴근만 출퇴근 시각에 쓰임</p>
          <//>`}
          <${SheetSection} id="rsWhen" title="언제">
            <div className="grid grid-cols-2 gap-3">
              <${Field} label="날짜" req htmlFor="fDate"><${Input} id="fDate" ...${inv("fDate")} aria-required="true" type="date" value=${date} onChange=${(e) => setDate(e.target.value)} /><//>
              <${Field} label="시각" htmlFor="fTime"><${TimeField} id="fTime" label="영수증 시각" value=${time} onChange=${setTime} /><//>
            </div>
          <//>
          <${SheetSection} id="rsWhat" title="가게와 금액">
            <${Field} label="가게·업체" req htmlFor="fVendor"><${Input} id="fVendor" ...${inv("fVendor")} aria-required="true" list="vendorList" autoFocus=${!viewable && (!editing || r.vendor === "업체 미확인")} maxLength="60" autoComplete="off" placeholder="예: Chili's" value=${vendor} onChange=${(e) => setVendor(e.target.value)} />
              <datalist id="vendorList">${ctx.vendors.map((v) => html`<option key=${v} value=${v} />`)}</datalist><//>
            <${Field} label=${`금액 (${CFG.currency}, 팁·세금 포함)`} req htmlFor="fAmount"><${Input} id="fAmount" ...${inv("fAmount")} aria-required="true" autoFocus=${!viewable && editing && r.vendor !== "업체 미확인" && !r.cents} type="number" min="0" step=${CFG.dec ? "0.01" : "1"} inputMode="decimal" placeholder="0.00" value=${amount} onChange=${(e) => setAmount(e.target.value)} /><//>
          <//>
          ${!editing && ctx.nearby && (() => { const near = ctx.nearby(date, time, cat); return near.length > 0 && html`<p id="rsNear" role="status" className="flex items-start gap-2 rounded-xl bg-secondary px-4 py-3 text-sm leading-5">
            <${Icon} n="alert" size=${17} className="mt-0.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0">비슷한 시각에 ${cat} 영수증이 있습니다: ${near.map((x) => `${x.time} ${x.vendor} ${money(x.cents)}${x.payer ? ` (${x.payer})` : ""}`).join(", ")}. 같은 것이면 넣지 않아도 됩니다.</span></p>`; })()}
          ${ctx.members.length > 0 && html`<${SheetSection} id="rsPayer" title="결제한 사람"><${Chips} id="payerSeg" label="결제한 사람" value=${payer} options=${ctx.members} onChange=${setPayer} /><//>`}
          <${SheetSection} id="rsMore" title="메모와 영수증" hint="(선택)">
            ${cat === "식비" && html`<${Field} label="먹은 사람" htmlFor="fPeople"><div className="flex items-center gap-2">
              ${[1, 2, 3].map((n) => html`<${Button} key=${n} type="button" size="sm" variant=${people === String(n) ? "default" : "outline"} aria-pressed=${people === String(n)} className="h-11 min-w-[3rem]" onClick=${() => setPeople(people === String(n) ? "" : String(n))}>${n}명<//>`)}
              <${Input} id="fPeople" inputMode="numeric" maxLength="2" autoComplete="off" aria-label="먹은 사람 수 직접 넣기" placeholder="직접" className="w-20" value=${[1, 2, 3].includes(+people) ? "" : people} onChange=${(e) => setPeople(e.target.value.replace(/\D/g, ""))} />
            </div><//>`}
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input id="fPaper" type="checkbox" checked=${paper} onChange=${(e) => setPaper(e.target.checked)} className="h-5 w-5 accent-[hsl(var(--primary))]" />종이 영수증 있음 (나중에 원본 제출)</label>
            <${Field} label="메모" htmlFor="fNote"><${Input} id="fNote" maxLength="80" autoComplete="off" placeholder="예: 팀 저녁 · 고객과 함께" value=${note} onChange=${(e) => setNote(e.target.value)} /><//>
            ${attached
              ? html`<div id="fileLine" className="flex min-h-11 items-center justify-between gap-3 text-sm">
                  <span className="inline-flex items-center gap-2 font-semibold"><${Icon} n=${isImg ? "image" : "file"} size=${18} />${attached.fileType === "application/pdf" ? "영수증 PDF 첨부됨" : isImg ? "영수증 사진 첨부됨" : "파일 첨부됨"}</span>
                  <span className="flex items-center gap-3">
                    ${attached.fileType ? html`<a href=${blobUrl(attached.fileId)} target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-4">${r.origId || r.origArchived ? "스캔본" : "보기"}</a>` : html`<span className="text-muted-foreground">열 수 없는 형식</span>`}
                    ${r.origId && okType(r.origType) && html`<a id="fOrig" href=${blobUrl(r.origId)} target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-4">원본 보기</a>`}
                  </span></div>
                  ${r.gmailUrl && html`<a id="fMail" href=${r.gmailUrl} target="_blank" rel="noopener" className="text-sm font-semibold text-brand underline underline-offset-4">메일 원본 보기</a>`}
                  ${r.origArchived && html`<p id="fOrigMac" className="text-xs text-muted-foreground">원본은 Mac의 영수증 폴더에 보관했습니다${r.archivedAt ? ` (${r.archivedAt.slice(0, 10)})` : ""}. 원본 파일을 다시 끌어 놓으면 앱에 다시 연결됩니다.</p>`}`
              : r.origArchived ? html`<p id="fOrigGone" className="text-sm text-muted-foreground">원본은 ${r.gmailUrl ? html`<a href=${r.gmailUrl} target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-4">메일</a>과 ` : ""}Mac의 영수증 폴더에 있습니다${r.archivedAt ? ` (${r.archivedAt.slice(0, 10)} 보관)` : ""}.</p>`
              : r.gmailUrl ? html`<a id="fMail" href=${r.gmailUrl} target="_blank" rel="noopener" className="text-sm font-semibold text-brand underline underline-offset-4">메일 원본 보기</a>`
              : ctx.hasAssets && html`<div className="flex flex-wrap items-center gap-2">
                  <${FileButton} id="fCam" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" capture="environment" label="영수증 사진 찍기" onFiles=${pickFile}><${Icon} n="camera" size=${17} />사진 찍기<//>
                  <${FileButton} id="fFile" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf" label="영수증 파일 고르기" onFiles=${pickFile}><${Icon} n="file" size=${17} />파일 고르기<//>
                  <span id="fFileName" className="min-w-0 flex-1 truncate text-sm text-muted-foreground">${file ? file.name : ""}</span>
                </div>`}
          <//>
          <${Msg} id="fMsg" m=${msg} />
          <button type="submit" hidden />
          </fieldset>
        </form>
      <//>`;
  }

  // A visible place to drop receipt files on a desktop (the whole window accepts drops too); also a file picker.
  const DropZone = ({ id, onFiles, className }) => html`
    <label id=${id} className=${cn("desk-only cursor-pointer place-items-center gap-1 rounded-2xl border-2 border-dashed border-input bg-background px-4 py-5 text-center text-sm text-muted-foreground transition-colors hover:border-brand hover:text-foreground focus-within:outline focus-within:outline-[3px] focus-within:outline-[hsl(var(--ring))]", className)}>
      <${Icon} n="download" size=${22} />
      <span className="font-semibold text-foreground">영수증 PDF·사진을 여기로 끌어 놓기</span>
      <span className="text-xs">여러 개 · 중복은 건너뜀</span>
      <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf" className="sr-only" onChange=${(e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) onFiles(fs); }} />
    </label>`;

  function QueueItem({ q }) {
    const tone = { busy: "bg-secondary text-secondary-foreground", ok: "bg-success-container text-success-on", dup: "bg-warning-container text-warning-on", err: "bg-destructive-container text-destructive-on" }[q.kind];
    return html`
      <div className=${cn("q glass grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-2xl p-4", "q-" + q.kind)}>
        <${Mark} small icon=${q.kind === "busy" ? "loader" : q.kind === "ok" ? "check" : "alert"} tone=${tone} />
        <div className="min-w-0 self-center">
          <p className=${cn("qh text-sm font-semibold [overflow-wrap:anywhere]", q.kind === "busy" && "shimmer")}>${q.head}</p>
          <p className="qs text-xs text-muted-foreground [overflow-wrap:anywhere]">${q.sub}</p>
        </div>
        ${q.actions?.length > 0 && html`<div className="col-span-2 flex justify-end gap-2">
          ${q.actions.map((a) => html`<${Button} key=${a.label} variant=${a.variant || "default"} onClick=${a.onClick}>${a.label}<//>`)}
        </div>`}
      </div>`;
  }

  // 메일에서 가져오기: search the viewer's Gmail for receipt mails → pick → Claude reads each mail's text →
  // review every row (date, time, amount, duplicates) → only then add them to the ledger. Nothing is saved before 넣기.
  function GmailSheet({ mcp, sample, dates, receipts, onSave, onClose }) {
    const imported = useMemo(() => new Set([...receipts.values()].map((r) => r.gmailId).filter(Boolean)), [receipts]);
    const [from, setFrom] = useState("uber");
    const [rows, setRows] = useState(null); // found mails
    const [pick, setPick] = useState(new Set());
    const [read, setRead] = useState(null); // [{id, subject, r?, err?, dup?, on}]
    const [busy, setBusy] = useState("");
    const [msg, setMsg] = useState(null);
    async function search() {
      setBusy("search"); setMsg(null); setRead(null);
      try {
        const res = await mcp.callTool(GMAIL, "search_threads", { query: mailQuery(from.trim(), dates), pageSize: 50, view: "THREAD_VIEW_MINIMAL" });
        const found = mailRows(res.payload);
        setRows(found);
        setPick(new Set(found.filter((m) => !imported.has(m.id)).map((m) => m.id)));
        setMsg(found.length ? [`메일 ${found.length}통을 찾았습니다${imported.size ? " · 이미 넣은 메일은 선택하지 않았습니다" : ""}`, "info"] : ["찾은 메일이 없습니다. 보낸 사람이나 Gmail 계정을 확인해 주세요.", "info"]);
      } catch (e) { setRows(null); setMsg([mailErr(e), "err"]); }
      setBusy("");
    }
    useEffect(() => { search(); }, []);
    async function readPicked() {
      const list = rows.filter((m) => pick.has(m.id));
      setBusy("read"); setMsg(null);
      const out = [];
      for (const m of list) {
        setMsg([`메일 읽는 중… ${out.length + 1}/${list.length}`, "info"]);
        try {
          const res = await mcp.callTool(GMAIL, "get_message", { messageId: m.id, messageFormat: "PLAIN_TEXT" });
          const p = res.payload || {};
          const body = String(p.plaintextBody || p.snippet || "").slice(0, 8000);
          if (!body) throw new Error("본문이 비어 있습니다.");
          const r = withArrive(normalize(await sample.json(buildPrompt(0, { subject: String(p.subject || m.subject), date: String(p.date || m.date), body }), { modelTier: "default" })), body);
          const url = mailLink(p.viewUrl);
          const dup = findDuplicate(receipts, r);
          // Already in the ledger (e.g. its PDF was dropped in): link this mail to it as the 원본 instead of adding a copy.
          out.push({ id: m.id, subject: m.subject, r, url, dup: dup || null, link: !!dup && !dup.gmailId, on: !dup || !dup.gmailId });
        } catch (e) { out.push({ id: m.id, subject: m.subject, err: e && e.code ? mailErr(e) : errText(e), on: false }); }
        setRead([...out]);
      }
      setBusy("");
      const ok = out.filter((x) => x.r).length;
      setMsg([`${ok}건을 읽었습니다. 확인한 뒤 장부에 넣어 주세요.`, ok ? "ok" : "err"]);
    }
    const chosen = read ? read.filter((x) => x.on && x.r) : [];
    async function save() {
      setBusy("save");
      try { await onSave(chosen.filter((x) => !x.link).map((x) => ({ ...x.r, gmailId: x.id, ...(x.url ? { gmailUrl: x.url } : {}) })), chosen.filter((x) => x.link).map((x) => ({ id: x.dup.id, gmailId: x.id, gmailUrl: x.url }))); onClose(); }
      catch (e) { setMsg(["저장하지 못했습니다: " + (e?.message || ""), "err"]); setBusy(""); }
    }
    const toggle = (set, id, on) => { const n = new Set(set); on ? n.add(id) : n.delete(id); return n; };
    const primary = read
      ? html`<${Button} id="mailSave" size="lg" disabled=${!chosen.length || !!busy} onClick=${save}>${busy === "save" ? "넣는 중…" : [chosen.filter((x) => !x.link).length && `${chosen.filter((x) => !x.link).length}건 넣기`, chosen.filter((x) => x.link).length && `${chosen.filter((x) => x.link).length}건 원본 연결`].filter(Boolean).join(" · ")}<//>`
      : html`<${Button} id="mailRead" size="lg" disabled=${!rows || !pick.size || !!busy} onClick=${readPicked}>${busy === "read" ? "읽는 중…" : `${pick.size}통 읽기`}<//>`;
    return html`
      <${Sheet} id="mailSheet" onClose=${onClose} title="메일에서 가져오기" desc="확인한 것만 장부에"
        footer=${html`<${SheetFoot} onCancel=${onClose} primary=${primary} />`}>
        <${SheetSection} id="mailFromT" title="찾을 메일" hint="보낸 사람·제목">
          <div className="flex gap-2">
            <${Input} id="mailFrom" aria-labelledby="mailFromT" value=${from} onInput=${(e) => setFrom(e.target.value)} onKeyDown=${(e) => { if (e.key === "Enter") search(); }} autoComplete="off" spellCheck=${false} />
            <${Button} id="mailSearch" variant="secondary" size="lg" disabled=${!!busy} onClick=${search}>${busy === "search" ? "찾는 중…" : "다시 찾기"}<//>
          </div>
          <p className="text-xs text-muted-foreground">${mailQuery(from.trim(), dates)}</p>
        <//>
        <${Msg} id="mailMsg" m=${msg} />
        ${!read && rows && rows.length > 0 && html`<${SheetSection} id="mailListT" title=${`찾은 메일 ${rows.length}통`}>
          <${Group}><ul id="mailList" className="divide-y">${rows.map((m) => html`<li key=${m.id}>
            <label className=${cn(ROW, "cursor-pointer items-start")}>
              <input id=${"mp-" + m.id} type="checkbox" checked=${pick.has(m.id)} disabled=${!!busy} onChange=${(e) => setPick(toggle(pick, m.id, e.target.checked))} className="mt-1 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">${m.subject}</span>
                <span className="block text-sm text-muted-foreground">${mailWhen(m.date)}${imported.has(m.id) ? " · 이미 넣음" : ""}</span></span>
            </label></li>`)}</ul><//>
        <//>`}
        ${read && html`<${SheetSection} id="mailReadT" title="장부에 넣을 영수증" hint="금액·시각 확인">
          <${Group}><ul id="mailRead" className="divide-y">${read.map((x) => html`<li key=${x.id}>
            <label className=${cn(ROW, "items-start", x.r ? "cursor-pointer" : "cursor-default")}>
              <input id=${"mr-" + x.id} type="checkbox" checked=${x.on} disabled=${!x.r || !!busy} onChange=${(e) => setRead(read.map((y) => (y.id === x.id ? { ...y, on: e.target.checked } : y)))} className="mt-1 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
              <span className="min-w-0 flex-1">${x.r
                ? html`<span className="flex items-baseline justify-between gap-2"><span className="truncate font-semibold">${x.r.vendor}</span><span className="shrink-0 font-semibold tabular-nums">${money(x.r.cents)}</span></span>
                    <span className="block text-sm text-muted-foreground">${short(x.r.date)}${x.r.time ? " " + x.r.time : ""} · ${x.r.category}${x.r.note ? " · " + x.r.note : ""}</span>
                    ${x.link ? html`<span className="block text-sm font-semibold">이미 있는 영수증(${x.dup.time || ""} ${x.dup.vendor})에 이 메일을 원본으로 연결합니다</span>`
                      : x.dup && html`<span className="block text-sm font-semibold text-warning-foreground">이 메일이 연결된 영수증이 이미 있어 선택하지 않았습니다</span>`}`
                : html`<span className="block truncate font-semibold">${x.subject}</span><span className="block text-sm font-semibold text-destructive">읽지 못함 · ${x.err}</span>`}</span>
            </label></li>`)}</ul><//>
        <//>`}
      <//>`;
  }
