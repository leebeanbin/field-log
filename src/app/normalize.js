// 저장소 문서 → 앱이 쓰는 모양 (v65: App 안에서 꺼내 harness/unit/normalize.test.js로 따로 검사).
// 저장소의 값은 팀원 누구나 쓸 수 있으므로 믿지 않습니다: 아는 필드만, 형식이 맞을 때만, 길이를 잘라서 받습니다.
  // 영수증 문서 → 앱이 쓰는 모양. 모르는 값은 버리고, 길이·형식은 여기서 막습니다 (보안 검토 v64).
  const normReceipt = (x) => ({ by: String(x.by || "").slice(0, 80), date: String(x.date || ""), time: String(x.time || ""), category: CATS.includes(x.category) ? x.category : "기타", purpose: PURPOSES.includes(x.purpose) ? x.purpose : "", arrive: /^\d{2}:\d{2}$/.test(String(x.arrive || "")) ? x.arrive : "", vendor: String(x.vendor || ""), cents: Math.round(Number(x.cents) || 0), note: String(x.note || ""), payer: String(x.payer || ""), fileId: x.fileId ? String(x.fileId) : "", fileType: okType(x.fileType), fileHash: typeof x.fileHash === "string" ? x.fileHash : "",
    origId: x.origId ? String(x.origId) : "", origType: okType(x.origType), origArchived: x.origArchived === true, archivedAt: String(x.archivedAt || ""),
    gmailUrl: mailLink(x.gmailUrl), gmailThread: String(x.gmailThread || ""), gmailAt: String(x.gmailAt || ""), createdAt: x.createdAt || "", source: x.source || "", gmailId: x.gmailId ? String(x.gmailId) : "", ...(x.scanChecked === true ? { scanChecked: true } : {}),
    ...(Number.isInteger(x.people) && x.people > 0 && x.people <= 99 ? { people: x.people } : {}), ...(x.paper === true ? { paper: true } : {}),
    ...(x.ask && (x.ask.text || x.ask.cents) ? { ask: { by: String(x.ask.by || "").slice(0, 80), text: String(x.ask.text || "").slice(0, 200), at: String(x.ask.at || ""),
    ...(Number.isInteger(x.ask.cents) && x.ask.cents > 0 && x.ask.cents <= 1e7 ? { cents: x.ask.cents } : {}) } } : {}) });

  // 그날 문서(출퇴근·휴게·수집·메모·수정 기록) → 앱이 쓰는 모양.
  function normDay(x) {
    const v = { log: String(x.log || ""), plan: String(x.plan || "") };
    if (TYPES.includes(x.type)) v.type = x.type;
    if (/^\d{2}:\d{2}$/.test(x.start || "")) v.start = x.start;
    if (/^\d{2}:\d{2}$/.test(x.end || "")) v.end = x.end;
    for (const k of ["startBy", "endBy"]) if (x[k]) v[k] = String(x[k]).slice(0, 80);
    if (Number.isFinite(Number(x.collect)) && x.collect !== "" && x.collect != null) v.collect = Math.max(0, Math.round(Number(x.collect)));
    if (Array.isArray(x.collectLog)) v.collectLog = x.collectLog.filter((c) => c && /^\d{2}:\d{2}$/.test(c.t) && Number.isFinite(Number(c.m))).map((c) => ({ t: c.t, m: Math.max(0, Math.round(Number(c.m))) }));
    if (Array.isArray(x.breakPlan)) v.breakPlan = normPlan(x.breakPlan);
    if (Array.isArray(x.notes)) v.notes = normNotes(x.notes);
    if (Array.isArray(x.breaks)) v.breaks = x.breaks.filter((b) => b && /^\d{2}:\d{2}$/.test(b.s)).map((b) => ({ s: b.s, e: /^\d{2}:\d{2}$/.test(b.e || "") ? b.e : "" }));
    // 수정 기록: what changed, when, and the reason given for a late entry.
    if (Array.isArray(x.edits)) v.edits = x.edits.filter((e) => e && e.what).slice(-500).map((e) => ({ at: String(e.at || ""), what: String(e.what).slice(0, 120), ...(e.by ? { by: String(e.by).slice(0, 80) } : {}), ...(e.reason ? { reason: String(e.reason).slice(0, 200) } : {}), ...(e.late ? { late: true } : {}) }));
    return v;
  }

  // 이슈 문서 → 앱이 쓰는 모양. 날짜가 없으면 버립니다.
  function normIssue(x) {
    const date = String(x.date || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const time = String(x.time || "");
    const endTime = /^\d{2}:\d{2}$/.test(String(x.endTime || "")) ? String(x.endTime) : "";
    const endDate = endTime && /^\d{4}-\d{2}-\d{2}$/.test(String(x.endDate || "")) ? String(x.endDate) : endTime ? date : "";
    const legacyDone = x.endTime === undefined;
    const blocking = x.blocking !== false; // 작업 멈춤 이슈만 이슈 시간으로 셉니다 (기본: 멈춤) // made before issues had an end: the team closed these without a time
    return { by: String(x.by || "").slice(0, 80), date, time: /^\d{2}:\d{2}$/.test(time) ? time : "", endDate, endTime, legacyDone, blocking, star: x.star === true, kind: String(x.kind || "기타").slice(0, 20), text: String(x.text || ""), fileId: x.fileId ? String(x.fileId) : "", fileType: okType(x.fileType), createdAt: String(x.createdAt || ""),
      updates: Array.isArray(x.updates) ? x.updates.filter((u) => u && u.text).map((u) => ({ date: String(u.date || date), time: String(u.time || ""), text: String(u.text), ...(u.by ? { by: String(u.by).slice(0, 80) } : {}) })) : [],
      // 관련 문서 (트러블슈팅 글, 보고서): https links only, kept through edits.
      docs: Array.isArray(x.docs) ? x.docs.filter((d) => d && String(d.url || "").startsWith("https://")).slice(0, 10).map((d) => ({ title: String(d.title || d.url).slice(0, 80), url: String(d.url) })) : [] };
  }

  // 보고서 문서(일일·기간 보고, 자동 초안, 고친 요청, 관련 문서) → 앱이 쓰는 모양.
  const normReportDoc = (id, x) => ({ text: String(x.text || ""), notes: String(x.notes || ""), source: String(x.source || "edited"), base: String(x.base || ""), claudeText: String(x.claudeText || ""), ...(/^\d{4}-\d{2}-\d{2}T/.test(String(x.sentAt || "")) ? { sentAt: String(x.sentAt) } : {}),
    ...(x.auto === true ? { auto: true, autoAt: String(x.autoAt || "") } : {}),
    ...(/^\d{4}-\d{2}-\d{2}T/.test(String(x.seenAt || "")) ? { seenAt: String(x.seenAt) } : {}),
    ...(Array.isArray(x.revs) ? { revs: x.revs.filter((r) => r && r.ask).slice(-30).map((r) => ({ at: String(r.at || ""), ask: String(r.ask).slice(0, 200) })) } : {}),
    ...(x.kind === "doc" ? { kind: "doc", id, title: String(x.title || "문서").slice(0, 80), date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || "")) ? x.date : "", url: String(x.url || "").startsWith("https://") ? String(x.url) : "", issues: Array.isArray(x.issues) ? x.issues.map(String).slice(0, 20) : [] } : {}) });
