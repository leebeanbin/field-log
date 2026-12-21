  // 메시지 흐름: the mail pipeline as three stages around the central queue mailq — 생산(each viewer's Gmail → queue),
  // 큐(mailq/<mail id>: new · done · dead), 소비(any open app: queue → ledger). These read the queue rows and this
  // device's last poll and say how each stage is doing, so the 메시지 흐름 sheet can show it and offer the fix.
  // A message that sits in "new" longer than MSG_STUCK_MIN is stuck: no open app has applied it (all closed, or one
  // kept failing). A dead letter the person took back on purpose (되돌림) is not a failure.
  const MSG_STUCK_MIN = 10;
  const MSG_POLL_LATE_MIN = 12; // more than two missed 5-minute polls
  const ageMin = (iso, now) => (iso ? Math.max(0, (now - Date.parse(iso)) / 60000) : Infinity);
  const isUndone = (m) => m.state === "dead" && m.why === "되돌림";
  // One row's stage: what the sheet's badge and filters use.
  function msgStage(m, now = Date.now()) {
    if (m.state === "new") return ageMin(m.at, now) > MSG_STUCK_MIN ? { k: "stuck", label: "멈춤", tone: "warning" } : { k: "wait", label: "대기", tone: "brand" };
    if (m.state === "done") return { k: "done", label: m.how === "무시함" ? "무시함" : "반영", tone: m.how === "무시함" ? "secondary" : "success" };
    if (isUndone(m)) return { k: "undone", label: "되돌림", tone: "secondary" };
    return { k: "dead", label: "실패", tone: "destructive" };
  }
  // poll: { at, err?, rows?, fresh? } — this device's last look at its own Gmail (null: none yet).
  // can: this view can read mail (Gmail connector + Claude). auto: the trip has 자동 가져오기 on.
  function mailHealth(rows, { now = Date.now(), auto = false, can = false, poll = null, busy = 0 } = {}) {
    const st = rows.map((m) => ({ m, s: msgStage(m, now) }));
    const n = (k) => st.filter((x) => x.s.k === k).length;
    const counts = { wait: n("wait"), stuck: n("stuck"), done: n("done"), dead: n("dead"), undone: n("undone"), total: rows.length };
    const lat = rows.filter((m) => m.state === "done" && m.at && m.doneAt).map((m) => Math.max(0, Date.parse(m.doneAt) - Date.parse(m.at))).sort((a, b) => a - b);
    const p50 = lat.length ? lat[Math.floor((lat.length - 1) / 2)] : null;
    const producer = !auto ? { level: "off", text: "자동 가져오기 꺼짐" }
      : !can ? { level: "warn", text: "이 화면에선 메일을 읽을 수 없음" }
      : poll?.err ? { level: "err", text: "메일함 확인 실패 · " + poll.err }
      : !poll ? { level: "wait", text: "첫 확인을 기다리는 중" }
      : ageMin(poll.at, now) > MSG_POLL_LATE_MIN ? { level: "warn", text: `마지막 확인 ${Math.round(ageMin(poll.at, now))}분 전 · 늦어짐` }
      : { level: "ok", text: `5분마다 · 마지막 확인 ${ageMin(poll.at, now) < 1 ? "방금" : Math.round(ageMin(poll.at, now)) + "분 전"}` };
    const queue = counts.dead ? { level: "err", text: `실패 ${counts.dead}건` } : counts.stuck ? { level: "warn", text: `멈춤 ${counts.stuck}건` }
      : { level: "ok", text: counts.wait ? `대기 ${counts.wait}건` : "비어 있음" };
    const consumer = counts.stuck ? { level: "warn", text: `${counts.stuck}건이 ${MSG_STUCK_MIN}분 넘게 반영되지 않음` }
      : busy ? { level: "ok", text: `처리 중 ${busy}건` } : { level: "ok", text: p50 == null ? "대기 중" : `반영까지 보통 ${p50 < 60000 ? Math.max(1, Math.round(p50 / 1000)) + "초" : Math.round(p50 / 60000) + "분"}` };
    const issues = counts.dead + counts.stuck + (producer.level === "err" ? 1 : 0);
    const level = [producer, queue, consumer].some((x) => x.level === "err") ? "err" : [producer, queue, consumer].some((x) => x.level === "warn") ? "warn" : "ok";
    return { counts, p50, producer, queue, consumer, issues, level };
  }
