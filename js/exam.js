// Esame orale (solo corso Tongji): le 8 parti dell'esame indicate dalla professoressa, con i punti di ognuna.
//  1 Parole da leggere (10) · 2 Brano da leggere (6) · 3 Daily Talk, le 15 espressioni delle lezioni 1-3 (30)
//  4 Domande personali (10) · 5 Esercizi misti: prezzi, numeri, telefono, pesi, posizioni (10)
//  6 Traduzione di 7 frasi del corso, soprattutto vita al campus (14) · 7 Breve presentazione (10, presunti)
//  8 Compito sul film, fuori dalla lezione (10: si prepara a casa, l'app aiuta a prendere appunti)
// Le parti orali usano il riconoscimento vocale del browser (come Pronuncia); dove non c'è, o se il telefono capisce
// male, ci si dà il voto da soli dopo aver visto la soluzione. I punti sono una STIMA per allenarsi, non il voto vero.
// I dati (risposte personali, testo della presentazione, appunti del film, punteggi) stanno nel profilo dell'account
// (profileData.exam) e si uniscono tra i dispositivi in sync.js.
// Script classico caricato da index.html dopo speak.js: usa SpeechRec, speakSyllables, compareSpeech, toneMark.

// ─── Le parti dell'esame ─────────────────────────────────────────────────────
const EXAM_PARTS = [
  { id: 1, title: 'Parole da leggere', pts: 10, what: '10 parole con i toni giusti.' },
  { id: 2, title: 'Brano da leggere', pts: 6, what: 'Un brano del libro, letto in modo scorrevole e con i toni giusti.' },
  { id: 3, title: 'Daily Talk', pts: 30, what: 'Le 15 espressioni delle lezioni 1–3.' },
  { id: 4, title: 'Domande personali', pts: 10, what: 'Rispondere in cinese su nome, nazionalità, età, ora, data, giorno della settimana e compleanno.' },
  { id: 5, title: 'Esercizi misti', pts: 10, what: 'Prezzi a voce e per iscritto, numeri e numeri di telefono, pesi e posizioni.' },
  { id: 6, title: 'Traduzione', pts: 14, what: '7 espressioni o frasi del libro; soprattutto vita al campus.' },
  { id: 7, title: 'Breve presentazione', pts: 10, what: 'Tema libero, almeno 5 frasi collegate (meglio di più). Bonus per una buona pronuncia.' },
  { id: 8, title: 'Compito sul film', pts: 10, what: 'Fuori dalla lezione: riconoscere espressioni note, raccogliere parole nuove e scrivere in inglese l’impressione e le emozioni.' }
];
const EXAM_GOOD = 80, EXAM_HALF = 50; // punteggio della pronuncia per il punto pieno / per mezzo punto

// Daily Talk: espressioni delle lezioni 1-3 (le 10 "Espressioni" dei vocaboli + le 5 dei dialoghi). Modificabili dall'app.
const EXAM_DAILY_DEFAULT = [
  ['你好！', 'nǐ hǎo!', 'Ciao! / Buongiorno!', 'Hello!'],
  ['谢谢！', 'xièxie!', 'Grazie!', 'Thank you!'],
  ['不客气！', 'bú kèqi!', 'Prego! (risposta a «grazie»)', 'You’re welcome!'],
  ['对不起！', 'duìbuqǐ!', 'Scusa! / Mi dispiace!', 'Sorry!'],
  ['没关系。', 'méi guānxi.', 'Non importa. (risposta a «scusa»)', 'It doesn’t matter.'],
  ['再见！', 'zàijiàn!', 'Arrivederci!', 'Goodbye!'],
  ['多少钱？', 'duōshao qián?', 'Quanto costa?', 'How much is it?'],
  ['我听不懂。', 'wǒ tīng bu dǒng.', 'Non capisco (quello che sento).', 'I don’t understand.'],
  ['请再说一遍。', 'qǐng zài shuō yí biàn.', 'Per favore, ripeti.', 'Please say it again.'],
  ['明白了。', 'míngbai le.', 'Ho capito.', 'I see.'],
  ['太贵了！', 'tài guì le!', 'È troppo caro!', 'Too expensive!'],
  ['便宜一点儿吧！', 'piányi yìdiǎnr ba!', 'Un po’ più economico, dai!', 'A bit cheaper, please!'],
  ['请等一会儿。', 'qǐng děng yíhuìr.', 'Aspetta un momento, per favore.', 'Please wait a moment.'],
  ['这是什么？', 'zhè shì shénme?', 'Che cos’è questo?', 'What is this?'],
  ['厕所在哪儿？', 'cèsuǒ zài nǎr?', 'Dov’è il bagno?', 'Where is the toilet?']
];

const EXAM_TOPICS = [
  { id: 'me', zh: '自我介绍', it: 'Presentarsi', starters: ['大家好！我叫……', '我是……人。', '我今年……岁。', '我在中国学习汉语。', '我喜欢……，不喜欢……。', '我的生日是……月……号。'] },
  { id: 'day', zh: '我的一天', it: 'La mia giornata', starters: ['我每天……点起床。', '上午我有……课。', '中午我在食堂吃饭。', '下午我常常去图书馆……', '晚上我……', '我……点睡觉。'] },
  { id: 'campus', zh: '我的学校', it: 'La mia università', starters: ['我们的学校很大。', '我的宿舍在……的旁边。', '图书馆在……', '食堂的饭……', '我的同学都是……', '我很喜欢我的学校，因为……'] },
  { id: 'weather', zh: '天气和季节', it: 'Il tempo e le stagioni', starters: ['今天天气……', '这儿的春天……', '夏天非常……', '我特别喜欢……天，因为……', '冬天我要买……', '我的国家……'] },
  { id: 'hobby', zh: '我的爱好', it: 'I miei passatempi', starters: ['我喜欢……', '周末我常常……', '我也喜欢喝……', '我不太喜欢……', '我想……', '你呢？'] }
];
const EXAM_COUNTRIES = ['意大利', '德国', '法国', '英国', '美国', '西班牙', '瑞士', '奥地利', '俄罗斯', '韩国', '日本', '中国'];
const EXAM_CAMPUS = /学校|学生|老师|同学|班|课|教室|图书馆|食堂|宿舍|作业|考试|大学|留学|借书|书|汉语|口语|听写|请假|上课|下课/;

let examState = null, examRec = null, examListening = false;

// ─── Dati dell'esame nel profilo ─────────────────────────────────────────────
function examData() {
  const p = window.profileData;
  if (!p.exam) p.exam = {};
  const e = p.exam;
  e.me = e.me || {}; e.best = e.best || {}; e.last = e.last || {}; e.talk = e.talk || {}; e.film = e.film || {};
  return e;
}
function saveExam() { examData().t = Date.now(); saveProfile(); }
const examDaily = () => { const d = examData().daily; return Array.isArray(d) && d.length ? d : EXAM_DAILY_DEFAULT; };

// ─── Numeri in cinese ────────────────────────────────────────────────────────
const ZH_DIG = '零一二三四五六七八九';
function intZh(n) {
  n = Math.floor(n);
  if (n === 0) return '零';
  if (n >= 10000) { const hi = Math.floor(n / 10000), lo = n % 10000; return intZh(hi) + '万' + (lo ? (lo < 1000 ? '零' : '') + intZh(lo) : ''); }
  const units = ['千', '百', '十', ''], dg = String(n).padStart(4, '0').split('').map(Number);
  let s = '', zero = false, started = false;
  dg.forEach((x, i) => {
    if (x === 0) { if (started) zero = true; return; }
    if (zero) { s += '零'; zero = false; }
    s += ZH_DIG[x] + units[i]; started = true;
  });
  return s.startsWith('一十') ? s.slice(1) : s;
}
const liangZh = s => s.replace(/^二(?=[千百万])/, '两');                    // 2000 → 两千 (si accetta anche 二千)
const numVariants = n => [...new Set([intZh(n), liangZh(intZh(n))])];
const phoneZh = digits => [...digits].map(d => d === '1' ? '幺' : ZH_DIG[+d]).join('');

