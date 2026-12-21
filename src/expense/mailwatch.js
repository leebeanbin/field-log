  // 메일 스케줄러: while the app is open, look for new receipt mails every few minutes (the runtime's watchTool polls,
  // pauses while the page is hidden and catches up on return). It only finds; the intake does the work. What is new =
  // not in the ledger (gmailId), not already in the central queue mailq (in any state: new, done, dead), not already
  // handed over in this page.
  const MAIL_EVERY = 5 * 60 * 1000;
  function newMails(rows, { ledgerIds, queuedIds, seen }) {
    return rows.filter((m) => !ledgerIds.has(m.id) && !queuedIds.has(m.id) && !seen.has(m.id));
  }
  function startMailWatch({ mcp, query, onRows, onError, every = MAIL_EVERY }) {
    if (!mcp?.watchTool) return () => {};
    return mcp.watchTool(GMAIL, "search_threads", { query, pageSize: 50, view: "THREAD_VIEW_MINIMAL" }, (ev) => {
      if (ev.type === "error") onError?.(ev.error);
      else onRows(mailRows(ev.result?.payload));
    }, { refetchInterval: every, cache: { staleTime: 60 * 1000, gcTime: 10 * 60 * 1000 } });
  }
