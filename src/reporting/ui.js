  // Report preview: the text as it will read once pasted, not its markup (critique F17). Headings (#), **bold** and
  // tables (| a | b |) are drawn; every other line stays as written. Built from elements, never as HTML.
  function MdPreview({ id, text }) {
    if (!text) return html`<div id=${id} className="rounded-xl bg-secondary/60 p-4 text-sm text-muted-foreground">(아직 기록이 없습니다)</div>`;
    const inline = (t) => t.split(/(\*\*[^*]+\*\*)/).map((x, i) => /^\*\*[^*]+\*\*$/.test(x) ? html`<b key=${i} className="font-semibold">${x.slice(2, -2)}</b>` : x);
    const cells = (l) => l.replace(/^\|/, "").replace(/\|\s*$/, "").split("|").map((c) => c.trim());
    const out = [], lines = text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (/^\s*\|/.test(l)) {
        const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) { if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(cells(lines[i])); i++; } i--;
        if (!rows.length) continue;
        const [head, ...body] = rows;
        out.push(html`<div key=${"t" + i} className="my-1 overflow-x-auto"><table className="w-full text-left text-xs tabular-nums">
          <thead><tr className="border-b">${head.map((c, j) => html`<th key=${j} scope="col" className="py-1 pr-3 font-semibold">${inline(c)}</th>`)}</tr></thead>
          <tbody>${body.map((r, k) => html`<tr key=${k} className="border-b border-border/50">${r.map((c, j) => html`<td key=${j} className="py-1 pr-3">${inline(c)}</td>`)}</tr>`)}</tbody></table></div>`);
        continue;
      }
      const h = /^(#{1,3})\s+(.*)$/.exec(l);
      // div, not p: copied or read as text, a line stays one line (p adds a blank line around itself).
      out.push(h ? html`<div key=${i} role="heading" aria-level=${h[1].length + 2} className=${cn("font-bold", h[1].length === 1 ? "text-base" : "mt-1 text-sm")}>${inline(h[2])}</div>`
        : html`<div key=${i} className=${l.trim() ? "whitespace-pre-wrap" : "h-2"}>${l.trim() ? inline(l) : ""}</div>`);
    }
    return html`<div id=${id} tabIndex="0" role="document" aria-label="보고서 미리보기" className="max-h-[50vh] overflow-auto rounded-xl bg-secondary/60 p-4 text-sm leading-relaxed">${out}</div>`;
  }

  const SOURCE = { record: ["기록 그대로", "secondary", "file"], claude: ["Claude 초안", "brand", "sparkles"], edited: ["직접 고침", "success", "pen"] };

  // Claude로 고치기 (v65, "클로드 에디터처럼"): say how to change it — for a passage selected in the report, or the
  // whole of it — see the changed lines, then keep or drop the change. Each kept request is listed (피드백 기록).
  function ReviseBox({ id, text, base, sample, onApply, revs = [] }) {
    const [ask, setAsk] = useState("");
    const [sel, setSel] = useState(null);
    const [busy, setBusy] = useState(false);
    const [stream, setStream] = useState("");
    const [res, setRes] = useState(null);
    const [msg, setMsg] = useState(["", ""]);
    // The passage selected in the report box, read when this box is used (a tap here blurs the textarea, not its selection).
    const readSel = () => { const el = document.getElementById(id + "Text"); if (!el || el.selectionEnd <= el.selectionStart) return null; return [el.selectionStart, el.selectionEnd]; };
    const run = async (q) => {
      const want = (q || ask).trim(); if (!want || busy) return;
      const s = readSel() || sel; setSel(s); setBusy(true); setStream(""); setMsg(["", ""]); setRes(null);
      try {
        const r = await sample(revisePrompt({ text, ask: want, sel: s, base }), { onText: ({ text: t }) => setStream(t), cache: false });
        const next = applyRevision(text, s, r.text);
        if (next === text) setMsg(["바뀐 곳이 없습니다. 요청을 조금 더 구체적으로 써 보세요.", ""]); else setRes({ next, ask: want, part: !!s });
      } catch (e) { setMsg(["고치지 못했습니다: " + errText(e), "err"]); }
      finally { setBusy(false); setStream(""); }
    };
    const diff = res ? changedLines(text, res.next) : null;
    // The result opens under the sticky 복사 bar: bring it to the middle of the screen.
    useEffect(() => { if (res) document.getElementById(id + "Diff")?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [res]);
    return html`<li className="grid gap-2" id=${id + "Revise"}>
      <h3 className="text-base font-bold">Claude로 고치기</h3>
      <p className="text-sm text-muted-foreground">보고서에서 고칠 부분을 고른 뒤 요청하면 그 부분만, 고르지 않으면 전체를 고칩니다.</p>
      <div className="flex flex-wrap gap-2">${REVISE_QUICK.map((q) => html`<${Button} key=${q} type="button" size="sm" variant="outline" disabled=${busy} onClick=${() => { setAsk(q); run(q); }}>${q}<//>`)}</div>
      <div className="flex items-end gap-2">
        <${Field} label="어떻게 고칠까요?" htmlFor=${id + "Ask"} className="min-w-0 flex-1"><${Input} id=${id + "Ask"} maxLength="400" autoComplete="off" placeholder="예: 이슈 원인을 한 줄로, 내일 할 일에 배터리 교체 추가"
          value=${ask} onChange=${(e) => setAsk(e.target.value)} onKeyDown=${(e) => { if (e.key === "Enter") { e.preventDefault(); run(); } }} /><//>
        <${Button} id=${id + "AskGo"} type="button" className="ai-btn shrink-0" disabled=${busy || !ask.trim()} onClick=${() => run()}><${Icon} n=${busy ? "loader" : "sparkles"} size=${17} className=${busy ? "spin" : ""} />${busy ? "고치는 중…" : "고치기"}<//>
      </div>
      ${busy && stream && html`<pre aria-live="polite" className="max-h-[30vh] overflow-auto whitespace-pre-wrap rounded-xl bg-secondary/60 p-3 font-sans text-sm">${stream}</pre>`}
      ${res && html`<div id=${id + "Diff"} role="region" aria-label="고친 결과" className="grid gap-2 rounded-xl border border-[hsl(var(--brand)/0.4)] p-3">
        <p className="text-sm font-medium">${res.part ? "고른 부분" : "전체"} · ${diff.changed.size}줄 바뀜${diff.removed ? ` · ${diff.removed}줄 빠짐` : ""} · "${res.ask}"</p>
        <div className="max-h-[40vh] overflow-auto text-sm leading-relaxed">${res.next.split("\n").map((l, i) => html`<div key=${i} className=${cn("whitespace-pre-wrap rounded px-1", diff.changed.has(i) && "bg-[hsl(var(--brand)/0.12)] font-medium")}>${l || "\u00a0"}</div>`)}</div>
        <div className="flex flex-wrap gap-2">
          <${Button} id=${id + "Keep"} type="button" onClick=${async () => { const ok = await onApply(res.next, res.ask); if (ok !== false) { setRes(null); setAsk(""); setSel(null); setMsg(["고친 내용을 보고서에 넣었습니다.", "ok"]); } }}><${Icon} n="check" size=${17} />이대로 바꾸기<//>
          <${Button} id=${id + "Drop"} type="button" variant="ghost" onClick=${() => setRes(null)}>그대로 두기<//>
        </div></div>`}
      <${Msg} m=${msg} />
      ${revs.length > 0 && html`<details className="text-sm"><summary className="cursor-pointer text-muted-foreground">고친 요청 ${revs.length}개</summary>
        <ul className="mt-1 grid gap-1">${revs.slice().reverse().map((x, i) => html`<li key=${i} className="text-muted-foreground"><span className="tabular-nums">${(x.at || "").slice(5, 16).replace("T", " ")}</span> · ${x.ask}</li>`)}</ul></details>`}
    </li>`;
  }

  // prompt: overrides REPORT_PROMPT[kind] (a custom 양식); extra(text): more buttons beside 복사 (e.g. Word로 저장).
  function ReportEditor({ id, kind, title, desc, base, saved, ctx, sampleOk, sample, gaps, note, onFill, copyId, shareId, shareTitle, prompt, extra, pdfName, pdfTitle, pdfSub }) {
    const [busy, setBusy] = useState(false);
    const [pdfBusy, setPdfBusy] = useState(false);
    const [stream, setStream] = useState("");
    const [msg, setMsg] = useState(["", ""]);
    const [copied, setCopied] = useState(false);
    const [fallback, setFallback] = useState("");
    const notesRef = useRef(saved?.notes || "");
    const draft = saved?.text || "";
    const src = saved?.text ? SOURCE[saved.source] || SOURCE.edited : null;
    const stale = saved?.text && saved.base && saved.base !== base;
    const doc = () => ctx.col("reports").doc(id);
    const write = (patch) => { if (!ctx.db()) { setMsg(["저장소에 연결되지 않았습니다.", "err"]); return Promise.resolve(false); }
      return doc().set({ text: "", notes: "", source: "record", base: "", ...(saved || {}), notes: notesRef.current, ...patch, updatedAt: new Date().toISOString() }).then(() => true, (e) => { setMsg(["저장하지 못했습니다: " + (e?.message || ""), "err"]); return false; }); };
    const fromRecords = () => { write({ text: base, source: "record", base }); setMsg(["기록 그대로 초안을 만들었습니다. 아래에서 고치세요.", "ok"]); };
    const draftWithClaude = async () => {
      if (!base) { setMsg(["아직 보고할 기록이 없습니다.", "err"]); return; }
      setBusy(true); setStream(""); setMsg(["", ""]);
      const notes = notesRef.current.trim();
      try {
        const res = await sample(`${prompt || REPORT_PROMPT[kind]}\n${REPORT_RULES}\n${notes ? `\n[작성자 첨언 · 반드시 반영]\n${notes}\n` : ""}\n[기록]\n${base}`,
          { onText: ({ text }) => setStream(text), cache: false });
        await write({ text: res.text.trim(), source: "claude", base, claudeText: res.text.trim() });
        setMsg(["Claude가 초안을 만들었습니다. 숫자와 사실이 맞는지 확인하고 고쳐 주세요.", "ok"]);
      } catch (e) { setMsg(["초안을 만들지 못했습니다: " + errText(e), "err"]); }
      finally { setBusy(false); setStream(""); }
    };
    const out = draft || base;
    // PDF: the report as it reads now (the draft, or the records), A4 pages.
    const savePdf = async (t) => {
      if (!DL) return;
      setPdfBusy(true); setMsg(["PDF 만드는 중…", ""]);
      const filename = safeName(pdfName || `${title}_${id.replace(/^[a-z]+-(base-)?/, "")}`) + ".pdf";
      try { const data = await reportPdf(t, { title: pdfTitle || title, sub: pdfSub || (/^\[[^\]]+\]\s*(.*)$/.exec(String(base || "").split("\n")[0]) || [])[1] || "" }); await DL.save({ filename, data }); setMsg([`${filename} 저장했습니다.`, "ok"]); buzz(); }
      catch (e) { setMsg([e?.code === "declined" ? "저장을 취소했습니다." : e?.code === "host_unavailable" ? "이 앱에서는 파일을 저장할 수 없습니다. 브라우저에서 열어 주세요." : "PDF를 만들지 못했습니다: " + (e?.message || e?.code || ""), e?.code === "declined" ? "" : "err"]); }
      setPdfBusy(false);
    };
    const copy = (t) => {
      const fail = () => { setFallback(t); setMsg(["자동 복사가 막혀 있습니다. 아래 글을 길게 눌러 복사하세요.", ""]); };
      try { navigator.clipboard.writeText(t).then(() => { setFallback(""); setCopied(true); setTimeout(() => setCopied(false), 2000); sent(); }, fail); } catch { fail(); }
    };
    // Copied or shared = sent, as far as the app can tell; 오늘 and the dock stop asking for the daily report.
    const sent = () => { if (!saved?.sentAt) write({ sentAt: new Date().toISOString() }); };
    return html`
      <${Card} aria-labelledby=${id + "T"} id=${id + "Card"} className="![overflow:clip]">
        <${CardHeader} id=${id + "T"} title=${title} desc=${desc} action=${src && html`<${Badge} variant=${src[1]} icon=${src[2]}>${src[0]}<//>`} />
        <div className="grid gap-4 px-4 pb-4">
          ${note && html`<p className="flex items-center gap-2 text-sm text-muted-foreground"><${Icon} n="clock" size=${16} />${note}</p>`}
          ${gaps?.length > 0 && html`<div className="flex flex-wrap items-center gap-2 rounded-xl bg-warning-container px-4 py-3 text-sm font-medium text-warning-on">
            <${Icon} n="alert" size=${16} />비어 있음: ${gaps.join(", ")}
            <${Button} variant="link" size="none" className="text-sm !text-warning-on" onClick=${onFill}>채우기<//></div>`}

          <ol className="grid gap-4">
            <li className="grid gap-2">
              <h3 className="text-base font-bold">보고서</h3>
              ${stale && html`<p className="flex flex-wrap items-center gap-2 rounded-xl bg-brand/10 px-4 py-3 text-sm font-medium text-brand"><${Icon} n="alert" size=${16} />초안을 만든 뒤 기록이 바뀌었습니다.
                ${sampleOk ? html`<${Button} variant="link" size="none" className="text-sm" onClick=${draftWithClaude}>다시 쓰기<//>` : html`<${Button} variant="link" size="none" className="text-sm" onClick=${fromRecords}>기록으로 다시 만들기<//>`}</p>`}
              ${busy ? html`<pre aria-live="polite" tabIndex="0" className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-secondary/60 p-4 font-sans text-sm leading-relaxed">${stream || "기록을 읽는 중…"}</pre>`
                : draft ? html`<${AutoText} key=${id + "t"} id=${id + "Text"} label="보고서" hint="고친 내용은 자동 저장됩니다" rows=${12} initial=${draft}
                    onSave=${(v) => write({ text: v, source: saved?.claudeText === v ? "claude" : saved?.source === "record" && v === base ? "record" : "edited" })} />`
                : html`<div className="grid gap-2"><p className="sr-only">미리보기</p>
                    <${MdPreview} id=${id + "Preview"} text=${base} /></div>`}
            </li>
            <li className="grid gap-2">
              <h3 className="text-base font-bold">고쳐 쓰기</h3>
              <${AutoText} key=${id + "n"} id=${id + "Notes"} label="덧붙일 말 (선택)" rows=${2}
                initial=${saved?.notes || ""} onSave=${(v) => { notesRef.current = v; return write({ notes: v }); }}
                placeholder="예: 로봇 B 배터리 교체는 제조사 일정" />
              <div className="flex flex-wrap gap-2">
                ${sampleOk && html`<${Button} id=${id + "Draft"} className="ai-btn" disabled=${busy} onClick=${() => { const el = document.getElementById(id + "Notes"); if (el) notesRef.current = el.value; draftWithClaude(); }}>
                  <${Icon} n=${busy ? "loader" : "sparkles"} size=${17} className=${busy ? "spin" : ""} />${busy ? "초안 쓰는 중…" : draft ? "Claude로 다시 쓰기" : "Claude로 초안 만들기"}<//>`}
                ${!draft && html`<${Button} id=${id + "Plain"} variant="secondary" disabled=${busy || !base} onClick=${fromRecords}><${Icon} n="file" size=${17} />기록 그대로 시작<//>`}
              </div>
            </li>
            ${draft && sampleOk && !busy && html`<${ReviseBox} id=${id} text=${draft} base=${base} sample=${sample} revs=${saved?.revs || []}
              onApply=${(v, ask) => write({ text: v, source: "edited", revs: [...(saved?.revs || []), { at: new Date().toISOString(), ask: ask.slice(0, 200) }].slice(-30) })} />`}
            <li className="send-dock sticky z-10 -mx-4 grid gap-2 bg-card px-4 py-3 shadow-[0_-1px_0_hsl(var(--border))]" style=${{ bottom: "var(--bar-h, 0px)" }}>
              <h3 className="sr-only">보내기</h3>
              ${/* Copy / share stay in reach at the bottom while the report scrolls (critique F18). */""}
              <div className="flex flex-wrap gap-2">
                <${Button} id=${copyId} disabled=${!out} onClick=${() => copy(out)}><${Icon} n=${copied ? "check" : "copy"} size=${17} />${copied ? "복사했습니다" : "보고서 복사"}<//>
                ${extra && out && extra(out)}
                ${DL && out && html`<${Button} id=${id + "Pdf"} className="pdf-btn" variant="secondary" disabled=${pdfBusy || busy} onClick=${() => savePdf(out)}><${Icon} n=${pdfBusy ? "loader" : "file"} size=${17} className=${pdfBusy ? "spin" : ""} />PDF로 저장<//>`}
                ${canShare() && html`<${Button} id=${shareId} variant="secondary" disabled=${!out} onClick=${async () => { const r = await shareText(shareTitle, out); if (r === "fail") copy(out); else if (r === "shared") sent(); }}><${Icon} n="share" size=${17} />공유<//>`}
                ${draft && html`<${Button} variant="ghost" onClick=${() => { const prev = saved; doc().delete().then(() => ctx.toast("초안을 지웠습니다", () => doc().set(prev))); }}><${Icon} n="undo" size=${17} />초안 지우기<//>`}
              </div>
            </li>
          </ol>
          <${Msg} m=${msg} />
          ${fallback && html`<${Textarea} id=${id + "Fallback"} rows="8" readOnly value=${fallback} aria-label="보고서 텍스트" onFocus=${(e) => e.target.select()} />`}
        </div>
      <//>`;
  }

  // 현장 문서: write-ups kept inside the ledger (트러블슈팅 글 and the like), stored as reports/doc-* with
  // { kind: "doc", title, date, text, url, issues }. The text is plain lines read as a small outline — "## " heading,
  // "- " bullet, "1. " numbered, **bold** — and drawn as elements, never as HTML.
  const docBold = (t) => String(t).split(/(\*\*[^*]+\*\*)/).map((x, i) => (/^\*\*[^*]+\*\*$/.test(x) ? html`<b key=${i} className="font-semibold">${x.slice(2, -2)}</b>` : x));
  function DocBody({ text }) {
    const out = [], lines = String(text || "").split("\n");
    for (let i = 0; i < lines.length; ) {
      const l = lines[i];
      if (/^#{1,3} /.test(l)) { out.push(html`<h3 key=${i} className="mt-2 text-base font-semibold first:mt-0">${l.replace(/^#+ /, "")}</h3>`); i++; continue; }
      const ul = /^- /, ol = /^\d+\. /;
      if (ul.test(l) || ol.test(l)) {
        const re = ul.test(l) ? ul : ol, items = [];
        for (; i < lines.length && re.test(lines[i]); i++) items.push(lines[i].replace(re, ""));
        const Tag = re === ul ? "ul" : "ol";
        out.push(html`<${Tag} key=${"l" + i} className=${cn("grid gap-1 pl-5", Tag === "ul" ? "list-disc" : "list-decimal")}>${items.map((t, j) => html`<li key=${j}>${docBold(t)}</li>`)}<//>`);
        continue;
      }
      if (l.trim()) out.push(html`<p key=${i}>${docBold(l)}</p>`);
      i++;
    }
    return html`<div className="grid gap-2 text-[0.9375rem] leading-6 [overflow-wrap:anywhere]">${out}</div>`;
  }
  function DocsView({ docs, issues, onIssue, openId }) {
    const [copied, setCopied] = useState("");
    useEffect(() => { if (openId) requestAnimationFrame(() => document.getElementById("doc-" + openId)?.scrollIntoView({ block: "start" })); }, [openId]);
    if (!docs.length) return html`<${Card} aria-labelledby="docsT"><${CardHeader} id="docsT" title="현장 문서" desc="트러블슈팅 글처럼 장부에 함께 둘 문서가 여기 모입니다" /><${CardContent}><p className="text-sm text-muted-foreground">Claude에게 “이 글을 장부 현장 문서로 넣어 줘”라고 하면, 관련 이슈와 함께 여기에 들어옵니다.</p><//></${Card}>`;
    const copy = (d) => { const t = `${d.title}\n${d.date ? short(d.date) + "\n" : ""}\n${d.text.replace(/\*\*/g, "")}`; try { navigator.clipboard.writeText(t).then(() => { setCopied(d.id); setTimeout(() => setCopied(""), 2000); }, () => {}); } catch {} };
    return html`<div id="docsList" className="grid min-w-0 grid-cols-1 gap-3">${docs.map((d) => {
      const rel = d.issues.map((id) => issues.find((x) => x.id === id)).filter(Boolean);
      return html`<${Card} key=${d.id} id=${"doc-" + d.id} aria-labelledby=${"doc-" + d.id + "T"} className="scroll-mt-16">
        <${CardHeader} id=${"doc-" + d.id + "T"} title=${d.title} desc=${[d.date && short(d.date), rel.length && `이슈 ${rel.length}건 관련`].filter(Boolean).join(" · ")}
          action=${html`<${Button} variant="ghost" size="sm" className="-mr-2 shrink-0" onClick=${() => copy(d)}><${Icon} n=${copied === d.id ? "check" : "copy"} size=${16} />${copied === d.id ? "복사함" : "복사"}<//>`} />
        <div className="grid min-w-0 grid-cols-1 gap-4 px-4 pb-4">
          ${rel.length > 0 && html`<div className="flex min-w-0 flex-wrap gap-2">${rel.map((x) => html`<${Button} key=${x.id} variant="secondary" size="sm" className="min-w-0 max-w-full" onClick=${() => onIssue(x)}><${Icon} n="flag" size=${14} /><span className="truncate">${short(x.date)} ${(x.text || x.kind).slice(0, 24)}</span><//>`)}</div>`}
          <${DocBody} text=${d.text} />
          ${/^https:\/\//.test(d.url) && html`<a href=${d.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-semibold text-primary"><${Icon} n="file" size=${16} />원본 문서 열기 (차트 포함)<span className="sr-only">(새 창)</span></a>`}
        </div>
      <//>`;
    })}</div>`;
  }

  function DailyReport({ date, text, w, onEdit, sampleOk, sample, ctx, saved }) {
    // While the shift is still on, the missing 근무 시간 is not a gap: it arrives at 퇴근 (critique F19).
    const working = w.state === "working" || w.state === "break";
    const gaps = [!lines(w.log).length && "오늘 한 일", w.type === "근무" && w.worked == null && !working && "근무 시간"].filter(Boolean);
    return html`<${ReportEditor} key=${date} id=${"d-" + date} kind="daily" title="일일 보고" desc=${null}
      base=${text} saved=${saved} ctx=${ctx} sampleOk=${sampleOk} sample=${sample} gaps=${gaps} onFill=${onEdit}
      note=${working ? "근무 중 · 퇴근하면 근무 시간이 들어갑니다" : null}
      copyId="dailyCopy" shareId="dailyShare" shareTitle="일일 보고" pdfName=${`일일보고_${date}`} />`;
  }

  // What the tool did by itself for this trip, with the assumptions spelled out.
  const MIN_PER_RECEIPT = 3, MIN_PER_DAILY = 15;

  function AutoCard({ st }) {
    const logDays = st.rows.filter((r) => lines(r.w.log).length).length;
    const saved = st.autoReceipts * MIN_PER_RECEIPT + logDays * MIN_PER_DAILY;
    const Row = ({ label, value, sub }) => html`<div className="flex items-baseline justify-between gap-3 text-sm"><span className="text-muted-foreground">${label}</span><span className="text-right"><b className="font-sans font-medium tabular-nums">${value}</b>${sub && html`<span className="block text-xs text-muted-foreground">${sub}</span>`}</span></div>`;
    return html`
      <${Card} aria-labelledby="autoTitle" id="autoCard">
        <${CardHeader} id="autoTitle" title="자동화" desc="도구가 대신 한 일" action=${saved > 0 && html`<${Badge} variant="brand">약 ${hm(saved)} 절약<//>`} />
        <${CardContent} className="grid gap-3">
          <${Row} label="영수증 자동 인식" value=${`${st.autoReceipts} / ${st.nReceipts}건`} sub=${st.nReceipts ? `${Math.round((st.autoReceipts / st.nReceipts) * 100)}% · 날짜·업체·금액·분류` : ""} />
          <${Row} label="출퇴근 자동 기록" value=${`${st.autoDays}일`} sub="교통 영수증 시각 기준" />
          <${Row} label="일일 보고 자동 작성" value=${`${logDays}일`} sub=${`업무 일지 ${st.logLines}줄 · 이슈 ${st.issueCount}건 반영`} />
          <p className="text-xs text-muted-foreground">절약 시간은 추정치입니다 (영수증 1건 수기 입력 ${MIN_PER_RECEIPT}분, 일일 보고 1건 ${MIN_PER_DAILY}분 기준).</p>
        <//>
      <//>`;
  }

  // Which days a report covers: the whole trip (range null) or a chosen from–to, by preset or by date.
  function RangePicker({ dates, today, range, onChange }) {
    const first = dates[0] || today, last = today > (dates[dates.length - 1] || "") ? today : dates[dates.length - 1];
    const clamp = (d) => (d < first ? first : d > last ? last : d);
    const P = { "전체": null, "오늘": [today, today], "어제": [addDays(today, -1), addDays(today, -1)], "최근 3일": [addDays(today, -2), today], "최근 7일": [addDays(today, -6), today] };
    const pick = (k) => { const v = P[k]; onChange(v ? { from: clamp(v[0]), to: clamp(v[1]) } : null); };
    const cur = range || { from: first, to: last };
    const on = Object.keys(P).find((k) => (P[k] ? range && clamp(P[k][0]) === range.from && clamp(P[k][1]) === range.to : !range)) || "";
    // The two date fields only when 직접 is chosen (or the range matches no preset): five chips, not seven controls (F16).
    const [own, setOwn] = useState(false), custom = own || !on;
    const set = (k) => (e) => { const v = e.target.value; if (!v) return; let r = { ...cur, [k]: clamp(v) }; if (r.from > r.to) r = k === "from" ? { from: r.from, to: r.from } : { from: r.to, to: r.to }; onChange(r.from === first && r.to === last ? null : r); };
    return html`
      <${Card} aria-labelledby="rRangeT" id="rRange">
        <${CardHeader} id="rRangeT" title="보고 기간" desc=${range ? `${short(range.from)}${range.to !== range.from ? ` ~ ${short(range.to)}` : ""} · ${Math.round((Date.parse(range.to) - Date.parse(range.from)) / 864e5) + 1}일` : `출장 전체 · ${short(first)} ~ ${short(last)}`} />
        <div className="grid gap-3 px-4 pb-4">
          <${Chips} id="rPreset" label="기간 고르기" value=${custom ? "직접" : on} options=${[...Object.keys(P), "직접"]} onChange=${(k) => { if (k === "직접") { setOwn(true); return; } setOwn(false); pick(k || "전체"); }} />
          ${custom && html`<div className="grid grid-cols-2 gap-2">
            <${Field} label="시작" htmlFor="rFrom"><${Input} id="rFrom" type="date" min=${first} max=${last} value=${cur.from} onChange=${set("from")} /><//>
            <${Field} label="끝" htmlFor="rTo"><${Input} id="rTo" type="date" min=${first} max=${last} value=${cur.to} onChange=${set("to")} /><//>
          </div>`}
        </div>
      <//>`;
  }

  function ReportView({ st, trip, sel, onDay, onIssue, onSearch, sampleOk, sample, downloads, ctx, savedTrip, range, setRange, dates, today }) {
    const [ex, setEx] = useState({ busy: "", msg: ["", ""] });
    const [msg, setMsg] = useState(["", ""]);
    const [copied, setCopied] = useState(false);
    const [fallback, setFallback] = useState("");
    const [tblOpen, setTblOpen] = useOpen("rtable", false);
    const [issOpen, setIssOpen] = useOpen("rissues", false);
    const lim = limitOf(trip);
    const allIss = st.rows.flatMap((r) => r.di);
    const openIss = allIss.filter((x) => issueSpan(x).open).length;
    const byKind = [...new Set(allIss.map((x) => x.kind))].map((k) => [k, allIss.filter((x) => x.kind === k).length]);
    const [fc] = status(st.free, st.limTotal);
    const copy = (text, what) => {
      const fail = () => { setFallback(text); setMsg(["자동 복사가 막혀 있습니다. 아래 글을 길게 눌러 복사하세요.", ""]); };
      try {
        navigator.clipboard.writeText(text).then(() => { setFallback(""); setCopied(what); setMsg(["", ""]); setTimeout(() => setCopied(false), 2000); }, fail);
      } catch { fail(); }
    };
    const all = st.rows.flatMap((r) => r.list);
    const nRec = all.length, nFiles = all.filter((r) => r.fileId).length;
    const base = safeName(trip.name || "출장") + (st.rows.length ? `_${st.rows[0].d}~${st.rows[st.rows.length - 1].d.slice(5)}` : "");
    const dlErr = (e) => e?.code === "declined" ? ["저장을 취소했습니다.", ""] : e?.code === "host_unavailable" ? ["이 앱에서는 파일을 저장할 수 없습니다. 브라우저에서 열어 주세요.", "err"] : ["저장하지 못했습니다: " + (e?.message || e?.code || ""), "err"];
    const save = async (kind, filename, data) => {
      setEx({ busy: kind, msg: ["", ""] });
      try { await downloads.save({ filename, data }); setEx({ busy: "", msg: [`${filename} 저장했습니다.`, "ok"] }); buzz(); }
      catch (e) { setEx({ busy: "", msg: dlErr(e) }); }
    };
    const saveCsv = () => {
      if (downloads) return save("csv", base + "_경비내역.csv", receiptsCsv(st.rows));
      copy(receiptsTsv(st.rows), "csv"); setEx({ busy: "", msg: ["표를 복사했습니다. 엑셀이나 시트에 붙여 넣으세요.", "ok"] });
    };
    const saveTxt = () => save("txt", base + "_보고서.txt", reportText(st, trip, range));
    // 근무 시간 총정리 as a PNG; where files can't be saved, the picture shows here to long-press and save.
    const [hImg, setHImg] = useState("");
    useEffect(() => () => { if (hImg) URL.revokeObjectURL(hImg); }, [hImg]);
    const saveHours = async () => {
      setEx({ busy: "png", msg: ["표 그리는 중…", ""] });
      try {
        const cv = await hoursTableCanvas({ rows: st.rows, cRows: st.cRows || [], trip });
        const blob = await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("이미지 변환 실패"))), "image/png"));
        setHImg(URL.createObjectURL(blob));
        if (downloads) await save("png", base + "_근무시간표.png", blob);
        else setEx({ busy: "", msg: ["표 이미지를 만들었습니다. 아래 그림을 길게 눌러 저장하세요.", "ok"] });
      } catch (e) { setEx({ busy: "", msg: ["표 이미지를 만들지 못했습니다: " + (e?.message || ""), "err"] }); }
    };
    const hoursBtn = (id) => html`<${Button} id=${id} variant="secondary" disabled=${!!ex.busy || !st.rows.length} onClick=${saveHours}><${Icon} n=${ex.busy === "png" ? "loader" : "image"} size=${17} className=${ex.busy === "png" ? "spin" : ""} />표 이미지<//>`;
    const hoursPreview = hImg && html`<div className="grid gap-2 border-t px-4 py-3">${ex.msg[0] && html`<${Msg} m=${ex.msg} />`}<img id="hoursImg" src=${hImg} alt="근무 시간 총정리 표" className="w-full rounded-lg border" /></div>`;
    const hoursNote = !hImg && ex.msg[0] && (ex.busy === "png" || /표 /.test(ex.msg[0])) && html`<div className="border-t px-4 py-3"><${Msg} m=${ex.msg} /></div>`;
    const saveZip = async () => {
      setEx({ busy: "zip", msg: ["영수증 파일 모으는 중…", ""] });
      const files = [], seen = new Set();
      let miss = 0, i = 0, onMac = 0;
      for (const r of all.filter((x) => x.fileId)) {
        setEx({ busy: "zip", msg: [`영수증 파일 모으는 중… ${++i}/${nFiles}`, ""] });
        // Originals go in the ZIP; one already moved to the Mac stays listed in the CSV (the folder keeps it).
        const o = originalOf(r);
        if (!o.id) { onMac++; continue; }
        try {
          const res = await fetch(blobUrl(o.id));
          if (!res.ok) throw 0;
          let name = receiptPath(r), k = 2;
          while (seen.has(name)) name = receiptPath(r).replace(/(\.\w+)$/, `_${k++}$1`);
          seen.add(name);
          files.push({ name, data: new Uint8Array(await res.arrayBuffer()) });
        } catch { miss++; }
      }
      const enc = new TextEncoder();
      files.push({ name: "경비내역.csv", data: enc.encode(receiptsCsv(st.rows)) }, { name: "보고서.txt", data: enc.encode(reportText(st, trip, range)) });
      await save("zip", base + "_영수증.zip", makeZip(files));
      if (miss) setEx((x) => ({ ...x, msg: [x.msg[0] + ` (${miss}개 파일은 받지 못했습니다)`, "err"] }));
      else if (onMac) setEx((x) => ({ ...x, msg: [x.msg[0] + ` (원본이 Mac에 있는 ${onMac}개는 목록에만)`, x.msg[1]] }));
    };
    // One section at a time instead of one long page.
    const SECS = ["요약", "수집", "이슈", "보고서", "내보내기"];
    const [sec, setSecState] = useState(() => { try { const v = localStorage.getItem("rSec"); return SECS.includes(v) ? v : "요약"; } catch { return "요약"; } });
    const setSec = (v) => { setSecState(v); try { localStorage.setItem("rSec", v); } catch {} };
    return html`
      <div className="grid grid-cols-1 gap-3">
        <${RangePicker} dates=${dates} today=${today} range=${range} onChange=${setRange} />
        <${Chips} id="rSec" label="보고 구역" value=${sec} options=${SECS} onChange=${(v) => v && setSec(v)} />
        ${sec === "요약" && html`
        <${Card} aria-labelledby="rTitle">
          <${CardHeader} id="rTitle" title=${range ? "선택한 기간" : "출장 전체"} desc=${st.rows.length ? `${short(st.rows[0].d)} ~ ${short(st.rows[st.rows.length - 1].d)} · 기록 ${st.rows.length}일 · ${trip.people}명` : range ? "이 기간에는 기록이 없습니다" : "아직 기록이 없습니다"} />
          <${CardContent} className="grid gap-4">
            <div className="grid grid-cols-2 gap-x-3 gap-y-3 lg:grid-cols-4">
              <${Stat} id="rHours" label="총 근무" value=${st.workDays ? `${hm(st.hours)}` : "—"} />
              <${Stat} id="rOver" label="초과근무" value=${st.over ? "+" + hm(st.over) : "없음"} tone="" />
              <${Stat} id="rTrans" label=${costLabel() + " 한도 밖 경비"} value=${money(st.trans)} sub=${ridesBy(st.rows.flatMap((r) => r.list)).map(([k, c]) => `${k} ${money(c)}`).join(" · ")} />
              <${Stat} id="rIssues" label="이슈" value=${st.issueCount ? `${st.issueCount}건` : "없음"} sub=${st.issueCount ? `진행 중 ${openIss} · 해결 ${st.issueCount - openIss}` : ""} tone=${openIss > 0 && "text-warning"} />
            </div>
            <div className="grid gap-2 rounded-xl bg-secondary/60 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs text-muted-foreground">${limitLabel()}${st.limTotal ? " / 누적 한도" : ""}</span>
                <span className=${cn("text-xs", st.overDays ? "text-destructive" : "text-muted-foreground")}>${!st.limTotal ? "하루 한도 없음" : st.overDays ? `하루 한도 초과 ${st.overDays}일` : `${Math.round(pct(st.free, st.limTotal))}% 사용 · 초과한 날 없음`}</span>
              </div>
              <p id="rFree" className=${cn("text-base font-bold tabular-nums tracking-tight", st.limTotal && st.free > st.limTotal && "text-destructive")}>${money(st.free)}${st.limTotal > 0 && html` <span className="text-sm font-normal text-muted-foreground">/ ${money(st.limTotal)}</span>`}</p>
              ${st.limTotal > 0 && html`<${Progress} label="누적 한도 사용률" striped=${fc === "over"} value=${pct(st.free, st.limTotal)} tone=${fc === "over" ? "bg-destructive" : fc === "warn" ? "bg-warning" : "bg-primary"} className="h-1.5" />`}
            </div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">전체 지출 (한도 안 경비 + 한도 밖 경비)</span><span id="rAll" className="text-right font-semibold tabular-nums">${money(st.free + st.trans)}${homeOf(trip, st.free + st.trans) && html`<span className="block text-xs font-normal text-muted-foreground">≈ ${homeOf(trip, st.free + st.trans)}</span>`}</span></div>
            ${st.payers.length > 0 && html`<div id="rPayers" className="grid gap-2 border-t pt-3">
              <span className="text-xs text-muted-foreground">결제한 사람별 (정산용)</span>
              ${st.payers.map(([k, c]) => html`<div key=${k} className="flex justify-between text-sm"><span className=${k ? "" : "text-muted-foreground"}>${k || "미지정"}</span><span className="font-medium tabular-nums">${money(c)}</span></div>`)}
            </div>`}
          <//>
        <//>

        <${Fold} id="rtCard" title="날짜별" desc=${tblOpen ? "줄을 누르면 그날로 이동합니다" : `${st.rows.length}일${st.over ? ` · 초과근무 ${st.rows.filter((r) => r.w.over).length}일` : ""}${st.overDays ? ` · 한도 초과 ${st.overDays}일` : ""}`} open=${tblOpen} onToggle=${setTblOpen} action=${hoursBtn("hoursPng")}>
          <div className="no-swipe overflow-x-auto px-4 pb-3">
            <table className="w-full min-w-[20rem] text-sm"><caption className="sr-only">날짜별 근무 시간, 초과근무, 한도 안 경비, 한도 밖 경비. 날짜를 누르면 그날 화면으로 이동합니다.</caption>
              <thead><tr className="border-b text-xs text-muted-foreground">
                <th scope="col" className="py-2 pr-2 text-left font-medium">날짜</th><th scope="col" className="px-2 py-2 text-right font-medium">근무</th><th scope="col" className="px-2 py-2 text-right font-medium">초과</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">한도 안 경비</th><th scope="col" className="py-2 pl-2 text-right font-medium">한도 밖 경비</th></tr></thead>
              <tbody id="rBody">
                ${st.rows.map(({ d, w, s, di }) => html`
                  <tr key=${d} onClick=${() => onDay(d)} className="cursor-pointer border-b align-top transition-colors last:border-0 hover:bg-muted/50">
                    <th scope="row" className="py-3 pr-2 text-left font-normal">
                      <div className="flex flex-wrap items-center gap-2 font-medium"><button type="button" className="min-h-8 rounded text-left font-medium underline decoration-border underline-offset-4" onClick=${(e) => { e.stopPropagation(); onDay(d); }}>${short(d)}</button>${w.type !== "근무" && html`<${Badge} className="py-0 text-xs">${w.type}<//>`}${di.length > 0 && html`<${Badge} variant="warning" className="py-0 text-xs">이슈 ${di.length}<//>`}</div>
                      ${w.log && html`<div className="mt-1 max-w-[13rem] truncate text-xs text-muted-foreground">${lines(w.log).join(" · ")}</div>`}
                    </th>
                    <td className="px-2 py-3 text-right tabular-nums">${w.worked != null ? hmShort(w.worked) : "—"}</td>
                    <td className=${cn("px-2 py-3 text-right tabular-nums", w.over && "font-medium")}>${w.over ? "+" + hmShort(w.over) : "—"}</td>
                    <td className=${cn("px-2 py-3 text-right tabular-nums", lim && s.free > lim && "font-medium text-destructive")}>${money(s.free)}</td>
                    <td className="py-3 pl-2 text-right tabular-nums">${money(s.trans)}</td>
                  </tr>`)}
              </tbody>
            </table>
          </div>
          ${sec === "요약" && (hoursPreview || hoursNote)}
        <//>

        `}
        ${sec === "수집" && html`
        <${CollectCard} rows=${st.cRows} sel=${sel} onDay=${onDay} />
        <${AutoCard} st=${st} />

        `}
        ${sec === "이슈" && html`
        <${Fold} id="riCard" title=${`이슈 목록${allIss.length ? ` ${allIss.length}건` : ""}`} desc=${allIss.length ? `진행 중 ${openIss} · 해결 ${allIss.length - openIss}${byKind.length ? " · " + byKind.map(([k, n]) => `${k} ${n}`).join(" · ") : ""}` : "남긴 이슈가 없습니다"} open=${issOpen} onToggle=${setIssOpen}
          action=${html`<${Button} id="issueSearch" variant="secondary" onClick=${onSearch}><${Icon} n="search" size=${17} />검색<//>`}>
          ${allIss.length > 0 && html`<${List} id="riList">${allIss.map((x) => html`<li key=${x.id}><${IssueRow} x=${x} withDate onOpen=${onIssue} /></li>`)}<//>`}
        <//>

        `}
        ${sec === "보고서" && html`
        <${ReportEditor} key=${range ? `p-${range.from}~${range.to}` : "trip"} id=${range ? `p-${range.from}~${range.to}` : "trip"} kind=${range ? "period" : "trip"} title=${range ? "기간 보고서" : "출장 보고서"} desc=${null}
          base=${reportText(st, trip, range)} saved=${savedTrip} ctx=${ctx} sampleOk=${sampleOk} sample=${sample}
          copyId="copyBtn" shareId="shareBtn" shareTitle=${trip.name || "출장 보고"}
          pdfName=${`${base}_${range ? "기간" : "출장"}보고서`} pdfSub=${[trip.name, st.rows.length ? `${short(st.rows[0].d)} ~ ${short(st.rows[st.rows.length - 1].d)}` : "", `${trip.people}명`].filter(Boolean).join(" · ")} />

        `}
        ${sec === "내보내기" && html`
        <${Card} aria-labelledby="exTitle" id="exportCard">
          <${CardHeader} id="exTitle" title="내보내기" desc=${downloads ? "정산 제출용 파일로 받습니다" : "이 화면에서는 파일 저장을 쓸 수 없어 표를 복사합니다"} />
          <${List}>
            ${downloads && html`<li><${ListRow} id="zipBtn" disabled=${!!ex.busy || !nFiles} onClick=${saveZip} chevron=${false}
              lead=${html`<${Mark} icon=${ex.busy === "zip" ? "loader" : "download"} tone="bg-brand/15 text-brand" />`}
              title="영수증 원본 묶음 (.zip)" meta=${`${nFiles}개 · 날짜/구분 폴더로 정리`} /></li>`}
            <li><${ListRow} id="csvBtn" disabled=${!!ex.busy || !nRec} onClick=${saveCsv} chevron=${false}
              lead=${html`<${Mark} icon=${downloads ? "download" : "copy"} tone="bg-success-container text-success-on" />`}
              title=${`경비 내역 표 (${downloads ? ".csv" : "복사"})`} meta=${`${nRec}건 · 엑셀에서 열림`} /></li>
            <li><${ListRow} id="pngBtn" disabled=${!!ex.busy || !st.rows.length} onClick=${saveHours} chevron=${false}
              lead=${html`<${Mark} icon=${ex.busy === "png" ? "loader" : "image"} tone="bg-brand/15 text-brand" />`}
              title=${`근무 시간표 (${downloads ? ".png" : "이미지"})`} meta="날짜별 출퇴근·휴게·근무·초과·수집 + 합계" /></li>
            ${downloads && html`<li><${ListRow} id="txtBtn" disabled=${!!ex.busy || !st.rows.length} onClick=${saveTxt} chevron=${false}
              lead=${html`<${Mark} icon="file" tone="bg-secondary text-secondary-foreground" />`}
              title="보고서 (.txt)" meta="날짜별 근무·경비·이슈 요약" /></li>`}
          <//>
          ${ex.msg[0] && !hImg && html`<div className="border-t px-4 py-3"><${Msg} m=${ex.msg} /></div>`}
          ${hoursPreview}
        <//>
        ${downloads && ctx.hasAssets && html`<${ArchiveCard} list=${all} ctx=${ctx} />`}
        `}
      </div>`;
  }

  // 중간 보고: one button → a sheet with the snapshot, copy/share, and an optional Claude draft with notes.
  // 용역 보고서: the built-in five-chapter 양식, or one taken from an uploaded report (outline only). The report is
  // assembled from the records (formalText); Claude can polish it or rewrite it into the chosen 양식. Saves as Word.
  async function docText(file) {
    if (/pdf/i.test(file.type) || /\.pdf$/i.test(file.name)) {
      const pdfjs = await loadPdfJs(), doc = await pdfjs.getDocument({ ...PDF_OPTS, data: await file.arrayBuffer() }).promise, out = [];
      for (let i = 1; i <= Math.min(doc.numPages, 60); i++) out.push((await (await doc.getPage(i)).getTextContent()).items.map((t) => t.str + (t.hasEOL ? "\n" : "")).join(""));
      return out.join("\n");
    }
    return (await file.text()).slice(0, 200000);
  }
  function FormalReport({ trip, rows, g, changes, issues, notes, dates, today, range, setRange, templates, sampleOk, sample, sampleJson, downloads, ctx, savedOf, onSettings }) {
    const [tpl, setTpl] = useState(() => { try { return localStorage.getItem("formalTpl") || ""; } catch { return ""; } });
    const pickTpl = (v) => { setTpl(v); try { localStorage.setItem("formalTpl", v); } catch {} };
    const [busy, setBusy] = useState("");
    const [msg, setMsg] = useState(["", ""]);
    const from = range?.from || dates[0] || today, to = range?.to || today;
    const final = !!trip.goalDate && to >= trip.goalDate;
    const asOf = `${short(today)} ${nowHM()}`;
    const t = templates.find((x) => x.id === tpl) || null;
    const base = formalText({ trip, rp: trip.report || {}, rows, g, changes, issues, notes, from, to, asOf, final });
    const id = `f-${t ? t.id : "base"}-${from}~${to}`;
    const name = `${safeName(trip.report?.name || trip.name || "용역")}_${final ? "완료" : "중간"}보고서_${to}`;
    const save = async (kind, text) => {
      setBusy(kind); setMsg(["", ""]);
      const enc = new TextEncoder();
      const file = kind === "docx" ? { filename: name + ".docx", data: new Blob([makeZip(docxParts(text, name).map(([n, x]) => ({ name: n, data: enc.encode(x) })))], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }) } : { filename: name + ".md", data: text };
      try { await downloads.save(file); setMsg([`${file.filename} 저장했습니다.`, "ok"]); }
      catch (e) { setMsg([e?.code === "declined" ? "저장을 취소했습니다." : "저장하지 못했습니다: " + (e?.message || e?.code || ""), e?.code === "declined" ? "" : "err"]); }
      setBusy("");
    };
    const addTpl = async (files) => {
      const file = files[0]; if (!file) return;
      if (!sampleOk) { setMsg(["양식을 읽으려면 Claude 사용을 허용해야 합니다.", "err"]); return; }
      setBusy("tpl"); setMsg(["양식 문서를 읽는 중… (문서 내용은 저장하지 않고 장·표 구성만 남깁니다)", ""]);
      try {
        const isImg = /^image\//.test(file.type);
        const res = isImg ? await sampleJson(OUTLINE_PROMPT + "(첨부 이미지)", { images: [await imageToJpeg(file)], modelTier: "default" })
          : await sampleJson(OUTLINE_PROMPT + (await docText(file)).slice(0, 60000), { modelTier: "default" });
        const o = normOutline(res);
        if (!o) throw new Error("장·절 구성을 찾지 못했습니다.");
        const ref = await ctx.col("templates").add({ name: file.name.replace(/\.[^.]+$/, "").slice(0, 40), outline: o, createdAt: new Date().toISOString() });
        pickTpl(ref.id); setMsg([`양식 "${o.title}"을 넣었습니다 · ${o.sections.length}장`, "ok"]);
      } catch (e) { setMsg(["양식을 읽지 못했습니다: " + (e?.message || errText(e)), "err"]); }
      setBusy("");
    };
    const delTpl = async () => { if (!t) return; try { await ctx.col("templates").doc(t.id).delete(); pickTpl(""); setMsg(["양식을 지웠습니다.", "ok"]); } catch (e) { setMsg(["지우지 못했습니다: " + (e?.message || ""), "err"]); } };
    const gaps = formalGaps(trip.report);
    return html`<div id="formalReport" className="grid gap-3">
      <${Card} aria-labelledby="fmT">
        <${CardHeader} id="fmT" title="양식" desc=${t ? `${t.name} · 장 ${t.outline.sections.length}개 · 구성만 저장됨` : "기본: 업무 개요 · 과제 개요 · 수행 범위 및 목표 · 제약사항 · 결론"} />
        <div className="grid gap-3 px-4 pb-4">
          <div id="fmTpl" role="group" aria-label="보고서 양식" className="flex flex-wrap gap-2">
            ${[{ id: "", name: "기본 용역 보고서" }, ...templates].map((x) => html`<button key=${x.id || "base"} type="button" aria-pressed=${tpl === x.id} onClick=${() => pickTpl(x.id)}
              className=${cn("hit inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm transition-colors", tpl === x.id ? CHOSEN : "bg-secondary font-semibold text-secondary-foreground hover:bg-accent")}>${tpl === x.id && html`<${Icon} n="check" size=${15} sw=${2.6} />`}${x.name}</button>`)}
          </div>
          ${t && html`<details className="group rounded-xl bg-background px-4 py-3 text-sm"><summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold">양식 구성 보기<${Icon} n="chevron" size=${16} className="shrink-0 transition-transform group-open:rotate-90" /></summary><pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-muted-foreground">${outlineText(t.outline)}</pre></details>`}
          <div className="flex flex-wrap gap-2">
            <${FileButton} id="fmAdd" accept="application/pdf,.pdf,.txt,.md,text/plain,text/markdown,image/*" label="양식 문서 넣기" onFiles=${addTpl}>${busy === "tpl" ? html`<${Icon} n="loader" size=${16} className="spin" />` : html`<${Icon} n="file" size=${16} />`}양식 문서 넣기 (PDF·글·사진)<//>
            ${t && html`<${Button} id="fmDel" variant="ghost" size="sm" onClick=${delTpl}><${Icon} n="x" size=${16} />이 양식 지우기<//>`}
          </div>
          <p className="text-xs text-muted-foreground">구성만 저장 · 이름·숫자는 저장 안 함</p>
        </div>
      <//>
      <${RangePicker} dates=${dates} today=${today} range=${range} onChange=${setRange} />
      <${ReportEditor} key=${id} id=${id} kind="formal" title=${`용역 ${final ? "완료" : "중간"} 보고서`} desc=${`${short(from)}~${short(to)} · ${asOf} 기준`} base=${base} saved=${savedOf(id)} ctx=${ctx}
        sampleOk=${sampleOk} sample=${sample} gaps=${gaps} onFill=${onSettings} copyId="fmCopy" shareId="fmShare" shareTitle=${name}
        pdfName=${name} pdfSub=${[trip.report?.name || trip.name, `${short(from)}~${short(to)}`, `${asOf} 기준`].filter(Boolean).join(" · ")}
        prompt=${t ? fillPrompt(t.outline) : null}
        extra=${(text) => downloads && html`<${Button} id="fmDoc" variant="secondary" disabled=${!!busy} onClick=${() => save("docx", text)}><${Icon} n=${busy === "docx" ? "loader" : "download"} size=${17} className=${busy === "docx" ? "spin" : ""} />Word로 저장<//>
          <${Button} id="fmMd" variant="ghost" disabled=${!!busy} onClick=${() => save("md", text)}><${Icon} n="download" size=${17} />.md<//>`} />
      <${Msg} id="fmMsg" m=${msg} />
    </div>`;
  }

  function InterimSheet({ build, date, sampleOk, sample, ctx, saved, onClose }) {
    const [scope, setScope] = useState("open");
    const [at] = useState(nowHM);
    return html`
      <${Sheet} id="interimSheet" onClose=${onClose} title="중간 보고" desc=${`${short(date)} ${at} 기준`}>
        <${SheetSection} id="imScopeT" title="지난 이슈">
          <${Chips} id="imScope" label="지난 이슈" value=${scope === "all" ? "모두" : "진행 중만"} options=${["진행 중만", "모두"]} onChange=${(v) => v && setScope(v === "모두" ? "all" : "open")} />
        <//>
        <div className="-mx-5"><${ReportEditor} key=${date} id=${"i-" + date} kind="interim" title="보고 글" desc=${null}
          base=${build(at, scope)} saved=${saved} ctx=${ctx} sampleOk=${sampleOk} sample=${sample} copyId="imCopy" shareId="imShare" shareTitle="중간 보고" /></div>
      <//>`;
  }
