// Flashcard: Sfoglia (una carta alla volta) e Memory.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Flashcards (una alla volta) ──────────────────────────────────────────────
// Si mostra una sola carta grande: si gira toccandola, si cambia scorrendo col dito, con ◀ ▶ o con le frecce.
window.fcIndex = 0;
let fcSig = '';            // filtri usati per l'ultima lista: se cambiano si riparte dalla prima carta
let fcTouch = null, fcJustSwiped = false;

window.renderFlashcards = function (forceData = null) {
  if (!$id('flashcardsGrid')) return;
  let sig;
  if (forceData) {
    window.currentFlashcardsView = forceData;
    sig = 'force:' + Date.now();
  } else {
    const filterCat = getVal('fcCategoryFilter', 'all');
    const filterLes = getVal('fcLessonFilter', 'all');
    const sortMode  = getVal('fcSortMode', 'cat');
    let vocab = window.getCombinedVocab().filter(item => lessonMatches(item, filterLes));
    if (filterCat !== 'all') vocab = vocab.filter(item => item.cat === filterCat);
    window.currentFlashcardsView = getSortedData(vocab, sortMode);
    sig = [filterLes, filterCat, sortMode, vocab.length].join('|');
  }
  if (sig !== fcSig) { window.fcIndex = 0; fcSig = sig; }
  drawFlashcard();
};

function drawFlashcard(focusCard = false) {
  const grid = $id('flashcardsGrid'); if (!grid) return;
  const view = window.currentFlashcardsView, n = view.length;
  if (!n) { grid.innerHTML = `<p class="text-center text-apple-textsec italic py-5">${t('Nessuna carta con questi filtri.')}</p>`; return; }
  window.fcIndex = Math.min(Math.max(window.fcIndex, 0), n - 1);
  const index = window.fcIndex, item = view[index];
  const frontMode = getVal('frontMode', 'zh');
  const backMode  = getVal('backMode', 'nat_py');

  const card = (() => {
    const safeZh = escAttr(item.zh), zhTxt = escHtml(item.zh);
    const stZh = wordStatus(wkey(item));
    const statusDot = stZh === 'known'
      ? `<span class="absolute top-4 left-4 w-3 h-3 rounded-full bg-[#34C759] shadow-sm"></span>`
      : stZh === 'learning'
        ? `<span class="absolute top-4 left-4 w-3 h-3 rounded-full bg-[#FF3B30] shadow-sm"></span>`
        : '';
    const cornerBadge = item.lesson === 'custom' ? 'Cloud' : item.sup ? '补充' : '';
    const cloudBadge = cornerBadge
      ? `<span class="absolute top-4 right-4 text-[10px] font-bold text-apple-textsec uppercase tracking-widest">${cornerBadge}</span>`
      : '';
    const hintValue = escHtml((frontMode.includes('py') || frontMode === 'nat') ? item.zh : item.py);

    return `<div class="flashcard-container fc-single" id="fcSingle">
      <div class="flashcard" onclick="window.flipStandardCard(this)" role="button" tabindex="0" aria-label="${t('Flashcard {n}: premi Invio per girarla', { n: index + 1 })}"
        onkeydown="if (event.target === this && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); window.flipStandardCard(this); }">
        <div class="flashcard-front">
          ${statusDot}${cloudBadge}
          ${getCardContentHTML(item, frontMode, true, true)}
          <button onclick="event.stopPropagation(); document.getElementById('hint-${index}').classList.toggle('hidden')" class="mt-4 px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded-full text-[10px] font-bold text-apple-textsec uppercase tracking-widest transition">${t('Aiuto')}</button>
          <span id="hint-${index}" class="hidden text-sm mt-2 font-mono font-medium text-apple-textsec"${zhLang(hintValue)}>${hintValue}</span>
        </div>
        <div class="flashcard-back">
          ${getCardContentHTML(item, backMode, false, true)}
          <div class="flex gap-2 mt-5 flex-wrap justify-center w-full px-2">
            <button onclick="event.stopPropagation(); window.playAudio('${safeZh}')" class="p-2.5 bg-white/20 border border-white/30 rounded-full hover:bg-white/30 text-white transition shadow-sm text-xl" aria-label="${t('Ascolta {zh}', { zh: zhTxt })}">🔊</button>
            <button onclick="event.stopPropagation(); window.openWritingLab('${safeZh}')" class="p-2.5 bg-white/20 border border-white/30 rounded-full hover:bg-white/30 text-white transition shadow-sm text-xl" aria-label="${t('Tratti di {zh}', { zh: zhTxt })}">✍️</button>
          </div>
        </div>
      </div>
    </div>`;
  })();

  // Frecce e contatore sopra la carta: restano visibili anche su schermi bassi
  grid.innerHTML =
    `<div class="fc-nav">
      <button onclick="window.fcStep(-1)" aria-label="${t('Carta precedente')}">◀</button>
      <span class="fc-count text-apple-text" aria-live="polite">${index + 1} / ${n}</span>
      <button onclick="window.fcStep(1)" aria-label="${t('Carta successiva')}">▶</button>
    </div>` + card +
    `<div class="fc-mark">
      <button onclick="window.markBrowseCard(false)" class="fc-mark-no">${t('✗ Non la sapevo')}</button>
      <button onclick="window.markBrowseCard(true)" class="fc-mark-yes">${t('✓ La sapevo')}</button>
    </div>
    <p class="fc-help" aria-live="polite">${fcLastMark || t('Tocca la carta per girarla · scorri a destra o sinistra per cambiarla')}</p>`;
  fcLastMark = '';

  // Scorrimento col dito: a sinistra = carta successiva, a destra = precedente
  const box = $id('fcSingle');
  box.addEventListener('touchstart', e => { const p = e.changedTouches[0]; fcTouch = { x: p.clientX, y: p.clientY }; }, { passive: true });
  box.addEventListener('touchend', e => {
    if (!fcTouch) return;
    const p = e.changedTouches[0], dx = p.clientX - fcTouch.x, dy = p.clientY - fcTouch.y;
    fcTouch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      fcJustSwiped = true; setTimeout(() => { fcJustSwiped = false; }, 400); // evita che lo swipe giri anche la carta
      window.fcStep(dx < 0 ? 1 : -1);
    }
  });
  if (focusCard) box.querySelector('.flashcard').focus({ preventScroll: true });
}

