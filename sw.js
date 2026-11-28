/*
 * 학급 대시보드 — 오프라인 대비와 빠른 다시 열기
 * 한 번 열어 두면 교실 인터넷이 끊겨도 저장해 둔 화면으로 열린다.
 *
 * 파일을 고쳐 올릴 때: js/ 원본이나 css를 고친 뒤 `node tools/build.mjs`를 돌린다.
 * 스크립트가 js/app.bundle.js를 다시 묶고 index.html과 이 파일의 ?v= 값, 아래 VERSION과 ASSETS를 파일 내용에 맞춰 바꾼다.
 * 손으로 숫자를 올리지 않는다. VERSION이 바뀌면 브라우저가 새 서비스 워커를 깔고 옛 저장본을 지운다.
 *
 * 받는 방법
 * - 페이지(index.html): 인터넷 먼저. 2초 안에 답이 없거나 끊겨 있으면 저장해 둔 것을 쓰고, 늦게 온 답은 다음을 위해 저장한다.
 * - ?v=가 붙은 파일: 주소에 내용 해시가 들어 있어 내용이 바뀌면 주소도 바뀐다. 저장해 둔 것을 바로 쓴다.
 * - 글꼴 조각(.woff2): 바뀌지 않으므로 한 번 받은 것을 계속 쓴다.
 * - 그 밖의 파일(아이콘, manifest): 저장해 둔 것을 바로 쓰고 뒤에서 새로 받아 둔다.
 */
const VERSION = '1ff1b50199';
const CACHE = 'class-dashboard-' + VERSION;
const FONT_CACHE = 'class-dashboard-fonts-v1';
// 이 목록은 tools/build.mjs가 채운다
const ASSETS = [
  './index.html',
  './fonts/pretendard/pretendard.css?v=b8f1107f94',
  './css/style.css?v=bbf9bcc69d',
  './js/app.bundle.js?v=93defa2380',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];
const PAGE_TIMEOUT = 2000;

function isVersioned(url) {
  return url.searchParams.has('v');
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(ASSETS.map((u) => {
        const url = new URL(u, self.location);
        // ?v= 파일은 옛 저장본이나 방금 페이지가 받은 브라우저 캐시에 있으면 그대로 옮긴다(첫 방문에 두 번 받지 않게).
        if (isVersioned(url)) {
          return caches.match(u).then((hit) => hit || fetch(u)).then((res) => {
            if (!res.ok) throw new Error(u + ' ' + res.status);
            return c.put(u, res);
          });
        }
        // 페이지와 아이콘은 서버에 바뀌었는지만 묻는다(안 바뀌었으면 몸통을 다시 받지 않음).
        return fetch(new Request(u, { cache: 'no-cache' })).then((res) => {
          if (!res.ok) throw new Error(u + ' ' + res.status);
          return c.put(u, res);
        });
      })))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== FONT_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function put(cacheName, req, res) {
  if (res && res.ok && res.type === 'basic') {
    const copy = res.clone();
    caches.open(cacheName).then((c) => c.put(req, copy));
  }
  return res;
}

// 페이지: 인터넷이 되면 새 파일, 2초 안에 답이 없거나 끊겨 있으면 저장해 둔 파일
function isPage(url) {
  return url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
}
function pageFirst(e) {
  const req = e.request;
  const page = isPage(new URL(req.url));
  return new Promise((resolve) => {
    let done = false;
    const finish = (res) => { if (!done && res) { done = true; resolve(res); } };
    const cached = () => (page ? caches.match('./index.html') : caches.match(req, { ignoreSearch: true }));
    const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then((res) => (page ? put(CACHE, './index.html', res) : res));
    // 늦게 온 새 페이지도 다음에 쓰게 끝까지 받아 둔다
    e.waitUntil(net.catch(() => {}));
    const timer = setTimeout(() => cached().then(finish), PAGE_TIMEOUT);
    net
      .then((res) => { clearTimeout(timer); finish(res); })
      .catch(() => {
        clearTimeout(timer);
        cached().then((r) => finish(r || Response.error()));
      });
  });
}

// ?v= 파일: 저장해 둔 것이 있으면 바로, 없으면 받아서 저장
function versionedFirst(req) {
  return caches.match(req).then((hit) => hit || fetch(req).then((res) => put(CACHE, req, res)));
}

// 글꼴 조각은 바뀌지 않으므로 한 번 받은 것을 계속 쓴다.
function fontFirst(req) {
  return caches.open(FONT_CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => put(FONT_CACHE, req, res))));
}

// 그 밖의 파일: 저장해 둔 것을 바로 쓰고 뒤에서 새로 받아 둔다
function cachedThenRefresh(e) {
  const req = e.request;
  const net = fetch(req).then((res) => put(CACHE, req, res));
  return caches.match(req).then((hit) => {
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.includes('/class-dashboard/') && url.hostname.endsWith('github.io')) return;
  if (req.mode === 'navigate') { e.respondWith(pageFirst(e)); return; }
  if (url.pathname.endsWith('.woff2')) { e.respondWith(fontFirst(req)); return; }
  if (isVersioned(url)) { e.respondWith(versionedFirst(req)); return; }
  e.respondWith(cachedThenRefresh(e));
});
