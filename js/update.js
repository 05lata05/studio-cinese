// ─── Aggiornamenti dell'app (service worker) ─────────────────────────────────
// A ogni apertura, a ogni ritorno nell'app, quando torna la rete e ogni 30 minuti l'app chiede al sito se c'è una
// versione nuova. Se c'è la scarica (avviso "Scarico la nuova versione…") e ricarica la pagina da sola.
// Mai durante un quiz: in quel caso compare una barra "Nuova versione pronta" e si aggiorna alla fine
// (uscendo dal quiz, cambiando schermata o mettendo l'app in secondo piano) o subito con "Aggiorna ora".
(function () {
  const versionEl = () => $id('appVersion');
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) {
    window.checkAppUpdate = function () { showToast('Aggiornamenti automatici non disponibili qui', 'info'); };
    return;
  }
  const sw = navigator.serviceWorker;
  const hadController = !!sw.controller;
  let reg = null, pending = false, lastCheck = 0;

  const busy = () => (window.megaQuizState && window.megaQuizState.active) || (window.fcQuizState && window.fcQuizState.active) ||
    (typeof listenState !== 'undefined' && !!listenState) || (typeof speakState !== 'undefined' && !!speakState) || (typeof examState !== 'undefined' && !!examState);
  const check = () => {
    if (!reg) return Promise.resolve();
    lastCheck = Date.now();
    return reg.update();
  };
  const quietCheck = () => { if (Date.now() - lastCheck > 20000) check().catch(() => {}); };
  const reloadIfReady = () => { if (pending && !busy()) { pending = false; location.reload(); } };

  function readyBar() {
    if ($id('updateBar')) return;
    const bar = document.createElement('div');
    bar.id = 'updateBar'; bar.className = 'update-bar'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>✨ ${t('Nuova versione pronta: si aggiorna alla fine del quiz')}</span>` +
      `<button type="button" onclick="location.reload()">${t('Aggiorna ora')}</button>`;
    document.body.appendChild(bar);
  }

  function watch(r) {
    r.addEventListener('updatefound', () => {
      // prima installazione: non c'è niente da aggiornare
      if (sw.controller) showToast('⬇️ Scarico la nuova versione dell’app…', 'info');
    });
  }

  window.addEventListener('load', () => {
    sw.register('./sw.js', { updateViaCache: 'none' }).then(r => {
      if (!r) return; // service worker bloccato (es. nei test)
      reg = r; watch(r);
      check().catch(() => {});
      showVersion();
    }).catch(err => console.error('SW registration failed:', err));
  });

  sw.addEventListener('controllerchange', () => {
    if (!hadController) return; // prima installazione: la pagina è già quella giusta
    pending = true;
    if (busy()) readyBar(); else reloadIfReady();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') reloadIfReady();
    else quietCheck();
  });
  window.addEventListener('online', quietCheck);
  setInterval(() => { if (document.visibilityState === 'visible') quietCheck(); }, 30 * 60 * 1000);
  setInterval(reloadIfReady, 3000); // quiz finito: aggiorno appena possibile

  // Versione installata (Account e backup)
  function showVersion() {
    const el = versionEl(); if (!el || !sw.controller) return;
    const ch = new MessageChannel();
    ch.port1.onmessage = e => {
      const v = String(e.data || '').replace('studio-cinese-', '').slice(0, 8);
      if (v) el.textContent = t('Versione dell’app: {v}', { v });
    };
    sw.controller.postMessage('version', [ch.port2]);
  }
  sw.addEventListener('controllerchange', showVersion);

  // Pulsante "🔄 Controlla aggiornamenti"
  window.checkAppUpdate = async function () {
    if (!reg) { showToast('Aggiornamenti non ancora pronti, riprova tra poco', 'info'); return; }
    try {
      if (navigator.onLine === false) throw new Error('offline');
      await check();
    } catch (e) {
      showToast('Non riesco a raggiungere il sito: controlla la connessione (o la VPN)', 'error');
      return;
    }
    if (reg.installing || reg.waiting) showToast('⬇️ Scarico la nuova versione dell’app…', 'info');
    else showToast('✓ Hai già l’ultima versione', 'success');
  };

  const prevOnSectionOpenedUpdate = window.onSectionOpened;
  window.onSectionOpened = function (id) {
    if (typeof prevOnSectionOpenedUpdate === 'function') prevOnSectionOpenedUpdate(id);
    if (id === 'sec-backup') showVersion();
  };
})();
