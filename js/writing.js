// Laboratorio Tratti (ordine dei tratti dei caratteri).
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Writing Lab ──────────────────────────────────────────────────────────────
window.openWritingLab = function (word) {
  if ($id('sec-writer').classList.contains('hidden')) {
    window.toggleSection('sec-writer', 'icon-writer');
  }
  $id('sec-writer').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $id('writerInput').value = word;
  window.renderCharacters(word);
};

window.handleWriterSearch = function () {
  const input = $id('writerInput').value.trim().toLowerCase();
  if (!input) return;
  if (/[\u4E00-\u9FA5]/.test(input)) {
    window.renderCharacters(input);
  } else {
    const pyNorm = s => s.toLowerCase().replace(/[1-4]/g, '').trim();
    const found  = window.getCombinedVocab().find(v =>
      v.it.toLowerCase() === input ||
      (v.en && v.en.toLowerCase() === input) ||
      pyNorm(v.py) === pyNorm(input)
    );
    if (found) {
      $id('writerInput').value = found.zh;
      window.renderCharacters(found.zh);
    } else {
      $id('writer-error').innerText = t('Parola non trovata nel vocabolario.');
      show($id('writer-error'));
      $id('writer-container').innerHTML = '';
      $id('writer-info').innerHTML = '';
    }
  }
};

window.renderCharacters = function (inputWord) {
  hide($id('writer-error'));
  const container = $id('writer-container');
  container.innerHTML = '';
  $id('writer-info').innerHTML = '';
  window.activeWriters = [];

  const found = window.getCombinedVocab().find(v => v.zh === inputWord);
  if (found) {
    $id('writer-info').innerHTML =
      `<span class="text-3xl font-extrabold tracking-tight text-apple-text" lang="zh-CN">${escHtml(found.zh)}</span> ` +
      `<span class="text-apple-blue font-mono font-bold mx-3">${escHtml(found.py)}</span> ` +
      `<span class="text-apple-textsec font-medium">${escHtml(getNativeString(found))}</span>`;
  }

  const chars = inputWord.replace(/[^\u4E00-\u9FA5]/g, '').split('');
  if (!chars.length) return;

  chars.forEach((char, idx) => {
    const div = document.createElement('div');
    div.id = 'hanzi-char-' + idx;
    div.className = 'keep-light w-32 h-32 md:w-40 md:h-40 border border-gray-300 rounded-2xl relative bg-white/80 shadow-sm flex items-center justify-center';
    div.setAttribute('role', 'img'); div.setAttribute('aria-label', t('Tratti del carattere {c}', { c: char }));
    container.appendChild(div);
    window.activeWriters.push(HanziWriter.create(div.id, char, {
      width: 140, height: 140, padding: 10, showOutline: true,
      strokeAnimationSpeed: 1.5, delayBetweenStrokes: 100, renderer: 'canvas',
      strokeColor: '#1D1D1F', outlineColor: '#E5E7EB', drawingColor: '#007AFF'
    }));
  });
};

window.animateWriters = function () { window.activeWriters.forEach(w => { w.hideCharacter(); w.animateCharacter(); }); };
window.quizWriters    = function () { window.activeWriters.forEach(w => w.quiz()); };
