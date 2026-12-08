// Mega-Quiz: domande, risposte, riordino, pinyin delle risposte, errori.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Mega Quiz ────────────────────────────────────────────────────────────────
window.startMegaQuiz = function () {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const cat       = $id('mqCategory').value;
  const amountStr = $id('mqAmount').value;
  const amount    = amountStr === 'all' ? Infinity : parseInt(amountStr);
  const range     = getMqRange(); // null per il Politecnico
  let pool = range ? window.expandGrammarDB(range[0], range[1]) : window.expandGrammarDB();
  if (cat !== 'all') pool = pool.filter(q => q.c === cat || q.c.includes(cat));
  if (pool.length === 0) { window.showToast('Nessuna domanda trovata.', 'error'); return; }
  pool = pickQuizQuestions(pool, amount, !!range && cat === 'all');
  const catLabel = (course().mqCategories.find(c => c[0] === cat) || [cat, cat])[1]; // in italiano: lo storico si traduce quando viene mostrato
  startMegaQuizWith(pool, range ? `${catLabel} · L${range[0]}${range[1] !== range[0] ? '–' + range[1] : ''}` : cat);
};

// Avvia il Mega-Quiz con domande già pronte (quiz normale, errori da ripetere, esercizi dell'AI)
function startMegaQuizWith(questions, label) {
  window.mqSeen.n++;
  pyMaps = null;
  window.megaQuizState = {
    active: true,
    questions,
    currentIndex: 0,
    correct: 0,
    currentExplanation: '',
    reorderPool: null,
    reorderSelected: [],
    answered: false,
    pyFor: -1,
    label
  };
  hide($id('megaQuizSetupPanel'));
  show($id('megaQuizPlayPanel'));
  window.renderMegaQuizQuestion();
}

