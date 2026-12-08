// Lezioni del corso Tongji, ricerca nella grammatica, progressi per lezione.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Lezioni del corso Tongji ─────────────────────────────────────────────────
window.lessonViewState = { n: null, tab: 'vocab', showPy: true, showIt: false };

const sayBtn = text => `<button data-say="${escHtml(sayText(text))}" onclick="event.stopPropagation(); window.playAudio(this.dataset.say)" class="shrink-0 w-9 h-9 inline-flex items-center justify-center bg-white border border-gray-200 rounded-full hover:bg-gray-50 transition shadow-sm text-base" title="${t('Ascolta')}" aria-label="${t('Ascolta')}">🔊</button>`;
const pillBtn = (onclick, label, primary = false) => `<button onclick="${onclick}" class="${primary ? 'bg-apple-blue hover:bg-apple-bluedark text-white' : 'bg-white/80 hover:bg-white text-apple-text border border-gray-200'} font-semibold py-2.5 px-4 rounded-xl shadow-sm transition text-sm">${label}</button>`;
const openSection = (secId, iconId) => { if ($id(secId).classList.contains('hidden')) window.toggleSection(secId, iconId); };
const pctOf = (a, b) => b ? Math.round(a / b * 100) : 0;

window.openLesson = function (n, scroll = false) {
  window.lessonViewState.n = n;
  window.renderLessonsSection();
  if (scroll) { openSection('sec-lessons', 'icon-lessons'); $id('lessonsSection').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
};
window.setLessonTab    = function (tab) { window.lessonViewState.tab = tab; window.renderLessonView(); };
window.toggleLessonOpt = function (opt) { window.lessonViewState[opt] = !window.lessonViewState[opt]; window.renderLessonView(); };

// Avvia il Mega-Quiz su un intervallo di lezioni (ed eventualmente un solo argomento)
window.lessonQuiz = function (from, to, cat = 'all') {
  openSection('sec-mega-quiz', 'icon-mega-quiz');
  $id('mqFrom').value = from; $id('mqTo').value = to; $id('mqCategory').value = cat;
  window.updateMqPoolInfo();
  window.startMegaQuiz();
  $id('sec-mega-quiz').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.lessonFlashcards = function (n) {
  openSection('sec-flash', 'icon-flash');
  window.setFcTab('browse');
  $id('fcLessonFilter').value = n; window.renderFlashcards();
  document.querySelectorAll('.quiz-les-cb').forEach(cb => { cb.checked = cb.value === String(n); });
  window.checkQuizLessonAll();
  $id('sec-flash').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

// Risposta alle domande di lettura dentro la scheda della lezione (conta per obiettivo e progressi)
window.answerLessonQ = function (btn) {
  const box = btn.parentElement; if (box.dataset.done) return;
  box.dataset.done = '1';
  const ok = btn.dataset.ok === '1';
  btn.classList.add(ok ? 'correct' : 'wrong');
  if (!ok) box.querySelector('[data-ok="1"]').classList.add('correct');
  box.querySelectorAll('button').forEach(b => { b.disabled = true; });
  recordActivity(1);
  recordProgress(parseInt(box.dataset.les), 'Lettura', ok);
  scheduleSave();
};

// Vocaboli imparati e risposte giuste di una lezione
function lessonStats(n, totals) {
  const words = tongjiAllVocab().filter(v => v.lesson === n && (window.courseSettings.includeSupp !== false || !v.sup));
  const known = words.filter(v => wordStatus(wkey(v)) === 'known').length;
  const cats = totals[n] || {};
  let ok = 0, tot = 0;
  Object.values(cats).forEach(([a, b]) => { ok += a; tot += b; });
  const weak = Object.entries(cats).filter(([, [a, b]]) => b >= 4 && a / b < 0.7).sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1]);
  return { words: words.length, known, ok, tot, weak };
}

window.renderLessonsSection = function () {
  if (!course().hasLessons || !window.TONGJI_DATA) return;
  const st = window.lessonViewState, cur = curLesson(), totals = progressTotals();
  if (!st.n) st.n = cur;
  $id('lessonPicker').innerHTML = window.TONGJI_DATA.lessons.map(l => {
    const ls = lessonStats(l.n, totals), pct = pctOf(ls.known, ls.words);
    const cls = l.n === st.n ? 'bg-apple-blue text-white border-apple-blue shadow-md'
      : l.n <= cur ? 'bg-white/80 text-apple-text border-white hover:bg-white' : 'bg-white/30 text-apple-textsec border-white/50 hover:bg-white/60';
    return `<button onclick="window.openLesson(${l.n})" title="${escHtml(tr(l.it))} — ${t('vocaboli imparati {p}%', { p: pct })}" aria-label="${escHtml(t('Lezione {n}: {it}, vocaboli imparati {p}%', { n: l.n, it: tr(l.it), p: pct }))}"${l.n === st.n ? ' aria-current="true"' : ''}
      class="min-w-[3.25rem] px-3 pt-2 pb-1.5 rounded-xl border text-sm font-bold transition ${cls}">${l.n === cur ? '📍' : ''}L${l.n}
      <span class="block h-1 mt-1 rounded-full bg-gray-200/50 overflow-hidden" aria-hidden="true"><span class="block h-1 bg-[#34C759]" style="width:${pct}%"></span></span></button>`;
  }).join('');
  window.renderLessonView();
};

function lessonVocabHTML(words) {
  const row = v => {
    const st = wordStatus(wkey(v)), zh = escHtml(v.zh);
    const dot = st === 'known' ? 'bg-[#34C759]' : st === 'learning' ? 'bg-[#FF3B30]' : 'bg-gray-300';
    return `<div class="flex items-center gap-3 bg-white/60 border border-white/70 rounded-2xl p-3">
      <button onclick="window.toggleWordStatus('${escAttr(wkey(v))}')" class="shrink-0 w-4 h-4 rounded-full ${dot} shadow-sm border border-white hover:scale-110 transition" title="${t('Stato: {st} (tocca per cambiarlo)', { st: stLbl(st) })}" aria-label="${t('{zh}: {st}. Cambia stato', { zh, st: stLbl(st) })}"></button>
      <div class="min-w-0 flex-1">
        <div class="flex items-baseline gap-2 flex-wrap"><span class="text-2xl font-bold text-apple-text" lang="zh-CN">${zh}</span><span class="font-mono text-sm text-apple-blue">${escHtml(v.py)}</span></div>
        <div class="text-sm text-apple-textsec leading-snug">${escHtml(getNativeString(v))}</div>
      </div>
      ${sayBtn(v.zh)}
      <button onclick="window.openWritingLab('${escAttr(v.zh)}')" class="shrink-0 w-9 h-9 inline-flex items-center justify-center bg-white border border-gray-200 rounded-full hover:bg-gray-50 transition shadow-sm text-base" title="${t('Tratti')}" aria-label="${t('Tratti di {zh}', { zh })}">✍️</button>
    </div>`;
  };
  const groups = [
    [t('Parole nuove · 生词'), words.filter(v => !v.sup && !v.proper)],
    [t('Nomi propri · 专名'), words.filter(v => v.proper)],
    [t('Parole supplementari · 补充词语') + (window.courseSettings.includeSupp === false ? t(' (escluse da flashcard e quiz)') : ''), words.filter(v => v.sup)]
  ].filter(g => g[1].length);
  return groups.map(([title, list]) => `<h4 class="text-xs font-bold uppercase tracking-widest text-apple-textsec mt-5 mb-3 first:mt-0">${title} · ${list.length}</h4>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-2">${list.map(row).join('')}</div>`).join('');
}

function lessonGrammarHTML(L) {
  return L.grammar.map((g, i) => `<div id="gram-${L.n}-${i}" class="bg-white/60 border border-white/70 rounded-2xl p-4 sm:p-5 mb-3 transition">
    <h4 class="font-bold text-apple-text text-lg tracking-tight"${zhLang(g.t)}>${i + 1}. ${escHtml(tr(g.t))}</h4>
    <p class="text-sm text-apple-text leading-relaxed mt-1">${escHtml(tr(g.x))}</p>
    <div class="mt-3 space-y-2">${g.ex.map(([zh, py, it]) => `<div class="flex items-start gap-3 bg-white/70 rounded-xl p-3">
      ${sayBtn(zh)}
      <div class="min-w-0"><p class="text-lg font-semibold text-apple-text leading-snug" lang="zh-CN">${escHtml(zh)}</p><p class="font-mono text-xs text-apple-blue mt-0.5">${escHtml(py)}</p><p class="text-sm text-apple-textsec mt-0.5">${escHtml(tr(it))}</p></div>
    </div>`).join('')}</div>
  </div>`).join('');
}

function lessonToggles() {
  const st = window.lessonViewState;
  const chip = (opt, label) => `<button onclick="window.toggleLessonOpt('${opt}')" aria-pressed="${!!st[opt]}" class="text-xs font-semibold px-3 py-1.5 rounded-full border transition ${st[opt] ? 'bg-apple-blue text-white border-apple-blue' : 'bg-white/80 text-apple-text border-gray-200'}">${st[opt] ? '✓ ' : ''}${label}</button>`;
  return chip('showPy', 'Pinyin') + chip('showIt', t('Traduzione'));
}

function lessonDialogueHTML(L) {
  const st = window.lessonViewState, d = L.dialogue;
  const speakers = [...new Set(d.lines.map(l => l[0]))];
  const tint = ['bg-white/80', 'bg-blue-50/80', 'bg-amber-50/80', 'bg-green-50/80'];
  const lines = d.lines.map(([spk, spkIt, zh, py, it]) => `<div class="flex gap-3 items-start">
    <div class="w-14 sm:w-20 shrink-0 pt-2 text-right"><p class="text-xs font-bold text-apple-text leading-tight">${escHtml(tr(spkIt))}</p><p class="text-[11px] text-apple-textsec" lang="zh-CN">${escHtml(spk)}</p></div>
    <div class="flex-1 min-w-0 ${tint[speakers.indexOf(spk) % tint.length]} border border-white rounded-2xl p-3 shadow-sm">
      <p class="text-lg font-semibold text-apple-text leading-relaxed" lang="zh-CN">${escHtml(zh)}</p>
      ${st.showPy ? `<p class="font-mono text-xs text-apple-blue mt-1">${escHtml(py)}</p>` : ''}
      ${st.showIt ? `<p class="text-sm text-apple-textsec mt-1">${escHtml(tr(it))}</p>` : ''}
    </div>
    ${sayBtn(zh)}
  </div>`).join('');
  return `<div class="flex flex-wrap items-center gap-2 mb-4">
      <p class="text-sm font-semibold text-apple-textsec w-full sm:w-auto sm:flex-1">🎬 ${escHtml(tr(d.scene))}</p>
      <button data-say="${escHtml(d.lines.map(l => l[2]).join(''))}" onclick="window.playAudio(this.dataset.say)" class="text-xs font-semibold px-3 py-1.5 rounded-full bg-white/80 border border-gray-200 text-apple-text">${t('▶ Ascolta tutto')}</button>
      ${lessonToggles()}
    </div>
    <div class="space-y-3">${lines}</div>
    ${d.reorder ? `<div class="mt-5">${pillBtn(`window.lessonQuiz(${L.n}, ${L.n}, 'Riordina Dialogo')`, t('🔀 Esercizio: riordina il dialogo'))}</div>` : ''}`;
}

function lessonReadingHTML(L) {
  const st = window.lessonViewState, r = L.reading;
  const qs = r.q.map(([qzh, qpy, opts], qi) => {
    const btns = shuffle(opts.map((o, i) => ({ o, ok: i === 0 })))
      .map(x => `<button data-ok="${x.ok ? 1 : 0}" onclick="window.answerLessonQ(this)" class="mq-option px-4 py-2 rounded-xl text-apple-text font-semibold text-base"${zhLang(tr(x.o))}>${escHtml(tr(x.o))}</button>`).join('');
    return `<div class="bg-white/60 border border-white/70 rounded-2xl p-4">
      <div class="flex items-center gap-3"><p class="font-semibold text-apple-text text-lg flex-1" lang="zh-CN">${qi + 1}. ${escHtml(qzh)}</p>${sayBtn(qzh)}</div>
      ${st.showPy ? `<p class="font-mono text-xs text-apple-blue mt-1">${escHtml(qpy)}</p>` : ''}
      <div class="flex flex-wrap gap-2 mt-3" data-les="${L.n}">${btns}</div>
    </div>`;
  }).join('');
  return `<div class="flex flex-wrap items-center gap-2 mb-4">
      <h4 class="font-bold text-apple-text text-lg w-full sm:w-auto sm:flex-1">${escHtml(tr(r.title))}</h4>
      <button data-say="${escHtml(r.zh)}" onclick="window.playAudio(this.dataset.say)" class="text-xs font-semibold px-3 py-1.5 rounded-full bg-white/80 border border-gray-200 text-apple-text">${t('▶ Ascolta')}</button>
      ${lessonToggles()}
    </div>
    <div class="bg-white/70 border border-white rounded-2xl p-4 sm:p-5 shadow-sm">
      <p class="text-xl leading-loose text-apple-text" lang="zh-CN">${escHtml(r.zh)}</p>
      ${st.showPy ? `<p class="font-mono text-sm text-apple-blue mt-3 leading-relaxed">${escHtml(r.py)}</p>` : ''}
      ${st.showIt ? `<p class="text-sm text-apple-textsec mt-3 leading-relaxed">${escHtml(tr(r.it))}</p>` : ''}
    </div>
    <h4 class="text-xs font-bold uppercase tracking-widest text-apple-textsec mt-6 mb-3">${t('Domande di comprensione')}</h4>
    <div class="space-y-3">${qs}</div>`;
}

function lessonExtraHTML(L) {
  return L.extra.map(x => `<div class="bg-white/60 border border-white/70 rounded-2xl p-4 sm:p-5 mb-3">
    <div class="flex items-center gap-2 mb-2"><span class="text-[10px] font-bold uppercase tracking-widest bg-apple-blue text-white px-2 py-1 rounded-full">${escHtml(tr(x.type))}</span><h4 class="font-bold text-apple-text"${zhLang(x.title)}>${escHtml(tr(x.title))}</h4></div>
    ${x.zh ? `<div class="flex items-start gap-3"><p class="text-xl leading-loose text-apple-text flex-1" lang="zh-CN">${escHtml(x.zh)}</p>${sayBtn(x.zh)}</div>
      <p class="font-mono text-sm text-apple-blue mt-1 leading-relaxed">${escHtml(x.py)}</p>` : ''}
    <p class="text-sm text-apple-textsec mt-2 leading-relaxed">${escHtml(tr(x.it))}</p>
  </div>`).join('');
}

window.renderLessonView = function () {
  const box = $id('lessonView'); if (!box || !window.TONGJI_DATA) return;
  const st = window.lessonViewState, n = st.n, L = tongjiLesson(n), T = window.TONGJI_DATA;
  if (!L) return;
  const words = tongjiAllVocab().filter(v => v.lesson === n);
  const count = arr => arr.filter(x => x[0] === n).length;
  const nDlg = L.dialogue && L.dialogue.reorder ? dialogueChunks(L.dialogue.lines).length : 0;
  const ls = lessonStats(n, progressTotals());
  const tabs = [
    ['vocab', t('📚 Vocaboli ({n})', { n: words.length })],
    ['grammar', t(n <= 3 ? '🗣️ Pronuncia' : '📐 Grammatica')],
    L.dialogue && ['dialogue', t('💬 Dialogo')],
    L.reading && ['reading', t('📖 Lettura')],
    L.extra.length && ['extra', '🎵 Extra']
  ].filter(Boolean);
  if (!tabs.some(t => t[0] === st.tab)) st.tab = 'vocab';
  const content = { vocab: () => lessonVocabHTML(words), grammar: () => lessonGrammarHTML(L), dialogue: () => lessonDialogueHTML(L),
                    reading: () => lessonReadingHTML(L), extra: () => lessonExtraHTML(L) }[st.tab]();
  const cur = curLesson();
  const weakTxt = ls.weak.length ? t(' · da rinforzare: {list}', { list: ls.weak.slice(0, 2).map(([c, [a, b]]) => `${t(c)} (${pctOf(a, b)}%)`).join(', ') }) : '';
  box.innerHTML = `<div class="bg-white/50 border border-white/60 rounded-3xl p-5 sm:p-6 mb-4">
      <p class="text-xs font-bold uppercase tracking-widest text-apple-textsec">${t('Lezione {n}', { n })} · <span lang="zh-CN">第${n}课</span>${n === cur ? t(' · 📍 lezione attuale') : ''}</p>
      <div class="flex items-center gap-3 mt-1"><h3 class="text-2xl sm:text-3xl font-extrabold text-apple-text tracking-tight" lang="zh-CN">${escHtml(L.zh)}</h3>${sayBtn(L.zh)}</div>
      <p class="font-mono text-apple-blue mt-1">${escHtml(L.py)}</p>
      <p class="font-semibold text-apple-text mt-1">${escHtml(tr(L.it))}</p>
      <p class="text-sm text-apple-textsec mt-1">${escHtml(tr(L.theme))}</p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
        <div><p class="text-xs font-semibold text-apple-textsec">${t('📚 Vocaboli imparati: {a}/{b} ({p}%)', { a: ls.known, b: ls.words, p: pctOf(ls.known, ls.words) })}</p>
          <div class="h-1.5 bg-gray-200/50 rounded-full mt-1 overflow-hidden"><div class="h-1.5 bg-[#34C759]" style="width:${pctOf(ls.known, ls.words)}%"></div></div></div>
        <div><p class="text-xs font-semibold text-apple-textsec">${ls.tot ? t(ls.tot === 1 ? '✅ Esercizi: {p}% giuste su {n} risposta' : '✅ Esercizi: {p}% giuste su {n} risposte', { p: pctOf(ls.ok, ls.tot), n: ls.tot }) : t('✅ Esercizi: nessuna risposta ancora')}</p>
          <div class="h-1.5 bg-gray-200/50 rounded-full mt-1 overflow-hidden"><div class="h-1.5 bg-apple-blue" style="width:${pctOf(ls.ok, ls.tot)}%"></div></div></div>
      </div>
      <div class="flex flex-wrap gap-2 mt-4">
        ${pillBtn(`window.lessonQuiz(${n}, ${n})`, t('📝 Quiz lezione {n}', { n }), true)}
        ${n > 1 ? pillBtn(`window.lessonQuiz(1, ${n})`, t('🔁 Ripasso 1 → {n}', { n })) : ''}
        ${pillBtn(`window.lessonFlashcards(${n})`, '🗂️ Flashcard')}
        ${pillBtn(`window.lessonDictation(${n})`, t('🎧 Dettato'))}
        ${n !== cur ? pillBtn(`window.setCurrentLesson(${n})`, t('📍 Sono arrivato qui')) : ''}
      </div>
      <p class="text-xs text-apple-textsec mt-3 leading-relaxed">${escHtml(t('✏️ In questa lezione: {a} completamenti · {b} frasi da riordinare · {c} domande · {d} dialoghi da riordinare · {e} domande di lettura · {f} frasi da capire, più traduzione, ascolto, pinyin, caratteri mancanti e classificatori generati dai vocaboli{w}.',
        { a: count(T.cloze), b: count(T.reorder), c: count(T.qa), d: nDlg, e: L.reading ? L.reading.q.length : 0, f: tongjiSentences(n, n).length, w: weakTxt }))}</p>
    </div>
    <div class="flex gap-1 bg-white/40 border border-white/60 p-1 rounded-2xl mb-4 overflow-x-auto" role="tablist" aria-label="${t('Parti della lezione')}">
      ${tabs.map(([id, label]) => `<button role="tab" aria-selected="${id === st.tab}" onclick="window.setLessonTab('${id}')" class="flex-1 whitespace-nowrap px-3 py-2 rounded-xl text-sm font-semibold transition ${id === st.tab ? 'bg-white shadow-sm text-apple-text' : 'text-apple-textsec hover:bg-white/50'}">${label}</button>`).join('')}
    </div>
    <div role="tabpanel">${content}</div>`;
};

// ─── Ricerca nella grammatica di tutte le lezioni ─────────────────────────────
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); // ignora accenti e toni

