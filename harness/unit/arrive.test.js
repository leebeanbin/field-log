// Uber 도착 시각: 영수증에서 내린 시각을 읽어 출퇴근 제안에 쓰되, 퇴근은 절대 앞당기지 않음 — src/expense/read.js, src/attendance/rules.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { c, TRIP } = require("./setup");

// 지어낸 메일 본문 (실제 영수증 값 아님)
const MAIL = `| Dec 3, 2026 9:05 PM |\n| Total | $9.10 |\n| Payments |\n| 12/3/26 9:24 PM |\n| Trip details |\n| 2.10 miles, 9 minutes |\n| 9:13 PM |\n| 100 Sample St |\n| 9:24 PM |\n| 200 Example Ave |`;

test("hhmm: 12시간제·24시간제를 HH:MM으로", () => {
  assert.equal(c.hhmm("9:24 PM"), "21:24");
  assert.equal(c.hhmm("12:05 AM"), "00:05");
  assert.equal(c.hhmm("12:40 PM"), "12:40");
  assert.equal(c.hhmm("7:02"), "07:02");
  assert.equal(c.hhmm("25:00"), "");
  assert.equal(c.hhmm("13:00 PM"), "");
  assert.equal(c.hhmm(""), "");
});

test("rideArrive: Trip details의 두 번째 시각(내린 시각), 맨 위·결제 시각은 아님", () => {
  assert.equal(c.rideArrive(MAIL), "21:24");
  assert.equal(c.rideArrive("| Dec 3, 2026 9:05 PM | no details"), "");
  assert.equal(c.rideArrive("Trip details | 9:13 PM |"), "", "시각 하나뿐이면 비움");
});

test("withArrive: 메일 본문이 모델보다 우선, 교통만", () => {
  assert.equal(c.withArrive({ category: "교통", arrive: "21:10" }, MAIL).arrive, "21:24");
  assert.equal(c.withArrive({ category: "식비" }, MAIL).arrive, undefined);
});

test("normalize·checkQueued: 도착 시각은 교통에만, 형식 검사", () => {
  const base = { is_receipt: true, date: "2026-12-03", time: "21:05", vendor: "Uber", amount: 9.1 };
  assert.equal(c.normalize({ ...base, category: "교통", arrive: "9:24 PM" }).arrive, "21:24");
  assert.equal(c.normalize({ ...base, category: "식비", arrive: "21:24" }).arrive, undefined);
  assert.equal(c.normalize({ ...base, category: "교통", arrive: "<b>" }).arrive, undefined);
  assert.equal(c.checkQueued({ date: "2026-12-03", time: "21:05", category: "교통", cents: 910, arrive: "21:24" }).arrive, "21:24");
  assert.equal(c.checkQueued({ date: "2026-12-03", time: "21:05", category: "교통", cents: 910, arrive: "x" }).arrive, undefined);
});

const ride = (time, arrive, purpose = "출퇴근") => ({ date: "2026-12-03", time, arrive, category: "교통", purpose, cents: 900 });
const T = { ...TRIP, autoClock: true };

test("출퇴근 제안: 출근은 현장 도착, 퇴근은 숙소 도착 시각", () => {
  const w = c.workOf([ride("08:19", "08:34"), ride("22:19", "22:30")], {}, T);
  assert.equal(w.start, "08:34");
  assert.equal(w.end, "22:30");
});

test("원칙: 퇴근은 절대 앞당겨지지 않음", () => {
  // 잘못 읽은 도착 시각(영수증 시각보다 이름)은 버리고 영수증 시각
  assert.equal(c.workOf([ride("08:19", ""), ride("22:19", "22:10")], {}, T).end, "22:19");
  // 3시간 넘는 차이도 잘못 읽은 것으로 봄
  assert.equal(c.workOf([ride("08:19", ""), ride("18:00", "23:30")], {}, T).end, "18:00");
  // 자정을 넘긴 도착은 다음 날로 (늦어지는 쪽)
  const w = c.workOf([ride("08:19", ""), ride("23:55", "00:12")], {}, T);
  assert.equal(w.end, "00:12");
  assert.ok(w.worked >= c.workOf([ride("08:19", ""), ride("23:55", "")], {}, T).worked);
  // 직접 넣은 퇴근은 그대로
  assert.equal(c.workOf([ride("08:19", "08:34"), ride("22:19", "22:30")], { end: "22:45" }, T).end, "22:45");
  // 도착 시각이 없는 옛 기록은 영수증 시각
  assert.equal(c.workOf([ride("08:19", ""), ride("22:19", "")], {}, T).end, "22:19");
});

test("mailQuery: Gmail 날짜는 UTC 자정 기준이라 앞뒤 이틀 (PST 저녁 영수증 누락 방지)", () => {
  const q = c.mailQuery("uber", ["2026-12-15"]);
  assert.match(q, /after:2026\/12\/13/);
  assert.match(q, new RegExp("before:" + c.addDays(c.todayStr(), 2).replace(/-/g, "/")));
});

test("mailView: 메일 영수증 본문을 읽기 좋게 (표 칸·추적 링크·빈 줄 정리, 글자만)", () => {
  // 지어낸 본문, Gmail이 HTML 영수증을 글자로 바꾼 모양
  const body = "| | |\n\n| |\n| Dec 3, 2026 9:05 PM |\n\n| |\n| | Refunded |\n\n| Total | $9.10 |\n\n| Service Fee [](https://email.example.com/c/abc) | $1.00 |\n| Want to review? | [My orders](https://email.example.com/c/def) |\nhttps://click.example.com/track?x=1\n[image: Logo]\n<script>alert(1)</script>";
  assert.equal(c.mailView(body), "Dec 3, 2026 9:05 PM\n\nRefunded\n\nTotal  $9.10\n\nService Fee  $1.00\nWant to review?  My orders\n<script>alert(1)</script>");
  assert.equal(c.mailView(""), "");
  assert.equal(c.mailView("a\r\n\r\n\r\n\r\nb"), "a\n\nb", "빈 줄은 하나만");
  assert.equal(c.mailView("x".repeat(7000)).length, 6000, "6000자까지");
  assert.equal(c.mailView("See [](javascript:alert(1)) here"), "See [](javascript:alert(1)) here", "http 링크가 아니면 건드리지 않음(어차피 글자로만 보임)");
});

test("mailLink: 메일 링크에서 계정 주소(authuser) 빼기, mail.google.com만", () => {
  // 지어낸 주소
  assert.equal(c.mailLink("https://mail.google.com/mail/?authuser=someone@example.com#all/thread-f:1|msg-f:2"), "https://mail.google.com/mail/#all/thread-f:1|msg-f:2");
  assert.equal(c.mailLink("https://mail.google.com/mail/u/0/?authuser=a%40example.com&view=pt#inbox/x"), "https://mail.google.com/mail/u/0/?view=pt#inbox/x");
  assert.equal(c.mailLink("https://mail.google.com/mail/?view=pt&authuser=a@example.com"), "https://mail.google.com/mail/?view=pt");
  assert.equal(c.mailLink("https://mail.google.com/mail/#inbox/x"), "https://mail.google.com/mail/#inbox/x", "없으면 그대로");
  assert.equal(c.mailLink("javascript:alert(1)"), "");
  assert.equal(c.mailLink("https://evil.example.com/?authuser=a@example.com"), "");
  assert.equal(c.mailLink(undefined), "");
});
