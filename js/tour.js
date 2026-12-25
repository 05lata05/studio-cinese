// Tutorial del corso Tongji e "Novità" dopo un aggiornamento.
//  - Tutorial: la prima volta che un account entra nel corso Tongji senza dati → benvenuto, impostazioni rapide
//    (lezione attuale, obiettivo, promemoria), giro dei riquadri della home illuminati uno alla volta, fine.
//    Chi ha già dati nel corso Tongji riceve solo la proposta facoltativa "Vuoi fare il giro?".
//  - Novità: ogni funzione nuova va aggiunta a FEATURES con un numero di versione più alto (FEATURES_VERSION).
//    Al primo accesso dopo l'aggiornamento, l'account vede spiegate solo le funzioni che non aveva ancora visto.
// Lo stato (profileData.tour = { v, tongji }) è nel profilo dell'account: si unisce tra i dispositivi (sync.js).
// Script classico caricato da index.html dopo navigation.js: condivide le variabili con gli altri file di js/.

// ─── Funzioni dell'app ──────────────────────────────────────────────────────
// v = versione delle novità in cui la funzione è arrivata. Le funzioni con v: 1 c'erano già quando è nato questo
// sistema: le spiega il tutorial, non le "Novità". Per una funzione nuova: v = FEATURES_VERSION + 1, poi aumenta
// FEATURES_VERSION. sec = riquadro da illuminare (oppure target = selettore CSS); course = solo per quel corso.
const FEATURES = [
  // Versione 2 (dicembre 2026): funzioni arrivate dopo gli account
  { v: 2, id: 'assistente', sec: 'sec-ai', title: 'Assistente AI', text: 'In ✨ AI Tutor c’è una chat che conosce i tuoi progressi: chiedile consigli, quiz su misura o nuovi vocaboli. Prima di cambiare qualcosa ti chiede conferma.' },
  { v: 2, id: 'audio', title: 'Audio registrato', text: 'Parole, frasi e dialoghi ora hanno una voce registrata, uguale su ogni telefono, che suona anche con il silenzioso.' },
  { v: 2, id: 'pronuncia', sec: 'sec-speak', title: 'Pronuncia (beta)', text: 'Leggi ad alta voce una parola o una frase: l’app ti dice quali sillabe e quali toni erano giusti.' },
  { v: 2, id: 'andamento', sec: 'sec-stats', title: 'Statistiche nel tempo', text: 'In Statistiche ora vedi le risposte di ogni settimana, la percentuale di risposte giuste e il calendario dei giorni di studio.' },
  { v: 2, id: 'promemoria', sec: 'sec-backup', title: 'Promemoria giornaliero', text: 'In Account e backup puoi attivare una notifica all’ora che vuoi, solo nei giorni in cui non hai ancora raggiunto l’obiettivo.' },
  // Versione 3: aggiornamenti visibili
  { v: 3, id: 'aggiornamenti', sec: 'sec-backup', title: 'Aggiornamenti automatici', text: 'L’app si aggiorna da sola quando la apri (mai durante un quiz). In Account e backup vedi la versione che hai e puoi controllare se ce n’è una nuova.' },
  // Versione 4: ascolto e audio offline
  { v: 4, id: 'ascolto', sec: 'sec-listen', title: 'Ascolto (beta)', text: 'Senti una parola o una frase senza vederla scritta e riconosci i toni, il significato della parola o quello della frase.' },
  { v: 5, id: 'esame', sec: 'sec-exam', course: 'tongji', title: 'Esame orale', text: 'Le 8 parti dell’esame orale con i punti di ognuna: allenati su una parte alla volta (parole, brano, Daily Talk, domande, prezzi e numeri, traduzione, presentazione, film) o fai la simulazione completa.' },
  { v: 4, id: 'audio-offline', sec: 'sec-backup', title: 'Audio offline', text: 'In Account e backup puoi scaricare tutto l’audio sul telefono (circa 25 MB): così funziona tutto anche senza connessione.' },
  // Versione 6: parole dell'esame
  { v: 6, id: 'parole-esame', sec: 'sec-exam', course: 'tongji', title: 'Parole dell’esame', text: 'In Esame orale puoi fare flashcard e quiz solo con le parole dell’esame.' },
  // Versione 7: lista precisa dei vocaboli d'esame
  { v: 7, id: 'lista-esame', sec: 'sec-exam', course: 'tongji', title: 'Lista dei vocaboli d’esame', text: 'In Esame orale, flashcard e quiz ora usano solo i vocaboli da sapere: Daily Talk, lezioni 1–3, esercizi misti e presentazione.' }
];
const FEATURES_VERSION = 7;

