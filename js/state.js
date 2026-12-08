// Stato iniziale dell'app (lingua, profilo, dati caricati) e testi fissi.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// State
// Lingua: quella scelta l'ultima volta, altrimenti quella del browser (italiano se è italiano, se no inglese)
window.currentLang = (() => {
  try { const s = localStorage.getItem('studioCinese_lang'); if (s === 'it' || s === 'en') return s; } catch (e) { /* storage non disponibile */ }
  return /^it\b/i.test(navigator.language || 'it') ? 'it' : 'en';
})();
window.audioRate = 0.85;
window.srsData = {};        // ripasso intelligente: chiave parola → { b: livello, d: giorno di scadenza, n, l, t, ok, f }
window.lessonProgress = {}; // risposte per lezione: idDispositivo → { lezione → { argomento → [giuste, totali] } }
window.megaMistakes = {};   // errori del Mega-Quiz: id → { q: domanda, t, done }
window.profileData = { goal: 20, days: {} }; // obiettivo giornaliero del profilo (vale per entrambi i corsi)
window.currentUser = null;
window.customVocabData = [];
window.quizHistoryData = [];
window.megaQuizHistoryData = [];
window.activeWriters = [];
window.currentFlashcardsView = [];
window.wordStats = {};
window.wordToDeleteId = null;
window.manualWordStatusOverrides = {}; 

const i18nData = { it: { docOwner: "Studio Cinese by Luigi Latagliata" }, en: { docOwner: "Chinese Studio by Luigi Latagliata" }};
