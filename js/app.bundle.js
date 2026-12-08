/* 학급 대시보드 — 자동으로 묶은 파일이에요. 여기를 고치지 말고 js/ 원본을 고친 뒤 `node tools/build.mjs`를 돌려요. */

/* ==== js/core/util.js ==== */
try {
/*
 * 학급 대시보드 — 자주 쓰는 도구
 * 요소 만들기, 날짜, 공정한 난수, 복사·내려받기.
 */
(function (CD) {
  'use strict';

  /* ---------- 요소 만들기 ----------
   * h('button', { class: 'btn', on: { click: fn }, aria: { label: '닫기' } }, '닫기', childEl)
   * text는 textContent로만 넣는다(innerHTML을 쓰지 않아 이름에 든 꺾쇠가 그대로 보인다). */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    const a = attrs || {};
    for (const key of Object.keys(a)) {
      const v = a[key];
      if (v == null || v === false) continue;
      if (key === 'class') el.className = v;
      else if (key === 'text') el.textContent = v;
      else if (key === 'on') { for (const ev of Object.keys(v)) el.addEventListener(ev, v[ev]); }
      else if (key === 'data') { for (const d of Object.keys(v)) el.dataset[d] = v[d]; }
      else if (key === 'aria') { for (const r of Object.keys(v)) el.setAttribute('aria-' + r, v[r]); }
      else if (key === 'style' && typeof v === 'object') { for (const s of Object.keys(v)) el.style.setProperty(s, v[s]); }
      else if (key in el && typeof v !== 'string') el[key] = v;
      else el.setAttribute(key, v === true ? '' : v);
    }
    append(el, children);
    return el;
  }
  function append(el, children) {
    for (const c of children) {
      if (c == null || c === false) continue;
      if (Array.isArray(c)) append(el, c);
      else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  // 선 아이콘(index.html의 <symbol>)
  function icon(name, cls) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'i' + (cls ? ' ' + cls : ''));
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#i-' + name);
    svg.append(use);
    return svg;
  }

  /* ---------- 치우침 없는 난수 ---------- */
  const rand = {
    int(n) {
      if (!(n > 0)) return 0;
      const limit = Math.floor(0x100000000 / n) * n;
      const buf = new Uint32Array(1);
      let x;
      do { crypto.getRandomValues(buf); x = buf[0]; } while (x >= limit);
      return x % n;
    },
    float() {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] / 0x100000000;
    },
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = rand.int(i + 1);
        const t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    },
  };

  function uid() {
    if (crypto.randomUUID) return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    const b = new Uint32Array(2);
    crypto.getRandomValues(b);
    return b[0].toString(36) + b[1].toString(36);
  }

  /* ---------- 날짜 ---------- */
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const pad = (n) => String(n).padStart(2, '0');
  function iso(d) {
    const x = d || new Date();
    return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
  }
  function parse(isoStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoStr || ''));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  function addDays(isoStr, n) {
    const d = parse(isoStr) || new Date();
    d.setDate(d.getDate() + n);
    return iso(d);
  }
  function weekday(isoStr) { const d = parse(isoStr); return d ? WEEK[d.getDay()] : ''; }
  /** 11월 23일 월요일 */
  function longDate(isoStr) {
    const d = parse(isoStr);
    if (!d) return '';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WEEK[d.getDay()] + '요일';
  }
  /** 11.23 월 */
  function shortDate(isoStr, withDay) {
    const d = parse(isoStr);
    if (!d) return '';
    return (d.getMonth() + 1) + '.' + d.getDate() + (withDay === false ? '' : ' ' + WEEK[d.getDay()]);
  }
  /** 오늘에서 며칠 남았는지: 양수면 앞으로 */
  function daysFrom(isoStr, fromIso) {
    const a = parse(fromIso || iso());
    const b = parse(isoStr);
    if (!a || !b) return null;
    return Math.round((b - a) / 86400000);
  }
  function dday(isoStr) {
    const n = daysFrom(isoStr);
    if (n == null) return '';
    if (n === 0) return 'D-DAY';
    return n > 0 ? 'D-' + n : 'D+' + (-n);
  }
  /** 다음 수업일(토·일 건너뛰기) */
  function nextSchoolDay(isoStr) {
    let d = addDays(isoStr || iso(), 1);
    while (['토', '일'].includes(weekday(d))) d = addDays(d, 1);
    return d;
  }
  /** 그달 달력에 놓이는 칸: 1일이 든 주의 일요일부터 말일이 든 주의 토요일까지 */
  function monthGrid(isoStr) {
    const d = parse(isoStr) || new Date();
    const first = new Date(d.getFullYear(), d.getMonth(), 1);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
    const end = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 6 - last.getDay());
    return { first: iso(first), last: iso(last), start: iso(start), end: iso(end) };
  }
  function minutes(hhmm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }
  function clock(d) {
    const x = d || new Date();
    return pad(x.getHours()) + ':' + pad(x.getMinutes());
  }
  /** 12,345원 */
  function won(n) {
    const v = Math.round(Number(n) || 0);
    return (v < 0 ? '-' : '') + Math.abs(v).toLocaleString('ko-KR') + '원';
  }

  /* ---------- 복사·내려받기 ---------- */
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const host = document.querySelector('dialog[open]') || document.body;
      const ta = h('textarea', { readonly: true, style: { position: 'fixed', top: '0', left: '0', opacity: '0' } });
      ta.value = text;
      host.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      return ok;
    }
  }
  function download(name, text, type) {
    const blob = new Blob([text], { type: type || 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name });
    (document.querySelector('dialog[open]') || document.body).append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function debounce(fn, ms) {
    let t = 0;
    return function () { clearTimeout(t); const args = arguments; t = setTimeout(() => fn.apply(null, args), ms); };
  }

  CD.h = h;
  CD.append = append;
  CD.icon = icon;
  CD.rand = rand;
  CD.uid = uid;
  CD.date = { WEEK, iso, parse, addDays, weekday, longDate, shortDate, daysFrom, dday, nextSchoolDay, monthGrid, minutes, clock, pad };
  CD.won = won;
  CD.copyText = copyText;
  CD.download = download;
  CD.clone = clone;
  CD.clamp = clamp;
  CD.debounce = debounce;
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/core/korean.js ==== */
try {
/*
 * 학급 대시보드 — 한국어 도우미 (빙글빙글 돌림판에서 가져옴)
 * 받침에 맞는 조사, 세는 말(명/개), 붙여 넣은 명단 나누기, 가나다순 정렬.
 */
(function (CD) {
  'use strict';

  // 숫자를 우리말로 읽었을 때 끝소리: 0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔은 받침이 있다.
  const DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  const DIGIT_RIEUL = { 1: true, 7: true, 8: true };

  function lastChar(word) {
    const s = String(word).trim().replace(/[\s)\]}>"'’”.,!?~·…\-_]+$/u, '');
    return s.slice(-1);
  }

  // { has: true|false|null(모름), rieul: ㄹ 받침인지 }
  function finalSound(word) {
    const ch = lastChar(word);
    if (!ch) return { has: null, rieul: false };
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const jong = (code - 0xac00) % 28;
      return { has: jong !== 0, rieul: jong === 8 };
    }
    if (/[0-9]/.test(ch)) {
      const digits = String(word).trim().match(/(\d+)\D*$/);
      const num = digits ? digits[1] : ch;
      if (num.length > 1 && ch === '0') return { has: true, rieul: false }; // 십·백·천·만
      return { has: DIGIT_BATCHIM[ch], rieul: !!DIGIT_RIEUL[ch] };
    }
    return { has: null, rieul: false };
  }

  /**
   * 이름 뒤에 받침에 맞는 조사를 붙인다.
   * pair: '이/가', '을/를', '은/는', '과/와', '으로/로', '이에요/예요', '아/야'
   */
  function josa(word, pair) {
    const [withFinal, withoutFinal] = pair.split('/');
    const f = finalSound(word);
    if (f.has === null) return word + withFinal + '(' + withoutFinal + ')';
    if (withFinal === '으로') return word + (f.has && !f.rieul ? '으로' : '로');
    return word + (f.has ? withFinal : withoutFinal);
  }

  // 메뉴·물건·할 일처럼 보이는 끝말과 낱말 (사람 이름과 헷갈리기 쉬운 짧은 것들)
  const ITEM_END = /(면|밥|탕|찌개|볶이|볶음|구이|버거|피자|치킨|빵|떡|우동|국수|커피|주스|라떼|케이크|과자|사탕|청소|당번|벌칙|선물|상품|간식|가스|국밥|만두|김치)$/;
  const ITEM_WORDS = new Set(('짬뽕 탕수육 김밥 라면 순대 튀김 족발 보쌈 곱창 초밥 회 샐러드 샌드위치 토스트 도넛 와플 '
    + '쌀국수 마라탕 훠궈 카레 오므라이스 삼겹살 갈비 불고기 닭갈비 스테이크 파스타 리조또 타코 '
    + '아이스크림 빙수 젤리 초콜릿 쿠키 콜라 사이다 우유 녹차 홍차 '
    + '노래 춤 박수 윙크 하이파이브 칭찬 양보 심부름 꽝 당첨 다음 기회에').split(' '));

  /** 목록을 셀 때 쓸 말. 사람 이름처럼 보이면 '명', 아니면 '개'. 목록 창에서 직접 고를 수도 있다. */
  function guessUnit(names) {
    if (!names.length) return '명';
    let itemish = 0;
    for (const n of names) {
      const s = String(n).trim();
      if (!/^[가-힣]{2,4}$/.test(s) || ITEM_END.test(s) || ITEM_WORDS.has(s)) itemish++;
    }
    return itemish / names.length >= 0.5 ? '개' : '명';
  }

  /** "20명 중 한 명", "8개 중 하나" */
  function countPhrase(n, unit) {
    return unit === '개' ? n + '개' : n + '명';
  }
  function oneWord(unit) {
    return unit === '개' ? '하나' : '한 명';
  }

  function cleanName(value) {
    let s = (value || '').trim();
    // "1. 김민준", "3) 이서연", "12번 박도윤", "7 최하은" 앞 번호 떼기
    const m = s.match(/^(\d{1,3})(?:\s*[.)번]\s*|\s+)(.+)$/);
    if (m && /[^\d\s]/.test(m[2])) s = m[2];
    return s.replace(/\s+/g, ' ').trim().slice(0, 40);
  }

  /** 붙여 넣거나 적은 글을 이름 목록으로 나눈다. 줄바꿈·쉼표로 나누고, 탭이 든 줄은 표의 한 줄로 본다. */
  function parseNames(text) {
    const out = [];
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const NAME_HEAD = /^(이름|성명)$/;
    const HEAD = /^(번호|출석번호|이름|성명|성별|학번|학년|반|학년\s*\/?\s*반|생년월일|비고|연락처)$/;
    const TABLE_DETAIL = /^(?:[\d.\-/:\s]+|\d+\s*학년(?:\s*[-/]?\s*\d+\s*반)?|\d+\s*[반번]|남|여|남자|여자|남성|여성|m|f)$/i;
    let nameCol = -1;
    for (const line of lines) {
      if (!line.trim()) continue;
      const cells = line.split('\t').map((c) => c.trim());
      let parts;
      if (cells.length > 1) {
        const header = cells.findIndex((c) => NAME_HEAD.test(c));
        if (header >= 0 || cells.every((c) => !c || HEAD.test(c))) { nameCol = header; continue; }
        // 빈 칸도 열 위치에 포함한다. 이름 열을 아는 표에서는 그 칸만 읽는다.
        parts = [nameCol >= 0 ? cells[nameCol] : cells.find((c) => c && !HEAD.test(c) && !TABLE_DETAIL.test(c))];
      } else {
        if (NAME_HEAD.test(cells[0])) continue;
        parts = line.split(/[,，、;；]/);
      }
      for (const p of parts) {
        const name = cleanName(p);
        if (name) out.push(name);
        if (out.length >= 500) return out;
      }
    }
    return out;
  }

  const collator = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' });
  function sortKo(names) {
    return names.slice().sort((a, b) => collator.compare(a, b));
  }

  /** 숫자만 있는 항목은 "7번"처럼 읽기 좋게 */
  function display(name) {
    return /^\d+$/.test(name) ? name + '번' : name;
  }

  function timeLabel(ts) {
    try {
      return new Date(ts).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
    } catch (e) {
      const d = new Date(ts);
      return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
    }
  }

  // 초성 퀴즈: 한글 음절의 첫소리만 남긴다. 한글이 아닌 글자(띄어쓰기, 숫자)는 그대로 둔다.
  const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  function chosung(word) {
    let out = '';
    for (const ch of String(word)) {
      const code = ch.charCodeAt(0);
      out += code >= 0xac00 && code <= 0xd7a3 ? CHO[Math.floor((code - 0xac00) / 588)] : ch;
    }
    return out;
  }

  CD.ko = { josa, finalSound, guessUnit, countPhrase, oneWord, parseNames, sortKo, collator, display, timeLabel, chosung };
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/core/store.js ==== */
try {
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
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/core/sound.js ==== */
try {
/*
 * 학급 대시보드 — 소리 (빙글빙글 돌림판에서 가져옴)
 * 소리 파일 없이 Web Audio로 만든다. 바늘이 칸을 넘을 때 똑딱, 도장이 찍힐 때 쿵, 결과 창이 뜰 때 딩동.
 */
(function (CD) {
  'use strict';

  let ctx = null;
  let master = null;
  let noise = null;
  let isOn = () => true;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (e) {
      return null;
    }
    master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 0.3);
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  /** 누르거나 키를 칠 때 불러서, 브라우저가 소리를 막지 않게 깨워 둔다. */
  function unlock() {
    if (!isOn()) return;
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function ready() {
    if (!isOn()) return null;
    const c = ensure();
    if (!c || c.state !== 'running') return null;
    return c;
  }

  function envelope(param, t, attack, peak, decay) {
    param.cancelScheduledValues(t);
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(peak, t + attack);
    param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function noiseBurst(c, t, type, freq, q, peak, decay) {
    const src = c.createBufferSource();
    src.buffer = noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    envelope(g.gain, t, 0.002, peak, decay);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 0.2, decay + 0.05);
  }

  function tone(c, t, type, from, to, peak, attack, decay) {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    if (to && to !== from) o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    const g = c.createGain();
    envelope(g.gain, t, attack, peak, decay);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }

  /** 바늘이 칸 경계를 넘을 때: 종이를 손톱으로 튕기는 듯한 짧은 소리 */
  function tick() {
    const c = ready();
    if (!c) return;
    const t = c.currentTime + 0.002;
    noiseBurst(c, t, 'bandpass', 2400 + Math.random() * 300, 1.3, 0.32, 0.028);
    tone(c, t, 'triangle', 1250, 760, 0.1, 0.002, 0.03);
  }

  /** 도장이 찍힐 때: 낮고 짧은 쿵 */
  function stamp() {
    const c = ready();
    if (!c) return;
    const t = c.currentTime + 0.005;
    tone(c, t, 'sine', 160, 62, 0.6, 0.004, 0.17);
    noiseBurst(c, t, 'lowpass', 700, 0.8, 0.32, 0.07);
  }

  /** 결과 창이 뜰 때: 두 음 딩동 */
  function chime() {
    const c = ready();
    if (!c) return;
    const t = c.currentTime + 0.01;
    [[783.99, 0], [1046.5, 0.12]].forEach(([f, dt]) => {
      tone(c, t + dt, 'triangle', f, f, 0.14, 0.01, 0.9);
      tone(c, t + dt, 'sine', f * 2, f * 2, 0.035, 0.01, 0.5);
    });
  }

  CD.sound = {
    unlock,
    tick,
    stamp,
    chime,
    setEnabledGetter(fn) { isOn = fn; },
  };
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/core/wheel.js ==== */
try {
/*
 * 학급 대시보드 — 돌림판 그리기와 돌리기 (빙글빙글 돌림판에서 가져옴)
 * 캔버스에 칸을 한 번 그려 두고, 돌릴 때는 캔버스 요소만 CSS로 회전시킨다.
 * 바늘은 3시 방향(오른쪽)에 있어서 멈춘 칸의 이름이 가로로 읽힌다.
 * 어느 칸에서 멈출지는 돌리기 전에 공정한 난수로 정해 두고, 그 칸 안의 아무 곳에 멈추도록 회전량을 맞춘다.
 */
(function (CD) {
  'use strict';

  const TAU = Math.PI * 2;
  const INK = '#1E2228';
  const FILL_A = '#FFFFFF';
  const FILL_B = '#F0F2F4';
  const FILL_C = '#F7F8F9';
  const DIM_TEXT = '#7c848d'; // CSS의 --dim과 같은 색
  const DIM_TEXT_SMALL = '#687079'; // 작은 글자는 흐림 바탕과 4.5:1 이상으로 맞춘다.
  const STAMP = '#D2392C';
  const FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';

  const mod = (a, n) => ((a % n) + n) % n;

  function createWheel(opts) {
    const wrap = opts.wrap;
    const canvas = opts.canvas;
    const needle = opts.needle;
    const ctx = canvas.getContext('2d');
    const reduced = () => opts.reducedMotion && opts.reducedMotion();
    const pointers = new AbortController();
    const pointerOptions = { signal: pointers.signal };

    let labels = [];
    let size = 0;
    let angle = 0; // CSS 회전 각도(도). 시계 방향이 +.
    let spinning = false;
    let highlight = -1;
    let lastIndex = -1;
    let lastTickAt = 0;
    let lastKickAt = -1e9;
    let kickDir = 1;
    let raf = 0;
    let needleRaf = 0;
    let finishAnimation = null;
    let destroyed = false;
    let drag = null;

    /* ---------- 그리기 ---------- */
    function draw() {
      if (destroyed || !size) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = Math.round(size * dpr);
      if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const c = size / 2;
      const frame = Math.max(1.2, size * 0.0028);
      const R = c - Math.max(7, size * 0.016);
      const hubR = size * 0.115 + 2;
      const n = labels.length;

      // 바깥 가는 테
      ctx.beginPath();
      ctx.arc(c, c, c - frame, 0, TAU);
      ctx.lineWidth = frame;
      ctx.strokeStyle = INK;
      ctx.stroke();

      if (!n) {
        ctx.beginPath();
        ctx.arc(c, c, R, 0, TAU);
        ctx.fillStyle = FILL_C;
        ctx.fill();
        ctx.setLineDash([size * 0.012, size * 0.016]);
        ctx.lineWidth = Math.max(1.5, size * 0.004);
        ctx.strokeStyle = '#9AA1A9';
        ctx.stroke();
        ctx.setLineDash([]);
        drawHubSeat(c, hubR);
        return;
      }

      const step = TAU / n;
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(c, c);
        ctx.arc(c, c, R, i * step, (i + 1) * step);
        ctx.closePath();
        let fill = i % 2 === 0 ? FILL_A : FILL_B;
        if (n % 2 === 1 && i === n - 1 && n > 1) fill = FILL_C;
        if (highlight >= 0) fill = i === highlight ? FILL_A : '#F3F4F6';
        ctx.fillStyle = fill;
        ctx.fill();
      }

      // 칸 사이 먹선
      if (n > 1) {
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const a = i * step;
          ctx.moveTo(c + Math.cos(a) * hubR, c + Math.sin(a) * hubR);
          ctx.lineTo(c + Math.cos(a) * R, c + Math.sin(a) * R);
        }
        ctx.lineWidth = n > 60 ? 0.6 : n > 36 ? 0.9 : Math.max(1.1, size * 0.0016);
        ctx.strokeStyle = INK;
        ctx.stroke();
      }

      // 굵은 바깥 테
      ctx.beginPath();
      ctx.arc(c, c, R, 0, TAU);
      ctx.lineWidth = Math.max(2.2, size * 0.0055);
      ctx.strokeStyle = INK;
      ctx.stroke();

      drawLabels(c, R, hubR, step, n);
      if (highlight >= 0 && highlight < n) drawWedgeStamp(c, R, hubR, step);
      drawHubSeat(c, hubR);
    }

    function drawHubSeat(c, hubR) {
      ctx.beginPath();
      ctx.arc(c, c, hubR, 0, TAU);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, size * 0.002);
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    let labelLayout = null;
    function drawLabels(c, R, hubR, step, n) {
      const inner = hubR + size * 0.035;
      const outer = R - size * 0.062; // 3시 방향 바늘 끝과 마지막 글자가 닿지 않게
      const room = outer - inner;
      const mid = (inner + outer) / 2;
      const arc = step * mid;
      let base = Math.min(size * 0.058, arc * 0.62, 46);
      if (n === 1) base = Math.min(size * 0.07, 54);
      labelLayout = { outer, base };
      if (base < 9) return; // 칸이 너무 많으면 이름 대신 결과 창으로 보여 준다.
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < n; i++) {
        const isHi = highlight === i;
        const weight = isHi ? 800 : 650;
        let fs = base;
        let text = labels[i];
        ctx.font = weight + ' ' + fs + 'px ' + FONT;
        let w = ctx.measureText(text).width;
        if (w > room) {
          fs = Math.max(base * 0.72, base * room / w);
          ctx.font = weight + ' ' + fs + 'px ' + FONT;
          w = ctx.measureText(text).width;
          if (w > room) {
            while (text.length > 1 && ctx.measureText(text + '…').width > room) text = text.slice(0, -1);
            text += '…';
          }
        }
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate(i * step + step / 2);
        const dimText = fs < 24 ? DIM_TEXT_SMALL : DIM_TEXT;
        ctx.fillStyle = highlight >= 0 && !isHi ? dimText : INK;
        ctx.fillText(text, outer, fs * 0.04);
        ctx.restore();
      }
    }

    // 멈춘 칸에 찍히는 작은 도장: 화면에서 똑바로 읽히도록 지금 회전만큼 되돌려 그린다.
    function drawWedgeStamp(c, R, hubR, step) {
      const a = highlight * step + step / 2;
      const rStamp = Math.min(step * (hubR + (R - hubR) * 0.42) * 0.42, size * 0.06);
      if (rStamp < 9) return;
      const rad = hubR + rStamp + size * 0.02;
      const x = c + Math.cos(a) * rad;
      const y = c + Math.sin(a) * rad;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((-angle * Math.PI) / 180 - 0.21);
      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = STAMP;
      ctx.lineWidth = Math.max(2, rStamp * 0.12);
      ctx.beginPath();
      ctx.arc(0, 0, rStamp, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = Math.max(1, rStamp * 0.045);
      ctx.beginPath();
      ctx.arc(0, 0, rStamp * 0.8, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = STAMP;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 ' + rStamp * 0.56 + 'px ' + FONT;
      ctx.fillText('뽑힘', 0, rStamp * 0.04);
      ctx.restore();
    }

    /* ---------- 회전 ---------- */
    function apply() {
      canvas.style.transform = 'rotate(' + angle + 'deg)';
    }

    function indexAt(deg) {
      const n = labels.length;
      if (!n) return -1;
      const a = mod(-deg, 360);
      return Math.min(n - 1, Math.floor(a / (360 / n)));
    }

    // 칸 경계를 넘을 때마다 소리를 내고 바늘을 튕긴다.
    function watchTicks(now, dir) {
      const idx = indexAt(angle);
      if (idx !== lastIndex) {
        if (lastIndex !== -1) {
          if (now - lastTickAt > 34) { lastTickAt = now; if (opts.onTick) opts.onTick(); }
          lastKickAt = now;
          kickDir = dir;
        }
        lastIndex = idx;
      }
      if (needle) {
        const tilt = reduced() ? 0 : -kickDir * 17 * Math.exp(-(now - lastKickAt) / 70);
        needle.style.setProperty('--tilt', (Math.abs(tilt) < 0.05 ? 0 : tilt).toFixed(2) + 'deg');
      }
    }

    function animate(from, to, duration, power, dir) {
      return new Promise((resolve) => {
        const start = performance.now();
        const total = to - from;
        finishAnimation = resolve;
        function frame(now) {
          const x = Math.min(1, (now - start) / duration);
          const e = 1 - Math.pow(1 - x, power);
          angle = from + total * e;
          apply();
          watchTicks(now, dir);
          if (x < 1) {
            raf = requestAnimationFrame(frame);
          } else {
            raf = 0;
            finishAnimation = null;
            resolve(true);
          }
        }
        raf = requestAnimationFrame(frame);
      });
    }

    function settleNeedle(dir) {
      if (!needle) return;
      cancelAnimationFrame(needleRaf);
      const startAt = performance.now();
      function loop(now) {
        watchTicks(now, dir);
        if (now - startAt < 320) {
          needleRaf = requestAnimationFrame(loop);
        } else {
          needleRaf = 0;
          needle.style.setProperty('--tilt', '0deg');
        }
      }
      needleRaf = requestAnimationFrame(loop);
    }

    // index 칸이 바늘 앞에 오도록 하는 마지막 각도
    function targetFor(index, from, dir, turns) {
      const n = labels.length;
      const stepDeg = 360 / n;
      const f = 0.16 + CD.rand.float() * 0.68; // 칸 가장자리에 아슬아슬하게 서지 않게
      const want = (index + f) * stepDeg;
      const finalMod = mod(-want, 360);
      const cur = mod(from, 360);
      const delta = dir > 0 ? mod(finalMod - cur, 360) : -mod(cur - finalMod, 360);
      return from + dir * turns * 360 + delta;
    }

    /**
     * 정해 둔 칸(index)에서 멈추도록 돌린다.
     * seconds: 버튼으로 돌릴 때 걸리는 시간 / velocity: 손으로 휙 돌렸을 때의 각속도(도/초)
     * 끝까지 돌았으면 true, 중간에 돌림판을 닫았으면 false를 돌려준다.
     */
    async function spin(o) {
      if (destroyed || spinning || !labels.length) return false;
      spinning = true;
      cancelAnimationFrame(needleRaf);
      highlight = -1;
      draw();
      const dir = o.velocity ? Math.sign(o.velocity) || 1 : 1;
      try {
        let finished;
        if (reduced()) {
          const to = targetFor(o.index, angle, dir, 1);
          finished = await animate(angle, to, 900, 3, dir);
        } else if (o.velocity) {
          const v = Math.min(Math.abs(o.velocity), 2600);
          const T = Math.min(8, Math.max(2.6, 1.8 + v / 520));
          // 놓는 순간의 속도에서 자연스럽게 이어지도록 감속 곡선의 세기를 맞춘다.
          let turns = Math.max(1, Math.round((v * T) / 3 / 360));
          let to = targetFor(o.index, angle, dir, turns);
          let p = (v * T) / Math.abs(to - angle);
          if (p < 1.8) { turns = Math.max(1, turns - 1); to = targetFor(o.index, angle, dir, turns); p = (v * T) / Math.abs(to - angle); }
          p = Math.min(4.5, Math.max(1.8, p));
          finished = await animate(angle, to, T * 1000, p, dir);
        } else {
          const seconds = o.seconds || 5;
          const turns = Math.max(2, Math.round(seconds * 1.15));
          // 살짝 뒤로 젖혔다가 출발
          const back = angle - 7;
          if (!await animate(angle, back, 170, 2, -1) || destroyed) return false;
          const to = targetFor(o.index, angle, 1, turns);
          finished = await animate(angle, to, seconds * 1000, 3.2, 1);
        }
        if (!finished || destroyed) return false;
        settleNeedle(dir);
        return true;
      } finally {
        spinning = false;
      }
    }

    function destroy() {
      destroyed = true;
      pointers.abort();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(needleRaf);
      if (finishAnimation) {
        finishAnimation(false);
        finishAnimation = null;
      }
      if (drag && wrap.hasPointerCapture(drag.id)) wrap.releasePointerCapture(drag.id);
      drag = null;
      wrap.classList.remove('is-dragging');
    }

    /* ---------- 손으로 돌리기 ---------- */
    function pointerAngle(e) {
      return Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);
    }

    wrap.addEventListener('pointerdown', (e) => {
      if (spinning || (e.button && e.button !== 0)) return;
      if (e.target.closest('.hub')) return;
      const r = wrap.getBoundingClientRect(); // 돌아간 캔버스가 아니라 바깥 틀로 가운데를 잰다
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (Math.hypot(e.clientX - cx, e.clientY - cy) > r.width / 2 + 6) return;
      cancelAnimationFrame(needleRaf);
      drag = { id: e.pointerId, cx, cy, sx: e.clientX, sy: e.clientY, t0: performance.now(), moved: 0, samples: [] };
      drag.last = pointerAngle(e);
      drag.samples.push({ t: drag.t0, a: angle });
      if (opts.onGrab) opts.onGrab();
      try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* 없음 */ }
    }, pointerOptions);

    wrap.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const a = pointerAngle(e);
      let d = a - drag.last;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      drag.last = a;
      drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
      if (drag.moved < 6) return;
      wrap.classList.add('is-dragging');
      if (highlight >= 0) { highlight = -1; draw(); }
      angle += (d * 180) / Math.PI;
      apply();
      const now = performance.now();
      drag.samples.push({ t: now, a: angle });
      while (drag.samples.length > 2 && now - drag.samples[0].t > 110) drag.samples.shift();
      watchTicks(now, d >= 0 ? 1 : -1);
    }, pointerOptions);

    function endDrag(e, cancelled) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      wrap.classList.remove('is-dragging');
      const now = performance.now();
      if (cancelled) return;
      if (d.moved < 8 && now - d.t0 < 600) {
        if (opts.onTap) opts.onTap();
        return;
      }
      const s = d.samples;
      if (s.length >= 2) {
        const first = s[0];
        const last = s[s.length - 1];
        const dt = Math.max(16, now - first.t);
        const v = ((last.a - first.a) / dt) * 1000;
        if (now - last.t < 120 && Math.abs(v) > 220 && opts.onFling) {
          opts.onFling(v);
          return;
        }
      }
      settleNeedle(1);
    }
    wrap.addEventListener('pointerup', (e) => endDrag(e, false), pointerOptions);
    wrap.addEventListener('pointercancel', (e) => endDrag(e, true), pointerOptions);

    /* ---------- 바깥에 보이는 기능 ---------- */
    return {
      setLabels(next) {
        const same = next.length === labels.length && next.every((v, i) => v === labels[i]);
        // 처음 그릴 때는 바늘이 칸 경계가 아니라 첫 칸 한가운데를 가리키게 둔다.
        if (!labels.length && next.length && !spinning) { angle = -180 / next.length; apply(); }
        labels = next.slice();
        lastIndex = indexAt(angle);
        if (!same) { highlight = -1; draw(); }
      },
      resize(d) {
        if (!d || Math.abs(d - size) < 1) return;
        size = d;
        wrap.style.setProperty('--d', d + 'px');
        draw();
      },
      draw,
      spin,
      destroy,
      highlight(i) { highlight = i; draw(); },
      clearHighlight() { if (highlight !== -1) { highlight = -1; draw(); } },
      get spinning() { return spinning; },
      get dragging() { return !!drag; },
    };
  }

  CD.createWheel = createWheel;
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/core/ui.js ==== */
try {
/*
 * 학급 대시보드 — 화면 부품
 * 알림, 확인 창, 입력 창, 도장 체크판, 쪽 머리, 빈 상태.
 */
(function (CD) {
  'use strict';

  const h = CD.h;

  /* ---------- 알림 ---------- */
  let toastTimer = 0;
  let toastFn = null;
  let toastReturnFocus = null;
  function toast(msg, opt) {
    const o = opt || {};
    const t = document.getElementById('toast');
    const action = document.getElementById('toastAction');
    document.getElementById('toastMsg').textContent = msg;
    toastFn = o.fn || null;
    t.classList.toggle('teacher-only', !!o.teacherOnly);
    action.hidden = !o.action;
    action.textContent = o.action || '';
    if (t.showPopover) {
      try { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } catch (e) { /* 지원 안 함 */ }
    }
    requestAnimationFrame(() => t.classList.add('show'));
    if (o.focusAction && !t.contains(document.activeElement)) {
      toastReturnFocus = document.activeElement;
      action.focus({ preventScroll: true });
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, o.action ? 7000 : 3400);
  }
  function hideToast() {
    const t = document.getElementById('toast');
    if (t.contains(document.activeElement)) toastReturnFocus?.focus({ preventScroll: true });
    toastReturnFocus = null;
    t.classList.remove('show');
    setTimeout(() => {
      if (!t.classList.contains('show') && t.hidePopover) { try { t.hidePopover(); } catch (e) { /* 닫힘 */ } }
    }, 320);
  }
  function initToast() {
    document.getElementById('toastAction').addEventListener('click', () => {
      const fn = toastFn;
      toastFn = null;
      hideToast();
      if (fn) fn();
    });
  }

  /** 화면 읽기 프로그램에 바로 알린다 */
  function announce(msg) {
    const el = document.getElementById('announce');
    el.textContent = '';
    setTimeout(() => { el.textContent = msg; }, 50);
  }

  /* ---------- 창 ---------- */
  function closeOnBackdrop(dlg) {
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close('cancel'); });
  }

  /** 확인 창. beforeOk가 있으면 확인 전에 누를 단추를 함께 보여 준다. */
  function confirm(o) {
    const dlg = document.getElementById('confirmDlg');
    if (dlg.open) return Promise.resolve(false);
    dlg.querySelector('h2').textContent = o.title || '확인';
    const body = dlg.querySelector('.lead-text');
    body.textContent = o.body || '';
    const okBtn = dlg.querySelector('[data-ok]');
    const cancelBtn = dlg.querySelector('[data-cancel]');
    okBtn.textContent = o.ok || '확인';
    cancelBtn.textContent = o.cancel || '취소';
    okBtn.classList.toggle('danger', !!o.danger);
    okBtn.disabled = !!(o.beforeOk && o.beforeOk.required);
    const beforeBtn = o.beforeOk && btn(o.beforeOk.label, () => {
      if (o.beforeOk.run() !== false && !dlg.hasAttribute('data-stale')) okBtn.disabled = false;
    }, 'quiet', { data: { formWrite: '' } });
    if (beforeBtn) cancelBtn.before(beforeBtn);
    dlg.returnValue = 'cancel';
    return new Promise((resolve) => {
      dlg.addEventListener('close', () => {
        if (beforeBtn) beforeBtn.remove();
        dlg.querySelector('[data-external-warning]')?.remove();
        dlg.removeAttribute('data-stale');
        resolve(dlg.returnValue === 'ok');
      }, { once: true });
      okBtn.onclick = () => dlg.close('ok');
      cancelBtn.onclick = () => dlg.close('cancel');
      dlg.showModal();
      cancelBtn.focus();
    });
  }

  function warnExternalChange() {
    document.querySelectorAll('dialog[open]:not([data-stale])').forEach((dlg) => {
      dlg.setAttribute('data-stale', '');
      dlg.querySelectorAll('[data-ok], button[type="submit"], [data-form-write]').forEach((b) => { b.disabled = true; });
      dlg.querySelector('.dlg-body').prepend(h('p', {
        class: 'help', role: 'alert', data: { externalWarning: '' },
        text: dlg.id === 'formDlg'
          ? '다른 탭에서 자료가 바뀌었어요. 적던 내용을 복사해 두고 창을 닫아 주세요. 다시 열면 바뀐 자료를 볼 수 있어요.'
          : '다른 탭에서 자료가 바뀌었어요. 창을 닫고 바뀐 자료를 확인해 주세요.',
      }));
    });
  }

  /**
   * 입력 창
   * CD.form({ title, submit: '저장', fields: [{ name, label, type, value, required, options, placeholder, hint, min, max, step }], onSubmit(values) → false면 닫지 않음, extra: [{ label, danger, fn }] })
   * type: text | textarea | date | time | number | select | seg | checks | lines(줄마다 하나)
   * showWhen: { name, value }로 다른 고르기 상자의 값에 따라 칸을 보여 준다.
   * extra의 onSubmit은 그 단추를 누를 때 입력을 검사하고 값을 넘겨준다.
   */
  function form(o) {
    const dlg = document.getElementById('formDlg');
    const body = dlg.querySelector('.dlg-body');
    dlg.removeAttribute('data-stale');
    dlg.querySelector('h2').textContent = o.title || '';
    body.replaceChildren();
    const f = h('form', { class: 'form', novalidate: true });
    const controls = {};
    (o.fields || []).forEach((fd, i) => {
      const id = 'f-' + fd.name + '-' + i;
      const group = fd.type === 'checks' || fd.type === 'seg';
      const labelId = id + '-label';
      let input;
      if (fd.type === 'textarea' || fd.type === 'lines') {
        input = h('textarea', { id, name: fd.name, rows: fd.rows || 5, placeholder: fd.placeholder || '' });
        input.value = Array.isArray(fd.value) ? fd.value.join('\n') : (fd.value || '');
      } else if (fd.type === 'select') {
        input = h('select', { id, name: fd.name }, (fd.options || []).map((op) => h('option', { value: op.value, text: op.label })));
        input.value = fd.value != null ? String(fd.value) : '';
      } else if (fd.type === 'checks') {
        // 여러 개 고르기: 학생 배정 같은 곳에 쓴다
        const picked = new Set((fd.value || []).map(String));
        input = h('div', { class: 'check-grid' + (fd.wideItems ? ' is-wide' : ''), role: 'group', aria: { labelledby: labelId } },
          (fd.options || []).map((op) => h('label', { class: 'check-item' },
            h('input', { type: 'checkbox', name: fd.name, value: op.value, checked: picked.has(String(op.value)) }),
            h('span', { text: op.label }))));
      } else if (fd.type === 'seg') {
        input = h('div', { class: 'seg', role: 'radiogroup', aria: { labelledby: labelId } },
          (fd.options || []).map((op) => h('label', null,
            h('input', { type: 'radio', name: fd.name, value: op.value, checked: String(fd.value) === String(op.value) }),
            h('span', { text: op.label }))));
      } else {
        input = h('input', { id, name: fd.name, type: fd.type || 'text', placeholder: fd.placeholder || '', min: fd.min, max: fd.max, step: fd.step, inputmode: fd.type === 'number' ? 'numeric' : null, maxlength: fd.maxlength || (fd.type === 'text' || !fd.type ? 120 : null), autocomplete: 'off' });
        input.value = fd.value != null ? fd.value : '';
        if (fd.list && fd.list.length) {
          // 자주 쓰는 값 고르기(과목 이름 등)
          const listId = id + '-list';
          input.setAttribute('list', listId);
          input = h('div', { class: 'with-list' }, input, h('datalist', { id: listId }, fd.list.map((v) => h('option', { value: v }))));
          input.focus = () => input.querySelector('input').focus();
        }
      }
      const lab = group ? h('span', { id: labelId, class: 'field-label', text: fd.label }) : h('label', { for: id, text: fd.label });
      const field = h('div', { class: 'field' + (fd.wide ? ' wide' : '') }, lab, input, fd.hint ? h('p', { class: 'help small', text: fd.hint }) : null);
      controls[fd.name] = { fd, input, field };
      f.append(field);
    });
    const conditional = Object.values(controls).filter(({ fd }) => fd.showWhen);
    if (conditional.length) {
      const update = () => {
        for (const { fd: { showWhen }, field } of conditional) {
          field.hidden = controls[showWhen.name].input.value !== showWhen.value;
        }
      };
      f.addEventListener('change', update);
      update();
    }
    const err = h('p', { class: 'form-error', role: 'alert', hidden: true });
    let onSubmit = o.onSubmit;
    const extras = (o.extra || []).map((x) => h('button', {
      type: 'button', class: 'btn' + (x.danger ? ' danger' : ''), text: x.label, data: { formWrite: '' },
      on: { click() {
        if (!x.onSubmit) { dlg.close(); x.fn(); return; }
        onSubmit = x.onSubmit;
        try { f.requestSubmit(); } finally { onSubmit = o.onSubmit; }
      } },
    }));
    const actions = h('div', { class: 'row-btns end' },
      extras.length ? h('span', { class: 'push-left' }, extras) : null,
      h('button', { type: 'button', class: 'btn', text: '취소', on: { click: () => dlg.close() } }),
      h('button', { type: 'submit', class: 'btn primary', text: o.submit || '저장' }));
    f.append(err, actions);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (dlg.hasAttribute('data-stale')) return;
      const values = {};
      for (const [name, { fd, input, field }] of Object.entries(controls)) {
        if (field.hidden) continue;
        let v;
        if (fd.type === 'seg') v = (f.querySelector('input[name="' + name + '"]:checked') || {}).value || '';
        else if (fd.type === 'checks') v = Array.from(f.querySelectorAll('input[name="' + name + '"]:checked')).map((x) => x.value);
        else if (input.classList && input.classList.contains('with-list')) v = input.querySelector('input').value;
        else v = input.value;
        if (fd.type === 'lines') v = v.split(/\r?\n/).map((t) => t.trim()).filter(Boolean);
        else if (fd.type === 'number') v = v === '' ? '' : Number(v);
        else if (typeof v === 'string' && fd.trim !== false) v = v.trim();
        if (fd.required && ((typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length))) {
          err.textContent = fd.label + ' 칸을 채워 주세요.';
          err.hidden = false;
          (input.focus ? input : f).focus();
          return;
        }
        values[name] = v;
      }
      const r = onSubmit ? onSubmit(values) : true;
      if (typeof r === 'string') { err.textContent = r; err.hidden = false; return; }
      if (r !== false) dlg.close();
    });
    body.append(f);
    dlg.showModal();
    const first = f.querySelector('input:not([type="radio"]), textarea, select');
    if (first) { first.focus(); if (first.select && first.type !== 'date' && first.type !== 'time') first.select(); }
  }

  /* ---------- 개인정보 가리개 ---------- */
  const IDLE = 5 * 60 * 1000;
  let privateView = '';
  let lastActivity = 0;
  ['pointerdown', 'keydown'].forEach((type) => document.addEventListener(type, () => {
    if (privateView) lastActivity = Date.now();
  }, true));

  const privacy = {
    isOpen(id) { return privateView === id && !document.body.classList.contains('big'); },
    open(id) { privateView = id; lastActivity = Date.now(); },
    close() {
      const wasOpen = !!privateView;
      privateView = '';
      return wasOpen;
    },
    tick() {
      if (privateView && Date.now() - lastActivity >= IDLE && !document.querySelector('dialog[open]')) {
        privacy.close();
        CD.refresh();
      }
    },
    curtain(root, id, title, heading = '학생 개인 기록이라 가려 두었어요', action = '기록 보기') {
      root.append(page(title, [], h('div', { class: 'curtain' },
        h('p', { class: 'empty-title', text: heading }),
        h('p', { class: 'help', text: '교실 TV에 그대로 뜨지 않게 들어올 때마다 한 번 더 눌러야 보여요. 5분 동안 아무것도 누르지 않으면 다시 가려져요. 학생들이 화면을 보지 않을 때 열어 주세요.' }),
        btn(action, () => {
          if (document.body.classList.contains('big')) CD.setBig(false);
          privacy.open(id);
          CD.refresh();
        }, 'primary big'))));
    },
    hideButton() { return btn('가리기', () => { privacy.close(); CD.refresh(); }, 'quiet'); },
  };

  /* ---------- 도장 체크판 ----------
   * 학생 이름 칸을 누르면 빨간 도장이 찍히고 다시 누르면 지워진다. 모든 체크 화면이 같은 손동작을 쓴다.
   * CD.board({ students, isDone(s), onToggle(s) → 새 상태(bool), stamp: '냄', label }) */
  function board(o) {
    const list = h('div', { class: 'board', role: 'group', aria: { label: o.label || '학생 체크' } });
    const make = (s) => {
      const done = !!o.isDone(s);
      const b = h('button', { type: 'button', class: 'cell' + (done ? ' is-done' : ''), aria: { pressed: String(done) }, data: { id: s.id } },
        h('span', { class: 'no num', text: String(s.no) }),
        h('span', { class: 'nm', text: s.name }),
        h('span', { class: 'stamp-mini', aria: { hidden: 'true' }, text: o.stamp || '함' }));
      b.setAttribute('aria-label', s.name + (done ? ', ' + (o.doneWord || '도장 찍힘') : ''));
      return b;
    };
    o.students.forEach((s) => list.append(make(s)));
    list.addEventListener('click', (e) => {
      const b = e.target.closest('.cell');
      if (!b) return;
      const s = o.students.find((x) => x.id === b.dataset.id);
      if (!s) return;
      const now = !!o.onToggle(s);
      b.classList.toggle('is-done', now);
      b.classList.toggle('is-new', now);
      b.setAttribute('aria-pressed', String(now));
      b.setAttribute('aria-label', s.name + (now ? ', ' + (o.doneWord || '도장 찍힘') : ''));
      if (now) CD.sound.stamp();
    });
    return list;
  }

  /** 18/25 같은 숫자 */
  function count(done, total) {
    return h('span', { class: 'count num' }, h('b', { text: String(done) }), h('small', { text: '/' + total }));
  }

  /** 다 끝났을 때 찍는 큰 도장 */
  function doneStamp(text) {
    return h('span', { class: 'stamp-done', aria: { label: text || '다 함' } }, h('span', { text: text || '다 함' }));
  }

  /* ---------- 쪽 틀 ---------- */
  function page(title, actions, ...body) {
    const hasReach = body.flat(Infinity).some((c) => c instanceof Element && c.classList.contains('reach'));
    return h('section', { class: 'page' + (hasReach ? ' has-reach' : '') },
      h('header', { class: 'page-head' }, h('h1', { text: title }), actions && actions.length ? h('div', { class: 'page-actions' }, actions) : null),
      body);
  }
  /** 학생이 전자칠판에서 직접 누르는 판. 넓은 화면에서는 쪽 머리 아래 남는 높이의 가운데에 놓인다(위쪽은 손이 닿지 않음) */
  function reach(...children) {
    return h('div', { class: 'reach' }, children);
  }
  function btn(label, fn, cls, attrs) {
    return h('button', Object.assign({ type: 'button', class: 'btn' + (cls ? ' ' + cls : ''), on: { click: fn } }, attrs || {}), label);
  }
  function empty(title, text, action) {
    return h('div', { class: 'empty' }, h('p', { class: 'empty-title', text: title }), text ? h('p', { text }) : null, action || null);
  }

  CD.ui = { toast, initToast, announce, confirm, form, warnExternalChange, privacy, board, count, doneStamp, page, reach, btn, empty, closeOnBackdrop };
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/core/backup.js ==== */
try {
/*
 * 자료 지키기 — 자동 백업 파일과 백업 알림 띠
 * 크롬·엣지·웨일(File System Access API)에서는 파일 하나를 정해 두면 자료가 바뀔 때마다 그 파일에 저절로 저장한다.
 * 파일 손잡이는 IndexedDB에 둔다. 브라우저를 다시 켜면 쓰기 허락을 한 번 다시 받아야 해서 그때는 띠로 알린다.
 * 다시 켜면 지워지는 학교 PC에서는 '자동 백업 파일 불러와 이어 쓰기'로 그 파일에서 되살리고 이어서 저장한다.
 * 자동 백업을 쓰지 않으면 마지막 백업이 7일(한 번도 안 했으면 3일)을 넘었을 때 띠로 알린다.
 * 파일은 이 컴퓨터(또는 교사가 고른 동기화 폴더)에만 쓰고 인터넷으로는 아무것도 보내지 않는다.
 */
(function (CD) {
  'use strict';

  const store = CD.store;
  const h = CD.h;
  const DB_NAME = 'class-dashboard';
  const OS = 'kv';
  const KEY = 'autoBackup';
  const TYPES = [{ description: '학급 대시보드 백업', accept: { 'application/json': ['.json'] } }];
  const DAY = 86400000;
  const supported = typeof window.showSaveFilePicker === 'function' && typeof window.showOpenFilePicker === 'function';

  let connection = null;
  let timer = 0;
  const listeners = new Set();
  const mobile = matchMedia('(max-width: 860px)');

  function emit() {
    renderBar();
    listeners.forEach((fn) => { try { fn(); } catch (e) { /* 다음으로 */ } });
  }

  /* ---------- IndexedDB: 손잡이와 마지막 저장 때 ---------- */
  function openDb() {
    return new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(OS);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function idb(mode, fn) {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(OS, mode);
        const req = fn(tx.objectStore(OS));
        tx.oncomplete = () => resolve(req && req.result);
        tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  }
  async function remember() {
    try {
      await idb('readwrite', (os) => {
        if (!connection) return os.delete(KEY);
        const { handle, lastAt, replaceId } = connection;
        return os.put({ handle, lastAt, replaceId }, KEY);
      });
    } catch (e) { /* 손잡이를 담지 못하면 이번 창에서만 자동 백업을 쓴다 */ }
  }

  /* ---------- 파일에 쓰기 ---------- */
  function disconnect() {
    clearTimeout(timer);
    timer = 0;
    connection = null;
  }
  function connect(handle, perm, lastAt = 0) {
    disconnect();
    connection = { handle, perm, lastAt, failed: '', replaceId: store.state.meta.replaceId };
    return connection;
  }
  function write() {
    clearTimeout(timer);
    timer = 0;
    const current = connection;
    if (!current || current.perm !== 'granted') return Promise.resolve(false);
    current.writing = (current.writing || Promise.resolve()).then(() => writeFile(current));
    return current.writing;
  }
  async function writeFile(current) {
    const isCurrent = () => connection === current && current.replaceId === store.state.meta.replaceId && !store.hasPendingExternal;
    if (!isCurrent() || current.perm !== 'granted') return false;
    const state = store.state;
    const updatedAt = state.meta.updatedAt;
    let writable;
    try {
      const text = store.exportText();
      writable = await current.handle.createWritable();
      if (!isCurrent()) { await writable.abort(); return false; }
      await writable.write(text);
      if (!isCurrent()) { await writable.abort(); return false; }
      await writable.close();
      if (!isCurrent()) return false;
      current.lastAt = Date.now();
      current.failed = '';
      if (store.state === state && state.meta.updatedAt === updatedAt) store.markBackedUp();
      remember();
      emit();
      return true;
    } catch (e) {
      if (isCurrent()) {
        current.failed = (e && e.name) || 'Error';
        if (current.failed === 'NotAllowedError' || current.failed === 'SecurityError') current.perm = 'prompt';
        emit();
      }
      if (writable) { try { await writable.abort(); } catch (err) { /* 이미 닫힌 파일 */ } }
      return false;
    }
  }
  /** 자료가 바뀌면 3초 모았다가 쓴다 */
  function schedule() {
    if (!connection || connection.perm !== 'granted') return;
    clearTimeout(timer);
    timer = setTimeout(write, 3000);
  }

  /* ---------- 교사가 누르는 일 (모두 클릭 안에서 불러야 브라우저가 허락 창을 띄운다) ---------- */
  const canceled = (e) => e && (e.name === 'AbortError');

  async function create() {
    const replaceId = store.state.meta.replaceId;
    let handle;
    try {
      handle = await window.showSaveFilePicker({ suggestedName: '학급대시보드-자동백업.json', types: TYPES });
    } catch (e) {
      if (!canceled(e)) CD.ui.toast('파일을 정하지 못했어요. 다시 해 주세요.');
      return;
    }
    if (replaceId !== store.state.meta.replaceId || store.hasPendingExternal) {
      CD.ui.toast('다른 탭에서 학급 자료가 바뀌었어요. 자동 백업 파일을 다시 정해 주세요.');
      return;
    }
    const current = connect(handle, 'granted');
    const ok = await write();
    if (connection !== current) return;
    await remember();
    emit();
    CD.ui.toast(ok ? '‘' + handle.name + '’에 저장했어요. 앞으로 바뀌는 내용도 이 파일에 저절로 저장해요.' : '파일에 쓰지 못했어요. 다른 폴더를 골라 주세요.');
  }

  async function openAndContinue() {
    let h2;
    try {
      [h2] = await window.showOpenFilePicker({ types: TYPES, multiple: false });
    } catch (e) {
      if (!canceled(e)) CD.ui.toast('파일을 열지 못했어요. 다시 해 주세요.');
      return;
    }
    let text;
    try {
      const file = await h2.getFile();
      if (file.size > 10 * 1024 * 1024) { CD.ui.toast('파일이 너무 커요. 이 대시보드의 백업 파일을 골라 주세요.'); return; }
      text = await file.text();
    } catch (e) { CD.ui.toast('파일을 읽지 못했어요. 파일이 어디에 있는지 확인해 주세요.'); return; }
    const next = store.parseBackup(text);
    if (!next) { CD.ui.toast('학급 대시보드 백업 파일이 아니에요. 다른 파일을 골라 주세요.'); return; }
    let when = '';
    try { const t = new Date(JSON.parse(text).exportedAt); if (!isNaN(t)) when = CD.date.shortDate(CD.date.iso(t)) + ' ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); } catch (e) { /* 날짜 없음 */ }
    const ok = await CD.ui.confirm({
      title: '자동 백업 파일 불러와 이어 쓰기',
      body: '‘' + next.profile.title + '’ 자료(학생 ' + next.students.length + '명' + (when ? ', ' + when + '에 저장' : '') + ')로 바꿀까요? 앞으로 바뀌는 내용은 지금 고른 파일에 이어서 저장해요. 바꾸기 전 자료는 설정에서 되돌릴 수 있고 ' + store.PREVIOUS_DAYS + '일 뒤 지워져요.',
      ok: '불러와 이어 쓰기',
      danger: true,
    });
    if (!ok) return;
    const before = store.state;
    let p = 'prompt';
    try { p = await h2.requestPermission({ mode: 'readwrite' }); } catch (e) { p = 'prompt'; }
    if (store.state !== before) { CD.ui.toast('다른 탭에서 자료가 바뀌었어요. 다시 불러와 주세요.'); return; }
    if (!store.replace(next, 'auto-restore')) { CD.ui.toast('바로 전 자료를 남기고 바꾸지 못했어요. 이 브라우저의 저장 공간을 확인해 주세요.'); return; }
    connect(h2, p, Date.now());
    store.markBackedUp();
    await remember();
    emit();
    CD.go('home');
    CD.ui.toast(p === 'granted' ? '자동 백업 파일에서 되살렸어요. 앞으로 바뀌는 내용도 이 파일에 저장해요.' : '자동 백업 파일에서 되살렸어요. 파일에 쓰기를 허락하지 않아서 자동 저장은 멈춰 있어요.');
  }

  async function resume() {
    const current = connection;
    if (!current) return;
    try { current.perm = await current.handle.requestPermission({ mode: 'readwrite' }); } catch (e) { current.perm = 'prompt'; }
    if (current !== connection) return;
    if (current.perm === 'granted') {
      const ok = await write();
      CD.ui.toast(ok ? '자동 백업을 이어서 해요.' : '파일에 쓰지 못했어요. 설정에서 자동 백업 파일을 다시 정해 주세요.');
    } else {
      emit();
      CD.ui.toast('쓰기를 허락해야 자동 백업을 이어서 할 수 있어요.');
    }
  }

  async function stop() {
    disconnect();
    await remember();
    emit();
    CD.ui.toast('자동 백업을 멈췄어요. 파일은 그 자리에 그대로 있어요.');
  }

  function download() {
    try { CD.download(store.backupName(), store.exportText(), 'application/json'); }
    catch (e) { CD.ui.toast('백업 파일을 내려받지 못했어요. 다시 해 주세요.'); return false; }
    store.markBackedUp();
    emit();
    CD.ui.toast('백업 파일을 내려받기 시작했어요. 다운로드한 파일은 안전한 곳에 두세요.');
    return true;
  }

  function status() {
    const { handle, perm, lastAt = 0, failed = '' } = connection || {};
    return { supported, active: !!handle && perm === 'granted', paused: !!handle && perm !== 'granted', name: handle ? handle.name : '', lastAt, failed };
  }

  /* ---------- 백업 알림 띠 ---------- */
  function nudge() {
    const s = store.state;
    if (!s) return null;
    if (connection) return connection.perm !== 'granted' ? { kind: 'paused' } : null;
    if (s.meta.sample ? !s.meta.edited : !s.meta.edited && !s.students.length) return null;
    const last = s.meta.lastBackupAt;
    if (last) {
      const days = Math.floor((Date.now() - last) / DAY);
      return days >= 7 ? { kind: 'old', days } : null;
    }
    if (s.meta.sample) return { kind: 'sample-edited' };
    return Date.now() - (s.meta.createdAt || Date.now()) >= 3 * DAY ? { kind: 'never' } : null;
  }
  let barMessage = '';
  function renderBar() {
    const bar = document.getElementById('backupBar');
    if (!bar) return;
    const localFailed = !store.canSave;
    const autoFailed = !!(connection && connection.failed);
    const recovered = store.recoveredUnreadable;
    const archived = !recovered && store.unreadableCopies().length > 0;
    const urgent = localFailed || autoFailed || recovered;
    const n = nudge();
    bar.hidden = !urgent && !n && !archived;
    bar.style.display = urgent ? 'flex' : '';
    bar.style.position = urgent ? 'sticky' : '';
    bar.style.top = urgent ? document.querySelector('.topbar').offsetHeight + 'px' : '';
    bar.style.zIndex = urgent ? '10' : '';

    const btn = (text, fn) => h('button', { type: 'button', class: 'text-btn teacher-only', text, on: { click: fn } });
    const settings = () => CD.go('settings');
    let message = '';
    let actions = () => [];
    if (urgent) {
      message = [
        localFailed && '이 브라우저에 저장하지 못하고 있어요. 지금 자료를 백업 파일로 남겨 두세요.',
        autoFailed && '자동 백업 파일에 쓰지 못했어요.',
        recovered && '전에 저장한 자료를 읽지 못해서 처음에 예시를 열었어요. 설정에서 읽지 못한 자료를 확인할 수 있어요.',
      ].filter(Boolean).join(' ');
      actions = () => [localFailed || autoFailed ? btn('백업 파일 저장', download) : null,
        recovered ? btn('읽지 못한 자료 보기', settings) : autoFailed && !archived ? btn('자동 백업 설정', settings) : null];
    } else if (n && n.kind === 'paused') {
      message = '자동 백업이 멈춰 있어요. 쓰기를 허락하면 이어서 저장해요.';
      actions = () => [btn('이어서 저장하기', resume)];
    } else if (n) {
      message = n.kind === 'old' ? '백업한 지 ' + n.days + '일 지났어요.'
        : n.kind === 'sample-edited' ? '예시를 고치거나 새로 적은 내용이 있어요. 백업 파일로 남겨 두세요.'
        : '아직 백업 파일을 한 번도 저장하지 않았어요.';
      actions = () => [btn('백업 파일 저장', download), supported && !archived ? btn('자동 백업 켜기', settings) : null];
    }
    if (archived) {
      message += (message ? ' ' : '') + '읽지 못한 옛 자료가 남아 있어요. 설정에서 확인할 수 있어요.';
      const backupActions = actions;
      actions = () => [...backupActions(), btn('읽지 못한 자료 보기', settings)];
    }
    if (message === barMessage) return;
    barMessage = message;
    bar.replaceChildren(...(message ? [h('p', { text: message }), ...actions().filter(Boolean)] : []));
  }

  async function init() {
    if (supported) {
      try {
        const v = await idb('readonly', (os) => os.get(KEY));
        if (v && v.handle && !connection && (v.replaceId || '') === store.state.meta.replaceId) {
          const current = connect(v.handle, 'prompt', v.lastAt);
          try { current.perm = await v.handle.queryPermission({ mode: 'readwrite' }); } catch (e) { /* 다시 허락해야 함 */ }
        }
      } catch (e) { /* IndexedDB를 못 쓰면 자동 백업도 이번 창에서만 */ }
    }
    emit();
  }

  store.onChange((s, why, incoming) => {
    if (why === 'replace') {
      disconnect();
      if (supported) remember();
      emit();
      return;
    }
    if (connection && connection.replaceId !== (incoming || s).meta.replaceId) {
      disconnect();
      emit();
    }
    if (why === 'edit') schedule();
    renderBar();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) write(); });
  mobile.addEventListener('change', renderBar);
  // 날짜가 지나면 알림 띠를 다시 따진다
  setInterval(renderBar, 10 * 60 * 1000);

  CD.backupFile = { supported, init, create, openAndContinue, resume, stop, saveNow: write, download, status, renderBar, onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/core/qrcode.js ==== */
try {
/*
 * QR 코드 만들기 — 인터넷 없이 이 파일 안에서 만든다(바이트 모드, UTF-8, 오류 정정 M)
 * Project Nayuki의 'QR Code generator library'(MIT License) 알고리즘을 따라 줄여 썼다.
 * CD.qrcode(text) → { size, dark(x, y) }, CD.qrSvg(text) → <svg> (둘레에 흰 여백 4칸)
 */
(function (CD) {
  'use strict';

  // 오류 정정 수준 M(두 번째 줄)을 쓰지만 표는 네 수준 모두 둔다: L, M, Q, H
  const ECC_PER_BLOCK = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  ];
  const NUM_BLOCKS = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
  ];
  const ECL = 1;          // M
  const FORMAT_BITS = 0;  // M의 형식 비트(L=1, M=0, Q=3, H=2)

  const bit = (x, i) => ((x >>> i) & 1) !== 0;

  function rawModules(ver) {
    let r = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      const n = Math.floor(ver / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (ver >= 7) r -= 36;
    }
    return r;
  }
  const dataCodewords = (ver) => Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[ECL][ver] * NUM_BLOCKS[ECL][ver];

  /* ---------- 리드-솔로몬 ---------- */
  function gfMul(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }
  function rsDivisor(degree) {
    const r = new Array(degree).fill(0);
    r[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < r.length; j++) {
        r[j] = gfMul(r[j], root);
        if (j + 1 < r.length) r[j] ^= r[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return r;
  }
  function rsRemainder(data, divisor) {
    const r = divisor.map(() => 0);
    for (const b of data) {
      const factor = b ^ r.shift();
      r.push(0);
      divisor.forEach((coef, i) => { r[i] ^= gfMul(coef, factor); });
    }
    return r;
  }

  function encode(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let ver = 1;
    for (; ver <= 40; ver++) {
      const cc = ver <= 9 ? 8 : 16;
      if (4 + cc + bytes.length * 8 <= dataCodewords(ver) * 8) break;
    }
    if (ver > 40) throw new Error('너무 길어요');

    // 비트 모으기: 바이트 모드(0100), 글자 수, 내용, 끝 표시, 채움
    const bb = [];
    const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bb.push((val >>> i) & 1); };
    put(4, 4);
    put(bytes.length, ver <= 9 ? 8 : 16);
    bytes.forEach((b) => put(b, 8));
    const cap = dataCodewords(ver) * 8;
    put(0, Math.min(4, cap - bb.length));
    put(0, (8 - (bb.length % 8)) % 8);
    for (let pad = 0xec; bb.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
    const data = [];
    for (let i = 0; i < bb.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bb[i + j]; data.push(v); }

    // 블록마다 오류 정정 부호를 붙이고 엇갈려 늘어놓기
    const numBlocks = NUM_BLOCKS[ECL][ver];
    const eccLen = ECC_PER_BLOCK[ECL][ver];
    const raw = Math.floor(rawModules(ver) / 8);
    const numShort = numBlocks - (raw % numBlocks);
    const shortLen = Math.floor(raw / numBlocks);
    const div = rsDivisor(eccLen);
    const blocks = [];
    for (let i = 0, k = 0; i < numBlocks; i++) {
      const dat = data.slice(k, k + shortLen - eccLen + (i < numShort ? 0 : 1));
      k += dat.length;
      const ecc = rsRemainder(dat, div);
      if (i < numShort) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    const all = [];
    for (let i = 0; i < blocks[0].length; i++) {
      blocks.forEach((block, j) => { if (i !== shortLen - eccLen || j >= numShort) all.push(block[i]); });
    }

    /* ---------- 칸 그리기 ---------- */
    const size = ver * 4 + 17;
    const mod = Array.from({ length: size }, () => new Array(size).fill(false));
    const fn = Array.from({ length: size }, () => new Array(size).fill(false));
    const setF = (x, y, dark) => { mod[y][x] = dark; fn[y][x] = true; };

    for (let i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    const finder = (x, y) => {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const d = Math.max(Math.abs(dx), Math.abs(dy));
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && xx < size && yy >= 0 && yy < size) setF(xx, yy, d !== 2 && d !== 4);
        }
      }
    };
    finder(3, 3);
    finder(size - 4, 3);
    finder(3, size - 4);
    // 맞춤 무늬
    if (ver > 1) {
      const n = Math.floor(ver / 7) + 2;
      const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
      const pos = [6];
      for (let p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setF(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
    const formatBits = (mask) => {
      const d = (FORMAT_BITS << 3) | mask;
      let rem = d;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const bits = ((d << 10) | rem) ^ 0x5412;
      for (let i = 0; i <= 5; i++) setF(8, i, bit(bits, i));
      setF(8, 7, bit(bits, 6));
      setF(8, 8, bit(bits, 7));
      setF(7, 8, bit(bits, 8));
      for (let i = 9; i < 15; i++) setF(14 - i, 8, bit(bits, i));
      for (let i = 0; i < 8; i++) setF(size - 1 - i, 8, bit(bits, i));
      for (let i = 8; i < 15; i++) setF(8, size - 15 + i, bit(bits, i));
      setF(8, size - 8, true);
    };
    formatBits(0);
    if (ver >= 7) {
      let rem = ver;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const bits = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const c = bit(bits, i);
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setF(a, b, c);
        setF(b, a, c);
      }
    }
    // 자료 비트를 지그재그로 넣기
    let k = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!fn[y][x] && k < all.length * 8) {
            mod[y][x] = bit(all[k >>> 3], 7 - (k & 7));
            k++;
          }
        }
      }
    }
    // 가림 무늬 여덟 가지 가운데 벌점이 가장 낮은 것
    const maskFn = [
      (x, y) => (x + y) % 2 === 0,
      (x, y) => y % 2 === 0,
      (x) => x % 3 === 0,
      (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
      (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
      (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
      (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
    ];
    const applyMask = (m) => {
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && maskFn[m](x, y)) mod[y][x] = !mod[y][x];
    };
    let best = 0;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      applyMask(m);
      formatBits(m);
      const sc = penalty(mod, size);
      if (sc < bestScore) { bestScore = sc; best = m; }
      applyMask(m);
    }
    applyMask(best);
    formatBits(best);
    return { size, version: ver, dark: (x, y) => mod[y][x] };
  }

  function penalty(mod, size) {
    let r = 0;
    const addHist = (len, h) => { if (h[0] === 0) len += size; h.pop(); h.unshift(len); };
    const count = (h) => {
      const n = h[1];
      const core = n > 0 && h[2] === n && h[3] === n * 3 && h[4] === n && h[5] === n;
      return (core && h[0] >= n * 4 && h[6] >= n ? 1 : 0) + (core && h[6] >= n * 4 && h[0] >= n ? 1 : 0);
    };
    const finish = (color, len, h) => {
      if (color) { addHist(len, h); len = 0; }
      len += size;
      addHist(len, h);
      return count(h);
    };
    for (let pass = 0; pass < 2; pass++) {
      for (let a = 0; a < size; a++) {
        let color = false;
        let run = 0;
        const h = [0, 0, 0, 0, 0, 0, 0];
        for (let b = 0; b < size; b++) {
          const c = pass === 0 ? mod[a][b] : mod[b][a];
          if (c === color) {
            run++;
            if (run === 5) r += 3;
            else if (run > 5) r++;
          } else {
            addHist(run, h);
            if (!color) r += count(h) * 40;
            color = c;
            run = 1;
          }
        }
        r += finish(color, run, h) * 40;
      }
    }
    for (let y = 0; y < size - 1; y++) {
      for (let x = 0; x < size - 1; x++) {
        const c = mod[y][x];
        if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) r += 3;
      }
    }
    let dark = 0;
    mod.forEach((row) => row.forEach((c) => { if (c) dark++; }));
    const total = size * size;
    r += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
    return r;
  }

  /** 검은 칸을 한 경로로 그린 SVG. 둘레에 흰 여백 4칸 */
  function qrSvg(text, label) {
    const q = encode(text);
    const border = 4;
    const n = q.size + border * 2;
    let d = '';
    for (let y = 0; y < q.size; y++) {
      for (let x = 0; x < q.size; x++) if (q.dark(x, y)) d += 'M' + (x + border) + ' ' + (y + border) + 'h1v1h-1z';
    }
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + n + ' ' + n);
    svg.setAttribute('class', 'qr-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label || 'QR 코드');
    svg.setAttribute('shape-rendering', 'crispEdges');
    const bg = document.createElementNS(NS, 'rect');
    bg.setAttribute('width', n);
    bg.setAttribute('height', n);
    bg.setAttribute('fill', '#fff');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', '#000');
    svg.append(bg, path);
    return svg;
  }

  CD.qrcode = encode;
  CD.qrSvg = qrSvg;
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/core/school-sheet.js ==== */
try {
/*
 * 학교 일정 — 구글 시트에서 읽어 오기
 * 교사가 넣은 구글 시트 주소에서 일정 탭을 CSV로 받아 학교 행사와 함께 보여 준다.
 * 읽기만 하고 시트에는 아무것도 쓰지 않는다. 쿠키도, 학생 자료도 보내지 않는다.
 * 금일초 업무 누리집 자료 시트의 '일정' 탭(시작일·종료일·구분·제목·세부·반복요일·반복종료)을 그대로 읽는다.
 * 업무 누리집의 주간 계획과 월중 계획은 모두 이 탭 하나에서 나온다.
 * 다른 학교 시트는 머리줄에서 날짜 칸과 제목 칸을 찾아 읽는다.
 * 받은 일정은 class-dashboard/school-sheet에 따로 담는다. 학급 자료(state.schoolSheet)에는 주소와 숨길 구분만 둔다.
 * CSP(index.html)는 docs.google.com/spreadsheets/와, 웹에 게시한 시트가 넘겨 보내는 *.googleusercontent.com을 열어 둔다.
 */
(function (CD) {
  'use strict';

  const D = CD.date;
  const store = CD.store;
  const CACHE_KEY = 'class-dashboard/school-sheet';
  const STALE = 3 * 60 * 60 * 1000; // 세 시간이 지나거나 날이 바뀌면 다시 받는다
  const RETRY = 10 * 60 * 1000; // 받지 못하면 10분 동안은 저절로 다시 묻지 않는다
  const BACK = 14; // 지난 2주부터(이번 달 달력 첫 칸이 더 이르면 거기서부터)
  const AHEAD = 200; // 앞으로 200일까지만 담는다
  const TAB = '일정';
  const OFF_DEFAULT = ['유치원'];
  const MSG_PRIVATE = '시트를 읽지 못했어요. 로그인한 사람만 볼 수 있는 시트는 읽을 수 없어요. 일정 탭을 웹에 게시하고 그 주소를 넣어 주세요.';
  const MSG_NOT_SCHEDULE = '일정 탭을 찾지 못했어요. 일정이 있는 탭을 연 채로 주소창의 주소를 복사해 넣어 주세요. 첫 줄에 날짜(시작일)와 제목(행사명) 칸이 있어야 해요.';

  let cache = readCache();
  let running = null;
  let lastError = '';
  let lastErrorAt = 0;

  function emptyCache() { return { url: '', off: null, at: 0, items: [], kinds: {} }; }
  function readCache() {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && typeof c.url === 'string' && Array.isArray(c.items)) return Object.assign(emptyCache(), c);
    } catch (e) { /* 새로 받는다 */ }
    return emptyCache();
  }
  function writeCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) { /* 공간 부족: 다음에 다시 받는다 */ }
  }

  /** 연결한 시트. 옛 판 탭이 저장하면 state.schoolSheet가 빠질 수 있어서 받아 둔 쪽 주소로 이어 간다 */
  function conf() {
    const c = store.state && store.state.schoolSheet;
    if (c && c.url) return c;
    if (cache.url) return { url: cache.url, off: Array.isArray(cache.off) ? cache.off : OFF_DEFAULT.slice() };
    return null;
  }
  /** 고칠 때는 학급 자료 쪽에 적는다 */
  function writable() {
    const c = conf();
    if (c && store.state.schoolSheet !== c) store.state.schoolSheet = { url: c.url, off: c.off.slice() };
    return store.state.schoolSheet;
  }

  const clean = (t, n) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, n);
  const key = (t) => String(t || '').replace(/[\s()[\]·.,~-]/g, '').toLowerCase();
  /** 같은 날 같은 이름이면 같은 일정 */
  const same = (a, b) => a.date === b.date && key(a.title || a.name) === key(b.title || b.name);

  /* ---------- 주소 → 읽을 CSV 주소 ---------- */
  function sources(input) {
    let u;
    try { u = new URL(String(input || '').trim()); } catch (e) { return null; }
    if (u.protocol !== 'https:' || u.hostname !== 'docs.google.com') return null;
    const gid = (u.searchParams.get('gid') || (u.hash.match(/gid=(\d+)/) || [])[1] || '').replace(/\D/g, '');
    const m = u.pathname.match(/^\/spreadsheets\/(?:u\/\d+\/)?d\/(e\/)?([\w-]{20,})/);
    if (!m) return null;
    // 웹에 게시한 주소(/d/e/…/pubhtml, /pub?output=csv)는 게시한 CSV를 받는다
    if (m[1]) return ['https://docs.google.com/spreadsheets/d/e/' + m[2] + '/pub?' + (gid ? 'gid=' + gid + '&single=true&' : '') + 'output=csv'];
    // 링크로 공유한 시트: 주소에 탭(gid)이 있으면 그 탭부터, 아니면 '일정' 탭을 읽는다(그런 탭이 없으면 구글이 첫 탭을 준다)
    const base = 'https://docs.google.com/spreadsheets/d/' + m[2] + '/gviz/tq?tqx=out:csv&headers=1';
    const byName = base + '&sheet=' + encodeURIComponent(TAB);
    return gid ? [base + '&gid=' + gid, byName] : [byName];
  }

  /* ---------- CSV ---------- */
  function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
        } else cell += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  /* ---------- 머리줄 찾기 ---------- */
  const HEADS = [
    ['repWd', ['반복요일']],
    ['repEnd', ['반복종료', '반복종료일']],
    ['start', ['시작일', '시작날짜', '날짜', '일자', '일시', '행사일', '시작', 'date', 'start']],
    ['end', ['종료일', '끝나는날', '마치는날', '종료', 'end']],
    ['title', ['제목', '행사명', '일정명', '행사', '일정', '내용', '업무', '업무내용', '행사내용', '주요행사', '주요업무', 'title']],
    ['detail', ['세부', '세부내용', '장소', '시간', '비고', '메모']],
    ['kind', ['구분', '종류', '분류', '유형']],
  ];
  const headName = (t) => String(t || '').replace(/\s+/g, '').toLowerCase();
  function findHead(rows) {
    for (let r = 0; r < Math.min(rows.length, 12); r++) {
      const cells = rows[r].map(headName);
      const col = {};
      const used = new Set();
      for (const [k, names] of HEADS) {
        const i = cells.findIndex((c, j) => !used.has(j) && names.includes(c));
        if (i >= 0) { col[k] = i; used.add(i); }
      }
      // '행사 일자', '주요 행사 내용'처럼 이름을 품은 칸
      for (const k of ['start', 'title']) {
        if (col[k] != null) continue;
        const names = HEADS.find((x) => x[0] === k)[1].filter((n) => n.length > 1 && !/^[a-z]+$/.test(n));
        const i = cells.findIndex((c, j) => !used.has(j) && c && names.some((n) => c.includes(n)));
        if (i >= 0) { col[k] = i; used.add(i); }
      }
      if (col.start != null && col.title != null) return { row: r, col };
    }
    return null;
  }

  /* ---------- 날짜 ---------- */
  function mk(y, m, d) {
    if (!(y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return '';
    const x = new Date(y, m - 1, d);
    return x.getMonth() === m - 1 && x.getDate() === d ? D.iso(x) : '';
  }
  /** '2026-11-30', '2026. 11. 30.(월)', '11.30', '11월 30일', 끝날에만 쓰는 '28.(금)' */
  function toIso(v, yearStart, from) {
    const t = String(v || '').trim();
    if (!t) return '';
    let m = t.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
    if (m) return mk(+m[1], +m[2], +m[3]);
    // 해가 없으면 학년도(3월~이듬해 2월)로 본다
    m = t.match(/^(\d{1,2})\s*[./월]\s*(\d{1,2})(?!\d)/);
    if (m) return mk(+m[1] >= 3 ? yearStart : yearStart + 1, +m[1], +m[2]);
    m = from && t.match(/^(\d{1,2})\s*일?\s*\.?\s*(?:\([^)]*\))?$/);
    if (m) {
      const y = +from.slice(0, 4);
      const mo = +from.slice(5, 7);
      const d = mk(y, mo, +m[1]);
      return d && d > from ? d : mk(mo === 12 ? y + 1 : y, mo === 12 ? 1 : mo + 1, +m[1]);
    }
    return '';
  }
  function yearStartOf(today) {
    const y = +today.slice(0, 4);
    return +today.slice(5, 7) >= 3 ? y : y - 1;
  }

  /* ---------- 줄 → 일정 ---------- */
  function readRows(rows, head, today) {
    const { col } = head;
    const ys = yearStartOf(today);
    const out = [];
    for (let r = head.row + 1; r < rows.length && out.length < 3000; r++) {
      const row = rows[r];
      const cell = (k) => (col[k] != null ? String(row[col[k]] == null ? '' : row[col[k]]).trim() : '');
      const parts = cell('start').split(/\s*[~∼〜]\s*/);
      const date = toIso(parts[0], ys);
      if (!date) continue;
      let end = toIso(parts[1] || cell('end'), ys, date);
      if (!end || end <= date) end = '';
      const wdText = cell('repWd').replace(/요일$/, '');
      const wd = wdText ? D.WEEK.indexOf(wdText) : -1;
      const until = toIso(cell('repEnd'), ys);
      const rep = wd >= 0 && until && until >= date ? { wd, until } : null;
      const kind = clean(cell('kind'), 20);
      const memo = clean(cell('detail'), 100);
      // 한 칸에 여러 줄로 적은 일정은 줄마다 따로
      cell('title').split(/\r?\n/)
        .map((t) => clean(t.replace(/^[-•·○●◦▪■□※*]+\s*/, ''), 60))
        .filter(Boolean)
        .slice(0, 8)
        .forEach((title) => out.push({ date, end, title, memo, kind, rep }));
    }
    return out;
  }

  /** 반복 일정은 날마다 펼친다(주말과 휴업일 빼고).
   *  담는 범위는 이번 달 달력 첫 칸(지난 2주가 더 이르면 거기) ~ 앞으로 200일. 행사 달력이 이번 달을 다 채운다 */
  function expand(list, today) {
    const back = D.addDays(today, -BACK);
    const gridStart = D.monthGrid(today).start;
    const from = gridStart < back ? gridStart : back;
    const to = D.addDays(today, AHEAD);
    const offs = list.filter((x) => x.kind === '휴업일').map((x) => [x.date, x.end || x.date]);
    const isOff = (d) => ['토', '일'].includes(D.weekday(d)) || offs.some(([a, b]) => d >= a && d <= b);
    const out = [];
    const seen = new Set();
    // 같은 날 같은 이름이라도 세부가 다르면(학년별로 나눠 적은 일정) 따로 둔다
    const add = (x) => {
      const k = x.date + '|' + key(x.title) + '|' + key(x.memo);
      if (out.length < 800 && !seen.has(k)) { seen.add(k); out.push(x); }
    };
    for (const x of list) {
      if (x.rep) {
        let d = x.date > from ? x.date : from;
        d = D.addDays(d, (x.rep.wd - D.WEEK.indexOf(D.weekday(d)) + 7) % 7);
        const last = x.rep.until < to ? x.rep.until : to;
        for (let n = 0; d <= last && n < 40; d = D.addDays(d, 7), n++) {
          if (!isOff(d)) add({ date: d, end: '', title: x.title, memo: x.memo, kind: x.kind, every: D.WEEK[x.rep.wd] });
        }
      } else if ((x.end || x.date) >= from && x.date <= to) {
        add({ date: x.date, end: x.end, title: x.title, memo: x.memo, kind: x.kind });
      }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'ko'));
  }

  /* ---------- 받아 오기 ---------- */
  function failure(msg) { const e = new Error(msg); e.mine = true; return e; }
  async function get(url) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
      if (r.status === 404) throw failure('시트를 찾지 못했어요. 주소를 다시 확인해 주세요.');
      if (r.status === 401 || r.status === 403) throw failure(MSG_PRIVATE);
      if (!r.ok) throw failure('구글 시트가 응답하지 않아요(' + r.status + '). 잠시 뒤에 다시 해 보세요.');
      const text = await r.text();
      // 로그인 화면이 오면 볼 권한이 없는 시트다
      if (/text\/html/i.test(r.headers.get('content-type') || '') || /^\s*<(?:!doctype|html)/i.test(text)) throw failure(MSG_PRIVATE);
      if (text.length > 5e6) throw failure('시트가 너무 커서 읽지 않았어요. 일정 탭만 웹에 게시한 주소를 넣어 주세요.');
      return text.replace(/^﻿/, '');
    } catch (e) {
      if (e && e.mine) throw e;
      if (e && e.name === 'AbortError') throw failure('구글 시트가 응답하지 않아요. 잠시 뒤에 다시 해 보세요.');
      throw failure(navigator.onLine === false ? '인터넷에 연결되어 있지 않아요.' : MSG_PRIVATE);
    } finally {
      clearTimeout(t);
    }
  }

  /** 시트를 읽어 담는다. 결과: { ok, n, hidden } 또는 { ok: false, error } */
  function sync() {
    const c = conf();
    if (!c) return Promise.resolve({ ok: false, error: '연결한 구글 시트가 없어요.' });
    if (running) return running;
    const url = c.url;
    const before = JSON.stringify(cache.url === url ? cache.items : null);
    running = (async () => {
      const list = sources(url);
      if (!list) throw failure('구글 시트 주소가 아니에요. 주소를 다시 넣어 주세요.');
      let fail = null;
      let readOne = false;
      for (const src of list) {
        let text;
        try { text = await get(src); } catch (e) { fail = e; break; }
        readOne = true;
        const rows = parseCsv(text);
        const head = findHead(rows);
        if (!head) continue;
        const today = D.iso();
        const items = expand(readRows(rows, head, today), today);
        const kinds = {};
        items.forEach((x) => { kinds[x.kind] = (kinds[x.kind] || 0) + 1; });
        return { items, kinds };
      }
      throw readOne ? failure(MSG_NOT_SCHEDULE) : fail || failure(MSG_PRIVATE);
    })().then(({ items, kinds }) => {
      // 받는 사이 연결을 끊었거나 주소를 바꿨으면 버린다
      const now = conf();
      if (!now || now.url !== url) return { ok: false, error: '' };
      cache = { url, off: now.off.slice(), at: Date.now(), items, kinds };
      writeCache();
      lastError = '';
      const off = new Set(now.off);
      const hidden = items.filter((x) => off.has(x.kind)).length;
      return { ok: true, n: items.length, hidden, changed: before !== JSON.stringify(items) };
    }, (e) => {
      lastError = (e && e.message) || '시트를 읽지 못했어요.';
      lastErrorAt = Date.now();
      return { ok: false, error: lastError, changed: true };
    }).finally(() => { running = null; });
    return running;
  }

  /** 보고 있는 화면이 행사를 보여 주면 다시 그린다(입력 창이 열려 있으면 두기) */
  function redraw(force) {
    const id = (location.hash.replace(/^#\/?/, '').split('/')[0]) || 'home';
    if ((force ? ['home', 'events', 'settings'] : ['home', 'events']).includes(id) && !document.querySelector('dialog[open]')) CD.refresh();
  }

  /** 받아 둔 지 오래됐으면 뒤에서 다시 받는다 */
  function ensure() {
    const c = conf();
    if (!c || running || !store.state || !store.isOn('events')) return;
    if (lastError && Date.now() - lastErrorAt < RETRY) return;
    const fresh = cache.url === c.url && cache.at > 0 && Date.now() - cache.at < STALE && D.iso(new Date(cache.at)) === D.iso();
    if (fresh) return;
    sync().then((r) => { if (r.changed) redraw(false); });
  }
  // 하루 종일 켜 두는 교실 컴퓨터를 위해: 15분마다, 그리고 창을 다시 볼 때 확인한다
  setInterval(ensure, 15 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ensure(); });

  /** 지금 동기화(단추) */
  function syncNow() {
    if (!conf()) { connect(); return; }
    const p = sync();
    redraw(true);
    p.then((r) => {
      redraw(true);
      if (r.ok) CD.ui.toast('구글 시트에서 학교 일정 ' + r.n + '개를 받아 왔어요.' + (r.hidden ? ' 숨긴 구분 ' + r.hidden + '개는 빼고 보여 줘요.' : ''));
      else if (r.error) CD.ui.toast(r.error);
    });
  }

  /* ---------- 연결·구분 고르기·끊기 ---------- */
  function connect() {
    const c = conf();
    CD.ui.form({
      title: c ? '구글 시트 주소 바꾸기' : '구글 시트 연결',
      submit: '연결하고 받아 오기',
      fields: [{
        name: 'url', label: '구글 시트 주소', value: c ? c.url : '', required: true, wide: true, maxlength: 600,
        placeholder: 'https://docs.google.com/spreadsheets/d/…',
        hint: '일정 탭을 연 채로 주소창의 주소를 복사해 붙여 넣어요. 웹에 게시한 주소도 돼요. 시트에는 아무것도 쓰지 않고 읽기만 해요.',
      }],
      onSubmit(v) {
        const url = String(v.url || '').trim();
        if (!sources(url)) return 'docs.google.com/spreadsheets/로 시작하는 구글 시트 주소를 넣어 주세요.';
        const prevOff = c ? c.off.slice() : OFF_DEFAULT.slice();
        store.state.schoolSheet = { url, off: prevOff };
        store.save();
        if (cache.url !== url) { cache = emptyCache(); writeCache(); }
        lastError = '';
        queueMicrotask(syncNow);
      },
    });
  }

  function kindList() {
    return Object.keys(cache.kinds || {}).filter(Boolean).map((name) => ({ name, n: cache.kinds[name] }))
      .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ko'));
  }

  function pickKinds() {
    const list = kindList();
    const c = conf();
    if (!c || !list.length) return;
    const names = list.map((k) => k.name);
    CD.ui.form({
      title: '보여 줄 일정 고르기',
      fields: [{
        name: 'k', label: '구분', type: 'checks', wide: true,
        value: names.filter((n) => !c.off.includes(n)),
        options: list.map((k) => ({ value: k.name, label: k.name + ' ' + k.n + '개' })),
        hint: '끈 구분은 시트에서 받아도 행사 목록과 오늘 화면에 보이지 않아요.',
      }],
      onSubmit(v) {
        const conf2 = writable();
        conf2.off = conf2.off.filter((n) => !names.includes(n)).concat(names.filter((n) => !v.k.includes(n))).slice(0, 20);
        cache.off = conf2.off.slice();
        writeCache();
        store.save();
        CD.refresh();
      },
    });
  }

  async function forget() {
    const ok = await CD.ui.confirm({
      title: '구글 시트 연결 끊기',
      body: '받아 둔 학교 일정을 이 브라우저에서 지우고 더는 시트를 읽지 않아요. 구글 시트에 적힌 일정은 그대로예요.',
      ok: '연결 끊기',
      danger: true,
    });
    if (!ok) return;
    store.state.schoolSheet = { url: '', off: conf() ? conf().off.slice() : OFF_DEFAULT.slice() };
    store.save();
    cache = emptyCache();
    writeCache();
    lastError = '';
    CD.refresh();
    CD.ui.toast('구글 시트 연결을 끊었어요. 이제 시트를 읽지 않아요.');
  }

  /* ---------- 다른 화면에서 쓴다 ---------- */
  CD.schoolSheet = {
    on: () => !!conf() && store.isOn('events'),
    /** 보여 줄 일정(숨긴 구분 빼고). own을 주면 교사가 직접 넣은 같은 행사는 뺀다 */
    items(own) {
      const c = conf();
      if (!c || cache.url !== c.url || !store.isOn('events')) return [];
      const off = new Set(c.off);
      const mine = own || [];
      return cache.items.filter((x) => !off.has(x.kind) && !mine.some((e) => same(e, x)));
    },
    status() {
      const c = conf();
      const mine = !!c && cache.url === c.url;
      return {
        url: c ? c.url : '',
        at: mine ? cache.at : 0,
        total: mine ? cache.items.length : 0,
        off: c ? c.off.filter((n) => kindList().some((k) => k.name === n)) : [],
        kinds: mine ? kindList() : [],
        busy: !!running,
        error: lastError,
      };
    },
    same,
    ensure,
    sync,
    syncNow,
    connect,
    pickKinds,
    forget,
    // 점검용
    _parse: (text, today) => { const rows = parseCsv(text); const head = findHead(rows); return head ? expand(readRows(rows, head, today), today) : null; },
    _sources: sources,
  };
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/core/agenda.js ==== */
try {
/*
 * 행사 모아 보기 — 행사 화면의 한 달 달력과 오늘 화면의 '이번 주'가 함께 쓴다
 * 교사가 넣은 행사, 구글 시트의 학교 일정, 나이스 학사일정을 한 목록으로 모은다.
 * 같은 날 같은 이름이면 하나만 둔다(교사가 넣은 것 > 시트 > 나이스).
 * 한 주(일~토)는 한 줄로 그린다. 여러 날 일정은 칸을 가로지르는 띠, 하루 일정은 그날 칸에 한 줄이고
 * 칸에 다 못 들어가면 '+2'처럼 줄인다. 자세한 것은 행사 화면에서 날을 골라 본다.
 * 색은 더하지 않는다(DESIGN.md 두 잉크 규칙): 우리 반 행사는 먹 테두리, 학사일정과 쉬는 날은 흐린 먹, 여러 날은 괘선 회색 띠.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;

  /** 같은 날 칸 안 순서: 쉬는 날 > 우리 반 > 학교 > 학사. 같은 종류면 교사가 넣은 것 > 시트 > 나이스 */
  const RANK = { off: 0, class: 1, school: 2, neis: 3 };
  const SRC = { own: 0, sheet: 1, neis: 2 };
  const spanDays = (x) => (x.end ? D.daysFrom(x.end, x.date) + 1 : 1);
  const order = (a, b) => a.date.localeCompare(b.date) || spanDays(b) - spanDays(a) || RANK[a.cls] - RANK[b.cls] || SRC[a.src] - SRC[b.src] || a.title.localeCompare(b.title, 'ko');
  /** 칸에 그릴 때만 '2026. 찾아가는 …'의 해 머리를 뗀다(고른 날 칸과 이름표에는 그대로) */
  const cellTitle = (t) => t.replace(/^(?:19|20)\d{2}\.\s+/, '') || t;

  /** from~to에 걸친 행사(날짜순). 행사 기능을 끄면 빈 목록
   *  { date, end(여러 날일 때만), title, src: own|sheet|neis, cls: class|school|neis|off, memo, kind, every, ev(교사가 넣은 행사) } */
  function between(from, to) {
    const s = store.state;
    if (!s || !store.isOn('events')) return [];
    const ss = CD.schoolSheet;
    const same = ss ? ss.same : (a, b) => a.date === b.date && (a.title || a.name) === (b.title || b.name);
    const own = s.events.map((e) => ({ date: e.date, end: '', title: e.title, src: 'own', cls: e.scope === 'class' ? 'class' : 'school', memo: e.memo || '', ev: e }));
    const sheet = ss ? ss.items(s.events).map((x) => ({
      date: x.date, end: x.end || '', title: x.title, src: 'sheet', cls: x.kind === '휴업일' ? 'off' : 'school', kind: x.kind || '', memo: x.memo || '', every: x.every || '',
    })) : [];
    const neis = CD.neis && CD.neis.on() ? CD.neis.schedule()
      .filter((x) => !s.events.some((e) => same(e, x)) && !sheet.some((y) => same(y, x)))
      .map((x) => ({ date: x.date, end: x.end && x.end > x.date ? x.end : '', title: x.name, src: 'neis', cls: x.off ? 'off' : 'neis', memo: '' })) : [];
    return own.concat(sheet, neis).filter((x) => x.date <= to && (x.end || x.date) >= from).sort(order);
  }

  /** 그날에 걸친 것 */
  const onDay = (list, day) => list.filter((x) => x.date <= day && (x.end || x.date) >= day);

  /** 칸 단추·링크의 이름표: 화면 읽기 프로그램은 칸 안의 띠 대신 이것을 읽는다 */
  function dayLabel(day, list, today) {
    const items = onDay(list, day);
    const parts = [D.longDate(day)];
    if (day === today) parts.push('오늘');
    parts.push(items.length
      ? '행사 ' + items.length + '개: ' + items.slice(0, 4).map((x) => x.title).join(', ') + (items.length > 4 ? ' 외' : '')
      : '행사 없음');
    return parts.join(', ');
  }

  /** 칸 모양: 주말, 지난 날, 오늘, 쉬는 날 */
  function dayClass(day, list, today, extra) {
    const wd = D.WEEK.indexOf(D.weekday(day));
    const cls = ['cal-day'];
    if (wd === 0 || wd === 6) cls.push('is-wkend');
    if (day < today) cls.push('is-past');
    if (day === today) cls.push('is-today');
    if (onDay(list, day).some((x) => x.cls === 'off')) cls.push('is-off');
    return cls.concat(extra || []).join(' ');
  }

  /**
   * 한 주(일~토) 한 줄. days는 날짜 7개, list는 between()으로 모은 것.
   * opt.lanes: 칸마다 보일 줄 수(넘치면 아래에 '+2'), opt.today, opt.cell(day): 칸 요소(단추나 링크)
   */
  function week(days, list, opt) {
    const first = days[0];
    const last = days[6];
    const segs = [];
    list.forEach((x) => {
      const endDay = x.end || x.date;
      if (x.date > last || endDay < first) return;
      const a = x.date > first ? x.date : first;
      const b = endDay < last ? endDay : last;
      segs.push({ x, c: days.indexOf(a), n: D.daysFrom(b, a) + 1, span: x.end ? 1 : 0, cl: x.date < first, cr: endDay > last });
    });
    // 여러 날 띠가 먼저 윗줄을 잡고, 하루 일정은 칸마다 순서대로 그 아래를 채운다
    segs.sort((p, q) => q.span - p.span || p.c - q.c || q.n - p.n || RANK[p.x.cls] - RANK[q.x.cls] || SRC[p.x.src] - SRC[q.x.src]);
    const taken = [];
    segs.forEach((g) => {
      let r = 0;
      while (taken[r] && taken[r].slice(g.c, g.c + g.n).some(Boolean)) r++;
      if (!taken[r]) taken[r] = [false, false, false, false, false, false, false];
      for (let k = g.c; k < g.c + g.n; k++) taken[r][k] = true;
      g.r = r;
    });
    const lanes = opt.lanes;
    const shown = Math.min(taken.length, lanes);
    const more = [0, 0, 0, 0, 0, 0, 0];
    segs.forEach((g) => { if (g.r >= lanes) for (let k = g.c; k < g.c + g.n; k++) more[k]++; });
    const el = h('div', { class: 'cal-week', style: { 'grid-template-rows': 'var(--cal-head) ' + (shown ? 'repeat(' + shown + ', var(--cal-lane)) ' : '') + '1fr' } });
    days.forEach((day, k) => {
      const cell = opt.cell(day);
      cell.style.gridColumn = String(k + 1);
      el.append(cell);
    });
    segs.forEach((g) => {
      if (g.r >= lanes) return;
      const x = g.x;
      const cls = ['cal-ev', 'is-' + x.cls];
      if (g.span) cls.push('is-span');
      if (g.cl) cls.push('cont-l');
      if (g.cr) cls.push('cont-r');
      if ((x.end || x.date) < opt.today) cls.push('is-past');
      el.append(h('span', { class: cls.join(' '), style: { 'grid-column': (g.c + 1) + ' / span ' + g.n, 'grid-row': String(g.r + 2) }, aria: { hidden: 'true' } }, cellTitle(x.title)));
    });
    // 넘친 개수는 날짜 줄 오른쪽 끝에 둔다(주마다 높이가 같게)
    more.forEach((m, k) => {
      if (m) el.append(h('span', { class: 'cal-more num' + (days[k] === opt.today ? ' on-today' : ''), style: { 'grid-column': String(k + 1), 'grid-row': '1' }, aria: { hidden: 'true' }, text: '+' + m }));
    });
    return el;
  }

  /** 오늘 화면의 '이번 주' 한 줄. 칸을 누르면 그날을 고른 행사 달력으로 간다. lanes: 칸마다 보일 줄 수 */
  function weekStrip(today, lanes) {
    const start = D.addDays(today, -D.WEEK.indexOf(D.weekday(today)));
    const days = [0, 1, 2, 3, 4, 5, 6].map((i) => D.addDays(start, i));
    const list = between(days[0], days[6]);
    const row = week(days, list, {
      lanes: lanes || 3,
      today,
      cell: (day) => h('a', { class: dayClass(day, list, today), href: '#/events/' + day, aria: { label: dayLabel(day, list, today) } },
        h('span', { class: 'cal-num' }, h('b', { text: D.weekday(day) }), h('span', { class: 'num', text: String(Number(day.slice(8))) }))),
    });
    return h('section', { class: 'section cal-strip' },
      h('div', { class: 'section-head' }, h('h2', { text: '이번 주' }), h('a', { class: 'text-btn', href: '#/events', text: '행사 달력' })),
      row);
  }

  CD.agenda = { between, onDay, dayLabel, dayClass, week, weekStrip };
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/app.js ==== */
try {
/*
 * 학급 대시보드 — 뼈대
 * 왼쪽 목차와 본문. 기능(모듈)은 CD.modules.register로 스스로 등록하고, 주소의 # 뒤로 오간다.
 * 끈 기능은 목차와 '오늘'에서 사라진다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const store = CD.store;

  /* ---------- 기능 등록 ---------- */
  const mods = [];
  CD.modules = {
    register(m) { mods.push(m); },
    get(id) { return mods.find((m) => m.id === id); },
    list() { return mods.slice().sort((a, b) => a.order - b.order); },
    enabled(m) { return m.always || store.isOn(m.feature || m.id); },
  };

  // 목차 묶음: 같은 묶음끼리 붙이고 묶음 사이에 틈을 둔다
  const GROUPS = ['day', 'check', 'manage', 'play'];
  const DAILY_BADGES = new Set(['attendance', 'reading', 'lunch', 'roles']);
  const LEGACY_TAB_NOTICE = '다른 탭이 옛 판이에요. 그 탭을 새로 고쳐 주세요.';
  const mobile = matchMedia('(max-width: 860px)');

  let current = null;
  let els = {};

  function go(route) {
    const target = '#/' + route;
    if (location.hash === target) render();
    else location.hash = target;
  }
  CD.go = go;

  function parseHash() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    return { id: parts[0] || 'home', params: parts.slice(1) };
  }

  /* ---------- 목차 ---------- */
  function renderNav() {
    const s = store.state;
    const focusedId = els.nav.contains(document.activeElement) ? document.activeElement.dataset.id : '';
    const noClass = CD.dayPlan(s.timetable, CD.date.iso()).off;
    els.title.textContent = s.profile.title || '우리 반';
    els.topTitle.textContent = s.profile.title || '우리 반';
    els.year.textContent = [s.profile.year, '학급 대시보드'].filter(Boolean).join(' · ');
    const list = CD.modules.list().filter((m) => !m.bottom && !m.hidden && CD.modules.enabled(m));
    const frag = document.createDocumentFragment();
    let lastGroup = null;
    for (const m of list) {
      if (lastGroup && m.group !== lastGroup) frag.append(h('li', { class: 'nav-gap', aria: { hidden: 'true' } }));
      lastGroup = m.group;
      const badge = m.badge && !(noClass && DAILY_BADGES.has(m.id)) ? m.badge(s) : '';
      const a = h('a', { href: '#/' + m.id, class: 'nav-link', data: { id: m.id } },
        h('span', { class: 'nav-label', text: m.title }),
        badge ? h('span', { class: 'nav-badge num', text: String(badge) }) : null);
      if (current && current.id === m.id) a.setAttribute('aria-current', 'page');
      frag.append(h('li', null, a));
    }
    els.nav.replaceChildren(frag);
    if (focusedId) els.nav.querySelector('[data-id="' + focusedId + '"]')?.focus({ preventScroll: true });
    els.settingsLink.toggleAttribute('aria-current', !!(current && current.id === 'settings'));
    if (current && current.id === 'settings') els.settingsLink.setAttribute('aria-current', 'page');
  }

  function setNavOpen(open) {
    const big = document.body.classList.contains('big');
    const active = open && mobile.matches && !big;
    const wasOpen = document.body.classList.contains('nav-open');
    document.body.classList.toggle('nav-open', active);
    els.menuBtn.setAttribute('aria-expanded', String(active));
    els.menuBtn.setAttribute('aria-label', active ? '목차 닫기' : '목차 열기');
    els.rail.inert = big || (mobile.matches && !active);
    els.mainCol.inert = active;
    els.topbar.inert = active;
    if (active && !wasOpen) (els.rail.querySelector('[aria-current="page"]') || els.settingsLink).focus({ preventScroll: true });
  }
  function closeNav(focus) {
    setNavOpen(false);
    focus.focus({ preventScroll: true });
  }

  /* ---------- 본문 ---------- */
  function render() {
    const { id, params } = parseHash();
    let mod = CD.modules.get(id);
    if (!mod || !CD.modules.enabled(mod)) mod = CD.modules.get('home');
    const changed = current !== mod;
    const focusMain = changed && (els.rail.contains(document.activeElement) || document.body.classList.contains('nav-open'));
    if (changed) CD.ui.privacy.close();
    if (current && current.leave) current.leave(changed);
    current = mod;
    const root = h('div', { class: 'view view-' + mod.id });
    els.main.replaceChildren(root);
    mod.render(root, { params, go });
    document.title = mod.title + ' · ' + (store.state.profile.title || '학급 대시보드');
    renderNav();
    renderSampleBar();
    if (CD.backupFile) CD.backupFile.renderBar();
    if (changed) {
      els.main.scrollTop = 0;
      if (focusMain) closeNav(els.main);
    }
  }
  CD.refresh = render;

  /* ---------- 예시 자료 안내 ---------- */
  function renderSampleBar() {
    const { sample, edited } = store.state.meta;
    els.sampleBar.hidden = !sample;
    els.sampleBar.querySelector('p').textContent = edited
      ? '예시를 고치거나 새로 적은 내용이 들어 있어요.'
      : '지금 보이는 학생과 일정은 둘러보기용 예시예요.';
  }
  async function clearSample() {
    const edited = store.state.meta.edited;
    const body = edited
      ? '예시뿐 아니라 지금까지 적은 것도 지워져요. 남겨 둘 내용이 있으면 먼저 백업 파일을 받아 두세요.'
      : '예시로 넣어 둔 학생, 시간표, 체크, 운영비를 모두 지우고 빈 대시보드에서 시작해요. 학습 사이트와 게임 문제도 함께 지워져요.';
    const ok = await CD.ui.confirm({
      title: '예시 자료 지우기',
      body: body + ' 되돌리기 사본은 ' + store.PREVIOUS_DAYS + '일 뒤 저절로 지워져요.',
      beforeOk: edited ? { label: '백업 파일 저장', run: CD.backupFile.download } : null,
      ok: '지우고 시작하기', danger: true,
    });
    if (!ok) return;
    if (!store.clearSample()) { CD.ui.toast('바로 전 자료를 남기고 바꾸지 못했어요. 이 브라우저의 저장 공간을 확인해 주세요.'); return; }
    const cleared = store.state;
    go('students');
    CD.ui.toast('빈 대시보드예요. 먼저 학생 명단을 넣어 주세요.', {
      action: '되돌리기', fn: () => {
        if (store.state !== cleared || !store.restorePrevious()) { CD.ui.toast('바로 전 자료로 되돌리지 못했어요. 설정에서 확인해 주세요.'); return; }
        go('home');
        CD.ui.toast('예시를 지우기 전 자료로 돌아왔어요.');
      },
    });
  }

  /* ---------- 크게 보기 (교실 TV) ---------- */
  function setBig(on) {
    if (on === document.body.classList.contains('big')) return;
    const focused = document.activeElement;
    const lock = on && CD.ui.privacy.close();
    const id = current?.id;
    const attendance = id === 'attendance';
    const tasks = id === 'tasks';
    if (on) {
      CD.sheetPass = 0;
      if (lock || attendance || tasks) document.querySelectorAll('dialog[open]').forEach((dlg) => dlg.close('cancel'));
    }
    document.body.classList.toggle('big', on);
    els.bigBtn.textContent = on ? '작게 보기' : '크게 보기';
    els.bigExit.hidden = !on;
    setNavOpen(false);
    // 교사에게만 보이는 내용이 있는 화면을 다시 그린다. 게임과 돌림판은 이어서 진행한다.
    if (lock || attendance || tasks || id === 'home' || id === 'reading' || id === 'lunch') render();
    else CD.backupFile.renderBar();
    if (on && (els.rail.contains(focused) || focused.matches('.page-actions .teacher-only'))) els.bigExit.focus({ preventScroll: true });
    if (!on && focused === els.bigExit) (mobile.matches ? els.menuBtn : els.bigBtn).focus({ preventScroll: true });
    const root = document.documentElement;
    if (on && root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(() => {});
    if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }

  /* ---------- 시작 ---------- */
  function boot() {
    store.load();
    CD.sound.setEnabledGetter(() => store.state.prefs.sound);
    CD.ui.initToast();
    els = {
      title: document.getElementById('railTitle'),
      topTitle: document.getElementById('topTitle'),
      year: document.getElementById('railYear'),
      nav: document.getElementById('navList'),
      main: document.getElementById('main'),
      mainCol: document.querySelector('.main-col'),
      topbar: document.querySelector('.topbar'),
      rail: document.querySelector('.rail'),
      menuBtn: document.getElementById('menuBtn'),
      settingsLink: document.getElementById('settingsLink'),
      bigBtn: document.getElementById('bigBtn'),
      bigExit: document.getElementById('bigExit'),
      sampleBar: document.getElementById('sampleBar'),
    };
    ['confirmDlg', 'formDlg'].forEach((id) => {
      const dlg = document.getElementById(id);
      CD.ui.closeOnBackdrop(dlg);
      dlg.addEventListener('close', store.applyPendingExternal);
    });
    document.querySelectorAll('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
    CD.backupFile.init();

    els.bigBtn.addEventListener('click', () => setBig(!document.body.classList.contains('big')));
    els.bigExit.addEventListener('click', () => setBig(false));
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('big')) setBig(false); });
    els.rail.id = 'navDrawer';
    els.menuBtn.setAttribute('aria-controls', els.rail.id);
    els.menuBtn.addEventListener('click', () => {
      if (document.body.classList.contains('nav-open')) closeNav(els.menuBtn);
      else setNavOpen(true);
    });
    document.getElementById('navScrim').addEventListener('click', () => closeNav(els.menuBtn));
    els.rail.addEventListener('click', (e) => {
      if (document.body.classList.contains('nav-open') && e.target.closest('a[href^="#/"]')) closeNav(els.main);
    });
    mobile.addEventListener('change', () => {
      const focusRail = els.rail.contains(document.activeElement);
      setNavOpen(false);
      if (focusRail && mobile.matches && !document.body.classList.contains('big')) els.menuBtn.focus({ preventScroll: true });
    });
    setNavOpen(false);
    document.getElementById('clearSampleBtn').addEventListener('click', clearSample);
    document.addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape' && document.body.classList.contains('big')) setBig(false);
      if (!document.body.classList.contains('nav-open')) return;
      if (e.key === 'Escape') closeNav(els.menuBtn);
      if (e.key === 'Tab') {
        const links = els.rail.querySelectorAll('a[href], button:not([disabled])');
        const first = links[0];
        const last = links[links.length - 1];
        if (document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    });

    store.onChange((s, why) => {
      if (why === 'external-pending') CD.ui.warnExternalChange();
      if (why === 'replace') CD.ui.privacy.close();
      if (why === 'external' || why === 'replace') render();
      if (why === 'edit') { renderNav(); renderSampleBar(); }
      if (why === 'external-discarded') CD.ui.toast('다른 탭의 자료를 반영하면서 이 탭에서 바꾼 내용 일부를 저장하지 못했어요.');
      if (why === 'external-legacy') CD.ui.toast(LEGACY_TAB_NOTICE, { teacherOnly: true });
      if (why === 'external-legacy-discarded') CD.ui.toast(LEGACY_TAB_NOTICE + ' 이 탭에서 바꾼 내용 일부를 저장하지 못했어요.', { teacherOnly: true });
    });

    window.addEventListener('hashchange', render);
    render();
    if (store.recoveredLegacy) CD.ui.toast(LEGACY_TAB_NOTICE, { teacherOnly: true });

    // 10초마다 시계와 지금 교시를 고친다
    let day = CD.date.iso();
    setInterval(() => {
      // 자정이 지나면 날짜가 바뀐 화면으로 다시 그린다
      if (CD.date.iso() !== day) { day = CD.date.iso(); render(); return; }
      CD.ui.privacy.tick();
      if (current && current.tick) current.tick();
    }, 10000);

    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
  }

  CD.boot = boot;
  CD.setBig = setBig;
  CD.GROUPS = GROUPS;
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/home.js ==== */
try {
/*
 * 오늘 — 첫 화면
 * 날짜·지금 교시·급훈·시계를 맨 위에 두고, 두 단에 오늘 시간표와 알림장, 다가오는 행사와 아직 확인할 것을 담는다.
 * 끈 기능은 이 화면에서도 빠진다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;

  /** 그날 시간표: '날짜별로 바꾸기'로 바꾼 날이면 그것을, 아니면 요일 기초시간표를 쓴다.
   *  changed는 기초시간표와 달라진 교시 번호 */
  function dayPlan(tt, iso) {
    const wd = D.weekday(iso);
    const base = tt.days.includes(wd) ? tt.grid[wd] : null;
    const ch = (tt.changes || {})[iso];
    if (ch && ch.off) return { off: true, note: ch.note, row: null, changed: new Set(), base };
    if (ch) {
      const changed = new Set();
      ch.row.forEach((v, i) => { if (!tt.periods[i].rest && ((base || [])[i] || '') !== v) changed.add(i); });
      return { off: false, note: ch.note, row: ch.row, changed, base };
    }
    return { off: !base, note: '', row: base, changed: new Set(), base };
  }
  CD.dayPlan = dayPlan;

  /** 그날 쓰는 교시: 마지막 수업 뒤의 빈 교시는 뺀다. 마지막 수업 바로 뒤 점심·쉬는 시간은 남긴다.
   *  과목을 하나도 넣지 않은 날은 모든 교시를 그대로 둔다. */
  function dayPeriods(tt, dayRow) {
    const row = dayRow || [];
    const ps = tt.periods.map((p, i) => ({ ...p, i }));
    let end = -1;
    ps.forEach((p) => { if (!p.rest && row[p.i]) end = p.i; });
    if (end < 0) return ps;
    while (end + 1 < ps.length && ps[end + 1].rest) end++;
    return ps.slice(0, end + 1);
  }

  /** 지금이 몇 교시인지 */
  function nowInfo(tt, date) {
    const now = date || new Date();
    const today = D.iso(now);
    const wd = D.weekday(today);
    const m = now.getHours() * 60 + now.getMinutes();
    const plan = dayPlan(tt, today);
    if (plan.off) return { off: true, text: '오늘은 수업이 없는 날이에요' + (plan.note ? ' (' + plan.note + ')' : ''), index: -1 };
    const periods = dayPeriods(tt, plan.row).map((p) => ({ ...p, s: D.minutes(p.start), e: D.minutes(p.end) }));
    const row = plan.row;
    const subj = (p) => (p.rest ? p.label : [p.label, row && row[p.i]].filter(Boolean).join(' '));
    const timed = periods.filter((p) => p.s != null && p.e != null);
    if (!timed.length) return { text: '', index: -1 };
    for (let k = 0; k < timed.length; k++) {
      const p = timed[k];
      if (m >= p.s && m < p.e) {
        if (p.rest) return { text: p.label + ' 시간 · ' + p.end + '까지', index: p.i };
        return { text: '지금 ' + subj(p) + ' · ' + p.end + '까지', index: p.i };
      }
      const next = timed[k + 1];
      if (next && m >= p.e && m < next.s) {
        return { text: '쉬는 시간 · 다음은 ' + subj(next) + ' (' + next.start + ')', index: next.i, waiting: true };
      }
    }
    if (m < timed[0].s) return { text: '오늘 첫 시간은 ' + subj(timed[0]) + ' (' + timed[0].start + ')', index: -1, before: true };
    return { text: '오늘 수업이 모두 끝났어요', index: -1, after: true };
  }
  CD.nowInfo = nowInfo;

  /** 아직 확인할 것: 체크 기능에서 덜 끝난 것을 모은다 */
  function todos(s, today, noClass) {
    const out = [];
    const kids = store.students();
    const total = kids.length;
    if (!total) return out;
    const count = (done) => kids.filter((k) => done[k.id]).length;
    const missing = (done) => kids.filter((k) => !done[k.id]).map((k) => k.name);
    const listItems = (key, kind, route, word) => {
      if (!store.isOn(key)) return;
      s[key]
        .filter((it) => !it.archived)
        .map((it) => ({ it, done: count(it.done) }))
        .filter((x) => x.done < total)
        .sort((a, b) => (a.it.due || '9999') .localeCompare(b.it.due || '9999'))
        .forEach(({ it, done }) => out.push({ kind, title: it.title, done, total, miss: missing(it.done), word, when: it.due ? D.dday(it.due) : '', href: '#/' + route + '/' + encodeURIComponent(it.id) }));
    };
    // 미처 못 한 사람을 부르는 말은 각 체크 화면과 같게
    listItems('forms', '안내장', 'forms', '안 낸 사람');
    listItems('homework', '과제', 'homework', '못 낸 사람');
    if (!noClass && store.isOn('reading')) {
      const log = s.reading.log[today] || {};
      const away = CD.absentIds ? CD.absentIds(today) : new Set();
      const here = kids.filter((k) => !away.has(k.id));
      if (here.length) out.push({ title: '아침독서', when: '오늘', done: here.filter((k) => log[k.id]).length, total: here.length, miss: here.filter((k) => !log[k.id]).map((k) => k.name), word: '안 읽은 사람', href: '#/reading' });
    }
    // 급식은 낮에 찍으니 그날 첫 도장이 찍혀야 보인다
    if (!noClass && store.isOn('lunch')) {
      const log = s.lunch.log[today] || {};
      const away = CD.absentIds ? CD.absentIds(today) : new Set();
      const here = kids.filter((k) => !away.has(k.id));
      const done = here.filter((k) => log[k.id]).length;
      if (done) out.push({ title: '급식 다 먹기', when: '오늘', done, total: here.length, miss: here.filter((k) => !log[k.id]).map((k) => k.name), word: '도장 없는 사람', href: '#/lunch' });
    }
    if (!noClass && store.isOn('roles') && s.roles.list.length) {
      const log = s.roles.log[today] || {};
      const done = s.roles.list.filter((r) => log[r.id]).length;
      const miss = s.roles.list.filter((r) => !log[r.id]).map((r) => r.name);
      out.push({ title: '1인1역', when: '오늘', done, total: s.roles.list.length, miss, word: '남은 역할', href: '#/roles', unit: '개' });
    }
    listItems('missions', '미션', 'missions', '아직 도전 중');
    return out;
  }

  function missText(t) {
    if (!t.miss.length) return '';
    const shown = t.miss.slice(0, 3).join(' · ');
    const rest = t.miss.length - 3;
    return t.word + ': ' + shown + (rest > 0 ? ' 외 ' + rest + (t.unit === '개' ? '개' : '명') : '');
  }

  /** 칠판 귀퉁이에 적던 재적·출석·결석. 사유는 TV에 띄우지 않는다 */
  function attCorner(today) {
    if (!store.isOn('attendance') || !CD.attendanceSummary || !store.students().length) return null;
    const sum = CD.attendanceSummary(today);
    if (!sum.taken) return h('a', { class: 'att-corner is-todo', href: '#/attendance', text: '출결 확인 전' });
    const n = (k) => sum.by[k];
    const parts = ['재적 ' + sum.total, '출석 ' + sum.present, '결석 ' + n('absent')];
    [['late', '지각'], ['early', '조퇴'], ['partial', '결과']].forEach(([k, l]) => { if (n(k)) parts.push(l + ' ' + n(k)); });
    return h('a', { class: 'att-corner num', href: '#/attendance', aria: { label: '오늘 출결: ' + parts.join(', ') } }, parts.map((p) => h('span', { text: p })));
  }

  let refs = null;

  function render(root) {
    const s = store.state;
    const today = D.iso();
    const info = nowInfo(s.timetable);
    refs = {};

    // 맨 위: 날짜·지금 교시 / 급훈 / 시계
    refs.now = h('p', { class: 'today-now', text: s.timetable ? info.text : '' });
    refs.clock = h('p', { class: 'clock num', text: D.clock(), aria: { label: '지금 시각' } });
    const motto = s.profile.motto
      ? h('p', { class: 'motto', text: s.profile.motto })
      : h('a', { class: 'motto is-empty', href: '#/settings', text: '급훈을 적어 보세요' });
    const top = h('header', { class: 'today-top' },
      h('div', null, h('h1', { class: 'today-date', text: D.longDate(today) }), store.isOn('timetable') ? refs.now : null),
      motto,
      h('div', { class: 'today-side' }, refs.clock, info.off ? null : attCorner(today)));

    const left = h('div');
    const right = h('div');

    // 오늘 시간표
    if (store.isOn('timetable')) {
      refs.strip = h('div', { class: 'tt-strip' });
      refs.ttNote = h('p', { class: 'tt-note', hidden: true });
      fillStrip(refs.strip, s, info);
      left.append(h('section', { class: 'section' },
        h('div', { class: 'section-head' }, h('h2', { text: '오늘 시간표' }),
          h('span', { class: 'row-btns' },
            CD.changeDay ? h('button', { type: 'button', class: 'text-btn teacher-only', text: '오늘만 바꾸기', on: { click: () => CD.changeDay(D.iso()) } }) : null,
            h('a', { class: 'text-btn', href: '#/timetable', text: '시간표 보기' }))),
        refs.strip, refs.ttNote));
    }

    // 알림장
    if (store.isOn('notice')) {
      const note = s.notices.find((n) => n.date === today);
      const sec = h('section', { class: 'section' },
        h('div', { class: 'section-head' }, h('h2', { text: '알림장' }), h('a', { class: 'text-btn', href: '#/notice', text: note ? '고치기' : '쓰기' })));
      if (note && note.items.length) {
        sec.append(h('ol', { class: 'note-list' }, note.items.map((t, i) => h('li', null, h('span', { text: String(i + 1) }), t))));
      } else {
        sec.append(CD.ui.empty('오늘 알림장이 아직 없어요', '알림장에서 오늘 할 일을 적으면 여기에 크게 보여요.'));
      }
      left.append(sec);
    }

    // 오늘 급식 (나이스에서 받아 온 것, 학교를 골랐을 때만)
    if (CD.neis && CD.neis.on()) {
      CD.neis.ensure();
      const m = CD.neis.meal(today);
      left.append(h('section', { class: 'section' },
        h('div', { class: 'section-head' }, h('h2', { text: '오늘 급식' }), h('a', { class: 'text-btn', href: '#/meal', text: '이번 주 급식' })),
        m ? h('div', { class: 'meal-today ruled' }, h('p', null, m.dishes.map((d, i) => [i ? h('span', { class: 'sep', text: ' · ' }) : null, h('span', { text: d.name })])), m.kcal ? h('small', { class: 'num', text: m.kcal + ' kcal' }) : null)
          : h('p', { class: 'help ruled', style: { padding: '0.8rem 0.25rem' }, text: CD.neis.weekLoaded(today) ? '오늘은 급식이 없어요.' : (CD.neis.error() ? '급식을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.' : '급식을 받아 오는 중이에요.') })));
    }

    // 학습 사이트 바로 가기
    if (store.isOn('links') && s.links.length) {
      left.append(h('section', { class: 'section' },
        h('div', { class: 'section-head' }, h('h2', { text: '학습 사이트' }), h('a', { class: 'text-btn', href: '#/links', text: '모두 보기' })),
        h('div', { class: 'link-row ruled', style: { 'padding-top': '0.8rem' } },
          s.links.slice(0, 6).map((l) => h('a', { class: 'btn quiet', href: l.url, target: '_blank', rel: 'noopener', text: l.title })))));
    }

    // 칭찬 온도계 한 줄
    const praise = CD.praiseBar ? CD.praiseBar() : null;
    if (praise) right.append(h('section', { class: 'section praise-section' }, praise));

    const tasks = CD.tasksToday ? CD.tasksToday(s, today) : null;
    if (tasks) right.append(tasks);

    // 다가오는 행사
    if (store.isOn('events')) {
      // 구글 시트의 학교 일정과 나이스 학사일정도 함께(같은 날 같은 이름이면 하나만: 교사가 넣은 것 > 시트 > 나이스)
      const ss = CD.schoolSheet;
      if (ss) ss.ensure();
      const sheetItems = ss ? ss.items(s.events) : [];
      const range = (x) => (x.end && x.end !== x.date ? ' (~' + D.shortDate(x.end, false) + ')' : '');
      const sheet = sheetItems
        .filter((x) => (x.end || x.date) >= today)
        .map((x) => (x.date < today
          ? { date: today, end: x.end, title: x.title, scope: 'school', now: true }
          : { date: x.date, title: x.title + range(x), scope: 'school' }));
      // 나이스 학사일정은 이번 달 첫 칸부터 받아 두므로 끝난 것은 빼고, 이어지는 방학 같은 것은 '진행 중'으로
      const neis = CD.neis && CD.neis.on() ? CD.neis.schedule()
        .filter((x) => (x.end || x.date) >= today)
        .filter((x) => !s.events.some((e) => ss ? ss.same(e, x) : e.date === x.date && e.title === x.name) && !sheetItems.some((y) => ss.same(y, x)))
        .map((x) => (x.date < today
          ? { date: today, end: x.end, title: x.name, scope: 'neis', now: true }
          : { date: x.date, title: x.name + range(x), scope: 'neis' })) : [];
      // 이번 주(진행 중인 것 포함)는 위 '이번 주' 줄에 있으니 여기서는 다음 주부터 센다.
      // 크게 보기(교실 TV)에서는 아직 확인할 것이 한 화면에 들도록 셋만
      const weekEnd = D.addDays(today, 6 - D.WEEK.indexOf(D.weekday(today)));
      const upcoming = s.events.concat(sheet, neis)
        .filter((e) => !e.now && e.date > weekEnd)
        .filter((e) => { const n = D.daysFrom(e.date); return n != null && n >= 0 && n <= 60; })
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, document.body.classList.contains('big') ? 3 : 5);
      const sec = h('section', { class: 'section' },
        h('div', { class: 'section-head' }, h('h2', { text: '다가오는 행사' }), h('a', { class: 'text-btn', href: '#/events', text: '행사 보기' })));
      if (upcoming.length) {
        sec.append(h('ul', { class: 'ev-list' }, upcoming.map((e) => h('li', null,
          h('b', { text: e.now ? '진행 중' : D.dday(e.date) }),
          h('span', { class: 'when', text: e.now ? '~' + D.shortDate(e.end) : D.shortDate(e.date) }),
          h('span', null, e.title, h('span', { class: 'scope', text: e.scope === 'class' ? '학급' : e.scope === 'neis' ? '학사' : '학교' }))))));
      } else {
        sec.append(CD.ui.empty('다음 주부터 두 달 안에 잡힌 행사가 없어요'));
      }
      right.append(sec);
    }

    // 아직 확인할 것
    const list = todos(s, today, info.off);
    if (list.length || store.students().length === 0) {
      const sec = h('section', { class: 'section' }, h('div', { class: 'section-head' }, h('h2', { text: '아직 확인할 것' })));
      if (!store.students().length) {
        sec.append(CD.ui.empty('학생 명단이 비어 있어요', '명단을 넣으면 과제·안내장·아침독서 체크를 여기서 한눈에 봐요.', CD.ui.btn('학생 명단 넣기', () => CD.go('students'), 'primary')));
      } else {
        const more = list.length - 5;
        sec.append(h('ul', { class: 'todo-list' }, list.slice(0, 5).map((t) => h('li', null,
          h('a', { href: t.href },
            h('b', { class: 'when', text: t.when }),
            h('span', null,
              h('span', { class: 't' }, t.title, t.kind ? h('span', { class: 'scope', text: t.kind }) : null),
              t.done < t.total ? h('span', { class: 'who', text: missText(t) }) : null),
            t.done >= t.total ? CD.ui.doneStamp('다 함') : CD.ui.count(t.done, t.total))))));
        if (more > 0) sec.append(h('p', { class: 'help small teacher-only', style: { 'padding-top': '0.5rem' }, text: '그 밖에 ' + more + '개가 더 남았어요. 목차의 숫자를 눌러 확인해요.' }));
      }
      right.append(sec);
    }

    const cols = h('div', { class: 'today-cols' }, left, right);
    // 이번 주: 행사 달력의 한 주를 날짜 칸마다 놓는다(오늘 칸은 시간표처럼 먹으로). 크게 보기에서는 칸마다 두 줄
    const week = store.isOn('events') && CD.agenda ? CD.agenda.weekStrip(today, document.body.classList.contains('big') ? 2 : 3) : null;
    root.append(h('div', { class: 'today' }, top, week, cols));
  }

  function fillStrip(strip, s, info) {
    const plan = dayPlan(s.timetable, D.iso());
    const row = plan.row;
    strip.replaceChildren();
    strip.classList.toggle('is-empty', !row);
    if (refs && refs.ttNote) {
      const moved = Array.from(plan.changed).map((i) => s.timetable.periods[i].label + ' ' + (row[i] || '수업 없음'));
      refs.ttNote.textContent = row && (moved.length || plan.note) ? '오늘만 바꾼 시간표예요' + (plan.note ? ' · ' + plan.note : '') + (moved.length ? ' · ' + moved.join(', ') : '') : '';
      refs.ttNote.hidden = !refs.ttNote.textContent;
    }
    if (!row) {
      strip.append(h('p', { class: 'help', style: { padding: '0.9rem 0.25rem' }, text: '오늘은 수업이 없는 날이에요.' + (plan.note ? ' (' + plan.note + ')' : '') }));
      return;
    }
    dayPeriods(s.timetable, row).forEach((p) => {
      const i = p.i;
      const cls = ['p'];
      if (p.rest) cls.push('rest');
      if (plan.changed.has(i)) cls.push('chg');
      if (i === info.index && !info.waiting) cls.push('now');
      else if (info.after || (info.index >= 0 && i < info.index)) cls.push('past');
      strip.append(h('div', { class: cls.join(' ') },
        h('span', { text: p.rest ? '' : p.label }),
        h('b', { text: p.rest ? p.label : (row[i] || '·') }),
        h('i', { text: p.start || '' })));
    });
    if (refs && refs.stripAt !== info.index) {
      refs.stripAt = info.index;
      requestAnimationFrame(() => {
        const cell = strip.querySelector('.p.now') || strip.children[Math.max(0, dayPeriods(s.timetable, row).findIndex((p) => p.i === info.index))];
        if (cell && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = Math.max(0, cell.offsetLeft - (strip.clientWidth - cell.offsetWidth) / 2);
      });
    }
  }

  CD.modules.register({
    id: 'home',
    title: '오늘',
    group: 'day',
    order: 10,
    always: true,
    render,
    tick() {
      if (!refs) return;
      const s = store.state;
      refs.clock.textContent = D.clock();
      const info = nowInfo(s.timetable);
      if (refs.now) refs.now.textContent = info.text;
      if (refs.strip) fillStrip(refs.strip, s, info);
    },
    leave() { refs = null; },
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/timetable.js ==== */
try {
/*
 * 시간표 — 요일과 교시로 짠 기초시간표
 * 칸을 누르면 과목을 고친다. 오늘 요일과 지금 교시는 먹색으로 짙게 보인다.
 * 교과 교체나 행사로 하루만 바뀌는 날은 '오늘만 바꾸기'·'다른 날 바꾸기'로 그날만 따로 적는다(timetable.changes).
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const SUBJECTS = ['국어', '수학', '사회', '과학', '영어', '도덕', '음악', '미술', '체육', '실과', '창체', '바른 생활', '슬기로운 생활', '즐거운 생활', '안전한 생활', '자율', '동아리', '봉사'];
  let lastPeriod = '';

  function editCell(day, i) {
    const s = store.state;
    const p = s.timetable.periods[i];
    CD.ui.form({
      title: day + '요일 ' + p.label,
      fields: [{ name: 'subject', label: '과목', value: s.timetable.grid[day][i] || '', list: SUBJECTS, placeholder: '예: 국어 (비우면 빈 칸)', hint: '칸을 비워 두면 그 시간은 수업이 없는 것으로 보여요.' }],
      onSubmit(v) {
        s.timetable.grid[day][i] = String(v.subject || '').slice(0, 12);
        store.save();
        CD.refresh();
      },
    });
  }

  function periodsText(periods) {
    return periods.map((p) => p.label + ' ' + (p.start || '') + (p.end ? '-' + p.end : '')).join('\n');
  }

  function validTime(t) {
    const [hour, minute] = t.split(':').map(Number);
    return hour < 24 && minute < 60;
  }

  // 같은 교시는 줄을 옮겨도 따라간다. 이름을 고친 교시는 시각이나 같은 줄로 잇는다.
  function periodIndexes(old, rows) {
    const indexes = rows.map(() => -1);
    const used = new Set();
    const match = (same) => rows.forEach((r, i) => {
      if (indexes[i] >= 0) return;
      const j = old.findIndex((p, j) => !used.has(j) && same(r, p, i, j));
      if (j >= 0) { indexes[i] = j; used.add(j); }
    });
    const sameTime = (r, p) => r.start === p.start && r.end === p.end;
    match((r, p) => r.label === p.label && sameTime(r, p));
    match((r, p) => r.label === p.label);
    match(sameTime);
    if (old.length === rows.length) match((r, p, i, j) => i === j);
    return indexes;
  }

  function editPeriods() {
    const s = store.state;
    CD.ui.form({
      title: '교시와 시간 고치기',
      fields: [{
        name: 'lines', label: '한 줄에 한 교시씩', type: 'lines', rows: 9, value: periodsText(s.timetable.periods), required: true,
        hint: '"1교시 09:00-09:40"처럼 적어요. 점심이나 쉬는 시간처럼 과목이 없는 줄은 이름에 점심·쉬는·아침을 넣으면 시간표에서 가는 줄로 보여요.',
      }],
      onSubmit(v) {
        const rows = [];
        const bad = [];
        const badTime = [];
        v.lines.forEach((line, n) => {
          const m = line.match(/^(.+?)\s+(\d{1,2}:\d{2})\s*[-~–]\s*(\d{1,2}:\d{2})$/);
          if (!m) { bad.push(n + 1); return; }
          if (!validTime(m[2]) || !validTime(m[3]) || D.minutes(m[2]) >= D.minutes(m[3])) { badTime.push(n + 1); return; }
          const pad = (t) => t.padStart(5, '0');
          rows.push({ label: m[1].trim().slice(0, 10), start: pad(m[2]), end: pad(m[3]), rest: /점심|쉬는|휴식|아침/.test(m[1]) });
        });
        if (bad.length) return bad.join(', ') + '번째 줄을 읽지 못했어요. "1교시 09:00-09:40"처럼 적어 주세요.';
        if (badTime.length) return badTime.join(', ') + '번째 줄의 시각을 확인해 주세요. 00:00부터 23:59까지 적고 시작은 끝보다 빨라야 해요.';
        if (!rows.length) return '교시를 한 줄 이상 적어 주세요.';
        const indexes = periodIndexes(s.timetable.periods, rows);
        const move = (row) => indexes.map((i) => row[i] || '');
        const grid = {};
        s.timetable.days.forEach((d) => {
          grid[d] = move(s.timetable.grid[d]);
        });
        const changes = {};
        for (const [day, c] of Object.entries(s.timetable.changes || {})) {
          changes[day] = { ...c, row: move(c.row) };
        }
        s.timetable.periods = rows;
        s.timetable.grid = grid;
        s.timetable.changes = changes;
        store.save();
        CD.refresh();
      },
    });
  }

  function editDays() {
    const s = store.state;
    const sat = s.timetable.days.includes('토');
    CD.ui.form({
      title: '요일 고치기',
      fields: [{ name: 'sat', label: '토요일 수업', type: 'seg', value: sat ? 'y' : 'n', options: [{ value: 'n', label: '월~금' }, { value: 'y', label: '월~토' }] }],
      onSubmit(v) {
        const want = v.sat === 'y';
        if (want && !sat) { s.timetable.days.push('토'); s.timetable.grid['토'] = s.timetable.periods.map(() => ''); }
        if (!want && sat) { s.timetable.days = s.timetable.days.filter((d) => d !== '토'); delete s.timetable.grid['토']; }
        store.save();
        CD.refresh();
      },
    });
  }

  /* ---------- 하루만 바꾸기 ---------- */
  /** 그날의 기초시간표(요일) */
  function baseRow(tt, iso) {
    const wd = D.weekday(iso);
    return tt.days.includes(wd) ? tt.grid[wd] : tt.periods.map(() => '');
  }

  function changeDay(iso) {
    const s = store.state;
    const tt = s.timetable;
    if (!tt.changes) tt.changes = {};
    const cur = tt.changes[iso];
    const row = cur && !cur.off ? cur.row : baseRow(tt, iso);
    const wd = D.weekday(iso);
    const fields = [
      { name: 'mode', label: '이날 수업', type: 'seg', value: cur && cur.off ? 'off' : 'on', options: [{ value: 'on', label: '수업 있음' }, { value: 'off', label: '수업 없음' }], hint: '재량휴업일처럼 수업이 없으면 ‘수업 없음’을 골라요. 그러면 아래 과목은 쓰지 않아요.', wide: true },
    ];
    tt.periods.forEach((p, i) => {
      if (p.rest) return;
      fields.push({ name: 'p' + i, label: p.label + (p.start ? ' (' + p.start + ')' : ''), value: row[i] || '', list: SUBJECTS, placeholder: '비우면 수업 없음', maxlength: 12 });
    });
    fields.push({ name: 'note', label: '까닭 (오늘 화면에 함께 보여요)', value: cur ? cur.note : '', placeholder: '예: 현장체험학습, 교과 교체', maxlength: 40, wide: true });
    CD.ui.form({
      title: D.shortDate(iso) + (iso === D.iso() ? ' (오늘)' : '') + '만 시간표 바꾸기',
      submit: '저장',
      fields,
      extra: cur ? [{ label: '기초시간표로 되돌리기', danger: true, fn: () => { delete tt.changes[iso]; store.save(); CD.refresh(); CD.ui.toast(D.shortDate(iso) + ' 시간표를 기초시간표로 되돌렸어요.'); } }] : [],
      onSubmit(v) {
        const base = baseRow(tt, iso);
        const next = tt.periods.map((p, i) => (p.rest ? '' : String(v['p' + i] || '').slice(0, 12)));
        const off = v.mode === 'off';
        const note = String(v.note || '').slice(0, 40);
        const same = !off && !note && next.every((x, i) => x === (base[i] || '')) && tt.days.includes(wd);
        if (same) delete tt.changes[iso];
        else tt.changes[iso] = { off, row: off ? base.slice() : next, note };
        // 30일 넘게 지난 날은 정리한다
        const old = D.addDays(D.iso(), -30);
        Object.keys(tt.changes).forEach((d) => { if (d < old) delete tt.changes[d]; });
        store.save();
        CD.refresh();
        CD.ui.toast(same ? '기초시간표와 같아서 바꾼 것을 지웠어요.' : D.shortDate(iso) + ' 시간표를 바꿨어요. 그날만 바꾼 시간표로 보여요.');
      },
    });
  }
  CD.changeDay = changeDay;

  function pickDay() {
    CD.ui.form({
      title: '다른 날 시간표 바꾸기',
      submit: '다음',
      fields: [{ name: 'date', label: '바꿀 날짜', type: 'date', value: D.addDays(D.iso(), 1), required: true }],
      onSubmit(v) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return '날짜를 골라 주세요.';
        setTimeout(() => changeDay(v.date), 0);
      },
    });
  }

  /** 오늘부터 앞으로 바꾼 날 목록 */
  function changeList(tt) {
    const today = D.iso();
    const days = Object.keys(tt.changes || {}).filter((d) => d >= today).sort();
    if (!days.length) return null;
    return h('section', { class: 'section', style: { 'margin-top': '1.6rem' } },
      h('h2', { text: '날짜별로 바꾼 시간표' }),
      h('ul', { class: 'items' }, days.map((d) => {
        const c = tt.changes[d];
        const base = baseRow(tt, d);
        const moved = c.off ? [] : tt.periods.map((p, i) => (!p.rest && (base[i] || '') !== (c.row[i] || '') ? p.label + ' ' + (base[i] || '빈칸') + '→' + (c.row[i] || '수업 없음') : null)).filter(Boolean);
        const what = c.off ? '수업 없음' : (moved.length ? moved.join(', ') : '과목은 그대로');
        return h('li', null, h('button', { type: 'button', on: { click: () => changeDay(d) } },
          h('span', { class: 't', text: D.shortDate(d) + (d === today ? ' (오늘)' : '') + (c.note ? ' · ' + c.note : '') }),
          h('span', { class: 'meta', text: what })));
      })));
  }

  const periodKey = (info) => info.index + ':' + !!info.waiting;

  function render(root) {
    const tt = store.state.timetable;
    const today = D.iso();
    const todayWd = D.weekday(today);
    const todayChange = (tt.changes || {})[today];
    const plan = CD.dayPlan(tt, today);
    const days = todayChange && !tt.days.includes(todayWd) ? tt.days.concat(todayWd) : tt.days;
    const info = CD.nowInfo(tt);
    lastPeriod = periodKey(info);
    const head = h('tr', null, h('th', { class: 'rh' }), days.map((d) => {
      const isToday = d === todayWd;
      return h('th', { class: isToday ? 'today' : '' }, d + (isToday ? ' (오늘)' : ''),
        isToday && todayChange && plan.off ? h('small', { class: 'tt-change', text: '수업 없음' }) : null);
    }));
    const body = tt.periods.map((p, i) => {
      if (p.rest) {
        return h('tr', { class: 'rest' }, h('th', { class: 'rh' }, p.label, h('small', { text: p.start + (p.end ? '~' + p.end : '') })), h('td', { colspan: String(days.length), class: 'muted', style: { 'padding-left': '0.6rem' }, text: '' }));
      }
      return h('tr', null,
        h('th', { class: 'rh' }, p.label, h('small', { text: p.start + (p.end ? '~' + p.end : '') })),
        days.map((d) => {
          const isToday = d === todayWd;
          const isNow = isToday && info.index === i && !info.waiting;
          const hasBase = tt.days.includes(d);
          const override = isToday && todayChange;
          const changed = override && !plan.off && plan.changed.has(i);
          const subj = override ? (plan.row?.[i] || '') : tt.grid[d][i];
          const off = override && plan.off;
          const text = subj || (changed ? '수업 없음' : '');
          const edit = hasBase ? () => editCell(d, i) : () => changeDay(today);
          const editLabel = override ? (hasBase ? '기초시간표 고치기' : '오늘 시간표 고치기') : '고치기';
          return h('td', { class: (isToday ? 'today' : '') + (isNow ? ' now' : '') },
            h('button', { type: 'button', aria: { label: d + '요일 ' + p.label + ' ' + (text || (off ? '수업 없음' : '빈 칸')) + ', ' + editLabel }, on: { click: edit } },
              text || h('span', { class: 'ph', text: off ? '·' : '+' }),
              changed ? h('small', { class: 'tt-change', text: '바뀜' }) : null));
        }));
    });
    root.append(CD.ui.page('시간표', [CD.ui.btn('오늘만 바꾸기', () => changeDay(D.iso()), 'primary'), CD.ui.btn('다른 날 바꾸기', pickDay), CD.ui.btn('교시와 시간 고치기', editPeriods, 'quiet'), CD.ui.btn('요일 고치기', editDays, 'quiet')],
      h('p', { class: 'help small', style: { 'margin-bottom': '0.9rem' }, text: '칸을 누르면 기초시간표를 고쳐요. ‘오늘만 바꾸기’로 과목을 바꾸면 오늘 열에 보여요. 교시 시간을 맞춰 두면 오늘 화면에 지금 몇 교시인지 보여요.' }),
      h('table', { class: 'tt-table' }, h('thead', null, head), h('tbody', null, body)),
      changeList(tt)));
  }

  CD.modules.register({
    id: 'timetable',
    title: '시간표',
    group: 'day',
    order: 20,
    render,
    tick() { /* 교시가 바뀌면 다시 그린다 */
      const info = CD.nowInfo(store.state.timetable);
      if (periodKey(info) !== lastPeriod) CD.refresh();
    },
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/meal.js ==== */
try {
/*
 * 급식과 학사일정 — 나이스 교육정보 개방 포털(open.neis.go.kr)에서 받아 온다
 * 학교를 고르면 이번 주 급식(중식)과 학사일정(이번 달 달력 첫 칸부터 앞으로 8주까지)을 받아 이 브라우저에 하루 동안 담아 둔다.
 * 보내는 것은 교육청 코드, 학교 코드, 날짜, 교사가 넣은 인증키뿐이고 학생 자료는 보내지 않는다.
 * 인증키가 없으면 한 번에 다섯 줄까지만 받을 수 있어서 학사일정은 한 주씩 나눠 받는다.
 * CSP(index.html)는 이 주소 한 곳만 열어 둔다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const API = 'https://open.neis.go.kr/hub/';
  const CACHE_KEY = 'class-dashboard/neis';
  const DAYS_AHEAD = 56;

  let cache = readCache();
  let busy = 0;
  let lastError = '';
  let lastErrorAt = 0;
  let showAllergy = false;
  let weekOffset = 0;

  function readCache() {
    try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); if (c && c.meals) return c; } catch (e) { /* 새로 */ }
    return { school: '', meals: {}, weeks: {}, sched: null };
  }
  function writeCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) { /* 공간 부족: 다음에 다시 받는다 */ }
  }
  function conf() {
    const n = store.state.neis;
    return n && n.office && n.code ? n : null;
  }
  const ymd = (iso) => iso.replace(/-/g, '');
  const fromYmd = (s) => s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
  function monday(iso) {
    const wd = ['일', '월', '화', '수', '목', '금', '토'].indexOf(D.weekday(iso));
    return D.addDays(iso, wd === 0 ? -6 : 1 - wd);
  }

  /* ---------- 나이스에 묻기 ---------- */
  async function call(path, params) {
    const key = (store.state.neis || {}).key || '';
    const q = new URLSearchParams(Object.assign({ Type: 'json', pIndex: '1', pSize: key ? '100' : '5' }, key ? { KEY: key } : {}, params));
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 9000);
    try {
      const r = await fetch(API + path + '?' + q.toString(), { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
      const j = await r.json();
      if (!j[path]) {
        const code = j.RESULT && j.RESULT.CODE;
        if (code === 'INFO-200') return []; // 자료 없음
        throw new Error((j.RESULT && j.RESULT.MESSAGE) || '나이스 응답을 읽지 못했어요');
      }
      return (j[path][1] && j[path][1].row) || [];
    } finally {
      clearTimeout(t);
    }
  }

  /** 반찬 이름에서 알레르기 번호를 떼어 낸다: '햄김치찌개 (1.2.5)', '배추김치 (9)', '쌀밥5.6.' → { name, al } */
  function dish(raw) {
    const t = String(raw).replace(/\*/g, '').trim();
    let m = t.match(/^(.*?)\s*\((\d{1,2}(?:\.\d{1,2})*)\.?\)\s*$/);
    if (!m) m = t.match(/^(.*?[^\d.\s])\s*((?:\d{1,2}\.)+\d{0,2})$/);
    return m && m[1] ? { name: m[1].trim(), al: m[2].replace(/\.$/, '') } : { name: t, al: '' };
  }

  async function loadWeek(mon) {
    const n = conf();
    const fri = D.addDays(mon, 4);
    const rows = await call('mealServiceDietInfo', { ATPT_OFCDC_SC_CODE: n.office, SD_SCHUL_CODE: n.code, MMEAL_SC_CODE: '2', MLSV_FROM_YMD: ymd(mon), MLSV_TO_YMD: ymd(fri) });
    for (let i = 0; i < 5; i++) delete cache.meals[D.addDays(mon, i)];
    rows.forEach((r) => {
      cache.meals[fromYmd(r.MLSV_YMD)] = {
        dishes: String(r.DDISH_NM || '').split(/<br\s*\/?>/i).map((x) => x.trim()).filter(Boolean).map(dish),
        kcal: String(r.CAL_INFO || '').replace(/\s*kcal/i, '').trim(),
      };
    });
    cache.weeks[mon] = D.iso();
  }

  async function loadSchedule() {
    const n = conf();
    const today = D.iso();
    // 행사 달력이 이번 달을 다 채우도록 이번 달 달력 첫 칸(일요일)부터 받는다
    const from = D.monthGrid(today).start;
    const end = D.addDays(today, DAYS_AHEAD);
    const rows = [];
    if (n.key) {
      rows.push(...await call('SchoolSchedule', { ATPT_OFCDC_SC_CODE: n.office, SD_SCHUL_CODE: n.code, AA_FROM_YMD: ymd(from), AA_TO_YMD: ymd(end) }));
    } else {
      // 인증키가 없으면 다섯 줄까지라 한 주씩(월~금) 나눠 묻는다
      for (let mon = D.addDays(from, 1); mon <= end; mon = D.addDays(mon, 7)) {
        rows.push(...await call('SchoolSchedule', { ATPT_OFCDC_SC_CODE: n.office, SD_SCHUL_CODE: n.code, AA_FROM_YMD: ymd(mon), AA_TO_YMD: ymd(D.addDays(mon, 4)) }));
      }
    }
    const seen = new Set();
    const list = rows
      .map((r) => ({ date: fromYmd(String(r.AA_YMD)), name: String(r.EVENT_NM || '').trim(), off: r.SBTR_DD_SC_NM === '휴업일' }))
      .filter((x) => x.name && x.date >= from && x.name !== '토요휴업일' && !['토', '일'].includes(D.weekday(x.date)))
      .filter((x) => { const k = x.date + x.name; if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
    // 방학처럼 날마다 따로 오는 같은 이름은 하나로 묶는다(주말·공휴일을 건너 나흘 안이면 이어진 것으로)
    const merged = [];
    const last = {};
    list.forEach((x) => {
      const p = last[x.name];
      if (p && (new Date(x.date) - new Date(p.end)) / 86400000 <= 4) { p.end = x.date; return; }
      const item = { date: x.date, end: x.date, name: x.name, off: x.off };
      merged.push(item);
      last[x.name] = item;
    });
    cache.sched = { at: today, from, items: merged };
  }

  /** 오늘 쓸 자료가 없으면 받아 온다(하루에 한 번). 받은 뒤 보고 있는 화면을 다시 그린다 */
  async function ensure(weekMon) {
    const n = conf();
    if (!n || busy) return;
    if (cache.school !== n.office + n.code) cache = { school: n.office + n.code, meals: {}, weeks: {}, sched: null };
    const today = D.iso();
    const mon = weekMon || monday(today);
    const needWeek = cache.weeks[mon] !== today;
    // 지난 판은 오늘부터만 받아 두었다: 받은 범위가 이번 달 첫 칸부터가 아니면 다시 받는다
    const needSched = !cache.sched || cache.sched.at !== today || cache.sched.from !== D.monthGrid(today).start;
    if (!needWeek && !needSched) return;
    // 실패하면 5분 동안은 다시 묻지 않는다(화면을 다시 그릴 때마다 묻지 않게)
    if (lastError && Date.now() - lastErrorAt < 5 * 60 * 1000) return;
    busy++;
    try {
      if (needWeek) await loadWeek(mon);
      if (needSched) await loadSchedule();
      lastError = '';
    } catch (e) {
      lastError = e && e.name === 'AbortError' ? '나이스가 응답하지 않아요' : (e && e.message) || '불러오지 못했어요';
      lastErrorAt = Date.now();
    } finally {
      busy--;
      writeCache();
      const id = (location.hash.replace(/^#\/?/, '').split('/')[0]) || 'home';
      if (['home', 'meal', 'events'].includes(id) && !document.querySelector('dialog[open]')) CD.refresh();
    }
  }

  /** 다른 화면에서 쓴다 */
  CD.neis = {
    on: () => !!conf() && store.isOn('meal'),
    meal: (iso) => cache.meals[iso] || null,
    weekLoaded: (iso) => !!cache.weeks[monday(iso)],
    schedule: () => (cache.sched ? cache.sched.items : []),
    error: () => lastError,
    loading: () => busy > 0,
    ensure,
    dishName: (d) => d.name,
  };

  /* ---------- 학교 고르기 ---------- */
  function pickSchool() {
    const route = location.hash;
    const controls = document.activeElement?.closest('.row-btns, .empty');
    CD.ui.form({
      title: '학교 찾기 (나이스)',
      submit: '찾기',
      fields: [{ name: 'q', label: '학교 이름', value: '', required: true, placeholder: '예: 금일초등학교', hint: '학교 이름을 나이스 교육정보 개방 포털에 보내 찾아요. 학생 자료는 보내지 않아요.', maxlength: 40 }],
      onSubmit(v) {
        const page = document.querySelector('#main .page');
        if (!page || location.hash !== route) return;
        page.querySelector('.school-search')?.remove();
        const status = h('p', { class: 'help school-search', role: 'status', text: '학교를 찾는 중이에요…' });
        const anchor = controls && page.contains(controls) ? controls : page.querySelector('.page-head');
        anchor.after(status);
        const canShow = () => status.isConnected && location.hash === route && !document.querySelector('dialog[open]');
        const q = v.q.trim();
        call('schoolInfo', { SCHUL_NM: q }).then((rows) => {
          if (!canShow()) return;
          const list = rows.filter((r) => r.ATPT_OFCDC_SC_CODE && r.SD_SCHUL_CODE);
          if (!list.length) { CD.ui.toast('‘' + q + '’로 찾은 학교가 없어요. 이름을 다시 확인해 주세요.'); return; }
          CD.ui.form({
            title: '학교 고르기',
            submit: '이 학교로',
            fields: [{
              name: 'i', label: '찾은 학교' + (list.length >= 5 && !(store.state.neis.key) ? ' (다섯 곳까지만 보여요. 더 정확한 이름을 넣어 보세요)' : ''), type: 'seg', value: '0', wide: true,
              options: list.map((r, i) => ({ value: String(i), label: r.SCHUL_NM + ' · ' + String(r.ORG_RDNMA || r.ATPT_OFCDC_SC_NM || '').split(' ').slice(0, 2).join(' ') })),
            }],
            onSubmit(w) {
              const r = list[Number(w.i)];
              Object.assign(store.state.neis, { office: r.ATPT_OFCDC_SC_CODE, code: r.SD_SCHUL_CODE, name: r.SCHUL_NM });
              store.save();
              cache = { school: '', meals: {}, weeks: {}, sched: null };
              writeCache();
              lastError = '';
              CD.ui.toast(r.SCHUL_NM + '의 급식과 학사일정을 받아 올게요.');
              CD.refresh();
              ensure();
            },
          });
        }).catch(() => {
          if (canShow()) CD.ui.toast('나이스에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
        }).finally(() => status.remove());
      },
    });
  }
  CD.neisPickSchool = pickSchool;

  function editKey() {
    const n = store.state.neis;
    CD.ui.form({
      title: '나이스 인증키',
      fields: [{ name: 'key', label: '인증키 (선택)', value: n.key, placeholder: '비우면 인증키 없이 받아요', maxlength: 64, hint: '나이스 교육정보 개방 포털에 가입하면 무료로 받을 수 있어요. 있으면 학사일정을 한 번에 넉넉히 받아요.', wide: true }],
      onSubmit(v) {
        const key = String(v.key || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 64);
        n.key = key;
        store.save();
        if (cache.sched) cache.sched.at = '';
        writeCache();
        CD.refresh();
        ensure();
      },
    });
  }
  CD.neisEditKey = editKey;

  function forget() {
    Object.assign(store.state.neis, { office: '', code: '', name: '' });
    store.save();
    cache = { school: '', meals: {}, weeks: {}, sched: null };
    writeCache();
    CD.refresh();
    CD.ui.toast('학교를 지웠어요. 이제 나이스에 아무것도 묻지 않아요.');
  }
  CD.neisForget = forget;

  /* ---------- 급식 화면: 한 주 ---------- */
  function render(root) {
    const n = conf();
    if (!n) {
      root.append(CD.ui.page('급식', [], CD.ui.empty('학교를 고르면 급식이 보여요', '나이스 교육정보 개방 포털에서 이번 주 급식과 학사일정을 받아 와요. 보내는 것은 학교 코드와 날짜뿐이에요.', CD.ui.btn('학교 고르기', pickSchool, 'primary'))));
      return;
    }
    const today = D.iso();
    const mon = D.addDays(monday(today), weekOffset * 7);
    ensure(mon);
    const days = [0, 1, 2, 3, 4].map((i) => D.addDays(mon, i));
    const cols = days.map((d) => {
      const m = cache.meals[d];
      const loaded = cache.weeks[mon];
      return h('div', { class: 'meal-day' + (d === today ? ' is-today' : '') },
        h('h3', null, D.shortDate(d), d === today ? h('small', { text: ' 오늘' }) : null),
        m ? h('ul', null, m.dishes.map((x) => h('li', null, x.name, showAllergy && x.al ? h('small', { class: 'al', text: ' ' + x.al }) : null)))
          : h('p', { class: 'help small', text: loaded ? '급식이 없어요' : (busy ? '받아 오는 중이에요' : (lastError ? '불러오지 못했어요' : '받아 오는 중이에요')) }),
        m && m.kcal ? h('p', { class: 'kcal num', text: m.kcal + ' kcal' }) : null);
    });
    const nav = h('div', { class: 'day-nav' },
      h('button', { type: 'button', class: 'icon-btn', aria: { label: '지난주' }, on: { click: () => { weekOffset--; CD.refresh(); } } }, CD.icon('left')),
      h('span', { class: 'lbl', text: weekOffset === 0 ? '이번 주' : D.shortDate(mon) + ' 주' }),
      h('button', { type: 'button', class: 'icon-btn', aria: { label: '다음 주' }, on: { click: () => { weekOffset++; CD.refresh(); } } }, CD.icon('right')),
      weekOffset !== 0 ? CD.ui.btn('이번 주로', () => { weekOffset = 0; CD.refresh(); }, 'quiet sm') : null);
    const allergy = h('label', { class: 'switch teacher-only' },
      h('input', { type: 'checkbox', checked: showAllergy, on: { change: (e) => { showAllergy = e.target.checked; CD.refresh(); } } }),
      h('span', { class: 'track' }), h('span', { text: '알레르기 번호' }));
    root.append(CD.ui.page('급식', [CD.ui.btn('크게 보기', () => CD.setBig(true), 'quiet teacher-only')],
      h('div', { class: 'tool-row' }, nav, h('span', { class: 'muted', text: n.name }), allergy),
      lastError ? h('p', { class: 'help small', text: lastError + '. 받아 둔 것이 있으면 그것을 보여 줘요.' }) : null,
      h('div', { class: 'meal-week' }, cols),
      h('p', { class: 'help small teacher-only', style: { 'margin-top': '1rem' }, text: '나이스 교육정보 개방 포털에서 받아 이 브라우저에 하루 동안 담아 둬요. 학교는 설정에서 바꿀 수 있어요.' })));
  }

  CD.modules.register({ id: 'meal', title: '급식', group: 'day', order: 25, render });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/notice.js ==== */
try {
/*
 * 알림장 — 날짜마다 번호 목록 하나
 * 쓰면 오늘 화면에도 보이고, '크게 보기'로 교실 TV에 띄워 학생들이 옮겨 적는다.
 * '자주 쓰는 문장'을 누르면 그 줄이 알림장에 바로 붙는다. 지난 알림장에서 두 번 넘게 쓴 줄도 따로 모아 보여 준다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;

  function find(date) { return store.state.notices.find((n) => n.date === date); }

  function edit(date) {
    const s = store.state;
    const note = find(date);
    const prev = s.notices.filter((n) => n.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
    CD.ui.form({
      title: D.longDate(date) + ' 알림장',
      fields: [{ name: 'items', label: '한 줄에 하나씩', type: 'lines', rows: 8, value: note ? note.items : [], placeholder: '예: 수학 익힘책 52~53쪽 풀기\n체육복 입고 오기', hint: '번호는 알아서 붙어요.' }],
      extra: [
        prev && !note ? { label: '지난 알림장 가져오기', fn: () => { s.notices.push({ id: CD.uid(), date, items: prev.items.slice() }); store.save(); CD.refresh(); edit(date); } } : null,
        note ? { label: '지우기', danger: true, fn: () => remove(note) } : null,
      ].filter(Boolean),
      onSubmit(v) {
        const items = v.items.map((t) => t.replace(/^\d{1,2}\s*[.)]\s*/, '').slice(0, 120)).filter(Boolean);
        if (note) { if (items.length) note.items = items; else s.notices.splice(s.notices.indexOf(note), 1); }
        else if (items.length) s.notices.push({ id: CD.uid(), date, items });
        store.save();
        CD.refresh();
      },
    });
  }

  /** 한 줄 붙이기(알림장이 없으면 새로 만든다) */
  function appendLine(date, text) {
    const s = store.state;
    let note = find(date);
    if (note && note.items.includes(text)) { CD.ui.toast('‘' + text + '’ 줄은 이미 있어요.'); return; }
    const made = !note;
    if (!note) { note = { id: CD.uid(), date, items: [] }; s.notices.push(note); }
    note.items.push(text);
    store.save();
    CD.refresh();
    CD.ui.toast('‘' + text + '’ 줄을 넣었어요.', { action: '되돌리기', fn: () => {
      const n = find(date);
      if (!n) return;
      n.items = n.items.filter((t) => t !== text);
      if (made && !n.items.length) s.notices.splice(s.notices.indexOf(n), 1);
      store.save();
      CD.refresh();
    } });
  }

  function editPhrases() {
    const s = store.state;
    CD.ui.form({
      title: '자주 쓰는 문장',
      fields: [{ name: 'lines', label: '한 줄에 하나씩', type: 'lines', rows: 9, value: s.noticePhrases, placeholder: '실내화 가져오기\n체육복 입고 오기', hint: '서른 개까지 쓸 수 있어요. 누르면 그 줄이 알림장에 바로 붙어요.', wide: true }],
      onSubmit(v) {
        s.noticePhrases = v.lines.map((t) => t.slice(0, 60)).filter(Boolean).slice(0, 30);
        store.save();
        CD.refresh();
      },
    });
  }

  /** 지난 두 달 알림장에서 두 번 넘게 쓴 줄(자주 쓰는 문장에 없는 것) */
  function oftenUsed() {
    const s = store.state;
    const since = D.addDays(D.iso(), -60);
    const n = {};
    s.notices.filter((x) => x.date >= since).forEach((x) => x.items.forEach((t) => { n[t] = (n[t] || 0) + 1; }));
    return Object.entries(n).filter(([t, c]) => c >= 2 && !s.noticePhrases.includes(t)).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t]) => t);
  }

  function remove(note) {
    const list = store.state.notices;
    const at = list.indexOf(note);
    list.splice(at, 1);
    store.save();
    CD.refresh();
    CD.ui.toast(D.shortDate(note.date) + ' 알림장을 지웠어요.', { action: '되돌리기', fn: () => { list.splice(at, 0, note); store.save(); CD.refresh(); } });
  }

  function render(root, ctx) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(ctx.params[0] || '') ? ctx.params[0] : D.iso();
    const note = find(date);
    const actions = [
      CD.ui.btn(note ? '고치기' : '쓰기', () => edit(date), 'primary'),
      note ? CD.ui.btn('복사하기', async () => {
        const text = D.longDate(date) + ' 알림장\n' + note.items.map((t, i) => (i + 1) + '. ' + t).join('\n');
        CD.ui.toast(await CD.copyText(text) ? '알림장을 복사했어요. 학급 누리집이나 메신저에 붙여 넣으세요.' : '복사하지 못했어요. 다시 눌러 주세요.');
      }, 'quiet') : null,
      note ? CD.ui.btn('크게 보기', () => CD.setBig(true), 'quiet teacher-only') : null,
    ].filter(Boolean);
    const body = note
      ? h('ol', { class: 'note-list' }, note.items.map((t, i) => h('li', null, h('span', { text: String(i + 1) }), t)))
      : CD.ui.empty(D.longDate(date) + ' 알림장이 없어요', '‘쓰기’를 누르고 한 줄에 하나씩 적어요.');
    const recent = store.state.notices.filter((n) => n.date !== date).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    const often = oftenUsed();
    const chip = (t) => h('button', { type: 'button', class: 'btn sm', text: t, on: { click: () => appendLine(date, t) } });
    const phrases = h('section', { class: 'section phrases teacher-only', style: { 'margin-top': '1.6rem' } },
      h('div', { class: 'section-head' }, h('h2', { text: '자주 쓰는 문장' }), h('button', { type: 'button', class: 'text-btn', text: '문장 고치기', on: { click: editPhrases } })),
      h('div', { class: 'ruled', style: { 'padding-top': '0.8rem', display: 'grid', gap: '0.7rem' } },
        store.state.noticePhrases.length ? h('div', { class: 'row-btns' }, store.state.noticePhrases.map(chip)) : h('p', { class: 'help small', text: '‘문장 고치기’로 자주 쓰는 줄을 넣어 두세요.' }),
        often.length ? h('p', { class: 'help small', text: '지난 알림장에서 자주 쓴 줄' }) : null,
        often.length ? h('div', { class: 'row-btns' }, often.map(chip)) : null,
        h('p', { class: 'help small', text: '누르면 ' + D.shortDate(date) + ' 알림장 맨 아래에 그 줄이 붙어요.' })));
    root.append(CD.ui.page('알림장', actions,
      h('div', { class: 'board-head' }, CD.dayNav(date, 'notice')),
      body,
      phrases,
      recent.length ? h('section', { class: 'section teacher-only', style: { 'margin-top': '2rem' } },
        h('h2', { text: '지난 알림장' }),
        h('ul', { class: 'items' }, recent.map((n) => h('li', null, h('button', { type: 'button', on: { click: () => CD.go('notice/' + n.date) } },
          h('span', { class: 't', text: D.longDate(n.date) }),
          h('span', { class: 'count muted', text: n.items.length + '줄' }),
          h('span', { class: 'meta', text: n.items.slice(0, 2).join(' · ') })))))) : null));
  }

  CD.modules.register({ id: 'notice', title: '알림장', group: 'day', order: 30, render });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/attendance.js ==== */
try {
/*
 * 출결 — 날마다 결석·지각·조퇴·결과를 적고, 달마다 모아 본다
 * 나이스와 같은 이름을 쓴다. 기록이 없는 학생은 출석으로 본다.
 * 오늘 결석한 학생은 아침독서 체크와 뽑기에서 저절로 빠진다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;

  const STATUS = [['absent', '결석'], ['late', '지각'], ['early', '조퇴'], ['partial', '결과']];
  const REASON = [['sick', '질병'], ['unexcused', '미인정'], ['other', '기타'], ['approved', '출석인정']];
  const SL = Object.fromEntries(STATUS);
  const RL = Object.fromEntries(REASON);

  /** 그날 결석한 학생 id 모음 (다른 기능이 함께 쓴다) */
  function absentIds(date) {
    if (!store.isOn('attendance')) return new Set();
    const log = store.state.attendance.log[date || D.iso()] || {};
    return new Set(Object.keys(log).filter((id) => log[id].s === 'absent'));
  }
  CD.absentIds = absentIds;

  function label(rec) { return SL[rec.s] + '·' + RL[rec.r]; }

  /** 오늘 출결 한 줄 요약 (오늘 화면에서 쓴다) */
  function summary(date) {
    const s = store.state;
    const log = s.attendance.log[date] || {};
    const kids = store.students();
    const by = Object.fromEntries(STATUS.map(([v]) => [v, 0]));
    kids.forEach((k) => { const r = log[k.id]; if (r) by[r.s]++; });
    const taken = s.attendance.taken[date];
    return { taken: taken === undefined ? Object.keys(log).length > 0 : !!taken, present: kids.length - by.absent, total: kids.length, by };
  }
  CD.attendanceSummary = summary;

  function renderTotals(root, action, head, text) {
    root.append(CD.ui.page('출결', [action], head,
      h('p', { class: 'missing num', style: { 'font-size': '1.5rem' } }, h('b', { text }))));
  }

  function mark(date, k) {
    const s = store.state;
    const cur = (s.attendance.log[date] || {})[k.id];
    CD.ui.form({
      title: k.no + '번 ' + k.name + ' · ' + D.shortDate(date),
      fields: [
        { name: 's', label: '출결', type: 'seg', value: cur ? cur.s : 'absent', options: [{ value: 'present', label: '출석' }].concat(STATUS.map(([v, l]) => ({ value: v, label: l }))) },
        { name: 'r', label: '사유', type: 'seg', value: cur ? cur.r : 'sick', options: REASON.map(([v, l]) => ({ value: v, label: l })), hint: '출석인정은 체험학습이나 경조사처럼 출석으로 인정되는 경우예요.' },
        { name: 'm', label: '메모', value: cur ? cur.m : '', placeholder: '예: 감기, 병원 진료 후 등교', wide: true },
      ],
      onSubmit(v) {
        const log = s.attendance.log[date] || (s.attendance.log[date] = {});
        if (v.s === 'present') delete log[k.id];
        else log[k.id] = { s: v.s, r: v.r || 'sick', m: (v.m || '').slice(0, 60) };
        if (!Object.keys(log).length) delete s.attendance.log[date];
        s.attendance.taken[date] = Date.now();
        store.save();
        CD.refresh();
      },
    });
  }

  function renderDay(root, date) {
    const s = store.state;
    const kids = store.students();
    const log = s.attendance.log[date] || {};
    const sum = summary(date);
    const big = document.body.classList.contains('big');
    const parts = STATUS.filter(([v]) => sum.by[v] || (big && v === 'absent')).map(([v, l]) => l + ' ' + sum.by[v]);
    const counts = '출석 ' + sum.present + '명' + (parts.length ? ' · ' + parts.join(' · ') : '');
    const month = CD.ui.btn('이달 모아 보기', () => CD.go('attendance/month/' + date.slice(0, 7)));
    const head = h('div', { class: 'board-head' }, CD.dayNav(date, 'attendance'), sum.taken ? CD.ui.doneStamp('확인') : null);
    if (big) {
      renderTotals(root, month, head, '재적 ' + sum.total + '명 · ' + counts);
      return;
    }
    const detail = STATUS.filter(([v]) => sum.by[v]).map(([v, l]) => {
      const names = kids.filter((k) => log[k.id] && log[k.id].s === v).map((k) => k.name + '(' + RL[log[k.id].r] + ')');
      return l + ': ' + names.join(', ');
    });
    const line = h('p', { class: 'missing' },
      h('b', { text: counts }), detail.length ? ' — ' + detail.join(' / ') : '');
    const board = h('div', { class: 'board', role: 'group', aria: { label: D.longDate(date) + ' 출결' } }, kids.map((k) => {
      const rec = log[k.id];
      return h('button', {
        type: 'button',
        class: 'cell' + (rec ? ' is-att is-' + rec.s : ''),
        aria: { label: k.name + ', ' + (rec ? label(rec) + (rec.m ? ', ' + rec.m : '') : '출석') + '. 눌러서 바꾸기' },
        on: { click: () => mark(date, k) },
      },
      h('span', { class: 'no num', text: String(k.no) }),
      h('span', { class: 'nm', text: k.name }),
      rec ? h('span', { class: 'att-label', text: label(rec) }) : h('span'));
    }));
    const confirm = CD.ui.btn(sum.taken ? '확인 취소' : detail.length ? '출결 확인' : '모두 출석으로 확인', () => {
      s.attendance.taken[date] = sum.taken ? false : Date.now();
      store.save();
      CD.refresh();
      CD.ui.toast(D.shortDate(date) + (sum.taken ? ' 출결 확인을 취소했어요.' : ' 출결을 확인했어요.'));
    }, sum.taken ? 'quiet' : 'primary');
    root.append(CD.ui.page('출결', [confirm, month], head, line, board,
      h('p', { class: 'help small', style: { 'margin-top': '1rem' }, text: '학생 이름을 누르면 결석·지각·조퇴·결과와 사유를 적어요. 아무것도 적지 않은 학생은 출석이에요. 오늘 결석한 학생은 아침독서와 뽑기에서 저절로 빠져요.' })));
  }

  function renderMonth(root, ym) {
    const s = store.state;
    const kids = s.students.slice().sort((a, b) => a.no - b.no);
    const [y, m] = ym.split('-').map(Number);
    const prev = m === 1 ? (y - 1) + '-12' : y + '-' + String(m - 1).padStart(2, '0');
    const next = m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0');
    const big = document.body.classList.contains('big');
    const monthLog = Object.entries(s.attendance.log).filter(([d]) => d.startsWith(ym)).sort(([a], [b]) => a.localeCompare(b));
    const tot = { absent: 0, late: 0, early: 0, partial: 0 };
    const rows = kids.map((k) => {
      const c = { absent: 0, late: 0, early: 0, partial: 0 };
      const days = [];
      for (const [d, log] of monthLog) {
        const r = log[k.id];
        if (!r) continue;
        c[r.s]++;
        tot[r.s]++;
        if (!big) days.push(D.shortDate(d, false) + ' ' + label(r) + (r.m ? '(' + r.m + ')' : ''));
      }
      return { k, c, days };
    }).filter((r) => !r.k.left || r.days.length);
    const csv = () => {
      const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
      const lines = [['번호', '이름', '결석', '지각', '조퇴', '결과', '날짜와 사유'].map(q).join(',')];
      rows.forEach((r) => lines.push([r.k.no, q(r.k.name), r.c.absent, r.c.late, r.c.early, r.c.partial, q(r.days.join(' / '))].join(',')));
      CD.download('출결-' + ym + '.csv', '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
      CD.ui.toast(m + '월 출결을 CSV 파일로 저장했어요. 엑셀에서 열 수 있어요.');
    };
    const nav = h('div', { class: 'day-nav' },
      h('button', { type: 'button', class: 'icon-btn', aria: { label: '지난달' }, on: { click: () => CD.go('attendance/month/' + prev) } }, CD.icon('left')),
      h('span', { class: 'lbl', text: y + '년 ' + m + '월' }),
      h('button', { type: 'button', class: 'icon-btn', aria: { label: '다음 달' }, on: { click: () => CD.go('attendance/month/' + next) } }, CD.icon('right')));
    const daily = CD.ui.btn('날짜별로 보기', () => CD.go('attendance'));
    if (big) {
      renderTotals(root, daily, h('div', { class: 'board-head' }, nav), STATUS.map(([v, l]) => l + ' ' + tot[v] + '건').join(' · '));
      return;
    }
    const table = h('table', { class: 'table' },
      h('thead', null, h('tr', null, h('th', { class: 'num', text: '번호' }), h('th', { text: '이름' }), STATUS.map(([, l]) => h('th', { class: 'num', text: l })), h('th', { text: '날짜와 사유' }))),
      h('tbody', null, rows.map((r) => h('tr', null,
        h('td', { class: 'num', text: String(r.k.no) }),
        h('td', null, h('b', { text: r.k.name }), r.k.left ? h('span', { class: 'muted', text: ' 전학' }) : null),
        STATUS.map(([v]) => h('td', { class: 'num', text: r.c[v] ? String(r.c[v]) : '·' })),
        h('td', { class: 'muted', text: r.days.join(' / ') }))),
      h('tr', null, h('td'), h('td', null, h('b', { text: '모두' })), STATUS.map(([v]) => h('td', { class: 'num' }, h('b', { text: String(tot[v]) }))), h('td'))));
    root.append(CD.ui.page('출결', [daily, CD.ui.btn('엑셀 파일로 저장', csv, 'quiet')],
      h('div', { class: 'board-head' }, nav),
      h('p', { class: 'help small', style: { 'margin-bottom': '0.8rem' }, text: '나이스에 옮겨 적기 좋게 이달 기록을 학생별로 모았어요.' }),
      table));
  }

  function render(root, ctx) {
    if (ctx.params[0] === 'month' && store.state.students.length) {
      const ym = /^\d{4}-\d{2}$/.test(ctx.params[1] || '') ? ctx.params[1] : D.iso().slice(0, 7);
      renderMonth(root, ym);
      return;
    }
    if (!store.students().length) {
      const actions = store.state.students.length ? [CD.ui.btn('이달 모아 보기', () => CD.go('attendance/month/' + D.iso().slice(0, 7)))] : [];
      root.append(CD.ui.page('출결', actions, CD.ui.empty('학생 명단이 비어 있어요', '명단을 넣으면 날마다 출결을 적을 수 있어요.', CD.ui.btn('학생 명단 넣기', () => CD.go('students'), 'primary teacher-only'))));
      return;
    }
    const date = /^\d{4}-\d{2}-\d{2}$/.test(ctx.params[0] || '') ? ctx.params[0] : D.iso();
    renderDay(root, date);
  }

  CD.modules.register({
    id: 'attendance',
    title: '출결',
    group: 'check',
    order: 105,
    badge() { return summary(D.iso()).by.absent || ''; },
    render,
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/checks.js ==== */
try {
/*
 * 과제·안내장·미션 — 같은 모양의 체크 화면 세 개
 * 왼쪽에서 항목을 고르고, 오른쪽 도장판에서 학생 이름을 눌러 도장을 찍는다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;

  function makeCheck(cfg) {
    const kids = () => store.students();
    const items = () => store.state[cfg.key];
    const doneCount = (it, list) => list.filter((k) => it.done[k.id]).length;
    const canArchive = cfg.key === 'homework' || cfg.key === 'forms';

    function sorted(students) {
      const total = students.length;
      return items().slice().sort((a, b) => {
        if (!!a.archived !== !!b.archived) return a.archived ? 1 : -1;
        const fa = total && doneCount(a, students) >= total;
        const fb = total && doneCount(b, students) >= total;
        if (fa !== fb) return fa ? 1 : -1;
        return (a.due || '9999').localeCompare(b.due || '9999') || b.createdAt - a.createdAt;
      });
    }

    function editForm(item) {
      CD.ui.form({
        title: item ? cfg.noun + ' 고치기' : cfg.addLabel,
        submit: item ? '저장' : '추가',
        fields: [
          { name: 'title', label: cfg.noun + ' 이름', value: item ? item.title : '', required: true, placeholder: cfg.placeholder, wide: true },
          { name: 'due', label: cfg.dueLabel + ' (없으면 비워 두기)', type: 'date', value: item ? item.due : (cfg.defaultDue ? D.nextSchoolDay() : '') },
        ],
        extra: item ? [{ label: '지우기', danger: true, fn: () => remove(item) }] : [],
        onSubmit(v) {
          if (item) {
            item.title = v.title.slice(0, 80);
            item.due = v.due || '';
            store.save();
            CD.refresh();
          } else {
            const it = { id: CD.uid(), title: v.title.slice(0, 80), due: v.due || '', createdAt: Date.now(), done: {} };
            store.state[cfg.key].push(it);
            store.save();
            CD.go(cfg.id + '/' + it.id);
          }
        },
      });
    }

    async function remove(item) {
      const ok = await CD.ui.confirm({ title: cfg.noun + ' 지우기', body: CD.ko.josa('‘' + item.title + '’', '과/와') + ' 찍어 둔 도장을 모두 지울까요?', ok: '지우기', danger: true });
      if (!ok) return;
      const list = store.state[cfg.key];
      const at = list.indexOf(item);
      list.splice(at, 1);
      store.save();
      CD.go(cfg.id);
      CD.ui.toast(CD.ko.josa('‘' + item.title + '’', '을/를') + ' 지웠어요.', { action: '되돌리기', fn: () => { list.splice(at, 0, item); store.save(); CD.go(cfg.id + '/' + item.id); } });
    }

    function render(root, ctx) {
      const students = kids();
      const list = sorted(students);
      const add = CD.ui.btn(cfg.addLabel, () => editForm(null), 'primary');

      if (!students.length) {
        root.append(CD.ui.page(cfg.title, [add], CD.ui.empty('학생 명단이 비어 있어요', '명단을 넣어야 도장을 찍을 수 있어요.', CD.ui.btn('학생 명단 넣기', () => CD.go('students'), 'primary'))));
        return;
      }
      if (!list.length) {
        root.append(CD.ui.page(cfg.title, [add], CD.ui.empty(cfg.emptyTitle, cfg.emptyText, CD.ui.btn(cfg.addLabel, () => editForm(null), 'primary'))));
        return;
      }
      const sel = list.find((x) => x.id === ctx.params[0]) || list[0];

      // 왼쪽: 항목 목록
      const ul = h('ul', { class: 'items' });
      const rowFor = (it) => {
        const n = doneCount(it, students);
        const full = n >= students.length;
        const meta = (it.archived ? '보관 · ' : '') + (it.due ? cfg.dueLabel + ' ' + D.shortDate(it.due) + ' · ' + D.dday(it.due) : '마감 없음');
        return h('li', null, h('button', { type: 'button', aria: { current: String(it === sel) }, on: { click: () => CD.go(cfg.id + '/' + it.id) } },
          h('span', { class: 't', text: it.title }),
          full ? h('span', { class: 'count' }, CD.ui.doneStamp('다 함')) : h('span', { class: 'count num' }, h('b', { text: String(n) }), h('small', { text: '/' + students.length })),
          h('span', { class: 'meta', text: meta })));
      };
      list.forEach((it) => ul.append(rowFor(it)));

      // 오른쪽: 도장판
      const countEl = h('span');
      const missEl = h('p', { class: 'missing' });
      const update = () => {
        const n = doneCount(sel, students);
        countEl.replaceChildren(n >= students.length ? CD.ui.doneStamp('다 함') : CD.ui.count(n, students.length));
        const miss = students.filter((k) => !sel.done[k.id]).map((k) => k.name);
        missEl.replaceChildren(...(miss.length ? [h('b', { text: cfg.missingWord + ' ' + miss.length + '명: ' }), miss.join(', ')] : [cfg.allDoneText]));
        const btn = ul.querySelector('[aria-current="true"]');
        if (btn) btn.parentElement.replaceWith(rowFor(sel));
      };
      const board = CD.ui.board({
        students,
        stamp: cfg.stamp,
        doneWord: cfg.doneWord,
        label: sel.title + ' 체크',
        isDone: (k) => !!sel.done[k.id],
        onToggle(k) {
          if (sel.done[k.id]) delete sel.done[k.id];
          else sel.done[k.id] = Date.now();
          store.save();
          update();
          return !!sel.done[k.id];
        },
      });
      const allBtn = CD.ui.btn('모두 찍기', () => {
        const before = Object.assign({}, sel.done);
        students.forEach((k) => { if (!sel.done[k.id]) sel.done[k.id] = Date.now(); });
        store.save();
        CD.refresh();
        CD.ui.toast('모두 도장을 찍었어요.', { action: '되돌리기', fn: () => { sel.done = before; store.save(); CD.refresh(); } });
      }, 'quiet sm');
      const editBtn = CD.ui.btn('고치기', () => editForm(sel), 'quiet sm');
      // 전자칠판에서는 이 단추도 아이 손이 닿는 높이에 있어서 되돌리기를 붙여 둔다
      const flipArchive = () => {
        sel.archived = !sel.archived;
        store.save();
        CD.go(cfg.id + '/' + sel.id);
      };
      const archiveBtn = canArchive ? CD.ui.btn(sel.archived ? '다시 열기' : '마감하기(보관)', () => {
        flipArchive();
        CD.ui.toast(sel.archived ? '마감했어요. 찍어 둔 도장은 남아요.' : '다시 열었어요. 오늘 확인할 것에 다시 넣어요.', { action: '되돌리기', fn: flipArchive });
      }, 'quiet sm teacher-only') : null;
      const head = h('div', { class: 'board-head' },
        h('h2', { text: sel.title }),
        countEl,
        sel.due ? h('span', { class: 'muted', text: cfg.dueLabel + ' ' + D.longDate(sel.due) + ' · ' + D.dday(sel.due) }) : null,
        h('div', { class: 'row-btns' }, allBtn, editBtn, archiveBtn));
      update();

      const listCol = h('div', { class: 'split-list' }, ul);
      root.append(CD.ui.page(cfg.title, [add],
        h('p', { class: 'help small', style: { 'margin-bottom': '1rem' }, text: cfg.hint }),
        CD.ui.reach(h('div', { class: 'split' }, listCol, h('div', { class: 'split-main' }, head, missEl, board)))));
      // 넓은 화면에서는 목록이 길면 목록 칸 안에서만 넘어간다. 고른 줄이 아래에 있으면 보이게 끌어온다.
      requestAnimationFrame(() => {
        const cur = ul.querySelector('[aria-current="true"]');
        if (!cur || listCol.scrollHeight <= listCol.clientHeight + 1) return;
        const top = cur.getBoundingClientRect().top - listCol.getBoundingClientRect().top + listCol.scrollTop;
        if (top + cur.offsetHeight > listCol.scrollTop + listCol.clientHeight) listCol.scrollTop = top - (listCol.clientHeight - cur.offsetHeight) / 2;
      });
    }

    CD.modules.register({
      id: cfg.id,
      title: cfg.title,
      group: 'check',
      order: cfg.order,
      badge(s) {
        const students = kids();
        const total = students.length;
        if (!total) return '';
        const open = s[cfg.key].filter((it) => !it.archived && doneCount(it, students) < total).length;
        return open || '';
      },
      render,
    });
  }

  makeCheck({
    id: 'homework', key: 'homework', title: '과제', order: 110, noun: '과제', addLabel: '과제 추가', dueLabel: '마감',
    stamp: '냄', doneWord: '냈어요', missingWord: '못 낸 사람', allDoneText: '모두 냈어요.', defaultDue: true,
    placeholder: '예: 수학 익힘책 52~53쪽', emptyTitle: '아직 과제가 없어요', emptyText: '과제를 추가하면 학생 이름을 눌러 낸 사람에게 도장을 찍어요.',
    hint: '학생 이름을 누르면 도장이 찍히고 다시 누르면 지워져요.',
  });
  makeCheck({
    id: 'forms', key: 'forms', title: '안내장', order: 120, noun: '안내장', addLabel: '안내장 추가', dueLabel: '회수',
    stamp: '냄', doneWord: '냈어요', missingWord: '안 낸 사람', allDoneText: '모두 냈어요.', defaultDue: true,
    placeholder: '예: 현장체험학습 동의서', emptyTitle: '받을 안내장이 없어요', emptyText: '신청서나 동의서를 나눠 준 뒤 추가하면 누가 냈는지 도장으로 확인해요.',
    hint: '안내장이나 신청서를 받으면 그 학생 이름을 눌러 도장을 찍어요.',
  });
  makeCheck({
    id: 'missions', key: 'missions', title: '미션', order: 150, noun: '미션', addLabel: '미션 추가', dueLabel: '기한',
    stamp: '성공', doneWord: '성공했어요', missingWord: '아직 도전 중', allDoneText: '모두 성공했어요.', defaultDue: false,
    placeholder: '예: 줄넘기 100번 넘기', emptyTitle: '아직 미션이 없어요', emptyText: '반 전체가 도전할 미션을 만들고 성공한 학생에게 도장을 찍어 줘요.',
    hint: '미션에 성공한 학생 이름을 누르면 성공 도장이 찍혀요.',
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/praise.js ==== */
try {
/*
 * 칭찬 온도계 — 반 전체가 칭찬 도장을 모아 목표를 채운다
 * 누가 몇 개 받았는지 견주지 않고 반 전체의 도장만 센다. 목표를 채우면 '달성' 도장과 함께 보상을 보여 준다.
 * '+1 도장'은 크게 보기에서도 남겨 두어 TV에 띄운 채로 누르면 온도계가 올라가는 모습을 함께 본다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const NS = 'http://www.w3.org/2000/svg';

  const P = () => store.state.praise;

  function add(n, why) {
    const p = P();
    const before = p.count;
    p.count = Math.max(0, p.count + n);
    p.log.push({ at: Date.now(), n, why: why || '' });
    if (p.log.length > 500) p.log = p.log.slice(-500);
    store.save();
    CD.sound.unlock();
    if (n > 0) CD.sound.stamp();
    if (before < p.goal && p.count >= p.goal) setTimeout(() => CD.sound.chime(), 350);
    CD.refresh();
    const el = document.querySelector('.thermo-count');
    if (el && n > 0) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    if (n > 0) CD.ui.toast('칭찬 도장 ' + n + '개' + (why ? ' · ' + why : '') + (p.count >= p.goal && before < p.goal ? ' · 목표를 채웠어요!' : ''), { action: '되돌리기', fn: () => { p.count = before; p.log.pop(); store.save(); CD.refresh(); } });
  }

  function editGoal() {
    const p = P();
    CD.ui.form({
      title: '목표와 보상',
      fields: [
        { name: 'goal', label: '목표 도장 수', type: 'number', value: p.goal, min: 1, max: 999, required: true },
        { name: 'reward', label: '채우면 받을 보상', value: p.reward, placeholder: '예: 금요일 6교시에 다 같이 영화 보기', maxlength: 60, wide: true },
        { name: 'reasons', label: '자주 주는 칭찬 (한 줄에 하나)', type: 'lines', rows: 5, value: p.reasons, hint: '누르면 그 까닭과 함께 도장 하나를 찍는 단추가 돼요. 열두 개까지 쓸 수 있어요.', wide: true },
      ],
      onSubmit(v) {
        const goal = Math.round(Number(v.goal));
        if (!(goal >= 1 && goal <= 999)) return '목표는 1에서 999 사이로 적어 주세요.';
        p.goal = goal;
        p.reward = String(v.reward || '').slice(0, 60);
        p.reasons = v.reasons.map((t) => t.slice(0, 20)).filter(Boolean).slice(0, 12);
        store.save();
        CD.refresh();
      },
    });
  }

  async function restart() {
    const p = P();
    const done = p.count >= p.goal;
    const ok = await CD.ui.confirm({
      title: '새 목표 시작하기',
      body: (done ? '목표를 채운 이번 온도계를 지난 기록으로 남기고 ' : '지금 ' + p.count + '개를 지난 기록으로 남기고 ') + '도장을 0개부터 다시 모을까요?',
      ok: '새로 시작',
    });
    if (!ok) return;
    const first = p.log.length ? p.log[0].at : Date.now();
    p.rounds.push({ start: first, end: Date.now(), goal: p.goal, count: p.count, reward: p.reward });
    if (p.rounds.length > 30) p.rounds = p.rounds.slice(-30);
    p.count = 0;
    p.log = [];
    store.save();
    CD.refresh();
    editGoal();
  }

  /** 세운 온도계 그림 (SVG). pct는 0~1 */
  function thermometer(pct, done) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 120 420');
    svg.setAttribute('class', 'thermo');
    svg.setAttribute('aria-hidden', 'true');
    const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
    const top = 20;
    const bottom = 330;
    const fillTop = bottom - (bottom - top) * Math.min(1, pct);
    // 눈금
    for (let i = 0; i <= 10; i++) {
      const y = bottom - ((bottom - top) * i) / 10;
      svg.append(el('line', { x1: 82, x2: i % 5 === 0 ? 100 : 93, y1: y, y2: y, class: 'tick' }));
    }
    svg.append(
      el('rect', { x: 38, y: top - 14, width: 34, height: bottom - top + 40, rx: 17, class: 'tube' }),
      el('rect', { x: 46, y: fillTop, width: 18, height: bottom - fillTop + 30, rx: 9, class: 'mercury' }),
      el('circle', { cx: 55, cy: 370, r: 40, class: 'bulb-ring' }),
      el('circle', { cx: 55, cy: 370, r: 30, class: 'mercury' }));
    if (done) svg.classList.add('is-done');
    return svg;
  }

  function render(root) {
    const p = P();
    const pct = p.goal ? p.count / p.goal : 0;
    const done = p.count >= p.goal;
    const reasons = h('div', { class: 'row-btns praise-reasons' }, p.reasons.map((r) => h('button', { type: 'button', class: 'btn', text: r, on: { click: () => add(1, r) } })));
    const recent = p.log.slice(-8).reverse();
    root.append(CD.ui.page('칭찬 온도계', [
      CD.ui.btn('목표와 보상', editGoal, 'teacher-only'),
      CD.ui.btn('새 목표 시작', restart, (done ? 'primary' : 'quiet') + ' teacher-only'),
      CD.ui.btn('크게 보기', () => CD.setBig(true), 'quiet teacher-only'),
    ],
    h('div', { class: 'praise-layout' },
      h('div', { class: 'praise-stage' },
        h('div', { class: 'thermo-wrap' }, thermometer(pct, done), done ? CD.ui.doneStamp('달성') : null),
        h('div', { class: 'praise-info' },
          h('p', { class: 'thermo-count num' }, h('b', { text: String(p.count) }), h('small', { text: ' / ' + p.goal })),
          h('p', { class: 'praise-reward', text: p.reward ? (done ? '목표를 채웠어요! ' : '채우면 ') + p.reward : (done ? '목표를 채웠어요!' : '목표까지 ' + Math.max(0, p.goal - p.count) + '개 남았어요') }),
          h('div', { class: 'row-btns' },
            CD.ui.btn('+1 도장', () => add(1, ''), 'primary big'),
            CD.ui.btn('-1', () => { if (p.count > 0) add(-1, '빼기'); }, 'quiet big teacher-only')),
          reasons)),
      h('div', { class: 'praise-side teacher-only' },
        h('h2', { text: '최근 도장' }),
        recent.length ? h('ul', { class: 'items' }, recent.map((x) => h('li', null, h('div', { class: 'row' },
          h('span', { class: 't', text: (x.n > 0 ? '+' : '') + x.n + (x.why ? ' · ' + x.why : '') }),
          h('span', { class: 'meta', text: D.shortDate(D.iso(new Date(x.at))) + ' ' + String(new Date(x.at).getHours()).padStart(2, '0') + ':' + String(new Date(x.at).getMinutes()).padStart(2, '0') }))))) : CD.ui.empty('아직 찍은 도장이 없어요'),
        p.rounds.length ? h('section', { class: 'section', style: { 'margin-top': '1.4rem' } },
          h('h2', { text: '지난 목표' }),
          h('ul', { class: 'items' }, p.rounds.slice().reverse().map((r) => h('li', null, h('div', { class: 'row' },
            h('span', { class: 't', text: r.count + ' / ' + r.goal + (r.reward ? ' · ' + r.reward : '') }),
            h('span', { class: 'meta', text: D.shortDate(D.iso(new Date(r.start))) + ' ~ ' + D.shortDate(D.iso(new Date(r.end))) })))))) : null)),
    h('p', { class: 'help small teacher-only', style: { 'margin-top': '1.2rem' }, text: '누가 몇 개 받았는지 세지 않고 반 전체의 도장만 모아요. 크게 보기로 TV에 띄운 채 ‘+1 도장’을 누르면 온도계가 올라가요.' })));
  }

  /** 오늘 화면의 한 줄 */
  CD.praiseBar = () => {
    if (!store.isOn('praise')) return null;
    const p = P();
    const pct = Math.min(1, p.goal ? p.count / p.goal : 0);
    const bar = h('span', { class: 'praise-bar' }, h('span'));
    bar.firstChild.style.setProperty('width', Math.round(pct * 100) + '%');
    return h('a', { class: 'praise-home', href: '#/praise', aria: { label: '칭찬 온도계 ' + p.count + ' / ' + p.goal } },
      h('span', { class: 'k', text: '칭찬 온도계' }),
      bar,
      h('b', { class: 'num', text: p.count + '/' + p.goal }),
      p.reward ? h('span', { class: 'r', text: p.reward }) : null);
  };

  CD.modules.register({
    id: 'praise',
    title: '칭찬 온도계',
    group: 'check',
    order: 160,
    badge(s) { return s.praise.count >= s.praise.goal ? '달성' : ''; },
    render,
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/reading.js ==== */
try {
/*
 * 아침독서 — 날짜마다 도장판 하나
 * 아침에 책을 읽은 학생 이름을 누르면 '읽음' 도장이 찍힌다. 지난 날짜도 넘겨 보며 고칠 수 있다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;

  function dayNav(date, base) {
    const lbl = h('span', { class: 'lbl', text: D.longDate(date) });
    return h('div', { class: 'day-nav' },
      h('button', { type: 'button', class: 'icon-btn', aria: { label: '전날' }, on: { click: () => CD.go(base + '/' + D.addDays(date, -1)) } }, CD.icon('left')),
      lbl,
      h('button', { type: 'button', class: 'icon-btn', aria: { label: '다음 날' }, on: { click: () => CD.go(base + '/' + D.addDays(date, 1)) } }, CD.icon('right')),
      date !== D.iso() ? CD.ui.btn('오늘로', () => CD.go(base), 'quiet sm') : null);
  }
  CD.dayNav = dayNav;

  /** 이번 달에 도장을 받은 날 수 */
  function monthCounts(s, date) {
    const ym = date.slice(0, 7);
    const counts = {};
    let days = 0;
    for (const [d, log] of Object.entries(s.reading.log)) {
      if (!d.startsWith(ym)) continue;
      if (Object.keys(log).length) days++;
      for (const id of Object.keys(log)) counts[id] = (counts[id] || 0) + 1;
    }
    return { counts, days };
  }

  function render(root, ctx) {
    const s = store.state;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(ctx.params[0] || '') ? ctx.params[0] : D.iso();
    const all = store.students();
    const absent = CD.absentIds ? CD.absentIds(date) : new Set();
    const away = all.filter((k) => absent.has(k.id));
    const students = all.filter((k) => !absent.has(k.id));
    const big = document.body.classList.contains('big');
    if (!all.length) {
      root.append(CD.ui.page('아침독서', [], CD.ui.empty('학생 명단이 비어 있어요', '명단을 넣어야 도장을 찍을 수 있어요.', CD.ui.btn('학생 명단 넣기', () => CD.go('students'), 'primary'))));
      return;
    }
    const log = () => s.reading.log[date] || (s.reading.log[date] = {});
    const countEl = h('span');
    const missEl = h('p', { class: 'missing' });
    const update = () => {
      const l = s.reading.log[date] || {};
      const n = students.filter((k) => l[k.id]).length;
      countEl.replaceChildren(n >= students.length ? CD.ui.doneStamp('다 함') : CD.ui.count(n, students.length));
      const miss = students.filter((k) => !l[k.id]).map((k) => k.name);
      const awayText = big ? '결석으로 뺀 사람 ' + away.length + '명' : '결석으로 뺀 사람: ' + away.map((k) => k.name).join(', ');
      const awayNote = away.length ? h('span', { class: 'muted', text: (students.length ? ' · ' : '') + awayText }) : null;
      if (!students.length) { countEl.replaceChildren(); missEl.replaceChildren(awayNote); return; }
      missEl.replaceChildren(...(miss.length ? [h('b', { text: '아직 안 읽은 사람 ' + miss.length + '명: ' }), miss.join(', ')] : ['모두 읽었어요.']), ...(awayNote ? [awayNote] : []));
    };
    const board = CD.ui.board({
      students,
      stamp: '읽음',
      doneWord: '읽었어요',
      label: D.longDate(date) + ' 아침독서',
      isDone: (k) => !!(s.reading.log[date] || {})[k.id],
      onToggle(k) {
        const l = log();
        if (l[k.id]) delete l[k.id];
        else l[k.id] = Date.now();
        if (!Object.keys(l).length) delete s.reading.log[date];
        store.save();
        update();
        return !!(s.reading.log[date] || {})[k.id];
      },
    });
    update();
    const { counts, days } = monthCounts(s, date);
    const month = Number(date.slice(5, 7));
    const best = students.map((k) => ({ k, n: counts[k.id] || 0 })).sort((a, b) => b.n - a.n);
    const most = best.length ? best[0].n : 0;
    const leaders = most ? ' 가장 많이 읽은 사람: ' + best.filter((x) => x.n === most).map((x) => x.k.name).slice(0, 5).join(', ') + ' (' + most + '일)' : '';
    const monthLine = days
      ? month + '월에 아침독서를 기록한 날은 ' + days + '일이에요.' + leaders
      : month + '월 기록이 아직 없어요.';

    root.append(CD.ui.page('아침독서', [CD.ui.btn('모두 찍기', () => {
      const before = Object.assign({}, s.reading.log[date] || {});
      const l = log();
      students.forEach((k) => { if (!l[k.id]) l[k.id] = Date.now(); });
      store.save();
      CD.refresh();
      CD.ui.toast('모두 도장을 찍었어요.', { action: '되돌리기', fn: () => {
        if (Object.keys(before).length) s.reading.log[date] = before;
        else delete s.reading.log[date];
        store.save();
        CD.refresh();
      } });
    }, 'quiet')],
    CD.ui.reach(
      h('div', { class: 'board-head' }, dayNav(date, 'reading'), countEl),
      missEl,
      board),
    h('p', { class: 'help small', style: { 'margin-top': '1.2rem' }, text: monthLine })));
  }

  CD.modules.register({
    id: 'reading',
    title: '아침독서',
    group: 'check',
    order: 130,
    badge(s) {
      const away = CD.absentIds ? CD.absentIds() : new Set();
      const kids = store.students().filter((k) => !away.has(k.id));
      if (!kids.length) return '';
      const l = s.reading.log[D.iso()] || {};
      const left = kids.filter((k) => !l[k.id]).length;
      return left && left < kids.length ? left : '';
    },
    render,
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/lunch.js ==== */
try {
/*
 * 급식 다 먹기 — 날짜마다 도장판 하나
 * 급식을 다 먹은 학생이 자기 이름을 누르면 '다 먹음' 도장이 찍힌다. 지난 날짜도 넘겨 보며 고칠 수 있다.
 * 크게 보기(교실 TV)에서는 아직 도장이 없는 사람의 이름을 늘어놓지 않고 사람 수만 보인다.
 * 누가 많이 먹었는지는 세지 않는다. 이달 줄에는 반 모두 다 먹은 날만 센다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;

  /** 이번 달에 도장을 찍은 날 수와 그중 그날 나온 사람이 모두 다 먹은 날 수 */
  function monthDays(s, date, everyone) {
    const ym = date.slice(0, 7);
    let days = 0;
    let all = 0;
    for (const [d, log] of Object.entries(s.lunch.log)) {
      if (!d.startsWith(ym) || !Object.keys(log).length) continue;
      days++;
      const away = CD.absentIds ? CD.absentIds(d) : new Set();
      const here = everyone.filter((k) => !away.has(k.id));
      if (here.length && here.every((k) => log[k.id])) all++;
    }
    return { days, all };
  }

  function render(root, ctx) {
    const s = store.state;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(ctx.params[0] || '') ? ctx.params[0] : D.iso();
    const everyone = store.students();
    const absent = CD.absentIds ? CD.absentIds(date) : new Set();
    const away = everyone.filter((k) => absent.has(k.id));
    const students = everyone.filter((k) => !absent.has(k.id));
    const big = document.body.classList.contains('big');
    if (!everyone.length) {
      root.append(CD.ui.page('급식 다 먹기', [], CD.ui.empty('학생 명단이 비어 있어요', '명단을 넣어야 도장을 찍을 수 있어요.', CD.ui.btn('학생 명단 넣기', () => CD.go('students'), 'primary'))));
      return;
    }
    const log = () => s.lunch.log[date] || (s.lunch.log[date] = {});
    const countEl = h('span');
    const missEl = h('p', { class: 'missing' });
    const update = () => {
      const l = s.lunch.log[date] || {};
      const n = students.filter((k) => l[k.id]).length;
      countEl.replaceChildren(n >= students.length ? CD.ui.doneStamp('다 함') : CD.ui.count(n, students.length));
      const miss = students.filter((k) => !l[k.id]).map((k) => k.name);
      const awayText = big ? '결석으로 뺀 사람 ' + away.length + '명' : '결석으로 뺀 사람: ' + away.map((k) => k.name).join(', ');
      const awayNote = away.length ? h('span', { class: 'muted', text: (students.length ? ' · ' : '') + awayText }) : null;
      if (!students.length) { countEl.replaceChildren(); missEl.replaceChildren(awayNote); return; }
      // 다 먹지 못한 아이를 TV에 줄 세우지 않는다
      const line = !miss.length ? ['모두 다 먹었어요.']
        : big ? [h('b', { text: '아직 도장이 없는 사람 ' + miss.length + '명' })]
          : [h('b', { text: '아직 도장이 없는 사람 ' + miss.length + '명: ' }), miss.join(', ')];
      missEl.replaceChildren(...line, ...(awayNote ? [awayNote] : []));
    };
    const board = CD.ui.board({
      students,
      stamp: '다\n먹음',
      doneWord: '다 먹었어요',
      label: D.longDate(date) + ' 급식 다 먹기',
      isDone: (k) => !!(s.lunch.log[date] || {})[k.id],
      onToggle(k) {
        const l = log();
        if (l[k.id]) delete l[k.id];
        else l[k.id] = Date.now();
        if (!Object.keys(l).length) delete s.lunch.log[date];
        store.save();
        update();
        return !!(s.lunch.log[date] || {})[k.id];
      },
    });
    update();
    const { days, all } = monthDays(s, date, everyone);
    const month = Number(date.slice(5, 7));
    const monthLine = !days
      ? month + '월 기록이 아직 없어요.'
      : month + '월에는 ' + days + '일 동안 급식 도장을 찍었' + (all ? '고 그중 ' + all + '일은 반 모두 다 먹었어요.' : '어요.');

    root.append(CD.ui.page('급식 다 먹기', [CD.ui.btn('모두 찍기', () => {
      if (!students.length) return;
      const before = Object.assign({}, s.lunch.log[date] || {});
      const l = log();
      students.forEach((k) => { if (!l[k.id]) l[k.id] = Date.now(); });
      store.save();
      CD.refresh();
      CD.ui.toast('모두 도장을 찍었어요.', { action: '되돌리기', fn: () => {
        if (Object.keys(before).length) s.lunch.log[date] = before;
        else delete s.lunch.log[date];
        store.save();
        CD.refresh();
      } });
    }, 'quiet')],
    CD.ui.reach(
      h('div', { class: 'board-head' }, CD.dayNav(date, 'lunch'), countEl),
      missEl,
      board),
    h('p', { class: 'help small', style: { 'margin-top': '1.2rem' }, text: monthLine })));
  }

  CD.modules.register({
    id: 'lunch',
    title: '급식 다 먹기',
    group: 'check',
    order: 135,
    badge(s) {
      const away = CD.absentIds ? CD.absentIds() : new Set();
      const kids = store.students().filter((k) => !away.has(k.id));
      if (!kids.length) return '';
      const l = s.lunch.log[D.iso()] || {};
      const left = kids.filter((k) => !l[k.id]).length;
      return left && left < kids.length ? left : '';
    },
    render,
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/roles.js ==== */
try {
/*
 * 1인1역 — 역할마다 맡은 학생, 날마다 '함' 도장
 * 역할 칸을 누르면 그날 역할을 했다는 도장이 찍힌다. '역할 돌리기'로 맡은 사람을 한 칸씩 옮긴다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const PRESET = ['칠판 지우기', '우유 나르기', '창문 열고 닫기', '분리수거', '책꽂이 정리', '화분에 물 주기', '불 끄기', '급식차 정리', '학습지 나눠 주기', '신발장 정리', '복도 줄 세우기', '컴퓨터 끄기'];

  function nameList(sids) {
    const names = sids.map((id) => store.studentById(id)).filter((k) => k && !k.left).map((k) => k.name);
    return names.length ? names.join(', ') : '맡은 사람 없음';
  }

  function editRole(role) {
    const s = store.state;
    CD.ui.form({
      title: role ? '역할 고치기' : '역할 추가',
      submit: role ? '저장' : '추가',
      fields: [
        { name: 'name', label: '역할 이름', value: role ? role.name : '', required: true, placeholder: '예: 칠판 지우기', wide: true },
        { name: 'sids', label: '맡은 학생', type: 'checks', value: role ? role.sids : [], options: store.students().map((k) => ({ value: k.id, label: k.no + ' ' + k.name })) },
      ],
      extra: role ? [{ label: '지우기', danger: true, fn: () => removeRole(role) }] : [],
      onSubmit(v) {
        if (role) { role.name = v.name.slice(0, 30); role.sids = v.sids; }
        else s.roles.list.push({ id: CD.uid(), name: v.name.slice(0, 30), sids: v.sids });
        store.save();
        CD.refresh();
      },
    });
  }

  async function removeRole(role) {
    const ok = await CD.ui.confirm({ title: '역할 지우기', body: CD.ko.josa('‘' + role.name + '’', '을/를') + ' 지울까요?', ok: '지우기', danger: true });
    if (!ok) return;
    const list = store.state.roles.list;
    const at = list.indexOf(role);
    list.splice(at, 1);
    store.save();
    CD.refresh();
    CD.ui.toast(CD.ko.josa('‘' + role.name + '’', '을/를') + ' 지웠어요.', { action: '되돌리기', fn: () => { list.splice(at, 0, role); store.save(); CD.refresh(); } });
  }

  /** 맡은 사람을 다음 역할로 한 칸씩 옮긴다(마지막 역할 사람은 첫 역할로) */
  function rotate() {
    const list = store.state.roles.list;
    if (list.length < 2) return;
    const before = list.map((r) => r.sids.slice());
    const last = list[list.length - 1].sids;
    for (let i = list.length - 1; i > 0; i--) list[i].sids = list[i - 1].sids;
    list[0].sids = last;
    store.save();
    CD.refresh();
    CD.ui.toast('맡은 사람을 다음 역할로 한 칸씩 옮겼어요.', { action: '되돌리기', fn: () => { list.forEach((r, i) => { r.sids = before[i]; }); store.save(); CD.refresh(); } });
  }

  function addPreset() {
    const s = store.state;
    const kids = store.students();
    s.roles.list = PRESET.map((name, i) => ({ id: CD.uid(), name, sids: kids.length ? [kids[(i * 2) % kids.length].id, kids[(i * 2 + 1) % kids.length].id].filter((v, j, a) => a.indexOf(v) === j) : [] }));
    store.save();
    CD.refresh();
    CD.ui.toast('흔히 쓰는 역할 12개를 넣고 번호 순서대로 두 명씩 맡겼어요. 역할을 눌러 고칠 수 있어요.');
  }

  function render(root, ctx) {
    const s = store.state;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(ctx.params[0] || '') ? ctx.params[0] : D.iso();
    const roles = s.roles.list;
    const actions = [
      CD.ui.btn('역할 추가', () => editRole(null), 'primary'),
      roles.length > 1 ? CD.ui.btn('역할 돌리기', rotate) : null,
    ].filter(Boolean);

    if (!roles.length) {
      root.append(CD.ui.page('1인1역', actions, CD.ui.empty('아직 역할이 없어요', '역할을 하나씩 만들거나, 흔히 쓰는 역할 12개를 한꺼번에 넣고 고쳐 써요.', CD.ui.btn('흔히 쓰는 역할 넣기', addPreset, 'primary'))));
      return;
    }
    const log = () => s.roles.log[date] || (s.roles.log[date] = {});
    const countEl = h('span');
    const update = () => {
      const l = s.roles.log[date] || {};
      const n = roles.filter((r) => l[r.id]).length;
      countEl.replaceChildren(n >= roles.length ? CD.ui.doneStamp('다 함') : CD.ui.count(n, roles.length));
    };
    const ul = h('ul', { class: 'roles' });
    roles.forEach((r) => {
      const done = !!(s.roles.log[date] || {})[r.id];
      const li = h('li', { class: 'role' + (done ? ' is-done' : ''), tabindex: '0', role: 'button', aria: { pressed: String(done), label: r.name + ', ' + nameList(r.sids) + (done ? ', 했어요' : '') } },
        h('span', { class: 'rn', text: r.name }),
        h('span', { class: 'stamp-mini', aria: { hidden: 'true' }, text: '함' }),
        h('span', { class: 'who', text: nameList(r.sids) }));
      const toggle = () => {
        const l = log();
        if (l[r.id]) delete l[r.id];
        else l[r.id] = Date.now();
        if (!Object.keys(l).length) delete s.roles.log[date];
        const now = !!(s.roles.log[date] || {})[r.id];
        li.classList.toggle('is-done', now);
        li.classList.toggle('is-new', now);
        li.setAttribute('aria-pressed', String(now));
        if (now) CD.sound.stamp();
        store.save();
        update();
      };
      li.addEventListener('click', toggle);
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      li.addEventListener('contextmenu', (e) => { e.preventDefault(); editRole(r); });
      ul.append(li);
    });
    update();

    const editList = h('details', { class: 'role-edit', style: { 'margin-top': '1.4rem' } },
      h('summary', { class: 'text-btn', text: '역할과 맡은 사람 고치기' }),
      h('ul', { class: 'items', style: { 'margin-top': '0.6rem' } }, roles.map((r) => h('li', null,
        h('button', { type: 'button', on: { click: () => editRole(r) } },
          h('span', { class: 't', text: r.name }),
          h('span', { class: 'count muted', text: '고치기' }),
          h('span', { class: 'meta', text: nameList(r.sids) }))))));
    // 넓은 화면에서는 역할 판(.reach)이 남는 높이를 채운다. 펼치기 직전에 판 높이를 묶어 두어야
    // 판과 이 줄이 위로 뛰지 않고 고칠 목록이 아래로 펼쳐진다. 펼친 뒤에는 목록이 보이게 내려 준다.
    editList.querySelector('summary').addEventListener('click', () => {
      const zone = editList.previousElementSibling;
      if (!zone || !zone.classList.contains('reach')) return;
      const height = zone.offsetHeight; // 늘어남을 끄기 전에 잰다
      zone.style.minHeight = editList.open ? '' : height + 'px';
      zone.style.flexGrow = editList.open ? '' : '0';
    });
    editList.addEventListener('toggle', () => {
      if (!editList.open) return;
      const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      editList.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    });

    root.append(CD.ui.page('1인1역', actions,
      CD.ui.reach(
        h('div', { class: 'board-head' }, CD.dayNav(date, 'roles'), countEl),
        h('p', { class: 'help small', style: { 'margin-bottom': '0.8rem' }, text: '역할 칸을 누르면 그날 했다는 도장이 찍혀요. 역할 돌리기는 맡은 사람을 다음 역할로 한 칸씩 옮겨요.' }),
        ul),
      editList));
  }

  CD.modules.register({
    id: 'roles',
    title: '1인1역',
    group: 'check',
    order: 140,
    badge(s) {
      if (!s.roles.list.length) return '';
      const l = s.roles.log[D.iso()] || {};
      const left = s.roles.list.filter((r) => !l[r.id]).length;
      return left && left < s.roles.list.length ? left : '';
    },
    render,
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/students.js ==== */
try {
/*
 * 학생 명단 — 모든 체크와 게임이 함께 쓰는 명단
 * 엑셀·나이스에서 복사한 명단을 붙여 넣으면 번호 칸은 빼고 이름만 들어간다.
 * 전학 간 학생은 '전학'으로 표시해 체크에서 빼고, 지난 기록은 남겨 둔다.
 * '명단 인쇄'는 A4 한 장짜리 명렬표를 만든다. 확인용 빈칸을 붙이면 종이 체크표로 쓸 수 있다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;

  function nextNo() {
    return store.state.students.reduce((m, k) => Math.max(m, k.no), 0) + 1;
  }

  function addMany(names) {
    const s = store.state;
    let no = nextNo();
    const have = new Set(s.students.map((k) => k.name));
    const dup = names.filter((n) => have.has(n));
    names.forEach((name) => s.students.push({ id: CD.uid(), no: no++, name: name.slice(0, 30), note: '', left: false }));
    store.save();
    CD.refresh();
    let msg = names.length + '명을 넣었어요.';
    if (dup.length) msg += ' 이미 있던 이름도 함께 들어갔어요: ' + dup.slice(0, 3).join(', ') + (dup.length > 3 ? ' 외' : '');
    CD.ui.toast(msg);
  }

  function addForm() {
    CD.ui.form({
      title: '학생 넣기',
      submit: '넣기',
      fields: [{
        name: 'names', label: '이름', type: 'textarea', rows: 8, required: true, trim: false,
        placeholder: '한 줄에 한 명씩 적거나, 엑셀·나이스에서 번호와 이름 칸을 그대로 복사해 붙여 넣어요.',
        hint: '번호 칸이나 "1. 김민준"처럼 앞에 붙은 번호는 알아서 빼고 번호는 지금 명단 다음부터 이어서 매겨요.',
      }],
      onSubmit(v) {
        const names = CD.ko.parseNames(v.names);
        if (!names.length) return '이름을 찾지 못했어요. 한 줄에 한 명씩 적어 주세요.';
        addMany(names);
      },
    });
  }

  function importWheel() {
    const lists = store.wheelLists();
    if (!lists.length) { CD.ui.toast('이 브라우저의 빙글빙글 돌림판에 저장된 목록이 없어요.'); return; }
    CD.ui.form({
      title: '돌림판 목록 불러오기',
      submit: '불러오기',
      fields: [{ name: 'i', label: '목록', type: 'select', value: '0', options: lists.map((l, i) => ({ value: String(i), label: l.title + ' (' + l.names.length + '명)' })) }],
      onSubmit(v) { addMany(lists[Number(v.i)].names); },
    });
  }

  function editForm(k) {
    CD.ui.form({
      title: k.name + ' 고치기',
      fields: [
        { name: 'no', label: '번호', type: 'number', value: k.no, min: 1, max: 99, required: true },
        { name: 'name', label: '이름', value: k.name, required: true },
        { name: 'note', label: '메모 (선생님만 봐요)', value: k.note, placeholder: '예: 우유 알레르기', wide: true },
        { name: 'left', label: '상태', type: 'seg', value: k.left ? 'left' : 'in', options: [{ value: 'in', label: '우리 반' }, { value: 'left', label: '전학 감' }], hint: '전학 간 학생은 체크와 게임에서 빠지고 지난 기록은 남아요.' },
      ],
      extra: [{ label: '명단에서 지우기', danger: true, fn: () => remove(k) }],
      onSubmit(v) {
        k.no = Math.max(1, Math.round(Number(v.no) || k.no));
        k.name = String(v.name).slice(0, 30);
        k.note = String(v.note || '').slice(0, 100);
        k.left = v.left === 'left';
        store.save();
        CD.refresh();
      },
    });
  }

  function removeRecords(s, id) {
    const undo = [];
    const { seats } = s;
    const maps = [
      ...Object.values(s.attendance.log), ...Object.values(s.reading.log), ...Object.values(s.lunch.log),
      ...s.grades.map((g) => g.res), ...[...s.homework, ...s.forms, ...s.missions].map((it) => it.done),
      seats.fixed, seats.front,
    ];
    maps.forEach((map) => {
      if (!Object.prototype.hasOwnProperty.call(map, id)) return;
      const value = map[id];
      delete map[id];
      undo.push(() => { map[id] = value; });
    });
    const replace = (obj, key, value) => {
      const before = obj[key];
      obj[key] = value;
      undo.push(() => { obj[key] = before; });
    };
    const notes = s.notes;
    for (let i = notes.length - 1; i >= 0; i--) {
      const note = notes[i];
      if (!note.sids.includes(id)) continue;
      const rest = note.sids.filter((sid) => sid !== id);
      if (rest.length) replace(note, 'sids', rest);
      else {
        notes.splice(i, 1);
        undo.push(() => { notes.splice(i, 0, note); });
      }
    }
    s.roles.list.forEach((role) => {
      if (role.sids.includes(id)) replace(role, 'sids', role.sids.filter((sid) => sid !== id));
    });
    if (seats.cells.includes(id)) replace(seats, 'cells', seats.cells.map((sid) => sid === id ? '' : sid));
    if (seats.apart.some((pair) => pair.includes(id))) replace(seats, 'apart', seats.apart.filter((pair) => !pair.includes(id)));
    return () => { undo.reverse().forEach((fn) => fn()); };
  }

  async function remove(k) {
    const s = store.state;
    const counts = [
      ['출결', Object.values(s.attendance.log).filter((log) => log[k.id]).length],
      ['관찰 기록', s.notes.filter((n) => n.sids.includes(k.id)).length],
      ['평가 결과', s.grades.filter((g) => g.res[k.id] != null).length],
    ].filter(([, n]) => n);
    const records = counts.length ? ' ' + counts.map(([label, n]) => label + ' ' + n + '건').join(', ') + '을 함께 정리해요. 여러 학생의 관찰 기록에서는 이 학생 이름만 빼요.' : '';
    const ok = await CD.ui.confirm({ title: '학생 지우기', body: CD.ko.josa(k.name, '을/를') + ' 명단에서 지울까요?' + records + ' 도장과 맡은 역할, 자리 배치에서도 빠져요. 전학이라면 ‘전학 감’으로 표시하면 지난 기록이 남아요.', ok: '지우기', danger: true });
    if (!ok) return;
    const list = s.students;
    const at = list.indexOf(k);
    if (s !== store.state || at < 0) return;
    const restoreRecords = removeRecords(s, k.id);
    list.splice(at, 1);
    store.save();
    CD.refresh();
    CD.ui.toast(CD.ko.josa(k.name, '을/를') + ' 지웠어요.', { action: '되돌리기', fn: () => {
      if (s !== store.state) { CD.ui.toast('다른 탭에서 자료가 바뀌어서 되돌리지 못했어요.'); return; }
      list.splice(at, 0, k);
      restoreRecords();
      store.save();
      CD.refresh();
    } });
  }

  function renumber() {
    const s = store.state;
    const before = s.students.map((k) => k.no);
    const sorted = s.students.slice().sort((a, b) => CD.ko.collator.compare(a.name, b.name));
    sorted.forEach((k, i) => { k.no = i + 1; });
    store.save();
    CD.refresh();
    CD.ui.toast('가나다순으로 번호를 다시 매겼어요.', { action: '되돌리기', fn: () => { s.students.forEach((k, i) => { k.no = before[i]; }); store.save(); CD.refresh(); } });
  }

  /* ---------- 명단 인쇄 ---------- */
  function printForm() {
    const s = store.state;
    const hasLeft = s.students.some((k) => k.left);
    CD.ui.form({
      title: '명단 인쇄',
      submit: '인쇄하기',
      fields: [
        { name: 'title', label: '제목', value: (s.profile.title || '우리 반') + ' 학생 명단', required: true, maxlength: 60, wide: true },
        { name: 'cols', label: '확인용 빈칸', type: 'seg', value: '0', options: [{ value: '0', label: '없음' }, { value: '5', label: '5칸' }, { value: '8', label: '8칸' }, { value: '12', label: '12칸' }], hint: '안내장 회수나 과제 확인을 종이에 표시할 때 붙여요. 칸 머리는 비워 두니 손으로 적어요.', wide: true },
        { name: 'more', label: '함께 넣을 것', type: 'checks', value: [], options: [{ value: 'memo', label: '메모' }].concat(hasLeft ? [{ value: 'left', label: '전학 간 학생' }] : []), hint: '메모는 선생님만 보는 내용이라 꼭 필요할 때만 넣어요.', wide: true },
      ],
      onSubmit(v) {
        const opt = { title: v.title.slice(0, 60), cols: Number(v.cols) || 0, memo: v.more.includes('memo'), left: v.more.includes('left') };
        // 창이 닫힌 뒤에 인쇄 창을 연다
        setTimeout(() => printRoster(opt), 60);
      },
    });
  }

  function printRoster(o) {
    const s = store.state;
    const kids = s.students.filter((k) => o.left || !k.left).sort((a, b) => a.no - b.no || CD.ko.collator.compare(a.name, b.name));
    const blanks = Array.from({ length: o.cols }, () => null);
    const plain = !o.cols && !o.memo;
    // 한 장(A4 세로, 위아래 여백과 머리를 빼면 약 248mm)에 들어가게 줄 높이를 정한다.
    // 40명쯤까지 한 장에 들어가고, 더 많으면 다음 장으로 넘어가며 머리줄이 다시 찍힌다
    const rowMm = Math.min(11, Math.max(5.8, (246 - kids.length * 0.2) / Math.max(1, kids.length)));
    const table = h('table', { class: 'pr-table' + (plain ? ' is-plain' : '') },
      h('thead', null, h('tr', null,
        h('th', { class: 'pr-no', text: '번호' }),
        h('th', { class: 'pr-name', text: '이름' }),
        o.memo ? h('th', { class: 'pr-memo', text: '메모' }) : null,
        blanks.map(() => h('th', { class: 'pr-blank' })))),
      h('tbody', null, kids.map((k) => h('tr', null,
        h('td', { class: 'pr-no', text: String(k.no) }),
        h('td', { class: 'pr-name' }, k.name, k.left ? h('small', { text: ' 전학' }) : null),
        o.memo ? h('td', { class: 'pr-memo', text: k.note || '' }) : null,
        blanks.map(() => h('td', { class: 'pr-blank' }))))));
    table.style.setProperty('--pr-row', rowMm.toFixed(1) + 'mm');
    const area = h('section', { id: 'printArea', class: 'print-area', aria: { hidden: 'true' } },
      h('header', { class: 'pr-head' },
        h('h1', { text: o.title }),
        h('p', { text: [s.profile.year, kids.length + '명', D.iso().replace(/-/g, '. ') + '.'].filter(Boolean).join(' · ') })),
      table);
    const old = document.getElementById('printArea');
    if (old) old.remove();
    document.body.append(area);
    document.body.classList.add('printing');
    const done = () => {
      window.removeEventListener('afterprint', done);
      document.body.classList.remove('printing');
      area.remove();
    };
    window.addEventListener('afterprint', done);
    window.print();
  }

  function render(root) {
    const s = store.state;
    const list = s.students.slice().sort((a, b) => a.no - b.no || CD.ko.collator.compare(a.name, b.name));
    const actions = [
      CD.ui.btn('학생 넣기', addForm, 'primary'),
      store.wheelLists().length ? CD.ui.btn('돌림판 목록 불러오기', importWheel) : null,
      list.length > 1 ? CD.ui.btn('가나다순 번호 매기기', renumber, 'quiet') : null,
      list.length ? CD.ui.btn('명단 인쇄', printForm, 'quiet') : null,
    ].filter(Boolean);
    if (!list.length) {
      root.append(CD.ui.page('학생 명단', actions, CD.ui.empty('아직 학생이 없어요', '엑셀이나 나이스에서 번호와 이름 칸을 복사해 ‘학생 넣기’에 붙여 넣으면 한꺼번에 들어가요.', CD.ui.btn('학생 넣기', addForm, 'primary'))));
      return;
    }
    const inClass = list.filter((k) => !k.left).length;
    const table = h('table', { class: 'table' },
      h('thead', null, h('tr', null, h('th', { class: 'num', text: '번호' }), h('th', { text: '이름' }), h('th', { text: '메모' }), h('th', { text: '상태' }), h('th', { text: '' }))),
      h('tbody', null, list.map((k) => h('tr', null,
        h('td', { class: 'num', text: String(k.no) }),
        h('td', null, h('b', { text: k.name })),
        h('td', { class: 'muted', text: k.note }),
        h('td', { text: k.left ? '전학 감' : '' , class: k.left ? 'muted' : '' }),
        h('td', { style: { 'text-align': 'right', 'white-space': 'nowrap' } }, CD.ui.btn('한 장 보기', () => CD.go('sheet/' + k.id), 'quiet sm'), ' ', CD.ui.btn('고치기', () => editForm(k), 'quiet sm'))))));
    root.append(CD.ui.page('학생 명단', actions,
      h('p', { class: 'help', style: { 'margin-bottom': '1rem' }, text: '우리 반 ' + inClass + '명' + (list.length > inClass ? ' · 전학 ' + (list.length - inClass) + '명' : '') + '. 출결과 여러 체크, 관찰 기록, 평가, 뽑기와 게임이 모두 이 명단을 써요.' }),
      table));
  }

  CD.modules.register({
    id: 'students',
    title: '학생 명단',
    group: 'manage',
    order: 200,
    badge() { return store.students().length || ''; },
    render,
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/notes.js ==== */
try {
/*
 * 학생 관찰 기록 — 학생마다 날짜·영역별로 쌓는 누가 기록
 * 학생 개인 기록이라 들어올 때마다 가리개를 씌우고, 오늘 화면에는 보이지 않는다.
 * 기록이 적은 학생을 먼저 알려 주어 고르게 살피게 돕는다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const privacy = CD.ui.privacy;

  const CATS = [['life', '생활'], ['study', '학습'], ['friend', '교우 관계'], ['praise', '칭찬'], ['talk', '상담'], ['etc', '기타']];
  const CL = Object.fromEntries(CATS);

  let catFilter = 'all';
  let query = '';

  function namesOf(sids) {
    return sids.map((id) => store.studentById(id)).filter(Boolean).map((k) => k.name);
  }

  function edit(note, presetSid) {
    const s = store.state;
    const kids = s.students.slice().sort((a, b) => a.no - b.no);
    CD.ui.form({
      title: note ? '관찰 기록 고치기' : '관찰 기록 쓰기',
      submit: note ? '저장' : '기록하기',
      fields: [
        { name: 'date', label: '날짜', type: 'date', value: note ? note.date : D.iso(), required: true },
        { name: 'cat', label: '영역', type: 'seg', value: note ? note.cat : 'life', options: CATS.map(([v, l]) => ({ value: v, label: l })) },
        { name: 'sids', label: '학생 (여러 명이면 함께 골라요)', type: 'checks', value: note ? note.sids : (presetSid ? [presetSid] : []), options: kids.map((k) => ({ value: k.id, label: k.no + ' ' + k.name + (k.left ? ' (전학)' : '') })) },
        { name: 'text', label: '관찰한 내용', type: 'textarea', rows: 5, value: note ? note.text : '', required: true, placeholder: '본 것을 있는 그대로 적어요. 예: 모둠 활동에서 친구의 의견을 끝까지 듣고 정리해 발표함.' },
      ],
      extra: note ? [{ label: '지우기', danger: true, fn: () => remove(note) }] : [],
      onSubmit(v) {
        if (!v.sids.length) return '학생을 한 명 이상 골라 주세요.';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return '날짜를 골라 주세요.';
        const data = { date: v.date, cat: v.cat || 'etc', sids: v.sids, text: v.text.slice(0, 1000) };
        if (note) Object.assign(note, data);
        else s.notes.push(Object.assign({ id: CD.uid(), at: Date.now() }, data));
        store.save();
        CD.refresh();
        CD.ui.toast(note ? '기록을 고쳤어요.' : namesOf(v.sids).join(', ') + ' 관찰 기록을 남겼어요.');
      },
    });
  }

  async function remove(note) {
    const ok = await CD.ui.confirm({ title: '관찰 기록 지우기', body: D.shortDate(note.date) + ' 기록을 지울까요?', ok: '지우기', danger: true });
    if (!ok) return;
    const list = store.state.notes;
    const at = list.indexOf(note);
    list.splice(at, 1);
    store.save();
    CD.refresh();
    CD.ui.toast('기록을 지웠어요.', { action: '되돌리기', fn: () => { list.splice(at, 0, note); store.save(); CD.refresh(); } });
  }

  function exportCsv() {
    const s = store.state;
    const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const lines = [['번호', '이름', '날짜', '영역', '관찰한 내용'].map(q).join(',')];
    s.students.slice().sort((a, b) => a.no - b.no).forEach((k) => {
      s.notes.filter((n) => n.sids.includes(k.id)).sort((a, b) => a.date.localeCompare(b.date)).forEach((n) => {
        lines.push([k.no, q(k.name), q(n.date), q(CL[n.cat]), q(n.text)].join(','));
      });
    });
    CD.download('관찰기록-' + (s.profile.title || '학급').replace(/[\\/:*?"<>|\s]+/g, '-') + '-' + D.iso() + '.csv', '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    CD.ui.toast('관찰 기록을 CSV 파일로 저장했어요. 학생 개인 기록이니 안전한 곳에 두세요.');
  }

  function render(root, ctx) {
    if (!privacy.isOpen('notes')) { privacy.curtain(root, 'notes', '학생 관찰 기록'); return; }
    const s = store.state;
    const kids = s.students.slice().sort((a, b) => a.no - b.no);
    if (!kids.length) {
      root.append(CD.ui.page('학생 관찰 기록', [], CD.ui.empty('학생 명단이 비어 있어요', '명단을 넣으면 학생마다 관찰 기록을 남길 수 있어요.', CD.ui.btn('학생 명단 넣기', () => CD.go('students'), 'primary'))));
      return;
    }
    const sel = kids.find((k) => k.id === ctx.params[0]) || null;
    const counts = {};
    const last = {};
    s.notes.forEach((n) => n.sids.forEach((id) => { counts[id] = (counts[id] || 0) + 1; if (!last[id] || n.date > last[id]) last[id] = n.date; }));

    const shown = kids.filter((k) => !k.left || counts[k.id]);  // 전학 간 학생은 기록이 있을 때만

    // 왼쪽: 학생 목록
    const ul = h('ul', { class: 'items' },
      h('li', null, h('button', { type: 'button', aria: { current: String(!sel) }, on: { click: () => CD.go('notes') } },
        h('span', { class: 't', text: '모든 학생' }),
        h('span', { class: 'count num' }, h('b', { text: String(s.notes.length) }), h('small', { text: '개' })),
        h('span', { class: 'meta', text: '날짜순으로 모두 보기' }))),
      shown.map((k) => h('li', null, h('button', { type: 'button', aria: { current: String(sel === k) }, on: { click: () => CD.go('notes/' + k.id) } },
        h('span', { class: 't', text: k.no + ' ' + k.name }),
        h('span', { class: 'count num' }, h('b', { text: String(counts[k.id] || 0) }), h('small', { text: '개' })),
        h('span', { class: 'meta', text: last[k.id] ? '마지막 ' + D.shortDate(last[k.id]) : '아직 기록 없음' })))));

    // 좁은 화면에서는 긴 목록 대신 고르기 칸으로
    const picker = h('label', { class: 'note-pick' },
      h('span', { text: '학생' }),
      h('select', { aria: { label: '학생 고르기' }, on: { change: (e) => CD.go(e.target.value ? 'notes/' + e.target.value : 'notes') } },
        h('option', { value: '', text: '모든 학생 (' + s.notes.length + '개)', selected: !sel }),
        shown.map((k) => h('option', { value: k.id, text: k.no + ' ' + k.name + ' (' + (counts[k.id] || 0) + '개)', selected: sel === k }))));

    // 기록이 적은 학생 알림
    const active = kids.filter((k) => !k.left);
    const fewest = active.slice().sort((a, b) => (counts[a.id] || 0) - (counts[b.id] || 0) || (last[a.id] || '').localeCompare(last[b.id] || '')).slice(0, 4);
    const nudge = active.length && s.notes.length ? h('p', { class: 'help small', style: { 'margin-bottom': '0.9rem' }, text: '기록이 적은 학생: ' + fewest.map((k) => k.name + ' ' + (counts[k.id] || 0) + '개').join(', ') + '. 고르게 살펴보세요.' }) : null;

    // 오른쪽: 기록
    const filterSeg = h('div', { class: 'seg', role: 'radiogroup', aria: { label: '영역 고르기' } },
      [['all', '모두']].concat(CATS).map(([v, l]) => h('label', null,
        h('input', { type: 'radio', name: 'ncat', value: v, checked: catFilter === v, on: { change: () => { catFilter = v; renderEntries(); } } }),
        h('span', { text: l }))));
    const search = h('input', { type: 'search', placeholder: '내용 찾기', value: query, aria: { label: '기록 내용 찾기' }, style: { 'max-width': '16rem' } });
    const entries = h('div');
    function renderEntries() {
      const list = s.notes
        .filter((n) => !sel || n.sids.includes(sel.id))
        .filter((n) => catFilter === 'all' || n.cat === catFilter)
        .filter((n) => !query || n.text.includes(query) || namesOf(n.sids).some((nm) => nm.includes(query)))
        .sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
      entries.replaceChildren(list.length
        ? h('ol', { class: 'note-log' }, list.map((n) => h('li', null,
          h('div', { class: 'nl-head' },
            h('b', { class: 'num', text: D.shortDate(n.date) }),
            h('span', { class: 'kind', text: CL[n.cat] }),
            h('span', { class: 'nl-who', text: namesOf(n.sids).join(', ') || '지운 학생' }),
            CD.ui.btn('고치기', () => edit(n), 'quiet sm')),
          h('p', { class: 'nl-text', text: n.text }))))
        : CD.ui.empty(sel ? sel.name + ' 기록이 없어요' : '맞는 기록이 없어요', sel ? '‘기록 쓰기’로 오늘 본 모습을 남겨 보세요.' : null));
    }
    let composing = false;
    const searchEntries = () => {
      const value = search.value.trim();
      if (query === value) return;
      query = value;
      renderEntries();
    };
    search.addEventListener('compositionstart', () => { composing = true; });
    search.addEventListener('compositionend', () => { composing = false; searchEntries(); });
    search.addEventListener('input', (e) => { if (!composing && !e.isComposing) searchEntries(); });
    renderEntries();

    root.append(CD.ui.page('학생 관찰 기록', [
      CD.ui.btn(sel ? sel.name + ' 기록 쓰기' : '기록 쓰기', () => edit(null, sel && sel.id), 'primary'),
      sel ? CD.ui.btn(sel.name + ' 한 장 보기', () => { CD.sheetPass = Date.now(); CD.go('sheet/' + sel.id); }) : null,
      s.notes.length ? CD.ui.btn('엑셀 파일로 저장', exportCsv, 'quiet') : null,
      privacy.hideButton(),
    ].filter(Boolean),
    nudge,
    h('div', { class: 'split' },
      h('div', { class: 'note-roster' }, ul),
      h('div', null, picker, h('div', { class: 'tool-row' }, filterSeg, search), entries))));
  }

  CD.modules.register({
    id: 'notes',
    title: '관찰 기록',
    group: 'manage',
    order: 205,
    render,
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/grades.js ==== */
try {
/*
 * 평가 — 수행평가는 매우잘함·잘함·보통(노력필요) 3단계로, 단원평가는 점수로 적는다
 * 평가를 하나 고르면 학생마다 단계를 누르거나 점수를 적는다. '학생별로 보기'에서 모든 평가를 한 표로 모으고 CSV로 저장한다.
 * 학생 평가 결과라 관찰 기록처럼 들어올 때마다 가리개를 씌우고, 오늘 화면에는 띄우지 않는다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const privacy = CD.ui.privacy;

  const LEVELS = [['top', '매우잘함'], ['good', '잘함'], ['fair', '보통(노력필요)']];
  const LL = Object.fromEntries(LEVELS);
  const SHORT = { top: '매우잘함', good: '잘함', fair: '보통' };
  const KINDS = [['perf', '수행평가'], ['unit', '단원평가']];
  const KL = Object.fromEntries(KINDS);
  const SUBJECTS = ['국어', '수학', '사회', '과학', '영어', '도덕', '음악', '미술', '체육', '실과'];

  let filter = 'all';     // all | perf | unit

  const one = (n) => String(Math.round(n * 10) / 10);
  const nameOf = (g) => (g.subject ? g.subject + ' · ' : '') + g.title;
  const byNo = (a, b) => a.no - b.no || CD.ko.collator.compare(a.name, b.name);

  /** 이 평가에서 보여 줄 학생: 지금 우리 반 학생과, 결과가 남아 있는 전학생 */
  function roster(g) {
    return store.state.students.filter((k) => !k.left || (g && g.res[k.id] != null)).sort(byNo);
  }
  function progress(g) {
    const kids = store.students();
    return { done: kids.filter((k) => g.res[k.id] != null).length, total: kids.length };
  }
  function scoreStats(g) {
    const vals = roster(g).map((k) => g.res[k.id]).filter((v) => typeof v === 'number');
    if (!vals.length) return null;
    return { n: vals.length, avg: vals.reduce((a, b) => a + b, 0) / vals.length, max: Math.max(...vals), min: Math.min(...vals) };
  }
  function levelCounts(g) {
    const c = { top: 0, good: 0, fair: 0 };
    roster(g).forEach((k) => { const v = g.res[k.id]; if (v in c) c[v]++; });
    return c;
  }
  function newestFirst(list) {
    return list.slice().sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  }

  /* ---------- 평가 만들기·고치기·지우기 ---------- */
  function editForm(g) {
    const s = store.state;
    const fromTimetable = Object.values(s.timetable.grid).flat().filter(Boolean);
    const subjects = Array.from(new Set(SUBJECTS.concat(fromTimetable)));
    const unit = g ? g.kind === 'unit' : null;
    CD.ui.form({
      title: g ? '평가 고치기' : '평가 만들기',
      submit: g ? '저장' : '만들기',
      fields: [
        g ? null : { name: 'kind', label: '평가 종류', type: 'seg', value: filter === 'unit' ? 'unit' : 'perf', options: KINDS.map(([v, l]) => ({ value: v, label: l })), hint: '수행평가는 매우잘함·잘함·보통(노력필요) 3단계로, 단원평가는 점수로 적어요.', wide: true },
        { name: 'subject', label: '과목', value: g ? g.subject : '', list: subjects, placeholder: '예: 수학', maxlength: 12 },
        { name: 'date', label: '날짜', type: 'date', value: g ? g.date : D.iso(), required: true },
        { name: 'title', label: '평가 이름', value: g ? g.title : '', required: true, placeholder: g && !unit ? '예: 인물의 마음 짐작하며 읽기' : '예: 3단원 나눗셈', maxlength: 40, wide: true },
        unit === false ? null : { name: 'max', label: g ? '만점' : '만점 (단원평가만)', type: 'number', value: g ? g.max : 100, min: 1, max: 1000 },
        { name: 'note', label: '평가 기준이나 메모', value: g ? g.note : '', placeholder: '예: 인물의 말과 행동을 근거로 마음을 짐작해 말할 수 있다.', maxlength: 200, wide: true },
      ].filter(Boolean),
      extra: g ? [{ label: '지우기', danger: true, fn: () => remove(g) }] : [],
      onSubmit(v) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return '날짜를 골라 주세요.';
        const kind = g ? g.kind : (v.kind === 'unit' ? 'unit' : 'perf');
        let max = 0;
        if (kind === 'unit') {
          max = Math.round(Number(v.max));
          if (!(max >= 1 && max <= 1000)) return '만점은 1에서 1000 사이로 적어 주세요.';
          if (g && Object.values(g.res).some((x) => x > max)) return '이미 적은 점수 가운데 ' + max + '점보다 큰 점수가 있어요. 만점을 더 크게 적어 주세요.';
        }
        const data = { subject: (v.subject || '').slice(0, 12), title: v.title.slice(0, 40), date: v.date, max, note: (v.note || '').slice(0, 200) };
        if (g) {
          Object.assign(g, data);
          store.save();
          CD.refresh();
          CD.ui.toast('평가를 고쳤어요.');
          return true;
        }
        const made = Object.assign({ id: CD.uid(), kind, res: {}, at: Date.now() }, data);
        store.state.grades.push(made);
        store.save();
        if (filter !== 'all' && filter !== kind) filter = kind;
        CD.go('grades/' + made.id);
        CD.ui.toast('‘' + made.title + '’ ' + CD.ko.josa(KL[kind], '을/를') + ' 만들었어요. 학생마다 결과를 적어 주세요.');
        return true;
      },
    });
  }

  async function remove(g) {
    const n = Object.keys(g.res).length;
    const ok = await CD.ui.confirm({ title: '평가 지우기', body: '‘' + g.title + '’ 평가를 지울까요?' + (n ? ' 적어 둔 결과 ' + n + '명분도 함께 지워져요.' : ''), ok: '지우기', danger: true });
    if (!ok) return;
    const list = store.state.grades;
    const at = list.indexOf(g);
    if (at < 0) return;
    list.splice(at, 1);
    store.save();
    CD.go('grades');
    CD.ui.toast('평가를 지웠어요.', { action: '되돌리기', fn: () => { list.splice(Math.min(at, list.length), 0, g); store.save(); CD.go('grades/' + g.id); } });
  }

  /* ---------- CSV: 학생별로 모든 평가를 한 줄에 ---------- */
  function exportCsv() {
    const s = store.state;
    const list = s.grades.slice().sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
    const kids = s.students.filter((k) => !k.left || list.some((g) => g.res[k.id] != null)).sort(byNo);
    const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const head = ['번호', '이름'].concat(list.map((g) => nameOf(g) + ' (' + KL[g.kind] + (g.kind === 'unit' ? ', ' + g.max + '점 만점' : '') + ', ' + g.date + ')'));
    const lines = [head.map(q).join(',')];
    kids.forEach((k) => {
      lines.push([k.no, q(k.name + (k.left ? ' (전학)' : ''))].concat(list.map((g) => {
        const v = g.res[k.id];
        return v == null ? '' : g.kind === 'unit' ? v : q(LL[v]);
      })).join(','));
    });
    CD.download('평가-' + (s.profile.title || '학급').replace(/[\\/:*?"<>|\s]+/g, '-') + '-' + D.iso() + '.csv', '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    CD.ui.toast('평가 결과를 CSV 파일로 저장했어요. 학생 평가 기록이니 안전한 곳에 두세요.');
  }

  /* ---------- 수행평가: 학생마다 세 단계 중 하나 ---------- */
  function perfBody(g, onChange) {
    const sum = h('p', { class: 'missing' });
    const paintSum = () => {
      const c = levelCounts(g);
      const p = progress(g);
      const left = p.total - p.done;
      sum.replaceChildren(
        h('b', { text: LEVELS.map(([v, l]) => l + ' ' + c[v]).join(' · ') }),
        left ? ' · 아직 ' + left + '명' : ' · 모두 적었어요');
    };
    const set = (k, v, tr) => {
      if (v) g.res[k.id] = v; else delete g.res[k.id];
      tr.dataset.v = v || '';
      store.save();
      paintSum();
      onChange();
    };
    const rows = roster(g).map((k) => {
      const tr = h('tr', { data: { v: g.res[k.id] || '' } });
      const seg = h('div', { class: 'seg sm', role: 'radiogroup', aria: { label: k.name + ' 수행평가 결과' } }, LEVELS.map(([v, l]) => h('label', null,
        h('input', {
          type: 'radio', name: 'lv-' + k.id, value: v, checked: g.res[k.id] === v,
          on: {
            // 고른 단계를 다시 누르면 지운다
            click: (e) => { if (tr.dataset.v === v) { e.target.checked = false; set(k, '', tr); } },
            change: () => set(k, v, tr),
          },
        }),
        h('span', { text: l }))));
      tr.append(
        h('td', { class: 'num', text: String(k.no) }),
        h('td', null, h('b', { text: k.name }), k.left ? h('span', { class: 'muted', text: ' 전학' }) : null),
        h('td', null, seg));
      return tr;
    });
    paintSum();
    const fill = CD.ui.btn('빈칸 모두 잘함', () => {
      const empty = store.students().filter((k) => g.res[k.id] == null);
      if (!empty.length) { CD.ui.toast('빈칸이 없어요.'); return; }
      empty.forEach((k) => { g.res[k.id] = 'good'; });
      store.save();
      CD.refresh();
      CD.ui.toast(empty.length + '명을 잘함으로 채웠어요.', { action: '되돌리기', fn: () => { empty.forEach((k) => { delete g.res[k.id]; }); store.save(); CD.refresh(); } });
    }, 'quiet sm');
    return [
      h('div', { class: 'grade-sum' }, sum, fill),
      h('table', { class: 'table grade-table' },
        h('thead', null, h('tr', null, h('th', { class: 'num', text: '번호' }), h('th', { text: '이름' }), h('th', { text: '결과 (다시 누르면 지워져요)' }))),
        h('tbody', null, rows)),
    ];
  }

  /* ---------- 단원평가: 학생마다 점수 ---------- */
  function unitBody(g, onChange) {
    const sum = h('p', { class: 'missing' });
    const paintSum = () => {
      const st = scoreStats(g);
      const p = progress(g);
      const left = p.total - p.done;
      sum.replaceChildren(
        h('b', { text: st ? '평균 ' + one(st.avg) + '점 · 최고 ' + one(st.max) + '점 · 최저 ' + one(st.min) + '점' : '아직 적은 점수가 없어요' }),
        left ? ' · 아직 ' + left + '명' : ' · 모두 적었어요');
    };
    const inputs = [];
    const rows = roster(g).map((k) => {
      const input = h('input', {
        type: 'number', class: 'score-input', min: 0, max: g.max, step: 'any', inputmode: 'decimal',
        value: g.res[k.id] != null ? String(g.res[k.id]) : '', aria: { label: k.name + ' 점수' },
      });
      input.addEventListener('change', () => {
        const raw = input.value.trim();
        if (raw === '') { delete g.res[k.id]; }
        else {
          const n = Number(raw);
          if (!isFinite(n) || n < 0 || n > g.max) {
            CD.ui.toast(k.name + ' 점수는 0에서 ' + g.max + ' 사이로 적어 주세요.');
            input.value = g.res[k.id] != null ? String(g.res[k.id]) : '';
            return;
          }
          g.res[k.id] = Math.round(n * 10) / 10;
          input.value = String(g.res[k.id]);
        }
        store.save();
        paintSum();
        onChange();
      });
      // Enter를 누르면 다음 학생 칸으로
      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        const next = inputs[inputs.indexOf(input) + 1];
        input.dispatchEvent(new Event('change'));
        if (next) { next.focus(); next.select(); } else input.blur();
      });
      inputs.push(input);
      return h('tr', null,
        h('td', { class: 'num', text: String(k.no) }),
        h('td', null, h('b', { text: k.name }), k.left ? h('span', { class: 'muted', text: ' 전학' }) : null),
        h('td', null, input, h('span', { class: 'score-max', text: '/ ' + g.max })));
    });
    paintSum();
    return [
      h('div', { class: 'grade-sum' }, sum),
      h('table', { class: 'table grade-table' },
        h('thead', null, h('tr', null, h('th', { class: 'num', text: '번호' }), h('th', { text: '이름' }), h('th', { text: '점수 (Enter를 누르면 다음 학생)' }))),
        h('tbody', null, rows)),
    ];
  }

  /* ---------- 학생별로 보기: 모든 평가를 한 표에 ---------- */
  function renderStudents(root) {
    const s = store.state;
    const list = s.grades.slice().sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
    const kids = s.students.filter((k) => !k.left || list.some((g) => g.res[k.id] != null)).sort(byNo);
    const units = list.filter((g) => g.kind === 'unit');
    const actions = [CD.ui.btn('평가별로 보기', () => CD.go('grades'), 'primary'), list.length ? CD.ui.btn('엑셀 파일로 저장', exportCsv, 'quiet') : null, privacy.hideButton()].filter(Boolean);
    if (!list.length) {
      root.append(CD.ui.page('평가 · 학생별로 보기', actions, CD.ui.empty('아직 평가가 없어요', '평가를 만들고 결과를 적으면 여기에 학생별로 모여요.')));
      return;
    }
    const table = h('table', { class: 'matrix' },
      h('thead', null, h('tr', null,
        h('th', { class: 'nm-no', text: '번호' }),
        h('th', { class: 'nm', text: '이름' }),
        list.map((g) => h('th', null, h('a', { href: '#/grades/' + encodeURIComponent(g.id) },
          h('small', { text: KL[g.kind] + ' · ' + D.shortDate(g.date, false) }), h('span', { text: nameOf(g) })))),
        units.length ? h('th', null, h('span', { text: '단원평가 평균' }), h('small', { text: '100점으로 바꿔 계산' })) : null)),
      h('tbody', null, kids.map((k) => {
        const pct = units.map((g) => g.res[k.id]).map((v, i) => (typeof v === 'number' ? v / units[i].max * 100 : null)).filter((v) => v != null);
        return h('tr', null,
          h('td', { class: 'nm-no', text: String(k.no) }),
          h('td', { class: 'nm' }, h('a', { href: '#/sheet/' + encodeURIComponent(k.id), title: k.name + ' 한 장 보기', on: { click: () => { CD.sheetPass = Date.now(); } } }, h('b', { text: k.name })), k.left ? h('span', { class: 'muted', text: ' 전학' }) : null),
          list.map((g) => {
            const v = g.res[k.id];
            if (v == null) return h('td', { class: 'muted', text: '·' });
            return g.kind === 'unit' ? h('td', { class: 'sc', text: String(v) }) : h('td', { class: 'lv lv-' + v, title: LL[v], text: SHORT[v] });
          }),
          units.length ? h('td', { class: 'sc avg', text: pct.length ? one(pct.reduce((a, b) => a + b, 0) / pct.length) : '·' }) : null);
      })));
    root.append(CD.ui.page('평가 · 학생별로 보기', actions,
      h('p', { class: 'help small', style: { 'margin-bottom': '0.8rem' }, text: '날짜 순서로 모든 평가를 모았어요. 평가 이름을 누르면 그 평가로, 학생 이름을 누르면 그 학생의 한 장 보기로 가요. 통지표나 생활기록부를 쓸 때 엑셀 파일로 저장해 쓰면 편해요.' }),
      h('div', { class: 'matrix-wrap' }, table)));
  }

  /* ---------- 평가별로 보기 ---------- */
  function render(root, ctx) {
    if (!privacy.isOpen('grades')) {
      privacy.curtain(root, 'grades', '평가', '학생 평가 결과라 가려 두었어요', '평가 보기');
      return;
    }
    if (!store.students().length) {
      root.append(CD.ui.page('평가', [], CD.ui.empty('학생 명단이 비어 있어요', '명단을 넣으면 학생마다 평가 결과를 적을 수 있어요.', CD.ui.btn('학생 명단 넣기', () => CD.go('students'), 'primary'))));
      return;
    }
    if (ctx.params[0] === 'students') { renderStudents(root); return; }
    const s = store.state;
    const all = newestFirst(s.grades);
    const shown = all.filter((g) => filter === 'all' || g.kind === filter);
    const sel = all.find((g) => g.id === ctx.params[0]) || shown[0] || null;
    const actions = [
      CD.ui.btn('평가 만들기', () => editForm(null), 'primary'),
      all.length ? CD.ui.btn('학생별로 보기', () => CD.go('grades/students')) : null,
      all.length ? CD.ui.btn('엑셀 파일로 저장', exportCsv, 'quiet') : null,
      privacy.hideButton(),
    ].filter(Boolean);
    if (!all.length) {
      root.append(CD.ui.page('평가', actions, CD.ui.empty('아직 평가가 없어요', '‘평가 만들기’로 수행평가나 단원평가를 만들고 학생마다 결과를 적어요.', CD.ui.btn('평가 만들기', () => editForm(null), 'primary'))));
      return;
    }

    // 왼쪽: 평가 목록
    const filterSeg = h('div', { class: 'seg', role: 'radiogroup', aria: { label: '평가 종류 고르기' } },
      [['all', '모두']].concat(KINDS).map(([v, l]) => h('label', null,
        h('input', { type: 'radio', name: 'gkind', value: v, checked: filter === v, on: { change: () => { filter = v; CD.go('grades'); } } }),
        h('span', { text: l }))));
    const countEls = {};
    const metaOf = (g) => {
      const st = g.kind === 'unit' ? scoreStats(g) : null;
      return KL[g.kind] + ' · ' + D.shortDate(g.date) + (st ? ' · 평균 ' + one(st.avg) + '점' : '');
    };
    const ul = h('ul', { class: 'items' }, shown.map((g) => {
      const p = progress(g);
      countEls[g.id] = { count: h('span', { class: 'count num' }, h('b', { text: String(p.done) }), h('small', { text: '/' + p.total })), meta: h('span', { class: 'meta', text: metaOf(g) }) };
      return h('li', null, h('button', { type: 'button', aria: { current: String(sel === g) }, on: { click: () => CD.go('grades/' + g.id) } },
        h('span', { class: 't', text: nameOf(g) }), countEls[g.id].count, countEls[g.id].meta));
    }));
    const left = h('div', null, h('div', { class: 'tool-row' }, filterSeg),
      shown.length ? ul : CD.ui.empty('이 종류의 평가가 아직 없어요'));

    // 오른쪽: 고른 평가에 결과 적기 (목록의 숫자도 함께 고친다)
    const right = h('div');
    if (sel) {
      const onChange = () => {
        const p = progress(sel);
        const c = countEls[sel.id];
        if (c) { c.count.replaceChildren(h('b', { text: String(p.done) }), h('small', { text: '/' + p.total })); c.meta.textContent = metaOf(sel); }
      };
      right.append(...[
        h('div', { class: 'grade-head' },
          h('h2', { text: sel.title }),
          h('span', { class: 'kind', text: KL[sel.kind] }),
          h('span', { class: 'muted', text: [sel.subject, D.shortDate(sel.date), sel.kind === 'unit' ? sel.max + '점 만점' : ''].filter(Boolean).join(' · ') }),
          CD.ui.btn('고치기', () => editForm(sel), 'quiet sm')),
        sel.note ? h('p', { class: 'help small grade-note', text: '평가 기준: ' + sel.note }) : null,
        ...(sel.kind === 'unit' ? unitBody(sel, onChange) : perfBody(sel, onChange)),
      ].filter(Boolean));
    }
    root.append(CD.ui.page('평가', actions, h('div', { class: 'split' }, left, right)));
  }

  CD.modules.register({
    id: 'grades',
    title: '평가',
    group: 'manage',
    order: 206,
    // 결과를 다 적지 않은 평가 수 (이름이나 결과는 목차에 띄우지 않는다)
    badge(s) {
      const total = store.students().length;
      if (!total) return '';
      return s.grades.filter((g) => progress(g).done < total).length || '';
    },
    render,
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/sheet.js ==== */
try {
/*
 * 학생 한 장 — 한 학생의 출결, 평가, 과제·체크, 관찰 기록을 한 화면에 모으고 인쇄한다
 * 학부모 상담과 생활기록부를 쓸 때 쓴다. 학생 개인 기록이라 관찰 기록처럼 가리개를 씌운다.
 * 목차에는 없고 학생 명단·관찰 기록·평가(학생별로 보기)에서 들어온다. 주소는 #/sheet/<학생 id>
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const privacy = CD.ui.privacy;

  const STATUS = [['absent', '결석'], ['late', '지각'], ['early', '조퇴'], ['partial', '결과']];
  const REASON = { sick: '질병', unexcused: '미인정', other: '기타', approved: '출석인정' };
  const CATS = { life: '생활', study: '학습', friend: '교우 관계', praise: '칭찬', talk: '상담', etc: '기타' };
  const LV = { top: '매우잘함', good: '잘함', fair: '보통(노력필요)' };
  const PARTS = [['att', '출결'], ['grades', '평가'], ['checks', '과제와 체크'], ['notes', '관찰 기록'], ['memo', '메모']];
  const PERIODS = [['all', '이번 학년도'], ['s1', '1학기'], ['s2', '2학기']];

  let period = 'all';
  const parts = new Set(['att', 'grades', 'checks', 'notes']); // 메모는 고를 때만 넣는다

  const one = (n) => String(Math.round(n * 10) / 10);
  const byNo = (a, b) => a.no - b.no || CD.ko.collator.compare(a.name, b.name);
  const day = (iso) => D.shortDate(iso);

  /** 학년도: 설정의 '2026학년도'에서 숫자를 읽고, 없으면 3월을 기준으로 정한다 */
  function schoolYear() {
    const m = String(store.state.profile.year || '').match(/\d{4}/);
    if (m) return Number(m[0]);
    const d = new Date();
    return d.getMonth() < 2 ? d.getFullYear() - 1 : d.getFullYear();
  }
  function range(p) {
    const y = schoolYear();
    if (p === 's1') return [y + '-03-01', y + '-08-31'];
    if (p === 's2') return [y + '-09-01', (y + 1) + '-02-29'];
    return ['0000-01-01', '9999-12-31'];
  }
  function rangeLabel(p) {
    const y = schoolYear();
    if (p === 's1') return y + '학년도 1학기(3~8월)';
    if (p === 's2') return y + '학년도 2학기(9~2월)';
    return store.state.profile.year || '이번 학년도';
  }
  const inRange = (iso, r) => !!iso && iso >= r[0] && iso <= r[1];

  /* ---------- 부분마다 만들기 ---------- */
  function section(title, ...body) {
    return h('section', { class: 'sheet-sec' }, h('h3', { text: title }), ...body);
  }
  const none = (text) => h('p', { class: 'help small', text });

  function attPart(k, r) {
    const s = store.state;
    const counts = {};
    const lines = [];
    let taken = 0;
    Object.entries(s.attendance.taken || {}).forEach(([d, t]) => { if (t && inRange(d, r)) taken++; });
    Object.keys(s.attendance.log).filter((d) => inRange(d, r)).sort().forEach((d) => {
      const rec = s.attendance.log[d][k.id];
      if (!rec) return;
      const c = counts[rec.s] || (counts[rec.s] = { n: 0, by: {} });
      c.n++;
      c.by[rec.r] = (c.by[rec.r] || 0) + 1;
      lines.push(day(d) + ' ' + STATUS.find(([v]) => v === rec.s)[1] + '·' + REASON[rec.r] + (rec.m ? ' (' + rec.m + ')' : ''));
    });
    const grid = h('div', { class: 'sheet-counts' }, STATUS.map(([v, l]) => {
      const c = counts[v];
      return h('div', null, h('span', { text: l }), h('b', { class: 'num', text: String(c ? c.n : 0) }),
        h('small', { text: c ? Object.entries(c.by).map(([rr, n]) => REASON[rr] + ' ' + n).join(', ') : '' }));
    }));
    return section('출결',
      grid,
      lines.length ? h('p', { class: 'sheet-line', text: lines.join(' · ') }) : none('기록된 결석·지각·조퇴·결과가 없어요.'),
      taken ? h('p', { class: 'help small', text: '이 기간에 출결을 확인한 날은 ' + taken + '일이에요. 적지 않은 날은 출석으로 봐요.' }) : null);
  }

  function gradesPart(k, r) {
    const s = store.state;
    const list = s.grades.filter((g) => inRange(g.date, r)).sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
    if (!list.length) return section('평가', none('이 기간의 평가가 없어요.'));
    const lv = { top: 0, good: 0, fair: 0 };
    const pct = [];
    const classPct = [];
    const rows = list.map((g) => {
      const v = g.res[k.id];
      let result = '·';
      let avg = '';
      if (g.kind === 'unit') {
        const vals = Object.values(g.res).filter((x) => typeof x === 'number');
        if (vals.length) { const a = vals.reduce((x, y) => x + y, 0) / vals.length; avg = one(a); classPct.push(a / g.max * 100); }
        if (typeof v === 'number') { result = one(v) + ' / ' + g.max; pct.push(v / g.max * 100); }
      } else if (v) { result = LV[v]; lv[v]++; }
      return h('tr', null,
        h('td', { class: 'num', text: day(g.date) }),
        h('td', null, h('span', { class: 'muted', text: (g.kind === 'unit' ? '단원평가' : '수행평가') + ' · ' }), (g.subject ? g.subject + ' · ' : '') + g.title),
        h('td', null, h('b', { text: result })),
        h('td', { class: 'num muted', text: avg }));
    });
    const sum = [];
    if (lv.top + lv.good + lv.fair) sum.push('수행평가 매우잘함 ' + lv.top + ' · 잘함 ' + lv.good + ' · 보통(노력필요) ' + lv.fair);
    if (pct.length) sum.push('단원평가 평균 ' + one(pct.reduce((a, b) => a + b, 0) / pct.length) + '점' + (classPct.length ? ' (반 평균 ' + one(classPct.reduce((a, b) => a + b, 0) / classPct.length) + '점)' : '') + ', 100점으로 바꿔 계산');
    return section('평가',
      sum.length ? h('p', { class: 'sheet-line' }, h('b', { text: sum.join(' / ') })) : null,
      h('table', { class: 'table sheet-table' },
        h('thead', null, h('tr', null, h('th', { class: 'num', text: '날짜' }), h('th', { text: '평가' }), h('th', { text: '결과' }), h('th', { class: 'num', text: '반 평균' }))),
        h('tbody', null, rows)));
  }

  function checksPart(k, r) {
    const s = store.state;
    const lines = [];
    const itemLine = (key, label, missWord) => {
      if (!store.isOn(key)) return;
      const items = s[key].filter((it) => inRange(it.due || D.iso(new Date(it.createdAt || Date.now())), r));
      if (!items.length) return;
      const done = items.filter((it) => it.done[k.id]);
      const miss = items.filter((it) => !it.done[k.id]).map((it) => it.title);
      lines.push(h('li', null, h('b', { text: label + ' ' + done.length + '/' + items.length }),
        miss.length ? h('span', { class: 'muted', text: ' · ' + missWord + ': ' + miss.slice(0, 8).join(', ') + (miss.length > 8 ? ' 외 ' + (miss.length - 8) + '개' : '') }) : null));
    };
    itemLine('homework', '과제', '못 낸 것');
    itemLine('forms', '안내장', '안 낸 것');
    itemLine('missions', '미션 성공', '아직 도전 중');
    // 아침독서와 급식은 결석한 날을 빼고 센다
    const absent = (d) => ((s.attendance.log[d] || {})[k.id] || {}).s === 'absent';
    const dayLine = (key, label) => {
      if (!store.isOn(key)) return;
      const log = s[key].log;
      const days = Object.keys(log).filter((d) => inRange(d, r) && Object.keys(log[d]).length && !absent(d));
      if (days.length) lines.push(h('li', null, h('b', { text: label + ' ' + days.filter((d) => log[d][k.id]).length + '/' + days.length + '일' }), h('span', { class: 'muted', text: ' · 결석한 날은 빼고 셌어요' })));
    };
    dayLine('reading', '아침독서');
    dayLine('lunch', '급식 다 먹기');
    if (store.isOn('roles')) {
      const mine = s.roles.list.filter((ro) => ro.sids.includes(k.id));
      if (mine.length) {
        const done = Object.keys(s.roles.log).filter((d) => inRange(d, r)).reduce((n, d) => n + mine.filter((ro) => s.roles.log[d][ro.id]).length, 0);
        lines.push(h('li', null, h('b', { text: '1인1역 ' + mine.map((ro) => ro.name).join(', ') }), h('span', { class: 'muted', text: ' · 한 날 ' + done + '일' })));
      }
    }
    return section('과제와 체크', lines.length ? h('ul', { class: 'sheet-list' }, lines) : none('이 기간의 체크 기록이 없어요.'));
  }

  function notesPart(k, r) {
    const list = store.state.notes.filter((n) => n.sids.includes(k.id) && inRange(n.date, r)).sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
    return section('관찰 기록' + (list.length ? ' (' + list.length + '개)' : ''),
      list.length
        ? h('ol', { class: 'sheet-notes' }, list.map((n) => h('li', null,
          h('span', { class: 'num when', text: day(n.date) }),
          h('span', { class: 'kind', text: CATS[n.cat] || '기타' }),
          h('p', { text: n.text }))))
        : none('이 기간의 관찰 기록이 없어요.'));
  }

  /** 한 학생의 한 장 (화면과 인쇄가 함께 쓴다) */
  function build(k, p, want) {
    const s = store.state;
    const r = range(p);
    return h('article', { class: 'sheet' },
      h('header', { class: 'sheet-head' },
        h('h2', null, k.no + '번 ' + k.name, k.left ? h('small', { text: ' 전학' }) : null),
        h('p', { class: 'muted', text: [s.profile.title, rangeLabel(p), D.iso().replace(/-/g, '. ') + '. 기준'].filter(Boolean).join(' · ') })),
      want.has('att') && store.isOn('attendance') ? attPart(k, r) : null,
      want.has('grades') && store.isOn('grades') ? gradesPart(k, r) : null,
      want.has('checks') ? checksPart(k, r) : null,
      want.has('notes') && store.isOn('notes') ? notesPart(k, r) : null,
      want.has('memo') ? section('메모', k.note ? h('p', { class: 'sheet-line', text: k.note }) : none('적어 둔 메모가 없어요.')) : null);
  }

  function printSheets(kids) {
    const area = h('section', { id: 'printArea', class: 'print-area sheet-print', aria: { hidden: 'true' } }, kids.map((k) => build(k, period, parts)));
    const old = document.getElementById('printArea');
    if (old) old.remove();
    document.body.append(area);
    document.body.classList.add('printing');
    const done = () => {
      window.removeEventListener('afterprint', done);
      document.body.classList.remove('printing');
      area.remove();
    };
    window.addEventListener('afterprint', done);
    window.print();
  }

  function render(root, ctx) {
    // 관찰 기록·평가에서 가리개를 걷고 바로 넘어왔으면 다시 묻지 않는다
    if (CD.sheetPass && Date.now() - CD.sheetPass < 3000 && !document.body.classList.contains('big')) privacy.open('sheet');
    CD.sheetPass = 0;
    if (!privacy.isOpen('sheet')) { privacy.curtain(root, 'sheet', '학생 한 장'); return; }
    const s = store.state;
    const kids = s.students.slice().sort(byNo);
    const here = kids.filter((k) => !k.left);
    if (!kids.length) {
      root.append(CD.ui.page('학생 한 장', [], CD.ui.empty('학생 명단이 비어 있어요', '명단을 넣으면 학생마다 기록을 한 장에 모아 볼 수 있어요.', CD.ui.btn('학생 명단 넣기', () => CD.go('students'), 'primary'))));
      return;
    }
    const k = kids.find((x) => x.id === ctx.params[0]) || here[0] || kids[0];
    const list = k.left ? kids : here;
    const at = list.indexOf(k);
    const prev = list[(at - 1 + list.length) % list.length];
    const next = list[(at + 1) % list.length];

    const pick = h('select', { aria: { label: '학생 고르기' }, on: { change: (e) => CD.go('sheet/' + e.target.value) } },
      kids.map((x) => h('option', { value: x.id, text: x.no + ' ' + x.name + (x.left ? ' (전학)' : ''), selected: x === k })));
    const nav = h('div', { class: 'day-nav sheet-nav' },
      h('button', { type: 'button', class: 'icon-btn', aria: { label: '앞 학생 ' + prev.name }, on: { click: () => CD.go('sheet/' + prev.id) } }, CD.icon('left')),
      pick,
      h('button', { type: 'button', class: 'icon-btn', aria: { label: '다음 학생 ' + next.name }, on: { click: () => CD.go('sheet/' + next.id) } }, CD.icon('right')));
    const periodSeg = h('div', { class: 'seg', role: 'radiogroup', aria: { label: '기간' } }, PERIODS.map(([v, l]) => h('label', null,
      h('input', { type: 'radio', name: 'sheet-period', value: v, checked: period === v, on: { change: () => { period = v; CD.refresh(); } } }),
      h('span', { text: l }))));
    const partChecks = h('div', { class: 'check-grid sheet-parts', role: 'group', aria: { label: '넣을 것' } }, PARTS.map(([v, l]) => h('label', { class: 'check-item' },
      h('input', { type: 'checkbox', value: v, checked: parts.has(v), on: { change: (e) => { if (e.target.checked) parts.add(v); else parts.delete(v); CD.refresh(); } } }),
      h('span', { text: l }))));

    root.append(CD.ui.page('학생 한 장', [
      CD.ui.btn('인쇄', () => printSheets([k]), 'primary'),
      CD.ui.btn('반 전체 인쇄', () => printSheets(here)),
      privacy.hideButton(),
    ],
    h('div', { class: 'tool-row' }, nav, periodSeg),
    h('div', { class: 'tool-row sheet-tools' }, h('span', { class: 'field-label', text: '넣을 것' }), partChecks),
    build(k, period, parts),
    h('p', { class: 'help small', style: { 'margin-top': '1.2rem' }, text: '학부모 상담이나 생활기록부를 쓸 때 보세요. 인쇄하면 학생 한 명이 한 장에 나와요. ‘반 전체 인쇄’는 학생마다 새 장으로 넘어가요. 메모는 선생님만 보는 내용이라 고를 때만 넣어요.' })));
  }

  CD.modules.register({
    id: 'sheet',
    title: '학생 한 장',
    group: 'manage',
    order: 201,
    always: true,
    hidden: true,
    render,
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/seats.js ==== */
try {
/*
 * 자리 배치 — 교실 줄·칸에 맞춰 자리를 정하고 무작위로 바꾼다
 * '자리 바꾸기'는 자리 고정, 앞쪽 두 줄, 떨어뜨릴 짝 조건을 지키며 섞는다. 빈자리는 뒤쪽에 남긴다.
 * 두 자리를 차례로 누르면 서로 바꾼다. 화면은 학생 쪽에서 본 모습(칠판이 위)이 기본이고
 * '선생님 쪽에서 보기'로 뒤집는다. 인쇄는 A4 가로 한 장.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;

  let picked = null;  // 처음 누른 자리 번호 또는 { sid } (자리 없는 학생)
  let undo = null;    // 바로 전 배치
  let roomView = null;
  let scrollLeft = 0;

  const seats = () => store.state.seats;
  const activeIds = () => new Set(store.students().map((k) => k.id));

  /** 지금 반 학생만 남긴 자리 목록(전학·지운 학생은 빈자리로) */
  function cleanCells() {
    const s = seats();
    const ok = activeIds();
    const total = s.rows * s.cols;
    const out = [];
    const seen = new Set();
    for (let i = 0; i < total; i++) {
      const sid = s.cells[i] || '';
      if (sid && ok.has(sid) && !seen.has(sid)) { out.push(sid); seen.add(sid); } else out.push('');
    }
    return out;
  }
  const rowOf = (i) => Math.floor(i / seats().cols);
  function adjacent(a, b) {
    const c = seats().cols;
    const ra = Math.floor(a / c);
    const rb = Math.floor(b / c);
    return (ra === rb && Math.abs((a % c) - (b % c)) === 1) || ((a % c) === (b % c) && Math.abs(ra - rb) === 1);
  }

  function save(cells, msg, canUndo) {
    const s = seats();
    if (canUndo) undo = s.cells.slice();
    s.cells = cells;
    s.at = Date.now();
    store.save();
    picked = null;
    CD.refresh();
    if (msg) CD.ui.toast(msg, canUndo ? { action: '되돌리기', fn: () => { if (!undo) return; s.cells = undo; undo = null; store.save(); CD.refresh(); } } : undefined);
  }

  /* ---------- 무작위로 자리 바꾸기 ---------- */
  function shuffle() {
    const s = seats();
    const kids = store.students();
    const total = s.rows * s.cols;
    if (kids.length > total) { CD.ui.toast('자리가 ' + (kids.length - total) + '개 모자라요. ‘교실 모양’에서 줄이나 칸을 늘려 주세요.'); return; }
    const now = cleanCells();
    const base = new Array(total).fill('');
    const placed = new Set();
    now.forEach((sid, i) => { if (sid && s.fixed[sid]) { base[i] = sid; placed.add(sid); } });
    const rest = kids.map((k) => k.id).filter((id) => !placed.has(id));
    const free = [];
    for (let i = 0; i < total; i++) if (!base[i]) free.push(i);
    const use = free.slice(0, rest.length); // 앞에서부터 쓰고 남는 자리는 뒤쪽 빈자리로
    const fronts = rest.filter((id) => s.front[id]);
    const others = rest.filter((id) => !s.front[id]);
    const pairs = s.apart.filter(([a, b]) => rest.includes(a) || rest.includes(b));
    let best = null;
    let bestBad = Infinity;
    for (let t = 0; t < 4000 && bestBad > 0; t++) {
      const pos = CD.rand.shuffle(use);
      const frontPos = pos.filter((i) => rowOf(i) < 2);
      const cells = base.slice();
      const f = CD.rand.shuffle(fronts);
      const taken = new Set();
      f.forEach((id, n) => { if (n < frontPos.length) { cells[frontPos[n]] = id; taken.add(frontPos[n]); } });
      const left = pos.filter((i) => !taken.has(i));
      const o = CD.rand.shuffle(others.concat(f.slice(frontPos.length)));
      o.forEach((id, n) => { cells[left[n]] = id; });
      const at = {};
      cells.forEach((id, i) => { if (id) at[id] = i; });
      const bad = pairs.filter(([a, b]) => at[a] != null && at[b] != null && adjacent(at[a], at[b])).length
        + Math.max(0, f.length - frontPos.length) * 10;
      if (bad < bestBad) { bestBad = bad; best = cells; }
    }
    CD.sound.unlock();
    CD.sound.stamp();
    const why = [];
    if (fronts.length > use.filter((i) => rowOf(i) < 2).length) why.push('앞쪽 두 줄 자리가 모자라 몇 명은 뒤로 갔어요');
    else if (bestBad > 0) why.push('떨어뜨릴 짝 가운데 붙은 짝이 있어요. 한 번 더 눌러 보세요');
    save(best, '자리를 바꿨어요.' + (why.length ? ' ' + why.join('. ') + '.' : ''), true);
  }

  /* ---------- 누르는 자리 ---------- */
  function press(i) {
    const s = seats();
    const cells = cleanCells();
    if (picked && typeof picked === 'object') {
      // 자리 없는 학생을 이 자리에 앉힌다(앉아 있던 학생은 자리 없는 학생으로)
      const sid = picked.sid;
      cells[i] = sid;
      save(cells, null, false);
      return;
    }
    if (picked === null) { if (!cells[i] && !s.cells.some(Boolean)) return; picked = i; CD.refresh(); return; }
    if (picked === i) { picked = null; CD.refresh(); return; }
    const a = cells[picked];
    cells[picked] = cells[i];
    cells[i] = a;
    save(cells, null, false);
  }

  /* ---------- 교실 모양과 조건 ---------- */
  function editShape() {
    const s = seats();
    CD.ui.form({
      title: '교실 모양',
      fields: [
        { name: 'rows', label: '줄 수 (앞뒤)', type: 'number', value: s.rows, min: 1, max: 10, required: true },
        { name: 'cols', label: '한 줄의 자리 수 (좌우)', type: 'number', value: s.cols, min: 1, max: 12, required: true },
        { name: 'pair', label: '책상 놓는 법', type: 'seg', value: s.pair ? 'y' : 'n', options: [{ value: 'y', label: '짝으로 붙이기' }, { value: 'n', label: '한 자리씩 떨어뜨리기' }], wide: true },
      ],
      onSubmit(v) {
        const rows = Math.round(Number(v.rows));
        const cols = Math.round(Number(v.cols));
        if (!(rows >= 1 && rows <= 10) || !(cols >= 1 && cols <= 12)) return '줄은 1~10, 자리 수는 1~12로 적어 주세요.';
        // 앉아 있던 학생 순서대로 다시 앉히고, 자리가 남으면 자리 없던 학생도 앉힌다
        const seated = cleanCells().filter(Boolean);
        store.students().forEach((k) => { if (!seated.includes(k.id)) seated.push(k.id); });
        const total = rows * cols;
        s.rows = rows;
        s.cols = cols;
        s.pair = v.pair === 'y';
        s.cells = Array.from({ length: total }, (_, i) => seated[i] || '');
        store.save();
        picked = null;
        CD.refresh();
        const n = store.students().length;
        if (n > total) CD.ui.toast('자리가 ' + (n - total) + '개 모자라요. 자리가 없는 학생은 아래에 따로 보여요.');
      },
    });
  }

  function editRules() {
    const s = seats();
    const kids = store.students();
    const opts = kids.map((k) => ({ value: k.id, label: k.no + ' ' + k.name }));
    const nameOf = (id) => (kids.find((k) => k.id === id) || {}).name;
    CD.ui.form({
      title: '자리 조건',
      submit: '저장',
      fields: [
        { name: 'fixed', label: '자리 고정 (자리 바꾸기를 해도 그대로)', type: 'checks', value: kids.filter((k) => s.fixed[k.id]).map((k) => k.id), options: opts, wide: true },
        { name: 'front', label: '앞쪽 두 줄에 앉힐 학생 (시력, 집중 등)', type: 'checks', value: kids.filter((k) => s.front[k.id]).map((k) => k.id), options: opts, wide: true },
        { name: 'apart', label: '떨어뜨릴 짝 (한 줄에 두 사람)', type: 'textarea', rows: 4, value: s.apart.map(([a, b]) => [nameOf(a), nameOf(b)]).filter(([a, b]) => a && b).map((p) => p.join(' ')).join('\n'), placeholder: '김민준 이서연\n박도윤 최하은', hint: '이름 사이는 한 칸 띄어요. 옆자리와 앞뒤 자리에 붙지 않게 섞어요.', wide: true },
      ],
      onSubmit(v) {
        const byName = {};
        kids.forEach((k) => { (byName[k.name] = byName[k.name] || []).push(k.id); });
        const apart = [];
        const bad = [];
        String(v.apart || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((line, n) => {
          const parts = line.split(/[\s,·]+/).filter(Boolean);
          const ids = parts.map((p) => byName[p]);
          if (parts.length !== 2 || ids.some((x) => !x || x.length !== 1) || ids[0][0] === ids[1][0]) bad.push(n + 1);
          else apart.push([ids[0][0], ids[1][0]]);
        });
        if (bad.length) return bad.join(', ') + '번째 줄의 이름을 찾지 못했어요. 명단에 있는 이름 두 개를 한 칸 띄어 적어 주세요(같은 이름이 둘이면 쓸 수 없어요).';
        s.fixed = Object.fromEntries(v.fixed.map((id) => [id, true]));
        s.front = Object.fromEntries(v.front.map((id) => [id, true]));
        s.apart = apart;
        store.save();
        CD.refresh();
        CD.ui.toast('자리 조건을 저장했어요. ‘자리 바꾸기’를 누르면 조건대로 섞어요.');
      },
    });
  }

  /* ---------- 교실 그리기 (화면과 인쇄가 함께 쓴다) ---------- */
  function room(cells, forPrint) {
    const s = seats();
    const teacher = s.view === 'teacher';
    const byId = {};
    store.state.students.forEach((k) => { byId[k.id] = k; });
    // 짝으로 붙이면 두 자리마다 통로를 둔다
    const colPos = (c) => (s.pair ? c + Math.floor(c / 2) : c) + 1;
    const template = [];
    for (let c = 0; c < s.cols; c++) {
      template.push('minmax(var(--desk-min, 0px), 1fr)');
      if (s.pair && c % 2 === 1 && c < s.cols - 1) template.push('var(--desk-aisle, 0.9rem)');
    }
    const grid = h('div', { class: 'seat-grid' });
    grid.style.setProperty('grid-template-columns', template.join(' '));
    for (let i = 0; i < cells.length; i++) {
      const r = Math.floor(i / s.cols);
      const c = i % s.cols;
      const vr = teacher ? s.rows - 1 - r : r;
      const vc = teacher ? s.cols - 1 - c : c;
      const k = byId[cells[i]];
      const attrs = { class: 'desk' + (k ? '' : ' is-empty') + (picked === i ? ' is-picked' : '') };
      const inner = k ? [h('span', { class: 'no num', text: String(k.no) }), h('b', { class: 'nm', text: k.name })] : [h('span', { class: 'nm', text: '빈자리' })];
      const el = forPrint
        ? h('div', attrs, inner)
        : h('button', Object.assign(attrs, { type: 'button', aria: { label: (vr + 1) + '번째 줄 ' + (vc + 1) + '번째 자리, ' + (k ? k.name : '빈자리') + (picked === i ? ', 골랐어요' : '') }, on: { click: () => press(i) } }), inner);
      el.style.setProperty('grid-row', String(vr + 1));
      el.style.setProperty('grid-column', String(colPos(vc)));
      grid.append(el);
    }
    const board = h('div', { class: 'seat-board', text: '칠판 · 교탁' });
    const attrs = { class: 'seat-room' + (teacher ? ' is-teacher' : '') };
    if (!forPrint) Object.assign(attrs, { tabindex: 0, role: 'region', aria: { label: '자리 배치표' } });
    return h('div', attrs, teacher ? [grid, board] : [board, grid]);
  }

  function printChart(cells) {
    const s = store.state;
    const area = h('section', { id: 'printArea', class: 'print-area seat-print', aria: { hidden: 'true' } },
      h('header', { class: 'pr-head' },
        h('h1', { text: (s.profile.title || '우리 반') + ' 자리 배치표' }),
        h('p', { text: [s.profile.year, (seats().view === 'teacher' ? '선생님 쪽에서 본 모습' : '학생 쪽에서 본 모습'), D.iso().replace(/-/g, '. ') + '.'].filter(Boolean).join(' · ') })),
      room(cells, true));
    const old = document.getElementById('printArea');
    if (old) old.remove();
    document.body.append(area);
    document.body.classList.add('printing');
    const done = () => { window.removeEventListener('afterprint', done); document.body.classList.remove('printing'); area.remove(); };
    window.addEventListener('afterprint', done);
    window.print();
  }

  function render(root) {
    const s = seats();
    const kids = store.students();
    if (!kids.length) {
      root.append(CD.ui.page('자리 배치', [], CD.ui.empty('학생 명단이 비어 있어요', '명단을 넣으면 교실 모양에 맞춰 자리를 정할 수 있어요.', CD.ui.btn('학생 명단 넣기', () => CD.go('students'), 'primary'))));
      return;
    }
    const cells = cleanCells();
    const seated = new Set(cells.filter(Boolean));
    const unseated = kids.filter((k) => !seated.has(k.id));
    const viewSeg = h('div', { class: 'seg', role: 'radiogroup', aria: { label: '보는 방향' } },
      [['student', '학생 쪽에서 보기'], ['teacher', '선생님 쪽에서 보기']].map(([v, l]) => h('label', null,
        h('input', { type: 'radio', name: 'seat-view', value: v, checked: s.view === v, on: { change: () => { s.view = v; store.save(); CD.refresh(); } } }),
        h('span', { text: l }))));
    const rulesCount = Object.keys(s.fixed).length + Object.keys(s.front).length + s.apart.length;
    roomView = room(cells, false);
    root.append(CD.ui.page('자리 배치', [
      CD.ui.btn('자리 바꾸기', shuffle, 'primary teacher-only'),
      CD.ui.btn('자리 조건' + (rulesCount ? ' ' + rulesCount : ''), editRules, 'teacher-only'),
      CD.ui.btn('교실 모양', editShape, 'quiet teacher-only'),
      CD.ui.btn('인쇄', () => printChart(cells), 'quiet teacher-only'),
      CD.ui.btn('크게 보기', () => CD.setBig(true), 'quiet teacher-only'),
    ],
    h('div', { class: 'tool-row teacher-only' }, viewSeg,
      h('p', { class: 'help small', text: picked !== null ? '바꿀 자리를 하나 더 누르세요. 같은 자리를 다시 누르면 취소돼요.' : '두 자리를 차례로 누르면 서로 바꿔요.' + (s.at ? ' 마지막으로 바꾼 날: ' + D.shortDate(D.iso(new Date(s.at))) : '') })),
    roomView,
    unseated.length ? h('div', { class: 'seat-wait teacher-only' },
      h('p', null, h('b', { text: '자리가 없는 학생 ' + unseated.length + '명' }), ' · 이름을 누른 다음 앉힐 자리를 누르세요.'),
      h('div', { class: 'row-btns' }, unseated.map((k) => h('button', {
        type: 'button', class: 'btn sm' + (picked && picked.sid === k.id ? ' primary' : ''), text: k.no + ' ' + k.name,
        on: { click: () => { picked = picked && picked.sid === k.id ? null : { sid: k.id }; CD.refresh(); } },
      })))) : null));
    roomView.scrollLeft = scrollLeft;
  }

  CD.modules.register({
    id: 'seats',
    title: '자리 배치',
    group: 'manage',
    order: 202,
    render,
    leave(changed) {
      if (changed) picked = null;
      scrollLeft = !changed && roomView ? roomView.scrollLeft : 0;
      roomView = null;
    },
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/budget.js ==== */
try {
/*
 * 학급운영비 — 받은 돈과 쓴 돈을 적는 장부
 * 예산(처음 받은 돈)에서 쓴 돈을 빼 남은 돈을 보여 준다. 엑셀에서 여는 CSV 파일로 내보낼 수 있다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;

  function totals(b, list) {
    const inSum = list.filter((e) => e.kind === 'in').reduce((t, e) => t + e.amount, 0);
    const outSum = list.filter((e) => e.kind === 'out').reduce((t, e) => t + e.amount, 0);
    return { inSum, outSum, left: b.base + inSum - outSum };
  }

  function entryForm(kind, entry) {
    const b = store.state.budget;
    const isIn = (entry ? entry.kind : kind) === 'in';
    CD.ui.form({
      title: entry ? '장부 고치기' : (isIn ? '받은 돈 적기' : '쓴 돈 적기'),
      submit: entry ? '저장' : '적기',
      fields: [
        { name: 'date', label: '날짜', type: 'date', value: entry ? entry.date : D.iso(), required: true },
        { name: 'amount', label: '금액 (원)', type: 'number', value: entry ? entry.amount : '', min: 0, step: 10, required: true, placeholder: '예: 24000' },
        { name: 'item', label: isIn ? '받은 곳' : '쓴 곳', value: entry ? entry.item : '', required: true, placeholder: isIn ? '예: 학급운영비 2차' : '예: 미술 활동 재료', wide: true },
        { name: 'memo', label: '메모', value: entry ? entry.memo : '', placeholder: '예: 영수증 받음', wide: true },
      ],
      extra: entry ? [{ label: '지우기', danger: true, fn: () => remove(entry) }] : [],
      onSubmit(v) {
        const amount = Math.round(Number(v.amount));
        if (!(amount > 0)) return '금액은 0보다 큰 숫자로 적어 주세요.';
        const data = { date: v.date, kind: isIn ? 'in' : 'out', item: v.item.slice(0, 60), amount, memo: (v.memo || '').slice(0, 100) };
        if (entry) Object.assign(entry, data);
        else b.entries.push(Object.assign({ id: CD.uid() }, data));
        store.save();
        CD.refresh();
      },
    });
  }

  function baseForm() {
    const b = store.state.budget;
    CD.ui.form({
      title: '예산 정하기',
      fields: [{ name: 'base', label: '올해 처음 받은 학급운영비 (원)', type: 'number', value: b.base || '', min: 0, step: 1000, placeholder: '예: 300000', hint: '나중에 더 받은 돈은 ‘받은 돈 적기’로 따로 적어요.' }],
      onSubmit(v) {
        b.base = Math.max(0, Math.round(Number(v.base) || 0));
        store.save();
        CD.refresh();
      },
    });
  }

  function remove(entry) {
    const list = store.state.budget.entries;
    const at = list.indexOf(entry);
    list.splice(at, 1);
    store.save();
    CD.refresh();
    CD.ui.toast(CD.ko.josa('‘' + entry.item + '’', '을/를') + ' 지웠어요.', { action: '되돌리기', fn: () => { list.splice(at, 0, entry); store.save(); CD.refresh(); } });
  }

  function csv(b, rows) {
    const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const lines = [['날짜', '구분', '내용', '금액', '남은 돈', '메모'].map(q).join(',')];
    lines.push([q(''), q('예산'), q('처음 받은 학급운영비'), b.base, b.base, q('')].join(','));
    rows.forEach((r) => lines.push([q(r.e.date), q(r.e.kind === 'in' ? '받음' : '씀'), q(r.e.item), (r.e.kind === 'in' ? '' : '-') + r.e.amount, r.left, q(r.e.memo)].join(',')));
    return '﻿' + lines.join('\r\n');
  }

  function render(root, ctx) {
    const b = store.state.budget;
    const all = b.entries.slice().sort((x, y) => x.date.localeCompare(y.date));
    // 남은 돈은 날짜 순서대로 쌓아서 계산한다
    let run = b.base;
    const rows = all.map((e) => { run += e.kind === 'in' ? e.amount : -e.amount; return { e, left: run }; });
    const months = Array.from(new Set(all.map((e) => e.date.slice(0, 7)))).sort().reverse();
    const month = months.includes(ctx.params[0]) ? ctx.params[0] : 'all';
    const shown = rows.filter((r) => month === 'all' || r.e.date.startsWith(month)).reverse();
    const t = totals(b, all);
    const actions = [
      CD.ui.btn('쓴 돈 적기', () => entryForm('out'), 'primary'),
      CD.ui.btn('받은 돈 적기', () => entryForm('in')),
      CD.ui.btn(b.base ? '예산 바꾸기' : '예산 정하기', baseForm, 'quiet'),
      all.length ? CD.ui.btn('엑셀 파일로 저장', () => {
        CD.download('학급운영비-' + D.iso() + '.csv', csv(b, rows), 'text/csv;charset=utf-8');
        CD.ui.toast('CSV 파일로 저장했어요. 엑셀에서 열 수 있어요.');
      }, 'quiet') : null,
    ].filter(Boolean);

    const summary = h('div', { class: 'money' },
      h('div', null, h('span', { text: '예산' + (t.inSum ? ' (받은 돈 포함)' : '') }), h('b', { text: CD.won(b.base + t.inSum) })),
      h('div', null, h('span', { text: '쓴 돈' }), h('b', { text: CD.won(t.outSum) })),
      h('div', { class: t.left < 0 ? 'low' : '' }, h('span', { text: t.left < 0 ? '모자란 돈' : '남은 돈' }), h('b', { text: CD.won(t.left) })));

    if (!all.length) {
      root.append(CD.ui.page('학급운영비', actions, summary, CD.ui.empty('아직 적은 내용이 없어요', '먼저 예산을 정하고 돈을 쓸 때마다 ‘쓴 돈 적기’로 남겨요.')));
      return;
    }
    const filter = months.length > 1 ? h('div', { class: 'seg', role: 'radiogroup', aria: { label: '달 고르기' }, style: { 'margin-bottom': '1rem' } },
      [{ v: 'all', l: '전체' }].concat(months.slice(0, 8).map((m) => ({ v: m, l: Number(m.slice(5, 7)) + '월' }))).map((o) => h('label', null,
        h('input', { type: 'radio', name: 'bm', value: o.v, checked: o.v === month, on: { change: () => CD.go('budget' + (o.v === 'all' ? '' : '/' + o.v)) } }),
        h('span', { text: o.l })))) : null;
    const table = h('table', { class: 'table' },
      h('thead', null, h('tr', null, ['날짜', '구분', '내용', '메모'].map((x) => h('th', { text: x })), h('th', { class: 'num', text: '금액' }), h('th', { class: 'num', text: '남은 돈' }), h('th', { text: '' }))),
      h('tbody', null, shown.map((r) => h('tr', null,
        h('td', { style: { 'font-variant-numeric': 'tabular-nums', 'white-space': 'nowrap' }, text: D.shortDate(r.e.date) }),
        h('td', null, h('span', { class: 'kind ' + r.e.kind, text: r.e.kind === 'in' ? '받음' : '씀' })),
        h('td', null, h('b', { text: r.e.item })),
        h('td', { class: 'muted', text: r.e.memo }),
        h('td', { class: 'num', text: (r.e.kind === 'in' ? '+' : '-') + CD.won(r.e.amount) }),
        h('td', { class: 'num', text: CD.won(r.left) }),
        h('td', { style: { 'text-align': 'right' } }, CD.ui.btn('고치기', () => entryForm(r.e.kind, r.e), 'quiet sm'))))));
    const scroller = h('div', { class: 'table-scroll', tabindex: 0, role: 'region', aria: { label: '학급운영비 내역' } }, table);
    root.append(CD.ui.page('학급운영비', actions, summary, filter, scroller));
  }

  CD.modules.register({ id: 'budget', title: '학급운영비', group: 'manage', order: 210, render });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/tasks.js ==== */
try {
/*
 * 업무 할 일 — 교사의 마감일과 반복 업무
 * 반복 업무 한 건에 돌아오는 마감일을 하나만 두고, 끝낼 때 지난 회차를 따로 남긴다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const title = '업무 할 일';
  const addSelector = '.task-add';
  const homeSelector = '.today-tasks .text-btn';
  const historySelector = '.task-history summary';
  const historyDays = 90;
  const big = () => document.body.classList.contains('big');
  let historyOpen = false;

  function dueOnOrAfter(repeat, from) {
    if (repeat.kind === 'weekly') {
      const weekday = D.WEEK.indexOf(D.weekday(from));
      const offset = Math.min(...repeat.days.map((day) => (D.WEEK.indexOf(day) - weekday + 7) % 7));
      return D.addDays(from, offset);
    }
    const date = D.parse(from);
    const setDay = () => {
      const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      date.setDate(Math.min(repeat.day, last));
    };
    setDay();
    if (D.iso(date) < from) {
      date.setMonth(date.getMonth() + 1, 1);
      setDay();
    }
    return D.iso(date);
  }

  function dueAfter(repeat, date) {
    const from = store.taskDate(D.addDays(date, 1));
    return from ? store.taskDate(dueOnOrAfter(repeat, from)) : '';
  }

  // 오늘 마감인 회차는 밀린 횟수에 넣지 않는다.
  function overdueCount(repeat, due, today) {
    if (repeat.kind === 'weekly') {
      const days = D.daysFrom(today, due);
      const weekday = D.WEEK.indexOf(D.weekday(due));
      const weeks = Math.floor(days / 7) * repeat.days.length;
      const rest = repeat.days.filter((day) => (D.WEEK.indexOf(day) - weekday + 7) % 7 < days % 7);
      return weeks + rest.length;
    }
    const first = D.parse(due);
    const now = D.parse(today);
    const months = (now.getFullYear() - first.getFullYear()) * 12 + now.getMonth() - first.getMonth();
    const thisMonth = dueOnOrAfter(repeat, today.slice(0, 8) + '01');
    return months + Number(thisMonth < today);
  }

  function save(focusAt) {
    store.save('tasks');
    CD.refresh();
    const focus = () => {
      const target = document.querySelector(focusAt) || document.querySelector(addSelector + ', ' + homeSelector);
      target?.focus({ preventScroll: true });
    };
    const dlg = document.getElementById('formDlg');
    if (dlg.open) dlg.addEventListener('close', focus, { once: true });
    else focus();
  }
  const editSelector = (id) => '[data-task-edit="' + CSS.escape(id) + '"]';
  const checkSelector = (id) => '[data-task-check="' + CSS.escape(id) + '"]';

  function undoToast(message, state, undo, focusAt, focusAction) {
    CD.ui.toast(message, {
      teacherOnly: true, action: '되돌리기', focusAction,
      fn() {
        if (big()) return;
        if (store.state !== state || !undo()) {
          CD.ui.toast('자료가 바뀌어 되돌리지 못했어요.', { teacherOnly: true });
          return;
        }
        save(focusAt);
      },
    });
  }

  function edit(task) {
    if (big()) return;
    const s = store.state;
    const repeat = task?.repeat;
    const extra = [];
    if (task) extra.push({ label: '지우기', danger: true, fn: () => remove(task, true) });
    if (repeat && task.due < D.iso()) {
      extra.push({ label: '오늘 뒤 회차로 건너뛰기', onSubmit: (v) => submitTask(v, true) });
    }

    function submitTask(v, skip = false) {
      const due = store.taskDate(v.due);
      if (v.due && !due) return '마감일을 확인해 주세요.';
      const rule = store.taskRepeat({ kind: v.repeat, days: v.taskWeekdays, day: v.monthDay });
      if (v.repeat === 'weekly' && !rule) return '반복할 요일을 하나 이상 골라 주세요.';
      if (v.repeat === 'monthly' && !rule) return '반복할 날짜를 1일부터 31일 사이에서 골라 주세요.';
      if (skip && !rule) return '반복할 요일이나 날짜를 먼저 골라 주세요.';
      const today = D.iso();
      let date = due;
      if (rule) date = skip ? dueAfter(rule, today) : store.taskDate(dueOnOrAfter(rule, due || today));
      if (rule && !date) return '반복할 날짜를 확인해 주세요.';
      if (big() || s !== store.state) return false;
      const next = { id: task?.id || CD.uid(), title: v.title.slice(0, 80), due: date, category: v.category, memo: v.memo.slice(0, 200), repeat: rule, doneAt: 0 };
      if (task) {
        const at = s.tasks.indexOf(task);
        if (at < 0) return false;
        s.tasks[at] = next;
      } else s.tasks.push(next);
      const focusAt = editSelector(next.id);
      save(focusAt);
      if (skip) {
        document.getElementById('formDlg').addEventListener('close', () => {
          if (big() || s !== store.state) return;
          undoToast('다음 마감을 ' + D.longDate(date) + '로 옮겼어요.', s, () => {
            const at = s.tasks.indexOf(next);
            if (at < 0) return false;
            s.tasks[at] = task;
            return true;
          }, focusAt, true);
        }, { once: true });
      }
    }

    CD.ui.form({
      title: task ? '할 일 고치기' : '할 일 더하기',
      submit: task ? '저장' : '더하기',
      fields: [
        { name: 'title', label: '할 일 제목', value: task?.title, required: true, maxlength: 80, wide: true },
        { name: 'due', label: '마감일', type: 'date', value: task?.due },
        { name: 'category', label: '분류', type: 'select', value: task?.category, options: [
          { value: '', label: '분류 없음' }, ...store.TASK_CATEGORIES.map((value) => ({ value, label: value })),
        ] },
        { name: 'repeat', label: '반복', type: 'select', value: repeat?.kind, wide: true, options: [
          { value: '', label: '한 번만' }, { value: 'weekly', label: '매주' }, { value: 'monthly', label: '매월' },
        ] },
        { name: 'taskWeekdays', label: '반복할 요일', type: 'checks', value: repeat?.days, wide: true, showWhen: { name: 'repeat', value: 'weekly' },
          options: store.TASK_WEEKDAYS.map((day) => ({ value: day, label: day })),
          hint: '마감일부터 가장 가까운 고른 요일이 첫 마감이에요. 마감일을 비우면 오늘부터 따져요.' },
        { name: 'monthDay', label: '반복할 날짜', type: 'number', value: repeat?.day, min: 1, max: 31, step: 1, wide: true, showWhen: { name: 'repeat', value: 'monthly' },
          hint: '마감일(비우면 오늘)부터 첫 회차를 정해요. 31일처럼 그 달에 없는 날은 말일이 마감이에요.' },
        { name: 'memo', label: '메모', value: task?.memo, maxlength: 200, wide: true },
      ],
      extra,
      onSubmit: submitTask,
    });
  }

  function complete(task, e) {
    if (big() || task.doneAt) return;
    const s = store.state;
    const list = s.tasks;
    const at = list.indexOf(task);
    if (at < 0) return;
    const button = e.currentTarget;
    const inHome = !!button.closest('.today-tasks');
    const checks = Array.from(button.closest(inHome ? '.today-tasks' : '.view-tasks').querySelectorAll('[data-task-check]'));
    const pos = checks.indexOf(button);
    const adjacent = checks[pos + 1] || checks[pos - 1];
    const due = task.repeat ? dueAfter(task.repeat, task.due) : '';
    const upcoming = due ? { ...task, due } : null;
    const done = { ...task, id: upcoming ? CD.uid() : task.id, doneAt: Date.now() };
    list[at] = upcoming || done;
    if (upcoming) list.push(done);
    let focusAt = inHome ? homeSelector : historySelector;
    if (adjacent) focusAt = checkSelector(adjacent.dataset.taskCheck);
    else if (!inHome && upcoming) focusAt = checkSelector(upcoming.id);
    save(focusAt);
    const today = D.iso();
    let message = '할 일을 끝냈어요.';
    if (due && due < today) message += ' 밀린 회차가 ' + overdueCount(task.repeat, due, today) + '번 남았어요.';
    else if (due) message += ' 다음 마감은 ' + D.longDate(due) + '이에요.';
    undoToast(message, s, () => {
      const current = list.indexOf(upcoming || done);
      const history = list.indexOf(done);
      if (current < 0 || history < 0) return false;
      list[current] = task;
      if (upcoming) list.splice(history, 1);
      return true;
    }, checkSelector(task.id), e.detail === 0);
  }

  function restore(task, e) {
    if (big()) return;
    const s = store.state;
    const at = s.tasks.indexOf(task);
    if (at < 0) return;
    const restored = { ...task, repeat: null, doneAt: 0 };
    s.tasks[at] = restored;
    save(editSelector(restored.id));
    undoToast('할 일을 되살렸어요.', s, () => {
      const current = s.tasks.indexOf(restored);
      if (current < 0) return false;
      s.tasks[current] = task;
      return true;
    }, historySelector, e.detail === 0);
  }

  function remove(task, focusAction) {
    if (big() || store.hasPendingExternal) return;
    const s = store.state;
    const at = s.tasks.indexOf(task);
    if (at < 0) return;
    s.tasks.splice(at, 1);
    save(task.doneAt ? historySelector : addSelector);
    undoToast(task.doneAt ? '끝낸 일을 지웠어요.' : '할 일을 지웠어요.', s, () => {
      if (s.tasks.includes(task)) return false;
      s.tasks.splice(at, 0, task);
      return true;
    }, task.doneAt ? historySelector : editSelector(task.id), focusAction);
  }

  function removeOld(records, e) {
    if (big() || store.hasPendingExternal) return;
    const s = store.state;
    const requested = new Set(records);
    const removed = s.tasks.filter((task) => requested.has(task));
    if (!removed.length) return;
    s.tasks = s.tasks.filter((task) => !requested.has(task));
    save(historySelector);
    undoToast(historyDays + '일 지난 기록 ' + removed.length + '개를 지웠어요.', s, () => {
      const ids = new Set(s.tasks.map((task) => task.id));
      if (removed.some((task) => ids.has(task.id))) return false;
      s.tasks = s.tasks.concat(removed);
      return true;
    }, historySelector, e.detail === 0);
  }

  const byDue = (a, b) => {
    if (!a.due || !b.due) return Number(!a.due) - Number(!b.due);
    return a.due.localeCompare(b.due);
  };
  const dueToday = (task, today) => !task.doneAt && task.due && task.due <= today;

  function taskName(task, compact) {
    const repeat = task.repeat;
    const rule = repeat && (repeat.kind === 'weekly' ? '매주 ' + repeat.days.join('·') : '매월 ' + repeat.day + '일');
    return h('span', { class: 'task-name' },
      h('span', { class: 'task-title', text: task.title }),
      !compact && task.category ? h('span', { class: 'task-category', text: task.category }) : null,
      !compact && rule ? h('span', { class: 'task-repeat', text: rule }) : null);
  }

  function activeRows(list, compact = false) {
    return h('ul', { class: 'task-list ruled', role: 'list' }, list.map((task) => {
      const check = h('button', {
        type: 'button', class: 'icon-btn task-check', data: { taskCheck: task.id },
        aria: { label: task.title + ' 끝내기' },
        on: { click: (e) => complete(task, e) },
      }, h('span', { class: 'task-box', aria: { hidden: 'true' } }));
      const date = task.due ? h('span', { class: 'task-date num' }, h('b', { text: D.dday(task.due) }),
        compact ? null : h('time', { datetime: task.due, text: D.shortDate(task.due) })) : null;
      const line = compact ? h('div', { class: 'task-line' }, taskName(task, true), date)
        : h('button', { type: 'button', class: 'task-line', data: { taskEdit: task.id }, on: { click: () => edit(task) } },
          taskName(task), date, h('span', { class: 'sr-only', text: ' 고치기' }));
      return h('li', null, check, line);
    }));
  }

  function history(list, today) {
    const cutoff = D.addDays(today, -historyDays);
    const old = list.filter((task) => D.iso(new Date(task.doneAt)) <= cutoff);
    const details = h('details', { class: 'section task-history', open: historyOpen },
      h('summary', null, CD.icon('down'), h('span', { class: 'num', text: '끝낸 일 ' + list.length + '개' })),
      h('div', { class: 'task-history-tools row-btns' },
        h('p', { class: 'help small', text: '‘지우기’로 끝낸 일을 정리해요.' +
          (list.some((task) => task.repeat) ? ' 반복 업무의 지난 회차는 한 번만 하는 일로 되살려요.' : '') }),
        CD.ui.btn(historyDays + '일 지난 끝낸 일 지우기', (e) => removeOld(old, e), 'quiet sm', { disabled: !old.length })));
    details.append(h('ul', { class: 'task-list task-history-list ruled', role: 'list' }, list.map((task) => {
      const day = D.iso(new Date(task.doneAt));
      return h('li', null, CD.icon('check', 'task-done-mark'),
        h('div', null, taskName(task), h('div', { class: 'task-history-dates num' },
          h('time', { datetime: day, text: D.shortDate(day) + ' 끝냄' }),
          task.due ? h('time', { datetime: task.due, text: D.shortDate(task.due) + ' 마감' }) : null)),
        h('div', { class: 'row-btns task-history-actions' },
          CD.ui.btn('되살리기', (e) => restore(task, e), 'quiet sm', { aria: { label: task.title + ' 되살리기' } }),
          CD.ui.btn('지우기', (e) => remove(task, e.detail === 0), 'quiet sm', { aria: { label: task.title + ' 기록 지우기' } })));
    })));
    return details;
  }

  function render(root) {
    if (big()) {
      root.append(CD.ui.page(title, [], h('p', { class: 'help', text: '교사 화면에서 볼 수 있어요.' })));
      return;
    }
    const today = D.iso();
    const sunday = D.addDays(today, (7 - D.WEEK.indexOf(D.weekday(today))) % 7);
    const groups = [[], [], [], [], []];
    const headings = ['지난 마감', '오늘', '이번 주', '나중', '날짜 없음'];
    const done = [];
    for (const task of store.state.tasks.slice().sort(byDue)) {
      if (task.doneAt) done.push(task);
      else if (!task.due) groups[4].push(task);
      else if (task.due < today) groups[0].push(task);
      else if (task.due === today) groups[1].push(task);
      else if (task.due <= sunday) groups[2].push(task);
      else groups[3].push(task);
    }
    done.sort((a, b) => b.doneAt - a.doneAt);
    const sections = groups.map((list, i) => list.length ? h('section', { class: 'section' }, h('h2', { text: headings[i] }), activeRows(list)) : null);
    const add = CD.ui.btn('할 일 더하기', () => edit(null), 'primary task-add');
    root.append(CD.ui.page(title, [add],
      sections.some(Boolean) ? sections : CD.ui.empty('남은 할 일이 없어요', '‘할 일 더하기’로 마감일이나 반복할 날을 적어 보세요.'),
      done.length ? history(done, today) : null));
  }

  function renderToday(s, today) {
    if (big() || !store.isOn('tasks')) return null;
    const list = s.tasks.filter((t) => dueToday(t, today)).sort(byDue);
    const limit = 3;
    return h('section', { class: 'section today-tasks teacher-only' },
      h('div', { class: 'section-head' }, h('h2', { text: '오늘까지 할 업무' }), h('a', { class: 'text-btn', href: '#/tasks', text: '전체 보기' })),
      list.length ? activeRows(list.slice(0, limit), true) : h('p', { class: 'ruled help small task-home-empty', text: '밀린 일과 오늘 마감인 일이 없어요.' }),
      list.length > limit ? h('p', { class: 'help small task-home-more num', text: '그 밖에 ' + (list.length - limit) + '개가 더 있어요.' }) : null);
  }

  CD.tasksToday = renderToday;
  CD.modules.register({
    id: 'tasks', title, group: 'manage', order: 215,
    badge(s) {
      const today = D.iso();
      return s.tasks.filter((t) => dueToday(t, today)).length || '';
    },
    render,
    leave(changed) {
      if (!changed) {
        historyOpen = document.querySelector('.task-history')?.open ?? historyOpen;
        return;
      }
      historyOpen = false;
      const dlg = document.getElementById('formDlg');
      if (dlg.open) dlg.close('cancel');
    },
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/events.js ==== */
try {
/*
 * 행사 — 학교와 학급 행사 안내
 * 맨 위 한 달 달력에 교사가 넣은 행사, 구글 시트의 학교 일정, 나이스 학사일정을 함께 놓는다(js/core/agenda.js).
 * 날을 고르면 오른쪽에 그날 일정이 자세히 나온다. 다가오는 행사는 D-day와 함께 오늘 화면에도 보인다.
 * 구글 시트를 연결하면 학교 일정(주간·월중 계획)을 읽어 와 학교 행사로 함께 보여 준다(js/core/school-sheet.js).
 * 시트에서 온 일정은 여기서 고치지 않고 시트에서 고친다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const SHEET_DAYS = 60; // 시트 일정은 앞으로 두 달만 목록에 보인다
  const LANES = 3; // 달력 칸마다 보일 줄 수

  function edit(ev, day) {
    const s = store.state;
    CD.ui.form({
      title: ev ? '행사 고치기' : '행사 추가',
      submit: ev ? '저장' : '추가',
      fields: [
        { name: 'title', label: '행사 이름', value: ev ? ev.title : '', required: true, placeholder: '예: 현장체험학습', wide: true },
        { name: 'date', label: '날짜', type: 'date', value: ev ? ev.date : day || D.addDays(D.iso(), 7), required: true },
        { name: 'scope', label: '구분', type: 'seg', value: ev ? ev.scope : 'school', options: [{ value: 'school', label: '학교 행사' }, { value: 'class', label: '학급 행사' }] },
        { name: 'memo', label: '메모', value: ev ? ev.memo : '', placeholder: '예: 도시락, 물, 편한 옷', wide: true },
      ],
      extra: ev ? [{ label: '지우기', danger: true, fn: () => remove(ev) }] : [],
      onSubmit(v) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return '날짜를 골라 주세요.';
        const data = { title: v.title.slice(0, 60), date: v.date, scope: v.scope === 'class' ? 'class' : 'school', memo: (v.memo || '').slice(0, 100) };
        if (ev) Object.assign(ev, data);
        else s.events.push(Object.assign({ id: CD.uid() }, data));
        store.save();
        CD.refresh();
      },
    });
  }

  function remove(ev) {
    const list = store.state.events;
    const at = list.indexOf(ev);
    list.splice(at, 1);
    store.save();
    CD.refresh();
    CD.ui.toast(CD.ko.josa('‘' + ev.title + '’', '을/를') + ' 지웠어요.', { action: '되돌리기', fn: () => { list.splice(at, 0, ev); store.save(); CD.refresh(); } });
  }

  /* ---------- 한 달 달력 ---------- */
  let view = null; // { month: 'YYYY-MM', sel: 'YYYY-MM-DD' }. 다른 화면으로 가면 지워서 다시 오면 이번 달부터

  const monthOf = (day) => day.slice(0, 7);
  const monthName = (month) => month.slice(0, 4) + '년 ' + Number(month.slice(5, 7)) + '월';
  function shiftMonth(month, n) {
    const d = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1);
    return d.getFullYear() + '-' + D.pad(d.getMonth() + 1);
  }
  /** 날짜를 n달 옮긴다. 그달에 없는 날(31일 같은)은 말일로 */
  function addMonths(day, n) {
    const month = shiftMonth(monthOf(day), n);
    const last = D.monthGrid(month + '-01').last;
    const d = month + '-' + day.slice(8);
    return d > last ? last : d;
  }

  /** 고른 날 일정 한 줄: 교사가 넣은 것은 눌러 고치고, 시트·나이스에서 온 것은 어디서 왔는지 적는다 */
  function panelRow(x) {
    const range = x.end ? D.shortDate(x.date) + ' ~ ' + D.shortDate(x.end) : '';
    if (x.src === 'own') {
      return h('li', null, h('button', { type: 'button', on: { click: () => edit(x.ev) } },
        h('span', { class: 't', text: x.title }),
        h('span', { class: 'meta', text: [x.cls === 'class' ? '학급 행사' : '학교 행사', x.memo].filter(Boolean).join(' · ') })));
    }
    const meta = x.src === 'sheet'
      ? [range, x.every ? '매주 ' + x.every + '요일' : '', x.kind || '학교 일정', x.memo]
      : [range, x.cls === 'off' ? '휴업일' : '학사일정'];
    // 어디서 왔는지는 교사에게만(크게 보기에서는 숨긴다)
    return h('li', null, h('div', { class: 'row' },
      h('span', { class: 't', text: x.title }),
      h('span', { class: 'meta' }, meta.filter(Boolean).join(' · '),
        h('span', { class: 'teacher-only', text: ' · ' + (x.src === 'sheet' ? '구글 시트' : '나이스') }))));
  }

  function calendar() {
    if (!view) { const t = D.iso(); view = { month: monthOf(t), sel: t }; }
    const title = h('h2', { class: 'cal-title num' });
    const toToday = CD.ui.btn('이번 달', () => { const t = D.iso(); view = { month: monthOf(t), sel: t }; draw(true); }, 'sm quiet');
    const body = h('div', { class: 'cal-body' });

    function move(n) {
      const t = D.iso();
      const month = shiftMonth(view.month, n);
      view = { month, sel: monthOf(t) === month ? t : month + '-01' };
      draw(false);
    }

    function dayBtn(day, list, t) {
      const sel = day === view.sel;
      const n = Number(day.slice(8));
      const aria = { pressed: String(sel), label: CD.agenda.dayLabel(day, list, t) };
      if (day === t) aria.current = 'date';
      return h('button', {
        type: 'button',
        class: CD.agenda.dayClass(day, list, t, monthOf(day) === view.month ? null : ['is-out']),
        tabindex: sel ? '0' : '-1',
        data: { day },
        aria,
        on: { click: () => { view.sel = day; draw(true); } },
      }, h('span', { class: 'cal-num num', text: n === 1 ? Number(day.slice(5, 7)) + '.' + n : String(n) }));
    }

    function panel(day, t) {
      const items = CD.agenda.between(day, day);
      const n = D.daysFrom(day, t);
      return h('div', { class: 'cal-panel' },
        h('h3', { class: 'cal-panel-head' },
          h('span', { text: D.longDate(day) }),
          h('span', { class: 'rel num', text: n === 0 ? '오늘' : n > 0 ? 'D-' + n : -n + '일 전' })),
        items.length
          ? h('ul', { class: 'items cal-list' }, items.map(panelRow))
          : h('p', { class: 'cal-none', text: '잡힌 행사가 없어요.' }),
        h('div', { class: 'row-btns teacher-only' }, CD.ui.btn('이 날에 행사 추가', () => edit(null, day), 'sm quiet')));
    }

    // 화살표는 하루·한 주, Home·End는 그 주 처음·끝, PageUp·PageDown은 한 달
    function onKey(e) {
      const btn = e.target.closest('.cal-day');
      if (!btn || e.altKey || e.ctrlKey || e.metaKey) return;
      const day = btn.dataset.day;
      const wd = D.WEEK.indexOf(D.weekday(day));
      const to = {
        ArrowLeft: D.addDays(day, -1), ArrowRight: D.addDays(day, 1), ArrowUp: D.addDays(day, -7), ArrowDown: D.addDays(day, 7),
        Home: D.addDays(day, -wd), End: D.addDays(day, 6 - wd), PageUp: addMonths(day, -1), PageDown: addMonths(day, 1),
      }[e.key];
      if (!to) return;
      e.preventDefault();
      view = { month: monthOf(to), sel: to };
      draw(true);
    }

    function draw(focusSel) {
      const t = D.iso();
      const g = D.monthGrid(view.month + '-01');
      const list = CD.agenda.between(g.start, g.end);
      const name = monthName(view.month);
      title.textContent = name;
      toToday.hidden = view.month === monthOf(t);
      const weeks = [];
      for (let d = g.start; d <= g.end; d = D.addDays(d, 7)) weeks.push([0, 1, 2, 3, 4, 5, 6].map((i) => D.addDays(d, i)));
      const grid = h('div', { class: 'cal-grid', role: 'group', aria: { label: name + ' 행사 달력, 화살표 글쇠로 날을 옮겨요' }, on: { keydown: onKey } },
        h('div', { class: 'cal-dow', aria: { hidden: 'true' } }, D.WEEK.map((w) => h('span', { text: w }))),
        weeks.map((days) => CD.agenda.week(days, list, { lanes: LANES, today: t, cell: (day) => dayBtn(day, list, t) })));
      body.replaceChildren(grid, panel(view.sel, t));
      if (focusSel) grid.querySelector('[data-day="' + view.sel + '"]')?.focus();
    }

    const sec = h('section', { class: 'section cal' },
      h('div', { class: 'cal-head' },
        title,
        h('div', { class: 'cal-nav' },
          h('button', { type: 'button', class: 'icon-btn', aria: { label: '지난달' }, on: { click: () => move(-1) } }, CD.icon('left')),
          h('button', { type: 'button', class: 'icon-btn', aria: { label: '다음 달' }, on: { click: () => move(1) } }, CD.icon('right')),
          toToday),
        h('p', { class: 'cal-key', aria: { hidden: 'true' } },
          h('span', { class: 'cal-ev is-class' }, '우리 반'),
          h('span', { class: 'cal-ev is-school' }, '학교'),
          h('span', { class: 'cal-ev is-neis' }, '학사·쉬는 날'),
          h('span', { class: 'cal-ev is-school is-span' }, '여러 날'))),
      body);
    draw(false);
    return sec;
  }

  /* ---------- 목록 ---------- */
  function ownRow(ev, past) {
    return h('li', null, h('button', { type: 'button', on: { click: () => edit(ev) } },
      h('span', { class: 't', text: ev.title }),
      h('span', { class: 'count num' }, h('b', { text: past ? D.shortDate(ev.date, false) : D.dday(ev.date) })),
      h('span', { class: 'meta', text: D.longDate(ev.date) + ' · ' + (ev.scope === 'class' ? '학급 행사' : '학교 행사') + (ev.memo ? ' · ' + ev.memo : '') })));
  }

  function sheetRow(x, today) {
    const when = D.longDate(x.date) + (x.end ? ' ~ ' + D.longDate(x.end) : '');
    return h('li', null, h('div', { class: 'row' },
      h('span', { class: 't', text: x.title }),
      h('span', { class: 'count num' }, h('b', { text: x.date < today ? '진행 중' : D.dday(x.date) })),
      h('span', { class: 'meta', text: [when, x.every ? '매주 ' + x.every + '요일' : '', x.kind || '학교 일정', x.memo, '구글 시트'].filter(Boolean).join(' · ') })));
  }

  /** 이번 주와 다음 주는 주마다, 그 뒤는 달마다 묶는다 */
  function grouped(list, today) {
    const sun = D.addDays(today, (7 - D.WEEK.indexOf(D.weekday(today))) % 7);
    const nextSun = D.addDays(sun, 7);
    const groups = [];
    list.forEach((it) => {
      const d = it.date;
      const m = Number(d.slice(5, 7)) + '월';
      const label = d <= sun ? '이번 주' : d <= nextSun ? '다음 주' : (d.slice(0, 4) === today.slice(0, 4) ? m : d.slice(0, 4) + '년 ' + m);
      let g = groups.find((x) => x.label === label);
      if (!g) { g = { label, list: [] }; groups.push(g); }
      g.list.push(it);
    });
    return groups;
  }

  function when(at) {
    const d = new Date(at);
    const day = D.iso(d);
    return (day === D.iso() ? '오늘' : D.shortDate(day)) + ' ' + D.clock(d);
  }

  /** 구글 시트 연결 상태와 단추(교사용이라 크게 보기에서는 숨긴다) */
  function sheetSection() {
    const ss = CD.schoolSheet;
    const st = ss.status();
    if (!st.url) {
      return h('section', { class: 'section teacher-only' },
        h('h2', { text: '학교 일정 (구글 시트)' }),
        h('div', { class: 'ruled', style: { 'padding-top': '0.8rem', display: 'grid', gap: '0.7rem' } },
          h('p', { class: 'help', text: '학교 일정을 구글 시트에 적고 있다면 시트 주소를 넣어 두세요. 주간·월중 일정을 읽어 와 학교 행사로 함께 보여 주고 오늘 화면의 다가오는 행사에도 띄워요.' }),
          h('div', { class: 'row-btns' }, CD.ui.btn('구글 시트 연결', ss.connect, 'primary'))));
    }
    const status = st.busy && !st.at ? '구글 시트에서 일정을 받는 중이에요.'
      : st.at ? when(st.at) + '에 일정 ' + st.total + '개를 받았어요. ' + (st.off.length ? CD.ko.josa(st.off.join('·'), '은/는') + ' 숨기고 목록에는' : '목록에는') + ' 앞으로 두 달 치만 보여 줘요.'
      : '아직 일정을 받지 못했어요.';
    return h('section', { class: 'section teacher-only' },
      h('h2', { text: '학교 일정 (구글 시트)' }),
      h('div', { class: 'ruled', style: { 'padding-top': '0.8rem', display: 'grid', gap: '0.7rem' } },
        h('p', { class: 'help', role: 'status' }, status, ' ', h('a', { class: 'text-btn', href: st.url, target: '_blank', rel: 'noopener noreferrer', text: '시트 열기' })),
        st.error ? h('p', { class: 'help small', text: st.error }) : null,
        h('div', { class: 'row-btns' },
          CD.ui.btn(st.busy ? '받는 중…' : '지금 동기화', ss.syncNow, 'primary', st.busy ? { disabled: true } : null),
          st.kinds.length > 1 ? CD.ui.btn('보여 줄 구분', ss.pickKinds, 'quiet') : null,
          CD.ui.btn('주소 바꾸기', ss.connect, 'quiet'),
          CD.ui.btn('연결 끊기', ss.forget, 'quiet')),
        h('p', { class: 'help small', text: '세 시간마다, 그리고 날이 바뀌면 저절로 다시 받아요. 시트에는 아무것도 쓰지 않아요. 시트에서 온 일정은 시트에서 고쳐 주세요.' })));
  }

  function render(root, ctx) {
    const s = store.state;
    const today = D.iso();
    // 오늘 화면 '이번 주'에서 날을 눌러 오면(#/events/2026-12-03) 그날을 고른 달력을 연다
    const want = ctx && ctx.params ? ctx.params[0] : '';
    if (want && /^\d{4}-\d{2}-\d{2}$/.test(want) && D.iso(D.parse(want)) === want) {
      view = { month: monthOf(want), sel: want };
      history.replaceState(null, '', '#/events');
    }
    const ss = CD.schoolSheet;
    if (ss) ss.ensure();
    const st = ss ? ss.status() : null;
    // 나이스 학사일정은 이번 달 첫 칸부터 받아 두므로 목록에는 끝나지 않은 것만
    const neis = CD.neis && CD.neis.on() ? (CD.neis.ensure(), CD.neis.schedule().filter((x) => (x.end || x.date) >= today)) : [];
    const own = s.events.slice().sort((a, b) => a.date.localeCompare(b.date));
    const sheet = ss ? ss.items(s.events).filter((x) => (x.end || x.date) >= today && D.daysFrom(x.date) <= SHEET_DAYS) : [];
    // 진행 중인 여러 날 일정은 오늘 자리에 둔다
    const up = own.filter((e) => D.daysFrom(e.date) >= 0).map((e) => ({ date: e.date, el: () => ownRow(e, false) }))
      .concat(sheet.map((x) => ({ date: x.date < today ? today : x.date, now: x.date < today, el: () => sheetRow(x, today) })))
      .sort((a, b) => a.date.localeCompare(b.date) || (b.now ? 1 : 0) - (a.now ? 1 : 0));
    const past = own.filter((e) => D.daysFrom(e.date) < 0).reverse().slice(0, 10);
    const actions = [
      ss ? (st.url
        ? CD.ui.btn(st.busy ? '받는 중…' : '시트 동기화', ss.syncNow, 'quiet teacher-only', st.busy ? { disabled: true } : null)
        : CD.ui.btn('구글 시트 연결', ss.connect, 'quiet teacher-only')) : null,
      CD.ui.btn('행사 추가', () => edit(null), 'primary teacher-only'),
    ].filter(Boolean);
    const neisSec = CD.neis && CD.neis.on() ? h('section', { class: 'section' },
      h('h2', { text: '학사일정 (나이스)' }),
      neis.length ? h('ul', { class: 'items' }, neis.map((x) => h('li', null, h('div', { class: 'row' },
        h('span', { class: 't', text: x.name }),
        h('span', { class: 'count num' }, h('b', { text: x.date < today ? '진행 중' : D.dday(x.date) })),
        h('span', { class: 'meta', text: D.longDate(x.date) + (x.end && x.end !== x.date ? ' ~ ' + D.longDate(x.end) : '') + (x.off ? ' · 휴업일' : '') })))))
        : CD.ui.empty(CD.neis.loading() ? '학사일정을 받아 오는 중이에요' : '앞으로 8주 안의 학사일정이 없어요'),
      h('p', { class: 'help small', style: { 'margin-top': '0.6rem' }, text: '나이스 교육정보 개방 포털에서 받아 와요. 오늘 화면의 다가오는 행사에도 ‘학사’로 함께 보여요.' })) : null;
    const upSec = h('section', { class: 'section' },
      h('h2', { text: '다가오는 행사' }),
      up.length
        ? grouped(up, today).map((g) => h('div', { class: 'ev-group' }, h('h3', { text: g.label }), h('ul', { class: 'items' }, g.list.map((it) => it.el()))))
        : own.length || (st && st.url)
          ? CD.ui.empty('다가오는 행사가 없어요')
          : CD.ui.empty('등록된 행사가 없어요', '학교 행사와 학급 행사를 넣으면 달력에 놓이고 오늘 화면에 D-day로 보여요.', CD.ui.btn('행사 추가', () => edit(null), 'primary teacher-only')));
    root.append(CD.ui.page('행사', actions,
      calendar(),
      upSec,
      neisSec,
      ss ? sheetSection() : null,
      past.length ? h('section', { class: 'section' }, h('h2', { text: '지난 행사' }), h('ul', { class: 'items' }, past.map((e) => ownRow(e, true)))) : null));
  }

  CD.modules.register({
    id: 'events',
    title: '행사',
    group: 'manage',
    order: 220,
    badge(s) {
      const near = (d) => { const n = D.daysFrom(d); return n >= 0 && n <= 7; };
      const sheet = CD.schoolSheet ? CD.schoolSheet.items(s.events).filter((x) => near(x.date)).length : 0;
      return (s.events.filter((e) => near(e.date)).length + sheet) || '';
    },
    render,
    leave(changed) { if (changed) view = null; },
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/links.js ==== */
try {
/*
 * 학습 사이트 — 자주 가는 사이트 모음
 * 누르면 새 탭에서 열린다. 앞쪽 여섯 개는 오늘 화면에도 단추로 보인다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const store = CD.store;

  function host(url) {
    try { return new URL(url).host.replace(/^www\./, ''); } catch (e) { return url; }
  }

  function edit(link) {
    const s = store.state;
    CD.ui.form({
      title: link ? '사이트 고치기' : '사이트 추가',
      submit: link ? '저장' : '추가',
      fields: [
        { name: 'title', label: '이름', value: link ? link.title : '', required: true, placeholder: '예: e학습터' },
        { name: 'url', label: '주소', type: 'url', value: link ? link.url : 'https://', required: true, placeholder: 'https://' },
        { name: 'memo', label: '한 줄 설명', value: link ? link.memo : '', placeholder: '예: 온라인 학습방', wide: true },
        link ? { name: 'pos', label: '순서', type: 'seg', value: 'stay', options: [{ value: 'stay', label: '그대로' }, { value: 'top', label: '맨 앞으로' }] } : null,
      ].filter(Boolean),
      extra: link ? [{ label: '지우기', danger: true, fn: () => remove(link) }] : [],
      onSubmit(v) {
        let url = String(v.url || '').trim();
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
        try { new URL(url); } catch (e) { return '주소를 읽지 못했어요. https://로 시작하는 주소를 넣어 주세요.'; }
        const data = { title: v.title.slice(0, 40), url: url.slice(0, 500), memo: (v.memo || '').slice(0, 60) };
        if (link) {
          Object.assign(link, data);
          if (v.pos === 'top') { s.links.splice(s.links.indexOf(link), 1); s.links.unshift(link); }
        } else s.links.push(Object.assign({ id: CD.uid() }, data));
        store.save();
        CD.refresh();
      },
    });
  }

  function remove(link) {
    const list = store.state.links;
    const at = list.indexOf(link);
    list.splice(at, 1);
    store.save();
    CD.refresh();
    CD.ui.toast(CD.ko.josa('‘' + link.title + '’', '을/를') + ' 지웠어요.', { action: '되돌리기', fn: () => { list.splice(at, 0, link); store.save(); CD.refresh(); } });
  }

  function render(root) {
    const s = store.state;
    const add = CD.ui.btn('사이트 추가', () => edit(null), 'primary');
    if (!s.links.length) {
      root.append(CD.ui.page('학습 사이트', [add], CD.ui.empty('모아 둔 사이트가 없어요', '수업에 자주 여는 사이트를 넣어 두면 한 번에 열 수 있어요.', CD.ui.btn('사이트 추가', () => edit(null), 'primary'))));
      return;
    }
    root.append(CD.ui.page('학습 사이트', [add],
      h('ul', { class: 'links' }, s.links.map((l) => h('li', null,
        h('a', { class: 'go', href: l.url, target: '_blank', rel: 'noopener' },
          h('span', { class: 'lt' }, l.title, CD.icon('open')),
          h('span', { class: 'lu', text: (l.memo ? l.memo + ' · ' : '') + host(l.url) })),
        h('span', { class: 'row-btns' }, CD.ui.btn('QR', () => CD.showQr(l.url, l.title), 'quiet sm'), CD.ui.btn('고치기', () => edit(l), 'quiet sm')))))));
  }

  CD.modules.register({ id: 'links', title: '학습 사이트', group: 'manage', order: 230, render });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/data/quiz-bank.js ==== */
try {
/*
 * 게임의 '준비된 묶음' — 초등 3~4학년 수준의 초성 퀴즈 낱말과 OX 문제
 * 교사가 초성 퀴즈·OX 퀴즈 화면의 '준비된 묶음'에서 골라 자기 묶음으로 넣는다.
 * 넣은 뒤에는 보통 묶음과 같아서 고치거나 지울 수 있다. 여기 있는 원본은 바뀌지 않는다.
 * OX 문제는 O(문장, 설명) / X(문장, 설명)으로 적는다. 문장은 120자, 설명은 160자까지.
 */
(function (CD) {
  'use strict';

  const O = (q, why) => ({ q, a: true, why: why || '' });
  const X = (q, why) => ({ q, a: false, why: why || '' });

  CD.quizBank = {
    chosung: [
      {
        title: '과학 낱말',
        words: ['자석', '나침반', '곤충', '애벌레', '번데기', '화석', '지층', '마그마', '지진', '그림자',
          '거울', '수증기', '얼음', '공기', '액체', '돋보기', '소리', '씨앗', '떡잎', '보름달'],
      },
      {
        title: '사회 낱말',
        words: ['고장', '지도', '방위표', '축척', '등고선', '기호', '범례', '문화유산', '공공 기관', '소방서',
          '경찰서', '보건소', '촌락', '도시', '시장', '생산', '소비', '교통수단', '봉수', '주민 회의'],
      },
      {
        title: '수학 낱말',
        words: ['덧셈', '뺄셈', '곱셈', '나눗셈', '분수', '소수', '분모', '분자', '직각', '선분',
          '반직선', '예각', '둔각', '삼각형', '지름', '반지름', '평행선', '사다리꼴', '마름모', '막대그래프'],
      },
      {
        title: '속담',
        words: ['누워서 떡 먹기', '티끌 모아 태산', '우물 안 개구리', '그림의 떡', '식은 죽 먹기', '꿩 먹고 알 먹기',
          '소 잃고 외양간 고친다', '등잔 밑이 어둡다', '백지장도 맞들면 낫다', '발 없는 말이 천 리 간다',
          '세 살 버릇 여든까지 간다', '천 리 길도 한 걸음부터', '원숭이도 나무에서 떨어진다', '돌다리도 두들겨 보고 건너라',
          '가는 말이 고와야 오는 말이 곱다', '고래 싸움에 새우 등 터진다', '콩 심은 데 콩 난다', '하룻강아지 범 무서운 줄 모른다'],
      },
      {
        title: '동물',
        words: ['다람쥐', '고슴도치', '너구리', '두더지', '거북이', '코끼리', '기린', '하마', '펭귄', '돌고래',
          '상어', '문어', '오징어', '부엉이', '독수리', '개구리', '달팽이', '사슴벌레', '무당벌레', '잠자리'],
      },
      {
        title: '명절과 민속놀이',
        words: ['설날', '추석', '단오', '동지', '정월 대보름', '한복', '한옥', '떡국', '송편', '팥죽',
          '윷놀이', '제기차기', '연날리기', '팽이치기', '강강술래', '씨름', '널뛰기', '그네뛰기', '투호', '비석치기'],
      },
    ],

    ox: [
      {
        title: '과학',
        items: [
          O('자석은 철로 된 물체를 끌어당긴다.', '클립이나 철못처럼 철이 든 물체가 자석에 붙어요.'),
          X('자석은 모든 금속을 끌어당긴다.', '알루미늄 캔처럼 자석에 붙지 않는 금속도 있어요.'),
          O('나침반 바늘의 N극은 북쪽을 가리킨다.', '나침반 바늘도 자석이라서 N극이 북쪽을 가리켜요.'),
          O('곤충은 다리가 6개이다.', '곤충의 몸은 머리, 가슴, 배로 나뉘고 가슴에 다리가 세 쌍 붙어 있어요.'),
          X('거미는 곤충이다.', '거미는 다리가 8개이고 몸이 두 부분으로 나뉘어서 곤충이 아니에요.'),
          O('배추흰나비는 알, 애벌레, 번데기, 어른벌레 순서로 자란다.', '번데기 단계를 거치는 것을 완전 탈바꿈이라고 해요.'),
          X('잠자리는 번데기 단계를 거쳐 어른벌레가 된다.', '잠자리는 번데기 없이 알, 애벌레, 어른벌레 순서로 자라요.'),
          O('물이 얼면 부피가 늘어난다.', '그래서 물을 가득 채운 유리병을 얼리면 병이 깨질 수 있어요.'),
          X('물이 얼음이 되면 무게가 줄어든다.', '물이 얼어도 무게는 그대로예요. 부피만 늘어나요.'),
          O('차가운 컵 겉면에 맺히는 물방울은 공기 중의 수증기가 변한 것이다.', '수증기가 차가운 곳에 닿아 물로 변하는 것을 응결이라고 해요.'),
          X('달은 스스로 빛을 낸다.', '달은 햇빛을 받아서 밝게 보여요.'),
          O('화석은 옛날에 살았던 생물의 몸이나 흔적이 돌에 남은 것이다.', '화석을 보면 옛날 생물의 모습과 그때의 환경을 짐작할 수 있어요.'),
          X('화산이 분출할 때는 고체 물질만 나온다.', '화산 가스 같은 기체, 용암 같은 액체, 화산재 같은 고체가 함께 나와요.'),
          O('소리는 물체가 떨려서 난다.', '소리가 나는 물체에 손을 대 보면 떨림을 느낄 수 있어요.'),
          X('소리는 물속에서는 전달되지 않는다.', '소리는 물속에서도 전달되고 철 같은 고체를 통해서도 전달돼요.'),
          O('그림자는 빛이 물체에 막혀서 생긴다.', '빛은 곧게 나아가므로 물체에 막힌 뒤쪽에 그림자가 생겨요.'),
        ],
      },
      {
        title: '사회',
        items: [
          O('지도에 방위표가 없으면 지도의 위쪽이 북쪽이다.', '방위표가 없을 때는 위쪽을 북쪽으로 봐요.'),
          O('축척은 실제 거리를 지도에 줄여서 나타낸 정도이다.', '축척을 보면 지도 위의 거리로 실제 거리를 알 수 있어요.'),
          O('지도에서 기호의 뜻은 범례를 보면 알 수 있다.', '범례는 지도에 쓰인 기호와 그 뜻을 모아 둔 표예요.'),
          O('등고선의 간격이 좁은 곳은 땅의 경사가 급하다.', '등고선 간격이 넓은 곳은 경사가 완만해요.'),
          X('지도에서 높은 산은 파란색으로 나타낸다.', '파란색은 주로 바다나 강을 나타내고 높은 땅은 갈색으로 나타내요.'),
          O('소방서는 불을 끄고 위험에 빠진 사람을 구하는 공공 기관이다.', '아프거나 다친 사람을 병원으로 옮기는 일도 해요.'),
          X('공공 기관은 개인이 돈을 벌려고 세운 곳이다.', '공공 기관은 주민 모두를 위해 나라나 지방 자치 단체가 세우거나 관리해요.'),
          O('촌락에는 농촌, 어촌, 산지촌이 있다.', '주로 하는 일과 자연환경에 따라 나눠요.'),
          X('도시는 촌락보다 사는 사람이 적다.', '도시에는 사람이 많이 모여 살고 건물과 교통 시설이 많아요.'),
          X('버스와 지하철은 소식을 전하는 통신 수단이다.', '버스와 지하철은 사람을 실어 나르는 교통수단이에요.'),
          O('옛날에는 봉수로 위급한 소식을 전했다.', '봉수는 낮에는 연기, 밤에는 불빛으로 소식을 알렸어요.'),
          O('필요한 물건을 만들거나 서비스를 제공하는 일을 생산이라고 한다.', '농사를 짓거나 물건을 만들거나 손님의 머리를 잘라 주는 일이 모두 생산이에요.'),
          X('물건을 사서 쓰는 일을 생산이라고 한다.', '물건이나 서비스를 사서 쓰는 일은 소비예요.'),
          O('우리나라의 국경일은 3·1절, 제헌절, 광복절, 개천절, 한글날이다.', '국경일에는 집집마다 태극기를 달아요.'),
          X('한글날은 10월 3일이다.', '10월 3일은 개천절이에요. 한글날은 10월 9일이에요.'),
          O('주민 회의는 지역의 문제를 함께 해결하려고 주민이 참여하는 방법이다.', '주민 투표나 공청회에 참여하는 방법도 있어요.'),
        ],
      },
      {
        title: '수학',
        items: [
          O('1m는 100cm이다.'),
          X('1km는 100m이다.', '1km는 1000m예요.'),
          O('1L는 1000mL이다.'),
          X('1kg은 100g이다.', '1kg은 1000g이에요.'),
          O('1분 30초는 90초이다.', '1분은 60초라서 60초와 30초를 더하면 90초예요.'),
          O('직각은 90도이다.'),
          X('둔각은 직각보다 작은 각이다.', '직각보다 작은 각은 예각이에요. 둔각은 직각보다 크고 180도보다 작아요.'),
          O('삼각형의 세 각의 크기를 모두 더하면 180도이다.'),
          O('사각형의 네 각의 크기를 모두 더하면 360도이다.'),
          X('원의 지름은 반지름의 3배이다.', '지름은 반지름의 2배예요.'),
          O('정사각형은 직사각형이라고 할 수 있다.', '정사각형도 네 각이 모두 직각이라서 직사각형이에요.'),
          X('직사각형은 모두 정사각형이다.', '네 변의 길이가 모두 같아야 정사각형이에요.'),
          O('2분의 1은 4분의 1보다 크다.', '같은 크기를 둘로 나눈 한 조각이 넷으로 나눈 한 조각보다 커요.'),
          X('0.5는 0.45보다 작다.', '0.5는 0.50과 같아서 0.45보다 커요.'),
          O('평행사변형은 마주 보는 두 쌍의 변이 서로 평행하다.'),
          X('300 × 4는 120이다.', '300 × 4는 1200이에요.'),
        ],
      },
      {
        title: '우리말',
        items: [
          O('‘할머니께서 진지를 잡수신다’는 높임 표현을 바르게 썼다.', '‘께서’, ‘진지’, ‘잡수시다’가 모두 높임말이에요.'),
          X('‘선생님, 이것 좀 봐’는 높임 표현을 바르게 썼다.', '선생님께는 ‘이것 좀 보세요’처럼 높여서 말해요.'),
          O('‘며칠’이 바른 말이고 ‘몇일’은 틀린 말이다.', '날짜를 물을 때는 언제나 ‘며칠’이라고 써요.'),
          X('‘어의없다’가 바른 말이다.', '‘어이없다’가 바른 말이에요.'),
          O('‘깨끗이’는 바르게 쓴 말이다.', '‘깨끗히’로 쓰지 않아요.'),
          X('‘일부로’가 바른 말이다.', '알면서 일부러 그랬다고 할 때는 ‘일부러’라고 써요.'),
          X('‘가르치다’와 ‘가리키다’는 뜻이 같다.', '지식을 알려 줄 때는 ‘가르치다’, 손가락으로 짚어 보일 때는 ‘가리키다’를 써요.'),
          O('‘금세’는 ‘금시에’가 줄어든 말이다.', '그래서 ‘금새’로 쓰지 않고 ‘금세’로 써요.'),
          O('국어사전에서 ‘먹었다’를 찾으려면 ‘먹다’를 찾는다.', '모양이 바뀌는 낱말은 기본형으로 찾아요.'),
          X('문제의 답을 알아맞힐 때는 ‘정답을 맞추다’라고 쓴다.', '정답은 ‘맞히다’라고 써요. ‘맞추다’는 조각을 제자리에 맞게 붙일 때 써요.'),
          O('‘티끌 모아 태산’은 작은 것도 모이면 큰 것이 된다는 뜻의 속담이다.'),
          X('‘누워서 떡 먹기’는 아주 어려운 일을 뜻하는 속담이다.', '하기가 아주 쉬운 일을 뜻해요.'),
          O('‘깡충깡충’은 모양을 흉내 내는 말이다.', '‘멍멍’처럼 소리를 흉내 내는 말도 있어요.'),
          X('‘안 돼’를 ‘안 되’로 써도 된다.', '‘돼’는 ‘되어’가 줄어든 말이라서 ‘안 돼’로 써요.'),
        ],
      },
      {
        title: '안전한 생활',
        items: [
          O('횡단보도에서는 초록불이 켜져도 좌우를 살핀 뒤에 건넌다.', '차가 완전히 멈췄는지 확인하고 건너요.'),
          X('불이 나면 엘리베이터를 타고 빨리 내려간다.', '불이 나면 전기가 끊길 수 있어서 계단으로 대피해요.'),
          O('불이 나서 연기가 날 때는 젖은 수건으로 코와 입을 막고 몸을 낮춰 대피한다.', '연기는 위로 올라가서 바닥 가까이에 맑은 공기가 남아 있어요.'),
          O('지진으로 흔들릴 때는 탁자 아래로 들어가 머리를 보호한다.', '흔들림이 멈추면 운동장처럼 넓은 곳으로 대피해요.'),
          O('119는 불이 나거나 크게 다쳤을 때 거는 번호이다.', '범죄를 신고할 때는 112에 걸어요.'),
          X('모르는 사람이 길을 알려 달라며 같이 가자고 하면 따라간다.', '모르는 사람은 따라가지 않고 주변 어른에게 알려요.'),
          O('자전거를 탈 때는 안전모를 쓴다.'),
          X('에스컬레이터에서는 손잡이를 잡지 않고 걸어 다녀도 된다.', '손잡이를 잡고 노란 선 안쪽에 서서 타요.'),
          X('물놀이를 할 때는 준비 운동을 하지 않아도 된다.', '물에 들어가기 전에 준비 운동을 하면 다리에 쥐가 나는 것을 막을 수 있어요.'),
          O('손은 비누로 30초 넘게 씻는 것이 좋다.', '손가락 사이와 손톱 밑까지 꼼꼼히 씻어요.'),
          O('인터넷에 내 이름, 주소, 전화번호 같은 개인 정보를 함부로 올리지 않는다.'),
          X('친구 사진은 허락 없이 인터넷에 올려도 된다.', '다른 사람의 사진을 올릴 때는 꼭 허락을 받아요.'),
          X('자동차 뒷자리에 앉을 때는 안전띠를 매지 않아도 된다.', '자동차의 모든 자리에서 안전띠를 매야 해요.'),
          O('밤에 길을 걸을 때 밝은 색 옷을 입으면 운전자 눈에 잘 띈다.'),
        ],
      },
    ],
  };
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/games.js ==== */
try {
/*
 * 학급 대시보드 — 게임
 * 교실 TV에 띄워 반 전체가 함께 하는 게임 넷: 초성 퀴즈, 업다운 숫자 맞히기, 10초 멈추기, OX 퀴즈.
 * 주소는 #/games(목록)와 #/games/chosung · updown · ten · ox.
 * 다른 파일(games-more.js)이 CD.gamesKit.add({ id, title, desc, run(root) })로 게임을 더 붙인다.
 * 낱말·문제 묶음, 숫자 범위, 목표 시간은 저장한다. 10초 멈추기 기록은 이 창을 닫으면 사라진다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const ui = CD.ui;
  const store = CD.store;

  const GAMES = [
    { id: 'chosung', title: '초성 퀴즈', desc: '낱말의 첫소리만 보고 무슨 낱말인지 맞혀요.' },
    { id: 'updown', title: '업다운 숫자 맞히기', desc: '숨은 숫자를 맞혀요. 부른 숫자보다 큰지 작은지 알려 줘요.' },
    { id: 'ten', title: '10초 멈추기', desc: '숫자가 숨은 뒤에도 속으로 세어서 정한 시간에 딱 맞춰 멈춰요.' },
    { id: 'ox', title: 'OX 퀴즈', desc: '문장을 읽고 맞으면 O, 틀리면 X를 골라요.' },
  ];
  const EXTRA = []; // games-more.js 같은 파일이 붙인 게임

  /* ---------- 떠날 때 치울 것 ----------
   * 문서에 붙인 키 듣기, requestAnimationFrame 같은 것을 여기 모아 두고 leave()에서 한꺼번에 푼다. */
  let cleanups = [];
  function onCleanup(fn) { cleanups.push(fn); }
  function cleanup() {
    const list = cleanups;
    cleanups = [];
    list.forEach((fn) => { try { fn(); } catch (e) { /* 이미 치웠음 */ } });
  }
  /** 이 화면이 아직 떠 있는지. 늦게 도는 일(창이 닫힌 뒤, 되돌리기)이 떠난 화면을 다시 그리지 않게 한다. */
  function lifetime() {
    const life = { on: true };
    onCleanup(() => { life.on = false; });
    return life;
  }

  /* ---------- 마지막으로 쓴 손: 마우스·터치(pointer)인지 키보드(key)인지 ----------
   * 마우스나 터치로 누른 단추에는 초점을 남기지 않는다. 그래야 다음에 친 스페이스·Enter가
   * 방금 누른 단추를 또 누르지 않고 게임 단축키로 간다. 키보드로 다니는 사람의 초점은 그대로 지킨다. */
  let modality = 'pointer';
  function watchHands(root) {
    const onPointer = () => { modality = 'pointer'; CD.sound.unlock(); };
    const onKey = () => { modality = 'key'; CD.sound.unlock(); };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    const drop = (el) => setTimeout(() => { if (document.activeElement === el) el.blur(); }, 0);
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      if (b && modality === 'pointer') drop(b);
    });
    root.addEventListener('change', (e) => {
      const t = e.target;
      if (modality === 'pointer' && t && (t.type === 'radio' || t.tagName === 'SELECT')) drop(t);
    });
    // 마우스로 창을 닫으면 창을 연 단추로 초점이 돌아온다. 그 초점도 내려놓는다.
    const dialogs = ['formDlg', 'confirmDlg'].map((id) => document.getElementById(id)).filter(Boolean);
    const onClose = () => {
      const a = document.activeElement;
      if (modality === 'pointer' && a && root.contains(a) && a.matches('button, input, select')) a.blur();
    };
    dialogs.forEach((d) => d.addEventListener('close', onClose));
    onCleanup(() => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
      dialogs.forEach((d) => d.removeEventListener('close', onClose));
    });
  }

  /* ---------- 키보드 단축키 ----------
   * 글을 쓰는 칸(입력칸·글상자·고르기 칸)에 초점이 있거나 창이 열려 있으면 듣지 않는다.
   * 키보드 초점을 받은 단추 위에서 친 Enter·스페이스는 그 단추가 스스로 눌리게 둔다. */
  const isSpace = (e) => e.key === ' ' || e.key === 'Spacebar';
  function listenKeys(handler) {
    const fn = (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      if (document.querySelector('dialog[open]')) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t && t.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      if ((e.key === 'Enter' || isSpace(e)) && t && t.closest('button, a[href], summary, [role="button"]')) return;
      handler(e);
    };
    document.addEventListener('keydown', fn);
    onCleanup(() => document.removeEventListener('keydown', fn));
  }

  /* ---------- 초점 지키기 ---------- */
  /** 키보드로 다니면 to로 초점을 옮기고, 마우스로 다니면 from의 초점을 내려놓는다. */
  function moveFocus(to, from) {
    if (modality === 'key' && to && !to.disabled && !to.closest('[hidden]')) to.focus();
    else if (from && from.blur) from.blur();
  }
  /** 단추를 잠그기 전에, 그 단추에 초점이 있으면 fallback으로 옮긴다(잠긴 단추에 초점이 갇히지 않게). */
  function setOff(btn, off, fallback) {
    if (!btn) return;
    if (off && document.activeElement === btn) moveFocus(fallback, btn);
    btn.disabled = !!off;
  }
  /** 다시 그리기 전에 초점이 있던 자리(data-fk)를 기억한다. 화면 밖이면 null. */
  function focusKey(root) {
    const a = document.activeElement;
    if (!a || a === document.body || !root.contains(a)) return null;
    return a.getAttribute('data-fk') || '';
  }
  /** 다시 그린 뒤, 키보드로 다니는 사람에게 같은 자리(없으면 쪽 제목)의 초점을 돌려준다. */
  function giveFocusBack(root, key) {
    if (key == null || modality !== 'key') return;
    const el = key ? root.querySelector('[data-fk="' + CSS.escape(key) + '"]') : null;
    const target = el && !el.disabled && !el.closest('[hidden]') ? el : root.querySelector('h1');
    if (!target) return;
    if (target.tagName === 'H1') target.tabIndex = -1;
    target.focus();
  }

  /* ---------- 작은 부품 ---------- */
  function backBtn() {
    return ui.btn([CD.icon('left'), '게임 목록'], () => CD.go('games'), 'quiet', { data: { fk: 'back' } });
  }

  /**
   * 고르기 칸: seg면 한 줄 단추(.seg), 아니면 펼침 목록(<select>).
   * o: { name, label, options: [{ value, label }], value, onPick(value), seg }
   * 펼침 목록은 label로 감싸 글자 폭만큼만 차지하게 하고, 이름표는 화면 읽기 프로그램에만 준다.
   */
  function chooser(o) {
    if (o.seg) {
      return h('div', { class: 'seg', role: 'radiogroup', aria: { label: o.label } }, o.options.map((op) => h('label', null,
        h('input', {
          type: 'radio', name: o.name, value: String(op.value), checked: String(op.value) === String(o.value),
          data: { fk: o.name + '-' + op.value },
          on: { change: (e) => { if (e.target.checked) o.onPick(op.value); } },
        }),
        h('span', { text: op.label }))));
    }
    const sel = h('select', {
      name: o.name, data: { fk: o.name },
      on: { change: () => { const op = o.options.find((x) => String(x.value) === sel.value); if (op) o.onPick(op.value); } },
    }, o.options.map((op) => h('option', { value: String(op.value), text: op.label })));
    sel.value = String(o.value);
    return h('label', null, h('span', { class: 'sr-only', text: o.label }), sel);
  }

  /** 1/100초 단위 정수를 "10.23"처럼 */
  function secs(cs) {
    const s = String(Math.max(0, Math.round(cs))).padStart(3, '0');
    return s.slice(0, -2) + '.' + s.slice(-2);
  }
  /** 긴 글을 알림에 넣을 만큼만 자른다 */
  const clip = (s, n) => (s.length > n ? s.slice(0, n) + '…' : s);

  /* ---------- 게임 목록 ---------- */
  function renderList(root) {
    root.append(ui.page('게임', [],
      h('div', { class: 'section' },
        h('p', { class: 'help', text: '교실 TV에 띄우고 반 전체가 함께 해요. 크게 보기로 보면 더 잘 보여요.' })),
      h('ul', { class: 'game-list' }, GAMES.concat(EXTRA).map((g) => h('li', null,
        h('a', { href: '#/games/' + g.id }, h('b', { text: g.title }), h('span', { text: g.desc })))))));
  }

  /* ---------- OX 문제 글 읽기 ----------
   * 한 줄에 한 문제: "O 문장" 또는 "X 문장", 뒤에 " // 설명"을 붙일 수 있다.
   * ○·o·x·× 같은 표시와 "O. 문장", "(X) 문장", "1. O 문장", 끝에 붙인 "문장 X"도 받아 준다. */
  const O_MARKS = 'OoＯｏ○◯〇';
  const X_MARKS = 'XxＸｘ×✕✖✗✘';
  const MARK = '[' + O_MARKS + X_MARKS + ']';
  const NUM = '(?:\\d{1,3}\\s*[.)]\\s*)?';
  const OX_HEAD = new RegExp('^' + NUM + '[(\\[]?\\s*(' + MARK + ')\\s*[)\\]]?(?:\\s*[.:：,]\\s*|\\s+)(.+)$', 'u');
  const OX_TAIL = new RegExp('^' + NUM + '(.*?\\S)\\s*(?:[(\\[]\\s*(' + MARK + ')\\s*[)\\]]|[:：=→\\-–—]\\s*(' + MARK + ')|\\s(' + MARK + '))\\.?$', 'u');

  /** 설명 떼기: 처음 나오는 //에서 자른다(https:// 같은 주소의 //는 건너뛴다). */
  function splitWhy(line) {
    let i = line.indexOf('//');
    while (i > 0 && line[i - 1] === ':') i = line.indexOf('//', i + 2);
    if (i < 0) return { body: line, why: '' };
    return { body: line.slice(0, i).trim(), why: line.slice(i + 2).trim() };
  }
  /** 한 줄을 { q, a, why }로. O나 X 표시가 없으면 null. */
  function parseOxLine(line) {
    const { body, why } = splitWhy(line);
    let mark = '';
    let q = '';
    let m = OX_HEAD.exec(body);
    if (m) { mark = m[1]; q = m[2]; } else {
      m = OX_TAIL.exec(body);
      if (m) { q = m[1]; mark = m[2] || m[3] || m[4]; }
    }
    q = q.replace(/\s+/g, ' ').trim();
    if (!mark || !q) return null;
    return { q, a: O_MARKS.includes(mark), why: why.replace(/\s+/g, ' ') };
  }
  /** "3, 7번째 줄", 많으면 "1, 2, … 8번째 줄 등 12줄" */
  function lineNumbers(nums) {
    const shown = nums.slice(0, 8).join(', ');
    return nums.length > 8 ? shown + '번째 줄 등 ' + nums.length + '줄' : shown + '번째 줄';
  }
  /** 글상자 글 → 문제 목록. 고칠 곳이 있으면 입력 창에 띄울 안내 문장을 돌려준다. */
  function parseOx(text) {
    const items = [];
    const bad = [];
    const long = [];
    String(text || '').split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      if (!line) return;
      const it = parseOxLine(line);
      if (!it) bad.push(i + 1);
      else if (it.q.length > 120 || it.why.length > 160) long.push(i + 1);
      else items.push(it);
    });
    if (bad.length) return lineNumbers(bad) + '에 O나 X 표시가 없어요. 줄 맨 앞에 O 또는 X를 쓰고 한 칸 띄어 주세요.';
    if (long.length) return lineNumbers(long) + '이 너무 길어요. 문제는 120자, 설명은 160자까지 쓸 수 있어요.';
    if (!items.length) return '문제를 한 줄 이상 써 주세요.';
    if (items.length > 200) return '한 묶음에 문제를 200개까지 넣을 수 있어요. 지금은 ' + items.length + '개예요.';
    return items;
  }
  /** 고치기 창에 다시 채울 글 */
  function oxText(items) {
    return items.map((it) => (it.a ? 'O ' : 'X ') + it.q + (it.why ? ' // ' + it.why : '')).join('\n');
  }

  /** 초성 퀴즈 낱말 목록 확인 */
  function parseWords(words) {
    const list = (words || []).map((w) => w.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const long = list.find((w) => w.length > 20);
    if (long) return '‘' + clip(long, 12) + '’ 낱말이 너무 길어요. 낱말은 20자까지 쓸 수 있어요.';
    if (!list.length) return '낱말을 한 줄 이상 써 주세요.';
    if (list.length > 200) return '한 묶음에 낱말을 200개까지 넣을 수 있어요. 지금은 ' + list.length + '개예요.';
    return list;
  }
  const firstChar = (word) => Array.from(word)[0] || '';

  /* ---------- 초성 퀴즈와 OX 퀴즈: 같은 틀에 보여 주는 법만 다르다 ---------- */
  const QUIZ = {
    chosung: {
      title: '초성 퀴즈',
      noun: '낱말',
      pickLabel: '낱말 묶음 고르기',
      keysHelp: '키보드: Enter나 오른쪽 화살표는 다음 문제, 왼쪽 화살표는 이전 문제, 스페이스 바는 정답 보기예요.',
      noSetTitle: '낱말 묶음이 없어요',
      noSetText: '3~4학년 수준의 준비된 낱말 묶음을 고르거나 직접 만들어 주세요.',
      bankTitle: '준비된 낱말 묶음',
      addLabel: '낱말 묶음 추가',
      noItemTitle: '이 묶음에 낱말이 없어요',
      noItemText: '낱말을 넣으면 바로 시작할 수 있어요.',
      fillLabel: '낱말 넣기',
      addTitle: '낱말 묶음 추가',
      editTitle: '낱말 묶음 고치기',
      titlePh: '예: 과일',
      revealLabel: '정답 보기',
      nextLabel: '다음 문제',
      hint: true,
      items: (s) => s.words,
      field: (s) => ({
        name: 'items', label: '낱말 (한 줄에 하나씩)', type: 'lines', value: s ? s.words : [], required: true, rows: 8,
        placeholder: '사과\n바나나\n포도', hint: '낱말은 20자까지, 한 묶음에 200개까지 넣을 수 있어요.',
      }),
      parse: parseWords,
      create: (title, words) => ({ id: CD.uid(), title, words }),
      assign: (s, words) => { s.words = words; },
      build(els) {
        els.word = h('p', { class: 'big-word' });
        els.answer = h('p', { class: 'big-sub' });
        return [els.word, els.answer];
      },
      show(els, word, step) {
        const c = CD.ko.chosung(word);
        els.word.textContent = c;
        els.word.classList.toggle('is-long', c.length > 6 && c.length <= 11);
        els.word.classList.toggle('is-xlong', c.length > 11);
        els.answer.textContent = step >= 2 ? '정답: ' + word : step === 1 ? '첫 글자: ' + firstChar(word) : '';
      },
      say: (word) => CD.ko.chosung(word),
      sayHint: (word) => '첫 글자는 ' + firstChar(word),
      sayAnswer: (word) => '정답은 ' + word,
    },
    ox: {
      title: 'OX 퀴즈',
      noun: '문제',
      pickLabel: 'OX 문제 묶음 고르기',
      keysHelp: '키보드: Enter나 오른쪽 화살표는 다음, 왼쪽 화살표는 이전, 스페이스 바는 정답 공개예요.',
      noSetTitle: 'OX 문제 묶음이 없어요',
      noSetText: '3~4학년 수준의 준비된 문제 묶음을 고르거나 직접 만들어 주세요.',
      bankTitle: '준비된 OX 문제 묶음',
      addLabel: '문제 묶음 추가',
      noItemTitle: '이 묶음에 문제가 없어요',
      noItemText: '문제를 넣으면 바로 시작할 수 있어요.',
      fillLabel: '문제 넣기',
      addTitle: 'OX 문제 묶음 추가',
      editTitle: 'OX 문제 묶음 고치기',
      titlePh: '예: 생활 상식',
      revealLabel: '정답 공개',
      nextLabel: '다음',
      hint: false,
      items: (s) => s.items,
      field: (s) => ({
        name: 'items', label: '문제 (한 줄에 하나씩)', type: 'textarea', value: s ? oxText(s.items) : '', required: true, rows: 9,
        placeholder: 'O 물은 0도에서 얼기 시작한다.\nX 거미는 곤충이다. // 거미는 다리가 8개예요.',
        hint: '줄 맨 앞에 O나 X를 쓰고 한 칸 띄어 문장을 써요. 설명을 붙이려면 문장 뒤에 //를 쓰고 이어서 써요.',
      }),
      parse: parseOx,
      create: (title, items) => ({ id: CD.uid(), title, items }),
      assign: (s, items) => { s.items = items; },
      build(els) {
        els.q = h('p', { class: 'big-q' });
        els.mark = h('div', { class: 'ox-mark', aria: { hidden: 'true' } });
        els.verdict = h('p', { class: 'big-sub' });
        els.why = h('p', { class: 'big-sub' });
        return [els.q, els.mark, els.verdict, els.why];
      },
      show(els, it, step) {
        const open = step >= 2;
        els.q.textContent = it.q;
        if (open) els.mark.replaceChildren(CD.icon(it.a ? 'o' : 'x')); else els.mark.replaceChildren();
        els.verdict.textContent = open ? (it.a ? '맞아요 (O)' : '아니에요 (X)') : '';
        els.why.textContent = open ? it.why : '';
      },
      say: (it) => it.q,
      sayAnswer: (it) => (it.a ? '맞아요, O예요.' : '아니에요, X예요.') + (it.why ? ' ' + it.why : ''),
    },
  };
  // 고른 묶음은 이 창을 닫을 때까지 기억한다(다른 메뉴에 다녀와도 그대로).
  const quizMem = { chosung: null, ox: null };

  function runQuiz(root, kind) {
    const K = QUIZ[kind];
    const life = lifetime();
    const els = {};
    let set = null;
    let order = [];
    let idx = 0;
    let step = 0; // 0 문제만, 1 첫 글자 힌트, 2 정답
    let ready = false;
    const sets = () => store.state.games[kind];

    /* 쪽 전체를 다시 그린다: 처음, 그리고 묶음을 만들거나 고치거나 지운 뒤 */
    function paint() {
      const key = focusKey(root);
      const list = sets();
      set = list.find((s) => s.id === quizMem[kind]) || list[0] || null;
      quizMem[kind] = set ? set.id : null;
      const actions = [backBtn(), ui.btn([CD.icon('plus'), '묶음 추가'], () => edit(null), 'quiet teacher-only', { data: { fk: 'add' } }),
        ui.btn('준비된 묶음', pickBank, 'quiet teacher-only', { data: { fk: 'bank' } })];
      els.edit = ui.btn('이 묶음 고치기', () => { if (set) edit(set); }, 'quiet teacher-only', { data: { fk: 'edit' } });
      els.shuffle = ui.btn('섞기', shuffle, 'quiet teacher-only', { data: { fk: 'shuffle' } });
      if (set) actions.push(els.edit, els.shuffle);
      els.stage = h('div', { class: 'game-stage' });
      const tools = set ? h('div', { class: 'tool-row' },
        chooser({ name: 'quiz-set', label: K.pickLabel, seg: list.length <= 4, value: set.id, options: list.map((s) => ({ value: s.id, label: s.title })), onPick }),
        h('p', { class: 'help small teacher-only', text: K.keysHelp })) : null;
      root.replaceChildren(ui.page(K.title, actions, tools, els.stage));
      begin();
      giveFocusBack(root, key);
    }

    function onPick(id) {
      const next = sets().find((s) => s.id === id);
      if (!next || next === set) return;
      set = next;
      quizMem[kind] = id;
      begin();
    }

    /* 고른 묶음을 처음부터 */
    function begin() {
      order = set ? K.items(set).slice() : [];
      idx = 0;
      step = 0;
      drawStage();
    }

    function drawStage() {
      const items = set ? K.items(set) : [];
      ready = items.length > 0;
      els.shuffle.disabled = items.length < 2;
      if (!set) {
        els.stage.replaceChildren(ui.empty(K.noSetTitle, K.noSetText, h('div', { class: 'row-btns' },
          ui.btn('준비된 묶음 고르기', pickBank, 'primary', { data: { fk: 'empty-bank' } }),
          ui.btn('직접 만들기', () => edit(null), '', { data: { fk: 'empty-add' } }))));
        return;
      }
      if (!items.length) {
        els.stage.replaceChildren(ui.empty(K.noItemTitle, K.noItemText, ui.btn(K.fillLabel, () => edit(set), 'primary', { data: { fk: 'empty-fill' } })));
        return;
      }
      els.count = h('p', { class: 'big-sub num' });
      els.prev = ui.btn([CD.icon('left'), '이전'], prev, 'big', { data: { fk: 'prev' } });
      els.hint = K.hint ? ui.btn('첫 글자 힌트', hint, 'big', { data: { fk: 'hint' } }) : null;
      els.reveal = ui.btn(K.revealLabel, reveal, 'big', { data: { fk: 'reveal' } });
      els.next = ui.btn([K.nextLabel, CD.icon('right')], next, 'primary big', { data: { fk: 'next' } });
      els.play = h('div', null, els.count, K.build(els), h('div', { class: 'play-bar' }, els.prev, els.hint, els.reveal, els.next));
      els.doneText = h('p', { class: 'big-sub' });
      els.again = ui.btn('처음부터', restart, 'primary big', { data: { fk: 'again' } });
      els.again2 = ui.btn('섞어서 다시', shuffle, 'big', { data: { fk: 'again-shuffle' } });
      els.again2.disabled = items.length < 2;
      els.finish = h('div', { hidden: true },
        h('p', { class: 'updown-hint' }, h('span', { text: '다 풀었어요' }), ui.doneStamp('끝')),
        els.doneText,
        h('div', { class: 'play-bar' }, ui.btn([CD.icon('left'), '이전'], prev, 'big', { data: { fk: 'finish-prev' } }), els.again, els.again2));
      els.stage.replaceChildren(h('div', { class: 'stage-card' }, els.play, els.finish));
      update(true);
    }

    /* 지금 문제와 단추 상태만 고친다. 단추는 그대로 두어 키보드 초점이 흩어지지 않게. */
    function update(say) {
      if (!ready) return;
      const total = order.length;
      const finished = idx >= total;
      const a = document.activeElement;
      const fromPlay = a && els.play.contains(a);
      const fromFinish = a && els.finish.contains(a);
      els.play.hidden = finished;
      els.finish.hidden = !finished;
      if (finished) {
        els.doneText.textContent = '모두 ' + total + '문제였어요.';
        if (fromPlay) moveFocus(els.again, a);
        if (say) ui.announce('다 풀었어요. 모두 ' + total + '문제였어요.');
        return;
      }
      if (fromFinish) moveFocus(els.next, a);
      const item = order[idx];
      els.count.textContent = (idx + 1) + ' / ' + total;
      K.show(els, item, step);
      setOff(els.prev, idx === 0, els.next);
      if (els.hint) setOff(els.hint, step > 0, els.next);
      setOff(els.reveal, step >= 2, els.next);
      if (say) ui.announce(total + '문제 중 ' + (idx + 1) + '번째. ' + K.say(item));
    }

    function next() {
      if (!ready || idx >= order.length) return;
      idx += 1;
      step = 0;
      if (idx >= order.length) CD.sound.stamp();
      update(true);
    }
    function prev() {
      if (!ready || idx === 0) return;
      idx -= 1;
      step = 0;
      update(true);
    }
    function hint() {
      if (!ready || !K.hint || idx >= order.length || step > 0) return;
      step = 1;
      CD.sound.tick();
      update(false);
      ui.announce(K.sayHint(order[idx]));
    }
    function reveal() {
      if (!ready || idx >= order.length || step >= 2) return;
      step = 2;
      CD.sound.chime();
      update(false);
      ui.announce(K.sayAnswer(order[idx]));
    }
    function restart() {
      if (!ready) return;
      idx = 0;
      step = 0;
      update(true);
    }
    function shuffle() {
      if (!set || K.items(set).length < 2) return;
      order = CD.rand.shuffle(K.items(set));
      idx = 0;
      step = 0;
      update(true);
      ui.toast('순서를 섞었어요. 첫 문제부터 시작해요.');
    }

    /* 준비된 묶음(js/data/quiz-bank.js)에서 골라 내 묶음으로 넣기. 같은 이름의 묶음이 있으면 건너뛴다 */
    function pickBank() {
      const bank = (CD.quizBank && CD.quizBank[kind]) || [];
      if (!bank.length) return;
      const have = new Set(sets().map((s) => s.title));
      ui.form({
        title: K.bankTitle,
        submit: '넣기',
        fields: [{
          name: 'pick', label: '넣을 묶음 (초등 3~4학년 수준)', type: 'checks', value: [], wideItems: true, wide: true,
          options: bank.map((b, i) => ({ value: String(i), label: b.title + ' · ' + K.items(b).length + '개' + (have.has(b.title) ? ' · 넣음' : '') })),
          hint: '넣은 묶음은 ‘이 묶음 고치기’로 마음대로 고칠 수 있어요.',
        }],
        onSubmit(v) {
          const picked = v.pick.map(Number).filter((i) => bank[i]);
          if (!picked.length) return '넣을 묶음을 하나 이상 골라 주세요.';
          const fresh = picked.filter((i) => !have.has(bank[i].title));
          if (!fresh.length) return '고른 묶음은 이미 들어 있어요.';
          const added = fresh.map((i) => K.create(bank[i].title, CD.clone(K.items(bank[i]))));
          sets().push(...added);
          quizMem[kind] = added[0].id;
          store.save();
          setTimeout(() => { if (life.on) paint(); }, 0);
          const skipped = picked.length - fresh.length;
          ui.toast((added.length === 1 ? '‘' + added[0].title + '’ 묶음을' : added.length + '개 묶음을') + ' 넣었어요.' + (skipped ? ' 이미 있던 ' + skipped + '개는 건너뛰었어요.' : ''));
          return true;
        },
      });
    }

    /* 묶음 만들기·고치기 */
    function edit(target) {
      const fresh = !target;
      ui.form({
        title: fresh ? K.addTitle : K.editTitle,
        submit: fresh ? '만들기' : '저장',
        fields: [
          { name: 'title', label: '묶음 이름', type: 'text', value: target ? target.title : '', required: true, maxlength: 30, placeholder: K.titlePh },
          K.field(target),
        ],
        onSubmit(v) {
          const title = v.title.replace(/\s+/g, ' ').trim().slice(0, 30);
          const parsed = K.parse(v.items);
          if (typeof parsed === 'string') return parsed;
          if (target) {
            target.title = title;
            K.assign(target, parsed);
            quizMem[kind] = target.id;
          } else {
            const made = K.create(title, parsed);
            sets().push(made);
            quizMem[kind] = made.id;
          }
          store.save();
          // 창이 닫히고 초점이 제자리로 돌아온 다음에 다시 그린다
          setTimeout(() => { if (life.on) paint(); }, 0);
          ui.toast(fresh ? '‘' + title + '’ 묶음을 만들었어요.' : '‘' + title + '’ 묶음을 고쳤어요.');
          return true;
        },
        extra: target ? [{ label: '묶음 지우기', danger: true, fn: () => removeSet(target) }] : [],
      });
    }

    async function removeSet(target) {
      const n = K.items(target).length;
      const ok = await ui.confirm({
        title: '묶음 지우기',
        body: '‘' + target.title + '’ 묶음을 지울까요? 안에 든 ' + K.noun + ' ' + n + '개도 함께 지워져요.',
        ok: '지우기',
        danger: true,
      });
      if (!ok) return;
      const list = sets();
      const at = list.indexOf(target);
      if (at < 0) return;
      list.splice(at, 1);
      if (quizMem[kind] === target.id) quizMem[kind] = (list[at] || list[at - 1] || {}).id || null;
      store.save();
      if (life.on) paint();
      ui.toast('‘' + target.title + '’ 묶음을 지웠어요.', {
        action: '되돌리기',
        fn: () => {
          const now = sets();
          if (now.includes(target)) return;
          now.splice(Math.min(at, now.length), 0, target);
          quizMem[kind] = target.id;
          store.save();
          if (life.on) paint();
        },
      });
    }

    listenKeys((e) => {
      if (!ready) return;
      const k = e.key;
      if (k === 'ArrowRight' || k === 'PageDown' || k === 'Enter') { e.preventDefault(); if (!e.repeat) next(); }
      else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); if (!e.repeat) prev(); }
      else if (isSpace(e)) { e.preventDefault(); if (!e.repeat) reveal(); }
    });

    paint();
  }

  /* ---------- 업다운 숫자 맞히기 ---------- */
  /** 저장된 범위가 이상하면(예전 백업 등) 1~100으로. 자판에 빼기 단추가 없어서 0부터만 쓴다. */
  function goodRange(r) {
    const min = Number(r && r.min);
    const max = Number(r && r.max);
    if (Number.isInteger(min) && Number.isInteger(max) && min >= 0 && max > min && max - min <= 10000 && max <= 1000000) return { min, max };
    return { min: 1, max: 100 };
  }

  function runUpdown(root) {
    const life = lifetime();
    const els = {};
    let range = goodRange(store.state.games.updown);
    let secret = 0;
    let lo = 0;
    let hi = 0;
    let typed = '';
    let guesses = [];
    let done = false;
    let doneAt = 0;

    function paint() {
      const digit = (d) => ui.btn(String(d), () => press(String(d)), '', { data: { fk: 'key-' + d } });
      els.one = digit(1);
      const keys = [els.one];
      for (let d = 2; d <= 9; d++) keys.push(digit(d));
      els.back = ui.btn('지우기', back, '', { data: { fk: 'key-back' } });
      keys.push(els.back, digit(0), ui.btn('확인', submit, 'primary', { data: { fk: 'key-ok' } }));
      els.pad = h('div', { class: 'keypad', role: 'group', aria: { label: '숫자 단추' } }, keys);
      els.range = h('p', { class: 'big-sub' });
      els.num = h('p', { class: 'big-word num' });
      els.hint = h('p', { class: 'updown-hint' });
      els.tries = h('p', { class: 'big-sub' });
      els.againBtn = ui.btn('다시 하기', again, 'primary big', { data: { fk: 'again' } });
      els.againBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.repeat || earlyEnter())) e.preventDefault();
      });
      els.againBar = h('div', { class: 'play-bar', hidden: true }, els.againBtn);
      els.log = h('div', { class: 'guess-log' });
      root.replaceChildren(ui.page('업다운 숫자 맞히기', [
        backBtn(),
        ui.btn('범위 바꾸기', editRange, 'quiet teacher-only', { data: { fk: 'range' } }),
        ui.btn('새로 시작', restart, 'quiet', { data: { fk: 'restart' } }),
      ],
      h('div', { class: 'tool-row teacher-only' }, h('p', { class: 'help small', text: '키보드 숫자 키로 넣고 Enter로 확인해요. 잘못 넣으면 Backspace로 지워요.' })),
      h('div', { class: 'stage-card' }, els.range, els.num, els.hint, els.tries, els.pad, els.againBar, els.log)));
      newGame(false);
    }

    function newGame(say) {
      range = goodRange(store.state.games.updown);
      secret = range.min + CD.rand.int(range.max - range.min + 1);
      lo = range.min;
      hi = range.max;
      typed = '';
      guesses = [];
      done = false;
      update();
      if (say) ui.announce('새 숫자를 숨겼어요. ' + range.min + '부터 ' + range.max + '까지 숫자 중 하나예요.');
    }

    function update() {
      const a = document.activeElement;
      const inPad = a && els.pad.contains(a);
      const inAgain = a && els.againBar.contains(a);
      const last = guesses.length ? guesses[guesses.length - 1] : null;
      els.range.textContent = done ? '숨은 숫자는 ' + CD.ko.josa(String(secret), '이었어요/였어요')
        : guesses.length ? '지금 범위: ' + lo + ' ~ ' + hi
          : range.min + '부터 ' + range.max + '까지 숫자 중 하나예요';
      // 누르는 중인 숫자, 없으면 방금 부른 숫자를 흐리게, 그것도 없으면 물음표
      els.num.textContent = done ? String(secret) : typed || (last != null ? String(last) : '?');
      els.num.classList.toggle('muted', !done && !typed);
      if (done) {
        els.hint.replaceChildren(h('span', { text: '정답이에요!' }), ui.doneStamp(guesses.length + '번'));
      } else if (last != null) {
        const up = secret > last;
        els.hint.replaceChildren(CD.icon(up ? 'up-arrow' : 'down-arrow'), h('span', { text: up ? '더 커요' : '더 작아요' }));
      } else {
        els.hint.replaceChildren();
      }
      els.tries.textContent = done ? guesses.length + '번 만에 맞혔어요' : (guesses.length + 1) + '번째 도전';
      els.log.replaceChildren(...guesses.filter((g) => g !== secret).map((g) => {
        const up = secret > g;
        return h('span', { class: up ? 'up' : 'down' }, CD.icon(up ? 'up-arrow' : 'down-arrow'), String(g),
          h('span', { class: 'sr-only', text: up ? '보다 커요' : '보다 작아요' }));
      }));
      els.pad.hidden = done;
      els.againBar.hidden = !done;
      if (done && inPad) moveFocus(els.againBtn, a);
      if (!done && inAgain) moveFocus(els.one, a);
    }

    function press(d) {
      if (done) return;
      if (typed === '0') typed = '';
      if (typed.length >= String(range.max).length) return;
      typed += d;
      update();
    }
    function back() {
      if (done || !typed) return;
      typed = typed.slice(0, -1);
      update();
    }
    function submit() {
      if (done) return;
      if (!typed) { ui.toast('숫자를 먼저 눌러 주세요.'); return; }
      const g = Number(typed);
      typed = '';
      if (g < range.min || g > range.max) {
        update();
        ui.toast(range.min + '부터 ' + range.max + '까지 숫자만 넣을 수 있어요.');
        return;
      }
      if (g < lo || g > hi) {
        update();
        ui.toast('지금 범위는 ' + lo + ' ~ ' + CD.ko.josa(String(hi), '이에요/예요') + '. 그 안에서 골라 봐요.');
        return;
      }
      guesses.push(g);
      if (g === secret) {
        done = true;
        doneAt = performance.now();
        update();
        CD.sound.chime();
        ui.announce('정답이에요! ' + secret + ', ' + guesses.length + '번 만에 맞혔어요.');
        return;
      }
      if (secret > g) lo = g + 1; else hi = g - 1;
      update();
      CD.sound.tick();
      ui.announce(g + '보다 ' + (secret > g ? '더 커요.' : '더 작아요.') + ' 지금 범위는 ' + lo + '부터 ' + hi + '까지예요.');
    }
    // 맞힌 바로 뒤에 Enter를 한 번 더 쳐서 넘어가 버리지 않게 잠깐 기다린다
    function earlyEnter() { return performance.now() - doneAt < 700; }
    function again() { if (done) newGame(true); }
    async function restart() {
      if (guesses.length && !done) {
        const ok = await ui.confirm({ title: '새로 시작', body: '지금 게임을 그만두고 새 숫자로 시작할까요?', ok: '새로 시작' });
        if (!ok || !life.on) return;
      }
      newGame(false);
      ui.toast('새 숫자를 숨겼어요.');
    }

    function editRange() {
      const cur = goodRange(store.state.games.updown);
      ui.form({
        title: '숫자 범위 바꾸기',
        submit: '바꾸고 새로 시작',
        fields: [
          { name: 'min', label: '가장 작은 수', type: 'number', value: cur.min, required: true, min: 0, step: 1 },
          { name: 'max', label: '가장 큰 수', type: 'number', value: cur.max, required: true, min: 1, step: 1 },
        ],
        onSubmit(v) {
          const min = v.min;
          const max = v.max;
          if (!Number.isInteger(min) || !Number.isInteger(max)) return '소수점 없는 수로 써 주세요.';
          if (min < 0) return '가장 작은 수는 0부터 쓸 수 있어요.';
          if (min >= max) return '가장 큰 수가 가장 작은 수보다 커야 해요.';
          if (max - min > 10000) return '두 수의 차이는 10000까지만 돼요.';
          if (max > 1000000) return '가장 큰 수는 1000000까지 쓸 수 있어요.';
          store.state.games.updown = { min, max };
          store.save();
          if (life.on) newGame(false);
          ui.toast(min + '부터 ' + max + '까지로 바꾸고 새 숫자를 숨겼어요.');
          return true;
        },
      });
    }

    listenKeys((e) => {
      const k = e.key;
      if (/^[0-9]$/.test(k)) { e.preventDefault(); if (!e.repeat) press(k); }
      else if (k === 'Backspace') { e.preventDefault(); back(); }
      else if (k === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        if (!done) submit();
        else if (!earlyEnter()) again();
      }
    });

    paint();
  }

  /* ---------- 10초 멈추기 ---------- */
  const TEN_TARGETS = [5, 10, 15, 20];
  const TEN_SHOW_MS = 3000; // 처음 3초만 숫자를 보여 준다
  const TEN_OVER_S = 5;     // 목표보다 5초 넘게 지나면 숫자에 밑줄을 그어 다시 보여 준다
  const tenLog = [];        // 이번에 연 동안의 기록 { target, name, cs, diff, at }. 저장하지 않는다.
  const tenMem = { who: '' }; // 고른 학생 id

  /** diff는 1/100초 단위(늦으면 +) */
  function diffWords(diff) {
    if (diff === 0) return '딱 맞았어요!';
    return secs(Math.abs(diff)) + (diff > 0 ? '초 늦었어요' : '초 빨랐어요');
  }
  const signed = (diff) => (diff > 0 ? '+' : diff < 0 ? '−' : '') + secs(Math.abs(diff));

  function runTen(root) {
    const life = lifetime();
    const els = {};
    const saved = Number(store.state.games.ten.target);
    let target = TEN_TARGETS.includes(saved) ? saved : 10;
    let phase = 'idle'; // idle 기다림 · run 재는 중 · done 멈춤
    let startAt = 0;
    let stopAt = -1e9;
    let keyAt = -1e9;
    let raf = 0;
    let hidden = false;
    let over = false;
    const students = store.students();
    if (!students.some((s) => s.id === tenMem.who)) tenMem.who = '';
    const whoName = () => { const s = students.find((x) => x.id === tenMem.who); return s ? s.name : ''; };
    onCleanup(() => { cancelAnimationFrame(raf); raf = 0; });

    function paint() {
      els.clear = ui.btn('기록 지우기', clearRecords, 'quiet teacher-only', { data: { fk: 'clear' } });
      els.tools = h('div', { class: 'tool-row' },
        chooser({ name: 'ten-target', label: '목표 시간', seg: true, value: target, options: TEN_TARGETS.map((t) => ({ value: t, label: t + '초' })), onPick: setTarget }),
        students.length ? chooser({
          name: 'ten-who', label: '누가 하나요', seg: false, value: tenMem.who,
          options: [{ value: '', label: '이름 없이' }].concat(students.map((s) => ({ value: s.id, label: s.no + '번 ' + s.name }))),
          onPick: (id) => { tenMem.who = id; if (phase !== 'run') showIdle(); },
        }) : null,
        h('p', { class: 'help small teacher-only', text: '스페이스 바를 눌러도 시작하고 멈출 수 있어요.' }));
      els.lead = h('p', { class: 'big-sub' });
      els.digits = h('p', { class: 'timer-digits num', text: '0.00' });
      els.result = h('p', { class: 'updown-hint' });
      els.main = ui.btn('시작', (e) => {
        // 아래 keydown에서 이미 처리한 누름이 click으로 한 번 더 오면 버린다
        if (e.detail === 0 && performance.now() - keyAt < 500) return;
        toggle();
      }, 'primary big', { data: { fk: 'main' } });
      // 초점 받은 단추에서도 키를 누르는 순간에 잰다(손을 뗄 때 눌리는 기본 동작을 쓰면 시간이 밀린다)
      els.main.addEventListener('keydown', (e) => {
        if (!isSpace(e) && e.key !== 'Enter') return;
        e.preventDefault();
        if (e.repeat) return;
        keyAt = performance.now();
        toggle();
      });
      els.recTitle = h('h2', { class: 'big-sub' });
      els.recList = h('ol', { class: 'record-list' });
      els.records = h('div', { class: 'section' }, els.recTitle, els.recList);
      root.replaceChildren(ui.page('10초 멈추기', [backBtn(), els.clear],
        els.tools,
        h('div', { class: 'stage-card section' }, els.lead, els.digits, els.result, h('div', { class: 'play-bar' }, els.main)),
        els.records));
      showIdle();
      drawRecords();
    }

    function setTarget(t) {
      if (phase === 'run') return;
      target = t;
      store.state.games.ten.target = t;
      store.save();
      showIdle();
      drawRecords();
    }
    function lock(on) {
      els.tools.querySelectorAll('input, select').forEach((el) => { el.disabled = on; });
    }

    function showIdle() {
      phase = 'idle';
      const name = whoName();
      els.digits.className = 'timer-digits num';
      els.digits.textContent = '0.00';
      els.result.replaceChildren();
      els.lead.textContent = (name ? name + ' 차례예요. ' : '') + target + '초가 됐다고 생각하면 멈춰요.';
      els.main.textContent = '시작';
      lock(false);
    }

    function toggle() {
      if (phase === 'run') stop();
      else if (performance.now() - stopAt > 600) begin(); // 멈추자마자 다시 눌러 기록이 지나가 버리지 않게
    }

    function begin() {
      phase = 'run';
      hidden = false;
      over = false;
      startAt = performance.now();
      els.digits.className = 'timer-digits num';
      els.digits.textContent = '0.00';
      els.result.replaceChildren();
      els.lead.textContent = '숫자는 3초 뒤에 숨어요';
      els.main.textContent = '멈춤';
      lock(true);
      CD.sound.tick();
      ui.announce('시작! ' + target + '초가 됐다고 생각하면 멈춰요.');
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    }

    function frame() {
      if (phase !== 'run' || !life.on) return;
      const ms = performance.now() - startAt;
      if (!hidden && ms >= TEN_SHOW_MS) {
        hidden = true;
        els.digits.classList.add('is-hidden');
        els.lead.textContent = '속으로 세어 봐요';
      }
      if (hidden && !over && ms >= (target + TEN_OVER_S) * 1000) {
        over = true;
        els.digits.classList.remove('is-hidden');
        els.digits.classList.add('is-over');
        els.lead.textContent = target + '초가 훨씬 지났어요';
      }
      if (!hidden || over) els.digits.textContent = secs(Math.floor(ms / 10));
      raf = requestAnimationFrame(frame);
    }

    function stop() {
      const ms = performance.now() - startAt;
      cancelAnimationFrame(raf);
      raf = 0;
      phase = 'done';
      stopAt = performance.now();
      const cs = Math.round(ms / 10);
      const diff = cs - target * 100; // 1/100초 단위. 0이면 0.005초 안쪽으로 맞힌 것
      const name = whoName();
      els.digits.className = 'timer-digits num';
      els.digits.textContent = secs(cs);
      els.result.replaceChildren(h('span', { text: diffWords(diff) }));
      if (diff === 0) els.result.append(ui.doneStamp('성공'));
      els.lead.textContent = (name ? name + ' · ' : '') + '목표 ' + target + '초';
      els.main.textContent = '다시 하기';
      lock(false);
      tenLog.push({ target, name, cs, diff, at: Date.now() });
      drawRecords();
      if (diff === 0) CD.sound.chime(); else CD.sound.tick();
      ui.announce(secs(cs) + '초. ' + diffWords(diff));
    }

    /* 지금 목표 시간의 기록만, 목표에 가까운 순서로 */
    function drawRecords() {
      const list = tenLog.filter((r) => r.target === target)
        .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff) || a.at - b.at);
      setOff(els.clear, !list.length, els.main);
      els.records.hidden = !list.length;
      els.recTitle.textContent = target + '초 기록';
      let rank = 0;
      els.recList.replaceChildren(...list.map((r, i) => {
        if (i === 0 || Math.abs(r.diff) !== Math.abs(list[i - 1].diff)) rank = i + 1; // 같은 차이는 같은 등수
        return h('li', null,
          h('span', { class: 'num', text: String(rank) }),
          h('span', { class: r.name ? null : 'muted', text: r.name || '이름 없이' }),
          h('span', { class: 'd', text: signed(r.diff) }),
          h('span', { class: 'num', text: secs(r.cs) + '초' }));
      }));
    }

    async function clearRecords() {
      const t = target;
      const n = tenLog.filter((r) => r.target === t).length;
      if (!n) return;
      const ok = await ui.confirm({ title: '기록 지우기', body: t + '초 기록 ' + n + '개를 지울까요? 지운 기록은 되살릴 수 없어요.', ok: '지우기', danger: true });
      if (!ok) return;
      for (let i = tenLog.length - 1; i >= 0; i--) if (tenLog[i].target === t) tenLog.splice(i, 1);
      if (life.on) drawRecords();
      ui.toast(t + '초 기록을 지웠어요.');
    }

    listenKeys((e) => {
      if (!isSpace(e)) return;
      e.preventDefault();
      if (!e.repeat) toggle();
    });

    paint();
  }

  /* ---------- 다른 파일에서 게임을 더 붙일 때 쓰는 도구 ---------- */
  CD.gamesKit = {
    add(def) { if (def && def.id && !EXTRA.some((g) => g.id === def.id)) EXTRA.push(def); },
    onCleanup, lifetime, listenKeys, isSpace, moveFocus, setOff, focusKey, giveFocusBack,
    backBtn, chooser, secs,
  };

  /* ---------- 등록 ---------- */
  CD.modules.register({
    id: 'games',
    title: '게임',
    group: 'play',
    order: 300,
    render(root, ctx) {
      cleanup();
      watchHands(root);
      const sub = ctx && ctx.params ? ctx.params[0] : '';
      if (sub === 'chosung' || sub === 'ox') runQuiz(root, sub);
      else if (sub === 'updown') runUpdown(root);
      else if (sub === 'ten') runTen(root);
      else {
        const extra = EXTRA.find((g) => g.id === sub);
        if (extra) extra.run(root);
        else renderList(root);
      }
    },
    leave() {
      cleanup();
    },
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/games-more.js ==== */
try {
/*
 * 학급 대시보드 — 게임 더하기
 * games.js의 게임 목록에 다섯 가지를 더 붙인다(CD.gamesKit.add).
 *   speed  스피드 퀴즈: 정한 시간 안에 설명을 듣고 낱말을 몇 개 맞히는지
 *   rps    가위바위보: 반 전체가 화면(컴퓨터)과 겨루고, 진 사람은 앉는다
 *   bingo  빙고 숫자 부르기: 학생은 종이에 빙고판을 그리고, 화면이 숫자를 뽑아 부른다
 *   memory 사라진 낱말 찾기: 낱말 여러 개를 외운 뒤 무엇이 사라졌는지 맞힌다
 *   tap    순서대로 누르기: 전자칠판에서 1부터 차례로 빨리 누른다
 * 시간·범위 같은 설정만 저장한다. 판 기록과 빙고판은 이 창을 닫으면 사라진다.
 */
(function (CD) {
  'use strict';

  const kit = CD.gamesKit;
  if (!kit) return;
  const h = CD.h;
  const ui = CD.ui;
  const store = CD.store;

  /* ---------- 낱말 묶음: 초성 퀴즈의 내 묶음 + 아직 넣지 않은 준비된 묶음 ---------- */
  const len = (w) => Array.from(w).length;
  function wordSets(maxLen, minCount) {
    const mine = store.state.games.chosung.map((s) => ({ key: 'm:' + s.id, title: s.title, words: s.words }));
    const have = new Set(mine.map((s) => s.title));
    const bank = ((CD.quizBank && CD.quizBank.chosung) || []).filter((b) => !have.has(b.title))
      .map((b) => ({ key: 'b:' + b.title, title: b.title + ' (준비된 묶음)', words: b.words }));
    return mine.concat(bank)
      .map((s) => (maxLen ? Object.assign({}, s, { words: s.words.filter((w) => len(w) <= maxLen) }) : s))
      .filter((s) => s.words.length >= (minCount || 1));
  }
  const setOptions = (sets) => sets.map((s) => ({ value: s.key, label: s.title + ' · ' + s.words.length + '개' }));

  /** 모둠 고르기(스피드 퀴즈 기록용) */
  const TEAMS = [''].concat([1, 2, 3, 4, 5, 6, 7, 8].map((n) => n + '모둠'));

  /** 학생 고르기 칸(순서대로 누르기 기록용) */
  function whoChooser(students, value, onPick) {
    if (!students.length) return null;
    return kit.chooser({
      name: 'who', label: '누가 하나요', seg: false, value,
      options: [{ value: '', label: '이름 없이' }].concat(students.map((s) => ({ value: s.id, label: s.no + '번 ' + s.name }))),
      onPick,
    });
  }

  /* =====================================================================
   * 스피드 퀴즈
   * ===================================================================== */
  const SPEED_SECS = [60, 90, 120, 180];
  const speedLog = []; // { team, n, pass, sec, at }
  const speedMem = { team: '' };

  function mmss(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function runSpeed(root) {
    const life = kit.lifetime();
    const cfg = store.state.games.speed;
    const sets = wordSets(0, 5);
    let set = sets.find((s) => s.key === cfg.set) || sets[0] || null;
    let phase = 'idle'; // idle · count(3,2,1) · run · done
    let order = [];
    let idx = 0;
    let hits = [];
    let passes = [];
    let endAt = 0;
    let raf = 0;
    let timers = [];
    let lastSec = -1;
    let doneAt = 0;
    const els = {};
    kit.onCleanup(() => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); });

    function paint() {
      els.lead = h('p', { class: 'big-sub' });
      els.time = h('p', { class: 'speed-time num' });
      els.word = h('p', { class: 'big-word' });
      els.score = h('p', { class: 'big-sub num' });
      els.start = ui.btn('시작', start, 'primary big', { data: { fk: 'start' } });
      els.pass = ui.btn('통과', pass, 'big', { data: { fk: 'pass' } });
      els.hit = ui.btn([CD.icon('check'), '맞힘'], hit, 'primary big', { data: { fk: 'hit' } });
      els.stop = ui.btn('그만하기', () => finish('stop'), 'quiet teacher-only', { data: { fk: 'stop' } });
      els.bar = h('div', { class: 'play-bar' }, els.start, els.pass, els.hit, els.stop);
      els.result = h('div', { class: 'speed-result', hidden: true });
      els.recTitle = h('h2', { class: 'big-sub', text: '이번 시간 기록' });
      els.recList = h('ol', { class: 'record-list' });
      els.records = h('div', { class: 'section game-records', hidden: true }, els.recTitle, els.recList);

      const tools = set ? h('div', { class: 'tool-row' },
        kit.chooser({ name: 'speed-set', label: '낱말 묶음', seg: false, value: set.key, options: setOptions(sets), onPick: pickSet }),
        kit.chooser({ name: 'speed-sec', label: '제한 시간', seg: true, value: cfg.sec, options: SPEED_SECS.map((s) => ({ value: s, label: s < 120 ? s + '초' : (s / 60) + '분' })), onPick: pickSec }),
        kit.chooser({ name: 'speed-team', label: '모둠', seg: false, value: speedMem.team, options: TEAMS.map((t) => ({ value: t, label: t || '모둠 없이' })), onPick: (t) => { speedMem.team = t; if (phase === 'idle' || phase === 'done') idle(); } }),
        h('p', { class: 'help small teacher-only', text: '맞히는 사람은 화면을 등지고 서요. 설명하는 사람은 화면의 낱말을 말이나 몸짓으로 설명하되 낱말을 그대로 말하면 안 돼요. 키보드: Enter는 맞힘, 스페이스 바는 통과예요.' }))
        : null;
      const stage = set
        ? h('div', { class: 'stage-card' }, els.lead, els.time, els.word, els.score, els.bar, els.result)
        : ui.empty('낱말 묶음이 없어요', '초성 퀴즈에서 낱말 묶음을 만들면 스피드 퀴즈에도 그대로 쓸 수 있어요.', ui.btn('초성 퀴즈로 가기', () => CD.go('games/chosung'), 'primary'));
      root.replaceChildren(ui.page('스피드 퀴즈', [kit.backBtn()], tools, stage, els.records));
      if (set) idle();
      drawRecords();
    }

    function pickSet(key) {
      const next = sets.find((s) => s.key === key);
      if (!next || phase === 'run' || phase === 'count') return;
      set = next;
      cfg.set = key;
      store.save();
      idle();
    }
    function pickSec(sec) {
      if (phase === 'run' || phase === 'count') return;
      cfg.sec = sec;
      store.save();
      idle();
    }
    function lockTools(on) {
      root.querySelectorAll('.tool-row input, .tool-row select').forEach((el) => { el.disabled = on; });
    }

    function idle() {
      phase = 'idle';
      els.lead.textContent = (speedMem.team ? speedMem.team + ' 차례예요. ' : '') + '‘' + set.title.replace(/ \(준비된 묶음\)$/, '') + '’ 낱말 ' + set.words.length + '개';
      els.time.textContent = mmss(cfg.sec * 1000);
      els.word.textContent = '준비';
      els.word.classList.add('muted');
      els.score.textContent = '';
      show(['start']);
      els.start.textContent = '시작';
      els.result.hidden = true;
      lockTools(false);
    }
    function show(which) {
      ['start', 'pass', 'hit', 'stop'].forEach((k) => { els[k].hidden = !which.includes(k); });
    }

    function start() {
      if (phase === 'run' || phase === 'count') return;
      if (phase === 'done' && performance.now() - doneAt < 800) return;
      phase = 'count';
      order = CD.rand.shuffle(set.words);
      idx = 0;
      hits = [];
      passes = [];
      lastSec = -1;
      els.result.hidden = true;
      els.time.textContent = mmss(cfg.sec * 1000);
      els.score.textContent = '';
      els.lead.textContent = '곧 시작해요';
      show(['stop']);
      lockTools(true);
      kit.moveFocus(els.hit, els.start);
      [3, 2, 1].forEach((n, i) => timers.push(setTimeout(() => {
        if (!life.on || phase !== 'count') return;
        els.word.textContent = String(n);
        CD.sound.tick();
      }, i * 1000)));
      timers.push(setTimeout(() => { if (life.on && phase === 'count') go(); }, 3000));
      ui.announce('3초 뒤에 시작해요.');
    }

    function go() {
      phase = 'run';
      endAt = performance.now() + cfg.sec * 1000;
      els.lead.textContent = speedMem.team || '설명해 주세요';
      els.word.classList.remove('muted');
      show(['pass', 'hit', 'stop']);
      CD.sound.stamp();
      drawWord(true);
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    }

    function frame() {
      if (phase !== 'run' || !life.on) return;
      const left = endAt - performance.now();
      els.time.textContent = mmss(left);
      const sec = Math.ceil(left / 1000);
      els.time.classList.toggle('is-low', sec <= 10);
      if (sec !== lastSec) {
        if (sec <= 5 && sec > 0 && lastSec !== -1) CD.sound.tick();
        lastSec = sec;
      }
      if (left <= 0) { finish('time'); return; }
      raf = requestAnimationFrame(frame);
    }

    function drawWord(say) {
      const w = order[idx];
      els.word.textContent = w;
      els.word.classList.toggle('is-long', len(w) > 6 && len(w) <= 11);
      els.word.classList.toggle('is-xlong', len(w) > 11);
      els.score.textContent = '맞힘 ' + hits.length + ' · 통과 ' + passes.length;
      if (say) ui.announce(w);
    }

    function hit() {
      if (phase !== 'run') return;
      hits.push(order[idx]);
      CD.sound.stamp();
      advance();
    }
    function pass() {
      if (phase !== 'run') return;
      passes.push(order[idx]);
      CD.sound.tick();
      advance();
    }
    function advance() {
      idx += 1;
      if (idx >= order.length) { finish('empty'); return; }
      drawWord(true);
    }

    function finish(why) {
      if (phase !== 'run' && phase !== 'count') return;
      const wasRun = phase === 'run';
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      timers = [];
      phase = 'done';
      doneAt = performance.now();
      els.time.classList.remove('is-low');
      lockTools(false);
      if (!wasRun) { idle(); return; }
      if (why === 'time') els.time.textContent = '0:00';
      els.lead.textContent = why === 'time' ? '시간이 다 됐어요' : why === 'empty' ? '낱말을 다 썼어요' : '여기까지 했어요';
      els.word.classList.remove('is-long', 'is-xlong');
      els.word.textContent = '';
      els.word.append(h('span', { text: hits.length + '개 맞힘' }));
      els.score.textContent = passes.length ? '통과 ' + passes.length + '개' : '통과 없이 끝냈어요';
      els.result.replaceChildren(
        h('div', null, h('h3', { text: '맞힌 낱말' }), hits.length ? h('p', { text: hits.join(', ') }) : h('p', { class: 'muted', text: '없어요' })),
        h('div', null, h('h3', { text: '통과한 낱말' }), passes.length ? h('p', { text: passes.join(', ') }) : h('p', { class: 'muted', text: '없어요' })));
      els.result.hidden = false;
      els.start.textContent = '다시 하기';
      show(['start']);
      kit.moveFocus(els.start, document.activeElement);
      CD.sound.chime();
      speedLog.push({ team: speedMem.team, n: hits.length, pass: passes.length, sec: cfg.sec, at: Date.now() });
      drawRecords();
      ui.announce((speedMem.team ? speedMem.team + ', ' : '') + hits.length + '개 맞혔어요.');
    }

    function drawRecords() {
      els.records.hidden = !speedLog.length;
      let rank = 0;
      const list = speedLog.slice().sort((a, b) => b.n - a.n || a.pass - b.pass || a.at - b.at);
      els.recList.replaceChildren(...list.map((r, i) => {
        if (i === 0 || r.n !== list[i - 1].n || r.pass !== list[i - 1].pass) rank = i + 1;
        return h('li', null,
          h('span', { class: 'num', text: String(rank) }),
          h('span', { class: r.team ? null : 'muted', text: r.team || '모둠 없이' }),
          h('span', { class: 'd', text: (r.sec < 120 ? r.sec + '초' : r.sec / 60 + '분') + ' · 통과 ' + r.pass }),
          h('span', { class: 'num', text: r.n + '개' }));
      }));
    }

    kit.listenKeys((e) => {
      if (!set || e.repeat) return;
      const k = e.key;
      if (phase === 'run') {
        if (k === 'Enter' || k === 'ArrowRight') { e.preventDefault(); hit(); }
        else if (kit.isSpace(e) || k === 'ArrowDown') { e.preventDefault(); pass(); }
      } else if (phase === 'idle' || phase === 'done') {
        if (k === 'Enter' || kit.isSpace(e)) { e.preventDefault(); start(); }
      }
    });

    paint();
  }

  /* =====================================================================
   * 가위바위보
   * ===================================================================== */
  const HANDS = [
    { id: 'scissors', word: '가위' },
    { id: 'rock', word: '바위' },
    { id: 'paper', word: '보' },
  ];
  const rpsMem = { round: 0, log: [] }; // log: 낸 것 id, 최근 것이 뒤

  function runRps(root) {
    const life = kit.lifetime();
    const els = {};
    let busy = false;
    let timers = [];
    kit.onCleanup(() => timers.forEach(clearTimeout));

    function paint() {
      els.round = h('p', { class: 'big-sub num' });
      els.call = h('p', { class: 'rps-call' });
      els.pick = h('div', { class: 'rps-pick', aria: { hidden: 'true' } });
      els.word = h('p', { class: 'rps-word' });
      els.go = ui.btn('가위바위보!', play, 'primary big', { data: { fk: 'go' } });
      els.log = h('p', { class: 'rps-log' });
      root.replaceChildren(ui.page('가위바위보', [
        kit.backBtn(),
        ui.btn('처음부터', reset, 'quiet teacher-only', { data: { fk: 'reset' } }),
      ],
      h('div', { class: 'tool-row teacher-only' }, h('p', { class: 'help small', text: '반 전체가 모두 일어나 화면과 겨뤄요. 진 사람과 비긴 사람은 앉고, 끝까지 남은 사람이 이겨요. 스페이스 바나 Enter로도 낼 수 있어요.' })),
      h('div', { class: 'stage-card' }, els.round, els.call, els.pick, els.word, h('div', { class: 'play-bar' }, els.go), els.log)));
      drawIdle();
    }

    function drawIdle() {
      els.round.textContent = rpsMem.round ? rpsMem.round + '판 했어요' : '모두 일어나세요';
      els.call.textContent = '';
      if (rpsMem.log.length) {
        const last = HANDS.find((x) => x.id === rpsMem.log[rpsMem.log.length - 1]);
        els.pick.replaceChildren(CD.icon('rps-' + last.id));
        els.word.textContent = last.word;
      } else {
        els.pick.replaceChildren();
        els.word.textContent = '';
      }
      drawLog();
    }
    function drawLog() {
      const recent = rpsMem.log.slice(-10).map((id) => HANDS.find((x) => x.id === id).word);
      els.log.textContent = recent.length ? '지금까지 낸 것: ' + recent.join(' · ') : '';
    }

    function play() {
      if (busy) return;
      busy = true;
      els.go.disabled = true;
      els.pick.replaceChildren();
      els.word.textContent = '';
      els.round.textContent = (rpsMem.round + 1) + '판째';
      const hand = HANDS[CD.rand.int(3)];
      ['가위', '바위', '보!'].forEach((w, i) => timers.push(setTimeout(() => {
        if (!life.on) return;
        els.call.textContent = w;
        CD.sound.tick();
      }, i * 550)));
      timers.push(setTimeout(() => {
        if (!life.on) return;
        rpsMem.round += 1;
        rpsMem.log.push(hand.id);
        els.call.textContent = '';
        els.pick.replaceChildren(CD.icon('rps-' + hand.id));
        els.pick.classList.remove('is-new');
        void els.pick.offsetWidth;
        els.pick.classList.add('is-new');
        els.word.textContent = hand.word;
        els.round.textContent = rpsMem.round + '판째 · 화면이 낸 것';
        CD.sound.stamp();
        ui.announce(rpsMem.round + '판째, 화면은 ' + hand.word + '를 냈어요.');
        drawLog();
        busy = false;
        els.go.disabled = false;
        timers = [];
      }, 3 * 550 + 150));
    }

    function reset() {
      if (busy) return;
      rpsMem.round = 0;
      rpsMem.log = [];
      drawIdle();
      ui.toast('처음부터 다시 해요. 모두 일어나세요.');
    }

    kit.listenKeys((e) => {
      if (e.repeat) return;
      if (e.key === 'Enter' || kit.isSpace(e)) { e.preventDefault(); play(); }
    });

    paint();
  }

  /* =====================================================================
   * 빙고 숫자 부르기
   * ===================================================================== */
  const BINGO_MAX = [25, 50, 75];
  const bingoMem = {}; // max → 부른 숫자 목록(부른 차례대로)

  function runBingo(root) {
    const life = kit.lifetime();
    const cfg = store.state.games.bingo;
    const els = {};
    let rolling = false;
    let timers = [];
    kit.onCleanup(() => timers.forEach(clearTimeout));
    const called = () => (bingoMem[cfg.max] = bingoMem[cfg.max] || []);

    function paint() {
      els.count = h('p', { class: 'big-sub num' });
      els.now = h('p', { class: 'bingo-now num' });
      els.recent = h('p', { class: 'big-sub num' });
      els.draw = ui.btn('숫자 뽑기', draw, 'primary big', { data: { fk: 'draw' } });
      els.undo = ui.btn('되돌리기', undo, 'quiet teacher-only', { data: { fk: 'undo' } });
      els.board = h('div', { class: 'bingo-board num', role: 'list', aria: { label: '부른 숫자 판' } });
      els.tools = h('div', { class: 'tool-row' },
        kit.chooser({ name: 'bingo-max', label: '숫자 범위', seg: true, value: cfg.max, options: BINGO_MAX.map((m) => ({ value: m, label: '1~' + m })), onPick: pickMax }),
        h('p', { class: 'help small teacher-only', text: '학생들은 종이에 5×5 칸을 그리고 범위 안의 숫자 25개를 마음대로 적어요. 부른 숫자를 지워 가다가 가로·세로·대각선 한 줄이 모두 지워지면 ‘빙고!’를 외쳐요. 스페이스 바로도 뽑아요.' }));
      root.replaceChildren(ui.page('빙고 숫자 부르기', [
        kit.backBtn(),
        els.undo,
        ui.btn('새 판', fresh, 'quiet teacher-only', { data: { fk: 'fresh' } }),
      ],
      els.tools,
      h('div', { class: 'stage-card bingo-stage' },
        h('div', { class: 'bingo-main' }, els.count, els.now, els.recent, h('div', { class: 'play-bar' }, els.draw)),
        els.board)));
      drawAll();
    }

    function pickMax(m) {
      if (rolling) return;
      cfg.max = m;
      store.save();
      drawAll();
    }

    function lockTools(on) {
      els.tools.querySelectorAll('input').forEach((el) => { el.disabled = on; });
    }

    function drawAll() {
      const list = called();
      const last = list[list.length - 1];
      els.count.textContent = list.length ? list.length + '번째 숫자 · 남은 숫자 ' + (cfg.max - list.length) + '개' : '1부터 ' + cfg.max + '까지';
      els.now.textContent = last != null ? String(last) : '?';
      els.now.classList.toggle('muted', last == null);
      els.recent.textContent = list.length > 1 ? '앞서 부른 숫자: ' + list.slice(-6, -1).reverse().join(', ') : '';
      kit.setOff(els.draw, list.length >= cfg.max, null);
      els.draw.textContent = list.length >= cfg.max ? '다 불렀어요' : '숫자 뽑기';
      kit.setOff(els.undo, !list.length, els.draw);
      const set = new Set(list);
      els.board.className = 'bingo-board num cols-' + (cfg.max === 25 ? 5 : 10);
      const cells = [];
      for (let n = 1; n <= cfg.max; n++) {
        const on = set.has(n);
        cells.push(h('span', { role: 'listitem', class: (on ? 'is-called' : '') + (n === last ? ' is-last' : ''), text: String(n), aria: { label: n + (on ? ', 불렀음' : '') } }));
      }
      els.board.replaceChildren(...cells);
    }

    function draw() {
      if (rolling) return;
      const list = called();
      const set = new Set(list);
      const left = [];
      for (let n = 1; n <= cfg.max; n++) if (!set.has(n)) left.push(n);
      if (!left.length) return;
      const pick = left[CD.rand.int(left.length)];
      rolling = true;
      lockTools(true);
      els.draw.disabled = true;
      els.now.classList.remove('muted');
      const steps = Math.min(10, left.length > 1 ? 10 : 0);
      for (let i = 0; i < steps; i++) {
        timers.push(setTimeout(() => {
          if (!life.on) return;
          els.now.textContent = String(left[CD.rand.int(left.length)]);
          CD.sound.tick();
        }, i * 60 + i * i * 4));
      }
      timers.push(setTimeout(() => {
        if (!life.on) return;
        rolling = false;
        lockTools(false);
        timers = [];
        list.push(pick);
        drawAll();
        CD.sound.stamp();
        ui.announce(pick + '번');
      }, steps * 60 + steps * steps * 4 + 80));
    }

    function undo() {
      if (rolling) return;
      const list = called();
      if (!list.length) return;
      const n = list.pop();
      drawAll();
      ui.toast(n + '번을 판에서 뺐어요.');
    }

    async function fresh() {
      if (rolling) return;
      const list = called();
      if (list.length) {
        const ok = await ui.confirm({ title: '새 판', body: '부른 숫자 ' + list.length + '개를 지우고 새 판을 시작할까요?', ok: '새 판 시작' });
        if (!ok || !life.on) return;
      }
      bingoMem[cfg.max] = [];
      drawAll();
      ui.toast('새 판을 시작해요.');
    }

    kit.listenKeys((e) => {
      if (e.repeat) return;
      if (e.key === 'Enter' || kit.isSpace(e)) { e.preventDefault(); draw(); }
    });

    paint();
  }

  /* =====================================================================
   * 사라진 낱말 찾기
   * ===================================================================== */
  const CLASS_THINGS = {
    key: 'class-things',
    title: '교실 물건',
    words: ['연필', '지우개', '가위', '풀', '자', '공책', '색연필', '크레파스', '필통', '책상', '의자', '칠판', '분필', '시계', '달력', '가방', '실내화', '물통', '우산', '줄넘기', '리코더', '탬버린', '사인펜', '스케치북'],
  };
  const MEM_N = [6, 9, 12];
  const MEM_SEC = [5, 10, 15, 20];

  function runMemory(root) {
    const life = kit.lifetime();
    const cfg = store.state.games.memory;
    const sets = [CLASS_THINGS].concat(wordSets(5, 12));
    const memKey = runMemory.key;
    let set = sets.find((s) => s.key === memKey) || sets[0];
    let phase = 'idle'; // idle · look · blink · ask · answer
    let shown = [];
    let gone = '';
    let grid = [];
    let raf = 0;
    let endAt = 0;
    let timers = [];
    let lastSec = -1;
    const els = {};
    kit.onCleanup(() => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); });

    function paint() {
      els.lead = h('p', { class: 'big-sub' });
      els.big = h('p', { class: 'mem-big' });
      els.grid = h('div', { class: 'mem-grid' });
      els.start = ui.btn('시작', start, 'primary big', { data: { fk: 'start' } });
      els.reveal = ui.btn('정답 보기', reveal, 'primary big', { data: { fk: 'reveal' } });
      els.again = ui.btn('다시 하기', start, 'primary big', { data: { fk: 'again' } });
      els.bar = h('div', { class: 'play-bar' }, els.start, els.reveal, els.again);
      els.tools = h('div', { class: 'tool-row' },
        kit.chooser({ name: 'mem-set', label: '낱말 묶음', seg: false, value: set.key, options: setOptions(sets), onPick: (k) => { const s = sets.find((x) => x.key === k); if (s && canSet()) { set = s; runMemory.key = k; idle(); } } }),
        kit.chooser({ name: 'mem-n', label: '낱말 수', seg: true, value: cfg.n, options: MEM_N.map((n) => ({ value: n, label: n + '개' })), onPick: (n) => { if (canSet()) { cfg.n = n; store.save(); idle(); } } }),
        kit.chooser({ name: 'mem-sec', label: '외울 시간', seg: true, value: cfg.sec, options: MEM_SEC.map((s) => ({ value: s, label: s + '초' })), onPick: (s) => { if (canSet()) { cfg.sec = s; store.save(); idle(); } } }),
        kit.chooser({ name: 'mem-mix', label: '자리', seg: true, value: cfg.mix ? 'mix' : 'keep', options: [{ value: 'keep', label: '자리 그대로' }, { value: 'mix', label: '자리 섞기' }], onPick: (v) => { if (canSet()) { cfg.mix = v === 'mix'; store.save(); } } }),
        h('p', { class: 'help small teacher-only', text: '낱말을 정한 시간 동안 외우고, 다시 나타났을 때 무엇이 사라졌는지 맞혀요. ‘자리 섞기’를 고르면 더 어려워요. 스페이스 바로도 넘어가요.' }));
      root.replaceChildren(ui.page('사라진 낱말 찾기', [kit.backBtn()], els.tools,
        h('div', { class: 'stage-card' }, els.lead, els.big, els.grid, els.bar)));
      idle();
    }
    const canSet = () => phase === 'idle' || phase === 'answer';
    function show(which) { ['start', 'reveal', 'again'].forEach((k) => { els[k].hidden = !which.includes(k); }); }

    function lockTools() {
      const locked = !canSet();
      els.tools.querySelectorAll('input, select').forEach((el) => { el.disabled = locked; });
    }

    function idle() {
      phase = 'idle';
      lockTools();
      const n = Math.min(cfg.n, set.words.length);
      els.lead.textContent = '낱말 ' + n + '개를 ' + cfg.sec + '초 동안 외워요';
      els.big.textContent = '';
      els.grid.replaceChildren();
      els.grid.hidden = true;
      show(['start']);
    }

    function cols(n) { return n <= 6 ? 3 : n <= 9 ? 3 : 4; }
    function drawGrid(words, opt) {
      els.grid.hidden = false;
      els.grid.style.setProperty('--cols', cols(words.length));
      els.grid.replaceChildren(...words.map((w) => {
        if (w === null) {
          return h('span', { class: 'mem-cell is-gone' + (opt && opt.answer ? ' is-answer' : '') },
            opt && opt.answer ? h('b', { text: gone }) : h('b', { text: '?' }));
        }
        return h('span', { class: 'mem-cell' }, h('b', { text: w }));
      }));
    }

    function start() {
      if (!(phase === 'idle' || phase === 'answer')) return;
      const n = Math.min(cfg.n, set.words.length);
      shown = CD.rand.shuffle(set.words).slice(0, n);
      gone = shown[CD.rand.int(n)];
      phase = 'look';
      lockTools();
      show([]);
      drawGrid(shown);
      endAt = performance.now() + cfg.sec * 1000;
      lastSec = -1;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      CD.sound.tick();
      ui.announce(cfg.sec + '초 동안 외워요. ' + shown.join(', '));
    }

    function frame() {
      if (phase !== 'look' || !life.on) return;
      const left = endAt - performance.now();
      const sec = Math.ceil(left / 1000);
      if (sec !== lastSec) {
        els.lead.textContent = '외워요 · ' + Math.max(0, sec) + '초 남았어요';
        if (sec <= 3 && sec > 0) CD.sound.tick();
        lastSec = sec;
      }
      if (left <= 0) { blink(); return; }
      raf = requestAnimationFrame(frame);
    }

    function blink() {
      phase = 'blink';
      els.grid.hidden = true;
      els.lead.textContent = '';
      els.big.textContent = '눈을 감아요';
      CD.sound.stamp();
      ui.announce('눈을 감아요.');
      timers.push(setTimeout(() => {
        if (!life.on || phase !== 'blink') return;
        phase = 'ask';
        timers = [];
        els.big.textContent = '';
        grid = (cfg.mix ? CD.rand.shuffle(shown) : shown.slice()).map((w) => (w === gone ? null : w));
        drawGrid(grid);
        els.lead.textContent = '눈을 떠요. 무엇이 사라졌을까요?';
        show(['reveal']);
        CD.sound.chime();
        ui.announce('눈을 떠요. 무엇이 사라졌을까요?');
      }, 2500));
    }

    function reveal() {
      if (phase !== 'ask') return;
      phase = 'answer';
      lockTools();
      drawGrid(grid, { answer: true });
      els.lead.textContent = '사라진 낱말은 ‘' + gone + '’';
      show(['again']);
      kit.moveFocus(els.again, els.reveal);
      CD.sound.stamp();
      ui.announce('사라진 낱말은 ' + gone + '예요.');
    }

    kit.listenKeys((e) => {
      if (e.repeat) return;
      if (!(e.key === 'Enter' || kit.isSpace(e))) return;
      e.preventDefault();
      if (phase === 'ask') reveal();
      else start();
    });

    paint();
  }
  runMemory.key = '';

  /* =====================================================================
   * 순서대로 누르기
   * ===================================================================== */
  const TAP_N = [16, 25];
  const tapLog = []; // { n, name, cs, at }
  const tapMem = { who: '' };

  function runTap(root) {
    const life = kit.lifetime();
    const cfg = store.state.games.tap;
    const students = store.students();
    if (!students.some((s) => s.id === tapMem.who)) tapMem.who = '';
    const whoName = () => { const s = students.find((x) => x.id === tapMem.who); return s ? s.name : ''; };
    const els = {};
    let next = 1;
    let startAt = 0;
    let raf = 0;
    let done = false;
    kit.onCleanup(() => cancelAnimationFrame(raf));

    function paint() {
      els.lead = h('p', { class: 'big-sub tap-lead' });
      els.time = h('p', { class: 'speed-time num', text: '0.00' });
      els.grid = h('div', { class: 'tap-grid num', role: 'group', aria: { label: '숫자 판' } });
      els.again = ui.btn('새 판', newRound, 'primary big', { data: { fk: 'again' } });
      els.recTitle = h('h2', { class: 'big-sub' });
      els.recList = h('ol', { class: 'record-list' });
      els.records = h('div', { class: 'section game-records' }, els.recTitle, els.recList);
      root.replaceChildren(ui.page('순서대로 누르기', [kit.backBtn(), ui.btn('기록 지우기', clearRecords, 'quiet teacher-only', { data: { fk: 'clear' } })],
        h('div', { class: 'tool-row' },
          kit.chooser({ name: 'tap-n', label: '숫자 판', seg: true, value: cfg.n, options: TAP_N.map((n) => ({ value: n, label: '1~' + n })), onPick: (n) => { cfg.n = n; store.save(); newRound(); drawRecords(); } }),
          whoChooser(students, tapMem.who, (id) => { tapMem.who = id; if (next === 1) drawLead(); }),
          h('p', { class: 'help small teacher-only', text: '전자칠판이나 태블릿에서 1부터 차례로 눌러요. 1을 누르는 순간부터 시간을 재요.' })),
        h('div', { class: 'stage-card' }, els.lead, els.time, els.grid, h('div', { class: 'play-bar' }, els.again)),
        els.records));
      newRound();
      drawRecords();
    }

    function drawLead() {
      const name = whoName();
      if (done) return;
      els.lead.textContent = next === 1 ? (name ? name + ' 차례예요. ' : '') + '1부터 눌러요' : '다음은 ' + next;
    }

    function newRound() {
      cancelAnimationFrame(raf);
      next = 1;
      done = false;
      els.time.textContent = '0.00';
      const nums = CD.rand.shuffle(Array.from({ length: cfg.n }, (_, i) => i + 1));
      els.grid.style.setProperty('--cols', cfg.n === 16 ? 4 : 5);
      els.grid.replaceChildren(...nums.map((n) => h('button', {
        type: 'button', class: 'tap-cell', text: String(n), data: { n: String(n) },
        on: { click: (e) => press(n, e.currentTarget) },
      })));
      drawLead();
    }

    function press(n, btn) {
      if (done || n !== next) return;
      if (n === 1) {
        startAt = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      }
      btn.classList.add('is-hit');
      btn.disabled = true;
      next += 1;
      if (next > cfg.n) { finish(); return; }
      CD.sound.tick();
      drawLead();
    }

    function frame() {
      if (done || !life.on) return;
      els.time.textContent = kit.secs(Math.floor((performance.now() - startAt) / 10));
      raf = requestAnimationFrame(frame);
    }

    function finish() {
      done = true;
      cancelAnimationFrame(raf);
      const cs = Math.round((performance.now() - startAt) / 10);
      const name = whoName();
      els.time.textContent = kit.secs(cs);
      els.lead.replaceChildren(h('span', { text: (name ? name + ' · ' : '') + kit.secs(cs) + '초 만에 다 눌렀어요' }), ui.doneStamp('끝'));
      CD.sound.chime();
      tapLog.push({ n: cfg.n, name, cs, at: Date.now() });
      drawRecords();
      kit.moveFocus(els.again, null);
      ui.announce(kit.secs(cs) + '초 만에 다 눌렀어요.');
    }

    function drawRecords() {
      const list = tapLog.filter((r) => r.n === cfg.n).sort((a, b) => a.cs - b.cs || a.at - b.at);
      els.records.hidden = !list.length;
      els.recTitle.textContent = '1~' + cfg.n + ' 기록';
      let rank = 0;
      els.recList.replaceChildren(...list.map((r, i) => {
        if (i === 0 || r.cs !== list[i - 1].cs) rank = i + 1;
        return h('li', null,
          h('span', { class: 'num', text: String(rank) }),
          h('span', { class: r.name ? null : 'muted', text: r.name || '이름 없이' }),
          h('span', { class: 'd', text: '' }),
          h('span', { class: 'num', text: kit.secs(r.cs) + '초' }));
      }));
    }

    async function clearRecords() {
      const n = tapLog.filter((r) => r.n === cfg.n).length;
      if (!n) { ui.toast('지울 기록이 없어요.'); return; }
      const ok = await ui.confirm({ title: '기록 지우기', body: '1~' + cfg.n + ' 기록 ' + n + '개를 지울까요? 지운 기록은 되살릴 수 없어요.', ok: '지우기', danger: true });
      if (!ok) return;
      for (let i = tapLog.length - 1; i >= 0; i--) if (tapLog[i].n === cfg.n) tapLog.splice(i, 1);
      if (life.on) drawRecords();
      ui.toast('기록을 지웠어요.');
    }

    paint();
  }

  /* ---------- 목록에 붙이기 ---------- */
  kit.add({ id: 'speed', title: '스피드 퀴즈', desc: '정한 시간 안에 설명을 듣고 낱말을 몇 개나 맞히는지 겨뤄요.', run: runSpeed });
  kit.add({ id: 'rps', title: '가위바위보', desc: '반 전체가 화면과 겨뤄요. 끝까지 살아남는 사람이 이겨요.', run: runRps });
  kit.add({ id: 'bingo', title: '빙고 숫자 부르기', desc: '종이 빙고판을 그리고, 화면이 뽑아 주는 숫자를 지워 가요.', run: runBingo });
  kit.add({ id: 'memory', title: '사라진 낱말 찾기', desc: '낱말 여러 개를 외운 뒤, 무엇이 사라졌는지 맞혀요.', run: runMemory });
  kit.add({ id: 'tap', title: '순서대로 누르기', desc: '전자칠판에서 1부터 차례로 빨리 눌러요.', run: runTap });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/pick.js ==== */
try {
/*
 * 뽑기 — 돌림판·순서 정하기·모둠 나누기 (빙글빙글 돌림판에서 가져옴)
 * 학생 명단을 그대로 쓴다. 돌림판에서 뺀 이름은 이 화면을 쓰는 동안만 빠진다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const store = CD.store;
  const SPIN = 5;

  const out = new Set();       // 이번에 돌림판에서 뺀 학생 id
  let order = null;            // 마지막으로 정한 순서
  let groups = null;           // 마지막으로 나눈 모둠
  let by = 'size';
  let size = 4;
  let count = 4;
  let ro = null;
  let wheel = null;
  let chimeId = 0;
  let skipAbsent = true;       // 오늘 결석한 학생은 빼고 뽑기 (자리 뽑기처럼 모두 넣을 때는 끈다)

  function tabs(mode) {
    return h('div', { class: 'seg', role: 'radiogroup', aria: { label: '뽑는 방법' } },
      [{ v: 'wheel', l: '돌림판' }, { v: 'order', l: '순서 정하기' }, { v: 'groups', l: '모둠 나누기' }].map((o) => h('label', null,
        h('input', { type: 'radio', name: 'pmode', value: o.v, checked: mode === o.v, on: { change: () => CD.go('pick/' + o.v) } }),
        h('span', { text: o.l }))));
  }

  /* ---------- 돌림판 ---------- */
  function renderWheel(body, kids) {
    const pool = () => kids.filter((k) => !out.has(k.id));
    const canvas = h('canvas', { role: 'img', aria: { label: '돌림판' } });
    const needle = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    needle.setAttribute('class', 'needle');
    needle.setAttribute('viewBox', '0 0 64 40');
    needle.setAttribute('aria-hidden', 'true');
    const p1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p1.setAttribute('d', 'M3 20 47.5 5.2c5-1.7 10.5 2 10.5 7.3v15c0 5.3-5.5 9-10.5 7.3z');
    p1.setAttribute('fill', '#D2392C');
    const c1 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c1.setAttribute('cx', '49'); c1.setAttribute('cy', '20'); c1.setAttribute('r', '4.6'); c1.setAttribute('fill', '#fff');
    needle.append(p1, c1);
    const hub = h('button', { type: 'button', class: 'hub', text: '돌리기' });
    const wrap = h('div', { class: 'wheel-wrap' }, h('div', { class: 'disc' }, canvas), needle, hub);
    const box = h('div', { class: 'wheel-box' }, wrap);
    const result = h('div', { class: 'pick-result', aria: { live: 'polite' } });
    const status = h('p', { class: 'help', style: { 'text-align': 'center' } });
    const side = h('div');
    let spinning = false;

    const currentWheel = CD.createWheel({
      wrap, canvas, needle,
      reducedMotion: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
      onTick: () => CD.sound.tick(),
      onGrab: () => CD.sound.unlock(),
      onTap: () => spin(),
      onFling: (v) => spin(v),
    });
    wheel = currentWheel;

    function paintSide() {
      const picks = store.state.pick.picks.slice(-12).reverse();
      side.replaceChildren(...[
        h('div', { class: 'section-head' }, h('h2', { text: '뽑힌 순서' }), picks.length ? h('button', { type: 'button', class: 'text-btn', text: '기록 지우기', on: { click: () => { store.state.pick.picks = []; store.save(); paintSide(); } } }) : null),
        picks.length
          ? h('ol', { class: 'items' }, picks.map((p, i) => h('li', null, h('div', { class: 'row' },
            h('span', { class: 't', text: p.name }),
            h('span', { class: 'count muted num', text: String(store.state.pick.picks.length - i) + '번째' })))))
          : CD.ui.empty('아직 뽑지 않았어요'),
        out.size ? h('div', { class: 'row-btns', style: { 'margin-top': '1rem' } },
          CD.ui.btn('뺀 ' + out.size + '명 다시 넣기', () => { out.clear(); result.replaceChildren(); refresh(); }, 'quiet')) : null].filter(Boolean));
    }

    function refresh() {
      const names = pool().map((k) => k.name);
      currentWheel.setLabels(names);
      hub.disabled = !names.length || spinning;
      status.textContent = names.length ? kids.length + '명 가운데 ' + names.length + '명이 돌림판에 있어요' : '모두 뽑혔어요. 뺀 사람을 다시 넣어 주세요.';
      paintSide();
    }

    async function spin(velocity) {
      const p = pool();
      if (wheel !== currentWheel || spinning || !p.length) return;
      CD.sound.unlock();
      spinning = true;
      hub.disabled = true;
      result.replaceChildren();
      const index = CD.rand.int(p.length);
      const finished = await currentWheel.spin({ index, seconds: SPIN, velocity });
      if (wheel !== currentWheel) return;
      spinning = false;
      hub.disabled = false;
      if (!finished) return;
      currentWheel.highlight(index);
      CD.sound.stamp();
      const k = p[index];
      store.state.pick.picks.push({ name: k.name, at: Date.now() });
      store.save();
      chimeId = setTimeout(() => CD.sound.chime(), 350);
      result.replaceChildren(h('span', { text: k.name }), CD.ui.doneStamp(store.state.pick.picks.length + '번째'));
      result.append(h('span', { class: 'row-btns', style: { 'font-size': '1rem', 'margin-left': '1rem' } },
        CD.ui.btn('돌림판에서 빼기', () => { out.add(k.id); currentWheel.clearHighlight(); refresh(); result.replaceChildren(); }, 'primary'),
        CD.ui.btn('그대로 두기', () => { currentWheel.clearHighlight(); result.replaceChildren(); }, 'quiet')));
      CD.ui.announce(k.name + ', 뽑혔어요.');
      paintSide();
    }
    hub.addEventListener('click', () => spin());

    const layout = () => {
      if (wheel !== currentWheel) return;
      const r = box.getBoundingClientRect();
      if (r.width < 10) return;
      const d = Math.floor(Math.min(r.width - Math.max(16, r.width * 0.035) * 2, r.height - 4));
      currentWheel.resize(Math.max(200, d));
    };
    ro = new ResizeObserver(layout);
    ro.observe(box);
    body.append(h('div', { class: 'wheel-area' }, h('div', null, box, result, status), side));
    refresh();
    if (document.fonts && document.fonts.load) {
      document.fonts.load('650 24px "Pretendard Variable"', kids.map((k) => k.name).join('') + '뽑힘')
        .then(() => { if (wheel === currentWheel) currentWheel.draw(); }).catch(() => {});
    }
  }

  /* ---------- 순서 정하기 ---------- */
  function renderOrder(body, kids) {
    const grid = h('ol', { class: 'order-grid' });
    const paint = () => {
      grid.replaceChildren(...(order || []).map((name, i) => h('li', null, h('span', { class: 'no', text: String(i + 1) }), name)));
    };
    const make = () => { order = CD.rand.shuffle(kids.map((k) => k.name)); paint(); CD.sound.unlock(); CD.sound.stamp(); };
    body.append(h('div', { class: 'tool-row' },
      h('p', { class: 'help', style: { 'margin-right': 'auto' }, text: kids.length + '명을 무작위 순서로 세워요. 발표 순서나 자리 순서를 정할 때 써요.' }),
      order ? CD.ui.btn('복사하기', async () => CD.ui.toast(await CD.copyText(order.map((n, i) => (i + 1) + '. ' + n).join('\n')) ? '순서를 복사했어요.' : '복사하지 못했어요.'), 'quiet') : null,
      CD.ui.btn(order ? '다시 정하기' : '순서 정하기', () => { make(); CD.refresh(); }, 'primary')),
      order ? grid : CD.ui.empty('아직 순서를 정하지 않았어요', '‘순서 정하기’를 누르면 1번부터 차례가 나와요.'));
    paint();
  }

  /* ---------- 모둠 나누기 ---------- */
  function groupCount(n) {
    if (by === 'count') return Math.max(1, Math.min(count, n));
    const k1 = Math.max(1, Math.floor(n / size));
    const k2 = Math.max(1, Math.ceil(n / size));
    const dev = (k) => { const base = Math.floor(n / k); const extra = n % k; return (k - extra) * Math.abs(base - size) + extra * Math.abs(base + 1 - size); };
    return dev(k2) < dev(k1) ? k2 : k1;
  }
  function renderGroups(body, kids) {
    const n = kids.length;
    const k = groupCount(n);
    const val = h('output', { text: by === 'count' ? count + '모둠' : size + '명씩' });
    const step = (d) => {
      if (by === 'count') count = CD.clamp(count + d, 2, Math.max(2, n));
      else size = CD.clamp(size + d, 2, Math.max(2, n));
      CD.refresh();
    };
    const lo = Math.floor(n / k);
    const hi = Math.ceil(n / k);
    body.append(h('div', { class: 'tool-row' },
      h('div', { class: 'seg', role: 'radiogroup', aria: { label: '나누는 기준' } },
        [{ v: 'size', l: '모둠 인원으로' }, { v: 'count', l: '모둠 수로' }].map((o) => h('label', null,
          h('input', { type: 'radio', name: 'gby', value: o.v, checked: by === o.v, on: { change: () => { by = o.v; CD.refresh(); } } }),
          h('span', { text: o.l })))),
      h('div', { class: 'stepper' },
        h('button', { type: 'button', aria: { label: '하나 줄이기' }, on: { click: () => step(-1) } }, CD.icon('minus')),
        val,
        h('button', { type: 'button', aria: { label: '하나 늘리기' }, on: { click: () => step(1) } }, CD.icon('plus'))),
      h('p', { class: 'help', style: { 'margin-right': 'auto' }, text: n + '명을 ' + k + '모둠으로 나누면 한 모둠에 ' + (lo === hi ? lo : lo + '~' + hi) + '명이에요' }),
      groups ? CD.ui.btn('복사하기', async () => CD.ui.toast(await CD.copyText(groups.map((g, i) => (i + 1) + '모둠: ' + g.join(', ')).join('\n')) ? '모둠을 복사했어요.' : '복사하지 못했어요.'), 'quiet') : null,
      CD.ui.btn(groups ? '다시 나누기' : '나누기', () => {
        const names = CD.rand.shuffle(kids.map((x) => x.name));
        groups = Array.from({ length: k }, () => []);
        names.forEach((nm, i) => groups[i % k].push(nm));
        CD.sound.unlock();
        CD.sound.stamp();
        CD.refresh();
      }, 'primary')));
    if (!groups) { body.append(CD.ui.empty('아직 모둠을 나누지 않았어요', '인원이 딱 나누어떨어지지 않으면 모둠끼리 한 명까지만 차이 나게 나눠요.')); return; }
    body.append(h('div', { class: 'groups-grid' }, groups.map((g, i) => h('section', { class: 'group' },
      h('h3', null, (i + 1) + '모둠', h('small', { text: g.length + '명' })),
      h('ol', null, g.map((nm) => h('li', { text: nm })))))));
  }

  function render(root, ctx) {
    const mode = ['wheel', 'order', 'groups'].includes(ctx.params[0]) ? ctx.params[0] : 'wheel';
    const all = store.students();
    const absent = CD.absentIds ? CD.absentIds() : new Set();
    const away = all.filter((k) => absent.has(k.id));
    const kids = skipAbsent ? all.filter((k) => !absent.has(k.id)) : all;
    const awaySwitch = away.length ? h('label', { class: 'switch' },
      h('input', { type: 'checkbox', checked: skipAbsent, on: { change: (e) => { skipAbsent = e.target.checked; CD.refresh(); } } }),
      h('span', { class: 'track' }),
      away.length <= 3 ? h('span', { class: 'teacher-only', text: '결석한 ' + away.map((k) => k.name).join(', ') + ' 빼기' }) : null,
      h('span', { class: away.length <= 3 ? 'big-only' : '', text: '결석 ' + away.length + '명 빼기' })) : null;
    const page = CD.ui.page('뽑기', [CD.ui.btn('크게 보기', () => CD.setBig(true), 'quiet teacher-only')], h('div', { class: 'tool-row' }, tabs(mode), awaySwitch));
    root.append(page);
    if (!all.length) {
      page.append(CD.ui.empty('학생 명단이 비어 있어요', '명단을 넣으면 돌림판과 모둠 나누기에 바로 쓰여요.', CD.ui.btn('학생 명단 넣기', () => CD.go('students'), 'primary')));
      return;
    }
    if (!kids.length) {
      page.append(CD.ui.empty('뽑을 학생이 없어요', '결석한 학생 빼기를 끄면 모두 넣어서 뽑아요.'));
      return;
    }
    const body = h('div', { class: 'stage-card' });
    page.append(body);
    if (mode === 'wheel') renderWheel(body, kids);
    else if (mode === 'order') renderOrder(body, kids);
    else renderGroups(body, kids);
  }

  CD.modules.register({
    id: 'pick',
    title: '뽑기',
    group: 'play',
    order: 310,
    render,
    leave() {
      if (ro) { ro.disconnect(); ro = null; }
      if (wheel) { wheel.destroy(); wheel = null; }
      clearTimeout(chimeId);
    },
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/timer.js ==== */
try {
/*
 * 타이머 — 활동 시간을 크게 띄우는 타이머와 스톱워치
 * 다른 화면으로 가도 시간은 계속 흐르고, 끝나면 소리로 알린다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const store = CD.store;
  const PRESETS = [60, 180, 300, 600, 900];

  // 화면과 상관없이 돌아가는 시계
  const run = { mode: 'down', total: 300, startAt: 0, elapsed: 0, running: false, ended: false };
  let tickId = 0;
  let view = null;
  let chimeIds = [];

  const now = () => performance.now();
  function elapsedMs() { return run.elapsed + (run.running ? now() - run.startAt : 0); }
  function remainingMs() { return run.total * 1000 - elapsedMs(); }

  function fmt(ms, withTenth) {
    const neg = ms < 0;
    const t = Math.abs(ms);
    const totalSec = withTenth ? Math.floor(t / 1000) : Math.ceil(t / 1000);
    const m = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    let s = (neg ? '-' : '') + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
    if (withTenth) s += '.' + Math.floor((t % 1000) / 100);
    return s;
  }

  function clearChimes() {
    chimeIds.forEach(clearTimeout);
    chimeIds = [];
  }

  function loop() {
    if (run.mode === 'down' && run.running && remainingMs() <= 0 && !run.ended) {
      run.ended = true;
      run.elapsed = run.total * 1000;
      run.running = false;
      CD.sound.chime();
      chimeIds = [700, 1400].map((delay) => setTimeout(() => CD.sound.chime(), delay));
      CD.ui.toast('시간이 다 됐어요.');
      CD.ui.announce('시간이 다 됐어요.');
    }
    paint();
    if (!run.running) { clearInterval(tickId); tickId = 0; }
  }
  function startLoop() { if (!tickId) tickId = setInterval(loop, 100); }

  function paint() {
    if (!view) return;
    const ms = run.mode === 'down' ? remainingMs() : elapsedMs();
    view.digits.textContent = run.mode === 'down' ? fmt(Math.max(0, ms)) : fmt(ms, true);
    view.digits.classList.toggle('is-over', run.mode === 'down' && run.ended);
    view.start.textContent = run.running ? '멈춤' : (elapsedMs() > 0 && !run.ended ? '이어서' : '시작');
    if (view.bar) view.bar.style.width = run.mode === 'down' ? (Math.max(0, Math.min(1, remainingMs() / (run.total * 1000))) * 100).toFixed(1) + '%' : '0%';
    view.controls.forEach((el) => { if (el.disabled !== run.running) el.disabled = run.running; });
  }

  function toggle() {
    CD.sound.unlock();
    if (run.ended) reset();
    if (run.running) { run.elapsed += now() - run.startAt; run.running = false; }
    else { run.startAt = now(); run.running = true; startLoop(); }
    paint();
  }
  function reset() {
    clearChimes();
    clearInterval(tickId);
    tickId = 0;
    run.running = false;
    run.elapsed = 0;
    run.ended = false;
    paint();
  }
  function setTotal(sec) {
    run.mode = 'down';
    run.total = sec;
    store.state.timer.last = sec;
    store.save();
    reset();
  }

  function customForm() {
    CD.ui.form({
      title: '시간 정하기',
      fields: [
        { name: 'm', label: '분', type: 'number', value: Math.floor(run.total / 60), min: 0, max: 180 },
        { name: 's', label: '초', type: 'number', value: run.total % 60, min: 0, max: 59 },
      ],
      onSubmit(v) {
        const sec = Math.round(Number(v.m) || 0) * 60 + Math.round(Number(v.s) || 0);
        if (sec < 5) return '5초보다 길게 정해 주세요.';
        setTotal(Math.min(sec, 3 * 3600));
        CD.refresh();
      },
    });
  }

  function onKey(e) {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    if (document.querySelector('dialog[open]')) return;
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (e.key === ' ' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); toggle(); }
    if (!run.running && (e.key === 'r' || e.key === 'R')) reset();
  }

  function render(root) {
    if (!run.running && !run.elapsed && run.mode === 'down') run.total = store.state.timer.last || 300;
    const mode = h('div', { class: 'seg', role: 'radiogroup', aria: { label: '종류' } },
      [{ v: 'down', l: '타이머' }, { v: 'up', l: '스톱워치' }].map((o) => h('label', null,
        h('input', { type: 'radio', name: 'tmode', value: o.v, checked: run.mode === o.v, on: { change: () => { run.mode = o.v; reset(); CD.refresh(); } } }),
        h('span', { text: o.l }))));
    const presets = run.mode === 'down' ? h('div', { class: 'row-btns' },
      PRESETS.map((sec) => CD.ui.btn(sec / 60 + '분', () => { setTotal(sec); CD.refresh(); }, run.total === sec ? 'primary' : 'quiet', { aria: { pressed: String(run.total === sec) } })),
      CD.ui.btn('직접 정하기', customForm, 'quiet')) : null;
    const settings = h('div', { class: 'tool-row' }, mode, presets);
    view = {
      digits: h('p', { class: 'timer-digits', aria: { live: 'off' } }),
      start: CD.ui.btn('시작', toggle, 'primary big'),
      bar: run.mode === 'down' ? h('i', { style: { display: 'block', height: '100%', width: '100%', background: 'var(--ink)', 'border-radius': '6px', transition: 'width .1s linear' } }) : null,
      controls: settings.querySelectorAll('input, button'),
    };
    const barWrap = view.bar ? h('div', { style: { height: '10px', background: '#eef0f2', 'border-radius': '6px', overflow: 'hidden', margin: '0.5rem auto 0', 'max-width': '46rem' } }, view.bar) : null;
    root.append(CD.ui.page('타이머', [CD.ui.btn('크게 보기', () => CD.setBig(true), 'quiet teacher-only')],
      settings,
      h('div', { class: 'stage-card' },
        view.digits,
        barWrap,
        h('div', { class: 'play-bar' }, view.start, CD.ui.btn('처음으로', reset, 'big')),
        h('p', { class: 'help small teacher-only', style: { 'text-align': 'center', margin: '0.5rem auto 0' }, text: '스페이스바로 시작하고 멈춰요. 멈춘 상태에서 R을 누르면 처음으로 돌아가요.' }))));
    document.addEventListener('keydown', onKey);
    paint();
    if (run.running) startLoop();
  }

  CD.modules.register({
    id: 'timer',
    title: '타이머',
    group: 'play',
    order: 320,
    render,
    leave(changed) {
      if (changed) clearChimes();
      document.removeEventListener('keydown', onKey);
      view = null;
    },
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/qr.js ==== */
try {
/*
 * QR 코드 — 주소나 글을 교실 TV에 QR로 크게 띄운다
 * 학생들이 태블릿 카메라로 찍어 바로 연다. QR은 js/core/qrcode.js가 인터넷 없이 만든다.
 * 학습 사이트의 'QR' 단추로도 들어온다(CD.showQr). 최근에 만든 여덟 개를 남긴다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const store = CD.store;
  let current = null; // { text, title }

  function remember(item) {
    const s = store.state;
    s.qr.recent = [Object.assign({ at: Date.now() }, item)].concat(s.qr.recent.filter((r) => r.text !== item.text)).slice(0, 8);
    store.save();
  }
  function saveQr(text, title) {
    if (new TextEncoder().encode(text).length > 900) {
      CD.ui.toast('너무 길어요. 900바이트(한글 약 300자)까지 QR로 만들 수 있어요.');
      return false;
    }
    current = { text, title };
    remember(current);
    return true;
  }

  /** 다른 화면에서 QR을 띄울 때 */
  CD.showQr = (text, title) => {
    if (saveQr(String(text), String(title || ''))) CD.go('qr');
  };

  function render(root) {
    const s = store.state;
    if (!current && s.qr.recent.length) current = { text: s.qr.recent[0].text, title: s.qr.recent[0].title };
    const text = h('input', { type: 'text', id: 'qrText', maxlength: 1000, placeholder: '예: https://padlet.com/우리반', value: current ? current.text : '' });
    const title = h('input', { type: 'text', id: 'qrTitle', maxlength: 40, placeholder: '예: 우리 반 패들렛 (비워도 돼요)', value: current ? current.title : '' });
    const make = (e) => {
      if (e) e.preventDefault();
      const t = text.value.trim();
      if (!t) { CD.ui.toast('주소나 글을 넣어 주세요.'); text.focus(); return; }
      if (saveQr(t, title.value.trim())) CD.refresh();
    };
    const form = h('form', { class: 'qr-form teacher-only', on: { submit: make } },
      h('div', { class: 'field' }, h('label', { for: 'qrText', text: '주소나 글' }), text),
      h('div', { class: 'field' }, h('label', { for: 'qrTitle', text: '이름' }), title),
      h('div', { class: 'row-btns' }, h('button', { type: 'submit', class: 'btn primary', text: 'QR 만들기' })));

    let stage;
    if (current) {
      let svg = null;
      try { svg = CD.qrSvg(current.text, (current.title || current.text) + ' QR 코드'); } catch (e) { svg = null; }
      stage = h('div', { class: 'qr-stage' },
        svg || CD.ui.empty('QR로 만들 수 없어요', '글이 너무 길어요. 줄여서 다시 만들어 주세요.'),
        current.title ? h('p', { class: 'qr-title', text: current.title }) : null,
        h('p', { class: 'qr-text', text: current.text }));
    } else {
      stage = CD.ui.empty('아직 만든 QR 코드가 없어요', '주소를 넣고 ‘QR 만들기’를 누르면 화면에 크게 보여요. 학생들은 태블릿 카메라로 찍어서 바로 열어요.');
    }

    const linkChips = s.links.length ? h('div', { class: 'qr-side teacher-only' },
      h('h2', { text: '학습 사이트' }),
      h('div', { class: 'row-btns' }, s.links.slice(0, 12).map((l) => h('button', { type: 'button', class: 'btn sm quiet', text: l.title, on: { click: () => CD.showQr(l.url, l.title) } })))) : null;
    const recent = s.qr.recent.length ? h('div', { class: 'qr-side teacher-only' },
      h('h2', { text: '최근에 만든 QR' }),
      h('ul', { class: 'qr-recent' }, s.qr.recent.map((r) => h('li', null,
        h('button', { type: 'button', class: 'text-btn', text: r.title || r.text, title: r.text, on: { click: () => { current = { text: r.text, title: r.title }; CD.refresh(); } } }),
        h('button', { type: 'button', class: 'icon-btn sm', aria: { label: (r.title || r.text) + ' 지우기' }, on: { click: () => { s.qr.recent = s.qr.recent.filter((x) => x !== r); if (current && current.text === r.text) current = null; store.save(); CD.refresh(); } } }, CD.icon('close')))))) : null;

    root.append(CD.ui.page('QR 코드', [CD.ui.btn('크게 보기', () => CD.setBig(true), 'quiet teacher-only')],
      h('div', { class: 'qr-layout' },
        h('div', { class: 'qr-main' }, stage),
        h('div', { class: 'qr-aside teacher-only' }, form, linkChips, recent))));
  }

  CD.modules.register({ id: 'qr', title: 'QR 코드', group: 'play', order: 330, render });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/quiet.js ==== */
try {
/*
 * 조용히 신호등 — 마이크로 교실 소리 크기를 재서 신호등으로 보여 준다
 * 소리는 녹음하지 않고 이 브라우저 안에서 크기만 잰다. 아무 데도 보내지 않는다.
 * 초록(조용해요)·노랑(조금 커요)·빨강(너무 커요). 민감도로 교실에 맞추고, 초록으로 지낸 시간을 센다.
 * 신호등이라 이 화면에서만 초록·노랑·빨강을 쓴다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const store = CD.store;

  let audio = null;   // { ctx, stream, analyser, buf }
  let starting = null;
  let raf = 0;
  let level = 0;      // 부드럽게 만든 소리 크기 0~100
  let light = 'green';
  let quietMs = 0;    // 초록으로 지낸 시간
  let lastT = 0;
  let want = 'green'; // 바뀌려는 불
  let wantSince = 0;  // 그 불이 이어진 때부터(0.6초 넘게 이어져야 바꾼다: 문턱에서 깜빡이지 않게)
  let els = null;
  let error = '';

  const LABEL = { green: '조용해요', yellow: '조금 커요', red: '너무 커요' };
  const YELLOW = 45;
  const RED = 70;

  function threshold(base) {
    return base - (store.state.quiet.sens - 5) * 5; // 1(둔하게) ~ 10(예민하게)
  }
  function lightFor(v) {
    if (v >= threshold(RED)) return 'red';
    if (v >= threshold(YELLOW)) return 'yellow';
    return 'green';
  }

  function stopTracks(stream) { stream.getTracks().forEach((t) => t.stop()); }

  async function start() {
    if (audio || starting) return;
    error = '';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { error = '이 브라우저에서는 마이크를 쓸 수 없어요.'; CD.refresh(); return; }
    const request = Symbol();
    starting = request;
    CD.refresh();
    let stream;
    let ctx;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (starting !== request) { stopTracks(stream); return; }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      ctx = new Ctx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      audio = { ctx, stream, analyser, buf: new Float32Array(analyser.fftSize) };
      starting = null;
      level = 0;
      light = want = 'green';
      wantSince = 0;
      lastT = performance.now();
    } catch (e) {
      if (stream) stopTracks(stream);
      if (ctx) ctx.close().catch(() => {});
      if (starting !== request) return;
      starting = null;
      error = e && e.name === 'NotAllowedError' ? '마이크를 쓰도록 허락해 주세요. 주소창의 마이크 표시에서 허락할 수 있어요.'
        : e && e.name === 'NotFoundError' ? '마이크를 찾지 못했어요. 마이크가 연결돼 있는지 확인해 주세요.'
          : '마이크를 켜지 못했어요.';
    }
    CD.refresh();
    if (audio) loop();
  }

  function stop() {
    starting = null;
    cancelAnimationFrame(raf);
    raf = 0;
    if (audio) {
      stopTracks(audio.stream);
      audio.ctx.close().catch(() => {});
      audio = null;
    }
  }

  function loop() {
    if (!audio) return;
    raf = requestAnimationFrame(loop);
    audio.analyser.getFloatTimeDomainData(audio.buf);
    let sum = 0;
    for (let i = 0; i < audio.buf.length; i++) sum += audio.buf[i] * audio.buf[i];
    const rms = Math.sqrt(sum / audio.buf.length);
    const db = 20 * Math.log10(rms + 1e-8);            // 대략 -60(조용) ~ -10(아주 시끄러움)
    const raw = Math.max(0, Math.min(100, ((db + 60) / 50) * 100));
    level += (raw - level) * (raw > level ? 0.25 : 0.04);  // 커질 때는 빨리, 작아질 때는 천천히
    const now = performance.now();
    const next = lightFor(level);
    if (light === 'green') quietMs += now - lastT;
    lastT = now;
    if (next !== want) { want = next; wantSince = now; }
    if (want !== light && now - wantSince >= 600) { light = want; paintLight(); }
    if (els) {
      els.meter.style.setProperty('width', Math.round(level) + '%');
      const sec = Math.floor(quietMs / 1000);
      els.timer.textContent = Math.floor(sec / 60) + '분 ' + String(sec % 60).padStart(2, '0') + '초';
    }
  }

  function paintLight() {
    if (!els) return;
    els.box.dataset.light = audio ? light : '';
    els.word.textContent = audio ? LABEL[light] : '신호등이 꺼져 있어요';
  }

  function render(root) {
    const s = store.state;
    const lamp = (c) => h('span', { class: 'lamp ' + c });
    const box = h('div', { class: 'signal', role: 'img', aria: { label: '조용히 신호등' } }, lamp('red'), lamp('yellow'), lamp('green'));
    const word = h('p', { class: 'signal-word', aria: { live: 'polite' } });
    const meter = h('span', { class: 'meter-fill' });
    const yellow = h('i', { class: 'mark y' });
    const red = h('i', { class: 'mark r' });
    const paintMarks = () => { yellow.style.left = threshold(YELLOW) + '%'; red.style.left = threshold(RED) + '%'; };
    const timer = h('b', { class: 'num', text: '0분 00초' });
    els = { box, word, meter, timer };
    const sens = h('input', { type: 'range', min: 1, max: 10, step: 1, value: s.quiet.sens, aria: { label: '민감도' }, on: { input: (e) => {
      s.quiet.sens = Number(e.target.value);
      store.save();
      paintMarks();
      light = want = lightFor(level);
      wantSince = performance.now();
      paintLight();
    } } });
    root.append(CD.ui.page('조용히 신호등', [
      audio ? CD.ui.btn('멈추기', () => { stop(); CD.refresh(); }) : CD.ui.btn(starting ? '마이크를 켜는 중이에요' : '시작', start, 'primary', { disabled: !!starting }),
      CD.ui.btn('시간 다시 재기', () => { quietMs = 0; }, 'quiet teacher-only'),
      CD.ui.btn('크게 보기', () => CD.setBig(true), 'quiet teacher-only'),
    ],
    h('div', { class: 'quiet-stage' },
      box,
      h('div', { class: 'quiet-info' },
        word,
        h('div', { class: 'meter', aria: { hidden: 'true' } }, meter, yellow, red),
        h('p', { class: 'quiet-time' }, '조용히 지낸 시간 ', timer),
        error ? h('p', { class: 'help', text: error }) : null)),
    h('div', { class: 'tool-row teacher-only', style: { 'margin-top': '1.2rem' } },
      h('label', { class: 'sens' }, h('span', { text: '민감도' }), h('small', { text: '둔하게' }), sens, h('small', { text: '예민하게' }))),
    h('p', { class: 'help small teacher-only', text: '소리는 녹음하지 않고 이 브라우저 안에서 크기만 재요. 아무 데도 보내지 않아요. 교실이 조용한데 노랑이 자주 뜨면 민감도를 낮추세요.' })));
    paintLight();
    paintMarks();
  }

  CD.modules.register({
    id: 'quiet',
    title: '조용히 신호등',
    group: 'play',
    order: 340,
    render,
    // 다른 화면으로 가면 마이크를 끈다(같은 화면을 다시 그릴 때는 그대로)
    leave(changed) { if (changed) { stop(); quietMs = 0; } els = null; },
  });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/modules/settings.js ==== */
try {
/*
 * 설정 — 대시보드 이름, 쓰는 기능 켜고 끄기, 소리, 백업과 복원, 새 학년도 시작
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const B = CD.backupFile;
  const retentionNote = '되돌리기 사본은 ' + store.PREVIOUS_DAYS + '일 뒤 저절로 지워져요.';
  let updateBackupStatus = null;
  let updatePrevious = null;
  B.onChange(() => { if (updateBackupStatus) updateBackupStatus(); });
  store.onChange((s, why) => { if (why === 'previous-change' && updatePrevious) updatePrevious(); });

  const FEATURE_INFO = {
    attendance: '날마다 결석·지각·조퇴·결과, 달별로 모아 보기',
    notes: '학생마다 날짜·영역별로 쌓는 관찰 기록',
    grades: '수행평가 3단계와 단원평가 점수 기록',
    seats: '교실 줄·칸에 맞춘 자리 배치와 무작위 자리 바꾸기',
    qr: '주소나 글을 TV에 QR로 크게 띄우기',
    meal: '나이스에서 받아 오는 이번 주 급식과 학사일정',
    praise: '반 전체가 칭찬 도장을 모아 목표를 채우는 온도계',
    quiet: '마이크로 교실 소리 크기를 재는 신호등(녹음하지 않음)',
    timetable: '요일과 교시로 짠 기초시간표',
    notice: '날마다 쓰는 알림장',
    homework: '과제를 낸 학생에게 도장',
    forms: '안내장·신청서 회수 확인',
    reading: '날마다 아침독서 확인',
    lunch: '날마다 급식을 다 먹었는지 확인',
    roles: '역할을 맡은 학생과 날마다 확인',
    missions: '반 전체 미션 성공 확인',
    students: '모든 체크가 함께 쓰는 명단',
    budget: '받은 돈과 쓴 돈 장부',
    tasks: '교사 업무의 마감일과 반복할 날 정하기',
    events: '학교·학급 행사와 D-day, 구글 시트의 학교 일정',
    links: '자주 여는 학습 사이트',
    games: '초성 퀴즈, OX 퀴즈, 스피드 퀴즈, 가위바위보, 빙고 등 게임 아홉 가지',
    pick: '돌림판, 순서 정하기, 모둠 나누기',
    timer: '활동 시간 타이머와 스톱워치',
  };

  function ago(ts) {
    if (!ts) return '아직 한 번도 저장하지 않았어요';
    const days = Math.floor((Date.now() - ts) / 86400000);
    return '마지막 백업: ' + (days <= 0 ? '오늘' : days + '일 전') + ' (' + D.longDate(D.iso(new Date(ts))) + ')';
  }

  /** 방금·n분 전·오늘 몇 시·날짜 */
  function when(ts) {
    if (!ts) return '';
    const min = Math.floor((Date.now() - ts) / 60000);
    if (min < 1) return '방금';
    if (min < 60) return min + '분 전';
    const t = new Date(ts);
    if (D.iso(t) === D.iso()) return '오늘 ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
    return D.longDate(D.iso(t));
  }

  /** 자동 백업 파일 (크롬·엣지·웨일) */
  function autoBackup() {
    const st = B.status();
    const box = h('div', { class: 'auto-backup' }, h('h3', { text: '자동 백업 파일' }));
    if (!st.supported) {
      box.append(h('p', { class: 'help small', text: '이 브라우저에서는 자동 백업 파일을 쓸 수 없어요. 크롬, 엣지, 웨일에서 열면 쓸 수 있어요. 그때까지는 아래 ‘백업 파일 저장’을 자주 눌러 주세요.' }));
      return box;
    }
    if (st.active) {
      box.append(...[
        h('p', { class: 'help' }, h('b', { text: st.failed ? '자동 백업에 실패했어요. ' : '자동 백업 중이에요. ' }), '‘' + st.name + '’' + (st.lastAt ? ' · 마지막 저장 ' + when(st.lastAt) : '') + '.'),
        st.failed ? h('p', { class: 'help small', text: '마지막에 파일에 쓰지 못했어요. 파일이 옮겨졌거나 지워졌다면 새 자동 백업 파일을 다시 정해 주세요.' }) : null,
        h('div', { class: 'row-btns' }, CD.ui.btn('지금 저장', () => B.saveNow()), CD.ui.btn('다른 파일로 바꾸기', () => B.create(), 'quiet'), CD.ui.btn('그만 쓰기', () => B.stop(), 'quiet')),
      ].filter(Boolean));
      return box;
    }
    if (st.paused) {
      box.append(
        h('p', { class: 'help', text: '‘' + st.name + '’에 자동 백업하다가 멈췄어요. 브라우저를 다시 켜면 쓰기를 한 번 다시 허락해야 해요.' }),
        h('div', { class: 'row-btns' }, CD.ui.btn('이어서 저장하기', () => B.resume(), 'primary'), CD.ui.btn('그만 쓰기', () => B.stop(), 'quiet')));
      return box;
    }
    box.append(
      h('p', { class: 'help', text: '파일 하나를 정해 두면 자료가 바뀔 때마다 그 파일에 저절로 저장해요. 구글 드라이브나 원드라이브처럼 동기화되는 폴더에 두면 다른 컴퓨터에서도 같은 파일을 불러와 이어 쓸 수 있어요.' }),
      h('p', { class: 'help small', text: '다시 켜면 자료가 지워지는 학교 컴퓨터라면 아침마다 ‘자동 백업 파일 불러와 이어 쓰기’를 눌러 그 파일에서 되살려요.' }),
      h('div', { class: 'row-btns' }, CD.ui.btn('새 자동 백업 파일 만들기', () => B.create(), 'primary'), CD.ui.btn('자동 백업 파일 불러와 이어 쓰기', () => B.openAndContinue())));
    return box;
  }

  function replaceFailed() {
    CD.ui.toast('바로 전 자료를 남기고 바꾸지 못했어요. 이 브라우저의 저장 공간을 확인해 주세요.');
  }

  async function restore(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { CD.ui.toast('파일이 너무 커요. 이 대시보드에서 저장한 백업 파일을 골라 주세요.'); return; }
    let text;
    try { text = await file.text(); } catch (e) { CD.ui.toast('파일을 읽지 못했어요.'); return; }
    const next = store.parseBackup(text);
    if (!next) { CD.ui.toast('학급 대시보드 백업 파일이 아니에요. 다른 파일을 골라 주세요.'); return; }
    const ok = await CD.ui.confirm({
      title: '백업 파일로 되살리기',
      body: '‘' + next.profile.title + '’ 백업(학생 ' + next.students.length + '명)으로 바꿀까요? 지금 자료는 설정에서 되돌릴 수 있어요. ' + retentionNote + ' 자동 백업을 쓰고 있다면 기존 파일 연결은 끊겨요.',
      ok: '되살리기', danger: true,
    });
    if (!ok) return;
    if (!store.replace(next)) { replaceFailed(); return; }
    CD.ui.toast('백업 파일로 되살렸어요.');
    CD.go('home');
  }

  function previousBackup() {
    const prev = store.previous();
    if (!prev) return null;
    const expected = { id: prev.id, at: prev.at };
    const date = (ts) => {
      const t = new Date(ts);
      return t.getFullYear() + '년 ' + D.longDate(D.iso(t));
    };
    const reasons = {
      restore: '백업 파일을 불러오기 전', 'auto-restore': '자동 백업 파일을 불러오기 전',
      sample: '예시를 지우기 전', 'new-year': '새 학년도를 시작하기 전', undo: '되돌리기 전',
    };
    const desc = reasons[prev.reason] || '바로 전';
    const undo = async () => {
      const ok = await CD.ui.confirm({
        title: '바로 전 상태로 되돌리기',
        body: desc + ' 자료로 되돌릴까요? 지금 자료는 다시 되돌릴 수 있게 남겨요. ' + retentionNote + ' 자동 백업을 쓰고 있다면 기존 파일 연결은 끊겨요.',
        ok: '되돌리기', danger: true,
      });
      if (!ok) return;
      if (!store.restorePrevious(expected)) { CD.ui.toast('바로 전 자료로 되돌리지 못했어요. 남은 사본과 브라우저 저장 공간을 확인해 주세요.'); return; }
      CD.ui.toast('바로 전 자료로 돌아왔어요.');
      CD.go('home');
    };
    const remove = async () => {
      const ok = await CD.ui.confirm({
        title: '바로 전 자료 지우기',
        body: '브라우저에 남겨 둔 바로 전 자료를 지울까요? 지우면 이 사본으로 되돌릴 수 없어요.',
        ok: '지우기', danger: true,
      });
      if (!ok) return;
      if (!store.removePrevious(expected)) { CD.ui.toast('바로 전 자료를 지우지 못했어요. 남은 사본을 확인해 주세요.'); return; }
      CD.ui.toast('바로 전 자료를 지웠어요.');
    };
    return h('div', { class: 'auto-backup' },
      h('p', { class: 'help small', text: desc + ' 자료예요. ' + date(prev.at) + '에 만들었어요. ' + date(prev.expiresAt) + '에 저절로 지워져요.' }),
      h('div', { class: 'row-btns' }, CD.ui.btn('바로 전 상태로 되돌리기', undo), CD.ui.btn('바로 전 자료 지우기', remove, 'quiet')));
  }

  function unreadableBackups() {
    const copies = store.unreadableCopies();
    if (!copies.length) return null;
    return h('div', { class: 'auto-backup' },
      h('h3', { text: '읽지 못한 옛 자료' }),
      h('p', { class: 'help small', text: '읽지 못한 자료도 원래 내용 그대로 파일로 받아 둘 수 있어요.' }),
      copies.map(({ key, at }, i) => h('div', { class: 'row-btns' },
        h('span', { class: 'help', text: '자료 ' + (i + 1) + (at ? ' · ' + when(at) : '') }),
        CD.ui.btn('내려받기', () => {
          const text = store.unreadableText(key);
          if (text === null) { CD.ui.toast('이 자료를 읽지 못했어요.'); return; }
          CD.download('학급대시보드-읽지못한자료-' + (at || i + 1) + '.txt', text, 'text/plain;charset=utf-8');
        }, 'quiet sm', { aria: { label: '읽지 못한 자료 ' + (i + 1) + ' 내려받기' } }),
        CD.ui.btn('지우기', async () => {
          const ok = await CD.ui.confirm({ title: '읽지 못한 자료 지우기', body: '이 자료를 브라우저에서 지울까요? 남겨 둘 내용이라면 먼저 파일로 내려받아 주세요.', ok: '지우기', danger: true });
          if (!ok) return;
          if (!store.removeUnreadable(key)) { CD.ui.toast('읽지 못한 자료를 지우지 못했어요.'); return; }
          CD.refresh();
        }, 'quiet sm', { aria: { label: '읽지 못한 자료 ' + (i + 1) + ' 지우기' } }))));
  }

  async function startNewYear(v) {
    const ok = await CD.ui.confirm({
      title: '지난 학년도 백업 받기',
      body: '먼저 백업 파일을 받아 주세요. 파일을 받은 뒤 새 학년도를 시작하면 지난 학년도 학생 명단과 기록을 비워요. ' + retentionNote + ' 자동 백업을 쓰고 있다면 기존 파일 연결은 끊겨요.',
      beforeOk: { label: '백업 파일 저장', run: B.download, required: true },
      ok: '백업을 받았어요. 새로 시작하기', danger: true,
    });
    if (!ok) return;
    const started = store.startNewYear({
      title: v.title.slice(0, 40), year: v.year.slice(0, 20),
      timetable: v.keep.includes('timetable') || v.keep.includes('subjects'), timetableSubjects: v.keep.includes('subjects'),
      links: v.keep.includes('links'), roles: v.keep.includes('roles'), games: v.keep.includes('games'), tasks: v.keep.includes('tasks'),
    });
    if (!started) { replaceFailed(); return; }
    CD.ui.toast('새 학년도를 시작했어요. 학생 명단부터 넣어 주세요.');
    CD.go('students');
  }

  function newYear() {
    const s = store.state;
    const thisYear = new Date().getFullYear();
    CD.ui.form({
      title: '새 학년도 시작하기',
      submit: '백업 받으러 가기',
      fields: [
        { name: 'title', label: '새 대시보드 이름', value: s.profile.title, required: true, placeholder: '예: 4학년 1반' },
        { name: 'year', label: '학년도', value: (new Date().getMonth() >= 10 ? thisYear + 1 : thisYear) + '학년도' },
        { name: 'keep', label: '새 학년에도 그대로 둘 것', type: 'checks', value: ['timetable', 'links', 'games'], options: [
          { value: 'timetable', label: '교시 시간' },
          { value: 'subjects', label: '시간표 과목' },
          { value: 'links', label: '학습 사이트' },
          { value: 'roles', label: '1인1역 역할 이름' },
          { value: 'games', label: '게임 문제' },
          { value: 'tasks', label: '업무 할 일' },
        ], hint: '업무 할 일은 아직 끝내지 않은 것만 옮겨요.' },
      ],
      onSubmit(v) { queueMicrotask(() => startNewYear(v)); },
    });
  }

  function render(root) {
    const s = store.state;
    const profileInput = (name, id, maxlength, placeholder) => h('input', { type: 'text', name, id, maxlength, value: s.profile[name], placeholder });
    const saveProfile = (e) => {
      if (e.isComposing) return;
      const { name, value, maxLength } = e.target;
      const next = value.trim().slice(0, maxLength) || (name === 'title' ? '우리 반' : '');
      if (s.profile[name] === next) return;
      s.profile[name] = next;
      store.save();
    };
    const profile = h('section', { class: 'section' },
      h('h2', { text: '대시보드 이름과 급훈' }),
      h('form', { class: 'form-grid ruled', style: { 'padding-top': '1rem' }, on: { input: saveProfile, compositionend: saveProfile, submit: (e) => e.preventDefault() } },
        h('div', { class: 'field' }, h('label', { for: 'setTitle', text: '이름 (목차 맨 위에 보여요)' }), profileInput('title', 'setTitle', 40)),
        h('div', { class: 'field' }, h('label', { for: 'setYear', text: '학년도' }), profileInput('year', 'setYear', 20)),
        h('div', { class: 'field', style: { 'grid-column': '1 / -1' } }, h('label', { for: 'setMotto', text: '급훈 (오늘 화면 가운데에 보여요)' }), profileInput('motto', 'setMotto', 60, '예: 서로 돕고 함께 웃는 반')),
        h('p', { class: 'help small', style: { 'grid-column': '1 / -1' }, text: '적는 대로 저장해요.' })));

    // 자료가 어디에 남는지 설정 맨 위에서 먼저 알린다. 바깥 전송은 index.html의 보안 규칙(CSP)이 막는다
    const local = h('section', { class: 'section' },
      h('h2', { text: '자료가 저장되는 곳' }),
      h('div', { class: 'ruled', style: { 'padding-top': '0.8rem', display: 'grid', gap: '0.5rem' } },
        h('p', { class: 'help', text: '입력한 내용은 이 컴퓨터의 브라우저에만 저장되고 밖으로 나가지 않아요. 학생 이름, 출결, 관찰 기록, 평가 결과를 포함한 어떤 자료도 인터넷으로 보내지 않아요.' }),
        h('p', { class: 'help small', text: '브라우저가 다른 곳으로 자료를 보내지 못하게 막아 두었어요. 열어 둔 곳은 두 곳이에요. 나이스 교육정보 개방 포털에는 급식과 학사일정을 받으려고 학교를 고른 뒤에만 학교 코드와 날짜를 보내요. 구글 시트는 학교 일정 주소를 넣은 뒤에만 그 시트를 읽어 오고 시트에는 아무것도 쓰지 않아요. 자료가 이 컴퓨터를 떠나는 때는 직접 백업 파일이나 CSV 파일로 저장하거나 인쇄할 때뿐이에요.' })));

    // 급식과 학사일정 (나이스)
    const ne = s.neis;
    const neis = h('section', { class: 'section' },
      h('h2', { text: '급식과 학사일정 (나이스)' }),
      h('div', { class: 'ruled', style: { 'padding-top': '0.8rem', display: 'grid', gap: '0.7rem' } },
        ne.code
          ? h('p', { class: 'help' }, h('b', { text: ne.name }), ' 급식과 학사일정을 받아 와요.' + (ne.key ? ' 인증키를 쓰고 있어요.' : ' 인증키 없이 받아요(학사일정은 한 주에 다섯 개까지).'))
          : h('p', { class: 'help', text: '학교를 고르면 나이스 교육정보 개방 포털에서 이번 주 급식과 다가오는 학사일정을 받아 와요. 보내는 것은 학교 코드와 날짜뿐이에요.' }),
        h('div', { class: 'row-btns' },
          CD.ui.btn(ne.code ? '학교 바꾸기' : '학교 고르기', () => CD.neisPickSchool(), ne.code ? '' : 'primary'),
          CD.ui.btn(ne.key ? '인증키 바꾸기' : '인증키 넣기', () => CD.neisEditKey(), 'quiet'),
          ne.code ? CD.ui.btn('그만 받기', () => CD.neisForget(), 'quiet') : null)));

    // 학교 일정 (구글 시트)
    const ss = CD.schoolSheet;
    const sst = ss ? ss.status() : null;
    const sheet = ss ? h('section', { class: 'section' },
      h('h2', { text: '학교 일정 (구글 시트)' }),
      h('div', { class: 'ruled', style: { 'padding-top': '0.8rem', display: 'grid', gap: '0.7rem' } },
        h('p', { class: 'help', text: sst.url
          ? '연결한 구글 시트에서 학교 일정을 읽어 행사 목록과 오늘 화면에 함께 보여 줘요. 세 시간마다 저절로 다시 받아요.'
          : '학교 일정을 적는 구글 시트 주소를 넣으면 주간·월중 일정을 읽어 학교 행사로 보여 줘요. 시트에는 아무것도 쓰지 않아요.' }),
        sst.error ? h('p', { class: 'help small', text: sst.error }) : null,
        h('div', { class: 'row-btns' },
          CD.ui.btn(sst.url ? '주소 바꾸기' : '구글 시트 연결', ss.connect, sst.url ? '' : 'primary'),
          sst.url ? CD.ui.btn(sst.busy ? '받는 중…' : '지금 동기화', ss.syncNow, 'quiet', sst.busy ? { disabled: true } : null) : null,
          sst.url ? CD.ui.btn('연결 끊기', ss.forget, 'quiet') : null))) : null;

    const features = h('section', { class: 'section' },
      h('h2', { text: '쓰는 기능' }),
      h('p', { class: 'help small', style: { 'margin-bottom': '0.6rem' }, text: '끈 기능은 목차와 오늘 화면에서 사라져요. 다시 켜면 적어 둔 자료가 그대로 나와요.' }),
      h('ul', { class: 'feature-list' }, CD.modules.list().filter((m) => !m.always && !m.bottom && !m.hidden).map((m) => {
        const key = m.feature || m.id;
        const input = h('input', { type: 'checkbox', checked: store.isOn(key), on: { change: (e) => { s.features[key] = e.target.checked; store.save(key); } } });
        return h('li', null,
          h('span', null, h('b', { text: m.title }), h('span', { class: 'fd', text: FEATURE_INFO[key] || '' })),
          h('label', { class: 'switch', aria: { label: m.title + ' 켜기' } }, input, h('span', { class: 'track' })));
      })));

    const soundInput = h('input', { type: 'checkbox', checked: s.prefs.sound, on: { change: (e) => { s.prefs.sound = e.target.checked; store.save(); if (e.target.checked) CD.sound.unlock(); } } });
    const sound = h('section', { class: 'section' },
      h('h2', { text: '소리' }),
      h('div', { class: 'ruled', style: { 'padding-top': '0.8rem' } },
        h('label', { class: 'switch' }, soundInput, h('span', { class: 'track' }), h('span', { text: '도장, 돌림판, 게임, 타이머 소리 내기' }))));

    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, on: { change: (e) => { restore(e.target.files[0]); e.target.value = ''; } } });
    const lastBackup = h('p', { class: 'help small', text: ago(s.meta.lastBackupAt) });
    const before = h('div');
    updatePrevious = () => {
      const copy = previousBackup();
      if (copy) before.replaceChildren(copy);
      else before.replaceChildren();
      before.hidden = !copy;
    };
    updatePrevious();
    const auto = h('div', null, autoBackup());
    updateBackupStatus = () => {
      lastBackup.textContent = ago(store.state.meta.lastBackupAt);
      auto.replaceChildren(autoBackup());
    };
    const backup = h('section', { class: 'section' },
      h('h2', { text: '백업과 복원' }),
      h('div', { class: 'ruled', style: { 'padding-top': '0.8rem', display: 'grid', gap: '0.8rem' } },
        h('p', { class: 'help', text: '자료는 이 컴퓨터의 브라우저에만 저장돼요. 백업 파일에는 출결, 관찰 기록, 평가 결과도 들어 있으니 안전한 곳에 두세요. 학교 컴퓨터는 다시 켜면 지워지기도 하니 일주일에 한 번쯤 백업 파일을 저장해 두세요. 다른 컴퓨터에서는 ‘백업 파일 불러오기’로 똑같이 되살려요.' }),
        lastBackup,
        h('div', { class: 'row-btns' }, CD.ui.btn('백업 파일 저장', B.download, 'primary'), CD.ui.btn('백업 파일 불러오기', () => file.click()), file),
        before, unreadableBackups(), auto));

    const year2 = h('section', { class: 'section' },
      h('h2', { text: '새 학년도' }),
      h('div', { class: 'ruled', style: { 'padding-top': '0.8rem', display: 'grid', gap: '0.8rem' } },
        h('p', { class: 'help', text: '학년이나 학급이 바뀌면 지난 자료를 백업 파일로 남기고 새로 시작해요. 교시 시간이나 학습 사이트처럼 그대로 쓸 것은 고를 수 있어요.' }),
        h('div', { class: 'row-btns' }, CD.ui.btn('새 학년도 시작하기', newYear))));

    const about = h('section', { class: 'section' },
      h('h2', { text: '이 대시보드는' }),
      h('div', { class: 'ruled', style: { 'padding-top': '0.8rem', display: 'grid', gap: '0.5rem' } },
        h('p', { class: 'help', text: '로그인도 서버도 없어요. 학생 이름과 기록은 어디에도 보내지 않고 방문 기록도 모으지 않아요. 뽑기와 게임의 무작위는 브라우저의 암호용 난수로 정해요.' }),
        h('p', { class: 'help' }, h('a', { href: 'https://github.com/Eunhorang/class-dashboard', target: '_blank', rel: 'noopener', text: 'GitHub에서 소스 보기' }), ' · ', h('a', { href: 'https://eunhorang.github.io/bingle-wheel/', target: '_blank', rel: 'noopener', text: '빙글빙글 돌림판' }))));

    root.append(CD.ui.page('설정', [], h('div', { class: 'settings' }, local, profile, features, neis, sheet, sound, backup, year2, about)));
  }

  CD.modules.register({ id: 'settings', title: '설정', group: 'manage', order: 999, always: true, bottom: true, render, leave() { updateBackupStatus = null; updatePrevious = null; } });
})(window.CD = window.CD || {});
} catch (e) { setTimeout(() => { throw e; }); }

/* ==== js/start.js ==== */
try {
/* 모든 기능이 등록된 뒤에 시작한다 */
try {
  CD.boot();
} finally {
  // 스크립트가 오기 전에 보이던 뼈대(index.html의 #boot)를 본문을 그린 같은 순간에 지운다
  const boot = document.getElementById('boot');
  if (boot) boot.remove();
}
} catch (e) { setTimeout(() => { throw e; }); }