// Giro della home del tutorial Tongji (un passo per riquadro)
const TOUR_TILES = [
  { target: '#goalBar', title: '🔥 Obiettivo e ripasso di oggi', text: 'Ogni giorno: raggiungi l’obiettivo di risposte e fai il «Ripasso di oggi». Le parole che sbagli tornano presto, quelle che sai dopo qualche giorno.' },
  { sec: 'sec-lessons', title: '📖 Lezioni del corso', text: 'Le 25 lezioni del libro: vocaboli, grammatica, dialogo e lettura, con l’audio di ogni frase.' },
  { sec: 'sec-flash', title: '🗂️ Flashcards', text: 'Memory con le carte: scegli le lezioni e segna se sapevi la parola. Puoi anche sfogliarle una alla volta.' },
  { sec: 'sec-mega-quiz', title: '📝 Mega-Quiz', text: 'Esercizi di ogni tipo sulle lezioni che scegli (es. dalla 1 alla 4): completamento, frasi da riordinare, domande, ascolto.' },
  { sec: 'sec-exam', title: '🎓 Esame orale', text: 'Le 8 parti dell’esame con i punti: allenati parte per parte o fai la simulazione.' },
  { sec: 'sec-speak', title: '🎤 Pronuncia (beta)', text: 'Leggi ad alta voce: l’app ti dice quali sillabe e quali toni erano giusti.' },
  { sec: 'sec-listen', title: '👂 Ascolto (beta)', text: 'Ascolta senza leggere: riconosci i toni e il significato di parole e frasi.' },
  { sec: 'sec-writer', title: '✍️ Tratti e dettato', text: 'L’ordine dei tratti di ogni carattere e il dettato, a mano o con la tastiera cinese.' },
  { sec: 'sec-ai', title: '✨ AI Tutor', text: 'Un assistente che conosce i tuoi progressi: chiedigli consigli, quiz su misura o nuovi vocaboli. Serve una chiave (Groq gratuita, o quella di Tongji).' },
  { sec: 'sec-stats', title: '📊 Statistiche', text: 'I tuoi progressi nel tempo, lezione per lezione, e lo storico dei quiz.' },
  { sec: 'sec-ranking', title: '🏆 Classifiche', text: 'Confrontati con gli altri studenti, questa settimana o da sempre.' },
  { sec: 'sec-backup', title: '☁️ Account e backup', text: 'I progressi sono salvati nel tuo account e li ritrovi su ogni dispositivo. Qui trovi anche il promemoria e puoi rivedere questo tutorial.' }
];

const tourState = () => (window.profileData.tour = window.profileData.tour || { v: 0, tongji: '' });
const saveTour = () => { saveProfile(); };
let tour = null; // giro in corso: { steps, i, kind }

// ─── Quando partire ─────────────────────────────────────────────────────────
function tongjiHasData() {
  return window.quizHistoryData.length > 0 || window.megaQuizHistoryData.length > 0 || Object.keys(window.srsData || {}).length > 0;
}

window.maybeStartTour = function () {
  if (!window.currentUser || tour) return;
  const st = tourState();
  const modalOpen = ['courseModal', 'loginModal', 'importModal'].some(id => { const el = $id(id); return el && el.style.display !== 'none' && el.style.display !== ''; });
  if (modalOpen) return;
  if (window.currentCourse === 'tongji' && !st.tongji) {
    if (!tongjiHasData()) { beginTongjiTour(); return; }
    st.tongji = 'asked'; st.v = Math.max(st.v || 0, FEATURES_VERSION); saveTour();
    showTourOffer(); return;
  }
  if (!st.v) st.v = 1; // account di prima di questo sistema: conosce già le funzioni della versione 1
  const fresh = FEATURES.filter(f => f.v > st.v && (!f.course || f.course === window.currentCourse));
  if (!fresh.length) { if (st.v < FEATURES_VERSION) { st.v = FEATURES_VERSION; saveTour(); } return; }
  runTour(fresh.map(f => ({ sec: f.sec, target: f.target, title: '✨ ' + t('Novità') + ': ' + t(f.title), text: t(f.text) })).concat([{ kind: 'news-end' }]), 'news');
};

// Dopo la scelta del corso (anche all'avvio): aspetto un attimo, così arrivano anche i dati dall'account
const prevSelectCourseTour = window.selectCourse;
window.selectCourse = function () {
  const r = prevSelectCourseTour.apply(this, arguments);
  clearTimeout(window.tourTimer);
  window.tourTimer = setTimeout(window.maybeStartTour, 1500);
  return r;
};