window.renderGrammarSearch = function () {
  const box = $id('grammarResults'), q = fold($id('grammarSearch').value.trim());
  if (!q || !window.TONGJI_DATA) { hide(box); box.innerHTML = ''; return; }
  const hits = [];
  window.TONGJI_DATA.lessons.forEach(L => L.grammar.forEach((g, i) => {
    const hay = [g.t, g.x, tr(g.t), tr(g.x), ...g.ex.flat(), ...g.ex.map(e => tr(e[2]))].join(' ');
    if (fold(hay).includes(q)) hits.push({ L, g, i, inTitle: fold(g.t + ' ' + tr(g.t)).includes(q) });
  }));
  hits.sort((a, b) => (b.inTitle - a.inTitle) || (a.L.n - b.L.n));
  box.innerHTML = hits.length
    ? `<p class="text-xs font-semibold text-apple-textsec pl-1">${t(hits.length === 1 ? '{n} punto trovato' : '{n} punti trovati', { n: hits.length })}</p>` + hits.slice(0, 40).map(h =>
      `<button onclick="window.openGrammarPoint(${h.L.n}, ${h.i})" class="w-full text-left bg-white/60 hover:bg-white border border-white/70 rounded-2xl p-3 transition">
        <p class="text-[11px] font-bold uppercase tracking-widest text-apple-textsec">${t('Lezione {n}', { n: h.L.n })} · <span lang="zh-CN">${escHtml(h.L.zh)}</span></p>
        <p class="font-semibold text-apple-text"${zhLang(h.g.t)}>${escHtml(tr(h.g.t))}</p>
        <p class="text-sm text-apple-textsec line-clamp-2">${escHtml(tr(h.g.x))}</p>
      </button>`).join('')
    : `<p class="text-sm text-apple-textsec italic pl-1">${t('Nessun punto di grammatica trovato.')}</p>`;
  show(box);
};

