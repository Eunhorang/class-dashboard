/*
 * 학급 대시보드 — 저장
 * 자료를 이 브라우저의 localStorage에 둔다. 옛 탭이 저장할 때를 대비해 업무와 급식 기록 사본도 남긴다.
 * 다른 컴퓨터로 옮기거나 학교 컴퓨터가 초기화될 때를 대비해 백업 파일로 내보내고 되살린다.
 */
(function (CD) {
  'use strict';

  const KEY = 'class-dashboard/v1';
  const TASK_COPY_KEY = 'class-dashboard/tasks-copy-v1';
  const LUNCH_COPY_KEY = 'class-dashboard/lunch-copy-v1';
  const BEFORE_KEY = 'class-dashboard/before-restore';
  const PREVIOUS_DAYS = 30;
  const UNREADABLE_PREFIX = KEY + '-unreadable-';
  const WHEEL_KEY = 'bingle-wheel/v1';
  const D = CD.date;

  const DEFAULT_PERIODS = [
    { label: '1교시', start: '09:00', end: '09:40' },
    { label: '2교시', start: '09:50', end: '10:30' },
    { label: '3교시', start: '10:40', end: '11:20' },
    { label: '4교시', start: '11:30', end: '12:10' },
    { label: '점심', start: '12:10', end: '13:00', rest: true },
    { label: '5교시', start: '13:00', end: '13:40' },
    { label: '6교시', start: '13:50', end: '14:30' },
  ];
  const DAYS = ['월', '화', '수', '목', '금'];
  const TASK_CATEGORIES = ['공문', '나이스', '학부모', '기타'];
  const TASK_WEEKDAYS = D.WEEK.slice(1).concat(D.WEEK[0]);

  /* ---------- 빈 자료 ---------- */
  function blank() {
    const t = Date.now();
    const grid = {};
    DAYS.forEach((d) => { grid[d] = DEFAULT_PERIODS.map(() => ''); });
    return {
      v: 1,
      meta: { createdAt: t, updatedAt: t, lastBackupAt: 0, sample: false, edited: false, replaceId: '' },
      profile: { title: '우리 반', year: new Date().getFullYear() + '학년도', motto: '' },
      features: {},
      students: [],
      // changes: 날짜별로 바꾼 시간표 { 'YYYY-MM-DD': { off: 수업 없음, row: [교시별 과목], note } }
      timetable: { days: DAYS.slice(), periods: CD.clone(DEFAULT_PERIODS), grid, changes: {} },
      notices: [],
      homework: [],
      forms: [],
      missions: [],
      reading: { log: {} },
      // 급식 다 먹기: 날짜 → 학생 id → 도장 찍은 때
      lunch: { log: {} },
      roles: { list: [], log: {} },
      budget: { base: 0, entries: [] },
      events: [],
      // 업무 할 일: 같은 배열에 할 일과 끝낸 회차를 담는다. doneAt이 0이면 할 일
      tasks: [],
      links: [],
      games: { chosung: [], ox: [], updown: { min: 1, max: 100 }, ten: { target: 10 }, speed: { sec: 90, set: '' }, bingo: { max: 50 }, memory: { n: 9, sec: 10, mix: false }, tap: { n: 25 } },
      pick: { picks: [] },
      timer: { last: 300 },
      prefs: { sound: true },
      // 출결: 날짜 → 학생 id → { s: 결석·지각·조퇴·결과, r: 사유, m: 메모 }. 기록이 없으면 출석
      attendance: { log: {}, taken: {} },
      // 관찰 기록: { id, date, sids:[], cat, text, at }
      notes: [],
      // 평가: { id, kind: 'perf'(수행평가)|'unit'(단원평가), subject, title, date, max(단원평가 만점), note, res: { 학생 id: 'top'|'good'|'fair' 또는 점수 }, at }
      grades: [],
      // 자리 배치: 줄·칸, 짝으로 붙이기, 자리마다 학생 id(앞 왼쪽부터 줄 순서), 고정·앞자리·떨어뜨릴 짝, 보는 방향
      seats: { rows: 5, cols: 6, pair: true, cells: [], fixed: {}, front: {}, apart: [], view: 'student', at: 0 },
      // QR 코드: 최근에 만든 것
      qr: { recent: [] },
      // 나이스 교육정보 개방 포털: 교육청 코드, 학교 코드, 학교 이름, 인증키(선택)
      neis: { office: '', code: '', name: '', key: '' },
      // 학교 일정 구글 시트: 시트 주소와 숨길 구분. 받은 일정은 school-sheet.js가 따로 담는다
      schoolSheet: { url: '', off: ['유치원'] },
      // 칭찬 온도계: 반 전체가 모으는 도장. log는 이번 목표의 도장들, rounds는 지난 목표
      praise: { goal: 30, reward: '', count: 0, log: [], rounds: [], reasons: ['정리 정돈', '조용히 이동', '모둠 협동', '인사 잘하기', '급식 예절', '친구 돕기'] },
      // 알림장에 자주 쓰는 문장
      noticePhrases: ['실내화 가져오기', '체육복 입고 오기', '우유갑 씻어서 가져오기', '독서록 한 편 쓰기', '알림장 부모님께 보여 드리기', '가정통신문 부모님께 드리기', '수학 익힘책 풀기', '받아쓰기 연습하기'],
      // 조용히 신호등: 민감도(1~10)
      quiet: { sens: 5 },
    };
  }

  /* ---------- 처음 열었을 때 보여 줄 예시 (모두 지어낸 자료) ---------- */
  const SAMPLE_NAMES = ['김민준', '이서연', '박도윤', '최하은', '정지호', '강서아', '조시우', '윤하윤', '장예준', '임지우', '한수아', '오은우', '서지아', '신유준', '권채원', '황이안', '안다은', '송주원', '전서진', '홍예린', '문건우', '양소율', '손현우', '배지안', '백태윤'];

  function sample() {
    const s = blank();
    const today = D.iso();
    // 예시 날짜가 주말에 걸리면 다음 평일로 미룬다
    const wd = (n) => { let d = D.addDays(today, n); while (['토', '일'].includes(D.weekday(d))) d = D.addDays(d, 1); return d; };
    const pd = (n) => { let d = D.addDays(today, -n); while (['토', '일'].includes(D.weekday(d))) d = D.addDays(d, -1); return d; };
    s.meta.sample = true;
    s.profile = { title: '3학년 2반', year: new Date().getFullYear() + '학년도', motto: '서로 돕고 함께 웃는 반' };
    s.students = SAMPLE_NAMES.map((name, i) => ({ id: CD.uid(), no: i + 1, name, note: '', left: false }));
    const ids = s.students.map((x) => x.id);
    const doneFor = (count) => { const o = {}; ids.slice(0, count).forEach((id) => { o[id] = Date.now(); }); return o; };
    const g = s.timetable.grid;
    g['월'] = ['국어', '수학', '체육', '음악', '', '사회', '창체'];
    g['화'] = ['수학', '국어', '과학', '미술', '', '미술', '영어'];
    g['수'] = ['국어', '영어', '수학', '체육', '', '도덕', ''];
    g['목'] = ['과학', '과학', '국어', '수학', '', '사회', '창체'];
    g['금'] = ['국어', '수학', '영어', '음악', '', '체육', ''];
    s.notices = [{ id: CD.uid(), date: today, items: ['수학 익힘책 52~53쪽 풀기', '수요일에 체육복 입고 오기', '우유갑 씻어서 가져오기', '독서록 한 편 쓰기'] }];
    s.homework = [
      { id: CD.uid(), title: '독서록 쓰기', due: wd(2), createdAt: Date.now(), done: doneFor(21) },
      { id: CD.uid(), title: '수학 익힘책 52~53쪽', due: wd(1), createdAt: Date.now(), done: doneFor(9) },
    ];
    s.forms = [{ id: CD.uid(), title: '현장체험학습 동의서', due: wd(1), createdAt: Date.now(), done: doneFor(18) }];
    s.missions = [{ id: CD.uid(), title: '줄넘기 100번 넘기', due: '', createdAt: Date.now(), done: doneFor(15) }];
    s.reading.log[today] = doneFor(22);
    s.lunch.log[today] = doneFor(19);
    s.lunch.log[pd(1)] = doneFor(ids.length);
    s.attendance.log[today] = { [ids[22]]: { s: 'absent', r: 'sick', m: '감기' }, [ids[24]]: { s: 'late', r: 'other', m: '' } };
    s.attendance.taken[today] = Date.now();
    s.notes = [
      { id: CD.uid(), date: pd(6), sids: [ids[0]], cat: 'study', text: '수학 시간에 분수 그림을 친구에게 차근차근 설명해 줌.', at: Date.now() },
      { id: CD.uid(), date: pd(3), sids: [ids[4], ids[9]], cat: 'friend', text: '모둠 활동에서 역할을 나누고 서로 도와 발표를 끝까지 해냄.', at: Date.now() },
      { id: CD.uid(), date: pd(1), sids: [ids[0]], cat: 'praise', text: '쉬는 시간에 바닥에 떨어진 쓰레기를 스스로 주움.', at: Date.now() },
    ];
    // 평가 예시: 다 적은 수행평가, 적는 중인 수행평가, 결석한 학생 하나만 빈 단원평가
    const lv = (top, fair, upto) => Object.fromEntries(ids.slice(0, upto).map((id, i) => [id, top.includes(i) ? 'top' : fair.includes(i) ? 'fair' : 'good']));
    const scores = [100, 95, 90, 85, 100, 70, 95, 80, 90, 100, 65, 85, 90, 95, 75, 55, 100, 85, 90, 80, 95, 60, null, 85, 90];
    s.grades = [
      { id: CD.uid(), kind: 'perf', subject: '국어', title: '인물의 마음 짐작하며 읽기', date: pd(8), max: 0, note: '인물의 말과 행동을 근거로 마음을 짐작해 말할 수 있다.', res: lv([0, 3, 6, 9, 13, 17, 21], [5, 15, 22], ids.length), at: Date.now() },
      { id: CD.uid(), kind: 'perf', subject: '체육', title: '긴 줄넘기 함께 넘기', date: pd(4), max: 0, note: '', res: lv([1, 4, 8, 12], [10, 16], 18), at: Date.now() },
      { id: CD.uid(), kind: 'unit', subject: '수학', title: '3단원 나눗셈', date: pd(2), max: 100, note: '', res: Object.fromEntries(ids.map((id, i) => [id, scores[i]]).filter(([, v]) => v != null)), at: Date.now() },
    ];
    s.seats.cells = ids.map((_, i) => ids[(i * 7) % ids.length]);
    s.seats.at = Date.now();
    s.qr.recent = [{ text: 'https://primary.ebs.co.kr/', title: 'EBS 초등', at: Date.now() }];
    s.praise.reward = '금요일 6교시에 다 같이 영화 보기';
    s.praise.count = 18;
    s.praise.log = [['정리 정돈', 4], ['모둠 협동', 3], ['조용히 이동', 2]].map(([why, n], i) => ({ at: Date.now() - (i + 1) * 3600000, n, why }));
    const roleNames = ['칠판 지우기', '우유 나르기', '창문 열고 닫기', '분리수거', '책꽂이 정리', '화분에 물 주기', '불 끄기', '급식차 정리', '학습지 나눠 주기', '신발장 정리', '복도 줄 세우기', '컴퓨터 끄기'];
    s.roles.list = roleNames.map((name, i) => ({ id: CD.uid(), name, sids: [ids[i * 2], ids[i * 2 + 1]].filter(Boolean) }));
    s.roles.log[today] = {};
    s.roles.list.slice(0, 9).forEach((r) => { s.roles.log[today][r.id] = Date.now(); });
    s.budget = {
      base: 300000,
      entries: [
        { id: CD.uid(), date: D.addDays(today, -20), kind: 'out', item: '학급 문고 책 5권', amount: 62000, memo: '' },
        { id: CD.uid(), date: D.addDays(today, -12), kind: 'out', item: '미술 활동 재료', amount: 38500, memo: '' },
        { id: CD.uid(), date: D.addDays(today, -3), kind: 'out', item: '생일 축하 간식', amount: 24000, memo: '' },
      ],
    };
    s.events = [
      { id: CD.uid(), date: wd(2), title: '학부모 공개수업', scope: 'school', memo: '' },
      { id: CD.uid(), date: wd(4), title: '현장체험학습', scope: 'school', memo: '' },
      { id: CD.uid(), date: wd(10), title: '독서 골든벨', scope: 'class', memo: '' },
      { id: CD.uid(), date: wd(26), title: '학예회', scope: 'school', memo: '' },
    ];
    const friday = D.addDays(today, (5 - D.WEEK.indexOf(D.weekday(today)) + 7) % 7);
    s.tasks = [
      { title: '현장체험학습 공문 제출하기', due: pd(1), category: '공문', memo: '결재를 확인하고 제출해요.' },
      { title: '학부모 상담 시간 안내하기', due: today, category: '학부모' },
      { title: '주간 학습 안내 올리기', due: friday, repeat: { kind: 'weekly', days: ['금'] } },
      { title: '교실 비품 확인하기', due: '', category: '기타' },
    ].map((task) => ({ id: CD.uid(), category: '', memo: '', repeat: null, doneAt: 0, ...task }));
    s.links = [
      { id: CD.uid(), title: 'EBS 초등', url: 'https://primary.ebs.co.kr/', memo: '교과 영상' },
      { id: CD.uid(), title: '에듀넷', url: 'https://www.edunet.net/', memo: '교육 자료' },
      { id: CD.uid(), title: '디지털교과서', url: 'https://webdt.edunet.net/', memo: '' },
      { id: CD.uid(), title: '똑똑! 수학탐험대', url: 'https://www.toctocmath.kr/', memo: '수학 연습' },
      { id: CD.uid(), title: '표준국어대사전', url: 'https://stdict.korean.go.kr/', memo: '낱말 뜻 찾기' },
    ];
    s.games.chosung = [
      { id: CD.uid(), title: '과일', words: ['사과', '바나나', '포도', '딸기', '수박', '귤', '복숭아', '파인애플'] },
      { id: CD.uid(), title: '우리 학교', words: ['운동장', '도서관', '급식실', '교실', '보건실', '과학실'] },
    ];
    s.games.ox = [
      {
        id: CD.uid(),
        title: '생활 상식',
        items: [
          { q: '거미는 곤충이다.', a: false, why: '거미는 다리가 8개라서 곤충이 아니에요.' },
          { q: '물은 0도에서 얼기 시작한다.', a: true, why: '' },
          { q: '우리나라 국기의 이름은 태극기다.', a: true, why: '' },
          { q: '고래는 물고기다.', a: false, why: '고래는 새끼를 낳아 젖을 먹이는 포유류예요.' },
        ],
      },
    ];
    return s;
  }

  /* ---------- 불러온 값 다듬기 (깨진 값이 와도 멈추지 않게) ---------- */
  const str = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 200);
  const arr = (v) => (Array.isArray(v) ? v : []);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const isoOr = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
  const idOr = (v) => (typeof v === 'string' && v ? v.slice(0, 40) : CD.uid());
  function doneMap(v) {
    const o = {};
    for (const [k, t] of Object.entries(obj(v))) if (k && t) o[k] = Number(t) || 1;
    return o;
  }
  /** 아침독서·급식처럼 날짜마다 도장을 모은 기록 */
  function dayLog(v) {
    const log = {};
    for (const [day, m] of Object.entries(obj(obj(v).log))) if (isoOr(day)) log[day] = doneMap(m);
    return { log };
  }
  function checkItems(list) {
    return arr(list).map((x) => ({ id: idOr(x && x.id), title: str(x && x.title, 80), due: isoOr(x && x.due), createdAt: Number(x && x.createdAt) || Date.now(), done: doneMap(x && x.done), archived: !!x && x.archived === true })).filter((x) => x.title);
  }
  function taskDate(value) {
    const day = typeof value === 'string' ? D.parse(value) : null;
    return day && D.iso(day) === value ? value : '';
  }
  function taskRepeat(value) {
    const r = obj(value);
    if (r.kind === 'weekly') {
      const days = TASK_WEEKDAYS.filter((day) => arr(r.days).includes(day));
      if (days.length) return { kind: 'weekly', days };
    }
    if (r.kind === 'monthly' && Number.isInteger(r.day) && r.day >= 1 && r.day <= 31) return { kind: 'monthly', day: r.day };
    return null;
  }
  function taskItems(value) {
    const tasks = [];
    const ids = new Set();
    for (const item of arr(value)) {
      const x = obj(item);
      const title = typeof x.title === 'string' ? str(x.title, 80) : '';
      if (!title) continue;
      let id = idOr(x.id);
      while (ids.has(id)) id = CD.uid();
      ids.add(id);
      const due = taskDate(x.due);
      tasks.push({
        id, title, due,
        category: TASK_CATEGORIES.includes(x.category) ? x.category : '',
        memo: typeof x.memo === 'string' ? str(x.memo, 200) : '',
        repeat: due ? taskRepeat(x.repeat) : null,
        doneAt: Number.isSafeInteger(x.doneAt) && x.doneAt > 0 && taskDate(D.iso(new Date(x.doneAt))) ? x.doneAt : 0,
      });
    }
    return tasks;
  }

  function normalize(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
    const s = blank();
    const m = obj(raw.meta);
    const createdAt = Number(m.createdAt) || Date.now();
    const updatedAt = Number(m.updatedAt) || createdAt;
    s.meta = {
      createdAt, updatedAt, lastBackupAt: Number(m.lastBackupAt) || 0, sample: !!m.sample,
      edited: m.edited === true || (m.edited == null && updatedAt > createdAt), // 예전 자료에도 수정한 때가 남아 있다
      replaceId: str(m.replaceId, 40),
    };
    const p = obj(raw.profile);
    s.profile = { title: str(p.title, 40) || '우리 반', year: str(p.year, 20), motto: str(p.motto, 60) };
    for (const [k, v] of Object.entries(obj(raw.features))) s.features[k] = v !== false;
    s.students = arr(raw.students).map((x, i) => ({ id: idOr(x && x.id), no: Number(x && x.no) || i + 1, name: str(x && x.name, 30), note: str(x && x.note, 100), left: !!(x && x.left) })).filter((x) => x.name);
    const tt = obj(raw.timetable);
    const days = arr(tt.days).map((d) => str(d, 4)).filter(Boolean);
    const periods = arr(tt.periods).map((x) => ({ label: str(x && x.label, 10), start: str(x && x.start, 5), end: str(x && x.end, 5), rest: !!(x && x.rest) })).filter((x) => x.label);
    if (days.length) s.timetable.days = days.slice(0, 6);
    if (periods.length) s.timetable.periods = periods.slice(0, 12);
    const grid = {};
    s.timetable.days.forEach((d) => {
      const row = arr(obj(tt.grid)[d]);
      grid[d] = s.timetable.periods.map((_, i) => str(row[i], 12));
    });
    s.timetable.grid = grid;
    s.timetable.changes = {};
    for (const [day, c] of Object.entries(obj(tt.changes))) {
      if (!isoOr(day)) continue;
      const row = arr(obj(c).row);
      s.timetable.changes[day] = { off: !!obj(c).off, row: s.timetable.periods.map((_, i) => str(row[i], 12)), note: str(obj(c).note, 40) };
    }
    s.notices = arr(raw.notices).map((x) => ({ id: idOr(x && x.id), date: isoOr(x && x.date), items: arr(x && x.items).map((t) => str(t, 120)).filter(Boolean).slice(0, 30) })).filter((x) => x.date);
    s.homework = checkItems(raw.homework);
    s.forms = checkItems(raw.forms);
    s.missions = checkItems(raw.missions);
    s.reading = dayLog(raw.reading);
    s.lunch = dayLog(raw.lunch);
    const r = obj(raw.roles);
    s.roles = {
      list: arr(r.list).map((x) => ({ id: idOr(x && x.id), name: str(x && x.name, 30), sids: arr(x && x.sids).filter((id) => typeof id === 'string') })).filter((x) => x.name),
      log: {},
    };
    for (const [day, v] of Object.entries(obj(r.log))) if (isoOr(day)) s.roles.log[day] = doneMap(v);
    const b = obj(raw.budget);
    s.budget = {
      base: Math.round(Number(b.base) || 0),
      entries: arr(b.entries).map((x) => ({ id: idOr(x && x.id), date: isoOr(x && x.date) || D.iso(), kind: x && x.kind === 'in' ? 'in' : 'out', item: str(x && x.item, 60), amount: Math.abs(Math.round(Number(x && x.amount) || 0)), memo: str(x && x.memo, 100) })).filter((x) => x.item),
    };
    s.events = arr(raw.events).map((x) => ({ id: idOr(x && x.id), date: isoOr(x && x.date), title: str(x && x.title, 60), scope: x && x.scope === 'class' ? 'class' : 'school', memo: str(x && x.memo, 100) })).filter((x) => x.date && x.title);
    s.tasks = taskItems(raw.tasks);
    s.links = arr(raw.links).map((x) => ({ id: idOr(x && x.id), title: str(x && x.title, 40), url: str(x && x.url, 500), memo: str(x && x.memo, 60) })).filter((x) => x.title && /^https?:\/\//i.test(x.url));
    const gm = obj(raw.games);
    s.games.chosung = arr(gm.chosung).map((x) => ({ id: idOr(x && x.id), title: str(x && x.title, 30) || '낱말 묶음', words: arr(x && x.words).map((w) => str(w, 20)).filter(Boolean).slice(0, 200) }));
    s.games.ox = arr(gm.ox).map((x) => ({ id: idOr(x && x.id), title: str(x && x.title, 30) || 'OX 문제', items: arr(x && x.items).map((q) => ({ q: str(q && q.q, 120), a: !!(q && q.a), why: str(q && q.why, 160) })).filter((q) => q.q).slice(0, 200) }));
    const ud = obj(gm.updown);
    s.games.updown = { min: Math.round(Number(ud.min) || 1), max: Math.round(Number(ud.max) || 100) };
    if (s.games.updown.max <= s.games.updown.min) s.games.updown = { min: 1, max: 100 };
    s.games.ten = { target: CD.clamp(Math.round(Number(obj(gm.ten).target) || 10), 3, 60) };
    const oneOf = (v, list, d) => (list.includes(Number(v)) ? Number(v) : d);
    const sp = obj(gm.speed);
    s.games.speed = { sec: oneOf(sp.sec, [60, 90, 120, 180], 90), set: str(sp.set, 40) };
    s.games.bingo = { max: oneOf(obj(gm.bingo).max, [25, 50, 75], 50) };
    const mm = obj(gm.memory);
    s.games.memory = { n: oneOf(mm.n, [6, 9, 12], 9), sec: oneOf(mm.sec, [5, 10, 15, 20], 10), mix: mm.mix === true };
    s.games.tap = { n: oneOf(obj(gm.tap).n, [16, 25], 25) };
    s.pick = { picks: arr(obj(raw.pick).picks).map((x) => ({ name: str(x && x.name, 30), at: Number(x && x.at) || Date.now() })).filter((x) => x.name).slice(-200) };
    s.timer = { last: CD.clamp(Math.round(Number(obj(raw.timer).last) || 300), 5, 3 * 3600) };
    s.prefs = { sound: obj(raw.prefs).sound !== false };
    const att = obj(raw.attendance);
    const STATUS = ['absent', 'late', 'early', 'partial'];
    const REASON = ['sick', 'unexcused', 'other', 'approved'];
    s.attendance = { log: {}, taken: {} };
    for (const [day, v] of Object.entries(obj(att.log))) {
      if (!isoOr(day)) continue;
      const one = {};
      for (const [sid, rec] of Object.entries(obj(v))) {
        const r = obj(rec);
        if (STATUS.includes(r.s)) one[sid] = { s: r.s, r: REASON.includes(r.r) ? r.r : 'sick', m: str(r.m, 60) };
      }
      if (Object.keys(one).length) s.attendance.log[day] = one;
    }
    for (const [day, t] of Object.entries(obj(att.taken))) {
      if (isoOr(day) && (t === false || t)) s.attendance.taken[day] = t === false ? false : Number(t) || 1;
    }
    const CATS = ['life', 'study', 'friend', 'praise', 'talk', 'etc'];
    s.notes = arr(raw.notes).map((x) => ({
      id: idOr(x && x.id), date: isoOr(x && x.date) || D.iso(), sids: arr(x && x.sids).filter((v) => typeof v === 'string').slice(0, 60),
      cat: CATS.includes(x && x.cat) ? x.cat : 'etc', text: String((x && x.text) || '').trim().slice(0, 1000), at: Number(x && x.at) || Date.now(),
    })).filter((x) => x.text && x.sids.length);
    const se = obj(raw.seats);
    const rows = CD.clamp(Math.round(Number(se.rows) || 5), 1, 10);
    const cols = CD.clamp(Math.round(Number(se.cols) || 6), 1, 12);
    const flags = (o) => { const out = {}; for (const [k, v] of Object.entries(obj(o))) if (v) out[k] = true; return out; };
    s.seats = {
      rows, cols, pair: se.pair !== false,
      cells: arr(se.cells).slice(0, rows * cols).map((v) => (typeof v === 'string' ? v.slice(0, 40) : '')),
      fixed: flags(se.fixed), front: flags(se.front),
      apart: arr(se.apart).filter((p) => Array.isArray(p) && p.length === 2 && p.every((v) => typeof v === 'string')).slice(0, 60),
      view: se.view === 'teacher' ? 'teacher' : 'student', at: Number(se.at) || 0,
    };
    s.qr = { recent: arr(obj(raw.qr).recent).map((x) => ({ text: String((x && x.text) || '').slice(0, 1000), title: str(x && x.title, 40), at: Number(x && x.at) || Date.now() })).filter((x) => x.text).slice(0, 8) };
    const ne = obj(raw.neis);
    s.neis = { office: str(ne.office, 4).replace(/[^A-Z0-9]/g, ''), code: str(ne.code, 12).replace(/\D/g, ''), name: str(ne.name, 40), key: str(ne.key, 64).replace(/[^A-Za-z0-9]/g, '') };
    const sh = obj(raw.schoolSheet);
    const shUrl = typeof sh.url === 'string' ? sh.url.trim().slice(0, 600) : '';
    s.schoolSheet = {
      url: /^https:\/\/docs\.google\.com\/spreadsheets\/\S+$/.test(shUrl) ? shUrl : '',
      off: Array.isArray(sh.off) ? sh.off.map((t) => str(t, 20)).filter(Boolean).slice(0, 20) : s.schoolSheet.off,
    };
    const pr = obj(raw.praise);
    s.praise = {
      goal: CD.clamp(Math.round(Number(pr.goal) || 30), 1, 999),
      reward: str(pr.reward, 60),
      count: CD.clamp(Math.round(Number(pr.count) || 0), 0, 9999),
      log: arr(pr.log).map((x) => ({ at: Number(x && x.at) || Date.now(), n: CD.clamp(Math.round(Number(x && x.n) || 1), -99, 99), why: str(x && x.why, 30) })).slice(-500),
      rounds: arr(pr.rounds).map((x) => ({ start: Number(x && x.start) || 0, end: Number(x && x.end) || 0, goal: Math.round(Number(x && x.goal) || 0), count: Math.round(Number(x && x.count) || 0), reward: str(x && x.reward, 60) })).slice(-30),
      reasons: Array.isArray(pr.reasons) ? arr(pr.reasons).map((t) => str(t, 20)).filter(Boolean).slice(0, 12) : s.praise.reasons,
    };
    if (Array.isArray(raw.noticePhrases)) s.noticePhrases = raw.noticePhrases.map((t) => str(t, 60)).filter(Boolean).slice(0, 30);
    s.quiet = { sens: CD.clamp(Math.round(Number(obj(raw.quiet).sens) || 5), 1, 10) };
    const LV = ['top', 'good', 'fair'];
    s.grades = arr(raw.grades).map((x) => {
      const kind = x && x.kind === 'unit' ? 'unit' : 'perf';
      const max = kind === 'unit' ? CD.clamp(Math.round(Number(x && x.max) || 100), 1, 1000) : 0;
      const res = {};
      for (const [sid, v] of Object.entries(obj(x && x.res))) {
        if (kind === 'perf' && LV.includes(v)) res[sid] = v;
        if (kind === 'unit' && v !== '' && v != null && isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= max) res[sid] = Math.round(Number(v) * 10) / 10;
      }
      return { id: idOr(x && x.id), kind, subject: str(x && x.subject, 12), title: str(x && x.title, 40), date: isoOr(x && x.date) || D.iso(), max, note: str(x && x.note, 200), res, at: Number(x && x.at) || Date.now() };
    }).filter((x) => x.title);
    return s;
  }

  /* ---------- 읽고 쓰기 ---------- */
  let state = null;
  let timer = 0;
  let previousTimer = 0;
  let dirty = false;
  let unsavedEdits = false;
  let unsavedTasks = false;
  let canSave = true;
  let recovery = null;
  let recoveredLegacy = false;
  let pendingExternal = null;
  const listeners = new Set();

  function emit(why, next) { listeners.forEach((fn) => fn(state, why, next)); }

  function unreadableCopies() {
    let keys = [];
    try { keys = Object.keys(localStorage).filter((key) => key.startsWith(UNREADABLE_PREFIX)); } catch (e) { /* 접근할 수 없음 */ }
    if (recovery && !keys.includes(recovery.key)) keys.push(recovery.key);
    return keys.map((key) => ({ key, at: Number(key.slice(UNREADABLE_PREFIX.length)) || 0 })).sort((a, b) => b.at - a.at);
  }
  function unreadableText(key) {
    if (!key.startsWith(UNREADABLE_PREFIX)) return null;
    if (recovery && recovery.key === key) return recovery.raw;
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function preserveUnreadable() {
    if (recovery && localStorage.getItem(recovery.key) !== recovery.raw) {
      localStorage.setItem(recovery.key, recovery.raw);
    }
  }
  function removeUnreadable(key) {
    if (!key.startsWith(UNREADABLE_PREFIX)) return false;
    try {
      if (recovery && recovery.key === key) {
        if (localStorage.getItem(KEY) === recovery.raw) localStorage.removeItem(KEY);
        recovery = null;
      }
      localStorage.removeItem(key);
    } catch (e) { return false; }
    writeNow();
    emit('storage-status');
    return true;
  }

  // 옛 판 탭은 모르는 키(업무, 급식 기록)를 빼고 저장한다.
  // 그 키가 없는 브라우저 자료를 읽을 때만 사본을 꺼낸다.
  function readCopy(text, key) {
    try {
      const data = JSON.parse(text);
      if (data?.v === 1 && Object.hasOwn(data, key)) return data;
    } catch (e) { /* 읽을 수 없는 사본 */ }
    return null;
  }
  function localCopy(copyKey, key) {
    try { return readCopy(localStorage.getItem(copyKey), key); } catch (e) { return null; }
  }
  function remember(copyKey, copy, raw) {
    try {
      if (localStorage.getItem(KEY) !== raw) return;
      localStorage.setItem(copyKey, JSON.stringify(copy));
    } catch (e) {
      // 사본이 꽉 찼다면 본 자료는 두고 예전 기록이 되살아나지 않게 사본만 지운다.
      try { if (localStorage.getItem(KEY) === raw) localStorage.removeItem(copyKey); } catch (err) { /* 저장 공간에 접근할 수 없음 */ }
    }
  }
  const rememberTasks = (s, raw) => remember(TASK_COPY_KEY, { v: 1, tasks: s.tasks, features: { tasks: s.features.tasks } }, raw);
  const rememberLunch = (s, raw) => remember(LUNCH_COPY_KEY, { v: 1, lunch: s.lunch }, raw);
  function writeState(s) {
    const raw = JSON.stringify(s);
    localStorage.setItem(KEY, raw);
    rememberTasks(s, raw);
    rememberLunch(s, raw);
  }
  /** 옛 판 탭이 뺀 업무·급식 기록을 사본에서 되살려 다시 저장한다. 그사이 다른 탭이 저장했으면 false */
  function repairLegacy(raw, next, copies) {
    if (copies.tasks) {
      next.tasks = taskItems(copies.tasks.tasks);
      const enabled = copies.tasks.features?.tasks;
      if (typeof enabled === 'boolean') next.features.tasks = enabled;
      else delete next.features.tasks;
    }
    if (copies.lunch) next.lunch = dayLog(copies.lunch.lunch);
    try {
      // 다른 탭이 그사이 저장했다면 이번 사본으로 덮지 않는다.
      if (localStorage.getItem(KEY) !== raw) return false;
      writeState(next);
      canSave = true;
    } catch (e) {
      canSave = false;
    }
    return true;
  }

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { canSave = false; }
    if (raw !== null) {
      let data;
      try { data = JSON.parse(raw); state = normalize(data); } catch (e) { state = null; }
      if (state) {
        const hasTasks = Object.hasOwn(data, 'tasks');
        const hasLunch = Object.hasOwn(data, 'lunch');
        if (hasTasks) rememberTasks(state, raw);
        if (hasLunch) rememberLunch(state, raw);
        const copies = {
          tasks: hasTasks ? null : localCopy(TASK_COPY_KEY, 'tasks'),
          lunch: hasLunch ? null : localCopy(LUNCH_COPY_KEY, 'lunch'),
        };
        recoveredLegacy = !!(copies.tasks || copies.lunch) && repairLegacy(raw, state, copies);
        if (recoveredLegacy && !canSave) dirty = true;
      } else {
        const copies = unreadableCopies();
        const existing = copies.find(({ key }) => unreadableText(key) === raw);
        let at = Date.now();
        while (copies.some((copy) => copy.at === at)) at++;
        recovery = { key: existing ? existing.key : UNREADABLE_PREFIX + at, raw };
        try { preserveUnreadable(); } catch (e) { canSave = false; }
      }
    }
    if (!state) { state = sample(); dirty = true; }
    previous();
    return state;
  }
  function writeNow() {
    clearTimeout(timer);
    timer = 0;
    if (!dirty || !state || pendingExternal) return;
    const wasSaving = canSave;
    try {
      preserveUnreadable();
      writeState(state);
      canSave = true;
      dirty = false;
      unsavedEdits = false;
      unsavedTasks = false;
    } catch (e) {
      canSave = false;
    }
    if (canSave !== wasSaving) emit('storage-status');
  }
  /** 바꾼 뒤 부른다: 저장을 예약하고 화면에 알린다. */
  function save(feature) {
    state.meta.updatedAt = Date.now();
    state.meta.edited = true;
    dirty = true;
    if (feature === 'tasks') unsavedTasks = true;
    else unsavedEdits = true;
    clearTimeout(timer);
    timer = setTimeout(writeNow, 200);
    emit('edit');
  }
  window.addEventListener('pagehide', writeNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') writeNow();
    else previous();
  });

  function acceptExternal({ next, legacy, retry }) {
    const discardedEdits = unsavedEdits || (unsavedTasks && !legacy);
    clearTimeout(timer);
    timer = 0;
    pendingExternal = null;
    dirty = retry;
    unsavedEdits = false;
    unsavedTasks = retry && unsavedTasks;
    state = next;
    emit('external');
    if (legacy) emit(discardedEdits ? 'external-legacy-discarded' : 'external-legacy');
    else if (discardedEdits) emit('external-discarded');
  }
  function applyPendingExternal() {
    if (pendingExternal && !document.querySelector('dialog[open]')) acceptExternal(pendingExternal);
  }
  window.addEventListener('storage', (e) => {
    if (e.key === BEFORE_KEY) {
      previous();
      emit('previous-change');
      return;
    }
    if (e.key && e.key.startsWith(UNREADABLE_PREFIX)) {
      if (recovery && recovery.key === e.key && e.newValue === null) recovery = null;
      emit('storage-status');
      return;
    }
    if (e.key !== KEY || !e.newValue || !state) return;
    try {
      const data = JSON.parse(e.newValue);
      const next = normalize(data);
      if (!next) return;
      let legacy = false;
      const copies = { tasks: null, lunch: null };
      if (Object.hasOwn(data, 'tasks')) rememberTasks(next, e.newValue);
      else {
        copies.tasks = readCopy(e.oldValue, 'tasks') || localCopy(TASK_COPY_KEY, 'tasks');
        if (unsavedTasks || (!copies.tasks && (state.tasks.length || Object.hasOwn(state.features, 'tasks')))) copies.tasks = state;
      }
      if (Object.hasOwn(data, 'lunch')) rememberLunch(next, e.newValue);
      else {
        copies.lunch = readCopy(e.oldValue, 'lunch') || localCopy(LUNCH_COPY_KEY, 'lunch');
        if (!copies.lunch && Object.keys(state.lunch.log).length) copies.lunch = state;
      }
      if (copies.tasks || copies.lunch) {
        if (!repairLegacy(e.newValue, next, copies)) return;
        legacy = true;
      }
      const change = { next, legacy, retry: legacy && !canSave };
      if (document.querySelector('dialog[open]')) {
        pendingExternal = change;
        emit('external-pending', next);
      } else acceptExternal(change);
    } catch (err) { /* 무시 */ }
  });

  /* ---------- 백업 파일 ---------- */
  function exportText() {
    return JSON.stringify({ app: 'class-dashboard', version: 1, exportedAt: new Date().toISOString(), data: state }, null, 1);
  }
  function backupName() {
    const t = (state.profile.title || '학급').replace(/[\\/:*?"<>|\s]+/g, '-');
    return '학급대시보드-' + t + '-' + D.iso() + '.json';
  }
  function markBackedUp() {
    if (pendingExternal) return;
    state.meta.lastBackupAt = Date.now();
    dirty = true;
    writeNow();
  }
  /** 백업 파일 글을 읽어 자료로 바꾼다. 맞지 않으면 null. */
  function parseBackup(text) {
    try {
      const j = JSON.parse(text);
      if (j && j.app === 'class-dashboard' && j.data) return normalize(j.data);
    } catch (e) { /* 아래로 */ }
    return null;
  }
  function previous() {
    clearTimeout(previousTimer);
    try {
      const raw = localStorage.getItem(BEFORE_KEY);
      if (raw === null) return null;
      let copy;
      try { copy = JSON.parse(raw); } catch (e) { /* 읽을 수 없는 사본도 정리한다 */ }
      const expiresAt = copy && Number.isFinite(copy.at) ? copy.at + PREVIOUS_DAYS * 86400000 : 0;
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        if (localStorage.getItem(BEFORE_KEY) === raw) {
          localStorage.removeItem(BEFORE_KEY);
          emit('previous-change');
        }
        return null;
      }
      // 브라우저의 타이머 범위를 넘는 기간은 나눠 기다린다.
      previousTimer = setTimeout(previous, Math.min(remaining, 0x7fffffff));
      return copy.data && copy.data.v === 1 ? { ...copy, expiresAt } : null;
    } catch (e) { return null; }
  }
  function matchesPrevious(copy, expected) {
    return copy && (!expected || (copy.at === expected.at && copy.id === expected.id));
  }
  function removePrevious(expected) {
    if (!matchesPrevious(previous(), expected)) return false;
    try { localStorage.removeItem(BEFORE_KEY); } catch (e) { return false; }
    clearTimeout(previousTimer);
    emit('previous-change');
    return true;
  }
  function replace(next, reason = 'restore') {
    if (pendingExternal) return false;
    previous();
    const replacement = { ...next, meta: { ...next.meta, sample: reason === 'undo' && next.meta.sample, replaceId: CD.uid() } };
    let oldCopy;
    let savedCopy = false;
    try {
      preserveUnreadable();
      oldCopy = localStorage.getItem(BEFORE_KEY);
      localStorage.setItem(BEFORE_KEY, JSON.stringify({ id: replacement.meta.replaceId, at: Date.now(), reason, data: state }));
      savedCopy = true;
      writeState(replacement);
    } catch (e) {
      // 본 자료를 바꾸지 못했다면 이전 되돌리기 사본을 유지한다
      if (savedCopy) {
        try {
          if (oldCopy === null) localStorage.removeItem(BEFORE_KEY);
          else localStorage.setItem(BEFORE_KEY, oldCopy);
        } catch (err) { /* 이번에 남긴 사본은 그대로 둔다 */ }
      }
      return false;
    }
    clearTimeout(timer);
    timer = 0;
    dirty = false;
    unsavedEdits = false;
    unsavedTasks = false;
    canSave = true;
    state = replacement;
    previous();
    emit('replace');
    return true;
  }
  function restorePrevious(expected) {
    const copy = previous();
    const next = matchesPrevious(copy, expected) && normalize(copy.data);
    return !!next && replace(next, 'undo');
  }

  /* ---------- 새 학년도 ---------- */
  function startNewYear(opt) {
    const keep = opt || {};
    const prev = state;
    const next = blank();
    next.profile = { title: keep.title || prev.profile.title, year: keep.year || prev.profile.year, motto: keep.motto != null ? keep.motto : '' };
    next.features = CD.clone(prev.features);
    if (keep.timetable) next.timetable = { days: prev.timetable.days.slice(), periods: CD.clone(prev.timetable.periods), grid: keep.timetableSubjects ? CD.clone(prev.timetable.grid) : next.timetable.grid, changes: {} };
    else next.timetable.periods = CD.clone(prev.timetable.periods);
    if (!keep.timetable || !keep.timetableSubjects) {
      next.timetable.days.forEach((d) => { next.timetable.grid[d] = next.timetable.periods.map(() => ''); });
    }
    if (keep.links) next.links = CD.clone(prev.links);
    if (keep.tasks) next.tasks = CD.clone(prev.tasks.filter((task) => !task.doneAt));
    if (keep.roles) next.roles.list = prev.roles.list.map((r) => ({ id: CD.uid(), name: r.name, sids: [] }));
    if (keep.games) next.games = CD.clone(prev.games);
    next.prefs = CD.clone(prev.prefs);
    next.neis = CD.clone(prev.neis);
    next.schoolSheet = CD.clone(prev.schoolSheet);
    next.noticePhrases = prev.noticePhrases.slice();
    next.praise.reasons = prev.praise.reasons.slice();
    next.quiet = CD.clone(prev.quiet);
    next.seats = Object.assign(next.seats, { rows: prev.seats.rows, cols: prev.seats.cols, pair: prev.seats.pair, view: prev.seats.view });
    next.meta.lastBackupAt = prev.meta.lastBackupAt;
    return replace(next, 'new-year');
  }

  /** 예시 자료를 지우고 빈 대시보드로 (이름·급훈은 비운다) */
  function clearSample() {
    const next = blank();
    next.features = CD.clone(state.features);
    next.schoolSheet = CD.clone(state.schoolSheet);
    return replace(next, 'sample');
  }

  /* ---------- 빙글빙글 돌림판 목록 불러오기 (같은 주소라 읽을 수 있다) ---------- */
  function wheelLists() {
    try {
      const raw = JSON.parse(localStorage.getItem(WHEEL_KEY) || 'null');
      if (!raw || !raw.lists) return [];
      const ids = Array.isArray(raw.ids) ? raw.ids : Object.keys(raw.lists);
      return ids.map((id) => raw.lists[id]).filter(Boolean).map((l) => ({
        title: str(l.title, 40) || '목록',
        names: arr(l.entries).map((e) => str(e && e.name, 30)).filter(Boolean),
        sample: !!l.sample,
      })).filter((l) => l.names.length && !l.sample);
    } catch (e) {
      return [];
    }
  }

  /* ---------- 자주 쓰는 질문 ---------- */
  const isOn = (feature) => state.features[feature] !== false;
  const students = () => state.students.filter((s) => !s.left).sort((a, b) => a.no - b.no || CD.ko.collator.compare(a.name, b.name));
  const studentById = (id) => state.students.find((s) => s.id === id);

  CD.store = {
    KEY,
    PREVIOUS_DAYS,
    DEFAULT_PERIODS,
    TASK_CATEGORIES,
    TASK_WEEKDAYS,
    get state() { return state; },
    get canSave() { return canSave; },
    get recoveredUnreadable() { return !!recovery; },
    get recoveredLegacy() { return recoveredLegacy; },
    get hasPendingExternal() { return !!pendingExternal; },
    load,
    save,
    writeNow,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    applyPendingExternal,
    unreadableCopies,
    unreadableText,
    removeUnreadable,
    exportText,
    backupName,
    markBackedUp,
    parseBackup,
    replace,
    previous,
    removePrevious,
    restorePrevious,
    startNewYear,
    clearSample,
    wheelLists,
    isOn,
    students,
    studentById,
    taskDate,
    taskRepeat,
    blank,
  };
})(window.CD = window.CD || {});
