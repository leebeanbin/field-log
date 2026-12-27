// 경비: 한도, 교통 용도, 중복 판정 — src/expense/rules.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, NOW, c, TRIP, D, day, iss, ms } = require("./setup");

test("경비: 팀 한도와 상태", () => {
  assert.equal(c.limitOf({ people: 3, perPerson: 80 }), 24000); // 3명 × $80 = $240, 100배 정수
  assert.deepEqual([...c.status(10000, 24000)], ["ok", "여유"]);
  assert.deepEqual([...c.status(19200, 24000)], ["warn", "주의"]); // 정확히 80%
  assert.deepEqual([...c.status(24000, 24000)], ["warn", "주의"]); // 한도와 같으면 아직 초과 아님
  assert.deepEqual([...c.status(24001, 24000)], ["over", "초과"]);
  assert.deepEqual([...c.status(5000, 0)], ["ok", "한도 없음"]);
  // 기본 한도 항목은 식비·기타, 교통은 한도 밖 경비
  const s = c.sums([{ category: "식비", cents: 1250 }, { category: "교통", cents: 3000 }, { category: "기타", cents: 50 }]);
  assert.deepEqual({ ...s }, { free: 1300, trans: 3000 });
});

// v37: Uber 용도. 모든 교통은 한도 밖 경비(정산, 한도 미차감)이고, 출퇴근 자동 기록에는 출퇴근(또는 용도 없음)만 쓴다.
test("교통 용도: 식사 이동은 퇴근으로 잡지 않고, 정산에는 용도별로 나뉨", () => {
  const ride = (time, cents, more = {}) => ({ date: D, time, category: "교통", vendor: "Uber", cents, ...more });
  const list = [ride("08:35", 1475, { note: "출근" }), ride("12:10", 1200, { purpose: "식사 이동" }), ride("18:30", 1288, { purpose: "출퇴근" }),
    ride("19:40", 1100, { purpose: "식사 이동" }), { date: D, time: "19:55", category: "식비", vendor: "Chili's", cents: 7930 }];
  const w = c.workOf(list, {}, TRIP);
  assert.equal(w.start, "08:35"); // 메모 "출근" → 출퇴근
  assert.equal(w.end, "18:30"); // 19:40 식사 이동은 퇴근이 아님
  assert.deepEqual({ ...c.sums(list) }, { free: 7930, trans: 1475 + 1200 + 1288 + 1100 }); // 교통은 모두 한도 밖 경비
  assert.equal(JSON.stringify(c.ridesBy(list)), JSON.stringify([["출퇴근", 1475 + 1288], ["식사 이동", 1200 + 1100]]));
  assert.equal(c.purposeOf({ category: "식비", purpose: "출퇴근" }), ""); // 교통이 아니면 용도 없음
  assert.equal(JSON.stringify(c.ridesBy([ride("10:00", 500)])), JSON.stringify([["기타 교통", 500]]));
});

// v38: 같은 날 같은 요금의 Uber 두 번(08:20, 12:50 모두 $12.45)은 중복이 아니다. 시각이 같아야 중복, 시각이 없을 때만 업체로 본다.
test("중복 판정: 같은 날 같은 금액이라도 시각이 다르면 다른 영수증", () => {
  const have = new Map([["a", { date: "2026-12-20", time: "08:20", vendor: "Uber", cents: 1245 }]]);
  assert.equal(c.findDuplicate(have, { date: "2026-12-20", time: "12:50", vendor: "Uber", cents: 1245 }), null);
  assert.equal(c.findDuplicate(have, { date: "2026-12-20", time: "08:20", vendor: "Uber", cents: 1245 }).id, "a"); // 같은 영수증 다시
  assert.equal(c.findDuplicate(have, { date: "2026-12-20", time: "", vendor: "uber", cents: 1245 }).id, "a"); // 시각을 못 읽으면 업체로
  assert.equal(c.findDuplicate(have, { date: "2026-12-20", time: "", vendor: "Lyft", cents: 1245 }), null);
});

