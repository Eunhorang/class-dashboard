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
