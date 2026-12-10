// Service Worker — Studio Cinese PWA
// Strategia: stale-while-revalidate (serve dalla cache se presente, aggiorna in background).
// Copre sia i file del sito sia gli script CDN esterni (Tailwind, HanziWriter), cosi' l'app
// funziona anche offline una volta aperta la prima volta.

const CACHE_NAME = 'studio-cinese-f81244cd0e'; // calcolato da tools/release.py dal contenuto dei file: non modificarlo a mano

const APP_SHELL = [
  './',
  './index.html',
  './tongji_data.js',
  './tongji_en.js',
  './i18n_en.js',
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
  './js/lessons.js',
  './js/dictation.js',
  './js/sync.js',
  './js/account.js',
  './js/assistant.js',
  './js/navigation.js',
  './js/analytics.js',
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
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (new URL(event.request.url).hostname.endsWith('goatcounter.com')) return; // statistiche: mai in cache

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
