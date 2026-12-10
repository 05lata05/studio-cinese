// Assistente AI: chat che conosce l'account (statistiche, parole sapute / da ripassare / nuove, errori, lezione)
// e può proporre azioni (quiz, flashcard, nuovi vocaboli, stato delle parole, obiettivo, lezione).
// Le azioni che cambiano i dati partono solo dopo la conferma dell'utente; nessuna azione cancella progressi.
// Usa lo stesso servizio e la stessa chiave dell'AI Tutor (js/ai.js). La chat resta solo su questo dispositivo.
// Script classico caricato da index.html dopo ai.js e account.js: condivide le variabili con gli altri file di js/.

const ASSIST_KEEP = 40;      // messaggi conservati sul dispositivo
const ASSIST_SEND = 12;      // messaggi precedenti inviati all'AI a ogni domanda
const ASSIST_GROQ_MODEL = 'llama-3.3-70b-versatile'; // con Groq: modello più capace per l'assistente (se manca, si usa quello normale)
const ASSIST_GOALS = [10, 20, 30, 50, 100];
const ASSIST_MAX_QUESTIONS = 20, ASSIST_MAX_WORDS = 30;

let assistMsgs = [], assistOwner = '', assistBusy = false;
const assistKey = () => 'studioCinese_' + window.currentUser + course().suffix + '__assistant';

function assistLoad() {
  const owner = window.currentUser ? assistKey() : '';
  if (owner === assistOwner) return;
  assistOwner = owner;
  try { assistMsgs = owner ? (JSON.parse(localStorage.getItem(owner) || '[]') || []) : []; } catch (e) { assistMsgs = []; }
}
function assistSave() {
  if (!assistOwner) return;
  assistMsgs = assistMsgs.slice(-ASSIST_KEEP);
  try { localStorage.setItem(assistOwner, JSON.stringify(assistMsgs)); } catch (e) { /* memoria piena: la chat non è essenziale */ }
}

// ─── Cosa vede l'assistente: riassunto compatto dell'account ─────────────────
const assistMean = v => (isEn() ? (v.en || v.it) : (v.it || v.en)) || '';
const assistDate = ts => { const d = new Date(ts); return `${d.getDate()}/${d.getMonth() + 1}`; };
const assistPct = (c, a) => a ? Math.round(c / a * 100) + '%' : '-';

