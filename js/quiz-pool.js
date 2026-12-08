// Stato delle parole e banca delle domande del Mega-Quiz (entrambi i corsi).
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Word stats ───────────────────────────────────────────────────────────────
// Ordine di priorità: stato scelto a mano > ultimo risultato del ripasso intelligente > storico del Memory
window.calculateWordStats = function () {
  window.wordStats = {};
  [...window.quizHistoryData].reverse().forEach(q => {
    (q.quizzedWords || []).forEach(w => {
      window.wordStats[w] = (q.mistakes && q.mistakes.includes(w)) ? 'learning' : 'known';
    });
  });
  Object.entries(window.srsData || {}).forEach(([k, s]) => { window.wordStats[k] = (s.ok === false || s.b === 0) ? 'learning' : 'known'; });
  Object.assign(window.wordStats, window.manualWordStatusOverrides);
};

const wordStatus = zh => window.wordStats[zh] || 'new'; // stato unico: 'known' | 'learning' | 'new'

window.toggleWordStatus = function (word) {
  if (!window.currentUser) return;
  const cur = wordStatus(word);
  const next = cur === 'known' ? 'learning' : cur === 'learning' ? 'new' : 'known';
  if (next === 'new') delete window.manualWordStatusOverrides[word];
  else window.manualWordStatusOverrides[word] = next;
  window.saveToLocal(); window.refreshUI();
};

// ─── Expand grammar DB ────────────────────────────────────────────────────────
// Pool di domande del Mega-Quiz per il corso attivo (Tongji: solo le lezioni nell'intervallo scelto)
window.expandGrammarDB = (from, to) => course().buildQuiz(from, to);

function buildPolimiQuiz() {
  const expanded = [];
  const en = isEn(); // con i significati in inglese usa i suggerimenti e le spiegazioni inglesi, se presenti

  // Completamento (cloze)
  clozeData.forEach(c => {
    const optsObj = c.opts.map((opt, i) => ({ text: opt, isCorrect: i === c.a }));
    shuffle(optsObj);
    expanded.push({
      q: { it: `${t('Completamento')}: ${c.zh}\n(${(en && c.enHint) || c.itHint})` },
      o: optsObj.map(o => o.text),
      a: optsObj.findIndex(o => o.isCorrect),
      c: 'Completamento',
      e: { it: (en && c.enExp) || c.itExp },
      pyHint: c.py,
      audioText: c.zh.replace(/___/g, '什么')
    });
  });

  // Traduzione Mix
  const vocab = window.getCombinedVocab();
  vocab.forEach(v => {
    const meaning = getNativeString(v);
    const distractors = [];
    for (let guard = 0; distractors.length < 3 && guard < 200; guard++) {
      const m = getNativeString(vocab[Math.floor(Math.random() * vocab.length)]);
      if (m !== meaning && !distractors.includes(m)) distractors.push(m); // significati sempre diversi tra loro
    }
    const optsObj = [meaning, ...distractors].map(text => ({ it: text, isCorrect: text === meaning }));
    shuffle(optsObj);
    expanded.push({
      q: { it: `${t('Traduzione')}: "${v.zh}"` },
      oObj: optsObj,
      a: optsObj.findIndex(o => o.isCorrect),
      c: 'Traduzione Mix',
      e: { it: t('{zh} ({py}) significa "{m}".', { zh: v.zh, py: v.py, m: meaning }) },
      pyHint: v.py,
      audioText: v.zh,
      vkey: wkey(v)
    });
  });

  // Riordina Frasi
  reorderSentences.forEach(r => {
    expanded.push({
      q: { it: `${t('Riordina i caratteri:')}\n\n"${(en && r.en) || r.it}"` },
      words: r.words,
      correctOrder: r.zh,
      c: 'Riordina Frasi',
      e: { it: `${t('Corretta:')} ${r.zh}` },
      pyHint: r.py,
      audioText: r.zh
    });
  });

  // Domanda / Risposta
  qaData.forEach(q => {
    const optsObj = ((en && q.enOpts) || q.opts).map((opt, i) => ({ text: opt, isCorrect: i === q.a }));
    shuffle(optsObj);
    const chineseMatch = q.q.it.match(/「(.*?)」/);
    expanded.push({
      q: { it: (en && q.q.en) || q.q.it },
      o: optsObj.map(o => o.text),
      a: optsObj.findIndex(o => o.isCorrect),
      c: 'Domanda/Risposta',
      e: { it: (en && q.enExp) || q.itExp },
      pyHint: q.py,
      audioText: chineseMatch ? chineseMatch[1] : q.opts[q.a]
    });
  });

  // Riordina Discorso
  dialoguesData.forEach(d => {
    expanded.push({
      q: { it: (en && d.en) || d.it },
      words: d.lines,
      correctOrder: d.lines.join(''),
      c: 'Riordina Discorso',
      e: { it: t('Ordine logico.') },
      pyHint: d.py,
      isDialogue: true,
      audioText: d.lines.join('。')
    });
  });

  // Lettura
  readingData.forEach(r => {
    r.q.forEach(qItem => {
      const optsObj = qItem.o.map((opt, i) => ({ text: opt, isCorrect: i === qItem.a }));
      shuffle(optsObj);
      expanded.push({
        q: { it: `${t('Testo:')}\n${r.text}\n\n${t('Domanda:')} ${qItem.text}` },
        o: optsObj.map(o => o.text),
        a: optsObj.findIndex(o => o.isCorrect),
        c: r.title,
        e: { it: t('La risposta corretta è nel testo.') },
        pyHint: `${t('Testo Pinyin:')}\n${r.py}\n\n${t('Domanda Pinyin:')} ${qItem.py}`,
        audioText: r.text
      });
    });
  });

  return expanded;
}

