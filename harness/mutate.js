// Mutation test: plants one small, realistic mistake at a time in a copy of the app's calculation code and runs the
// unit tests against it. A mutant is "killed" when at least one test fails. Survivors show rules the tests don't pin.
// Usage: node mutate.js   (prints one line per mutant and the score; exits 1 if a mutant can't be applied)
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawnSync } = require("child_process");
const SRC = fs.readFileSync(path.join(__dirname, "..", "app", "expense-app.html"), "utf8");

// [area, what the mistake is, exact text, replacement]
const M = [
  ["메일 링크", "계정 주소를 남김", '.replace(/([?&])authuser=[^&#]*&?/g, (m, sep) => (m.endsWith("&") ? sep : ""))', ""],
  ["메일 보기", "링크만 남은 줄을 지우지 않음", ".filter(([o, t]) => t || !o)", ".filter(() => true)"],
  ["메일 보기", "마크다운 링크의 주소까지 보여 줌", '.replace(/\\[([^\\]]*)\\]\\(https?:\\/\\/[^)\\s]*\\)/g, "$1")', ""],
  ["도착 시각", "앞당기는 도착 시각도 받아들임", "return d >= 1 && d <= 180 ? r.arrive : r.time;", "return r.arrive || r.time;"],
  ["도착 시각", "도착 시각을 안 씀(영수증 시각만)", "return d >= 1 && d <= 180 ? r.arrive : r.time;", "return r.time;"],
  ["도착 시각", "메일 본문 대신 모델 값을 씀", "const a = r.category === \"교통\" ? rideArrive(body) : \"\"; return a ? { ...r, arrive: a } : r;", "return r;"],
  ["도착 시각", "맨 위 시각을 도착으로 읽음", "return t.length >= 2 ? t[1] : \"\";", "return t.length >= 2 ? t[0] : \"\";"],
  ["현장 메모", "이슈별 현장 메모를 시간순으로 안 둠", "all.sort(order); for (const l of byIssue.values()) l.sort(order);", "all.sort(order);"],
  ["현장 메모", "이슈 연결을 저장 때 버림", "refs: ids(n.refs), issues: ids(n.issues), ...(n.star", "refs: ids(n.refs), issues: [], ...(n.star"],
  ["검색", "미리 만든 글의 초성을 안 씀", "const h = typeof hay === \"string\" ? squash(hay) : hay.h, c = typeof hay === \"string\" ? chosung(h) : hay.c;", "const h = typeof hay === \"string\" ? squash(hay) : hay.h, c = typeof hay === \"string\" ? chosung(h) : hay.h;"],
  ["현장 메모", "중요 표시를 저장 때 버림", "...(n.star === true ? { star: true } : {}) }))", "}))"],
  ["보안", "보낸 사람 도메인을 끝말만 비교(notuber.com 통과)", "dom === t || dom.endsWith(\".\" + t)", "dom.endsWith(t)"],
  ["보안", "엑셀 수식 막기 빠짐", "if (/^[=+\\-@\\t\\r]/.test(s) && !/^-?\\d+(\\.\\d+)?$/.test(s)) s = \"'\" + s;", ""],
  ["보안", "큐 메시지 금액 상한 빠짐", "cents < 0 || cents > MAX_CENTS) return null;", "cents < 0) return null;"],
  ["보안", "내보내기 경로에 날짜를 검사 없이", "const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(String(r.date || \"\")) ? r.date : \"날짜없음\"", "const d = r.date"],
  ["메시지 흐름", "멈춤 기준을 이상으로 (> → >=)", "return ageMin(m.at, now) > MSG_STUCK_MIN ?", "return ageMin(m.at, now) >= MSG_STUCK_MIN ?"],
  ["메시지 흐름", "되돌린 메일도 실패로", "const isUndone = (m) => m.state === \"dead\" && m.why === \"되돌림\";", "const isUndone = (m) => false;"],
  ["메시지 흐름", "메일함 확인 실패를 확인 필요에서 빠뜨림", "+ (producer.level === \"err\" ? 1 : 0)", ""],
  ["메시지 흐름", "늦어진 확인을 정상으로", "ageMin(poll.at, now) > MSG_POLL_LATE_MIN ?", "false ?"],
  ["경비", "80% 경계를 초과로 (>= → >)", "if (spent >= limit * 0.8)", "if (spent > limit * 0.8)"],
  ["경비", "한도와 같으면 초과", "if (spent > limit) return", "if (spent >= limit) return"],
  ["경비", "한도 항목 판정 뒤집기", "(isFree(r) ? (free += r.cents) : (trans += r.cents))", "(!isFree(r) ? (free += r.cents) : (trans += r.cents))"],
  ["근무", "자정 넘김 판정 빠짐", "const overnight = s != null && e != null && e < s;", "const overnight = false;"],
  ["근무", "기록한 휴게가 있어도 기본 휴게", "breakUsed = breakDefault ? Math.min(Number(trip.breakMin) || 0, e - s) : breakRec;", "breakUsed = Math.min(Number(trip.breakMin) || 0, e - s);"],
  ["근무", "연장 기준을 휴게 포함 근무로", "over = type === \"근무\" ? Math.max(0, worked - std) : 0;", "over = type === \"근무\" ? Math.max(0, e - s - std) : 0;"],
  ["근무", "같은 분 출퇴근(0분) 사라짐", "if (type !== \"휴무\" && s != null && e != null && e >= s)", "if (type !== \"휴무\" && s != null && e != null && e > s)"],
  ["이슈 시간", "겹친 이슈를 두 번 셈", "if (l && p <= l[1]) l[1]", "if (false) l[1]"],
  ["이슈 시간", "작업이 멈추지 않은 이슈도 셈", "if (!x.time || x.blocking === false) continue;", "if (!x.time) continue;"],
  ["이슈 시간", "휴게와 겹친 이슈를 두 번 뺌", "for (const [a, b] of g) sum -= Math.max(0, Math.min(q, b) - Math.max(p, a));", ""],
  ["이슈 시간", "자정 뒤 이슈를 다음 날로 안 옮김", "if (x.date === d && a < S && a + 864e5 < E) {", "if (false) {"],
  ["이슈 시간", "며칠 이어진 이슈가 사이의 날도 덮음", "if (d && x.date !== d && !(x.endTime && (x.endDate || x.date) === d) && !(a >= S && a < E)) continue;", ""],
  ["이슈 시간", "진행 중 이슈를 지금까지 안 셈", "issueSpan(x).open ? Date.now() : NaN;", "NaN;"],
  ["수집 확인", "확인 사이 휴게를 안 뺌", "brk += Math.max(0, Math.min(q, E) - Math.max(p, S)); }", "}"],
  ["수집 확인", "퇴근 뒤 확인을 퇴근에서 안 자름", "const E = endAbs != null ? Math.min(fix(t), endAbs) : fix(t);", "const E = fix(t);"],
  ["수집 확인", "직전 이후 수집률에 누적값 사용", "ieff: dp > 0 ? dm / dp : null", "ieff: dp > 0 ? c.m / p.pure : null"],
  ["수집률", "수집률을 근무로 나눔", "eff: p && p.pure ? c.m / p.pure : null", "eff: p && p.work ? c.m / p.work : null"],
  ["수집률", "근무 중에도 지금 시각 기준 수집률", "const eff = at_ ? last.eff : c != null && pure ? c / pure : null;", "const eff = c != null && pure ? c / pure : null;"],
  ["수집률", "퇴근하면 하루 전체로 다시 셈", "const eff = at_ ? last.eff : c != null && pure ? c / pure : null;", "const eff = at_ && !closed ? last.eff : c != null && pure ? c / pure : null;"],
  ["수집률", "시간당을 실제 일한 시간으로 나눔", "const rate = c != null && rWork ? c / rWork : null;", "const rate = c != null && rPure ? c / rPure : null;"],
  ["수집률", "퇴근 안 찍은 날을 마지막 확인까지로 안 셈", "const fromLast = noEnd && last && last.work != null;", "const fromLast = false;"],
  ["알림", "다른 이슈 안의 예전 기록도 알림", "(!x.endTime && x.legacyDone && !covered(x))", "(!x.endTime && x.legacyDone)"],
  ["알림", "근무 중 휴게 알림 기준 4시간 → 0", "(work || 0) >= 240", "(work || 0) >= 0"],
  ["출퇴근 규칙", "8시간 기준을 9시간으로", "span < 510 ? 30 : 60", "span < 540 ? 30 : 60"],
  ["목표", "이전 수집분 빠짐", "const prior = trip.goalPrior || 0;", "const prior = 0;"],
  ["목표", "수집 못 하는 날을 셈", "if ((trip.goalOff || []).includes(d)) return \"수집 못 하는 날\";", ""],
  ["목표", "마지막 날이 나머지를 안 가져감", "c.d === lastUsable ? needAll - given : ", ""],
  ["목표", "남은 휴게를 남은 근무에서 안 뺌", "const workLeft = Math.max(0, span - breakLeft)", "const workLeft = Math.max(0, span)"],
  ["목표", "지금 속도를 평소 속도로", "const cur = todayRate ?? rate;", "const cur = rate;"],
  ["목표", "마감일 끝 시각 무시", "if (d !== trip.goalDate || endT == null) return std;", "return std;"],
  ["교통", "식사 이동도 출근으로 잡음", "[\"\", \"출퇴근\"].includes(ridePurpose(r, [...(d.breaks || []), ...plan]))", "true"],
  ["교통", "식사 이동으로 정한 승차도 퇴근으로 잡음", "[\"\", \"출퇴근\"].includes(purposeOf(r))).sort", "true).sort"],
  ["교통", "메모 출근/퇴근을 출퇴근으로 안 봄", ": /출근|퇴근/.test(r.note || \"\") ? \"출퇴근\" : \"\");", ": \"\");"],
  ["경비", "시각이 달라도 같은 업체면 중복", "(x.time && r.time ? x.time === r.time : x.vendor.toLowerCase() === r.vendor.toLowerCase())", "(x.time === r.time || x.vendor.toLowerCase() === r.vendor.toLowerCase())"],
  ["교통", "휴게 중 Uber를 식사 이동으로 안 봄", "(r.category === \"교통\" && inBreak(r.time, breaks) ? \"식사 이동\" : \"\")", "\"\""],
  ["교통", "근무 중인 날 용도 없는 Uber로 퇴근", "(!live || purposeOf(r) === \"출퇴근\")", "true"],
  ["받기", "재시도 간격이 늘지 않음", "await sleep(base * 2 ** i);", "await sleep(base);"],
  ["받기", "일시 오류가 아니어도 재시도", "if (i + 1 >= tries || !RETRY_CODES.has(e?.code)) throw e;", "if (i + 1 >= tries) throw e;"],
  ["내보내기", "파일 이름에 용도가 빠짐", "${purposeOf(r) ? \"_\" + purposeOf(r).replace(/\\s/g, \"\") : \"\"}", ""],
  ["저장 공간", "장부가 가리키는 파일도 지움", "!refs.has(a.id) && age(a.createdAt) > rules.orphanGraceMs", "age(a.createdAt) > rules.orphanGraceMs"],
  ["저장 공간", "방금 올린 파일도 지움", "!refs.has(a.id) && age(a.createdAt) > rules.orphanGraceMs", "!refs.has(a.id)"],
  ["저장 공간", "캐시 개수 상한 없음", "i >= rules.cacheMax || age(c.at) > rules.cacheMaxAgeMs", "age(c.at) > rules.cacheMaxAgeMs"],
  ["파일", "스캔본이 커도 씀", "scanBytes > 0 && scanBytes < origBytes * SCAN.keepBelow", "scanBytes > 0"],
  ["파일", "원본이 Mac에 있어도 스캔본을 원본으로 내보냄", "r.origId || (r.origArchived ? \"\" : r.fileId || \"\")", "r.origId || r.fileId || \"\""],
  ["파일", "보관 코드가 순서에 따라 달라짐", ".map((r) => `${r.id}:${r.sha256}`).sort().join", ".map((r) => `${r.id}:${r.sha256}`).join"],
  ["파일", "원본을 비운 영수증의 CSV 경로가 사라짐", "r.fileId || r.origArchived ? receiptPath(r) : \"\"", "r.fileId ? receiptPath(r) : \"\""],
  ["새 출장", "지난 출장의 이전 누적이 새 출장에 남음", "goalHours: 0, goalDate: \"\", goalPrior: 0, goalPriorNote", "goalHours: 0, goalDate: \"\", goalPriorNote"],
  ["새 출장", "지난 고객의 보고서 정보가 새 출장에 남음", ".slice(-1), report: {} });", ".slice(-1) });"],
  ["휴게 예약", "기록한 휴게가 예약을 대신하지 못함", "if (ps >= E || rec.some(([a, b]) => a < pe && b > ps)) continue;", "if (ps >= E) continue;"],
  ["휴게 예약", "아직 오지 않은 예약도 휴게로 셈", "if (ps >= E || rec.some", "if (rec.some"],
  ["휴게 예약", "이날만 예약이 무시됨", "if (Array.isArray(d?.breakPlan)) return { list: d.breakPlan, own: true };", ""],
  ["휴게 예약", "바꾼 예약이 지난 날에도 적용", "if (p.from <= date && (!p.to || date <= p.to)) e = p;", "e = p;"],
  ["휴게 예약", "기간 예약이 끝난 뒤에도 적용", "if (p.from <= date && (!p.to || date <= p.to)) e = p;", "if (p.from <= date) e = p;"],
  ["휴게 예약", "예약 휴게를 일찍 끝내도 기록 안 됨", "if (w.onBreak?.plan) return [...rec, { s: w.onBreak.s, e: n }];", ""],
  ["범위 변경", "보류·거절도 범위를 바꿈", "if (c.status === \"요청\" || c.status === \"수용\") {", "if (true) {"],
  ["범위 변경", "번호가 기록 순서를 안 따름", "(a.date + (a.time || \"99:99\") + a.createdAt).localeCompare(b.date + (b.time || \"99:99\") + b.createdAt)", "0"],
  ["누적", "이전 시간을 빼고 누적", "let cum = prior;", "let cum = 0;"],
  ["현장 메모", "빈 현장 메모도 남음", "a.filter((n) => n && String(n.text || \"\").trim())", "a.filter((n) => n)"],
  ["표시", "시간당 분 환산 빠짐", "`${Math.round(r * 60)}분`", "`${Math.round(r)}분`"],
];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mut-"));
const run = (f) => {
  const r = spawnSync(process.execPath, ["--test", "--test-reporter=spec", ...fs.readdirSync(path.join(__dirname, "unit")).filter((f) => f.endsWith(".test.js")).map((f) => path.join(__dirname, "unit", f))], { env: { ...process.env, CALC_APP: f }, encoding: "utf8" });
  const tests = Number((r.stdout.match(/^ℹ tests (\d+)/m) || [])[1] || 0), fails = Number((r.stdout.match(/^ℹ fail (\d+)/m) || [])[1] || 0);
  return { tests, fails };
};
// The unchanged copy must pass every test, or a "kill" would mean nothing.
const base = path.join(tmp, "base.html"); fs.writeFileSync(base, SRC);
const b0 = run(base);
if (!b0.tests || b0.fails) { console.log(`기준 실행이 통과하지 않음: 테스트 ${b0.tests}, 실패 ${b0.fails}`); process.exit(1); }
console.log(`기준: 테스트 ${b0.tests}개 모두 통과\n`);
let killed = 0, bad = 0;
const rows = [];
for (const [area, what, a, b] of M) {
  const n = SRC.split(a).length - 1;
  if (n !== 1) { console.log(`SKIP  ${area} · ${what} (찾은 곳 ${n}개)`); bad++; continue; }
  const f = path.join(tmp, "app.html");
  fs.writeFileSync(f, SRC.replace(a, b));
  const { tests, fails } = run(f);
  if (!tests) { console.log(`SKIP  ${area} · ${what} (테스트가 돌지 않음)`); bad++; continue; }
  if (fails) killed++;
  rows.push([area, what, fails]);
  console.log(`${fails ? "KILL" : "LIVE"}  ${area} · ${what}${fails ? ` (실패 ${fails})` : ""}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n잡은 변이 ${killed}/${rows.length} (${Math.round((killed / rows.length) * 100)}%)`);
// Fails when a mutant can't be planted or survives, so CI notices a rule the tests stopped pinning.
process.exit(bad || killed < rows.length ? 1 : 0);