// "La sapevo / Non la sapevo" in Sfoglia: registra la risposta come il Memory (ripasso dilazionato,
// obiettivo del giorno, progressi per lezione, pallino della parola) e passa alla carta successiva.
let fcLastMark = '';
window.markBrowseCard = function (ok) {
  const item = window.currentFlashcardsView[window.fcIndex];
  if (!item || !window.currentUser) return;
  const key = wkey(item);
  delete window.manualWordStatusOverrides[key]; // vale l'ultima risposta data
  srsRecord(key, ok);
  recordActivity(1);
  if (course().hasLessons && typeof item.lesson === 'number') recordProgress(item.lesson, 'Flashcard', ok);
  scheduleSave();
  window.calculateWordStats();
  if (window.dirtySections) ['sec-stats', 'sec-table'].forEach(s => window.dirtySections.add(s)); // si aggiornano all'apertura
  window.renderGoalBar();
  fcLastMark = t(ok ? 'Segnata come saputa: {zh}' : 'Da ripassare: {zh}', { zh: escHtml(item.zh) });
  window.fcIndex = (window.fcIndex + 1) % window.currentFlashcardsView.length;
  drawFlashcard(true);
};

window.fcStep = function (delta) {
  const n = window.currentFlashcardsView.length; if (!n) return;
  window.fcIndex = (window.fcIndex + delta + n) % n;
  drawFlashcard(true);
};

window.shuffleFlashcards = function () {
  window.renderFlashcards(shuffle([...window.currentFlashcardsView]));
};

