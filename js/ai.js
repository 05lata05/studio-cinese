// AI Tutor: chiave Groq personale, frasi di esempio, estrazione vocaboli.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── AI Tab switcher ──────────────────────────────────────────────────────────
window.switchAiTab = function (tab) {
  const isBuilder = tab === 'builder';
  const builderPanel   = $id('aiBuilderPanel');
  const extractorPanel = $id('aiExtractorPanel');
  const tabBuilder     = $id('tabBuilder');
  const tabExtractor   = $id('tabExtractor');

  if (isBuilder) {
    show(builderPanel); hide(extractorPanel);
    tabBuilder.classList.replace('text-apple-textsec', 'text-apple-text');
    tabBuilder.classList.add('bg-white', 'shadow-sm');
    tabExtractor.classList.replace('text-apple-text', 'text-apple-textsec');
    tabExtractor.classList.remove('bg-white', 'shadow-sm');
  } else {
    show(extractorPanel); hide(builderPanel);
    tabExtractor.classList.replace('text-apple-textsec', 'text-apple-text');
    tabExtractor.classList.add('bg-white', 'shadow-sm');
    tabBuilder.classList.replace('text-apple-text', 'text-apple-textsec');
    tabBuilder.classList.remove('bg-white', 'shadow-sm');
  }
};

// ─── Chiave API Groq (personale, salvata solo su questo dispositivo) ──────────
// Non e' MAI scritta nel codice sorgente: ognuno usa la propria, gratuita su console.groq.com/keys
const GROQ_KEY_STORAGE = 'studioCinese_groqApiKey';
window.getGroqKey = function () { return localStorage.getItem(GROQ_KEY_STORAGE) || ''; };

window.saveGroqKey = function () {
  const input = $id('groqKeyInput');
  const val = (input.value || '').trim();
  if (!val) { window.showToast('Inserisci una chiave valida.', 'error'); return; }
  localStorage.setItem(GROQ_KEY_STORAGE, val);
  window.refreshGroqKeyStatus();
  window.showToast('Chiave salvata su questo dispositivo!', 'success');
};

window.clearGroqKey = function () {
  localStorage.removeItem(GROQ_KEY_STORAGE);
  window.refreshGroqKeyStatus();
  window.showToast('Chiave rimossa da questo dispositivo.', 'info');
};

window.refreshGroqKeyStatus = function () {
  const input = $id('groqKeyInput');
  const status = $id('groqKeyStatus');
  if (!input || !status) return;
  input.value = '';
  if (window.getGroqKey()) {
    input.placeholder = t('•••• chiave salvata (lascia vuoto per non cambiarla)');
    status.innerHTML = `✅ ${t('Chiave configurata su questo dispositivo.')} <button onclick="window.clearGroqKey()" class="underline hover:text-apple-text">${t('Rimuovi')}</button>`;
  } else {
    input.placeholder = 'gsk_...';
    status.innerHTML = `${t('Nessuna chiave configurata: le funzioni AI non funzioneranno finché non ne inserisci una.')} ` +
      `<a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" class="underline hover:text-apple-text">${t('Ottienine una gratuita →')}</a>`;
  }
};

