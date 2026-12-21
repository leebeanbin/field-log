  // One time-ordered list for the day: receipts and issues together, plus issues still open from earlier days.
  function DayTimeline({ receipts, issues, changes = [], notes = [], carried = [], onReceipt, onIssue, onChange, onNote, fresh }) {
    // Folded = header only (counts); unfolded = the whole day in time order.
    const [open, setOpen] = useOpen("timeline2", true);
    // 수집 범위 변경 without a time lead the day (they are about the whole day's work); the rest go in time order.
    const all = [...receipts.map((r) => ({ k: "r", t: r.time, x: r })), ...issues.map((i) => ({ k: "i", t: i.time, x: i })), ...changes.map((c) => ({ k: "c", t: c.time || "00:00", x: c })), ...notes.map((n, i) => ({ k: "n", t: n.t, x: { ...n, i } }))]
      .sort((a, b) => (a.t || "99").localeCompare(b.t || "99"));
    const desc = [changes.length && `범위 변경 ${changes.length}`, notes.length && `특이사항 ${notes.length}`, receipts.length && `영수증 ${receipts.length}`, issues.length && `이슈 ${issues.length}`, carried.length && `이어지는 이슈 ${carried.length}`].filter(Boolean).join(" · ");
    const Time = ({ t }) => html`<span className="w-11 shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">${t || "—"}</span>`;
    return html`
      <${Fold} id="tlCard" title="타임라인" desc=${desc || "영수증과 이슈가 시간순으로 쌓입니다"} open=${open} onToggle=${setOpen}>
        ${carried.length > 0 && html`<div className="border-t bg-warning/5">
          <${Eyebrow} className="px-4 pt-3">전날부터 이어지는 이슈<//>
          <ul>${carried.map((x) => html`<li key=${"c" + x.id}><${IssueRow} x=${x} withDate onOpen=${onIssue} /></li>`)}</ul>
        </div>`}
        ${!all.length
          ? (!carried.length && html`<${Empty}>기록 없음<//>`)
          : html`<${List} id="timeline">
            ${all.map(({ k, x }) => k === "n" ? html`<li key=${"n" + x.i}><${NoteRow} n=${x} receipts=${receipts} onOpen=${() => onNote(x.i)} /></li>` : k === "c" ? html`<li key=${"c" + x.id}><${ChangeRow} c=${x} onOpen=${onChange} time /></li>` : k === "r"
              ? html`<li key=${"r" + x.id}><${ListRow} className=${cn("ti", fresh.has(x.id) && "flash")} onClick=${() => onReceipt(x)}
                  lead=${html`<${Time} t=${x.time} /><${CatMark} cat=${x.category} small />`}
                  title=${x.vendor} meta=${[isFree(x) ? x.category : x.category + " 실비", x.note, x.flag && "특이사항 있음"].filter(Boolean).join(" · ")} value=${money(x.cents)} /></li>`
              : html`<li key=${"i" + x.id}><${IssueRow} x=${x} onOpen=${onIssue} time /></li>`)}
          <//>`}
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
  function HelpSheet({ onClose }) {
    const [p, setP] = useState(readPrefs);
    const upd = (patch) => { const n = { ...p, ...patch }; setP(n); applyPrefs(n); try { localStorage.setItem("a11y", JSON.stringify(n)); } catch {} };
    const Check = ({ id, on, onChange, title, sub }) => html`
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-input p-3.5">
        <input id=${id} type="checkbox" checked=${!!on} onChange=${(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
        <span className="text-sm"><span className="block font-semibold">${title}</span><span className="text-muted-foreground">${sub}</span></span>
      </label>`;
    return html`
      <${Sheet} id="helpSheet" onClose=${onClose} title="도움말 · 화면 설정" desc="화면 설정은 이 기기에만 저장되고 바로 적용됩니다.">
        <section className="grid gap-3" aria-labelledby="hFs">
          <h3 id="hFs" className="text-base font-bold">글자 크기</h3>
          <${Segmented} id="fsSeg" className="flex" label="글자 크기" value=${(FS.find(([k]) => k === (p.fs || "")) || FS[0])[1]} options=${FS.map(([, l]) => l)}
            onChange=${(l) => upd({ fs: FS.find(([, x]) => x === l)[0] })} />
          <${Check} id="prefContrast" on=${p.contrast} onChange=${(v) => upd({ contrast: v })} title="고대비" sub="흐린 글자와 테두리를 진하게 바꿉니다." />
          <${Check} id="prefMotion" on=${p.motion} onChange=${(v) => upd({ motion: v })} title="움직임 줄이기" sub="화면이 미끄러지거나 깜빡이는 효과를 끕니다. 기기 설정에서 켜 두셨다면 이미 적용됩니다." />
        </section>
        <section className="grid gap-3 text-sm" aria-labelledby="hUse">
          <h3 id="hUse" className="text-base font-bold">쓰는 법</h3>
          <ul className="grid list-disc gap-1.5 pl-5">
            <li><b>오늘</b> 화면의 검은 패널에서 출근·휴게·퇴근을 한 번에 기록하고, 바로가기로 영수증·이슈·수집 시간을 남깁니다. 오른쪽 위 <b>＋</b>에도 같은 메뉴가 있습니다.</li>
            <li>숫자 카드(수집·효율·이슈 시간·경비·이번 주)를 누르면 근거가 되는 그래프나 기록이 열립니다. 효율 = 수집 ÷ 순수 업무(근무 − 휴게 − 작업이 멈춘 이슈 시간).</li>
            <li><b>활동</b> 탭에 하루 타임라인, 업무 일지, 일자별 수집 그래프가 있습니다. 맨 위 검색으로 이슈·영수증·업무 일지를 찾습니다(초성 검색 가능).</li>
            <li>영수증은 Claude가 읽어 날짜·업체·금액·분류를 채웁니다. 틀리면 그 줄을 눌러 고칩니다.</li>
            <li>날짜는 위쪽 날짜 칸이나 ‹ › 버튼으로 바꿉니다. 화면을 옆으로 밀어도 됩니다.</li>
            <li>삭제한 기록은 알림의 <b>되돌리기</b>로 살릴 수 있습니다. 알림은 손가락이나 초점이 머무는 동안 사라지지 않습니다.</li>
            <li>출장 이름을 누르면 다른 출장으로 바꾸거나 새 출장을 시작합니다. ⚙에서 통화·한도·근무 기준을 정합니다.</li>
          </ul>
        </section>
        <section className="grid gap-3 text-sm" aria-labelledby="hKey">
          <h3 id="hKey" className="text-base font-bold">키보드</h3>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
            <dt><kbd className="rounded border px-1.5 tabular-nums">Tab</kbd></dt><dd>다음 항목으로 이동 (Shift+Tab은 이전)</dd>
            <dt><kbd className="rounded border px-1.5 tabular-nums">Enter</kbd></dt><dd>버튼 실행, 접힌 카드 펼치기</dd>
            <dt><kbd className="rounded border px-1.5 tabular-nums">Esc</kbd></dt><dd>열린 창 닫기</dd>
          </dl>
          <p className="text-muted-foreground">페이지 맨 처음에서 Tab을 누르면 ‘본문 바로가기’가 나옵니다.</p>
        </section>
        <section className="grid gap-3 pb-2 text-sm" aria-labelledby="hA11y">
          <h3 id="hA11y" className="text-base font-bold">접근성</h3>
          <p>한국형 웹 콘텐츠 접근성 지침 <b>KWCAG 2.2</b>(KS X OT0003:2022)를 기준으로 만들었습니다.</p>
          <ul className="grid list-disc gap-1 pl-5 text-muted-foreground">
            <li>글자와 배경의 명도 대비 4.5:1 이상, 입력칸 테두리 3:1 이상</li>
            <li>누르는 곳은 최소 32px, 주요 버튼 40px 이상 (KWCAG 2.2 · WCAG 2.2 기준 24px보다 넉넉하게)</li>
            <li>모든 기능을 키보드로 쓸 수 있고, 초점 위치가 굵은 테두리로 보입니다</li>
            <li>상태는 색만이 아니라 글자·아이콘·무늬로도 표시합니다</li>
            <li>밀기·끌기 동작은 모두 버튼으로도 할 수 있습니다</li>
            <li>입력 오류는 어느 칸이 문제인지 알려 주고 그 칸으로 초점을 옮깁니다</li>
            <li>화면낭독기용 제목 구조, 레이블, 알림 영역을 갖췄습니다</li>
          </ul>
        </section>
      <//>`;
  }

  // ＋ in the bottom bar: every way to add something, as large thumb-sized rows.
  function QuickSheet({ onClose, onFiles, onIssue, onChange, onNote, onManual, onMail, isToday, w, onClock, hasSample }) {
    const pick = (fs) => { onClose(); onFiles(fs); };
    const body = (icon, tone, title, meta) => html`<${RowBody} lead=${html`<${Mark} icon=${icon} tone=${tone} />`} title=${title} meta=${meta} />`;
    const file = (id, props, row) => html`<li><label className=${cn(ROW, "relative cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:-outline-offset-[3px] focus-within:outline-[hsl(var(--ring))]")}>${row}<input id=${id} type="file" ...${props} className="absolute inset-0 cursor-pointer opacity-0" onChange=${(e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) pick(fs); }} /></label></li>`;
    const act = (id, fn, row) => html`<li><button id=${id} type="button" className=${ROW} onClick=${() => { onClose(); fn(); }}>${row}</button></li>`;
    const n = nowHM();
    const clocks = !isToday ? [] : { before: [["start", "출근하기", "clock"]], working: [["breakStart", "휴게 시작", "pause"], ["end", "퇴근하기", "home"]],
      break: [["breakEnd", "휴게 끝내기", "clock"], ["end", "퇴근하기", "home"]] }[w.state] || [];
    return html`
      <${Sheet} id="quickSheet" onClose=${onClose} title="기록하기" desc=${hasSample ? "영수증은 Claude가 읽어서 날짜·업체·금액을 채웁니다." : null}>
        <div className="grid gap-3">
          <h3 className="text-base font-bold">영수증</h3>
          <${DropZone} id="dropQuick" onFiles=${pick} />
          <${Group}><ul className="divide-y">
            ${file("upCam", { accept: "image/*", capture: "environment", "aria-label": "영수증 촬영" }, body("camera", "text-foreground", "영수증 촬영", "카메라로 바로 찍기"))}
            ${file("upFile", { accept: "image/*,application/pdf", multiple: true, "aria-label": "영수증 사진 또는 PDF 올리기" }, body("image", "text-foreground", "사진·PDF에서 고르기", "여러 장 한 번에 · Uber PDF 가능"))}
            ${onMail && act("mailQuick", onMail, body("mail", "text-foreground", "메일에서 가져오기", "Gmail의 Uber 영수증 · 확인 후 넣기"))}
            ${act("manualQuick", onManual, body("pen", "text-foreground", "영수증 직접 입력", "종이 영수증·현금"))}
          </ul><//>
          <h3 className="mt-3 text-base font-bold">현장</h3>
          <${Group}><ul className="divide-y">
            ${act("issueBtn", onIssue, body("flag", "text-foreground", "이슈 남기기", "한 줄 + 사진 · 시작·끝 시각"))}
            ${onNote && act("noteBtn", onNote, body("pen", "text-foreground", "특이사항 남기기", "평소와 다른 일 · 관련 영수증 연결"))}
            ${onChange && act("changeBtn", onChange, body("layers", "text-[hsl(var(--scope))]", "수집 범위 변경", "시나리오 추가·제외 · 길이 변경 · 고객 요청"))}
            ${clocks.map(([k, label, icon], i) => act(i ? "qClock" + k : "qClock", () => onClock(k), body(icon, "text-foreground", label, "지금 " + n)))}
          </ul><//>
        </div>
      <//>`;
  }

  // Four big targets for what people add during the day.
  function Shortcuts({ onFiles, onIssue, onCollect, onInterim }) {
    const tile = "relative flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-card px-1 py-3.5 text-center text-xs font-semibold transition-colors hover:bg-accent active:bg-accent";
    const file = (id, label, icon, props) => html`<li><label className=${cn(tile, "cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[hsl(var(--ring))]")}>
      <${Icon} n=${icon} size=${24} sw=${1.8} /><span aria-hidden="true">${label}</span>
      <input id=${id} type="file" ...${props} className="absolute inset-0 cursor-pointer opacity-0" onChange=${(e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) onFiles(fs); }} /></label></li>`;
    return html`
      <section aria-labelledby="scT">
        <h2 id="scT" className="sr-only">바로 기록하기</h2>
        <ul className="grid grid-cols-4 gap-2">
          ${file("scCam", "영수증 촬영", "camera", { accept: "image/*", capture: "environment", "aria-label": "영수증 촬영" })}
          <li><button id="issueTab" type="button" aria-haspopup="dialog" onClick=${onIssue} className=${cn(tile, "w-full")}><${Icon} n="flag" size=${24} sw=${1.8} />이슈</button></li>
          <li><button id="scCollect" type="button" aria-haspopup="dialog" onClick=${onCollect} className=${cn(tile, "w-full")}><${Icon} n="chart" size=${24} sw=${1.8} />수집 확인</button></li>
          <li><button id="toInterim" type="button" aria-haspopup="dialog" onClick=${onInterim} className=${cn(tile, "w-full")}><${Icon} n="share" size=${24} sw=${1.8} />중간 보고</button></li>
        </ul>
      </section>`;
  }

  // Home → the other tabs: one row per tab with where that part of the day stands, so the next step is one tap.
  function FlowCard({ date, isToday, receipts, issues, carried, changes, notes = [], lim, free, total, goal, cRows, onTab }) {
    const open = issues.filter((x) => issueSpan(x).open).length + carried.length;
    const S = sumStats(cRows);
    const rows = [
      ["act", "list", "활동", [open ? `진행 중 이슈 ${open}건` : issues.length ? `이슈 ${issues.length}건 · 모두 해결` : "이슈 없음", notes.length && `특이사항 ${notes.length}건`, changes.length && `범위 변경 ${changes.length}건`].filter(Boolean).join(" · "),
        issues.length + changes.length + notes.length ? `${issues.length + changes.length + notes.length}건` : "", open ? "text-warning" : ""],
      ["money", "wallet", "경비", receipts.length ? `영수증 ${receipts.length}건 · ${money(total)}` : "영수증 없음",
        lim ? (free > lim ? `한도 ${money(free - lim)} 넘음` : `남은 한도 ${money(lim - free)}`) : "", lim && free > lim ? "text-destructive" : ""],
      ["analysis", "chart", "분석", goal ? `누적 ${hmShort(goal.total)} / ${hmShort(goal.goal)}` : S.days ? `${S.days}일 · 효율 ${pctStr(S.eff)}` : "수집 기록이 쌓이면 나옵니다",
        goal ? `${Math.round(Math.min(1, goal.total / goal.goal) * 100)}%` : "", ""],
    ];
    return html`
      <section aria-labelledby="flowT" className="grid gap-2">
        <h2 id="flowT" className="text-lg font-bold tracking-tight">${isToday ? "오늘 한눈에" : `${short(date)} 한눈에`}</h2>
        <${Group}><ul id="flow" className="divide-y">${rows.map(([k, icon, title, meta, value, tone]) => html`<li key=${k}>
          <button id=${"flow-" + k} type="button" onClick=${() => onTab(k)} className=${ROW} aria-label=${`${title}: ${meta}${value ? ", " + value : ""}. ${title} 탭으로`}>
            <${RowBody} lead=${html`<${Mark} icon=${icon} tone="text-foreground" />`} title=${title} meta=${meta}
              value=${html`<span className="flex items-center gap-1"><span className=${cn("text-sm font-semibold tabular-nums", tone)}>${value}</span><${Icon} n="chevron" size=${16} className="text-muted-foreground" /></span>`} />
          </button></li>`)}</ul><//>
      </section>`;
  }


  function SearchSheet({ init, onClose, ctx, receipts, issues, days, onDay }) {
    const [q, setQ] = useState(init.q || "");
    const [scope, setScope] = useState(init.scope || "전체");
    const [st, setSt] = useState("전체");
    const [more, setMore] = useState({});
    const [open, setOpen] = useState(null); // a record opened on top of the results
    const m = makeMatcher(q);
    const terms = m?.terms || [];
    const iss = [...issues].map(([id, x]) => ({ id, ...x })).filter((x) => {
      const s = issueSpan(x);
      if (st !== "전체" && (st === "진행 중") !== s.open) return false;
      return !m || m([x.text, x.kind, ...x.updates.map((u) => u.text), dateWords(x.date), x.endDate && dateWords(x.endDate), x.time, x.endTime, s.open ? "진행중 미해결" : "해결 완료", "이슈"].join(" "));
    }).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const rec = !m ? [] : [...receipts].map(([id, r]) => ({ id, ...r })).filter((r) =>
      m([r.vendor, r.category, r.note, r.payer, money(r.cents), amountStr(r.cents), dateWords(r.date), r.time, isFree(r) ? "한도" : "실비", "영수증"].join(" ")))
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const logs = !m ? [] : [...days].flatMap(([d, v]) => [["오늘 한 일", v.log], ["내일 할 일", v.plan]].flatMap(([k, txt]) => lines(txt).map((line, i) => ({ id: d + k + i, d, k, line }))))
      .filter((x) => m([x.line, x.k, dateWords(x.d), "업무일지"].join(" "))).sort((a, b) => b.d.localeCompare(a.d));
    const show = (k) => scope === "전체" || scope === k;
    const groups = [
      ["이슈", iss, (x) => html`<li key=${x.id}><${IssueRow} x=${{ ...x, plain: x.text, text: html`<${Hi} text=${x.text || "(사진만)"} terms=${terms} />` }} withDate onOpen=${() => setOpen({ type: "issue", x })} /></li>`],
      ["영수증", rec, (r) => html`<li key=${r.id}><${ListRow} onClick=${() => setOpen({ type: "receipt", r })}
        lead=${html`<${CatMark} cat=${r.category} small />`} title=${html`<${Hi} text=${r.vendor} terms=${terms} />`}
        meta=${html`${short(r.date)} ${r.time} · ${r.category}${r.note ? html` · <${Hi} text=${r.note} terms=${terms} />` : ""}${r.payer ? " · " + r.payer : ""}`} value=${money(r.cents)} /></li>`],
      ["업무 일지", logs, (x) => html`<li key=${x.id}><${ListRow} onClick=${() => { onDay(x.d); onClose(); }} wrap
        lead=${html`<${Mark} small icon="pen" tone="bg-secondary text-secondary-foreground" />`} title=${html`<${Hi} text=${x.line} terms=${terms} />`} meta=${`${short(x.d)} · ${x.k}`} /></li>`],
    ].filter(([k, list]) => show(k) && (list.length || m));
    const counts = groups.map(([k, list]) => `${k} ${list.length}`).join(" · ");
    return html`
      <${Sheet} id="searchSheet" onClose=${onClose} title="검색" desc="이 출장의 이슈·영수증·업무 일지를 찾습니다.">
        <div className="grid gap-3">
          <div className="relative">
            <label htmlFor="searchQ" className="sr-only">검색어</label>
            <${Icon} n="search" size=${19} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <${Input} id="searchQ" type="search" autoFocus enterKeyHint="search" autoComplete="off" value=${q} onChange=${(e) => { setQ(e.target.value); setMore({}); }}
              placeholder="예: 밸브, 12/16, Uber, ㅂㄹㅂ" className="pl-11 pr-12" aria-describedby="searchCount" />
            ${q && html`<button type="button" aria-label="검색어 지우기" onClick=${() => { setQ(""); document.getElementById("searchQ")?.focus(); }}
              className="absolute right-0.5 top-0.5 grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:bg-accent"><${Icon} n="x" size=${17} /></button>`}
          </div>
          <${Chips} id="searchScope" label="찾을 곳" value=${scope} options=${["전체", "이슈", "영수증", "업무 일지"]} onChange=${(v) => { if (v) { setScope(v); setMore({}); } }} />
          ${show("이슈") && html`<div className="flex items-center gap-3"><span className="shrink-0 text-sm font-semibold text-muted-foreground">이슈 상태</span><${Chips} id="searchSt" label="이슈 상태" value=${st} options=${["전체", "진행 중", "해결"]} onChange=${(v) => setSt(v || "전체")} /></div>`}
          <p id="searchCount" role="status" className="text-sm font-semibold">${m ? (counts || "결과 없음") : `최근 이슈 ${iss.length}건 · 검색어를 넣으면 영수증과 업무 일지도 찾습니다`}</p>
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

  function App() {
    const [receipts, setReceipts] = useState(() => new Map());
    const [days, setDays] = useState(() => new Map());
    const [issues, setIssues] = useState(() => new Map());
    const [changes, setChanges] = useState(() => new Map()); // 수집 범위 변경
    const changeList = useMemo(() => [...changes.values()], [changes]);
    const [reports, setReports] = useState(() => new Map());
    const [trips, setTrips] = useState(() => new Map());
    const [tripId, setTripIdState] = useState(() => { try { return localStorage.getItem("trip") || "main"; } catch { return "main"; } });
    const setTripId = (id) => { setTripIdState(id); setSel(todayStr()); try { localStorage.setItem("trip", id); } catch {} };
    const [dbReady, setDbReady] = useState(false);
    const trip = trips.get(tripId) || trips.get("main") || DEFAULT_TRIP;
    applyCfg(trip);
    const [loaded, setLoaded] = useState(false);
    const [banner, setBanner] = useState("");
    const [team, setTeam] = useState([]);
    const [caps, setCaps] = useState({ assets: false, sample: false, dict: false, downloads: false, mail: false });
    const [toast, setToast] = useState(null);
    const [online, setOnline] = useState(() => navigator.onLine !== false);
    const [lastPayer, setLastPayerState] = useState(() => { try { return localStorage.getItem("payer") || ""; } catch { return ""; } });
    const setLastPayer = (v) => { setLastPayerState(v); try { localStorage.setItem("payer", v); } catch {} };
    const [tab, setTabState] = useState(() => { try { const t = localStorage.getItem("tab"); return ["day", "act", "money", "analysis", "report"].includes(t) ? t : "day"; } catch { return "day"; } });
    const [sel, setSel] = useState(todayStr);
    const [queue, setQueue] = useState([]);
    const [fresh, setFresh] = useState(() => new Set());
    const [sheet, setSheet] = useState(null);
    const [micOn, setMicOn] = useState(null);
    const [drag, setDrag] = useState(false);
    const [logOpen, setLogOpen] = useOpen("log", false);
    const [chartOpen, setChartOpen] = useOpen("chart", true);
    const [rMode, setRModeState] = useState(() => { try { const v = localStorage.getItem("rMode"); return v === "trip" ? "trip" : "daily"; } catch { return "daily"; } });
    const setRMode = (m) => { setRModeState(m); try { localStorage.setItem("rMode", m); } catch {} };
    const [range, setRangeState] = useState(() => { try { const v = JSON.parse(localStorage.getItem("rRange") || "null"); return v && /^\d{4}-\d{2}-\d{2}$/.test(v.from) && /^\d{4}-\d{2}-\d{2}$/.test(v.to) ? v : null; } catch { return null; } });
    const setRange = (v) => { setRangeState(v); try { localStorage.setItem("rRange", JSON.stringify(v)); } catch {} };
    const [, setTick] = useState(0);

    // Long-lived handles that async callbacks read without re-subscribing.
    const R = useRef({ db: null, assets: null, sample: null, img: null, dict: null, dictTarget: null, chain: Promise.resolve(), saveChain: Promise.resolve(), qid: 0 }).current;
    R.receipts = receipts; R.issues = issues; R.days = days; R.trip = trip; R.lastPayer = lastPayer;
    const say = (text, action) => { setToast({ text, action, key: Date.now() }); buzz(); };

    const setTab = (k) => { setTabState(k); try { localStorage.setItem("tab", k); } catch {} };

    // ---------- data ----------
    // The first trip ("main") lives at the root (config/trip, receipts, days, issues) so its data never had to move;
    // every later trip gets its own branch: trips/{id} holds its settings, trips/{id}/receipts|days|issues its records.
    const base = tripId === "main" ? "" : `trips/${tripId}/`;
    R.col = (n) => R.db.collection(base + n);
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
          room.on("intake.saved", (m) => { if (!m.isMe) say(`${String(m.data?.who || "팀원").slice(0, 20)}님이 영수증을 넣었습니다 · ${String(m.data?.what || "").slice(0, 60)}`); });
          room.onPeers(({ peers }) => setTeam(peers.filter((p) => !p.isMe && Number(p.presence?.intake) > 0).map((p) => ({ peer: p.peer, who: String(p.presence.who || "팀원").slice(0, 20), n: Math.min(999, Number(p.presence.intake)) }))));
        }).catch(() => {});
        R.assets = await window.claude?.use?.("assets");
        R.sample = await window.claude?.use?.("sample");
        const lim = R.sample ? await R.sample.limits().catch(() => null) : null;
        R.img = lim && lim.images ? lim.images : null;
        if (!R.img) setBanner("이 화면에서는 자동 분석을 쓸 수 없습니다. 올린 영수증은 직접 입력으로 이어집니다.");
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
            next.set(d.id, { date: String(x.date || ""), time: String(x.time || ""), category: CATS.includes(x.category) ? x.category : "기타", purpose: PURPOSES.includes(x.purpose) ? x.purpose : "", vendor: String(x.vendor || ""), cents: Math.round(Number(x.cents) || 0), note: String(x.note || ""), payer: String(x.payer || ""), fileId: x.fileId ? String(x.fileId) : "", fileType: String(x.fileType || ""), fileHash: typeof x.fileHash === "string" ? x.fileHash : "",
              origId: x.origId ? String(x.origId) : "", origType: String(x.origType || ""), origArchived: x.origArchived === true, archivedAt: String(x.archivedAt || ""),
              gmailUrl: /^https:\/\/mail\.google\.com\//.test(String(x.gmailUrl || "")) ? String(x.gmailUrl) : "", gmailThread: String(x.gmailThread || ""), gmailAt: String(x.gmailAt || ""), createdAt: x.createdAt || "", source: x.source || "", gmailId: x.gmailId ? String(x.gmailId) : "" });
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
            if (hasStr(x.start)) v.start = x.start;
            if (hasStr(x.end)) v.end = x.end;
            if (Number.isFinite(Number(x.collect)) && x.collect !== "" && x.collect != null) v.collect = Math.max(0, Math.round(Number(x.collect)));
            if (Array.isArray(x.collectLog)) v.collectLog = x.collectLog.filter((c) => c && /^\d{2}:\d{2}$/.test(c.t) && Number.isFinite(Number(c.m))).map((c) => ({ t: c.t, m: Math.max(0, Math.round(Number(c.m))) }));
            if (Array.isArray(x.breakPlan)) v.breakPlan = normPlan(x.breakPlan);
            if (Array.isArray(x.notes)) v.notes = normNotes(x.notes);
            if (Array.isArray(x.breaks)) v.breaks = x.breaks.filter((b) => b && /^\d{2}:\d{2}$/.test(b.s)).map((b) => ({ s: b.s, e: /^\d{2}:\d{2}$/.test(b.e || "") ? b.e : "" }));
            // 수정 기록: what changed, when, and the reason given for a late entry.
            if (Array.isArray(x.edits)) v.edits = x.edits.filter((e) => e && e.what).slice(-30).map((e) => ({ at: String(e.at || ""), what: String(e.what).slice(0, 120), ...(e.reason ? { reason: String(e.reason).slice(0, 200) } : {}), ...(e.late ? { late: true } : {}) }));
            next.set(d.id, v);
          }
          R.days = next; setDays(next);
        }),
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
            const blocking = x.blocking !== false; // 작업이 멈춘 이슈만 이슈 시간으로 셉니다 (기본: 멈춤) // made before issues had an end: the team closed these without a time
            next.set(d.id, { date, time: /^\d{2}:\d{2}$/.test(time) ? time : "", endDate, endTime, legacyDone, blocking, kind: String(x.kind || "기타").slice(0, 20), text: String(x.text || ""), fileId: x.fileId ? String(x.fileId) : "", fileType: String(x.fileType || ""), createdAt: String(x.createdAt || ""),
              updates: Array.isArray(x.updates) ? x.updates.filter((u) => u && u.text).map((u) => ({ date: String(u.date || date), time: String(u.time || ""), text: String(u.text) })) : [] });
          }
          setIssues(next);
        }),
        db.collection(base + "reports").onSnapshot((qs) => {
          const next = new Map();
          for (const d of qs.docs) { const x = d.data() || {}; next.set(d.id, { text: String(x.text || ""), notes: String(x.notes || ""), source: String(x.source || "edited"), base: String(x.base || ""), claudeText: String(x.claudeText || "") }); }
          setReports(next);
        }),
      ];
      return () => { clearTimeout(timer); subs.forEach((u) => typeof u === "function" && u()); };
    }, [dbReady, tripId]);

    useEffect(() => { const id = setInterval(() => { if (document.visibilityState === "visible") setTick((x) => x + 1); }, 60000); return () => clearInterval(id); }, []);
    useEffect(() => {
      const on = () => setOnline(true), off = () => setOnline(false);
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
    // A receipt that a 특이사항 explains carries its text (flag) wherever it is listed.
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
        return { d, type: dw.type, m: dw.worked ?? (d === t && (dw.state === "working" || dw.state === "break") ? liveWork(dw) : null), today: d === t, sel: d === day, has: dates.includes(d) };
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
    const minuteNow = Math.floor(Date.now() / 60000);
    // Collection stats for every day that has work or a collection total (today keeps counting while at work).
    const cRows = useMemo(() => dates.map((d) => dayStats(d, workOf(rDays.get(d) || [], days.get(d), trip, d), issueList, days.get(d)?.collect, days.get(d)?.collectLog))
      .filter((r) => r.work != null || r.collect != null), [dates, rDays, days, trip, issueList, minuteNow]);
    const daySt = dayStats(day, w, issueList, days.get(day)?.collect, days.get(day)?.collectLog);
    const todaySt = day === t ? daySt : dayStats(t, workOf(rDays.get(t) || [], days.get(t), trip, t), issueList, days.get(t)?.collect, days.get(t)?.collectLog);
    const goal = goalPlan({ trip, cRows, todaySt, w: day === t ? w : workOf(rDays.get(t) || [], days.get(t), trip, t), days, today: t, nowM: new Date().getHours() * 60 + new Date().getMinutes() });
    const st = useMemo(() => ({ ...tripStats(rDays, iDays, days, trip, dates), cRows }), [rDays, iDays, days, trip, dates, cRows]);
    const inRange = (d) => !range || (d >= range.from && d <= range.to);
    const stR = useMemo(() => range ? { ...tripStats(rDays, iDays, days, trip, dates.filter(inRange)), cRows: cRows.filter((r) => inRange(r.d)) } : st, [st, range]);
    const dayN = dates[0] && dates[0] <= t ? Math.round((Date.parse(t) - Date.parse(dates[0])) / 864e5) + 1 : 0;

    // ---------- writes ----------
    // 휴게 예약 바꾸기: "today" → this day only; "keep" → from this day on (earlier days keep the plan they had).
    const savePlan = async (date, list, scope) => {
      if (scope === "today") { saveDay(date, { breakPlan: list }); say(list.length ? `${dayLabel(date)}만 휴게 예약: ${planText(list)}` : `${dayLabel(date)}은 휴게 예약 없이`); return; }
      const plans = [...trip.breakPlans.filter((p) => p.from < date), { from: date, list }];
      await R.cfgRef().update({ breakPlans: plans });
      if (Array.isArray(days.get(date)?.breakPlan)) saveDay(date, { breakPlan: null });
      say(list.length ? `휴게 예약 ${planText(list)} · ${dayLabel(date)}부터 계속` : `휴게 예약을 껐습니다 · ${dayLabel(date)}부터`);
    };
    const saveDay = (date, patch) => {
      const db = R.db;
      if (!db) { setBanner("저장소에 연결되지 않았습니다."); return Promise.resolve(false); }
      const next = { ...(R.days.get(date) || {}), ...patch, updatedAt: new Date().toISOString() };
      R.days = new Map(R.days).set(date, next);
      setDays(R.days);
      R.saveChain = R.saveChain.then(() => R.col("days").doc(date).set(next)).then(() => true)
        .catch((e) => { setBanner("저장하지 못했습니다: " + (e?.message || "")); return false; });
      return R.saveChain;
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
      const payer = R.trip.members.includes(R.lastPayer) ? R.lastPayer : "";
      const { box, ...rest } = r;
      const data = { ...rest, payer, source: rest.source || "auto", createdAt: now, updatedAt: now };
      if (r.category === "교통" && !r.purpose) { const dd = R.days.get(r.date), p = ridePurpose(r, [...(dd?.breaks || []), ...planFor(r.date, R.trip, dd)]); if (p) data.purpose = p; }
      const f = stored?.fileId ? stored : stored ? { fileId: stored.id, fileType: stored.contentType } : null;
      if (f) Object.assign(data, f);
      const ref = await R.col("receipts").add(data);
      markFresh(ref.id); setSel(r.date);
      return ref.id;
    }
    function showSaved(qid, r, id) {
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
        receipts: () => R.receipts, room: () => R.room, me: () => R.holder, who: () => R.lastPayer || "", save: (r, u) => R.saveAuto(r, u), mcp: () => R.mcp, qdoc: (id) => R.col("mailq").doc(id),
        supersede: (id, patch) => R.col("receipts").doc(id).update({ ...patch, updatedAt: new Date().toISOString() }),
        linkMail: (id, gmailId, url) => R.col("receipts").doc(id).update({ gmailId, ...(url ? { gmailUrl: url } : {}), updatedAt: new Date().toISOString() }),
        relink: (id, up) => R.col("receipts").doc(id).update({ origId: up.id, origType: up.contentType, origArchived: false, updatedAt: new Date().toISOString() }) });
      R.bus.on("*", (m) => R.onIntake?.(m));
    }
    // 메일 스케줄러 (src/expense/mailwatch.js): while this trip has 자동 가져오기 on, new receipt mails go to the intake.
    // Producer: this viewer's own Gmail → the central queue. Consumer: the central queue → the ledger (below).
    R.mailSeen = R.mailSeen || new Set();
    const mailQ = mailQuery("uber", dates);
    useEffect(() => {
      if (!dbReady || !loaded || !trip.mailAuto || !caps.mail || !caps.sample) return;
      return startMailWatch({ mcp: R.mcp, query: mailQ, onError: () => {}, onRows: async (rows) => {
        if (!rows.length) return;
        const ledgerIds = new Set([...R.receipts.values()].map((x) => x.gmailId).filter(Boolean));
        const fresh = newMails(rows, { ledgerIds, queuedIds: new Set((R.mailq || new Map()).keys()), seen: R.mailSeen });
        for (const m of fresh) R.mailSeen.add(m.id);
        if (fresh.length) R.intake.submitMails(fresh);
      } });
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
    R.onIntake = (m) => {
      const b = m.batch ? R.batches.get(m.batch) : null, qid = R.jobQ.get(m.job);
      const close = { label: "닫기", variant: "ghost", onClick: () => qDel(qid) };
      switch (m.type) {
        case "batch": R.batches.set(m.batch, batchOf(m.total)); break;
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
          const { receipt: r, upload, dup, file } = m;
          // Skipping removes the file just uploaded, so no orphan is left in storage.
          const done = () => { b?.skips.delete(qid); b?.bump(); };
          const skip = () => { if (upload) R.assets?.delete(upload.id).catch(() => {}); qDel(qid); done(); };
          if (b) { b.skips.set(qid, skip); b.dup++; b.done++; b.bump(); }
          qSet(qid, { kind: "dup", head: "이미 있는 영수증 같습니다", sub: `${r.vendor} ${money(r.cents)} · ${describe(r)} · 있는 것: ${dup.time || "시각 없음"} ${dup.vendor}`, actions: [
            { label: "건너뛰기", variant: "ghost", onClick: skip },
            { label: "그래도 추가", onClick: async () => { try { const st = upload && file ? await storeReceiptFile(R.assets, file, { box: r.box, original: upload }).catch(() => upload) : upload; showSaved(qid, r, await saveAuto(r, st)); if (b) { b.dup--; b.saved++; } done(); } catch (e) { qSet(qid, { kind: "err", head: "저장하지 못했습니다", sub: e?.message || "", actions: [] }); } } },
          ] });
          break;
        }
        case "saved": showSaved(qid, m.receipt, m.id); b?.bump("saved"); break;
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
          const upload = m.upload;
          qSet(qid, { kind: "err", head: "자동으로 읽지 못했습니다", sub: errText(m.error) + " · " + m.name, actions: [
            close, { label: "직접 입력", onClick: () => openReceipt(null, upload ? { fileId: upload.id, fileType: upload.contentType } : null) },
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
      const payer = R.trip.members.includes(R.lastPayer) ? R.lastPayer : "";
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
    useEffect(() => { stripRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: "center", block: "nearest" }); }, [day, dates.length]);

    // One tap on 해결: the issue ends now; the toast offers 되돌리기.
    const issueAct = {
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
      db: () => R.db, col: (n) => R.col(n), cfgRef: () => R.cfgRef(), tripId, trips, setTripId, assets: () => R.assets, receipt: (id) => R.receipts.get(id), issue: (id) => R.issues.get(id),
      hasAssets: caps.assets, hasDict: caps.dict, micOn, mic, stopMic,
      saved: (id, date) => { markFresh(id); setSel(date); },
      issueSaved: (date) => setSel(date),
      toast: say, members: trip.members, lastPayer: () => (trip.members.includes(lastPayer) ? lastPayer : ""), setLastPayer,
      vendors: [...new Set([...receipts.values()].map((r) => r.vendor).filter((v) => v && v !== "업체 미확인"))].sort(),
    };
    const closeSheet = () => setSheet(null);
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
      saveDay(sd, patch); setSel(sd);
      if (k === "start") { const prev = days.get(sd)?.start; say(clockMsg(patch, tw), () => saveDay(sd, { start: prev ?? "" })); return; }
      say(clockMsg(patch, tw));
    };
    const goDay = (d) => { setSel(d); window.scrollTo({ top: 0, behavior: "smooth" }); };

    // Swipe left/right on the page body to move between days (ignored on inputs, the date strip and wide tables).
    const sw = useRef(null);
    const swStart = (e) => {
      if (e.touches.length !== 1 || e.target.closest("input,textarea,select,.no-swipe,[role=dialog]")) { sw.current = null; return; }
      sw.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const swEnd = (e) => {
      const s0 = sw.current; sw.current = null; if (!s0) return;
      const dx = e.changedTouches[0].clientX - s0.x, dy = e.changedTouches[0].clientY - s0.y;
      if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
      const i = dates.indexOf(day) + (dx < 0 ? 1 : -1);
      if (i >= 0 && i < dates.length) { setSel(dates[i]); buzz(); }
    };
    const focusLog = () => { setLogOpen(true); setTimeout(() => { const el = document.getElementById("logText"); el?.scrollIntoView({ block: "center", behavior: "smooth" }); el?.focus({ preventScroll: true }); }, 60); };

    // ---------- render ----------
    const TITLES = { day: day === t ? "오늘" : short(day), act: "활동", money: "경비", analysis: "분석", report: "보고" };
    const openWork = () => setSheet({ type: "work", key: Date.now() });
    const tw = day === shiftDay ? w : workOf(rDays.get(shiftDay) || [], days.get(shiftDay), trip, shiftDay); // the dock is about the running shift
    const goTab = (k) => { setTab(k); window.scrollTo({ top: 0 }); };
    const openChange = (c) => setSheet({ type: "change", key: Date.now(), c, date: day });
    const openNote = (i, refs) => setSheet({ type: "note", key: Date.now(), i: i ?? -1, date: day, refs: refs || [] });
    return html`<${IssueCtx.Provider} value=${issueAct}>
      <a href="#main" className="skip" onClick=${(e) => { e.preventDefault(); const m = document.getElementById("main"); m?.focus(); m?.scrollIntoView(); }}>본문 바로가기</a>
      <div id="shell" className="mx-auto flex min-h-[70vh] max-w-xl flex-col gap-4 pt-2" onTouchStart=${swStart} onTouchEnd=${swEnd}>
        <header className="grid grid-cols-1 gap-3">
          <div className="flex items-center justify-between gap-2">
            <button id="tripName" type="button" aria-haspopup="dialog" onClick=${() => setSheet({ type: "trips", key: Date.now() })}
              className="hit -ml-0.5 inline-flex h-9 min-w-0 max-w-[60%] items-center gap-1 rounded-full bg-card pl-3.5 pr-2.5 text-sm font-semibold hover:bg-accent">
              <span className="truncate">${trip.name}</span><${Icon} n="chevron" size=${15} sw=${2.6} className="rotate-90" /><span className="sr-only">(출장 바꾸기)</span>
            </button>
            <div className="-mr-1 flex shrink-0 items-center gap-0.5">
              <${Button} id="searchBtn" variant="ghost" size="icon" className="rounded-full" aria-label="검색: 이슈·영수증·업무 일지" aria-haspopup="dialog" onClick=${() => setSheet({ type: "search", key: Date.now() })}><${Icon} n="search" size=${21} /><//>
              <${Button} id="helpBtn" variant="ghost" size="icon" className="rounded-full" aria-label="도움말과 화면 설정 (글자 크기·고대비)" aria-haspopup="dialog" onClick=${() => setSheet({ type: "help", key: Date.now() })}><${Icon} n="help" size=${21} /><//>
              <${Button} id="settingsBtn" variant="ghost" size="icon" className="rounded-full" aria-label="출장 설정" aria-haspopup="dialog" onClick=${() => setSheet({ type: "settings", key: Date.now() })}><${Icon} n="settings" size=${21} /><//>
              <button id="addBtn" type="button" aria-label="기록하기: 영수증·이슈·출퇴근" aria-haspopup="dialog" onClick=${() => setSheet({ type: "quick", key: Date.now() })}
                className="hit ml-1 grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground active:scale-95">
                <${Icon} n="plus" size=${21} sw=${2.6} />
                ${queue.some((q) => q.kind === "busy") && html`<span className="absolute inset-0 animate-ping rounded-full bg-brand/40" />`}
              </button>
            </div>
          </div>
          <div>
            <h1 className="text-[2rem] font-extrabold leading-tight tracking-tight">${TITLES[tab]}</h1>
            <p id="tripSub" className="text-sm text-muted-foreground">${[dayLabel(day), dayN ? `${dayN}일차` : ""].filter(Boolean).join(" · ")}</p>
          </div>
          ${tab !== "report" && html`<div className="flex items-center gap-1">
            <${Button} id="prevDay" variant="ghost" size="icon-sm" className="shrink-0 rounded-full" aria-label="이전 날짜" disabled=${dates.indexOf(day) <= 0} onClick=${() => setSel(dates[dates.indexOf(day) - 1])}><${Icon} n="left" size=${18} sw=${2.4} /><//>
            <div className="no-bar no-swipe min-w-0 flex-1 overflow-x-auto" ref=${stripRef}>
              <div id="strip" role="group" aria-label="날짜 선택" className="flex w-max gap-1.5 py-1">
                ${dates.map((d) => {
                  const dl = rDays.get(d) || [], { free } = sums(dl), [cls] = status(free, lim);
                  const ni = (iDays.get(d) || []).length, p = parts(d), on = d === day;
                  return html`<button key=${d} type="button" data-date=${d} aria-pressed=${on} onClick=${() => setSel(d)}
                    aria-label=${`${dayLabel(d)}${d === t ? " 오늘" : ""}${cls === "over" ? ", 한도 초과" : ""}${ni ? `, 이슈 ${ni}건` : ""}`}
                    className=${cn("dchip hit inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm tabular-nums transition-colors", on ? "bg-primary font-bold text-primary-foreground" : "bg-card font-semibold hover:bg-accent")}>
                    ${d === t ? "오늘" : `${p.m}/${p.dd} ${p.wd}`}
                    ${cls === "over" && html`<span aria-hidden="true" className=${cn("h-1.5 w-1.5 rounded-full", on ? "bg-primary-foreground" : "bg-destructive")} />`}
                    ${ni > 0 && html`<span aria-hidden="true" className=${cn("flag", on ? "text-primary-foreground" : "text-warning")}><${Icon} n="flag" size=${12} sw=${2.6} /></span>`}
                  </button>`;
                })}
              </div>
            </div>
            <${Button} id="nextDay" variant="ghost" size="icon-sm" className="shrink-0 rounded-full" aria-label="다음 날짜" disabled=${dates.indexOf(day) >= dates.length - 1} onClick=${() => setSel(dates[dates.indexOf(day) + 1])}><${Icon} n="chevron" size=${18} sw=${2.4} /><//>
            ${day !== t && html`<${Button} id="toToday" variant="secondary" size="sm" className="shrink-0 rounded-full" onClick=${() => goDay(t)}>오늘<//>`}
          </div>`}
        </header>
        <main id="main" tabIndex="-1" className="grid grid-cols-1 gap-5 outline-none">
        ${!online && html`<div id="offline" role="status" className="flex items-center gap-2.5 rounded-2xl bg-card px-4 py-3 text-sm font-medium"><${Icon} n="alert" size=${16} />오프라인입니다. 연결되면 다시 저장해 주세요.</div>`}
        ${banner && html`<div id="banner" role="status" className="flex items-start gap-2.5 rounded-2xl bg-warning/10 px-4 py-3 text-sm font-medium text-warning"><${Icon} n="alert" size=${16} className="mt-0.5" />${banner}</div>`}
        ${team.length > 0 && html`<p id="teamLive" role="status" className="flex items-center gap-2 rounded-xl bg-secondary px-3.5 py-2.5 text-sm"><${Icon} n="loader" size=${16} className="spin" />다른 기기에서 처리 중: ${team.map((t) => `${t.who} ${t.n}장`).join(" · ")}</p>`}
        <div id="queue" aria-live="polite" className=${queue.length ? "grid gap-2" : ""}>${[...queue.filter((q) => q.pin), ...queue.filter((q) => !q.pin)].map((q) => html`<${QueueItem} key=${q.id} q=${q} />`)}</div>

        ${tab === "day" && html`
          <div id="tab-day" className="grid grid-cols-1 gap-5">
            ${missedDay && html`<${MissedCard} date=${missedDay} w=${workOf(rDays.get(missedDay) || [], days.get(missedDay), trip, missedDay)} suggest=${suggestEnd(missedDay)} onFill=${() => openEnd(missedDay, suggestEnd(missedDay))} />`}
            ${!(day === shiftDay && openShift(day, w)) && html`<${WorkSummary} w=${w} isToday=${day === t} date=${day} weekTotal=${week.reduce((a, x) => a + (x.m || 0), 0)} onOpen=${openWork} />`}
            <${GoalCard} g=${goal} onOpen=${() => goTab("analysis")} onSetup=${() => setSheet({ type: "settings", key: Date.now() })} />
            ${day === t && html`<${Shortcuts} onFiles=${enqueue} onIssue=${() => openIssue(null)} onCollect=${() => setSheet({ type: "collect", key: Date.now() })} onInterim=${() => setSheet({ type: "interim", key: Date.now() })} />`}
            ${w.type !== "휴무" && html`<${StatCards} s=${daySt} free=${sums(list).free} lim=${lim} weekTotal=${week.reduce((a, x) => a + (x.m || 0), 0)} std=${w.std}
              onCollect=${() => setSheet({ type: "collect", key: Date.now() })} onChart=${() => goTab("analysis")}
              onIssues=${() => goTab("act")} onMoney=${() => goTab("money")} onWork=${openWork} onInterim=${() => setSheet({ type: "interim", key: Date.now() })} />`}
            <${FlowCard} date=${day} isToday=${day === t} receipts=${list} issues=${dayIssues} carried=${carried} changes=${dayChanges} notes=${dayNotes} lim=${lim} free=${sums(list).free}
              total=${list.reduce((a, r) => a + r.cents, 0)} goal=${goal} cRows=${cRows} onTab=${goTab} />
          </div>`}

        ${tab === "act" && html`
          <div id="tab-act" className="grid grid-cols-1 gap-3">
            <${DayTimeline} receipts=${list} issues=${dayIssues} changes=${dayChanges} onChange=${openChange} notes=${dayNotes} onNote=${openNote} carried=${carried} fresh=${fresh} onReceipt=${(r) => openReceipt(r)} onIssue=${openIssue} />
            <${WorkLog} key=${day} w=${w} onSave=${(patch) => saveDay(day, patch)} mic=${caps.dict ? mic : null} micOn=${micOn} open=${logOpen} setOpen=${setLogOpen}
              onReport=${() => { setRMode("daily"); goTab("report"); }} />
          </div>`}

        ${tab === "money" && html`
          <div id="tab-money" className="grid grid-cols-1 gap-3">
            <${MoneyCard} date=${day} list=${list} trip=${trip} />
            <${DropZone} id="dropMoney" onFiles=${enqueue} />
            <${ReceiptList} list=${list} loaded=${loaded} fresh=${fresh} onOpen=${(r) => openReceipt(r)} onManual=${() => openReceipt(null)} />
          </div>`}

        ${tab === "analysis" && html`<${AnalysisView} g=${goal} trip=${trip} cRows=${cRows} todaySt=${todaySt} daySt=${daySt} tw=${tw} today=${t} day=${day}
          changes=${changeList} issues=${issueList} onDay=${(d) => setSel(d)} onCollect=${() => setSheet({ type: "collect", key: Date.now() })}
          onSettings=${() => setSheet({ type: "settings", key: Date.now() })} onChange=${openChange} onAddChange=${() => openChange(null)} onIssues=${() => goTab("act")} onIssue=${openIssue} />`}

        ${tab === "report" && html`
          <div id="tab-report" className="grid grid-cols-1 gap-3">
            <${Segmented} id="rMode" className="flex" label="보고 종류" value=${rMode === "trip" ? "기간 보고" : "일일 보고"} options=${["일일 보고", "기간 보고"]}
              onChange=${(v) => setRMode(v === "기간 보고" ? "trip" : "daily")} />
            ${rMode !== "trip" ? html`<${DailyReport} date=${day} w=${w} text=${dailyText(day, w, list, dayIssues, trip, daySt, dayChanges)} sampleOk=${caps.sample} sample=${(...a) => R.sample(...a)} ctx=${ctx} saved=${reports.get("d-" + day)}
              onEdit=${() => { goTab("act"); setTimeout(focusLog, 50); }} />` : html`<${ReportView} st=${stR} range=${range} setRange=${setRange} dates=${dates} today=${t} trip=${trip} sampleOk=${caps.sample} sample=${(...a) => R.sample(...a)}
              downloads=${caps.downloads ? R.downloads : null} onDay=${(d) => { setSel(d); goTab("day"); }} onIssue=${openIssue} onSearch=${() => setSheet({ type: "search", key: Date.now(), scope: "이슈" })} ctx=${ctx} savedTrip=${reports.get(range ? `p-${range.from}~${range.to}` : "trip")} sel=${day} />`}
          </div>`}
        </main>
      </div>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">${toast ? toast.text : ""}</div>

      <div id="bottomBar" className="nav fixed inset-x-0 bottom-0 z-40 bg-background shadow-[0_-1px_0_hsl(var(--border)),0_-6px_20px_rgb(0_0_0/0.07)]">
      <${WorkDock} w=${tw} prevDay=${shiftDay !== t} onAct=${clock} onPlan=${() => setSheet({ type: "plan", key: Date.now(), date: shiftDay })} onOpen=${() => { setSel(shiftDay); setSheet({ type: "work", key: Date.now() }); }} />
      <nav id="tabs" aria-label="주요 메뉴">
        <div className="mx-auto grid h-14 max-w-xl grid-cols-5 items-center px-1">
          ${[["day", "오늘", "home"], ["act", "활동", "list"], ["money", "경비", "wallet"], ["analysis", "분석", "chart"], ["report", "보고", "file"]].map(([k, label, icon]) => html`
            <button key=${k} type="button" data-tab=${k} aria-current=${tab === k ? "page" : undefined} onClick=${() => { if (tab === k) window.scrollTo({ top: 0, behavior: "smooth" }); setTab(k); }}
              className=${cn("flex h-full flex-col items-center justify-center gap-1 rounded-lg text-xs transition-colors", tab === k ? "font-bold text-foreground" : "font-medium text-muted-foreground")}>
              <${Icon} n=${icon} size=${22} sw=${tab === k ? 2.5 : 1.8} />${label}</button>`)}
        </div>
      </nav>
      </div>

      ${toast && html`<${Toast} t=${toast} onDone=${() => setToast(null)} />`}

      ${drag && html`<div id="dropOverlay" className="pointer-events-none fixed inset-0 z-[60] grid place-content-center gap-1 border-2 border-dashed border-brand bg-brand/10 text-center text-base font-semibold text-brand"><span>${typeof drag === "number" && drag > 1 ? `${drag}개를 놓으면` : "놓으면"} 영수증을 분석합니다</span><span className="text-sm font-medium">이미 올린 파일은 건너뜁니다</span></div>`}

      ${sheet?.type === "receipt" && html`<${ReceiptSheet} key=${sheet.key} init=${sheet} ctx=${ctx} onClose=${closeSheet} />`}
      ${sheet?.type === "issue" && html`<${IssueSheet} key=${sheet.key} init=${sheet} ctx=${ctx} onClose=${closeSheet} />`}
      ${sheet?.type === "quick" && html`<${QuickSheet} key=${sheet.key} onClose=${closeSheet} onFiles=${enqueue} onIssue=${() => openIssue(null)} onChange=${() => openChange(null)} onNote=${() => openNote(null)} onManual=${() => openReceipt(null)}
        onMail=${caps.mail && caps.sample ? () => setSheet({ type: "mail", key: Date.now() }) : null}
        isToday=${true} w=${tw} onClock=${clock} hasSample=${caps.sample} />`}
      ${sheet?.type === "mail" && html`<${GmailSheet} key=${sheet.key} mcp=${R.mcp} sample=${R.sample} dates=${dates} receipts=${receipts} onSave=${saveMail} onClose=${closeSheet} />`}
      ${sheet?.type === "note" && html`<${NoteSheet} key=${sheet.key} date=${sheet.date} i=${sheet.i} refs=${sheet.refs} notes=${normNotes(days.get(sheet.date)?.notes)} receipts=${rDays.get(sheet.date) || []}
        onSave=${(notes, msg) => { saveDay(sheet.date, { notes }); say(msg); }} onClose=${closeSheet} />`}
      ${sheet?.type === "change" && html`<${ChangeSheet} key=${sheet.key} init=${sheet} scenarios=${[...new Set(changeList.map((c) => c.scenario).filter(Boolean))]} ctx=${ctx} onClose=${closeSheet} />`}
      ${sheet?.type === "plan" && html`<${PlanSheet} key=${sheet.key} date=${sheet.date} w=${workOf(rDays.get(sheet.date) || [], days.get(sheet.date), trip, sheet.date)}
        own=${Array.isArray(days.get(sheet.date)?.breakPlan)} onSave=${(list, scope) => savePlan(sheet.date, list, scope)} onClose=${() => setSheet(null)} />`}
      ${sheet?.type === "end" && html`<${EndSheet} key=${sheet.key} date=${sheet.date} isToday=${sheet.date === shiftDay} doc=${days.get(sheet.date)} list=${rDays.get(sheet.date) || []} trip=${trip}
        weekOther=${weekOther(sheet.date)} suggest=${sheet.suggest} onClose=${closeSheet}
        onSave=${async (patch) => { const ok = await saveDay(sheet.date, patch); if (ok) { setSel(sheet.date); say(`퇴근 ${patch.end} 기록했습니다 · 근무 확정`); } return ok; }} />`}
      ${sheet?.type === "trips" && html`<${TripsSheet} key=${sheet.key} trip=${trip} ctx=${ctx} onClose=${closeSheet} />`}
      ${sheet?.type === "settings" && html`<${SettingsSheet} key=${sheet.key} trip=${trip} ctx=${ctx} onClose=${closeSheet} />`}
      ${sheet?.type === "help" && html`<${HelpSheet} key=${sheet.key} onClose=${closeSheet} />`}
      ${sheet?.type === "interim" && html`<${InterimSheet} key=${sheet.key} date=${t} sampleOk=${caps.sample} sample=${(...a) => R.sample(...a)} ctx=${ctx} saved=${reports.get("i-" + t)} onClose=${closeSheet}
        build=${(at, scope) => interimText({ date: t, at, w: workOf(rDays.get(t) || [], days.get(t), trip, t), cs: todaySt, dayIssues: iDays.get(t) || [], allIssues: issueList, trip, scope, goal })} />`}
      ${sheet?.type === "work" && html`<${Sheet} key=${sheet.key} id="workSheet" title=${day === t ? "오늘 근무 기록" : `${short(day)} 근무 기록`} desc="출근·휴게·퇴근을 눌러 고칩니다" onClose=${closeSheet}>
        <div className="-mx-5 -mt-1"><${WorkCard} inSheet onPlan=${() => setSheet({ type: "plan", key: Date.now(), date: day })} date=${day} isToday=${day === t} w=${w} trip=${trip} week=${week} onDay=${(d) => setSel(d)}
          onType=${(type) => saveDay(day, { type })} onPatch=${(patch) => { saveDay(day, patch); if (day === t) say(clockMsg(patch, w)); }}
          onReset=${() => saveDay(day, { start: null, end: null })} onFocusLog=${() => { closeSheet(); goTab("act"); setTimeout(focusLog, 80); }} /></div>
        ${w.start && !w.end && day !== shiftDay && html`<${Button} id="wsFillEnd" onClick=${() => openEnd(day, suggestEnd(day))}>퇴근 넣기 (근무 확정)<//>`}
        ${(days.get(day)?.edits || []).length > 0 && html`<${SheetSection} id="editsT" title="수정 기록" hint="늦게 넣은 기록과 이유">
          <ul id="editsList" className="grid gap-2 text-sm">${days.get(day).edits.slice().reverse().map((x, i) => html`<li key=${i} className="rounded-xl bg-card px-3.5 py-2.5">
            <span className="font-semibold">${x.what}</span>${x.late && html`<span className="text-muted-foreground"> · 늦게 입력</span>`}
            <span className="block text-xs text-muted-foreground tabular-nums">${mailWhen(x.at)}에 기록${x.reason ? ` · 이유: ${x.reason}` : ""}</span></li>`)}</ul>
        <//>`}
      <//>`}
      ${sheet?.type === "collect" && html`<${CollectSheet} key=${sheet.key} date=${day} w=${w} issues=${issueList} log=${days.get(day)?.collectLog} legacy=${days.get(day)?.collect ?? null}
        onSave=${(log, text) => { const cp = checkpoints(day, w, issueList, log); saveDay(day, { collectLog: log, collect: cp.length ? cp[cp.length - 1].m : null }); say(text); }} onClose=${closeSheet} />`}
      ${sheet?.type === "search" && html`<${SearchSheet} key=${sheet.key} init=${sheet} ctx=${ctx} receipts=${receipts} issues=${issues} days=${days} onClose=${closeSheet}
        onDay=${(d) => { setSel(d); goTab("act"); }} />`}
    <//>`;
  }