// ─── Mega-Quiz del corso Tongji ───────────────────────────────────────────────
// Opzioni a scelta multipla: la prima di `opts` è quella giusta
function mcOptions(opts) {
  const o = shuffle(opts.map((text, i) => ({ text, ok: i === 0 })));
  return { o: o.map(x => x.text), a: o.findIndex(x => x.ok) };
}

// 3 distrattori distinti, preferendo parole della stessa categoria grammaticale
function pickDistractors(item, pool, get) {
  const target = get(item);
  const valid = pool.filter(v => get(v) !== target && v.zh !== item.zh);
  const res = [];
  for (const v of [...shuffle(valid.filter(v => v.cat === item.cat)), ...shuffle([...valid])]) {
    if (res.length === 3) break;
    if (!res.includes(get(v))) res.push(get(v));
  }
  return res;
}
const getZh = v => v.zh;

// Pinyin sbagliati: cambia il tono di una o due sillabe
const TONE_GROUPS = ['āáǎà', 'ēéěè', 'īíǐì', 'ōóǒò', 'ūúǔù', 'ǖǘǚǜ', 'ĀÁǍÀ', 'ĒÉĚÈ', 'ĪÍǏÌ', 'ŌÓǑÒ'];
function toneDistractors(py) {
  const chars = [...py], marked = [];
  chars.forEach((ch, i) => { const g = TONE_GROUPS.find(t => t.includes(ch)); if (g) marked.push([i, g]); });
  if (!marked.length) return [];
  const out = new Set();
  for (let guard = 0; out.size < 3 && guard < 60; guard++) {
    const copy = [...chars];
    shuffle([...marked]).slice(0, marked.length > 1 && Math.random() < 0.4 ? 2 : 1).forEach(([i, g]) => {
      const cur = g.indexOf(copy[i]);
      let t; do { t = Math.floor(Math.random() * 4); } while (t === cur);
      copy[i] = g[t];
    });
    const s = copy.join('');
    if (s !== py) out.add(s);
  }
  return [...out];
}