// v39: 휴게 중에 탄 Uber는 식사 이동, 아직 근무 중인 날(오늘)은 출퇴근으로 표시된 Uber만 퇴근으로 쓴다.
test("교통 용도 추정: 휴게 시간의 Uber는 퇴근이 아님", () => {
  const ride = (date, time, more = {}) => ({ date, time, category: "교통", vendor: "Uber", cents: 1500, ...more });
  const breaks = [{ s: "12:00", e: "13:00" }, { s: "17:00", e: "18:00" }];
  // 지난 날: 08:20 출근(용도 없음), 16:45·17:50 저녁(용도 없음, 휴게 17~18시 안), 22:50 퇴근(용도 없음) → 22:50
  const past = c.workOf([ride(D, "08:20"), ride(D, "16:45"), ride(D, "17:50"), ride(D, "22:50")], { breaks }, TRIP);
  assert.equal(past.start, "08:20");
  assert.equal(past.end, "22:50");
  assert.equal(c.ridePurpose(ride(D, "16:45"), breaks), "식사 이동"); // 17:00 − 30분 안
  assert.equal(c.ridePurpose(ride(D, "18:10"), breaks), "식사 이동"); // 18:00 + 15분 안
  assert.equal(c.ridePurpose(ride(D, "18:20"), breaks), "");
  assert.equal(c.ridePurpose(ride(D, "17:30", { purpose: "업무 이동" }), breaks), "업무 이동"); // 정한 용도가 우선
  // 오늘(12/18): 휴게 기록이 없어도 용도 없는 19:40 Uber로 퇴근 처리하지 않음, 출퇴근으로 표시된 것만
  const T = "2026-12-18";
  assert.equal(c.workOf([ride(T, "08:20"), ride(T, "19:40")], {}, TRIP).end, "");
  assert.equal(c.workOf([ride(T, "08:20"), ride(T, "19:40", { purpose: "출퇴근" })], {}, TRIP).end, "19:40");
});

// v40: 영수증 받기 인프라 — 메시지 버스, 일시 오류 재시도, 파일 이름(폴더·ZIP 공통)
test("받기: 버스는 종류별·전체 구독, 재시도는 일시 오류만 1·2·4배 간격", async () => {
  const bus = c.createBus(), got = [];
  bus.on("saved", (m) => got.push("saved:" + m.job));
  const off = bus.on("*", (m) => got.push("*:" + m.type));
  bus.emit("saved", { job: 1 }); off(); bus.emit("failed", { job: 2 });
  assert.equal(JSON.stringify(got), JSON.stringify(["saved:1", "*:saved"])); // 구독 해제 뒤로는 안 받음
  const waits = [];
  let n = 0;
  const r = await c.withRetry(async () => { if (++n < 3) throw { code: "rate_limited" }; return "ok"; }, { base: 100, sleep: async (ms) => waits.push(ms) });
  assert.equal(r, "ok"); assert.equal(JSON.stringify(waits), "[100,200]"); // 1·2배
  n = 0;
  await assert.rejects(c.withRetry(async () => { n++; throw { code: "invalid_json" }; }, { sleep: async () => {} })); // 일시 오류가 아니면 바로 실패
  assert.equal(n, 1);
  n = 0;
  await assert.rejects(c.withRetry(async () => { n++; throw { code: "network" }; }, { tries: 3, sleep: async () => {} }));
  assert.equal(n, 3); // 세 번까지만
});

test("파일 이름: 날짜/구분/날짜_시각_업체[_용도]_금액USD — 폴더와 ZIP이 같은 규칙", () => {
  assert.equal(c.receiptPath({ date: "2026-12-20", time: "12:50", category: "교통", purpose: "식사 이동", vendor: "Uber", cents: 1245, fileType: "application/pdf" }), "2026-12-20/교통/2026-12-20_1250_Uber_식사이동_12.45USD.pdf");
  assert.equal(c.receiptPath({ date: "2026-12-20", time: "11:45", category: "식비", vendor: "Taco Bell (Uber Eats)", cents: 4615, fileType: "application/pdf" }), "2026-12-20/식비/2026-12-20_1145_UberEats-Taco-Bell_46.15USD.pdf");
  assert.equal(c.receiptPath({ date: "2026-12-16", time: "08:35", category: "교통", vendor: "Uber", cents: 1475, note: "출근", fileType: "application/pdf" }), "2026-12-16/교통/2026-12-16_0835_Uber_출퇴근_14.75USD.pdf"); // 메모로 출퇴근
});