function assistContext() {
  window.calculateWordStats();
  const vocab = window.getCombinedVocab(), srs = window.srsData || {}, today = todayNum();
  const tongji = course().hasLessons, cur = tongji ? curLesson() : null;
  const byStatus = { known: [], learning: [], new: [] };
  vocab.forEach(v => byStatus[wordStatus(wkey(v))].push(v));
  const lessonTag = v => v.lesson === 'custom' ? 'personal' : (typeof v.lesson === 'number' ? 'L' + v.lesson : '');
  const groupByLesson = list => {
    const g = {};
    list.forEach(v => { const k = lessonTag(v) || '-'; (g[k] = g[k] || []).push(v.zh); });
    return Object.entries(g).map(([k, w]) => `${k}: ${w.join(' ')}`).join('\n');
  };
  const sum = list => list.reduce((s, h) => ({ a: s.a + (parseInt(h.total) || 0), c: s.c + (parseInt(h.correct) || 0) }), { a: 0, c: 0 });
  const mem = sum(window.quizHistoryData), mega = sum(window.megaQuizHistoryData);
  const week = isoWeek(), inWeek = [...window.quizHistoryData, ...window.megaQuizHistoryData].filter(h => h.timestamp && isoWeek(new Date(h.timestamp)) === week);
  const wk = sum(inWeek);
  const recent = [...window.quizHistoryData.map(h => ({ ...h, kind: 'Memory' })), ...window.megaQuizHistoryData.map(h => ({ ...h, kind: 'Mega-Quiz' }))]
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, 8)
    .map(h => `${assistDate(h.timestamp)} ${h.kind}${h.label ? ' "' + h.label + '"' : ''}: ${h.correct}/${h.total}` + ((h.mistakes || []).length ? ` (wrong: ${h.mistakes.slice(0, 8).join(' ')})` : ''));
  const hard = Object.entries(srs).filter(([, s]) => s.l > 0).sort((a, b) => b[1].l - a[1].l).slice(0, 15).map(([k, s]) => `${k}(${s.l})`);
  const due = vocab.filter(v => { const s = srs[wkey(v)]; return s && s.d <= today; }).length;
  // Risposte per lezione e argomento (Mega-Quiz Tongji), sommate tra i dispositivi
  const prog = {};
  Object.values(window.lessonProgress || {}).forEach(dev => Object.entries(dev || {}).forEach(([l, topics]) => Object.entries(topics || {}).forEach(([tp, r]) => {
    const k = `L${l} ${tp}`; prog[k] = prog[k] || [0, 0]; prog[k][0] += r[0] || 0; prog[k][1] += r[1] || 0;
  })));
  const weak = Object.entries(prog).filter(([, r]) => r[1] >= 5 && r[0] / r[1] < 0.7).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).slice(0, 10)
    .map(([k, r]) => `${k} ${assistPct(r[0], r[1])} of ${r[1]}`);
  const pending = Object.values(window.megaMistakes || {}).filter(m => m && !m.done);
  const newShown = tongji ? byStatus.new.filter(v => v.lesson === 'custom' || v.lesson <= cur) : byStatus.new;
  const grammar = tongji ? window.TONGJI_DATA.lessons.filter(l => l.n <= cur).flatMap(l => (l.grammar || []).map(g => `L${l.n} ${g.t}`)).slice(-40) : [];

  return [
    `Learner nickname: ${window.currentUser}. App language: ${isEn() ? 'English' : 'Italian'}.`,
    `Course: ${course().name}${tongji ? ` (textbook 初级汉语口语 1, ${maxLesson()} lessons; current lesson ${cur}: ${(tongjiLesson(cur) || {}).zh || ''})` : ''}.`,
    `Daily goal: ${window.profileData.goal || 20} answers; today: ${dayCount(dayKey())}; streak: ${streakDays()} days.`,
    `Memory (flashcard) quizzes: ${window.quizHistoryData.length}, answers ${mem.a}, correct ${assistPct(mem.c, mem.a)}. Mega-Quiz: ${window.megaQuizHistoryData.length}, answers ${mega.a}, correct ${assistPct(mega.c, mega.a)}. This week: ${inWeek.length} quizzes, ${wk.a} answers, ${assistPct(wk.c, wk.a)} correct.`,
    recent.length ? `Last quizzes:\n${recent.join('\n')}` : 'No quizzes done yet.',
    `Spaced repetition: ${Object.keys(srs).length} words studied, ${due} due today.` + (hard.length ? ` Most often forgotten (times): ${hard.join(' ')}` : ''),
    weak.length ? `Weak Mega-Quiz topics: ${weak.join('; ')}` : '',
    pending.length ? `Mega-Quiz mistakes still to redo: ${pending.length}, e.g. ${pending.slice(0, 5).map(m => '"' + String((m.q && m.q.q && (m.q.q.it || m.q.q)) || '').replace(/\s+/g, ' ').slice(0, 70) + '"').join('; ')}` : '',
    `Vocabulary: ${vocab.length} words; known ${byStatus.known.length}, to review ${byStatus.learning.length}, never studied ${byStatus.new.length}.`,
    byStatus.learning.length ? `WORDS TO REVIEW (zh pinyin meaning):\n${byStatus.learning.slice(0, 120).map(v => `${v.zh} ${v.py || ''} ${assistMean(v)}`).join('; ')}` : '',
    byStatus.known.length ? `KNOWN WORDS:\n${groupByLesson(byStatus.known)}` : '',
    newShown.length ? `NEVER STUDIED${tongji ? ' (up to the current lesson)' : ''}:\n${groupByLesson(newShown.slice(0, 400))}` : '',
    window.customVocabData.length ? `Personal words added by the learner: ${window.customVocabData.map(v => `${v.zh} ${v.py || ''} ${assistMean(v)}`).join('; ')}` : '',
    grammar.length ? `Grammar studied: ${grammar.join('; ')}` : ''
  ].filter(Boolean).join('\n');
}

