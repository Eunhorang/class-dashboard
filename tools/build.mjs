#!/usr/bin/env node
/*
 * 학급 대시보드 묶기 스크립트 (외부 패키지 없음, Node 18 이상)
 *
 *   node tools/build.mjs          js/ 원본을 js/app.bundle.js 하나로 묶고, index.html과 sw.js의 ?v= 값과 VERSION을 맞춘다
 *   node tools/build.mjs --check  아무것도 쓰지 않고 묶은 파일과 ?v= 값이 원본과 맞는지만 본다(어긋나면 종료 코드 1)
 *
 * 원본(js/core, js/modules, js/data, js/app.js, js/start.js)을 고친 뒤 이 스크립트를 한 번 돌리면 된다.
 * ?v= 값은 파일 내용으로 만든 짧은 해시라서 손으로 숫자를 올리지 않는다.
 * 묶는 순서는 아래 SOURCES 순서 그대로다(예전 index.html의 <script> 순서). 새 파일을 만들면 여기에 넣는다.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');

const SOURCES = [
  'js/core/util.js',
  'js/core/korean.js',
  'js/core/store.js',
  'js/core/sound.js',
  'js/core/wheel.js',
  'js/core/ui.js',
  'js/core/backup.js',
  'js/core/qrcode.js',
  'js/core/school-sheet.js',
  'js/core/agenda.js',
  'js/app.js',
  'js/modules/home.js',
  'js/modules/timetable.js',
  'js/modules/meal.js',
  'js/modules/notice.js',
  'js/modules/attendance.js',
  'js/modules/checks.js',
  'js/modules/praise.js',
  'js/modules/reading.js',
  'js/modules/lunch.js',
  'js/modules/roles.js',
  'js/modules/students.js',
  'js/modules/notes.js',
  'js/modules/grades.js',
  'js/modules/sheet.js',
  'js/modules/seats.js',
  'js/modules/budget.js',
  'js/modules/tasks.js',
  'js/modules/events.js',
  'js/modules/links.js',
  'js/data/quiz-bank.js',
  'js/modules/games.js',
  'js/modules/games-more.js',
  'js/modules/pick.js',
  'js/modules/timer.js',
  'js/modules/qr.js',
  'js/modules/quiet.js',
  'js/modules/settings.js',
  'js/start.js',
];
const BUNDLE = 'js/app.bundle.js';
// ?v=를 붙여 내보내는 파일. 서비스 워커는 이 파일들을 주소가 바뀔 때까지 저장해 둔 것으로 바로 쓴다.
const VERSIONED = ['fonts/pretendard/pretendard.css', 'css/style.css', BUNDLE];
// ?v= 없이 미리 받아 두는 파일(서비스 워커가 쓰면서 뒤에서 새로 받아 둔다)
const PLAIN = ['manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const readBuf = (p) => readFileSync(join(ROOT, p));
const hash = (buf, n = 10) => createHash('sha256').update(buf).digest('hex').slice(0, n);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// 1. 묶기: 파일마다 try로 감싸서, 한 파일이 시작할 때 오류를 내도 나머지 파일은 예전처럼 계속 읽힌다.
function makeBundle() {
  const parts = [
    '/* 학급 대시보드 — 자동으로 묶은 파일이에요. 여기를 고치지 말고 js/ 원본을 고친 뒤 `node tools/build.mjs`를 돌려요. */\n',
  ];
  for (const src of SOURCES) {
    if (!existsSync(join(ROOT, src))) throw new Error('원본 파일이 없어요: ' + src);
    let code = read(src);
    if (!code.endsWith('\n')) code += '\n';
    parts.push(`\n/* ==== ${src} ==== */\ntry {\n${code}} catch (e) { setTimeout(() => { throw e; }); }\n`);
  }
  return parts.join('');
}

function rewriteVersions(text, versions, file) {
  let out = text;
  for (const [p, v] of Object.entries(versions)) {
    const re = new RegExp('(' + esc(p) + ')\\?v=[0-9A-Za-z]+', 'g');
    if (!re.test(out)) throw new Error(`${file}에서 ${p}?v= 주소를 찾지 못했어요`);
    out = out.replace(re, `$1?v=${v}`);
  }
  return out;
}

const outputs = {};
outputs[BUNDLE] = makeBundle();

const versions = {};
for (const p of VERSIONED) versions[p] = hash(p === BUNDLE ? Buffer.from(outputs[BUNDLE]) : readBuf(p));

// 2. index.html의 ?v= 맞추기
outputs['index.html'] = rewriteVersions(read('index.html'), versions, 'index.html');

// 3. sw.js의 ASSETS 목록과 VERSION 맞추기. VERSION은 미리 받아 두는 파일 전체 내용으로 만든다.
const assets = ['./index.html', ...VERSIONED.map((p) => `./${p}?v=${versions[p]}`), ...PLAIN.map((p) => './' + p)];
const all = createHash('sha256');
all.update(outputs['index.html']);
for (const p of VERSIONED) all.update(versions[p]);
for (const p of PLAIN) all.update(readBuf(p));
const VERSION = all.digest('hex').slice(0, 10);
let sw = read('sw.js');
const assetsBlock = 'const ASSETS = [\n' + assets.map((a) => `  '${a}',`).join('\n') + '\n];';
if (!/const ASSETS = \[[\s\S]*?\n\];/.test(sw) || !/const VERSION = '[^']*';/.test(sw)) throw new Error('sw.js에서 VERSION이나 ASSETS 자리를 찾지 못했어요');
sw = sw.replace(/const ASSETS = \[[\s\S]*?\n\];/, assetsBlock).replace(/const VERSION = '[^']*';/, `const VERSION = '${VERSION}';`);
outputs['sw.js'] = sw;

// 4. 쓰거나(기본) 비교하기(--check)
const changed = Object.keys(outputs).filter((p) => !existsSync(join(ROOT, p)) || read(p) !== outputs[p]);
if (CHECK) {
  if (changed.length) {
    console.error('원본과 어긋나요: ' + changed.join(', '));
    console.error('`node tools/build.mjs`를 돌려서 맞춰 주세요.');
    process.exit(1);
  }
  console.log(`맞아요. 원본 ${SOURCES.length}개 = ${BUNDLE}, VERSION ${VERSION}`);
} else {
  for (const p of changed) writeFileSync(join(ROOT, p), outputs[p]);
  const kb = (Buffer.byteLength(outputs[BUNDLE]) / 1024).toFixed(0);
  console.log(`묶었어요: 원본 ${SOURCES.length}개 → ${BUNDLE} (${kb}KB), VERSION ${VERSION}`);
  console.log(changed.length ? '바뀐 파일: ' + changed.join(', ') : '바뀐 파일 없음');
}
