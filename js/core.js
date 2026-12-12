// Funzioni di base: utilità, lingua, corsi, accesso, salvataggi, ripasso, progressi, audio, avvisi, tema.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Helpers ──────────────────────────────────────────────────────────────────
const $id = id => document.getElementById(id);
const show = el => { if (el) el.classList.remove('hidden'); };
const hide = el => { if (el) el.classList.add('hidden'); };
const getVal = (id, def) => ($id(id) || {}).value || def; // legge un <select>/<input> con fallback sicuro
const escAttr = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"); // escape per l'uso in onclick="...('${..}')"
function shuffle(arr) { // Fisher-Yates: O(n) e non distorto (al contrario di array.sort(()=>Math.random()-0.5))
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sayText = s => String(s || '').replace(/\s*[\/·]\s*/g, '，').replace(/——/g, '，'); // testo pulito per la sintesi vocale
const wkey = v => v.key || v.zh; // chiave delle statistiche: gli omografi del Tongji (得 de/dé/děi…) restano distinti

// ─── Lingua dell'interfaccia: italiano (originale) o inglese ─────────────────
// t('testo italiano', {var}) restituisce la traduzione di i18n_en.js; tr() fa lo stesso per i testi del corso Tongji.
const I18N = window.I18N_EN || {};
const missingI18n = new Set();
function t(s, vars) {
  let out = s;
  if (window.currentLang === 'en' && s) {
    if (I18N[s] != null) out = I18N[s];
    else if (/[a-zà-ù]{3}/i.test(s)) missingI18n.add(s);
  }
  if (vars) out = String(out).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return out;
}
const tr = s => (window.currentLang === 'en' && window.TONGJI_EN && window.TONGJI_EN[s]) || s;
window.i18nMissing = () => [...missingI18n]; // per controllare le traduzioni mancanti dalla console

// Traduce i testi fissi della pagina (e i loro placeholder/title/aria-label), ricordando l'originale italiano
const i18nOrig = new WeakMap();
function translateStatic(root = document.body) {
  const en = window.currentLang === 'en';
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => /^(SCRIPT|STYLE)$/.test(n.parentElement ? n.parentElement.tagName : '') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!i18nOrig.has(n)) i18nOrig.set(n, n.nodeValue);
    const orig = i18nOrig.get(n), key = orig.replace(/\s+/g, ' ').trim();
    if (!key) continue;
    const val = en ? I18N[key] : null;
    if (val != null) { const m = orig.match(/^(\s*)[\s\S]*?(\s*)$/); n.nodeValue = m[1] + val + m[2]; }
    else if (n.nodeValue !== orig) n.nodeValue = orig;
  }
  root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el => {
    [['placeholder', 'i18nPh'], ['title', 'i18nTitle'], ['aria-label', 'i18nAria']].forEach(([a, k]) => {
      if (!el.hasAttribute(a)) return;
      if (!(k in el.dataset)) el.dataset[k] = el.getAttribute(a);
      const orig = el.dataset[k], val = en ? I18N[orig] : null;
      el.setAttribute(a, val != null ? val : orig);
    });
  });
}

// ─── Corsi: Politecnico (l'app originale) e Tongji (初级汉语口语 1) ────────────
window.currentCourse  = 'polimi';
window.courseSettings = {};   // impostazioni del corso attivo (lezione attuale, parole supplementari)

const POLIMI_MQ_CATEGORIES = [
  ['all', 'Tutti (Mix)'], ['Lettura: Storie', 'Lettura: Storie di Comprensione'], ['Lettura: Presentazioni', 'Lettura: Presentazioni Personali'],
  ['Riordina Frasi', 'Riordina Frasi'], ['Riordina Discorso', 'Riordina Discorso (Dialoghi)'], ['Domanda/Risposta', 'Domande e Risposte'],
  ['Completamento', 'Completamento (Buchi)'], ['Traduzione Mix', 'Traduzione Mix']
];
const TONGJI_MQ_CATEGORIES = [
  ['all', 'Tutti (Mix bilanciato)'], ['Completamento', 'Completamento (Buchi)'], ['Riordina Frasi', 'Riordina Frasi'],
  ['Riordina Dialogo', 'Riordina Dialogo (testi delle lezioni)'], ['Domanda/Risposta', 'Domande e Risposte'], ['Lettura', 'Lettura e Comprensione'],
  ['Significato Frasi', 'Significato delle frasi (dialoghi e grammatica)'], ['Traduzione Mix', 'Traduzione (Cin ⇄ Ita)'], ['Ascolto', 'Ascolto (🔊 → significato)'],
  ['Pinyin e toni', 'Pinyin e toni'], ['Caratteri', 'Caratteri mancanti'], ['Classificatori', 'Classificatori (量词)']
];

let tongjiVocabCache = null;
function tongjiAllVocab() {
  if (!tongjiVocabCache) {
    const rows  = (window.TONGJI_DATA && window.TONGJI_DATA.vocab) || [];
    const count = {};
    rows.forEach(r => { count[r[2]] = (count[r[2]] || 0) + 1; });
    tongjiVocabCache = rows.map(([lesson, t, zh, py, cat, it, en, pos]) => ({
      lesson, cat, it, en, zh, py, pos, sup: t === 'S', proper: t === 'P',
      key: count[zh] > 1 ? `${zh}（${py}）` : zh
    }));
  }
  return tongjiVocabCache;
}

