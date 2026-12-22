const CACHE_NAME = 'fitcraft-v20261233';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css?v=20261233',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './data/exercises.js?v=20261233',
  './data/plans.js?v=20261233',
  './data/foods.js?v=20261233',
  './modules/insights.js?v=20261233',
  './modules/pro_features.js?v=20261233',
  './modules/cloud_sync.js?v=20261233',
  './modules/photo_ai.js?v=20261233',
  './modules/suite_upgrades.js?v=20261233',
  './modules/charts.js?v=20261233',
  './modules/first_principles.js?v=20261233',
  './modules/watch_bridge.js?v=20261233',
  './app.js?v=20261233'
];

const SCHEDULED_WATCH_ALERTS = Object.create(null);

function cancelScheduledWatchAlert(slot) {
  const key = String(slot || 'rest');
  const entry = SCHEDULED_WATCH_ALERTS[key];
  if (!entry) return;
  clearTimeout(entry.timerId);
  delete SCHEDULED_WATCH_ALERTS[key];
  if (typeof entry.done === 'function') entry.done();
}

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

self.addEventListener('message', function (event) {
  const data = event && event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'FITCRAFT_CANCEL_WATCH_NOTIFY') {
    cancelScheduledWatchAlert(data.slot || 'rest');
    return;
  }
  if (data.type === 'FITCRAFT_SCHEDULE_WATCH_NOTIFY') {
    const slot = String(data.slot || 'rest');
    const id = String(data.id || Date.now());
    const delayMs = Math.max(0, Math.min(300000, Math.round(Number(data.delayMs) || 0)));
    const title = String(data.title || '⌚ FitCraft 提醒');
    const body = String(data.body || '');
    const tag = String(data.tag || ('fitcraft-sw-' + Date.now()));
    cancelScheduledWatchAlert(slot);
    const work = new Promise(function (resolve) {
      const timerId = setTimeout(function () {
        delete SCHEDULED_WATCH_ALERTS[slot];
        const closeOld = (self.registration && typeof self.registration.getNotifications === 'function')
          ? self.registration.getNotifications().then(function (list) {
              (list || []).forEach(function (n) {
                if (n && String(n.tag || '').indexOf('fitcraft-') === 0 && typeof n.close === 'function') n.close();
              });
            }).catch(function () {})
          : Promise.resolve();
        closeOld.then(function () {
          return self.registration.showNotification(title, {
            body: body,
            icon: './icon-192.png',
            badge: './icon-192.png',
            tag: tag,
            renotify: true,
            silent: false,
            timestamp: Date.now(),
            vibrate: [300, 100, 300, 100, 400],
            data: { alertId: id, slot: slot }
          });
        }).then(function () {
          if (!self.clients || typeof self.clients.matchAll !== 'function') return;
          return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
            (list || []).forEach(function (cl) {
              if (cl && typeof cl.postMessage === 'function') {
                cl.postMessage({ type: 'FITCRAFT_WATCH_NOTIFY_FIRED', id: id, slot: slot, tag: tag });
              }
            });
          }).catch(function () {});
        }).then(function () { resolve(); }).catch(function () { resolve(); });
      }, delayMs);
      SCHEDULED_WATCH_ALERTS[slot] = { timerId: timerId, id: id, done: resolve };
    });
    if (event.waitUntil) event.waitUntil(work);
  }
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
