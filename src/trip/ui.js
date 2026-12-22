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
        !(std > 0) && ["setStd", "기준 근무(0보다 크게)"], !(brk >= 0) && ["setBreak", "휴게 시간(0 이상)"], !(goalH >= 0) && ["setGoalH", "목표 수집 시간(0 이상)"], !(prior >= 0) && ["setPrior", "이전에 모은 시간(예: 23:11)"]].filter(Boolean);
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
    return html`
      <${Sheet} id="setSheet" onClose=${onClose} title="출장 설정" desc="이 출장에만 적용됩니다. 다른 출장은 위쪽 출장 이름을 눌러 바꿉니다."
        footer=${html`<${SheetFoot} onCancel=${onClose} primary=${html`<${Button} id="setSave" size="lg" className="min-w-[6rem]" onClick=${save}>저장<//>`} />`}>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6">
          <${Section} title="기본">
            <${Field} className="col-span-2" label="출장 이름" htmlFor="setName"><${Input} id="setName" maxLength="40" value=${f.name} onChange=${set("name")} /><//>
            <${Field} label="인원" htmlFor="setPeople"><${Input} id="setPeople" ...${inv("setPeople")} type="number" min="1" step="1" inputMode="numeric" value=${f.people} onChange=${set("people")} /><//>
            <${Field} label="통화" htmlFor="setCur">
              <select id="setCur" value=${f.currency} onChange=${set("currency")} className=${cn(FIELD, "h-11 py-1")}>${CURRENCIES.map((c) => html`<option key=${c} value=${c}>${c} (${curSym(c)})</option>`)}</select><//>
            <${Field} className="col-span-2" label="팀원 이름 (선택, 쉼표로 구분)" htmlFor="setMembers"><${Input} id="setMembers" maxLength="200" autoComplete="off" placeholder="예: 홍길동, 김철수, 이영희" value=${f.members} onChange=${set("members")} /><//>
            <p className="col-span-2 -mt-1 text-xs text-muted-foreground">넣으면 영수증마다 ‘결제한 사람’을 고를 수 있고, 보고서에 사람별 결제 합계가 나옵니다.</p>
          <//>
          <${Section} title="경비 규정">
            <${Field} label=${`인당 하루 한도 (${f.currency})`} htmlFor="setPer"><${Input} id="setPer" ...${inv("setPer")} type="number" min="0" step="1" inputMode="decimal" placeholder="0 = 한도 없음" value=${f.per} onChange=${set("per")} /><//>
            ${f.currency !== "KRW" ? html`<${Field} label=${`원화 환율 (1 ${f.currency} = ?원)`} htmlFor="setRate"><${Input} id="setRate" ...${inv("setRate")} type="number" min="0" step="0.01" inputMode="decimal" placeholder="선택" value=${f.rate} onChange=${set("rate")} /><//>` : html`<span />`}
            <div className="col-span-2 grid gap-2">
              <span id="setCatsL" className="text-sm font-medium">하루 한도에 넣을 항목 <span className="font-normal text-muted-foreground">(나머지는 실비)</span></span>
              <${Chips} id="setCats" label="하루 한도에 넣을 항목" multi value=${f.limitCats} options=${CATS} onChange=${toggleCat} />
            </div>
            <p className="col-span-2 text-sm text-muted-foreground">팀 하루 한도 ${(parseFloat(f.per) || 0) > 0 ? new Intl.NumberFormat("en-US", { style: "currency", currency: f.currency, currencyDisplay: "narrowSymbol" }).format((parseInt(f.people, 10) || 0) * (parseFloat(f.per) || 0)) : "없음"}</p>
          <//>
          <${Section} title="수집 목표">
            <${Field} label="목표 수집 (시간)" htmlFor="setGoalH"><${Input} id="setGoalH" ...${inv("setGoalH")} type="number" min="0" step="1" inputMode="decimal" placeholder="예: 80" value=${f.goalH} onChange=${set("goalH")} /><//>
            <${Field} label="마감일" htmlFor="setGoalDate"><${Input} id="setGoalDate" type="date" value=${f.goalDate} onChange=${set("goalDate")} /><//>
            <${Field} label="마감 시각" htmlFor="setGoalEnd"><${TimeField} id="setGoalEnd" label="마감일 수집 마감 시각" value=${f.goalEnd} onChange=${(v) => setF({ ...f, goalEnd: v })} presets=${["12:00", "15:00", "17:00", "18:00", "20:00"]} /><//>
            <div className="col-span-2 grid gap-1.5">
              <label htmlFor="setOffPick" className="text-sm font-semibold">수집 못 하는 날</label>
              <div className="flex gap-2">
                <${Input} id="setOffPick" type="date" value=${f.offPick} onChange=${set("offPick")} />
                <${Button} id="setOffAdd" variant="secondary" size="lg" className="shrink-0" disabled=${!f.offPick} onClick=${() => setF({ ...f, goalOff: [...new Set([...f.goalOff, f.offPick])].sort(), offPick: "" })}>추가<//>
              </div>
              ${f.goalOff.length > 0 && html`<ul id="setOffList" className="flex flex-wrap gap-2">${f.goalOff.map((d) => html`<li key=${d}>
                <button type="button" aria-label=${`${dayLabel(d)} 빼기`} onClick=${() => setF({ ...f, goalOff: f.goalOff.filter((x) => x !== d) })}
                  className="hit inline-flex h-9 items-center gap-1.5 rounded-full bg-secondary px-3.5 text-sm font-semibold hover:bg-accent">${short(d)}<${Icon} n="x" size=${14} /></button></li>`)}</ul>`}
            </div>
            <${Field} label="이전에 모은 시간" htmlFor="setPrior"><${Input} id="setPrior" ...${inv("setPrior")} inputMode="numeric" autoComplete="off" placeholder="예: 23:11" value=${f.prior} onChange=${set("prior")} /><//>
            <${Field} label="이전 기간 메모" htmlFor="setPriorNote"><${Input} id="setPriorNote" maxLength="40" autoComplete="off" placeholder="예: ~12/15" value=${f.priorNote} onChange=${set("priorNote")} /><//>
            <p className="col-span-2 -mt-1 text-xs text-muted-foreground">이 출장 기록을 시작하기 전에 이미 모은 수집 시간입니다. 목표 누적에 더해집니다.</p>
            <label className="col-span-2 flex cursor-pointer items-start gap-3 rounded-xl border border-input p-3.5">
              <input id="setGoalWeekends" type="checkbox" checked=${f.goalWeekends} onChange=${(e) => setF({ ...f, goalWeekends: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
              <span className="text-sm"><span className="block font-semibold">주말에도 수집</span><span className="text-muted-foreground">끄면 남은 날 계산에서 토·일을 뺍니다. 날짜 종류를 ‘휴무’로 둔 날은 항상 뺍니다.</span></span>
            </label>
          <//>
          <${Section} title="근무">
            <${Field} label="기준 근무 (시간)" htmlFor="setStd"><${Input} id="setStd" ...${inv("setStd")} type="number" min="1" max="16" step="0.5" inputMode="decimal" value=${f.std} onChange=${set("std")} /><//>
            <${Field} label="휴게 시간 (분)" htmlFor="setBreak"><${Input} id="setBreak" ...${inv("setBreak")} type="number" min="0" max="240" step="5" inputMode="numeric" value=${f.brk} onChange=${set("brk")} /><//>
            <label className="col-span-2 flex cursor-pointer items-start gap-3 rounded-xl border border-input p-3.5">
              <input id="setAuto" type="checkbox" checked=${f.autoClock} onChange=${(e) => setF({ ...f, autoClock: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
              <span className="text-sm"><span className="block font-medium">교통 영수증으로 출퇴근 자동 기록</span><span className="text-muted-foreground">오전 첫 교통 = 출근, 오후 3시 이후 마지막 교통 = 퇴근. 직접 넣은 시간이 항상 우선합니다.</span></span>
            </label>
          <//>
          <${Section} title="영수증 메일">
            <label className="col-span-2 flex cursor-pointer items-start gap-3 rounded-xl border border-input p-3.5">
              <input id="setMailAuto" type="checkbox" checked=${f.mailAuto} onChange=${(e) => setF({ ...f, mailAuto: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
              <span className="text-sm"><span className="block font-medium">Uber 영수증 메일 자동 가져오기</span><span className="text-muted-foreground">앱이 열려 있는 동안 5분마다 내 Gmail을 확인해, 장부에 없는 영수증 메일을 넣습니다. 이미 PDF로 넣은 영수증엔 메일을 원본으로 연결합니다. 넣은 것은 되돌릴 수 있습니다.</span></span>
            </label>
            <${Field} className="col-span-2" label="믿는 보낸 사람 (쉼표로 구분)" htmlFor="setMailTrust"><${Input} id="setMailTrust" maxLength="300" autoComplete="off" value=${f.trust} onChange=${set("trust")} placeholder="uber.com" aria-describedby="setMailTrustHint" /><//>
            <p id="setMailTrustHint" className="col-span-2 -mt-2 text-sm text-muted-foreground">자동 가져오기는 이 도메인·주소에서 온 메일만 장부에 넣습니다. 다른 곳에서 온 메일(전달 포함)은 메시지 흐름의 실패 목록에 남고, ＋ › 메일에서 가져오기로 확인한 뒤 넣을 수 있습니다.</p>
            ${ctx.openMsg && html`<${Button} id="setMsgFlow" variant="secondary" className="col-span-2 justify-self-start rounded-full" onClick=${ctx.openMsg}><${Icon} n="layers" size=${16} />메시지 흐름 보기 · 실패 다시 처리<//>`}
          <//>
          <${Section} title="보고서 정보" desc="용역 보고서의 1. 업무 개요와 2. 과제 개요에 들어갑니다. 이 출장 설정에만 저장됩니다.">
            ${[["rpName", "업무명", "name", "예: Data 수집 용역"], ["rpScope", "업무내용", "scope", "예: Teleoperation 기반 데이터 수집"], ["rpOwner", "담당자", "owner", ""], ["rpClient", "거래처 담당자", "client", ""], ["rpPlace", "업무수행장소", "place", ""]].map(([id, label, k, ph]) => html`
              <${Field} key=${id} className="col-span-2" label=${label} htmlFor=${id}><${Input} id=${id} maxLength="120" autoComplete="off" value=${f.rp[k] || ""} placeholder=${ph} onChange=${(e) => setF({ ...f, rp: { ...f.rp, [k]: e.target.value } })} /><//>`)}
            <${Field} label="수행 시작일" htmlFor="rpFrom"><${Input} id="rpFrom" type="date" value=${f.rp.from || ""} onChange=${(e) => setF({ ...f, rp: { ...f.rp, from: e.target.value } })} /><//>
            <${Field} label="수행 종료일" htmlFor="rpTo"><${Input} id="rpTo" type="date" value=${f.rp.to || ""} onChange=${(e) => setF({ ...f, rp: { ...f.rp, to: e.target.value } })} /><//>
            <${Field} className="col-span-2" label="과제 개요" htmlFor="rpSummary"><${Textarea} id="rpSummary" rows="3" maxLength="800" value=${f.rp.summary || ""} placeholder="이 용역이 무엇을 위해, 어떤 방식으로 수행되는지 두세 문장" onChange=${(e) => setF({ ...f, rp: { ...f.rp, summary: e.target.value } })} /><//>
          <//>
          <${Section} title="이슈">
            <${Field} className="col-span-2" label="이슈 종류 (쉼표로 구분)" htmlFor="setKinds"><${Input} id="setKinds" maxLength="240" autoComplete="off" value=${f.kinds} onChange=${set("kinds")} /><//>
          <//>
          <div className="col-span-2"><${Msg} id="setMsg" m=${msg} /></div>
          <${Section} title="저장 공간">
            <${StorageCard} ctx=${ctx} />
          <//>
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
        await db.doc("trips/" + id).set(tripDoc({ ...trip, name: name.trim().slice(0, 40), createdAt: new Date().toISOString() }));
        ctx.setTripId(id); onClose(); ctx.toast(`‘${name.trim()}’ 출장을 시작했습니다`);
      } catch (e) { setMsg(["만들지 못했습니다: " + (e?.message || ""), "err"]); }
      finally { setBusy(false); }
    };
    return html`
      <${Sheet} id="tripsSheet" onClose=${onClose} title="출장" desc="출장마다 영수증·근무·이슈·설정이 따로 저장됩니다.">
        <${SheetSection} id="tsList" title="출장 목록"><${Group}><ul id="tripList" className="divide-y">
          ${list.map(([id, t]) => { const on = id === ctx.tripId; return html`<li key=${id}><button type="button" data-trip=${id} aria-current=${on ? "true" : undefined} onClick=${() => { ctx.setTripId(id); onClose(); }} className=${ROW}>
            <${RowBody} lead=${html`<${Mark} icon=${on ? "check" : "receipt"} tone=${on ? "text-foreground" : "text-muted-foreground"} />`}
              title=${t.name} meta=${`${t.currency} · ${t.people}명${t.createdAt ? " · " + short(todayStr(new Date(t.createdAt))) + " 시작" : ""}${on ? " · 지금 보는 출장" : ""}`} />
          </button></li>`; })}
        </ul><//><//>
        <${SheetSection} id="tsNew" title="새 출장 시작" hint="(지금 출장의 규정·팀원을 가져옵니다)">
          <label htmlFor="newTrip" className="sr-only">새 출장 이름</label>
          <div className="flex gap-2">
            <${Input} id="newTrip" maxLength="40" autoComplete="off" placeholder="예: 3월 오사카 설치" value=${name} onChange=${(e) => setName(e.target.value)} onKeyDown=${(e) => e.key === "Enter" && create()} />
            <${Button} id="newTripBtn" size="lg" className="shrink-0" disabled=${busy} onClick=${create}>시작<//>
          </div>
          <${Msg} m=${msg} />
        <//>
      <//>`;
  }