const COURSES = {
  polimi: {
    id: 'polimi', icon: '🏛️', short: 'Politecnico', name: 'Corso Politecnico', suffix: '',
    title: 'Studio Cinese', subtitle: 'Riepilogo delle Lezioni e AI Tutor interattivo.',
    mqDesc: 'Oltre 300 domande su grammatica, sintassi e letture.', mqCategories: POLIMI_MQ_CATEGORIES,
    hasLessons: false, vocab: () => baseVocabData, buildQuiz: () => buildPolimiQuiz()
  },
  tongji: {
    id: 'tongji', icon: '🏯', short: 'Tongji', name: 'Corso Tongji', suffix: '__tongji',
    title: 'Studio Cinese · Tongji', subtitle: '初级汉语口语 1 — vocaboli, grammatica, dialoghi ed esercizi lezione per lezione.',
    mqDesc: 'Esercizi divisi per lezione: scegli l’argomento e l’intervallo di lezioni (es. dalla 1 alla 4).', mqCategories: TONGJI_MQ_CATEGORIES,
    hasLessons: true,
    vocab: () => tongjiAllVocab().filter(v => window.courseSettings.includeSupp !== false || !v.sup),
    buildQuiz: (from, to) => buildTongjiQuiz(from, to)
  }
};
const course       = () => COURSES[window.currentCourse] || COURSES.polimi;
const maxLesson    = () => (window.TONGJI_DATA ? window.TONGJI_DATA.lessons.length : 1);
const curLesson    = () => Math.min(maxLesson(), Math.max(1, parseInt(window.courseSettings.currentLesson) || maxLesson()));
const tongjiLesson = n => window.TONGJI_DATA.lessons.find(l => l.n === n);
window.curLessonNum = curLesson;

// Filtro lezione condiviso da tabella e griglia flashcard ('upto' = dalla 1 alla lezione attuale)
function lessonMatches(item, f) {
  if (!f || f === 'all') return true;
  if (f === 'custom') return item.lesson === 'custom';
  if (f === 'upto')   return typeof item.lesson === 'number' && item.lesson <= curLesson();
  return item.lesson === parseInt(f);
}

// ─── Combined vocab ───────────────────────────────────────────────────────────
window.getCombinedVocab = () => [...course().vocab(), ...window.customVocabData];

// ─── Auth ─────────────────────────────────────────────────────────────────────
window.loginUser = function () {
  const name = $id('usernameInput').value.trim();
  if (!name) return;
  window.currentUser = name;
  $id('loginModal').style.display = 'none';
  $id('authText').innerText = t('Profilo: {name}', { name });
  loadProfile();
  window.pendingLoginSync = true; // dopo la scelta del corso, sincronizza (se attivo)
  window.openCourseModal(true);
};

window.logoutUser = function () {
  flushSave();
  closeActiveQuizzes();
  window.currentUser = null;
  $id('authText').innerText = t('Non loggato');
  $id('courseModal').style.display = 'none';
  $id('loginModal').style.display = 'flex';
  $id('usernameInput').value = '';
  applyStoragePayload({});
  window.profileData = { goal: 20, days: {} };
  window.refreshUI();
  window.renderGoalBar();
  window.goHome();
};

// ─── Scelta del corso ─────────────────────────────────────────────────────────
const lastCourseKey = () => 'studioCinese_' + window.currentUser + '__course';

window.openCourseModal = function (afterLogin = false) {
  if (!window.currentUser) return;
  let last = null;
  try { last = localStorage.getItem(lastCourseKey()); } catch (e) { /* storage non disponibile */ }
  const highlighted = afterLogin ? last : window.currentCourse;
  Object.keys(COURSES).forEach(id => {
    const btn = $id('courseBtn-' + id); if (!btn) return;
    const on = id === highlighted;
    btn.classList.toggle('ring-2', on); btn.classList.toggle('ring-apple-blue', on);
    const badge = btn.querySelector('.course-badge');
    badge.innerText = t(afterLogin ? 'Ultimo usato' : 'Attivo');
    badge.classList.toggle('hidden', !on);
  });
  $id('courseModalClose').classList.toggle('hidden', afterLogin);
  $id('courseModal').style.display = 'flex';
};

window.selectCourse = function (id) {
  if (!COURSES[id]) return;
  if (id === 'tongji' && !window.TONGJI_DATA) { window.showToast('Dati del corso Tongji non disponibili.', 'error'); return; }
  flushSave(); // salva le ultime risposte nel corso che stai lasciando
  closeActiveQuizzes();
  if (window.dictState) window.endDictation(false);
  window.currentCourse = id;
  try { localStorage.setItem(lastCourseKey(), id); } catch (e) { /* storage non disponibile */ }
  $id('courseModal').style.display = 'none';
  window.lessonViewState.n = null;
  window.loadFromLocal();
  renderCourseChrome();
  window.goHome(); // dopo aver scelto il corso si parte dalla home a riquadri
  window.refreshSyncStatus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (window.pendingLoginSync) { window.pendingLoginSync = false; if (lsGet(SYNC_AUTO_KEY)) window.syncNow(true); }
};

