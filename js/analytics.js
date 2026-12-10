// Statistiche d'uso ANONIME con GoatCounter (https://www.goatcounter.com): niente cookie, niente dati personali.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.
//
// Cosa viene inviato: apertura dell'app (browser o app installata), schermate aperte ed eventi principali
// (quiz completati, corso e lingua scelti, ripasso di oggi…). GoatCounter aggiunge da sé paese, browser,
// sistema e dimensione dello schermo. NON vengono mai inviati il nome del profilo, le risposte, i vocaboli o i progressi.
// Il pannello con i numeri è nel tuo account GoatCounter ed è visibile solo a te.

// Codice del tuo account GoatCounter: se il tuo indirizzo è https://studio-cinese.goatcounter.com scrivi 'studio-cinese'.
// Vuoto = statistiche spente.
const GOATCOUNTER_CODE = 'studio-cinese';
// Si conta solo dal sito pubblicato: test, server locale e copia aperta con doppio clic non inviano nulla
const ANALYTICS_HOSTS = ['05lata05.github.io'];
const ANALYTICS_OFF_KEY = 'studioCinese_analyticsOff';

const analyticsEnabled = () => {
  if (!GOATCOUNTER_CODE || !ANALYTICS_HOSTS.includes(location.hostname)) return false;
  try { return localStorage.getItem(ANALYTICS_OFF_KEY) !== '1'; } catch (e) { return true; }
};

// path: nome dell'evento (es. "schermata/flash"); event: true per gli eventi, false per le "pagine"
function trackUsage(path, title = '', event = true) {
  if (!analyticsEnabled()) return;
  try {
    // Stessi parametri dello script ufficiale count.js (documentati e "garantiti stabili" su goatcounter.com/help/pixel)
    const data = {
      p: (event ? '' : '/') + path, t: title, e: event ? 'true' : '',
      s: `${screen.width},${screen.height},${window.devicePixelRatio || 1}`,
      r: event ? '' : document.referrer,
      b: navigator.webdriver ? 153 : '',  // browser automatico: GoatCounter lo conta come robot
      rnd: Math.random().toString(36).slice(2, 7)
    };
    const q = new URLSearchParams(Object.entries(data).filter(([, v]) => v !== ''));
    const url = `https://${GOATCOUNTER_CODE}.goatcounter.com/count?${q}`;
    if (!(navigator.sendBeacon && navigator.sendBeacon(url))) new Image().src = url;
  } catch (e) { /* le statistiche non devono mai disturbare l'app */ }
}
window.trackUsage = trackUsage;

// Aggiunge un conteggio dopo una funzione esistente, senza toccarne il comportamento
function countAfter(name, pathFor) {
  const original = window[name];
  if (typeof original !== 'function') return;
  window[name] = function (...args) {
    const result = original.apply(this, args);
    try { const p = pathFor(...args); if (p) trackUsage(p); } catch (e) { /* ignora */ }
    return result;
  };
}

let browseCounted = false; // "Sfoglia" si conta una volta per apertura, non a ogni carta
countAfter('showView', secId => 'schermata/' + String(secId).replace('sec-', ''));
countAfter('selectCourse', id => 'corso/' + id);
countAfter('setLanguage', lang => 'lingua/' + lang);
countAfter('startDailyReview', () => 'ripasso-di-oggi');
countAfter('endMegaQuiz', finished => finished ? 'mega-quiz/completato' : 'mega-quiz/interrotto');
countAfter('endFlashcardQuiz', finished => finished ? 'memory/completato' : 'memory/interrotto');
countAfter('markBrowseCard', () => browseCounted ? null : (browseCounted = true, 'flashcard/sfoglia-risposte'));
countAfter('openLesson', () => 'lezione-aperta');
countAfter('startDictation', () => 'dettato');
countAfter('renderCharacters', () => 'tratti');
countAfter('generateSentences', () => 'ai/frasi');
countAfter('importVocabularyWithAI', () => 'ai/estrai-vocaboli');
countAfter('assistSend', () => 'ai/assistente');
countAfter('assistDo', (mi, ai, yes) => yes ? 'ai/assistente-azione' : null);
countAfter('syncNow', silent => silent ? null : 'sincronizzazione');

// Apertura dell'app: come "pagina", distinguendo l'app installata dal sito nel browser
window.addEventListener('load', () => {
  const installed = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  trackUsage(installed ? 'app-installata' : 'browser', 'Apertura', false);
});

// Interruttore nella schermata "Backup e sincronizzazione"
window.setAnalyticsOff = function (off) {
  try { if (off) localStorage.setItem(ANALYTICS_OFF_KEY, '1'); else localStorage.removeItem(ANALYTICS_OFF_KEY); } catch (e) { /* ignora */ }
  window.refreshAnalyticsToggle();
};
window.refreshAnalyticsToggle = function () {
  const cb = $id('analyticsToggle'); if (!cb) return;
  let off = false;
  try { off = localStorage.getItem(ANALYTICS_OFF_KEY) === '1'; } catch (e) { /* ignora */ }
  cb.checked = !off;
};
