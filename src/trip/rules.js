  const DEFAULT_TRIP = { name: "출장 경비 장부", people: 3, perPerson: 80, stdHours: 8, breakMin: 60, members: [], currency: "USD", homeRate: 0, limitCats: ["식비", "기타"], autoClock: true, issueKinds: ISSUES_DEFAULT, createdAt: "", goalHours: 0, goalDate: "", goalWeekends: true, goalPrior: 0, goalPriorNote: "", goalOff: [], goalEndTime: "" };

  // 믿는 보낸 사람: lowercase domains or addresses, at most 10; none → Uber's own domain.
  const normTrust = (a) => { const l = Array.isArray(a) ? [...new Set(a.map((x) => String(x || "").trim().toLowerCase().replace(/^@/, "")).filter((x) => /^[a-z0-9._%+-]*@?[a-z0-9.-]+\.[a-z]{2,}$/.test(x)))].slice(0, 10) : []; return l.length ? l : MAIL_TRUST_DEFAULT; };
  // 보고서 정보 (용역 보고서 1. 업무 개요 · 2. 과제 개요): free text, kept only in this trip's settings.
  const REPORT_FIELDS = [["name", 60], ["scope", 120], ["owner", 40], ["client", 40], ["place", 80], ["summary", 800], ["from", 10], ["to", 10]];
  const normReport = (r) => Object.fromEntries(REPORT_FIELDS.map(([k, n]) => [k, String((r && r[k]) || "").trim().slice(0, n)]).filter(([k, v]) => v && (!["from", "to"].includes(k) || /^\d{4}-\d{2}-\d{2}$/.test(v))));
  const strList = (a, max) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 20)))].slice(0, max) : []);

  // 휴게 예약: [{ from: "YYYY-MM-DD", list: [{ s, e }] }] — each change starts on a day, oldest first.
  const HM = /^\d{2}:\d{2}$/;
  const normPlan = (l) => (Array.isArray(l) ? l.filter((b) => b && HM.test(b.s) && HM.test(b.e) && b.s !== b.e).map((b) => ({ s: b.s, e: b.e })).sort((a, b) => (a.s < b.s ? -1 : 1)).slice(0, 6) : []);
  // 휴게 예약 by date: { from, list } from that day on, or { from, to, list } for those days only (기간 예약, v65).
  // Sorted by from; on the same day an open plan comes first so the 기간 예약 wins there. Stable sort: among equals the
  // one saved later stays later and wins.
  const normPlans = (a) => (Array.isArray(a) ? a.filter((p) => p && /^\d{4}-\d{2}-\d{2}$/.test(p.from))
    .map((p) => ({ from: p.from, ...(/^\d{4}-\d{2}-\d{2}$/.test(p.to || "") && p.to >= p.from ? { to: p.to } : {}), list: normPlan(p.list) }))
    .sort((a, b) => (a.from !== b.from ? (a.from < b.from ? -1 : 1) : (a.to ? 1 : 0) - (b.to ? 1 : 0))).slice(-30) : []);
  function normTrip(d) {
    const kinds = strList(d.issueKinds, 12);
    return {
      name: d.name || DEFAULT_TRIP.name, people: Number(d.people) || 3, perPerson: Number(d.perPerson) || 0,
      stdHours: Number(d.stdHours) || 8, breakMin: d.breakMin != null ? Number(d.breakMin) : 60, members: strList(d.members, 12),
      currency: CURRENCIES.includes(d.currency) ? d.currency : "USD", homeRate: Number(d.homeRate) > 0 ? Number(d.homeRate) : 0,
      limitCats: Array.isArray(d.limitCats) ? d.limitCats.filter((c) => CATS.includes(c)) : DEFAULT_TRIP.limitCats,
      autoClock: d.autoClock !== false, mailAuto: d.mailAuto === true, issueKinds: kinds.length ? kinds : ISSUES_DEFAULT, createdAt: String(d.createdAt || ""),
      goalHours: Number(d.goalHours) > 0 ? Number(d.goalHours) : 0, goalDate: /^\d{4}-\d{2}-\d{2}$/.test(String(d.goalDate || "")) ? d.goalDate : "", goalWeekends: d.goalWeekends !== false,
      goalPrior: Number(d.goalPrior) > 0 ? Math.round(Number(d.goalPrior)) : 0, goalPriorNote: String(d.goalPriorNote || "").slice(0, 40),
      goalOff: Array.isArray(d.goalOff) ? [...new Set(d.goalOff.filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x))))].sort().slice(0, 60) : [],
      goalEndTime: /^\d{2}:\d{2}$/.test(String(d.goalEndTime || "")) ? d.goalEndTime : "",
      breakPlans: normPlans(d.breakPlans),
      mailTrust: normTrust(d.mailTrust),
      report: normReport(d.report),
    };
  }

  // Fields saved to a trip's settings doc (set() replaces the doc, so always write the whole shape).
  const tripDoc = (t) => ({ name: t.name, people: t.people, perPerson: t.perPerson, stdHours: t.stdHours, breakMin: t.breakMin, members: t.members,
    currency: t.currency, homeRate: t.homeRate, limitCats: t.limitCats, autoClock: t.autoClock, mailAuto: t.mailAuto === true, issueKinds: t.issueKinds, createdAt: t.createdAt || "",
    goalHours: t.goalHours || 0, goalDate: t.goalDate || "", goalWeekends: t.goalWeekends !== false,
    goalPrior: t.goalPrior || 0, goalPriorNote: t.goalPriorNote || "", goalOff: t.goalOff || [], goalEndTime: t.goalEndTime || "", breakPlans: normPlans(t.breakPlans), mailTrust: normTrust(t.mailTrust), report: normReport(t.report) });

  // 새 출장: the rules and people carry over (한도, 기준 근무, 팀원, 통화, 이슈 종류, 믿는 메일, 계속 쓰는 휴게 예약), but nothing that belongs to the
  // last trip: its 수집 목표 and 이전 누적, dates, 기간 휴게 예약 and 보고서 정보 (the old customer's name must not reach a new report).
  const newTripDoc = (t, name, createdAt) => tripDoc({ ...t, name, createdAt, goalHours: 0, goalDate: "", goalPrior: 0, goalPriorNote: "", goalOff: [], goalEndTime: "", breakPlans: normPlans(t.breakPlans).filter((p) => !p.to).slice(-1), report: {} });