function closeActiveQuizzes() {
  if (window.megaQuizState && window.megaQuizState.active) {
    window.megaQuizState.active = false;
    hide($id('megaQuizPlayPanel')); show($id('megaQuizSetupPanel'));
  }
  if (window.fcQuizState && window.fcQuizState.active) window.endFlashcardQuiz(false);
}

// Titolo, pulsante corso, sezioni e filtri che cambiano tra un corso e l'altro
function renderCourseChrome(openLessons = false) {
  const C = course();
  $id('appTitle').innerText    = t(C.title);
  $id('appSubtitle').innerText = t(C.subtitle);
  $id('courseSwitchBtn').innerText = `${C.icon} ${C.short}`;
  ['courseBar', 'lessonsSection', 'mqRangeRow', 'fcQuickRange'].forEach(id => $id(id).classList.toggle('hidden', !C.hasLessons));
  if (window.renderHomeTiles) window.renderHomeTiles(); // il riquadro "Lezioni del corso" c'è solo nel corso Tongji
  $id('mqCategory').innerHTML = C.mqCategories.map(([v, l]) => `<option value="${v}">${escHtml(t(l))}</option>`).join('');
  $id('mqSettingsDesc').innerText = t(C.mqDesc);
  if (C.hasLessons) {
    const lessons = window.TONGJI_DATA.lessons;
    $id('currentLessonSelect').innerHTML = lessons.map(l => `<option value="${l.n}">${t('Lezione {n}', { n: l.n })} · ${escHtml(l.zh)}</option>`).join('');
    $id('currentLessonSelect').value = curLesson();
    const shortOpts = lessons.map(l => `<option value="${l.n}">${t('Lezione {n}', { n: l.n })}</option>`).join('');
    $id('mqFrom').innerHTML = shortOpts; $id('mqTo').innerHTML = shortOpts;
    $id('suppToggle').checked = window.courseSettings.includeSupp !== false;
    window.mqQuickRange('upto');
    if (openLessons && $id('sec-lessons').classList.contains('hidden')) window.toggleSection('sec-lessons', 'icon-lessons');
  }
}

window.setCurrentLesson = function (n) {
  n = parseInt(n); if (!n || !course().hasLessons) return;
  window.courseSettings.currentLesson = n;
  window.courseSettings._t = Date.now(); // serve alla sincronizzazione: vince l'impostazione più recente
  window.saveToLocal();
  $id('currentLessonSelect').value = n;
  window.mqQuickRange('upto');
  $id('quizLessonCheckboxes').dataset.course = ''; // la selezione del Memory torna a "1 → lezione attuale"
  window.lessonViewState.n = n;
  window.refreshUI();
  window.showToast(t('📍 Lezione attuale: {n}. Quiz e flashcard partono dalle lezioni 1–{n}.', { n }), 'success');
};

window.setIncludeSupp = function (on) {
  window.courseSettings.includeSupp = !!on;
  window.courseSettings._t = Date.now();
  window.saveToLocal(); window.refreshUI(); window.updateMqPoolInfo();
};

// ─── Persistence ──────────────────────────────────────────────────────────────
// Ogni corso ha il suo salvataggio; il Politecnico usa la chiave storica, quindi i dati esistenti restano.
function getUserKey() { return 'studioCinese_' + window.currentUser + course().suffix; }

function getStoragePayload() {
  return {
    course: window.currentCourse,
    vocab: window.customVocabData,
    quiz:  window.quizHistoryData,
    mega:  window.megaQuizHistoryData,
    overrides: window.manualWordStatusOverrides,
    settings: window.courseSettings,
    srs: window.srsData,
    prog: window.lessonProgress,
    mistakes: window.megaMistakes,
    seen: window.mqSeen,
    updatedAt: Date.now()
  };
}

function applyStoragePayload(data = {}) {
  window.customVocabData           = data.vocab    || [];
  window.quizHistoryData           = data.quiz     || [];
  window.megaQuizHistoryData       = data.mega     || [];
  window.manualWordStatusOverrides = data.overrides || {};
  window.courseSettings            = data.settings || {};
  window.srsData                   = data.srs      || {};
  window.lessonProgress            = data.prog     || {};
  window.megaMistakes              = data.mistakes || {};
  window.mqSeen                    = (data.seen && data.seen.s) ? data.seen : { n: 0, s: {} };
}

const HISTORY_CAP = 1000; // quiz conservati nello storico (i più recenti): contano anche per le classifiche

