  const DEFAULT_TRIP = { name: "출장 경비 장부", people: 3, perPerson: 80, stdHours: 8, breakMin: 60, members: [], currency: "USD", homeRate: 0, limitCats: ["식비", "기타"], autoClock: true, issueKinds: ISSUES_DEFAULT, createdAt: "", goalHours: 0, goalDate: "", goalWeekends: true, goalPrior: 0, goalPriorNote: "", goalOff: [], goalEndTime: "" };

  const strList = (a, max) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 20)))].slice(0, max) : []);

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
    };
  }

  // Fields saved to a trip's settings doc (set() replaces the doc, so always write the whole shape).
  const tripDoc = (t) => ({ name: t.name, people: t.people, perPerson: t.perPerson, stdHours: t.stdHours, breakMin: t.breakMin, members: t.members,
    currency: t.currency, homeRate: t.homeRate, limitCats: t.limitCats, autoClock: t.autoClock, mailAuto: t.mailAuto === true, issueKinds: t.issueKinds, createdAt: t.createdAt || "",
    goalHours: t.goalHours || 0, goalDate: t.goalDate || "", goalWeekends: t.goalWeekends !== false,
    goalPrior: t.goalPrior || 0, goalPriorNote: t.goalPriorNote || "", goalOff: t.goalOff || [], goalEndTime: t.goalEndTime || "" });
