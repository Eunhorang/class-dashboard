/*
 * 행사 — 학교와 학급 행사 안내
 * 다가오는 행사는 D-day와 함께 오늘 화면에도 보인다.
 * 구글 시트를 연결하면 학교 일정(주간·월중 계획)을 읽어 와 학교 행사로 함께 보여 준다(js/core/school-sheet.js).
 * 시트에서 온 일정은 여기서 고치지 않고 시트에서 고친다.
 */
(function (CD) {
  'use strict';

  const h = CD.h;
  const D = CD.date;
  const store = CD.store;
  const SHEET_DAYS = 60; // 시트 일정은 앞으로 두 달만 목록에 보인다

  function edit(ev) {
    const s = store.state;
    CD.ui.form({
      title: ev ? '행사 고치기' : '행사 추가',
      submit: ev ? '저장' : '추가',
      fields: [
        { name: 'title', label: '행사 이름', value: ev ? ev.title : '', required: true, placeholder: '예: 현장체험학습', wide: true },
        { name: 'date', label: '날짜', type: 'date', value: ev ? ev.date : D.addDays(D.iso(), 7), required: true },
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

  /** 구글 시트 연결 상태와 단추 */
  function sheetSection() {
    const ss = CD.schoolSheet;
    const st = ss.status();
    if (!st.url) {
      return h('section', { class: 'section' },
        h('h2', { text: '학교 일정 (구글 시트)' }),
        h('div', { class: 'ruled', style: { 'padding-top': '0.8rem', display: 'grid', gap: '0.7rem' } },
          h('p', { class: 'help', text: '학교 일정을 구글 시트에 적고 있다면 시트 주소를 넣어 두세요. 주간·월중 일정을 읽어 와 학교 행사로 함께 보여 주고 오늘 화면의 다가오는 행사에도 띄워요.' }),
          h('div', { class: 'row-btns' }, CD.ui.btn('구글 시트 연결', ss.connect, 'primary'))));
    }
    const status = st.busy && !st.at ? '구글 시트에서 일정을 받는 중이에요.'
      : st.at ? when(st.at) + '에 일정 ' + st.total + '개를 받았어요. ' + (st.off.length ? CD.ko.josa(st.off.join('·'), '은/는') + ' 숨기고 목록에는' : '목록에는') + ' 앞으로 두 달 치만 보여 줘요.'
      : '아직 일정을 받지 못했어요.';
    return h('section', { class: 'section' },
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

  function render(root) {
    const s = store.state;
    const today = D.iso();
    const ss = CD.schoolSheet;
    if (ss) ss.ensure();
    const st = ss ? ss.status() : null;
    const own = s.events.slice().sort((a, b) => a.date.localeCompare(b.date));
    const sheet = ss ? ss.items(s.events).filter((x) => (x.end || x.date) >= today && D.daysFrom(x.date) <= SHEET_DAYS) : [];
    // 진행 중인 여러 날 일정은 오늘 자리에 둔다
    const up = own.filter((e) => D.daysFrom(e.date) >= 0).map((e) => ({ date: e.date, el: () => ownRow(e, false) }))
      .concat(sheet.map((x) => ({ date: x.date < today ? today : x.date, now: x.date < today, el: () => sheetRow(x, today) })))
      .sort((a, b) => a.date.localeCompare(b.date) || (b.now ? 1 : 0) - (a.now ? 1 : 0));
    const past = own.filter((e) => D.daysFrom(e.date) < 0).reverse().slice(0, 10);
    const actions = [
      ss ? (st.url
        ? CD.ui.btn(st.busy ? '받는 중…' : '시트 동기화', ss.syncNow, 'quiet', st.busy ? { disabled: true } : null)
        : CD.ui.btn('구글 시트 연결', ss.connect, 'quiet')) : null,
      CD.ui.btn('행사 추가', () => edit(null), 'primary'),
    ].filter(Boolean);
    const neis = CD.neis && CD.neis.on() ? (CD.neis.ensure(), CD.neis.schedule()) : [];
    const neisSec = CD.neis && CD.neis.on() ? h('section', { class: 'section' },
      h('h2', { text: '학사일정 (나이스)' }),
      neis.length ? h('ul', { class: 'items' }, neis.map((x) => h('li', null, h('div', { class: 'row' },
        h('span', { class: 't', text: x.name }),
        h('span', { class: 'count num' }, h('b', { text: D.dday(x.date) })),
        h('span', { class: 'meta', text: D.longDate(x.date) + (x.end && x.end !== x.date ? ' ~ ' + D.longDate(x.end) : '') + (x.off ? ' · 휴업일' : '') })))))
        : CD.ui.empty(CD.neis.loading() ? '학사일정을 받아 오는 중이에요' : '앞으로 8주 안의 학사일정이 없어요'),
      h('p', { class: 'help small', style: { 'margin-top': '0.6rem' }, text: '나이스 교육정보 개방 포털에서 받아 와요. 오늘 화면의 다가오는 행사에도 ‘학사’로 함께 보여요.' })) : null;
    const upSec = h('section', { class: 'section' },
      h('h2', { text: '다가오는 행사' }),
      up.length
        ? grouped(up, today).map((g) => h('div', { class: 'ev-group' }, h('h3', { text: g.label }), h('ul', { class: 'items' }, g.list.map((it) => it.el()))))
        : own.length || (st && st.url)
          ? CD.ui.empty('다가오는 행사가 없어요')
          : CD.ui.empty('등록된 행사가 없어요', '학교 행사와 학급 행사를 넣으면 오늘 화면에 D-day로 보여요.', CD.ui.btn('행사 추가', () => edit(null), 'primary')));
    root.append(CD.ui.page('행사', actions,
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
  });
})(window.CD = window.CD || {});