// Dialoghi lunghi divisi in blocchi consecutivi di 3-6 battute
function dialogueChunks(lines) {
  const size = Math.ceil(lines.length / Math.ceil(lines.length / 6));
  const chunks = [];
  for (let i = 0; i < lines.length; i += size) chunks.push(lines.slice(i, i + size));
  return chunks.filter(c => c.length >= 3);
}

// Frasi delle lezioni (battute dei dialoghi, esempi di grammatica, frasi da riordinare), senza doppioni
const HAN_RE = /[\u3400-\u9fff]/g;
function tongjiSentences(from, to) {
  const T = window.TONGJI_DATA, out = [], seen = new Set();
  const add = (n, zh, py, it, minHan) => {
    if (!zh || !it || seen.has(zh) || (zh.match(HAN_RE) || []).length < minHan) return;
    if (/[\/·→]/.test(zh + py + it) || /[\u3400-\u9fff]\s+[\u3400-\u9fff]/.test(zh)) return; // elenchi di parole, non frasi
    seen.add(zh); out.push({ n, zh, py, it });
  };
  T.lessons.forEach(L => {
    if (L.n < from || L.n > to) return;
    (L.dialogue ? L.dialogue.lines : []).forEach(l => add(L.n, l[2], l[3], l[4], 2));
    L.grammar.forEach(g => g.ex.forEach(([zh, py, it]) => add(L.n, zh, py, it, 3)));
  });
  T.reorder.forEach(([n, zh, py, it]) => { if (n >= from && n <= to) add(n, zh, py, it, 3); });
  return out;
}

// "Che cosa significa questa frase?" / "Come si dice in cinese?": le opzioni sbagliate sono altre frasi del corso
function sentenceQuestions(from, to) {
  const inR = tongjiSentences(from, to);
  const pool = inR.length >= 8 ? inR : tongjiSentences(1, Math.max(to, 4));
  const out = [];
  inR.forEach(s => {
    const m = tr(s.it), ds = [];
    // prima le frasi della stessa lezione (più simili), poi le altre
    const others = shuffle(pool.filter(o => o.zh !== s.zh && tr(o.it) !== m)).sort((a, b) => (b.n === s.n) - (a.n === s.n));
    for (const o of others) { if (ds.length === 3) break; if (!ds.some(d => d.zh === o.zh || tr(d.it) === tr(o.it))) ds.push(o); }
    if (ds.length < 3) return;
    const e = { it: `${s.zh}\n${s.py}\n= "${m}"` };
    if (Math.random() < 0.5) {
      out.push({ les: s.n, c: 'Significato Frasi', q: { it: `${t('Che cosa significa questa frase?')}\n\n${s.zh}` },
        ...mcOptions([m, ...ds.map(d => tr(d.it))]), e, pyHint: s.py, audioText: s.zh });
    } else {
      out.push({ les: s.n, c: 'Significato Frasi', q: { it: `${t('Come si dice in cinese questa frase?')}\n\n"${m}"` },
        ...mcOptions([s.zh, ...ds.map(d => d.zh)]), e, pyHint: null, audioText: '' });
    }
  });
  return out;
}

