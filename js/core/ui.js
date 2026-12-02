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