window.saveToLocal = function () {
  if (!window.currentUser) return;
  window.quizHistoryData.splice(HISTORY_CAP);
  window.megaQuizHistoryData.splice(HISTORY_CAP);
  pruneMistakes(); pruneSeen();
  const key = getUserKey();
  try { localStorage.setItem(key, JSON.stringify(getStoragePayload())); }
  catch (e) {
    // Memoria del browser piena: tengo solo lo storico più recente e riprovo
    window.quizHistoryData.splice(50); window.megaQuizHistoryData.splice(50);
    try {
      localStorage.setItem(key, JSON.stringify(getStoragePayload()));
      window.showToast('Memoria quasi piena: ho eliminato lo storico più vecchio. Esporta un backup per sicurezza.', 'info');
    } catch (e2) {
      console.error('Salvataggio locale non riuscito', e2);
      window.showToast('⚠️ Salvataggio NON riuscito: la memoria del browser è piena. Esporta subito un backup.', 'error');
    }
  }
  window.scheduleAutoSync();
};

// Salvataggio rimandato di poco: durante un quiz evita di riscrivere tutto a ogni risposta
let saveTimer = null;
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { saveTimer = null; window.saveToLocal(); }, 800); }
function flushSave() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; window.saveToLocal(); } }
window.addEventListener('pagehide', flushSave);

// ─── Profilo: obiettivo giornaliero e serie di giorni (vale per entrambi i corsi) ───
const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const lsSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* storage non disponibile */ } };
const DEVICE_ID = (() => { let id = lsGet('studioCinese_deviceId'); if (!id) { id = 'd' + Math.random().toString(36).slice(2, 10); lsSet('studioCinese_deviceId', id); } return id; })();
const profileKey = () => 'studioCinese_' + window.currentUser + '__profile';
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const todayNum = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };

function loadProfile() {
  try { window.profileData = JSON.parse(lsGet(profileKey()) || 'null') || {}; } catch (e) { window.profileData = {}; }
  window.profileData.goal = window.profileData.goal || 20;
  window.profileData.days = window.profileData.days || {};
}
function saveProfile() {
  if (!window.currentUser) return;
  const limit = dayKey(new Date(Date.now() - 400 * 864e5)); // tengo poco più di un anno
  Object.values(window.profileData.days).forEach(dev => Object.keys(dev).forEach(k => { if (k < limit) delete dev[k]; }));
  lsSet(profileKey(), JSON.stringify(window.profileData));
  window.scheduleAutoSync();
}
// Ogni dispositivo conta le proprie risposte: sommandole la sincronizzazione non conta nulla due volte
const dayCount = k => Object.values(window.profileData.days || {}).reduce((s, dev) => s + (dev[k] || 0), 0);

function streakDays() {
  const goal = window.profileData.goal || 20, d = new Date();
  if (dayCount(dayKey(d)) < goal) d.setDate(d.getDate() - 1); // oggi non ancora completato: la serie arriva a ieri
  let s = 0;
  while (dayCount(dayKey(d)) >= goal) { s++; d.setDate(d.getDate() - 1); }
  return s;
}

function recordActivity(n = 1) {
  if (!window.currentUser) return;
  const goal = window.profileData.goal || 20, k = dayKey(), before = dayCount(k);
  const mine = window.profileData.days[DEVICE_ID] = window.profileData.days[DEVICE_ID] || {};
  mine[k] = (mine[k] || 0) + n;
  if (before < goal && before + n >= goal) {
    const sd = streakDays();
    window.showToast(t(sd === 1 ? '🎯 Obiettivo di oggi raggiunto! 🔥 Serie: {n} giorno' : '🎯 Obiettivo di oggi raggiunto! 🔥 Serie: {n} giorni', { n: sd }), 'success');
  }
  saveProfile();
  window.renderGoalBar();
}

window.setDailyGoal = function (v) {
  window.profileData.goal = parseInt(v) || 20;
  window.profileData.goalT = Date.now();
  saveProfile(); window.renderGoalBar();
};

// ─── Ripasso intelligente (ripetizione dilazionata) ───────────────────────────
// Risposta giusta su una parola "in scadenza" → sale di livello e torna dopo 1, 3, 7, 14, 30, 60, 120 giorni.
// Risposta sbagliata → torna al livello 0 e resta da ripassare oggi stesso.
const SRS_DAYS = [0, 1, 3, 7, 14, 30, 60, 120];
const NEW_PER_DAY = 10;

function srsRecord(key, ok) {
  if (!key || !window.currentUser) return;
  const t = todayNum();
  const s = window.srsData[key] || { b: 0, d: t, n: 0, l: 0, f: t };
  if (ok) { if (s.d <= t) { s.b = Math.min(s.b + 1, SRS_DAYS.length - 1); s.d = t + SRS_DAYS[s.b]; } }
  else { s.b = 0; s.d = t; s.l++; }
  s.n++; s.ok = ok; s.t = Date.now();
  window.srsData[key] = s;
}

function srsQueue() {
  const t = todayNum(), srs = window.srsData, pool = window.getCombinedVocab();
  const due = pool.filter(v => { const s = srs[wkey(v)]; return s && s.d <= t; }).sort((a, b) => srs[wkey(a)].d - srs[wkey(b)].d);
  const newToday = Object.values(srs).filter(s => s.f === t).length;
  const fresh = pool
    .filter(v => !srs[wkey(v)] && (!course().hasLessons || v.lesson === 'custom' || v.lesson <= curLesson()))
    .sort((a, b) => (typeof a.lesson === 'number' ? a.lesson : 999) - (typeof b.lesson === 'number' ? b.lesson : 999));
  return { due, fresh: fresh.slice(0, Math.max(0, NEW_PER_DAY - newToday)), studied: Object.keys(srs).length };
}