function assistSystemPrompt() {
  const lang = isEn() ? 'English' : 'Italian';
  return `You are the personal Chinese study assistant inside the app "Studio Cinese". You talk with the learner. Reply in ${lang}, in a friendly, concise way (usually under 120 words). When you write Chinese, add pinyin the first time.
You can see the learner's account below; it is updated at every message. Base advice on these real numbers and words; never invent statistics.

You can PROPOSE actions. The app shows them as buttons and runs them only when the learner presses them, so never say an action is already done: say you have prepared it.
Answer ALWAYS and ONLY with one JSON object, no markdown fences: {"reply":"text for the learner","actions":[]}
Possible actions (use [] when none is needed):
- {"type":"quiz","title":"short title","questions":[{"question":"question text in ${lang}, may include Chinese","options":["A","B","C","D"],"answer":0,"explanation":"short explanation in ${lang}","pinyin":"pinyin of the Chinese in the question, optional"}]}  multiple-choice quiz, 3-${ASSIST_MAX_QUESTIONS} questions, 2-4 different options, exactly one correct ("answer" = index). Unless asked otherwise, use only words and grammar the learner has studied. Double-check every answer.
- {"type":"flashcards","title":"short title","words":["猫","狗"]}  flashcard review of words that are in the learner's vocabulary (copy the Chinese exactly as listed).
- {"type":"add_words","words":[{"zh":"汉字","py":"hànzì","it":"significato italiano","en":"English meaning","cat":"Italian category, e.g. Sostantivi"}]}  add up to ${ASSIST_MAX_WORDS} new words to the personal vocabulary. Correct pinyin with tone marks.
- {"type":"set_status","status":"known" or "learning","words":["..."]}  mark words as known or to review.
- {"type":"set_goal","goal":${ASSIST_GOALS.join('|')}}  daily goal (answers per day).
${course().hasLessons ? `- {"type":"set_lesson","lesson":1-${maxLesson()}}  current lesson of the course.\n` : ''}You cannot delete anything, change the password or see other users' data. In "reply" use plain text; **bold** is allowed; no tables, no code.

LEARNER ACCOUNT
${assistContext()}`;
}

// ─── Chiamata all'AI e lettura della risposta ────────────────────────────────
async function assistCall(messages) {
  const cfg = getAiConfig();
  if (!cfg.model) throw new Error('MISSING_AI_MODEL');
  const body = model => ({ method: 'POST', body: JSON.stringify({ model, messages, temperature: 0.4 }) });
  let res;
  if (cfg.provider === 'groq' && cfg.model !== ASSIST_GROQ_MODEL) {
    try { res = await aiRequest('/chat/completions', body(ASSIST_GROQ_MODEL)); }
    catch (e) { if (!/^(NOT_FOUND|RATE|HTTP_4\d\d)$/.test(e.message)) throw e; } // modello non disponibile o limiti: uso quello normale
  }
  if (!res) res = await aiRequest('/chat/completions', body(cfg.model));
  return String(res.data?.choices?.[0]?.message?.content || '');
}

