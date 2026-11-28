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
