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
