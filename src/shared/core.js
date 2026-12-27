  const { useState, useEffect, useRef, useMemo, forwardRef } = React;

  const html = htm.bind(React.createElement);

  const cn = (...a) => a.filter(Boolean).join(" ");

  // Per-trip settings that the whole page reads (currency, which categories count toward the limit, issue kinds).
  // Amounts are always stored ×100 (cents / 전 / sen…), whatever the currency.
  const CFG = { currency: "USD", dec: 2, fmt: null, limitCats: ["식비", "기타"], autoClock: true, issueKinds: [] };

  const CURRENCIES = ["USD", "KRW", "JPY", "EUR", "CNY", "GBP", "VND", "SGD", "AUD", "CAD", "THB", "TWD", "HKD"];

  function applyCfg(trip) {
    if (CFG.currency !== trip.currency || !CFG.fmt) {
      CFG.currency = trip.currency;
      CFG.fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: trip.currency, currencyDisplay: "narrowSymbol" });
      CFG.dec = CFG.fmt.resolvedOptions().maximumFractionDigits;
    }
    CFG.limitCats = trip.limitCats; CFG.autoClock = trip.autoClock; CFG.issueKinds = trip.issueKinds;
  }

  const money = (c) => CFG.fmt ? CFG.fmt.format(c / 100) : (c < 0 ? "-$" : "$") + (Math.abs(c) / 100).toFixed(2);

  const amountStr = (c) => (c / 100).toFixed(CFG.dec);

  const WD = ["일", "월", "화", "수", "목", "금", "토"];

  const parts = (d) => { const [y, m, dd] = d.split("-").map(Number); return { y, m, dd, wd: WD[new Date(y, m - 1, dd).getDay()] }; };

  const dayLabel = (d) => { const p = parts(d); return `${p.m}월 ${p.dd}일 (${p.wd})`; };

  const short = (d) => { const p = parts(d); return `${p.m}/${p.dd}(${p.wd})`; };

  const pad2 = (n) => String(n).padStart(2, "0");

  const todayStr = (n = new Date()) => { return `${n.getFullYear()}-${pad2(n.getMonth() + 1)}-${pad2(n.getDate())}`; };

  const nowHM = () => { const n = new Date(); return `${pad2(n.getHours())}:${pad2(n.getMinutes())}`; };

  const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };

  const toMin = (t) => (/^\d{2}:\d{2}$/.test(t || "") ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null);

  const hm = (m) => { if (m == null) return "—"; const h = Math.floor(m / 60), mm = m % 60; return h ? `${h}시간${mm ? " " + mm + "분" : ""}` : `${mm}분`; };

  const hmShort = (m) => (m == null ? "—" : `${Math.floor(m / 60)}:${pad2(m % 60)}`);

  const pct = (a, b) => Math.min(100, b ? (a / b) * 100 : 0);

  const blobUrl = (id) => "/_blob/" + encodeURIComponent(id);

  // 저장 공간(파일·DB)이 가득 찬 오류: 원인과 고칠 사람을 알려 줌. 같은 일을 되풀이하지 않게.
  const isQuota = (e) => e?.code === "quota_exceeded" || e?.code === "resource_exhausted";
  const QUOTA_MSG = "저장 공간이 가득 찼습니다. 팀장이 설정 › 저장 공간에서 정리해야 저장할 수 있습니다.";
  // A write the page's access rules refuse comes back as invalid_argument (출장 설정 is editors-only, docs/SECURITY.md).
  const saveErr = (e) => isQuota(e) ? QUOTA_MSG : (e?.code === "invalid_argument" || e?.code === "permission_denied" ? "출장 설정은 편집자(Editor)만 바꿀 수 있습니다. 공유한 사람에게 편집 권한을 부탁하세요." : "저장하지 못했습니다: " + (e?.message || ""));
  const hasStr = (v) => typeof v === "string" && v !== "";

  // 이슈 시간: minutes of the day's work span covered by at least one work-stopping issue (overlapping issues counted once;
  // an open issue runs to now; an old issue without an end time is left out because its length is unknown).
  const at = (d, t) => Date.parse(`${d}T${t}`);

  const pctStr = (r) => (r == null ? "—" : Math.round(r * 100) + "%");

  // A rate in minutes collected per minute worked, read as minutes per hour: 0.3 → "18분".
  const perHr = (r) => (r == null ? "—" : `${Math.round(r * 60)}분`);

  const lines = (s) => String(s || "").split("\n").map((x) => x.replace(/^\s*[-•·*]\s*/, "").trim()).filter(Boolean);

  const buzz = () => { try { navigator.vibrate?.(12); } catch {} };

  const canShare = () => typeof navigator.share === "function";

  async function shareText(title, text) {
    try { await navigator.share({ title, text }); return "shared"; }
    catch (e) { return e && e.name === "AbortError" ? "cancel" : "fail"; }
  }

  const HANGUL = /[가-힣]/;

  // From the goal (e.g. 80 h by 12/30), what is collected so far and the days left, work out: today's target, what is
  // left today, the efficiency the rest of today needs, when today's target is reached at the usual efficiency, a plan
  // per two-hour block, what a normal day needs (collection, pure work, work), and where the current pace lands.
  // "Usual" efficiency, issue share and pace come from the last five days with a collection total.
  const addDays = (d, n) => { const [y, m, dd] = d.split("-").map(Number); return todayStr(new Date(y, m - 1, dd + n)); };

  const hhmmOf = (m) => `${pad2(Math.floor(((m % 1440) + 1440) % 1440 / 60))}:${pad2(((m % 60) + 60) % 60)}`;

  // Every record of this trip in one box: words in any order (all must match), case and spacing ignored,
  // Korean initial consonants work too (ㅂㄹㅂ → 밸브), and dates match as 12/16, 12월 16일 or 2026-12-16.
  const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";

  const chosung = (s) => [...s].map((ch) => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join("");

  const squash = (s) => String(s || "").toLowerCase().replace(/\s+/g, "");

  const dateWords = (d) => { const p = parts(d); return `${d} ${p.m}/${p.dd} ${p.m}월${p.dd}일 ${p.wd}요일`; };

  const prepHay = (text) => { const h = squash(text); return { h, c: chosung(h) }; };
  // 한글로 찾는 흔한 가게 이름: 영수증은 대개 영어로 들어옵니다.
  const ALIAS = { 우버: "uber", 우버이츠: "ubereats", 리프트: "lyft", 스타벅스: "starbucks", 웬디스: "wendy", 치폴레: "chipotle", 맥도날드: "mcdonald", 택시: "taxi", 호텔: "hotel", 메리어트: "marriott", 아마존: "amazon", 월마트: "walmart", 타겟: "target", 코스트코: "costco" };
  function makeMatcher(q) {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return null;
    // hay: text, or one prepared once by prepHay (the search index does this, so typing doesn't redo it per record).
    const test = (hay) => { const h = typeof hay === "string" ? squash(hay) : hay.h, c = typeof hay === "string" ? chosung(h) : hay.c; return terms.every((t) => (/^[ㄱ-ㅎ]+$/.test(t) ? c.includes(t) : h.includes(t) || (ALIAS[t] && h.includes(ALIAS[t])))); };
    test.terms = terms.filter((t) => !/^[ㄱ-ㅎ]+$/.test(t)).flatMap((t) => (ALIAS[t] ? [t, ALIAS[t]] : [t]));
    return test;
  }
