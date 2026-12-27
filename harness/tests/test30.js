// 용역 보고서(v51): 기본 양식(업무 개요 · 과제 개요 · 수행 범위 및 목표 · 제약사항 · 결론)을 기록에서 조립하고,
// 설정의 보고서 정보가 1장에 들어가며, 양식 문서를 넣으면 구성만 뽑아 저장(내용·이름은 저장 안 함)하고 그 양식으로 쓰게 하고,
// Word(.doc)로 저장한다.
const { chromium } = require("playwright-core");
const { EXE, BASE } = require("../env");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) throw new Error("check failed: " + what); };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.install({ time: new Date(2026, 11, 21, 15, 0, 0) });
  await p.goto(BASE); await p.waitForSelector("#tabs");
  await p.evaluate(() => {
    const S = (k, v) => window.__db.seed(k, v);
    S("config/trip", { name: "데모 출장", people: 3, perPerson: 80, goalHours: 80, goalDate: "2026-12-30", goalEndTime: "18:00", goalPrior: 600, goalOff: ["2026-12-25"] });
    for (const [d, c] of [["2026-12-19", 380], ["2026-12-20", 300], ["2026-12-21", 210]]) S("days/" + d, { start: "08:00", end: d === "2026-12-21" ? "" : "18:00", collect: c, log: "작업" });
    S("days/2026-12-20", { start: "08:00", end: "18:00", collect: 300, notes: [{ t: "12:00", text: "리허설로 밖에서 식사", kind: "메모", refs: [] }] });
    S("issues/a", { date: "2026-12-20", time: "10:00", endDate: "2026-12-20", endTime: "11:30", kind: "자재·장비", text: "벨트 모터 교체", updates: [] });
    S("issues/b", { date: "2026-12-21", time: "08:30", endTime: "", kind: "자재·장비", text: "컨베이어 지연", blocking: false, updates: [] });
    S("issues/c", { date: "2026-12-19", time: "14:00", endDate: "2026-12-19", endTime: "14:20", kind: "안전", text: "안전 교육", updates: [] });
    S("changes/c1", { date: "2026-12-19", scenario: "박스", item: "레코딩 길이", change: "단축", status: "요청", from: "고객" });
    S("changes/c2", { date: "2026-12-20", scenario: "박스", item: "", change: "종료", status: "수용", from: "고객" });
    S("changes/c3", { date: "2026-12-19", scenario: "마카롱", item: "", change: "추가", status: "요청", from: "고객" });
  });
  await sleep(800);
  const txt = (s) => p.locator(s).first().textContent().catch(() => "");
  await p.click('[data-tab="report"]'); await sleep(200);
  await p.click('#rMode button:has-text("용역 보고서")'); await sleep(400);
  // The preview draws the report (tables as tables), so a table row reads as its cells separated by tabs.
  let pv = await p.locator('#formalReport [id$="Preview"]').first().innerText().catch(() => "");
  const row = (...c) => new RegExp("(^|\\n)" + c.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+") + "(\\s|$)").test(pv); // a row starting with these cells
  // 오늘(12/21)은 08:00 출근 · 15:00 근무 중 · 휴게 없음: 7시간 일했으니 법정 휴게 30분만 빼서 6.5h (합계 24.5h). 기본 휴게 1시간은 8시간 30분을 넘긴 뒤에 다 빠집니다.
  check(/용역 중간 보고서/.test(pv) && /1\. 업무 개요/.test(pv) && /2\. 과제 개요/.test(pv) && /3-1\. 데이터 수집 목표 및 실적/.test(pv) && /4\. 수행 중 제약사항/.test(pv) && /5\. 결론/.test(pv), "기본 양식 다섯 장");
  check(row("총 목표량", "80.0h") && row("누적 수집", "24.8h (이전 수집 10.0h 포함)") && row("달성률", "31.0%") && row("합계", "14.8h", "24.5h", "65%", "36분"), "3-1 목표·누적(이전 포함)·달성률");
  check(row("박스", "12/20(일) 수집 종료") && row("마카롱", "추가됨"), "3-2 시나리오: 박스 종료, 마카롱 추가");
  check(/4-1\. 장비·자재 문제 \(2건\)/.test(pv) && /벨트 모터 교체 — 1:30 중단/.test(pv) && /12\/20\(일\) 수집 5\.0h \(수집률 \d+%\) · 이슈 1건, 작업 멈춤 1:30 — 주요: 벨트 모터 교체/.test(pv) && /컨베이어 지연 — 작업 느려짐 이슈\(작업은 계속\)/.test(pv) && /4-2\. 안전/.test(pv) && /현장 현장 메모/.test(pv) && /리허설로 밖에서 식사/.test(pv), "4장: 종류별 묶음·멈춘 시간·작업 느려짐 이슈·현장 메모");
  check(/비어 있음: 업무명, 업무내용, 담당자, 업무수행장소, 과제 개요/.test(await txt("#formalReport")), "보고서 정보가 비면 알림");
  // 보고서 정보 채우기 → 1장에 들어감
  await p.click('#formalReport button:has-text("채우기")'); await p.waitForSelector("#rpName");
  await p.fill("#rpName", "Data 수집 용역"); await p.fill("#rpScope", "로봇 원격 조작 데이터 수집"); await p.fill("#rpOwner", "담당 A"); await p.fill("#rpPlace", "현장 2층");
  await p.fill("#rpSummary", "로봇 학습용 작업 데이터를 수집한다.");
  await p.click("#setSave"); await sleep(500);
  pv = await p.locator('#formalReport [id$="Preview"]').first().innerText().catch(() => "");
  check(row("업무명", "Data 수집 용역") && row("업무수행장소", "현장 2층") && /로봇 학습용 작업 데이터를 수집한다\./.test(pv), "보고서 정보가 1·2장에");
  // Word로 저장
  await p.click("#fmDoc"); await sleep(400);
  const dl = await p.evaluate(() => (window.__downloads || []).map((d) => ({ f: d.filename, t: new TextDecoder().decode(Uint8Array.from(atob(d.b64), (ch) => ch.charCodeAt(0))) })));
  check(dl.length === 1 && /중간보고서_2026-12-21\.docx$/.test(dl[0].f) && dl[0].t.startsWith("PK") && /word\/document\.xml/.test(dl[0].t) && /1\. 업무 개요/.test(dl[0].t) && /<w:tbl>/.test(dl[0].t), "Word(.docx): 제목·표가 있는 문서");
  require("fs").writeFileSync(require("os").tmpdir() + "/test30.docx", Buffer.from(await p.evaluate(() => window.__downloads[0].b64), "base64"));
  // 양식 문서 넣기: 구성만 뽑아 저장(문서의 이름·숫자는 저장 안 함)
  await p.evaluate(() => { window.__sampleFake = (prompt) => /양식/.test(prompt) ? { title: "용역 완료 보고서", sections: [{ no: "1", title: "업무 개요", kind: "table", columns: ["항목", "내용"], hint: "업무명·기간·담당 표" }, { no: "2", title: "월별 실적", kind: "table", columns: ["월", "목표", "실적"] }, { no: "3", title: "결론", kind: "text" }] } : { is_receipt: false }; });
  await p.setInputFiles("#fmAdd", { name: "외부 용역 보고서.txt", mimeType: "text/plain", buffer: Buffer.from("1. 업무 개요\n담당자 홍길동\n총 목표량 1,272h\n2. 월별 실적\n3. 결론") });
  await sleep(800);
  const prompts = await p.evaluate(() => window.__samplePrompts || []);
  check(prompts.some((x) => /이름, 회사·거래처 이름.*옮기지 마라/.test(x) && /홍길동/.test(x)), "문서를 읽을 때: 이름·숫자는 옮기지 말라고 지시");
  const tpl = await p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith("templates/")).map(([, v]) => v));
  check(tpl.length === 1 && tpl[0].outline.sections.length === 3 && !JSON.stringify(tpl[0]).includes("홍길동") && !JSON.stringify(tpl[0]).includes("1,272"), "저장된 양식엔 구성만(이름·숫자 없음)");
  check(await p.getAttribute('#fmTpl button:has-text("외부 용역 보고서")', "aria-pressed") === "true", "넣은 양식이 골라짐");
  // 그 양식으로 Claude 초안: 양식 구성과 기록이 함께 감
  await p.evaluate(() => { window.__sampleText = () => "용역 완료 보고서\n1. 업무 개요\n| 항목 | 내용 |\n|---|---|\n| 업무명 | Data 수집 용역 |"; });
  await p.click('#formalReport button:has-text("Claude로 초안")'); await sleep(700);
  const tp = await p.evaluate(() => (window.__textPrompts || []).at(-1) || "");
  check(/\[양식\]/.test(tp) && /2\. 월별 실적 — table \(월 \| 목표 \| 실적\)/.test(tp) && /\[기록\]/.test(tp) && /3-1\. 데이터 수집 목표 및 실적/.test(tp), "초안 요청에 양식 구성 + 기록");
  check(/Data 수집 용역/.test(await p.inputValue('#formalReport textarea[id$="Text"]')), "초안이 보고서 칸에");
  await p.click("#fmDel"); await sleep(400);
  check(await p.evaluate(() => [...window.__store.keys()].filter((k) => k.startsWith("templates/")).length) === 0, "양식 지우기");
  const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(!over, "가로 넘침 없음");
  console.log("errors:", errs.length ? errs : "none");
  await b.close();
})().catch((e) => { console.error("CRASH", e.message.slice(0, 400)); process.exit(1); });
