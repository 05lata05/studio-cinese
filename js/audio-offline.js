// Audio offline (facoltativo, Account e backup › 🎧): scarica sul dispositivo tutti i file di audio/zh/ (circa 25 MB),
// così ascolto, pronuncia e ogni pulsante 🔊 funzionano anche senza connessione. Senza questa opzione ogni file si
// scarica la prima volta che lo ascolti. La scelta vale per il dispositivo (non va nell'account).
// I file vanno nella stessa cache che usa il service worker (AUDIO_CACHE in sw.js: i due nomi devono coincidere).
// Se l'opzione è attiva, a ogni apertura scarica i file nuovi arrivati con un aggiornamento.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

const AUDIO_OFFLINE_CACHE = 'studio-cinese-audio-1';
const AUDIO_OFFLINE_KEY = 'studioCinese_audioOffline';
const AUDIO_OFFLINE_MB = 25;
let audioDl = null; // download in corso: { done, total, stop }

const audioOfflineOn = () => localStorage.getItem(AUDIO_OFFLINE_KEY) === '1';
const audioOfflineSupported = () => 'caches' in window && location.protocol.startsWith('http') && !!window.AUDIO_IDS;
const audioUrl = id => new URL('audio/zh/' + id.toString(16).padStart(8, '0') + '.mp3', location.href).href;

async function audioMissing() {
  const cache = await caches.open(AUDIO_OFFLINE_CACHE);
  const have = new Set((await cache.keys()).map(r => r.url));
  return { cache, missing: [...window.AUDIO_IDS].map(audioUrl).filter(u => !have.has(u)), total: window.AUDIO_IDS.size };
}

async function downloadAudio() {
  if (audioDl || !audioOfflineSupported()) return;
  const { cache, missing, total } = await audioMissing();
  if (!missing.length) { renderAudioOffline(); return; }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // evita che il telefono la cancelli
  audioDl = { done: total - missing.length, total, failed: 0, stop: false };
  renderAudioOffline();
  let next = 0;
  const worker = async () => {
    while (!audioDl.stop && next < missing.length) {
      const url = missing[next++];
      try {
        const r = await fetch(url, { cache: 'no-cache' });
        if (r.ok) { await cache.put(url, r); audioDl.done++; } else audioDl.failed++;
      } catch (e) { audioDl.failed++; if (!navigator.onLine) audioDl.stop = true; }
      if ((audioDl.done + audioDl.failed) % 20 === 0) renderAudioOffline();
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  const res = audioDl; audioDl = null;
  if (res.stop && audioOfflineOn() && !navigator.onLine) window.showToast('Download dell’audio interrotto: riprende quando torna la connessione.', 'info');
  else if (!res.stop && res.failed) window.showToast(t('Audio scaricato, ma {n} file non sono arrivati: riprova più tardi.', { n: res.failed }), 'error');
  else if (!res.stop) window.showToast('🎧 Tutto l’audio è sul dispositivo: funziona anche offline.', 'success');
  renderAudioOffline();
}

window.toggleAudioOffline = async function (on) {
  if (!audioOfflineSupported()) { window.showToast('Qui non si può scaricare l’audio (apri l’app dal sito).', 'error'); renderAudioOffline(); return; }
  if (on) {
    localStorage.setItem(AUDIO_OFFLINE_KEY, '1');
    if (!navigator.onLine) { window.showToast('Serve la connessione: il download parte appena torna.', 'info'); renderAudioOffline(); return; }
    downloadAudio();
  } else {
    if (!confirm(t('Togliere l’audio scaricato da questo dispositivo? Libera circa {mb} MB; i file si riscaricano quando li ascolti (serve la connessione).', { mb: AUDIO_OFFLINE_MB }))) { renderAudioOffline(); return; }
    localStorage.removeItem(AUDIO_OFFLINE_KEY);
    if (audioDl) audioDl.stop = true;
    await caches.delete(AUDIO_OFFLINE_CACHE);
    window.showToast('Audio scaricato tolto da questo dispositivo.', 'info');
    renderAudioOffline();
  }
};

async function renderAudioOffline() {
  const box = $id('audioOfflinePanel'); if (!box) return;
  const tg = $id('audioOfflineToggle'), status = $id('audioOfflineStatus'), bar = $id('audioOfflineBar');
  tg.checked = audioOfflineOn();
  tg.disabled = !audioOfflineSupported();
  let text = '', pct = null;
  if (!audioOfflineSupported()) text = t('Disponibile solo aprendo l’app dal sito.');
  else if (audioDl) { pct = Math.round(audioDl.done / audioDl.total * 100); text = t('Scarico l’audio… {a} di {b} file ({p}%). Puoi continuare a usare l’app.', { a: audioDl.done, b: audioDl.total, p: pct }); }
  else if (audioOfflineOn()) {
    const { missing, total } = await audioMissing();
    text = missing.length ? t('{n} file ancora da scaricare: partono appena c’è la connessione.', { n: missing.length }) : t('✓ Tutto l’audio è sul dispositivo ({n} file): funziona anche offline.', { n: total });
  } else text = t('Spento: ogni audio si scarica la prima volta che lo ascolti, quindi senza connessione le parole mai ascoltate restano mute.');
  status.innerText = text;
  bar.classList.toggle('hidden', pct === null);
  if (pct !== null) bar.firstElementChild.style.width = pct + '%';
}

// All'apertura (e quando torna la rete): se l'opzione è attiva scarica i file che mancano, anche quelli nuovi
window.addEventListener('load', () => setTimeout(() => { if (audioOfflineOn() && audioOfflineSupported() && navigator.onLine) downloadAudio(); }, 4000));
window.addEventListener('online', () => { if (audioOfflineOn() && audioOfflineSupported()) downloadAudio(); });

const prevOnSectionOpenedAudioOff = window.onSectionOpened;
window.onSectionOpened = function (secId) {
  if (prevOnSectionOpenedAudioOff) prevOnSectionOpenedAudioOff(secId);
  if (secId === 'sec-backup') renderAudioOffline();
};
