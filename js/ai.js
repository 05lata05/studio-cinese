// AI Tutor: servizio AI e chiave personale (Groq o compatibile OpenAI, es. Tongji), frasi di esempio, estrazione vocaboli.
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

// ─── Servizio AI e chiave personale (salvati solo su questo dispositivo) ──────
// Le chiavi NON sono mai scritte nel codice: ognuno usa la propria.
//  - Groq: gratuita su console.groq.com/keys, funziona da qualsiasi rete.
//  - Servizio compatibile OpenAI (es. quello di Tongji per gli studenti): indirizzo, modello e chiave dati
//    dal servizio; quello di Tongji risponde solo dalla rete del campus.
const GROQ_KEY_STORAGE = 'studioCinese_groqApiKey';
const AI_PROVIDER_STORAGE = 'studioCinese_aiProvider';   // 'groq' | 'custom'
const AI_URL_STORAGE = 'studioCinese_aiBaseUrl';
const AI_MODEL_STORAGE = 'studioCinese_aiModel';
const AI_CUSTOM_KEY_STORAGE = 'studioCinese_aiCustomKey';
const GROQ_PRESET = { url: 'https://api.groq.com/openai/v1', model: 'llama-3.1-8b-instant' };

const lsAi = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const setLsAi = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* storage non disponibile */ } };
// "https://x/v1/" o ".../v1/chat/completions" → "https://x/v1"
const normalizeAiUrl = u => String(u || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/i, '').replace(/\/models$/i, '');

window.getAiProvider = () => lsAi(AI_PROVIDER_STORAGE) === 'custom' ? 'custom' : 'groq';
window.getGroqKey = () => lsAi(GROQ_KEY_STORAGE);
function getAiConfig() {
  if (window.getAiProvider() === 'groq') return { provider: 'groq', ...GROQ_PRESET, key: window.getGroqKey() };
  return { provider: 'custom', url: normalizeAiUrl(lsAi(AI_URL_STORAGE)), model: lsAi(AI_MODEL_STORAGE).trim(), key: lsAi(AI_CUSTOM_KEY_STORAGE) };
}

window.setAiProvider = function (provider) {
  setLsAi(AI_PROVIDER_STORAGE, provider === 'custom' ? 'custom' : '');
  $id('aiTestResult').innerHTML = '';
  window.refreshGroqKeyStatus();
};

// Salva la chiave (se scritta) e, per il servizio compatibile OpenAI, anche indirizzo e modello
window.saveGroqKey = function () {
  const provider = window.getAiProvider();
  const key = ($id('groqKeyInput').value || '').trim();
  if (provider === 'custom') {
    const url = normalizeAiUrl($id('aiBaseUrlInput').value);
    const model = ($id('aiModelInput').value || '').trim();
    if (!/^https?:\/\/[^\s]+$/i.test(url)) { window.showToast('Inserisci un indirizzo valido (es. https://…/v1).', 'error'); return; }
    if (!key && !lsAi(AI_CUSTOM_KEY_STORAGE)) { window.showToast('Inserisci una chiave valida.', 'error'); return; }
    setLsAi(AI_URL_STORAGE, url);
    setLsAi(AI_MODEL_STORAGE, model);
    if (key) setLsAi(AI_CUSTOM_KEY_STORAGE, key);
  } else {
    if (!key) { window.showToast('Inserisci una chiave valida.', 'error'); return; }
    setLsAi(GROQ_KEY_STORAGE, key);
  }
  window.refreshGroqKeyStatus();
  window.showToast('Impostazioni AI salvate su questo dispositivo!', 'success');
};

window.clearGroqKey = function () {
  setLsAi(window.getAiProvider() === 'custom' ? AI_CUSTOM_KEY_STORAGE : GROQ_KEY_STORAGE, '');
  window.refreshGroqKeyStatus();
  window.showToast('Chiave rimossa da questo dispositivo.', 'info');
};

