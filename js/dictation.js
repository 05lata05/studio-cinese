// Dettato (听写).
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Dettato (听写) ───────────────────────────────────────────────────────────
window.dictState = null;
const dictationItems = filterVal => window.getCombinedVocab().filter(v => lessonMatches(v, filterVal) && /^[㐀-鿿]{1,4}$/.test(v.zh));

function renderDictSetup() {
  const sel = $id('dictLesson'); if (!sel || window.dictState) return;
  const prev = sel.value, vocab = window.getCombinedVocab();
  const lessons = [...new Set(vocab.filter(v => typeof v.lesson === 'number').map(v => v.lesson))].sort((a, b) => a - b);
  let html = course().hasLessons ? `<option value="upto">${t('Lezioni 1–{n}', { n: curLesson() })}</option>` : '';
  html += `<option value="all">${t('Tutte le lezioni')}</option>` + lessons.map(l => `<option value="${l}">${t('Lezione {n}', { n: l })}</option>`).join('');
  if (vocab.some(v => v.lesson === 'custom')) html += '<option value="custom">Cloud</option>';
  sel.innerHTML = html;
  if (prev && sel.querySelector(`option[value="${prev}"]`)) sel.value = prev;
}

window.lessonDictation = function (n) {
  openSection('sec-writer', 'icon-writer');
  if (window.dictState) window.endDictation(false);
  renderDictSetup();
  $id('dictLesson').value = n;
  window.startDictation();
  $id('dictationPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.startDictation = function () {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const items = shuffle(dictationItems(getVal('dictLesson', 'all')));
  const amount = getVal('dictAmount', '10');
  const list = amount === 'all' ? items : items.slice(0, parseInt(amount));
  if (!list.length) { window.showToast('Nessuna parola adatta al dettato in questa selezione.', 'info'); return; }
  window.dictState = { items: list, i: 0, correct: 0, mode: getVal('dictMode', 'hand'), answered: false, writers: [], mistakes: 0 };
  hide($id('dictSetup')); show($id('dictPlay'));
  renderDictItem();
};

function renderDictItem() {
  const st = window.dictState, v = st.items[st.i];
  $id('dictProgress').innerText = t('Parola {a} / {b}', { a: st.i + 1, b: st.items.length });
  $id('dictHintText').innerText = '';
  hide($id('dictFeedback')); hide($id('dictNextBtn')); show($id('dictRevealBtn'));
  st.answered = false; st.mistakes = 0; st.writers = [];
  const hand = st.mode === 'hand' && typeof HanziWriter !== 'undefined';
  $id('dictHand').classList.toggle('hidden', !hand);
  $id('dictKeys').classList.toggle('hidden', hand);
  if (hand) {
    const box = $id('dictHand'); box.innerHTML = '';
    [...v.zh].forEach((ch, idx) => {
      const div = document.createElement('div');
      div.id = 'dict-char-' + idx;
      div.className = 'dict-box keep-light w-28 h-28 sm:w-32 sm:h-32 border-2 border-gray-200 rounded-2xl bg-white shadow-sm transition';
      div.setAttribute('role', 'img');
      div.setAttribute('aria-label', t('Riquadro {a} di {b}: disegna il carattere', { a: idx + 1, b: v.zh.length }));
      box.appendChild(div);
      st.writers.push(HanziWriter.create(div.id, ch, {
        width: 112, height: 112, padding: 8, showOutline: false, showCharacter: false,
        strokeColor: '#1D1D1F', drawingColor: '#007AFF', highlightColor: '#34C759', drawingWidth: 6,
        onLoadCharDataError: dictLoadError
      }));
    });
    startDictCharQuiz(0);
  } else {
    const inp = $id('dictInput'); inp.value = ''; inp.disabled = false;
    setTimeout(() => inp.focus(), 50);
  }
  setTimeout(window.dictSpeak, 250);
}

// I caratteri si scrivono uno dopo l'altro: HanziWriter controlla ogni tratto
function startDictCharQuiz(idx) {
  const st = window.dictState, w = st && st.writers[idx]; if (!w) return;
  document.querySelectorAll('.dict-box').forEach((b, i) => b.classList.toggle('active', i === idx));
  w.quiz({
    showHintAfterMisses: 3,
    onComplete: summary => {
      if (!window.dictState || window.dictState !== st || st.answered) return;
      st.mistakes += summary.totalMistakes;
      if (idx + 1 < st.writers.length) startDictCharQuiz(idx + 1);
      else finishDictItem(st.mistakes <= st.writers.length * 2, t(st.mistakes === 1 ? 'Scritto con {n} errore di tratto.' : 'Scritto con {n} errori di tratto.', { n: st.mistakes }));
    }
  });
}

function dictLoadError() {
  const st = window.dictState; if (!st || st.mode !== 'hand') return;
  st.mode = 'keys';
  window.showToast('Per scrivere a mano serve la connessione (dati dei tratti): passo alla tastiera.', 'info');
  hide($id('dictHand')); show($id('dictKeys'));
  const inp = $id('dictInput'); inp.value = ''; inp.disabled = false; inp.focus();
}

function finishDictItem(ok, note = '') {
  const st = window.dictState; if (!st || st.answered) return;
  st.answered = true;
  const v = st.items[st.i];
  if (ok) st.correct++;
  srsRecord(wkey(v), ok);
  recordActivity(1);
  recordProgress(v.lesson, 'Dettato', ok);
  scheduleSave();
  const fb = $id('dictFeedback');
  fb.className = `mt-5 p-4 rounded-2xl text-left border ${ok ? 'bg-[#34C759]/10 border-[#34C759]/20' : 'bg-[#FF3B30]/10 border-[#FF3B30]/20'}`;
  fb.innerHTML = `<p class="font-bold ${ok ? 'text-[#34C759]' : 'text-[#FF3B30]'}">${t(ok ? '✓ Giusto!' : '✗ Da ripassare')}</p>
    <p class="mt-1 text-apple-text"><span class="text-3xl font-bold" lang="zh-CN">${escHtml(v.zh)}</span><span class="font-mono text-apple-blue ml-3">${escHtml(v.py)}</span></p>
    <p class="text-sm text-apple-textsec mt-1">${escHtml(getNativeString(v))}${note ? ' · ' + escHtml(note) : ''}</p>`;
  show(fb); hide($id('dictRevealBtn')); show($id('dictNextBtn'));
  $id('dictNextBtn').focus({ preventScroll: true });
  st.writers.forEach(w => { try { w.cancelQuiz(); w.showCharacter(); } catch (e) { /* tratti non caricati */ } });
  document.querySelectorAll('.dict-box').forEach(b => b.classList.remove('active'));
  $id('dictInput').disabled = true;
}

window.dictReveal = () => finishDictItem(false, t('Soluzione mostrata.'));
window.dictSpeak  = () => { const st = window.dictState; if (st) window.playAudio(st.items[st.i].zh); };
window.dictHint   = type => { const st = window.dictState; if (!st) return; const v = st.items[st.i]; $id('dictHintText').innerText = type === 'py' ? v.py : getNativeString(v); };

window.dictCheckKeys = function () {
  const st = window.dictState; if (!st || st.answered) return;
  const v = st.items[st.i];
  const ans = $id('dictInput').value.replace(/[\s，。？！,.?!]/g, '');
  if (!ans) return;
  const letters = s => fold(s).replace(/[^a-z]/g, '');
  if (ans === v.zh) finishDictItem(true);
  else if (letters(ans) && letters(ans) === letters(v.py)) finishDictItem(false, t('Il pinyin è giusto: ora prova a scriverla con i caratteri.'));
  else finishDictItem(false, t('Hai scritto: {a}', { a: ans }));
};

window.dictNext = function () {
  const st = window.dictState; if (!st) return;
  st.i++;
  if (st.i >= st.items.length) window.endDictation(true); else renderDictItem();
};

window.endDictation = function (finished) {
  const st = window.dictState; if (!st) return;
  st.writers.forEach(w => { try { w.cancelQuiz(); } catch (e) { /* nulla da annullare */ } });
  window.dictState = null;
  hide($id('dictPlay')); show($id('dictSetup'));
  if (finished) window.showToast(t('Dettato finito: {a}/{b} giuste', { a: st.correct, b: st.items.length }), 'success');
  window.saveToLocal(); window.refreshUI();
};