// v42: 영수증 파일 — 사진은 스캔본(보여 주기·읽기) + 원본, 원본 보관 확인 코드
test("파일: 사진만 스캔본, 절반보다 작을 때만, 종이 영역 상자는 검증 뒤 여백 2%", () => {
  assert.equal(c.isPhoto("image/jpeg"), true); assert.equal(c.isPhoto("application/pdf"), false);
  assert.equal(c.keepScan(3_000_000, 74_000), true);   // 3MB 사진 → 74KB 스캔본
  assert.equal(c.keepScan(116_000, 241_000), false);   // 화면 캡처 PNG는 스캔본이 더 큼 → 그대로
  assert.equal(c.keepScan(100_000, 60_000), false);    // 절반보다 크면 얻는 것이 적음
  const bx = c.validBox([0.2, 0.1, 0.8, 0.9]); // 상자 바깥으로 2%씩
  [0.18, 0.08, 0.82, 0.92].forEach((v, i) => assert.ok(Math.abs(bx[i] - v) < 1e-9));
  assert.equal(c.validBox([0.5, 0.5, 0.55, 0.55]), null); // 너무 작음 → 자르지 않음
  assert.equal(c.validBox([0.8, 0.1, 0.2, 0.9]), null);   // 뒤집힘
  assert.equal(c.validBox("x"), null);
  assert.equal(JSON.stringify(c.originalOf({ fileId: "scan", fileType: "image/webp", origId: "orig", origType: "image/jpeg" })), JSON.stringify({ id: "orig", type: "image/jpeg" }));
  assert.equal(JSON.stringify(c.originalOf({ fileId: "pdf", fileType: "application/pdf" })), JSON.stringify({ id: "pdf", type: "application/pdf" }));
  assert.equal(c.originalOf({ fileId: "scan", fileType: "image/webp", origType: "image/jpeg", origArchived: true }).id, ""); // 원본은 Mac에
});

test("원본 보관 확인 코드: Mac(tools/receipts)과 같은 규칙 — 정렬한 'id:지문'의 SHA-256 앞 8글자", async () => {
  const rows = [{ id: "b", sha256: "2".repeat(64) }, { id: "a", sha256: "1".repeat(64) }, { id: "c", sha256: "" }];
  const code = await c.archiveCode(rows);
  const want = require("crypto").createHash("sha256").update(`a:${"1".repeat(64)}\nb:${"2".repeat(64)}`).digest("hex").slice(0, 8).toUpperCase();
  assert.equal(code, want.slice(0, 4) + "-" + want.slice(4)); // 지문 없는 c는 빠짐, 순서와 무관
});

// v43: 원본을 비운 영수증도 CSV에는 원본 경로와 지문이 남아야 Mac sync가 그 원본을 _검토로 옮기지 않음
test("내보내기 CSV: 원본을 Mac에 보관한 영수증도 첨부 경로·지문을 남김", () => {
  const r = { id: "r1", date: "2026-12-20", time: "08:20", category: "교통", purpose: "출퇴근", vendor: "Uber", cents: 1245, fileId: "", fileType: "application/pdf", origArchived: true, fileHash: "a".repeat(64), payer: "", note: "" };
  const csv = c.receiptsCsv([{ list: [r] }]);
  assert.match(csv, /2026-12-20\/교통\/2026-12-20_0820_Uber_출퇴근_12\.45USD\.pdf,r1,a{64}/);
  assert.doesNotMatch(c.receiptsCsv([{ list: [{ ...r, origArchived: false }] }]), /\.pdf/); // 파일이 아예 없는 영수증은 경로 없음
});