window.refreshGroqKeyStatus = function () {
  const input = $id('groqKeyInput'), status = $id('groqKeyStatus');
  if (!input || !status) return;
  const cfg = getAiConfig(), custom = cfg.provider === 'custom';
  $id('aiProviderSelect').value = cfg.provider;
  $id('aiCustomFields').classList.toggle('hidden', !custom);
  $id('aiKeyLabel').innerText = custom ? t('🔑 La tua chiave API') : t('🔑 La tua Groq API Key (gratuita)');
  if (custom) { $id('aiBaseUrlInput').value = cfg.url; $id('aiModelInput').value = cfg.model; }
  input.value = '';
  if (cfg.key) {
    input.placeholder = t('•••• chiave salvata (lascia vuoto per non cambiarla)');
    status.innerHTML = `✅ ${t('Chiave configurata su questo dispositivo.')} <button onclick="window.clearGroqKey()" class="underline hover:text-apple-text">${t('Rimuovi')}</button>`;
  } else if (custom) {
    input.placeholder = 'sk-...';
    status.innerHTML = escHtml(t('Nessuna chiave configurata: le funzioni AI non funzioneranno finché non ne inserisci una.'));
  } else {
    input.placeholder = 'gsk_...';
    status.innerHTML = `${t('Nessuna chiave configurata: le funzioni AI non funzioneranno finché non ne inserisci una.')} ` +
      `<a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" class="underline hover:text-apple-text">${t('Ottienine una gratuita →')}</a>`;
  }
};

