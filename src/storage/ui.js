  // 설정 › 저장 공간: how full the artifact's storage is, and what can be cleared. Reading happens when the card opens;
  // removing only on 정리하기, with a second confirm step for files (removing a file cannot be undone).
  function StorageCard({ ctx }) {
    const [plan, setPlan] = useState(null);
    const [msg, setMsg] = useState(["", ""]);
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const tripIds = [...(ctx.trips?.keys?.() || ["main"])];
    const load = async () => {
      if (!ctx.db()) { setMsg(["저장소에 연결되지 않았습니다.", "err"]); return; }
      try { setPlan(await scanStorage({ db: ctx.db(), assets: ctx.assets(), tripIds })); } catch (e) { setMsg(["저장 공간을 읽지 못했습니다: " + (e?.message || e?.code || ""), "err"]); }
    };
    useEffect(() => { load(); }, []);
    const run = async (files) => {
      setBusy(true); setConfirm(false);
      try {
        const d = await runUpkeep(plan, { db: ctx.db(), assets: ctx.assets(), files });
        setMsg([`정리했습니다 · 파일 ${d.files} · 캐시 ${d.cache} · 처리 표시 ${d.claims}${d.mail ? ` · 메일 큐 ${d.mail}` : ""}${d.failed ? ` · 못 지움 ${d.failed}` : ""}`, d.failed ? "err" : "ok"]);
        await load();
      } finally { setBusy(false); }
    };
    const scan = async () => {
      setBusy(true);
      try {
        const d = await scanExisting(plan.toScan, { db: ctx.db(), assets: ctx.assets(), onStep: (i, n) => setMsg([`스캔본 만드는 중… ${i}/${n}`, ""]) });
        setMsg([`스캔본 ${d.made}장을 만들었습니다. 원본은 그대로 있고 "원본 보기"로 엽니다.${d.kept ? ` (${d.kept}장은 이미 작아서 그대로)` : ""}${d.failed ? ` · 못 만듦 ${d.failed}` : ""}`, d.failed ? "err" : "ok"]);
        await load();
      } finally { setBusy(false); }
    };
    const u = plan?.usage;
    return html`
      <div id="storageCard" className="col-span-2 grid gap-3">
        ${!plan ? html`<p className="text-sm text-muted-foreground">${msg[0] || "저장 공간을 읽는 중…"}</p>` : html`
          ${u && html`<div className="grid gap-1.5">
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">영수증·사진 파일</span><span id="stUsage" className="font-medium tabular-nums">${u.files}개 · ${bytesStr(u.bytes)} / ${bytesStr(u.maxBytes)}</span></div>
            <${Progress} label="저장 공간 사용률" value=${Math.round((plan.fill || 0) * 100)} tone=${plan.full ? "bg-warning" : "bg-success"} className="h-1.5" />
            ${plan.full && html`<p className="text-xs font-medium text-warning">저장 공간이 ${Math.round(plan.fill * 100)}% 찼습니다. 안 쓰는 파일을 정리하세요.</p>`}
          </div>`}
          <ul id="stPlan" className="grid gap-1 text-sm">
            <li className="flex justify-between"><span className="text-muted-foreground">장부에 없는 파일 (하루 지난 것)</span><span className="tabular-nums">${plan.orphans.length}개${plan.orphanBytes ? " · " + bytesStr(plan.orphanBytes) : ""}</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">오래된 분석 결과 (14일·200개 넘음)</span><span className="tabular-nums">${plan.staleCache.length} / ${plan.cacheCount}</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">메일 큐 (끝난 지 30일 지난 것)</span><span className="tabular-nums">${plan.staleMailq.length} / ${plan.mailqCount}${plan.mailqNew ? ` · 대기 ${plan.mailqNew}` : ""}</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">스캔본이 없는 예전 사진</span><span className="tabular-nums">${plan.toScan.length}장</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">남은 처리 표시 (하루 지난 것)</span><span className="tabular-nums">${plan.staleClaims.length} / ${plan.claimCount}</span></li>
          </ul>
          <div className="flex flex-wrap gap-2">
            ${plan.toScan.length > 0 && html`<${Button} id="stScan" variant="secondary" disabled=${busy} onClick=${scan}><${Icon} n="image" size=${16} />사진 ${plan.toScan.length}장 스캔본 만들기<//>`}
            ${confirm
              ? html`<${Button} id="stConfirm" variant="destructive" disabled=${busy} onClick=${() => run(true)}>파일 ${plan.orphans.length}개까지 지우기 (되돌릴 수 없음)<//>
                     <${Button} variant="ghost" onClick=${() => setConfirm(false)}>취소<//>`
              : html`<${Button} id="stRun" variant="secondary" disabled=${busy || !plan.total} onClick=${() => (plan.orphans.length ? setConfirm(true) : run(false))}>
                  <${Icon} n=${busy ? "loader" : "check"} size=${16} className=${busy ? "spin" : ""} />${plan.total ? `정리하기 (${plan.total})` : "정리할 것 없음"}<//>`}
          </div>
          <p className="text-xs text-muted-foreground">장부의 영수증·이슈가 가리키는 파일은 지우지 않습니다. 분석 결과와 처리 표시는 다시 만들 수 있는 것이라 기한이 지나면 정리합니다.</p>
        `}
        <${Msg} m=${msg} />
      </div>`;
  }

  // 보고 › 내보내기 › 원본 보관: after the trip is settled, move photo originals to the Mac folder and leave the scans
  // here. Three steps — save the ZIP (originals), run `receipts archive-code --from <zip>` on the Mac (it checks every
  // file it holds against the ledger's fingerprints), type the code here. Only a matching code lets originals go.
  function ArchiveCard({ list, ctx }) {
    const withFile = list.filter((r) => r.fileId || r.origArchived);
    const rows = withFile.filter((r) => r.fileHash).map((r) => ({ id: r.id, sha256: r.fileHash }));
    // Photos: the original goes, the scan stays. PDFs whose mail is linked: the PDF goes, the mail stays as the 원본.
    const releasable = withFile.filter((r) => r.fileHash && (r.origId || (r.fileId && r.gmailId && !isPhoto(r.fileType))));
    const unsure = withFile.length - rows.length, onMac = withFile.filter((r) => r.origArchived).length;
    const [code, setCode] = useState(""), [ok, setOk] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState(["", ""]);
    const check = async () => {
      const want = await archiveCode(rows);
      const got = code.toUpperCase().replace(/[^0-9A-F]/g, "");
      if (got === want.replace("-", "")) { setOk(true); setMsg([`코드가 맞습니다. Mac 폴더에 원본 ${rows.length}건이 모두 같은 내용으로 있습니다.`, "ok"]); }
      else { setOk(false); setMsg(["코드가 다릅니다. 이 기간의 묶음을 Mac에서 sync한 뒤 archive-code를 다시 실행하세요.", "err"]); }
    };
    const release = async () => {
      setBusy(true); let n = 0, failed = 0;
      for (const r of releasable) {
        try {
          await ctx.assets()?.delete(r.origId || r.fileId);
          await ctx.col("receipts").doc(r.id).update({ ...(r.origId ? { origId: "" } : { fileId: "" }), origArchived: true, archivedAt: new Date().toISOString() });
          n++;
        } catch { failed++; }
      }
      setBusy(false); setOk(false); setCode("");
      setMsg([`원본 ${n}장을 앱에서 비웠습니다. 스캔본은 남아 있고, 원본은 Mac 폴더에 있습니다.${failed ? ` (${failed}장은 못 비움)` : ""}`, failed ? "err" : "ok"]);
    };
    return html`
      <${Card} aria-labelledby="arTitle" id="archiveCard">
        <${CardHeader} id="arTitle" title="원본 보관" desc=${`정산이 끝난 뒤 · 원본 ${releasable.length}개를 Mac으로 (사진 ${releasable.filter((r) => r.origId).length} · 메일이 있는 PDF ${releasable.filter((r) => !r.origId).length})${onMac ? ` · 이미 보관 ${onMac}개` : ""}`} />
        <${CardContent} className="grid gap-3">
          <ol className="grid list-decimal gap-1 pl-5 text-sm text-muted-foreground">
            <li>위의 <b className="text-foreground">영수증 원본 묶음(.zip)</b>을 저장합니다.</li>
            <li>Mac에서 <code className="rounded bg-secondary px-1">npm run receipts -- sync --from 묶음.zip</code> 뒤 <code className="rounded bg-secondary px-1">archive-code --from 묶음.zip</code></li>
            <li>나온 보관 확인 코드를 아래에 넣습니다. 맞을 때만 원본을 비울 수 있습니다.</li>
          </ol>
          ${unsure > 0 && html`<p className="text-xs text-warning">지문이 없는 ${unsure}건은 확인할 수 없어 원본을 앱에 그대로 둡니다.</p>`}
          <div className="flex flex-wrap items-end gap-2">
            <${Field} label="보관 확인 코드" htmlFor="arCode" className="w-40"><${Input} id="arCode" value=${code} maxLength="9" autoComplete="off" placeholder="XXXX-XXXX" onChange=${(e) => { setCode(e.target.value); setOk(false); }} /><//>
            <${Button} id="arCheck" variant="secondary" disabled=${!code.trim() || !rows.length} onClick=${check}>확인<//>
            ${ok && releasable.length > 0 && html`<${Button} id="arRelease" variant="destructive" disabled=${busy} onClick=${release}>원본 ${releasable.length}개 앱에서 비우기<//>`}
          </div>
          <${Msg} m=${msg} />
        <//>
      <//>`;
  }