// ─── Pinyin delle risposte del Mega-Quiz ──────────────────────────────────────
// 1) frase o parola del corso → il pinyin del libro (stessi toni, compreso il tono neutro e i cambi di tono);
// 2) altrimenti pinyin-pro sull'intera frase (sceglie la lettura giusta in base al contesto),
//    sostituendo le parole di due o più caratteri che il corso conosce con il pinyin del libro.
const HAN_ONE = /[\u3400-\u9fff]/;
const PY_LATIN = /[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙ]/;
const PY_PUNCT = { '，': ',', '。': '.', '？': '?', '！': '!', '：': ':', '；': ';', '、': ',', '（': '(', '）': ')', '“': '“', '”': '”', '「': '“', '」': '”', '《': '«', '》': '»', '……': '…', '——': '—' };
let pyMaps = null; // { exact: testo → pinyin, words: parola → pinyin }
function buildPyMaps() {
  const exact = new Map(), words = new Map();
  const addExact = (zh, py) => {
    if (!zh || !py || !HAN_ONE.test(zh) || /[→\/]/.test(zh + py)) return;
    const k = zh.trim(), old = exact.get(k), lower = /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/.test(py.trim());
    // stesso testo con due letture: vince quella minuscola (张 zhāng classificatore, non il cognome Zhāng)
    if (old === undefined || (lower && !/^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/.test(old))) exact.set(k, py.trim());
  };
  const addWord = (zh, py) => {
    addExact(zh, py);
    if (zh && py && /^[\u3400-\u9fff]{2,}$/.test(zh) && /^[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙ' ’-]+$/.test(py) && !words.has(zh)) words.set(zh, py);
  };
  const T = window.TONGJI_DATA;
  if (T) {
    T.vocab.forEach(v => addWord(v[2], v[3]));
    T.characters.forEach(c => addWord(c[0], c[1]));
    T.lessons.forEach(L => {
      (L.dialogue ? L.dialogue.lines : []).forEach(l => addExact(l[2], l[3]));
      L.grammar.forEach(g => g.ex.forEach(e => addExact(e[0], e[1])));
      if (L.reading) { addExact(L.reading.zh, L.reading.py); L.reading.q.forEach(q => addExact(q[0], q[1])); }
      L.extra.forEach(x => addExact(x.zh, x.py));
    });
    T.reorder.forEach(r => addExact(r[1], r[2]));
  }
  baseVocabData.forEach(v => addWord(v.zh, v.py));
  Object.entries(PY_EXTRA_WORDS).forEach(([zh, py]) => { if (!words.has(zh)) words.set(zh, py); });
  (window.customVocabData || []).forEach(v => addWord(v.zh, v.py));
  reorderSentences.forEach(r => addExact(r.zh, r.py));
  readingData.forEach(r => { addExact(r.text, r.py); r.q.forEach(q => addExact(q.text, q.py)); });
  return { exact, words };
}

// Correzioni alla lettura proposta da pinyin-pro, per i casi tipici dei testi del corso, scritti come nel libro:
// 谁 shéi, 了 le, 认真地 de, 长得 zhǎng de, 去过 qùguo, 一个 yí ge, 看看 kànkan, 一班 yī bān, 吃不完 chī bu wán…
const PY_NUM = '零一二两三四五六七八九十百千几第';
const PY_DIGITS = '零一二三四五六七八九';
const PY_REDUP_VERBS = '看问尝聊试想等走说听找玩休学练读写坐歇谈散';
const PY_GUO_VERBS = '去来吃看听说做学买喝玩见住用试坐想到写读打找爬游';
const PY_BU_VERBS = '吃听看说做找买拿写学搬走跑打记想睡穿用坐放回出进去来';
// parole frequenti con il tono neutro (usate solo se il corso non le contiene già)
const PY_EXTRA_WORDS = {
  '时候': 'shíhou', '有时候': 'yǒushíhou', '什么时候': 'shénme shíhou', '客气': 'kèqi', '关系': 'guānxi', '东西': 'dōngxi',
  '衣服': 'yīfu', '朋友': 'péngyou', '喜欢': 'xǐhuan', '意思': 'yìsi', '认识': 'rènshi', '知道': 'zhīdao', '谢谢': 'xièxie',
  '先生': 'xiānsheng', '舒服': 'shūfu', '漂亮': 'piàoliang', '告诉': 'gàosu', '麻烦': 'máfan', '便宜': 'piányi', '明白': 'míngbai',
  '休息': 'xiūxi', '事情': 'shìqing', '消息': 'xiāoxi', '暖和': 'nuǎnhuo', '凉快': 'liángkuai', '热闹': 'rènao', '清楚': 'qīngchu',
  '聪明': 'cōngming', '名字': 'míngzi', '学生': 'xuésheng', '地方': 'dìfang', '打算': 'dǎsuan', '咳嗽': 'késou', '眼睛': 'yǎnjing'
};
const pyNeutral = py => py.normalize('NFD').replace(/[̀́̄̌]/g, '').normalize('NFC');
function digitRun(chars, i) { // sequenza di cifre attorno a i (numeri di telefono, di stanza…)
  let a = i, b = i;
  while (a > 0 && PY_DIGITS.includes(chars[a - 1])) a--;
  while (b < chars.length - 1 && PY_DIGITS.includes(chars[b + 1])) b++;
  return chars.slice(a, b + 1).join('');
}
function fixReading(chars, i, py, prevWasWord) {
  const c = chars[i], prev = chars[i - 1] || '', next = chars[i + 1] || '';
  // verbo ripetuto (看看 kànkan), ma non se il carattere prima fa parte di un'altra parola (大学学的)
  if (i > 0 && c === prev && !prevWasWord && PY_REDUP_VERBS.includes(c)) return pyNeutral(py);
  switch (c) {
    case '谁': return 'shéi';
    case '了': return (next === '解' || prev === '不') ? 'liǎo' : 'le';
    case '啦': return 'la';
    case '地': return (i > 0 && next && !'方铁图址点球上下'.includes(next)) ? 'de' : py;
    case '个': return (prev && !/[子性别]/.test(next)) ? 'ge' : py;
    case '过': return prev && PY_GUO_VERBS.includes(prev) ? 'guo' : py;
    case '长': return (next === '得' || next === '大') ? 'zhǎng' : py;
    case '假': return /[的如装话设]/.test(next) ? py : 'jià';
    case '好': return (/[奇客]/.test(next) || prev === '爱') ? py : 'hǎo';
    case '只': return (prev && (PY_NUM.includes(prev) || '这那哪每'.includes(prev))) ? 'zhī' : 'zhǐ';
    case '子': return (prev && !'孔男女弟君'.includes(prev)) ? 'zi' : py;
    case '不': // complemento potenziale dopo un verbo: 吃不完 chī bu wán, 听不懂 tīng bu dǒng (ma 我不懂, 哥哥不会 → bù / bú)
      return (prev && next && PY_BU_VERBS.includes(prev) && '完懂了到见起清动开下着'.includes(next)) ? 'bu' : py;
    case '得':
      if (next === '了') return 'dé';                                   // 得了感冒
      if (prev === '长' || /[很真太非不好挺特越更这那多]/.test(next)) return 'de'; // 长得很像
      if ((prev && /[我你他她们咱也都还就]/.test(prev)) || (next && PY_NUM.includes(next))) return 'děi'; // 我得走 / 得五个小时
      return py === 'dé' ? 'de' : py;
    case '一': {
      const run = digitRun(chars, i);
      if (run.length >= 3 && (run.includes('零') || run.length >= 7)) return 'yāo';   // 六零一 liù líng yāo
      if (!next || /[班号楼层月日]/.test(next) || PY_DIGITS.includes(next) || next === '十' || (prev && /[第十零二三四五六七八九]/.test(prev))) return 'yī';
      return py;
    }
  }
  return py;
}

// Pinyin di una sequenza di soli caratteri cinesi
function hanRunPinyin(run, maps) {
  const known = maps.exact.get(run);
  if (known) return known.replace(/[.,!?。，！？]+$/, '');
  const chars = [...run], lib = window.pinyinPro;
  let base;
  if (lib) base = lib.pinyin(run, { type: 'array', toneSandhi: true });
  else { // libreria non ancora scaricata (primo avvio senza rete): solo le parole del corso
    base = chars.map(c => { const v = maps.exact.get(c); return v && !/\s/.test(v) ? v : null; });
  }
  const out = [];
  let prevWasWord = false;
  for (let i = 0; i < chars.length;) {
    let L = Math.min(8, chars.length - i), w = null;
    for (; L >= 2; L--) { w = maps.words.get(chars.slice(i, i + L).join('')); if (w) break; }
    if (w) { out.push(w); i += L; prevWasWord = true; continue; }
    // 儿 dopo un'altra sillaba (哪儿, 一点儿) si legge come -r finale, tranne in 儿子 / 女儿 / 儿童
    if (chars[i] === '儿' && out.length && chars[i - 1] !== '女' && !/[子童]/.test(chars[i + 1] || '')) { out[out.length - 1] += 'r'; i++; continue; }
    if (!base[i]) return '';
    out.push(fixReading(chars, i, base[i], prevWasWord)); i++; prevWasWord = false;
  }
  return out.join(' ');
}

// Pinyin di una risposta (stringa vuota se non c'è cinese o se contiene già lettere latine, es. "绿色 lǜsè")
function answerPinyin(text) {
  text = String(text || '').trim();
  if (!HAN_ONE.test(text) || PY_LATIN.test(text)) return '';
  const maps = pyMaps || (pyMaps = buildPyMaps());
  const whole = maps.exact.get(text);
  if (whole) return whole;
  let out = '';
  for (const part of text.split(/([\u3400-\u9fff]+)/)) {
    if (!part) continue;
    if (HAN_ONE.test(part)) {
      const py = hanRunPinyin(part, maps);
      if (!py) return '';
      out += (out && !/[\s“(«—]$/.test(out) ? ' ' : '') + py;
    } else {
      out += part.replace(/……|——|[，。？！：；、（）“”「」《》]/g, c => PY_PUNCT[c]).replace(/([,.?!:;)”»])(?=\S)/g, '$1 ');
    }
  }
  out = out.replace(/\s+([,.?!:;)”»…])/g, '$1').replace(/\s+/g, ' ').trim();
  // frasi intere (con 。？！): maiuscola all'inizio di ogni frase e dopo i due punti di chi parla, come nel libro
  if (/[。？！]/.test(text)) out = out.replace(/(^|[.?!:—]\s+|“)(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());
  return out;
}
window.answerPinyin = answerPinyin;

const pyLine = (text, on) => {
  const py = answerPinyin(text);
  return py ? `<span class="mq-py ${on ? '' : 'hidden'} block mt-1 text-sm font-mono font-normal tracking-normal opacity-80" lang="zh-Latn-pinyin">${escHtml(py)}</span>` : '';
};

// Il pinyin resta mostrato (o nascosto) per tutta la domanda, anche mentre si riordinano le parole
const mqPyOn = () => window.megaQuizState.pyFor === window.megaQuizState.currentIndex;
function applyMqPinyin() {
  const on = mqPyOn(), hintText = $id('mqHintText'), btn = $id('mqHintBtn');
  hintText.classList.toggle('hidden', !on || !hintText.innerText.trim());
  document.querySelectorAll('#mqOptionsContainer .mq-py').forEach(el => el.classList.toggle('hidden', !on));
  btn.innerText = t(on ? '💡 Nascondi Pinyin' : '💡 Mostra Pinyin');
  btn.setAttribute('aria-pressed', String(on));
}
window.toggleMqPinyin = function () {
  const st = window.megaQuizState;
  st.pyFor = mqPyOn() ? -1 : st.currentIndex;
  applyMqPinyin();
};

window.renderMegaQuizQuestion = function () {
  if (window.megaQuizState.currentIndex >= window.megaQuizState.questions.length) { window.endMegaQuiz(true); return; }
  const q = window.megaQuizState.questions[window.megaQuizState.currentIndex];
  window.megaQuizState.answered = false;

  $id('mqProgress').innerText        = `${window.megaQuizState.currentIndex + 1} / ${window.megaQuizState.questions.length}`;
  $id('mqCategoryDisplay').innerText = t(q.c || 'Generale') + (q.les ? ` · L${q.les}` : '');
  $id('mqQuestionText').innerText    = q.q.it || q.q;
  window.megaQuizState.currentExplanation = q.e.it || q.e;
  window.megaQuizState.currentAudioText   = q.audioText || '';

  // Audio button (gli esercizi di ascolto partono da soli)
  const audioBtn = $id('mqAudioBtn');
  if (q.audioText) show(audioBtn); else hide(audioBtn);
  if (q.autoPlay && q.audioText) window.playAudio(q.audioText);

  // Pinyin hint
  const hintContainer = $id('mqHintContainer');
  const hintText      = $id('mqHintText');
  const pyOn          = mqPyOn();
  const answerTexts   = q.words || (q.oObj ? q.oObj.map(obj => obj.it) : q.o) || [];
  hintText.innerText  = q.pyHint || '';
  if (q.pyHint || answerTexts.some(a => answerPinyin(a))) show(hintContainer); else hide(hintContainer);

  // Options area
  const optsContainer = $id('mqOptionsContainer');
  optsContainer.innerHTML = '';
  hide($id('mqFeedbackPanel'));
  hide($id('mqNextBtn'));

  if (q.c.includes('Riordina')) {
    optsContainer.className = 'flex flex-col gap-4 mb-6 w-full';
    if (!window.megaQuizState.reorderPool) {
      window.megaQuizState.reorderPool    = shuffle([...q.words]);
      window.megaQuizState.reorderSelected = [];
    }
    const isDialogue  = q.isDialogue;
    const layoutClass = isDialogue ? 'flex-col w-full' : 'flex-wrap justify-center';
    const btnClass    = isDialogue ? 'w-full text-left text-lg' : 'text-xl font-bold tracking-wide';

    // Selected area
    let html = `<div class="w-full bg-white/40 border border-white/60 rounded-3xl p-5 min-h-[6rem] flex ${layoutClass} gap-3 items-center shadow-sm" id="mqReorderSelectedArea">`;
    if (window.megaQuizState.reorderSelected.length === 0) {
      html += `<span class="text-apple-textsec italic font-medium mx-auto text-sm">${t('Componi qui...')}</span>`;
    } else {
      window.megaQuizState.reorderSelected.forEach((w, idx) => {
        html += `<button onclick="window.deselectReorderWord(${idx})" class="px-5 py-3 bg-apple-blue text-white rounded-2xl shadow-sm ${btnClass}"${zhLang(w)}>${escHtml(w)}${pyLine(w, pyOn)}</button>`;
      });
    }
    html += `</div>`;

    // Pool area
    html += `<div class="w-full flex ${layoutClass} gap-3 items-center mt-6" id="mqReorderPoolArea">`;
    window.megaQuizState.reorderPool.forEach((w, idx) => {
      html += `<button onclick="window.selectReorderWord(${idx})" class="px-5 py-3 bg-white border border-gray-200 text-apple-text rounded-2xl shadow-sm ${btnClass}"${zhLang(w)}>${escHtml(w)}${pyLine(w, pyOn)}</button>`;
    });
    html += `</div>`;

    if (window.megaQuizState.reorderPool.length === 0) {
      html += `<button onclick="window.checkReorderAnswer()" class="w-full mt-8 bg-[#34C759] hover:bg-[#2EAF4E] text-white font-bold py-4 rounded-2xl shadow-md transition text-lg tracking-wide">${t('Conferma Risposta')}</button>`;
    }
    optsContainer.innerHTML = html;
  } else {
    optsContainer.className = 'grid grid-cols-1 md:grid-cols-2 gap-4 mb-6';
    const optLabels = q.oObj ? q.oObj.map(obj => obj.it) : q.o;
    optsContainer.innerHTML = optLabels.map((opt, idx) =>
      `<button id="mq-opt-${idx}" onclick="window.checkMegaQuizAnswer(${idx})" class="mq-option w-full p-5 rounded-2xl bg-white/70 text-apple-text font-semibold text-lg tracking-tight text-left break-words"${zhLang(opt)}>${escHtml(opt)}${pyLine(opt, pyOn)}</button>`
    ).join('');
  }
  applyMqPinyin();
};

window.selectReorderWord = function (index) {
  const w = window.megaQuizState.reorderPool.splice(index, 1)[0];
  window.megaQuizState.reorderSelected.push(w);
  window.renderMegaQuizQuestion();
};

window.deselectReorderWord = function (index) {
  const w = window.megaQuizState.reorderSelected.splice(index, 1)[0];
  window.megaQuizState.reorderPool.push(w);
  window.renderMegaQuizQuestion();
};

window.checkReorderAnswer = function () {
  const q          = window.megaQuizState.questions[window.megaQuizState.currentIndex];
  if (window.megaQuizState.answered) return;
  window.megaQuizState.answered = true;
  const userAnswer = window.megaQuizState.reorderSelected.join('');
  const isCorrect  = userAnswer === q.correctOrder;
  if (isCorrect) window.megaQuizState.correct++;
  onQuizAnswer(q, isCorrect);

  const colorClass  = isCorrect ? 'bg-[#34C759] border-[#34C759]' : 'bg-[#FF3B30] border-[#FF3B30]';
  const layoutClass = q.isDialogue ? 'flex-col w-full' : 'flex-wrap justify-center';
  const btnClass    = q.isDialogue ? 'w-full text-left text-lg' : 'text-xl font-bold tracking-wide';

  let html = `<div class="w-full bg-white/40 border border-white/60 rounded-3xl p-5 min-h-[6rem] flex ${layoutClass} gap-3 items-center shadow-sm">`;
  window.megaQuizState.reorderSelected.forEach(w => {
    html += `<button disabled class="px-5 py-3 text-white rounded-2xl shadow-sm ${btnClass} ${colorClass}"${zhLang(w)}>${escHtml(w)}${pyLine(w, mqPyOn())}</button>`;
  });
  html += `</div>`;

  if (!isCorrect) {
    const correctText = q.isDialogue ? q.words.map(escHtml).join('<br/>') : escHtml(q.correctOrder);
    html += `<div class="mt-6 p-4 bg-[#FF3B30]/10 border border-[#FF3B30]/20 rounded-2xl text-[#FF3B30] font-semibold text-base text-center">${t('Corretta:')} <br/><span class="text-xl text-black mt-2 inline-block" lang="zh-CN">${correctText}</span></div>`;
  }
  $id('mqOptionsContainer').innerHTML = html;
  window.showMegaQuizFeedback(isCorrect);
};

window.showMegaQuizFeedback = function (isCorrect) {
  const panel = $id('mqFeedbackPanel');
  panel.classList.remove('hidden');
  panel.className = isCorrect
    ? 'p-5 rounded-2xl mb-8 text-left bg-[#34C759]/10 border border-[#34C759]/20'
    : 'p-5 rounded-2xl mb-8 text-left bg-[#FF3B30]/10 border border-[#FF3B30]/20';

  const title = $id('mqFeedbackTitle');
  title.className  = isCorrect
    ? 'font-bold text-xl mb-2 tracking-tight text-[#34C759]'
    : 'font-bold text-xl mb-2 tracking-tight text-[#FF3B30]';
  title.innerText  = t(isCorrect ? 'Esatto' : 'Sbagliato');

  const exp = $id('mqFeedbackExp');
  exp.innerText  = window.megaQuizState.currentExplanation;
  exp.className  = 'text-apple-text font-medium text-base leading-relaxed';

  show($id('mqNextBtn'));
  $id('mqNextBtn').focus({ preventScroll: true }); // chi usa la tastiera passa subito alla domanda successiva
  // Sul telefono spiegazione e "Continua" finiscono sotto lo schermo: porta la pagina fin lì
  if ($id('mqNextBtn').getBoundingClientRect().bottom > window.innerHeight) {
    $id('mqNextBtn').scrollIntoView({ block: 'end' });
  }
};

window.checkMegaQuizAnswer = function (selectedIndex) {
  const q         = window.megaQuizState.questions[window.megaQuizState.currentIndex];
  if (window.megaQuizState.answered) return;
  window.megaQuizState.answered = true;
  const isCorrect = selectedIndex === q.a;
  const count     = q.oObj ? q.oObj.length : q.o.length;
  for (let i = 0; i < count; i++) {
    const btn = $id(`mq-opt-${i}`);
    if (!btn) continue;
    btn.disabled = true;
    if (i === q.a) btn.classList.add('correct');
    else if (i === selectedIndex && !isCorrect) btn.classList.add('wrong');
  }
  if (isCorrect) window.megaQuizState.correct++;
  onQuizAnswer(q, isCorrect);
  window.showMegaQuizFeedback(isCorrect);
};

window.nextMegaQuizQuestion = function () {
  window.megaQuizState.reorderPool     = null;
  window.megaQuizState.reorderSelected = [];
  window.megaQuizState.currentIndex++;
  window.renderMegaQuizQuestion();
  // la domanda nuova parte dall'alto (dopo "Continua" la pagina era scesa)
  if (window.scrollY > 0) window.scrollTo(0, 0);
};

window.endMegaQuiz = function (finished) {
  hide($id('megaQuizPlayPanel'));
  show($id('megaQuizSetupPanel'));
  window.megaQuizState.active = false;
  if (finished) {
    window.megaQuizHistoryData.unshift({
      timestamp: Date.now(),
      total: window.megaQuizState.questions.length,
      correct: window.megaQuizState.correct,
      category: window.megaQuizState.label
    });
    window.showToast(t('Punteggio: {a}/{b}', { a: window.megaQuizState.correct, b: window.megaQuizState.questions.length }), 'success');
  }
  window.saveToLocal(); window.refreshUI(); // anche un quiz interrotto salva risposte, errori e ripasso
};
