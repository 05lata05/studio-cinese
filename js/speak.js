// Pronuncia: leggi ad alta voce una parola o una frase; il riconoscimento vocale del browser trascrive quello che ha
// capito e l'app confronta il pinyin, sillaba per sillaba e tono per tono, con quello giusto.
// Il riconoscimento è del browser (Chrome: Google, Safari: Apple) e richiede la connessione.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
const SPEAK_MAX_SENTENCE = 24;   // frasi più lunghe sono troppo difficili da leggere in una volta
const SPEAK_GOOD = 80;           // punteggio da cui la pronuncia conta come riuscita
let speakState = null, speakRec = null, speakListening = false;

// ─── Cosa esercitare ─────────────────────────────────────────────────────────
function speakRange() {
  if (!course().hasLessons) return null;
  const a = parseInt($id('speakFrom').value) || 1, b = parseInt($id('speakTo').value) || curLesson();
  return [Math.min(a, b), Math.max(a, b)];
}

function speakItems(type) {
  const range = speakRange(), inRange = n => !range || (typeof n === 'number' && n >= range[0] && n <= range[1]);
  const isHan = s => /^[㐀-鿿，。？！、：；“”]+$/.test(String(s || '').replace(/\s/g, ''));
  if (type === 'sentences') {
    const out = [], add = (zh, py, it, les) => {
      zh = sayText(zh).trim();
      if (zh && isHan(zh) && [...zh].filter(c => /[㐀-鿿]/.test(c)).length >= 3 && zh.length <= SPEAK_MAX_SENTENCE && inRange(les)) out.push({ zh, py, mean: tr(it || ''), key: 's:' + zh });
    };
    if (course().hasLessons) {
      window.TONGJI_DATA.lessons.forEach(L => {
        add(L.zh, L.py, L.it, L.n);
        (L.dialogue ? L.dialogue.lines : []).forEach(l => add(l[2], l[3], l[4], L.n));
        L.grammar.forEach(g => g.ex.forEach(e => add(e[0], e[1], e[2], L.n)));
      });
    } else {
      reorderSentences.forEach(r => add(r.zh, r.py, isEn() ? r.en : r.it, null));
    }
    const seen = new Set();
    return out.filter(x => !seen.has(x.zh) && seen.add(x.zh));
  }
  let words = window.getCombinedVocab().filter(v => isHan(v.zh) && (v.lesson === 'custom' ? !range : inRange(v.lesson)));
  if (type === 'review') { window.calculateWordStats(); words = window.getCombinedVocab().filter(v => isHan(v.zh) && wordStatus(wkey(v)) === 'learning'); }
  return words.map(v => ({ zh: v.zh, py: v.py, mean: getNativeString(v), key: wkey(v) }));
}

window.refreshSpeakSetup = function () {
  const row = $id('speakRangeRow'); if (!row) return;
  if (course().hasLessons) {
    show(row);
    const opts = window.TONGJI_DATA.lessons.map(l => `<option value="${l.n}">${l.n}</option>`).join('');
    ['speakFrom', 'speakTo'].forEach(id => { const el = $id(id); if (el.dataset.course !== 'tongji') { el.innerHTML = opts; el.dataset.course = 'tongji'; } });
    if (!$id('speakTo').dataset.set) { $id('speakFrom').value = 1; $id('speakTo').value = curLesson(); }
  } else hide(row);
  const note = $id('speakSupport');
  note.innerText = SpeechRec
    ? t('Il riconoscimento vocale è quello del browser (Google su Chrome, Apple su Safari): serve la connessione e l’audio viene inviato a loro. Funziona meglio con parole di due o più sillabe e frasi brevi.')
    : t('Questo browser non ha il riconoscimento vocale. Usa Chrome su Android o Safari su iPhone (se l’app installata non lo permette, apri il sito in Safari).');
  note.classList.toggle('speak-warn', !SpeechRec);
};

