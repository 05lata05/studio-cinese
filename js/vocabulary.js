// Ordinamento, filtri, aggiornamento dell'interfaccia, tabella vocaboli, vocaboli personali, contenuto delle carte.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Sorting ──────────────────────────────────────────────────────────────────
function getSortedData(data, sortMode) {
  const sorted = [...data];
  if (sortMode === 'alpha') {
    sorted.sort((a, b) => getNativeString(a).localeCompare(getNativeString(b)));
  } else if (sortMode === 'lesson') {
    sorted.sort((a, b) => {
      const la = a.lesson === 'custom' ? 999 : (a.lesson || 998);
      const lb = b.lesson === 'custom' ? 999 : (b.lesson || 998);
      return la - lb;
    });
  } else {
    sorted.sort((a, b) => {
      const cmp = (a.cat || '').localeCompare(b.cat || '');
      return cmp !== 0 ? cmp : getNativeString(a).localeCompare(getNativeString(b));
    });
  }
  return sorted;
}

// ─── Filters ──────────────────────────────────────────────────────────────────
window.updateCategoryFilter = function () {
  const categories = [...new Set(window.getCombinedVocab().map(i => i.cat))].sort((a, b) => a.localeCompare(b));
  const html = `<option value="all">${t('Tutte')}</option>` + categories.map(cat => `<option value="${escHtml(cat)}">${escHtml(t(cat))}</option>`).join('');
  ['fcCategoryFilter', 'quizCategory'].forEach(id => {
    const sel = $id(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = html;
    if (prev) sel.value = prev;
  });
};

window.updateLessonFilters = function () {
  const vocab = window.getCombinedVocab();
  const numericLessons = [...new Set(vocab.filter(i => typeof i.lesson === 'number').map(i => i.lesson))].sort((a, b) => a - b);
  const hasCustom = vocab.some(i => i.lesson === 'custom');
  let html = `<option value="all">${t('Tutte le Lezioni')}</option>`;
  if (course().hasLessons) html += `<option value="upto">${t('Lezioni 1–{n} (fino all’attuale)', { n: curLesson() })}</option>`;
  numericLessons.forEach(l => { html += `<option value="${l}">${t('Lezione {n}', { n: l })}</option>`; });
  if (hasCustom) html += '<option value="custom">Cloud</option>';

  ['fcLessonFilter', 'tableLessonFilter'].forEach(id => {
    const sel = $id(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = html;
    if (prev && sel.querySelector(`option[value="${prev}"]`)) sel.value = prev;
  });

  const qCbContainer = $id('quizLessonCheckboxes');
  if (!qCbContainer) return;
  // Mantiene la selezione dell'utente; al cambio di corso (o di lezione attuale) torna a quella predefinita
  const prevChecked = qCbContainer.dataset.course === window.currentCourse
    ? new Set(Array.from(qCbContainer.querySelectorAll('.quiz-les-cb:checked')).map(c => c.value)) : null;
  const isChecked = v => prevChecked ? prevChecked.has(String(v)) : (!course().hasLessons || v === 'custom' || v <= curLesson());
  const cbLabel = (v, text) => `<label class="inline-flex items-center bg-white border border-gray-200 text-apple-text px-3.5 py-2 rounded-xl cursor-pointer hover:bg-gray-50 text-xs transition shadow-sm font-medium"><input type="checkbox" value="${v}" class="quiz-les-cb mr-2 accent-apple-blue w-4 h-4" onchange="window.checkQuizLessonAll()" ${isChecked(v) ? 'checked' : ''}> ${text}</label>`;
  let qHtml = `<label class="inline-flex items-center bg-apple-blue text-white font-semibold px-3.5 py-2 rounded-xl cursor-pointer text-xs transition shadow-sm"><input type="checkbox" value="all" id="quizLesAll" onchange="window.toggleAllQuizLessons(this)" class="mr-2 accent-white w-4 h-4"> ${t('Tutte')}</label>`;
  numericLessons.forEach(l => { qHtml += cbLabel(l, 'L' + l); });
  if (hasCustom) qHtml += cbLabel('custom', 'Cloud');
  qCbContainer.innerHTML = qHtml;
  qCbContainer.dataset.course = window.currentCourse;
  window.checkQuizLessonAll();
};

window.toggleAllQuizLessons = function (cb) {
  document.querySelectorAll('.quiz-les-cb').forEach(el => { el.checked = cb.checked; });
};

// Selezione rapida delle lezioni per il Memory Flashcard
window.fcQuickRange = function (mode) {
  const cur = curLesson();
  document.querySelectorAll('.quiz-les-cb').forEach(cb => {
    const l = parseInt(cb.value);
    cb.checked = mode === 'all' ? true : mode === 'current' ? l === cur : (cb.value === 'custom' || l <= cur);
  });
  window.checkQuizLessonAll();
};

window.checkQuizLessonAll = function () {
  const allCb = $id('quizLesAll');
  if (allCb) allCb.checked = Array.from(document.querySelectorAll('.quiz-les-cb')).every(c => c.checked);
};

// ─── refreshUI ────────────────────────────────────────────────────────────────
// Le sezioni chiuse non vengono ridisegnate: lo fanno quando le apri (molto più veloce sul telefono)
const SECTION_RENDERERS = {
  'sec-table': () => window.renderTable(true),
  'sec-flash': () => window.renderFlashcards(null, true),
  'sec-stats': () => window.renderStats()
};
window.dirtySections = new Set(Object.keys(SECTION_RENDERERS));
function renderIfOpen(secId) {
  const sec = $id(secId);
  if (sec && !sec.classList.contains('hidden')) { window.dirtySections.delete(secId); SECTION_RENDERERS[secId](); }
  else window.dirtySections.add(secId);
}
window.onSectionOpened = function (secId) {
  if (window.dirtySections.has(secId) && window.currentUser) { window.dirtySections.delete(secId); SECTION_RENDERERS[secId](); }
};

window.refreshUI = function () {
  if (!window.currentUser) {
    hide($id('sec-stats'));
    return;
  }
  try {
    window.calculateWordStats();
    window.updateCategoryFilter();
    window.updateLessonFilters();
    Object.keys(SECTION_RENDERERS).forEach(renderIfOpen);
    if (course().hasLessons) window.renderLessonsSection();
    window.renderGoalBar();
    renderMistakesBtn();
    renderDictSetup();
    updateAiVocabLabel();
    const counter = $id('vocabCounter');
    if (counter) counter.innerText = window.getCombinedVocab().length;
  } catch (e) { console.error(e); }
};

// Attributo lang per i testi cinesi: i lettori di schermo li pronunciano con la voce giusta
const zhLang = s => /[㐀-鿿]/.test(String(s)) ? ' lang="zh-CN"' : '';
const STATUS_LABEL = { known: 'imparata', learning: 'da ripassare', new: 'nuova' };
const stLbl = st => t(STATUS_LABEL[st]);

// ─── Vocab table ──────────────────────────────────────────────────────────────
const TABLE_PAGE = 150;
window.tableShown = TABLE_PAGE;
window.showMoreTable = function () { window.tableShown += TABLE_PAGE; window.renderTable(true); };

window.renderTable = function (keep = false) {
  const tbody = $id('vocabTableBody'); if (!tbody) return;
  if (!keep) window.tableShown = TABLE_PAGE;
  const sortMode     = getVal('tableSortMode', 'cat');
  const lessonFilter = getVal('tableLessonFilter', 'all');
  const searchTerm   = getVal('tableSearchInput', '').toLowerCase().trim();

  const vocab = window.getCombinedVocab().filter(v => lessonMatches(v, lessonFilter));
  let sorted = getSortedData(vocab, sortMode);
  if (searchTerm) {
    sorted = sorted.filter(v =>
      v.zh.toLowerCase().includes(searchTerm) ||
      v.py.toLowerCase().includes(searchTerm) ||
      getNativeString(v).toLowerCase().includes(searchTerm)
    );
  }
  const total = sorted.length;
  sorted = sorted.slice(0, window.tableShown);

  let html = '';
  let currentCategory = '';
  let currentLesson   = '';

  sorted.forEach(item => {
    if (sortMode === 'cat' && !searchTerm && item.cat !== currentCategory) {
      html += `<tr class="bg-white/40"><td colspan="4" class="py-3 px-6 text-xs font-bold text-apple-textsec uppercase tracking-widest border-b border-white/40">${escHtml(t(item.cat))}</td></tr>`;
      currentCategory = item.cat;
    } else if (sortMode === 'lesson' && !searchTerm && item.lesson !== currentLesson) {
      const lName = item.lesson === 'custom' ? 'Cloud' : t('Lezione {n}', { n: item.lesson });
      html += `<tr class="bg-white/40"><td colspan="4" class="py-3 px-6 text-xs font-bold text-apple-textsec uppercase tracking-widest border-b border-white/40">${lName}</td></tr>`;
      currentLesson = item.lesson;
    }

    const safeZh = escAttr(item.zh);
    const zh = escHtml(item.zh);
    const st = wordStatus(wkey(item));
    const statusClass = st === 'known' ? 'bg-[#34C759]' : st === 'learning' ? 'bg-[#FF3B30]' : 'bg-gray-300';
    const statusDot = `<button onclick="window.toggleWordStatus('${escAttr(wkey(item))}')" aria-label="${t('{zh}: {st}. Cambia stato', { zh, st: stLbl(st) })}" title="${t('Stato: {st}', { st: stLbl(st) })}" class="w-4 h-4 rounded-full ${statusClass} shadow-sm border border-white hover:scale-110 transition"></button>`;
    const supBadge = item.sup ? ` <span class="text-[10px] font-bold text-apple-textsec bg-white/70 border border-gray-200 rounded-full px-1.5 py-0.5 align-middle" title="${t('Parola supplementare')}" lang="zh-CN">补充</span>` : '';
    const deletBtn = item.lesson === 'custom'
      ? `<button onclick="window.promptDeleteCustomWord('${safeZh}')" class="text-sm border border-red-200 text-red-500 bg-red-50 hover:bg-red-100 rounded-full p-2.5 ml-1 transition shadow-sm" title="${t('Elimina')}" aria-label="${t('Elimina {zh}', { zh })}">🗑️</button>`
      : '';

    html += `<tr class="hover:bg-white/60 transition duration-150 ${item.lesson === 'custom' ? 'bg-white/30' : ''}">
      <td class="py-4 px-6 text-center border-b border-white/20">${statusDot}</td>
      <td class="py-4 px-6 text-sm font-semibold border-b border-white/20">${escHtml(getNativeString(item))}${supBadge}</td>
      <td class="py-4 px-6 text-2xl font-bold flex items-center gap-3 border-b border-white/20">
        <span lang="zh-CN">${zh}</span>
        <button onclick="window.playAudio('${safeZh}')" class="text-sm bg-white border border-gray-200 text-apple-text hover:bg-gray-50 rounded-full p-2.5 transition ml-2 shadow-sm" title="${t('Ascolta')}" aria-label="${t('Ascolta {zh}', { zh })}">🔊</button>
        <button onclick="window.openWritingLab('${safeZh}')" class="text-sm bg-white border border-gray-200 text-apple-text hover:bg-gray-50 rounded-full p-2.5 transition ml-1 shadow-sm" title="${t('Tratti')}" aria-label="${t('Tratti di {zh}', { zh })}">✍️</button>
        ${deletBtn}
      </td>
      <td class="py-4 px-6 font-mono text-base font-medium text-apple-textsec border-b border-white/20">${escHtml(item.py)}</td>
    </tr>`;
  });
  if (total > sorted.length) {
    html += `<tr><td colspan="4" class="py-5 text-center"><button onclick="window.showMoreTable()" class="bg-white/80 hover:bg-white text-apple-text border border-gray-200 font-semibold py-3 px-6 rounded-xl shadow-sm transition">${t('Mostra altre {a} (ne restano {b})', { a: Math.min(TABLE_PAGE, total - sorted.length), b: total - sorted.length })}</button></td></tr>`;
  }
  tbody.innerHTML = html;
};

// ─── Custom word CRUD ─────────────────────────────────────────────────────────
window.promptDeleteCustomWord = function (id) {
  window.wordToDeleteId = id;
  $id('deleteModal').style.display = 'flex';
};

window.closeDeleteModal = function () {
  window.wordToDeleteId = null;
  $id('deleteModal').style.display = 'none';
};

window.executeDeleteCustomWord = function () {
  if (!window.wordToDeleteId) return;
  const id = window.wordToDeleteId;
  window.closeDeleteModal();
  window.customVocabData = window.customVocabData.filter(v => v.zh !== id);
  window.saveToLocal(); window.refreshUI();
  window.showToast('Eliminato!', 'success');
};


window.autoFillManualWord = async function () {
  const zh = $id('manZh').value.trim();
  if (!zh) { window.showToast('Inserisci prima il carattere cinese!', 'error'); return; }
  const btn = $id('manAiBtn');
  btn.innerHTML = '⏳'; btn.disabled = true;
  try {
    const result = await window.fetchAIPost(
      `Given the Chinese word "${zh}", return ONLY a JSON object with these fields: "py" (pinyin with tone marks), "it" (Italian translation, concise), "en" (English translation, concise), "cat" (one of: Pronomi Personali, Verbi d'Azione e Stato, Sostantivi Vari, Aggettivi, Classificatori, Avverbi, Numeri, Espressioni Comuni, Nuovi Vocaboli).`
    );
    if (result.py) $id('manPy').value = result.py;
    if (result.it) $id('manIt').value = result.it;
    if (result.en) $id('manEn').value = result.en;
    if (result.cat) $id('manCat').value = result.cat;
    window.showToast('Campi compilati!', 'success');
  } catch (e) {
    window.showToast(aiErrorMessage(e), 'error');
  } finally {
    btn.innerHTML = '✨ Auto-compila'; btn.disabled = false;
  }
};

window.saveManualWord = function () {
  const zh = $id('manZh').value.trim();
  const py = $id('manPy').value.trim();
  const it = $id('manIt').value.trim();
  const en = $id('manEn').value.trim();
  if (!zh || !py || (!it && !en)) { window.showToast('Compila Cinese, Pinyin e almeno un significato (italiano o inglese)!', 'error'); return; }
  window.customVocabData.push({ zh, py, it: it || en, en: en || it, cat: $id('manCat').value, lesson: 'custom', createdAt: Date.now() });
  window.saveToLocal(); window.refreshUI();
  ['manZh', 'manPy', 'manIt', 'manEn'].forEach(id => { $id(id).value = ''; });
  window.showToast('Salvato nel dispositivo!', 'success');
};

// ─── Card content HTML ────────────────────────────────────────────────────────
function getCardContentHTML(item, mode, isFront, isQuiz = false) {
  const colorPrimary   = isFront ? 'text-apple-text'    : 'text-white';
  const colorSecondary = isFront ? 'text-apple-textsec' : 'text-blue-100';
  const nativeVal = escHtml(getNativeString(item));
  const zh = `<span lang="zh-CN">${escHtml(item.zh)}</span>`, py = escHtml(item.py);

  // Dynamic class sizes for native text
  let natClass = isQuiz ? 'text-3xl font-bold tracking-tight' : 'text-xl font-bold tracking-tight';
  if (nativeVal.length > 25)      natClass = isQuiz ? 'text-xl font-bold' : 'text-sm font-bold leading-tight';
  else if (nativeVal.length > 15) natClass = isQuiz ? 'text-2xl font-bold' : 'text-base font-bold leading-tight';

  // Dynamic class sizes for Chinese text
  const zhLen = item.zh ? item.zh.length : 0;
  let zhClass = isQuiz ? 'text-6xl font-extrabold' : 'text-5xl font-extrabold';
  if (zhLen > 8)      zhClass = isQuiz ? 'text-3xl font-bold' : 'text-xl font-bold';
  else if (zhLen > 5) zhClass = isQuiz ? 'text-4xl font-bold' : 'text-2xl font-bold';

  const pyClass = isQuiz ? 'text-2xl' : 'text-lg';

  switch (mode) {
    case 'zh':
      return `<span class="${zhClass} leading-tight ${colorPrimary} py-2 w-full" style="word-break:break-all">${zh}</span>`;
    case 'py':
      return `<span class="${pyClass} font-mono font-medium ${colorSecondary} py-2 w-full break-words">${py}</span>`;
    case 'nat':
      return `<span class="${natClass} leading-tight ${colorPrimary} break-words px-2 w-full text-center py-2">${nativeVal}</span>`;
    case 'zh_py':
      return `<span class="${zhClass} mb-3 leading-tight ${colorPrimary} w-full" style="word-break:break-all">${zh}</span>`
           + `<span class="${pyClass} font-mono font-medium ${colorSecondary} w-full break-words">${py}</span>`;
    case 'nat_py':
      return `<span class="${natClass} mb-3 leading-tight ${colorPrimary} break-words px-2 w-full text-center">${nativeVal}</span>`
           + `<span class="${isQuiz ? 'text-xl' : 'text-sm'} font-mono font-medium ${colorSecondary} w-full break-words">${py}</span>`;
    case 'all':
      return `<span class="${isQuiz ? 'text-5xl' : 'text-3xl'} font-extrabold mb-2 leading-tight ${colorPrimary} w-full" style="word-break:break-all">${zh}</span>`
           + `<span class="${isQuiz ? 'text-lg' : 'text-xs'} font-mono font-medium ${colorSecondary} mb-3 w-full break-words">${py}</span>`
           + `<span class="${isQuiz ? 'text-2xl' : 'text-base'} font-bold ${colorPrimary} break-words px-2 w-full text-center">${nativeVal}</span>`;
    default:
      return `<span class="${zhClass} ${colorPrimary} w-full" style="word-break:break-all">${zh}</span>`;
  }
}