// ─── Proposta per chi usa già l'app ─────────────────────────────────────────
function showTourOffer() {
  runTour([{ kind: 'offer', title: t('👋 Vuoi fare il giro delle funzioni?'),
             text: t('Un minuto per vedere tutto quello che l’app sa fare nel corso Tongji. Puoi farlo anche più tardi da «Account e backup».') }], 'offer');
}

function beginTongjiTour() {
  runTour([{ kind: 'welcome' }, { kind: 'setup' }, ...TOUR_TILES.map(s => ({ ...s, title: t(s.title), text: t(s.text) })), { kind: 'end' }], 'tongji');
}
window.startTongjiTour = function () { if (window.currentCourse !== 'tongji') return; window.closeTour(false); beginTongjiTour(); };

// ─── Livello del giro ───────────────────────────────────────────────────────
function tourLayer() {
  let el = $id('tourLayer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'tourLayer'; el.className = 'tour-layer';
    el.innerHTML = '<div class="tour-spot" aria-hidden="true"></div><div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tourTitle" tabindex="-1"></div>';
    document.body.appendChild(el);
    el.addEventListener('keydown', e => { if (e.key === 'Escape') closeTour(true); });
    window.addEventListener('resize', () => tour && placeTour());
  }
  return el;
}

function runTour(steps, kind) {
  if (currentView) window.goHome();
  tour = { steps, i: 0, kind };
  document.body.classList.add('tour-on');
  tourLayer().classList.add('tour-layer-on');
  renderTourStep();
}

function stepTargetEl(s) {
  if (s.target) return document.querySelector(s.target);
  if (s.sec) return document.querySelector(`#homeTiles [data-sec="${s.sec}"]`);
  return null;
}

