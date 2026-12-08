// Statistiche.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Stats ────────────────────────────────────────────────────────────────────
window.showWordList = function (type) {
  const container = $id('wordListsContainer'); if (!container) return;
  const list = window.getCombinedVocab().filter(v => wordStatus(wkey(v)) === type);
  if (!list.length) { container.innerHTML = '<span class="italic text-apple-textsec text-center block w-full py-4">' + t('Nessuna parola.') + '</span>'; return; }
  container.innerHTML = '<ul class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">'
    + list.map(v =>
        `<li class="flex items-center gap-3 bg-white/50 p-2 rounded-xl border border-white/60">
          <span class="text-xl font-bold text-apple-text w-16 truncate text-center" title="${escHtml(v.zh)}" lang="zh-CN">${escHtml(v.zh)}</span>
          <span class="text-sm font-medium text-apple-textsec truncate" title="${escHtml(getNativeString(v))}">${escHtml(getNativeString(v))}</span>
        </li>`
      ).join('')
    + '</ul>';
};

window.renderStats = function () {
  if (!window.currentUser) return;
  window.calculateWordStats();
  renderTongjiProgress();

  // Overview numbers
  let megaTotal = 0, megaCorrect = 0;
  window.megaQuizHistoryData.forEach(q => { megaTotal += q.total; megaCorrect += q.correct; });
  const successRate = megaTotal === 0 ? 0 : Math.round((megaCorrect / megaTotal) * 100);
  const overview = $id('statsOverview');
  if (overview) {
    overview.innerHTML = [
      { label: 'Vocaboli',        value: window.getCombinedVocab().length, color: 'text-apple-blue' },
      { label: 'Quiz Completati', value: window.quizHistoryData.length,   color: 'text-apple-blue' },
      { label: 'Successo MegaQuiz', value: successRate + '%', color: 'text-[#34C759]' }
    ].map(({ label, value, color }) =>
      `<div class="bg-white/40 p-6 rounded-3xl border border-white/60 text-center">
        <p class="text-apple-textsec text-xs font-semibold uppercase tracking-wider mb-2">${t(label)}</p>
        <p class="text-5xl font-extrabold ${color} tracking-tight">${value}</p>
      </div>`
    ).join('');
  }

  // Lesson progress
  const lessonStats = {};
  window.getCombinedVocab().forEach(v => {
    const key = v.lesson || 'custom';
    if (!lessonStats[key]) lessonStats[key] = { total: 0, known: 0, learning: 0, new: 0, wordsKnown: [], wordsLearning: [], wordsNew: [] };
    const s = lessonStats[key];
    s.total++;
    const k = wkey(v), st = wordStatus(k);
    if (st === 'known')         { s.known++;    s.wordsKnown.push(k); }
    else if (st === 'learning') { s.learning++; s.wordsLearning.push(k); }
    else                        { s.new++;      s.wordsNew.push(k); }
  });

  const sortedKeys = Object.keys(lessonStats).sort((a, b) =>
    a === 'custom' ? 1 : b === 'custom' ? -1 : parseInt(a) - parseInt(b)
  );

  const progressContainer = $id('lessonProgressContainer');
  if (progressContainer) {
    progressContainer.innerHTML = sortedKeys.map(key => {
      const ls  = lessonStats[key];
      const pct = Math.round((ls.known / ls.total) * 100);
      const lbl = key === 'custom' ? t('Cloud Personale')
        : course().hasLessons ? `${t('Lezione {n}', { n: key })} · ${(tongjiLesson(parseInt(key)) || {}).zh || ''}` : t('Lezione {n}', { n: key });
      return `<div class="mb-4 border border-white/60 rounded-2xl overflow-hidden bg-white/40">
        <div class="p-4 cursor-pointer flex justify-between items-center hover:bg-white/60 transition" role="button" tabindex="0" onclick="document.getElementById('les-det-${key}').classList.toggle('hidden')" onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.click(); }">
          <span class="font-bold text-apple-text text-base">${lbl}</span>
          <span class="text-apple-text font-semibold text-xs border border-gray-200/50 bg-white/80 px-2.5 py-1 rounded-full shadow-sm">${ls.known}/${ls.total} (${pct}%)</span>
        </div>
        <div class="w-full bg-gray-200/50 h-1.5"><div class="bg-[#34C759] h-1.5 rounded-r-full" style="width:${pct}%"></div></div>
        <div id="les-det-${key}" class="hidden p-5 bg-white/50 text-sm border-t border-white/60 backdrop-blur-md">
          <p class="text-[#34C759] mb-3 leading-relaxed font-medium"><strong>🟢 (${ls.known}):</strong> ${ls.wordsKnown.join(', ')}</p>
          <p class="text-[#FF3B30] mb-3 leading-relaxed font-medium"><strong>🔴 (${ls.learning}):</strong> ${ls.wordsLearning.join(', ')}</p>
          <p class="text-apple-textsec leading-relaxed font-medium"><strong>⚪ (${ls.new}):</strong> ${ls.wordsNew.join(', ')}</p>
        </div>
      </div>`;
    }).join('');
  }

  // History panels
  // Etichetta del Mega-Quiz salvata in italiano (es. "Completamento (Buchi) · L1–4"): si traduce la parte prima di " · "
  const mqHistoryLabel = c => {
    if (!c || c === 'all') return t('Tutti (Mix)');
    const [head, ...rest] = c.split(' · ');
    return [head === 'all' ? t('Tutti (Mix)') : t(head), ...rest].join(' · ');
  };
  const renderHist = (data, elId, isMega) => {
    const el = $id(elId); if (!el) return;
    if (!data.length) { el.innerHTML = '<p class="text-apple-textsec italic text-sm text-center py-4">' + t('Nessun quiz.') + '</p>'; return; }
    el.innerHTML = data.map(q => {
      const dateStr = new Date(q.timestamp).toLocaleString();
      if (isMega) {
        return `<div class="bg-white/50 p-4 rounded-2xl shadow-sm border border-white/60 flex justify-between items-center mb-3">
          <div>
            <p class="font-bold text-apple-text text-base">${dateStr}</p>
            <p class="text-xs text-apple-textsec mt-1 font-medium uppercase tracking-wide">${escHtml(mqHistoryLabel(q.category))}</p>
          </div>
          <span class="bg-apple-blue text-white font-bold text-sm px-4 py-2 rounded-xl shadow-sm">${q.correct}/${q.total}</span>
        </div>`;
      } else {
        const cw = (q.quizzedWords || []).filter(w => !(q.mistakes || []).includes(w));
        return `<div class="bg-white/50 p-4 rounded-2xl shadow-sm border border-white/60 flex flex-col justify-between gap-2 mb-3">
          <div class="flex justify-between border-b border-gray-200/50 pb-3 mb-2 items-center">
            <p class="font-bold text-apple-text text-base">${dateStr}</p>
            <span class="bg-white border border-gray-200 text-apple-text font-bold text-xs px-3 py-1.5 rounded-full shadow-sm">${q.correct}/${q.total}</span>
          </div>
          <div class="text-sm space-y-2">
            <p class="text-[#34C759] truncate font-medium"><strong>✅</strong> ${cw.length ? cw.join(', ') : '-'}</p>
            <p class="text-[#FF3B30] truncate font-medium"><strong>❌</strong> ${q.mistakes?.length ? q.mistakes.join(', ') : '-'}</p>
          </div>
        </div>`;
      }
    }).join('');
  };
  renderHist(window.quizHistoryData,      'quizHistoryList',    false);
  renderHist(window.megaQuizHistoryData,  'grammarHistoryList', true);
};
