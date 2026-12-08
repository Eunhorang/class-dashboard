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