// ─── AI API helper ────────────────────────────────────────────────────────────
window.fetchAIPost = async function (promptText) {
  const GROQ_KEY = window.getGroqKey();
  if (!GROQ_KEY) throw new Error('MISSING_GROQ_KEY');
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_KEY}` },
    body: JSON.stringify({
      model: 'llama-3.1-8b-instant',
      messages: [
        { role: 'system', content: 'You are a helpful Chinese tutor. You must ALWAYS output ONLY valid, raw JSON without any markdown formatting or backticks. No preamble, no explanation. Only the JSON object or array.' },
        { role: 'user', content: promptText }
      ]
    })
  });
  if (!response.ok) throw new Error('Errore di rete: ' + response.status);
  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content || '';
  const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  return JSON.parse(clean);
};

// Messaggio d'errore condiviso dalle funzioni AI: distingue "chiave non configurata" dal resto
function aiErrorMessage(e) {
  return t((e && e.message === 'MISSING_GROQ_KEY')
    ? 'Configura la tua Groq API Key nella sezione ✨ AI Tutor Interattivo.'
    : 'Errore AI: riprova.');
}

// ─── AI collegata al corso: solo il vocabolario già studiato ─────────────────
// Tongji: lezioni 1 → lezione attuale; Politecnico: tutto il vocabolario del corso (più le parole aggiunte da te)
function studiedVocab() {
  return window.getCombinedVocab().filter(v => !course().hasLessons || v.lesson === 'custom' || v.lesson <= curLesson());
}
const aiWordList = () => [...new Set(studiedVocab().map(v => v.zh.replace(/……/g, '')).filter(Boolean))].slice(0, 900);
const AI_BASIC = '的了吗呢吧啊是不没很也都和在有我你他她它们这那哪个一二三四五六七八九十百千两几么什，。？！、：；“”‘’（）…·— ';

function updateAiVocabLabel() {
  const el = $id('aiVocabLabel'); if (!el) return;
  el.innerText = course().hasLessons
    ? t('Usa solo il vocabolario che ho studiato (lezioni 1–{n})', { n: curLesson() })
    : t('Usa solo il vocabolario del corso Politecnico');
}

// Sottolinea in rosso i caratteri che non compaiono nel vocabolario studiato
function markUnknownChars(text, allowed) {
  let unknown = 0;
  const html = [...String(text)].map(ch => {
    if (!/[㐀-鿿]/.test(ch) || allowed.has(ch)) return escHtml(ch);
    unknown++;
    return `<span class="underline decoration-[#FF3B30] decoration-2 underline-offset-4" title="Non ancora nel tuo vocabolario">${escHtml(ch)}</span>`;
  }).join('');
  return { html, unknown };
}

// ─── AI sentence builder ──────────────────────────────────────────────────────
window.generateSentences = async function () {
  const input  = $id('aiWordInput').value.trim(); if (!input) return;
  const btn    = $id('generateBtn');
  const output = $id('aiSentencesOutput');
  const origBtnHTML = btn.innerHTML;
  btn.innerHTML = '<span class="loader loader-light"></span>'; btn.disabled = true;
  output.style.display = 'none';

  const restrict = $id('aiUseCourseVocab').checked && !!window.currentUser;
  const words = restrict ? aiWordList() : [];
  const allowed = new Set([...words.join(''), ...input, ...AI_BASIC]);
  const prompt = `Generate 3 short HSK1/HSK2 level Chinese sentences using the word "${input}".`
    + (restrict ? ` The learner only knows these words: ${words.join('、')}. Besides "${input}", use ONLY words from that list (basic particles like 的 了 吗 呢 吧 and numbers are fine).` : '')
    + ` Output a JSON object with a single array called "sentences". Each object in the array must have "chinese", "pinyin", and "translation" (in ${isEn() ? 'English' : 'Italian'}). ONLY OUTPUT JSON.`;
  try {
    const result = await window.fetchAIPost(prompt);
    if (!result?.sentences?.length) throw new Error('Formato non valido.');
    let unknownTotal = 0;
    const inner = result.sentences.map(s => {
      const zh = String(s.chinese || '');
      const marked = restrict ? markUnknownChars(zh, allowed) : { html: escHtml(zh), unknown: 0 };
      unknownTotal += marked.unknown;
      return `<div class="mb-5 last:mb-0 flex items-start gap-3">
        <div class="flex-1 min-w-0">
          <p class="text-2xl font-bold text-apple-text mb-1 tracking-tight" lang="zh-CN">${marked.html}</p>
          <p class="font-mono font-semibold text-sm text-apple-blue mb-1">${escHtml(s.pinyin)}</p>
          <p class="text-sm text-apple-textsec font-medium">${escHtml(s.translation)}</p>
        </div>
        <button onclick="window.playAudio('${escAttr(zh)}')" class="shrink-0 p-2 bg-gray-100 rounded-full hover:bg-gray-200 transition" aria-label="${t('Ascolta la frase')}">🔊</button>
      </div>`;
    }).join('');
    const note = unknownTotal ? `<p class="text-xs text-apple-textsec mt-4">${t('I caratteri sottolineati in rosso non sono ancora nel vocabolario che hai studiato.')}</p>` : '';
    output.innerHTML = `<div class="bg-white/80 backdrop-blur-md p-6 rounded-2xl border border-gray-200/50 shadow-sm">${inner}${note}</div>`;
    output.style.display = 'flex';
  } catch (e) {
    output.innerHTML = `<p class="text-[#FF3B30] text-sm font-semibold p-4 text-center">${aiErrorMessage(e)}</p>`;
    output.style.display = 'flex';
  } finally {
    btn.innerHTML = origBtnHTML; btn.disabled = false;
  }
};

// Esercizi su misura: 5 frasi da completare con parole e grammatica già studiate, risolte nel Mega-Quiz
window.generateAIExercises = async function () {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const btn = $id('aiExercisesBtn'), orig = btn.innerHTML;
  btn.innerHTML = '<span class="loader loader-light"></span>'; btn.disabled = true;
  const words = aiWordList();
  const grammar = course().hasLessons
    ? window.TONGJI_DATA.lessons.filter(l => l.n >= 4 && l.n <= curLesson()).flatMap(l => l.grammar.map(g => g.t)).slice(-30) : [];
  const prompt = `Create 5 fill-in-the-blank multiple-choice exercises for a beginner learner of Mandarin Chinese whose language is ${isEn() ? 'English' : 'Italian'}.