window.startSpeak = function () {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  if (!SpeechRec) { window.refreshSpeakSetup(); window.showToast('Questo browser non ha il riconoscimento vocale.', 'error'); return; }
  const type = $id('speakType').value, amount = parseInt($id('speakAmount').value) || 10;
  const pool = speakItems(type);
  if (!pool.length) { window.showToast(type === 'review' ? 'Non hai parole da ripassare: ottimo!' : 'Nessun elemento per questa scelta.', 'info'); return; }
  startSpeakWith(shuffle([...pool]).slice(0, amount));
};

function startSpeakWith(items) {
  speakState = { items, i: 0, results: [], showPy: true };
  hide($id('speakSetup')); hide($id('speakEnd')); show($id('speakPlay'));
  renderSpeakItem();
}

function renderSpeakItem() {
  const st = speakState, it = st.items[st.i];
  $id('speakCount').innerText = `${st.i + 1} / ${st.items.length}`;
  $id('speakZh').innerText = it.zh;
  $id('speakZh').classList.toggle('speak-zh-long', it.zh.length > 6);
  $id('speakPy').innerText = it.py || answerPinyin(it.zh) || '';
  $id('speakPy').classList.toggle('hidden', !st.showPy);
  $id('speakMean').innerText = it.mean || '';
  $id('speakResult').innerHTML = '';
  $id('speakNextBtn').innerText = st.i + 1 < st.items.length ? t('Avanti →') : t('Fine');
  setMicState(false);
}

window.toggleSpeakPy = function () { if (!speakState) return; speakState.showPy = !speakState.showPy; $id('speakPy').classList.toggle('hidden', !speakState.showPy); };
window.speakListen = function () { if (speakState) window.playAudio(speakState.items[speakState.i].zh); };

// ─── Microfono ───────────────────────────────────────────────────────────────
function setMicState(on, hint) {
  speakListening = on;
  const mic = $id('speakMic');
  mic.classList.toggle('speak-mic-on', on);
  mic.setAttribute('aria-pressed', on ? 'true' : 'false');
  $id('speakHint').innerText = hint || (on ? t('Ti ascolto… leggi ad alta voce') : t('Tocca il microfono e leggi ad alta voce'));
}

const SPEAK_ERRORS = {
  'not-allowed': 'Il microfono non è permesso: consenti l’accesso al microfono (e al riconoscimento vocale) nelle impostazioni del browser.',
  'service-not-allowed': 'Il riconoscimento vocale non è permesso qui. Su iPhone, se usi l’app installata, prova ad aprire il sito in Safari.',
  'no-speech': 'Non ho sentito niente: tocca il microfono e parla vicino al telefono.',
  'audio-capture': 'Nessun microfono trovato.',
  'network': 'Il riconoscimento vocale non risponde: controlla la connessione.',
  'language-not-supported': 'Il riconoscimento vocale del cinese non è disponibile su questo dispositivo.'
};