// Chiamata al servizio con gli errori tradotti in codici chiari (vedi aiErrorMessage)
async function aiRequest(path, options = {}) {
  const cfg = getAiConfig();
  if (!cfg.url) throw new Error('MISSING_AI_URL');
  if (!cfg.key) throw new Error('MISSING_AI_KEY');
  if (location.protocol === 'https:' && /^http:/i.test(cfg.url)) throw new Error('MIXED_CONTENT');
  let response;
  try {
    response = await fetch(cfg.url + path, {
      ...options,
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfg.key}`, ...(options.headers || {}) }
    });
  } catch (e) {
    throw new Error('NETWORK'); // nessuna risposta: rete del campus assente, servizio spento o richieste dal browser non permesse (CORS)
  }
  if (response.status === 401 || response.status === 403) throw new Error('AUTH');
  if (response.status === 404) throw new Error('NOT_FOUND');
  if (response.status === 429) throw new Error('RATE');
  if (!response.ok) throw new Error('HTTP_' + response.status);
  return { cfg, data: await response.json() };
}

// ─── AI API helper ────────────────────────────────────────────────────────────
window.fetchAIPost = async function (promptText) {
  const cfg = getAiConfig();
  if (cfg.provider === 'custom' && !cfg.model) throw new Error('MISSING_AI_MODEL');
  const { data } = await aiRequest('/chat/completions', {
    method: 'POST',
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        { role: 'system', content: 'You are a helpful Chinese tutor. You must ALWAYS output ONLY valid, raw JSON without any markdown formatting or backticks. No preamble, no explanation. Only the JSON object or array.' },
        { role: 'user', content: promptText }
      ]
    })
  });
  const text = data?.choices?.[0]?.message?.content || '';
  const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  try { return JSON.parse(clean); } catch (e) { throw new Error('BAD_JSON'); }
};

// Messaggio d'errore condiviso dalle funzioni AI
const AI_ERRORS = {
  MISSING_AI_KEY: 'Configura la tua chiave API nella sezione ✨ AI Tutor Interattivo.',
  MISSING_AI_URL: 'Inserisci l’indirizzo del servizio AI nella sezione ✨ AI Tutor Interattivo.',
  MISSING_AI_MODEL: 'Scegli il modello del servizio AI nella sezione ✨ AI Tutor Interattivo.',
  MIXED_CONTENT: 'L’indirizzo del servizio inizia con http://: il browser lo blocca perché l’app usa https://. Serve un indirizzo https://.',
  NETWORK: 'Il servizio AI non risponde. Per il servizio di Tongji collegati al Wi-Fi del campus; se lo sei già, il servizio potrebbe non accettare richieste dal browser.',
  AUTH: 'Chiave API non valida o scaduta.',
  NOT_FOUND: 'Indirizzo o modello non trovato: controlla l’indirizzo (di solito finisce con /v1) e il nome del modello.',
  RATE: 'Troppe richieste in poco tempo: aspetta un momento e riprova.',
  BAD_JSON: 'Il modello ha risposto in un formato inatteso: riprova o scegli un altro modello.'
};
function aiErrorMessage(e) {
  return t(AI_ERRORS[e && e.message] || 'Errore AI: riprova.');
}

// Scarica l'elenco dei modelli del servizio (endpoint standard /models) e lo propone nel campo "Modello"
window.loadAiModels = async function () {
  const btn = $id('aiModelsBtn'), out = $id('aiTestResult'), orig = btn.innerHTML;
  // usa anche indirizzo e chiave appena scritti, senza obbligare a salvare prima
  if ($id('aiBaseUrlInput').value.trim()) setLsAi(AI_URL_STORAGE, normalizeAiUrl($id('aiBaseUrlInput').value));
  if ($id('groqKeyInput').value.trim()) setLsAi(AI_CUSTOM_KEY_STORAGE, $id('groqKeyInput').value.trim());
  btn.innerHTML = '<span class="loader"></span>'; btn.disabled = true;
  try {
    const { data } = await aiRequest('/models', { method: 'GET' });
    const ids = (data?.data || []).map(m => m.id).filter(Boolean).sort();
    $id('aiModelList').innerHTML = ids.map(id => `<option value="${escHtml(id)}"></option>`).join('');
    if (ids.length && !$id('aiModelInput').value.trim()) $id('aiModelInput').value = ids[0];
    out.className = 'text-xs leading-relaxed flex-1 min-w-0 text-[#248A3D]';
    out.innerText = ids.length ? t('{n} modelli disponibili: scegline uno nel campo “Modello” e premi Salva.', { n: ids.length })
                               : t('Il servizio risponde ma non ha indicato modelli: scrivi il nome del modello a mano.');
    window.refreshGroqKeyStatus();
    $id('aiModelInput').value = $id('aiModelInput').value || (ids[0] || '');
  } catch (e) {
    out.className = 'text-xs leading-relaxed flex-1 min-w-0 text-[#D70015]';
    out.innerText = aiErrorMessage(e);
  } finally {
    btn.innerHTML = orig; btn.disabled = false;
  }
};

// Prova completa: una richiesta vera al modello scelto
window.testAiConnection = async function () {
  const btn = $id('aiTestBtn'), out = $id('aiTestResult'), orig = btn.innerHTML;
  btn.innerHTML = '<span class="loader"></span>'; btn.disabled = true;
  out.className = 'text-xs leading-relaxed flex-1 min-w-0 text-apple-textsec';
  out.innerText = '';
  try {
    const r = await window.fetchAIPost('Reply with this exact JSON object: {"ok": true}');
    if (!r || r.ok !== true) throw new Error('BAD_JSON');
    const cfg = getAiConfig();
    out.className = 'text-xs leading-relaxed flex-1 min-w-0 text-[#248A3D]';
    out.innerText = '✅ ' + t('Collegamento riuscito ({model}).', { model: cfg.model });
  } catch (e) {
    out.className = 'text-xs leading-relaxed flex-1 min-w-0 text-[#D70015]';
    out.innerText = '❌ ' + aiErrorMessage(e);
  } finally {
    btn.innerHTML = orig; btn.disabled = false;
  }
};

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
    window.showToast(e && AI_ERRORS[e.message] ? aiErrorMessage(e) : 'L’AI non ha prodotto esercizi validi: riprova.', 'error');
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
