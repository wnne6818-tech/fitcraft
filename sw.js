const CACHE_NAME = 'fitcraft-v20261230';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css?v=20261230',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './data/exercises.js?v=20261230',
  './data/plans.js?v=20261230',
  './data/foods.js?v=20261230',
  './modules/insights.js?v=20261230',
  './modules/pro_features.js?v=20261230',
  './modules/cloud_sync.js?v=20261230',
  './modules/photo_ai.js?v=20261230',
  './modules/suite_upgrades.js?v=20261230',
  './modules/charts.js?v=20261230',
  './modules/first_principles.js?v=20261230',
  './modules/watch_bridge.js?v=20261230',
  './app.js?v=20261230'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i] && typeof list[i].focus === 'function') return list[i].focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (!req || req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        const clone = res.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(req, clone).catch(function () {});
        });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (cached) {
        if (cached) return cached;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      });
    })
  );
});