window.flipStandardCard = function (el) {
  if (fcJustSwiped) return;
  el.classList.toggle('animate-flip');
  el.classList.toggle('flipped');
};

// ─── Flashcard quiz ───────────────────────────────────────────────────────────
// forcedPool: carte già scelte (es. il ripasso di oggi); label: nome mostrato nello storico
window.startFlashcardQuiz = function (mistakesOnly = false, forcedPool = null, label = '') {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  let pool = window.getCombinedVocab();
  const selectedLessons = Array.from(document.querySelectorAll('.quiz-les-cb:checked'))
    .map(cb => cb.value === 'custom' ? 'custom' : parseInt(cb.value));
  if (selectedLessons.length === 0 && !mistakesOnly && !forcedPool) { window.showToast('Seleziona almeno una lezione!', 'error'); return; }

  if (forcedPool) {
    pool = forcedPool;
  } else if (mistakesOnly) {
    if (window.quizHistoryData.length === 0) { window.showToast('Nessun quiz completato!', 'error'); return; }
    const mistakeWords = new Set();
    window.quizHistoryData.slice(0, 5).forEach(q => { (q.mistakes || []).forEach(m => mistakeWords.add(m)); });
    pool = pool.filter(v => mistakeWords.has(wkey(v)) && selectedLessons.includes(v.lesson));
    if (pool.length === 0) { window.showToast('Nessun errore nelle lezioni selezionate.', 'info'); return; }
    shuffle(pool);
  } else {
    const cat    = $id('quizCategory').value;
    const amount = $id('fcQuizAmount').value;
    pool = pool.filter(v => selectedLessons.includes(v.lesson));
    if (cat !== 'all') pool = pool.filter(v => v.cat === cat);
    shuffle(pool);
    if (amount !== 'all') pool = pool.slice(0, parseInt(amount));
  }

  if (pool.length === 0) { window.showToast('Nessuna carta per questa selezione.', 'info'); return; }
  window.fcQuizState = { active: true, cards: pool, currentIndex: 0, mistakes: [], correct: 0, quizzedWords: pool.map(wkey), label };
  window.setFcTab('memory'); // a quiz attivo mostra solo la carta del Memory
  window.scrollTo(0, 0);      // la carta parte in cima allo schermo
  window.renderFlashcardQuizCard();
};

// Schede della schermata Flashcard: "Sfoglia" (una carta alla volta) e "Memory" (quiz)
window.fcTab = 'browse';
window.setFcTab = function (tab) {
  window.fcTab = tab;
  const quizOn = !!(window.fcQuizState && window.fcQuizState.active);
  $id('fcQuizSetupPanel').classList.toggle('hidden', tab !== 'memory' || quizOn);
  $id('fcQuizPlayPanel').classList.toggle('hidden', !quizOn);
  $id('flashcardsStandardControls').classList.toggle('hidden', tab !== 'browse' || quizOn);
  document.querySelector('#sec-flash .fc-tabs').classList.toggle('hidden', quizOn); // durante il quiz si esce con "Termina"
  [['browse', 'fcTabBrowse'], ['memory', 'fcTabMemory']].forEach(([id, el]) => {
    const on = id === tab;
    $id(el).classList.toggle('fc-tab-on', on);
    $id(el).setAttribute('aria-selected', String(on));
  });
};

