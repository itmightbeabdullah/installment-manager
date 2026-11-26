/* Installment Manager — sw.js
   Service worker: caches the app shell so the app opens offline (PWA).
   Data is never cached here — it lives in localStorage and syncs to the
   Sheet through the Apps Script bridge when back online. */
var CACHE = 'installment-manager-v2'; /* bump on every shell change so phones fetch the new code */
var FILES = [
  './',
  'index.html',
  'manifest.json',
  'icons/icon.svg',
  'css/app.css',
  'js/config.js',
  'js/api.js',
  'js/listsection.js',
  'js/app.js',
  'js/dashboard.js',
  'js/customers.js',
  'js/calculator.js',
  'js/payments.js',
  'js/pending.js',
  'js/stock.js',
  'js/expenses.js',
  'js/cash.js',
  'js/team.js',
  'js/settings.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(FILES); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      return hit || fetch(e.request).then(function (res) {
        /* Cache same-origin GETs as we go, so later visits work offline. */
        if (res && res.ok && new URL(e.request.url).origin === self.location.origin) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      }).catch(function () { return caches.match('index.html'); });
    })
  );
});