function buildTongjiQuiz(from = 1, to = maxLesson()) {
  const T = window.TONGJI_DATA; if (!T) return [];
  const inR = n => n >= from && n <= to;
  const out = [];
  const allVocab = window.getCombinedVocab().filter(v => typeof v.lesson === 'number');
  const vocab = allVocab.filter(v => inR(v.lesson));
  const distractorPool = vocab.length >= 12 ? vocab : allVocab;

  T.cloze.forEach(([n, zh, py, it, opts, exp]) => {
    if (inR(n)) out.push({ les: n, c: 'Completamento', q: { it: `${t('Completamento')}: ${zh}\n(${tr(it)})` }, ...mcOptions(opts.map(tr)),
      e: { it: tr(exp) }, pyHint: py, audioText: zh.replace(/\s*___\s*/g, '…') });
  });

  T.reorder.forEach(([n, zh, py, it, words]) => {
    if (inR(n)) out.push({ les: n, c: 'Riordina Frasi', q: { it: `${t('Riordina le parole:')}\n\n"${tr(it)}"` }, words, correctOrder: zh,
      e: { it: `${t('Corretta:')} ${zh}\n${py}` }, pyHint: py, audioText: zh });
  });

  T.qa.forEach(([n, text, py, opts, exp]) => {
    if (!inR(n)) return;
    const m = text.match(/「(.*?)」/);
    out.push({ les: n, c: 'Domanda/Risposta', q: { it: tr(text) }, ...mcOptions(opts.map(tr)), e: { it: tr(exp) }, pyHint: py || null, audioText: m ? m[1] : '' });
  });

  T.lessons.forEach(L => {
    if (!inR(L.n)) return;
    if (L.dialogue && L.dialogue.reorder) {
      dialogueChunks(L.dialogue.lines).forEach(chunk => {
        const lines = chunk.map(l => `${l[0]}：${l[2]}`);
        out.push({ les: L.n, c: 'Riordina Dialogo', q: { it: `${t('Riordina il dialogo (Lezione {n}):', { n: L.n })}\n${tr(L.dialogue.scene)}` },
          words: lines, correctOrder: lines.join(''), isDialogue: true,
          e: { it: chunk.map(l => `${tr(l[1])}: ${tr(l[4])}`).join('\n') }, pyHint: `${t('Prima battuta:')} ${chunk[0][3]}`, audioText: chunk.map(l => l[2]).join('') });
      });
    }
    if (L.reading) L.reading.q.forEach(([qzh, qpy, opts]) => {
      out.push({ les: L.n, c: 'Lettura', q: { it: `📖 ${tr(L.reading.title)}\n\n${L.reading.zh}\n\n${t('Domanda:')} ${qzh}` }, ...mcOptions(opts.map(tr)),
        e: { it: `${t('Traduzione del testo:')} ${tr(L.reading.it)}` }, pyHint: `${t('Testo:')}\n${L.reading.py}\n\n${t('Domanda:')} ${qpy}`, audioText: L.reading.zh });
    });
  });

  out.push(...sentenceQuestions(from, to));

  const nat = getNativeString;
  const allZh = new Set(allVocab.map(v => v.zh));
  const charPool = new Set(distractorPool.flatMap(v => [...v.zh]).filter(c => /[\u3400-\u9fff]/.test(c)));
  vocab.forEach(v => {
    const k = wkey(v); // ogni risposta su un vocabolo aggiorna anche il ripasso intelligente
    if (Math.random() < 0.5) {
      out.push({ les: v.lesson, vkey: k, c: 'Traduzione Mix', q: { it: `${t('Traduzione')}: "${v.zh}"` }, ...mcOptions([nat(v), ...pickDistractors(v, distractorPool, nat)]),
        e: { it: t('{zh} ({py}) significa "{m}".', { zh: v.zh, py: v.py, m: nat(v) }) }, pyHint: v.py, audioText: v.zh });
    } else {
      out.push({ les: v.lesson, vkey: k, c: 'Traduzione Mix', q: { it: t('Come si dice in cinese: "{m}"?', { m: nat(v) }) }, ...mcOptions([v.zh, ...pickDistractors(v, distractorPool, getZh)]),
        e: { it: `"${nat(v)}" = ${v.zh} (${v.py}).` }, pyHint: null, audioText: '' });
    }
    out.push({ les: v.lesson, vkey: k, c: 'Ascolto', q: { it: t('Ascolto: premi 🔊 (in alto a destra) e scegli il significato giusto.') },
      ...mcOptions([nat(v), ...pickDistractors(v, distractorPool, nat)]),
      e: { it: t('Hai sentito {zh} ({py}) = "{m}".', { zh: v.zh, py: v.py, m: nat(v) }) }, pyHint: v.py, audioText: v.zh, autoPlay: true });
    // Carattere mancante: una sillaba della parola va scelta fra 4 caratteri (nessuna alternativa forma un'altra parola del corso)
    const chars = [...v.zh];
    if (chars.length >= 2 && chars.every(c => /[\u3400-\u9fff]/.test(c)) && new Set(chars).size === chars.length) {
      const i = Math.floor(Math.random() * chars.length), wrongC = [];
      for (const c of shuffle([...charPool])) {
        if (wrongC.length === 3) break;
        if (!chars.includes(c) && !allZh.has(chars.map((x, j) => (j === i ? c : x)).join(''))) wrongC.push(c);
      }
      if (wrongC.length === 3) out.push({ les: v.lesson, vkey: k, c: 'Caratteri',
        q: { it: `${t('Carattere mancante: completa la parola "{m}"', { m: nat(v) })}\n\n${chars.map((x, j) => (j === i ? ' ___ ' : x)).join('').trim()}` },
        ...mcOptions([chars[i], ...wrongC]), e: { it: t('{zh} ({py}) significa "{m}".', { zh: v.zh, py: v.py, m: nat(v) }) }, pyHint: v.py, audioText: v.zh });
    }
    const wrong = toneDistractors(v.py);
    if (wrong.length === 3) out.push({ les: v.lesson, vkey: k, c: 'Pinyin e toni', q: { it: `${t('Pinyin e toni: come si legge "{zh}"?', { zh: v.zh })}\n(${nat(v)})` },
      ...mcOptions([v.py, ...wrong]), e: { it: t('{zh} si legge {py}.', { zh: v.zh, py: v.py }) }, pyHint: null, audioText: v.zh });
  });

  const byZh = {};
  allVocab.forEach(v => { if (!byZh[v.zh]) byZh[v.zh] = v; });
  T.measure.forEach(([noun, mws]) => {
    const v = byZh[noun]; if (!v || !inR(v.lesson)) return;
    out.push({ les: v.lesson, c: 'Classificatori', q: { it: `${t('Classificatori: quale si usa con "{noun}" ({m})?', { noun, m: nat(v) })}\n\n一 ___ ${noun}` },
      ...mcOptions([mws[0], ...shuffle(T.mwPool.filter(m => !mws.includes(m))).slice(0, 3)]),
      e: { it: t('Con {noun} si usa {mws}.', { noun, mws: mws.join(' / ') }) }, pyHint: v.py, audioText: '' });
  });
  return out;
}

function getMqRange() {
  if (!course().hasLessons) return null;
  let a = parseInt(getVal('mqFrom', 1)), b = parseInt(getVal('mqTo', maxLesson()));
  if (a > b) [a, b] = [b, a];
  return [a, b];
}

window.mqQuickRange = function (mode) {
  if (!course().hasLessons) return;
  const cur = curLesson(), max = maxLesson();
  const [a, b] = mode === 'current' ? [cur, cur] : mode === 'all' ? [1, max] : [1, cur];
  $id('mqFrom').value = a; $id('mqTo').value = b;
  window.updateMqPoolInfo();
};

window.updateMqPoolInfo = function () {
  const info = $id('mqPoolInfo'); if (!info) return;
  const r = getMqRange();
  if (!r) { info.innerText = ''; return; }
  const cat = getVal('mqCategory', 'all');
  let pool = buildTongjiQuiz(r[0], r[1]);
  if (cat !== 'all') pool = pool.filter(q => q.c === cat);
  info.innerText = r[0] === r[1] ? t('{n} domande disponibili nella lezione {a}.', { n: pool.length, a: r[0] })
    : t('{n} domande disponibili nelle lezioni {a}–{b}.', { n: pool.length, a: r[0], b: r[1] });
};