window.renderFlashcardQuizCard = function () {
  if (!window.fcQuizState.active) return; // es. doppio tocco sull'ultima carta: il quiz è già chiuso
  if (window.fcQuizState.currentIndex >= window.fcQuizState.cards.length) { window.endFlashcardQuiz(true); return; }
  const card = window.fcQuizState.cards[window.fcQuizState.currentIndex];
  $id('fcQuizProgress').innerText = `${window.fcQuizState.currentIndex + 1} / ${window.fcQuizState.cards.length}`;

  const flashcardEl = $id('fcQuizFlashcard');
  flashcardEl.classList.remove('animate-flip', 'flipped');
  $id('fcQuizActions').style.display = 'none';
  show($id('fcQuizFlipHint'));
  hide($id('fcQuizHintText'));

  const mode = getVal('fcQuizMode', 'zh_to_nat');
  let frontMode = 'zh', backMode = 'nat_py', hintText = card.py;
  if (mode === 'nat_to_zh') { frontMode = 'nat';  backMode = 'zh_py'; hintText = card.py; }
  else if (mode === 'py_to_nat') { frontMode = 'py'; backMode = 'all';   hintText = card.zh; }

  $id('fcQuizFrontContent').innerHTML = getCardContentHTML(card, frontMode, true, true);
  $id('fcQuizHintText').innerText     = hintText;
  $id('fcQuizBackContent').innerHTML  = getCardContentHTML(card, backMode, false, true);
  $id('fcQuizBackExtraButtons').innerHTML =
    `<div class="flex items-center gap-2 bg-white/20 border border-white/30 rounded-2xl px-3 py-2">
      <button onclick="event.stopPropagation(); window.playAudio('${escAttr(card.zh)}')" class="text-2xl" title="${t('Ascolta')}" aria-label="${t('Ascolta')}">🔊</button>
      <span class="text-[10px] text-white/70 font-semibold">🐢</span>
      <input type="range" id="fcSpeedSlider" aria-label="${t('Velocità audio')}" min="0.3" max="1.5" step="0.05" value="${(window.audioRate||0.85)}"
        oninput="event.stopPropagation(); window.setAudioRate(parseFloat(this.value))"
        onclick="event.stopPropagation()" class="w-20 accent-white cursor-pointer">
      <span id="fcSpeedLabel" class="text-[10px] font-semibold text-white/70 w-8">${(window.audioRate||0.85).toFixed(2)}x</span>
      <span class="text-[10px] text-white/70 font-semibold">🐇</span>
    </div>`;
};

window.flipQuizCard = function () {
  const fc = $id('fcQuizFlashcard');
  fc.classList.add('animate-flip');
  fc.classList.toggle('flipped');
  $id('fcQuizActions').style.display = 'flex';
  hide($id('fcQuizFlipHint'));
  // Se "Sbagliato / Esatto" sono sotto il bordo dello schermo, porta la pagina su di loro
  const r = $id('fcQuizActions').getBoundingClientRect();
  if (r.bottom > window.innerHeight) $id('fcQuizActions').scrollIntoView({ block: 'end' });
};

window.recordFlashcardAnswer = function (isCorrect) {
  if (!window.fcQuizState.active) return;
  const card = window.fcQuizState.cards[window.fcQuizState.currentIndex];
  if (isCorrect) { window.fcQuizState.correct++; }
  else if (card && card.zh) { window.fcQuizState.mistakes.push(wkey(card)); }
  if (card) {
    srsRecord(wkey(card), isCorrect);
    recordActivity(1);
    if (course().hasLessons) recordProgress(card.lesson, 'Flashcard', isCorrect);
    scheduleSave();
  }
  window.fcQuizState.currentIndex++;
  setTimeout(window.renderFlashcardQuizCard, 50);
};

window.endFlashcardQuiz = function (finished) {
  window.fcQuizState.active = false;
  window.setFcTab(window.fcTab);
  if (finished) {
    window.quizHistoryData.unshift({
      timestamp: Date.now(),
      total: window.fcQuizState.cards.length,
      correct: window.fcQuizState.correct,
      mistakes: window.fcQuizState.mistakes,
      quizzedWords: window.fcQuizState.quizzedWords,
      label: window.fcQuizState.label || undefined
    });
    window.showToast(t('Punteggio: {a}/{b}', { a: window.fcQuizState.correct, b: window.fcQuizState.cards.length }), 'success');
  }
  window.saveToLocal(); window.refreshUI(); // anche un quiz interrotto aggiorna il ripasso intelligente
};