function renderTourStep() {
  const s = tour.steps[tour.i], card = tourLayer().querySelector('.tour-card');
  const n = tour.steps.filter(x => !x.kind).length, pos = tour.steps.slice(0, tour.i + 1).filter(x => !x.kind).length;
  const nav = (next = t('Avanti →'), back = tour.i > 0) => `<div class="tour-btns">
      ${back ? `<button type="button" class="tour-btn" onclick="window.tourStep(-1)">${t('← Indietro')}</button>` : `<button type="button" class="tour-btn tour-skip" onclick="window.closeTour(true)">${t('Salta')}</button>`}
      <button type="button" class="tour-btn tour-btn-primary" onclick="window.tourStep(1)">${next}</button></div>`;
  let html;
  if (s.kind === 'welcome') {
    html = `<p class="tour-emoji" aria-hidden="true">🏯</p><h3 id="tourTitle">${t('Benvenuto nel corso Tongji!')}</h3>
      <p>${t('Qui studi le 25 lezioni del libro 初级汉语口语 1: vocaboli, grammatica, dialoghi, esercizi e pronuncia.')}</p>
      <p>${t('Prima sistemiamo due impostazioni, poi ti mostro le sezioni dell’app. Ci vuole un minuto.')}</p>${nav(t('Iniziamo →'))}`;
  } else if (s.kind === 'setup') {
    const lessons = window.TONGJI_DATA.lessons.map(l => `<option value="${l.n}">${t('Lezione {n}', { n: l.n })} · ${escHtml(l.zh)}</option>`).join('');
    const goal = window.profileData.goal || 20;
    const hours = Array.from({ length: 18 }, (_, k) => k + 6).map(h => `<option value="${h}"${h === 19 ? ' selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
    html = `<h3 id="tourTitle">${t('⚙️ Due impostazioni')}</h3>
      <label class="tour-field"><span>${t('A che lezione sei arrivato?')}</span><select id="tourLesson" class="glass-input">${lessons}</select>
        <small>${t('Quiz, flashcard e assistente usano le lezioni dalla 1 fino a questa. La cambi quando vuoi.')}</small></label>
      <label class="tour-field"><span>${t('Obiettivo di ogni giorno')}</span><select id="tourGoal" class="glass-input">
        ${[10, 20, 30, 50].map(g => `<option value="${g}"${g === goal ? ' selected' : ''}>${t('{n} risposte', { n: g })}</option>`).join('')}</select></label>
      <label class="tour-check"><input type="checkbox" id="tourRemind"> <span>${t('Ricordamelo ogni giorno alle')}</span> <select id="tourRemindHour" class="glass-input">${hours}</select></label>
      <small class="tour-note">${t('Il promemoria arriva solo nei giorni in cui non hai ancora raggiunto l’obiettivo. Su iPhone serve l’app installata nella schermata Home.')}</small>
      ${nav(t('Salva e continua →'))}`;
  } else if (s.kind === 'end') {
    html = `<p class="tour-emoji" aria-hidden="true">🎉</p><h3 id="tourTitle">${t('Pronto!')}</h3>
      <p>${t('Il modo migliore per iniziare: il ripasso di oggi, poche parole alla volta. Puoi rivedere questo giro da «Account e backup».')}</p>
      <div class="tour-btns"><button type="button" class="tour-btn" onclick="window.closeTour(false)">${t('Chiudi')}</button>
      <button type="button" class="tour-btn tour-btn-primary" onclick="window.closeTour(false); window.startDailyReview()">${t('🧠 Inizia il ripasso')}</button></div>`;
  } else if (s.kind === 'offer') {
    html = `<p class="tour-emoji" aria-hidden="true">👋</p><h3 id="tourTitle">${s.title}</h3><p>${s.text}</p>
      <div class="tour-btns"><button type="button" class="tour-btn" onclick="window.closeTour(false)">${t('Più tardi')}</button>
      <button type="button" class="tour-btn tour-btn-primary" onclick="window.startTongjiTour()">${t('Sì, fammelo vedere')}</button></div>`;
  } else if (s.kind === 'news-end') {
    html = `<p class="tour-emoji" aria-hidden="true">👍</p><h3 id="tourTitle">${t('È tutto!')}</h3><p>${t('Buono studio.')}</p>
      <div class="tour-btns"><button type="button" class="tour-btn tour-btn-primary" onclick="window.closeTour(false)">${t('Chiudi')}</button></div>`;
  } else {
    html = `<p class="tour-count">${pos} / ${n}</p><h3 id="tourTitle">${escHtml(s.title)}</h3><p>${escHtml(s.text)}</p>
      ${nav(tour.steps[tour.i + 1] && /end$/.test(tour.steps[tour.i + 1].kind || '') ? t('Fine →') : t('Avanti →'))}`;
  }
  card.innerHTML = html;
  if (s.kind === 'setup') $id('tourLesson').value = curLesson();
  placeTour();
  card.focus({ preventScroll: true });
}

// Illumina il riquadro (o niente) e mette la scheda sopra o sotto, dove c'è spazio
function placeTour() {
  const layer = tourLayer(), spot = layer.querySelector('.tour-spot'), card = layer.querySelector('.tour-card');
  const s = tour.steps[tour.i], el = stepTargetEl(s);
  card.classList.remove('tour-card-top', 'tour-card-bottom', 'tour-card-center');
  if (!el) { spot.classList.remove('tour-spot-on'); card.classList.add('tour-card-center'); return; }
  el.scrollIntoView({ block: 'center', behavior: 'instant' });
  const r = el.getBoundingClientRect(), pad = 6;
  Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
  spot.classList.add('tour-spot-on');
  card.classList.add(r.top + r.height / 2 > window.innerHeight / 2 ? 'tour-card-top' : 'tour-card-bottom');
}

window.tourStep = function (dir) {
  if (!tour) return;
  const s = tour.steps[tour.i];
  if (dir > 0 && s.kind === 'setup') applyTourSetup();
  tour.i = Math.max(0, Math.min(tour.steps.length - 1, tour.i + dir));
  renderTourStep();
};

function applyTourSetup() {
  const lesson = parseInt($id('tourLesson').value), goal = parseInt($id('tourGoal').value);
  if (lesson && lesson !== curLesson()) window.setCurrentLesson(lesson);
  if (goal && goal !== (window.profileData.goal || 20)) window.setDailyGoal(goal);
  if ($id('tourRemind').checked && window.toggleReminder) {
    const h = $id('tourRemindHour').value;
    if ($id('reminderHour')) $id('reminderHour').value = h;
    window.toggleReminder(true); // dentro il tocco su "Salva e continua": il telefono può chiedere il permesso
  }
}

window.closeTour = function (skipped) {
  if (!tour) return;
  const st = tourState();
  if (tour.kind === 'tongji') st.tongji = 'done';
  if (tour.kind === 'offer' && !st.tongji) st.tongji = 'asked';
  st.v = Math.max(st.v || 0, FEATURES_VERSION);
  saveTour();
  tour = null;
  document.body.classList.remove('tour-on');
  tourLayer().classList.remove('tour-layer-on');
  if (skipped) window.showToast(t('Puoi rivedere il giro da «Account e backup».'), 'info');
};

// Pulsante "Rivedi il tutorial" (Account e backup): solo nel corso Tongji
window.refreshTourButton = function () {
  const b = $id('tourReplayBtn'); if (b) b.classList.toggle('hidden', window.currentCourse !== 'tongji');
};
const prevOnSectionOpenedTour = window.onSectionOpened;
window.onSectionOpened = function (secId) {
  if (prevOnSectionOpenedTour) prevOnSectionOpenedTour(secId);
  if (secId === 'sec-backup') window.refreshTourButton();
};
