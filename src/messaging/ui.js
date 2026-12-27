  // 메시지 흐름 sheet: the mail pipeline drawn as its stages (내 Gmail → 생산 → 중앙 큐 → 소비 → 장부), each with its
  // state and the fix that fits it, then every message in the queue with where it is and what can be done with it.
  // Fixes: 지금 확인 (poll now), 지금 반영 (apply stuck messages here), 다시 읽기 (a failed or taken-back mail goes
  // through again), 무시 (a failed mail that is not a receipt stops counting as a failure), and the manual fallbacks.
  const LEVEL = { ok: ["bg-success", "정상"], warn: ["bg-warning", "주의"], err: ["bg-destructive", "오류"], off: ["bg-muted-foreground", "꺼짐"], wait: ["bg-muted-foreground", "대기"] };
  const MSG_FILTERS = ["확인 필요", "대기", "반영", "전체"];
  const timeOf = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const gap = (a, b) => { const ms = Date.parse(b) - Date.parse(a); return isNaN(ms) || ms < 0 ? "" : ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))}초` : ms < 3600000 ? `${Math.round(ms / 60000)}분` : `${Math.round(ms / 3600000)}시간`; };

  function Stage({ id, n, title, sub, level, detail, children, last }) {
    const [dot, word] = LEVEL[level] || LEVEL.wait;
    return html`<li id=${id} className="relative grid grid-cols-[1.75rem_1fr] gap-3 pb-4 last:pb-0" data-level=${level}>
      ${!last && html`<span aria-hidden="true" className="absolute bottom-0 left-[0.8125rem] top-7 w-0.5 bg-border" />`}
      <span aria-hidden="true" className="relative mt-1 grid h-7 w-7 place-items-center rounded-full bg-secondary text-xs font-bold tabular-nums">${n}
        <span className=${cn("absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-card", dot)} /></span>
      <div className="grid min-w-0 gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          <p className="text-sm font-semibold">${title}<span className="ml-2 text-xs font-medium text-muted-foreground">${sub}</span></p>
          <span className="text-xs font-medium text-muted-foreground"><span className="sr-only">상태: </span>${word}</span>
        </div>
        <p className="stage-text text-sm text-muted-foreground">${detail}</p>
        ${children}
      </div>
    </li>`;
  }

  // The queue's mix as one bar: 대기 · 멈춤 · 반영 · 실패 · 되돌림.
  function QueueBar({ c }) {
    const parts = [["wait", c.wait, "bg-brand", "대기"], ["stuck", c.stuck, "bg-warning", "멈춤"], ["done", c.done, "bg-success", "반영"], ["dead", c.dead, "bg-destructive", "실패"], ["undone", c.undone, "bg-muted-foreground", "되돌림"]].filter((p) => p[1]);
    if (!c.total) return null;
    return html`<div className="grid gap-2">
      <div id="msgBar" aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-secondary">${parts.map(([k, v, bg]) => html`<span key=${k} className=${bg} style=${{ width: `${(v / c.total) * 100}%` }} />`)}</div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">${parts.map(([k, v, bg, label]) => html`<span key=${k} className="inline-flex items-center gap-1"><span aria-hidden="true" className=${cn("h-2 w-2 rounded-full", bg)} />${label} <b className="font-semibold tabular-nums text-foreground">${v}</b></span>`)}</p>
    </div>`;
  }

  function MsgRow({ m, now, me, act, busy }) {
    const s = msgStage(m, now);
    const steps = [["메일", m.mailDate ? mailWhen(m.mailDate) : ""], ["큐", timeOf(m.at)], [m.state === "done" ? "반영" : m.state === "dead" ? "중단" : "", m.doneAt ? timeOf(m.doneAt) : ""]].filter((x) => x[0] && x[1]);
    const btn = (k, label, variant = "secondary") => html`<${Button} key=${k} size="sm" variant=${variant} className="rounded-full" disabled=${!!busy} onClick=${() => act(k, m)}>${busy === k ? html`<${Icon} n="loader" size=${14} className="spin" />` : ""}${label}<//>`;
    return html`<li className="mrow grid gap-2 px-4 py-3" data-id=${m.id} data-stage=${s.k}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">${m.subject || "(제목 없음)"}</p>
        <${Badge} variant=${s.tone} icon=${false}>${s.label}<//>
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">${steps.map(([k, v], i) => html`<span key=${k}>${i ? " → " : ""}${k} ${v}</span>`)}${m.at && m.doneAt ? ` · ${gap(m.at, m.doneAt)}` : ""}${m.from ? ` · ${m.from === me ? "내" : m.from + "님"} 메일함` : ""}</p>
      ${(m.why || m.how) && html`<p className="text-xs">${m.state === "dead" ? `이유: ${m.why || "알 수 없음"}` : m.how}${m.was != null && m.r?.cents != null ? ` (${money(m.was)} → ${money(m.r.cents)})` : ""}</p>`}
      <div className="flex flex-wrap gap-2 empty:hidden">
        ${s.k === "stuck" && btn("apply", "지금 반영")}
        ${(s.k === "dead" || s.k === "undone") && btn("retry", s.k === "undone" ? "다시 넣기" : "다시 읽기")}
        ${s.k === "dead" && btn("ignore", "무시", "ghost")}
        ${s.k === "dead" && btn("manual", "직접 입력", "ghost")}
        ${m.state === "done" && m.receiptId && m.how !== "무시함" && btn("receipt", "영수증 보기", "ghost")}
      </div>
    </li>`;
  }

  function MessagingSheet({ rows, poll, log, auto, can, lead = true, busyN, me, ledgerN, onPoll, onAct, onAuto, onManualMail, onManual, onPerms, onClose }) {
    const now = Date.now();
    const h = mailHealth(rows, { now, auto, can, poll, busy: busyN });
    const [f, setF] = useState(h.issues ? "확인 필요" : "전체");
    const [busy, setBusy] = useState({}); // id → action running
    const [msg, setMsg] = useState(null);
    const act = async (k, m) => {
      setBusy((b) => ({ ...b, [m?.id || k]: k })); setMsg(null);
      try { const t = await onAct(k, m); if (t) setMsg([t, "ok"]); } catch (e) { setMsg([e?.message || "하지 못했습니다.", "err"]); }
      setBusy((b) => { const x = { ...b }; delete x[m?.id || k]; return x; });
    };
    const need = (m) => ["stuck", "dead"].includes(msgStage(m, now).k);
    const list = rows.filter((m) => f === "전체" || (f === "확인 필요" ? need(m) : f === "대기" ? m.state === "new" : m.state === "done"))
      .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    const headline = h.level === "ok" ? "모두 정상으로 흐르고 있습니다" : h.level === "warn" ? `확인할 것이 있습니다` : `막힌 곳이 있습니다`;
    const stuck = rows.filter((m) => msgStage(m, now).k === "stuck");
    return ReactDOM.createPortal(html`
      <${Sheet} id="msgSheet" onClose=${onClose} title="메시지 흐름" desc="메일함 → 큐 → 장부"
        footer=${html`<${SheetFoot} onCancel=${onClose} primary=${html`<${Button} id="msgPoll" size="lg" className="min-w-[6rem]" disabled=${!auto || !can || !!busy.poll} onClick=${() => act("poll")}>${busy.poll ? html`<${Icon} n="loader" size=${16} className="spin" />` : html`<${Icon} n="undo" size=${16} className="-scale-x-100" />`}지금 확인<//>`} />`}>
        <div id="msgHead" role="status" data-level=${h.level} className=${cn("flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold", h.level === "ok" ? "bg-success-container text-success-on" : h.level === "warn" ? "bg-warning-container text-warning-on" : "bg-destructive-container text-destructive-on")}>
          <${Icon} n=${h.level === "ok" ? "check" : "alert"} size=${17} sw=${2.4} />${headline}${h.issues ? ` · ${h.issues}건` : ""}
        </div>
        <${Msg} id="msgMsg" m=${msg} />
        <${SheetSection} id="msgFlowT" title="흐름">
          <ol id="msgFlow" className="grid">
            <${Stage} id="stProducer" n="1" title="메일함 확인" sub="생산 · 이 기기" level=${h.producer.level} detail=${h.producer.text}>
              ${poll && !poll.err && html`<p className="text-xs text-muted-foreground">지난 확인: 메일 ${poll.rows || 0}통 중 새 메일 ${poll.fresh || 0}통</p>`}
              <div className="flex flex-wrap gap-2">
                ${!auto && !lead && html`<p id="msgAutoLead" className="text-xs text-muted-foreground">자동 가져오기는 팀장이 켭니다.</p>`}
                ${!auto && lead && html`<${Button} id="msgAutoOn" size="sm" className="rounded-full" onClick=${() => act("auto")}>자동 가져오기 켜기<//>`}
                ${auto && poll?.err && onPerms && html`<${Button} id="msgPerms" size="sm" variant="secondary" className="rounded-full" onClick=${onPerms}>Gmail 연결 확인<//>`}
                ${(h.producer.level !== "ok" || !auto) && onManualMail && html`<${Button} id="msgManualMail" size="sm" variant="ghost" className="rounded-full" onClick=${onManualMail}>메일에서 직접 고르기<//>`}
              </div>
            <//>
            <${Stage} id="stQueue" n="2" title="중앙 큐" sub="mailq · 모든 메일함 공용" level=${h.queue.level} detail=${h.queue.text}>
              <${QueueBar} c=${h.counts} />
            <//>
            <${Stage} id="stConsumer" n="3" title="장부 반영" sub="소비 · 열린 앱 중 한 곳" level=${h.consumer.level} detail=${h.consumer.text}>
              ${stuck.length > 0 && html`<div><${Button} id="msgApplyAll" size="sm" className="rounded-full" disabled=${!!busy.applyAll} onClick=${() => act("applyAll", { id: "applyAll", list: stuck })}>멈춘 ${stuck.length}건 지금 반영<//></div>`}
            <//>
            <${Stage} id="stLedger" n="4" title="장부" sub="영수증" level="ok" last=${true} detail=${`메일로 들어온 영수증 ${ledgerN}건`} />
          </ol>
        <//>
        <${SheetSection} id="msgListT" title=${`메시지 ${rows.length}건`}>
          <${Segmented} id="msgFilter" className="flex" label="메시지 거르기" value=${f} options=${MSG_FILTERS} onChange=${setF} />
          ${list.length ? html`<${Group}><ul id="msgList" className="divide-y">${list.slice(0, 60).map((m) => html`<${MsgRow} key=${m.id} m=${m} now=${now} me=${me} act=${act} busy=${busy[m.id]} />`)}</ul><//>`
            : html`<p id="msgEmpty" className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground">${f === "확인 필요" ? "확인할 메시지가 없습니다." : "메시지가 없습니다."}</p>`}
        <//>
        ${log.length > 0 && html`<${SheetSection} id="msgLogT" title="이 기기의 최근 처리" hint="앱을 다시 열면 비워집니다">
          <ol id="msgLog" className="grid gap-1 text-xs tabular-nums">${log.slice(0, 20).map((e, i) => html`<li key=${i} className="flex gap-2"><span className="shrink-0 text-muted-foreground">${e.t}</span><span className="min-w-0 [overflow-wrap:anywhere]">${e.text}</span></li>`)}</ol>
        <//>`}
        <${SheetSection} id="msgFallT" title="자동이 안 될 때">
          <div className="flex flex-wrap gap-2">
            ${onManualMail && html`<${Button} id="msgFallMail" variant="secondary" className="rounded-full" onClick=${onManualMail}><${Icon} n="mail" size=${16} />메일에서 직접 가져오기<//>`}
            <${Button} id="msgFallManual" variant="secondary" className="rounded-full" onClick=${onManual}><${Icon} n="pen" size=${16} />영수증 직접 입력<//>
          </div>
        <//>
      <//>`, document.body);
  }
