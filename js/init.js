// Avvio dell'app.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── App init ─────────────────────────────────────────────────────────────────
window.initApp = function () {
  $id('loginModal').style.display = 'flex';
  window.refreshGroqKeyStatus();
  window.refreshSyncStatus();
  window.refreshAnalyticsToggle();
  initA11y();
  if (location.hash) history.replaceState(null, '', location.pathname + location.search); // si parte sempre dalla home
  applyLanguageChrome();
  applyThemeChrome();
  window.initAccount(); // account salvato su questo dispositivo: si entra senza rifare l'accesso
  setTimeout(() => checkChineseVoice(false), 2500);
  setTimeout(() => checkChineseVoice(true), 7000);
};
if (document.readyState === 'complete') { setTimeout(window.initApp, 50); }
else { window.addEventListener('DOMContentLoaded', window.initApp); }
