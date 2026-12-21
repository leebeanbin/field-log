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
        setMsg([`정리했습니다 · 파일 ${d.files} · 캐시 ${d.cache} · 처리 표시 ${d.claims}${d.failed ? ` · 못 지움 ${d.failed}` : ""}`, d.failed ? "err" : "ok"]);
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
            <li className="flex justify-between"><span className="text-muted-foreground">남은 처리 표시 (하루 지난 것)</span><span className="tabular-nums">${plan.staleClaims.length} / ${plan.claimCount}</span></li>
          </ul>
          <div className="flex flex-wrap gap-2">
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
