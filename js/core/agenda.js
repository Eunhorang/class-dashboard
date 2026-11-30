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