window.speakMic = function () {
  if (!speakState || !SpeechRec) return;
  if (speakListening && speakRec) { try { speakRec.stop(); } catch (e) { /* già fermo */ } return; }
  try { if (typeof audioPlayer !== 'undefined' && audioPlayer) audioPlayer.pause(); if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { /* niente audio */ }
  const rec = speakRec = new SpeechRec();
  rec.lang = 'zh-CN'; rec.interimResults = false; rec.maxAlternatives = 5; rec.continuous = false;
  let got = false;
  rec.onresult = e => {
    got = true;
    const alts = [...e.results[0]].map(a => String(a.transcript || '').trim()).filter(Boolean);
    showSpeakResult(alts);
  };
  rec.onerror = e => { got = true; setMicState(false, t(SPEAK_ERRORS[e.error] || 'Riconoscimento vocale non riuscito: riprova.')); };
  const noSpeech = SPEAK_ERRORS['no-speech'];
  rec.onend = () => { if (!got) setMicState(false, t(noSpeech)); };
  try { rec.start(); setMicState(true); }
  catch (e) { setMicState(false, t('Riconoscimento vocale non riuscito: riprova.')); }
};

// ─── Confronto sillaba per sillaba ───────────────────────────────────────────
// Pinyin "da dizionario" (toni base, senza i cambi di tono del parlato) per ogni carattere cinese: lo stesso calcolo
// per il testo giusto e per quello capito, così i confronti sono omogenei. Caratteri diversi ma con lo stesso suono
// (es. 他/她/它) contano come giusti: si giudica la pronuncia, non la scrittura.
function speakSyllables(text) {
  const han = [...String(text)].filter(c => /[㐀-鿿]/.test(c));
  if (!han.length) return [];
  const lib = window.pinyinPro;
  const arr = lib ? lib.pinyin(han.join(''), { type: 'array', toneType: 'num', toneSandhi: false, v: true }) : han;
  return han.map((ch, i) => {
    const m = String(arr[i] || '').toLowerCase().match(/^([a-zv]+)([0-5])?$/);
    return { ch, base: m ? m[1] : ch, tone: m && m[2] ? +m[2] : 0 };
  });
}
const toneMark = s => (window.pinyinPro && window.pinyinPro.convert) ? window.pinyinPro.convert(s.base.replace(/v/g, 'ü') + (s.tone || ''), { format: 'numToSymbol' }) : s.base + (s.tone || '');

function compareSpeech(target, heard) {
  const T = speakSyllables(target), H = speakSyllables(heard), n = T.length, m = H.length;
  const cost = (a, b) => a.ch === b.ch || (a.base === b.base && (a.tone === b.tone || !a.tone || a.tone === 5)) ? 0 : (a.base === b.base ? 0.6 : 1);
  const D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => i + j));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + cost(T[i - 1], H[j - 1]));
  const res = new Array(n);
  let i = n, j = m, extra = 0;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + cost(T[i - 1], H[j - 1])) {
      const c = cost(T[i - 1], H[j - 1]);
      res[i - 1] = { t: T[i - 1], h: H[j - 1], st: c === 0 ? 'ok' : (c < 1 ? 'tone' : 'wrong') }; i--; j--;
    } else if (i > 0 && D[i][j] === D[i - 1][j] + 1) { res[i - 1] = { t: T[i - 1], h: null, st: 'miss' }; i--; }
    else { extra++; j--; }
  }
  const pts = res.reduce((s, r) => s + (r.st === 'ok' ? 1 : r.st === 'tone' ? 0.5 : 0), 0);
  const score = n ? Math.max(0, Math.round((pts - extra * 0.5) / n * 100)) : 0;
  return { res, score, heard };
}

function showSpeakResult(alts) {
  const st = speakState; if (!st) return;
  const it = st.items[st.i];
  const best = alts.map(a => compareSpeech(it.zh, a)).sort((a, b) => b.score - a.score)[0] || compareSpeech(it.zh, '');
  const prev = st.results[st.i];
  if (!prev || best.score > prev.score) st.results[st.i] = { item: it, score: best.score };
  if (!prev) recordActivity(1); // conta per l'obiettivo giornaliero (una volta per elemento)
  const verdict = best.score === 100 ? t('🎉 Perfetto!') : best.score >= SPEAK_GOOD ? t('👍 Bene!') : best.score >= 50 ? t('Quasi: guarda le sillabe in rosso e riprova.') : t('Non ci siamo ancora: ascolta e riprova.');
  const cells = best.res.map(r => {
    const note = r.st === 'tone' ? t('hai detto {p}', { p: toneMark(r.h) }) : r.st === 'wrong' ? t('hai detto {p}', { p: toneMark(r.h) }) : r.st === 'miss' ? t('non sentito') : '';
    return `<div class="speak-cell speak-${r.st}"><span class="speak-cell-zh" lang="zh-CN">${escHtml(r.t.ch)}</span><span class="speak-cell-py">${escHtml(toneMark(r.t))}</span>${note ? `<span class="speak-cell-note">${escHtml(note)}</span>` : ''}</div>`;
  }).join('');
  const heardPy = speakSyllables(best.heard).map(toneMark).join(' ');
  $id('speakResult').innerHTML = `
    <div class="speak-verdict ${best.score >= SPEAK_GOOD ? 'speak-good' : 'speak-bad'}"><span class="speak-score">${best.score}%</span> ${verdict}</div>
    <div class="speak-cells">${cells}</div>
    <p class="speak-heard">${t('Il telefono ha capito:')} <span lang="zh-CN">${escHtml(best.heard || '—')}</span>${heardPy ? ` <span class="speak-heard-py">(${escHtml(heardPy)})</span>` : ''}</p>
    <p class="speak-legend"><span class="speak-dot speak-ok"></span>${t('giusta')} <span class="speak-dot speak-tone"></span>${t('tono diverso')} <span class="speak-dot speak-wrong"></span>${t('sillaba diversa o mancante')}</p>`;
  setMicState(false, best.score >= SPEAK_GOOD ? t('Tocca «Avanti» o riprova per migliorare') : t('Tocca il microfono per riprovare'));
}