function assistParse(text) {
  const clean = text.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```(?:json)?/gi, '').trim();
  const a = clean.indexOf('{'), b = clean.lastIndexOf('}');
  if (a >= 0 && b > a) {
    try {
      const o = JSON.parse(clean.slice(a, b + 1));
      if (o && typeof o === 'object') return { text: String(o.reply || o.message || ''), actions: Array.isArray(o.actions) ? o.actions : [] };
    } catch (e) { /* non è JSON: mostro il testo così com'è */ }
  }
  return { text: clean, actions: [] };
}

// ─── Controllo delle azioni proposte (l'AI può sbagliare: tengo solo quelle valide) ───
const aStr = (x, max = 300) => typeof x === 'string' ? x.trim().slice(0, max) : '';
function findVocab(word) {
  const w = aStr(word, 40); if (!w) return null;
  const vocab = window.getCombinedVocab();
  return vocab.find(v => wkey(v) === w) || vocab.find(v => v.zh === w) || vocab.find(v => v.zh.replace(/……/g, '') === w) || null;
}

function assistValidate(a) {
  if (!a || typeof a !== 'object') return null;
  switch (a.type) {
    case 'quiz': {
      const qs = (Array.isArray(a.questions) ? a.questions : []).map(q => {
        const opts = (Array.isArray(q && q.options) ? q.options : []).map(o => aStr(String(o ?? ''), 120)).filter(Boolean);
        const ans = parseInt(q && q.answer);
        if (!aStr(q && q.question) || opts.length < 2 || opts.length > 4 || new Set(opts).size !== opts.length || !(ans >= 0 && ans < opts.length)) return null;
        return { question: aStr(q.question, 400), options: opts, answer: ans, explanation: aStr(q.explanation, 400), pinyin: aStr(q.pinyin, 200) };
      }).filter(Boolean).slice(0, ASSIST_MAX_QUESTIONS);
      return qs.length ? { type: 'quiz', title: aStr(a.title, 60) || t('Quiz dell’assistente'), questions: qs } : null;
    }
    case 'flashcards': {
      const seen = new Set(), items = [];
      (Array.isArray(a.words) ? a.words : []).forEach(w => { const v = findVocab(w); if (v && !seen.has(wkey(v))) { seen.add(wkey(v)); items.push(wkey(v)); } });
      return items.length ? { type: 'flashcards', title: aStr(a.title, 60), words: items.slice(0, 100) } : null;
    }
    case 'add_words': {
      const seen = new Set(), words = [];
      (Array.isArray(a.words) ? a.words : []).forEach(w => {
        const zh = aStr(w && w.zh, 20);
        if (!zh || !/[㐀-鿿]/.test(zh) || seen.has(zh)) return;
        seen.add(zh);
        words.push({ zh, py: aStr(w.py, 60), it: aStr(w.it, 120) || aStr(w.en, 120), en: aStr(w.en, 120) || aStr(w.it, 120), cat: aStr(w.cat, 40) || 'Nuovi Vocaboli', dup: !!findVocab(zh) });
      });
      return words.length ? { type: 'add_words', words: words.slice(0, ASSIST_MAX_WORDS) } : null;
    }
    case 'set_status': {
      if (a.status !== 'known' && a.status !== 'learning') return null;
      const words = [...new Set((Array.isArray(a.words) ? a.words : []).map(findVocab).filter(Boolean).map(wkey))].slice(0, 200);
      return words.length ? { type: 'set_status', status: a.status, words } : null;
    }
    case 'set_goal': {
      const g = parseInt(a.goal);
      return ASSIST_GOALS.includes(g) ? { type: 'set_goal', goal: g } : null;
    }
    case 'set_lesson': {
      const n = parseInt(a.lesson);
      return course().hasLessons && n >= 1 && n <= maxLesson() ? { type: 'set_lesson', lesson: n } : null;
    }
  }
  return null;
}

// ─── Esecuzione delle azioni ─────────────────────────────────────────────────
function assistNote(text) { assistMsgs.push({ role: 'note', text, t: Date.now() }); }

window.assistDo = function (mi, ai, yes) {
  const m = assistMsgs[mi], a = m && m.actions && m.actions[ai];
  if (!a || !window.currentUser) return;
  if (!yes) { a.st = 'no'; assistSave(); renderAssist(); return; }
  switch (a.type) {
    case 'quiz': {
      const qs = a.questions.map(q => {
        const zh = (q.question.match(/[㐀-鿿，。？！、]+/g) || []).join('');
        return {
          c: 'Assistente AI', q: { it: q.question },
          ...mcOptions([q.options[q.answer], ...q.options.filter((_, i) => i !== q.answer)]),
          e: { it: q.explanation || t('Risposta giusta: {a}', { a: q.options[q.answer] }) },
          pyHint: q.pinyin || null, audioText: zh || null
        };
      });
      openSection('sec-mega-quiz', 'icon-mega-quiz');
      startMegaQuizWith(qs, 'Assistente AI');
      return; // si può rifare: il pulsante resta
    }
    case 'flashcards': {
      const pool = a.words.map(findVocab).filter(Boolean);
      if (!pool.length) { window.showToast('Queste parole non sono più nel vocabolario.', 'error'); return; }
      openSection('sec-flash', 'icon-flash');
      window.startFlashcardQuiz(false, shuffle([...pool]), 'Assistente AI');
      return;
    }
    case 'add_words': {
      const boxes = document.querySelectorAll(`.assist-w-${mi}-${ai}`);
      const chosen = a.words.filter((w, i) => !w.dup && boxes[i] && boxes[i].checked && !findVocab(w.zh));
      if (!chosen.length) { window.showToast('Nessuna parola selezionata.', 'info'); return; }
      chosen.forEach(w => window.customVocabData.push({ cat: w.cat, it: w.it, en: w.en, zh: w.zh, py: w.py, lesson: 'custom', createdAt: Date.now() }));
      window.saveToLocal(); window.refreshUI();
      a.st = 'done'; a.added = chosen.map(w => w.zh);
      assistNote(t('✅ Aggiunte {n} parole al tuo vocabolario: {w}', { n: chosen.length, w: a.added.join(' ') }));
      break;
    }
    case 'set_status': {
      a.words.forEach(k => { window.manualWordStatusOverrides[k] = a.status; });
      window.saveToLocal(); window.refreshUI();
      a.st = 'done';
      assistNote(a.status === 'known' ? t('✅ {n} parole segnate come già sapute.', { n: a.words.length }) : t('✅ {n} parole segnate da ripassare.', { n: a.words.length }));
      break;
    }
    case 'set_goal':
      window.setDailyGoal(a.goal); a.st = 'done';
      assistNote(t('✅ Obiettivo giornaliero: {n} risposte.', { n: a.goal }));
      break;
    case 'set_lesson':
      window.setCurrentLesson(a.lesson); a.st = 'done';
      assistNote(t('✅ Lezione attuale: {n}.', { n: a.lesson }));
      break;
  }
  assistSave(); renderAssist();
};

// ─── Interfaccia della chat ──────────────────────────────────────────────────
const ASSIST_SUGGESTIONS = [
  '📊 Come sto andando?',
  '📝 Fammi un quiz sulle parole che sbaglio di più',
  '🃏 Ripassiamo le parole da ripassare',
  '➕ Aggiungi 10 parole utili sul cibo'
];
const ASSIST_STATUS = { known: 'già sapute', learning: 'da ripassare' };

function fmtAssist(text) {
  return escHtml(text).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
}

function actionHtml(a, mi, ai) {
  const done = a.st === 'done', no = a.st === 'no', closed = done || no;
  const btns = (okLabel, confirm = true) => closed ? `<p class="assist-state">${done ? t('✅ Fatto') : t('Annullato')}</p>`
    : `<div class="assist-btns">${confirm ? `<button class="assist-no" onclick="window.assistDo(${mi},${ai},false)">${t('Annulla')}</button>` : ''}<button class="assist-ok" onclick="window.assistDo(${mi},${ai},true)">${okLabel}</button></div>`;
  switch (a.type) {
    case 'quiz':
      return `<div class="assist-act"><p class="assist-act-title">📝 ${escHtml(a.title)}</p><p class="assist-act-sub">${t('{n} domande a scelta multipla', { n: a.questions.length })}</p>${btns('▶️ ' + t('Inizia il quiz'), false)}</div>`;
    case 'flashcards': {
      const list = a.words.map(k => findVocab(k)).filter(Boolean);
      return `<div class="assist-act"><p class="assist-act-title">🃏 ${escHtml(a.title || t('Flashcard'))}</p><p class="assist-act-sub" lang="zh-CN">${escHtml(list.map(v => v.zh).join(' '))}</p>${btns('▶️ ' + t('Inizia il ripasso ({n})', { n: list.length }), false)}</div>`;
    }
    case 'add_words':
      return `<div class="assist-act"><p class="assist-act-title">➕ ${t('Aggiungere queste parole al tuo vocabolario?')}</p>
        <div class="assist-words">${a.words.map((w, i) => `<label class="assist-word${w.dup ? ' assist-dup' : ''}">
          <input type="checkbox" class="assist-w-${mi}-${ai}" ${w.dup ? 'disabled' : (closed ? (a.added || []).includes(w.zh) ? 'checked disabled' : 'disabled' : 'checked')}>
          <span lang="zh-CN" class="assist-zh">${escHtml(w.zh)}</span> <span class="assist-py">${escHtml(w.py)}</span> <span class="assist-mean">${escHtml(isEn() ? w.en : w.it)}${w.dup ? ' · ' + t('già presente') : ''}</span></label>`).join('')}</div>
        ${btns(t('Aggiungi'))}</div>`;
    case 'set_status': {
      const list = a.words.map(findVocab).filter(Boolean);
      return `<div class="assist-act"><p class="assist-act-title">🏷️ ${t('Segnare {n} parole come {s}?', { n: list.length, s: t(ASSIST_STATUS[a.status]) })}</p><p class="assist-act-sub" lang="zh-CN">${escHtml(list.map(v => v.zh).join(' '))}</p>${btns(t('Conferma'))}</div>`;
    }
    case 'set_goal':
      return `<div class="assist-act"><p class="assist-act-title">🎯 ${t('Cambiare l’obiettivo giornaliero da {a} a {b} risposte?', { a: window.profileData.goal || 20, b: a.goal })}</p>${btns(t('Conferma'))}</div>`;
    case 'set_lesson':
      return `<div class="assist-act"><p class="assist-act-title">📍 ${t('Impostare la lezione attuale a {n}?', { n: a.lesson })}</p>${btns(t('Conferma'))}</div>`;
  }
  return '';
}

function renderAssist() {
  const box = $id('assistChat'); if (!box) return;
  assistLoad();
  const sugg = $id('assistSuggest');
  if (!window.currentUser) {
    box.innerHTML = `<p class="assist-empty">${t('Accedi per usare l’assistente.')}</p>`;
    if (sugg) sugg.innerHTML = '';
    return;
  }
  box.innerHTML = assistMsgs.length ? assistMsgs.map((m, mi) => {
    if (m.role === 'note') return `<p class="assist-note">${escHtml(m.text)}</p>`;
    const acts = (m.actions || []).map((a, ai) => actionHtml(a, mi, ai)).join('');
    return `<div class="assist-msg assist-${m.role === 'user' ? 'user' : 'bot'}"><div class="assist-bubble">${fmtAssist(m.text || '')}${acts}</div></div>`;
  }).join('') : `<p class="assist-empty">${t('Ciao {name}! Vedo le tue statistiche, le parole che sai e quelle da ripassare. Chiedimi un consiglio, un quiz su misura o nuovi vocaboli.', { name: escHtml(window.currentUser) })}</p>`;
  if (assistBusy) box.innerHTML += `<div class="assist-msg assist-bot"><div class="assist-bubble"><span class="loader"></span></div></div>`;
  if (sugg) sugg.innerHTML = assistMsgs.length ? '' : ASSIST_SUGGESTIONS.map(s => `<button type="button" class="assist-chip" data-q="${escHtml(t(s))}" onclick="window.assistSend(this.dataset.q)">${t(s)}</button>`).join('');
  box.scrollTop = box.scrollHeight;
}
window.renderAssist = renderAssist;

window.assistSend = async function (preset) {
  if (assistBusy) return;
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const input = $id('assistInput');
  const text = String(typeof preset === 'string' ? preset : input.value).trim().slice(0, 2000);
  if (!text) return;
  assistLoad();
  input.value = '';
  assistMsgs.push({ role: 'user', text, t: Date.now() });
  assistBusy = true; $id('assistSendBtn').disabled = true;
  assistSave(); renderAssist();
  try {
    const history = assistMsgs.filter(m => m.role !== 'note').slice(-ASSIST_SEND).map(m => m.role === 'user'
      ? { role: 'user', content: m.text }
      : { role: 'assistant', content: JSON.stringify({ reply: m.text, actions: (m.actions || []).map(a => ({ type: a.type, title: a.title })) }) });
    const raw = await assistCall([{ role: 'system', content: assistSystemPrompt() }, ...history]);
    const { text: reply, actions } = assistParse(raw);
    const valid = actions.map(assistValidate).filter(Boolean).slice(0, 4);
    const dropped = actions.length - valid.length;
    assistMsgs.push({ role: 'assistant', text: reply || (valid.length ? '' : t('Non ho capito, puoi riformulare?')), actions: valid, t: Date.now() });
    if (dropped > 0) assistNote(t('Una proposta dell’AI non era valida ed è stata scartata.'));
  } catch (e) {
    assistNote(aiErrorMessage(e));
  } finally {
    assistBusy = false; $id('assistSendBtn').disabled = false;
    assistSave(); renderAssist();
  }
};

window.assistClear = function () {
  if (!window.currentUser) return;
  assistLoad(); assistMsgs = []; assistSave(); renderAssist();
};

window.assistKeydown = function (e) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); window.assistSend(); }
};

// Apertura della sezione AI: mostra la chat dell'account attuale
const prevOnSectionOpenedAssist = window.onSectionOpened;
window.onSectionOpened = function (secId) {
  if (prevOnSectionOpenedAssist) prevOnSectionOpenedAssist(secId);
  if (secId === 'sec-ai') renderAssist();
};
