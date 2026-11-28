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
