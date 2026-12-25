// Service Worker — Studio Cinese PWA
// Strategia: stale-while-revalidate (serve dalla cache se presente, aggiorna in background).
// Copre sia i file del sito sia gli script CDN esterni (Tailwind, HanziWriter), cosi' l'app
// funziona anche offline una volta aperta la prima volta.

const CACHE_NAME = 'studio-cinese-efd8ec5aa3'; // calcolato da tools/release.py dal contenuto dei file: non modificarlo a mano

const APP_SHELL = [
  './',
  './index.html',
  './tongji_data.js',
  './tongji_en.js',
  './i18n_en.js',
  './audio/index.js',
  './app.css',
  './js/state.js',
  './js/data-politecnico.js',
  './js/core.js',
  './js/quiz-pool.js',
  './js/vocabulary.js',
  './js/flashcards.js',
  './js/megaquiz.js',
  './js/ai.js',
  './js/writing.js',
  './js/stats.js',
  './js/stats-time.js',
  './js/lessons.js',
  './js/dictation.js',
  './js/sync.js',
  './js/account.js',
  './js/admin.js',
  './js/reminders.js',
  './js/assistant.js',
  './js/speak.js',
  './js/listen.js',
  './js/audio-offline.js',
  './js/exam.js',
  './js/navigation.js',
  './js/analytics.js',
  './js/tour.js',
  './js/update.js',
  './js/init.js',
  './css/app-custom.css',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // cache: 'reload' = scarica dal server, non dalla cache HTTP del browser (che può tenere la versione vecchia per qualche minuto)
      .then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== AUDIO_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Audio registrato (audio/zh/*.mp3): cache a parte che resta tra una versione e l'altra (il nome del file è l'hash
// del testo; se un giorno cambia la voce, basta cambiare AUDIO_CACHE). Safari chiede l'audio a pezzi (Range):
// scarico il file intero una volta, lo tengo in cache e rispondo con il pezzo richiesto (206), anche offline.
const AUDIO_CACHE = 'studio-cinese-audio-1';
async function audioResponse(request) {
  const cache = await caches.open(AUDIO_CACHE);
  let full = await cache.match(request.url);
  if (!full) {
    try { full = await fetch(request.url, { cache: 'no-cache' }); } catch (e) { return Response.error(); }
    if (full.status !== 200) return full;
    await cache.put(request.url, full.clone());
  }
  const range = request.headers.get('range');
  if (!range) return full;
  const buf = await full.arrayBuffer(), size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = m[1] ? parseInt(m[1], 10) : 0, end = Math.min(m[2] ? parseInt(m[2], 10) : size - 1, size - 1);
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(buf.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.hostname.endsWith('goatcounter.com')) return; // statistiche: mai in cache
  if (url.origin === self.location.origin && url.pathname.includes('/audio/zh/')) { event.respondWith(audioResponse(event.request)); return; }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && (response.ok || response.type === 'opaque')) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});

// Versione installata, chiesta dalla pagina (Account e backup)
self.addEventListener('message', (event) => {
  if (event.data === 'version' && event.ports && event.ports[0]) event.ports[0].postMessage(CACHE_NAME);
});

// ─── Promemoria giornaliero (notifiche inviate dalla funzione Supabase send-reminders) ─────────────
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(d.title || 'Studio Cinese', {
    body: d.body || '', icon: './icons/icon-192.png', badge: './icons/favicon-32.png',
    tag: 'studio-cinese-promemoria', renotify: true, data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
