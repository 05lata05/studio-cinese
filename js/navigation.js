// Navigazione: home a riquadri, schermate, tasto indietro, accessibilità da tastiera.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Navigazione: home a riquadri, una sezione alla volta a tutto schermo ─────
// Le sezioni restano nel DOM come prima: si mostra solo quella scelta. Chi apriva una sezione con
// toggleSection (es. ✍️ → Laboratorio Tratti) ora apre la sua schermata. Il tasto indietro del telefono torna alla home.
const HOME_VIEWS = [
  { sec: 'sec-stats',     icon: 'icon-stats',     emoji: '📊', title: 'Statistiche',           desc: 'Progressi, parole imparate e storico dei quiz' },
  { sec: 'sec-ranking',   icon: 'icon-ranking',   emoji: '🏆', title: 'Classifiche',           desc: 'Confrontati con gli altri studenti' },
  { sec: 'sec-lessons',   icon: 'icon-lessons',   emoji: '📖', title: 'Lezioni del corso',     desc: 'Vocaboli, grammatica e testi di ogni lezione', tongji: true },
  { sec: 'sec-mega-quiz', icon: 'icon-mega-quiz', emoji: '📝', title: 'Mega-Quiz Interattivo', desc: 'Grammatica, frasi, letture' },
  { sec: 'sec-flash',     icon: 'icon-flash',     emoji: '🗂️', title: 'Flashcards',            desc: 'Memory e carte da sfogliare' },
  { sec: 'sec-exam',      icon: 'icon-exam',      emoji: '🎓', title: 'Esame orale',           desc: 'Le 8 parti dell’esame, con i punti', tongji: true },
  { sec: 'sec-speak',     icon: 'icon-speak',     emoji: '🎤', title: 'Pronuncia (beta)',      desc: 'Leggi ad alta voce, l’app controlla i toni' },
  { sec: 'sec-listen',    icon: 'icon-listen',    emoji: '👂', title: 'Ascolto (beta)',        desc: 'Senti e riconosci toni, parole e frasi' },
  { sec: 'sec-table',     icon: 'icon-table',     emoji: '📚', title: 'Tabella Vocaboli',      desc: 'Cerca e ascolta le parole' },
  { sec: 'sec-writer',    icon: 'icon-writer',    emoji: '✍️', title: 'Laboratorio Tratti',    desc: 'Ordine dei tratti e dettato' },
  { sec: 'sec-ai',        icon: 'icon-ai',        emoji: '✨', title: 'AI Tutor Interattivo',  desc: 'Assistente che conosce i tuoi progressi, frasi, vocaboli' },
  { sec: 'sec-import',    icon: 'icon-import',    emoji: '📥', title: 'Aggiungi Manuale',      desc: 'Inserisci un nuovo vocabolo' },
  { sec: 'sec-backup',    icon: 'icon-backup',    emoji: '☁️', title: 'Account e backup',      desc: 'Account, esportazione e sincronizzazione' }
];
const rawToggleSection = window.toggleSection;
let currentView = null;

const viewSection = secId => { const el = $id(secId); return el ? el.closest('section') : null; };
const viewAvailable = v => !v.tongji || !$id('lessonsSection').classList.contains('hidden');

window.renderHomeTiles = function () {
  const box = $id('homeTiles'); if (!box) return;
  box.setAttribute('aria-label', t("Sezioni dell'app"));
  box.innerHTML = HOME_VIEWS.filter(viewAvailable).map(v =>
    `<button type="button" class="home-tile glass-panel" data-sec="${v.sec}" onclick="window.showView('${v.sec}')">
      <span class="tile-icon" aria-hidden="true">${v.emoji}</span>
      <span class="tile-title">${t(v.title)}</span>
      <span class="tile-desc">${t(v.desc)}</span>
    </button>`).join('');
  $id('navBack').innerText = '← ' + t('Home');
  $id('navBack').setAttribute('aria-label', t('Torna alla home'));
};

window.showView = function (secId, fromHistory = false) {
  const v = HOME_VIEWS.find(x => x.sec === secId), section = viewSection(secId);
  if (!v || !section) return;
  if (currentView && currentView !== secId) closeView(currentView);
  if ($id(secId).classList.contains('hidden')) rawToggleSection(secId, v.icon); // apre e disegna i contenuti
  document.querySelectorAll('main > section.view-active').forEach(s => s.classList.remove('view-active'));
  section.classList.add('view-active');
  document.body.classList.add('in-view');
  currentView = secId;
  $id('viewTitle').innerText = v.emoji + ' ' + t(v.title);
  // Cronologia a due livelli (home → schermata): "indietro" riporta sempre alla home
  if (!fromHistory) {
    const url = '#' + secId.replace('sec-', '');
    if (history.state && history.state.view) history.replaceState({ view: secId }, '', url);
    else history.pushState({ view: secId }, '', url);
  }
  window.scrollTo(0, 0);
  $id('viewTitle').focus({ preventScroll: true }); // il lettore di schermo annuncia la nuova schermata
};

function closeView(secId) {
  const v = HOME_VIEWS.find(x => x.sec === secId);
  if (v && !$id(secId).classList.contains('hidden')) rawToggleSection(secId, v.icon);
  const s = viewSection(secId); if (s) s.classList.remove('view-active');
}

function showHome() {
  if (currentView) closeView(currentView);
  currentView = null;
  document.body.classList.remove('in-view');
  window.renderHomeTiles();
  window.scrollTo(0, 0);
}

window.goHome = function () {
  if (history.state && history.state.view) history.back(); // così il tasto indietro del telefono resta coerente
  else showHome();
};

window.addEventListener('popstate', e => {
  const view = e.state && e.state.view;
  if (view && viewSection(view)) window.showView(view, true); else showHome();
});

// Aprire una sezione da codice (pulsanti ✍️, "Apri lezione"…) porta alla sua schermata
window.toggleSection = function (secId, iconId) {
  if ($id(secId) && $id(secId).classList.contains('hidden') && HOME_VIEWS.some(v => v.sec === secId)) window.showView(secId);
  else rawToggleSection(secId, iconId);
};

// Frecce ← → per cambiare flashcard (non mentre si scrive in un campo)
document.addEventListener('keydown', e => {
  if (currentView !== 'sec-flash' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  if (e.target.closest && e.target.closest('input, select, textarea')) return;
  if (!$id('fcQuizPlayPanel').classList.contains('hidden')) return; // durante il Memory le frecce non servono
  e.preventDefault();
  window.fcStep(e.key === 'ArrowRight' ? 1 : -1);
});

// ─── Accessibilità: intestazioni delle sezioni usabili da tastiera ───────────
function initA11y() {
  document.querySelectorAll('.accordion-header').forEach(h => {
    const m = (h.getAttribute('onclick') || '').match(/'(sec-[\w-]+)'/);
    h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0');
    if (m) { h.setAttribute('aria-controls', m[1]); h.setAttribute('aria-expanded', String(!$id(m[1]).classList.contains('hidden'))); }
    h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h.click(); } });
  });
  document.querySelectorAll('.accordion-icon').forEach(i => i.setAttribute('aria-hidden', 'true'));
}