window.startDailyReview = function () {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const { due, fresh } = srsQueue();
  const cards = [...due.slice(0, 60), ...fresh];
  if (!cards.length) { window.showToast('🎉 Per oggi hai ripassato tutto! Torna domani, oppure fai un quiz libero.', 'success'); return; }
  openSection('sec-flash', 'icon-flash');
  window.startFlashcardQuiz(false, shuffle(cards), 'Ripasso di oggi');
  $id('sec-flash').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.renderGoalBar = function () {
  const bar = $id('goalBar'); if (!bar) return;
  if (!window.currentUser) { hide(bar); return; }
  show(bar);
  const goal = window.profileData.goal || 20, done = dayCount(dayKey()), pct = Math.min(100, Math.round(done / goal * 100));
  $id('goalText').innerText = done >= goal ? t('✅ Fatto! {done} risposte oggi (obiettivo {goal})', { done, goal }) : t('{done} / {goal} risposte oggi', { done, goal });
  $id('goalFill').style.width = pct + '%';
  $id('goalProgress').setAttribute('aria-valuemax', goal); $id('goalProgress').setAttribute('aria-valuenow', Math.min(done, goal));
  const streak = streakDays();
  $id('streakText').innerText = `🔥 ${streak}`;
  $id('goalSelect').value = String(goal);
  const { due, fresh, studied } = srsQueue();
  const label = t('🧠 Ripasso di oggi ({n})', { n: due.length + fresh.length });
  $id('srsTodayBtn').innerText = label; $id('fcDailyBtn').innerText = label;
  $id('srsSummary').innerText = t(due.length === 1
    ? '{due} parola da ripassare e {fresh} nuove per oggi · {studied} parole del {course} nel ripasso intelligente.'
    : '{due} parole da ripassare e {fresh} nuove per oggi · {studied} parole del {course} nel ripasso intelligente.',
    { due: due.length, fresh: fresh.length, studied, course: t(course().name) });
};

// ─── Progressi per lezione ────────────────────────────────────────────────────
function recordProgress(les, cat, ok) {
  if (typeof les !== 'number' || !window.currentUser) return;
  const mine = window.lessonProgress[DEVICE_ID] = window.lessonProgress[DEVICE_ID] || {};
  const l = mine[les] = mine[les] || {};
  const c = l[cat] = l[cat] || [0, 0];
  c[1]++; if (ok) c[0]++;
}

function progressTotals() { // somma dei dispositivi → { lezione: { argomento: [giuste, totali] } }
  const out = {};
  Object.values(window.lessonProgress || {}).forEach(dev => Object.entries(dev).forEach(([les, cats]) =>
    Object.entries(cats).forEach(([cat, [ok, tot]]) => {
      const o = out[les] = out[les] || {}, c = o[cat] = o[cat] || [0, 0];
      c[0] += ok; c[1] += tot;
    })));
  return out;
}

// ─── Errori del Mega-Quiz da ripetere ────────────────────────────────────────
const qid = q => `${q.c}|${(q.q && q.q.it) || q.q}|${q.correctOrder || (q.o ? q.o[q.a] : q.oObj ? q.oObj[q.a].it : '')}`;

function trackMistake(q, ok) {
  const id = qid(q), m = window.megaMistakes;
  if (!ok) m[id] = { q: JSON.parse(JSON.stringify(q)), t: Date.now(), done: false };
  else if (m[id] && !m[id].done) { m[id].done = true; m[id].t = Date.now(); } // risolto: non viene più riproposto
}
const activeMistakes = () => Object.values(window.megaMistakes || {}).filter(x => !x.done).sort((a, b) => b.t - a.t);

function pruneMistakes() {
  const m = window.megaMistakes || {}, now = Date.now();
  Object.keys(m).forEach(id => { if (m[id].done && now - m[id].t > 60 * 864e5) delete m[id]; });
  Object.entries(m).filter(([, x]) => !x.done).sort((a, b) => b[1].t - a[1].t).slice(150).forEach(([id]) => delete m[id]);
}

// ─── Domande già viste ───────────────────────────────────────────────────────
// n = quiz avviati finora; s = { codice domanda: numero del quiz in cui è uscita l'ultima volta }
window.mqSeen = { n: 0, s: {} };
const SEEN_KEEP = 60; // dopo 60 quiz una domanda torna "nuova"
function seenId(q) { // codice breve e stabile (FNV-1a) ricavato dall'id della domanda
  const str = qid(q); let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
function markSeen(q) { window.mqSeen.s[seenId(q)] = window.mqSeen.n; }
function pruneSeen() {
  const S = window.mqSeen;
  Object.keys(S.s).forEach(k => { if (S.n - S.s[k] > SEEN_KEEP) delete S.s[k]; });
}

// Sceglie le domande del quiz: prima quelle mai uscite, poi quelle uscite da più quiz; un po' di caso
// evita che l'ordine sia sempre lo stesso. Se possibile, una sola domanda per vocabolo.
function pickQuizQuestions(pool, amount, balanced) {
  const S = window.mqSeen, n = Math.min(amount, pool.length);
  const age = q => { const v = S.s[seenId(q)]; return v == null ? SEEN_KEEP + 1 : Math.min(SEEN_KEEP, S.n - v); };
  // ordinate dalla più "fresca"; il caso mescola solo domande viste lo stesso numero di quiz fa
  let ordered = pool.map(q => [age(q) + Math.random() * 0.9, q]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  if (balanced) { // mix bilanciato: a ogni giro una domanda per argomento...
    const roundRobin = list => {
      const groups = {}, out = [];
      list.forEach(q => (groups[q.c] = groups[q.c] || []).push(q));
      const lists = Object.values(groups);
      while (lists.some(l => l.length)) shuffle(lists.filter(l => l.length)).forEach(l => out.push(l.shift()));
      return out;
    };
    // ...ma le domande uscite negli ultimi 3 quiz passano in fondo, anche se il loro argomento ne ha poche
    ordered = [...roundRobin(ordered.filter(q => age(q) >= 3)), ...roundRobin(ordered.filter(q => age(q) < 3))];
  }
  const out = [], later = [], usedWords = new Set();
  for (const q of ordered) {
    if (out.length >= n) break;
    if (q.vkey && usedWords.has(q.vkey)) { later.push(q); continue; }
    if (q.vkey) usedWords.add(q.vkey);
    out.push(q);
  }
  out.push(...later.slice(0, n - out.length));
  return shuffle(out);
}

// Le opzioni vengono rimescolate ogni volta che una domanda viene riproposta
function reshuffleQuestion(q) {
  const c = JSON.parse(JSON.stringify(q));
  if (c.o) { const right = c.o[c.a]; shuffle(c.o); c.a = c.o.indexOf(right); }
  else if (c.oObj) { shuffle(c.oObj); c.a = c.oObj.findIndex(o => o.isCorrect); }
  return c;
}

window.startMistakesReview = function () {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const list = activeMistakes();
  if (!list.length) { window.showToast('Nessun errore da ripetere 🎉', 'success'); return; }
  const amountStr = $id('mqAmount').value;
  const amount = amountStr === 'all' ? Infinity : parseInt(amountStr);
  startMegaQuizWith(shuffle(list.slice(0, amount).map(x => reshuffleQuestion(x.q))), 'Ripeti errori');
};

function renderMistakesBtn() {
  const btn = $id('mqMistakesBtn'); if (!btn) return;
  const n = activeMistakes().length;
  btn.innerText = n ? t('🔁 Ripeti gli errori ({n})', { n }) : t('🔁 Nessun errore da ripetere');
  btn.disabled = !n; btn.classList.toggle('opacity-60', !n);
}

// Risposta data in un quiz: aggiorna obiettivo, ripasso, progressi ed errori
function onQuizAnswer(q, ok) {
  recordActivity(1);
  if (q.vkey) srsRecord(q.vkey, ok);
  if (q.les) recordProgress(q.les, q.c, ok);
  trackMistake(q, ok);
  markSeen(q);
  scheduleSave();
}

window.loadFromLocal = function () {
  if (!window.currentUser) return;
  try {
    const raw = localStorage.getItem(getUserKey());
    applyStoragePayload(raw ? JSON.parse(raw) : {});
  } catch (e) { console.error('Errore lettura dati locali', e); }
  window.refreshUI();
};

window.exportBackup = function () {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(getStoragePayload()));
  const suffix = window.currentCourse === 'polimi' ? '' : '_' + course().short;
  Object.assign(document.createElement('a'), { href: dataStr, download: `StudioCinese_${window.currentUser}${suffix}_backup.json` }).click();
};

window.importBackup = function (event) {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const file = event.target.files[0]; if (!file) return;
  event.target.value = ''; // permette di reimportare lo stesso file
  const reader = new FileReader();
  reader.onload = e => {
    let data;
    try { data = JSON.parse(e.target.result); } catch { window.showToast('File non valido!', 'error'); return; }
    const from = data.course || 'polimi'; // i backup precedenti ai due corsi sono del Politecnico
    if (from !== window.currentCourse) {
      window.showToast(t('Questo backup è del {name}: passa a quel corso per importarlo.', { name: t((COURSES[from] || {}).name || from) }), 'error');
      return;
    }
    applyStoragePayload(data);
    window.saveToLocal(); window.refreshUI(); renderCourseChrome();
    window.showToast('Backup importato con successo!', 'success');
  };
  reader.readAsText(file);
};

// ─── Audio ────────────────────────────────────────────────────────────────────
// Pre-carica le voci per evitare ritardi su Safari e Chrome Mobile
const findZhVoice = voices => voices.find(v => v.lang === 'zh-CN' && v.name.includes('晓晓'))
  || voices.find(v => v.lang === 'zh-CN')
  || voices.find(v => /^(zh|cmn)/i.test(v.lang || ''));
if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => { window.speechSynthesis.getVoices(); checkChineseVoice(false); };
}

// Avvisa (una volta, finché non lo chiudi) se il dispositivo non ha una voce cinese
function checkChineseVoice(final) {
  if (lsGet('studioCinese_voiceWarnDismissed')) return;
  if (window.AUDIO_IDS) return; // c'è l'audio registrato: l'avviso compare solo se serve davvero la voce del dispositivo
  const box = $id('voiceWarning'); if (!box) return;
  if (!('speechSynthesis' in window)) { show(box); return; }
  const voices = window.speechSynthesis.getVoices();
  if (voices.length) box.classList.toggle('hidden', !!findZhVoice(voices));
  else if (final) show(box); // nessuna voce caricata dopo diversi secondi: la sintesi vocale non è disponibile
}
window.dismissVoiceWarning = function () { lsSet('studioCinese_voiceWarnDismissed', '1'); hide($id('voiceWarning')); };

// iPhone/iPad: con il tasto silenzioso attivo la sintesi vocale del browser è trattata come una suoneria e resta muta.
// Chiedo al sistema la modalità "riproduzione" (quella di musica e video), che suona anche in silenzioso:
//  - Safari 17+: Audio Session API (navigator.audioSession.type = 'playback');
//  - versioni precedenti: un breve audio silenzioso in riproduzione mentre parla la voce porta la pagina in quella modalità.
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const SILENT_WAV = (() => { // 0,25 s di silenzio, 8 kHz, 8 bit mono
  const n = 2000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  b.fill(128, 44);
  let bin = ''; b.forEach(x => { bin += String.fromCharCode(x); });
  return 'data:audio/wav;base64,' + btoa(bin);
})();
let mediaKeeper = null, mediaKeeperTimer = null;
function useMediaPlayback(ms) {
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { /* non supportato */ }
  if (!IS_IOS) return;
  try {
    if (!mediaKeeper) { mediaKeeper = new Audio(SILENT_WAV); mediaKeeper.loop = true; mediaKeeper.setAttribute('playsinline', ''); }
    const p = mediaKeeper.play(); if (p && p.catch) p.catch(() => {});
    clearTimeout(mediaKeeperTimer);
    mediaKeeperTimer = setTimeout(() => mediaKeeper.pause(), ms);
  } catch (e) { /* audio non disponibile: si usa la modalità normale */ }
}
window.useMediaPlayback = useMediaPlayback;

// ─── Audio registrato ────────────────────────────────────────────────────────
// Per i testi del corso (vocaboli, frasi, dialoghi, letture, domande) c'è un file MP3 in audio/zh/, generato una volta
// da tools/gen_audio.py con una voce cinese e il pinyin del libro: stessa pronuncia su ogni telefono, e un file audio
// normale suona anche con il tasto silenzioso. Nome del file = hash FNV-1a del testo senza spazi (come in gen_audio.py).
// I testi senza file (frasi create dall'AI, vocaboli aggiunti da te) usano la voce del dispositivo.
const audioHash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
function recordedAudioId(text) {
  if (!window.AUDIO_IDS) return null;
  const variants = [sayText(text), sayText(String(text).replace(/……/g, ''))].map(v => v.replace(/\s+/g, ''));
  for (const v of variants) { const h = audioHash(v); if (window.AUDIO_IDS.has(h)) return h.toString(16).padStart(8, '0'); }
  return null;
}
window.hasRecordedAudio = text => !!recordedAudioId(text);
let audioPlayer = null;
function playRecorded(text) {
  const id = recordedAudioId(text);
  if (!id) return false;
  try {
    if (!audioPlayer) { audioPlayer = new Audio(); audioPlayer.setAttribute('playsinline', ''); audioPlayer.preload = 'auto'; }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    audioPlayer.pause();
    audioPlayer.src = 'audio/zh/' + id + '.mp3';
    audioPlayer.preservesPitch = true; audioPlayer.webkitPreservesPitch = true; // più lento senza voce "grave"
    audioPlayer.playbackRate = Math.min(2, Math.max(0.5, window.audioRate || 0.85));
    const p = audioPlayer.play();
    // file non disponibile (es. senza rete e mai ascoltato prima): uso la voce del dispositivo
    if (p && p.catch) p.catch(e => { if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') speakWithDevice(text); });
    return true;
  } catch (e) { return false; }
}

window.playAudio = function(text) {
    if(!text) return;
    if (playRecorded(text)) return;
    speakWithDevice(text);
};

function speakWithDevice(text) {
    if (!('speechSynthesis' in window)) { window.showToast("Audio non supportato dal browser.", "error"); return; }
    try {
        if (audioPlayer) audioPlayer.pause();
        // subito, dentro il tocco dell'utente (iOS permette di avviare l'audio solo lì); durata stimata della frase + margine
        useMediaPlayback(2500 + String(text).length * 450 / (window.audioRate || 0.85));
        window.speechSynthesis.cancel(); // Blocca eventuali audio in riproduzione
        setTimeout(() => {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'zh-CN'; utterance.volume = 1; utterance.rate = window.audioRate || 0.85;
            utterance.onend = () => { if (mediaKeeper) { clearTimeout(mediaKeeperTimer); mediaKeeperTimer = setTimeout(() => mediaKeeper.pause(), 600); } };
            const voices = window.speechSynthesis.getVoices();
            const zhVoice = findZhVoice(voices);
            if (zhVoice) utterance.voice = zhVoice;
            else if (voices.length && !window.voiceToastShown) {
              window.voiceToastShown = true;
              window.showToast('Manca una voce cinese su questo dispositivo: guarda l’avviso in alto per installarla.', 'error');
              show($id('voiceWarning'));
            }
            window.speechSynthesis.speak(utterance);
            // Forza il risveglio del motore audio (Fix per iOS/Safari)
            if (window.speechSynthesis.resume) window.speechSynthesis.resume();
        }, 50);
    } catch (e) { console.error("Errore audio", e); }
}

// Aggiorna la velocità audio globale e tiene sincronizzati tutti gli slider presenti in pagina
window.setAudioRate = function (rate) {
  window.audioRate = rate;
  if (audioPlayer) audioPlayer.playbackRate = Math.min(2, Math.max(0.5, rate));
  const label = rate.toFixed(2) + 'x';
  ['audioSpeedSlider', 'fcSpeedSlider'].forEach(id => { const el = $id(id); if (el) el.value = rate; });
  ['audioSpeedLabel', 'fcSpeedLabel'].forEach(id => { const el = $id(id); if (el) el.innerText = label; });
};

// ─── Toast ────────────────────────────────────────────────────────────────────
window.showToast = function (message, type = 'info') {
  const container = $id('toastContainer'); if (!container) return;
  const bgMap = { success: 'bg-[#34C759]/90', error: 'bg-[#FF3B30]/90' };
  const bg = bgMap[type] || 'bg-[#007AFF]/90';
  const toast = document.createElement('div');
  toast.className = `p-4 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-xl border border-white/40 text-white font-semibold transition-all duration-400 transform translate-y-10 opacity-0 pointer-events-auto flex items-center justify-center text-center w-full max-w-sm ${bg}`;
  toast.innerText = message = t(message); // i messaggi fissi vengono tradotti qui
  container.appendChild(toast);
  const duration = Math.max(3000, message.length * 55); // i messaggi lunghi restano visibili più a lungo
  setTimeout(() => toast.classList.remove('translate-y-10', 'opacity-0'), 50);
  setTimeout(() => { toast.classList.add('translate-y-10', 'opacity-0'); setTimeout(() => toast.remove(), 400); }, duration);
};

// ─── Lingua dell'app (italiano / inglese) e tema ──────────────────────────────
// In inglese cambiano interfaccia, spiegazioni, esercizi e significati dei vocaboli.
const isEn = () => window.currentLang === 'en';
function getNativeString(item) { return (isEn() && item.en) ? item.en : item.it; }

function applyLanguageChrome() {
  const en = isEn(), btn = $id('langBtn');
  document.documentElement.lang = en ? 'en' : 'it';
  translateStatic();
  btn.innerText = en ? 'EN' : 'IT';
  btn.title = en ? 'Language: English / Italian' : 'Lingua: italiano / inglese';
  btn.setAttribute('aria-label', en ? 'Language: English. Switch to Italian' : 'Lingua: italiano. Passa all’inglese');
  if (window.currentUser) $id('authText').innerText = t('Profilo: {name}', { name: window.currentUser });
  document.title = t('Studio Cinese by Luigi Latagliata');
  if (window.renderHomeTiles) {
    window.renderHomeTiles();
    const v = currentView && HOME_VIEWS.find(x => x.sec === currentView);
    if (v) $id('viewTitle').innerText = v.emoji + ' ' + t(v.title);
  }
  document.querySelectorAll('[data-lang-choice]').forEach(b => {
    const on = b.dataset.langChoice === window.currentLang;
    b.setAttribute('aria-pressed', String(on));
    b.classList.toggle('bg-apple-blue', on); b.classList.toggle('text-white', on);
    b.classList.toggle('bg-gray-100', !on); b.classList.toggle('text-apple-text', !on);
  });
  applyThemeChrome();
}

window.toggleLanguage = () => window.setLanguage(isEn() ? 'it' : 'en');
window.setLanguage = function (lang) {
  if (lang !== 'it' && lang !== 'en') return;
  window.currentLang = lang;
  lsSet('studioCinese_lang', window.currentLang);
  applyLanguageChrome();
  window.refreshGroqKeyStatus(); window.refreshSyncStatus();
  if (window.currentUser) { renderCourseChrome(); window.refreshUI(); }
  if (window.megaQuizState && window.megaQuizState.active) window.renderMegaQuizQuestion();
};

function applyThemeChrome() {
  const dark = document.documentElement.classList.contains('dark'), btn = $id('themeBtn');
  btn.innerText = dark ? '☀️' : '🌙';
  btn.setAttribute('aria-label', t(dark ? 'Attiva tema chiaro' : 'Attiva tema scuro'));
  btn.title = t('Tema chiaro / scuro');
  document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#0B0B0D' : '#f5f5f7');
}
window.toggleTheme = function () {
  const dark = !document.documentElement.classList.contains('dark');
  document.documentElement.classList.toggle('dark', dark);
  lsSet('studioCinese_theme', dark ? 'dark' : 'light');
  applyThemeChrome();
};
