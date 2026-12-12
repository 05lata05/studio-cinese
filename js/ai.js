// AI Tutor: servizio AI e chiave personale (Groq, piattaforma AI di Tongji o altro compatibile OpenAI), frasi di esempio, estrazione vocaboli.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── AI Tab switcher ──────────────────────────────────────────────────────────
window.switchAiTab = function (tab) {
  const tabs = { assistant: ['tabAssistant', 'aiAssistantPanel'], builder: ['tabBuilder', 'aiBuilderPanel'], extractor: ['tabExtractor', 'aiExtractorPanel'] };
  if (!tabs[tab]) tab = 'assistant';
  Object.entries(tabs).forEach(([name, [btnId, panelId]]) => {
    const on = name === tab, btn = $id(btnId);
    if (on) show($id(panelId)); else hide($id(panelId));
    btn.classList.toggle('bg-white', on); btn.classList.toggle('shadow-sm', on);
    btn.classList.toggle('text-apple-text', on); btn.classList.toggle('text-apple-textsec', !on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  if (tab === 'assistant' && window.renderAssist) window.renderAssist();
};

// ─── Servizio AI e chiave personale (salvati solo su questo dispositivo) ──────
// Le chiavi NON sono mai scritte nel codice: ognuno usa la propria.
//  - Groq: gratuita su console.groq.com/keys, funziona da qualsiasi rete.
//  - Servizio compatibile OpenAI (es. quello di Tongji per gli studenti): indirizzo, modello e chiave dati
//    dal servizio; quello di Tongji risponde solo dalla rete del campus.
const GROQ_KEY_STORAGE = 'studioCinese_groqApiKey';
const AI_PROVIDER_STORAGE = 'studioCinese_aiProvider';   // 'groq' (predefinito) | 'tongji' | 'custom'
const AI_URL_STORAGE = 'studioCinese_aiBaseUrl';
const AI_MODEL_STORAGE = 'studioCinese_aiModel';
const AI_CUSTOM_KEY_STORAGE = 'studioCinese_aiCustomKey';

// Servizi disponibili. url/model fissi oppure scelti dall'utente (urlStore/modelStore); ogni servizio ha la sua chiave.
const AI_PROVIDERS = {
  groq:   { url: 'https://api.groq.com/openai/v1', model: 'llama-3.1-8b-instant', keyStore: GROQ_KEY_STORAGE },
  // Piattaforma AI di Tongji (guida ufficiale): indirizzo fisso, chiave personale da https://agi.tongji.edu.cn
  // («我的 APIKey»), solo rete del campus o VPN; 1000 punti a settimana, i modelli "Flash" costano meno.
  tongji: { url: 'https://agi.tongji.edu.cn/v1', model: 'DeepSeek-V4.1-Flash', modelStore: 'studioCinese_aiTongjiModel', keyStore: 'studioCinese_aiTongjiKey' },
  custom: { urlStore: AI_URL_STORAGE, modelStore: AI_MODEL_STORAGE, keyStore: AI_CUSTOM_KEY_STORAGE }
};

// Modelli principali elencati nella guida della piattaforma di Tongji: proposti se l'elenco non si può scaricare
const TONGJI_GUIDE_MODELS = ['DeepSeek-V4.1-Flash', 'GLM-5.3', 'GLM-5.3-Flash', 'Minimax-M3.1-Flash', 'MiMo-V2.6-Flash', 'Qwen3.8-Flash-Next', 'Qwen3.8-27B'];

const lsAi = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const setLsAi = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* storage non disponibile */ } };
// "https://x/v1/" o ".../v1/chat/completions" → "https://x/v1"
const normalizeAiUrl = u => String(u || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/i, '').replace(/\/models$/i, '');

window.getAiProvider = () => { const v = lsAi(AI_PROVIDER_STORAGE); return AI_PROVIDERS[v] ? v : 'groq'; };
window.getGroqKey = () => lsAi(GROQ_KEY_STORAGE);
function getAiConfig() {
  const provider = window.getAiProvider(), p = AI_PROVIDERS[provider];
  return {
    provider,
    url: p.urlStore ? normalizeAiUrl(lsAi(p.urlStore)) : p.url,
    model: (p.modelStore && lsAi(p.modelStore).trim()) || p.model || '',
    key: lsAi(p.keyStore)
  };
}

window.setAiProvider = function (provider) {
  setLsAi(AI_PROVIDER_STORAGE, AI_PROVIDERS[provider] && provider !== 'groq' ? provider : '');
  $id('aiTestResult').innerHTML = '';
  $id('aiModelList').innerHTML = '';
  showModelChoices([]);
  window.refreshGroqKeyStatus();
};

// Salva la chiave (se scritta) e, dove si possono scegliere, indirizzo e modello
window.saveGroqKey = function () {
  const p = AI_PROVIDERS[window.getAiProvider()];
  const key = ($id('groqKeyInput').value || '').trim();
  if (p.urlStore) {
    const url = normalizeAiUrl($id('aiBaseUrlInput').value);
    if (!/^https?:\/\/[^\s]+$/i.test(url)) { window.showToast('Inserisci un indirizzo valido (es. https://…/v1).', 'error'); return; }
    setLsAi(p.urlStore, url);
  }
  if (!key && !lsAi(p.keyStore)) { window.showToast('Inserisci una chiave valida.', 'error'); return; }
  if (p.modelStore) setLsAi(p.modelStore, ($id('aiModelInput').value || '').trim());
  if (key) setLsAi(p.keyStore, key);
  window.refreshGroqKeyStatus();
  window.showToast('Impostazioni AI salvate su questo dispositivo!', 'success');
};

window.clearGroqKey = function () {
  setLsAi(AI_PROVIDERS[window.getAiProvider()].keyStore, '');
  window.refreshGroqKeyStatus();
  window.showToast('Chiave rimossa da questo dispositivo.', 'info');
};

const AI_KEY_LINKS = {
  groq: ['https://console.groq.com/keys', 'Ottienine una gratuita →'],
  tongji: ['https://agi.tongji.edu.cn/', 'Creala su agi.tongji.edu.cn («我的 APIKey») →']
};
window.refreshGroqKeyStatus = function () {
  const input = $id('groqKeyInput'), status = $id('groqKeyStatus');
  if (!input || !status) return;
  const cfg = getAiConfig(), p = AI_PROVIDERS[cfg.provider];
  $id('aiProviderSelect').value = cfg.provider;
  $id('aiCustomFields').classList.toggle('hidden', cfg.provider === 'groq');
  $id('aiUrlRow').classList.toggle('hidden', !p.urlStore);
  $id('aiKeyLabel').innerText = cfg.provider === 'groq' ? t('🔑 La tua Groq API Key (gratuita)') : t('🔑 La tua chiave API');
  $id('aiProviderNote').innerText = cfg.provider === 'tongji'
    ? t('Indirizzo già impostato (https://agi.tongji.edu.cn/v1). Crea la tua chiave su agi.tongji.edu.cn, nella pagina «我的 APIKey», e incollala qui: resta solo su questo dispositivo, non condividerla. Funziona solo dalla rete del campus o con la VPN di Tongji. I modelli “Flash” consumano meno punti.')
    : t('Inserisci indirizzo, chiave e modello del servizio, poi premi “Elenco modelli” per vedere quelli disponibili.');
  if (p.urlStore) $id('aiBaseUrlInput').value = cfg.url;
  $id('aiModelInput').value = p.modelStore ? (lsAi(p.modelStore).trim() || p.model || '') : '';
  $id('aiModelInput').placeholder = p.model || 'gpt-4o-mini';
  input.value = '';
  const link = AI_KEY_LINKS[cfg.provider];
  if (cfg.key) {
    input.placeholder = t('•••• chiave salvata (lascia vuoto per non cambiarla)');
    status.innerHTML = `✅ ${t('Chiave configurata su questo dispositivo.')} <button onclick="window.clearGroqKey()" class="underline hover:text-apple-text">${t('Rimuovi')}</button>`;
  } else {
    input.placeholder = cfg.provider === 'groq' ? 'gsk_...' : 'sk-...';
    status.innerHTML = escHtml(t('Nessuna chiave configurata: le funzioni AI non funzioneranno finché non ne inserisci una.')) +
      (link ? ` <a href="${link[0]}" target="_blank" rel="noopener noreferrer" class="underline hover:text-apple-text">${escHtml(t(link[1]))}</a>` : '');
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
  if (!cfg.model) throw new Error('MISSING_AI_MODEL');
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
  NETWORK: 'Il servizio AI non risponde. Per il servizio di Tongji collegati alla rete del campus o alla VPN di Tongji; se lo sei già, il servizio potrebbe non accettare richieste dal browser.',
  AUTH: 'Chiave API non valida o scaduta.',
  NOT_FOUND: 'Indirizzo o modello non trovato: controlla l’indirizzo (di solito finisce con /v1) e il nome del modello.',
  RATE: 'Troppe richieste in poco tempo: aspetta un momento e riprova.',
  BAD_JSON: 'Il modello ha risposto in un formato inatteso: riprova o scegli un altro modello.'
};
function aiErrorMessage(e) {
  return t(AI_ERRORS[e && e.message] || 'Errore AI: riprova.');
}

// Scarica l'elenco dei modelli del servizio (endpoint standard /models) e lo propone nel campo "Modello"
// Pulsanti con i modelli: si vedono anche sul telefono (il menu <datalist> spesso lì non compare)
function showModelChoices(ids, note) {
  const box = $id('aiModelChoices'); if (!box) return;
  if (!ids.length) { box.innerHTML = ''; hide(box); return; }
  const cur = ($id('aiModelInput').value || '').trim();
  box.innerHTML = (note ? `<p class="model-note">${escHtml(note)}</p>` : '') + ids.map(id =>
    `<button type="button" class="assist-chip${id === cur ? ' model-on' : ''}" data-id="${escHtml(id)}" onclick="window.chooseAiModel(this.dataset.id)">${escHtml(id)}</button>`).join('');
  show(box);
}
window.chooseAiModel = function (id) {
  $id('aiModelInput').value = id;
  const p = AI_PROVIDERS[window.getAiProvider()];
  if (p.modelStore) setLsAi(p.modelStore, id);
  document.querySelectorAll('#aiModelChoices .assist-chip').forEach(b => b.classList.toggle('model-on', b.dataset.id === id));
  window.showToast(t('Modello scelto: {m}', { m: id }), 'success');
};
// Gli elenchi dei servizi compatibili OpenAI non sono tutti uguali: {data:[{id}]}, {models:[…]}, […], nomi semplici
function modelIdsFrom(data) {
  const list = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : (Array.isArray(data?.models) ? data.models : []));
  return [...new Set(list.map(m => typeof m === 'string' ? m : (m && (m.id || m.name || m.model))).filter(x => typeof x === 'string' && x.trim()))].sort();
}

window.loadAiModels = async function () {
  const btn = $id('aiModelsBtn'), out = $id('aiTestResult'), orig = btn.innerHTML;
  // usa anche indirizzo e chiave appena scritti, senza obbligare a salvare prima
  const provider = window.getAiProvider(), prov = AI_PROVIDERS[provider];
  if (prov.urlStore && $id('aiBaseUrlInput').value.trim()) setLsAi(prov.urlStore, normalizeAiUrl($id('aiBaseUrlInput').value));
  if ($id('groqKeyInput').value.trim()) setLsAi(prov.keyStore, $id('groqKeyInput').value.trim());
  const typedModel = ($id('aiModelInput').value || '').trim();
  btn.innerHTML = '<span class="loader"></span>'; btn.disabled = true;
  try {
    const { data } = await aiRequest('/models', { method: 'GET' });
    const ids = modelIdsFrom(data);
    $id('aiModelList').innerHTML = ids.map(id => `<option value="${escHtml(id)}"></option>`).join('');
    out.className = 'text-xs leading-relaxed flex-1 min-w-0 text-[#248A3D]';
    out.innerText = ids.length ? t('{n} modelli disponibili: tocca quello che vuoi usare.', { n: ids.length })
                               : t('Il servizio risponde ma non ha indicato modelli: scrivi il nome del modello a mano.');
    window.refreshGroqKeyStatus();
    // resta il modello già scritto se esiste davvero; altrimenti quello predefinito o il primo dell'elenco
    const keep = ids.includes(typedModel) ? typedModel : (ids.includes(prov.model) ? prov.model : (ids[0] || typedModel));
    $id('aiModelInput').value = keep;
    if (prov.modelStore && keep) setLsAi(prov.modelStore, keep);
    if (ids.length) showModelChoices(ids);
    else if (provider === 'tongji') showModelChoices(TONGJI_GUIDE_MODELS, t('Modelli indicati nella guida di Tongji:'));
  } catch (e) {
    out.className = 'text-xs leading-relaxed flex-1 min-w-0 text-[#D70015]';
    out.innerText = aiErrorMessage(e);
    // Tongji fuori dal campus: propongo comunque i modelli della guida, così si può sceglierne uno
    if (provider === 'tongji') showModelChoices(TONGJI_GUIDE_MODELS, t('Elenco non scaricato: questi sono i modelli indicati nella guida di Tongji.'));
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