Use ONLY these Chinese words: ${words.join('、')}.
${grammar.length ? `Practise especially these grammar points: ${grammar.join('; ')}.` : ''}
Each exercise is one short, natural Chinese sentence in which exactly one word is replaced by "___".
Return ONLY a JSON object like {"exercises":[{"zh":"我 ___ 学生。","pinyin":"Wǒ ___ xuésheng.","it":"${isEn() ? 'I am a student.' : 'Sono uno studente.'}","options":["是","在","有","叫"],"answer":0,"explanation":"${isEn() ? 'Short explanation.' : 'Spiegazione breve.'}"}]}.
"options" must be 4 different Chinese words with exactly one correct answer; "answer" is the index of the correct option; "it" and "explanation" must be in ${isEn() ? 'English' : 'Italian'}.`;
  try {
    const res = await window.fetchAIPost(prompt);
    const valid = (res && Array.isArray(res.exercises) ? res.exercises : []).filter(x =>
      x && typeof x.zh === 'string' && x.zh.includes('___') && Array.isArray(x.options) && x.options.length === 4 &&
      x.options.every(o => typeof o === 'string' && o.trim()) && new Set(x.options).size === 4 &&
      Number.isInteger(x.answer) && x.answer >= 0 && x.answer < 4).slice(0, 5);
    if (!valid.length) throw new Error('Formato non valido.');
    const qs = valid.map(x => ({
      c: 'Esercizi AI', q: { it: `${t('Completamento')}: ${x.zh}${x.it ? `\n(${x.it})` : ''}` },
      ...mcOptions([x.options[x.answer], ...x.options.filter((_, i) => i !== x.answer)]),
      e: { it: x.explanation || t('Risposta giusta: {a}', { a: x.options[x.answer] }) }, pyHint: x.pinyin || null,
      audioText: x.zh.replace(/\s*___\s*/g, '…')
    }));
    openSection('sec-mega-quiz', 'icon-mega-quiz');
    startMegaQuizWith(qs, 'Esercizi AI');
    $id('sec-mega-quiz').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    window.showToast(e && e.message === 'MISSING_GROQ_KEY' ? aiErrorMessage(e) : 'L’AI non ha prodotto esercizi validi: riprova.', 'error');
  } finally {
    btn.innerHTML = orig; btn.disabled = false;
  }
};

// ─── AI vocabulary extractor ──────────────────────────────────────────────────
window.importVocabularyWithAI = async function () {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const text = $id('newLessonText').value.trim(); if (!text) return;
  const btn    = $id('importBtn');
  const status = $id('importStatus');
  const origBtnHTML = btn.innerHTML;
  btn.innerHTML = '<span class="loader loader-light"></span>'; btn.disabled = true;
  hide(status);

  const prompt = `Extract the main Chinese vocabulary words from this text: "${text}". Return ONLY a JSON array of objects. Each object must have: "zh" (Chinese characters), "py" (pinyin), "it" (Italian translation), "en" (English translation) and "cat" (a semantic category in Italian like "Verbi", "Sostantivi", etc). ONLY OUTPUT JSON.`;
  try {
    const newVocabs = await window.fetchAIPost(prompt);
    if (!Array.isArray(newVocabs) || !newVocabs.length) throw new Error('Nessun vocabolo valido.');
    const existing = window.getCombinedVocab();
    let added = 0;
    newVocabs.forEach(nv => {
      if (!existing.some(ev => ev.zh === nv.zh)) {
        window.customVocabData.push({ cat: nv.cat || 'Nuovi Vocaboli', it: nv.it || nv.en, en: nv.en || nv.it, zh: nv.zh, py: nv.py, lesson: 'custom', createdAt: Date.now() });
        added++;
      }
    });
    if (added > 0) {
      window.saveToLocal(); window.refreshUI();
      $id('newLessonText').value = '';
      status.innerHTML   = `<strong>✅ ${t('Salvato!')}</strong> ${t('{n} nuovi vocaboli.', { n: added })}`;
      status.className   = 'p-4 mt-4 rounded-xl text-sm font-medium bg-[#34C759]/10 text-[#34C759] border border-[#34C759]/20';
    } else {
      status.innerHTML   = t('Vocaboli già presenti.');
      status.className   = 'p-4 mt-4 rounded-xl text-sm font-medium bg-gray-100 text-apple-textsec border border-gray-200';
    }
    show(status);
  } catch (e) {
    status.innerHTML = aiErrorMessage(e);
    status.className = 'p-3 mt-3 rounded-lg text-sm bg-red-50 text-red-800 border border-red-200';
    show(status);
  } finally {
    btn.innerHTML = origBtnHTML; btn.disabled = false;
  }
};
