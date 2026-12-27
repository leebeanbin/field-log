  // 팀과 권한: who this person is here and what each role does. Roles are given in claude.ai's Share menu (the page
  // cannot invite or change anyone); this screen only explains and follows them.
  function TeamRoles({ ctx }) {
    const R2 = [["팀장", "주인·편집자", "출장 설정과 목표 · 보고(일일·기간·용역·현장 문서) · 누구의 기록이든 고치고 지우기"],
      ["팀원", "기여자", "영수증·이슈·현장 메모·수집 확인·출퇴근 넣기 · 자기가 넣은 기록 고치고 지우기 · 다른 사람 이슈엔 진행 메모만"]];
    return html`<div id="teamRoles" className="col-span-2 grid gap-3 text-sm">
      <p id="myRole" className="rounded-xl bg-tonal px-4 py-3 text-tonal-foreground"><b className="font-bold">${ctx.meName || "나"}</b> · 이 장부에서 <b className="font-bold">${ctx.lead ? "팀장" : "팀원"}</b>입니다</p>
      <dl className="grid gap-2">${R2.map(([k, role, can]) => html`<div key=${k} className=${cn("grid gap-0.5 rounded-xl px-4 py-3", (ctx.lead ? "팀장" : "팀원") === k ? "bg-card ring-1 ring-primary/30" : "bg-card")}>
        <dt className="font-semibold">${k} <span className="text-xs font-normal text-muted-foreground">claude.ai 공유 권한 ${role}</span></dt><dd className="text-muted-foreground">${can}</dd></div>`)}</dl>
      ${ctx.lead ? html`<p className="text-xs leading-5 text-muted-foreground">초대는 claude.ai에서 이 장부를 연 화면의 <b className="font-semibold text-foreground">공유</b> 메뉴에서 합니다. 함께 기록할 사람은 <b className="font-semibold text-foreground">기여자</b>, 함께 관리할 사람은 <b className="font-semibold text-foreground">편집자</b>로 넣어 주세요. 기록마다 누가 넣었는지 남고, 팀원이 남의 기록을 고치는 것은 이 화면에서 막습니다(첫 출장의 설정과 보고서·양식은 서버도 팀장만 받습니다. 두 번째 출장부터는 이 화면에서만 막습니다).</p>`
        : html`<p className="text-xs leading-5 text-muted-foreground">출장 설정·목표·보고서는 팀장이 맡습니다. 바꿀 것이 있으면 팀장에게 말해 주세요.</p>`}
    </div>`;
  }

  function SettingsSheet({ trip, onClose, ctx }) {
    const [f, setF] = useState({ name: trip.name, people: String(trip.people), per: String(trip.perPerson), std: String(trip.stdHours), brk: String(trip.breakMin),
      members: trip.members.join(", "), currency: trip.currency, rate: trip.homeRate ? String(trip.homeRate) : "", limitCats: trip.limitCats, autoClock: trip.autoClock, mailAuto: trip.mailAuto, trust: (trip.mailTrust || []).join(", "), rp: { ...(trip.report || {}) }, kinds: trip.issueKinds.join(", "),
      goalH: trip.goalHours ? String(trip.goalHours) : "", goalDate: trip.goalDate || "", goalWeekends: trip.goalWeekends !== false,
      prior: trip.goalPrior ? `${Math.floor(trip.goalPrior / 60)}:${pad2(trip.goalPrior % 60)}` : "", priorNote: trip.goalPriorNote || "",
      goalEnd: trip.goalEndTime || "", goalOff: trip.goalOff || [], offPick: "" });
    const [msg, setMsg] = useState(["", ""]);
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    const [bad, setBad] = useState([]);
    const inv = (k) => bad.includes(k) ? { "aria-invalid": "true", "aria-describedby": "setMsg" } : {};
    const toggleCat = (c) => setF({ ...f, limitCats: f.limitCats.includes(c) ? f.limitCats.filter((x) => x !== c) : CATS.filter((x) => x === c || f.limitCats.includes(x)) });
    const split = (v) => [...new Set(v.split(/[,，\n]/).map((x) => x.trim()).filter(Boolean))];
    const save = async () => {
      const people = parseInt(f.people, 10), per = parseFloat(f.per || "0"), std = parseFloat(f.std), brk = parseInt(f.brk, 10), rate = parseFloat(f.rate || "0"), goalH = parseFloat(f.goalH || "0");
      // "23:11" or "23" (hours) or "23.5"
      const pm = /^\s*(\d+)\s*[:시]\s*(\d{1,2})?\s*분?\s*$/.exec(f.prior || ""), prior = !f.prior.trim() ? 0 : pm ? Number(pm[1]) * 60 + Number(pm[2] || 0) : Math.round(parseFloat(f.prior) * 60);
      const miss = [!(people >= 1) && ["setPeople", "인원(1 이상)"], !(per >= 0) && ["setPer", "인당 하루 한도(0 이상)"], !(rate >= 0) && ["setRate", "원화 환율(0 이상)"],
        !(std > 0) && ["setStd", "기준 근무(0보다 크게)"], !(brk >= 0) && ["setBreak", "기본 휴게(0 이상)"], !(goalH >= 0) && ["setGoalH", "목표 수집 시간(0 이상)"], !(prior >= 0) && ["setPrior", "이전에 모은 시간(예: 23:11)"]].filter(Boolean);
      setBad(miss.map((m) => m[0]));
      if (miss.length) { setMsg([`${miss.map((m) => m[1]).join(", ")}을 숫자로 넣어 주세요.`, "err"]); document.getElementById(miss[0][0])?.focus(); return; }
      if (!ctx.db()) { setMsg(["저장소에 연결되지 않았습니다.", "err"]); return; }
      const t = { ...trip, name: f.name.trim() || "출장 경비 장부", people, perPerson: per, stdHours: std, breakMin: brk, members: split(f.members).slice(0, 12),
        currency: f.currency, homeRate: f.currency === "KRW" ? 0 : rate, limitCats: f.limitCats, autoClock: f.autoClock, mailAuto: f.mailAuto, mailTrust: normTrust(split(f.trust)), report: normReport(f.rp), issueKinds: split(f.kinds).slice(0, 12).length ? split(f.kinds).slice(0, 12) : ISSUES_DEFAULT,
        goalHours: goalH, goalDate: f.goalDate, goalWeekends: f.goalWeekends, goalPrior: prior, goalPriorNote: f.priorNote.trim(), goalEndTime: f.goalEnd, goalOff: f.goalOff };
      try { await ctx.cfgRef().set(tripDoc(t)); onClose(); ctx.toast("설정을 저장했습니다"); }
      catch (e) { setMsg([saveErr(e), "err"]); }
    };
    const curSym = (c) => { try { return new Intl.NumberFormat("en-US", { style: "currency", currency: c, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((x) => x.type === "currency").value; } catch { return c; } };
    if (!ctx.lead) return html`<${Sheet} id="setSheet" onClose=${onClose} title="설정" desc="이 기기 화면은 바로 바뀝니다.">
      <div className="grid grid-cols-2 gap-x-3 gap-y-6">
        <${Section} anchor="setSecTeam" title="나와 팀"><${TeamRoles} ctx=${ctx} /><//>
        <div className="col-span-2 h-px bg-border" aria-hidden="true" />
        <${DisplayPrefs} />
      </div><//>`;
    return html`
      <${Sheet} id="setSheet" onClose=${onClose} title="출장 설정" desc="팀 설정은 [저장]을 눌러야 바뀌고, [취소]하면 그대로입니다. 이 기기 화면은 바로 바뀝니다."
        footer=${html`<${SheetFoot} onCancel=${onClose} primary=${html`<${Button} id="setSave" size="lg" className="min-w-[6rem]" onClick=${save}>저장<//>`} />`}>
        ${/* One list of sections with a jump row on top, so nothing is hunted for by scrolling (critique F18/F23). */""}
        <nav id="setJump" aria-label="설정 바로 가기" className="no-swipe no-bar fade-x -mx-4 -mt-2 mb-4 flex shrink-0 gap-2 overflow-x-auto px-4 py-1 pr-6">
          ${[["setSecBase", "기본"], ["setSecTeam", "팀"], ["setSecMoney", "경비"], ["setSecGoal", "수집 목표"], ["setSecWork", "근무"], ["setSecMail", "메일"], ["setSecReport", "보고서"], ["setSecIssue", "이슈"], ["setSecStore", "저장 공간"], ["setSecDisplay", "이 기기 화면"]].map(([to, label]) => html`
            <button key=${to} type="button" onClick=${() => document.getElementById(to)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
              className="hit inline-flex h-8 shrink-0 items-center rounded-full bg-secondary px-3 text-xs font-medium text-secondary-foreground hover:bg-accent">${label}</button>`)}
        </nav>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6">
          <${Section} anchor="setSecBase" title="기본" desc="여기부터 팀 전체에 적용됩니다">
            <${Field} className="col-span-2" label="출장 이름" htmlFor="setName"><${Input} id="setName" maxLength="40" value=${f.name} onChange=${set("name")} /><//>
            <${Field} label="인원" htmlFor="setPeople"><${Input} id="setPeople" ...${inv("setPeople")} type="number" min="1" step="1" inputMode="numeric" value=${f.people} onChange=${set("people")} /><//>
            <${Field} label="통화" htmlFor="setCur">
              <select id="setCur" value=${f.currency} onChange=${set("currency")} className=${cn(FIELD, "h-11 py-1")}>${CURRENCIES.map((c) => html`<option key=${c} value=${c}>${c} (${curSym(c)})</option>`)}</select><//>
            <${Field} className="col-span-2" label="팀원 이름 (선택, 쉼표로 구분)" htmlFor="setMembers"><${Input} id="setMembers" maxLength="200" autoComplete="off" placeholder="예: 홍길동, 김철수, 이영희" value=${f.members} onChange=${set("members")} /><//>
          <//>
          <${Section} anchor="setSecTeam" title="팀과 권한"><${TeamRoles} ctx=${ctx} /><//>
          <${Section} anchor="setSecMoney" title="경비 규정">
            <${Field} label=${`인당 하루 한도 (${f.currency})`} htmlFor="setPer"><${Input} id="setPer" ...${inv("setPer")} type="number" min="0" step="1" inputMode="decimal" placeholder="0 = 한도 없음" value=${f.per} onChange=${set("per")} /><//>
            ${f.currency !== "KRW" ? html`<${Field} label=${`원화 환율 (1 ${f.currency} = ?원)`} htmlFor="setRate"><${Input} id="setRate" ...${inv("setRate")} type="number" min="0" step="0.01" inputMode="decimal" placeholder="선택" value=${f.rate} onChange=${set("rate")} /><//>` : html`<span />`}
            <div className="col-span-2 grid gap-2">
              <span id="setCatsL" className="text-sm font-medium">하루 한도에 넣을 항목 <span className="font-normal text-muted-foreground">(나머지는 한도 밖 경비)</span></span>
              <${Chips} id="setCats" label="하루 한도에 넣을 항목" multi value=${f.limitCats} options=${CATS} onChange=${toggleCat} />
            </div>
            <p className="col-span-2 text-sm text-muted-foreground">팀 하루 한도 ${(parseFloat(f.per) || 0) > 0 ? new Intl.NumberFormat("en-US", { style: "currency", currency: f.currency, currencyDisplay: "narrowSymbol" }).format((parseInt(f.people, 10) || 0) * (parseFloat(f.per) || 0)) : "없음"}</p>
          <//>
          <${Section} anchor="setSecGoal" title="수집 목표">
            <${Field} label="목표 수집 (시간)" htmlFor="setGoalH"><${Input} id="setGoalH" ...${inv("setGoalH")} type="number" min="0" step="1" inputMode="decimal" placeholder="예: 80" value=${f.goalH} onChange=${set("goalH")} /><//>
            <${Field} label="마감일" htmlFor="setGoalDate"><${Input} id="setGoalDate" type="date" value=${f.goalDate} onChange=${set("goalDate")} /><//>
            <${Field} label="마감 시각" htmlFor="setGoalEnd"><${TimeField} id="setGoalEnd" label="마감일 수집 마감 시각" value=${f.goalEnd} onChange=${(v) => setF({ ...f, goalEnd: v })} presets=${["12:00", "15:00", "17:00", "18:00", "20:00"]} /><//>
            <div className="col-span-2 grid gap-2">
              <label htmlFor="setOffPick" className="text-sm font-semibold">수집 못 하는 날</label>
              <div className="flex gap-2">
                <${Input} id="setOffPick" type="date" value=${f.offPick} onChange=${set("offPick")} />
                <${Button} id="setOffAdd" variant="secondary" size="lg" className="shrink-0" disabled=${!f.offPick} onClick=${() => setF({ ...f, goalOff: [...new Set([...f.goalOff, f.offPick])].sort(), offPick: "" })}>추가<//>
              </div>
              ${f.goalOff.length > 0 && html`<ul id="setOffList" className="flex flex-wrap gap-2">${f.goalOff.map((d) => html`<li key=${d}>
                <button type="button" aria-label=${`${dayLabel(d)} 빼기`} onClick=${() => setF({ ...f, goalOff: f.goalOff.filter((x) => x !== d) })}
                  className="hit inline-flex h-9 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold hover:bg-accent">${short(d)}<${Icon} n="x" size=${14} /></button></li>`)}</ul>`}
            </div>
            <${Field} label="이전 수집 (이 출장 전에 모은 시간)" htmlFor="setPrior"><${Input} id="setPrior" ...${inv("setPrior")} inputMode="numeric" autoComplete="off" placeholder="예: 23:11" value=${f.prior} onChange=${set("prior")} /><//>
            <${Field} label="이전 기간 메모" htmlFor="setPriorNote"><${Input} id="setPriorNote" maxLength="40" autoComplete="off" placeholder="예: ~12/15" value=${f.priorNote} onChange=${set("priorNote")} /><//>
            <${SwitchRow} className="col-span-2" id="setGoalWeekends" on=${f.goalWeekends} onChange=${(v) => setF({ ...f, goalWeekends: v })} title="주말에도 수집" />
          <//>
          <${Section} anchor="setSecWork" title="근무">
            <${Field} label="기준 근무 (시간)" htmlFor="setStd"><${Input} id="setStd" ...${inv("setStd")} type="number" min="1" max="16" step="0.5" inputMode="decimal" value=${f.std} onChange=${set("std")} /><//>
            <${Field} label="자동으로 빼는 휴게 (분)" htmlFor="setBreak"><${Input} id="setBreak" ...${inv("setBreak")} type="number" min="0" max="240" step="5" inputMode="numeric" value=${f.brk} onChange=${set("brk")} /><//>
            <${SwitchRow} className="col-span-2" id="setAuto" on=${f.autoClock} onChange=${(v) => setF({ ...f, autoClock: v })} title="교통 영수증으로 출퇴근 자동 기록" sub="직접 넣은 시간이 우선" />
          <//>
          <${Section} anchor="setSecMail" title="영수증 메일">
            <${SwitchRow} className="col-span-2" id="setMailAuto" on=${f.mailAuto} onChange=${(v) => setF({ ...f, mailAuto: v })} title="Uber 영수증 메일 자동 가져오기" sub="5분마다 · 되돌릴 수 있음" />
            <${Field} className="col-span-2" label="믿는 보낸 사람 (쉼표로 구분)" htmlFor="setMailTrust"><${Input} id="setMailTrust" maxLength="300" autoComplete="off" value=${f.trust} onChange=${set("trust")} placeholder="uber.com" aria-describedby="setMailTrustHint" /><//>
            <p id="setMailTrustHint" className="col-span-2 -mt-2 text-sm text-muted-foreground">여기서 온 메일만 자동으로</p>
            ${ctx.openMsg && html`<${Button} id="setMsgFlow" variant="secondary" className="col-span-2 justify-self-start rounded-full" onClick=${ctx.openMsg}><${Icon} n="layers" size=${16} />메시지 흐름 보기 · 실패 다시 처리<//>`}
          <//>
          <${Section} anchor="setSecReport" title="보고서 정보">
            ${[["rpName", "업무명", "name", "예: Data 수집 용역"], ["rpScope", "업무내용", "scope", "예: Teleoperation 기반 데이터 수집"], ["rpOwner", "담당자", "owner", ""], ["rpClient", "거래처 담당자", "client", ""], ["rpPlace", "업무수행장소", "place", ""]].map(([id, label, k, ph]) => html`
              <${Field} key=${id} className="col-span-2" label=${label} htmlFor=${id}><${Input} id=${id} maxLength="120" autoComplete="off" value=${f.rp[k] || ""} placeholder=${ph} onChange=${(e) => setF({ ...f, rp: { ...f.rp, [k]: e.target.value } })} /><//>`)}
            <${Field} label="수행 시작일" htmlFor="rpFrom"><${Input} id="rpFrom" type="date" value=${f.rp.from || ""} onChange=${(e) => setF({ ...f, rp: { ...f.rp, from: e.target.value } })} /><//>
            <${Field} label="수행 종료일" htmlFor="rpTo"><${Input} id="rpTo" type="date" value=${f.rp.to || ""} onChange=${(e) => setF({ ...f, rp: { ...f.rp, to: e.target.value } })} /><//>
            <${Field} className="col-span-2" label="과제 개요" htmlFor="rpSummary"><${Textarea} id="rpSummary" rows="3" maxLength="800" value=${f.rp.summary || ""} placeholder="이 용역이 무엇을 위해, 어떤 방식으로 수행되는지 두세 문장" onChange=${(e) => setF({ ...f, rp: { ...f.rp, summary: e.target.value } })} /><//>
          <//>
          <${Section} anchor="setSecIssue" title="이슈">
            <${Field} className="col-span-2" label="이슈 종류 (쉼표로 구분)" htmlFor="setKinds"><${Input} id="setKinds" maxLength="240" autoComplete="off" value=${f.kinds} onChange=${set("kinds")} /><//>
          <//>
          <div className="col-span-2"><${Msg} id="setMsg" m=${msg} /></div>
          <${Section} anchor="setSecStore" title="저장 공간">
            <${StorageCard} ctx=${ctx} />
          <//>
          <div className="col-span-2 h-px bg-border" aria-hidden="true" />
          <${DisplayPrefs} />
        </div>
      <//>`;
  }

  // Trip list: switch between trips, or start a new one (copies this trip's rules so setup is one tap).
  function TripsSheet({ trip, onClose, ctx }) {
    const [name, setName] = useState("");
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState(["", ""]);
    const list = [...ctx.trips].sort((a, b) => (b[1].createdAt || "").localeCompare(a[1].createdAt || ""));
    const create = async () => {
      if (!name.trim()) { setMsg(["출장 이름을 넣어 주세요.", "err"]); document.getElementById("newTrip")?.focus(); return; }
      const db = ctx.db(); if (!db) { setMsg(["저장소에 연결되지 않았습니다.", "err"]); return; }
      setBusy(true);
      try {
        const id = "t" + Date.now().toString(36);
        await db.doc("tripcfg/" + id).set(tripDoc({ ...trip, name: name.trim().slice(0, 40), createdAt: new Date().toISOString() }));
        ctx.setTripId(id); onClose(); ctx.toast(`‘${name.trim()}’ 출장을 시작했습니다`);
      } catch (e) { setMsg(["만들지 못했습니다: " + (e?.message || ""), "err"]); }
      finally { setBusy(false); }
    };
    return html`
      <${Sheet} id="tripsSheet" onClose=${onClose} title="출장">
        <${SheetSection} id="tsList" title="출장 목록"><${Group}><ul id="tripList" className="divide-y">
          ${list.map(([id, t]) => { const on = id === ctx.tripId; return html`<li key=${id}><button type="button" data-trip=${id} aria-current=${on ? "true" : undefined} onClick=${() => { ctx.setTripId(id); onClose(); }} className=${ROW}>
            <${RowBody} lead=${html`<${Mark} icon=${on ? "check" : "receipt"} tone=${on ? "text-foreground" : "text-muted-foreground"} />`}
              title=${t.name} meta=${`${t.currency} · ${t.people}명${t.createdAt ? " · " + short(todayStr(new Date(t.createdAt))) + " 시작" : ""}${on ? " · 지금 보는 출장" : ""}`} />
          </button></li>`; })}
        </ul><//><//>
        ${ctx.lead && html`<${SheetSection} id="tsNew" title="새 출장 시작" hint="(지금 출장의 규정·팀원을 가져옵니다)">
          <label htmlFor="newTrip" className="sr-only">새 출장 이름</label>
          <div className="flex gap-2">
            <${Input} id="newTrip" maxLength="40" autoComplete="off" placeholder="예: 3월 오사카 설치" value=${name} onChange=${(e) => setName(e.target.value)} onKeyDown=${(e) => e.key === "Enter" && create()} />
            <${Button} id="newTripBtn" size="lg" className="shrink-0" disabled=${busy} onClick=${create}>시작<//>
          </div>
          <${Msg} m=${msg} />
        <//>`}
      <//>`;
  }
