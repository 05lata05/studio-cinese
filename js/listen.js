// Ascolto (beta): senti una parola o una frase (audio registrato) e rispondi senza vederla scritta.
//  - Toni: scegli il pinyin con i toni giusti (solo parole di 1-3 sillabe in cui la voce non cambia i toni:
//    niente 一/不 e niente terzi toni di fila, che nel parlato diventano altri toni).
//  - Parole: scegli il significato fra 4.
//  - Frasi: scegli il significato di una frase dei dialoghi o della grammatica fra 4.
// Toni e parole aggiornano il ripasso dilazionato come gli altri esercizi; ogni sessione va nello storico (categoria Ascolto).
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

let listenState = null;
const LISTEN_MAX_SENTENCE = 30;

// ─── Cosa ascoltare ──────────────────────────────────────────────────────────
function listenRange() {
  if (!course().hasLessons) return null;
  const a = parseInt($id('listenFrom').value) || 1, b = parseInt($id('listenTo').value) || curLesson();
  return [Math.min(a, b), Math.max(a, b)];
}
const listenHan = s => [...String(s || '')].filter(c => /[㐀-鿿]/.test(c));
const normPy = s => String(s || '').toLowerCase().normalize('NFC').replace(/[\s'’·\-…,.!?，。？！]/g, '');

// Toni di una parola dal pinyin del libro, verificati: pinyin-pro (toni base) deve dare lo stesso pinyin del libro,
// così i caratteri con più letture non creano domande sbagliate. Restituisce null se la parola non è adatta.
function wordTones(zh, py) {
  const lib = window.pinyinPro; if (!lib || !py) return null;
  const han = listenHan(zh);
  if (han.length < 1 || han.length > 3 || han.length !== String(zh).replace(/\s/g, '').length) return null;
  if (/[一不]/.test(zh)) return null; // cambi di tono di 一 e 不
  const sym = lib.pinyin(zh, { type: 'array', toneSandhi: false });
  if (normPy(sym.join('')) !== normPy(py)) return null;
  const base = lib.pinyin(zh, { type: 'array', toneType: 'none', toneSandhi: false, v: true });
  const tones = lib.pinyin(zh, { type: 'array', toneType: 'num', toneSandhi: false }).map(s => { const m = String(s).match(/([0-5])$/); const n = m ? +m[1] : 0; return n === 5 ? 0 : n; });
  if (tones.every(n => n === 0)) return null;
  for (let i = 1; i < tones.length; i++) if (tones[i] === 3 && tones[i - 1] === 3) return null; // 3+3 → nel parlato 2+3
  return { base, tones };
}
function tonedPinyin(base, tones) {
  const lib = window.pinyinPro;
  return base.map((b, i) => {
    const s = b.replace(/v/g, 'ü');
    return tones[i] && lib && lib.convert ? lib.convert(s.replace(/ü/g, 'v') + tones[i], { format: 'numToSymbol' }) : s;
  }).join(' ');
}

function listenItems(type) {
  const range = listenRange(), inRange = n => !range || (typeof n === 'number' && n >= range[0] && n <= range[1]);
  const audio = s => window.hasRecordedAudio && window.hasRecordedAudio(s);
  if (type === 'sentences') {
    const out = [], seen = new Set(), add = (zh, py, mean, les) => {
      zh = sayText(zh).trim();
      const n = listenHan(zh).length;
      if (n >= 3 && zh.length <= LISTEN_MAX_SENTENCE && mean && inRange(les) && !seen.has(zh) && audio(zh)) { seen.add(zh); out.push({ zh, py, mean }); }
    };
    if (course().hasLessons) {
      window.TONGJI_DATA.lessons.forEach(L => {
        (L.dialogue ? L.dialogue.lines : []).forEach(l => add(l[2], l[3], tr(l[4] || ''), L.n));
        L.grammar.forEach(g => g.ex.forEach(e => add(e[0], e[1], tr(e[2] || ''), L.n)));
      });
    } else {
      reorderSentences.forEach(r => add(r.zh, r.py, isEn() ? r.en : r.it, null));
    }
    return out;
  }
  const words = window.getCombinedVocab().filter(v => v.lesson !== 'custom' && inRange(v.lesson) && audio(v.zh));
  const out = [], seen = new Set();
  words.forEach(v => {
    if (seen.has(v.zh)) return;
    const item = { zh: v.zh, py: v.py, mean: getNativeString(v), key: wkey(v) };
    if (type === 'tones') { const tn = wordTones(v.zh, v.py); if (!tn) return; item.tn = tn; }
    if (!item.mean) return;
    seen.add(v.zh); out.push(item);
  });
  return out;
}

// Opzioni: 3 distrattori + la risposta giusta
function toneOptions(tn) {
  const right = tonedPinyin(tn.base, tn.tones), opts = new Set([right]);
  const free = tn.tones.map((t0, i) => t0 ? i : -1).filter(i => i >= 0);
  let tries = 0;
  while (opts.size < 4 && tries++ < 200) {
    const tones = [...tn.tones];
    free.forEach(i => { if (Math.random() < 0.6 || free.length === 1) tones[i] = 1 + Math.floor(Math.random() * 4); });
    opts.add(tonedPinyin(tn.base, tones));
  }
  return { right, options: shuffle([...opts]) };
}
function meaningOptions(item, pool) {
  const others = shuffle(pool.filter(x => x.mean && x.mean !== item.mean && x.zh !== item.zh).map(x => x.mean));
  const opts = [item.mean];
  for (const m of others) { if (opts.length >= 4) break; if (!opts.includes(m)) opts.push(m); }
  return { right: item.mean, options: shuffle(opts) };
}

window.refreshListenSetup = function () {
  const row = $id('listenRangeRow'); if (!row) return;
  if (course().hasLessons) {
    show(row);
    const opts = window.TONGJI_DATA.lessons.map(l => `<option value="${l.n}">${l.n}</option>`).join('');
    ['listenFrom', 'listenTo'].forEach(id => { const el = $id(id); if (el.dataset.course !== 'tongji') { el.innerHTML = opts; el.dataset.course = 'tongji'; } });
    if (!$id('listenTo').dataset.set) { $id('listenFrom').value = 1; $id('listenTo').value = curLesson(); }
  } else hide(row);
};

window.startListen = function () {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const type = $id('listenType').value, amount = parseInt($id('listenAmount').value) || 10;
  if (type === 'tones' && !window.pinyinPro) { window.showToast('Gli esercizi sui toni hanno bisogno della connessione la prima volta: riprova tra poco.', 'error'); return; }
  const pool = listenItems(type);
  if (pool.length < 4) { window.showToast('Troppo pochi elementi per questa scelta: allarga l’intervallo di lezioni.', 'info'); return; }
  startListenWith(shuffle([...pool]).slice(0, amount), type, pool);
};

function startListenWith(items, type, pool) {
  listenState = { items, type, pool, i: 0, results: [] };
  hide($id('listenSetup')); hide($id('listenEnd')); show($id('listenPlay'));
  renderListenItem();
}

function renderListenItem() {
  const st = listenState, it = st.items[st.i];
  const q = st.type === 'tones' ? toneOptions(it.tn) : meaningOptions(it, st.pool);
  st.q = q; st.answered = false;
  $id('listenCount').innerText = `${st.i + 1} / ${st.items.length}`;
  $id('listenAsk').innerText = st.type === 'tones' ? t('Quali toni senti?') : st.type === 'sentences' ? t('Cosa significa la frase?') : t('Cosa significa la parola?');
  $id('listenReveal').innerHTML = '';
  $id('listenOptions').innerHTML = q.options.map((o, k) =>
    `<button type="button" class="listen-opt${st.type === 'tones' ? ' listen-opt-py' : ''}" onclick="window.listenAnswer(${k})">${escHtml(o)}</button>`).join('');
  hide($id('listenNextBtn'));
  $id('listenNextBtn').innerText = st.i + 1 < st.items.length ? t('Avanti →') : t('Fine');
  window.listenPlay(); // dentro il tocco di "Inizia" / "Avanti": su iPhone l'audio parte solo così
}

window.listenPlay = function (slow) {
  if (!listenState) return;
  const prev = window.audioRate;
  if (slow) window.audioRate = 0.6;
  window.playAudio(listenState.items[listenState.i].zh);
  if (slow) window.audioRate = prev;
};

window.listenAnswer = function (k) {
  const st = listenState; if (!st || st.answered) return;
  st.answered = true;
  const it = st.items[st.i], chosen = st.q.options[k], ok = chosen === st.q.right;
  st.results[st.i] = { item: it, ok };
  [...$id('listenOptions').children].forEach((b, j) => {
    b.disabled = true;
    if (st.q.options[j] === st.q.right) b.classList.add('listen-right');
    else if (j === k) b.classList.add('listen-wrong');
  });
  if (it.key) srsRecord(it.key, ok);
  recordActivity(1);
  window.saveToLocal();
  const py = it.py || answerPinyin(it.zh) || '';
  $id('listenReveal').innerHTML = `
    <p class="listen-verdict ${ok ? 'listen-good' : 'listen-bad'}">${ok ? t('✓ Giusto!') : t('✗ Era: {a}', { a: escHtml(st.q.right) })}</p>
    <p class="listen-zh" lang="zh-CN">${escHtml(it.zh)}</p>
    <p class="listen-py">${escHtml(py)}</p>
    <p class="listen-mean">${escHtml(it.mean || '')}</p>`;
  show($id('listenNextBtn'));
  $id('listenNextBtn').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};

window.listenNext = function () {
  if (!listenState) return;
  if (listenState.i + 1 < listenState.items.length) { listenState.i++; renderListenItem(); return; }
  window.endListen(true);
};

window.endListen = function (finished = false) {
  const st = listenState; listenState = null;
  hide($id('listenPlay'));
  const done = st ? st.results.filter(Boolean) : [];
  if (!finished || !done.length) { show($id('listenSetup')); return; }
  const good = done.filter(r => r.ok).length;
  // nello storico come un quiz: conta nelle statistiche e nelle classifiche
  window.megaQuizHistoryData.unshift({ timestamp: Date.now(), total: done.length, correct: good, category: 'Ascolto' });
  window.saveToLocal(); window.refreshUI();
  const wrong = done.filter(r => !r.ok);
  window.listenRetry = { items: wrong.map(r => r.item), type: st.type, pool: st.pool };
  $id('listenEnd').innerHTML = `
    <p class="speak-end-score">${t('Ascolto: {a} su {b} giuste', { a: good, b: done.length })}</p>
    ${wrong.length ? `<p class="speak-end-hard">${t('Da riascoltare:')} <span lang="zh-CN">${wrong.map(r => escHtml(r.item.zh)).join('、')}</span></p>` : ''}
    <div class="speak-end-btns">
      ${wrong.length ? `<button type="button" class="speak-btn speak-btn-primary" onclick="window.retryListenWrong()">${t('🔁 Rifai quelle sbagliate')}</button>` : ''}
      <button type="button" class="speak-btn" onclick="window.closeListenEnd()">${t('Nuovo esercizio')}</button>
    </div>`;
  show($id('listenEnd'));
};
window.retryListenWrong = function () { const r = window.listenRetry; if (r && r.items.length) startListenWith(shuffle([...r.items]), r.type, r.pool); };
window.closeListenEnd = function () { hide($id('listenEnd')); show($id('listenSetup')); };

const prevOnSectionOpenedListen = window.onSectionOpened;
window.onSectionOpened = function (secId) {
  if (prevOnSectionOpenedListen) prevOnSectionOpenedListen(secId);
  if (secId === 'sec-listen') window.refreshListenSetup();
};
