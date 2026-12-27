  // An issue as a list row: what happened, kind, from–to (or 진행 중), latest follow-up.
  // App-wide issue actions (one-tap 해결) so every list that shows an issue can offer them.
  const IssueCtx = React.createContext(null);
  // "김현장 넣음" on a row someone else added (nothing for my own, nothing when names are not known here).
  const byOther = (act, r) => (act?.nameOf && r?.by && r.by !== act.meId ? `${act.nameOf(r.by)} 넣음` : "");

  // One issue as a row: time · status icon (open = amber flag, resolved = green check) · title with meta · photo.
  // Status is the icon and the colored word in the meta line, not a separate badge; notes and follow-ups are small
  // chips; an open issue keeps a "해결" pill under the row (outside the row button, so it is its own control).
  function IssueRow({ x, onOpen, withDate, time }) {
    const act = React.useContext(IssueCtx);
    const s = issueSpan(x);
    const last = x.updates[x.updates.length - 1];
    const plain = typeof x.text === "string" ? x.text : x.plain;
    const canResolve = s.open && act && (!act.mine || act.mine(x));
    const nNotes = act?.notes ? act.notes(x.id).length : 0;
    const tiny = !s.open && x.blocking !== false && s.mins != null && s.mins <= 1;
    const chip = "inline-flex max-w-full items-center gap-1 rounded-full bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground";
    return html`<div className="relative">
      <button type="button" onClick=${() => onOpen(x)} className=${cn(ROW, "irow ti !items-start !py-3", canResolve && "!pb-1")}>
        ${time && html`<span className="w-11 shrink-0 pt-2 text-xs font-medium tabular-nums text-muted-foreground">${x.time || "—"}</span>`}
        <span aria-hidden="true" className=${cn("mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full", s.open ? "bg-warning-container text-warning-on" : "bg-success-container text-success-on")}>
          <${Icon} n=${s.open ? "flag" : "done"} size=${18} sw=${2.2} fill=${true} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-snug [overflow-wrap:anywhere]">${x.star && html`<${Star} />`}${x.text || "(사진만)"}</span>
          <span className="mt-1 block text-xs text-muted-foreground">${x.kind} · ${s.open ? issueRange(x, withDate).replace(" 진행 중", "") : issueRange(x, withDate)}${s.open ? html` · <span className="whitespace-nowrap font-bold text-warning">진행 중</span>` : html`<span className="sr-only"> · 해결</span>`}${x.blocking === false ? " · 작업 느려짐 이슈(작업 계속)" : ""}${byOther(act, x) ? " · " + byOther(act, x) : ""}</span>
          ${(nNotes > 0 || last || tiny || x.fileId) && html`<span className="mt-2 flex flex-wrap items-center gap-2">
            ${tiny && html`<span className=${cn(chip, "bg-warning-container text-warning-on")}>${s.mins}분 · 시각 확인</span>`}
            ${nNotes > 0 && html`<span className=${cn(chip, "inote")}><${Icon} n="note" size=${13} />현장 메모 ${nNotes}</span>`}
            ${last && html`<span className=${cn(chip, "min-w-0")}><${Icon} n="undo" size=${13} className="-scale-x-100" /><span className="truncate">${last.time} ${last.text}</span>${x.updates.length > 1 ? html`<span className="shrink-0 text-muted-foreground"> · 후속 ${x.updates.length}</span>` : ""}</span>`}
            ${x.fileId && html`<img src=${blobUrl(x.fileId)} alt="현장 사진" loading="lazy" className="h-7 w-7 rounded-md object-cover" />`}
          </span>`}
        </span>
      </button>
      ${/* Under the meta line, not beside the title: the title keeps the full width (critique F29). */""}
      ${canResolve && html`<div className="flex justify-end px-4 pb-3">
        <${Button} variant="outline" size="sm" className="resolve" aria-label=${`‘${plain || "사진 이슈"}’ 지금 해결로 표시`} onClick=${() => act.resolve(x)}><${Icon} n="check" size=${16} sw=${2.4} />해결<//>
      </div>`}
    </div>`;
  }

  function IssueSheet({ init, onClose, ctx }) {
    const act = React.useContext(IssueCtx); // its 현장 메모 (notes index) and how to add one
    const x = init.x || {};
    const editing = !!x.id;
    const ro = editing && !ctx.mine(x); // someone else's issue: a 팀원 adds 진행 기록 only
    const [star, setStar] = useState(!!x.star);
    // 중요 표시 on a saved issue is kept at once (no need to press 저장); on a new one it goes with it.
    const flipStar = async (v) => { setStar(v); if (editing) try { await ctx.col("issues").doc(x.id).update({ star: v }); } catch { setStar(!v); } };
    const [text, setText] = useState(x.text || "");
    const [kind, setKind] = useState(x.kind || "");
    const [date, setDate] = useState(x.date || init.date);
    const [time, setTime] = useState(editing ? x.time || "" : init.date === todayStr() ? nowHM() : "");
    // Resolved issues carry an end (date + time); open ones have none.
    const [done, setDone] = useState(!!x.endTime || !!x.legacyDone);
    const [blocking, setBlocking] = useState(x.blocking !== false);
    const [endDate, setEndDate] = useState(x.endTime ? x.endDate || x.date : "");
    const [endTime, setEndTime] = useState(x.endTime || "");
    const markDone = (v) => {
      setDone(v);
      if (v && !endTime && !x.legacyDone) { const t = todayStr(); setEndDate(t >= date ? t : date); setEndTime(t > date ? nowHM() : time && nowHM() < time ? time : nowHM()); }
    };
    const span = done ? issueSpan({ date, time, endDate, endTime }) : null;
    const startMs = time ? Date.parse(`${date}T${time}`) : NaN;
    const elapsed = startMs <= Date.now() ? Math.round((Date.now() - startMs) / 60000) : null;
    const [file, setFile] = useState(null);
    const [keep, setKeep] = useState(x.fileId ? { fileId: x.fileId, fileType: okType(x.fileType) } : null);
    const [preview, setPreview] = useState(x.fileId ? blobUrl(x.fileId) : "");
    const [msg, setMsg] = useState(["", ""]);
    const [busy, setBusy] = useState(false);
    const [updates, setUpdates] = useState(x.updates || []);
    const [follow, setFollow] = useState("");
    const [bad, setBad] = useState([]);
    const inv = (k) => bad.includes(k) ? { "aria-invalid": "true", "aria-describedby": "isMsg" } : {};
    const textRef = useRef(text); textRef.current = text;
    useEffect(() => () => { if (preview.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);
    useEffect(() => () => ctx.stopMic("issue"), []);
    // 보안: 현장 사진은 사진 형식만(허용 목록), 15MB까지.
    const pick = (fs) => { const f = fs[0], no = !f ? "" : !isPhoto(fileKind(f)) ? "사진(JPG·PNG·WebP·HEIC)만 붙일 수 있습니다." : fileRefusal(f); if (no) { setMsg([no, "err"]); return; } if (f) { setFile(f); setPreview(URL.createObjectURL(f)); } };
    const save = async () => {
      if (!text.trim() && !file && !keep) { setBad(["isText"]); setMsg(["내용을 한 줄 적거나 사진을 붙여 주세요.", "err"]); document.getElementById("isText")?.focus(); return; }
      if (!date) { setBad(["isDate"]); setMsg(["날짜를 넣어 주세요.", "err"]); document.getElementById("isDate")?.focus(); return; }
      if (done && (!endDate || !endTime) && !x.legacyDone) { setBad([!endDate ? "isEndDate" : "isEndTime"]); setMsg(["끝난 날짜와 시각을 넣어 주세요. 아직 안 끝났으면 ‘진행 중’을 고르세요.", "err"]); document.getElementById(!endDate ? "isEndDate" : "isEndTime")?.focus(); return; }
      if (done && time && `${endDate}T${endTime}` < `${date}T${time}`) { setBad(["isEndTime"]); setMsg(["끝난 시각이 시작보다 빠릅니다. 날짜나 시각을 확인해 주세요.", "err"]); document.getElementById("isEndTime")?.focus(); return; }
      setBad([]);
      const db = ctx.db();
      if (!db) { setMsg(["저장소에 연결되지 않았습니다.", "err"]); return; }
      setBusy(true);
      try {
        const now = new Date().toISOString();
        const add = { date: todayStr(), time: nowHM(), text: follow.trim(), ...(ctx.me ? { by: ctx.me } : {}) };
        const ups = follow.trim() ? [...updates, add] : updates;
        if (ro) { // only the 진행 기록 changes; the rest of someone else's issue stays as they wrote it
          // Only the new line is added, onto the list the server has now: this screen's copy may be old, and a 팀원
          // must never drop someone else's 진행 기록 (a whole-list write from here could).
          if (follow.trim()) {
            const ref = ctx.col("issues").doc(x.id), cur = await ref.get();
            const now0 = cur?.exists ? cur.data()?.updates : null;
            await ref.update({ updates: [...(Array.isArray(now0) ? now0 : x.updates || []), add] });
          }
          onClose(); ctx.toast(follow.trim() ? "진행 기록을 더했습니다" : "바뀐 것이 없습니다"); return;
        }
        const keepLegacy = done && x.legacyDone && !endTime; // still no end time: leave the fields out so it stays 해결
        const data = { date, time: time || "", ...(keepLegacy ? {} : { endDate: done ? endDate : "", endTime: done ? endTime : "" }), blocking, star, kind: kind || "기타", text: text.trim(), updates: ups, ...(x.docs?.length ? { docs: x.docs } : {}), updatedAt: now };
        if (file) {
          setMsg(["사진 올리는 중…", ""]);
          const blob = await imageToJpeg(file);
          const t = okType(blob.type) || fileKind(file);
          if (!isPhoto(t)) throw new Error("사진(JPG·PNG·WebP·HEIC)만 붙일 수 있습니다.");
          const up = await ctx.assets().upload(blob, { type: t });
          data.fileId = up.id; data.fileType = okType(up.contentType) || t;
        } else if (keep) { data.fileId = keep.fileId; data.fileType = keep.fileType || ""; }
        if (editing) { data.createdAt = ctx.issue(x.id)?.createdAt || now; await ctx.col("issues").doc(x.id).set(data); }
        else { data.createdAt = now; await ctx.col("issues").add(data); }
        ctx.issueSaved(date); onClose();
        ctx.toast(done && !x.endTime && !x.legacyDone ? `해결로 기록했습니다${span?.mins != null ? ` · ${hm(span.mins)} 걸림` : ""}` : editing ? (follow.trim() ? "진행 기록을 더했습니다" : "저장했습니다") : "이슈를 남겼습니다");
      } catch (e) { setMsg([isQuota(e) ? QUOTA_MSG : "저장하지 못했습니다: " + (e?.message || "알 수 없는 오류"), "err"]); }
      finally { setBusy(false); }
    };
    const del = async () => {
      const ref = ctx.col("issues").doc(x.id), prev = ctx.issue(x.id);
      try { await ref.delete(); onClose(); ctx.toast("이슈를 삭제했습니다", prev && (() => ref.set(prev))); }
      catch (e) { setMsg(["삭제하지 못했습니다: " + (e?.message || ""), "err"]); }
    };
    return html`
      <${Sheet} id="issueSheet" onClose=${onClose} tools=${html`<${StarToggle} id="isStar" on=${star} onChange=${flipStar} />`} title=${ro ? "이슈" : editing ? "이슈 수정" : "이슈 남기기"} desc=${editing ? `${short(x.date)} ${x.time || ""} 시작` : "시작 시각은 지금으로 찍힙니다."}
        footer=${html`<${SheetFoot} onCancel=${onClose}
          danger=${editing && !ro && html`<${Button} id="isDelete" variant="destructive-outline" size="lg" onClick=${del}>삭제<//>`}
          primary=${html`<${Button} id="isSave" size="lg" className="min-w-[6rem]" disabled=${busy} onClick=${save}>${busy && html`<${Icon} n="loader" className="spin" />`}${editing ? "저장" : "남기기"}<//>`} />`}>
        ${ro && html`<${OwnerNote} by=${x.by} ctx=${ctx} extra="진행 기록은 누구나 더할 수 있습니다." />`}
        <fieldset disabled=${ro} className="contents">
        <${SheetSection} id="isWhatT" title="무슨 일인가요">
          <div className="relative">
            <label htmlFor="isText" className="sr-only">이슈 내용</label><${Textarea} id="isText" ...${inv("isText")} autoFocus=${!editing} rows="2" maxLength="200" value=${text} className=${ctx.hasDict ? "pr-14" : ""}
              placeholder="한 줄이면 충분합니다. 예: 로봇 B 배터리 교체, 내일 오전 도착" onChange=${(e) => setText(e.target.value)} />
            ${ctx.hasDict && html`<${MicButton} id="isMic" on=${ctx.micOn === "issue"} onClick=${() => ctx.mic("issue", textRef.current, (t) => setText(t))} />`}
          </div>
        <//>
        <${SheetSection} id="isKindsL" title="종류" hint="(안 고르면 기타)">
          <${Chips} id="isKinds" label="이슈 종류" value=${kind} options=${[...CFG.issueKinds, ...(kind && !CFG.issueKinds.includes(kind) ? [kind] : [])]} onChange=${setKind} color=${(k) => kindColor(k)} />
        <//>
        <${SheetSection} id="isWhenT" title="언제부터 언제까지">
          <div className="grid grid-cols-2 gap-3">
            <${Field} label="시작 날짜" htmlFor="isDate"><${Input} id="isDate" ...${inv("isDate")} type="date" value=${date} onChange=${(e) => setDate(e.target.value)} /><//>
            <${Field} label="시작 시각" htmlFor="isTime"><${TimeField} id="isTime" label="이슈 시작 시각" value=${time} onChange=${setTime} /><//>
          </div>
          <div id="isStatus" className="flex flex-wrap items-center gap-2">
            <${Badge} variant=${done ? "success" : "warning"}>${done ? "해결" : "진행 중"}<//>
            <span id=${done ? "isSpan" : undefined} className="min-w-0 flex-1 text-sm">${done
              ? (time && endTime ? issueRange({ date, time, endDate, endTime }, endDate !== date) : x.legacyDone && !endTime ? "끝 시각 미기록" : "끝난 시각을 넣어 주세요")
              : elapsed != null ? `${time}부터 ${hm(elapsed)}째` : "시작 시각부터 계속"}</span>
            ${done
              ? html`<${Button} id="isReopen" variant="ghost" size="sm" className="-mr-2" onClick=${() => { setDone(false); setEndDate(""); setEndTime(""); }}><${Icon} n="undo" size=${16} />진행 중으로<//>`
              : html`<${Button} id="isResolve" variant="secondary" size="sm" onClick=${() => markDone(true)}><${Icon} n="check" size=${16} sw=${2.6} />${editing ? "해결로 표시" : "이미 해결됨"}<//>`}
          </div>
          ${/* "11시쯤 20분 멈췄다": the length in one tap instead of opening the end time (four of four first-time testers). */""}
          ${time && !x.legacyDone && html`<div id="isLen" role="group" aria-label="걸린 시간" className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">걸린 시간</span>
            ${[10, 20, 30, 60].map((d) => { const m = toMin(time) + d, on = done && endDate === (m >= 1440 ? addDays(date, 1) : date) && toMin(endTime) === m % 1440;
              return html`<button key=${d} type="button" aria-pressed=${on} onClick=${() => { setDone(true); setEndDate(m >= 1440 ? addDays(date, 1) : date); setEndTime(`${pad2(Math.floor((m % 1440) / 60))}:${pad2(m % 60)}`); }}
                className=${cn("hit h-9 rounded-full px-3 text-sm font-medium", on ? "bg-tonal text-tonal-foreground" : "bg-secondary text-secondary-foreground hover:bg-accent")}>${d < 60 ? d + "분" : "1시간"}</button>`; })}
          </div>`}
          ${done && html`<div className="grid grid-cols-2 gap-3">
            <${Field} label="끝난 날짜" htmlFor="isEndDate"><${Input} id="isEndDate" ...${inv("isEndDate")} type="date" min=${date} value=${endDate} onChange=${(e) => setEndDate(e.target.value)} /><//>
            <${Field} label="끝난 시각" htmlFor="isEndTime"><${TimeField} id="isEndTime" invalid=${bad.includes("isEndTime")} describedBy="isMsg" label="이슈 끝난 시각" value=${endTime} onChange=${setEndTime} /><//>
          </div>`}
        <//>
        <${SheetSection} id="isEffT" title="수집률 계산">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-input p-4">
            <input id="isBlocking" type="checkbox" aria-labelledby="isBlockingL" aria-describedby="isBlockingD" checked=${blocking} onChange=${(e) => setBlocking(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
            <span className="text-sm"><span id="isBlockingL" className="block font-semibold">이 이슈로 작업이 멈췄음</span><${Term} t="작업 멈춤 이슈" className="block" /><span id="isBlockingD" className="text-muted-foreground">켜면 이 시간을 실제 일한 시간에서 빼서 수집률이 깎이지 않음 · 끄면 작업 느려짐 이슈로 이슈 전후 수집률에서 비교</span></span>
          </label>
        <//>
        </fieldset>
        ${editing && html`<${SheetSection} id="isUpdT" title="진행 기록" hint="(어떻게 됐는지 이어 적기)">
          ${updates.length > 0 && html`<ol id="isUpdates" className="divide-y border-y">
            ${updates.map((u, i) => html`<li key=${i} className="flex min-h-11 items-center gap-3 text-sm">
              <span className="w-11 shrink-0 font-semibold tabular-nums text-muted-foreground">${u.date !== x.date ? short(u.date) : u.time}</span>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">${u.text}</span>
              ${!ro && html`<button type="button" aria-label=${"진행 기록 지우기: " + u.text} className="hit grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-destructive" onClick=${() => setUpdates(updates.filter((_, j) => j !== i))}><${Icon} n="x" size=${15} /></button>`}
            </li>`)}
          </ol>`}
          <label htmlFor="isFollow" className="sr-only">진행 기록 추가</label><${Input} id="isFollow" value=${follow} maxLength="160" onChange=${(e) => setFollow(e.target.value)} placeholder="예: 14시 조립 완료, 오후부터 사용" />
        <//>`}
        ${/* 관련 문서: write-ups kept outside the ledger (a troubleshooting doc, a report). Only https links are shown. */""}
        ${editing && ((x.docs || []).some((d) => /^https:\/\//.test(d.url || "")) || act?.docs?.(x.id).length > 0) && html`<${SheetSection} id="isDocsT" title="관련 문서">
          <ul id="isDocs" className="divide-y border-y">${(act?.docs?.(x.id) || []).map((d) => html`<li key=${d.id}>
            <button type="button" onClick=${() => { onClose(); act.openDoc(d); }} className="flex min-h-11 w-full items-center gap-3 py-2 text-left text-sm font-semibold hover:bg-accent/60">
              <${Icon} n="file" size=${16} className="shrink-0" /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">${d.title}</span><span className="shrink-0 text-xs font-medium text-muted-foreground">장부에서 읽기</span></button></li>`)}
          ${(x.docs || []).filter((d) => /^https:\/\//.test(d.url || "") && !(act?.docs?.(x.id) || []).some((e) => e.url === d.url)).map((d) => html`<li key=${d.url}>
            <a href=${d.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-3 py-2 text-sm font-semibold text-primary hover:bg-accent/60">
              <${Icon} n="file" size=${16} className="shrink-0" /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">${String(d.title || "문서").slice(0, 80)}</span><span className="sr-only">(새 창)</span></a></li>`)}</ul>
        <//>`}
        ${editing && act?.notes && html`<${SheetSection} id="isNotesT" title=${`현장 메모 ${act.notes(x.id).length}건`}>
          ${act.notes(x.id).length > 0 && html`<ol id="isNotes" className="divide-y border-y">${act.notes(x.id).map((e) => html`<li key=${e.key}>
            <button type="button" className="flex min-h-11 w-full items-start gap-3 py-2 text-left text-sm hover:bg-accent/60" onClick=${() => { onClose(); act.openNoteAt(e); }}>
              <span className="w-12 shrink-0 font-semibold leading-tight tabular-nums text-muted-foreground"><span className="block">${Number(e.date.slice(5, 7))}/${Number(e.date.slice(8))}</span>${e.t}</span>
              <span className="min-w-0 flex-1"><span className="mr-2 rounded bg-secondary px-2 py-1 text-xs font-bold">${e.kind}</span><span className="[overflow-wrap:anywhere]">${e.text}</span></span>
            </button></li>`)}</ol>`}
          <${Button} id="isNoteAdd" variant="secondary" className="justify-self-start rounded-full" onClick=${() => { onClose(); act.addNote(x); }}><${Icon} n="pen" size=${16} />이 이슈에 현장 메모 남기기<//>
        <//>`}
        ${!ro && (ctx.hasAssets || preview) && html`<${SheetSection} id="isPhotoT" title="사진" hint="(선택)">
          <div className="flex items-center gap-3">
            ${preview && html`<img id="isImg" src=${preview} alt="첨부한 사진" className="h-20 w-20 rounded-xl border object-cover" />`}
            ${ctx.hasAssets && html`<${FileButton} id="isFile" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" label="현장 사진 첨부" onFiles=${pick}><${Icon} n="camera" size=${17} /><span id="isPhotoLabel">${preview ? "사진 바꾸기" : "사진 첨부"}</span><//>`}
            ${preview && html`<${Button} id="isPhotoDel" variant="ghost" onClick=${() => { setFile(null); setKeep(null); setPreview(""); }}>사진 빼기<//>`}
          </div>
        <//>`}
        <${Msg} id="isMsg" m=${msg} />
      <//>`;
  }
