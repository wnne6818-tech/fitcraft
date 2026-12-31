const CACHE_NAME = 'fitcraft-v20261255';
const ML_CACHE_NAME = 'fitcraft-ml-v1';
const AUDIO_CACHE_NAME = 'fitcraft-audio-v1';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css?v=20261255',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './data/exercises.js?v=20261255',
  './data/plans.js?v=20261255',
  './data/foods.js?v=20261255',
  './modules/insights.js?v=20261255',
  './modules/pro_features.js?v=20261255',
  './modules/cloud_sync.js?v=20261255',
  './modules/photo_ai.js?v=20261255',
  './modules/suite_upgrades.js?v=20261255',
  './modules/charts.js?v=20261255',
  './modules/first_principles.js?v=20261255',
  './modules/watch_bridge.js?v=20261255',
  './modules/training_diet_v2.js?v=20261255',
  './modules/form_coach.js?v=20261255',
  './modules/voice_guide.js?v=20261255',
  './modules/themes.js?v=20261255',
  './modules/cultivation.js?v=20261255',
  './modules/local_posture.js?v=20261255',
  './modules/posture_anatomy.js?v=20261255',
  './modules/air_volleyball.js?v=20261255',
  './app.js?v=20261255'
];

const SCHEDULED_WATCH_ALERTS = Object.create(null);

function replyPort(event, payload) {
  try {
    if (event && event.ports && event.ports[0] && typeof event.ports[0].postMessage === 'function') {
      event.ports[0].postMessage(payload);
    }
  } catch (e) {}
}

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
          if (key !== CACHE_NAME && key !== ML_CACHE_NAME && key !== AUDIO_CACHE_NAME) return caches.delete(key);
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
  if (data.type === 'FITCRAFT_PING_SW') {
    replyPort(event, { ack: true, version: CACHE_NAME, supportsSchedule: true });
    return;
  }
  if (data.type === 'FITCRAFT_CANCEL_WATCH_NOTIFY') {
    const slot = String(data.slot || 'rest');
    cancelScheduledWatchAlert(slot);
    replyPort(event, { ack: true, version: CACHE_NAME, slot: slot });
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
        let firedOk = true;
        let firedErr = '';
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
        }).catch(function (err) {
          firedOk = false;
          firedErr = (err && err.message) || 'showNotification failed';
        }).then(function () {
          if (!self.clients || typeof self.clients.matchAll !== 'function') return;
          return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
            (list || []).forEach(function (cl) {
              if (cl && typeof cl.postMessage === 'function') {
                cl.postMessage({ type: 'FITCRAFT_WATCH_NOTIFY_FIRED', id: id, slot: slot, tag: tag, ok: firedOk, error: firedErr });
              }
            });
          }).catch(function () {});
        }).then(function () { resolve(); }).catch(function () { resolve(); });
      }, delayMs);
      SCHEDULED_WATCH_ALERTS[slot] = { timerId: timerId, id: id, done: resolve };
    });
    replyPort(event, { ack: true, version: CACHE_NAME, id: id, slot: slot, delayMs: delayMs });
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

  if (url.pathname.indexOf('/vendor/mediapipe/') !== -1) {
    event.respondWith(
      caches.open(ML_CACHE_NAME).then(function (cache) {
        return cache.match(req).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (res) {
            if (res && res.ok && res.type === 'basic') {
              cache.put(req, res.clone()).catch(function () {});
            }
            return res;
          });
        });
      })
    );
    return;
  }

  if (url.pathname.indexOf('/audio/vg/') !== -1) {
    const cleanUrl = url.origin + url.pathname;
    if (url.pathname.endsWith('/manifest.json')) {
      event.respondWith(
        fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') {
            const clone = res.clone();
            caches.open(AUDIO_CACHE_NAME).then(function (cache) {
              cache.put(cleanUrl, clone).catch(function () {});
            });
          }
          return res;
        }).catch(function () {
          return caches.open(AUDIO_CACHE_NAME).then(function (cache) {
            return cache.match(cleanUrl).then(function (hit) {
              return hit || new Response('{}', { status: 503, statusText: 'Offline' });
            });
          });
        })
      );
      return;
    }

    event.respondWith(
      caches.open(AUDIO_CACHE_NAME).then(function (cache) {
        return cache.match(cleanUrl).then(function (hit) {
          if (hit) {
            const rangeHeader = req.headers && typeof req.headers.get === 'function' ? req.headers.get('range') : null;
            if (rangeHeader) {
              return hit.arrayBuffer().then(function (buf) {
                const total = buf.byteLength;
                const m = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
                let start = 0;
                let end = total - 1;
                if (m) {
                  if (m[1] === '' && m[2] !== '') {
                    start = Math.max(0, total - parseInt(m[2], 10));
                    end = total - 1;
                  } else {
                    if (m[1] !== '') start = parseInt(m[1], 10);
                    if (m[2] !== '') end = parseInt(m[2], 10);
                  }
                }
                if (isNaN(start) || start < 0) start = 0;
                if (isNaN(end) || end >= total) end = total - 1;
                if (start > end || start >= total) {
                  return new Response(null, {
                    status: 416,
                    headers: { 'Content-Range': 'bytes */' + total }
                  });
                }
                const slice = buf.slice(start, end + 1);
                return new Response(slice, {
                  status: 206,
                  statusText: 'Partial Content',
                  headers: {
                    'Content-Type': 'audio/mpeg',
                    'Accept-Ranges': 'bytes',
                    'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
                    'Content-Length': String(end - start + 1)
                  }
                });
              });
            }
            return hit;
          }
          return fetch(req).then(function (res) {
            const hasRange = Boolean(req.headers && typeof req.headers.get === 'function' && req.headers.get('range'));
            if (!hasRange && res && res.status === 200 && res.type === 'basic') {
              cache.put(cleanUrl, res.clone()).catch(function () {});
            } else if (hasRange && res && (res.status === 200 || res.status === 206)) {
              fetch(cleanUrl).then(function (full) {
                if (full && full.status === 200 && full.type === 'basic') {
                  cache.put(cleanUrl, full).catch(function () {});
                }
              }).catch(function () {});
            }
            return res;
          });
        });
      })
    );
    return;
  }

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