window.openGrammarPoint = function (n, i) {
  window.lessonViewState.n = n; window.lessonViewState.tab = 'grammar';
  window.renderLessonsSection();
  const el = $id(`gram-${n}-${i}`);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('ring-2', 'ring-apple-blue');
    setTimeout(() => el.classList.remove('ring-2', 'ring-apple-blue'), 2500);
  }
};

// ─── Progressi per lezione (pannello delle statistiche, corso Tongji) ────────
const MQ_TRAINABLE = new Set(TONGJI_MQ_CATEGORIES.map(c => c[0]));

function renderTongjiProgress() {
  const panel = $id('tongjiProgressPanel'); if (!panel) return;
  if (!course().hasLessons || !window.TONGJI_DATA) { hide(panel); return; }
  show(panel);
  const totals = progressTotals(), cur = curLesson();
  $id('lessonProgressTable').innerHTML = window.TONGJI_DATA.lessons.map(L => {
    const ls = lessonStats(L.n, totals), vp = pctOf(ls.known, ls.words), ep = pctOf(ls.ok, ls.tot);
    return `<button onclick="window.openLesson(${L.n}, true)" class="text-left bg-white/60 hover:bg-white border border-white/70 rounded-2xl p-3 transition ${L.n > cur ? 'opacity-70' : ''}">
      <div class="flex justify-between items-baseline gap-2"><span class="font-bold text-apple-text truncate">L${L.n} · <span lang="zh-CN">${escHtml(L.zh)}</span></span>
        <span class="text-xs font-semibold ${!ls.tot ? 'text-apple-textsec' : ep >= 80 ? 'text-[#34C759]' : ep >= 60 ? 'text-apple-text' : 'text-[#FF3B30]'} whitespace-nowrap">${ls.tot ? t('{p}% giuste', { p: ep }) : '—'}</span></div>
      <p class="text-xs text-apple-textsec mt-1">${t(ls.tot === 1 ? 'Vocaboli {a}/{b} · {n} risposta' : 'Vocaboli {a}/{b} · {n} risposte', { a: ls.known, b: ls.words, n: ls.tot })}</p>
      <div class="h-1.5 bg-gray-200/50 rounded-full mt-1.5 overflow-hidden"><div class="h-1.5 bg-[#34C759]" style="width:${vp}%"></div></div>
    </button>`;
  }).join('');
  // Punti deboli: gli argomenti con la percentuale di risposte giuste più bassa
  const byCat = {};
  Object.values(totals).forEach(cats => Object.entries(cats).forEach(([c, [a, b]]) => { const x = byCat[c] = byCat[c] || [0, 0]; x[0] += a; x[1] += b; }));
  const weak = Object.entries(byCat).filter(([, [a, b]]) => b >= 5).sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1]).slice(0, 4);
  $id('weakPoints').innerHTML = weak.length
    ? `<p class="text-xs font-bold uppercase tracking-widest text-apple-textsec mb-2">${t('Punti deboli')}</p><div class="flex flex-wrap gap-2">` + weak.map(([c, [a, b]]) =>
      `<div class="flex items-center gap-2 bg-white/60 border border-white/70 rounded-xl px-3 py-2"><span class="text-sm font-semibold text-apple-text">${escHtml(t(c))} · ${pctOf(a, b)}%</span>
        ${MQ_TRAINABLE.has(c) ? `<button onclick="window.lessonQuiz(1, ${cur}, '${escAttr(c)}')" class="text-xs font-semibold bg-apple-blue hover:bg-apple-bluedark text-white px-2.5 py-1 rounded-full transition">${t('Allena')}</button>` : ''}</div>`).join('') + '</div>'
    : `<p class="text-sm text-apple-textsec">${t('Rispondi a qualche esercizio: qui compariranno gli argomenti in cui sbagli di più.')}</p>`;
}