function parseZhInt(s) {
  const D = { 零: 0, 〇: 0, 一: 1, 幺: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  if (!/[十百千万]/.test(s)) return +[...s].map(c => D[c]).join('');
  let total = 0, sec = 0, num = 0;
  for (const c of s) {
    if (c in D) num = D[c];
    else if (c === '万') { total += (sec + num) * 10000; sec = 0; num = 0; }
    else { sec += (num || 1) * { 十: 10, 百: 100, 千: 1000 }[c]; num = 0; }
  }
  return total + sec + num;
}
// Il riconoscimento vocale scrive spesso le cifre (23块5, 3:20, 13812345678): le riporto in caratteri cinesi
function heardToHan(s) {
  return String(s || '')
    .replace(/[¥￥]/g, '')
    .replace(/(\d{1,2})[:：](\d{2})/g, (_, h, m) => intZh(+h) + '点' + (+m ? (+m < 10 ? '零' : '') + intZh(+m) + '分' : ''))
    .replace(/\d{5,}/g, m => [...m].map(d => ZH_DIG[+d]).join(''))
    .replace(/(\d+)[.,](\d+)/g, (_, i, f) => intZh(+i) + '点' + [...f].map(d => ZH_DIG[+d]).join(''))
    .replace(/\d+/g, m => intZh(+m))
    .replace(/(^|[^十百千万零一二三四五六七八九])二(?=[块斤个点本杯位节张件瓶口])/g, '$1两');
}
const zhNumbers = s => (heardToHan(s).match(/[零〇一幺二两三四五六七八九十百千万]+/g) || []).map(parseZhInt);
// Cifre di un numero di telefono: dal testo originale (le cifre arabe restano tali, anche se divise in gruppi)
const digitsOf = s => [...String(s || '')].map(c => { if (/\d/.test(c)) return c; const i = '零一二三四五六七八九'.indexOf(c); return c === '幺' ? '1' : c === '两' ? '2' : c === '〇' ? '0' : i >= 0 ? String(i) : ''; }).join('');
// Pinyin senza toni (tollera caratteri diversi con lo stesso suono) e ricerca di una parola nel testo capito
const plainPy = s => speakSyllables(heardToHan(s)).map(x => x.base).join(' ');
const hasPy = (heard, word) => (' ' + plainPy(heard) + ' ').includes(' ' + plainPy(word) + ' ');

function parsePrice(s) {
  const h = heardToHan(String(s).replace(/,/g, '.')).replace(/\s/g, '');
  if (/^\d+(\.\d+)?$/.test(String(s).trim().replace(',', '.'))) return Math.round(parseFloat(String(s).trim().replace(',', '.')) * 10) / 10;
  let m = h.match(/([零一二两三四五六七八九十百千万]+)[块元]([零一二两三四五六七八九])?[毛角]?/);
  if (m) return parseZhInt(m[1]) + (m[2] ? parseZhInt(m[2]) / 10 : 0);
  m = h.match(/([零一二两三四五六七八九十百千万]+)点([零一二三四五六七八九])/);
  if (m) return parseZhInt(m[1]) + parseZhInt(m[2]) / 10;
  m = h.match(/^([零一二两三四五六七八九十百千万]+)$/);
  return m ? parseZhInt(m[1]) : null;
}
function priceTargets(y, j) {
  const Y = y === 2 ? '两' : intZh(y);
  if (!j) return [Y + '块', Y + '块钱', intZh(y) + '元'];
  return [Y + '块' + ZH_DIG[j], Y + '块' + (j === 2 ? '两' : ZH_DIG[j]) + '毛', intZh(y) + '元' + ZH_DIG[j] + '角'];
}
const priceShow = v => '¥ ' + v.toFixed(v % 1 ? 1 : 0).replace('.', ',');

// ─── Le domande di ogni parte ────────────────────────────────────────────────
function examRange() {
  const a = parseInt($id('examFrom').value) || 1, b = parseInt($id('examTo').value) || curLesson();
  return [Math.min(a, b), Math.max(a, b)];
}
const inExamRange = n => { const [a, b] = examRange(); return typeof n === 'number' && n >= a && n <= b; };
const lessonsInRange = () => window.TONGJI_DATA.lessons.filter(L => inExamRange(L.n));
const mean = (it, en) => (isEn() && en) ? en : (tr(it || '') || en || '');
const splitSentences = zh => (String(zh).match(/[^。！？；!?]+[。！？；!?]?/g) || []).map(s => s.replace(/^[，、\s”“"]+|[”“"\s]+$/g, '').trim()).filter(s => listenHan(s).length >= 2);

function part1Items() {
  const words = window.getCombinedVocab().filter(v => typeof v.lesson === 'number' && inExamRange(v.lesson) && /^[㐀-鿿]+$/.test(v.zh) && v.zh.length <= 4);
  const seen = new Set();
  return shuffle(words).filter(v => !seen.has(v.zh) && seen.add(v.zh)).slice(0, 10)
    .map(v => ({ kind: 'say', show: v.zh, targets: [v.zh], py: v.py, mean: getNativeString(v), key: wkey(v), pts: 1, hidePy: true }));
}

function part2Items(textOverride) {
  let text, title;
  if (textOverride) { text = textOverride; title = t('Il tuo testo'); }
  else {
    const L = shuffle(lessonsInRange().filter(L => L.reading && L.reading.zh))[0];
    if (!L) return [];
    text = L.reading.zh; title = t('Lezione {n}', { n: L.n }) + ' · ' + tr(L.reading.title || '');
  }
  const sents = splitSentences(text);
  const pts = 6 / Math.max(1, sents.length);
  return sents.map((s, i) => ({ kind: 'say', show: s, targets: [s], pts, paragraph: { text, title, i, sents } }));
}

function part3Items() {
  return shuffle([...examDaily()]).map(d => ({ kind: 'say', ask: t('Di’ in cinese:'), show: mean(d[2], d[3]), showIsMeaning: true, targets: [d[0]], py: d[1], answer: d[0], pts: 2 }));
}

function part4Items() {
  const me = examData().me, now = new Date();
  const h = now.getHours(), m = now.getMinutes(), h12 = h % 12 || 12;
  const hourZh = h12 === 2 ? '两' : intZh(h12);
  const timeModel = '现在' + hourZh + '点' + (m ? (m < 10 ? '零' : '') + intZh(m) + '分' : '') + '。';
  const mo = now.getMonth() + 1, da = now.getDate(), wd = now.getDay();
  const wdZh = wd === 0 ? '天' : ZH_DIG[wd];
  const name = (me.name || '').trim(), country = (me.country || '').trim(), age = parseInt(me.age) || 0;
  const bm = parseInt(me.bm) || 0, bd = parseInt(me.bd) || 0;
  const struct = (heard, ...words) => words.some(w => hasPy(heard, w));
  const nums = heard => zhNumbers(heard);
  const qs = [
    { q: ['你叫什么名字？', '你叫什么？'], model: '我叫' + (name || '……') + '。',
      score: hd => (struct(hd, '叫', '是') ? 0.5 : 0) + (name ? (hasPy(hd, name) ? 0.5 : 0) : (plainPy(hd).split(' ').length >= 3 ? 0.5 : 0)) },
    { q: ['你是哪国人？', '你是哪儿人？'], model: '我是' + (country || '……') + '人。',
      score: hd => (struct(hd, '人') ? 0.5 : 0) + (country ? (hasPy(hd, country) ? 0.5 : 0) : (struct(hd, '国') || plainPy(hd).split(' ').length >= 3 ? 0.5 : 0)) },
    { q: ['你今年多大？', '你多大了？', '你今年几岁？'], model: '我今年' + (age ? intZh(age) : '……') + '岁。',
      score: hd => (struct(hd, '岁') ? 0.5 : 0) + (age ? (nums(hd).includes(age) ? 0.5 : 0) : (nums(hd).length ? 0.5 : 0)) },
    { q: ['现在几点？'], model: timeModel,
      score: hd => {
        if (!struct(hd, '点')) return 0;
        const ns = nums(hd), hourOk = ns.includes(h12) || ns.includes(h);
        if (!hourOk) return 0.3;
        const rest = ns.filter(x => x !== h12 && x !== h);
        const quarter = hasPy(hd, '刻') ? (hasPy(hd, '三') ? 45 : 15) : null, half = hasPy(hd, '半') ? 30 : null;
        const said = rest.length ? rest[0] : (quarter || half || 0);
        return Math.abs(said - m) <= 5 || (m >= 55 && said === 0) ? 1 : 0.6;
      } },
    { q: ['今天几月几号？', '今天几号？'], model: '今天' + intZh(mo) + '月' + intZh(da) + '号。',
      score: hd => (struct(hd, '月', '号', '日') ? 0.4 : 0) + (nums(hd).includes(mo) ? 0.3 : 0) + (nums(hd).includes(da) ? 0.3 : 0) },
    { q: ['今天星期几？'], model: '今天星期' + wdZh + '。',
      score: hd => {
        if (!struct(hd, '星期', '礼拜')) return 0;
        const ok = wd === 0 ? (hasPy(hd, '星期天') || hasPy(hd, '星期日') || hasPy(hd, '礼拜天')) : nums(hd).includes(wd);
        return ok ? 1 : 0.4;
      } },
    { q: ['你的生日是几月几号？', '你的生日是哪天？'], model: '我的生日是' + (bm ? intZh(bm) : '……') + '月' + (bd ? intZh(bd) : '……') + '号。',
      score: hd => {
        const s = struct(hd, '月') && struct(hd, '号', '日') ? 0.4 : 0, ns = nums(hd);
        if (!bm || !bd) return s ? (ns.length >= 2 ? 1 : 0.6) : 0;
        return s + (ns.includes(bm) ? 0.3 : 0) + (ns.includes(bd) ? 0.3 : 0);
      } }
  ];
  return shuffle(qs).map(x => { const q = x.q[Math.floor(Math.random() * x.q.length)]; return { kind: 'say', ask: t('Rispondi alla domanda:'), audio: q, show: q, hideShow: true, targets: [x.model], answer: x.model, custom: x.score, pts: 10 / qs.length }; });
}

function part5Items() {
  const [, maxL] = examRange(), r = n => Math.floor(Math.random() * n);
  const price = () => { const y = 1 + r(99), j = Math.random() < 0.6 ? 1 + r(9) : 0; return { y, j, v: y + j / 10 }; };
  const items = [];
  for (let k = 0; k < 2; k++) {
    const p = price();
    items.push({ kind: 'say', ask: t('Di’ il prezzo in cinese:'), show: priceShow(p.v), big: true, targets: priceTargets(p.y, p.j), answer: priceTargets(p.y, p.j)[0], pts: 1,
      custom: hd => parsePrice(hd) === p.v ? 1 : 0 });
  }
  for (let k = 0; k < 2; k++) {
    const p = price(), spoken = priceTargets(p.y, p.j)[0];
    items.push({ kind: 'type', ask: t('Ascolta il prezzo e scrivilo (in numeri, es. 35,8, o in caratteri, es. 三十五块八):'), audio: spoken, answer: spoken, mean: priceShow(p.v), pts: 1,
      check: s => parsePrice(s) === p.v });
  }
  const nums = [r(90) + 10, 100 + r(900), 1000 + r(9000)].map(n => Math.random() < 0.4 ? n - (n % 10) : n);
  shuffle(nums).slice(0, 2).forEach(n => items.push({ kind: 'say', ask: t('Leggi il numero:'), show: n.toLocaleString('it-IT'), big: true, targets: numVariants(n), answer: numVariants(n).join(' / '), pts: 1,
    custom: hd => zhNumbers(hd).includes(n) ? 1 : 0 }));
  for (let k = 0; k < 2; k++) {
    const tel = '1' + [3, 5, 8][r(3)] + Array.from({ length: 9 }, () => r(10)).join('');
    const show = tel.slice(0, 3) + ' ' + tel.slice(3, 7) + ' ' + tel.slice(7);
    items.push({ kind: 'say', ask: t('Leggi il numero di telefono (cifra per cifra, 1 = yāo):'), show, big: true, targets: [phoneZh(tel)], answer: phoneZh(tel), pts: 1,
      custom: hd => { const d = digitsOf(hd); if (!d) return 0; let same = 0; for (let i = 0; i < tel.length; i++) if (d[i] === tel[i]) same++; return d.length === tel.length && same === tel.length ? 1 : same >= tel.length - 1 ? 0.5 : 0; } });
  }
  const fruits = [['苹果', '🍎'], ['橘子', '🍊'], ['葡萄', '🍇'], ['饺子', '🥟'], ['香蕉', '🍌']];
  const [fz, fe] = fruits[r(fruits.length)], jin = [1, 2, 3, 4, 5, 10][r(6)], halfJ = Math.random() < 0.5;
  const val = jin + (halfJ ? 0.5 : 0), J = jin === 2 ? '两' : intZh(jin);
  items.push({ kind: 'say', ask: t('Di’ in cinese quanto pesa (斤 = mezzo chilo):'), show: `${fe} ${String(val).replace('.', ',')} 斤 ${fz}`, big: true,
    targets: [J + '斤' + (halfJ ? '半' : '') + fz], answer: J + '斤' + (halfJ ? '半' : '') + fz, pts: 1,
    custom: hd => {
      const h = heardToHan(hd); const m = h.match(/([零一二两三四五六七八九十]+)(?:点([五]))?(?:公)?斤(半)?/);
      if (!m) return 0; const v = parseZhInt(m[1]) + (m[2] || m[3] ? 0.5 : 0);
      return v === val ? 1 : 0.3;
    } });
  const places = [['食堂', '🍜', 7], ['教室', '🏫', 7], ['宿舍', '🛏️', 7], ['厕所', '🚻', 7], ['学校', '🎓', 7], ['办公室', '🗄️', 9], ['图书馆', '📚', 13]].filter(p => p[2] <= maxL);
  const dirs = [['左边', 'h', 0], ['右边', 'h', 1]].concat(maxL >= 11 ? [['上边', 'v', 0], ['下边', 'v', 1]] : []);
  if (places.length >= 2 && maxL >= 7) {
    const [A, B] = shuffle([...places]).slice(0, 2), [dz, axis, first] = dirs[r(dirs.length)];
    const boxA = `<span class="exam-place exam-place-a">${A[1]} ${A[0]}</span>`, boxB = `<span class="exam-place">${B[1]} ${B[0]}</span>`;
    const pic = `<div class="exam-map exam-map-${axis}">${first === 0 ? boxA + boxB : boxB + boxA}</div>`;
    const model = A[0] + '在' + B[0] + '的' + dz + '。';
    items.push({ kind: 'say', ask: t('Dov’è {a} rispetto a {b}? Rispondi in cinese:', { a: A[0], b: B[0] }), html: pic, targets: [model], answer: model, pts: 1,
      custom: hd => (hasPy(hd, A[0]) ? 0.25 : 0) + (hasPy(hd, B[0]) ? 0.25 : 0) + (hasPy(hd, dz[0]) ? 0.5 : 0) });
  } else {
    const p = price();
    items.push({ kind: 'say', ask: t('Di’ il prezzo in cinese:'), show: priceShow(p.v), big: true, targets: priceTargets(p.y, p.j), answer: priceTargets(p.y, p.j)[0], pts: 1, custom: hd => parsePrice(hd) === p.v ? 1 : 0 });
  }
  return shuffle(items);
}

function part6Items(dir) {
  const out = [], seen = new Set();
  lessonsInRange().forEach(L => {
    const add = (zh, py, it) => {
      zh = sayText(zh).trim(); const n = listenHan(zh).length;
      if (n >= 3 && n <= 16 && it && !seen.has(zh)) { seen.add(zh); out.push({ zh, py, it: tr(it), campus: EXAM_CAMPUS.test(zh) }); }
    };
    (L.dialogue ? L.dialogue.lines : []).forEach(l => add(l[2], l[3], l[4]));
    L.grammar.forEach(g => g.ex.forEach(e => add(e[0], e[1], e[2])));
  });
  const campus = shuffle(out.filter(x => x.campus)), other = shuffle(out.filter(x => !x.campus));
  const pick = campus.slice(0, 4).concat(other).concat(campus.slice(4)).slice(0, 7);
  return shuffle(pick).map(x => dir === 'zh2it'
    ? { kind: 'self', ask: t('Traduci in italiano (a voce o a mente), poi guarda la soluzione:'), show: x.zh, zhShow: true, py: x.py, answer: x.it, pts: 2 }
    : { kind: 'say', ask: t('Traduci in cinese:'), show: x.it, showIsMeaning: true, targets: [x.zh], py: x.py, answer: x.zh, pts: 2 });
}

// ─── Sessione di una parte ───────────────────────────────────────────────────
window.startExamPart = function (id, opts = {}) {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  if (window.currentCourse !== 'tongji') return;
  if (id === 7) { openExamTalk(opts.sim); return; }
  if (id === 8) { openExamFilm(); return; }
  if (!window.pinyinPro && id !== 8) { window.showToast('L’esame ha bisogno della connessione la prima volta: riprova tra poco.', 'error'); return; }
  let items = [];
  if (id === 1) items = part1Items();
  if (id === 2) items = part2Items(opts.text);
  if (id === 3) items = part3Items();
  if (id === 4) items = part4Items();
  if (id === 5) items = part5Items();
  if (id === 6) items = part6Items($id('examDir6') ? $id('examDir6').value : 'it2zh');
  if (!items.length) { window.showToast('Nessun elemento per queste lezioni: allarga l’intervallo.', 'info'); return; }
  examState = { part: id, items, i: 0, res: [], sim: opts.sim || null };
  hide($id('examHome')); hide($id('examEnd')); hide($id('examTalk')); hide($id('examFilm')); show($id('examPlay'));
  renderExamItem();
};

function renderExamItem() {
  const st = examState, it = st.items[st.i], P = EXAM_PARTS[st.part - 1];
  st.revealed = false; st.best = null; st.typed = null;
  $id('examPlayTitle').innerText = (st.sim ? t('Simulazione') + ' · ' : '') + t('Parte {n}', { n: P.id }) + ' · ' + t(P.title);
  $id('examSkipPart').classList.toggle('hidden', !st.sim);
  $id('examCount').innerText = `${st.i + 1} / ${st.items.length}`;
  let body = '';
  if (it.paragraph) {
    body += `<p class="exam-ask">${escHtml(it.paragraph.title)} — ${t('leggi la frase evidenziata')}</p><p class="exam-para" lang="zh-CN">` +
      it.paragraph.sents.map((s, i) => `<span class="${i === it.paragraph.i ? 'exam-para-on' : (i < it.paragraph.i ? 'exam-para-done' : '')}">${escHtml(s)}</span>`).join('') + '</p>';
  } else {
    if (it.ask) body += `<p class="exam-ask">${escHtml(it.ask)}</p>`;
    if (it.html) body += it.html;
    if (it.show && !it.hideShow) body += `<p class="${it.showIsMeaning ? 'exam-mean-q' : 'exam-zh' + (it.big ? ' exam-big' : '')}" ${it.showIsMeaning ? '' : 'lang="zh-CN"'}>${escHtml(it.show)}</p>`;
    if (it.hideShow) body += `<p id="examHiddenQ" class="exam-zh hidden" lang="zh-CN">${escHtml(it.show)}</p>`;
  }
  if (it.py && (it.hidePy || it.zhShow)) body += `<p id="examPy" class="exam-py hidden">${escHtml(it.py)}</p>`;
  $id('examPrompt').innerHTML = body;
  const btns = [];
  if (it.audio) btns.push(`<button type="button" class="speak-btn speak-btn-small" onclick="window.examPlayAudio()">🔊 ${t('Ascolta')}</button>`);
  if (it.hideShow) btns.push(`<button type="button" class="speak-btn speak-btn-small" onclick="show($id('examHiddenQ'))">${t('Mostra la domanda')}</button>`);
  if (it.py && (it.hidePy || it.zhShow)) btns.push(`<button type="button" class="speak-btn speak-btn-small" onclick="show($id('examPy'))">${t('Pinyin')}</button>`);
  $id('examTools').innerHTML = btns.join('');
  const canMic = it.kind === 'say' && !!SpeechRec;
  $id('examMic').classList.toggle('hidden', !canMic);
  $id('examTypeRow').classList.toggle('hidden', it.kind !== 'type');
  if (it.kind === 'type') { $id('examTypeInput').value = ''; }
  $id('examHint').innerText = it.kind === 'type' ? '' : canMic ? t('Tocca il microfono e parla') : t('Dillo ad alta voce, poi tocca «Mostra la soluzione» e datti il voto');
  $id('examResult').innerHTML = '';
  show($id('examRevealBtn')); hide($id('examNextBtn'));
  $id('examRevealBtn').innerText = it.kind === 'type' ? t('Controlla') : t('Mostra la soluzione');
  setExamMic(false);
  if (it.audio) window.examPlayAudio(); // dentro il tocco: su iPhone l'audio parte solo così
}

window.examPlayAudio = function () { const it = examState && examState.items[examState.i]; if (it && it.audio) window.playAudio(it.audio); };

function setExamMic(on, hint) {
  examListening = on;
  const mic = $id('examMic'); mic.classList.toggle('speak-mic-on', on); mic.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (hint) $id('examHint').innerText = hint; else if (on) $id('examHint').innerText = t('Ti ascolto…');
}

// Riconoscimento vocale (una frase): cb(alternative) oppure messaggio d'errore
function examRecognize(cb, onState) {
  if (!SpeechRec) return;
  if (examListening && examRec) { try { examRec.stop(); } catch (e) { /* già fermo */ } return; }
  try { if (typeof audioPlayer !== 'undefined' && audioPlayer) audioPlayer.pause(); if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { /* niente audio */ }
  const rec = examRec = new SpeechRec();
  rec.lang = 'zh-CN'; rec.interimResults = false; rec.maxAlternatives = 5; rec.continuous = false;
  let got = false;
  rec.onresult = e => { got = true; onState(false); cb([...e.results[0]].map(a => String(a.transcript || '').trim()).filter(Boolean)); };
  rec.onerror = e => { got = true; onState(false, t(SPEAK_ERRORS[e.error] || 'Riconoscimento vocale non riuscito: riprova.')); };
  const noSpeech = SPEAK_ERRORS['no-speech'];
  rec.onend = () => { if (!got) onState(false, t(noSpeech)); };
  try { rec.start(); onState(true); } catch (e) { onState(false, t('Riconoscimento vocale non riuscito: riprova.')); }
}

window.examMicTap = function () {
  if (!examState) return;
  examRecognize(alts => scoreExamSpeech(alts), setExamMic);
};

function speechFrac(it, alts) {
  let best = { frac: 0, cmp: null, heard: alts[0] || '' };
  alts.forEach(a => {
    const cmps = it.targets.map(tg => compareSpeech(tg, heardToHan(a))).sort((x, y) => y.score - x.score);
    const cmp = cmps[0];
    let frac = it.custom ? it.custom(a) : (cmp.score >= EXAM_GOOD ? 1 : cmp.score >= EXAM_HALF ? 0.5 : 0);
    frac = Math.max(0, Math.min(1, frac));
    if (frac > best.frac || (frac === best.frac && (!best.cmp || cmp.score > best.cmp.score))) best = { frac, cmp, heard: a };
  });
  return best;
}

function scoreExamSpeech(alts) {
  const st = examState, it = st.items[st.i];
  const best = speechFrac(it, alts);
  const prev = st.res[st.i];
  if (!prev || best.frac > prev.frac) st.res[st.i] = { frac: best.frac, item: it };
  if (!prev) { recordActivity(1); if (it.key) srsRecord(it.key, best.frac >= 1); }
  const cells = best.cmp ? best.cmp.res.map(r => `<div class="speak-cell speak-${r.st}"><span class="speak-cell-zh" lang="zh-CN">${escHtml(r.t.ch)}</span><span class="speak-cell-py">${escHtml(toneMark(r.t))}</span></div>`).join('') : '';
  const showCells = !it.custom && cells;
  $id('examResult').innerHTML = `
    <div class="speak-verdict ${best.frac >= 1 ? 'speak-good' : 'speak-bad'}"><span class="speak-score">${fmtPts(best.frac * it.pts)} / ${fmtPts(it.pts)}</span> ${best.frac >= 1 ? t('👍 Bene!') : best.frac > 0 ? t('Quasi: guarda la soluzione e riprova.') : t('Non ci siamo ancora: guarda la soluzione e riprova.')}</div>
    ${showCells ? `<div class="speak-cells">${cells}</div>` : ''}
    <p class="speak-heard">${t('Il telefono ha capito:')} <span lang="zh-CN">${escHtml(best.heard || '—')}</span></p>
    ${solutionHtml(it)}${selfHtml()}`;
  st.revealed = true;
  hide($id('examRevealBtn')); show($id('examNextBtn'));
  setExamMic(false, t('Puoi riprovare con il microfono o correggere il voto qui sotto'));
  $id('examNextBtn').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

const fmtPts = v => (Math.round(v * 10) / 10).toLocaleString(isEn() ? 'en' : 'it-IT');
function solutionHtml(it) {
  const zh = it.answer || (it.targets && it.targets[0]) || '';
  const py = it.zhShow ? '' : (it.py || (zh && !/……/.test(zh) ? answerPinyin(zh) : '') || '');
  const audioBtn = zh && /[㐀-鿿]/.test(zh) && !it.zhShow ? `<button type="button" class="speak-btn speak-btn-small" onclick="window.playAudio(${escHtml(JSON.stringify(zh))})">🔊</button>` : '';
  return `<div class="exam-solution"><p class="exam-sol-label">${t('Soluzione')}</p>
    <p class="${it.zhShow ? 'exam-sol-mean' : 'exam-sol-zh'}" ${it.zhShow ? '' : 'lang="zh-CN"'}>${escHtml(zh)} ${audioBtn}</p>
    ${py ? `<p class="exam-py">${escHtml(py)}</p>` : ''}
    ${!it.zhShow && it.mean ? `<p class="exam-sol-mean">${escHtml(it.mean)}</p>` : ''}</div>`;
}
const selfHtml = () => `<div class="exam-self"><span>${t('Il tuo voto:')}</span>
  <button type="button" onclick="window.examSelf(1)">✓ ${t('Giusto')}</button>
  <button type="button" onclick="window.examSelf(0.5)">≈ ${t('Quasi')}</button>
  <button type="button" onclick="window.examSelf(0)">✗ ${t('Sbagliato')}</button></div>`;

window.examReveal = function () {
  const st = examState; if (!st) return;
  const it = st.items[st.i];
  if (it.kind === 'type') {
    const v = $id('examTypeInput').value.trim(); if (!v) { $id('examTypeInput').focus(); return; }
    const ok = it.check(v);
    if (!st.res[st.i]) recordActivity(1);
    st.res[st.i] = { frac: ok ? 1 : 0, item: it };
    $id('examResult').innerHTML = `<div class="speak-verdict ${ok ? 'speak-good' : 'speak-bad'}"><span class="speak-score">${fmtPts(ok ? it.pts : 0)} / ${fmtPts(it.pts)}</span> ${ok ? t('✓ Giusto!') : t('✗ Sbagliato')}</div>${solutionHtml(it)}`;
  } else {
    if (it.hideShow) show($id('examHiddenQ'));
    $id('examResult').innerHTML = solutionHtml(it) + selfHtml();
  }
  st.revealed = true;
  hide($id('examRevealBtn')); show($id('examNextBtn'));
  $id('examNextBtn').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};

window.examSelf = function (frac) {
  const st = examState; if (!st) return;
  const it = st.items[st.i];
  if (!st.res[st.i]) { recordActivity(1); if (it.key) srsRecord(it.key, frac >= 1); }
  st.res[st.i] = { frac, item: it, self: true };
  document.querySelectorAll('#examResult .exam-self button').forEach((b, k) => b.classList.toggle('exam-self-on', [1, 0.5, 0][k] === frac));
};

window.examNext = function () {
  const st = examState; if (!st) return;
  if (examRec && examListening) { try { examRec.abort(); } catch (e) { /* già fermo */ } }
  if (!st.res[st.i]) st.res[st.i] = { frac: 0, item: st.items[st.i], skipped: true };
  if (st.i + 1 < st.items.length) { st.i++; renderExamItem(); return; }
  finishExamPart(st.part, st.res.reduce((s, r) => s + (r ? r.frac * r.item.pts : 0), 0), st.res, st.sim);
};

window.endExam = function () {
  if (examRec && examListening) { try { examRec.abort(); } catch (e) { /* già fermo */ } }
  examState = null; examSim = null;
  hide($id('examPlay')); hide($id('examTalk')); hide($id('examFilm')); hide($id('examEnd')); show($id('examHome'));
  renderExamHome();
};

function finishExamPart(part, points, res, sim) {
  examState = null;
  const P = EXAM_PARTS[part - 1], e = examData();
  points = Math.round(Math.min(P.pts, points) * 10) / 10;
  e.last[part] = points; e.best[part] = Math.max(e.best[part] || 0, points);
  saveExam();
  const answered = (res || []).filter(r => r && !r.skipped);
  if (answered.length) {
    window.megaQuizHistoryData.unshift({ timestamp: Date.now(), total: answered.length, correct: answered.filter(r => r.frac >= 1).length, category: 'Esame · ' + t('Parte {n}', { n: part }) });
    window.saveToLocal(); window.refreshUI();
  }
  if (sim) { sim.scores[part] = points; nextSimPart(); return; }
  const wrong = (res || []).filter(r => r && r.frac < 1 && r.item.answer);
  hide($id('examPlay')); hide($id('examTalk'));
  $id('examEnd').innerHTML = `
    <p class="speak-end-score">${t('Parte {n}', { n: part })} · ${escHtml(t(P.title))}: ${fmtPts(points)} / ${P.pts}</p>
    ${wrong.length ? `<p class="speak-end-hard">${t('Da ripassare:')} <span lang="zh-CN">${wrong.map(r => escHtml(r.item.answer)).join('　')}</span></p>` : ''}
    <p class="exam-note">${t('È una stima per allenarti: il voto vero lo dà la professoressa.')}</p>
    <div class="speak-end-btns">
      <button type="button" class="speak-btn speak-btn-primary" onclick="window.startExamPart(${part})">🔁 ${t('Rifai questa parte')}</button>
      <button type="button" class="speak-btn" onclick="window.endExam()">${t('Torna all’esame')}</button>
    </div>`;
  show($id('examEnd'));
}

// ─── Simulazione (parti 1-7, si possono escludere o saltare) ─────────────────
// Le parti da fare si scelgono nella pagina dell'esame (salvate nel profilo); durante la simulazione
// "⏭️ Salta parte" passa alla successiva. Il totale conta solo le parti fatte.
let examSim = null;
const SIM_PARTS = [1, 2, 3, 4, 5, 6, 7];
const simChosen = () => { const c = examData().simParts; return Array.isArray(c) ? SIM_PARTS.filter(p => c.includes(p)) : SIM_PARTS; };
window.toggleSimPart = function (p, on) {
  const set = new Set(simChosen());
  if (on) set.add(p); else set.delete(p);
  examData().simParts = SIM_PARTS.filter(x => set.has(x)); saveExam(); renderSimInfo();
};
function renderSimInfo() {
  const chosen = simChosen(), max = chosen.reduce((s, p) => s + EXAM_PARTS[p - 1].pts, 0);
  const btn = $id('examSimBtn'); if (!btn) return;
  document.querySelectorAll('#examSimPicks input').forEach((el, k) => { el.checked = chosen.includes(SIM_PARTS[k]); });
  btn.innerText = chosen.length === 7 ? t('🎓 Simulazione completa (parti 1–7)') : t('🎓 Simulazione: parti {list}', { list: chosen.join(', ') || '—' });
  btn.disabled = !chosen.length;
  $id('examSimMax').innerText = chosen.length ? t('{n} parti · {p} punti', { n: chosen.length, p: max }) : t('Scegli almeno una parte.');
}
window.startExamSim = function () {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return; }
  const order = simChosen();
  if (!order.length) { window.showToast('Scegli almeno una parte.', 'info'); return; }
  examSim = { order, k: -1, scores: {}, skipped: [] };
  nextSimPart();
};
window.skipExamPart = function () {
  const sim = examSim; if (!sim) return;
  if (examRec && examListening) { try { examRec.abort(); } catch (e) { /* già fermo */ } }
  sim.skipped.push(sim.order[sim.k]);
  examState = null;
  nextSimPart();
};
function nextSimPart() {
  const sim = examSim; if (!sim) return;
  sim.k++;
  if (sim.k < sim.order.length) { window.startExamPart(sim.order[sim.k], { sim }); return; }
  examSim = null;
  const done = sim.order.filter(p => sim.scores[p] != null);
  const tot = done.reduce((a, p) => a + sim.scores[p], 0), max = done.reduce((a, p) => a + EXAM_PARTS[p - 1].pts, 0);
  const cell = p => sim.scores[p] != null ? `${fmtPts(sim.scores[p])} / ${EXAM_PARTS[p - 1].pts}` : sim.skipped.includes(p) ? t('saltata') : t('esclusa');
  hide($id('examPlay')); hide($id('examTalk'));
  $id('examEnd').innerHTML = `
    <p class="speak-end-score">${done.length ? t('Simulazione: {a} / {b} punti', { a: fmtPts(tot), b: max }) : t('Simulazione: nessuna parte fatta')}</p>
    <table class="exam-table"><tbody>${SIM_PARTS.map(p => `<tr class="${sim.scores[p] != null ? '' : 'exam-row-off'}"><td>${p}</td><td>${escHtml(t(EXAM_PARTS[p - 1].title))}</td><td>${cell(p)}</td></tr>`).join('')}
      <tr class="exam-row-off"><td>8</td><td>${escHtml(t('Compito sul film'))}</td><td>${t('a casa')}</td></tr></tbody></table>
    ${max && max < 90 ? `<p class="exam-note">${t('Su 90 punti delle parti 1–7 sarebbe circa {p}.', { p: fmtPts(tot / max * 90) })}</p>` : ''}
    <p class="exam-note">${t('È una stima per allenarti: il voto vero lo dà la professoressa.')}</p>
    <div class="speak-end-btns"><button type="button" class="speak-btn speak-btn-primary" onclick="window.endExam()">${t('Torna all’esame')}</button></div>`;
  show($id('examEnd'));
}

// ─── Parte 7: breve presentazione ────────────────────────────────────────────
let talkRec = [];
function openExamTalk(sim) {
  const e = examData();
  hide($id('examHome')); hide($id('examPlay')); hide($id('examEnd')); hide($id('examFilm')); show($id('examTalk'));
  talkRec = []; examState = { part: 7, sim: sim || null, talk: true };
  const sel = $id('examTalkTopic');
  sel.innerHTML = EXAM_TOPICS.map(tp => `<option value="${tp.id}">${tp.zh} · ${escHtml(t(tp.it))}</option>`).join('') + `<option value="free">${t('Tema libero')}</option>`;
  sel.value = e.talk.topic || 'me';
  $id('examTalkText').value = e.talk.text || '';
  $id('examTalkTitle').innerText = (sim ? t('Simulazione') + ' · ' : '') + t('Parte {n}', { n: 7 }) + ' · ' + t('Breve presentazione');
  $id('examTalkMic').classList.toggle('hidden', !SpeechRec);
  $id('examTalkSkip').classList.toggle('hidden', !sim);
  $id('examTalkNoMic').classList.toggle('hidden', !!SpeechRec);
  renderTalkStarters(); renderTalkRec();
}
window.renderTalkStarters = function () {
  const tp = EXAM_TOPICS.find(x => x.id === $id('examTalkTopic').value);
  $id('examTalkStarters').innerHTML = tp ? `<p class="exam-sol-label">${t('Idee per iniziare (tocca per aggiungere al testo):')}</p>` +
    tp.starters.map(s => `<button type="button" class="exam-starter" lang="zh-CN" onclick="window.addTalkStarter(this.textContent)">${escHtml(s)}</button>`).join('') : '';
};
window.addTalkStarter = function (s) { const ta = $id('examTalkText'); ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + s; window.saveTalkText(); ta.focus(); };
window.saveTalkText = function () { const e = examData(); e.talk.text = $id('examTalkText').value; e.talk.topic = $id('examTalkTopic').value; saveExam(); renderTalkRec(); };
const talkSentences = () => splitSentences($id('examTalkText').value.replace(/\n/g, '。'));
window.listenTalkText = function () { const s = talkSentences(); if (s.length) window.playAudio(s.join('。')); else window.showToast('Scrivi prima il testo.', 'info'); };

window.talkMic = function () {
  examRecognize(alts => {
    const prep = talkSentences(), heard = alts[0] || '';
    let score = null;
    if (prep.length) score = Math.max(...alts.flatMap(a => prep.map(p => compareSpeech(p, heardToHan(a)).score)));
    talkRec.push({ heard, score });
    if (talkRec.length === 1) recordActivity(1);
    renderTalkRec();
  }, (on, hint) => {
    examListening = on;
    const mic = $id('examTalkMic'); mic.classList.toggle('speak-mic-on', on);
    $id('examTalkHint').innerText = hint || (on ? t('Ti ascolto… di’ una frase') : t('Tocca il microfono e di’ una frase alla volta'));
  });
};
window.talkUndo = function () { talkRec.pop(); renderTalkRec(); };

function talkPoints() {
  const n = talkRec.filter(r => listenHan(heardToHan(r.heard)).length >= 3).length;
  const scored = talkRec.filter(r => r.score != null);
  const pron = scored.length ? scored.reduce((s, r) => s + r.score, 0) / scored.length / 100 : null;
  const content = 6 * Math.min(n, 5) / 5 + (n > 5 ? Math.min(1, (n - 5) * 0.25) : 0);
  return { n, pron, pts: Math.min(10, content + 4 * (pron == null ? 0.5 : Math.min(1, pron / 0.9))) };
}
function renderTalkRec() {
  const list = $id('examTalkList'); if (!list) return;
  list.innerHTML = talkRec.map((r, i) => `<li><span lang="zh-CN">${escHtml(r.heard || '—')}</span>${r.score != null ? ` <span class="exam-talk-score">${r.score}%</span>` : ''}</li>`).join('');
  const p = talkPoints(), prepN = talkSentences().length;
  $id('examTalkInfo').innerText = t('Frasi dette: {n} (almeno 5)', { n: p.n }) + ' · ' + t('Frasi preparate: {n}', { n: prepN }) +
    (p.n ? ' · ' + t('Stima: {p} / 10', { p: fmtPts(p.pts) }) : '') + (p.n && p.pron == null ? ' — ' + t('scrivi il testo per avere anche il voto della pronuncia') : '');
  $id('examTalkUndo').classList.toggle('hidden', !talkRec.length);
}
window.finishTalk = function (selfPts) {
  const st = examState || {}, sim = st.sim;
  const pts = selfPts != null ? selfPts : talkPoints().pts;
  if (selfPts == null && !talkRec.length) { window.showToast('Registra almeno una frase (o datti un voto).', 'info'); return; }
  if (selfPts != null) recordActivity(1);
  finishExamPart(7, pts, [{ frac: pts / 10, item: { pts: 10 } }], sim);
  if (!sim) hide($id('examTalk'));
};
window.talkAiCheck = async function () {
  const text = $id('examTalkText').value.trim();
  if (!text) { window.showToast('Scrivi prima il testo.', 'info'); return; }
  const box = $id('examTalkAi'); show(box); box.innerHTML = '<span class="loader"></span>';
  const lang = isEn() ? 'English' : 'Italian';
  try {
    const { data } = await aiRequest('/chat/completions', { method: 'POST', body: JSON.stringify({ model: getAiConfig().model, temperature: 0.3, messages: [
      { role: 'system', content: `You are a kind Chinese teacher for a beginner (HSK 1-2, textbook lessons 1-${curLesson()}). Answer in ${lang}, briefly, plain text, no markdown.` },
      { role: 'user', content: `This is my short oral presentation for the exam (at least 5 connected sentences). List the mistakes (grammar, word choice, measure words) with the corrected sentence, then give the full corrected text in Chinese characters with pinyin, using only beginner words. Text:\n${text}` }] }) });
    box.innerText = String(data?.choices?.[0]?.message?.content || '').replace(/\*\*/g, '');
  } catch (err) { box.innerText = t(aiErrorMessage(err)); }
};

// ─── Parte 8: compito sul film ───────────────────────────────────────────────
function openExamFilm() {
  const f = examData().film;
  hide($id('examHome')); hide($id('examPlay')); hide($id('examEnd')); hide($id('examTalk')); show($id('examFilm'));
  $id('filmTitle').value = f.title || ''; $id('filmPhrases').value = f.phrases || ''; $id('filmWords').value = f.words || ''; $id('filmEnglish').value = f.english || '';
  renderFilmInfo();
}
window.saveFilm = function () {
  const f = examData().film;
  f.title = $id('filmTitle').value; f.phrases = $id('filmPhrases').value; f.words = $id('filmWords').value; f.english = $id('filmEnglish').value;
  saveExam(); renderFilmInfo();
};
const filmWordLines = () => $id('filmWords').value.split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0] && /[㐀-鿿]/.test(p[0]));
function renderFilmInfo() {
  const phrases = $id('filmPhrases').value.split('\n').filter(l => /[㐀-鿿]/.test(l)).length;
  const words = filmWordLines().length, en = ($id('filmEnglish').value.match(/[A-Za-z']+/g) || []).length;
  $id('filmInfo').innerHTML = [
    [!!$id('filmTitle').value.trim(), t('Film scelto')],
    [phrases >= 1, t('Espressioni note riconosciute: {n}', { n: phrases })],
    [words >= 1, t('Parole nuove: {n}', { n: words })],
    [en >= 50, t('Testo in inglese: {n} parole', { n: en })]
  ].map(([ok, s]) => `<li class="${ok ? 'exam-ok' : ''}">${ok ? '✅' : '⬜'} ${escHtml(s)}</li>`).join('');
}
window.filmAddWords = function () {
  const lines = filmWordLines(); let added = 0;
  const have = new Set(window.getCombinedVocab().map(v => v.zh));
  lines.forEach(([zh, py, it]) => {
    if (have.has(zh)) return;
    const pinyin = py || (window.pinyinPro ? window.pinyinPro.pinyin(zh) : '');
    window.customVocabData.push({ zh, py: pinyin, it: it || '—', en: it || '—', cat: 'Film', lesson: 'custom', createdAt: Date.now() });
    have.add(zh); added++;
  });
  if (!added) { window.showToast('Nessuna parola nuova da aggiungere (scrivi: 中文 | pinyin | significato).', 'info'); return; }
  window.saveToLocal(); window.refreshUI();
  window.showToast(t('Aggiunte {n} parole ai tuoi vocaboli: le trovi nelle flashcard e nel ripasso.', { n: added }), 'success');
};

// ─── Parole dell'esame: flashcard e quiz ─────────────────────────────────────
// Solo i vocaboli della lista d'esame qui sotto (non le lezioni scelte in alto). Le flashcard sono il Memory (js/flashcards.js),
// il quiz è il Mega-Quiz (js/megaquiz.js): risposte, ripasso dilazionato e statistiche funzionano come sempre.
// Testo semplice = parola del vocabolario del corso; [cinese, pinyin, italiano, inglese, categoria] = non è nel vocabolario.
const EXAM_WORD_LIST = {
  // Parole supplementari delle lezioni 1-3 (le espressioni sono nel Daily Talk)
  l13: ['汽车', '司机', '绿色', '打的', '日记', '记者', '读书', '树', '鸡', '猪', '马',
    '鸡蛋', '香蕉', '护照', '跳舞', '花儿', '小孩儿', '果汁儿', '画儿',
    '爷爷', '奶奶', '窗户', '豆腐', '木头', '也许'],
  // Parte 5: numeri, prezzi, telefono, pesi, posizioni, luoghi
  mixed: ['零', '一', '二', '三', '四', ['五', 'wǔ', 'cinque', 'five', 'Numeri'], '六', '七', '八', '九', ['十', 'shí', 'dieci', 'ten', 'Numeri'],
    '百', ['千', 'qiān', 'mille', 'thousand', 'Numeri'],
    '块', '毛', '分', ['元', 'yuán', 'yuan (nei prezzi scritti)', 'yuan (in written prices)', 'Prezzi'], ['角', 'jiǎo', '0,1 yuan (nei prezzi scritti)', '0.1 yuan (in written prices)', 'Prezzi'], '一共',
    ['电话号码', 'diànhuà hàomǎ', 'numero di telefono', 'phone number', 'Telefono'],
    '斤', ['半斤', 'bàn jīn', 'mezzo jin (250 g)', 'half a jin (250 g)', 'Pesi'], ['公斤', 'gōngjīn', 'chilo (1 kg)', 'kilogram', 'Pesi'], '苹果',
    '左边', '右边', '上边', '下边', '旁边', '这儿', '那儿', '食堂', '教室', '宿舍', '图书馆',
    ['三十五', 'sānshíwǔ', '35', '35', 'Esempi'], ['一百零五', 'yìbǎi líng wǔ', '105', '105', 'Esempi'],
    ['三十五块八', 'sānshíwǔ kuài bā', '35,80 yuan', '35.80 yuan', 'Esempi'], ['两块', 'liǎng kuài', '2 yuan', '2 yuan', 'Esempi'], ['两斤半', 'liǎng jīn bàn', '2,5 jin', '2.5 jin', 'Esempi'],
    ['苹果多少钱一斤？', 'Píngguǒ duōshao qián yì jīn?', 'Quanto costano le mele al jin?', 'How much are the apples per jin?', 'Frasi'],
    ['食堂在宿舍的左边。', 'Shítáng zài sùshè de zuǒbian.', 'La mensa è a sinistra del dormitorio.', 'The canteen is to the left of the dormitory.', 'Frasi']],
  // Parti 4 e 7: presentarsi e domande personali
  talk: ['大家', '我', '叫', '是', '人', ['意大利', 'Yìdàlì', 'Italia', 'Italy', 'Paesi'], '今年', '岁', '生日', '月', '号', '留学生', '在', '中国', '学习', '汉语',
    '住', '学校', ['每天', 'měi tiān', 'ogni giorno', 'every day', 'Tempo'], '点', '半', '上课', '下午', '常常', '去', '喜欢', '吃', '饺子', '也', '听', '音乐',
    '有点儿', '难', '可是', '觉得', '很', '有意思', '什么', '名字', '哪', '国', '多大', '现在', '几', '今天', '星期', ['星期五', 'xīngqīwǔ', 'venerdì', 'Friday', 'Tempo'],
    ['你叫什么名字？', 'Nǐ jiào shénme míngzi?', 'Come ti chiami?', 'What is your name?', 'Domande'],
    ['你是哪国人？', 'Nǐ shì nǎ guó rén?', 'Di che paese sei?', 'Which country are you from?', 'Domande'],
    ['你今年多大？', 'Nǐ jīnnián duō dà?', 'Quanti anni hai?', 'How old are you?', 'Domande'],
    ['现在几点？', 'Xiànzài jǐ diǎn?', 'Che ore sono?', 'What time is it?', 'Domande'],
    ['今天几月几号？', 'Jīntiān jǐ yuè jǐ hào?', 'Che data è oggi?', 'What is the date today?', 'Domande'],
    ['今天星期几？', 'Jīntiān xīngqī jǐ?', 'Che giorno della settimana è oggi?', 'What day of the week is it today?', 'Domande'],
    ['你的生日是几月几号？', 'Nǐ de shēngrì shì jǐ yuè jǐ hào?', 'Quand’è il tuo compleanno?', 'When is your birthday?', 'Domande']]
};
const examBare = s => String(s || '').replace(/[^㐀-鿿]/g, '');
// La parola del vocabolario, se c'è, così conta nello stesso ripasso (tutte: anche le supplementari quando sono escluse altrove)
const examVocab = zh => tongjiAllVocab().find(v => examBare(v.zh) === examBare(zh));
function examWords(which) {
  const own = ([zh, py, it, en, cat]) => examVocab(zh) || { zh, py, it, en: en || it, cat };
  const group = g => g === 'daily' ? examDaily().map(d => own([d[0], d[1], d[2], d[3], 'Espressioni']))
    : EXAM_WORD_LIST[g].map(w => Array.isArray(w) ? own(w) : examVocab(w)).filter(Boolean);
  if (which === 'daily' || EXAM_WORD_LIST[which]) return group(which);
  const seen = new Set(), words = ['daily', 'l13', 'mixed', 'talk'].flatMap(group).filter(v => !seen.has(wkey(v)) && seen.add(wkey(v)));
  if (which === 'learning') return words.filter(v => wordStatus(wkey(v)) === 'learning');
  if (which === 'new') return words.filter(v => !['known', 'learning'].includes(wordStatus(wkey(v))));
  return words;
}
window.renderExamWords = function () {
  if (!$id('examWordsInfo') || !$id('examTo').options.length) return;
  window.calculateWordStats();
  const words = examWords($id('examWordsSet').value), n = st => words.filter(v => wordStatus(wkey(v)) === st).length;
  $id('examWordsInfo').innerText = t('{n} parole · {k} sapute · {l} da ripassare', { n: words.length, k: n('known'), l: n('learning') });
  $id('examWordsFlash').disabled = $id('examWordsQuiz').disabled = !words.length;
};
function pickExamWords() {
  if (!window.currentUser) { window.showToast('Devi prima loggarti!', 'error'); return []; }
  const amount = $id('examWordsAmount').value, words = shuffle([...examWords($id('examWordsSet').value)]);
  if (!words.length) window.showToast('Nessuna parola per questa scelta.', 'info');
  return amount === 'all' ? words : words.slice(0, parseInt(amount));
}
const examWordsLabel = () => {
  const names = { daily: 'Daily Talk', l13: 'L1–3', mixed: 'Parte 5', talk: 'Parti 4 e 7' }, set = $id('examWordsSet').value;
  return 'Parole dell’esame' + (names[set] ? ' · ' + names[set] : '');
};
window.startExamFlash = function () {
  const words = pickExamWords(); if (!words.length) return;
  const label = examWordsLabel();
  $id('fcQuizMode').value = $id('examFlashMode').value;
  openSection('sec-flash', 'icon-flash');
  window.startFlashcardQuiz(false, words, label);
};
function examWordQuestion(v, type, pool) {
  const nat = getNativeString, m = nat(v), k = wkey(v), base = { les: v.lesson, vkey: k };
  const meaning = t('{zh} ({py}) significa "{m}".', { zh: v.zh, py: v.py, m });
  if (type === 'mix') type = ['zh', 'nat', 'py', 'listen'][Math.floor(Math.random() * 4)];
  if (type === 'py') {
    const wrong = toneDistractors(v.py);
    if (wrong.length === 3) return { ...base, c: 'Pinyin e toni', q: { it: `${t('Pinyin e toni: come si legge "{zh}"?', { zh: v.zh })}\n(${m})` }, ...mcOptions([v.py, ...wrong]),
      e: { it: t('{zh} si legge {py}.', { zh: v.zh, py: v.py }) }, pyHint: null, audioText: v.zh };
    type = 'zh'; // parola senza abbastanza varianti di tono
  }
  if (type === 'nat') return { ...base, c: 'Traduzione Mix', q: { it: t('Come si dice in cinese: "{m}"?', { m }) }, ...mcOptions([v.zh, ...pickDistractors(v, pool, getZh)]),
    e: { it: `"${m}" = ${v.zh} (${v.py}).` }, pyHint: null, audioText: '' };
  if (type === 'listen') return { ...base, c: 'Ascolto', q: { it: t('Ascolto: premi 🔊 (in alto a destra) e scegli il significato giusto.') }, ...mcOptions([m, ...pickDistractors(v, pool, nat)]),
    e: { it: t('Hai sentito {zh} ({py}) = "{m}".', { zh: v.zh, py: v.py, m }) }, pyHint: v.py, audioText: v.zh, autoPlay: true };
  return { ...base, c: 'Traduzione Mix', q: { it: `${t('Traduzione')}: "${v.zh}"` }, ...mcOptions([m, ...pickDistractors(v, pool, nat)]), e: { it: meaning }, pyHint: v.py, audioText: v.zh };
}
window.startExamQuiz = function () {
  const words = pickExamWords(); if (!words.length) return;
  const pool = examWords('all'), type = $id('examQuizType').value, label = examWordsLabel();
  const questions = words.map(v => examWordQuestion(v, type, pool));
  openSection('sec-mega-quiz', 'icon-mega-quiz');
  startMegaQuizWith(questions, label);
  window.scrollTo(0, 0);
};

// ─── Pagina iniziale dell'esame ──────────────────────────────────────────────
function renderExamHome() {
  const box = $id('examParts'); if (!box) return;
  const e = examData();
  const lessons = window.TONGJI_DATA.lessons, opts = lessons.map(l => `<option value="${l.n}">${l.n}</option>`).join('');
  ['examFrom', 'examTo'].forEach(id => { const el = $id(id); if (!el.options.length) el.innerHTML = opts; });
  if (!$id('examTo').dataset.set) { $id('examFrom').value = 1; $id('examTo').value = curLesson(); }
  box.innerHTML = EXAM_PARTS.map(P => {
    const best = e.best[P.id], last = e.last[P.id];
    const extra = P.id === 6 ? `<select id="examDir6" class="glass-input exam-dir" aria-label="${t('Direzione')}"><option value="it2zh">${t('Italiano → cinese')}</option><option value="zh2it">${t('Cinese → italiano')}</option></select>` : '';
    return `<div class="exam-part">
      <div class="exam-part-top"><span class="exam-part-n">${P.id}</span><span class="exam-part-title">${escHtml(t(P.title))}</span><span class="exam-part-pts">${P.pts} ${t('punti')}${P.id === 7 ? '*' : ''}</span></div>
      <p class="exam-part-what">${escHtml(t(P.what))}</p>
      ${best != null ? `<p class="exam-part-score">${t('Ultima volta: {a} · migliore: {b}', { a: fmtPts(last), b: fmtPts(best) })}</p>` : ''}
      <div class="exam-part-btns">${extra}<button type="button" class="speak-btn speak-btn-primary" onclick="window.startExamPart(${P.id})">${P.id === 8 ? t('📝 Appunti') : P.id === 7 ? t('🗣️ Prepara e prova') : t('▶️ Allenati')}</button>
      ${P.id === 3 ? `<button type="button" class="speak-btn" onclick="window.openDailyEdit()">${t('✏️ Elenco')}</button>` : ''}
      ${P.id === 4 ? `<button type="button" class="speak-btn" onclick="window.toggleExamMe()">${t('👤 I tuoi dati')}</button>` : ''}
      ${P.id === 2 ? `<button type="button" class="speak-btn" onclick="window.toggleExamOwnText()">${t('📄 Testo tuo')}</button>` : ''}</div>
      ${P.id === 4 ? examMeForm() : ''}${P.id === 3 ? dailyEditForm() : ''}${P.id === 2 ? ownTextForm() : ''}
    </div>`;
  }).join('');
  const tot = EXAM_PARTS.reduce((s, P) => s + (e.best[P.id] || 0), 0);
  const chosen = simChosen();
  $id('examSimPicks').innerHTML = SIM_PARTS.map(p => `<label class="exam-pick"><input type="checkbox" ${chosen.includes(p) ? 'checked' : ''} onchange="window.toggleSimPart(${p}, this.checked)"><span>${p}</span></label>`).join('');
  renderSimInfo(); window.renderExamWords();
  $id('examSummary').innerText = Object.keys(e.best).length ? t('Somma dei tuoi punteggi migliori: {a} / 100', { a: fmtPts(tot) }) : '';
  $id('examMicNote').innerText = SpeechRec ? t('Le parti orali usano il riconoscimento vocale del browser (serve la connessione). Se capisce male, correggi il voto dopo aver visto la soluzione.')
    : t('Questo browser non ha il riconoscimento vocale: di’ le risposte ad alta voce, guarda la soluzione e datti il voto (su iPhone il riconoscimento funziona in Safari).');
}

function examMeForm() {
  const me = examData().me;
  return `<div id="examMe" class="exam-sub hidden">
    <p class="exam-part-what">${t('Servono per controllare le tue risposte (nome in caratteri cinesi). Restano nel tuo account.')}</p>
    <label class="exam-f"><span>${t('Nome cinese')}</span><input id="meName" class="glass-input" lang="zh-CN" value="${escHtml(me.name || '')}" placeholder="例如：路易吉"></label>
    <label class="exam-f"><span>${t('Paese')}</span><select id="meCountry" class="glass-input">${EXAM_COUNTRIES.map(c => `<option${c === me.country ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="exam-f"><span>${t('Età')}</span><input id="meAge" type="number" min="5" max="99" inputmode="numeric" class="glass-input" value="${escHtml(me.age || '')}"></label>
    <label class="exam-f"><span>${t('Compleanno')}</span><span class="exam-f-row"><input id="meBd" type="number" min="1" max="31" inputmode="numeric" class="glass-input" placeholder="${t('giorno')}" value="${escHtml(me.bd || '')}"><input id="meBm" type="number" min="1" max="12" inputmode="numeric" class="glass-input" placeholder="${t('mese')}" value="${escHtml(me.bm || '')}"></span></label>
    <button type="button" class="speak-btn speak-btn-primary" onclick="window.saveExamMe()">${t('Salva')}</button></div>`;
}
window.toggleExamMe = () => $id('examMe').classList.toggle('hidden');
window.saveExamMe = function () {
  const me = examData().me;
  me.name = $id('meName').value.trim(); me.country = $id('meCountry').value; me.age = $id('meAge').value; me.bd = $id('meBd').value; me.bm = $id('meBm').value;
  if (!me.country) me.country = '意大利';
  saveExam(); window.showToast('Salvato!', 'success'); hide($id('examMe'));
};

function dailyEditForm() {
  const lines = examDaily().map(d => d.slice(0, 3).join(' | ')).join('\n');
  return `<div id="examDailyEdit" class="exam-sub hidden">
    <p class="exam-part-what">${t('Una espressione per riga: cinese | pinyin | significato. Se la professoressa ne ha date altre, correggi qui.')}</p>
    <textarea id="examDailyText" class="glass-input exam-ta" rows="8" lang="zh-CN">${escHtml(lines)}</textarea>
    <div class="exam-part-btns"><button type="button" class="speak-btn speak-btn-primary" onclick="window.saveDailyEdit()">${t('Salva')}</button>
    <button type="button" class="speak-btn" onclick="window.resetDailyEdit()">${t('Ripristina le 15 dell’app')}</button></div></div>`;
}
window.openDailyEdit = () => $id('examDailyEdit').classList.toggle('hidden');
window.saveDailyEdit = function () {
  const rows = $id('examDailyText').value.split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0] && /[㐀-鿿]/.test(p[0]));
  if (!rows.length) { window.showToast('Scrivi almeno una espressione.', 'error'); return; }
  examData().daily = rows.map(p => [p[0], p[1] || (window.pinyinPro ? window.pinyinPro.pinyin(p[0]) : ''), p[2] || '', p[2] || '']);
  saveExam(); window.showToast(t('Salvate {n} espressioni.', { n: rows.length }), 'success'); renderExamHome();
};
window.resetDailyEdit = function () { delete examData().daily; saveExam(); renderExamHome(); window.showToast('Ripristinate le 15 espressioni.', 'info'); };

function ownTextForm() {
  return `<div id="examOwnText" class="exam-sub hidden">
    <p class="exam-part-what">${t('I brani dell’app sono testi originali sulle lezioni, non quelli del libro: per allenarti sul brano vero, scrivilo o incollalo qui (resta solo su questo dispositivo).')}</p>
    <textarea id="examOwnTextArea" class="glass-input exam-ta" rows="5" lang="zh-CN">${escHtml(localStorage.getItem('studioCinese_examText') || '')}</textarea>
    <button type="button" class="speak-btn speak-btn-primary" onclick="window.startOwnText()">▶️ ${t('Leggi questo testo')}</button></div>`;
}
window.toggleExamOwnText = () => $id('examOwnText').classList.toggle('hidden');
window.startOwnText = function () {
  const v = $id('examOwnTextArea').value.trim();
  if (!splitSentences(v).length) { window.showToast('Scrivi prima il testo in caratteri cinesi.', 'info'); return; }
  localStorage.setItem('studioCinese_examText', v);
  window.startExamPart(2, { text: v });
};

const prevOnSectionOpenedExam = window.onSectionOpened;
window.onSectionOpened = function (secId) {
  if (prevOnSectionOpenedExam) prevOnSectionOpenedExam(secId);
  if (secId === 'sec-exam' && !examState) renderExamHome();
};
