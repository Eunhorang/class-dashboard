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