window.speakNext = function () {
  if (!speakState) return;
  if (speakRec && speakListening) { try { speakRec.abort(); } catch (e) { /* già fermo */ } }
  if (speakState.i + 1 < speakState.items.length) { speakState.i++; renderSpeakItem(); return; }
  window.endSpeak(true);
};

window.endSpeak = function (finished = false) {
  if (speakRec && speakListening) { try { speakRec.abort(); } catch (e) { /* già fermo */ } }
  const st = speakState; speakState = null;
  hide($id('speakPlay'));
  const done = st ? st.results.filter(Boolean) : [];
  if (!finished || !done.length) { show($id('speakSetup')); return; }
  const good = done.filter(r => r.score >= SPEAK_GOOD).length, avg = Math.round(done.reduce((s, r) => s + r.score, 0) / done.length);
  // nello storico come un quiz: conta nelle statistiche e nelle classifiche
  window.megaQuizHistoryData.unshift({ timestamp: Date.now(), total: done.length, correct: good, category: 'Pronuncia' });
  window.saveToLocal(); window.refreshUI();
  const hard = done.filter(r => r.score < SPEAK_GOOD);
  window.speakRetryItems = hard.map(r => r.item);
  $id('speakEnd').innerHTML = `
    <p class="speak-end-score">${t('Pronuncia: {a} su {b} riuscite', { a: good, b: done.length })}</p>
    <p class="speak-end-avg">${t('Punteggio medio: {n}%', { n: avg })}</p>
    ${hard.length ? `<p class="speak-end-hard">${t('Da riprovare:')} <span lang="zh-CN">${hard.map(r => escHtml(r.item.zh)).join('、')}</span></p>` : ''}
    <div class="speak-end-btns">
      ${hard.length ? `<button type="button" class="speak-btn speak-btn-primary" onclick="window.retrySpeakHard()">${t('🔁 Riprova quelle difficili')}</button>` : ''}
      <button type="button" class="speak-btn" onclick="window.closeSpeakEnd()">${t('Nuovo esercizio')}</button>
    </div>`;
  show($id('speakEnd'));
};
window.retrySpeakHard = function () { if (window.speakRetryItems && window.speakRetryItems.length) startSpeakWith(shuffle([...window.speakRetryItems])); };
window.closeSpeakEnd = function () { hide($id('speakEnd')); show($id('speakSetup')); };

// Apertura della schermata: prepara le scelte del corso attivo
const prevOnSectionOpenedSpeak = window.onSectionOpened;
window.onSectionOpened = function (secId) {
  if (prevOnSectionOpenedSpeak) prevOnSectionOpenedSpeak(secId);
  if (secId === 'sec-speak') window.refreshSpeakSetup();
};
