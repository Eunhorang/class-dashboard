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
